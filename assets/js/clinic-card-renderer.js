(function (global) {
'use strict';
function esc(s) {
return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
});
}
var SHIELD_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.5 2.8 3.6v3.9c0 3.3 2.2 6.1 5.2 7 3-.9 5.2-3.7 5.2-7V3.6L8 1.5Z" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M5.6 8.1 7.2 9.7 10.6 6.3" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var PIN_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8a4.7 4.7 0 0 0-4.7 4.7c0 3.15 4.7 7.7 4.7 7.7s4.7-4.55 4.7-7.7A4.7 4.7 0 0 0 8 1.8Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><circle cx="8" cy="6.5" r="1.55" stroke="currentColor" stroke-width="1.3"/></svg>';
var CLOCK_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.35"/><path d="M8 4.8V8l2.2 1.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
var DOC_FALLBACK_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8.6" r="3.6" stroke="currentColor" stroke-width="1.65"/><path d="M5.2 20.2c.6-3.9 3.2-6.2 6.8-6.2s6.2 2.3 6.8 6.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/></svg>';
function formatMedicalTypeBadge(item) {
if (!item || item.domain === 'wellness') return '';
if (global.BYKYTaxonomy && typeof global.BYKYTaxonomy.resolveStandardCategory === 'function') {
var cat = global.BYKYTaxonomy.resolveStandardCategory(item);
return cat.visible ? cat.name : '';
}
return '';
}
function formatProjectDurationNote(proj) {
var parts = [];
if (typeof proj.durationMinutes === 'number' && isFinite(proj.durationMinutes) && proj.durationMinutes > 0) {
parts.push(proj.durationMinutes + '分钟');
} else if (proj.durationNote) {
parts.push(proj.durationNote);
}
if (proj.giftService) {
var giftSuffix = '';
if (proj.giftIncludedInDuration === false) {
giftSuffix = typeof proj.durationMinutes === 'number' && proj.durationMinutes > 0
? '（不含在' + proj.durationMinutes + '分钟内）'
: '（不含在基础时长内）';
} else if (proj.giftIncludedInDuration === true) {
giftSuffix = '（含在总时长内）';
}
parts.push(proj.giftService + giftSuffix);
}
return parts.join(' · ');
}
function renderWellnessProjectRow(item, proj) {
var hasPrice = typeof proj.priceYuan === 'number' && isFinite(proj.priceYuan) && proj.priceYuan > 0;
var unit = proj.priceUnit || (proj.packageCount > 1 ? (proj.packageCount + '次') : '次');
var priceHtml = hasPrice
? '<span class="proj-price" aria-label="价格' + esc(proj.priceYuan) + '元每' + esc(unit) + '">' +
'<span class="proj-price-sym">¥</span>' +
'<strong class="proj-price-num">' + esc(proj.priceYuan) + '</strong>' +
'<span class="proj-price-unit">/' + esc(unit) + '</span>' +
'</span>'
: '<span class="proj-price is-missing">门店报价</span>';
var metaText = formatProjectDurationNote(proj);
var promoHtml = proj.promoTag
? '<span class="proj-promo-tag">' + esc(proj.promoTag) + '</span>'
: '';
var avail = proj.availabilityStatus || 'unknown';
var hasSlots = Array.isArray(proj.slots) && proj.slots.length > 0;
var btnHtml = '';
if (avail === 'available' && proj.bookableAny) {
btnHtml = '<button class="proj-book-btn" type="button" data-book-project="' + esc(proj.projectId) + '" data-inst-id="' + esc(item.id) + '" aria-label="预约' + esc(proj.projectName) + '">预约</button>';
} else if (avail === 'unknown' || hasSlots) {
btnHtml = '<button class="proj-book-btn is-secondary" type="button" data-book-project="' + esc(proj.projectId) + '" data-inst-id="' + esc(item.id) + '" aria-label="查看' + esc(proj.projectName) + '可约时段">查时段</button>';
} else {
btnHtml = '<button class="proj-book-btn is-muted" type="button" disabled>暂不可约</button>';
}
return (
'<div class="proj-row" data-project-id="' + esc(proj.projectId) + '" data-institution-id="' + esc(proj.institutionId || item.institutionId || item.id) + '">' +
'<div class="proj-info">' +
'<div class="proj-name">' + esc(proj.projectName) + '</div>' +
(metaText || promoHtml
? '<div class="proj-meta">' +
(metaText ? '<span class="proj-meta-txt">' + esc(metaText) + '</span>' : '') +
promoHtml +
'</div>'
: '') +
'</div>' +
'<div class="proj-action">' +
priceHtml +
btnHtml +
'</div>' +
'</div>'
);
}
function renderWellnessProjectsSection(item, sch, opts) {
if (sch.code === 'schedule_error') {
return (
'<div class="inst-projects-box is-state">' +
'<div class="inst-projects-empty">' +
'<span class="inst-schedule-txt is-warn">暂无法获取项目排班</span>' +
'<button class="inst-cta is-secondary" type="button" data-card-cta="' + esc(item.id) + '" data-cta-action="retry"><span>重试</span></button>' +
'</div>' +
'</div>'
);
}
if (sch.code === 'schedule_loading') {
return (
'<div class="inst-projects-box is-state">' +
'<div class="inst-projects-empty">' +
'<span class="inst-schedule-txt is-muted">正在查询可约项目…</span>' +
'</div>' +
'</div>'
);
}
if (sch.code === 'api_disconnected') {
return (
'<div class="inst-projects-box is-state">' +
'<div class="inst-projects-empty">' +
'<span class="inst-schedule-txt is-muted">暂时无法获取预约信息</span>' +
'<button class="inst-cta is-outline" type="button" data-card-cta="' + esc(item.id) + '" data-cta-action="detail"><span>查看详情</span></button>' +
'</div>' +
'</div>'
);
}
var projects = (Array.isArray(sch.matchedProjects) && sch.matchedProjects.length)
? sch.matchedProjects
: (Array.isArray(sch.projects) ? sch.projects : []);
if (!projects.length || sch.code === 'not_opened') {
return (
'<div class="inst-projects-box is-state">' +
'<div class="inst-projects-empty">' +
'<span class="inst-schedule-txt is-muted">' + (sch.code === 'not_opened' ? '暂未开通线上项目预约' : '暂无已审核可展示项目') + '</span>' +
'<button class="inst-cta is-outline" type="button" data-card-cta="' + esc(item.id) + '" data-cta-action="detail"><span>查看详情</span></button>' +
'</div>' +
'</div>'
);
}
var expanded = Boolean(opts && opts.expandedMap && opts.expandedMap[item.id]);
var maxDefault = 2;
var visibleProjects = expanded ? projects : projects.slice(0, maxDefault);
var rowsHtml = visibleProjects.map(function (p) {
return renderWellnessProjectRow(item, p);
}).join('');
var toggleHtml = projects.length > maxDefault
? '<button class="proj-toggle-btn" type="button" data-toggle-projects="' + esc(item.id) + '" aria-expanded="' + String(expanded) + '">' +
'<span>' + (expanded ? '收起部分项目' : ('查看全部' + projects.length + '个项目')) + '</span>' +
'<svg class="' + (expanded ? 'is-up' : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' +
'</button>'
: '';
return (
'<div class="inst-projects-box" aria-label="' + esc(item.name) + '可约项目">' +
rowsHtml +
toggleHtml +
'</div>'
);
}
function normalizeTimeSpan(raw) {
return String(raw || '').trim().replace(/\s*[-~—至]\s*/g, '–');
}
function formatHoursText(bh) {
if (!bh) return { visible: false, text: '', isRest: false };
if (typeof bh === 'string') {
var str = normalizeTimeSpan(bh);
return str ? { visible: true, text: str, isRest: str === '今日休息' } : { visible: false, text: '', isRest: false };
}
if (typeof bh !== 'object') return { visible: false, text: '', isRest: false };
if (bh.status === 'rest' || bh.isRestDay === true) return { visible: true, text: '今日休息', isRest: true };
if (Array.isArray(bh.segments) && bh.segments.length) {
var list = bh.segments.map(function (seg) {
if (!seg) return '';
if (typeof seg === 'string') return normalizeTimeSpan(seg);
var s = String(seg.start || seg.open || '').trim();
var e = String(seg.end || seg.close || '').trim();
return s && e ? (s + '–' + e) : '';
}).filter(Boolean);
if (list.length) return { visible: true, text: list.join(' / '), isRest: false };
}
if (bh.text && String(bh.text).trim()) {
var norm = normalizeTimeSpan(bh.text);
return { visible: true, text: norm, isRest: norm === '今日休息' };
}
return { visible: false, text: '', isRest: false };
}
function renderDoctorAvatarStack(doctors, totalCount, options) {
var realCount = Math.max(0, Number(totalCount) || 0);
if (!realCount || !Array.isArray(doctors) || !doctors.length) return '';
var opts = options && typeof options === 'object' ? options : {};
var maxCap = Math.max(1, Math.min(3, Number(opts.maxVisible) || 3, realCount));
var withPhoto = [];
for (var i = 0; i < doctors.length; i++) {
var doc = doctors[i];
var src = doc && (doc.avatarUrl || doc.standardAvatarUrl || doc.rawAvatarUrl)
? String(doc.avatarUrl || doc.standardAvatarUrl || doc.rawAvatarUrl).trim()
: '';
if (src && !withPhoto.some(function (item) { return item.src === src; })) {
withPhoto.push({ name: (doc && doc.name) || '出诊医师', src: src });
}
if (withPhoto.length >= maxCap) break;
}
if (!withPhoto.length) return '';
var wrapCls = String(opts.wrapClass || 'inst-doc-stack');
var itemCls = String(opts.itemClass || 'inst-doc-ava');
var loadingAttr = opts.eager ? '' : ' loading="lazy"';
var prefMax = Math.max(1, Math.min(maxCap, Number(opts.preferredMax) || maxCap));
var onErr = "var p=this.parentNode,st=p&&p.parentNode;if(p&&st){st.removeChild(p);if(!st.querySelector('img')&&st.parentNode)st.parentNode.removeChild(st);}";
var itemsHtml = withPhoto.map(function (doc) {
var label = doc.name + '头像';
return (
'<span class="' + esc(itemCls) + '" title="' + esc(label) + '">' +
'<img src="' + esc(doc.src) + '" alt="' + esc(label) + '"' + loadingAttr + ' decoding="async" onerror="' + onErr + '"/>' +
'</span>'
);
}).join('');
var dataAttrs = ' data-doc-total="' + realCount + '" data-photo-count="' + withPhoto.length + '" data-pref-max="' + prefMax + '"';
if (opts.interactive) {
var actName = esc(opts.action || 'openInstDoctors');
var actVal = esc(opts.value != null ? opts.value : '');
var ariaLabel = esc(opts.ariaLabel || '查看出诊医师列表');
return '<button type="button" class="' + esc(wrapCls) + '" data-act="' + actName + '" data-value="' + actVal + '" aria-label="' + ariaLabel + '"' + dataAttrs + '>' + itemsHtml + '</button>';
}
return '<span class="' + esc(wrapCls) + '"' + dataAttrs + ' aria-hidden="true">' + itemsHtml + '</span>';
}
function renderRealDoctorPhotoAvatars(doctors, totalCount) {
return renderDoctorAvatarStack(doctors, totalCount, {
maxVisible: 3,
wrapClass: 'inst-doc-stack',
itemClass: 'inst-doc-ava',
interactive: false
});
}
var DIRECTION_SHORT_LABELS = {
malignant_tumor: '肿瘤康复',
gynecology: '妇科疾病',
chronic_disease_and_pain: '慢病与疼痛',
common_internal_medicine: '内科病',
'常见慢病与疼痛疾病': '慢病与疼痛',
'常见内科疾病': '内科病'
};
function formatDirectionLabel(dir) {
if (global.BYKYHomeData && typeof global.BYKYHomeData.getHomeDirectionShortName === 'function') {
return global.BYKYHomeData.getHomeDirectionShortName(dir);
}
if (!dir) return '';
if (typeof dir === 'string') {
var s = dir.trim();
return DIRECTION_SHORT_LABELS[s] || s;
}
var id = String(dir.id || '').trim();
var name = String(dir.name || '').trim();
return DIRECTION_SHORT_LABELS[id] || DIRECTION_SHORT_LABELS[name] || name || id;
}
function resolveCardDirectionItems(item, opts) {
if (Array.isArray(opts && opts.directionItems) && opts.directionItems.length) {
return opts.directionItems.slice(0, 4);
}
if (Array.isArray(item.directionItems) && item.directionItems.length) {
return item.directionItems.slice(0, 4);
}
if (global.BYKYTaxonomy && typeof global.BYKYTaxonomy.resolveInstitutionDirections === 'function') {
var resolved = global.BYKYTaxonomy.resolveInstitutionDirections(item);
if (resolved.length) return resolved.slice(0, 4);
}
var rawTags = Array.isArray(opts && opts.tags) ? opts.tags : (Array.isArray(item.tags) ? item.tags : []);
var instId = String(item.institutionId || item.id || '');
return rawTags.slice(0, 4).map(function (t) {
if (t && typeof t === 'object') {
return {
id: String(t.id || t.name || ''),
name: String(t.name || t.id || ''),
type: t.type || 'direction',
institutionId: instId
};
}
var s = String(t || '').trim();
return s ? { id: s, name: s, type: 'direction', institutionId: instId } : null;
}).filter(Boolean);
}
function resolveDutyLines(sch) {
if (!sch || typeof sch !== 'object') {
return { line1: '暂时无法获取预约信息', line2: '', muted: true, warn: false };
}
var code = sch.code || sch.state || '';
var muted = code === 'no_slots' || code === 'not_opened' || code === 'api_disconnected' || code === 'info_only' || code === 'schedule_loading';
var warn = code === 'schedule_error';
if (sch.line1) {
return {
line1: String(sch.line1).trim(),
line2: String(sch.line2 || '').trim(),
muted: muted,
warn: warn
};
}
var raw = String(sch.text || '').trim();
if (!raw) {
return { line1: '暂时无法获取预约信息', line2: '', muted: true, warn: false };
}
var parts = raw.split(/\s*·\s*/);
if (parts.length >= 2) {
var l1 = parts[0].trim();
var l2 = parts.slice(1).join(' ').trim();
if (l1.indexOf('今日') === 0 && l2.indexOf('今日') === 0) {
l2 = l2.slice(2).trim();
}
l2 = l2.replace(/(\d{2}:\d{2})起可约/, '$1 起可约');
return { line1: l1, line2: l2, muted: muted, warn: warn };
}
var single = raw.replace(/(今日|明日|周六|周日|\d+月\d+日)(\d{2}:\d{2})起可约/, '$1 $2 起可约');
return { line1: single, line2: '', muted: muted, warn: warn };
}
function renderCard(item, opts) {
var o = opts || {};
var isCarousel = o.mode === 'carousel';
var cardIndex = typeof o.index === 'number' ? o.index : 0;
var service = global.BYKYInstitutionService;
var isWellness = !isCarousel && item.domain === 'wellness';
var defaultLogo = isWellness
? (service ? service.WELLNESS_PLACEHOLDER_LOGO : '')
: (service ? service.CLINIC_PLACEHOLDER_LOGO : '');
var logoSrc = item.logoUrl || item.logo || defaultLogo;
var coverPosStyle = item.coverPhotoPosition ? ' style="object-position:' + esc(item.coverPhotoPosition) + '"' : '';
var loadAttr = (isCarousel && cardIndex === 0) ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
var coverW = isWellness ? 92 : 82;
var coverH = isWellness ? 92 : 62;
var logoSize = isWellness ? 48 : 36;
var coverHtml = item.coverPhotoUrl
? '<img class="inst-cover-img" src="' + esc(item.coverPhotoUrl) + '"' + coverPosStyle + ' width="' + coverW + '" height="' + coverH + '" ' + loadAttr + ' alt="' + esc(item.name) + '机构照片" onerror="this.className=\'inst-cover-logo\';this.removeAttribute(\'style\');if(this.parentNode)this.parentNode.classList.add(\'is-logo-mode\');this.onerror=null;this.src=\'' + esc(logoSrc) + '\'"/>'
: '<img class="inst-cover-logo" src="' + esc(logoSrc) + '" width="' + logoSize + '" height="' + logoSize + '" loading="lazy" decoding="async" alt="' + esc(item.name) + '标识"/>';
var medicalAttrLabel = !isWellness ? formatMedicalTypeBadge(item) : '';
var typeBadgeHtml = (!isWellness && medicalAttrLabel)
? '<span class="inst-attr-badge">' + esc(medicalAttrLabel) + '</span>'
: '';
var distText = o.locGranted && item.distanceText ? String(item.distanceText).trim() : '';
var distHtml = distText ? '<span class="inst-dist-text">' + esc(distText) + '</span>' : '';
var rawAddr = String(item.address || '').trim();
var displayAddr = (!isWellness && global.BYKYTaxonomy && typeof global.BYKYTaxonomy.formatCardAddress === 'function')
? global.BYKYTaxonomy.formatCardAddress(rawAddr, item.city, o.selectedCity || item.city)
: rawAddr;
var addrHtml = (displayAddr || distHtml)
? '<p class="inst-meta-line is-addr">' +
PIN_SVG +
(displayAddr ? '<span class="inst-meta-txt">' + esc(displayAddr) + '</span>' : '') +
distHtml +
'</p>'
: '';
var hours = formatHoursText(item.businessHours || item.todayBusinessHours || item.businessHoursText);
var hoursHtml = hours.visible
? '<p class="inst-meta-line is-hours">' + CLOCK_SVG + '<span class="inst-meta-txt inst-hours' + (hours.isRest ? ' is-rest' : '') + '">' + esc(hours.text) + '</span></p>'
: '';
var wellnessTagsHtml = '';
if (isWellness) {
var wRawTags = Array.isArray(o.tags) ? o.tags : (Array.isArray(item.tags) ? item.tags : []);
var wTags = wRawTags.slice(0, 3);
if (wTags.length) {
wellnessTagsHtml =
'<div class="inst-tags" aria-label="服务项目标签">' +
wTags.map(function (t) {
return '<span class="inst-tag is-gold">' + esc(t) + '</span>';
}).join('') +
'</div>';
}
}
var dirStripHtml = '';
if (!isWellness) {
var dirItems = resolveCardDirectionItems(item, o);
if (dirItems.length) {
var instIdAttr = esc(item.institutionId || item.id || '');
var instNameAttr = esc(item.name || '');
var cityAttr = esc(item.city || o.selectedCity || '成都');
var moreBtnHtml = isCarousel
? '<button class="inst-dir-more" type="button" data-act="clinicDetail" data-value="' + cardIndex + '" aria-label="查看' + instNameAttr + '详情及全部接诊方向"><span>更多</span>' + CHEV_SVG + '</button>'
: '<button class="inst-dir-more" type="button" data-dir-more="' + esc(item.id) + '" aria-label="查看' + instNameAttr + '详情及全部接诊方向"><span>更多</span>' + CHEV_SVG + '</button>';
dirStripHtml =
'<div class="inst-dir-strip" data-dir-strip="' + instIdAttr + '" data-dir-total="' + dirItems.length + '">' +
'<span class="inst-dir-label">接诊方向</span>' +
'<div class="inst-dir-chips" role="group" aria-label="' + instNameAttr + '接诊方向，点击查找相关医师">' +
dirItems.map(function (d) {
var fullName = String(d.name || d.id || '').trim();
var shortName = formatDirectionLabel(d);
return (
'<button class="inst-dir-chip" type="button"' +
' data-dir-id="' + esc(d.id || '') + '"' +
' data-dir-name="' + esc(fullName) + '"' +
' data-dir-inst-id="' + instIdAttr + '"' +
' data-dir-inst-name="' + instNameAttr + '"' +
' data-dir-city="' + cityAttr + '"' +
' data-dir-source="' + esc(isCarousel ? 'home' : 'institutions') + '"' +
' aria-label="查看' + instNameAttr + '接诊' + esc(fullName) + '的相关医师">' +
'<span class="inst-dir-chip-txt">' + esc(shortName) + '</span>' +
'</button>'
);
}).join('') +
'</div>' +
moreBtnHtml +
'</div>';
}
}
var sch = o.schedule || item.schedule || {};
var schCode = sch.code || sch.state || '';
var isTodayActive = (schCode === 'today_bookable' || schCode === 'today_available') && (sch.doctorCount || sch.count || 0) > 0;
var avatarsHtml = !isWellness && isTodayActive
? renderRealDoctorPhotoAvatars(sch.doctors, sch.doctorCount || sch.count)
: '';
var btnVariant = sch.ctaVariant || (sch.button && sch.button.variant) || 'primary';
var btnVariantCls = 'inst-cta';
if (btnVariant === 'secondary') btnVariantCls += ' is-secondary';
else if (btnVariant === 'outline') btnVariantCls += ' is-outline';
else if (btnVariant === 'muted') btnVariantCls += ' is-muted';
var isWellnessDomain = Boolean(item && (item.domain === 'wellness' || item.serviceDomain === 'wellness' || item.isMedical === false));
var ctaLabel = sch.ctaLabel || (sch.button && sch.button.label) || '查看详情';
if (isWellnessDomain && ctaLabel === '去挂号') {
ctaLabel = '去预约';
} else if (!isWellnessDomain && ctaLabel === '去预约') {
ctaLabel = '去挂号';
}
var ctaAction = sch.ctaAction || (sch.button && sch.button.act) || 'detail';
var showArrow = sch.button ? Boolean(sch.button.hasArrow) : (ctaAction !== 'none' && ctaAction !== 'retry');
var btnHtml = '';
if (ctaAction === 'none' || (sch.button && sch.button.disabled)) {
btnHtml = '<span class="' + btnVariantCls + '" aria-live="polite">' + esc(ctaLabel) + '</span>';
} else if (isCarousel) {
btnHtml =
'<button class="' + btnVariantCls + '" type="button" data-act="' + esc(ctaAction) + '" data-value="' + cardIndex + '" aria-label="' + esc(item.name + ' · ' + ctaLabel) + '">' +
'<span>' + esc(ctaLabel) + '</span>' +
(showArrow ? CHEV_SVG : '') +
'</button>';
} else {
btnHtml =
'<button class="' + btnVariantCls + '" type="button" data-card-cta="' + esc(item.id) + '" data-institution-id="' + esc(item.institutionId || item.id) + '" data-cta-action="' + esc(ctaAction) + '"' +
(sch.earliestDateIso ? ' data-earliest-date="' + esc(sch.earliestDateIso) + '"' : '') +
' aria-label="' + esc(item.name + ' · ' + ctaLabel) + '">' +
'<span>' + esc(ctaLabel) + '</span>' +
(showArrow ? CHEV_SVG : '') +
'</button>';
}
var dutyLines = resolveDutyLines(sch);
var isBookable = schCode === 'today_bookable' || schCode === 'tomorrow_bookable' || schCode === 'future_bookable' || schCode === 'weekend_bookable' || schCode === 'preview_summary';
var dutyInnerHtml = '';
if (dutyLines.line1 && dutyLines.line2) {
dutyInnerHtml =
'<span class="inst-duty-main">' + esc(dutyLines.line1) + '</span>' +
'<span class="inst-duty-sep" aria-hidden="true"> · </span>' +
'<span class="inst-duty-time">' + esc(dutyLines.line2) + '</span>';
} else if (dutyLines.warn) {
dutyInnerHtml = '<span class="inst-duty-warn">' + esc(dutyLines.line1) + '</span>';
} else if (isBookable) {
dutyInnerHtml = '<span class="inst-duty-time">' + esc(dutyLines.line1) + '</span>';
} else {
dutyInnerHtml = '<span class="inst-duty-muted">' + esc(dutyLines.line1) + '</span>';
}
var bottomHtml = isWellness
? renderWellnessProjectsSection(item, sch, o)
: (
'<div class="inst-decision-bar" data-duty-state="' + esc(schCode) + '">' +
avatarsHtml +
'<div class="inst-duty-text">' + dutyInnerHtml + '</div>' +
btnHtml +
'</div>'
);
var mainOpenTag = isCarousel
? '<div class="inst-card-main" role="button" tabindex="0" data-act="clinicDetail" data-value="' + cardIndex + '" aria-label="查看' + esc(item.name) + '详情">'
: '<div class="inst-card-main" role="button" tabindex="0" data-open-inst="' + esc(item.id) + '" aria-label="查看' + esc(item.name) + '详情">';
var cardClasses = 'inst-card' + (isWellness ? ' is-wellness' : ' is-medical') + (isCarousel ? ' is-carousel' : '');
var cardAttrs = isCarousel
? ' data-clinic-index="' + cardIndex + '" data-clinic-id="' + esc(item.id || '') + '" data-institution-id="' + esc(item.institutionId || item.id || '') + '" data-duty-state="' + esc(schCode) + '"'
: ' data-inst-id="' + esc(item.id) + '" data-institution-id="' + esc(item.institutionId || item.id || '') + '" data-domain="' + esc(item.domain) + '" data-schedule-code="' + esc(schCode) + '"';
var coverBlock = '<div class="inst-cover' + (!item.coverPhotoUrl ? ' is-logo-mode' : '') + '">' + coverHtml + '</div>';
var infoBlock =
'<div class="inst-info">' +
'<div class="inst-name-row">' +
'<h3 class="inst-name">' + esc(item.name) + '</h3>' +
typeBadgeHtml +
'</div>' +
addrHtml +
hoursHtml +
wellnessTagsHtml +
'</div>';
return (
'<article class="' + cardClasses + '"' + cardAttrs + '>' +
mainOpenTag +
(isWellness ? (coverBlock + infoBlock) : (infoBlock + coverBlock)) +
'</div>' +
dirStripHtml +
bottomHtml +
'</article>'
);
}
function fitDirectionStrip(strip, options) {
if (!strip || strip.clientWidth <= 0) return;
var o = options || {};
var dirRow = strip.querySelector(o.listSelector || '.inst-dir-chips');
var moreBtn = strip.querySelector(o.moreSelector || '.inst-dir-more');
if (!dirRow) return;
if (moreBtn) moreBtn.hidden = false;
var tags = Array.prototype.slice.call(dirRow.querySelectorAll(o.itemSelector || '.inst-dir-chip'));
if (!tags.length) {
dirRow.dataset.visibleTags = '0';
strip.dataset.hasMore = String(Boolean(moreBtn));
return;
}
var tagGap = parseFloat(global.getComputedStyle(dirRow).columnGap) || 5;
tags.forEach(function (t) { t.hidden = false; });
var budget = dirRow.getBoundingClientRect().width;
var used = 0;
var visible = 0;
for (var i = 0; i < tags.length; i++) {
var w = tags[i].getBoundingClientRect().width;
var need = (visible > 0 ? tagGap : 0) + w;
if (used + need <= budget) {
used += need;
visible++;
} else {
break;
}
}
tags.forEach(function (t, i) { t.hidden = i >= visible; });
var rightLimit = dirRow.getBoundingClientRect().right + 0.1;
while (visible > 0 && tags[visible - 1].getBoundingClientRect().right > rightLimit) {
visible--;
tags[visible].hidden = true;
}
if (moreBtn) moreBtn.hidden = false;
dirRow.dataset.visibleTags = String(visible);
strip.dataset.hasMore = String(Boolean(moreBtn && !moreBtn.hidden));
}
function fitDutyBar(bar, options) {
if (!bar) return;
var o = options || {};
var group = bar.querySelector(o.groupSelector || '.inst-doc-stack');
var photos = group ? Array.prototype.slice.call(group.querySelectorAll(o.avatarSelector || '.inst-doc-ava')) : [];
var text = bar.querySelector(o.textSelector || '.inst-duty-text');
var main = text ? text.querySelector(o.mainSelector || '.inst-duty-main') : null;
if (!text) return;
bar.classList.remove('is-compact', 'is-ultra');
text.classList.remove('is-tight');
if (main) {
if (main.dataset.full === undefined) main.dataset.full = main.textContent;
main.textContent = main.dataset.full;
}
var barW = bar.clientWidth;
if (barW <= 0) return;
if (group) {
var prefMax = Math.max(1, Math.min(3, Number(group.dataset.prefMax || 3)));
var initialCap = barW <= 340 ? Math.min(photos.length, prefMax) : Math.min(photos.length, 3);
group.hidden = photos.length === 0;
photos.forEach(function (photo, i) { photo.hidden = i >= initialCap; });
}
function crowded() {
var boxW = text.getBoundingClientRect().width;
var kids = Array.prototype.slice.call(text.children);
var innerW = kids.length
? kids.reduce(function (sum, k) { return sum + k.getBoundingClientRect().width; }, 0)
: text.scrollWidth;
return innerW > boxW - 1 || text.scrollWidth > text.clientWidth;
}
if (crowded()) bar.classList.add('is-compact');
if (group && crowded()) {
var vis = photos.filter(function (p) { return !p.hidden; });
if (vis.length >= 3) vis[vis.length - 1].hidden = true;
}
if (crowded()) bar.classList.add('is-ultra');
if (group) {
for (var i = photos.length - 1; i >= 0 && crowded(); i--) {
if (!photos[i].hidden) photos[i].hidden = true;
}
group.hidden = photos.every(function (p) { return p.hidden; });
group.dataset.visiblePhotos = String(photos.filter(function (p) { return !p.hidden; }).length);
}
if (main && crowded()) {
main.textContent = main.dataset.full.replace('位医师出诊', '位出诊');
}
if (crowded()) text.classList.add('is-tight');
}
function fitDirectionStrips(rootEl) {
var root = rootEl || document;
var strips = root.querySelectorAll('.inst-dir-strip');
for (var i = 0; i < strips.length; i++) {
fitDirectionStrip(strips[i]);
}
var bars = root.querySelectorAll('.inst-decision-bar');
for (var j = 0; j < bars.length; j++) {
fitDutyBar(bars[j]);
}
}
function renderSkeletonList(count) {
var n = Math.max(1, count || 3);
var out = '';
for (var i = 0; i < n; i++) {
out += (
'<div class="inst-card inst-skeleton" aria-hidden="true">' +
'<div class="inst-card-main">' +
'<div class="skel-box skel-cover"></div>' +
'<div class="inst-info">' +
'<div class="skel-line w-75"></div>' +
'<div class="skel-line w-45"></div>' +
'<div class="skel-line w-90"></div>' +
'<div class="skel-line w-60"></div>' +
'</div>' +
'</div>' +
'<div class="skel-bar"></div>' +
'</div>'
);
}
return out;
}
global.BYKYClinicCard = {
DOC_FALLBACK_SVG: DOC_FALLBACK_SVG,
formatMedicalTypeBadge: formatMedicalTypeBadge,
formatDirectionLabel: formatDirectionLabel,
formatProjectDurationNote: formatProjectDurationNote,
renderCard: renderCard,
renderDoctorAvatarStack: renderDoctorAvatarStack,
fitDirectionStrip: fitDirectionStrip,
fitDutyBar: fitDutyBar,
fitDirectionStrips: fitDirectionStrips,
renderSkeletonList: renderSkeletonList,
formatHoursText: formatHoursText
};
})(typeof window !== 'undefined' ? window : globalThis);
