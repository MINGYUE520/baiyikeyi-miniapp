(function (global) {
'use strict';
var PREVIEW_STORAGE_KEY = 'byky_user_preview_state_v21';
var LOCAL_BROWSE_KEY = 'byky_browse_history_v1';
var apiHooks = {
fetchSession: null,
login: null,
logout: null,
updateProfile: null,
fetchAppointments: null,
fetchPatients: null,
savePatient: null,
fetchMessages: null,
markMessageRead: null,
fetchFavorites: null,
toggleFavorite: null,
fetchSelfTests: null,
saveSelfTest: null,
submitFeedback: null,
requestAccountDeletion: null
};
function configureApi(hooks) {
if (!hooks || typeof hooks !== 'object') return;
Object.keys(apiHooks).forEach(function (k) {
if (typeof hooks[k] === 'function') apiHooks[k] = hooks[k];
else if (hooks[k] === null) apiHooks[k] = null;
});
}
function isProductionMode() {
return Boolean(
global.BYKYRuntime &&
typeof global.BYKYRuntime.isProduction === 'function' &&
global.BYKYRuntime.isProduction()
);
}
function safeGet(store, key) {
try { return store ? store.getItem(key) : null; } catch (e) { return null; }
}
function safeSet(store, key, val) {
try { if (store) store.setItem(key, val); } catch (e) {}
}
function maskPhone(raw) {
var digits = String(raw || '').replace(/[^\d]/g, '');
if (digits.length === 11) {
return digits.slice(0, 3) + '****' + digits.slice(7);
}
return String(raw || '').trim();
}
function buildDefaultPreviewState() {
var now = Date.now();
var tomorrowTs = now + 24 * 60 * 60 * 1000;
var weekendTs = now + 3 * 24 * 60 * 60 * 1000;
var pastTs = now - 5 * 24 * 60 * 60 * 1000;
return {
loggedIn: true,
user: {
userId: 'preview-user-01',
nickname: '林清远',
phoneMasked: '138****8000',
avatarUrl: ''
},
settings: {
bookingReminderEnabled: true,
scheduleChangeNotice: true,
personalizedBrowseHistory: true
},
patients: [
{
patientId: 'pat-01',
name: '李女士',
relation: '本人',
isDefault: true,
cardNoMasked: '5101****2081',
linkedInstitutionId: 'inst-shanyuan',
linkedInstitutionName: '金牛善元中医诊所'
},
{
patientId: 'pat-02',
name: '林老先生',
relation: '父亲',
isDefault: false,
cardNoMasked: '5101****3317',
linkedInstitutionId: 'inst-renhe-qy',
linkedInstitutionName: '青羊仁和中医门诊部'
}
],
appointments: [
{
appointmentId: 'apt-med-01',
domain: 'medical',
status: 'upcoming',
statusLabel: '待就诊',
dateLabel: '明天',
timeRange: '09:30–10:00',
startTimestamp: tomorrowTs,
institutionId: 'inst-shanyuan',
institutionName: '金牛善元中医诊所',
doctorId: 'doc-1001',
doctorName: '周明远',
doctorTitle: '主任中医师',
department: '中医内科',
patientId: 'pat-01',
patientNameMasked: '李女士',
serviceTypeLabel: '门诊挂号',
isPreviewData: true
},
{
appointmentId: 'apt-well-01',
domain: 'wellness',
status: 'upcoming',
statusLabel: '待到店',
dateLabel: '周六',
timeRange: '14:30–15:30',
startTimestamp: weekendTs,
institutionId: 'wi-qinghe',
institutionName: '青禾养生馆（武侯桐梓林店）',
projectId: 'wp-2001',
projectName: '传统经络肩颈舒缓推拿',
durationText: '60分钟',
priceText: '¥168/次',
patientId: 'pat-01',
patientNameMasked: '李女士',
serviceTypeLabel: '养生保健（非医疗）',
isPreviewData: true
},
{
appointmentId: 'apt-med-00',
domain: 'medical',
status: 'completed',
statusLabel: '已完成',
dateLabel: '5天前',
timeRange: '14:00–14:30',
startTimestamp: pastTs,
institutionId: 'inst-renhe-qy',
institutionName: '青羊仁和中医门诊部',
doctorId: 'doc-1002',
doctorName: '赵景和',
doctorTitle: '主任中医师',
department: '中医内科',
patientId: 'pat-02',
patientNameMasked: '林老先生',
serviceTypeLabel: '门诊挂号',
isPreviewData: true
}
],
messages: [
{
messageId: 'msg-01',
type: 'booking_reminder',
title: '就诊前温馨提醒',
body: '您为李女士预约的明天 09:30–10:00 金牛善元中医诊所（周明远 主任中医师）号源已确认，请提前 15 分钟到院。',
timeLabel: '今天 09:00',
unread: true
},
{
messageId: 'msg-02',
type: 'service_notice',
title: '机构资质信息说明',
body: '百医可依展示的医疗机构均须依法取得执业许可或诊所备案，实际诊疗与收费以机构现场为准。',
timeLabel: '3天前',
unread: false
}
],
favorites: [
{
type: 'institution',
id: 'inst-shanyuan',
title: '金牛善元中医诊所',
subtitle: '中医诊所 · 金牛区抚琴西路 118 号',
url: '../institutions/index.html?city=%E6%88%90%E9%83%BD&keyword=%E9%87%91%E7%89%9B%E5%96%84%E5%85%83%E4%B8%AD%E5%8C%BB%E8%AF%8A%E6%89%80',
savedAt: now - 3600000
},
{
type: 'doctor',
id: 'doc-1001',
institutionId: 'inst-shanyuan',
title: '周明远 · 主任中医师',
subtitle: '金牛善元中医诊所 · 中医内科',
url: '../doctors/index.html?institutionId=inst-shanyuan&doctorId=doc-1001&city=%E6%88%90%E9%83%BD&from=mine',
savedAt: now - 1800000
}
],
selfTests: []
};
}
function loadPreviewState() {
if (isProductionMode()) {
return {
loggedIn: false,
user: null,
settings: {
bookingReminderEnabled: true,
scheduleChangeNotice: true,
personalizedBrowseHistory: true
},
patients: [],
appointments: [],
messages: [],
favorites: [],
selfTests: []
};
}
var raw = safeGet(global.localStorage, PREVIEW_STORAGE_KEY);
if (raw) {
try {
var parsed = JSON.parse(raw);
if (parsed && typeof parsed === 'object') {
return parsed;
}
} catch (e) {}
}
var initial = buildDefaultPreviewState();
savePreviewState(initial);
return initial;
}
function savePreviewState(st) {
if (isProductionMode()) return;
safeSet(global.localStorage, PREVIEW_STORAGE_KEY, JSON.stringify(st));
}
function loadBrowseHistory() {
var raw = safeGet(global.localStorage, LOCAL_BROWSE_KEY);
if (!raw) return [];
try {
var list = JSON.parse(raw);
return Array.isArray(list) ? list : [];
} catch (e) {
return [];
}
}
function saveBrowseHistory(list) {
safeSet(global.localStorage, LOCAL_BROWSE_KEY, JSON.stringify((list || []).slice(0, 30)));
}
function getSession() {
if (isProductionMode()) {
if (typeof apiHooks.fetchSession === 'function') {
try { return apiHooks.fetchSession(); } catch (e) {}
}
return { loggedIn: false, user: null, isProduction: true, apiConnected: false };
}
var st = loadPreviewState();
return {
loggedIn: Boolean(st.loggedIn && st.user),
user: st.loggedIn ? st.user : null,
isProduction: false,
isPreview: true
};
}
function loginPreview(profile) {
if (isProductionMode()) {
if (typeof apiHooks.login === 'function') return apiHooks.login(profile);
return { ok: false, error: 'API_NOT_CONNECTED', message: '正式账号登录服务尚未接入，请联系技术团队配置后端接口' };
}
var st = loadPreviewState();
var p = profile && typeof profile === 'object' ? profile : {};
var nickname = p.nickname !== undefined ? String(p.nickname).trim() : (st.user && st.user.nickname ? st.user.nickname : '林清远');
var phone = p.phone ? maskPhone(p.phone) : ((st.user && st.user.phoneMasked) || '138****8000');
st.loggedIn = true;
st.user = {
userId: (st.user && st.user.userId) || 'preview-user-01',
nickname: nickname,
phoneMasked: phone,
avatarUrl: p.avatarUrl !== undefined ? String(p.avatarUrl) : ((st.user && st.user.avatarUrl) || '')
};
savePreviewState(st);
return { ok: true, user: st.user };
}
function logout() {
if (isProductionMode()) {
if (typeof apiHooks.logout === 'function') return apiHooks.logout();
return { ok: false, error: 'API_NOT_CONNECTED', message: '正式账号服务尚未接入' };
}
var st = loadPreviewState();
st.loggedIn = false;
savePreviewState(st);
return { ok: true };
}
function updateProfile(patch) {
if (isProductionMode()) {
if (typeof apiHooks.updateProfile === 'function') return apiHooks.updateProfile(patch);
return { ok: false, error: 'API_NOT_CONNECTED', message: '当前环境暂未连接用户资料接口，无法保存更改' };
}
var st = loadPreviewState();
if (!st.loggedIn || !st.user) {
return { ok: false, error: 'NOT_LOGGED_IN', message: '请先登录账号' };
}
if (patch && patch.nickname !== undefined) {
st.user.nickname = String(patch.nickname).trim().slice(0, 24);
}
if (patch && patch.phone !== undefined) {
st.user.phoneMasked = maskPhone(patch.phone);
}
if (patch && patch.avatarUrl !== undefined) {
st.user.avatarUrl = String(patch.avatarUrl);
}
savePreviewState(st);
return { ok: true, user: st.user };
}
function getAppointments(domain) {
if (isProductionMode()) return [];
var st = loadPreviewState();
if (!st.loggedIn) return [];
var list = Array.isArray(st.appointments) ? st.appointments.slice() : [];
if (domain === 'medical' || domain === 'wellness') {
list = list.filter(function (a) { return a.domain === domain; });
}
return list.sort(function (a, b) {
var aUp = a.status === 'upcoming' ? 0 : 1;
var bUp = b.status === 'upcoming' ? 0 : 1;
if (aUp !== bUp) return aUp - bUp;
return (a.startTimestamp || 0) - (b.startTimestamp || 0);
});
}
function getUpcomingAppointments() {
var now = Date.now();
return getAppointments().filter(function (a) {
if (!a || a.status !== 'upcoming') return false;
if (typeof a.startTimestamp === 'number' && a.startTimestamp < now - 15 * 60 * 1000) return false;
return true;
}).sort(function (a, b) {
return (a.startTimestamp || 0) - (b.startTimestamp || 0);
});
}
function cancelAppointment(appointmentId) {
if (isProductionMode()) {
return { ok: false, error: 'API_NOT_CONNECTED', message: '正式预约取消接口尚未接入' };
}
var st = loadPreviewState();
if (!st.loggedIn) return { ok: false, message: '请先登录' };
var found = false;
(st.appointments || []).forEach(function (a) {
if (a.appointmentId === appointmentId && a.status === 'upcoming') {
a.status = 'cancelled';
a.statusLabel = '已取消';
found = true;
}
});
if (found) savePreviewState(st);
return { ok: found, message: found ? '已取消该体验预约记录' : '未找到可取消的预约' };
}
function getPatients() {
if (isProductionMode()) return [];
var st = loadPreviewState();
if (!st.loggedIn) return [];
return Array.isArray(st.patients) ? st.patients.slice() : [];
}
function addPatient(input) {
if (isProductionMode()) {
if (typeof apiHooks.savePatient === 'function') return apiHooks.savePatient(input);
return { ok: false, error: 'API_NOT_CONNECTED', message: '正式就诊人管理接口尚未接入' };
}
var st = loadPreviewState();
if (!st.loggedIn) return { ok: false, message: '请先登录后管理就诊人' };
var name = String((input && input.name) || '').trim();
var relation = String((input && input.relation) || '家人').trim();
var cardNo = String((input && input.cardNo) || '').trim();
if (!name) return { ok: false, message: '请输入就诊人称呼或姓名' };
var maskedCard = cardNo.length >= 6
? (cardNo.slice(0, 4) + '****' + cardNo.slice(-4))
: (cardNo || '待就诊时关联');
var newPat = {
patientId: 'pat-' + Date.now(),
name: name.slice(0, 16),
relation: relation.slice(0, 10),
isDefault: !st.patients || !st.patients.length,
cardNoMasked: maskedCard,
linkedInstitutionId: (input && input.linkedInstitutionId) || '',
linkedInstitutionName: (input && input.linkedInstitutionName) || '通用家庭就诊人'
};
st.patients = Array.isArray(st.patients) ? st.patients : [];
st.patients.push(newPat);
savePreviewState(st);
return { ok: true, patient: newPat };
}
function removePatient(patientId) {
if (isProductionMode()) return { ok: false, error: 'API_NOT_CONNECTED' };
var st = loadPreviewState();
if (!st.loggedIn) return { ok: false };
st.patients = (st.patients || []).filter(function (p) { return p.patientId !== patientId; });
savePreviewState(st);
return { ok: true };
}
function getMessages() {
if (isProductionMode()) return [];
var st = loadPreviewState();
if (!st.loggedIn) return [];
return Array.isArray(st.messages) ? st.messages.slice() : [];
}
function getUnreadMessageCount() {
return getMessages().filter(function (m) { return Boolean(m && m.unread); }).length;
}
function markMessageRead(messageId) {
if (isProductionMode()) return { ok: false };
var st = loadPreviewState();
if (!st.loggedIn) return { ok: false };
(st.messages || []).forEach(function (m) {
if (!messageId || m.messageId === messageId) m.unread = false;
});
savePreviewState(st);
return { ok: true, unreadCount: getUnreadMessageCount() };
}
function getFavorites() {
if (isProductionMode()) return [];
var st = loadPreviewState();
if (!st.loggedIn) return [];
return Array.isArray(st.favorites) ? st.favorites.slice() : [];
}
function isFavorited(type, id) {
return getFavorites().some(function (f) { return f.type === type && f.id === id; });
}
function toggleFavorite(item) {
if (isProductionMode()) {
if (typeof apiHooks.toggleFavorite === 'function') return apiHooks.toggleFavorite(item);
return { ok: false, error: 'API_NOT_CONNECTED', message: '正式收藏接口尚未接入' };
}
var st = loadPreviewState();
if (!st.loggedIn) return { ok: false, error: 'NOT_LOGGED_IN', message: '请先在「我的」登录后收藏' };
if (!item || !item.id || !item.type) return { ok: false, message: '无效收藏对象' };
st.favorites = Array.isArray(st.favorites) ? st.favorites : [];
var idx = st.favorites.findIndex(function (f) { return f.type === item.type && f.id === item.id; });
var favorited = false;
if (idx !== -1) {
st.favorites.splice(idx, 1);
favorited = false;
} else {
st.favorites.unshift({
type: item.type,
id: item.id,
institutionId: item.institutionId || '',
title: String(item.title || '').trim(),
subtitle: String(item.subtitle || '').trim(),
url: String(item.url || ''),
savedAt: Date.now()
});
favorited = true;
}
savePreviewState(st);
return { ok: true, favorited: favorited };
}
function recordBrowse(entry) {
if (!entry || !entry.id || !entry.title) return;
var st = loadPreviewState();
if (st.settings && st.settings.personalizedBrowseHistory === false) return;
var list = loadBrowseHistory().filter(function (x) {
return !(x.type === entry.type && x.id === entry.id);
});
list.unshift({
type: entry.type || 'institution',
id: String(entry.id),
title: String(entry.title).trim(),
subtitle: String(entry.subtitle || '').trim(),
url: String(entry.url || ''),
viewedAt: Date.now()
});
saveBrowseHistory(list);
}
function getBrowseHistory() {
return loadBrowseHistory();
}
function clearBrowseHistory() {
saveBrowseHistory([]);
return { ok: true };
}
function getSelfTestRecords() {
if (isProductionMode()) return [];
var st = loadPreviewState();
if (!st.loggedIn) return [];
return Array.isArray(st.selfTests) ? st.selfTests.slice() : [];
}
function saveSelfTestRecord(rec) {
if (isProductionMode()) {
if (typeof apiHooks.saveSelfTest === 'function') return apiHooks.saveSelfTest(rec);
return { ok: false, error: 'API_NOT_CONNECTED', message: '正式自测记录保存接口尚未接入' };
}
var st = loadPreviewState();
if (!st.loggedIn) return { ok: false, error: 'NOT_LOGGED_IN', message: '请先在「我的」登录后保存自测记录' };
st.selfTests = Array.isArray(st.selfTests) ? st.selfTests : [];
var now = new Date();
var dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
st.selfTests.unshift({
recordId: 'st-' + Date.now(),
title: String((rec && rec.title) || '健康自测').trim(),
summary: String((rec && rec.summary) || '仅供自我了解参考，不作为诊断依据').trim(),
dateLabel: dateStr,
savedAt: Date.now()
});
savePreviewState(st);
return { ok: true };
}
function getSettings() {
var st = loadPreviewState();
return Object.assign({
bookingReminderEnabled: true,
scheduleChangeNotice: true,
personalizedBrowseHistory: true
}, st.settings || {});
}
function updateSetting(key, val) {
if (isProductionMode()) {
return { ok: false, error: 'API_NOT_CONNECTED', message: '当前环境暂未连接正式设置同步接口' };
}
var st = loadPreviewState();
st.settings = Object.assign(getSettings(), st.settings || {});
st.settings[key] = Boolean(val);
savePreviewState(st);
return { ok: true, settings: st.settings };
}
function submitFeedback(content, contact) {
var txt = String(content || '').trim();
if (!txt) return { ok: false, message: '请输入您的建议或问题描述' };
if (isProductionMode()) {
if (typeof apiHooks.submitFeedback === 'function') return apiHooks.submitFeedback({ content: txt, contact: contact });
return { ok: false, error: 'API_NOT_CONNECTED', message: '意见反馈接口尚未接入，暂无法提交至服务器' };
}
return {
ok: true,
previewOnly: true,
message: '当前为内部体验环境，已收到您的反馈内容（不会写入正式生产工单系统）。'
};
}
function resetPreviewState() {
if (isProductionMode()) return;
var fresh = buildDefaultPreviewState();
savePreviewState(fresh);
return fresh;
}
function applyPreviewPreset(preset) {
if (isProductionMode() || !preset) return;
var st = buildDefaultPreviewState();
if (preset === 'guest') {
st.loggedIn = false;
} else if (preset === 'no_upcoming') {
st.appointments = st.appointments.filter(function (a) { return a.status !== 'upcoming'; });
} else if (preset === 'no_records') {
st.appointments = [];
st.favorites = [];
st.messages = [];
st.selfTests = [];
saveBrowseHistory([]);
} else if (preset === 'long_name') {
st.user.nickname = '成都市民传统医药养生长期随访用户长昵称示例';
st.user.avatarUrl = '';
} else if (preset === 'no_nickname') {
st.user.nickname = '';
st.user.avatarUrl = '';
}
savePreviewState(st);
}
global.BYKYUserService = {
VERSION: '2.1.0',
configureApi: configureApi,
isProductionMode: isProductionMode,
maskPhone: maskPhone,
getSession: getSession,
loginPreview: loginPreview,
logout: logout,
updateProfile: updateProfile,
getAppointments: getAppointments,
getUpcomingAppointments: getUpcomingAppointments,
cancelAppointment: cancelAppointment,
getPatients: getPatients,
addPatient: addPatient,
removePatient: removePatient,
getMessages: getMessages,
getUnreadMessageCount: getUnreadMessageCount,
markMessageRead: markMessageRead,
getFavorites: getFavorites,
isFavorited: isFavorited,
toggleFavorite: toggleFavorite,
recordBrowse: recordBrowse,
getBrowseHistory: getBrowseHistory,
clearBrowseHistory: clearBrowseHistory,
getSelfTestRecords: getSelfTestRecords,
saveSelfTestRecord: saveSelfTestRecord,
getSettings: getSettings,
updateSetting: updateSetting,
submitFeedback: submitFeedback,
resetPreviewState: resetPreviewState,
applyPreviewPreset: applyPreviewPreset
};
})(typeof window !== 'undefined' ? window : globalThis);
