/* runtime-config.js */
(function (global) {
'use strict';
var injected = (global && global.__BYKY_DEPLOY_CONFIG__ && typeof global.__BYKY_DEPLOY_CONFIG__ === 'object')
? global.__BYKY_DEPLOY_CONFIG__
: {};
var mode = 'internal_preview';
var config = {
dataMode: mode,
allowFallbackToPreview: false,
apiBaseUrl: typeof injected.apiBaseUrl === 'string' ? injected.apiBaseUrl.trim() : '',
bookingWriteEnabled: false,
onboardingWriteEnabled: false
};
var runtime = {
config: config,
getMode: function () {
return config.dataMode;
},
isProduction: function () {
return config.dataMode === 'production';
},
isInternalPreview: function () {
return config.dataMode === 'internal_preview';
},
canSubmitBooking: function () {
return config.dataMode === 'production' && config.bookingWriteEnabled === true;
},
canSubmitOnboarding: function () {
return config.dataMode === 'production' && config.onboardingWriteEnabled === true;
},
getBookingPreviewNotice: function () {
return '已核验所选时段与服务规则。当前体验环境不会生成真实预约订单，亦不产生费用或短信通知。';
},
getOnboardingPreviewNotice: function () {
return '申请信息已通过格式校验。当前体验环境不会向审核系统提交数据，亦不代表资质审核通过或机构已上线。';
}
};
global.BYKY_RUNTIME_CONFIG = config;
global.BYKYRuntime = runtime;
if (typeof module !== 'undefined' && module.exports) {
module.exports = runtime;
}
})(typeof window !== 'undefined' ? window : globalThis);
;
/* institution-taxonomy-service.js */
(function (global) {
'use strict';
var STANDARD_INSTITUTION_CATEGORIES = [
{ name: '中医诊所', group: '诊所' },
{ name: '中医（综合）诊所', group: '诊所' },
{ name: '中西医结合诊所', group: '诊所' },
{ name: '民族医诊所', group: '诊所' },
{ name: '普通诊所', group: '诊所' },
{ name: '中医门诊部', group: '门诊部' },
{ name: '中西医结合门诊部', group: '门诊部' },
{ name: '民族医门诊部', group: '门诊部' },
{ name: '综合门诊部', group: '门诊部' },
{ name: '中医医院', group: '医院' },
{ name: '中西医结合医院', group: '医院' },
{ name: '民族医医院', group: '医院' },
{ name: '综合医院', group: '医院' },
{ name: '中心卫生院', group: '卫生院' },
{ name: '乡（镇）卫生院', group: '卫生院' },
{ name: '街道卫生院', group: '卫生院' },
{ name: '社区卫生服务中心', group: '基层医疗' },
{ name: '社区卫生服务站', group: '基层医疗' },
{ name: '村卫生室', group: '基层医疗' }
];
var CATEGORY_NAME_SET = Object.create(null);
var CATEGORY_GROUP_MAP = Object.create(null);
STANDARD_INSTITUTION_CATEGORIES.forEach(function (c) {
CATEGORY_NAME_SET[c.name] = true;
CATEGORY_GROUP_MAP[c.name] = c.group;
});
var DISALLOWED_CATEGORY_LABELS = {
'中医': true,
'藏医': true,
'蒙医': true,
'苗医': true,
'壮医': true,
'维医': true,
'维吾尔医': true,
'傣医': true,
'瑶医': true,
'回医': true,
'朝医': true,
'羌医': true,
'彝医': true,
'中西医结合': true,
'民族医': true,
'中医馆': true,
'中医科': true,
'诊所': true,
'门诊部': true,
'医院': true,
'卫生院': true
};
function isValidStandardCategoryName(name) {
var s = String(name || '').trim();
if (!s || DISALLOWED_CATEGORY_LABELS[s]) return false;
return Boolean(CATEGORY_NAME_SET[s]);
}
function resolveStandardCategory(inst) {
if (!inst || typeof inst !== 'object' || inst.domain === 'wellness') {
return { visible: false, code: '', name: '', group: '', verified: false };
}
var verified = inst.institutionCategoryVerified === true;
var name = String(inst.institutionCategoryName || '').trim();
var code = String(inst.institutionCategoryCode || '').trim();
if (verified && isValidStandardCategoryName(name)) {
return {
visible: true,
code: code,
name: name,
group: CATEGORY_GROUP_MAP[name] || '',
verified: true
};
}
return {
visible: false,
code: '',
name: '',
group: '',
verified: false
};
}
function getCatalogBundle() {
return global.BYKYCatalogV2 || null;
}
function getAdapter() {
return global.BYKYDataAdapter || null;
}
function buildCatalogLookup() {
var byId = Object.create(null);
var byName = Object.create(null);
var byAlias = Object.create(null);
var bundle = getCatalogBundle();
var adapter = getAdapter();
if (bundle && bundle.catalog && Array.isArray(bundle.catalog.medicalCategories)) {
bundle.catalog.medicalCategories.forEach(function (cat) {
if (!cat || cat.status !== 'active') return;
var l1 = {
id: cat.id,
name: cat.name,
level: 1,
type: 'direction',
parentId: null,
childIds: []
};
byId[cat.id] = l1;
byName[cat.name] = l1;
if (Array.isArray(cat.children)) {
cat.children.forEach(function (ch) {
if (!ch || ch.status !== 'active') return;
l1.childIds.push(ch.id);
var l2 = {
id: ch.id,
name: ch.name,
level: 2,
type: 'condition',
parentId: cat.id,
childIds: []
};
byId[ch.id] = l2;
byName[ch.name] = l2;
});
}
});
}
if (bundle && Array.isArray(bundle.synonyms)) {
bundle.synonyms.forEach(function (syn) {
if (!syn || !syn.term || !syn.targetId) return;
var target = byId[syn.targetId];
if (!target) return;
var key = String(syn.term).trim().toLowerCase();
if (key && !byAlias[key]) byAlias[key] = target;
});
}
if (adapter && Array.isArray(adapter.UNIFIED_CATALOG_ITEMS)) {
adapter.UNIFIED_CATALOG_ITEMS.forEach(function (it) {
if (!it || it.domain !== 'medical' || it.status !== 'active') return;
if (!byId[it.id]) {
var itemObj = {
id: it.id,
name: it.name,
level: it.level || 2,
type: it.level === 1 ? 'direction' : 'condition',
parentId: it.parentId || null,
childIds: []
};
byId[it.id] = itemObj;
byName[it.name] = itemObj;
}
});
}
var knownAliases = {
'脾胃消化': 'spleen_stomach',
'慢性胃炎': 'chronic_gastritis',
'胃部不适与消化不良': 'stomach_discomfort',
'脂肪肝': 'fatty_liver',
'心脑血管': 'cardiovascular',
'妇科疾病': 'gynecology',
'失眠与睡眠障碍': 'insomnia',
'睡眠与情志': 'sleep_emotion',
'失眠': 'insomnia',
'痛经': 'dysmenorrhea',
'骨关节疾病': 'musculoskeletal',
'颈椎病': 'cervical_spondylosis',
'腰肌劳损': 'lumbar_muscle_strain',
'肩周炎': 'frozen_shoulder',
'腰椎间盘突出': 'lumbar_disc_herniation',
'呼吸疾病': 'respiratory',
'慢性支气管炎': 'chronic_bronchitis',
'过敏性鼻炎': 'allergic_rhinitis',
'慢性咽炎': 'chronic_pharyngitis',
'内分泌与代谢': 'endocrine_metabolic',
'2型糖尿病': 'type2_diabetes',
'高尿酸与痛风': 'hyperuricemia_gout',
'高脂血症': 'hyperlipidemia',
'体质辨识与调理': 'constitution_identification',
'治未病': 'preventive_tcm'
};
Object.keys(knownAliases).forEach(function (label) {
var tid = knownAliases[label];
if (!byName[label] && byId[tid]) byName[label] = byId[tid];
if (!byAlias[label.toLowerCase()] && byId[tid]) byAlias[label.toLowerCase()] = byId[tid];
});
return { byId: byId, byName: byName, byAlias: byAlias };
}
function slugFallbackId(text) {
var clean = String(text || '').trim();
if (!clean) return '';
return 'dir_' + encodeURIComponent(clean).replace(/%/g, '').toLowerCase().slice(0, 32);
}
function resolveCatalogMatch(rawItem, lookup) {
if (!rawItem) return null;
if (typeof rawItem === 'object') {
var rid = String(rawItem.id || rawItem.direction_id || '').trim();
var rname = String(rawItem.name || '').trim();
if (rid && lookup.byId[rid]) return lookup.byId[rid];
if (rname && lookup.byName[rname]) return lookup.byName[rname];
if (rname && lookup.byAlias[rname.toLowerCase()]) return lookup.byAlias[rname.toLowerCase()];
return null;
}
var s = String(rawItem).trim();
if (!s) return null;
if (lookup.byId[s]) return lookup.byId[s];
if (lookup.byName[s]) return lookup.byName[s];
if (lookup.byAlias[s.toLowerCase()]) return lookup.byAlias[s.toLowerCase()];
return null;
}
function toList(val) {
if (Array.isArray(val)) return val.filter(function (x) { return x !== null && x !== undefined && String(typeof x === 'object' ? (x.name || x.id || '') : x).trim() !== ''; });
if (typeof val === 'string' && val.trim()) {
return val.trim().split(/\s*[·、,，]\s*/).filter(Boolean);
}
return [];
}
var DEPARTMENT_TO_CATEGORY_MAP = {
'中医内科': ['spleen_stomach', 'cardiovascular', 'respiratory', 'endocrine_metabolic', 'sleep_emotion', 'liver_gallbladder', 'kidney_urology'],
'中医科': ['spleen_stomach', 'sleep_emotion', 'preventive_tcm', 'musculoskeletal', 'respiratory'],
'针灸科': ['musculoskeletal', 'sleep_emotion', 'neurology_pain'],
'推拿科': ['musculoskeletal'],
'中医骨伤科': ['musculoskeletal'],
'中医妇科': ['gynecology'],
'中医儿科': ['pediatrics'],
'治未病科': ['preventive_tcm', 'sleep_emotion'],
'中西医结合科': ['endocrine_metabolic', 'cardiovascular', 'spleen_stomach'],
'藏医内科': ['tibetan_internal'],
'藏医外治': ['tibetan_external'],
'藏医科': ['tibetan_internal', 'tibetan_external'],
'蒙医内科': ['mongolian_internal'],
'蒙医正骨': ['mongolian_bonesetting']
};
function getInstitutionDoctorsRaw(inst) {
if (!inst) return [];
var instId = String(inst.institutionId || inst.id || '').trim();
var adapter = getAdapter();
var docs = [];
var seen = Object.create(null);
if (adapter && typeof adapter.queryMedical === 'function') {
var res = adapter.queryMedical({
city: inst.city || '成都',
district: '全部区域',
categoryId: 'all',
dateRange: 'all',
supportsMultiSiteAggregation: false
});
if (res && res.ok && Array.isArray(res.doctors)) {
res.doctors.forEach(function (doc) {
var site = doc.primarySite;
if (!site || site.institutionId !== instId) return;
if (seen[doc.doctorId]) return;
seen[doc.doctorId] = true;
docs.push({
doctorId: doc.doctorId,
name: doc.name,
title: doc.title || '医师',
avatarUrl: doc.avatarUrl || '',
experienceText: doc.experienceText || '',
bio: doc.bio || '',
department: site.department || doc.department || (Array.isArray(inst.licensedDepartments) && inst.licensedDepartments[0]) || '',
siteId: site.siteId,
institutionId: site.institutionId,
institutionName: site.institutionName || inst.name,
feeInfo: site.feeInfo || null,
approvedDirectionIds: Array.isArray(site.approvedDirectionIds) ? site.approvedDirectionIds.slice() : [],
publicDirectionNames: Array.isArray(site.publicDirectionNames) ? site.publicDirectionNames.slice() : [],
slots: Array.isArray(site.slots) ? site.slots.slice() : []
});
});
}
}
if (!docs.length && Array.isArray(inst.staticDoctors) && inst.staticDoctors.length) {
inst.staticDoctors.forEach(function (sd) {
if (!sd || !sd.id || seen[sd.id]) return;
seen[sd.id] = true;
docs.push({
doctorId: sd.id,
name: sd.name,
title: sd.title || '医师',
avatarUrl: sd.avatarUrl || '',
experienceText: sd.experienceText || '',
bio: sd.bio || '',
department: sd.department || '',
siteId: instId + '-site',
institutionId: instId,
institutionName: inst.name,
feeInfo: null,
approvedDirectionIds: Array.isArray(sd.approvedDirectionIds) ? sd.approvedDirectionIds.slice() : [],
publicDirectionNames: Array.isArray(sd.directions) ? sd.directions.slice() : [],
slots: Array.isArray(sd.slots) ? sd.slots.slice() : []
});
});
}
return docs;
}
function resolveInstitutionDirections(inst, options) {
if (!inst || typeof inst !== 'object' || inst.domain === 'wellness') return [];
var lookup = buildCatalogLookup();
var instId = String(inst.institutionId || inst.id || '').trim();
var includeDeptFallback = !(options && options.includeDeptFallback === false);
var result = [];
var seenKey = Object.create(null);
function addEntry(raw, source, defaultType) {
var isObj = raw && typeof raw === 'object';
var rawName = isObj ? String(raw.name || '').trim() : String(raw || '').trim();
var rawId = isObj ? String(raw.id || raw.direction_id || '').trim() : '';
if (!rawName && !rawId) return;
var matched = resolveCatalogMatch(raw, lookup);
var finalId = matched ? matched.id : (rawId || slugFallbackId(rawName));
var finalName = rawName || (matched ? matched.name : rawId);
var dedupeKey = finalId || finalName;
if (!finalName || seenKey[dedupeKey] || seenKey['name:' + finalName]) return;
seenKey[dedupeKey] = true;
seenKey['name:' + finalName] = true;
result.push({
id: finalId,
name: finalName,
type: (isObj && raw.type) || (matched ? matched.type : (defaultType || 'direction')),
source: source,
institutionId: instId,
verified: isObj && raw.verified !== undefined ? Boolean(raw.verified) : (inst.verified !== false),
matchedDoctorIds: isObj && Array.isArray(raw.matchedDoctorIds) ? raw.matchedDoctorIds.slice() : []
});
}
var instDirs = toList(inst.institutionDirections || inst.clinicalDirections || inst.clinicalFocus);
instDirs.forEach(function (d) { addEntry(d, '机构审核方向', 'direction'); });
var docDirs = toList(inst.physicianDirections);
docDirs.forEach(function (d) { addEntry(d, '医师审核方向', 'condition'); });
if (!result.length && includeDeptFallback) {
var depts = toList(inst.licensedDepartments || inst.departments || inst.department);
depts.forEach(function (d) { addEntry(d, '核准诊疗科目', 'department'); });
}
return result;
}
function matchDoctorsForDirection(params) {
var p = params || {};
var inst = p.institution || null;
var doctors = Array.isArray(p.doctors) ? p.doctors : (inst ? getInstitutionDoctorsRaw(inst) : []);
var rawDirId = String(p.directionId || '').trim();
var rawDirName = String(p.directionName || '').trim();
var lookup = buildCatalogLookup();
var catalogItem = (rawDirId && lookup.byId[rawDirId]) ||
(rawDirName && lookup.byName[rawDirName]) ||
(rawDirName && lookup.byAlias[rawDirName.toLowerCase()]) ||
null;
var targetId = catalogItem ? catalogItem.id : rawDirId;
var targetName = rawDirName || (catalogItem ? catalogItem.name : rawDirId);
var targetCategoryId = catalogItem
? (catalogItem.level === 1 ? catalogItem.id : catalogItem.parentId)
: '';
var targetChildIds = (catalogItem && catalogItem.level === 1 && Array.isArray(catalogItem.childIds))
? catalogItem.childIds
: [];
var exactMatches = [];
var synonymMatches = [];
var verifiedAssocMatches = [];
var deptMatches = [];
doctors.forEach(function (doc) {
if (!doc) return;
var docIds = Array.isArray(doc.approvedDirectionIds) ? doc.approvedDirectionIds : [];
var docNames = Array.isArray(doc.publicDirectionNames) ? doc.publicDirectionNames : (Array.isArray(doc.directions) ? doc.directions : []);
var isExactId = false;
if (targetId && docIds.indexOf(targetId) !== -1) {
isExactId = true;
} else if (targetChildIds.length) {
for (var ci = 0; ci < docIds.length; ci++) {
if (targetChildIds.indexOf(docIds[ci]) !== -1) {
isExactId = true;
break;
}
}
}
if (isExactId) {
exactMatches.push(Object.assign({}, doc, { matchLevel: 'exact', matchedDirectionName: targetName }));
return;
}
var isSynonym = false;
if (targetName) {
for (var ni = 0; ni < docNames.length; ni++) {
var dn = String(docNames[ni] || '').trim();
if (!dn) continue;
if (dn === targetName) {
isSynonym = true;
break;
}
var resolvedDn = resolveCatalogMatch(dn, lookup);
if (resolvedDn && targetId) {
if (resolvedDn.id === targetId || (targetChildIds.length && targetChildIds.indexOf(resolvedDn.id) !== -1)) {
isSynonym = true;
break;
}
}
}
}
if (isSynonym) {
synonymMatches.push(Object.assign({}, doc, { matchLevel: 'synonym', matchedDirectionName: targetName }));
return;
}
if (targetName && doc.department && String(doc.department).trim() === targetName) {
verifiedAssocMatches.push(Object.assign({}, doc, { matchLevel: 'department', matchedDirectionName: targetName }));
return;
}
if (targetCategoryId && doc.department) {
var docDepts = toList(doc.department);
var belongsDept = docDepts.some(function (dp) {
var cats = DEPARTMENT_TO_CATEGORY_MAP[dp];
return Array.isArray(cats) && cats.indexOf(targetCategoryId) !== -1;
});
if (belongsDept) {
deptMatches.push(Object.assign({}, doc, { matchLevel: 'department', matchedDirectionName: targetName }));
}
}
});
var directMatched = exactMatches.concat(synonymMatches);
if (directMatched.length) {
return {
matchedDoctors: directMatched,
departmentDoctors: deptMatches,
matchLevel: 'exact',
hasExactMatch: true,
hasDepartmentFallback: false,
totalInstitutionDoctors: doctors.length,
targetDirection: { id: targetId, name: targetName }
};
}
var deptOnly = verifiedAssocMatches.concat(deptMatches);
if (deptOnly.length) {
return {
matchedDoctors: deptOnly,
departmentDoctors: deptOnly,
matchLevel: 'department',
hasExactMatch: false,
hasDepartmentFallback: true,
totalInstitutionDoctors: doctors.length,
targetDirection: { id: targetId, name: targetName }
};
}
return {
matchedDoctors: [],
departmentDoctors: [],
matchLevel: 'none',
hasExactMatch: false,
hasDepartmentFallback: false,
totalInstitutionDoctors: doctors.length,
targetDirection: { id: targetId, name: targetName }
};
}
function institutionMatchesDirection(inst, directionId, directionName) {
if (!inst || inst.domain === 'wellness') return false;
var targetId = String(directionId || '').trim();
var targetName = String(directionName || '').trim();
if (!targetId && !targetName) return true;
var lookup = buildCatalogLookup();
var catalogItem = (targetId && lookup.byId[targetId]) ||
(targetName && lookup.byName[targetName]) ||
(targetName && lookup.byAlias[targetName.toLowerCase()]) ||
null;
var normId = catalogItem ? catalogItem.id : targetId;
var normChildIds = (catalogItem && catalogItem.level === 1 && Array.isArray(catalogItem.childIds))
? catalogItem.childIds
: [];
var docs = getInstitutionDoctorsRaw(inst);
if (docs.length) {
var docRes = matchDoctorsForDirection({
institution: inst,
doctors: docs,
directionId: normId,
directionName: targetName
});
if (docRes.hasExactMatch) return true;
}
var instDirs = resolveInstitutionDirections(inst, { includeDeptFallback: false });
for (var i = 0; i < instDirs.length; i++) {
var d = instDirs[i];
if (normId && d.id === normId) return true;
if (normChildIds.length && normChildIds.indexOf(d.id) !== -1) return true;
if (targetName && d.name === targetName) return true;
var dCat = lookup.byId[d.id];
if (catalogItem && dCat && catalogItem.level === 2 && dCat.level === 2 && dCat.id === catalogItem.id) {
return true;
}
}
return false;
}
function formatCardAddress(address, city, selectedCity) {
var raw = String(address || '').trim();
if (!raw) return '';
var instCity = String(city || '').trim();
var curCity = String(selectedCity || instCity).trim();
if (instCity && curCity && instCity !== curCity) {
return raw;
}
if (instCity) {
var cityWithShi = instCity.slice(-1) === '市' || instCity.slice(-1) === '州' ? instCity : (instCity + '市');
if (raw.indexOf(cityWithShi) === 0 && raw.length > cityWithShi.length + 2) {
return raw.slice(cityWithShi.length).trim();
}
}
return raw;
}
global.BYKYTaxonomy = {
VERSION: '2.1.0',
STANDARD_INSTITUTION_CATEGORIES: STANDARD_INSTITUTION_CATEGORIES,
isValidStandardCategoryName: isValidStandardCategoryName,
resolveStandardCategory: resolveStandardCategory,
resolveInstitutionDirections: resolveInstitutionDirections,
getInstitutionDoctorsRaw: getInstitutionDoctorsRaw,
matchDoctorsForDirection: matchDoctorsForDirection,
institutionMatchesDirection: institutionMatchesDirection,
formatCardAddress: formatCardAddress
};
if (typeof module !== 'undefined' && module.exports) {
module.exports = global.BYKYTaxonomy;
}
})(typeof window !== 'undefined' ? window : globalThis);
;
/* internal-preview-data.js */
(function (global) {
'use strict';
var CLINIC_DEFAULT_LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="12" fill="#E8F4F6"/><path d="M18 46h28M21 46V24a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v22M28 31h8M32 27v8M28 46v-7h8v7" stroke="#266A7A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
var CLINIC_SHANYUAN_LOGO = './assets/images/institutions/shanyuan-logo.webp';
var CLINIC_RENHE_LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" rx="10" fill="#F3ECD9"/><text x="30" y="38" text-anchor="middle" font-size="24" fill="#7A643C">仁</text></svg>');
var CLINIC_XINGLIN_LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" rx="10" fill="#E0F2F6"/><text x="30" y="38" text-anchor="middle" font-size="24" fill="#266A7A">杏</text></svg>');
var SHANYUAN_DOC_AVATAR = './assets/images/doctors/shanyuan-doctor.webp';
var GANZIHE_PREVIEW_AVATARS = global.BYKYRuntime?.isInternalPreview() ? [
{ id: 'gzh-preview-1', name: '甘子河卫生院出诊医师', standardAvatarUrl: './assets/images/doctors/home-ganzihe-1.webp', rawAvatarUrl: null },
{ id: 'gzh-preview-2', name: '甘子河卫生院出诊医师', standardAvatarUrl: './assets/images/doctors/home-ganzihe-2.webp', rawAvatarUrl: null },
{ id: 'gzh-preview-3', name: '甘子河卫生院出诊医师', standardAvatarUrl: './assets/images/doctors/home-ganzihe-3.webp', rawAvatarUrl: null }
] : [];
var HOME_DIRECTION_SHORT_NAMES = {
malignant_tumor: '肿瘤康复',
gynecology: '妇科疾病',
chronic_disease_and_pain: '慢病与疼痛',
common_internal_medicine: '内科病',
'常见慢病与疼痛疾病': '慢病与疼痛',
'常见内科疾病': '内科病'
};
function getHomeDirectionShortName(dir) {
if (!dir) return '';
if (typeof dir === 'string') {
var s = dir.trim();
return HOME_DIRECTION_SHORT_NAMES[s] || s;
}
var id = String(dir.id || '').trim();
var name = String(dir.name || '').trim();
return HOME_DIRECTION_SHORT_NAMES[id] || HOME_DIRECTION_SHORT_NAMES[name] || name || id;
}
var VERIFIED_REAL_HOME_CLINICS = [
{
id: 'clinic-ganzihe',
institutionId: 'inst-ganzihe',
city: '海北州',
district: '海晏县',
name: '海晏县甘子河卫生院',
address: '青海省海北藏族自治州海晏县甘子河乡',
todayBusinessHours: { status: 'open', segments: [{ start: '09:00', end: '18:00' }] },
publicPhone: '',
licensedDepartments: ['藏医科'],
department: '藏医科',
institutionDirections: ['藏医诊疗'],
physicianDirections: [],
coverPhotoUrl: './assets/images/institutions/ganzihe-health-center.webp',
coverPhotoPosition: '50% 75%',
logo: CLINIC_DEFAULT_LOGO,
verified: true,
qualificationVerified: true,
verificationSource: '平台机构基础信息核验',
institutionCategoryCode: '',
institutionCategoryName: '',
institutionCategoryVerified: false,
medicalSystem: '藏医',
onlineBookingEnabled: null,
scheduleLoadState: 'api_disconnected',
doctors: [],
schedules: [],
isVerifiedReal: true
}
];
var INTERNAL_PREVIEW_HOME_CLINICS = global.BYKYRuntime?.isInternalPreview() ? [
{
id: 'clinic-shanyuan',
institutionId: 'inst-shanyuan',
city: '成都',
district: '金牛区',
name: '金牛善元中医诊所',
address: '成都市金牛区抚琴西路 118 号',
todayBusinessHours: { status: 'open', segments: [{ start: '09:00', end: '18:00' }] },
publicPhone: '028-8765-2108',
publicPhoneType: 'institution',
licensedDepartments: ['中医内科'],
department: '中医内科',
institutionDirections: [
{ id: 'spleen_stomach', name: '脾胃消化', type: 'direction' },
{ id: 'chronic_gastritis', name: '慢性胃炎', type: 'condition' },
{ id: 'fatty_liver', name: '脂肪肝', type: 'condition' }
],
physicianDirections: ['胃部不适与消化不良'],
coverPhotoUrl: './assets/images/institutions/clinic-01.webp',
logo: CLINIC_SHANYUAN_LOGO,
verified: true,
qualificationVerified: true,
verificationSource: '诊所备案信息核验（体验数据）',
institutionCategoryCode: 'D212',
institutionCategoryName: '中医诊所',
institutionCategoryVerified: true,
medicalSystem: '中医',
onlineBookingEnabled: true,
scheduleLoadState: 'ready',
doctors: [
{ id: 'doc-1001', name: '周明远', standardAvatarUrl: SHANYUAN_DOC_AVATAR, rawAvatarUrl: null },
{ id: 'doc-1007', name: '沈清和', standardAvatarUrl: null, rawAvatarUrl: null },
{ id: 'doc-1008', name: '许文博', standardAvatarUrl: null, rawAvatarUrl: null }
],
schedules: [
{ scheduleId: 'm-1001-jn-1', institutionId: 'inst-shanyuan', doctorId: 'doc-1001', dateKey: 'today', timeLabel: '14:00', period: '下午', status: 'active', remainingCount: 2 },
{ scheduleId: 'm-1007-jn-1', institutionId: 'inst-shanyuan', doctorId: 'doc-1007', dateKey: 'today', timeLabel: '15:30', period: '下午', status: 'active', remainingCount: 3 },
{ scheduleId: 'm-1001-jn-eve', institutionId: 'inst-shanyuan', doctorId: 'doc-1001', dateKey: 'today', timeLabel: '17:45', period: '下午', status: 'active', remainingCount: 2 },
{ scheduleId: 'm-1001-jn-2', institutionId: 'inst-shanyuan', doctorId: 'doc-1001', dateKey: 'tomorrow', timeLabel: '09:30', period: '上午', status: 'active', remainingCount: 4 },
{ scheduleId: 'm-1007-jn-2', institutionId: 'inst-shanyuan', doctorId: 'doc-1007', dateKey: 'tomorrow', timeLabel: '10:30', period: '上午', status: 'active', remainingCount: 3 },
{ scheduleId: 'm-1001-jn-wk', institutionId: 'inst-shanyuan', doctorId: 'doc-1001', dateKey: 'weekend', dateLabel: '周六', weekday: 6, timeLabel: '09:30', period: '上午', status: 'active', remainingCount: 3 }
]
},
{
id: 'clinic-renhe',
institutionId: 'inst-renhe-qy',
city: '成都',
district: '青羊区',
name: '青羊仁和中医门诊部',
address: '成都市青羊区青羊上街 68 号',
todayBusinessHours: { status: 'open', segments: [{ start: '08:30', end: '12:00' }, { start: '14:00', end: '18:30' }] },
publicPhone: '028-8624-3190',
publicPhoneType: 'institution',
licensedDepartments: ['中医内科', '中医妇科'],
department: '中医内科 · 中医妇科',
institutionDirections: [
{ id: 'chronic_gastritis', name: '慢性胃炎', type: 'condition' },
{ id: 'cardiovascular', name: '心脑血管', type: 'direction' },
{ id: 'dysmenorrhea', name: '痛经', type: 'condition' },
{ id: 'insomnia', name: '失眠', type: 'condition' }
],
physicianDirections: ['高血压', '月经不调'],
coverPhotoUrl: './assets/images/institutions/clinic-02.webp',
logo: CLINIC_RENHE_LOGO,
verified: true,
qualificationVerified: true,
verificationSource: '医疗机构执业许可证核验（体验数据）',
institutionCategoryCode: 'D120',
institutionCategoryName: '中医门诊部',
institutionCategoryVerified: true,
medicalSystem: '中医',
onlineBookingEnabled: true,
scheduleLoadState: 'ready',
doctors: [
{ id: 'doc-1002', name: '赵景和', standardAvatarUrl: './assets/images/doctors/preview-1002.svg', rawAvatarUrl: null },
{ id: 'doc-1004', name: '林素清', standardAvatarUrl: './assets/images/doctors/preview-1004.svg', rawAvatarUrl: null }
],
schedules: [
{ scheduleId: 'm-1002-qy-1', institutionId: 'inst-renhe-qy', doctorId: 'doc-1002', dateKey: 'today', timeLabel: '15:30', period: '下午', status: 'active', remainingCount: 2 },
{ scheduleId: 'm-1004-qy-1', institutionId: 'inst-renhe-qy', doctorId: 'doc-1004', dateKey: 'today', timeLabel: '16:00', period: '下午', status: 'active', remainingCount: 2 },
{ scheduleId: 'm-1004-qy-2', institutionId: 'inst-renhe-qy', doctorId: 'doc-1004', dateKey: 'tomorrow', timeLabel: '09:00', period: '上午', status: 'active', remainingCount: 4 },
{ scheduleId: 'm-1002-qy-2', institutionId: 'inst-renhe-qy', doctorId: 'doc-1002', dateKey: 'tomorrow', timeLabel: '10:00', period: '上午', status: 'active', remainingCount: 3 }
]
},
{
id: 'clinic-xinglin',
institutionId: 'inst-xinglin-jj',
city: '成都',
district: '锦江区',
name: '锦江杏林中医诊所',
address: '成都市锦江区水碾河路 39 号',
todayBusinessHours: { status: 'open', segments: [{ start: '09:00', end: '19:30' }] },
publicPhone: '028-8443-6512',
publicPhoneType: 'institution',
licensedDepartments: ['中医骨伤科'],
department: '中医骨伤科',
institutionDirections: [
{ id: 'cervical_spondylosis', name: '颈椎病', type: 'condition' },
{ id: 'lumbar_muscle_strain', name: '腰肌劳损', type: 'condition' },
{ id: 'constitution_identification', name: '体质辨识与调理', type: 'condition' }
],
physicianDirections: ['肩周炎', '腰椎间盘突出'],
coverPhotoUrl: './assets/images/institutions/clinic-03.webp',
logo: CLINIC_XINGLIN_LOGO,
verified: true,
qualificationVerified: true,
verificationSource: '诊所备案信息核验（体验数据）',
institutionCategoryCode: 'D212',
institutionCategoryName: '中医诊所',
institutionCategoryVerified: true,
medicalSystem: '中医',
onlineBookingEnabled: true,
scheduleLoadState: 'ready',
doctors: [
{ id: 'doc-1003', name: '陈启安', standardAvatarUrl: './assets/images/doctors/preview-1003.svg', rawAvatarUrl: null }
],
schedules: [
{ scheduleId: 'm-1003-jj-1', institutionId: 'inst-xinglin-jj', doctorId: 'doc-1003', dateKey: 'today', timeLabel: '14:30', period: '下午', status: 'active', remainingCount: 1 },
{ scheduleId: 'm-1003-jj-2', institutionId: 'inst-xinglin-jj', doctorId: 'doc-1003', dateKey: 'day2', offsetDays: 2, timeLabel: '10:00', period: '上午', status: 'active', remainingCount: 3 }
]
}
] : [];
var HOME_RECOMMENDATIONS = [
{
institutionId: 'inst-ganzihe',
homeCategory: '卫生院',
homeAddress: '青海省海北州海晏县甘子河乡',
homeDirections: [
{ id: 'malignant_tumor', name: '肿瘤康复' },
{ id: 'gynecology', name: '妇科疾病' },
{ id: 'chronic_disease_and_pain', name: '常见慢病与疼痛疾病' },
{ id: 'common_internal_medicine', name: '常见内科疾病' }
],
featuredServicePreview: global.BYKYRuntime?.isInternalPreview()
? {
isPrototypeData: true,
featureTitle: '藏医特色诊疗',
medicalCategory: '民族医',
institutionCategory: '卫生院',
featureServices: [],
featureTechniques: [
{ id: 'tibetan_medicated_bath', name: '藏药浴' },
{ id: 'tibetan_external_compress', name: '藏药外敷' },
{ id: 'tibetan_moxibustion', name: '藏医灸法' }
]
}
: null,
homeDutyPreview: global.BYKYRuntime?.isInternalPreview()
? {
doctorCount: 11,
offsetDays: 1,
time: '09:00',
preferredMaxAvatars: 2,
doctors: GANZIHE_PREVIEW_AVATARS
}
: null
},
{
institutionId: 'inst-shanyuan',
featuredServicePreview: global.BYKYRuntime?.isInternalPreview()
? {
isPrototypeData: true,
featureTitle: '肝病诊疗 · 肾病诊疗',
medicalCategory: '',
institutionCategory: '中医诊所',
featureServices: [
{ id: 'thousand_herb_pharmacy', name: '千味药房' },
{ id: 'herbal_decoction', name: '中药代煎' }
],
featureTechniques: []
}
: null
},
{
institutionId: 'inst-renhe-qy',
featuredServicePreview: global.BYKYRuntime?.isInternalPreview()
? {
isPrototypeData: true,
featureTitle: '中医内科 · 针灸科',
medicalCategory: '',
institutionCategory: '中医门诊部',
featureServices: [],
featureTechniques: [
{ id: 'buccal_acupuncture', name: '颊针疗法' },
{ id: 'moxibustion', name: '艾灸' },
{ id: 'tuina_bonesetting', name: '推拿正骨' }
]
}
: null
},
{
institutionId: 'inst-xinglin-jj',
featuredServicePreview: global.BYKYRuntime?.isInternalPreview()
? {
isPrototypeData: true,
featureTitle: '中医骨伤 · 体质调理',
medicalCategory: '',
institutionCategory: '中医诊所',
featureServices: [],
featureTechniques: [
{ id: 'pediatric_tuina', name: '小儿推拿' },
{ id: 'guasha', name: '刮痧' },
{ id: 'cupping', name: '拔罐' },
{ id: 'suspended_moxibustion', name: '悬灸' }
]
}
: null
}
];
function getHomeDutyPreview(clinic) {
var preview = clinic.homeDutyPreview;
var calendar = global.BYKYBookingAvailability;
if (!preview || !global.BYKYRuntime?.isInternalPreview() || !calendar) return null;
var today = calendar.getBeijingNow();
var date = calendar.addDaysToBjDate(today, preview.offsetDays);
var offset = calendar.diffDaysBj(today, date);
var prefix = ['今日', '明日'][offset] || (date.month + '月' + date.day + '日');
var docCount = Math.max(0, Number(preview.doctorCount) || 0);
var isWellnessClinic = Boolean(clinic && (clinic.domain === 'wellness' || clinic.serviceDomain === 'wellness' || clinic.isMedical === false));
return {
code: 'preview_summary',
doctorCount: docCount,
count: docCount,
doctors: Array.isArray(preview.doctors) ? preview.doctors.slice() : [],
preferredMaxAvatars: preview.preferredMaxAvatars || 2,
line1: docCount + '位医师出诊',
line2: prefix + preview.time + '起可约',
button: { label: isWellnessClinic ? '去预约' : '去挂号', act: 'openInstDoctors', variant: 'primary', hasArrow: true }
};
}
function normalizeFeaturedTagItems(rawList) {
if (!Array.isArray(rawList)) return [];
return rawList.map(function (item) {
if (!item) return null;
if (typeof item === 'string') {
var s = item.trim();
return s ? { id: s, name: s } : null;
}
var id = String(item.id || item.name || '').trim();
var name = String(item.name || item.id || '').trim();
return name ? { id: id || name, name: name } : null;
}).filter(Boolean);
}
function resolveFeaturedServiceMeta(clinic) {
var empty = { featureTitle: '', medicalCategory: '', institutionCategory: '', featureServices: [], featureTechniques: [], featuredTechLabel: '特色技术', featuredItems: [], isPrototypeData: false };
if (!clinic || typeof clinic !== 'object') return empty;
var isProd = Boolean(global.BYKYRuntime && typeof global.BYKYRuntime.isProduction === 'function' && global.BYKYRuntime.isProduction());
var isApprovedFormal = clinic.featuredServiceConfirmed === true && clinic.featuredServiceApproved === true;
var src = null;
var isProto = false;
if (isApprovedFormal) {
src = clinic;
} else if (!isProd && global.BYKYRuntime?.isInternalPreview() && clinic.featuredServicePreview && typeof clinic.featuredServicePreview === 'object') {
src = clinic.featuredServicePreview;
isProto = true;
}
if (!src) return empty;
var featureTitle = String(src.featureTitle || src.featuredServiceName || '').trim();
var services = normalizeFeaturedTagItems(src.featureServices);
var techniques = normalizeFeaturedTagItems(src.featureTechniques);
var hasServices = services.length > 0;
var label = hasServices ? '特色服务' : (String(src.featuredTechLabel || '特色技术').trim() || '特色技术');
var items = hasServices ? services : techniques;
return {
featureTitle: featureTitle,
medicalCategory: String(src.medicalCategory || '').trim(),
institutionCategory: String(src.institutionCategory || '').trim(),
featureServices: services,
featureTechniques: techniques,
featuredTechLabel: label,
featuredItems: items,
isPrototypeData: isProto
};
}
function getHomeClinics() {
var records = VERIFIED_REAL_HOME_CLINICS.concat(INTERNAL_PREVIEW_HOME_CLINICS);
return HOME_RECOMMENDATIONS.flatMap(function (config) {
var clinic = records.find(function (item) { return item.institutionId === config.institutionId; });
return clinic ? [Object.assign({}, clinic, config)] : [];
});
}
global.BYKYHomeData = {
getHomeClinics: getHomeClinics,
getHomeDutyPreview: getHomeDutyPreview,
getHomeDirectionShortName: getHomeDirectionShortName,
resolveFeaturedServiceMeta: resolveFeaturedServiceMeta,
VERIFIED_REAL_HOME_CLINICS: VERIFIED_REAL_HOME_CLINICS,
INTERNAL_PREVIEW_HOME_CLINICS: INTERNAL_PREVIEW_HOME_CLINICS
};
})(typeof window !== 'undefined' ? window : globalThis);
;
/* booking-availability-service.js */
(function (global) {
'use strict';
var BJ_OFFSET_MS = 8 * 60 * 60 * 1000;
var DAY_MS = 24 * 60 * 60 * 1000;
var DEFAULT_MAX_BOOKING_WINDOW_DAYS = 30;
var WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function pad2(n) {
return n < 10 ? ('0' + n) : String(n);
}
function parseTimestampInput(input) {
if (input instanceof Date) {
var tDate = input.getTime();
return isFinite(tDate) ? tDate : null;
}
if (typeof input === 'number' && isFinite(input)) {
return input;
}
if (typeof input === 'string') {
var raw = input.trim();
if (!raw) return null;
var localMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(raw);
if (localMatch) {
var y = parseInt(localMatch[1], 10);
var m = parseInt(localMatch[2], 10);
var d = parseInt(localMatch[3], 10);
var hh = localMatch[4] !== undefined ? parseInt(localMatch[4], 10) : 0;
var mm = localMatch[5] !== undefined ? parseInt(localMatch[5], 10) : 0;
var ss = localMatch[6] !== undefined ? parseInt(localMatch[6], 10) : 0;
return Date.UTC(y, m - 1, d, hh, mm, ss, 0) - BJ_OFFSET_MS;
}
var parsed = Date.parse(raw);
return isFinite(parsed) ? parsed : null;
}
return null;
}
function getUrlTestNowOverride() {
try {
if (!global || !global.location || !global.location.search) return null;
var sp = new URLSearchParams(global.location.search);
var v = sp.get('__bykyNow');
return v ? parseTimestampInput(v) : null;
} catch (e) {
return null;
}
}
function timestampToBeijingParts(timestampMs) {
var bjDate = new Date(timestampMs + BJ_OFFSET_MS);
var year = bjDate.getUTCFullYear();
var month = bjDate.getUTCMonth() + 1;
var day = bjDate.getUTCDate();
var weekday = bjDate.getUTCDay();
var hour = bjDate.getUTCHours();
var minute = bjDate.getUTCMinutes();
var second = bjDate.getUTCSeconds();
return {
timestamp: timestampMs,
year: year,
month: month,
day: day,
weekday: weekday,
hour: hour,
minute: minute,
second: second,
minutesOfDay: hour * 60 + minute,
dateIso: year + '-' + pad2(month) + '-' + pad2(day),
isoString: year + '-' + pad2(month) + '-' + pad2(day) + 'T' + pad2(hour) + ':' + pad2(minute) + ':' + pad2(second) + '+08:00'
};
}
function getBeijingNow(nowInput) {
if (nowInput && typeof nowInput === 'object' && typeof nowInput.timestamp === 'number' && nowInput.dateIso) {
return nowInput;
}
var ts = parseTimestampInput(nowInput);
if (ts === null && global && global.__BYKY_TEST_NOW__ !== undefined && global.__BYKY_TEST_NOW__ !== null) {
ts = parseTimestampInput(global.__BYKY_TEST_NOW__);
}
if (ts === null) {
ts = getUrlTestNowOverride();
}
if (ts === null) {
ts = Date.now();
}
return timestampToBeijingParts(ts);
}
function bjLocalToUtcMs(year, month, day, hour, minute, second) {
return Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, 0) - BJ_OFFSET_MS;
}
function addDaysToBjDate(base, deltaDays) {
var midnightUtcMs = bjLocalToUtcMs(base.year, base.month, base.day, 0, 0, 0) + (deltaDays * DAY_MS);
var p = timestampToBeijingParts(midnightUtcMs);
return {
year: p.year,
month: p.month,
day: p.day,
weekday: p.weekday,
dateIso: p.dateIso
};
}
function parseIsoDateParts(str) {
if (!str || typeof str !== 'string') return null;
var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str.trim());
if (!m) return null;
var y = parseInt(m[1], 10);
var mo = parseInt(m[2], 10);
var d = parseInt(m[3], 10);
if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
var ms = bjLocalToUtcMs(y, mo, d, 0, 0, 0);
var check = timestampToBeijingParts(ms);
if (check.year !== y || check.month !== mo || check.day !== d) return null;
return {
year: check.year,
month: check.month,
day: check.day,
weekday: check.weekday,
dateIso: check.dateIso
};
}
function diffDaysBj(fromBj, toDateParts) {
var a = Date.UTC(fromBj.year, fromBj.month - 1, fromBj.day);
var b = Date.UTC(toDateParts.year, toDateParts.month - 1, toDateParts.day);
return Math.round((b - a) / DAY_MS);
}
function getNextMidnightBeijingMs(nowBj) {
var nextDay = addDaysToBjDate(nowBj, 1);
return bjLocalToUtcMs(nextDay.year, nextDay.month, nextDay.day, 0, 0, 0);
}
function getCurrentWeekendOffsets(weekday) {
if (weekday === 6) return [0, 1];
if (weekday === 0) return [0];
return [6 - weekday, 7 - weekday];
}
function parseExactTimeHHMM(raw) {
if (!raw || typeof raw !== 'string') return null;
var m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw.trim());
if (!m) return null;
var hh = parseInt(m[1], 10);
var mm = parseInt(m[2], 10);
if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
return {
hour: hh,
minute: mm,
hhmm: pad2(hh) + ':' + pad2(mm),
minutesOfDay: hh * 60 + mm
};
}
function normalizePeriodLabel(raw) {
var s = String(raw || '').trim();
if (!s) return '';
if (s.indexOf('上午') !== -1 || s.toLowerCase() === 'am' || s.toLowerCase() === 'morning') return '上午';
if (s.indexOf('下午') !== -1 || s.toLowerCase() === 'pm' || s.toLowerCase() === 'afternoon') return '下午';
if (s.indexOf('晚间') !== -1 || s.indexOf('夜诊') !== -1 || s.indexOf('晚上') !== -1 || s.toLowerCase() === 'evening') return '晚间';
if (s.indexOf('全天') !== -1 || s.toLowerCase() === 'all_day') return '全天';
return '';
}
function getPeriodTiming(periodLabel) {
if (periodLabel === '上午') return { sortHour: 8, sortMinute: 0, cutoffHour: 12, cutoffMinute: 0 };
if (periodLabel === '下午') return { sortHour: 13, sortMinute: 30, cutoffHour: 18, cutoffMinute: 0 };
if (periodLabel === '晚间') return { sortHour: 18, sortMinute: 0, cutoffHour: 21, cutoffMinute: 0 };
return { sortHour: 8, sortMinute: 0, cutoffHour: 18, cutoffMinute: 0 };
}
function isSlotStatusActive(slot, context) {
if (!slot || typeof slot !== 'object') return false;
var st = String(slot.status || 'active').toLowerCase();
if (
st === 'cancelled' || st === 'canceled' || st === 'stopped' ||
st === 'suspended' || st === 'closed' || st === 'invalid' ||
st === 'inactive' || st === 'offline' || st === 'disabled'
) {
return false;
}
if (
slot.isCancelled === true || slot.isStopped === true ||
slot.bookingClosed === true || slot.isValid === false ||
slot.isActive === false || slot.inBookingWindow === false
) {
return false;
}
if (slot.doctorActive === false || slot.doctorStopped === true || slot.serviceActive === false) {
return false;
}
if (slot.publishStatus && slot.publishStatus !== 'online') return false;
if (slot.reviewStatus && slot.reviewStatus !== 'approved') return false;
if (context && typeof context === 'object') {
if (context.doctorActive === false || context.doctorStopped === true || context.serviceActive === false) {
return false;
}
var docSt = String(context.doctorStatus || '').toLowerCase();
if (docSt === 'stopped' || docSt === 'suspended' || docSt === 'inactive' || docSt === 'offline') {
return false;
}
if (context.publishStatus && context.publishStatus !== 'online') return false;
if (context.reviewStatus && context.reviewStatus !== 'approved') return false;
}
return true;
}
function resolveRelativeDateParts(slot, nowBj) {
var key = String(slot.dateKey || '').toLowerCase();
var lbl = String(slot.dateLabel || '');
var delta = null;
if (typeof slot.offsetDays === 'number' && isFinite(slot.offsetDays)) {
delta = Math.trunc(slot.offsetDays);
} else if (key === 'today' || slot.isToday === true) {
delta = 0;
} else if (key === 'tomorrow') {
delta = 1;
} else if (key === 'day2' || key === 'day_after_tomorrow') {
delta = 2;
} else if (key === 'day3') {
delta = 3;
} else if (key === 'sunday' || (key === 'weekend' && (lbl.indexOf('周日') !== -1 || lbl.indexOf('星期日') !== -1 || slot.weekday === 0))) {
delta = (7 - nowBj.weekday) % 7;
} else if (key === 'saturday' || key === 'weekend' || slot.isWeekend === true) {
var isSun = lbl.indexOf('周日') !== -1 || lbl.indexOf('星期日') !== -1 || slot.weekday === 0;
if (isSun) {
delta = (7 - nowBj.weekday) % 7;
} else {
delta = nowBj.weekday === 0 ? 6 : (6 - nowBj.weekday);
}
}
if (delta === null) return null;
return addDaysToBjDate(nowBj, delta);
}
function evaluateSlot(slot, nowInput, options) {
var nowBj = getBeijingNow(nowInput);
var opts = options && typeof options === 'object' ? options : {};
var maxWindowDays = typeof opts.maxBookingWindowDays === 'number' && isFinite(opts.maxBookingWindowDays)
? opts.maxBookingWindowDays
: DEFAULT_MAX_BOOKING_WINDOW_DAYS;
var baseFail = function (reason) {
return {
raw: slot,
slotId: slot && (slot.slotId || slot.scheduleId) ? String(slot.slotId || slot.scheduleId) : '',
doctorId: (slot && slot.doctorId) || opts.doctorId || '',
isValid: false,
invalidReason: reason
};
};
if (!slot || typeof slot !== 'object') return baseFail('invalid_slot');
if (!isSlotStatusActive(slot, opts)) return baseFail('inactive_or_stopped');
var remaining = Number(slot.remainingCount);
if (!isFinite(remaining) || remaining <= 0) return baseFail('no_remaining_quota');
var dateParts = null;
var hasExactTime = false;
var hhmm = '';
var periodLabel = '';
var startTimestamp = null;
var periodCutoffTimestamp = null;
var minutesOfDay = 0;
var startAtMs = parseTimestampInput(slot.serviceStartAt);
if (startAtMs !== null) {
var sp = timestampToBeijingParts(startAtMs);
dateParts = { year: sp.year, month: sp.month, day: sp.day, weekday: sp.weekday, dateIso: sp.dateIso };
hasExactTime = true;
hhmm = pad2(sp.hour) + ':' + pad2(sp.minute);
minutesOfDay = sp.minutesOfDay;
startTimestamp = startAtMs;
} else {
if (slot.date && slot.isRelativeDemo !== true) {
dateParts = parseIsoDateParts(slot.date);
}
if (!dateParts) {
dateParts = resolveRelativeDateParts(slot, nowBj);
}
if (!dateParts) return baseFail('missing_date');
var exactTime = parseExactTimeHHMM(slot.startTime) || parseExactTimeHHMM(slot.timeLabel);
if (exactTime) {
hasExactTime = true;
hhmm = exactTime.hhmm;
minutesOfDay = exactTime.minutesOfDay;
startTimestamp = bjLocalToUtcMs(dateParts.year, dateParts.month, dateParts.day, exactTime.hour, exactTime.minute, 0);
} else {
periodLabel = normalizePeriodLabel(slot.period || slot.timeLabel);
if (!periodLabel) return baseFail('missing_time_or_period');
var pt = getPeriodTiming(periodLabel);
hasExactTime = false;
minutesOfDay = pt.sortHour * 60 + pt.sortMinute;
startTimestamp = bjLocalToUtcMs(dateParts.year, dateParts.month, dateParts.day, pt.sortHour, pt.sortMinute, 0);
periodCutoffTimestamp = bjLocalToUtcMs(dateParts.year, dateParts.month, dateParts.day, pt.cutoffHour, pt.cutoffMinute, 0);
}
}
var dayOffset = diffDaysBj(nowBj, dateParts);
if (dayOffset < 0) return baseFail('past_date');
if (dayOffset > maxWindowDays) return baseFail('beyond_booking_window');
var openMs = parseTimestampInput(slot.openAt || slot.bookingOpenAt);
if (openMs !== null && nowBj.timestamp < openMs) {
return baseFail('before_open_window');
}
var leadMinutes = Number(
slot.bookingLeadMinutes !== undefined ? slot.bookingLeadMinutes :
(slot.leadMinutes !== undefined ? slot.leadMinutes : (opts.defaultLeadMinutes || 0))
);
if (!isFinite(leadMinutes) || leadMinutes < 0) leadMinutes = 0;
var explicitCutoffMs = parseTimestampInput(slot.cutoffAt || slot.bookingCutoffAt);
var effectiveCutoffMs;
if (explicitCutoffMs !== null) {
effectiveCutoffMs = explicitCutoffMs;
} else if (hasExactTime) {
effectiveCutoffMs = startTimestamp - (leadMinutes * 60 * 1000);
} else {
var serviceEndMs = parseTimestampInput(slot.serviceEndAt);
effectiveCutoffMs = (serviceEndMs !== null ? serviceEndMs : periodCutoffTimestamp) - (leadMinutes * 60 * 1000);
}
if (nowBj.timestamp >= effectiveCutoffMs) {
return baseFail('past_cutoff');
}
if (hasExactTime && nowBj.timestamp >= startTimestamp) {
return baseFail('past_service_start');
}
if (!hasExactTime && periodCutoffTimestamp !== null && nowBj.timestamp >= periodCutoffTimestamp) {
return baseFail('past_period');
}
var weekendOffsets = getCurrentWeekendOffsets(nowBj.weekday);
var isCurrentWeekend = weekendOffsets.indexOf(dayOffset) !== -1 && (dateParts.weekday === 6 || dateParts.weekday === 0);
var expiryTimestamp = hasExactTime
? Math.min(effectiveCutoffMs, startTimestamp)
: effectiveCutoffMs;
var evalObj = {
raw: slot,
slotId: String(slot.slotId || slot.scheduleId || ''),
doctorId: String(slot.doctorId || opts.doctorId || ''),
remainingCount: Math.floor(remaining),
year: dateParts.year,
month: dateParts.month,
day: dateParts.day,
weekday: dateParts.weekday,
weekdayLabel: WEEKDAY_CN[dateParts.weekday],
dateIso: dateParts.dateIso,
dayOffset: dayOffset,
hasExactTime: hasExactTime,
hhmm: hhmm,
periodLabel: periodLabel,
startTimestamp: startTimestamp,
effectiveCutoffMs: effectiveCutoffMs,
expiryTimestamp: expiryTimestamp,
minutesOfDay: minutesOfDay,
sortMinutes: dayOffset * 1440 + minutesOfDay,
isToday: dayOffset === 0,
isTomorrow: dayOffset === 1,
isCurrentWeekend: isCurrentWeekend,
isValid: true,
invalidReason: ''
};
evalObj.detailDateLabel = formatSlotDetailDate(evalObj, nowBj);
evalObj.detailTimeLabel = hasExactTime ? hhmm : periodLabel;
evalObj.detailFullLabel = evalObj.detailDateLabel + ' ' + evalObj.detailTimeLabel;
return evalObj;
}
function formatSlotDetailDate(evalSlot, nowBj) {
if (evalSlot.dayOffset === 0) return '今日';
if (evalSlot.dayOffset === 1) return '明日';
var prefix = evalSlot.year !== nowBj.year ? (evalSlot.year + '年') : '';
return prefix + evalSlot.month + '月' + evalSlot.day + '日（' + evalSlot.weekdayLabel + '）';
}
function filterSlotsByRange(evaluatedSlots, dateRange, nowInput) {
var range = dateRange || 'all';
var nowBj = getBeijingNow(nowInput);
var list = (Array.isArray(evaluatedSlots) ? evaluatedSlots : []).filter(function (s) {
if (!s || !s.isValid) return false;
if (range === 'all') return true;
if (range === 'today') return s.dayOffset === 0;
if (range === 'tomorrow') return s.dayOffset === 1;
if (range === '3days') return s.dayOffset >= 0 && s.dayOffset <= 2;
if (range === 'weekend') return s.isCurrentWeekend === true;
return true;
});
list.sort(function (a, b) {
if (a.startTimestamp !== b.startTimestamp) return a.startTimestamp - b.startTimestamp;
if (a.hasExactTime !== b.hasExactTime) return a.hasExactTime ? -1 : 1;
return a.sortMinutes - b.sortMinutes;
});
void nowBj;
return list;
}
function formatEarliestSlotLabel(evalSlot, nowInput, dateRange) {
if (!evalSlot || !evalSlot.isValid) return '';
var nowBj = getBeijingNow(nowInput);
var range = dateRange || 'all';
var datePrefix = '';
if (range === 'weekend') {
datePrefix = evalSlot.weekday === 6 ? '周六' : '周日';
} else if (evalSlot.dayOffset === 0) {
datePrefix = '今日';
} else if (evalSlot.dayOffset === 1) {
datePrefix = '明日';
} else {
var yearPrefix = evalSlot.year !== nowBj.year ? (evalSlot.year + '年') : '';
datePrefix = yearPrefix + evalSlot.month + '月' + evalSlot.day + '日';
}
if (evalSlot.hasExactTime) {
return datePrefix + evalSlot.hhmm + '起可约';
}
return datePrefix + evalSlot.periodLabel + '可约';
}
function findEarliestValidSlot(rawSlots, options) {
var opts = options && typeof options === 'object' ? options : {};
var nowBj = getBeijingNow(opts.now);
var range = opts.dateRange || 'all';
var evaluated = (Array.isArray(rawSlots) ? rawSlots : []).map(function (sl) {
return evaluateSlot(sl, nowBj, opts);
});
var validAll = filterSlotsByRange(evaluated, 'all', nowBj);
var validInRange = filterSlotsByRange(evaluated, range, nowBj);
var earliest = validInRange.length ? validInRange[0] : null;
return {
nowBj: nowBj,
evaluated: evaluated,
validAll: validAll,
validInRange: validInRange,
earliest: earliest,
label: earliest ? formatEarliestSlotLabel(earliest, nowBj, range) : '',
hasBookableSlots: Boolean(earliest),
bookableToday: validAll.some(function (s) { return s.isToday; }),
bookableTomorrow: validAll.some(function (s) { return s.isTomorrow; }),
bookableWeekend: validAll.some(function (s) { return s.isCurrentWeekend; }),
bookableAny: validAll.length > 0,
nextExpiryTimestamp: earliest ? earliest.expiryTimestamp : getNextMidnightBeijingMs(nowBj)
};
}
function resolveMedicalBookingStatus(input, nowInput) {
var cfg = input && typeof input === 'object' ? input : {};
var nowBj = getBeijingNow(nowInput !== undefined ? nowInput : cfg.now);
var dateRange = cfg.dateRange || 'all';
var loadState = cfg.loadState || 'ready';
var doctorsInput = Array.isArray(cfg.doctors) ? cfg.doctors : [];
var allDoctors = doctorsInput.slice();
if (loadState === 'loading') {
return {
code: 'schedule_loading',
doctorCount: 0,
doctors: [],
allDoctors: allDoctors,
text: '正在查询预约信息',
line1: '正在查询预约信息',
line2: '',
slotLabel: '',
detailText: '正在查询实时排班信息',
ctaLabel: '查询中',
ctaVariant: 'muted',
ctaAction: 'none',
earliestSlot: null,
earliestDateIso: '',
hasBookableSlots: false,
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: dateRange === 'all',
sortRank: 8,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj),
evaluatedAtIso: nowBj.isoString
};
}
if (loadState === 'error') {
return {
code: 'schedule_error',
doctorCount: 0,
doctors: [],
allDoctors: allDoctors,
text: '暂时无法获取预约信息',
line1: '暂时无法获取预约信息',
line2: '',
slotLabel: '',
detailText: '暂时无法获取预约信息，请稍后重试',
ctaLabel: '重试',
ctaVariant: 'secondary',
ctaAction: 'retry',
earliestSlot: null,
earliestDateIso: '',
hasBookableSlots: false,
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: dateRange === 'all',
sortRank: 7,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj),
evaluatedAtIso: nowBj.isoString
};
}
if (loadState === 'info_only') {
return {
code: 'info_only',
doctorCount: 0,
doctors: [],
allDoctors: allDoctors,
text: '可查看机构信息',
line1: '可查看机构信息',
line2: '',
slotLabel: '',
detailText: '当前展示机构基础信息，可查看机构详情了解更多',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
earliestSlot: null,
earliestDateIso: '',
hasBookableSlots: false,
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: dateRange === 'all',
sortRank: 6,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj),
evaluatedAtIso: nowBj.isoString
};
}
if (loadState === 'api_disconnected' || loadState === 'unconnected' || loadState === 'unavailable') {
var confirmedOnline = cfg.onlineBookingEnabled === true;
return {
code: 'api_disconnected',
doctorCount: 0,
doctors: [],
allDoctors: allDoctors,
text: '暂时无法获取预约信息',
line1: '暂时无法获取预约信息',
line2: '',
slotLabel: '',
detailText: confirmedOnline
? '该机构已开通在线预约，当前环境暂未连接实时排班接口，暂时无法获取最新号源'
: '当前环境暂未连接实时排班接口，暂时无法获取最新排班与号源状态',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
earliestSlot: null,
earliestDateIso: '',
hasBookableSlots: false,
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: dateRange === 'all',
sortRank: 5,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj),
evaluatedAtIso: nowBj.isoString
};
}
if (cfg.onlineBookingEnabled === false || loadState === 'not_opened') {
return {
code: 'not_opened',
doctorCount: 0,
doctors: [],
allDoctors: allDoctors,
text: '暂未开通在线预约',
line1: '暂未开通在线预约',
line2: '',
slotLabel: '',
detailText: '该机构暂未开通在线预约，可查看机构详情了解现场挂号方式',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
earliestSlot: null,
earliestDateIso: '',
hasBookableSlots: false,
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: dateRange === 'all',
sortRank: 6,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj),
evaluatedAtIso: nowBj.isoString
};
}
var doctorById = Object.create(null);
doctorsInput.forEach(function (doc) {
if (!doc || typeof doc !== 'object') return;
var id = String(doc.id || doc.doctorId || '').trim();
if (id && !doctorById[id]) doctorById[id] = doc;
});
var evaluatedAll = [];
var evalOptsBase = {
maxBookingWindowDays: cfg.maxBookingWindowDays,
defaultLeadMinutes: cfg.defaultLeadMinutes
};
if (Array.isArray(cfg.schedules)) {
var instId = cfg.institutionId ? String(cfg.institutionId) : '';
cfg.schedules.forEach(function (sl) {
if (!sl || typeof sl !== 'object') return;
if (instId && sl.institutionId && String(sl.institutionId) !== instId) return;
var docId = String(sl.doctorId || '').trim();
var docObj = docId ? doctorById[docId] : null;
var ev = evaluateSlot(sl, nowBj, Object.assign({}, evalOptsBase, {
doctorId: docId,
doctorStatus: docObj ? docObj.status : '',
doctorActive: docObj ? docObj.isActive : undefined,
doctorStopped: docObj ? (docObj.isStopped === true || docObj.stopped === true) : false
}));
evaluatedAll.push(ev);
});
} else if (doctorsInput.length && doctorsInput.some(function (d) { return Array.isArray(d && d.slots); })) {
doctorsInput.forEach(function (doc) {
if (!doc || typeof doc !== 'object') return;
var docId = String(doc.id || doc.doctorId || '').trim();
var docSlots = Array.isArray(doc.slots) ? doc.slots : [];
docSlots.forEach(function (sl) {
var ev = evaluateSlot(sl, nowBj, Object.assign({}, evalOptsBase, {
doctorId: docId,
doctorStatus: doc.status || '',
doctorActive: doc.isActive,
doctorStopped: doc.isStopped === true || doc.stopped === true
}));
evaluatedAll.push(ev);
});
});
} else if (Array.isArray(cfg.slots)) {
cfg.slots.forEach(function (sl) {
var docId = String((sl && sl.doctorId) || '').trim();
var docObj = docId ? doctorById[docId] : null;
evaluatedAll.push(evaluateSlot(sl, nowBj, Object.assign({}, evalOptsBase, {
doctorId: docId,
doctorStatus: docObj ? docObj.status : '',
doctorActive: docObj ? docObj.isActive : undefined,
doctorStopped: docObj ? (docObj.isStopped === true || docObj.stopped === true) : false
})));
});
}
var validAll = filterSlotsByRange(evaluatedAll, 'all', nowBj);
var validInRange = filterSlotsByRange(evaluatedAll, dateRange, nowBj);
var validToday = filterSlotsByRange(evaluatedAll, 'today', nowBj);
var todayDoctorIds = Object.create(null);
var todayBookableDoctors = [];
validToday.forEach(function (ev) {
var did = ev.doctorId;
if (!did || todayDoctorIds[did]) return;
todayDoctorIds[did] = true;
var dObj = doctorById[did];
if (dObj) {
todayBookableDoctors.push(dObj);
} else if (ev.raw && ev.raw.doctorName) {
todayBookableDoctors.push({ id: did, name: ev.raw.doctorName });
}
});
var bookableToday = validToday.length > 0;
var bookableTomorrow = validAll.some(function (s) { return s.isTomorrow; });
var bookableWeekend = validAll.some(function (s) { return s.isCurrentWeekend; });
var bookableAny = validAll.length > 0;
var hadTodaySoldOut = !bookableToday && evaluatedAll.some(function (ev) {
if (!ev || ev.isValid || ev.invalidReason !== 'no_remaining') return false;
var raw = ev.raw || {};
return raw.dateKey === 'today' || raw.isToday === true || (ev.dateIso && ev.dateIso === nowBj.dateIso);
});
function formatSpacedSlotLabel(ev, range) {
if (!ev || !ev.isValid) return '';
var prefix = '';
if (range === 'weekend') {
prefix = ev.weekday === 6 ? '周六' : '周日';
} else if (ev.dayOffset === 0) {
prefix = '今日';
} else if (ev.dayOffset === 1) {
prefix = '明日';
} else {
var yr = ev.year !== nowBj.year ? (ev.year + '年') : '';
prefix = yr + ev.month + '月' + ev.day + '日';
}
if (ev.hasExactTime) {
return prefix + ' ' + ev.hhmm + ' 起可约';
}
return prefix + ev.periodLabel + '可约';
}
if (validInRange.length > 0) {
var earliest = validInRange[0];
var slotLabel = formatEarliestSlotLabel(earliest, nowBj, dateRange);
var spacedLabel = formatSpacedSlotLabel(earliest, dateRange);
var timeOnlyLabel = earliest.hasExactTime
? (earliest.hhmm + ' 起可约')
: (earliest.periodLabel + '可约');
var text = slotLabel;
var line1 = spacedLabel;
var line2 = '';
var matchedDoctors = [];
var matchedDoctorCount = 0;
var code = 'future_bookable';
var sortRank = 2;
if (dateRange === 'weekend') {
code = 'weekend_bookable';
sortRank = 1;
text = slotLabel;
line1 = spacedLabel;
line2 = '';
} else if (earliest.isToday) {
code = 'today_bookable';
sortRank = 1;
if (todayBookableDoctors.length > 0) {
matchedDoctors = todayBookableDoctors;
matchedDoctorCount = todayBookableDoctors.length;
text = '今日' + matchedDoctorCount + '位医师出诊 · ' + slotLabel;
line1 = '今日' + matchedDoctorCount + '位医师出诊';
line2 = timeOnlyLabel;
} else {
text = slotLabel;
line1 = spacedLabel;
line2 = '';
}
} else if (earliest.isTomorrow) {
code = 'tomorrow_bookable';
sortRank = 2;
text = slotLabel;
if (hadTodaySoldOut) {
line1 = '今日已约满';
line2 = spacedLabel;
} else {
line1 = spacedLabel;
line2 = '';
}
} else {
code = 'future_bookable';
sortRank = 3;
text = slotLabel;
line1 = spacedLabel;
line2 = '';
}
return {
code: code,
doctorCount: matchedDoctorCount,
doctors: matchedDoctors,
allDoctors: allDoctors,
text: text,
line1: line1,
line2: line2,
slotLabel: slotLabel,
detailText: line2 ? (line1 + '，' + line2) : line1,
ctaLabel: '去挂号',
ctaVariant: 'primary',
ctaAction: 'book',
earliestSlot: earliest,
earliestDateIso: earliest.dateIso,
hasBookableSlots: true,
bookableToday: bookableToday,
bookableTomorrow: bookableTomorrow,
bookableWeekend: bookableWeekend,
bookableAny: bookableAny,
matchesDateFilter: true,
sortRank: sortRank,
sortMinutes: earliest.sortMinutes,
nextExpiryTimestamp: earliest.expiryTimestamp,
evaluatedAtIso: nowBj.isoString
};
}
return {
code: 'no_slots',
doctorCount: 0,
doctors: [],
allDoctors: allDoctors,
text: '暂无可约排班',
line1: '暂无可约排班',
line2: '',
slotLabel: '',
detailText: '当前预约开放周期内暂无可约排班，可查看机构详情了解后续安排',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
earliestSlot: null,
earliestDateIso: '',
hasBookableSlots: false,
bookableToday: bookableToday,
bookableTomorrow: bookableTomorrow,
bookableWeekend: bookableWeekend,
bookableAny: bookableAny,
matchesDateFilter: dateRange === 'all',
sortRank: 4,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj),
evaluatedAtIso: nowBj.isoString
};
}
function resolveWellnessProjectStatus(project, options) {
var opts = options && typeof options === 'object' ? options : {};
var nowBj = getBeijingNow(opts.now);
var dateRange = opts.dateRange || 'all';
if (!project || typeof project !== 'object') {
return {
isPublicEligible: false,
hasBookableSlots: false,
earliestSlot: null,
label: '暂无可预约时段',
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: false,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj)
};
}
var isPublic = (project.publishStatus === undefined || project.publishStatus === 'online') &&
(project.reviewStatus === undefined || project.reviewStatus === 'approved') &&
project.isOffline !== true;
if (!isPublic) {
return {
isPublicEligible: false,
hasBookableSlots: false,
earliestSlot: null,
label: '项目暂未上架',
bookableToday: false,
bookableTomorrow: false,
bookableWeekend: false,
bookableAny: false,
matchesDateFilter: false,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj)
};
}
var res = findEarliestValidSlot(project.slots || [], {
now: nowBj,
dateRange: dateRange,
publishStatus: project.publishStatus || 'online',
reviewStatus: project.reviewStatus || 'approved',
maxBookingWindowDays: opts.maxBookingWindowDays,
defaultLeadMinutes: opts.defaultLeadMinutes
});
return {
isPublicEligible: true,
hasBookableSlots: res.hasBookableSlots,
earliestSlot: res.earliest,
validAllSlots: res.validAll,
validRangeSlots: res.validInRange,
label: res.hasBookableSlots ? res.label : '暂无可预约时段',
bookableToday: res.bookableToday,
bookableTomorrow: res.bookableTomorrow,
bookableWeekend: res.bookableWeekend,
bookableAny: res.bookableAny,
matchesDateFilter: dateRange === 'all' ? true : res.hasBookableSlots,
sortMinutes: res.earliest ? res.earliest.sortMinutes : 9999999,
nextExpiryTimestamp: res.nextExpiryTimestamp
};
}
function resolveWellnessStoreStatus(store, rawProjects, options) {
var opts = options && typeof options === 'object' ? options : {};
var nowBj = getBeijingNow(opts.now);
var loadState = (store && store.scheduleLoadState) || opts.loadState || 'ready';
var onlineEnabled = !(store && store.onlineBookingEnabled === false);
if (loadState === 'loading') {
return {
code: 'schedule_loading',
publicProjectCount: 0,
bookableProjectCount: 0,
projects: [],
bookableProjects: [],
text: '正在查询预约信息',
ctaLabel: '查询中',
ctaVariant: 'muted',
ctaAction: 'none',
bookableAny: false,
sortRank: 8,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj)
};
}
if (loadState === 'api_disconnected' || loadState === 'unconnected' || loadState === 'unavailable') {
return {
code: 'api_disconnected',
publicProjectCount: 0,
bookableProjectCount: 0,
projects: [],
bookableProjects: [],
text: '预约信息暂不可用',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
bookableAny: false,
sortRank: 6,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj)
};
}
if (loadState === 'error') {
return {
code: 'schedule_error',
publicProjectCount: 0,
bookableProjectCount: 0,
projects: [],
bookableProjects: [],
text: '暂无法获取预约信息',
ctaLabel: '重试',
ctaVariant: 'secondary',
ctaAction: 'retry',
bookableAny: false,
sortRank: 7,
sortMinutes: 9999999,
nextExpiryTimestamp: getNextMidnightBeijingMs(nowBj)
};
}
var publicProjects = [];
var bookableProjects = [];
var earliestMinutes = 9999999;
var minExpiry = getNextMidnightBeijingMs(nowBj);
(Array.isArray(rawProjects) ? rawProjects : []).forEach(function (proj) {
var st = resolveWellnessProjectStatus(proj, { now: nowBj, dateRange: 'all' });
if (!st.isPublicEligible) return;
var enriched = Object.assign({}, proj, {
availability: st,
nearestSlot: st.earliestSlot,
nearestSlotLabel: st.label,
hasBookableSlots: st.hasBookableSlots,
bookableToday: st.bookableToday,
bookableTomorrow: st.bookableTomorrow,
bookableWeekend: st.bookableWeekend,
bookableAny: st.bookableAny,
validSlots: st.validAllSlots,
sortMinutes: st.sortMinutes
});
publicProjects.push(enriched);
if (st.hasBookableSlots) {
bookableProjects.push(enriched);
if (st.sortMinutes < earliestMinutes) earliestMinutes = st.sortMinutes;
if (st.nextExpiryTimestamp < minExpiry) minExpiry = st.nextExpiryTimestamp;
}
});
if (!onlineEnabled) {
return {
code: 'not_opened',
publicProjectCount: publicProjects.length,
bookableProjectCount: 0,
projects: publicProjects,
bookableProjects: [],
text: '暂未开通线上预约',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
bookableAny: false,
sortRank: 6,
sortMinutes: 9999999,
nextExpiryTimestamp: minExpiry
};
}
if (bookableProjects.length > 0) {
return {
code: 'available',
publicProjectCount: publicProjects.length,
bookableProjectCount: bookableProjects.length,
projects: publicProjects,
bookableProjects: bookableProjects,
text: '提供' + publicProjects.length + '项养生保健服务',
ctaLabel: '去预约',
ctaVariant: 'primary',
ctaAction: 'book',
bookableAny: true,
sortRank: 1,
sortMinutes: earliestMinutes,
nextExpiryTimestamp: minExpiry
};
}
return {
code: 'no_slots',
publicProjectCount: publicProjects.length,
bookableProjectCount: 0,
projects: publicProjects,
bookableProjects: [],
text: publicProjects.length > 0
? ('提供' + publicProjects.length + '项养生保健服务 · 暂无可约时段')
: '暂无可预约项目',
ctaLabel: '查看详情',
ctaVariant: 'outline',
ctaAction: 'detail',
bookableAny: false,
sortRank: 4,
sortMinutes: 9999999,
nextExpiryTimestamp: minExpiry
};
}
function createRefreshScheduler(onRefresh) {
var timerId = null;
var lastDateIso = getBeijingNow().dateIso;
var bound = false;
function scheduleNext(nextExpiryTimestamp) {
if (timerId) {
clearTimeout(timerId);
timerId = null;
}
if (typeof onRefresh !== 'function') return;
var nowBj = getBeijingNow();
var midnightMs = getNextMidnightBeijingMs(nowBj);
var targetMs = (typeof nextExpiryTimestamp === 'number' && isFinite(nextExpiryTimestamp) && nextExpiryTimestamp > nowBj.timestamp)
? Math.min(nextExpiryTimestamp, midnightMs)
: midnightMs;
var delay = Math.max(5000, Math.min(targetMs - nowBj.timestamp + 1500, 3600000));
timerId = setTimeout(function () {
timerId = null;
var cur = getBeijingNow();
lastDateIso = cur.dateIso;
onRefresh('expiry_or_midnight');
}, delay);
}
function handleForeground() {
if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') {
return;
}
var cur = getBeijingNow();
var reason = cur.dateIso !== lastDateIso ? 'cross_day' : 'foreground';
lastDateIso = cur.dateIso;
if (typeof onRefresh === 'function') onRefresh(reason);
}
function handlePageShow(e) {
if (e && e.persisted) {
handleForeground();
}
}
function attach() {
if (bound || typeof global === 'undefined') return;
bound = true;
if (typeof document !== 'undefined' && document.addEventListener) {
document.addEventListener('visibilitychange', handleForeground);
}
if (global.addEventListener) {
global.addEventListener('pageshow', handlePageShow);
}
}
function detach() {
if (timerId) {
clearTimeout(timerId);
timerId = null;
}
if (!bound) return;
bound = false;
if (typeof document !== 'undefined' && document.removeEventListener) {
document.removeEventListener('visibilitychange', handleForeground);
}
if (global.removeEventListener) {
global.removeEventListener('pageshow', handlePageShow);
}
}
return {
attach: attach,
detach: detach,
scheduleNext: scheduleNext
};
}
var api = {
VERSION: '2.5.0',
TIMEZONE: 'Asia/Shanghai',
WEEKDAY_CN: WEEKDAY_CN,
getBeijingNow: getBeijingNow,
bjLocalToUtcMs: bjLocalToUtcMs,
addDaysToBjDate: addDaysToBjDate,
parseIsoDateParts: parseIsoDateParts,
diffDaysBj: diffDaysBj,
getNextMidnightBeijingMs: getNextMidnightBeijingMs,
getCurrentWeekendOffsets: getCurrentWeekendOffsets,
evaluateSlot: evaluateSlot,
filterSlotsByRange: filterSlotsByRange,
formatEarliestSlotLabel: formatEarliestSlotLabel,
findEarliestValidSlot: findEarliestValidSlot,
resolveMedicalBookingStatus: resolveMedicalBookingStatus,
resolveWellnessProjectStatus: resolveWellnessProjectStatus,
resolveWellnessStoreStatus: resolveWellnessStoreStatus,
createRefreshScheduler: createRefreshScheduler
};
global.BYKYBookingAvailability = api;
if (typeof module !== 'undefined' && module.exports) {
module.exports = api;
}
})(typeof window !== 'undefined' ? window : globalThis);
;
/* clinic-card-renderer.js */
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
;
/* ethnic-medicine-data.js */
(function (global) {
'use strict';
var CATEGORIES = [
{
id: 'tibetan',
categoryName: '藏医',
displayName: '藏医',
wordmarkFile: 'tibetan-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 121,
opticalWidthHome: 50,
opticalWidthTopic: 62,
showOnHome: true,
order: 1,
topicStatus: 'published',
topicTitle: '认识藏医',
topicSubtitle: '从《四部医典》与三棵医学之树，看懂藏医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'tibetan', formalCategory: '藏医', prototypeOnly: true }
},
{
id: 'mongolian',
categoryName: '蒙医',
displayName: '蒙医',
wordmarkFile: 'mongolian-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 129,
opticalWidthHome: 48,
opticalWidthTopic: 59.5,
showOnHome: true,
order: 2,
topicStatus: 'curating',
topicTitle: '认识蒙医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'mongolian', formalCategory: '蒙医', prototypeOnly: true }
},
{
id: 'miao',
categoryName: '苗医',
displayName: '苗医',
wordmarkFile: 'miao-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 120,
opticalWidthHome: 47.5,
opticalWidthTopic: 59,
showOnHome: true,
order: 3,
topicStatus: 'curating',
topicTitle: '认识苗医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'miao', formalCategory: '苗医', prototypeOnly: true }
},
{
id: 'zhuang',
categoryName: '壮医',
displayName: '壮医',
wordmarkFile: 'zhuang-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 112,
opticalWidthHome: 49.5,
opticalWidthTopic: 61.5,
showOnHome: true,
order: 4,
topicStatus: 'curating',
topicTitle: '认识壮医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'zhuang', formalCategory: '壮医', prototypeOnly: true }
},
{
id: 'uyghur',
categoryName: '维吾尔医',
displayName: '维医',
wordmarkFile: 'uyghur-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 109,
opticalWidthHome: 51.5,
opticalWidthTopic: 63.5,
showOnHome: true,
order: 5,
topicStatus: 'curating',
topicTitle: '认识维医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'uyghur', formalCategory: '维吾尔医', prototypeOnly: true }
},
{
id: 'dai',
categoryName: '傣医',
displayName: '傣医',
wordmarkFile: 'dai-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 112,
opticalWidthHome: 52,
opticalWidthTopic: 64.5,
showOnHome: true,
order: 6,
topicStatus: 'curating',
topicTitle: '认识傣医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'dai', formalCategory: '傣医', prototypeOnly: true }
},
{
id: 'yao',
categoryName: '瑶医',
displayName: '瑶医',
wordmarkFile: 'yao-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 115,
opticalWidthHome: 49.5,
opticalWidthTopic: 61,
showOnHome: true,
order: 7,
topicStatus: 'curating',
topicTitle: '认识瑶医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'yao', formalCategory: '瑶医', prototypeOnly: true }
},
{
id: 'hui',
categoryName: '回医',
displayName: '回医',
wordmarkFile: 'hui-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 116,
opticalWidthHome: 47.5,
opticalWidthTopic: 59,
showOnHome: true,
order: 8,
topicStatus: 'curating',
topicTitle: '认识回医',
backendStatus: 'prototype_mapped',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'hui', formalCategory: '回医', prototypeOnly: true }
},
{
id: 'korean',
categoryName: '朝医',
displayName: '朝医',
wordmarkFile: 'korean-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 123,
opticalWidthHome: 48.5,
opticalWidthTopic: 60,
showOnHome: false,
order: 9,
topicStatus: 'curating',
topicTitle: '认识朝医',
backendStatus: 'backend_unsupported',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'korean', formalCategory: '朝医', prototypeOnly: true }
},
{
id: 'qiang',
categoryName: '羌医',
displayName: '羌医',
wordmarkFile: 'qiang-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 116,
opticalWidthHome: 51,
opticalWidthTopic: 63.5,
showOnHome: false,
order: 10,
topicStatus: 'curating',
topicTitle: '认识羌医',
backendStatus: 'backend_unsupported',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'qiang', formalCategory: '羌医', prototypeOnly: true }
},
{
id: 'yi',
categoryName: '彝医',
displayName: '彝医',
wordmarkFile: 'yi-wordmark.webp',
wordmarkWidth: 244,
wordmarkHeight: 116,
opticalWidthHome: 52.5,
opticalWidthTopic: 65,
showOnHome: false,
order: 11,
topicStatus: 'curating',
topicTitle: '认识彝医',
backendStatus: 'backend_unsupported',
filterMapping: { domain: 'ethnic_medicine', queryKey: 'yi', formalCategory: '彝医', prototypeOnly: true }
}
];
var CITIES = ['成都', '拉萨', '呼和浩特', '贵阳', '南宁', '乌鲁木齐', '西双版纳', '银川', '北京', '上海'];
var PROTOTYPE_INSTITUTIONS = [
{
id: 'proto-ethnic-cd-tibetan-01',
name: '成都雪域藏医诊所',
city: '成都',
district: '武侯区',
address: '成都市武侯区洗面桥横街 18 号',
ethnicIds: ['tibetan'],
formalCategories: ['藏医'],
institutionType: '民族医诊所',
verified: true,
isPrototype: true,
coverPhotoFile: 'clinic-02.webp',
serviceScope: '藏医内科 · 藏医外治',
doctorSummary: '今日 2 位藏医师出诊',
nextSlotText: '今日 14:30 起可约'
},
{
id: 'proto-ethnic-ls-tibetan-01',
name: '拉萨林廓藏医门诊部',
city: '拉萨',
district: '城关区',
address: '拉萨市城关区宇拓路 26 号',
ethnicIds: ['tibetan'],
formalCategories: ['藏医'],
institutionType: '民族医门诊部',
verified: true,
isPrototype: true,
coverPhotoFile: 'clinic-01.webp',
serviceScope: '藏医内科 · 药浴调理',
doctorSummary: '今日 3 位藏医师出诊',
nextSlotText: '今日 15:00 起可约'
},
{
id: 'proto-ethnic-hhht-mongolian-01',
name: '呼和浩特青城蒙医门诊部',
city: '呼和浩特',
district: '赛罕区',
address: '呼和浩特市赛罕区昭乌达路 52 号',
ethnicIds: ['mongolian'],
formalCategories: ['蒙医'],
institutionType: '民族医门诊部',
verified: true,
isPrototype: true,
coverPhotoFile: 'clinic-03.webp',
serviceScope: '蒙医内科 · 蒙医正骨',
doctorSummary: '今日 2 位蒙医师出诊',
nextSlotText: '明日 09:00 起可约'
}
];
var MOTIF_KEYS = {
tibetan: 'zang',
mongolian: 'meng',
miao: 'miao',
zhuang: 'zhuang',
uyghur: 'wei',
dai: 'dai',
yao: 'yao',
hui: 'hui',
korean: 'chao',
qiang: 'qiang',
yi: 'yi'
};
function getMotifAssets(id, basePrefix) {
var key = Object.prototype.hasOwnProperty.call(MOTIF_KEYS, id) ? MOTIF_KEYS[id] : '';
if (!key) return null;
var prefix = (basePrefix || './').replace(/\/?$/, '/');
return {
key: key,
gold: prefix + 'assets/images/ethnic-medicine/gold/WebP/' + key + '.webp',
celadon: prefix + 'assets/images/ethnic-medicine/celadon/WebP/' + key + '-celadon.webp'
};
}
function resolveAssetUrl(basePrefix, file) {
var prefix = (basePrefix || './').replace(/\/?$/, '/');
return prefix + 'assets/images/home/ethnic-medicine/' + file;
}
function resolveInstitutionCover(basePrefix, file) {
var prefix = (basePrefix || './').replace(/\/?$/, '/');
return prefix + 'assets/images/institutions/' + file;
}
var TOPIC_MASTER_PAGE = 'pages/ethnic-medicine/topic.html';
var OVERVIEW_PAGE = 'pages/ethnic-medicine/index.html';
var INSTITUTIONS_PAGE = 'pages/institutions/index.html';
var ONBOARDING_PAGE = 'pages/institution-onboarding/index.html';
function buildQuery(params) {
var parts = [];
Object.keys(params || {}).forEach(function (k) {
var val = params[k];
if (val !== undefined && val !== null && String(val).trim() !== '') {
parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(val)));
}
});
return parts.length ? ('?' + parts.join('&')) : '';
}
function getTopicUrl(idOrKey, options) {
var opts = options || {};
var cat = findCategory(idOrKey);
var stableId = cat ? cat.id : String(idOrKey || '').trim();
var path = opts.sameDir
? './topic.html'
: ((opts.basePrefix || './').replace(/\/?$/, '/') + TOPIC_MASTER_PAGE);
return path + buildQuery({
id: stableId,
city: opts.city || '',
from: opts.from || ''
});
}
function getInstitutionsUrl(idOrKey, options) {
var opts = options || {};
var cat = findCategory(idOrKey);
var stableId = cat ? cat.id : String(idOrKey || '').trim();
var path = opts.siblingPage
? '../institutions/index.html'
: ((opts.basePrefix || './').replace(/\/?$/, '/') + INSTITUTIONS_PAGE);
return path + buildQuery({
ethnic: stableId,
city: opts.city || '',
from: opts.from || 'ethnic-topic'
});
}
function getOverviewUrl(options) {
var opts = options || {};
var path = opts.sameDir
? './index.html'
: ((opts.basePrefix || './').replace(/\/?$/, '/') + OVERVIEW_PAGE);
return path + buildQuery({
city: opts.city || ''
});
}
function getOnboardingUrl(options) {
var opts = options || {};
var path = opts.siblingPage
? '../institution-onboarding/index.html'
: ((opts.basePrefix || './').replace(/\/?$/, '/') + ONBOARDING_PAGE);
return path + buildQuery({
from: opts.from || 'ethnic-topic',
city: opts.city || ''
});
}
function getBookingConfig(idOrKey) {
var cat = findCategory(idOrKey);
if (!cat) {
return {
ethnicId: '',
categoryName: '民族医',
displayName: '民族医',
title: '民族医门诊预约',
subtitle: '查机构 · 查医师 · 查排班',
ctaText: '查找机构'
};
}
return {
ethnicId: cat.id,
categoryName: cat.categoryName,
displayName: cat.displayName,
title: cat.displayName + '门诊预约',
subtitle: '查机构 · 查医师 · 查排班',
ctaText: '查找机构'
};
}
function getAllCategories() {
return CATEGORIES.slice().sort(function (a, b) { return a.order - b.order; });
}
function getHomeCategories() {
return getAllCategories().filter(function (c) { return c.showOnHome; });
}
function findCategory(keyOrName) {
if (!keyOrName) return null;
var q = String(keyOrName).trim();
for (var i = 0; i < CATEGORIES.length; i++) {
var c = CATEGORIES[i];
if (c.id === q || c.categoryName === q || c.displayName === q) return c;
}
return null;
}
function queryPrototypeInstitutions(params) {
var opts = params || {};
if (opts.simState === 'error') {
return Promise.resolve({
status: 'network_error',
category: findCategory(opts.ethnic),
city: opts.city || '成都',
items: [],
message: '网络异常或服务暂不可用，机构列表未能加载。'
});
}
var cat = findCategory(opts.ethnic);
var city = opts.city || '成都';
if (global.BYKYRuntime && typeof global.BYKYRuntime.isProduction === 'function' && global.BYKYRuntime.isProduction()) {
return Promise.resolve({
status: 'ok_empty',
category: cat,
city: city,
items: [],
isPrototypeData: false
});
}
if (opts.simState === 'unsupported' || (cat && cat.backendStatus === 'backend_unsupported')) {
return Promise.resolve({
status: 'ok_empty',
category: cat,
city: city,
items: [],
message: (cat ? cat.categoryName : '该') + '相关机构正在持续收录中。'
});
}
var list = PROTOTYPE_INSTITUTIONS.filter(function (inst) {
var matchCity = !city || city === '全部城市' || inst.city === city;
var matchCat = !cat || inst.ethnicIds.indexOf(cat.id) !== -1;
return matchCity && matchCat;
});
return Promise.resolve({
status: list.length > 0 ? 'ok_data' : 'ok_empty',
category: cat,
city: city,
items: list,
isPrototypeData: true
});
}
global.BYKY_ETHNIC_MEDICINE = {
version: '2.1.0',
categories: CATEGORIES,
cities: CITIES,
topicMasterPage: TOPIC_MASTER_PAGE,
getAllCategories: getAllCategories,
getHomeCategories: getHomeCategories,
findCategory: findCategory,
getTopicUrl: getTopicUrl,
getInstitutionsUrl: getInstitutionsUrl,
getOverviewUrl: getOverviewUrl,
getOnboardingUrl: getOnboardingUrl,
getBookingConfig: getBookingConfig,
resolveAssetUrl: resolveAssetUrl,
getMotifAssets: getMotifAssets,
resolveInstitutionCover: resolveInstitutionCover,
queryPrototypeInstitutions: queryPrototypeInstitutions
};
})(window);
;
/* habit-copy-data.js */
(function(root){
"use strict";
var data = {
"version": "3.1.0",
"reviewStatus": "editorial-reviewed",
"termIds": [
"lichun",
"yushui",
"jingzhe",
"chunfen",
"qingming",
"guyu",
"lixia",
"xiaoman",
"mangzhong",
"xiazhi",
"xiaoshu",
"dashu",
"liqiu",
"chushu",
"bailu",
"qiufen",
"hanlu",
"shuangjiang",
"lidong",
"xiaoxue",
"daxue",
"dongzhi",
"xiaohan",
"dahan"
],
"habitTypes": [
"sleep",
"diet",
"activity",
"mood"
],
"ui": {
"sectionTitle": "每日好习惯",
"historyEntry": "我的记录",
"historyTitle": "我的好习惯",
"historySubtitle": "岁时印记册",
"historyIntro": "每一枚印记，都是认真生活的小小纪念。",
"progress": "已点亮 {count}/4",
"fullProgress": "今日满格 4/4",
"rewardTitle": "今日小惊喜",
"nextQuote": "换一句",
"historicalRewardTitle": "那天的小惊喜",
"manageEntry": "管理记录",
"initialGuide": "点亮4个好习惯，解锁今日小惊喜！",
"initialHelper": "点击今天已做到的习惯，随心记录。",
"undo": "已调整记录，按自己的节奏来。",
"undoAll": "已取消今日全部点亮，随时可以重新记录。",
"quickLink": "今日好习惯 {count}/4 · 去点亮 ↓",
"quickFull": "今日好习惯 4/4 · 查看小惊喜 ↓",
"otherTerm": "正在浏览「{term}」 · 回到今日（{date}）点亮好习惯 ›",
"newDay": "新的一天，新的小美好。",
"emptyHistory": "从今天开始，留下一枚属于自己的四时印记。",
"sparseHistory": "小印记已落纸，慢慢收藏生活里的小美好。",
"partialHistory": "那天留下了{count}枚小印记，每一枚都值得珍惜。",
"blankDay": "那天没有留下记录，今天依然可以重新开始。",
"fullNoQuote": "那天留下了四枚小印记，值得纪念。",
"partialLegend": "部分点亮",
"fullLegend": "全部点亮",
"todayLabel": "今天",
"previousMonth": "上个月",
"nextMonth": "下个月",
"close": "关闭",
"privacy": "好习惯记录仅保存在当前设备，不上传服务器，不与预约或健康测评信息关联。",
"storageError": "本次记录暂无法保存。",
"clearEntry": "清除全部记录",
"clearConfirm": "确定清除本设备上的全部好习惯记录吗？清除后无法恢复。",
"clearConfirmButton": "确认清除",
"cancel": "取消",
"clearSuccess": "已清除本设备上的全部好习惯记录。",
"clearError": "记录未能完全清除，请重试。",
"rewardFallback": "今天的小印记已集齐，给自己一个暖暖的拥抱。"
},
"items": [
{
"id": "p0-01",
"text": "点亮4个好习惯，解锁今日小惊喜！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 0,
"scope": "general"
},
{
"id": "p1-01",
"text": "第一盏小灯亮啦，今天也有好好爱自己！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 1,
"scope": "general"
},
{
"id": "p1-02",
"text": "第一枚天青印记到手，今天的小收藏开张啦！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 1,
"scope": "general"
},
{
"id": "p1-03",
"text": "一件小事，一枚印记，值得记下来。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 1,
"scope": "general"
},
{
"id": "p1-04",
"text": "叮！今日份温柔照顾自己，已签收第一项。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 1,
"scope": "general"
},
{
"id": "p1-05",
"text": "第一枚小印记落纸，今天的小美好开始营业啦！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 1,
"scope": "general"
},
{
"id": "p1-06",
"text": "不急不赶，先把这一件小事稳稳揣进口袋。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 1,
"scope": "general"
},
{
"id": "p2-01",
"text": "两盏小灯亮啦，慢慢来，也很棒！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 2,
"scope": "general"
},
{
"id": "p2-02",
"text": "两枚小印记，按自己的节奏来就好。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 2,
"scope": "general"
},
{
"id": "p2-03",
"text": "两枚天青印记到手，印记册又添了一点颜色。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 2,
"scope": "general"
},
{
"id": "p2-04",
"text": "两件小事已收藏，今天的口袋又鼓了一点～",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 2,
"scope": "general"
},
{
"id": "p2-05",
"text": "两盏小灯亮起，给平凡的一天添点光。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 2,
"scope": "general"
},
{
"id": "p2-06",
"text": "两枚小印记并排坐，正好有个伴儿。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 2,
"scope": "general"
},
{
"id": "p3-01",
"text": "三枚天青印记到手，小惊喜正在门口探头啦！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 3,
"scope": "general"
},
{
"id": "p3-02",
"text": "三枚印记排排坐，像三颗小小的糖。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 3,
"scope": "general"
},
{
"id": "p3-03",
"text": "三盏小灯齐亮，今天的收藏可真丰富！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 3,
"scope": "general"
},
{
"id": "p3-04",
"text": "三件小事已收藏，给今天留个小小的纪念。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 3,
"scope": "general"
},
{
"id": "p3-05",
"text": "三枚印记集齐，印记册偷偷笑了一下。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 3,
"scope": "general"
},
{
"id": "p3-06",
"text": "三件小事已收藏，今天的印记册又丰富了一点！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"completedCount": 3,
"scope": "general"
},
{
"id": "gen-01",
"text": "今天给自己留了点时间，这笔买卖很划算！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-02",
"text": "来自自己的匿名好评：这四件小事，值得纪念！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-03",
"text": "四枚小印记到手，今天的小美好被你一网打尽！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-04",
"text": "古人讲究顺时而养，你今天讲究——先哄好自己。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-05",
"text": "今日份「对自己好一点」已到账，请愉快签收！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-06",
"text": "世界可以忙忙碌碌，你可以慢慢悠悠。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-07",
"text": "四件小事排排坐，今天的印记册有点热闹！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-08",
"text": "今天没有惊天动地，却收藏了四件可爱的小事。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-09",
"text": "给今天的你发一朵小红花——哦不，发一枚宋瓷泥金小印章。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-10",
"text": "忙里偷闲收下四枚印记，给自己留个纪念！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-11",
"text": "四件小事凑在一起，刚好是一份送给自己的礼物。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-12",
"text": "外面的世界再热闹，也别忘了留一点时间给自己。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-13",
"text": "今日小印记：四格亮晶晶，值得收藏！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-14",
"text": "日子不用过成标准答案，有自己的节奏就很好。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-15",
"text": "今天的小满格，给平凡的日子添了一点颜色。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-16",
"text": "把生活调成自己喜欢的频道，今天收藏的是四件小事。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-17",
"text": "四格全亮！印记册今天可以开个小小的展览啦。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-18",
"text": "不用等什么大日子，平常的一天也值得盖章收藏。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-19",
"text": "生活哪有那么多大道理，四件小事就能装下一点小快乐。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-20",
"text": "今日四枚小印记已签收，附赠一个不用理由的笑容。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-21",
"text": "四枚小印记齐聚一堂，颇有几分宋人雅趣。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-22",
"text": "偷偷告诉你，今天的印记册连发呆都自带光环。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-23",
"text": "四枚小印记齐齐落纸，今日份小美好收藏完成！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "gen-24",
"text": "今天送给自己的四份小礼物，都很珍贵。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "general"
},
{
"id": "daxue-01",
"text": "别人忙着囤年货，你已经开始囤好习惯啦！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-02",
"text": "大雪时节，四枚小印记像给日子添了一床小棉被。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-03",
"text": "古人讲冬藏，你今天也藏下了四枚可爱的小印记。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-04",
"text": "冬日印记册里，四盏小灯正在开一场暖洋洋的聚会。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-05",
"text": "大雪时节，不必忙着进补，先给今天收藏一点小美好。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-06",
"text": "冬天的小确幸，可以是一床暖被窝，也可以是一碗热乎饭。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-07",
"text": "四枚冬日小印记到手，比羽绒服口袋还暖乎！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-08",
"text": "把四枚小印记当作温润的宝玉，轻轻揣进口袋。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-09",
"text": "给今天留一点暖意，也给明天留一点期待。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "daxue-10",
"text": "大雪时节的小满格，给印记册添了一点热气腾腾。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"daxue"
]
},
{
"id": "dongzhi-01",
"text": "冬至一阳生，你今天也悄悄给生活攒了一小团暖光。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"dongzhi"
]
},
{
"id": "dongzhi-02",
"text": "冬至时节夜色悠长，今天的四枚小印记刚好添一点暖光。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"dongzhi"
]
},
{
"id": "dongzhi-03",
"text": "饺子也好，汤圆也好，今天再添四枚小印记，刚好一桌热闹！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"dongzhi"
]
},
{
"id": "dongzhi-04",
"text": "冬至大如年，先敬今天认真生活的自己一碗热汤。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"dongzhi"
]
},
{
"id": "dongzhi-05",
"text": "冬至之后，白昼渐长，生活里的小美好也慢慢收藏。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"dongzhi"
]
},
{
"id": "dongzhi-06",
"text": "冬至满格落印，寒意挡在门外，暖意留在心里。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"dongzhi"
]
},
{
"id": "xiaoxue-01",
"text": "小雪时节，四枚小印记正好收藏一份初冬的温柔。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"xiaoxue"
]
},
{
"id": "xiaoxue-02",
"text": "初冬的印记册，今天收进了四颗暖暖的小太阳。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"xiaoxue"
]
},
{
"id": "xiaoxue-03",
"text": "小雪时节满格啦！给今天的小收藏盖一枚泥金章。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"xiaoxue"
]
},
{
"id": "xiaoxue-04",
"text": "顺着时令慢下来，给初冬的小日子添一点暖意。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "solarTerm",
"solarTerms": [
"xiaoxue"
]
},
{
"id": "winter-01",
"text": "冬日四枚小印记齐聚，像四颗围着炉火的小栗子。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "season",
"season": "winter"
},
{
"id": "winter-02",
"text": "冬日的印记册，给平常的一天留了一盏暖灯。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "season",
"season": "winter"
},
{
"id": "winter-03",
"text": "冬日的小印记，捧在手心里也仿佛暖乎乎的。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "season",
"season": "winter"
},
{
"id": "winter-04",
"text": "冬天的小日子，不慌不忙，收藏一点温柔就好。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "reward",
"scope": "season",
"season": "winter"
},
{
"id": "ph-sleep-01",
"text": "起居小印记收到，被窝也来打个招呼！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "sleep",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-sleep-02",
"text": "起居印记入册，给今天留一角温柔。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "sleep",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-diet-01",
"text": "饮食小印记收到，饭碗给你鼓个掌！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "diet",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-diet-02",
"text": "饮食印记已收藏，给平常的三餐盖个小章。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "diet",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-activity-01",
"text": "运动小印记收到，今天的脚印值得收藏！",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "activity",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-activity-02",
"text": "运动印记入册，给今天添一点动感。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "activity",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-mood-01",
"text": "情志小印记收到，给心情留个舒服的位置。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "mood",
"completedCounts": [
1,
2,
3
]
},
{
"id": "ph-mood-02",
"text": "情志印记已收藏，给自己留一小块安静的地方。",
"enabled": true,
"reviewStatus": "editorial-reviewed",
"type": "process",
"scope": "habit",
"habitType": "mood",
"completedCounts": [
1,
2,
3
]
}
],
"fallbackReward": {
"id": "fallback-reward-01",
"text": "今天的小印记已集齐，给自己一个暖暖的拥抱。"
}
};
if (typeof module === "object" && module.exports) module.exports = data;
else root.BykyHabitCopyData = data;
})(typeof globalThis !== "undefined" ? globalThis : this);
;
/* solar-term-service.js */
(function (root) {
'use strict';
var SCHEDULE_META = {
version: '2026-2027.v3.1',
source: '香港天文台 · 公历与农历对照表（北京时间 UTC+08:00）',
sourceUrl: 'https://www.hko.gov.hk/sc/gts/time/conversion.htm',
coverageStart: '2025-12-21T23:03:00+08:00',
coverageEnd: '2028-01-06T03:54:00+08:00',
coveredYears: [2026, 2027]
};
var RAW_TRANSITIONS = [
{ year: 2025, id: 'dongzhi',     at: '2025-12-21T23:03:00+08:00' },
{ year: 2026, id: 'xiaohan',     at: '2026-01-05T16:23:00+08:00' },
{ year: 2026, id: 'dahan',       at: '2026-01-20T09:45:00+08:00' },
{ year: 2026, id: 'lichun',      at: '2026-02-04T04:02:00+08:00' },
{ year: 2026, id: 'yushui',      at: '2026-02-18T23:52:00+08:00' },
{ year: 2026, id: 'jingzhe',     at: '2026-03-05T21:59:00+08:00' },
{ year: 2026, id: 'chunfen',     at: '2026-03-20T22:46:00+08:00' },
{ year: 2026, id: 'qingming',    at: '2026-04-05T02:40:00+08:00' },
{ year: 2026, id: 'guyu',        at: '2026-04-20T09:39:00+08:00' },
{ year: 2026, id: 'lixia',       at: '2026-05-05T19:48:00+08:00' },
{ year: 2026, id: 'xiaoman',     at: '2026-05-21T08:36:00+08:00' },
{ year: 2026, id: 'mangzhong',   at: '2026-06-05T23:48:00+08:00' },
{ year: 2026, id: 'xiazhi',      at: '2026-06-21T16:24:00+08:00' },
{ year: 2026, id: 'xiaoshu',     at: '2026-07-07T09:57:00+08:00' },
{ year: 2026, id: 'dashu',       at: '2026-07-23T03:13:00+08:00' },
{ year: 2026, id: 'liqiu',       at: '2026-08-07T19:43:00+08:00' },
{ year: 2026, id: 'chushu',      at: '2026-08-23T10:19:00+08:00' },
{ year: 2026, id: 'bailu',       at: '2026-09-07T22:41:00+08:00' },
{ year: 2026, id: 'qiufen',      at: '2026-09-23T08:05:00+08:00' },
{ year: 2026, id: 'hanlu',       at: '2026-10-08T14:29:00+08:00' },
{ year: 2026, id: 'shuangjiang', at: '2026-10-23T17:38:00+08:00' },
{ year: 2026, id: 'lidong',      at: '2026-11-07T17:52:00+08:00' },
{ year: 2026, id: 'xiaoxue',     at: '2026-11-22T15:23:00+08:00' },
{ year: 2026, id: 'daxue',       at: '2026-12-07T10:52:00+08:00' },
{ year: 2026, id: 'dongzhi',     at: '2026-12-22T04:50:00+08:00' },
{ year: 2027, id: 'xiaohan',     at: '2027-01-05T22:10:00+08:00' },
{ year: 2027, id: 'dahan',       at: '2027-01-20T15:30:00+08:00' },
{ year: 2027, id: 'lichun',      at: '2027-02-04T09:46:00+08:00' },
{ year: 2027, id: 'yushui',      at: '2027-02-19T05:33:00+08:00' },
{ year: 2027, id: 'jingzhe',     at: '2027-03-06T03:40:00+08:00' },
{ year: 2027, id: 'chunfen',     at: '2027-03-21T04:25:00+08:00' },
{ year: 2027, id: 'qingming',    at: '2027-04-05T08:17:00+08:00' },
{ year: 2027, id: 'guyu',        at: '2027-04-20T15:18:00+08:00' },
{ year: 2027, id: 'lixia',       at: '2027-05-06T01:25:00+08:00' },
{ year: 2027, id: 'xiaoman',     at: '2027-05-21T14:18:00+08:00' },
{ year: 2027, id: 'mangzhong',   at: '2027-06-06T05:26:00+08:00' },
{ year: 2027, id: 'xiazhi',      at: '2027-06-21T22:11:00+08:00' },
{ year: 2027, id: 'xiaoshu',     at: '2027-07-07T15:37:00+08:00' },
{ year: 2027, id: 'dashu',       at: '2027-07-23T09:05:00+08:00' },
{ year: 2027, id: 'liqiu',       at: '2027-08-08T01:27:00+08:00' },
{ year: 2027, id: 'chushu',      at: '2027-08-23T16:14:00+08:00' },
{ year: 2027, id: 'bailu',       at: '2027-09-08T04:28:00+08:00' },
{ year: 2027, id: 'qiufen',      at: '2027-09-23T14:02:00+08:00' },
{ year: 2027, id: 'hanlu',       at: '2027-10-08T20:17:00+08:00' },
{ year: 2027, id: 'shuangjiang', at: '2027-10-23T23:33:00+08:00' },
{ year: 2027, id: 'lidong',      at: '2027-11-07T23:39:00+08:00' },
{ year: 2027, id: 'xiaoxue',     at: '2027-11-22T21:16:00+08:00' },
{ year: 2027, id: 'daxue',       at: '2027-12-07T16:38:00+08:00' },
{ year: 2027, id: 'dongzhi',     at: '2027-12-22T10:42:00+08:00' },
{ year: 2028, id: 'xiaohan',     at: '2028-01-06T03:54:00+08:00' }
];
var TRANSITIONS = RAW_TRANSITIONS.map(function (row, index) {
var ts = Date.parse(row.at);
return {
index: index,
year: row.year,
solarTermId: row.id,
at: row.at,
ts: ts
};
});
var COVERAGE_START_TS = Date.parse(SCHEDULE_META.coverageStart);
var COVERAGE_END_TS = Date.parse(SCHEDULE_META.coverageEnd);
var COMMON_SOURCES = [
{
title: '《黄帝内经·素问·四气调神大论篇第二》',
detail: '传统四时养生文化典籍原文（四库全书本转录整理）',
url: 'https://zh.wikisource.org/zh-hans/黄帝内经素问_(四库全书本)/卷01'
},
{
title: '《中国公民中医养生保健素养》',
detail: '国家中医药管理局（国中医药办发〔2014〕15号），顺时起居与日常调养基本理念',
url: 'https://www.haishu.gov.cn/art/2024/4/22/art_1229790084_58995061.html'
},
{
title: '《中国公民健康素养——基本知识与技能（2024年版）》',
detail: '国家卫生健康委办公厅，现代膳食营养、规律作息与科学运动参考',
url: 'https://www.wnd.gov.cn/doc/2024/05/28/4333604.shtml'
},
{
title: '香港天文台 · 公历与农历对照表',
detail: '2026—2027年二十四节气精确交节时刻（北京时间 UTC+08:00）',
url: 'https://www.hko.gov.hk/sc/gts/time/conversion.htm'
}
];
var SEASON_PROFILES = {
spring: {
key: 'spring',
cn: '春',
word: '春生',
classic: {
quote: '春三月，此谓发陈。',
source: '《素问·四气调神大论篇第二》',
full: '春三月，此谓发陈。天地俱生，万物以荣，夜卧早起，广步于庭，被发缓形，以使志生。',
explain: '《内经》以万物生发理解春季起居与情志。现代生活中可结合当地实际气温逐步增加户外活动，保持规律睡眠，不必机械套用古代作息时刻。'
},
fourSeasons: [
{ key: 'sleep', name: '起居养生', icon: 'moon', short: '规律作息，留意倒春寒', traditional: '传统顺时文化提倡春季随日照渐长舒展身心、循序早起。', modern: '现代健康科普建议保证成年人每晚规律睡眠，随早晚温差灵活增减衣物，不必盲目“捂”到出汗。' },
{ key: 'diet', name: '饮食养生', icon: 'food', short: '食物多样，清淡均衡', traditional: '传统饮食文化讲究春日宜清润平淡，少过食厚腻。', modern: '现代膳食指南建议日常搭配谷薯、足量新鲜蔬果与优质蛋白，规律进餐；慢性病患者遵医嘱饮食。' },
{ key: 'activity', name: '运动养生', icon: 'walk', short: '循序渐进，适度舒展', traditional: '古籍以“广步于庭”形容春季舒缓舒展的活动节奏。', modern: '现代运动建议从散步、拉伸等中低强度活动起步，循序增加；遇花粉高发或大风天可改在室内活动。' },
{ key: 'mood', name: '情志养生', icon: 'heart', short: '保持舒畅，留出松弛感', traditional: '中医文化强调春气宜舒畅条达，少郁结躁动。', modern: '日常可安排户外晒太阳、兴趣放松和亲友交流；如持续情绪低落或焦虑，建议寻求专业心理支持。' }
]
},
summer: {
key: 'summer',
cn: '夏',
word: '夏长',
classic: {
quote: '夏三月，此谓蕃秀。',
source: '《素问·四气调神大论篇第二》',
full: '夏三月，此谓蕃秀。天地气交，万物华实，夜卧早起，无厌于日，使志无怒。',
explain: '《内经》以万物繁茂理解夏季养长。现代生活中应重点关注防暑降温、科学补水与充足睡眠，避免在高温高湿时段勉强暴晒。'
},
fourSeasons: [
{ key: 'sleep', name: '起居养生', icon: 'moon', short: '充足休息，科学防暑', traditional: '传统时令起居倡导夏日顺应昼长夜短，午间可短暂小憩。', modern: '现代科普建议空调温度保持舒适、定时通风，夜间仍要保障充足睡眠；午休以20—30分钟为宜。' },
{ key: 'diet', name: '饮食养生', icon: 'food', short: '卫生均衡，少量多次补水', traditional: '传统夏日饮食重视清润解暑，避免过贪生冷伤胃。', modern: '现代营养科普强调高温天注意食品卫生与及时饮水，三餐保持蔬果与优质蛋白均衡摄入。' },
{ key: 'activity', name: '运动养生', icon: 'walk', short: '避开烈日，量力而行', traditional: '古人主张夏日保持适度气血流通，但不宜大汗亡津。', modern: '现代运动安全建议避开正午高温时段，选清晨或傍晚锻炼，运动前后及时补充水分与电解质。' },
{ key: 'mood', name: '情志养生', icon: 'heart', short: '静心戒躁，劳逸结合', traditional: '传统养心文化讲究“使志无怒”，以平和心态应对暑热。', modern: '高温易引发烦躁与疲倦，合理安排工作间隙与休息节奏，有助于稳定日间专注与夜间睡眠。' }
]
},
autumn: {
key: 'autumn',
cn: '秋',
word: '秋收',
classic: {
quote: '秋三月，此谓容平。',
source: '《素问·四气调神大论篇第二》',
full: '秋三月，此谓容平。天气以急，地气以明，早卧早起，与鸡俱兴，使志安宁。',
explain: '《内经》以收敛安宁理解秋季养收。现代生活可根据昼夜温差灵活添衣、保持居室适宜湿度，饮食保持多样均衡而非盲目“贴秋膘”。'
},
fourSeasons: [
{ key: 'sleep', name: '起居养生', icon: 'moon', short: '规律起居，留意早晚温差', traditional: '传统四时起居主张秋凉渐起时早些安歇，收敛精气。', modern: '现代科普建议随各地实际降温灵活增添衣物，秋季干燥地区注意适度室内保湿与规律作息。' },
{ key: 'diet', name: '饮食养生', icon: 'food', short: '清润均衡，不盲目贴秋膘', traditional: '传统食养提倡秋日温润少辛燥，温和养护脾胃。', modern: '现代膳食建议注重饮水、当季蔬果与适量蛋白，避免高油高脂突击进补增加消化与代谢负担。' },
{ key: 'activity', name: '运动养生', icon: 'walk', short: '天气适宜时温和锻炼', traditional: '古人讲究秋日活动宜舒缓从容，避免过度耗散。', modern: '秋高气爽适合快走、慢跑、八段锦或登山等耐力锻炼，运动前充分热身、出汗后及时擦干保暖。' },
{ key: 'mood', name: '情志养生', icon: 'heart', short: '安宁平和，舒缓秋乏', traditional: '传统情志调摄强调“使志安宁”，减少悲秋伤怀。', modern: '日照缩短可能影响精力与情绪，白天多接触自然光、保持规律社交与爱好活动有助于维持平稳心态。' }
]
},
winter: {
key: 'winter',
cn: '冬',
word: '冬藏',
classic: {
quote: '早卧晚起，必待日光。',
source: '《素问·四气调神大论篇第二》',
full: '冬三月，此谓闭藏。水冰地坼，无扰乎阳。早卧晚起，必待日光。使志若伏若匿，若有私意，若已有得。去寒就温。',
explain: '《内经》以“闭藏”概括冬季生活节奏，核心是减少无谓消耗、做好避寒保暖。现代人仍应结合工作与通勤安排保持规律睡眠，不必强求统一作息时间。'
},
fourSeasons: [
{ key: 'sleep', name: '起居养生', icon: 'moon', short: '规律作息，适时保暖', traditional: '传统冬藏理念提倡“去寒就温”、早些休整，避免深夜劳神耗气。', modern: '现代健康科普建议保证充足睡眠、室内外温差大时做好头颈与四肢保暖，并保持居室每日适度通风。' },
{ key: 'diet', name: '饮食养生', icon: 'food', short: '温热均衡，不盲目进补', traditional: '传统冬令食养强调温润养藏、顾护脾胃，而非人人皆宜大热厚补。', modern: '现代营养建议三餐温热规律、谷蔬蛋奶豆肉合理搭配；有血压、血脂、血糖或尿酸管理需求者应遵医嘱。' },
{ key: 'activity', name: '运动养生', icon: 'walk', short: '日出后或室内适度活动', traditional: '古人认为冬日运动宜温和微汗、忌寒风中大汗淋漓。', modern: '现代运动建议充分热身、避开清晨极寒与结冰路面，雨雪寒潮天气可改为安全的室内拉伸或力量训练。' },
{ key: 'mood', name: '情志养生', icon: 'heart', short: '慢下节奏，温润安神', traditional: '传统情志讲究冬日“若伏若匿”，让心神沉静下来积蓄力量。', modern: '冬季白昼较短，白天尽量接受自然光照，留出轻松愉悦的个人时光，避免给自己施加过重的自律焦虑。' }
]
}
};
function buildTermEntry(spec) {
var seasonProfile = SEASON_PROFILES[spec.season];
var sources = COMMON_SOURCES.slice();
if (spec.extraSource) sources.push(spec.extraSource);
return {
solarTermId: spec.id,
legacyKey: spec.legacyKey,
name: spec.name,
season: spec.season,
seasonWord: seasonProfile.word,
seasonCn: seasonProfile.cn,
ordinal: spec.ordinal,
seasonTag: spec.seasonTag,
poeticLine: spec.poeticLine,
title: spec.title,
summary: spec.summary,
ctaLabel: '阅读本期',
image: spec.image || null,
assetStatus: spec.image ? 'ready' : 'pending-artwork',
reviewStatus: spec.reviewStatus || 'editorial-draft-pending-review',
article: {
coreQuestion: spec.coreQuestion,
classic: seasonProfile.classic,
fourSeasons: seasonProfile.fourSeasons
},
sources: sources
};
}
var TERM_LIST = [
buildTermEntry({
id: 'lichun', legacyKey: 'beginning-of-spring', name: '立春', season: 'spring', ordinal: 1,
seasonTag: '春生 · 孟春时节', poeticLine: '东风解冻 岁首启新',
title: '立春到了，为什么还不宜急着脱冬衣？',
summary: '顺着早春的缓步回暖，给身体留出换季的缓冲期。',
coreQuestion: {
heading: '立春到了，为什么还不宜急着脱冬衣？',
lead: '立春是天文历法中春季的起点，但并不意味着各地立刻转暖，早春冷空气依然频繁。',
traditionalView: '传统医学文化以“春生”形容此时阳气初萌、尚未稳固，故民间素有“春捂”之说，意在顺应乍暖还寒的节律，温和护暖。',
modernView: '现代健康科普提示：换季时气温波动较大，早晚温差明显，应以当地实时天气预报和体感为准采用分层穿衣法，而非机械按节气增减衣物。',
takeaway: '看天气穿衣、稳住作息节奏，就是早春最省心的照顾方式。'
}
}),
buildTermEntry({
id: 'yushui', legacyKey: 'rain-water', name: '雨水', season: 'spring', ordinal: 2,
seasonTag: '春生 · 孟春时节', poeticLine: '细雨初润 寒湿渐消',
title: '雨水时节总犯困，是天气变湿在提醒你慢一点？',
summary: '在潮润多变的早春，用清淡三餐与规律作息稳住精力。',
coreQuestion: {
heading: '雨水时节总犯困，是天气变湿在提醒你慢一点？',
lead: '雨水前后降雨增多、空气湿度上升，不少人会感到清晨倦怠、提不起劲。',
traditionalView: '传统养生文化认为早春寒湿尚存、脾胃运化易受厚腻饮食干扰，因此更提倡温润清淡、少生冷的饮食习惯。',
modernView: '现代健康科普指出，早春困倦常与作息不规律、光照不足或室内通风欠佳有关，保证充足睡眠、白天适度接触自然光与轻度活动更有助恢复状态。',
takeaway: '早春多湿多变，室内勤通风、饮食少油腻，给精力留出余量。'
}
}),
buildTermEntry({
id: 'jingzhe', legacyKey: 'awakening-of-insects', name: '惊蛰', season: 'spring', ordinal: 3,
seasonTag: '春生 · 仲春时节', poeticLine: '春雷启蛰 草木舒展',
title: '惊蛰适合“动起来”，但为什么讲究循序渐进？',
summary: '从冬天切换到春日活动节奏，轻舒展比猛加量更舒服。',
coreQuestion: {
heading: '惊蛰适合“动起来”，但为什么讲究循序渐进？',
lead: '气温明显回升后，很多人想立刻开启高强度锻炼，反而容易疲劳或拉伤。',
traditionalView: '传统四时养生以“广步于庭”寄托仲春舒展气机之意，重在柔和畅达而非剧烈耗散。',
modernView: '现代运动科普建议：冬季活动量偏低的人群，春季恢复运动应先做好热身，从快走、拉伸等中低强度起步，每周循序递增。',
takeaway: '先拉伸、慢起步，让身体自然跟上春天的步调。'
}
}),
buildTermEntry({
id: 'chunfen', legacyKey: 'spring-equinox', name: '春分', season: 'spring', ordinal: 4,
seasonTag: '春生 · 仲春时节', poeticLine: '昼夜平分 阴阳相半',
title: '春分昼夜平分，日常起居怎样找到平衡点？',
summary: '借着春和景明的中间点，把作息、饮食与情绪都调回平和。',
coreQuestion: {
heading: '春分昼夜平分，日常起居怎样找到平衡点？',
lead: '春分是一年中昼夜时长几乎相等的日子，也恰好提醒我们审视自己的生活节奏。',
traditionalView: '传统医学文化将春分视为“阴阳相半”的节点，主张饮食不偏寒热、起居劳逸得当，以“平和”为贵。',
modernView: '现代健康科普强调，稳定的入睡起床时间、多样化均衡饮食与规律中等强度活动，才是维持长期身心平衡的基础。',
takeaway: '不走极端、不赶进度，把平常的每一天过匀称。'
}
}),
buildTermEntry({
id: 'qingming', legacyKey: 'clear-and-bright', name: '清明', season: 'spring', ordinal: 5,
seasonTag: '春生 · 季春时节', poeticLine: '气清景明 踏青舒怀',
title: '清明踏青出游，哪些细节能让身心都放松？',
summary: '在草长莺飞的季节亲近自然，也别忘了兼顾过敏与行程留白。',
coreQuestion: {
heading: '清明踏青出游，哪些细节能让身心都放松？',
lead: '清明兼具节气与传统节日意涵，是出门散步踏青的好时节。',
traditionalView: '传统民俗与养生文化借踏青赏春舒展情志，寄托“以使志生”的豁达心境。',
modernView: '现代健康科普提醒：春季花粉、柳絮增多，有过敏史者外出注意防护；假期出行保持规律饮水与充足睡眠，避免行程过满导致疲劳。',
takeaway: '出门看风景，也给自己留出喘口气和歇一歇的空白。'
}
}),
buildTermEntry({
id: 'guyu', legacyKey: 'grain-rain', name: '谷雨', season: 'spring', ordinal: 6,
seasonTag: '春生 · 季春时节', poeticLine: '雨生百谷 清润轻身',
title: '谷雨是春季最后一节气，换季前该怎么调一调饮食？',
summary: '告别暮春湿润天气，用清爽应季的餐桌平稳迎接初夏。',
coreQuestion: {
heading: '谷雨是春季最后一节气，换季前该怎么调一调饮食？',
lead: '谷雨过后雨水增多、气温渐高，饮食口味往往会自然转向清爽。',
traditionalView: '传统食养文化认为暮春易兼夹湿气，倡导饮食清淡温软、少厚味甜腻。',
modernView: '现代营养科普建议多选用当季新鲜蔬菜与全谷物，减少高油高糖外卖与重口味夜宵，保持清淡少盐少油的日常习惯。',
takeaway: '少一点油腻负担，多一点清爽应季蔬果，顺顺当当入夏。'
}
}),
buildTermEntry({
id: 'lixia', legacyKey: 'beginning-of-summer', name: '立夏', season: 'summer', ordinal: 1,
seasonTag: '夏长 · 孟夏时节', poeticLine: '风暖初夏 安神静气',
title: '立夏之后白昼变长，为什么中午小憩一会儿很加分？',
summary: '跟着初夏变长的日照调整精力分配，不透支白天的自己。',
coreQuestion: {
heading: '立夏之后白昼变长，为什么中午小憩一会儿很加分？',
lead: '进入立夏，日出更早、天黑更晚，午后容易出现短暂犯困。',
traditionalView: '传统四时养生将夏季与“养心安神”相联系，主张顺应昼长节奏，午间片刻闭目静养。',
modernView: '现代睡眠科普指出，夜间仍需保障充足睡眠时长；条件允许时午休20—30分钟有助恢复下午专注力，但避免午睡过久影响夜间入睡。',
takeaway: '晚间睡够、午间轻歇，初夏也能保持从容好状态。'
}
}),
buildTermEntry({
id: 'xiaoman', legacyKey: 'grain-buds', name: '小满', season: 'summer', ordinal: 2,
seasonTag: '夏长 · 孟夏时节', poeticLine: '麦穗初盈 清简戒燥',
title: '小满湿热渐起，为什么不宜动不动就“猛喝冰饮”？',
summary: '降温讲求柔和有度，让肠胃和心情在初夏都舒服自在。',
coreQuestion: {
heading: '小满湿热渐起，为什么不宜动不动就“猛喝冰饮”？',
lead: '小满时节气温攀升、部分地区湿度增大，一杯冰饮似乎最解馋。',
traditionalView: '传统生活智慧提醒夏日脾胃怕过寒骤冷，更倾向常温或微温饮水、饮食清简平和。',
modernView: '现代健康科普指出，短时间大量饮用过冰或高糖冷饮易刺激胃肠道、引发不适，日常补水首选白开水或淡茶，少量多次饮用。',
takeaway: '解渴首选常温水，偶尔贪凉也点到为止，肠胃更轻松。'
}
}),
buildTermEntry({
id: 'mangzhong', legacyKey: 'grain-in-ear', name: '芒种', season: 'summer', ordinal: 3,
seasonTag: '夏长 · 仲夏时节', poeticLine: '仲夏时忙 午憩怡神',
title: '芒种又闷又忙，怎样在日常间隙悄悄恢复电量？',
summary: '在仲夏湿热忙碌的节奏里，学会用微休息照顾自己。',
coreQuestion: {
heading: '芒种又闷又忙，怎样在日常间隙悄悄恢复电量？',
lead: '芒种时节常伴随高温高湿与紧凑的工作学习节奏，体感容易沉重。',
traditionalView: '传统时令文化强调仲夏宜轻淡饮食、及时更衣拭汗，避免汗出当风直吹。',
modernView: '现代健康科普建议：保持室内空气流通与合理空调温度，工作间歇起身活动几分钟并补充水分，有助于减轻闷热带来的疲劳感。',
takeaway: '忙里偷闲喝口水、伸个懒腰，也是很实在的照顾。'
}
}),
buildTermEntry({
id: 'xiazhi', legacyKey: 'summer-solstice', name: '夏至', season: 'summer', ordinal: 4,
seasonTag: '夏长 · 仲夏时节', poeticLine: '日长至极 避暑纳凉',
title: '夏至白昼最长，防暑降温怎样兼顾“凉快”和“舒适”？',
summary: '避开烈日锋芒、科学补水通风，把盛夏过得清朗不燥。',
coreQuestion: {
heading: '夏至白昼最长，防暑降温怎样兼顾“凉快”和“舒适”？',
lead: '夏至标志北半球白昼达到全年最长，此后盛夏高温将逐步到来。',
traditionalView: '传统养生文化注重“使志无怒”，提倡在酷热来临时保持心境平和、饮食清润。',
modernView: '现代防暑科普强调：尽量避开正午暴晒，户外做好遮阳防晒，室内空调避免直吹且温度不宜过低，留意老人与儿童的补水与防中暑。',
takeaway: '防晒、补水、空调别太冷，把盛夏的清爽掌握在手里。'
}
}),
buildTermEntry({
id: 'xiaoshu', legacyKey: 'minor-heat', name: '小暑', season: 'summer', ordinal: 5,
seasonTag: '夏长 · 季夏时节', poeticLine: '温风始至 莫贪寒凉',
title: '小暑入伏前后，食欲变差时三餐怎么吃更舒坦？',
summary: '天热胃口淡，不硬塞也不乱凑合，清爽均衡最养人。',
coreQuestion: {
heading: '小暑入伏前后，食欲变差时三餐怎么吃更舒坦？',
lead: '进入小暑，持续高温常让人食欲下降，只想用冰水果或零食应付一顿。',
traditionalView: '传统食养提倡暑天清淡易消化、适度搭配汤羹粥饮，帮助缓和燥热感。',
modernView: '现代营养科普提醒：天热出汗多，更要注意蛋白质与B族维生素的均衡摄入，可通过清蒸、凉拌（注意卫生）等清爽做法兼顾口感与营养。',
takeaway: '胃口淡时换个清爽做法，别让高糖冷饮替代正餐。'
}
}),
buildTermEntry({
id: 'dashu', legacyKey: 'major-heat', name: '大暑', season: 'summer', ordinal: 6,
seasonTag: '夏长 · 季夏时节', poeticLine: '流火盛夏 清润防暑',
title: '大暑酷热难耐，夏天运动一定要“出一身大汗”吗？',
summary: '盛夏锻炼讲安全与适度，避开高温时段更值得坚持。',
coreQuestion: {
heading: '大暑酷热难耐，夏天运动一定要“出一身大汗”吗？',
lead: '大暑往往是一年中最闷热的时段，不少人误以为出汗越多锻炼效果越好。',
traditionalView: '传统中医文化认为盛夏汗液外泄本就较多，忌在烈日酷暑中过度耗气伤津。',
modernView: '现代运动安全科普明确指出：高温高湿环境下剧烈运动易增加脱水与热射病风险，应选择清晨、傍晚或凉爽室内适度锻炼，并及时补充水分和电解质。',
takeaway: '盛夏运动安全第一，选对时间和强度比拼汗水更聪明。'
}
}),
buildTermEntry({
id: 'liqiu', legacyKey: 'beginning-of-autumn', name: '立秋', season: 'autumn', ordinal: 1,
seasonTag: '秋收 · 孟秋时节', poeticLine: '凉风初至 早卧收神',
title: '立秋到了，现在就适合盲目“贴秋膘”吗？',
summary: '立秋往往暑热未消，顺着体感慢慢调整饮食更有分寸。',
coreQuestion: {
heading: '立秋到了，现在就适合盲目“贴秋膘”吗？',
lead: '立秋民俗常提“贴秋膘”，但在现代生活中，很多人初秋依然面临酷热与高能量饮食。',
traditionalView: '传统习俗源于过去农耕时代夏日苦夏消瘦、秋后补养体力，而中医四时文化更看重因人、因地制宜。',
modernView: '现代营养科普提示：立秋后常有“秋老虎”，多数现代人并不缺乏脂肪与热量，饮食仍以蔬果、全谷和适量优质蛋白均衡为主，不必刻意大鱼大肉。',
takeaway: '传统习俗重在仪式感，日常餐桌还是吃得均衡舒服最实在。'
}
}),
buildTermEntry({
id: 'chushu', legacyKey: 'end-of-heat', name: '处暑', season: 'autumn', ordinal: 2,
seasonTag: '秋收 · 孟秋时节', poeticLine: '出暑微凉 安眠解乏',
title: '处暑前后容易“秋乏”，怎么帮身体平稳换挡？',
summary: '暑气渐退的过渡期，用好睡眠与轻运动赶走午后慵懒。',
coreQuestion: {
heading: '处暑前后容易“秋乏”，怎么帮身体平稳换挡？',
lead: '暑热逐步消退后，昼夜温差拉大，不少人白天容易犯困、提不起精神。',
traditionalView: '传统起居文化认为处暑之后宜逐步收敛作息、早些入眠，顺应自然界由盛转平的节律。',
modernView: '现代健康科普指出，“秋乏”多与季节交替时的睡眠债与作息波动有关，保持固定睡眠节律、增加白天轻中度运动与清淡饮食通常能很快改善。',
takeaway: '少熬一次夜、多走一段路，秋乏自然慢慢散去。'
}
}),
buildTermEntry({
id: 'bailu', legacyKey: 'white-dew', name: '白露', season: 'autumn', ordinal: 3,
seasonTag: '秋收 · 仲秋时节', poeticLine: '夜凉凝露 添衣护暖',
title: '白露昼夜温差拉大，为什么更要留意早晚保暖？',
summary: '早晚一层薄外套、一杯温热饮，温柔护住仲秋的舒适感。',
coreQuestion: {
heading: '白露昼夜温差拉大，为什么更要留意早晚保暖？',
lead: '白露之后夜间散热加快，白天或许仍暖，清晨和傍晚却已明显生凉。',
traditionalView: '民间俗语“白露身不露”反映了古人对仲秋昼夜温差增大、易受凉的细致观察。',
modernView: '现代健康科普建议：早晚外出备一件轻便外套，夜间睡觉盖好薄被，同时注意居室适度保湿与足量饮水，缓解初秋口鼻干燥。',
takeaway: '随身多带一件薄外套，是白露最简单的贴心准备。'
}
}),
buildTermEntry({
id: 'qiufen', legacyKey: 'autumn-equinox', name: '秋分', season: 'autumn', ordinal: 4,
seasonTag: '秋收 · 仲秋时节', poeticLine: '平分秋色 润燥安宁',
title: '秋分天气渐燥，除了多喝水还可以怎么润一润日常？',
summary: '在天高云淡的仲秋，给环境、餐桌和心情都留一点温润。',
coreQuestion: {
heading: '秋分天气渐燥，除了多喝水还可以怎么润一润日常？',
lead: '秋分之后空气湿度下降，皮肤发干、咽喉微涩成为常见体验。',
traditionalView: '传统医学文化以“秋燥”概括仲秋气候特点，饮食倾向清润柔和、少过度辛辣炙烤。',
modernView: '现代生活科普建议：养成主动少量多次饮水的习惯，搭配新鲜蔬果，沐浴后及时涂抹温和保湿乳液，并保持室内湿度在舒适区间。',
takeaway: '杯中有温水、餐桌有蔬果、皮肤勤保湿，仲秋自然润泽从容。'
}
}),
buildTermEntry({
id: 'hanlu', legacyKey: 'cold-dew', name: '寒露', season: 'autumn', ordinal: 5,
seasonTag: '秋收 · 季秋时节', poeticLine: '露寒将霜 暖足防凉',
title: '寒露深秋渐寒，睡前温水泡脚需要注意什么？',
summary: '一盆温度刚好的热水，帮你在深秋夜晚舒服卸下疲惫。',
coreQuestion: {
heading: '寒露深秋渐寒，睡前温水泡脚需要注意什么？',
lead: '天气转凉后，不少人喜欢睡前泡脚暖身，但水温与时长其实很有讲究。',
traditionalView: '传统生活文化讲究“白露不露身，寒露不露脚”，提倡深秋重视下肢与足部保暖。',
modernView: '现代健康科普提示：泡脚水温以40℃左右温热不烫为宜，时间约15分钟；糖尿病患者、下肢感觉减退或血管疾病人群需特别谨慎，先咨询医生并测水温防烫伤。',
takeaway: '泡脚重在温热舒缓而非越烫越好，安全第一再谈惬意。'
}
}),
buildTermEntry({
id: 'shuangjiang', legacyKey: 'frost-descent', name: '霜降', season: 'autumn', ordinal: 6,
seasonTag: '秋收 · 季秋时节', poeticLine: '霜落深秋 温饮暖食',
title: '霜降是秋季收官，入冬前如何稳稳照顾脾胃与起居？',
summary: '在深秋向初冬过渡的节点，少生冷、稳作息、添暖意。',
coreQuestion: {
heading: '霜降是秋季收官，入冬前如何稳稳照顾脾胃与起居？',
lead: '霜降过后冷空气活动愈发频繁，气温骤降容易给日常节奏带来冲击。',
traditionalView: '传统四时养生认为深秋重在护暖与温和养胃，为即将到来的“冬藏”打好底子。',
modernView: '现代健康科普建议：气温转冷时饮食宜温热定时，避免暴饮暴食或空腹摄入过冷食物；有心脑血管基础疾病者清晨起床宜放缓动作，留意血压监测。',
takeaway: '热饭按时吃、冷天慢点起，平稳迈进冬天。'
}
}),
buildTermEntry({
id: 'lidong', legacyKey: 'beginning-of-winter', name: '立冬', season: 'winter', ordinal: 1,
seasonTag: '冬藏 · 孟冬时节', poeticLine: '寒水初凝 早睡归藏',
title: '立冬开启“冬藏”，为什么首先建议调整的是睡眠节奏？',
summary: '冬天不必急着做加法，先把熬夜和紧绷减下来就很有用。',
coreQuestion: {
heading: '立冬开启“冬藏”，为什么首先建议调整的是睡眠节奏？',
lead: '一到立冬，大家常先想到“补什么”，却容易忽略最朴素的休息与保暖。',
traditionalView: '《黄帝内经》讲“冬三月，此谓闭藏……早卧晚起，必待日光”，核心是减少夜晚消耗、顺应寒季静养。',
modernView: '现代睡眠科普表明，冬季昼短夜长、气温走低，规律且充足的睡眠有助于稳定精力与日常适应力；不必机械追求晚起，保证每晚固定时长更关键。',
takeaway: '入冬第一件好习惯，从今晚少刷半小时手机、早点休息开始。'
},
extraSource: {
title: '国家卫生健康委「时令节气与健康（立冬、小雪）」发布会',
detail: '2026年11月13日，围绕冬季防寒、起居与健康生活方式的权威科普要点',
url: 'https://www.ndcpa.gov.cn/jbkzzx/c100009/common/content/content_2122132090259935232.html'
}
}),
buildTermEntry({
id: 'xiaoxue', legacyKey: 'minor-snow', name: '小雪', season: 'winter', ordinal: 2,
seasonTag: '冬藏 · 孟冬时节', poeticLine: '初雪微寒 温润藏阳',
title: '小雪天气又冷又干，为什么暖气房里更要懂得“润”？',
summary: '初冬保暖之余兼顾通风与温润，室内外切换才不难受。',
image: null,
coreQuestion: {
heading: '小雪天气又冷又干，为什么暖气房里更要懂得“润”？',
lead: '小雪是气候渐寒的节气，不一定代表当地降雪，但北方供暖与南方湿冷都开始考验体感。',
traditionalView: '传统冬日生活讲究“去寒就温”而不燥热，饮食偏好温润汤蔬，忌因室内燥热叠加过多辛辣厚腻。',
modernView: '现代健康科普提示：暖气或空调房内空气易偏干，建议每日定时开窗通风换气，保持适宜室内湿度，并主动饮水与搭配新鲜蔬果。',
takeaway: '暖而不燥、勤通点风，把初冬的室内小环境照顾妥帖。'
},
extraSource: {
title: '国家卫生健康委「时令节气与健康（立冬、小雪）」发布会',
detail: '2026年11月13日，围绕冬季防寒、起居与健康生活方式的权威科普要点',
url: 'https://www.ndcpa.gov.cn/jbkzzx/c100009/common/content/content_2122132090259935232.html'
}
}),
buildTermEntry({
id: 'daxue', legacyKey: 'major-snow', name: '大雪', season: 'winter', ordinal: 3,
seasonTag: '冬藏 · 仲冬时节', poeticLine: '万物静藏 岁暮天寒',
title: '大雪养生，为什么不是一味进补？',
summary: '读懂古人的冬藏智慧，把冬天过得暖而有序。',
image: 'assets/images/solar-terms/major-snow-hero.webp',
coreQuestion: {
heading: '大雪养生，为什么不是一味进补？',
lead: '一到大雪，“进补”总是最先被提起的话题。但古人所说的“冬藏”，核心从来不是盲目堆砌大鱼大肉或滋补品，而是顺应仲冬寒意，减少消耗、护住温暖与节律。',
traditionalView: '在传统中医文化中，“冬三月，此谓闭藏”强调的是起居有常、避寒就温与顾护脾胃运化。每个人体质寒热虚实不同，若不辨自身情况一味大温大补，反而容易显得燥腻滞重，违背“藏得住、化得了”的本意。',
modernView: '从现代健康科普来看，多数现代人日常并不缺乏基础热量与脂肪。仲冬饮食更应注重三餐温热规律、谷物蔬果与优质蛋白均衡搭配，同时关注防寒保暖、充足睡眠和日间适度活动；有高血压、高血脂、高尿酸、糖尿病等慢性病或特殊饮食限制的人群，更应遵循医生与营养师的专业建议，切勿自行盲目进补。',
takeaway: '大雪真正值得留给自己的，是睡得安稳、吃得温润均衡、动得安全适度——把冬天过得暖而有序。'
}
}),
buildTermEntry({
id: 'dongzhi', legacyKey: 'winter-solstice', name: '冬至', season: 'winter', ordinal: 4,
seasonTag: '冬藏 · 仲冬时节', poeticLine: '一阳初生 静养待春',
title: '冬至白昼最短，为什么古人说它是“静养蓄力”的拐点？',
summary: '在一年最长的夜晚放慢步调，把暖意留给日常三餐与睡眠。',
coreQuestion: {
heading: '冬至白昼最短，为什么古人说它是“静养蓄力”的拐点？',
lead: '冬至这一天北半球白昼最短、黑夜最长，此后日照将一点点重新拉长。',
traditionalView: '传统历法与中医文化将冬至视作“阴极之至，阳气始生”的节律转折点，主张静心安养、温食避寒，护持这份刚刚萌动的新机。',
modernView: '现代健康科普提示：冬至进入“数九”寒天，气温常明显走低，外出应做好头颈与四肢保暖，保持规律作息与适度室内外活动；节日吃饺子或汤圆时注意适量搭配蔬菜，避免油腻过饱。',
takeaway: '一碗热乎饭、一夜安心眠，静静迎着逐渐变长的日光。'
}
}),
buildTermEntry({
id: 'xiaohan', legacyKey: 'minor-cold', name: '小寒', season: 'winter', ordinal: 5,
seasonTag: '冬藏 · 季冬时节', poeticLine: '岁末寒深 围炉暖居',
title: '小寒往往比大寒更冷，寒冷天出门活动怎样更稳妥？',
summary: '面对一年里最凌冽的寒风，把热身与防滑放在前面。',
coreQuestion: {
heading: '小寒往往比大寒更冷，寒冷天出门活动怎样更稳妥？',
lead: '气象资料显示，我国不少地区最冷的日子常出现在小寒前后。',
traditionalView: '传统冬日起居讲究“必待日光”，意在寒深之时等太阳升起、寒意稍退后再温和活动。',
modernView: '现代健康科普建议：严寒清晨血管受冷刺激易收缩，中老年人及有心脑血管基础病者宜避开极寒时段外出，出门穿防滑保暖鞋、充分热身，雨雪结冰天优先在室内活动。',
takeaway: '等太阳暖一点再动，天冷路滑时安心在室内拉伸同样很棒。'
}
}),
buildTermEntry({
id: 'dahan', legacyKey: 'major-cold', name: '大寒', season: 'winter', ordinal: 6,
seasonTag: '冬藏 · 季冬时节', poeticLine: '寒极春近 从容守岁',
title: '大寒岁末忙碌备年，怎样守住生活节奏不被掏空？',
summary: '一年二十四节气的最后一站，不紧绷、不透支，从容迎春。',
coreQuestion: {
heading: '大寒岁末忙碌备年，怎样守住生活节奏不被掏空？',
lead: '大寒临近岁末，聚餐、扫除、总结与奔波容易让原本的作息被打乱。',
traditionalView: '传统岁时文化视大寒为冬藏收尾、静候立春的节点，讲究饮食渐渐转向平和清润，为来春生发留有余地。',
modernView: '现代健康科普提醒：岁末应酬与家务增加时，更要注意规律进餐、适度饮酒或戒酒、保障睡眠时长，避免连续熬夜透支体力。',
takeaway: '岁末再忙，也别忘了给自己留出歇口气和好好吃饭的时间。'
}
})
];
var TERM_BY_ID = {};
var TERM_BY_NAME = {};
var TERM_BY_LEGACY = {};
TERM_LIST.forEach(function (t) {
TERM_BY_ID[t.solarTermId] = t;
TERM_BY_NAME[t.name] = t;
TERM_BY_LEGACY[t.legacyKey] = t;
});
var CN_ORDINAL = ['', '一', '二', '三', '四', '五', '六'];
function toTimestamp(input) {
if (input instanceof Date) return input.getTime();
if (typeof input === 'number' && isFinite(input)) return input;
if (typeof input === 'string' && input.trim()) {
var parsed = Date.parse(input);
if (isFinite(parsed)) return parsed;
}
return Date.now();
}
function getBeijingDateParts(input) {
var ts = toTimestamp(input);
var d = new Date(ts);
try {
if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
var fmt = new Intl.DateTimeFormat('en-US', {
timeZone: 'Asia/Shanghai',
year: 'numeric',
month: '2-digit',
day: '2-digit',
hour: '2-digit',
minute: '2-digit',
second: '2-digit',
hourCycle: 'h23'
});
var parts = fmt.formatToParts(d);
var map = {};
for (var i = 0; i < parts.length; i++) {
map[parts[i].type] = parts[i].value;
}
if (map.year && map.month && map.day) {
return {
year: parseInt(map.year, 10),
month: parseInt(map.month, 10),
day: parseInt(map.day, 10),
hour: parseInt(map.hour || '0', 10),
minute: parseInt(map.minute || '0', 10),
second: parseInt(map.second || '0', 10)
};
}
}
} catch (e) {}
var shifted = new Date(ts + 8 * 3600 * 1000);
return {
year: shifted.getUTCFullYear(),
month: shifted.getUTCMonth() + 1,
day: shifted.getUTCDate(),
hour: shifted.getUTCHours(),
minute: shifted.getUTCMinutes(),
second: shifted.getUTCSeconds()
};
}
function pad2(n) {
return n < 10 ? '0' + n : String(n);
}
function getBeijingDateKey(input) {
var p = getBeijingDateParts(input);
return p.year + '-' + pad2(p.month) + '-' + pad2(p.day);
}
function getBeijingMonthKey(input) {
var p = getBeijingDateParts(input);
return p.year + '-' + pad2(p.month);
}
function parseDateKey(dateKey) {
var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
if (!m) return null;
var y = parseInt(m[1], 10);
var mo = parseInt(m[2], 10);
var d = parseInt(m[3], 10);
if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
var test = new Date(Date.UTC(y, mo - 1, d));
if (test.getUTCFullYear() !== y || test.getUTCMonth() + 1 !== mo || test.getUTCDate() !== d) {
return null;
}
return { year: y, month: mo, day: d };
}
function formatChineseMonthDay(input) {
if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
var parsed = parseDateKey(input);
if (parsed) return parsed.month + '月' + parsed.day + '日';
}
var p = getBeijingDateParts(input);
return p.month + '月' + p.day + '日';
}
function formatChineseFullDate(input) {
if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
var parsed = parseDateKey(input);
if (parsed) return parsed.year + '年' + parsed.month + '月' + parsed.day + '日';
}
var p = getBeijingDateParts(input);
return p.year + '年' + p.month + '月' + p.day + '日';
}
function formatPeriodRange(startTs, endTs, includeYear) {
if (!isFinite(startTs)) return '';
var s = getBeijingDateParts(startTs);
var startStr = (includeYear ? s.year + '年' : '') + s.month + '月' + s.day + '日';
if (!isFinite(endTs)) return startStr;
var e = getBeijingDateParts(endTs);
var endStr = (includeYear && e.year !== s.year ? e.year + '年' : '') + e.month + '月' + e.day + '日';
return startStr + ' — ' + endStr;
}
function getNextBeijingMidnightTs(input) {
var p = getBeijingDateParts(input);
return Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0) - 8 * 3600 * 1000;
}
function getNextBeijingMidnightMs(input) {
var nowTs = toTimestamp(input);
return Math.max(250, getNextBeijingMidnightTs(nowTs) - nowTs + 150);
}
function buildOutOfRangeRecord(ts) {
return {
isOutOfRange: true,
status: 'out-of-range',
solarTermId: null,
name: '四时顺养',
season: null,
seasonWord: '顺时而养',
seasonCn: '四时',
ordinal: 0,
seasonTag: '历法数据待更新',
poeticLine: '顺应四时 照顾自己',
title: '当前日期超出本版节气历法覆盖范围',
summary: '当前历法数据覆盖 2026—2027 年，超出年份区间后将更新年度交节时间表。',
ctaLabel: '查看节气日历',
image: null,
assetStatus: 'out-of-range',
reviewStatus: 'schedule-out-of-range',
year: getBeijingDateParts(ts).year,
startAt: null,
endAt: null,
startTs: NaN,
endTs: NaN,
periodText: '历法覆盖：2026—2027年',
periodFullText: '当前日期超出 2026—2027 年历法覆盖范围',
ordinalLabel: '历法待更新',
scheduleIndex: -1,
article: {
coreQuestion: {
heading: '当前日期超出本版节气历法覆盖范围',
lead: '本版本内置 2026—2027 年香港天文台北京时间交节时刻表，系统不会用错误节气替代真实日期。',
traditionalView: '传统四时养生重在结合当地气候与身心感受，顺时起居。',
modernView: '现代健康生活建议保持规律睡眠、均衡膳食与适度活动，并尽快同步最新年度节气时间表。',
takeaway: '您仍可通过节气日历浏览 2026—2027 年二十四节气内容，或正常记录每日好习惯。'
},
classic: SEASON_PROFILES.winter.classic,
fourSeasons: SEASON_PROFILES.winter.fourSeasons
},
sources: COMMON_SOURCES.slice()
};
}
function hydrateScheduleEntry(idx) {
if (idx < 0 || idx >= TRANSITIONS.length - 1) return null;
var cur = TRANSITIONS[idx];
var next = TRANSITIONS[idx + 1];
var content = TERM_BY_ID[cur.solarTermId];
if (!content) return null;
var out = {};
for (var k in content) {
if (Object.prototype.hasOwnProperty.call(content, k)) out[k] = content[k];
}
out.isOutOfRange = false;
out.status = 'ok';
out.scheduleIndex = idx;
out.year = cur.year;
out.startAt = cur.at;
out.endAt = next ? next.at : null;
out.startTs = cur.ts;
out.endTs = next ? next.ts : NaN;
out.nextTermId = next ? next.solarTermId : null;
out.nextTermName = next && TERM_BY_ID[next.solarTermId] ? TERM_BY_ID[next.solarTermId].name : '';
out.periodText = formatPeriodRange(cur.ts, next ? next.ts : NaN, false);
out.periodFullText = formatPeriodRange(cur.ts, next ? next.ts : NaN, true) + (out.nextTermName ? '（下一节气：' + out.nextTermName + '）' : '');
out.ordinalLabel = content.seasonWord + ' · ' + content.seasonCn + '季第' + (CN_ORDINAL[content.ordinal] || '') + '节气';
return out;
}
function getTermAt(inputDate) {
var ts = toTimestamp(inputDate);
if (!isFinite(ts) || ts < COVERAGE_START_TS || ts >= COVERAGE_END_TS) {
return buildOutOfRangeRecord(isFinite(ts) ? ts : Date.now());
}
for (var i = TRANSITIONS.length - 2; i >= 0; i--) {
if (ts >= TRANSITIONS[i].ts && ts < TRANSITIONS[i + 1].ts) {
return hydrateScheduleEntry(i);
}
}
return buildOutOfRangeRecord(ts);
}
function getNextTransition(inputDate) {
var ts = toTimestamp(inputDate);
for (var i = 0; i < TRANSITIONS.length; i++) {
if (TRANSITIONS[i].ts > ts) {
var t = TRANSITIONS[i];
return {
solarTermId: t.solarTermId,
name: TERM_BY_ID[t.solarTermId] ? TERM_BY_ID[t.solarTermId].name : t.solarTermId,
at: t.at,
ts: t.ts,
delayMs: Math.max(250, t.ts - ts + 150)
};
}
}
return null;
}
function normalizeTermId(ref) {
if (!ref) return null;
var s = String(ref).trim();
if (TERM_BY_ID[s]) return s;
if (TERM_BY_NAME[s]) return TERM_BY_NAME[s].solarTermId;
if (TERM_BY_LEGACY[s]) return TERM_BY_LEGACY[s].solarTermId;
return null;
}
function getContentById(ref) {
var id = normalizeTermId(ref);
return id ? TERM_BY_ID[id] : null;
}
function getTermForYear(ref, year) {
var id = normalizeTermId(ref);
if (!id) return null;
var y = Number(year);
if (isFinite(y)) {
for (var i = 0; i < TRANSITIONS.length - 1; i++) {
if (TRANSITIONS[i].year === y && TRANSITIONS[i].solarTermId === id) {
return hydrateScheduleEntry(i);
}
}
}
var fallbackYears = [2026, 2027];
for (var f = 0; f < fallbackYears.length; f++) {
for (var j = 0; j < TRANSITIONS.length - 1; j++) {
if (TRANSITIONS[j].year === fallbackYears[f] && TRANSITIONS[j].solarTermId === id) {
return hydrateScheduleEntry(j);
}
}
}
return null;
}
function getYearCalendar(year) {
var y = Number(year);
if (SCHEDULE_META.coveredYears.indexOf(y) === -1) y = SCHEDULE_META.coveredYears[0];
var list = [];
for (var i = 0; i < TRANSITIONS.length - 1; i++) {
if (TRANSITIONS[i].year === y) {
list.push(hydrateScheduleEntry(i));
}
}
return list;
}
function getScheduleEntry(index) {
return hydrateScheduleEntry(index);
}
function getAdjacentTerm(scheduleIndex, delta) {
var target = Number(scheduleIndex) + Number(delta);
if (target < 0 || target >= TRANSITIONS.length - 1) return null;
return hydrateScheduleEntry(target);
}
function resolveAssetPath(relativePath, basePrefix) {
if (!relativePath) return '';
if (/^(https?:|data:|\/)/i.test(relativePath)) return relativePath;
var prefix = typeof basePrefix === 'string' ? basePrefix : './';
if (prefix && prefix.slice(-1) !== '/') prefix += '/';
return prefix + relativePath.replace(/^\.\//, '');
}
function createService(opts) {
var options = opts || {};
var nowFn = typeof options.now === 'function' ? options.now : function () { return Date.now(); };
var listeners = [];
var midnightTimer = null;
var transitionTimer = null;
var domBound = false;
var lastDateKey = getBeijingDateKey(nowFn());
var lastTerm = getTermAt(nowFn());
function emit(eventObj) {
var snap = listeners.slice();
for (var i = 0; i < snap.length; i++) {
try { snap[i](eventObj); } catch (e) {}
}
}
function clearTimers() {
if (midnightTimer !== null) { clearTimeout(midnightTimer); midnightTimer = null; }
if (transitionTimer !== null) { clearTimeout(transitionTimer); transitionTimer = null; }
}
function scheduleChecks() {
clearTimers();
if (!listeners.length) return;
var nowTs = nowFn();
var msToMidnight = Math.min(getNextBeijingMidnightMs(nowTs), 6 * 3600 * 1000);
midnightTimer = setTimeout(function () { checkNow('midnight-timer'); }, msToMidnight);
var nextTrans = getNextTransition(nowTs);
if (nextTrans) {
var msToTerm = Math.min(nextTrans.delayMs, 6 * 3600 * 1000);
transitionTimer = setTimeout(function () { checkNow('transition-timer'); }, msToTerm);
}
}
function checkNow(reason) {
var nowTs = nowFn();
var curDateKey = getBeijingDateKey(nowTs);
var curTerm = getTermAt(nowTs);
var dayChanged = curDateKey !== lastDateKey;
var termChanged = (curTerm.solarTermId !== lastTerm.solarTermId) || (curTerm.scheduleIndex !== lastTerm.scheduleIndex) || (curTerm.isOutOfRange !== lastTerm.isOutOfRange);
var prevDateKey = lastDateKey;
var prevTerm = lastTerm;
lastDateKey = curDateKey;
lastTerm = curTerm;
if (dayChanged || termChanged || reason === 'pageshow' || reason === 'visibilitychange') {
emit({
reason: reason || 'check',
nowTs: nowTs,
dateKey: curDateKey,
prevDateKey: prevDateKey,
dayChanged: dayChanged,
term: curTerm,
prevTerm: prevTerm,
termChanged: termChanged
});
}
scheduleChecks();
return { dateKey: curDateKey, term: curTerm, dayChanged: dayChanged, termChanged: termChanged };
}
function onVisibility() {
if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
checkNow('visibilitychange');
}
}
function onPageShow() {
checkNow('pageshow');
}
function bindDomLifecycle() {
if (domBound || typeof window === 'undefined' || !window.addEventListener) return;
domBound = true;
window.addEventListener('pageshow', onPageShow);
if (typeof document !== 'undefined' && document.addEventListener) {
document.addEventListener('visibilitychange', onVisibility);
}
}
function unbindDomLifecycle() {
if (!domBound || typeof window === 'undefined' || !window.removeEventListener) return;
domBound = false;
window.removeEventListener('pageshow', onPageShow);
if (typeof document !== 'undefined' && document.removeEventListener) {
document.removeEventListener('visibilitychange', onVisibility);
}
}
return {
SCHEDULE_META: SCHEDULE_META,
TERM_LIST: TERM_LIST,
SEASON_PROFILES: SEASON_PROFILES,
getCurrentDateKey: function (overrideNow) { return getBeijingDateKey(overrideNow !== undefined ? overrideNow : nowFn()); },
getCurrentMonthKey: function (overrideNow) { return getBeijingMonthKey(overrideNow !== undefined ? overrideNow : nowFn()); },
getCurrentTerm: function (overrideNow) { return getTermAt(overrideNow !== undefined ? overrideNow : nowFn()); },
getTermAt: getTermAt,
getNextTransition: function (overrideNow) { return getNextTransition(overrideNow !== undefined ? overrideNow : nowFn()); },
getContentById: getContentById,
normalizeTermId: normalizeTermId,
getTermForYear: getTermForYear,
getYearCalendar: getYearCalendar,
getScheduleEntry: getScheduleEntry,
getAdjacentTerm: getAdjacentTerm,
getAllTerms: function () { return TERM_LIST.slice(); },
getBeijingDateParts: getBeijingDateParts,
getBeijingDateKey: getBeijingDateKey,
getBeijingMonthKey: getBeijingMonthKey,
parseDateKey: parseDateKey,
formatChineseMonthDay: formatChineseMonthDay,
formatChineseFullDate: formatChineseFullDate,
formatPeriodRange: formatPeriodRange,
getNextBeijingMidnightMs: getNextBeijingMidnightMs,
resolveAssetPath: resolveAssetPath,
setNowProvider: function (fn) {
nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); };
lastDateKey = getBeijingDateKey(nowFn());
lastTerm = getTermAt(nowFn());
scheduleChecks();
},
checkNow: checkNow,
subscribe: function (fn) {
if (typeof fn !== 'function') return function () {};
if (listeners.indexOf(fn) === -1) listeners.push(fn);
bindDomLifecycle();
scheduleChecks();
return function () {
var idx = listeners.indexOf(fn);
if (idx >= 0) listeners.splice(idx, 1);
if (!listeners.length) {
clearTimers();
unbindDomLifecycle();
}
};
},
destroy: function () {
listeners = [];
clearTimers();
unbindDomLifecycle();
},
createInstance: createService
};
}
var service = createService();
if (typeof module === 'object' && module.exports) {
module.exports = service;
} else {
root.BykySolarTermService = service;
}
})(typeof globalThis !== 'undefined' ? globalThis : this);
;
/* habit-store.js */
(function (root) {
'use strict';
var STORE_KEY = 'byky-habit-store-v3';
var MIGRATION_KEY = 'byky-habit-migration-v3';
var LEGACY_SEASON_KEY = 'byky-season-habits-v1';
var LEGACY_PREFIX = 'byky-habits-';
var LEGACY_DATE_RE = /^byky-habits-(\d{4})-(\d{1,2})-(\d{1,2})$/;
var SCHEMA_VERSION = 3;
var PRODUCT_LAUNCH_MONTH = '2026-01';
var HABIT_KEYS = ['sleep', 'diet', 'activity', 'mood'];
var HABIT_META = [
{ key: 'sleep',    index: 0, title: '起居', desc: '规律作息' },
{ key: 'diet',     index: 1, title: '饮食', desc: '顺应时令' },
{ key: 'activity', index: 2, title: '运动', desc: '适度活动' },
{ key: 'mood',     index: 3, title: '情志', desc: '放松身心' }
];
function pad2(n) {
return n < 10 ? '0' + n : String(n);
}
function normalizeText(str) {
var s = String(str || '');
try { s = s.normalize('NFKC'); } catch (e) {}
try {
return s.replace(/[\p{P}\p{Z}\s]/gu, '').toLowerCase();
} catch (e) {
return s.replace(/[\u0020-\u002F\u003A-\u0040\u005B-\u0060\u007B-\u007E\u2000-\u206F\u3000-\u303F\uFF00-\uFFEF\s]/g, '').toLowerCase();
}
}
function createEmptyHabits() {
return { sleep: false, diet: false, activity: false, mood: false };
}
function cloneHabits(h) {
var src = h && typeof h === 'object' ? h : {};
return {
sleep: Boolean(src.sleep),
diet: Boolean(src.diet),
activity: Boolean(src.activity),
mood: Boolean(src.mood)
};
}
function getCompletedCount(record) {
if (!record || !record.habits || typeof record.habits !== 'object') return 0;
var count = 0;
for (var i = 0; i < HABIT_KEYS.length; i++) {
if (record.habits[HABIT_KEYS[i]] === true) count++;
}
return count;
}
function getMarkType(count) {
if (count >= 4) return 'full';
if (count > 0) return 'partial';
return 'none';
}
function cloneRotation(rot, poolVersion) {
var src = rot && typeof rot === 'object' ? rot : {};
return {
poolVersion: src.poolVersion || poolVersion || '3.1.0',
seenQuoteIds: Array.isArray(src.seenQuoteIds) ? src.seenQuoteIds.slice() : [],
seenQuoteTexts: Array.isArray(src.seenQuoteTexts) ? src.seenQuoteTexts.slice() : [],
lastQuoteId: src.lastQuoteId || null,
lastQuoteTextNorm: src.lastQuoteTextNorm || null
};
}
function normalizeActionType(rawType) {
if (rawType === 'light' || rawType === 'check') return 'light';
if (rawType === 'unlight' || rawType === 'uncheck') return 'unlight';
return null;
}
function createEmptyStore(poolVersion) {
return {
schemaVersion: SCHEMA_VERSION,
records: {},
rotationState: cloneRotation(null, poolVersion),
processRotation: {
lastTextNorm: null,
seenHabitIds: {}
}
};
}
function formatTemplate(tpl, vars) {
return String(tpl || '').replace(/\{(\w+)\}/g, function (_, k) {
return vars && vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : '';
});
}
function createStore(options) {
var opts = options || {};
var solarService = opts.solarService || (typeof root !== 'undefined' ? root.BykySolarTermService : null);
var copyData = opts.copyData || (typeof root !== 'undefined' ? root.BykyHabitCopyData : null);
var rng = typeof opts.random === 'function' ? opts.random : Math.random;
var customStorage = opts.storage !== undefined ? opts.storage : null;
var listeners = [];
var domBound = false;
var unsubSolar = null;
var storageWarning = '';
var transientUndoAllDate = null;
var state = createEmptyStore(copyData ? copyData.version : '3.1.0');
function getCopyData() {
return copyData || (typeof root !== 'undefined' ? root.BykyHabitCopyData : null) || {
version: '3.1.0',
ui: {
sectionTitle: '每日好习惯',
historyEntry: '我的记录',
historyTitle: '我的好习惯',
historySubtitle: '岁时印记册',
historyIntro: '每一枚印记，都是认真生活的小小纪念。',
progress: '已点亮 {count}/4',
fullProgress: '今日满格 4/4',
rewardTitle: '今日小惊喜',
nextQuote: '换一句',
historicalRewardTitle: '那天的小惊喜',
manageEntry: '管理记录',
initialGuide: '点亮4个好习惯，解锁今日小惊喜！',
initialHelper: '点击今天已做到的习惯，随心记录。',
undo: '已调整记录，按自己的节奏来。',
undoAll: '已取消今日全部点亮，随时可以重新记录。',
quickLink: '今日好习惯 {count}/4 · 去点亮 ↓',
quickFull: '今日好习惯 4/4 · 查看小惊喜 ↓',
otherTerm: '正在浏览「{term}」 · 回到今日（{date}）点亮好习惯 ›',
newDay: '新的一天，新的小美好。',
emptyHistory: '从今天开始，留下一枚属于自己的四时印记。',
sparseHistory: '小印记已落纸，慢慢收藏生活里的小美好。',
partialHistory: '那天留下了{count}枚小印记，每一枚都值得珍惜。',
blankDay: '那天没有留下记录，今天依然可以重新开始。',
fullNoQuote: '那天留下了四枚小印记，值得纪念。',
partialLegend: '部分点亮',
fullLegend: '全部点亮',
todayLabel: '今天',
previousMonth: '上个月',
nextMonth: '下个月',
close: '关闭',
privacy: '好习惯记录仅保存在当前设备，不上传服务器，不与预约或健康测评信息关联。',
storageError: '本次记录暂无法保存。',
clearEntry: '清除全部记录',
clearConfirm: '确定清除本设备上的全部好习惯记录吗？清除后无法恢复。',
clearConfirmButton: '确认清除',
cancel: '取消',
clearSuccess: '已清除本设备上的全部好习惯记录。',
clearError: '记录未能完全清除，请重试。',
rewardFallback: '今天的小印记已集齐，给自己一个暖暖的拥抱。'
},
items: [],
fallbackReward: { id: 'fallback-reward-01', text: '今天的小印记已集齐，给自己一个暖暖的拥抱。' }
};
}
function getUI() {
return getCopyData().ui || {};
}
function getStorage() {
if (customStorage !== null) return customStorage;
try {
if (typeof window !== 'undefined' && window.localStorage) {
return window.localStorage;
}
} catch (e) {
markStorageError();
}
return null;
}
function markStorageError() {
storageWarning = getUI().storageError || '本次记录暂无法保存。';
}
function clearStorageWarning() {
storageWarning = '';
}
function safeGetItem(key) {
var st = getStorage();
if (!st) return { ok: false, value: null };
try {
return { ok: true, value: st.getItem(key) };
} catch (e) {
markStorageError();
return { ok: false, value: null };
}
}
function safeSetItem(key, value) {
var st = getStorage();
if (!st) {
markStorageError();
return false;
}
try {
st.setItem(key, value);
clearStorageWarning();
return true;
} catch (e) {
markStorageError();
return false;
}
}
function safeRemoveItem(key) {
var st = getStorage();
if (!st) {
markStorageError();
return false;
}
try {
st.removeItem(key);
return true;
} catch (e) {
markStorageError();
return false;
}
}
function safeListKeys() {
var st = getStorage();
if (!st) return { ok: false, keys: [] };
try {
var keys = [];
var len = st.length;
for (var i = 0; i < len; i++) {
var k = st.key(i);
if (typeof k === 'string') keys.push(k);
}
return { ok: true, keys: keys };
} catch (e) {
markStorageError();
return { ok: false, keys: [] };
}
}
function getTodayDateKey() {
if (solarService && solarService.getCurrentDateKey) {
return solarService.getCurrentDateKey();
}
var shifted = new Date(Date.now() + 8 * 3600 * 1000);
return shifted.getUTCFullYear() + '-' + pad2(shifted.getUTCMonth() + 1) + '-' + pad2(shifted.getUTCDate());
}
function getCurrentRealTerm() {
if (solarService && solarService.getCurrentTerm) {
return solarService.getCurrentTerm();
}
return { isOutOfRange: true, solarTermId: null, season: null, name: '' };
}
function isValidDateKey(dateKey) {
if (solarService && solarService.parseDateKey) {
return Boolean(solarService.parseDateKey(dateKey));
}
return /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''));
}
function parseLegacyIndicesToHabits(arr) {
if (!Array.isArray(arr)) return null;
var h = createEmptyHabits();
var any = false;
for (var i = 0; i < arr.length; i++) {
var idx = arr[i];
if (typeof idx === 'number' && Math.floor(idx) === idx && idx >= 0 && idx < 4) {
h[HABIT_KEYS[idx]] = true;
any = true;
}
}
return any ? h : null;
}
function inferTermIdForDate(dateKey) {
if (!solarService || !solarService.getTermAt) return null;
var t = solarService.getTermAt(dateKey + 'T12:00:00+08:00');
return t && !t.isOutOfRange ? t.solarTermId : null;
}
function sanitizeRecord(dateKey, raw) {
if (!isValidDateKey(dateKey) || !raw || typeof raw !== 'object') return null;
var habits = cloneHabits(raw.habits);
var count = getCompletedCount({ habits: habits });
var quoteText = (typeof raw.quoteText === 'string' && raw.quoteText.trim()) ? raw.quoteText.trim() : null;
var quoteId = (typeof raw.quoteId === 'string' && raw.quoteId.trim()) ? raw.quoteId.trim() : null;
return {
dateKey: dateKey,
initialSolarTermId: typeof raw.initialSolarTermId === 'string' && raw.initialSolarTermId ? raw.initialSolarTermId : null,
habits: habits,
quoteId: quoteId,
quoteText: quoteText,
quoteSolarTermId: typeof raw.quoteSolarTermId === 'string' && raw.quoteSolarTermId ? raw.quoteSolarTermId : null,
rewardUnlocked: Boolean(raw.rewardUnlocked || (count === 4 && quoteText)),
celebrationShown: Boolean(raw.celebrationShown),
processQuoteId: typeof raw.processQuoteId === 'string' && raw.processQuoteId.trim() ? raw.processQuoteId.trim() : null,
processQuoteText: typeof raw.processQuoteText === 'string' && raw.processQuoteText.trim() ? raw.processQuoteText.trim() : null,
lastActionType: normalizeActionType(raw.lastActionType),
lastHabitType: HABIT_KEYS.indexOf(raw.lastHabitType) >= 0 ? raw.lastHabitType : null,
rotationState: raw.rotationState && typeof raw.rotationState === 'object' ? cloneRotation(raw.rotationState, getCopyData().version) : null,
updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
schemaVersion: SCHEMA_VERSION
};
}
function readMigrationMeta() {
var res = safeGetItem(MIGRATION_KEY);
if (!res.ok || !res.value) return {};
try {
var parsed = JSON.parse(res.value);
return parsed && typeof parsed === 'object' ? parsed : {};
} catch (e) {
return {};
}
}
function persistState() {
var payload;
try {
payload = JSON.stringify(state);
} catch (e) {
markStorageError();
return false;
}
return safeSetItem(STORE_KEY, payload);
}
function loadAndMigrate(emitIfChanged) {
var poolVersion = getCopyData().version || '3.1.0';
var nextState = createEmptyStore(poolVersion);
var rawRes = safeGetItem(STORE_KEY);
if (rawRes.ok && rawRes.value) {
try {
var parsed = JSON.parse(rawRes.value);
if (parsed && typeof parsed === 'object') {
if (parsed.records && typeof parsed.records === 'object') {
var keys = Object.keys(parsed.records);
for (var i = 0; i < keys.length; i++) {
var clean = sanitizeRecord(keys[i], parsed.records[keys[i]]);
if (clean) nextState.records[clean.dateKey] = clean;
}
}
if (parsed.rotationState && typeof parsed.rotationState === 'object') {
nextState.rotationState = cloneRotation(parsed.rotationState, poolVersion);
}
if (parsed.processRotation && typeof parsed.processRotation === 'object') {
var rawSeen = parsed.processRotation.seenHabitIds;
var cleanSeen = {};
if (rawSeen && typeof rawSeen === 'object') {
for (var hIdx = 0; hIdx < HABIT_KEYS.length; hIdx++) {
var hk = HABIT_KEYS[hIdx];
if (Array.isArray(rawSeen[hk])) {
cleanSeen[hk] = rawSeen[hk].filter(function (id) { return typeof id === 'string' && id; });
}
}
}
nextState.processRotation = {
lastTextNorm: parsed.processRotation.lastTextNorm || null,
seenHabitIds: cleanSeen
};
}
}
} catch (e) {
}
}
var meta = readMigrationMeta();
var migratedAny = false;
if (!meta.blockLegacyMigration) {
var todayKey = getTodayDateKey();
var listed = safeListKeys();
if (listed.ok) {
for (var k = 0; k < listed.keys.length; k++) {
var storageKey = listed.keys[k];
var match = LEGACY_DATE_RE.exec(storageKey);
if (!match) continue;
var dateKey = match[1] + '-' + pad2(parseInt(match[2], 10)) + '-' + pad2(parseInt(match[3], 10));
if (!isValidDateKey(dateKey) || dateKey > todayKey) continue;
if (nextState.records[dateKey]) continue;
var itemRes = safeGetItem(storageKey);
if (!itemRes.ok || !itemRes.value) continue;
try {
var parsedArr = JSON.parse(itemRes.value);
var habits = parseLegacyIndicesToHabits(parsedArr);
if (habits) {
nextState.records[dateKey] = {
dateKey: dateKey,
initialSolarTermId: inferTermIdForDate(dateKey),
habits: habits,
quoteId: null,
quoteText: null,
quoteSolarTermId: null,
rewardUnlocked: false,
celebrationShown: false,
processQuoteId: null,
processQuoteText: null,
lastActionType: null,
lastHabitType: null,
rotationState: null,
updatedAt: new Date().toISOString(),
schemaVersion: SCHEMA_VERSION
};
migratedAny = true;
}
} catch (e) {
}
}
}
var seasonRes = safeGetItem(LEGACY_SEASON_KEY);
if (seasonRes.ok && seasonRes.value) {
try {
var seasonMap = JSON.parse(seasonRes.value);
if (seasonMap && typeof seasonMap === 'object' && !Array.isArray(seasonMap)) {
var sDates = Object.keys(seasonMap);
for (var s = 0; s < sDates.length; s++) {
var dk = sDates[s];
if (!isValidDateKey(dk) || dk > todayKey) continue;
if (nextState.records[dk]) continue;
var sh = parseLegacyIndicesToHabits(seasonMap[dk]);
if (sh) {
nextState.records[dk] = {
dateKey: dk,
initialSolarTermId: inferTermIdForDate(dk),
habits: sh,
quoteId: null,
quoteText: null,
quoteSolarTermId: null,
rewardUnlocked: false,
celebrationShown: false,
processQuoteId: null,
processQuoteText: null,
lastActionType: null,
lastHabitType: null,
rotationState: null,
updatedAt: new Date().toISOString(),
schemaVersion: SCHEMA_VERSION
};
migratedAny = true;
}
}
}
} catch (e) {
}
}
}
var prevSnapshot = JSON.stringify(state);
state = nextState;
if (migratedAny) {
if (persistState()) {
var verify = safeGetItem(STORE_KEY);
if (verify.ok && verify.value) {
meta.version = SCHEMA_VERSION;
meta.migratedAt = new Date().toISOString();
safeSetItem(MIGRATION_KEY, JSON.stringify(meta));
}
}
}
if (emitIfChanged && JSON.stringify(state) !== prevSnapshot) {
emit({ type: 'sync' });
}
}
function emit(payload) {
var snap = listeners.slice();
for (var i = 0; i < snap.length; i++) {
try { snap[i](payload || { type: 'change' }); } catch (e) {}
}
}
function isValidCopyItem(item) {
return Boolean(
item &&
typeof item === 'object' &&
item.enabled === true &&
item.reviewStatus === 'editorial-reviewed' &&
typeof item.id === 'string' && item.id.trim() &&
typeof item.text === 'string' && item.text.trim()
);
}
function getFallbackReward() {
var data = getCopyData();
if (data.fallbackReward && typeof data.fallbackReward.text === 'string' && data.fallbackReward.text.trim()) {
return {
id: data.fallbackReward.id || 'fallback-reward-01',
text: data.fallbackReward.text.trim()
};
}
return {
id: 'fallback-reward-01',
text: getUI().rewardFallback || '今天的小印记已集齐，给自己一个暖暖的拥抱。'
};
}
function buildRewardTiers(realTerm) {
var data = getCopyData();
var items = Array.isArray(data.items) ? data.items : [];
var termId = realTerm && !realTerm.isOutOfRange ? realTerm.solarTermId : null;
var season = realTerm && !realTerm.isOutOfRange ? realTerm.season : null;
var rawTiers = [[], [], []];
for (var i = 0; i < items.length; i++) {
var it = items[i];
if (!isValidCopyItem(it) || it.type !== 'reward') continue;
if (it.scope === 'solarTerm' && termId && Array.isArray(it.solarTerms) && it.solarTerms.indexOf(termId) >= 0) {
rawTiers[0].push(it);
} else if (it.scope === 'season' && season && it.season === season) {
rawTiers[1].push(it);
} else if (it.scope === 'general') {
rawTiers[2].push(it);
}
}
var seenIds = {};
var seenNorms = {};
var dedupedTiers = [[], [], []];
var allUnique = [];
for (var t = 0; t < 3; t++) {
for (var j = 0; j < rawTiers[t].length; j++) {
var cand = rawTiers[t][j];
var norm = normalizeText(cand.text);
if (!norm || seenIds[cand.id] || seenNorms[norm]) continue;
seenIds[cand.id] = true;
seenNorms[norm] = true;
var entry = { id: cand.id, text: cand.text.trim(), norm: norm, scope: cand.scope };
dedupedTiers[t].push(entry);
allUnique.push(entry);
}
}
return { tiers: dedupedTiers, allUnique: allUnique, validIdSet: seenIds };
}
function pickRandom(list) {
if (!list || !list.length) return null;
var idx = Math.floor(rng() * list.length);
if (idx < 0 || idx >= list.length) idx = 0;
return list[idx];
}
function drawFirstReward(realTerm) {
var built = buildRewardTiers(realTerm);
var rot = state.rotationState;
rot.poolVersion = getCopyData().version || '3.1.0';
rot.seenQuoteIds = rot.seenQuoteIds.filter(function (id) { return Boolean(built.validIdSet[id]); });
var picked = null;
for (var t = 0; t < built.tiers.length; t++) {
if (!built.tiers[t].length) continue;
var unseen = built.tiers[t].filter(function (c) {
return rot.seenQuoteIds.indexOf(c.id) === -1 &&
rot.seenQuoteTexts.indexOf(c.norm) === -1 &&
c.id !== rot.lastQuoteId &&
c.norm !== rot.lastQuoteTextNorm;
});
if (unseen.length) {
picked = pickRandom(unseen);
} else {
var nonAdj = built.tiers[t].filter(function (c) {
return c.id !== rot.lastQuoteId && c.norm !== rot.lastQuoteTextNorm;
});
picked = pickRandom(nonAdj.length ? nonAdj : built.tiers[t]);
}
break;
}
if (!picked) {
var fb = getFallbackReward();
return { id: fb.id, text: fb.text, isFallback: true };
}
if (rot.seenQuoteIds.indexOf(picked.id) === -1) rot.seenQuoteIds.push(picked.id);
if (rot.seenQuoteTexts.indexOf(picked.norm) === -1) rot.seenQuoteTexts.push(picked.norm);
rot.lastQuoteId = picked.id;
rot.lastQuoteTextNorm = picked.norm;
return { id: picked.id, text: picked.text, isFallback: false };
}
function canSwitchQuoteFor(realTerm, currentRecord) {
if (!currentRecord || getCompletedCount(currentRecord) !== 4) return false;
var built = buildRewardTiers(realTerm);
if (built.allUnique.length < 2) return false;
var curId = currentRecord.quoteId || null;
var curNorm = normalizeText(currentRecord.quoteText || '');
for (var i = 0; i < built.allUnique.length; i++) {
if (built.allUnique[i].id !== curId && built.allUnique[i].norm !== curNorm) {
return true;
}
}
return false;
}
function drawNextReward(realTerm, currentRecord) {
var built = buildRewardTiers(realTerm);
if (built.allUnique.length < 2) return null;
var curId = currentRecord.quoteId || null;
var curNorm = normalizeText(currentRecord.quoteText || '');
var rot = state.rotationState;
rot.poolVersion = getCopyData().version || '3.1.0';
rot.seenQuoteIds = rot.seenQuoteIds.filter(function (id) { return Boolean(built.validIdSet[id]); });
if (curId && built.validIdSet[curId] && rot.seenQuoteIds.indexOf(curId) === -1) {
rot.seenQuoteIds.push(curId);
}
if (curNorm && rot.seenQuoteTexts.indexOf(curNorm) === -1) {
rot.seenQuoteTexts.push(curNorm);
}
var picked = null;
for (var t = 0; t < built.tiers.length; t++) {
var unseen = built.tiers[t].filter(function (c) {
return rot.seenQuoteIds.indexOf(c.id) === -1 &&
rot.seenQuoteTexts.indexOf(c.norm) === -1 &&
c.id !== curId &&
c.norm !== curNorm;
});
if (unseen.length) {
picked = pickRandom(unseen);
break;
}
}
if (!picked) {
rot.seenQuoteIds = [];
rot.seenQuoteTexts = [];
for (var r = 0; r < built.tiers.length; r++) {
var nextRoundPool = built.tiers[r].filter(function (c) {
return c.id !== curId && c.norm !== curNorm;
});
if (nextRoundPool.length) {
picked = pickRandom(nextRoundPool);
break;
}
}
}
if (!picked) return null;
if (rot.seenQuoteIds.indexOf(picked.id) === -1) rot.seenQuoteIds.push(picked.id);
if (rot.seenQuoteTexts.indexOf(picked.norm) === -1) rot.seenQuoteTexts.push(picked.norm);
rot.lastQuoteId = picked.id;
rot.lastQuoteTextNorm = picked.norm;
return picked;
}
function getStaticProcessQuote(count, habitType) {
var data = getCopyData();
var items = Array.isArray(data.items) ? data.items : [];
if (habitType) {
for (var h = 0; h < items.length; h++) {
var hit = items[h];
if (isValidCopyItem(hit) && hit.type === 'process' && hit.scope === 'habit' && hit.habitType === habitType && Array.isArray(hit.completedCounts) && hit.completedCounts.indexOf(count) >= 0) {
return { id: hit.id, text: hit.text.trim() };
}
}
}
for (var i = 0; i < items.length; i++) {
var it = items[i];
if (isValidCopyItem(it) && it.type === 'process' && it.scope === 'general' && it.completedCount === count) {
return { id: it.id, text: it.text.trim() };
}
}
return null;
}
function drawProcessQuote(count, habitType) {
var data = getCopyData();
var items = Array.isArray(data.items) ? data.items : [];
var habitPool = [];
var tierPool = [];
for (var i = 0; i < items.length; i++) {
var it = items[i];
if (!isValidCopyItem(it) || it.type !== 'process') continue;
if (it.scope === 'habit' && it.habitType === habitType && Array.isArray(it.completedCounts) && it.completedCounts.indexOf(count) >= 0) {
habitPool.push({ id: it.id, text: it.text.trim(), norm: normalizeText(it.text) });
} else if (it.scope === 'general' && it.completedCount === count) {
tierPool.push({ id: it.id, text: it.text.trim(), norm: normalizeText(it.text) });
}
}
if (!state.processRotation || typeof state.processRotation !== 'object') {
state.processRotation = { lastTextNorm: null, seenHabitIds: {} };
}
if (!state.processRotation.seenHabitIds || typeof state.processRotation.seenHabitIds !== 'object') {
state.processRotation.seenHabitIds = {};
}
var lastNorm = state.processRotation.lastTextNorm;
var chosen = null;
if (habitPool.length) {
var seenForHabit = Array.isArray(state.processRotation.seenHabitIds[habitType])
? state.processRotation.seenHabitIds[habitType].slice()
: [];
var unseenHabit = habitPool.filter(function (c) {
return seenForHabit.indexOf(c.id) === -1 && c.norm !== lastNorm;
});
if (!unseenHabit.length) {
seenForHabit = [];
unseenHabit = habitPool.filter(function (c) { return c.norm !== lastNorm; });
}
chosen = pickRandom(unseenHabit.length ? unseenHabit : habitPool);
if (chosen) {
if (seenForHabit.indexOf(chosen.id) === -1) seenForHabit.push(chosen.id);
state.processRotation.seenHabitIds[habitType] = seenForHabit;
}
} else if (tierPool.length) {
var nonAdjTier = tierPool.filter(function (c) { return c.norm !== lastNorm; });
chosen = pickRandom(nonAdjTier.length ? nonAdjTier : tierPool);
}
if (!chosen) return null;
state.processRotation.lastTextNorm = chosen.norm;
return chosen;
}
function ensureTodayRecord(todayKey, realTerm) {
var rec = state.records[todayKey];
if (!rec) {
rec = {
dateKey: todayKey,
initialSolarTermId: realTerm && !realTerm.isOutOfRange ? realTerm.solarTermId : null,
habits: createEmptyHabits(),
quoteId: null,
quoteText: null,
quoteSolarTermId: null,
rewardUnlocked: false,
celebrationShown: false,
processQuoteId: null,
processQuoteText: null,
lastActionType: null,
lastHabitType: null,
rotationState: null,
updatedAt: new Date().toISOString(),
schemaVersion: SCHEMA_VERSION
};
state.records[todayKey] = rec;
} else if (!rec.initialSolarTermId && realTerm && !realTerm.isOutOfRange) {
rec.initialSolarTermId = realTerm.solarTermId;
}
return rec;
}
function toggleHabit(habitType) {
if (HABIT_KEYS.indexOf(habitType) === -1) return null;
var todayKey = getTodayDateKey();
var realTerm = getCurrentRealTerm();
var rec = ensureTodayRecord(todayKey, realTerm);
var previousValue = Boolean(rec.habits[habitType]);
var nextValue = !previousValue;
var actionType = nextValue ? 'light' : 'unlight';
rec.habits[habitType] = nextValue;
var count = getCompletedCount(rec);
var shouldCelebrate = false;
if (actionType === 'light') {
transientUndoAllDate = null;
rec.lastActionType = 'light';
rec.lastHabitType = habitType;
if (count >= 1 && count <= 3) {
var proc = drawProcessQuote(count, habitType) || getStaticProcessQuote(count, habitType);
if (proc) {
rec.processQuoteId = proc.id;
rec.processQuoteText = proc.text;
} else {
rec.processQuoteId = null;
rec.processQuoteText = null;
}
} else if (count === 4) {
if (!rec.quoteText) {
var reward = drawFirstReward(realTerm);
rec.quoteId = reward.id;
rec.quoteText = reward.text;
rec.quoteSolarTermId = realTerm && !realTerm.isOutOfRange ? realTerm.solarTermId : null;
rec.rewardUnlocked = true;
rec.celebrationShown = true;
rec.rotationState = cloneRotation(state.rotationState, getCopyData().version);
shouldCelebrate = true;
} else {
rec.rewardUnlocked = true;
shouldCelebrate = false;
}
}
} else {
rec.lastActionType = 'unlight';
rec.lastHabitType = habitType;
rec.processQuoteId = null;
rec.processQuoteText = null;
if (count === 0) {
transientUndoAllDate = todayKey;
}
}
rec.updatedAt = new Date().toISOString();
var saved = persistState();
var view = getTodayState();
view.shouldCelebrate = shouldCelebrate;
view.toggledHabit = habitType;
view.turningOn = nextValue;
view.actionType = actionType;
view.saved = saved;
emit({
type: 'toggle',
habitType: habitType,
actionType: actionType,
turningOn: nextValue,
completedCount: count,
shouldCelebrate: shouldCelebrate,
dateKey: todayKey
});
return view;
}
function nextQuote() {
var todayKey = getTodayDateKey();
var realTerm = getCurrentRealTerm();
var rec = state.records[todayKey];
if (!rec || getCompletedCount(rec) !== 4) return null;
if (!canSwitchQuoteFor(realTerm, rec)) return null;
var picked = drawNextReward(realTerm, rec);
if (!picked) return null;
rec.quoteId = picked.id;
rec.quoteText = picked.text;
rec.quoteSolarTermId = realTerm && !realTerm.isOutOfRange ? realTerm.solarTermId : null;
rec.rewardUnlocked = true;
rec.rotationState = cloneRotation(state.rotationState, getCopyData().version);
rec.updatedAt = new Date().toISOString();
var saved = persistState();
emit({ type: 'nextQuote', dateKey: todayKey, quoteId: picked.id });
var view = getTodayState();
view.saved = saved;
return view;
}
function clearAll() {
var ui = getUI();
var st = getStorage();
var clearOk = true;
if (!st) {
clearOk = false;
} else {
var guardMeta = {
version: SCHEMA_VERSION,
blockLegacyMigration: true,
clearedAt: new Date().toISOString()
};
if (!safeSetItem(MIGRATION_KEY, JSON.stringify(guardMeta))) {
clearOk = false;
}
if (clearOk) {
if (!safeRemoveItem(STORE_KEY)) clearOk = false;
if (!safeRemoveItem(LEGACY_SEASON_KEY)) clearOk = false;
var listed = safeListKeys();
if (!listed.ok) {
clearOk = false;
} else {
for (var i = 0; i < listed.keys.length; i++) {
if (listed.keys[i].indexOf(LEGACY_PREFIX) === 0) {
if (!safeRemoveItem(listed.keys[i])) clearOk = false;
}
}
}
}
if (clearOk) {
var vMain = safeGetItem(STORE_KEY);
var vSeason = safeGetItem(LEGACY_SEASON_KEY);
var vList = safeListKeys();
var remainingLegacy = false;
if (vList.ok) {
for (var j = 0; j < vList.keys.length; j++) {
if (vList.keys[j].indexOf(LEGACY_PREFIX) === 0) {
remainingLegacy = true;
break;
}
}
} else {
clearOk = false;
}
if (!vMain.ok || vMain.value !== null || !vSeason.ok || vSeason.value !== null || remainingLegacy) {
clearOk = false;
}
}
}
if (!clearOk) {
return { ok: false, message: ui.clearError || '记录未能完全清除，请重试。' };
}
transientUndoAllDate = null;
state = createEmptyStore(getCopyData().version || '3.1.0');
clearStorageWarning();
emit({ type: 'clear' });
return { ok: true, message: ui.clearSuccess || '已清除本设备上的全部好习惯记录。' };
}
function getTodayState() {
var ui = getUI();
var todayKey = getTodayDateKey();
var realTerm = getCurrentRealTerm();
var rec = state.records[todayKey] || null;
var habits = rec ? cloneHabits(rec.habits) : createEmptyHabits();
var count = getCompletedCount({ habits: habits });
var isFull = count === 4;
var feedbackText = '';
var helperText = '';
var actionType = rec ? normalizeActionType(rec.lastActionType) : null;
if (count === 0) {
feedbackText = ui.initialGuide;
helperText = (transientUndoAllDate === todayKey) ? ui.undoAll : ui.initialHelper;
} else if (count >= 1 && count <= 3) {
if (actionType === 'unlight') {
feedbackText = ui.undo;
} else if (rec && rec.processQuoteText && rec.processQuoteText !== ui.undo) {
feedbackText = rec.processQuoteText;
} else {
var staticQuote = getStaticProcessQuote(count, rec ? rec.lastHabitType : null);
feedbackText = staticQuote ? staticQuote.text : formatTemplate(ui.progress, { count: count });
}
}
var rewardText = null;
var rewardId = null;
if (isFull) {
if (rec && rec.quoteText) {
rewardText = rec.quoteText;
rewardId = rec.quoteId;
} else {
var fb = getFallbackReward();
rewardText = fb.text;
rewardId = fb.id;
}
}
return {
dateKey: todayKey,
dateLabel: solarService ? solarService.formatChineseMonthDay(todayKey) : todayKey,
realTerm: realTerm,
habits: habits,
completedCount: count,
markType: getMarkType(count),
isFull: isFull,
progressLabel: isFull ? ui.fullProgress : formatTemplate(ui.progress, { count: count }),
quickLabel: isFull ? ui.quickFull : formatTemplate(ui.quickLink, { count: count }),
feedbackText: feedbackText,
helperText: helperText,
lastActionType: actionType,
lastHabitType: rec ? rec.lastHabitType : null,
processQuoteId: rec ? rec.processQuoteId : null,
rewardVisible: isFull,
rewardTitle: ui.rewardTitle,
rewardText: rewardText,
rewardId: rewardId,
canSwitchQuote: isFull && canSwitchQuoteFor(realTerm, rec),
storageWarning: storageWarning,
ui: ui,
habitMeta: HABIT_META
};
}
function getValidRecordDates() {
var dates = [];
var keys = Object.keys(state.records);
for (var i = 0; i < keys.length; i++) {
if (getCompletedCount(state.records[keys[i]]) > 0) {
dates.push(keys[i]);
}
}
dates.sort();
return dates;
}
function getEarliestMonth() {
var todayMonth = getTodayDateKey().slice(0, 7);
var minMonth = PRODUCT_LAUNCH_MONTH < todayMonth ? PRODUCT_LAUNCH_MONTH : todayMonth;
var validDates = getValidRecordDates();
if (validDates.length) {
var earliestRecMonth = validDates[0].slice(0, 7);
if (earliestRecMonth < minMonth) minMonth = earliestRecMonth;
}
return minMonth;
}
function getHistoryOverview() {
var ui = getUI();
var validDates = getValidRecordDates();
var count = validDates.length;
var emptyBanner = '';
if (count === 0) emptyBanner = ui.emptyHistory;
else if (count <= 3) emptyBanner = ui.sparseHistory;
return {
totalRecordDays: count,
validDates: validDates,
earliestMonth: getEarliestMonth(),
currentMonth: getTodayDateKey().slice(0, 7),
todayKey: getTodayDateKey(),
emptyBanner: emptyBanner,
storageWarning: storageWarning
};
}
function getCalendarMonth(year, month) {
var y = Number(year);
var m = Number(month);
var todayKey = getTodayDateKey();
var monthKey = y + '-' + pad2(m);
var currentMonth = todayKey.slice(0, 7);
var earliestMonth = getEarliestMonth();
var firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
var mondayOffset = (firstDow + 6) % 7;
var daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
var cells = [];
for (var b = 0; b < mondayOffset; b++) {
cells.push({ empty: true });
}
for (var d = 1; d <= daysInMonth; d++) {
var dk = y + '-' + pad2(m) + '-' + pad2(d);
var rec = state.records[dk] || null;
var cnt = getCompletedCount(rec);
cells.push({
empty: false,
dateKey: dk,
day: d,
isToday: dk === todayKey,
isFuture: dk > todayKey,
completedCount: cnt,
markType: getMarkType(cnt)
});
}
return {
year: y,
month: m,
monthKey: monthKey,
title: y + '年' + m + '月',
canGoPrev: monthKey > earliestMonth,
canGoNext: monthKey < currentMonth,
cells: cells
};
}
function getDateSummary(dateKey) {
var ui = getUI();
var todayKey = getTodayDateKey();
var rec = state.records[dateKey] || null;
var habits = rec ? cloneHabits(rec.habits) : createEmptyHabits();
var count = getCompletedCount({ habits: habits });
var isToday = dateKey === todayKey;
var isFuture = dateKey > todayKey;
var hasQuoteSnapshot = Boolean(rec && typeof rec.quoteText === 'string' && rec.quoteText.trim());
var detailType = 'blank';
var rewardTitle = '';
var message = '';
if (count === 0) {
detailType = 'blank';
message = isToday ? ui.initialGuide : ui.blankDay;
} else if (count >= 1 && count <= 3) {
detailType = 'partial';
message = formatTemplate(ui.partialHistory, { count: count });
} else {
if (hasQuoteSnapshot) {
detailType = 'full-quote';
rewardTitle = isToday ? ui.rewardTitle : ui.historicalRewardTitle;
message = rec.quoteText.trim();
} else {
detailType = 'full-no-quote';
message = ui.fullNoQuote;
}
}
var termName = '';
if (rec && rec.initialSolarTermId && solarService && solarService.getContentById) {
var tc = solarService.getContentById(rec.initialSolarTermId);
if (tc) termName = tc.name;
} else if (solarService && solarService.getTermAt && isValidDateKey(dateKey)) {
var inferred = solarService.getTermAt(dateKey + 'T12:00:00+08:00');
if (inferred && !inferred.isOutOfRange) termName = inferred.name;
}
return {
dateKey: dateKey,
dateFullLabel: solarService ? solarService.formatChineseFullDate(dateKey) : dateKey,
dateShortLabel: solarService ? solarService.formatChineseMonthDay(dateKey) : dateKey,
termName: termName,
isToday: isToday,
isFuture: isFuture,
habits: habits,
completedCount: count,
markType: getMarkType(count),
detailType: detailType,
rewardTitle: rewardTitle,
hasQuoteSnapshot: hasQuoteSnapshot,
quoteText: hasQuoteSnapshot ? rec.quoteText.trim() : null,
message: message,
habitMeta: HABIT_META
};
}
function handleStorageEvent(e) {
if (!e || e.key === null || e.key === STORE_KEY || e.key === MIGRATION_KEY) {
loadAndMigrate(false);
emit({ type: 'storage' });
}
}
function handlePageRestore(reason) {
var probe = safeGetItem(STORE_KEY);
if (probe.ok && probe.value !== null) {
loadAndMigrate(false);
}
emit({ type: reason || 'restore' });
}
function onPageShow() {
handlePageRestore('pageshow');
}
function onVisibilityChange() {
if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
handlePageRestore('visibilitychange');
}
}
function bindLifecycle() {
if (domBound) return;
domBound = true;
if (typeof window !== 'undefined' && window.addEventListener) {
window.addEventListener('storage', handleStorageEvent);
window.addEventListener('pageshow', onPageShow);
}
if (typeof document !== 'undefined' && document.addEventListener) {
document.addEventListener('visibilitychange', onVisibilityChange);
}
if (solarService && solarService.subscribe) {
unsubSolar = solarService.subscribe(function (ev) {
if (ev.dayChanged) {
transientUndoAllDate = null;
loadAndMigrate(false);
emit({ type: 'dayChange', dateKey: ev.dateKey, term: ev.term });
} else if (ev.termChanged) {
emit({ type: 'termChange', dateKey: ev.dateKey, term: ev.term });
}
});
}
}
function unbindLifecycle() {
if (!domBound) return;
domBound = false;
if (typeof window !== 'undefined' && window.removeEventListener) {
window.removeEventListener('storage', handleStorageEvent);
window.removeEventListener('pageshow', onPageShow);
}
if (typeof document !== 'undefined' && document.removeEventListener) {
document.removeEventListener('visibilitychange', onVisibilityChange);
}
if (unsubSolar) {
unsubSolar();
unsubSolar = null;
}
}
loadAndMigrate(false);
return {
STORE_KEY: STORE_KEY,
MIGRATION_KEY: MIGRATION_KEY,
HABIT_KEYS: HABIT_KEYS,
HABIT_META: HABIT_META,
normalizeText: normalizeText,
getCompletedCount: getCompletedCount,
getMarkType: getMarkType,
getTodayState: getTodayState,
getHistoryOverview: getHistoryOverview,
getCalendarMonth: getCalendarMonth,
getDateSummary: getDateSummary,
getRawRecord: function (dateKey) { return state.records[dateKey] || null; },
getStateSnapshot: function () { return JSON.parse(JSON.stringify(state)); },
toggleHabit: toggleHabit,
nextQuote: nextQuote,
clearAll: clearAll,
reload: function () { loadAndMigrate(false); emit({ type: 'reload' }); },
subscribe: function (fn) {
if (typeof fn !== 'function') return function () {};
if (listeners.indexOf(fn) === -1) listeners.push(fn);
bindLifecycle();
return function () {
var idx = listeners.indexOf(fn);
if (idx >= 0) listeners.splice(idx, 1);
if (!listeners.length) unbindLifecycle();
};
},
destroy: function () {
listeners = [];
unbindLifecycle();
},
createInstance: createStore
};
}
var defaultStore = null;
if (typeof module === 'object' && module.exports) {
module.exports = { createStore: createStore, normalizeText: normalizeText, STORE_KEY: STORE_KEY, MIGRATION_KEY: MIGRATION_KEY };
} else {
defaultStore = createStore();
root.BykyHabitStore = defaultStore;
}
})(typeof globalThis !== 'undefined' ? globalThis : this);
;
/* habit-ui.js */
(function (root) {
'use strict';
var HABIT_ICON_PATHS = {
sleep: 'assets/images/solar-terms/habit-sleep.webp',
diet: 'assets/images/solar-terms/habit-diet.webp',
activity: 'assets/images/solar-terms/habit-activity.webp',
mood: 'assets/images/solar-terms/habit-emotion.webp'
};
function detectAssetBase(explicitBase) {
if (typeof explicitBase === 'string' && explicitBase) {
return explicitBase.slice(-1) === '/' ? explicitBase : explicitBase + '/';
}
try {
if (typeof document !== 'undefined') {
var scripts = document.getElementsByTagName('script');
for (var i = scripts.length - 1; i >= 0; i--) {
var src = scripts[i].getAttribute('src') || '';
var m = /^(.*?)assets\/js\/habit-ui\.js(?:\?.*)?$/i.exec(src);
if (m) return m[1] || './';
}
}
if (typeof location !== 'undefined' && /(?:^|\/)pages\//.test(location.pathname || '')) {
return '../../';
}
} catch (e) { }
return './';
}
function resolveHabitIconSrc(habitKey, assetBase) {
var rel = HABIT_ICON_PATHS[habitKey] || '';
if (!rel) return '';
var base = detectAssetBase(assetBase);
if (root.BykySolarTermService && root.BykySolarTermService.resolveAssetPath) {
return root.BykySolarTermService.resolveAssetPath(rel, base);
}
return base + rel;
}
function createHabitImgNode(habitKey, title, extraClass, sizePx, assetBase) {
var clip = document.createElement('span');
clip.className = 'byky-habit-seal-clip';
clip.setAttribute('aria-hidden', 'true');
var img = document.createElement('img');
img.className = extraClass + ' byky-habit-img--' + habitKey;
img.src = resolveHabitIconSrc(habitKey, assetBase);
img.alt = '';
img.width = sizePx;
img.height = sizePx;
img.loading = 'lazy';
img.decoding = 'async';
img.setAttribute('aria-hidden', 'true');
img.addEventListener('error', function () {
img.classList.add('is-missing');
});
clip.appendChild(img);
return clip;
}
var CHECK_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.3 6.5 11.2 12.5 5"/></svg>';
var CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
var CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
function prefersReducedMotion() {
return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function mountSongFrame() {
return function destroy() { };
}
function mountHabitWidget(container, options) {
if (!container) return { render: function () { }, destroy: function () { } };
var opts = options || {};
var store = opts.store || root.BykyHabitStore;
if (!store) return { render: function () { }, destroy: function () { } };
var zone = document.createElement('div');
zone.className = 'byky-habit-zone' + (opts.standalone ? ' is-standalone' : '');
var head = document.createElement('div');
head.className = 'byky-habit-head';
var headLeft = document.createElement('div');
headLeft.className = 'byky-habit-head-left';
var titleEl = document.createElement('span');
titleEl.className = 'byky-habit-title';
var countEl = document.createElement('span');
countEl.className = 'byky-habit-count-pill';
headLeft.appendChild(titleEl);
headLeft.appendChild(countEl);
var recordBtn = document.createElement('button');
recordBtn.type = 'button';
recordBtn.className = 'byky-habit-record-btn';
var recordLabel = document.createElement('span');
recordBtn.appendChild(recordLabel);
recordBtn.insertAdjacentHTML('beforeend', CHEV_SVG);
recordBtn.addEventListener('click', function () {
openHistoryModal({ store: store, solarService: opts.solarService, assetBase: opts.assetBase });
});
head.appendChild(headLeft);
head.appendChild(recordBtn);
var grid = document.createElement('div');
grid.className = 'byky-habit-grid';
var itemNodes = {};
store.HABIT_META.forEach(function (meta) {
var btn = document.createElement('button');
btn.type = 'button';
btn.className = 'byky-habit-item';
btn.setAttribute('data-habit-key', meta.key);
btn.setAttribute('aria-pressed', 'false');
var seal = document.createElement('span');
seal.className = 'byky-habit-seal';
seal.appendChild(createHabitImgNode(meta.key, meta.title, 'byky-habit-img', 38, opts.assetBase));
var mark = document.createElement('span');
mark.className = 'byky-habit-mark';
mark.setAttribute('aria-hidden', 'true');
mark.innerHTML = CHECK_SVG;
seal.appendChild(mark);
var lbl = document.createElement('span');
lbl.className = 'byky-habit-label';
lbl.textContent = meta.title;
var sub = document.createElement('span');
sub.className = 'byky-habit-sub';
sub.textContent = meta.desc;
btn.appendChild(seal);
btn.appendChild(lbl);
btn.appendChild(sub);
btn.addEventListener('click', function () {
var res = store.toggleHabit(meta.key);
if (!res) return;
playFeedbackAnim(res);
});
grid.appendChild(btn);
itemNodes[meta.key] = btn;
});
var feedbackBox = document.createElement('div');
feedbackBox.className = 'byky-habit-feedback';
feedbackBox.setAttribute('role', 'status');
feedbackBox.setAttribute('aria-live', 'polite');
var feedbackMain = document.createElement('div');
feedbackMain.className = 'byky-habit-feedback-main';
feedbackBox.appendChild(feedbackMain);
var rewardBox = document.createElement('div');
rewardBox.className = 'byky-habit-reward';
rewardBox.setAttribute('role', 'status');
rewardBox.setAttribute('aria-live', 'polite');
rewardBox.hidden = true;
var rewardTop = document.createElement('div');
rewardTop.className = 'byky-reward-top';
var rewardBadges = document.createElement('div');
rewardBadges.className = 'byky-reward-badges';
var rewardChip = document.createElement('span');
rewardChip.className = 'byky-reward-chip';
var rewardTitle = document.createElement('span');
rewardTitle.className = 'byky-reward-title';
rewardBadges.appendChild(rewardChip);
rewardBadges.appendChild(rewardTitle);
var nextBtn = document.createElement('button');
nextBtn.type = 'button';
nextBtn.className = 'byky-reward-next';
nextBtn.addEventListener('click', function () {
store.nextQuote();
});
rewardTop.appendChild(rewardBadges);
rewardTop.appendChild(nextBtn);
var rewardText = document.createElement('p');
rewardText.className = 'byky-reward-text';
rewardBox.appendChild(rewardTop);
rewardBox.appendChild(rewardText);
var warnEl = document.createElement('div');
warnEl.className = 'byky-storage-warn';
warnEl.setAttribute('role', 'alert');
warnEl.hidden = true;
zone.appendChild(head);
zone.appendChild(grid);
zone.appendChild(feedbackBox);
zone.appendChild(rewardBox);
zone.appendChild(warnEl);
container.innerHTML = '';
container.appendChild(zone);
var animTimer = null;
function playFeedbackAnim(res) {
if (prefersReducedMotion()) return;
clearTimeout(animTimer);
store.HABIT_KEYS.forEach(function (k) {
itemNodes[k].classList.remove('is-pop', 'is-celebrate');
});
rewardBox.classList.remove('is-celebrate');
if (res.shouldCelebrate) {
void zone.offsetWidth;
store.HABIT_KEYS.forEach(function (k, idx) {
itemNodes[k].style.setProperty('--wave-delay', (idx * 75) + 'ms');
itemNodes[k].classList.add('is-celebrate');
});
rewardBox.classList.add('is-celebrate');
animTimer = setTimeout(function () {
store.HABIT_KEYS.forEach(function (k) { itemNodes[k].classList.remove('is-celebrate'); });
rewardBox.classList.remove('is-celebrate');
}, 900);
} else if (res.turningOn && res.toggledHabit && itemNodes[res.toggledHabit]) {
var target = itemNodes[res.toggledHabit];
void target.offsetWidth;
target.classList.add('is-pop');
animTimer = setTimeout(function () { target.classList.remove('is-pop'); }, 280);
}
}
function render() {
var st = store.getTodayState();
var ui = st.ui;
titleEl.textContent = ui.sectionTitle || '每日好习惯';
recordLabel.textContent = ui.historyEntry || '我的记录';
zone.classList.toggle('is-full', st.isFull);
store.HABIT_META.forEach(function (meta) {
var btn = itemNodes[meta.key];
var on = Boolean(st.habits[meta.key]);
btn.setAttribute('aria-pressed', String(on));
btn.setAttribute('aria-label', meta.title + '：' + meta.desc + '，' + (on ? '已点亮' : '未点亮'));
});
countEl.textContent = st.progressLabel;
if (st.rewardVisible) {
feedbackBox.hidden = true;
rewardBox.hidden = false;
rewardChip.textContent = '今日满格';
rewardTitle.textContent = st.rewardTitle || '今日小惊喜';
rewardText.textContent = st.rewardText || '';
nextBtn.textContent = ui.nextQuote || '换一句';
nextBtn.hidden = !st.canSwitchQuote;
} else {
rewardBox.hidden = true;
feedbackBox.hidden = false;
feedbackMain.textContent = st.feedbackText || '';
}
if (st.storageWarning) {
warnEl.hidden = false;
warnEl.textContent = st.storageWarning;
} else {
warnEl.hidden = true;
warnEl.textContent = '';
}
}
render();
var unsub = store.subscribe(function () {
render();
});
return {
render: render,
destroy: function () {
clearTimeout(animTimer);
if (unsub) unsub();
}
};
}
var modalState = {
initialized: false,
isOpen: false,
store: null,
viewYear: 2026,
viewMonth: 12,
selectedDateKey: '',
userBrowsedHistoryMonth: false,
confirmingClear: false,
clearFeedback: null,
lastFocus: null,
unsubStore: null,
dom: {}
};
function ensureModalDOM() {
if (modalState.initialized) return;
modalState.initialized = true;
var backdrop = document.createElement('div');
backdrop.className = 'byky-history-backdrop';
backdrop.hidden = true;
backdrop.id = 'bykyHistoryBackdrop';
var sheet = document.createElement('section');
sheet.className = 'byky-history-sheet';
sheet.setAttribute('role', 'dialog');
sheet.setAttribute('aria-modal', 'true');
sheet.setAttribute('aria-labelledby', 'bykyHistoryTitle');
var head = document.createElement('div');
head.className = 'byky-history-head';
var titleWrap = document.createElement('div');
titleWrap.className = 'byky-history-title-wrap';
var titleLine = document.createElement('div');
titleLine.className = 'byky-history-title-line';
var h2 = document.createElement('h2');
h2.id = 'bykyHistoryTitle';
var subtitle = document.createElement('span');
subtitle.className = 'byky-history-subtitle';
titleLine.appendChild(h2);
titleLine.appendChild(subtitle);
var intro = document.createElement('p');
intro.className = 'byky-history-intro';
titleWrap.appendChild(titleLine);
titleWrap.appendChild(intro);
var closeBtn = document.createElement('button');
closeBtn.type = 'button';
closeBtn.className = 'byky-history-close';
closeBtn.innerHTML = CLOSE_SVG;
closeBtn.addEventListener('click', closeHistoryModal);
head.appendChild(titleWrap);
head.appendChild(closeBtn);
var banner = document.createElement('div');
banner.className = 'byky-history-banner';
banner.hidden = true;
var calBox = document.createElement('div');
calBox.className = 'byky-cal-box';
var calNav = document.createElement('div');
calNav.className = 'byky-cal-nav';
var prevBtn = document.createElement('button');
prevBtn.type = 'button';
prevBtn.className = 'byky-cal-navbtn';
var monthLabel = document.createElement('span');
monthLabel.className = 'byky-cal-month';
var nextBtn = document.createElement('button');
nextBtn.type = 'button';
nextBtn.className = 'byky-cal-navbtn';
calNav.appendChild(prevBtn);
calNav.appendChild(monthLabel);
calNav.appendChild(nextBtn);
var weekdays = document.createElement('div');
weekdays.className = 'byky-cal-weekdays';
['一', '二', '三', '四', '五', '六', '日'].forEach(function (w) {
var s = document.createElement('span');
s.textContent = w;
weekdays.appendChild(s);
});
var grid = document.createElement('div');
grid.className = 'byky-cal-grid';
var legend = document.createElement('div');
legend.className = 'byky-cal-legend';
calBox.appendChild(calNav);
calBox.appendChild(weekdays);
calBox.appendChild(grid);
calBox.appendChild(legend);
var detail = document.createElement('div');
detail.className = 'byky-day-detail';
var manage = document.createElement('details');
manage.className = 'byky-manage-panel';
var manageSummary = document.createElement('summary');
var manageSummaryText = document.createElement('span');
manageSummary.appendChild(manageSummaryText);
manageSummary.insertAdjacentHTML('beforeend', CHEV_SVG);
var manageBody = document.createElement('div');
manageBody.className = 'byky-manage-body';
var privacyP = document.createElement('p');
privacyP.className = 'byky-privacy-text';
var clearTrigger = document.createElement('button');
clearTrigger.type = 'button';
clearTrigger.className = 'byky-clear-trigger';
var clearConfirmBox = document.createElement('div');
clearConfirmBox.className = 'byky-clear-confirm';
clearConfirmBox.hidden = true;
var clearConfirmP = document.createElement('p');
var clearActions = document.createElement('div');
clearActions.className = 'byky-clear-actions';
var cancelClearBtn = document.createElement('button');
cancelClearBtn.type = 'button';
cancelClearBtn.className = 'byky-btn-cancel';
var confirmClearBtn = document.createElement('button');
confirmClearBtn.type = 'button';
confirmClearBtn.className = 'byky-btn-danger';
clearActions.appendChild(cancelClearBtn);
clearActions.appendChild(confirmClearBtn);
clearConfirmBox.appendChild(clearConfirmP);
clearConfirmBox.appendChild(clearActions);
var clearMsg = document.createElement('div');
clearMsg.className = 'byky-clear-msg';
clearMsg.setAttribute('role', 'status');
clearMsg.hidden = true;
manageBody.appendChild(privacyP);
manageBody.appendChild(clearTrigger);
manageBody.appendChild(clearConfirmBox);
manageBody.appendChild(clearMsg);
manage.appendChild(manageSummary);
manage.appendChild(manageBody);
sheet.appendChild(head);
sheet.appendChild(banner);
sheet.appendChild(calBox);
sheet.appendChild(detail);
sheet.appendChild(manage);
backdrop.appendChild(sheet);
document.body.appendChild(backdrop);
backdrop.addEventListener('click', function (e) {
if (e.target === backdrop) closeHistoryModal();
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape' && modalState.isOpen) closeHistoryModal();
});
prevBtn.addEventListener('click', function () {
if (prevBtn.disabled) return;
modalState.viewMonth -= 1;
if (modalState.viewMonth < 1) { modalState.viewMonth = 12; modalState.viewYear -= 1; }
modalState.userBrowsedHistoryMonth = true;
renderHistoryModal();
});
nextBtn.addEventListener('click', function () {
if (nextBtn.disabled) return;
modalState.viewMonth += 1;
if (modalState.viewMonth > 12) { modalState.viewMonth = 1; modalState.viewYear += 1; }
var curMonth = modalState.store.getHistoryOverview().currentMonth;
var viewing = modalState.viewYear + '-' + (modalState.viewMonth < 10 ? '0' + modalState.viewMonth : modalState.viewMonth);
modalState.userBrowsedHistoryMonth = viewing < curMonth;
renderHistoryModal();
});
clearTrigger.addEventListener('click', function () {
modalState.confirmingClear = true;
modalState.clearFeedback = null;
renderHistoryModal();
});
cancelClearBtn.addEventListener('click', function () {
modalState.confirmingClear = false;
renderHistoryModal();
});
confirmClearBtn.addEventListener('click', function () {
if (!modalState.store) return;
var res = modalState.store.clearAll();
modalState.confirmingClear = false;
modalState.clearFeedback = res;
renderHistoryModal();
});
modalState.dom = {
backdrop: backdrop,
sheet: sheet,
h2: h2,
subtitle: subtitle,
intro: intro,
closeBtn: closeBtn,
banner: banner,
prevBtn: prevBtn,
nextBtn: nextBtn,
monthLabel: monthLabel,
grid: grid,
legend: legend,
detail: detail,
manage: manage,
manageSummaryText: manageSummaryText,
privacyP: privacyP,
clearTrigger: clearTrigger,
clearConfirmBox: clearConfirmBox,
clearConfirmP: clearConfirmP,
cancelClearBtn: cancelClearBtn,
confirmClearBtn: confirmClearBtn,
clearMsg: clearMsg
};
}
function renderHistoryModal() {
if (!modalState.isOpen || !modalState.store) return;
var store = modalState.store;
var todayState = store.getTodayState();
var ui = todayState.ui;
var overview = store.getHistoryOverview();
var cal = store.getCalendarMonth(modalState.viewYear, modalState.viewMonth);
var d = modalState.dom;
d.h2.textContent = ui.historyTitle || '我的好习惯';
d.subtitle.textContent = ui.historySubtitle || '岁时印记册';
d.intro.textContent = ui.historyIntro || '每一枚印记，都是认真生活的小小纪念。';
d.closeBtn.setAttribute('aria-label', ui.close || '关闭');
if (overview.emptyBanner) {
d.banner.hidden = false;
d.banner.textContent = overview.emptyBanner;
} else {
d.banner.hidden = true;
}
d.prevBtn.textContent = '‹ ' + (ui.previousMonth || '上个月');
d.nextBtn.textContent = (ui.nextMonth || '下个月') + ' ›';
d.prevBtn.disabled = !cal.canGoPrev;
d.nextBtn.disabled = !cal.canGoNext;
d.monthLabel.textContent = cal.title;
d.grid.innerHTML = '';
cal.cells.forEach(function (cell) {
if (cell.empty) {
var emptyEl = document.createElement('div');
emptyEl.className = 'byky-cal-cell is-empty';
emptyEl.setAttribute('aria-hidden', 'true');
d.grid.appendChild(emptyEl);
return;
}
var btn = document.createElement('button');
btn.type = 'button';
btn.className = 'byky-cal-cell';
if (cell.isToday) btn.classList.add('is-today');
if (cell.isFuture) {
btn.classList.add('is-future');
btn.disabled = true;
}
if (cell.dateKey === modalState.selectedDateKey) {
btn.classList.add('is-selected');
}
btn.setAttribute('data-date-key', cell.dateKey);
btn.setAttribute('aria-label',
cell.dateKey + (cell.isToday ? ' ' + (ui.todayLabel || '今天') : '') +
(cell.isFuture ? ' 未来日期不可操作' : ' 已点亮' + cell.completedCount + '项')
);
var num = document.createElement('span');
num.className = 'byky-cal-daynum';
num.textContent = String(cell.day);
btn.appendChild(num);
var stampWrap = document.createElement('span');
stampWrap.className = 'byky-cal-stamp';
stampWrap.setAttribute('aria-hidden', 'true');
if (cell.markType === 'partial') {
var dot = document.createElement('i');
dot.className = 'byky-stamp-partial';
stampWrap.appendChild(dot);
} else if (cell.markType === 'full') {
var dia = document.createElement('i');
dia.className = 'byky-stamp-full';
stampWrap.appendChild(dia);
}
btn.appendChild(stampWrap);
if (!cell.isFuture) {
btn.addEventListener('click', function () {
modalState.selectedDateKey = cell.dateKey;
renderHistoryModal();
});
}
d.grid.appendChild(btn);
});
d.legend.innerHTML = '';
var lg1 = document.createElement('span');
lg1.className = 'byky-legend-item';
lg1.innerHTML = '<i class="byky-stamp-partial" aria-hidden="true"></i>';
lg1.appendChild(document.createTextNode(ui.partialLegend || '部分点亮'));
var lg2 = document.createElement('span');
lg2.className = 'byky-legend-item';
lg2.innerHTML = '<i class="byky-stamp-full" aria-hidden="true"></i>';
lg2.appendChild(document.createTextNode(ui.fullLegend || '全部点亮'));
var lg3 = document.createElement('span');
lg3.className = 'byky-legend-item';
lg3.innerHTML = '<i class="byky-legend-today" aria-hidden="true"></i>';
lg3.appendChild(document.createTextNode(ui.todayLabel || '今天'));
d.legend.appendChild(lg1);
d.legend.appendChild(lg2);
d.legend.appendChild(lg3);
var summary = store.getDateSummary(modalState.selectedDateKey || overview.todayKey);
d.detail.innerHTML = '';
var detHead = document.createElement('div');
detHead.className = 'byky-day-detail-head';
var detDate = document.createElement('span');
detDate.className = 'byky-day-detail-date';
detDate.textContent = summary.dateFullLabel;
var detTags = document.createElement('div');
detTags.className = 'byky-day-detail-tags';
if (summary.termName) {
var termTag = document.createElement('span');
termTag.className = 'byky-day-tag';
termTag.textContent = summary.termName;
detTags.appendChild(termTag);
}
if (summary.isToday) {
var todayTag = document.createElement('span');
todayTag.className = 'byky-day-tag is-gold';
todayTag.textContent = ui.todayLabel || '今天';
detTags.appendChild(todayTag);
}
detHead.appendChild(detDate);
detHead.appendChild(detTags);
d.detail.appendChild(detHead);
var habitRow = document.createElement('div');
habitRow.className = 'byky-day-habits' + (summary.completedCount === 4 ? ' is-day-full' : '');
summary.habitMeta.forEach(function (meta) {
var done = Boolean(summary.habits[meta.key]);
var chip = document.createElement('div');
chip.className = 'byky-day-habit-chip' + (done ? ' is-done' : '');
var miniSeal = document.createElement('span');
miniSeal.className = 'byky-day-habit-seal';
miniSeal.appendChild(createHabitImgNode(meta.key, meta.title, 'byky-day-habit-img', 24, modalState.assetBase));
if (done) {
var miniMark = document.createElement('span');
miniMark.className = 'byky-day-habit-mark';
miniMark.setAttribute('aria-hidden', 'true');
miniMark.innerHTML = CHECK_SVG;
miniSeal.appendChild(miniMark);
}
chip.appendChild(miniSeal);
var main = document.createElement('span');
main.className = 'byky-day-habit-name';
main.textContent = meta.title;
var sm = document.createElement('small');
sm.textContent = done ? '已点亮' : '未记录';
chip.appendChild(main);
chip.appendChild(sm);
habitRow.appendChild(chip);
});
d.detail.appendChild(habitRow);
var noteBox = document.createElement('div');
noteBox.className = 'byky-day-note' + (summary.detailType === 'full-quote' ? ' is-quote' : '');
if (summary.detailType === 'full-quote' && summary.rewardTitle) {
var noteTitle = document.createElement('div');
noteTitle.className = 'byky-day-note-title';
noteTitle.textContent = summary.rewardTitle;
noteBox.appendChild(noteTitle);
}
var noteBody = document.createElement('div');
noteBody.textContent = summary.message;
noteBox.appendChild(noteBody);
d.detail.appendChild(noteBox);
d.manageSummaryText.textContent = ui.manageEntry || '管理记录';
d.privacyP.textContent = ui.privacy || '好习惯记录仅保存在当前设备，不上传服务器，不与预约或健康测评信息关联。';
d.clearTrigger.textContent = ui.clearEntry || '清除全部记录';
d.clearTrigger.hidden = modalState.confirmingClear;
d.clearConfirmBox.hidden = !modalState.confirmingClear;
d.clearConfirmP.textContent = ui.clearConfirm || '确定清除本设备上的全部好习惯记录吗？清除后无法恢复。';
d.cancelClearBtn.textContent = ui.cancel || '取消';
d.confirmClearBtn.textContent = ui.clearConfirmButton || '确认清除';
if (modalState.clearFeedback) {
d.clearMsg.hidden = false;
d.clearMsg.textContent = modalState.clearFeedback.message || '';
d.clearMsg.classList.toggle('is-error', !modalState.clearFeedback.ok);
} else {
d.clearMsg.hidden = true;
d.clearMsg.textContent = '';
}
}
function openHistoryModal(options) {
ensureModalDOM();
var opts = options || {};
var store = opts.store || root.BykyHabitStore;
if (!store) return;
modalState.store = store;
modalState.assetBase = opts.assetBase || modalState.assetBase || '';
modalState.lastFocus = document.activeElement;
modalState.confirmingClear = false;
modalState.clearFeedback = null;
modalState.userBrowsedHistoryMonth = false;
var todayKey = store.getHistoryOverview().todayKey;
var parts = todayKey.split('-');
modalState.viewYear = parseInt(parts[0], 10);
modalState.viewMonth = parseInt(parts[1], 10);
modalState.selectedDateKey = todayKey;
if (modalState.unsubStore) modalState.unsubStore();
modalState.unsubStore = store.subscribe(function (ev) {
if (!modalState.isOpen) return;
if (ev && ev.type === 'dayChange') {
if (!modalState.userBrowsedHistoryMonth) {
var newToday = store.getHistoryOverview().todayKey;
var p = newToday.split('-');
modalState.viewYear = parseInt(p[0], 10);
modalState.viewMonth = parseInt(p[1], 10);
modalState.selectedDateKey = newToday;
}
}
renderHistoryModal();
});
modalState.isOpen = true;
modalState.dom.backdrop.hidden = false;
document.body.style.overflow = 'hidden';
renderHistoryModal();
modalState.dom.closeBtn.focus();
}
function closeHistoryModal() {
if (!modalState.isOpen) return;
modalState.isOpen = false;
modalState.confirmingClear = false;
modalState.dom.backdrop.hidden = true;
document.body.style.overflow = '';
if (modalState.unsubStore) {
modalState.unsubStore();
modalState.unsubStore = null;
}
if (modalState.lastFocus && typeof modalState.lastFocus.focus === 'function') {
modalState.lastFocus.focus();
}
}
root.BykyHabitUI = {
mountSongFrame: mountSongFrame,
mountHabitWidget: mountHabitWidget,
openHistoryModal: openHistoryModal,
closeHistoryModal: closeHistoryModal
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
;
/* user-service.js */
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
