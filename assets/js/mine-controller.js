(function (global) {
'use strict';
function esc(s) {
return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
});
}
function $(id) {
return document.getElementById(id);
}
var RIGHT_CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
var USER_ICON_SVG = '<svg aria-hidden="true"><use href="#ic-user"/></svg>';
function mountMinePage() {
var userSvc = global.BYKYUserService;
if (!userSvc) return;
var sp = new URLSearchParams(global.location.search || '');
var selectedCity = sp.get('city') || (function () {
try { return global.sessionStorage.getItem('byky_selected_city_v1') || '成都'; } catch (e) { return '成都'; }
})();
var previewPreset = sp.get('previewState') || sp.get('previewAuth') || '';
if (previewPreset && !userSvc.isProductionMode()) {
userSvc.applyPreviewPreset(previewPreset);
}
var onboardingLink = $('linkOnboarding');
if (onboardingLink) {
onboardingLink.href = '../institution-onboarding/index.html?from=mine&city=' + encodeURIComponent(selectedCity);
}
var activeSubview = '';
var toastTimer = null;
function showToast(msg) {
var t = $('toast');
if (!t) return;
t.textContent = msg;
t.hidden = false;
clearTimeout(toastTimer);
toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
}
function syncBodyLock() {
var subOpen = $('subview') && !$('subview').hidden;
var ovOpen = $('overlay') && !$('overlay').hidden;
document.body.style.overflow = (subOpen || ovOpen) ? 'hidden' : '';
}
function renderMain() {
var sess = userSvc.getSession();
var avaEl = $('mineAvatar');
var nameEl = $('mineNickname');
var subEl = $('mineSub');
if (!sess.loggedIn || !sess.user) {
avaEl.innerHTML = USER_ICON_SVG;
nameEl.textContent = '登录百医可依';
subEl.textContent = '查看预约与个人记录';
subEl.classList.remove('is-link');
} else {
if (sess.user.avatarUrl) {
avaEl.innerHTML = '<img src="' + esc(sess.user.avatarUrl) + '" alt="用户头像" onerror="this.parentNode.innerHTML=\'<svg aria-hidden=true><use href=#ic-user /></svg>\'"/>';
} else {
avaEl.innerHTML = USER_ICON_SVG;
}
var nick = String(sess.user.nickname || '').trim();
if (nick) {
nameEl.textContent = nick;
subEl.textContent = sess.user.phoneMasked || '编辑个人资料';
subEl.classList.toggle('is-link', !sess.user.phoneMasked);
} else {
nameEl.textContent = '百医可依用户';
subEl.textContent = '编辑个人资料 ›';
subEl.classList.add('is-link');
}
}
var upcoming = userSvc.getUpcomingAppointments();
var upSec = $('upcomingSection');
var upCard = $('upcomingCard');
if (!sess.loggedIn || !upcoming.length) {
upSec.hidden = true;
upCard.innerHTML = '';
} else {
var nearest = upcoming[0];
var isWell = nearest.domain === 'wellness';
var subLine = isWell
? (nearest.projectName + (nearest.durationText ? (' · ' + nearest.durationText) : ''))
: ([nearest.doctorName, nearest.doctorTitle].filter(Boolean).join(' '));
var extraHtml = upcoming.length > 1
? '<button class="reminder-more-bar" type="button" data-open-all-upcoming="1"><span>还有 ' + (upcoming.length - 1) + ' 条其他待赴预约</span><span class="reminder-link"><span>查看全部</span>' + RIGHT_CHEV_SVG + '</span></button>'
: '';
upSec.hidden = false;
upCard.innerHTML =
'<div class="reminder-top">' +
'<span class="reminder-time">' + esc(nearest.dateLabel + ' ' + nearest.timeRange) + '</span>' +
'<span class="reminder-status' + (isWell ? ' is-wellness' : '') + '">' + esc(nearest.statusLabel) + '</span>' +
'</div>' +
'<div class="reminder-inst">' + esc(nearest.institutionName) + '</div>' +
(subLine ? '<div class="reminder-doc">' + esc(subLine) + '</div>' : '') +
'<div class="reminder-foot">' +
'<span class="reminder-patient">就诊人 ' + esc(nearest.patientNameMasked || '本人') + '</span>' +
'<button class="reminder-link" type="button" data-view-apt-domain="' + esc(nearest.domain) + '"><span>查看预约</span>' + RIGHT_CHEV_SVG + '</button>' +
'</div>' +
extraHtml;
}
var unread = sess.loggedIn ? userSvc.getUnreadMessageCount() : 0;
var badgeEl = $('msgUnreadBadge');
if (unread > 0) {
badgeEl.hidden = false;
badgeEl.textContent = unread > 99 ? '99+' : String(unread);
} else {
badgeEl.hidden = true;
badgeEl.textContent = '0';
}
}
function openSheet(title, html) {
$('sheetTitle').textContent = title;
$('sheetBody').innerHTML = html;
$('overlay').hidden = false;
syncBodyLock();
}
function closeSheet() {
$('overlay').hidden = true;
syncBodyLock();
}
function openSubview(key, title, bodyHtml, actionLabel) {
activeSubview = key;
$('subviewTitle').textContent = title;
$('subviewBody').innerHTML = bodyHtml;
var actBtn = $('btnSubviewAction');
if (actionLabel) {
actBtn.textContent = actionLabel;
actBtn.hidden = false;
} else {
actBtn.textContent = '';
actBtn.hidden = true;
}
$('subview').hidden = false;
$('subviewBody').scrollTop = 0;
syncBodyLock();
}
function closeSubview() {
$('subview').hidden = true;
activeSubview = '';
syncBodyLock();
renderMain();
}
function requireLoginOrRun(fn) {
var sess = userSvc.getSession();
if (sess.loggedIn) {
fn();
return;
}
openLoginSheet(fn);
}
function openLoginSheet(onAfterLogin) {
if (userSvc.isProductionMode()) {
openSheet(
'登录百医可依',
'<p class="sheet-note">当前生产环境暂未连接正式微信登录与账号后端服务，暂无法执行登录操作。</p>' +
'<p class="sheet-muted">未登录状态下，您仍可正常浏览医疗机构、医师排班、关于百医可依、机构入驻及本地每日好习惯记录。</p>' +
'<button class="full-outline-btn" type="button" data-close-sheet="1" style="margin-top:12px;">我知道了</button>'
);
return;
}
global.__BYKY_AFTER_LOGIN_CB__ = typeof onAfterLogin === 'function' ? onAfterLogin : null;
openSheet(
'登录百医可依',
'<p class="sheet-note">登录后可查看并管理本人及家人的挂号记录、项目预约、就诊人与收藏信息。</p>' +
'<div class="form-field"><label for="loginNick">昵称</label><input class="form-input" id="loginNick" type="text" maxlength="24" value="林清远" placeholder="请输入昵称（选填）"/></div>' +
'<div class="form-field"><label for="loginPhone">手机号码（脱敏展示）</label><input class="form-input" id="loginPhone" type="tel" maxlength="11" value="13800138000" placeholder="请输入11位手机号"/></div>' +
'<button class="full-primary-btn" type="button" data-do-login="1">登录（体验环境）</button>' +
'<p class="sheet-muted">当前为内部体验环境，登录状态仅保存在本机浏览器中，不会向生产服务器传输任何个人信息。</p>'
);
}
function openEditProfileSheet() {
var sess = userSvc.getSession();
if (!sess.loggedIn || !sess.user) {
openLoginSheet();
return;
}
openSheet(
'编辑个人资料',
'<div class="form-field"><label for="editNick">用户昵称</label><input class="form-input" id="editNick" type="text" maxlength="24" value="' + esc(sess.user.nickname || '') + '" placeholder="请输入您的昵称"/></div>' +
'<div class="form-field"><label for="editPhone">绑定手机号</label><input class="form-input" id="editPhone" type="tel" maxlength="11" value="' + esc(sess.user.phoneMasked || '') + '" placeholder="请输入手机号码"/></div>' +
'<button class="full-primary-btn" type="button" data-save-profile="1">保存资料</button>' +
(userSvc.isProductionMode() ? '<p class="sheet-muted">生产环境需接入正式账号接口后方可保存修改。</p>' : '')
);
}
function renderAppointmentsSubview(domain) {
var isWell = domain === 'wellness';
var title = isWell ? '项目预约' : '挂号记录';
var list = userSvc.getAppointments(domain);
var html = list.length
? list.map(function (a) {
var badgeCls = a.status === 'upcoming'
? (isWell ? 'sub-badge is-gold' : 'sub-badge')
: 'sub-badge is-muted';
var secondLine = isWell
? ('项目：' + a.projectName + (a.durationText ? (' · ' + a.durationText) : '') + (a.priceText ? (' · ' + a.priceText) : ''))
: ('医师：' + a.doctorName + (a.doctorTitle ? (' ' + a.doctorTitle) : '') + (a.department ? (' · ' + a.department) : ''));
return (
'<article class="sub-card" data-apt-id="' + esc(a.appointmentId) + '">' +
'<div class="sub-card-head">' +
'<span class="sub-card-title">' + esc(a.institutionName) + '</span>' +
'<span class="' + badgeCls + '">' + esc(a.statusLabel) + '</span>' +
'</div>' +
'<div class="sub-meta">' + esc(a.serviceTypeLabel) + ' · ' + esc(a.dateLabel + ' ' + a.timeRange) + '</div>' +
'<div class="sub-meta">' + esc(secondLine) + '</div>' +
'<div class="sub-meta">就诊人：' + esc(a.patientNameMasked || '本人') + '</div>' +
(a.status === 'upcoming'
? '<div class="sub-card-actions"><button class="sub-btn is-muted" type="button" data-cancel-apt="' + esc(a.appointmentId) + '" data-cancel-domain="' + esc(domain) + '">取消预约</button></div>'
: '') +
'</article>'
);
}).join('')
: '<div class="sub-empty"><div class="sub-empty-title">暂无' + title + '</div><div class="sub-empty-desc">' +
(isWell ? '您可在「养生保健（非医疗）」或「找机构」中预约养生保健服务项目。' : '您可在「中医·治未病」或「找机构」中选择医疗机构与医师预约挂号。') +
'</div></div>';
var boundaryNote = isWell
? '<p class="mine-footer-note">项目预约为非医疗养生保健服务，与医疗门诊挂号区分管理。</p>'
: '<p class="mine-footer-note">医疗挂号服务由依法执业的医疗机构提供，请按预约时间提前到院。</p>';
openSubview(isWell ? 'projects' : 'registrations', title, html + boundaryNote, '');
}
function renderPatientsSubview() {
var list = userSvc.getPatients();
var html = list.length
? list.map(function (p) {
return (
'<article class="sub-card" data-patient-id="' + esc(p.patientId) + '">' +
'<div class="sub-card-head">' +
'<span class="sub-card-title">' + esc(p.name) + ' <span style="font-weight:400;font-size:13px;color:var(--color-text-secondary);">（' + esc(p.relation) + '）</span></span>' +
(p.isDefault ? '<span class="sub-badge">默认</span>' : '') +
'</div>' +
'<div class="sub-meta">就诊卡号：' + esc(p.cardNoMasked || '待就诊时关联') + '</div>' +
'<div class="sub-meta">关联机构：' + esc(p.linkedInstitutionName || '通用家庭就诊人') + '</div>' +
'<div class="sub-card-actions">' +
'<button class="sub-btn is-muted" type="button" data-remove-patient="' + esc(p.patientId) + '">移除</button>' +
'</div>' +
'</article>'
);
}).join('')
: '<div class="sub-empty"><div class="sub-empty-title">暂无就诊人信息</div><div class="sub-empty-desc">添加本人或家庭成员信息，方便挂号预约与就诊卡管理。</div></div>';
openSubview('patients', '就诊人', html, '添加就诊人');
}
function openAddPatientSheet() {
openSheet(
'添加就诊人',
'<div class="form-field"><label for="patName">就诊人姓名或称呼</label><input class="form-input" id="patName" type="text" maxlength="16" placeholder="例如：张女士"/></div>' +
'<div class="form-field"><label for="patRel">家庭关系</label><input class="form-input" id="patRel" type="text" maxlength="10" value="家人" placeholder="例如：本人、母亲、子女"/></div>' +
'<div class="form-field"><label for="patCard">已有就诊卡号（选填）</label><input class="form-input" id="patCard" type="text" maxlength="24" placeholder="如已有机构就诊卡可填写，将脱敏保存"/></div>' +
'<button class="full-primary-btn" type="button" data-submit-patient="1">保存就诊人</button>'
);
}
function renderMessagesSubview() {
var list = userSvc.getMessages();
var hasUnread = list.some(function (m) { return m.unread; });
var html = list.length
? list.map(function (m) {
return (
'<article class="sub-card" data-msg-id="' + esc(m.messageId) + '">' +
'<div class="sub-card-head">' +
'<span class="sub-card-title">' + esc(m.title) + '</span>' +
(m.unread ? '<span class="sub-badge">未读</span>' : '<span class="sub-badge is-muted">已读</span>') +
'</div>' +
'<div class="sub-meta">' + esc(m.body) + '</div>' +
'<div class="sub-meta" style="color:var(--color-text-muted);font-size:12px;">' + esc(m.timeLabel) + '</div>' +
(m.unread ? '<div class="sub-card-actions"><button class="sub-btn" type="button" data-read-msg="' + esc(m.messageId) + '">标为已读</button></div>' : '') +
'</article>'
);
}).join('')
: '<div class="sub-empty"><div class="sub-empty-title">暂无消息通知</div><div class="sub-empty-desc">预约提醒与就诊通知将显示在这里。</div></div>';
openSubview('messages', '消息通知', html, hasUnread ? '全部已读' : '');
}
function renderFavoritesSubview() {
var list = userSvc.getFavorites();
var html = list.length
? list.map(function (f) {
var typeLabel = f.type === 'doctor' ? '医师' : (f.type === 'institution' ? '机构' : '内容');
return (
'<article class="sub-card">' +
'<div class="sub-card-head">' +
'<span class="sub-card-title">' + esc(f.title) + '</span>' +
'<span class="sub-badge">' + esc(typeLabel) + '</span>' +
'</div>' +
(f.subtitle ? '<div class="sub-meta">' + esc(f.subtitle) + '</div>' : '') +
'<div class="sub-card-actions">' +
'<button class="sub-btn is-muted" type="button" data-unfav-type="' + esc(f.type) + '" data-unfav-id="' + esc(f.id) + '">取消收藏</button>' +
(f.url ? '<a class="sub-btn is-primary" style="display:inline-flex;align-items:center;text-decoration:none;" href="' + esc(f.url) + '">去查看</a>' : '') +
'</div>' +
'</article>'
);
}).join('')
: '<div class="sub-empty"><div class="sub-empty-title">暂无收藏记录</div><div class="sub-empty-desc">在机构详情或医师详情点击收藏后，会显示在这里。</div></div>';
openSubview('favorites', '我的收藏', html, '');
}
function renderHistorySubview() {
var list = userSvc.getBrowseHistory();
var html = list.length
? list.map(function (h) {
var typeLabel = h.type === 'doctor' ? '医师' : (h.type === 'institution' ? '机构' : '内容');
return (
'<article class="sub-card">' +
'<div class="sub-card-head">' +
'<span class="sub-card-title">' + esc(h.title) + '</span>' +
'<span class="sub-badge is-muted">' + esc(typeLabel) + '</span>' +
'</div>' +
(h.subtitle ? '<div class="sub-meta">' + esc(h.subtitle) + '</div>' : '') +
(h.url ? '<div class="sub-card-actions"><a class="sub-btn" style="display:inline-flex;align-items:center;text-decoration:none;" href="' + esc(h.url) + '">再次查看</a></div>' : '') +
'</article>'
);
}).join('')
: '<div class="sub-empty"><div class="sub-empty-title">暂无浏览记录</div><div class="sub-empty-desc">您查看过的医疗机构与医师信息会保存在本机，随时可一键清除。</div></div>';
openSubview('history', '浏览记录', html, list.length ? '清空记录' : '');
}
function renderSelfTestsSubview() {
var list = userSvc.getSelfTestRecords();
var html = list.length
? list.map(function (r) {
return (
'<article class="sub-card">' +
'<div class="sub-card-head">' +
'<span class="sub-card-title">' + esc(r.title) + '</span>' +
'<span class="sub-badge is-muted">' + esc(r.dateLabel) + '</span>' +
'</div>' +
'<div class="sub-meta">' + esc(r.summary) + '</div>' +
'</article>'
);
}).join('')
: '<div class="sub-empty">' +
'<div class="sub-empty-title">暂无已保存的自测记录</div>' +
'<div class="sub-empty-desc">支持承接中医体质、成人体重、长者体重与睡眠自测。仅展示您主动点击保存的记录，平台不会自动生成健康画像。</div>' +
'</div>';
openSubview('selftests', '自测记录', html + '<p class="mine-footer-note">健康自测结果仅供自我了解参考，不作为疾病诊断与治疗依据。</p>', '');
}
function openHabitRecordsModal() {
if (global.BykyHabitUI && global.BykyHabitStore) {
global.BykyHabitUI.openHistoryModal({
store: global.BykyHabitStore,
solarService: global.BykySolarTermService,
assetBase: '../../'
});
} else {
showToast('每日好习惯模块加载中，请稍后重试');
}
}
function renderHelpSubview() {
var html =
'<div class="sub-card">' +
'<div class="sub-card-title">常见问题</div>' +
'<div class="sub-meta"><strong>1. 预约成功后如何就诊？</strong><br/>请按预约时段提前 15 分钟携有效身份证件前往医疗机构前台确认就诊。</div>' +
'<div class="sub-meta"><strong>2. 为什么部分机构暂无法查看排班？</strong><br/>仅已开通并连接实时排班系统的机构会展示可约时段，未连接或暂未开通在线预约的机构可查看基础信息并前往现场或致电咨询。</div>' +
'<div class="sub-meta"><strong>3. 养生保健与医疗机构有什么区别？</strong><br/>养生保健服务属于非医疗保健服务，不提供疾病诊断与治疗；看病调理请选择医疗机构。</div>' +
'</div>' +
'<div class="sub-card">' +
'<div class="sub-card-title">意见反馈</div>' +
'<div class="form-field"><label for="fbContent">请描述您遇到的问题或产品建议</label><textarea class="form-textarea" id="fbContent" maxlength="300" placeholder="例如：某机构地址信息更新建议、预约流程使用体验等"></textarea></div>' +
'<div class="form-field"><label for="fbContact">联系方式（选填）</label><input class="form-input" id="fbContact" type="text" maxlength="40" placeholder="手机号或邮箱，仅用于回访"/></div>' +
'<button class="full-primary-btn" type="button" data-submit-feedback="1">提交反馈</button>' +
'</div>';
openSubview('help', '帮助与反馈', html, '');
}
function renderAboutSheet() {
openSheet(
'关于百医可依',
'<p class="sheet-note"><strong>百医可依</strong>是面向居民的中医与民族医机构信息及预约服务平台，帮助居民查找医疗机构、了解医师与出诊安排、进行预约及管理相关就诊服务。</p>' +
'<p class="sheet-note">平台仅提供医疗机构、医师及服务信息的组织、搜索、预约与就诊服务管理，不提供互联网诊疗，不进行疾病诊断，不提供治疗方案，亦不承诺任何医疗效果。</p>' +
'<p class="sheet-muted">医疗服务由依法取得执业许可或诊所备案的医疗机构及其执业医师提供；养生保健服务属于非医疗服务。</p>'
);
}
function renderSettingsSubview() {
var sess = userSvc.getSession();
var cfg = userSvc.getSettings();
var accountCard = sess.loggedIn
? '<div class="mine-list-card">' +
'<button class="mine-list-row" type="button" data-set-act="editProfile"><span class="mine-list-label">个人资料</span><span class="mine-list-right"><span>' + esc((sess.user && sess.user.nickname) || '百医可依用户') + '</span>' + RIGHT_CHEV_SVG + '</span></button>' +
'<button class="mine-list-row" type="button" data-set-act="editPhone"><span class="mine-list-label">手机号码管理</span><span class="mine-list-right"><span>' + esc((sess.user && sess.user.phoneMasked) || '未绑定') + '</span>' + RIGHT_CHEV_SVG + '</span></button>' +
'</div>'
: '<div class="mine-list-card">' +
'<button class="mine-list-row" type="button" data-set-act="login"><span class="mine-list-label">登录百医可依账号</span><span class="mine-list-right"><span>未登录</span>' + RIGHT_CHEV_SVG + '</span></button>' +
'</div>';
var prefCard =
'<div class="mine-list-card">' +
'<div class="mine-list-row"><span class="mine-list-label">预约提醒通知</span><button class="switch-pill" type="button" role="switch" aria-checked="' + String(Boolean(cfg.bookingReminderEnabled)) + '" data-toggle-setting="bookingReminderEnabled" aria-label="切换预约提醒通知"></button></div>' +
'<div class="mine-list-row"><span class="mine-list-label">排班变动提醒</span><button class="switch-pill" type="button" role="switch" aria-checked="' + String(Boolean(cfg.scheduleChangeNotice)) + '" data-toggle-setting="scheduleChangeNotice" aria-label="切换排班变动提醒"></button></div>' +
'<div class="mine-list-row"><span class="mine-list-label">记录本地浏览足迹</span><button class="switch-pill" type="button" role="switch" aria-checked="' + String(Boolean(cfg.personalizedBrowseHistory)) + '" data-toggle-setting="personalizedBrowseHistory" aria-label="切换本地浏览足迹"></button></div>' +
'</div>';
var legalCard =
'<div class="mine-list-card">' +
'<button class="mine-list-row" type="button" data-set-act="userAgreement"><span class="mine-list-label">用户协议</span><span class="mine-list-right">' + RIGHT_CHEV_SVG + '</span></button>' +
'<button class="mine-list-row" type="button" data-set-act="privacyPolicy"><span class="mine-list-label">隐私政策</span><span class="mine-list-right">' + RIGHT_CHEV_SVG + '</span></button>' +
'<button class="mine-list-row" type="button" data-set-act="clearBrowse"><span class="mine-list-label">清除浏览记录</span><span class="mine-list-right">' + RIGHT_CHEV_SVG + '</span></button>' +
(sess.loggedIn ? '<button class="mine-list-row" type="button" data-set-act="deleteAccount"><span class="mine-list-label">账号注销说明</span><span class="mine-list-right">' + RIGHT_CHEV_SVG + '</span></button>' : '') +
'</div>';
var logoutHtml = sess.loggedIn
? '<button class="full-danger-btn" type="button" data-set-act="logout">退出登录</button>'
: '';
openSubview('settings', '设置', accountCard + prefCard + legalCard + logoutHtml, '');
}
$('btnProfileHeader').addEventListener('click', function () {
var sess = userSvc.getSession();
if (!sess.loggedIn) openLoginSheet();
else openEditProfileSheet();
});
$('btnSettings').addEventListener('click', renderSettingsSubview);
$('btnSubviewBack').addEventListener('click', closeSubview);
$('btnSubviewAction').addEventListener('click', function () {
if (activeSubview === 'patients') {
openAddPatientSheet();
} else if (activeSubview === 'messages') {
userSvc.markMessageRead();
renderMessagesSubview();
renderMain();
showToast('已全部标为已读');
} else if (activeSubview === 'history') {
userSvc.clearBrowseHistory();
renderHistorySubview();
showToast('已清除浏览记录');
}
});
$('upcomingCard').addEventListener('click', function (e) {
if (e.target.closest('[data-open-all-upcoming]')) {
renderAppointmentsSubview('medical');
return;
}
var link = e.target.closest('[data-view-apt-domain]');
if (link) {
renderAppointmentsSubview(link.dataset.viewAptDomain === 'wellness' ? 'wellness' : 'medical');
}
});
document.addEventListener('click', function (e) {
var actBtn = e.target.closest('[data-mine-act]');
if (!actBtn) return;
var a = actBtn.dataset.mineAct;
if (a === 'registrations') requireLoginOrRun(function () { renderAppointmentsSubview('medical'); });
else if (a === 'projects') requireLoginOrRun(function () { renderAppointmentsSubview('wellness'); });
else if (a === 'patients') requireLoginOrRun(renderPatientsSubview);
else if (a === 'messages') requireLoginOrRun(renderMessagesSubview);
else if (a === 'favorites') requireLoginOrRun(renderFavoritesSubview);
else if (a === 'history') renderHistorySubview();
else if (a === 'selftests') requireLoginOrRun(renderSelfTestsSubview);
else if (a === 'habits') openHabitRecordsModal();
else if (a === 'help') renderHelpSubview();
else if (a === 'about') renderAboutSheet();
});
$('subviewBody').addEventListener('click', function (e) {
var cancelBtn = e.target.closest('[data-cancel-apt]');
if (cancelBtn) {
var res = userSvc.cancelAppointment(cancelBtn.dataset.cancelApt);
showToast(res.message || '操作已完成');
renderAppointmentsSubview(cancelBtn.dataset.cancelDomain || 'medical');
renderMain();
return;
}
var rmPat = e.target.closest('[data-remove-patient]');
if (rmPat) {
userSvc.removePatient(rmPat.dataset.removePatient);
renderPatientsSubview();
showToast('已移除就诊人');
return;
}
var readMsg = e.target.closest('[data-read-msg]');
if (readMsg) {
userSvc.markMessageRead(readMsg.dataset.readMsg);
renderMessagesSubview();
renderMain();
return;
}
var unfav = e.target.closest('[data-unfav-id]');
if (unfav) {
userSvc.toggleFavorite({ type: unfav.dataset.unfavType, id: unfav.dataset.unfavId });
renderFavoritesSubview();
showToast('已取消收藏');
return;
}
if (e.target.closest('[data-submit-feedback]')) {
var content = $('fbContent') ? $('fbContent').value : '';
var contact = $('fbContact') ? $('fbContact').value : '';
var fbRes = userSvc.submitFeedback(content, contact);
showToast(fbRes.message || '提交完成');
if (fbRes.ok && $('fbContent')) $('fbContent').value = '';
return;
}
var swBtn = e.target.closest('[data-toggle-setting]');
if (swBtn) {
var key = swBtn.dataset.toggleSetting;
var nextVal = swBtn.getAttribute('aria-checked') !== 'true';
var sRes = userSvc.updateSetting(key, nextVal);
if (sRes.ok) {
swBtn.setAttribute('aria-checked', String(nextVal));
showToast('设置已更新');
} else {
showToast(sRes.message || '暂无法修改设置');
}
return;
}
var setBtn = e.target.closest('[data-set-act]');
if (setBtn) {
var sa = setBtn.dataset.setAct;
if (sa === 'login') openLoginSheet(renderSettingsSubview);
else if (sa === 'editProfile' || sa === 'editPhone') openEditProfileSheet();
else if (sa === 'clearBrowse') {
userSvc.clearBrowseHistory();
showToast('已清除本机浏览记录');
} else if (sa === 'userAgreement') {
openSheet('用户协议', '<p class="sheet-note">百医可依为您提供中医与民族医机构信息查询、医师排班浏览、预约及就诊服务管理。请如实填写就诊人信息并遵守各执业医疗机构的挂号与取消规则。</p><p class="sheet-muted">平台不提供互联网诊疗服务，不替代线下执业医师面对面诊疗评估。</p>');
} else if (sa === 'privacyPolicy') {
openSheet('隐私政策', '<p class="sheet-note">我们严格遵循最小必要原则处理您的预约与就诊人信息。健康自测记录仅在您主动点击保存时记录，绝不自动构建健康画像或向无关第三方提供您的个人健康数据。</p><p class="sheet-muted">您可随时在本页面清除本地浏览记录或联系管理团队行使隐私权利。</p>');
} else if (sa === 'deleteAccount') {
openSheet('账号注销说明', '<p class="sheet-note">' + (userSvc.isProductionMode()
? '正式生产环境的账号注销需由后端账号与预约合规接口核验无未完成预约后执行，当前暂未接入后端注销接口。'
: '当前为内部体验环境，不涉及真实生产账号与个人信息存储；您可以直接点击「退出登录」切换回未登录状态。') + '</p>');
} else if (sa === 'logout') {
var lRes = userSvc.logout();
if (lRes.ok) {
closeSubview();
renderMain();
showToast('已退出登录');
} else {
showToast(lRes.message || '当前暂无法退出');
}
}
}
});
$('sheetBody').addEventListener('click', function (e) {
if (e.target.closest('[data-close-sheet]')) {
closeSheet();
return;
}
if (e.target.closest('[data-do-login]')) {
var nick = $('loginNick') ? $('loginNick').value : '';
var phone = $('loginPhone') ? $('loginPhone').value : '';
var res = userSvc.loginPreview({ nickname: nick, phone: phone });
if (res.ok) {
closeSheet();
renderMain();
showToast('登录成功');
var cb = global.__BYKY_AFTER_LOGIN_CB__;
global.__BYKY_AFTER_LOGIN_CB__ = null;
if (typeof cb === 'function') cb();
} else {
showToast(res.message || '登录失败');
}
return;
}
if (e.target.closest('[data-save-profile]')) {
var nextNick = $('editNick') ? $('editNick').value : '';
var nextPhone = $('editPhone') ? $('editPhone').value : '';
var uRes = userSvc.updateProfile({ nickname: nextNick, phone: nextPhone });
if (uRes.ok) {
closeSheet();
renderMain();
if (activeSubview === 'settings') renderSettingsSubview();
showToast('个人资料已更新');
} else {
showToast(uRes.message || '保存失败');
}
return;
}
if (e.target.closest('[data-submit-patient]')) {
var pRes = userSvc.addPatient({
name: $('patName') ? $('patName').value : '',
relation: $('patRel') ? $('patRel').value : '家人',
cardNo: $('patCard') ? $('patCard').value : ''
});
if (pRes.ok) {
closeSheet();
renderPatientsSubview();
showToast('已添加就诊人');
} else {
showToast(pRes.message || '添加失败');
}
}
});
$('btnSheetClose').addEventListener('click', closeSheet);
$('overlay').addEventListener('click', function (e) {
if (e.target === $('overlay')) closeSheet();
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape') {
if (!$('overlay').hidden) closeSheet();
else if (!$('subview').hidden) closeSubview();
}
});
$('navHome').addEventListener('click', function () {
global.location.href = '../../index.html';
});
$('navFind').addEventListener('click', function () {
global.location.href = '../institutions/index.html?from=tab&city=' + encodeURIComponent(selectedCity);
});
$('navMine').addEventListener('click', function () {
if (!$('subview').hidden) closeSubview();
global.scrollTo({ top: 0, behavior: 'smooth' });
});
global.addEventListener('pageshow', renderMain);
global.BYKY_MINE_PAGE = {
render: renderMain,
openSubview: function (key) {
var btn = document.querySelector('[data-mine-act="' + key + '"]');
if (btn) btn.click();
}
};
renderMain();
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', mountMinePage);
} else {
mountMinePage();
}
})(typeof window !== 'undefined' ? window : globalThis);
