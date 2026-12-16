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
