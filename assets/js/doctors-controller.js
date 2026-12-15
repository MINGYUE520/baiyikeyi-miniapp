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
var CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
var DOC_AVATAR_PLACEHOLDER_SVG = '<svg aria-hidden="true"><use href="#ic-doc-user"/></svg>';
function mountDoctorsPage() {
var instSvc = global.BYKYInstitutionService;
var taxonomy = global.BYKYTaxonomy;
var avail = global.BYKYBookingAvailability;
var adapter = global.BYKYDataAdapter;
var userSvc = global.BYKYUserService;
if (!instSvc || !taxonomy) return;
var sp = new URLSearchParams(global.location.search || '');
var state = {
institutionId: String(sp.get('institutionId') || '').trim(),
directionId: String(sp.get('directionId') || '').trim(),
directionName: String(sp.get('directionName') || '').trim(),
city: String(sp.get('city') || '').trim() || instSvc.getInitialCity('').city,
from: String(sp.get('from') || '').trim(),
focusDoctorId: String(sp.get('doctorId') || '').trim(),
simError: sp.get('simError') === '1',
mode: (sp.get('directionId') || sp.get('directionName')) ? 'matched' : 'all',
bookableFirst: sp.get('sort') === 'bookable'
};
var currentInst = null;
var allInstDoctors = [];
var currentMatchResult = null;
var activeDetailDoctor = null;
var detailOriginScroll = 0;
var selectedPatientId = '';
var bookingInFlight = false;
var toastTimer = null;
function showToast(msg) {
var t = $('toast');
if (!t) return;
t.textContent = msg;
t.hidden = false;
clearTimeout(toastTimer);
toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
}
function syncScrollLock() {
var ovOpen = $('overlay') && !$('overlay').hidden;
var detOpen = $('doctorDetailView') && !$('doctorDetailView').hidden;
document.body.style.overflow = (ovOpen || detOpen) ? 'hidden' : '';
}
function computeDoctorBookingStatus(doc) {
if (!avail || typeof avail.resolveMedicalBookingStatus !== 'function') {
return {
code: 'no_slots',
line1: '暂无可约排班',
hasBookableSlots: false,
sortMinutes: 9999999
};
}
var res = avail.resolveMedicalBookingStatus({
institutionId: currentInst ? currentInst.institutionId : state.institutionId,
doctors: [doc],
onlineBookingEnabled: currentInst ? currentInst.onlineBookingEnabled : true,
loadState: currentInst ? (currentInst.scheduleLoadState || 'ready') : 'ready',
dateRange: 'all'
});
var label = res.hasBookableSlots && res.earliestSlot
? (res.earliestSlot.isToday
? ('今日 ' + (res.earliestSlot.hasExactTime ? res.earliestSlot.hhmm + ' 起可约' : res.earliestSlot.periodLabel + '可约'))
: res.line1)
: (res.line1 || '暂无可约排班');
return Object.assign({}, res, { singleDoctorLabel: label });
}
function loadInstitutionAndDoctors() {
if (state.simError) {
currentInst = null;
allInstDoctors = [];
renderAll();
return;
}
currentInst = state.institutionId
? instSvc.getInstitutionById(state.institutionId, 'medical')
: null;
if (!currentInst) {
allInstDoctors = [];
renderAll();
return;
}
state.city = currentInst.city || state.city;
var schDocs = (currentInst.schedule && Array.isArray(currentInst.schedule.allDoctors))
? currentInst.schedule.allDoctors
: [];
var rawDocs = taxonomy.getInstitutionDoctorsRaw(currentInst);
var rawById = Object.create(null);
rawDocs.forEach(function (d) { rawById[d.doctorId] = d; });
if (schDocs.length) {
allInstDoctors = schDocs.map(function (d) {
var r = rawById[d.doctorId || d.id] || {};
var merged = Object.assign({}, r, d, {
doctorId: d.doctorId || d.id,
department: d.department || r.department || (Array.isArray(currentInst.licensedDepartments) && currentInst.licensedDepartments[0]) || '',
approvedDirectionIds: (Array.isArray(d.approvedDirectionIds) && d.approvedDirectionIds.length) ? d.approvedDirectionIds : (r.approvedDirectionIds || []),
publicDirectionNames: (Array.isArray(d.publicDirectionNames) && d.publicDirectionNames.length) ? d.publicDirectionNames : (d.directions || r.publicDirectionNames || []),
slots: Array.isArray(d.slots) ? d.slots : (r.slots || [])
});
merged.bookingStatus = computeDoctorBookingStatus(merged);
return merged;
});
} else {
allInstDoctors = rawDocs.map(function (d) {
var copy = Object.assign({}, d);
copy.bookingStatus = computeDoctorBookingStatus(copy);
return copy;
});
}
renderAll();
if (state.focusDoctorId) {
var targetDoc = allInstDoctors.find(function (d) { return d.doctorId === state.focusDoctorId; });
if (targetDoc) {
state.focusDoctorId = '';
openDoctorDetail(targetDoc, false);
}
}
}
function updateUrlSilently() {
try {
var qs = new URLSearchParams();
if (state.institutionId) qs.set('institutionId', state.institutionId);
if (state.directionId) qs.set('directionId', state.directionId);
if (state.directionName) qs.set('directionName', state.directionName);
if (state.city) qs.set('city', state.city);
if (state.from) qs.set('from', state.from);
global.history.replaceState(null, '', '?' + qs.toString());
} catch (e) {}
}
function renderContextHeader(displayList) {
var ctxEl = $('docContextCard');
if (state.simError || !currentInst) {
ctxEl.hidden = true;
return;
}
ctxEl.hidden = false;
var stdCat = taxonomy.resolveStandardCategory(currentInst);
var dirItems = Array.isArray(currentInst.directionItems) ? currentInst.directionItems : taxonomy.resolveInstitutionDirections(currentInst);
var hasDir = Boolean(state.directionId || state.directionName);
var dirLabel = state.directionName || state.directionId || '';
var countTxt = '';
if (allInstDoctors.length > 0) {
if (state.mode === 'all' || !hasDir) {
countTxt = '本机构共 ' + allInstDoctors.length + ' 位医师';
} else if (currentMatchResult && currentMatchResult.hasExactMatch) {
countTxt = '共找到 ' + currentMatchResult.matchedDoctors.length + ' 位相关医师';
} else if (currentMatchResult && currentMatchResult.hasDepartmentFallback) {
countTxt = '共找到 ' + currentMatchResult.matchedDoctors.length + ' 位相关科室医师';
} else {
countTxt = '暂无精确匹配医师';
}
}
var switcherHtml = dirItems.length
? '<div class="doc-dir-switcher" role="group" aria-label="切换本机构接诊方向">' +
dirItems.map(function (d) {
var active = hasDir && (
(state.directionId && d.id === state.directionId) ||
(state.directionName && d.name === state.directionName)
);
return '<button class="doc-switch-chip' + (active ? ' is-active' : '') + '" type="button" data-switch-dir-id="' + esc(d.id) + '" data-switch-dir-name="' + esc(d.name) + '">' + esc(d.name) + '</button>';
}).join('') +
'</div>'
: '';
ctxEl.innerHTML =
'<div class="doc-ctx-top">' +
'<div class="doc-ctx-inst-wrap">' +
'<h2 class="doc-ctx-inst">' + esc(currentInst.name) + '</h2>' +
(stdCat.visible ? '<span class="doc-ctx-cat">' + esc(stdCat.name) + '</span>' : '') +
'</div>' +
'</div>' +
'<div class="doc-ctx-summary">' +
'<span class="doc-ctx-dir">' + (hasDir ? ('接诊方向：<strong>' + esc(dirLabel) + '</strong>') : '当前机构全部出诊医师') + '</span>' +
(countTxt ? '<span class="doc-ctx-count">' + esc(countTxt) + '</span>' : '') +
'</div>' +
switcherHtml;
}
function renderFilterControls() {
var hasDir = Boolean(state.directionId || state.directionName);
var showFilters = !state.simError && Boolean(currentInst) && allInstDoctors.length > 0;
$('docFilterRow').hidden = !showFilters;
if (!showFilters) return;
$('btnModeMatched').hidden = !hasDir;
$('btnModeMatched').classList.toggle('is-active', state.mode === 'matched' && hasDir);
$('btnModeMatched').setAttribute('aria-pressed', String(state.mode === 'matched' && hasDir));
$('btnModeAll').classList.toggle('is-active', state.mode === 'all' || !hasDir);
$('btnModeAll').setAttribute('aria-pressed', String(state.mode === 'all' || !hasDir));
$('btnSortBookable').classList.toggle('is-active', state.bookableFirst);
$('btnSortBookable').setAttribute('aria-pressed', String(state.bookableFirst));
}
function renderDoctorCard(doc, isDeptFallback) {
var status = doc.bookingStatus || computeDoctorBookingStatus(doc);
var avatarHtml = doc.avatarUrl
? '<img src="' + esc(doc.avatarUrl) + '" alt="' + esc(doc.name) + '头像" loading="lazy" decoding="async" onerror="this.parentNode.innerHTML=window.__BYKY_DOC_FALLBACK_SVG__"/>'
: DOC_AVATAR_PLACEHOLDER_SVG;
var dirNames = Array.isArray(doc.publicDirectionNames) && doc.publicDirectionNames.length
? doc.publicDirectionNames
: [];
var targetDirName = state.directionName || '';
var dirsHtml = dirNames.length
? '<div class="doc-dirs-row" aria-label="经核验的接诊方向">' +
dirNames.slice(0, 5).map(function (dn) {
var isHit = Boolean(targetDirName && dn === targetDirName && !isDeptFallback);
return '<span class="doc-dir-tag' + (isHit ? ' is-matched' : '') + '">' + esc(dn) + '</span>';
}).join('') +
'</div>'
: '';
var orgLine = [currentInst ? currentInst.name : doc.institutionName, doc.department].filter(Boolean).join(' · ');
var isBookable = Boolean(status.hasBookableSlots);
var ctaLabel = isBookable ? '去预约' : '查看详情';
var ctaCls = 'doc-book-cta' + (isBookable ? '' : ' is-outline');
return (
'<article class="doc-card" data-doctor-id="' + esc(doc.doctorId) + '" data-institution-id="' + esc(currentInst ? currentInst.institutionId : state.institutionId) + '" data-match-level="' + esc(doc.matchLevel || 'all') + '">' +
'<div class="doc-card-top" role="button" tabindex="0" data-open-doc="' + esc(doc.doctorId) + '" aria-label="查看' + esc(doc.name) + '详情">' +
'<div class="doc-avatar">' + avatarHtml + '</div>' +
'<div class="doc-card-info">' +
'<div class="doc-name-line">' +
'<span class="doc-name">' + esc(doc.name) + '</span>' +
(doc.title ? '<span class="doc-title">' + esc(doc.title) + '</span>' : '') +
(isDeptFallback ? '<span class="doc-match-badge">相关科室医师</span>' : '') +
'</div>' +
(orgLine ? '<div class="doc-org-line">' + esc(orgLine) + '</div>' : '') +
dirsHtml +
'</div>' +
'</div>' +
'<div class="doc-card-foot">' +
'<span class="doc-slot-status' + (isBookable ? '' : ' is-muted') + '">' + esc(status.singleDoctorLabel || '暂无可约排班') + '</span>' +
'<button class="' + ctaCls + '" type="button" data-book-doc="' + esc(doc.doctorId) + '" data-book-scroll="' + (isBookable ? '1' : '0') + '">' +
'<span>' + ctaLabel + '</span>' + CHEV_SVG +
'</button>' +
'</div>' +
'</article>'
);
}
function renderAll() {
var listEl = $('docList');
var deptNoticeEl = $('deptNotice');
var moreBtn = $('btnMoreInsts');
var hasDir = Boolean(state.directionId || state.directionName);
if (state.simError) {
renderContextHeader([]);
renderFilterControls();
deptNoticeEl.hidden = true;
moreBtn.hidden = true;
listEl.innerHTML =
'<section class="doc-state-card" data-state="load_error" role="alert">' +
'<div class="doc-state-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></svg></div>' +
'<h2 class="doc-state-title">暂时无法获取医师信息</h2>' +
'<p class="doc-state-desc">网络或服务响应异常，请重新加载或返回查看机构详情。</p>' +
'<div class="doc-state-actions">' +
'<button class="doc-state-btn is-primary" type="button" data-state-act="retryLoad">重新加载</button>' +
'<button class="doc-state-btn is-outline" type="button" data-state-act="goInstDetail">返回机构详情</button>' +
'</div>' +
'</section>';
return;
}
if (!currentInst) {
renderContextHeader([]);
renderFilterControls();
deptNoticeEl.hidden = true;
moreBtn.hidden = !hasDir;
listEl.innerHTML =
'<section class="doc-state-card" data-state="no_institution">' +
'<div class="doc-state-ico">' + DOC_AVATAR_PLACEHOLDER_SVG + '</div>' +
'<h2 class="doc-state-title">该机构暂未展示医师信息</h2>' +
'<p class="doc-state-desc">可返回上一页或查看更多相关医疗机构。</p>' +
'<div class="doc-state-actions">' +
'<button class="doc-state-btn is-outline" type="button" data-state-act="goBack">返回上一页</button>' +
'</div>' +
'</section>';
return;
}
currentMatchResult = hasDir
? taxonomy.matchDoctorsForDirection({
institution: currentInst,
doctors: allInstDoctors,
directionId: state.directionId,
directionName: state.directionName
})
: {
matchedDoctors: allInstDoctors,
matchLevel: 'all',
hasExactMatch: true,
hasDepartmentFallback: false,
totalInstitutionDoctors: allInstDoctors.length
};
var displayList = (state.mode === 'matched' && hasDir)
? currentMatchResult.matchedDoctors.slice()
: allInstDoctors.slice();
if (state.bookableFirst) {
displayList.sort(function (a, b) {
var ba = a.bookingStatus && a.bookingStatus.hasBookableSlots ? 0 : 1;
var bb = b.bookingStatus && b.bookingStatus.hasBookableSlots ? 0 : 1;
if (ba !== bb) return ba - bb;
var ma = (a.bookingStatus && a.bookingStatus.sortMinutes) || 9999999;
var mb = (b.bookingStatus && b.bookingStatus.sortMinutes) || 9999999;
return ma - mb;
});
}
renderContextHeader(displayList);
renderFilterControls();
if (hasDir) {
moreBtn.hidden = false;
$('moreInstsTitle').textContent = '查看更多「' + (state.directionName || state.directionId) + '」相关机构';
$('moreInstsSub').textContent = '在' + state.city + '范围内查找更多具备该接诊方向的医疗机构';
} else {
moreBtn.hidden = false;
$('moreInstsTitle').textContent = '查看更多相关机构';
$('moreInstsSub').textContent = '前往找机构查看' + state.city + '更多医疗机构';
}
if (!allInstDoctors.length) {
deptNoticeEl.hidden = true;
listEl.innerHTML =
'<section class="doc-state-card" data-state="no_public_doctors">' +
'<div class="doc-state-ico">' + DOC_AVATAR_PLACEHOLDER_SVG + '</div>' +
'<h2 class="doc-state-title">该机构暂未展示医师信息</h2>' +
'<p class="doc-state-desc">' + esc(currentInst.name) + '当前暂无公开医师排班信息，您可查看机构详情了解现场挂号方式。</p>' +
'<div class="doc-state-actions">' +
'<button class="doc-state-btn is-primary" type="button" data-state-act="goInstDetail">查看机构详情</button>' +
(hasDir ? '<button class="doc-state-btn is-outline" type="button" data-state-act="goMoreInsts">查看更多相关机构</button>' : '') +
'</div>' +
'</section>';
return;
}
if (state.mode === 'matched' && hasDir && !displayList.length) {
deptNoticeEl.hidden = true;
listEl.innerHTML =
'<section class="doc-state-card" data-state="no_matched_doctors">' +
'<div class="doc-state-ico">' + DOC_AVATAR_PLACEHOLDER_SVG + '</div>' +
'<h2 class="doc-state-title">暂未找到接诊方向明确匹配的医师</h2>' +
'<p class="doc-state-desc">' + esc(currentInst.name) + '当前暂无经核验明确标注「' + esc(state.directionName || state.directionId) + '」的医师，您可查看本机构全部医师或比较同城其他相关机构。</p>' +
'<div class="doc-state-actions">' +
'<button class="doc-state-btn is-primary" type="button" data-state-act="showAllDoctors">查看本机构全部医师</button>' +
'<button class="doc-state-btn is-outline" type="button" data-state-act="goMoreInsts">查看更多相关机构</button>' +
'</div>' +
'</section>';
return;
}
var isDeptOnly = Boolean(state.mode === 'matched' && hasDir && currentMatchResult.hasDepartmentFallback && !currentMatchResult.hasExactMatch);
if (isDeptOnly) {
deptNoticeEl.hidden = false;
deptNoticeEl.innerHTML = '<strong>相关科室医师</strong>：本机构暂无明确标注该单项病症的医师，以下为相关核准科室出诊医师供参考，具体接诊范围以医师面诊评估为准。';
} else {
deptNoticeEl.hidden = true;
}
listEl.innerHTML = displayList.map(function (doc) {
return renderDoctorCard(doc, isDeptOnly || doc.matchLevel === 'department');
}).join('');
}
function renderDoctorDetail(doc) {
var instName = currentInst ? currentInst.name : doc.institutionName;
var instAddr = currentInst ? currentInst.address : '';
var avatarHtml = doc.avatarUrl
? '<img src="' + esc(doc.avatarUrl) + '" alt="' + esc(doc.name) + '头像" onerror="this.parentNode.innerHTML=window.__BYKY_DOC_FALLBACK_SVG__"/>'
: DOC_AVATAR_PLACEHOLDER_SVG;
var isFav = Boolean(userSvc && typeof userSvc.isFavorited === 'function' && userSvc.isFavorited('doctor', doc.doctorId));
var dirsHtml = (doc.publicDirectionNames || []).length
? '<div class="doc-dirs-row">' +
doc.publicDirectionNames.map(function (dn) {
var hit = Boolean(state.directionName && dn === state.directionName);
return '<span class="doc-dir-tag' + (hit ? ' is-matched' : '') + '">' + esc(dn) + '</span>';
}).join('') +
'</div>'
: '';
var slots = Array.isArray(doc.slots) ? doc.slots : [];
var activeSlots = slots.filter(function (sl) { return sl && sl.remainingCount > 0 && sl.isValidNow !== false; });
var slotsHtml = '';
if (slots.length) {
slotsHtml = '<div class="slot-list">' + slots.map(function (sl) {
var full = (Number(sl.remainingCount) || 0) <= 0;
var expired = !full && sl.isValidNow === false;
var disabled = full || expired;
var label = sl.detailFullLabel || ((sl.dateLabel || '') + ' ' + (sl.timeLabel || ''));
var periodTxt = sl.period ? ('（' + sl.period + '）') : '';
var feeTxt = sl.resolvedFeeText ? (' · ' + sl.resolvedFeeText) : '';
var sub = full ? '号源已约满' : (expired ? '已过预约截止时间' : ('余 ' + sl.remainingCount + ' 席' + feeTxt));
var btnTxt = full ? '已约满' : (expired ? '已截止' : '预约');
return (
'<div class="slot-item" data-slot-id="' + esc(sl.slotId) + '">' +
'<div class="slot-item-info">' +
'<strong>' + esc(label + periodTxt) + '</strong>' +
'<small>' + esc(sub) + '</small>' +
'</div>' +
'<button class="slot-btn' + (disabled ? ' is-full' : '') + '" type="button" ' +
(disabled ? 'disabled' : 'data-pick-slot="' + esc(sl.slotId) + '" data-slot-label="' + esc(label) + '" data-slot-rem="' + sl.remainingCount + '"') + '>' +
btnTxt +
'</button>' +
'</div>'
);
}).join('') + '</div>';
} else {
slotsHtml =
'<p class="doc-state-desc" style="text-align:left;max-width:none;">当前预约开放周期内暂无可约排班。</p>';
}
var noValidNotice = !activeSlots.length
? '<div class="doc-state-actions" style="justify-content:flex-start;margin-top:10px;">' +
'<button class="doc-state-btn is-outline" type="button" data-state-act="goMoreInsts">查看其他相关机构</button>' +
'</div>'
: '';
$('docDetailNavTitle').textContent = doc.name + ' · 排班预约';
$('doctorDetailScroll').innerHTML =
'<section class="detail-card">' +
'<div class="detail-doc-hero">' +
'<div class="doc-avatar">' + avatarHtml + '</div>' +
'<div class="doc-card-info">' +
'<div class="doc-name-line">' +
'<span class="doc-name">' + esc(doc.name) + '</span>' +
(doc.title ? '<span class="doc-title">' + esc(doc.title) + '</span>' : '') +
'<button class="doc-fav-btn' + (isFav ? ' is-fav' : '') + '" type="button" data-toggle-fav-doc="' + esc(doc.doctorId) + '" aria-pressed="' + String(isFav) + '">' + (isFav ? '已收藏' : '收藏') + '</button>' +
'</div>' +
'<div class="doc-org-line">' + esc([instName, doc.department, doc.experienceText].filter(Boolean).join(' · ')) + '</div>' +
dirsHtml +
'</div>' +
'</div>' +
(doc.bio ? '<p class="detail-doc-bio">' + esc(doc.bio) + '</p>' : '') +
'</section>' +
'<section class="detail-card" id="docDetailScheduleSec" data-locked-institution-id="' + esc(currentInst ? currentInst.institutionId : state.institutionId) + '" data-locked-site-id="' + esc(doc.siteId || '') + '" data-locked-doctor-id="' + esc(doc.doctorId) + '">' +
'<h3>当前机构排班与号源</h3>' +
'<div class="detail-site-lock">' +
'<strong>执业点：' + esc(instName) + '</strong>' +
(instAddr ? '<span>地址：' + esc(instAddr) + '</span>' : '') +
(doc.feeInfo && doc.feeInfo.showFee ? '<span>' + esc(doc.feeInfo.feeText) + '</span>' : '') +
'</div>' +
slotsHtml +
noValidNotice +
'<p class="sheet-footnote">列表中展示的可约时间不构成号源锁定；提交预约前将实时二次校验号源余量与截止时间。</p>' +
'</section>';
}
function openDoctorDetail(doc, scrollToSchedule) {
if (!doc) return;
detailOriginScroll = global.scrollY || 0;
activeDetailDoctor = doc;
if (userSvc && typeof userSvc.recordBrowse === 'function') {
userSvc.recordBrowse({
type: 'doctor',
id: doc.doctorId,
title: doc.name + (doc.title ? (' · ' + doc.title) : ''),
subtitle: (currentInst ? currentInst.name : doc.institutionName) + (doc.department ? (' · ' + doc.department) : ''),
url: '../doctors/index.html?institutionId=' + encodeURIComponent(currentInst ? currentInst.institutionId : state.institutionId) + '&doctorId=' + encodeURIComponent(doc.doctorId) + '&city=' + encodeURIComponent(state.city) + '&from=mine'
});
}
renderDoctorDetail(doc);
$('doctorDetailView').hidden = false;
syncScrollLock();
if (scrollToSchedule) {
setTimeout(function () {
var sec = $('docDetailScheduleSec');
if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}, 40);
} else {
$('doctorDetailScroll').scrollTop = 0;
}
}
function closeDoctorDetail() {
$('doctorDetailView').hidden = true;
activeDetailDoctor = null;
syncScrollLock();
global.scrollTo(0, detailOriginScroll);
}
function openBookingConfirmSheet(slotId, slotLabel, rem) {
if (!activeDetailDoctor || !currentInst) return;
var freshInst = instSvc.refreshSingleInstitution(currentInst.institutionId, 'medical', 'all', {});
var freshDoc = freshInst && freshInst.schedule && Array.isArray(freshInst.schedule.allDoctors)
? freshInst.schedule.allDoctors.find(function (d) { return (d.doctorId || d.id) === activeDetailDoctor.doctorId; })
: null;
var matchedSlot = null;
var freshRem = rem;
if (freshDoc && Array.isArray(freshDoc.slots)) {
freshDoc.slots.forEach(function (sl) {
if (sl.slotId === slotId) {
matchedSlot = sl;
freshRem = sl.remainingCount;
}
});
}
if (freshRem <= 0 || (matchedSlot && matchedSlot.isValidNow === false)) {
if (freshDoc) {
activeDetailDoctor.slots = freshDoc.slots;
renderDoctorDetail(activeDetailDoctor);
}
showToast(freshRem <= 0 ? '该时段号源刚刚约满，请选择其他时段' : '该时段已过预约截止时间');
return;
}
var patients = userSvc && typeof userSvc.getPatients === 'function' ? userSvc.getPatients() : [];
if (patients.length && !patients.some(function (p) { return p.patientId === selectedPatientId; })) {
selectedPatientId = patients[0].patientId;
}
var patientPickerHtml = patients.length
? '<div class="patient-picker">' +
'<span class="patient-picker-label">选择就诊人</span>' +
'<div class="patient-chips" id="patientChips">' +
patients.map(function (p) {
var on = p.patientId === selectedPatientId;
return '<button class="patient-chip' + (on ? ' is-selected' : '') + '" type="button" data-pick-patient="' + esc(p.patientId) + '">' + esc(p.name) + '（' + esc(p.relation) + '）</button>';
}).join('') +
'</div>' +
'</div>'
: '';
$('sheetTitle').textContent = '确认预约挂号';
$('sheetBody').innerHTML =
'<div class="sheet-info-box">' +
'<strong>' + esc(activeDetailDoctor.name) + ' · ' + esc(activeDetailDoctor.title || '医师') + '</strong>' +
'<div>就诊机构：' + esc(currentInst.name) + '</div>' +
(activeDetailDoctor.department ? '<div>就诊科室：' + esc(activeDetailDoctor.department) + '</div>' : '') +
'<div>预约时段：' + esc(slotLabel) + '（余 ' + freshRem + ' 席）</div>' +
(matchedSlot && matchedSlot.resolvedFeeText ? '<div>' + esc(matchedSlot.resolvedFeeText) + '</div>' : '') +
'</div>' +
patientPickerHtml +
'<p class="sheet-footnote">预约确认前已再次核验实时号源与当前执业机构排班，列表中展示的可约时间不构成号源锁定。</p>';
$('sheetFoot').innerHTML =
'<button class="btn-reset" type="button" data-sheet-act="cancel">取消</button>' +
'<button class="btn-confirm" type="button" data-sheet-act="confirmBook" data-slot-id="' + esc(slotId) + '" data-slot-rem="' + freshRem + '">确认预约</button>';
$('overlay').hidden = false;
syncScrollLock();
}
function closeSheet() {
$('overlay').hidden = true;
bookingInFlight = false;
syncScrollLock();
}
function goMoreRelatedInstitutions() {
var qs = new URLSearchParams({
category: 'medical',
city: state.city,
from: 'doctors'
});
if (state.directionId) qs.set('directionId', state.directionId);
if (state.directionName) qs.set('directionName', state.directionName);
global.location.href = '../institutions/index.html?' + qs.toString();
}
function goBackToOrigin() {
if (state.from === 'home') {
global.location.href = '../../index.html';
return;
}
if (state.from === 'institutions') {
global.location.href = '../institutions/index.html';
return;
}
if (state.from === 'mine') {
global.location.href = '../mine/index.html';
return;
}
if (global.history.length > 1) {
global.history.back();
} else {
global.location.href = '../../index.html';
}
}
$('btnPageBack').addEventListener('click', goBackToOrigin);
$('btnDetailBack').addEventListener('click', closeDoctorDetail);
$('btnMoreInsts').addEventListener('click', goMoreRelatedInstitutions);
$('btnModeMatched').addEventListener('click', function () {
state.mode = 'matched';
renderAll();
});
$('btnModeAll').addEventListener('click', function () {
state.mode = 'all';
renderAll();
});
$('btnSortBookable').addEventListener('click', function () {
state.bookableFirst = !state.bookableFirst;
renderAll();
});
$('docContextCard').addEventListener('click', function (e) {
var sw = e.target.closest('[data-switch-dir-id]');
if (!sw) return;
state.directionId = sw.dataset.switchDirId || '';
state.directionName = sw.dataset.switchDirName || '';
state.mode = 'matched';
updateUrlSilently();
renderAll();
});
$('docList').addEventListener('click', function (e) {
var stateBtn = e.target.closest('[data-state-act]');
if (stateBtn) {
var sa = stateBtn.dataset.stateAct;
if (sa === 'showAllDoctors') {
state.mode = 'all';
renderAll();
} else if (sa === 'goMoreInsts') {
goMoreRelatedInstitutions();
} else if (sa === 'retryLoad') {
state.simError = false;
loadInstitutionAndDoctors();
} else if (sa === 'goInstDetail') {
global.location.href = '../institutions/index.html?category=medical&city=' + encodeURIComponent(state.city) + '&keyword=' + encodeURIComponent(currentInst ? currentInst.name : '');
} else if (sa === 'goBack') {
goBackToOrigin();
}
return;
}
var bookBtn = e.target.closest('[data-book-doc]');
if (bookBtn) {
e.stopPropagation();
var did = bookBtn.dataset.bookDoc;
var docObj = allInstDoctors.find(function (d) { return d.doctorId === did; });
openDoctorDetail(docObj, bookBtn.dataset.bookScroll === '1');
return;
}
var cardTop = e.target.closest('[data-open-doc]');
if (cardTop) {
var docId = cardTop.dataset.openDoc;
var dObj = allInstDoctors.find(function (d) { return d.doctorId === docId; });
openDoctorDetail(dObj, false);
}
});
$('docList').addEventListener('keydown', function (e) {
if (e.key !== 'Enter' && e.key !== ' ') return;
var cardTop = e.target.closest('[data-open-doc]');
if (cardTop) {
e.preventDefault();
var dObj = allInstDoctors.find(function (d) { return d.doctorId === cardTop.dataset.openDoc; });
openDoctorDetail(dObj, false);
}
});
$('doctorDetailScroll').addEventListener('click', function (e) {
var stateAct = e.target.closest('[data-state-act="goMoreInsts"]');
if (stateAct) {
goMoreRelatedInstitutions();
return;
}
var favBtn = e.target.closest('[data-toggle-fav-doc]');
if (favBtn && activeDetailDoctor && userSvc && typeof userSvc.toggleFavorite === 'function') {
var res = userSvc.toggleFavorite({
type: 'doctor',
id: activeDetailDoctor.doctorId,
institutionId: currentInst ? currentInst.institutionId : state.institutionId,
title: activeDetailDoctor.name + (activeDetailDoctor.title ? (' · ' + activeDetailDoctor.title) : ''),
subtitle: (currentInst ? currentInst.name : activeDetailDoctor.institutionName) + (activeDetailDoctor.department ? (' · ' + activeDetailDoctor.department) : ''),
url: '../doctors/index.html?institutionId=' + encodeURIComponent(currentInst ? currentInst.institutionId : state.institutionId) + '&doctorId=' + encodeURIComponent(activeDetailDoctor.doctorId) + '&city=' + encodeURIComponent(state.city) + '&from=mine'
});
if (res && res.ok) {
favBtn.classList.toggle('is-fav', res.favorited);
favBtn.setAttribute('aria-pressed', String(res.favorited));
favBtn.textContent = res.favorited ? '已收藏' : '收藏';
showToast(res.favorited ? '已加入「我的收藏」' : '已取消收藏');
} else {
showToast((res && res.message) || '请先在「我的」登录后收藏');
}
return;
}
var pickBtn = e.target.closest('[data-pick-slot]');
if (pickBtn && !pickBtn.disabled) {
openBookingConfirmSheet(
pickBtn.dataset.pickSlot,
pickBtn.dataset.slotLabel || '',
Number(pickBtn.dataset.slotRem) || 0
);
}
});
$('sheetBody').addEventListener('click', function (e) {
var patBtn = e.target.closest('[data-pick-patient]');
if (!patBtn) return;
selectedPatientId = patBtn.dataset.pickPatient;
var chips = $('sheetBody').querySelectorAll('[data-pick-patient]');
for (var i = 0; i < chips.length; i++) {
chips[i].classList.toggle('is-selected', chips[i].dataset.pickPatient === selectedPatientId);
}
});
$('sheetFoot').addEventListener('click', function (e) {
var actBtn = e.target.closest('[data-sheet-act]');
if (!actBtn) return;
if (actBtn.dataset.sheetAct === 'cancel') {
closeSheet();
return;
}
if (actBtn.dataset.sheetAct === 'confirmBook') {
if (bookingInFlight || !activeDetailDoctor || !currentInst) return;
bookingInFlight = true;
var slotId = actBtn.dataset.slotId;
var rem = Number(actBtn.dataset.slotRem) || 1;
var slotObj = (activeDetailDoctor.slots || []).find(function (s) { return s.slotId === slotId; }) || null;
var bookFn = adapter && typeof adapter.bookSlot === 'function'
? adapter.bookSlot
: null;
if (!bookFn) {
bookingInFlight = false;
showToast('预约服务暂未就绪');
return;
}
Promise.resolve(bookFn('medical', slotId, rem, {
slot: slotObj,
institutionId: currentInst.institutionId,
siteId: activeDetailDoctor.siteId || '',
doctorId: activeDetailDoctor.doctorId,
patientId: selectedPatientId
})).then(function (res) {
bookingInFlight = false;
if (res && res.ok) {
if (res.previewOnly) {
var notice = res.message || (global.BYKYRuntime && global.BYKYRuntime.getBookingPreviewNotice()) || '当前仅用于预约流程体验，不会生成真实预约记录，也不产生任何交易或扣费。';
$('sheetTitle').textContent = '预约流程核验完成';
$('sheetBody').innerHTML =
'<div class="sheet-info-box">' +
'<strong>已完成预约信息核验</strong>' +
'<div>机构：' + esc(currentInst.name) + '</div>' +
'<div>医师：' + esc(activeDetailDoctor.name) + (activeDetailDoctor.title ? (' · ' + esc(activeDetailDoctor.title)) : '') + '</div>' +
'<div>' + esc(notice) + '</div>' +
'</div>';
$('sheetFoot').innerHTML = '<button class="btn-confirm" type="button" data-sheet-act="cancel">我知道了</button>';
return;
}
closeSheet();
loadInstitutionAndDoctors();
showToast('预约已提交');
} else {
closeSheet();
showToast((res && res.message) || '预约失败，请稍后重试');
}
});
}
});
$('btnSheetClose').addEventListener('click', closeSheet);
$('overlay').addEventListener('click', function (e) {
if (e.target === $('overlay')) closeSheet();
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape') {
if (!$('overlay').hidden) closeSheet();
else if (!$('doctorDetailView').hidden) closeDoctorDetail();
}
});
global.__BYKY_DOC_FALLBACK_SVG__ = DOC_AVATAR_PLACEHOLDER_SVG;
global.BYKY_DOCTORS_PAGE = {
getState: function () { return Object.assign({}, state); },
getInstitution: function () { return currentInst; },
getDoctors: function () { return allInstDoctors.slice(); },
getMatchResult: function () { return currentMatchResult; }
};
loadInstitutionAndDoctors();
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', mountDoctorsPage);
} else {
mountDoctorsPage();
}
})(typeof window !== 'undefined' ? window : globalThis);
