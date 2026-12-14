/**
 * 百医可依 · 「找机构」V2.0 统一机构检索与状态适配服务 (institution-directory-service.js)
 * ------------------------------------------------------------------
 * 设计原则：
 * 1. 严禁通过机构名称模糊猜测医疗/非医疗属性，统一使用 domain / category 显式字段。
 * 2. 医疗体系 (medicalSystem) 与机构类型 (institutionType) 严格分离，独立筛选。
 * 3. 区分定位城市与手动选择城市：用户手动选城后，页面重进不擅自切回定位城市。
 * 4. 仅在定位已授权且具备真实经纬度时计算与展示距离及启用距离排序/距离筛选；绝不伪造距离。
 * 5. 完整处理 7 类医疗预约状态与非医疗项目预约状态；预约确认前重新校验实时余号。
 * 6. 正式接口钩子支持 Promise 异步与请求序号 (seq) 防竞态，异常显式区分网络失败与真实空结果。
 */
(function (global) {
  'use strict';

  var CITY_STORAGE_KEY = 'byky_selected_city_v1';
  var CITY_SOURCE_KEY = 'byky_city_source_v1';
  var FINDER_STATE_KEY = 'byky_institutions_finder_state_v2';
  var SLOT_OVERRIDE_KEY = 'byky_mock_slot_overrides_v2';

  var SHANYUAN_LOGO = '../../assets/images/institutions/shanyuan-logo.webp';
  var SHANYUAN_DOC_AVATAR = '../../assets/images/doctors/shanyuan-doctor.webp';

  var RENHE_LOGO = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" rx="10" fill="#F3ECD9"/><text x="30" y="38" text-anchor="middle" font-size="24" font-family="serif" fill="#7A643C">仁</text></svg>'
  );
  var XINGLIN_LOGO = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" rx="10" fill="#E0F2F6"/><text x="30" y="38" text-anchor="middle" font-size="24" font-family="serif" fill="#266A7A">杏</text></svg>'
  );
  var CLINIC_PLACEHOLDER_LOGO = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="12" fill="#E8F4F6"/><path d="M18 46h28M21 46V24a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v22M28 31h8M32 27v8M28 46v-7h8v7" stroke="#266A7A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
  var WELLNESS_PLACEHOLDER_LOGO = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="12" fill="#F6F0E1"/><path d="M32 17c-6.5 6.8-10 13-10 18.8A10 10 0 0 0 42 35.8C42 30 38.5 23.8 32 17Z" stroke="#7A643C" stroke-width="2" stroke-linejoin="round"/><path d="M32 28v13M28 35l4-3 4 3" stroke="#7A643C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );

  /* 按省份归类的城市目录（整合实际数据适配城市及民族医专题覆盖城市） */
  var PROVINCE_CITIES = [
    {
      province: '四川省',
      cities: [
        { name: '成都', pinyin: 'chengdu cd', districts: ['武侯区', '青羊区', '金牛区', '锦江区', '高新区'] },
        { name: '绵阳', pinyin: 'mianyang my', districts: ['涪城区', '游仙区'] }
      ]
    },
    {
      province: '直辖市',
      cities: [
        { name: '重庆', pinyin: 'chongqing cq', districts: ['渝中区', '江北区', '南岸区'] },
        { name: '北京', pinyin: 'beijing bj', districts: [] },
        { name: '上海', pinyin: 'shanghai sh', districts: [] }
      ]
    },
    {
      province: '青海省',
      cities: [
        { name: '海北州', pinyin: 'haibeizhou hbz haiyan', districts: ['海晏县'] }
      ]
    },
    {
      province: '西藏自治区',
      cities: [
        { name: '拉萨', pinyin: 'lasa ls', districts: ['城关区'] }
      ]
    },
    {
      province: '内蒙古自治区',
      cities: [
        { name: '呼和浩特', pinyin: 'huhehaote hhht', districts: ['新城区', '回民区', '赛罕区'] }
      ]
    },
    {
      province: '云南省',
      cities: [
        { name: '昆明', pinyin: 'kunming km', districts: ['五华区', '盘龙区'] },
        { name: '西双版纳', pinyin: 'xishuangbanna xsbn', districts: [] }
      ]
    },
    {
      province: '贵州省',
      cities: [
        { name: '贵阳', pinyin: 'guiyang gy', districts: [] }
      ]
    },
    {
      province: '广西壮族自治区',
      cities: [
        { name: '南宁', pinyin: 'nanning nn', districts: [] }
      ]
    },
    {
      province: '新疆维吾尔自治区',
      cities: [
        { name: '乌鲁木齐', pinyin: 'wulumuqi wlmq', districts: [] }
      ]
    },
    {
      province: '宁夏回族自治区',
      cities: [
        { name: '银川', pinyin: 'yinchuan yc', districts: [] }
      ]
    }
  ];

  var ALL_CITY_NAMES = [];
  var CITY_META_MAP = Object.create(null);
  PROVINCE_CITIES.forEach(function (group) {
    group.cities.forEach(function (c) {
      ALL_CITY_NAMES.push(c.name);
      CITY_META_MAP[c.name] = Object.assign({}, c, { province: group.province });
    });
  });

  /* 医疗体系筛选选项（独立字段：medicalSystem） */
  var MEDICAL_SYSTEMS = [
    { id: 'all', label: '不限' },
    { id: '中医', label: '中医' },
    { id: '中西医结合', label: '中西医结合' },
    { id: '藏医', label: '藏医' },
    { id: '蒙医', label: '蒙医' },
    { id: '苗医', label: '苗医' },
    { id: '壮医', label: '壮医' },
    { id: '维吾尔医', label: '维医', aliases: ['维医', '维吾尔医', 'uyghur'] },
    { id: '傣医', label: '傣医' },
    { id: '瑶医', label: '瑶医' },
    { id: '回医', label: '回医' },
    { id: '朝医', label: '朝医' },
    { id: '羌医', label: '羌医' },
    { id: '彝医', label: '彝医' }
  ];

  /* 机构类型筛选选项（独立字段：institutionType，严禁与医疗体系混用） */
  var INSTITUTION_TYPES = [
    { id: 'all', label: '不限' },
    { id: '诊所', label: '诊所' },
    { id: '门诊部', label: '门诊部' },
    { id: '医院', label: '医院' },
    { id: '卫生院', label: '卫生院' }
  ];

  var TIME_RANGES = [
    { id: 'all', label: '不限时间' },
    { id: 'today', label: '今日可约' },
    { id: 'tomorrow', label: '明日可约' },
    { id: 'weekend', label: '周末可约' }
  ];

  var DISTANCE_OPTIONS = [
    { id: 0, label: '不限' },
    { id: 3, label: '3公里内' },
    { id: 5, label: '5公里内' },
    { id: 10, label: '10公里内' }
  ];

  function getAdapter() {
    return global.BYKYDataAdapter || null;
  }

  function getEthnicStore() {
    return global.BYKY_ETHNIC_MEDICINE || null;
  }

  function safeSessionGet(k) {
    try {
      return global.sessionStorage ? global.sessionStorage.getItem(k) : null;
    } catch (e) {
      return null;
    }
  }

  function safeSessionSet(k, v) {
    try {
      if (global.sessionStorage) global.sessionStorage.setItem(k, String(v));
    } catch (e) {}
  }

  function getLocationState() {
    var adapter = getAdapter();
    if (adapter && typeof adapter.getLocationState === 'function') {
      return adapter.getLocationState();
    }
    return { status: 'idle', coords: null, isDemoCoords: false, updatedAt: 0 };
  }

  function getDetectedCity() {
    var loc = getLocationState();
    if (!loc || loc.status !== 'granted') return null;
    return loc.detectedCity || '成都';
  }

  function getCitySource() {
    var s = safeSessionGet(CITY_SOURCE_KEY);
    return s === 'manual' ? 'manual' : 'auto';
  }

  function getInitialCity(urlCity) {
    if (urlCity && CITY_META_MAP[urlCity]) {
      safeSessionSet(CITY_STORAGE_KEY, urlCity);
      safeSessionSet(CITY_SOURCE_KEY, 'manual');
      return { city: urlCity, source: 'manual' };
    }
    var saved = safeSessionGet(CITY_STORAGE_KEY);
    if (saved && CITY_META_MAP[saved]) {
      return { city: saved, source: getCitySource() };
    }
    var detected = getDetectedCity();
    if (detected && CITY_META_MAP[detected]) {
      return { city: detected, source: 'detected' };
    }
    return { city: '成都', source: 'default' };
  }

  function setManualCity(cityName) {
    var valid = CITY_META_MAP[cityName] ? cityName : '成都';
    safeSessionSet(CITY_STORAGE_KEY, valid);
    safeSessionSet(CITY_SOURCE_KEY, 'manual');
    var adapter = getAdapter();
    if (adapter && typeof adapter.setSelectedCity === 'function') {
      adapter.setSelectedCity(valid);
    }
    return valid;
  }

  function grantDemoLocation(cityName) {
    var adapter = getAdapter();
    var target = CITY_META_MAP[cityName] ? cityName : '成都';
    if (adapter && typeof adapter.grantMockLocation === 'function') {
      adapter.grantMockLocation(target);
    }
    return getLocationState();
  }

  function denyLocation() {
    var adapter = getAdapter();
    if (adapter && typeof adapter.denyLocation === 'function') {
      adapter.denyLocation();
    }
    return getLocationState();
  }

  function getCityDistricts(cityName) {
    var adapter = getAdapter();
    if (adapter && typeof adapter.getCityDistricts === 'function') {
      var list = adapter.getCityDistricts(cityName);
      if (Array.isArray(list) && list.length > 1) {
        return ['全城'].concat(list.slice(1));
      }
    }
    var meta = CITY_META_MAP[cityName];
    if (meta && Array.isArray(meta.districts) && meta.districts.length) {
      return ['全城'].concat(meta.districts);
    }
    return ['全城'];
  }

  function normalizeSystemParam(raw) {
    if (!raw) return 'all';
    var q = String(raw).trim();
    if (!q || q === 'all' || q === '不限') return 'all';
    var es = getEthnicStore();
    if (es && typeof es.findCategory === 'function') {
      var cat = es.findCategory(q);
      if (cat) return cat.categoryName;
    }
    for (var i = 0; i < MEDICAL_SYSTEMS.length; i++) {
      var s = MEDICAL_SYSTEMS[i];
      if (s.id === q || s.label === q) return s.id;
      if (Array.isArray(s.aliases) && s.aliases.indexOf(q) !== -1) return s.id;
    }
    return q;
  }

  function getSystemDisplayLabel(systemId) {
    if (!systemId || systemId === 'all') return '医疗体系';
    for (var i = 0; i < MEDICAL_SYSTEMS.length; i++) {
      if (MEDICAL_SYSTEMS[i].id === systemId) return MEDICAL_SYSTEMS[i].label;
    }
    return systemId;
  }

  function getWellnessCategories() {
    var adapter = getAdapter();
    if (adapter && typeof adapter.getWellnessCatalog === 'function') {
      var tree = adapter.getWellnessCatalog();
      if (Array.isArray(tree) && tree.length) {
        return tree.map(function (c) {
          return {
            id: c.id,
            name: c.id === 'all' ? '不限' : c.name,
            synonyms: Array.isArray(c.synonyms) ? c.synonyms : []
          };
        });
      }
    }
    return [{ id: 'all', name: '不限', synonyms: [] }];
  }

  function getWellnessCategoryLabel(catId) {
    if (!catId || catId === 'all') return '服务类别';
    var list = getWellnessCategories();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === catId) return list[i].name;
    }
    return catId;
  }

  function calcDistanceKm(lat1, lng1, lat2, lng2) {
    if (typeof lat1 !== 'number' || typeof lng1 !== 'number' || typeof lat2 !== 'number' || typeof lng2 !== 'number') {
      return null;
    }
    if (!isFinite(lat1) || !isFinite(lng1) || !isFinite(lat2) || !isFinite(lng2)) return null;
    var toRad = function (d) { return d * Math.PI / 180; };
    var R = 6371;
    var dLat = toRad(lat2 - lat1);
    var dLng = toRad(lng2 - lng1);
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  }

  function formatDistanceText(km) {
    if (typeof km !== 'number' || !isFinite(km)) return '';
    if (km < 1) return Math.max(100, Math.round(km * 1000 / 50) * 50) + 'm';
    return km.toFixed(1) + 'km';
  }

  /* ================================================================
   * 一、静态机构元数据表（真实整合工程中已存在机构、门店与医生/项目关系）
   * - 严禁凭机构名称字符串推测医疗/非医疗分类，使用显式 domain 字段
   * - 仅使用本地工程中已有的真实授权图片资源，缺失时使用合法 Logo/品牌占位图
   * ================================================================ */
  var BASE_MEDICAL_INSTITUTIONS = [
    {
      institutionId: 'inst-shanyuan',
      domain: 'medical',
      name: '金牛善元中医诊所',
      shortName: '善元中医',
      city: '成都',
      district: '金牛区',
      address: '成都市金牛区抚琴西路 118 号',
      lat: 30.6782,
      lng: 104.0415,
      medicalSystem: '中医',
      institutionType: '诊所',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '09:00', end: '18:00' }] },
      publicPhone: '028-8765-2108',
      departments: ['中医科'],
      clinicalDirections: ['脾胃消化', '慢性胃炎', '脂肪肝'],
      coverPhotoUrl: '../../assets/images/institutions/clinic-01.webp',
      logoUrl: SHANYUAN_LOGO,
      isPrototypeData: true
    },
    {
      institutionId: 'inst-renhe-qy',
      domain: 'medical',
      name: '青羊仁和中医门诊部',
      shortName: '青羊仁和',
      city: '成都',
      district: '青羊区',
      address: '成都市青羊区青羊上街 68 号',
      lat: 30.6621,
      lng: 104.0428,
      medicalSystem: '中医',
      institutionType: '门诊部',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '08:30', end: '12:00' }, { start: '14:00', end: '18:30' }] },
      publicPhone: '028-8624-3190',
      departments: ['中医内科', '针灸科'],
      clinicalDirections: ['脾胃消化', '心脑血管', '妇科疾病', '失眠与睡眠障碍'],
      coverPhotoUrl: '../../assets/images/institutions/clinic-02.webp',
      logoUrl: RENHE_LOGO,
      isPrototypeData: true
    },
    {
      institutionId: 'inst-xinglin-jj',
      domain: 'medical',
      name: '锦江杏林中医诊所',
      shortName: '杏林中医',
      city: '成都',
      district: '锦江区',
      address: '成都市锦江区水碾河路 39 号',
      lat: 30.6512,
      lng: 104.0985,
      medicalSystem: '中医',
      institutionType: '诊所',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '09:00', end: '19:30' }] },
      publicPhone: '028-8443-6512',
      departments: ['中医科'],
      clinicalDirections: ['骨关节疾病', '颈椎病', '腰肌劳损'],
      coverPhotoUrl: '../../assets/images/institutions/clinic-03.webp',
      logoUrl: XINGLIN_LOGO,
      isPrototypeData: true
    },
    {
      institutionId: 'inst-herun-wh',
      domain: 'medical',
      name: '武侯和润中医门诊部',
      shortName: '武侯和润',
      city: '成都',
      district: '武侯区',
      address: '成都市武侯区武侯祠大街 19 号',
      lat: 30.6462,
      lng: 104.0510,
      medicalSystem: '中医',
      institutionType: '门诊部',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '09:00', end: '18:00' }] },
      publicPhone: '028-8552-3319',
      departments: ['中医内科'],
      clinicalDirections: ['呼吸疾病', '慢性支气管炎', '过敏性鼻炎'],
      coverPhotoUrl: '',
      logoUrl: CLINIC_PLACEHOLDER_LOGO,
      isPrototypeData: true
    },
    {
      institutionId: 'inst-jinyitang-gx',
      domain: 'medical',
      name: '高新锦医堂中医诊所',
      shortName: '高新锦医堂',
      city: '成都',
      district: '高新区',
      address: '成都市高新区天府二街 138 号',
      lat: 30.5535,
      lng: 104.0630,
      medicalSystem: '中西医结合',
      institutionType: '诊所',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '09:00', end: '18:30' }] },
      publicPhone: '028-8519-4022',
      departments: ['中西医结合科'],
      clinicalDirections: ['内分泌与代谢', '2型糖尿病', '高尿酸与痛风'],
      coverPhotoUrl: '',
      logoUrl: CLINIC_PLACEHOLDER_LOGO,
      isPrototypeData: true
    },
    {
      institutionId: 'inst-renhe-wh',
      domain: 'medical',
      name: '武侯仁和中医门诊部',
      shortName: '武侯仁和',
      city: '成都',
      district: '武侯区',
      address: '成都市武侯区一环路南三段 42 号',
      lat: 30.6378,
      lng: 104.0632,
      medicalSystem: '中医',
      institutionType: '门诊部',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '08:30', end: '18:00' }] },
      publicPhone: '028-8543-9021',
      departments: ['中医科'],
      clinicalDirections: ['胃部不适与消化不良', '体质辨识与调理'],
      coverPhotoUrl: '',
      logoUrl: RENHE_LOGO,
      isPrototypeData: true
    },
    {
      institutionId: 'proto-ethnic-cd-tibetan-01',
      domain: 'medical',
      name: '成都雪域藏医诊所',
      shortName: '雪域藏医',
      city: '成都',
      district: '武侯区',
      address: '成都市武侯区洗面桥横街 18 号',
      lat: 30.6401,
      lng: 104.0558,
      medicalSystem: '藏医',
      institutionType: '诊所',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '09:00', end: '18:00' }] },
      publicPhone: '028-8558-1208',
      departments: ['藏医内科', '藏医外治'],
      clinicalDirections: ['藏医内科', '藏医外治'],
      coverPhotoUrl: '../../assets/images/institutions/clinic-02.webp',
      logoUrl: CLINIC_PLACEHOLDER_LOGO,
      staticDoctors: [
        { id: 'doc-eth-cd-1', name: '扎西顿珠', title: '藏医师', avatarUrl: SHANYUAN_DOC_AVATAR }
      ],
      staticSlotSummary: {
        todayDutyCount: 2,
        todayBookable: true,
        futureBookable: true,
        weekendBookable: false,
        nearestLabel: '今日 14:30 起可约',
        sortMinutes: 870
      },
      isPrototypeData: true
    },
    {
      institutionId: 'inst-ganzihe',
      domain: 'medical',
      name: '海晏县甘子河卫生院',
      shortName: '甘子河卫生院',
      city: '海北州',
      district: '海晏县',
      address: '青海省海北藏族自治州海晏县甘子河乡',
      lat: null,
      lng: null,
      medicalSystem: '藏医',
      institutionType: '卫生院',
      verified: true,
      onlineBookingEnabled: null,
      scheduleLoadState: 'api_disconnected',
      businessHours: null,
      publicPhone: '',
      departments: ['藏医科'],
      clinicalDirections: ['藏医诊疗'],
      coverPhotoUrl: '../../assets/images/institutions/ganzihe-health-center.webp',
      coverPhotoPosition: '53% 75%',
      logoUrl: CLINIC_PLACEHOLDER_LOGO,
      staticDoctors: [],
      staticSlotSummary: null,
      isVerifiedReal: true,
      isPrototypeData: false
    },
    {
      institutionId: 'proto-ethnic-ls-tibetan-01',
      domain: 'medical',
      name: '拉萨林廓藏医门诊部',
      shortName: '林廓藏医',
      city: '拉萨',
      district: '城关区',
      address: '拉萨市城关区宇拓路 26 号',
      lat: null,
      lng: null,
      medicalSystem: '藏医',
      institutionType: '门诊部',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '09:30', end: '18:30' }] },
      publicPhone: '',
      departments: ['藏医内科', '药浴调理'],
      clinicalDirections: ['藏医内科', '药浴调理'],
      coverPhotoUrl: '../../assets/images/institutions/clinic-01.webp',
      logoUrl: CLINIC_PLACEHOLDER_LOGO,
      staticDoctors: [
        { id: 'doc-ls-1', name: '索朗次仁', title: '藏医主任医师', avatarUrl: '' },
        { id: 'doc-ls-2', name: '格桑卓玛', title: '藏医主治医师', avatarUrl: '' },
        { id: 'doc-ls-3', name: '平措旺堆', title: '藏医师', avatarUrl: '' }
      ],
      staticSlotSummary: {
        todayDutyCount: 3,
        todayBookable: true,
        futureBookable: true,
        weekendBookable: false,
        nearestLabel: '今日 15:00 起可约',
        sortMinutes: 900
      },
      isPrototypeData: true
    },
    {
      institutionId: 'proto-ethnic-hhht-mongolian-01',
      domain: 'medical',
      name: '呼和浩特青城蒙医门诊部',
      shortName: '青城蒙医',
      city: '呼和浩特',
      district: '赛罕区',
      address: '呼和浩特市赛罕区昭乌达路 52 号',
      lat: null,
      lng: null,
      medicalSystem: '蒙医',
      institutionType: '门诊部',
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '08:30', end: '18:00' }] },
      publicPhone: '',
      departments: ['蒙医内科', '蒙医正骨'],
      clinicalDirections: ['蒙医内科', '蒙医正骨'],
      coverPhotoUrl: '../../assets/images/institutions/clinic-03.webp',
      logoUrl: CLINIC_PLACEHOLDER_LOGO,
      staticDoctors: [
        { id: 'doc-hhht-1', name: '巴图吉雅', title: '蒙医师', avatarUrl: '' },
        { id: 'doc-hhht-2', name: '乌云其木格', title: '蒙医师', avatarUrl: '' }
      ],
      staticSlotSummary: {
        todayDutyCount: 0,
        todayBookable: false,
        futureBookable: true,
        weekendBookable: false,
        nearestLabel: '明日 09:00 起可约',
        sortMinutes: 1980
      },
      isPrototypeData: true
    }
  ];

  var BASE_WELLNESS_STORES = [
    {
      storeId: 'ws-qinghe-wh',
      institutionId: 'wi-qinghe',
      domain: 'wellness',
      nonMedical: true,
      institutionName: '青禾养生馆',
      storeName: '武侯桐梓林店',
      name: '青禾养生馆（武侯桐梓林店）',
      city: '成都',
      district: '武侯区',
      address: '成都市武侯区桐梓林北路 26 号',
      lat: 30.6255,
      lng: 104.0672,
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '10:00', end: '22:00' }] },
      publicPhone: '028-8512-6670',
      coverPhotoUrl: '../../assets/images/wellness/tuina-relax.webp',
      logoUrl: WELLNESS_PLACEHOLDER_LOGO,
      businessScopeTags: ['中医养生保健服务（非医疗）', '保健推拿'],
      isPrototypeData: true
    },
    {
      storeId: 'ws-songfeng-qy',
      institutionId: 'wi-songfeng',
      domain: 'wellness',
      nonMedical: true,
      institutionName: '松风雅舍养生馆',
      storeName: '青羊浣花溪店',
      name: '松风雅舍养生馆（青羊浣花溪店）',
      city: '成都',
      district: '青羊区',
      address: '成都市青羊区浣花北路 14 号',
      lat: 30.6608,
      lng: 104.0320,
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '10:30', end: '21:30' }] },
      publicPhone: '028-8733-5198',
      coverPhotoUrl: '../../assets/images/wellness/moxa-warmth.webp',
      logoUrl: WELLNESS_PLACEHOLDER_LOGO,
      businessScopeTags: ['中医养生保健服务（非医疗）', '艾灸温养', '保健拔罐'],
      isPrototypeData: true
    },
    {
      storeId: 'ws-yuanqi-jj',
      institutionId: 'wi-yuanqi',
      domain: 'wellness',
      nonMedical: true,
      institutionName: '澄心堂养生会馆',
      storeName: '锦江太古里东店',
      name: '澄心堂养生会馆（锦江太古里东店）',
      city: '成都',
      district: '锦江区',
      address: '成都市锦江区东大街下东大街段 99 号',
      lat: 30.6515,
      lng: 104.0846,
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '08:00', end: '22:30' }] },
      publicPhone: '028-8661-9400',
      coverPhotoUrl: '../../assets/images/wellness/foot-soak.webp',
      logoUrl: WELLNESS_PLACEHOLDER_LOGO,
      businessScopeTags: ['足浴保健服务', '传统养生文化体验'],
      isPrototypeData: true
    },
    {
      storeId: 'ws-hefeng-jn',
      institutionId: 'wi-hefeng',
      domain: 'wellness',
      nonMedical: true,
      institutionName: '和风居保健推拿馆',
      storeName: '金牛一品天下店',
      name: '和风居保健推拿馆（金牛一品天下店）',
      city: '成都',
      district: '金牛区',
      address: '成都市金牛区一品天下大街 88 号',
      lat: 30.6920,
      lng: 104.0185,
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '10:00', end: '22:00' }] },
      publicPhone: '028-8754-8120',
      coverPhotoUrl: '../../assets/images/wellness/tuina-relax.webp',
      logoUrl: WELLNESS_PLACEHOLDER_LOGO,
      businessScopeTags: ['中医养生保健服务（非医疗）', '保健推拿', '足部保健按摩'],
      isPrototypeData: true
    },
    {
      storeId: 'ws-qinghe-gx',
      institutionId: 'wi-qinghe',
      domain: 'wellness',
      nonMedical: true,
      institutionName: '青禾养生馆',
      storeName: '高新大源店',
      name: '青禾养生馆（高新大源店）',
      city: '成都',
      district: '高新区',
      address: '成都市高新区天府三街 69 号',
      lat: 30.5468,
      lng: 104.0588,
      verified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      businessHours: { status: 'open', segments: [{ start: '11:00', end: '22:30' }] },
      publicPhone: '028-8536-7718',
      coverPhotoUrl: '../../assets/images/wellness/moxa-warmth.webp',
      logoUrl: WELLNESS_PLACEHOLDER_LOGO,
      businessScopeTags: ['中医养生保健服务（非医疗）'],
      isPrototypeData: true
    }
  ];

  /* ================================================================
   * 一（续）、V2.2 非医疗养生保健项目原型演示数据（严格标注 isPrototypeData: true）
   * - 仅绑定至原型演示养生门店，绝不未经核验绑定至真实机构
   * - 严禁编造未明确的基础服务时长；赠送服务显式标注是否计入基础时长
   * - 正式环境通过 apiHooks.fetchWellnessProjects 接入后台已审核上架项目
   * ================================================================ */
  var PROTO_WELLNESS_PROJECTS = [
    {
      projectId: 'wp-demo-01',
      institutionId: 'wi-qinghe',
      storeId: 'ws-qinghe-wh',
      projectName: '肩颈腰推拿',
      categoryIds: ['wellness_tuina'],
      categoryNames: ['推拿放松'],
      searchAliases: ['肩颈推拿', '腰背推拿', '推拿按摩', '肩颈放松'],
      durationMinutes: 60,
      durationNote: '',
      serviceContent: '肩颈与腰背传统保健推拿放松，舒缓日常伏案劳累',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 98,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '新客价',
      promoCondition: '限首次到店体验用户，预约确认前核验新客资格',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-01-1', dateKey: 'today', dateLabel: '今日', timeLabel: '14:30', remainingCount: 3, sortMinutes: 870, isToday: true, isWeekend: false },
        { slotId: 'wd-01-2', dateKey: 'today', dateLabel: '今日', timeLabel: '17:00', remainingCount: 2, sortMinutes: 1020, isToday: true, isWeekend: false },
        { slotId: 'wd-01-3', dateKey: 'weekend', dateLabel: '周六', timeLabel: '10:30', remainingCount: 4, sortMinutes: 4950, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-03',
      institutionId: 'wi-qinghe',
      storeId: 'ws-qinghe-wh',
      projectName: '全身保健推拿',
      categoryIds: ['wellness_tuina'],
      categoryNames: ['推拿放松'],
      searchAliases: ['全身推拿', '全身按摩', '热敷'],
      durationMinutes: null,
      durationNote: '单次时长以门店配置为准',
      serviceContent: '全身柔和保健推拿舒缓放松（不含任何医疗整骨或治疗手法）',
      giftService: '赠热敷20分钟',
      giftIncludedInDuration: false,
      priceYuan: 128,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-03-1', dateKey: 'today', dateLabel: '今日', timeLabel: '15:30', remainingCount: 2, sortMinutes: 930, isToday: true, isWeekend: false },
        { slotId: 'wd-03-2', dateKey: 'tomorrow', dateLabel: '明日', timeLabel: '11:00', remainingCount: 4, sortMinutes: 2100, isToday: false, isWeekend: false }
      ]
    },
    {
      projectId: 'wp-demo-06',
      institutionId: 'wi-qinghe',
      storeId: 'ws-qinghe-wh',
      projectName: '肩颈放松＋头部按摩＋草本热敷',
      categoryIds: ['wellness_tuina', 'wellness_herbal_care'],
      categoryNames: ['推拿放松', '草本温敷'],
      searchAliases: ['肩颈放松', '头部按摩', '草本热敷', '头疗'],
      durationMinutes: 60,
      durationNote: '',
      serviceContent: '肩颈舒缓放松配合头部轻柔按摩与草本热敷包温润护理',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 168,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-06-1', dateKey: 'today', dateLabel: '今日', timeLabel: '18:00', remainingCount: 2, sortMinutes: 1080, isToday: true, isWeekend: false },
        { slotId: 'wd-06-2', dateKey: 'weekend', dateLabel: '周六', timeLabel: '14:00', remainingCount: 3, sortMinutes: 5160, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-07',
      institutionId: 'wi-qinghe',
      storeId: 'ws-qinghe-wh',
      projectName: '运动后放松＋草本精油＋热敷',
      categoryIds: ['wellness_tuina', 'wellness_herbal_care'],
      categoryNames: ['推拿放松', '草本温敷'],
      searchAliases: ['运动后放松', '草本精油', '运动放松', '精油按摩'],
      durationMinutes: 40,
      durationNote: '',
      serviceContent: '针对日常锻炼后的四肢与背部肌群放松，辅以草本精油推抚与温热敷',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 108,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-07-1', dateKey: 'tomorrow', dateLabel: '明日', timeLabel: '16:00', remainingCount: 3, sortMinutes: 2400, isToday: false, isWeekend: false },
        { slotId: 'wd-07-2', dateKey: 'weekend', dateLabel: '周日', timeLabel: '15:00', remainingCount: 4, sortMinutes: 6660, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-04',
      institutionId: 'wi-songfeng',
      storeId: 'ws-songfeng-qy',
      projectName: '养生艾灸',
      categoryIds: ['wellness_moxibustion'],
      categoryNames: ['养生艾灸'],
      searchAliases: ['艾灸', '温和灸', '艾条温养'],
      durationMinutes: 60,
      durationNote: '',
      serviceContent: '温和悬灸与背部保暖敷理，带来舒缓温润的日常养生体验',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 118,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-04-1', dateKey: 'today', dateLabel: '今日', timeLabel: '15:00', remainingCount: 2, sortMinutes: 900, isToday: true, isWeekend: false },
        { slotId: 'wd-04-2', dateKey: 'tomorrow', dateLabel: '明日', timeLabel: '14:00', remainingCount: 4, sortMinutes: 2280, isToday: false, isWeekend: false }
      ]
    },
    {
      projectId: 'wp-demo-05',
      institutionId: 'wi-songfeng',
      storeId: 'ws-songfeng-qy',
      projectName: '暖冬姜敷',
      categoryIds: ['wellness_herbal_care'],
      categoryNames: ['草本温敷'],
      searchAliases: ['姜敷', '暖冬姜敷', '生姜温敷', '热敷'],
      durationMinutes: 80,
      durationNote: '',
      serviceContent: '温热姜敷背部舒缓保养，配合温和放松手法',
      giftService: '赠热敷20分钟',
      giftIncludedInDuration: false,
      priceYuan: 168,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-05-1', dateKey: 'today', dateLabel: '今日', timeLabel: '16:30', remainingCount: 2, sortMinutes: 990, isToday: true, isWeekend: false },
        { slotId: 'wd-05-2', dateKey: 'weekend', dateLabel: '周六', timeLabel: '11:00', remainingCount: 3, sortMinutes: 4980, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-02',
      institutionId: 'wi-songfeng',
      storeId: 'ws-songfeng-qy',
      projectName: '局部刮痧',
      categoryIds: ['wellness_guasha_cupping'],
      categoryNames: ['刮痧拔罐'],
      searchAliases: ['刮痧', '肩背刮痧', '背部刮痧'],
      durationMinutes: 20,
      durationNote: '',
      serviceContent: '肩背局部轻柔刮拭放松，注重皮肤保护与体感舒适',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 50,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-02-1', dateKey: 'tomorrow', dateLabel: '明日', timeLabel: '15:00', remainingCount: 3, sortMinutes: 2340, isToday: false, isWeekend: false },
        { slotId: 'wd-02-2', dateKey: 'weekend', dateLabel: '周六', timeLabel: '16:00', remainingCount: 4, sortMinutes: 5280, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-09',
      institutionId: 'wi-yuanqi',
      storeId: 'ws-yuanqi-jj',
      projectName: '养生足道＋肩颈按摩',
      categoryIds: ['wellness_foot', 'wellness_tuina'],
      categoryNames: ['足浴按摩', '推拿放松'],
      searchAliases: ['足道', '足浴', '泡脚', '肩颈按摩'],
      durationMinutes: 80,
      durationNote: '',
      serviceContent: '温水草本浴足配合足底按压及肩颈放松按摩，舒缓日常疲惫',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 96,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-09-1', dateKey: 'today', dateLabel: '今日', timeLabel: '16:00', remainingCount: 4, sortMinutes: 960, isToday: true, isWeekend: false },
        { slotId: 'wd-09-2', dateKey: 'weekend', dateLabel: '周六', timeLabel: '13:30', remainingCount: 2, sortMinutes: 5130, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-11',
      institutionId: 'wi-yuanqi',
      storeId: 'ws-yuanqi-jj',
      projectName: '足部养护＋全身按摩',
      categoryIds: ['wellness_foot', 'wellness_tuina'],
      categoryNames: ['足浴按摩', '推拿放松'],
      searchAliases: ['足部养护', '全身按摩', '次卡', '3次套餐'],
      durationMinutes: null,
      durationNote: '3次套餐 · 单次时长以门店配置为准',
      serviceContent: '足部温润养护与全身放松按摩组合（含3次到店预约权益，须按多次套餐规则分次预约核销）',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 365,
      priceUnit: '3次',
      packageCount: 3,
      promoTag: '3次套餐',
      promoCondition: '含3次服务权益，需按门店多次套餐规则分次预约使用，预约不代表线上支付',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-11-1', dateKey: 'today', dateLabel: '今日', timeLabel: '17:30', remainingCount: 2, sortMinutes: 1050, isToday: true, isWeekend: false },
        { slotId: 'wd-11-2', dateKey: 'tomorrow', dateLabel: '明日', timeLabel: '13:00', remainingCount: 4, sortMinutes: 2220, isToday: false, isWeekend: false }
      ]
    },
    {
      projectId: 'wp-demo-10',
      institutionId: 'wi-hefeng',
      storeId: 'ws-hefeng-jn',
      projectName: '养生指压＋头部按摩',
      categoryIds: ['wellness_tuina'],
      categoryNames: ['推拿放松'],
      searchAliases: ['指压', '养生指压', '头部按摩'],
      durationMinutes: 70,
      durationNote: '',
      serviceContent: '背部与四肢温和指压配合头部舒缓按压放松',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 88,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-10-1', dateKey: 'today', dateLabel: '今日', timeLabel: '16:30', remainingCount: 3, sortMinutes: 990, isToday: true, isWeekend: false },
        { slotId: 'wd-10-2', dateKey: 'weekend', dateLabel: '周六', timeLabel: '14:30', remainingCount: 4, sortMinutes: 5190, isToday: false, isWeekend: true }
      ]
    },
    {
      projectId: 'wp-demo-08',
      institutionId: 'wi-hefeng',
      storeId: 'ws-hefeng-jn',
      projectName: '肩背保健按摩＋草本精油＋热敷',
      categoryIds: ['wellness_tuina', 'wellness_herbal_care'],
      categoryNames: ['推拿放松', '草本温敷'],
      searchAliases: ['肩背保健按摩', '草本精油', '热敷', '肩背放松'],
      durationMinutes: 60,
      durationNote: '',
      serviceContent: '肩背保健按摩配合草本精油涂抹与温热敷护理',
      giftService: '',
      giftIncludedInDuration: null,
      priceYuan: 168,
      priceUnit: '次',
      packageCount: 1,
      promoTag: '',
      promoCondition: '',
      publishStatus: 'online',
      reviewStatus: 'approved',
      availabilityStatus: 'available',
      isPrototypeData: true,
      slots: [
        { slotId: 'wd-08-1', dateKey: 'tomorrow', dateLabel: '明日', timeLabel: '10:30', remainingCount: 3, sortMinutes: 2070, isToday: false, isWeekend: false },
        { slotId: 'wd-08-2', dateKey: 'weekend', dateLabel: '周六', timeLabel: '15:30', remainingCount: 3, sortMinutes: 5250, isToday: false, isWeekend: true }
      ]
    }
  ];

  function loadSlotOverridesLocal() {
    var raw = safeSessionGet(SLOT_OVERRIDE_KEY);
    if (!raw) return {};
    try {
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function getAvailabilityModule() {
    if (global && global.BYKYBookingAvailability) return global.BYKYBookingAvailability;
    if (typeof require === 'function') {
      try { return require('./booking-availability-service.js'); } catch (e) {}
    }
    return null;
  }

  function hydrateDemoProjectSlots(slots) {
    var overrides = loadSlotOverridesLocal();
    return (Array.isArray(slots) ? slots : []).map(function (s) {
      var rem = Object.prototype.hasOwnProperty.call(overrides, s.slotId)
        ? Math.max(0, Number(overrides[s.slotId]) || 0)
        : Math.max(0, Number(s.remainingCount) || 0);
      return Object.assign({}, s, { remainingCount: rem });
    });
  }

  function hydrateMedicalSlots(slots, nowInput, options) {
    var overrides = loadSlotOverridesLocal();
    var avail = getAvailabilityModule();
    var nowBj = avail ? avail.getBeijingNow(nowInput) : null;
    return (Array.isArray(slots) ? slots : []).map(function (s) {
      var rem = Object.prototype.hasOwnProperty.call(overrides, s.slotId)
        ? Math.max(0, Number(overrides[s.slotId]) || 0)
        : Math.max(0, Number(s.remainingCount) || 0);
      var base = Object.assign({}, s, { remainingCount: rem });
      if (!avail) return base;
      var ev = avail.evaluateSlot(base, nowBj, options);
      return Object.assign(base, {
        dateIso: ev.dateIso || base.date || '',
        dateLabel: ev.detailDateLabel || base.dateLabel || '',
        timeLabel: ev.detailTimeLabel || base.timeLabel || '',
        detailFullLabel: ev.detailFullLabel || ((base.dateLabel || '') + ' ' + (base.timeLabel || '')).trim(),
        hasExactTime: ev.isValid ? ev.hasExactTime : Boolean(base.timeLabel && /^\d{1,2}:\d{2}$/.test(base.timeLabel)),
        isToday: ev.isValid ? ev.isToday : Boolean(base.isToday),
        isTomorrow: ev.isValid ? ev.isTomorrow : (base.dateKey === 'tomorrow'),
        isWeekend: ev.isValid ? ev.isCurrentWeekend : Boolean(base.isWeekend),
        sortMinutes: ev.isValid ? ev.sortMinutes : (typeof base.sortMinutes === 'number' ? base.sortMinutes : 9999999),
        expiryTimestamp: ev.isValid ? ev.expiryTimestamp : null,
        isValidNow: Boolean(ev.isValid),
        invalidReason: ev.invalidReason || ''
      });
    });
  }

  function enrichWellnessProjectItem(rawProj, dateFilter) {
    var slots = hydrateDemoProjectSlots(rawProj.slots);
    var todayRem = 0;
    var tomorrowRem = 0;
    var weekendRem = 0;
    var anyRem = 0;
    var earliestToday = null;
    var earliestAny = null;

    slots.forEach(function (sl) {
      var rem = Math.max(0, Number(sl.remainingCount) || 0);
      anyRem += rem;
      if (sl.isToday || sl.dateKey === 'today') {
        todayRem += rem;
        if (rem > 0 && (!earliestToday || sl.sortMinutes < earliestToday.sortMinutes)) earliestToday = sl;
      }
      if (sl.dateKey === 'tomorrow') tomorrowRem += rem;
      if (sl.isWeekend || sl.dateKey === 'weekend') weekendRem += rem;
      if (rem > 0 && (!earliestAny || sl.sortMinutes < earliestAny.sortMinutes)) earliestAny = sl;
    });

    var explicitStatus = rawProj.availabilityStatus || '';
    var availState = explicitStatus === 'unknown'
      ? 'unknown'
      : (anyRem > 0 ? 'available' : 'no_slots');

    var matchesDate = true;
    if (dateFilter === 'today') matchesDate = availState === 'available' && todayRem > 0;
    else if (dateFilter === 'tomorrow') matchesDate = availState === 'available' && tomorrowRem > 0;
    else if (dateFilter === 'weekend') matchesDate = availState === 'available' && weekendRem > 0;

    return Object.assign({}, rawProj, {
      slots: slots,
      categoryIds: Array.isArray(rawProj.categoryIds) ? rawProj.categoryIds.slice() : [],
      categoryNames: Array.isArray(rawProj.categoryNames) ? rawProj.categoryNames.slice() : [],
      priceUnit: rawProj.priceUnit || ((rawProj.packageCount && rawProj.packageCount > 1) ? (rawProj.packageCount + '次') : '次'),
      packageCount: Number(rawProj.packageCount) || 1,
      availabilityStatus: availState,
      bookableToday: availState === 'available' && todayRem > 0,
      bookableTomorrow: availState === 'available' && tomorrowRem > 0,
      bookableWeekend: availState === 'available' && weekendRem > 0,
      bookableAny: availState === 'available' && anyRem > 0,
      matchesDateFilter: matchesDate,
      earliestToday: earliestToday,
      earliestAny: earliestAny,
      sortMinutes: earliestAny ? earliestAny.sortMinutes : 9999999
    });
  }

  function projectMatchesKeyword(proj, kwLower) {
    if (!kwLower) return false;
    var tokens = [
      proj.projectName || '',
      proj.serviceContent || '',
      proj.giftService || '',
      proj.promoTag || ''
    ].concat(Array.isArray(proj.searchAliases) ? proj.searchAliases : []);
    for (var i = 0; i < tokens.length; i++) {
      var tok = String(tokens[i] || '').toLowerCase();
      if (!tok) continue;
      if (tok.indexOf(kwLower) !== -1) return true;
      if (tok.length >= 2 && kwLower.indexOf(tok) !== -1) return true;
    }
    var catNames = Array.isArray(proj.categoryNames) ? proj.categoryNames : [];
    for (var j = 0; j < catNames.length; j++) {
      if (String(catNames[j] || '').toLowerCase() === kwLower) return true;
    }
    return false;
  }

  function prioritizeStoreProjects(projects, ctx) {
    var kwLower = String((ctx && ctx.keyword) || '').trim().toLowerCase();
    var serviceCat = (ctx && ctx.serviceCategory) || 'all';
    var dateRange = (ctx && ctx.dateRange) || 'all';

    return projects.map(function (proj, idx) {
      var kwHit = kwLower ? projectMatchesKeyword(proj, kwLower) : false;
      var catHit = (serviceCat && serviceCat !== 'all')
        ? (proj.categoryIds.indexOf(serviceCat) !== -1)
        : false;
      var dateHit = (dateRange && dateRange !== 'all') ? Boolean(proj.matchesDateFilter) : false;

      var score = 0;
      if (kwHit) score += 100;
      if (catHit) score += 40;
      if (dateHit) score += 20;
      if (proj.bookableAny) score += 5;
      return { proj: proj, score: score, idx: idx };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    }).map(function (entry) {
      return entry.proj;
    });
  }

  /* ================================================================
   * 一（续二）、V2.4 北京时间排班校验与原型演示医疗号源补充（明确标注 isPrototypeData: true）
   * - 仅用于原型演示，绝不以模拟数据冒充生产排班能力
   * - 所有今日与周末时段均受北京时间 (Asia/Shanghai) 当前时刻严格截止校验
   * ================================================================ */
  function getBeijingNowParts(nowInput) {
    var d = nowInput ? new Date(nowInput) : (global.__BYKY_TEST_NOW__ ? new Date(global.__BYKY_TEST_NOW__) : new Date());
    if (isNaN(d.getTime())) d = new Date();
    var parts = { year: 2026, month: 12, day: 14, weekday: 1, hour: 12, minute: 0, timestamp: d.getTime() };
    try {
      var fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      var wkMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      fmt.formatToParts(d).forEach(function (p) {
        if (p.type === 'year') parts.year = parseInt(p.value, 10);
        else if (p.type === 'month') parts.month = parseInt(p.value, 10);
        else if (p.type === 'day') parts.day = parseInt(p.value, 10);
        else if (p.type === 'weekday' && Object.prototype.hasOwnProperty.call(wkMap, p.value)) parts.weekday = wkMap[p.value];
        else if (p.type === 'hour') parts.hour = parseInt(p.value, 10) % 24;
        else if (p.type === 'minute') parts.minute = parseInt(p.value, 10);
      });
    } catch (e) {
      var utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
      var bj = new Date(utcMs + 8 * 3600000);
      parts.year = bj.getFullYear();
      parts.month = bj.getMonth() + 1;
      parts.day = bj.getDate();
      parts.weekday = bj.getDay();
      parts.hour = bj.getHours();
      parts.minute = bj.getMinutes();
    }
    parts.minutesOfDay = parts.hour * 60 + parts.minute;
    return parts;
  }

  function parseTimeLabelMinutes(timeLabel) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(timeLabel || '').trim());
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function getSlotWeekday(sl) {
    if (typeof sl.weekday === 'number') return sl.weekday;
    var lbl = String(sl.dateLabel || '');
    if (/周日|星期日|星期天/.test(lbl)) return 0;
    if (/周六|星期六/.test(lbl)) return 6;
    return 6;
  }

  function isSlotNotExpired(sl, nowBj) {
    if (!sl) return false;
    if (sl.cutoffAt) {
      var ts = Date.parse(sl.cutoffAt);
      if (isFinite(ts)) return ts > nowBj.timestamp;
    }
    var slotMins = parseTimeLabelMinutes(sl.timeLabel);
    if (sl.isToday || sl.dateKey === 'today') {
      if (slotMins === null) return false;
      return slotMins > nowBj.minutesOfDay;
    }
    if (sl.isWeekend || sl.dateKey === 'weekend') {
      var wk = getSlotWeekday(sl);
      if (nowBj.weekday === 6) {
        if (wk === 6) return slotMins !== null ? slotMins > nowBj.minutesOfDay : false;
        return true;
      }
      if (nowBj.weekday === 0) {
        if (wk === 0) return slotMins !== null ? slotMins > nowBj.minutesOfDay : false;
        return Boolean(sl.isNextWeek);
      }
      return true;
    }
    return true;
  }

  /* 明确标注的原型补充排班：位于机构真实营业时间内，便于在全天不同北京时刻验证今日/周末真实截止逻辑 */
  var PROTO_MEDICAL_EXTRA_SLOTS = {
    'doc-1001::inst-shanyuan': [
      { slotId: 'm-1001-jn-eve', dateKey: 'today', dateLabel: '今日', timeLabel: '17:45', period: '下午', remainingCount: 2, sortMinutes: 1065, isToday: true, isWeekend: false, isPrototypeData: true }
    ],
    'doc-1002::inst-renhe-qy': [
      { slotId: 'm-1002-qy-eve', dateKey: 'today', dateLabel: '今日', timeLabel: '18:00', period: '傍晚', remainingCount: 2, sortMinutes: 1080, isToday: true, isWeekend: false, isPrototypeData: true },
      { slotId: 'm-1002-qy-wk1', dateKey: 'weekend', dateLabel: '周六', weekday: 6, timeLabel: '09:30', period: '上午', remainingCount: 3, sortMinutes: 4890, isToday: false, isWeekend: true, isPrototypeData: true }
    ],
    'doc-1004::inst-renhe-qy': [
      { slotId: 'm-1004-qy-eve', dateKey: 'today', dateLabel: '今日', timeLabel: '18:15', period: '傍晚', remainingCount: 1, sortMinutes: 1095, isToday: true, isWeekend: false, isPrototypeData: true },
      { slotId: 'm-1004-qy-wk2', dateKey: 'weekend', dateLabel: '周日', weekday: 0, timeLabel: '10:00', period: '上午', remainingCount: 2, sortMinutes: 6360, isToday: false, isWeekend: true, isPrototypeData: true }
    ],
    'doc-1003::inst-xinglin-jj': [
      { slotId: 'm-1003-jj-eve', dateKey: 'today', dateLabel: '今日', timeLabel: '18:30', period: '晚间', remainingCount: 2, sortMinutes: 1110, isToday: true, isWeekend: false, isPrototypeData: true },
      { slotId: 'm-1003-jj-wk1', dateKey: 'weekend', dateLabel: '周六', weekday: 6, timeLabel: '09:30', period: '上午', remainingCount: 3, sortMinutes: 4890, isToday: false, isWeekend: true, isPrototypeData: true }
    ],
    'doc-1006::inst-jinyitang-gx': [
      { slotId: 'm-1006-gx-eve', dateKey: 'today', dateLabel: '今日', timeLabel: '18:10', period: '傍晚', remainingCount: 2, sortMinutes: 1090, isToday: true, isWeekend: false, isPrototypeData: true }
    ]
  };

  function mergeDoctorExtraSlots(docId, institutionId, baseSlots, nowBj) {
    var key = docId + '::' + institutionId;
    var extras = PROTO_MEDICAL_EXTRA_SLOTS[key];
    var list = Array.isArray(baseSlots) ? baseSlots.slice() : [];
    if (Array.isArray(extras) && extras.length) {
      var seen = Object.create(null);
      list.forEach(function (s) { if (s && s.slotId) seen[s.slotId] = true; });
      extras.forEach(function (ex) {
        if (!seen[ex.slotId]) list.push(ex);
      });
    }
    return hydrateMedicalSlots(list, nowBj, { doctorId: docId });
  }

  /* ================================================================
   * 二、V2.5 统一医疗最近可预约时间计算 & 非医疗门店服务聚合
   * ================================================================ */
  function resolveMedicalScheduleFromAdapter(inst, dateFilter, nowBj) {
    var avail = getAvailabilityModule();
    var bjNow = avail ? avail.getBeijingNow(nowBj) : getBeijingNowParts(nowBj);
    var adapter = getAdapter();
    var allDoctors = [];
    var seenDocIds = Object.create(null);

    if (adapter && typeof adapter.queryMedical === 'function') {
      var res = adapter.queryMedical({
        city: inst.city,
        district: '全部区域',
        categoryId: 'all',
        dateRange: 'all',
        supportsMultiSiteAggregation: false,
        now: bjNow
      });
      if (res && res.ok && Array.isArray(res.doctors)) {
        res.doctors.forEach(function (doc) {
          var site = doc.primarySite;
          if (!site || site.institutionId !== inst.institutionId) return;
          if (!seenDocIds[doc.doctorId]) {
            seenDocIds[doc.doctorId] = true;
            var mergedSlots = mergeDoctorExtraSlots(doc.doctorId, inst.institutionId, site.slots, bjNow);
            allDoctors.push({
              id: doc.doctorId,
              doctorId: doc.doctorId,
              name: doc.name,
              title: doc.title,
              avatarUrl: doc.avatarUrl || '',
              experienceText: doc.experienceText || '',
              bio: doc.bio || '',
              siteId: site.siteId,
              feeInfo: site.feeInfo || null,
              directions: site.publicDirectionNames || [],
              slots: mergedSlots
            });
          }
        });
      }
    }

    if (!allDoctors.length && Array.isArray(inst.staticDoctors) && inst.staticDoctors.length) {
      allDoctors = inst.staticDoctors.map(function (d, idx) {
        var sum = inst.staticSlotSummary || {};
        var pseudoSlots = [];
        if (sum.todayBookable) {
          var hhmmMatch = sum.nearestLabel && /\d{2}:\d{2}/.exec(sum.nearestLabel);
          pseudoSlots.push({
            slotId: inst.institutionId + '-static-today-' + idx,
            dateKey: 'today',
            dateLabel: '今日',
            timeLabel: hhmmMatch ? hhmmMatch[0] : '14:30',
            period: '下午',
            remainingCount: 2,
            sortMinutes: sum.sortMinutes || 870,
            isToday: true,
            isWeekend: false
          });
        }
        if (sum.futureBookable) {
          pseudoSlots.push({
            slotId: inst.institutionId + '-static-tom-' + idx,
            dateKey: 'tomorrow',
            dateLabel: '明日',
            timeLabel: '09:00',
            period: '上午',
            remainingCount: 2,
            sortMinutes: 1980,
            isToday: false,
            isWeekend: false
          });
        }
        if (sum.weekendBookable) {
          pseudoSlots.push({
            slotId: inst.institutionId + '-static-wk-sat-' + idx,
            dateKey: 'weekend',
            dateLabel: '周六',
            weekday: 6,
            timeLabel: '09:30',
            period: '上午',
            remainingCount: 2,
            sortMinutes: 4890,
            isToday: false,
            isWeekend: true
          });
          pseudoSlots.push({
            slotId: inst.institutionId + '-static-wk-sun-' + idx,
            dateKey: 'sunday',
            dateLabel: '周日',
            weekday: 0,
            timeLabel: '14:00',
            period: '下午',
            remainingCount: 2,
            sortMinutes: 6600,
            isToday: false,
            isWeekend: true
          });
        }
        return {
          id: d.id,
          doctorId: d.id,
          name: d.name,
          title: d.title || '医师',
          avatarUrl: d.avatarUrl || '',
          experienceText: '',
          bio: '',
          siteId: inst.institutionId + '-site',
          feeInfo: null,
          directions: inst.clinicalDirections || [],
          slots: hydrateMedicalSlots(pseudoSlots, bjNow, { doctorId: d.id })
        };
      });
    }

    if (avail && typeof avail.resolveMedicalBookingStatus === 'function') {
      var unified = avail.resolveMedicalBookingStatus({
        institutionId: inst.institutionId,
        doctors: allDoctors,
        onlineBookingEnabled: inst.onlineBookingEnabled,
        loadState: inst.scheduleLoadState || 'ready',
        dateRange: dateFilter || 'all'
      }, bjNow);

      // 若静态摘要注明当日真实出诊总人数大于演示头像样本数，仅在今日有效可约时保留真实今日出诊人数
      var staticSummary = inst.staticSlotSummary;
      if (
        unified.code === 'today_bookable' &&
        staticSummary &&
        typeof staticSummary.todayDutyCount === 'number' &&
        staticSummary.todayDutyCount > unified.doctorCount &&
        unified.slotLabel
      ) {
        unified.doctorCount = staticSummary.todayDutyCount;
        unified.text = '今日' + unified.doctorCount + '位医师出诊 · ' + unified.slotLabel;
        unified.detailText = unified.text;
      }

      unified.allDoctors = allDoctors;
      return unified;
    }

    /* 兜底（正常环境均由 BYKYBookingAvailability 计算） */
    if (inst.scheduleLoadState === 'loading') return buildLoadingMedicalStatus(allDoctors);
    if (inst.scheduleLoadState === 'error') return buildErrorMedicalStatus(allDoctors);
    if (inst.onlineBookingEnabled === false) return buildNotOpenedMedicalStatus(allDoctors);
    return {
      code: 'no_slots',
      doctorCount: 0,
      doctors: [],
      allDoctors: allDoctors,
      text: '暂无可预约号源',
      ctaLabel: '查排班',
      ctaVariant: 'secondary',
      ctaAction: 'schedule',
      bookableToday: false,
      bookableWeekend: false,
      bookableAny: false,
      matchesDateFilter: (dateFilter || 'all') === 'all',
      sortRank: 4,
      sortMinutes: 9999999
    };
  }

  function buildNotOpenedMedicalStatus(allDoctors) {
    return {
      code: 'not_opened',
      doctorCount: 0,
      doctors: [],
      allDoctors: allDoctors || [],
      text: '暂未开通线上预约',
      ctaLabel: '查看详情',
      ctaVariant: 'outline',
      ctaAction: 'detail',
      bookableToday: false,
      bookableTomorrow: false,
      bookableWeekend: false,
      bookableAny: false,
      matchesDateFilter: true,
      sortRank: 6,
      sortMinutes: 9999999
    };
  }

  function buildErrorMedicalStatus(allDoctors) {
    return {
      code: 'schedule_error',
      doctorCount: 0,
      doctors: [],
      allDoctors: allDoctors || [],
      text: '暂无法获取预约信息',
      ctaLabel: '重试',
      ctaVariant: 'secondary',
      ctaAction: 'retry',
      bookableToday: false,
      bookableTomorrow: false,
      bookableWeekend: false,
      bookableAny: false,
      matchesDateFilter: true,
      sortRank: 7,
      sortMinutes: 9999999
    };
  }

  function buildLoadingMedicalStatus(allDoctors) {
    return {
      code: 'schedule_loading',
      doctorCount: 0,
      doctors: [],
      allDoctors: allDoctors || [],
      text: '正在查询预约信息',
      ctaLabel: '查询中',
      ctaVariant: 'muted',
      ctaAction: 'none',
      bookableToday: false,
      bookableTomorrow: false,
      bookableWeekend: false,
      bookableAny: false,
      matchesDateFilter: true,
      sortRank: 8,
      sortMinutes: 9999999
    };
  }

  function resolveWellnessScheduleFromAdapter(store, dateFilter, matchCtx) {
    /* 优先使用为本门店配置的已审核上架项目（V2.2 演示数据）；无专属演示项时回退复用适配器已审核项目 */
    var rawProjects = PROTO_WELLNESS_PROJECTS.filter(function (p) {
      return p.publishStatus === 'online' &&
        p.reviewStatus === 'approved' &&
        (p.storeId === store.storeId || (p.institutionId === store.institutionId && !p.storeId));
    });

    if (!rawProjects.length) {
      var adapter = getAdapter();
      if (adapter && typeof adapter.queryWellness === 'function') {
        var res = adapter.queryWellness({
          city: store.city,
          district: '全部区域',
          categoryId: 'all',
          dateRange: 'all'
        });
        if (res && res.ok && Array.isArray(res.projects)) {
          rawProjects = res.projects.filter(function (p) {
            return p.storeId === store.storeId || (p.institutionId === store.institutionId && p.district === store.district);
          }).map(function (p) {
            return Object.assign({}, p, {
              publishStatus: 'online',
              reviewStatus: p.reviewStatus || 'approved',
              priceUnit: p.priceUnit || '次',
              packageCount: p.packageCount || 1,
              availabilityStatus: 'available',
              isPrototypeData: Boolean(p.isMockData || p.isPrototypeData)
            });
          });
        }
      }
    }

    var projects = rawProjects.map(function (p) {
      return enrichWellnessProjectItem(p, dateFilter);
    });
    projects = prioritizeStoreProjects(projects, matchCtx);

    if (store.scheduleLoadState === 'loading') {
      return {
        code: 'schedule_loading',
        projects: projects,
        serviceCategoryIds: [],
        serviceCategoryNames: [],
        projectNames: [],
        text: '正在查询预约信息',
        ctaLabel: '查询中',
        ctaVariant: 'muted',
        ctaAction: 'none',
        bookableToday: false,
        bookableTomorrow: false,
        bookableWeekend: false,
        bookableAny: false,
        matchesDateFilter: true,
        sortRank: 8,
        sortMinutes: 9999999
      };
    }
    if (store.scheduleLoadState === 'error') {
      return {
        code: 'schedule_error',
        projects: projects,
        serviceCategoryIds: [],
        serviceCategoryNames: [],
        projectNames: [],
        text: '暂无法获取项目排班',
        ctaLabel: '重试',
        ctaVariant: 'secondary',
        ctaAction: 'retry',
        bookableToday: false,
        bookableTomorrow: false,
        bookableWeekend: false,
        bookableAny: false,
        matchesDateFilter: true,
        sortRank: 7,
        sortMinutes: 9999999
      };
    }
    if (store.onlineBookingEnabled === false) {
      return {
        code: 'not_opened',
        projects: projects,
        serviceCategoryIds: [],
        serviceCategoryNames: [],
        projectNames: [],
        text: '暂未开通线上预约',
        ctaLabel: '查看详情',
        ctaVariant: 'outline',
        ctaAction: 'detail',
        bookableToday: false,
        bookableTomorrow: false,
        bookableWeekend: false,
        bookableAny: false,
        matchesDateFilter: true,
        sortRank: 6,
        sortMinutes: 9999999
      };
    }

    var catIds = [];
    var catNames = [];
    var projectNames = [];
    var searchTokens = [];
    var todayRem = 0;
    var tomorrowRem = 0;
    var weekendRem = 0;
    var futureRem = 0;
    var earliestToday = null;
    var earliestTomorrow = null;
    var earliestWeekend = null;
    var earliestAny = null;

    projects.forEach(function (p) {
      projectNames.push(p.projectName);
      searchTokens.push(p.projectName, p.serviceContent || '', p.giftService || '', p.promoTag || '');
      if (Array.isArray(p.searchAliases)) {
        p.searchAliases.forEach(function (a) { searchTokens.push(a); });
      }
      (p.categoryIds || []).forEach(function (cid) {
        if (catIds.indexOf(cid) === -1) catIds.push(cid);
      });
      (p.categoryNames || []).forEach(function (cn) {
        if (catNames.indexOf(cn) === -1) catNames.push(cn);
      });
      (p.slots || []).forEach(function (sl) {
        var rem = Math.max(0, Number(sl.remainingCount) || 0);
        if (sl.isToday || sl.dateKey === 'today') {
          todayRem += rem;
          if (rem > 0 && (!earliestToday || sl.sortMinutes < earliestToday.sortMinutes)) earliestToday = sl;
        } else {
          futureRem += rem;
          if (sl.dateKey === 'tomorrow') {
            tomorrowRem += rem;
            if (rem > 0 && (!earliestTomorrow || sl.sortMinutes < earliestTomorrow.sortMinutes)) earliestTomorrow = sl;
          }
          if (sl.isWeekend || sl.dateKey === 'weekend') {
            weekendRem += rem;
            if (rem > 0 && (!earliestWeekend || sl.sortMinutes < earliestWeekend.sortMinutes)) earliestWeekend = sl;
          }
        }
        if (rem > 0 && (!earliestAny || sl.sortMinutes < earliestAny.sortMinutes)) earliestAny = sl;
      });
    });

    var hasToday = todayRem > 0;
    var hasTomorrow = tomorrowRem > 0;
    var hasWeekend = weekendRem > 0;
    var hasAny = (todayRem + futureRem) > 0;

    var slotText = '近期暂无可约时段';
    var ctaLabel = '查看详情';
    var ctaVariant = 'outline';
    var ctaAction = 'detail';
    var code = 'no_slots';
    var sortRank = 5;

    if (hasToday) {
      code = 'today_available';
      slotText = '今日可约（' + earliestToday.timeLabel + '起）';
      ctaLabel = '约项目';
      ctaVariant = 'primary';
      ctaAction = 'book';
      sortRank = 1;
    } else if (hasAny) {
      code = 'future_available';
      slotText = '今日约满 · 近期可约';
      ctaLabel = '查项目';
      ctaVariant = 'secondary';
      ctaAction = 'schedule';
      sortRank = 2;
    } else if (projects.length) {
      code = 'no_today_unknown';
      slotText = '近期暂无可约时段';
      ctaLabel = '查项目';
      ctaVariant = 'secondary';
      ctaAction = 'schedule';
      sortRank = 4;
    }

    var activeSvcCat = (matchCtx && matchCtx.serviceCategory && matchCtx.serviceCategory !== 'all')
      ? matchCtx.serviceCategory
      : '';
    var scopedProjects = activeSvcCat
      ? projects.filter(function (p) { return p.categoryIds.indexOf(activeSvcCat) !== -1; })
      : projects;

    var matchesDate = true;
    if (dateFilter === 'today') matchesDate = scopedProjects.some(function (p) { return p.bookableToday; });
    else if (dateFilter === 'tomorrow') matchesDate = scopedProjects.some(function (p) { return p.bookableTomorrow; });
    else if (dateFilter === 'weekend') matchesDate = scopedProjects.some(function (p) { return p.bookableWeekend; });

    return {
      code: code,
      projects: projects,
      matchedProjects: activeSvcCat ? scopedProjects : projects,
      serviceCategoryIds: catIds,
      serviceCategoryNames: catNames,
      projectNames: projectNames,
      searchTokens: searchTokens,
      text: slotText,
      ctaLabel: ctaLabel,
      ctaVariant: ctaVariant,
      ctaAction: ctaAction,
      bookableToday: hasToday,
      bookableTomorrow: hasTomorrow,
      bookableWeekend: hasWeekend,
      bookableAny: hasAny,
      matchesDateFilter: matchesDate,
      sortRank: sortRank,
      sortMinutes: earliestAny ? earliestAny.sortMinutes : 9999999
    };
  }

  /* ================================================================
   * 三、正式后端接口钩子与演示模拟控制
   * ================================================================ */
  var apiHooks = {
    fetchInstitutions: null,
    refreshSchedule: null,
    bookMedicalSlot: null,
    bookWellnessSlot: null
  };

  function configureApi(hooks) {
    if (!hooks || typeof hooks !== 'object') return;
    Object.keys(apiHooks).forEach(function (k) {
      if (typeof hooks[k] === 'function') apiHooks[k] = hooks[k];
      else if (hooks[k] === null) apiHooks[k] = null;
    });
  }

  function hydrateInstitutionRecord(raw, loc, dateFilter, matchCtx, nowBj) {
    var isLocGranted = Boolean(loc && loc.status === 'granted' && loc.coords);
    var distKm = isLocGranted ? calcDistanceKm(loc.coords.lat, loc.coords.lng, raw.lat, raw.lng) : null;
    var distText = distKm !== null ? formatDistanceText(distKm) : '';
    var domain = raw.domain === 'wellness' ? 'wellness' : 'medical';

    if (domain === 'medical') {
      var medSched = resolveMedicalScheduleFromAdapter(raw, dateFilter, nowBj);
      var mergedTags = [];
      (raw.departments || []).concat(raw.clinicalDirections || []).forEach(function (t) {
        if (t && mergedTags.indexOf(t) === -1) mergedTags.push(t);
      });
      var docTokens = (medSched.allDoctors || []).map(function (d) { return d.name; });
      return Object.assign({}, raw, {
        id: raw.institutionId,
        domain: 'medical',
        nonMedical: false,
        distanceKm: distKm,
        distanceText: distText,
        tags: mergedTags.slice(0, 3),
        allTags: mergedTags,
        schedule: medSched,
        searchTokens: [
          raw.name,
          raw.shortName || '',
          raw.medicalSystem || '',
          raw.institutionType || '',
          raw.district || '',
          raw.address || ''
        ].concat(mergedTags, docTokens)
      });
    }

    var wellSched = resolveWellnessScheduleFromAdapter(raw, dateFilter, matchCtx);
    var svcTags = (wellSched.serviceCategoryNames && wellSched.serviceCategoryNames.length)
      ? wellSched.serviceCategoryNames.slice(0, 3)
      : (raw.businessScopeTags || []).slice(0, 3);
    return Object.assign({}, raw, {
      id: raw.storeId || raw.institutionId,
      domain: 'wellness',
      nonMedical: true,
      institutionType: '',
      medicalSystem: '',
      distanceKm: distKm,
      distanceText: distText,
      serviceCategoryIds: wellSched.serviceCategoryIds,
      serviceCategoryNames: wellSched.serviceCategoryNames,
      tags: svcTags,
      allTags: wellSched.projectNames,
      schedule: wellSched,
      exactCategoryTokens: svcTags,
      searchTokens: [
        raw.name,
        raw.institutionName || '',
        raw.storeName || '',
        raw.district || '',
        raw.address || ''
      ].concat(wellSched.searchTokens || [])
    });
  }

  function matchKeyword(item, kwLower) {
    if (!kwLower) return true;
    var exacts = item.exactCategoryTokens || [];
    for (var j = 0; j < exacts.length; j++) {
      if (String(exacts[j] || '').toLowerCase() === kwLower) return true;
    }
    var tokens = item.searchTokens || [];
    for (var i = 0; i < tokens.length; i++) {
      var tok = String(tokens[i] || '').toLowerCase();
      if (!tok) continue;
      if (tok.indexOf(kwLower) !== -1) return true;
      if (tok.length >= 2 && kwLower.indexOf(tok) !== -1) return true;
    }
    return false;
  }

  function sortItems(items, sortBy, locGranted) {
    return items.slice().sort(function (a, b) {
      if (sortBy === 'distance' && locGranted) {
        var da = a.distanceKm !== null ? a.distanceKm : 99999;
        var db = b.distanceKm !== null ? b.distanceKm : 99999;
        if (da !== db) return da - db;
      }
      /* 可约优先：依据真实预约状态，不依据营业时间 */
      if (a.schedule.sortRank !== b.schedule.sortRank) {
        return a.schedule.sortRank - b.schedule.sortRank;
      }
      if (a.schedule.sortMinutes !== b.schedule.sortMinutes) {
        return a.schedule.sortMinutes - b.schedule.sortMinutes;
      }
      return Boolean(b.verified) - Boolean(a.verified);
    });
  }

  function applyCardStateSimulation(list, mode) {
    if (!mode || !list.length) return list;
    return list.map(function (item, idx) {
      if (item.domain !== 'medical') return item;
      var clone = Object.assign({}, item);
      if (mode === 'all_states') {
        if (idx === 1) {
          clone.schedule = {
            code: 'tomorrow_bookable',
            doctorCount: 0,
            doctors: [],
            allDoctors: item.schedule.allDoctors,
            text: '明日09:00起可约',
            slotLabel: '明日09:00起可约',
            ctaLabel: '去预约',
            ctaVariant: 'primary',
            ctaAction: 'book',
            bookableToday: false,
            bookableAny: true,
            matchesDateFilter: true,
            sortRank: 2,
            sortMinutes: 1980
          };
        } else if (idx === 2) {
          clone.schedule = buildNotOpenedMedicalStatus(item.schedule.allDoctors);
        } else if (idx === 4) {
          clone.schedule = buildErrorMedicalStatus(item.schedule.allDoctors);
        } else if (idx === 5) {
          clone.schedule = {
            code: 'no_slots',
            doctorCount: 0,
            doctors: [],
            allDoctors: item.schedule.allDoctors,
            text: '暂无可预约号源',
            ctaLabel: '查排班',
            ctaVariant: 'secondary',
            ctaAction: 'schedule',
            bookableToday: false,
            bookableAny: false,
            matchesDateFilter: true,
            sortRank: 4,
            sortMinutes: 9999999
          };
        } else if (idx === 6) {
          clone.schedule = buildLoadingMedicalStatus(item.schedule.allDoctors);
        }
      }
      return clone;
    });
  }

  function queryInstitutions(rawQuery) {
    var q = rawQuery && typeof rawQuery === 'object' ? rawQuery : {};
    var domain = q.domain === 'wellness' ? 'wellness' : 'medical';
    var city = CITY_META_MAP[q.city] ? q.city : '成都';
    var district = q.district && q.district !== '全部区域' ? q.district : '全城';
    var medicalSystem = domain === 'medical' ? normalizeSystemParam(q.medicalSystem) : 'all';
    var institutionType = domain === 'medical' ? (q.institutionType || 'all') : 'all';
    var serviceCategory = domain === 'wellness' ? (q.serviceCategory || 'all') : 'all';
    var dateRange = q.dateRange || 'all';
    var maxDistanceKm = Number(q.maxDistanceKm) || 0;
    var keyword = String(q.keyword || '').trim();
    var page = Math.max(1, parseInt(q.page, 10) || 1);
    var pageSize = Math.max(1, parseInt(q.pageSize, 10) || 6);

    var loc = getLocationState();
    var locGranted = loc && loc.status === 'granted' && loc.coords;
    /* V2.4：距离优先为独立排序开关，仅当明确开启距离排序且已获有效定位时按距离升序，否则沿用稳定默认排序 */
    var sortBy = (q.sortBy === 'distance' && locGranted) ? 'distance' : 'default';
    var avail = getAvailabilityModule();
    var nowBj = avail ? avail.getBeijingNow(q.now) : getBeijingNowParts(q.now);

    if (typeof apiHooks.fetchInstitutions === 'function') {
      try {
        var hookRes = apiHooks.fetchInstitutions({
          domain: domain,
          city: city,
          district: district,
          medicalSystem: medicalSystem,
          institutionType: institutionType,
          serviceCategory: serviceCategory,
          dateRange: dateRange,
          maxDistanceKm: locGranted ? maxDistanceKm : 0,
          keyword: keyword,
          sortBy: sortBy,
          page: page,
          pageSize: pageSize
        });
        if (hookRes && typeof hookRes.then === 'function') {
          return hookRes.catch(function (err) {
            return {
              ok: false,
              error: 'NETWORK_ERROR',
              message: (err && err.message) || '暂时无法加载机构信息'
            };
          });
        }
        return Promise.resolve(hookRes);
      } catch (err) {
        return Promise.resolve({
          ok: false,
          error: 'NETWORK_ERROR',
          message: (err && err.message) || '暂时无法加载机构信息'
        });
      }
    }

    var isProd = Boolean(global.BYKYRuntime && typeof global.BYKYRuntime.isProduction === 'function' && global.BYKYRuntime.isProduction());
    var baseList = domain === 'wellness' ? BASE_WELLNESS_STORES : BASE_MEDICAL_INSTITUTIONS;
    if (isProd) {
      baseList = baseList.filter(function (inst) { return inst.isVerifiedReal === true; });
    }
    var cityScoped = baseList.filter(function (inst) { return inst.city === city; });
    var cityHasAny = cityScoped.length > 0;

    var matchCtx = { keyword: keyword, serviceCategory: serviceCategory, dateRange: dateRange };
    var hydrated = cityScoped.map(function (raw) {
      return hydrateInstitutionRecord(raw, loc, dateRange, matchCtx, nowBj);
    });

    var kwLower = keyword.toLowerCase();
    var filtered = hydrated.filter(function (item) {
      if (district !== '全城' && item.district !== district) return false;
      if (domain === 'medical') {
        if (medicalSystem !== 'all' && item.medicalSystem !== medicalSystem) return false;
        if (institutionType !== 'all' && item.institutionType !== institutionType) return false;
      } else {
        if (serviceCategory !== 'all' && item.serviceCategoryIds.indexOf(serviceCategory) === -1) return false;
      }
      if (dateRange !== 'all' && !item.schedule.matchesDateFilter) return false;
      if (locGranted && maxDistanceKm > 0) {
        if (item.distanceKm === null || item.distanceKm > maxDistanceKm) return false;
      }
      if (!matchKeyword(item, kwLower)) return false;
      return true;
    });

    var sorted = sortItems(filtered, sortBy, locGranted);
    var totalCount = sorted.length;
    var sliceStart = (page - 1) * pageSize;
    var sliceEnd = sliceStart + pageSize;
    var pageItems = sorted.slice(sliceStart, sliceEnd);

    var minExpiry = null;
    sorted.forEach(function (it) {
      var exp = it && it.schedule && it.schedule.nextExpiryTimestamp;
      if (typeof exp === 'number' && isFinite(exp) && (minExpiry === null || exp < minExpiry)) {
        minExpiry = exp;
      }
    });

    return Promise.resolve({
      ok: true,
      domain: domain,
      city: city,
      cityHasAny: cityHasAny,
      locGranted: Boolean(locGranted),
      sortBy: sortBy,
      items: pageItems,
      totalCount: totalCount,
      totalKnown: true,
      page: page,
      pageSize: pageSize,
      hasMore: sliceEnd < totalCount,
      nextExpiryTimestamp: minExpiry,
      isPrototypeData: true
    });
  }

  function refreshSingleInstitution(institutionId, domain, dateRange, matchCtx, nowOverride) {
    var isProd = Boolean(global.BYKYRuntime && typeof global.BYKYRuntime.isProduction === 'function' && global.BYKYRuntime.isProduction());
    var baseList = domain === 'wellness' ? BASE_WELLNESS_STORES : BASE_MEDICAL_INSTITUTIONS;
    if (isProd) {
      baseList = baseList.filter(function (inst) { return inst.isVerifiedReal === true; });
    }
    var raw = baseList.find(function (x) {
      return (x.institutionId === institutionId || x.storeId === institutionId);
    });
    if (!raw) return null;
    if (typeof apiHooks.refreshSchedule === 'function') {
      try {
        return apiHooks.refreshSchedule(institutionId, domain, dateRange);
      } catch (e) {}
    }
    var loc = getLocationState();
    var avail = getAvailabilityModule();
    var bjNow = avail ? avail.getBeijingNow(nowOverride) : getBeijingNowParts(nowOverride);
    return hydrateInstitutionRecord(raw, loc, dateRange || 'all', matchCtx, bjNow);
  }

  function bookSlotWithReverify(domain, slotId, fallbackRemaining, options) {
    var adapter = getAdapter();
    if (!adapter || typeof adapter.bookSlot !== 'function') {
      return Promise.resolve({ ok: false, message: '预约服务暂未就绪，请稍后重试' });
    }
    try {
      var res = adapter.bookSlot(domain, slotId, fallbackRemaining, options);
      if (res && typeof res.then === 'function') return res;
      return Promise.resolve(res);
    } catch (e) {
      return Promise.resolve({ ok: false, message: '预约失败，请稍后重试' });
    }
  }

  function saveFinderSnapshot(snapshot) {
    try {
      safeSessionSet(FINDER_STATE_KEY, JSON.stringify(snapshot));
    } catch (e) {}
  }

  function loadFinderSnapshot() {
    var raw = safeSessionGet(FINDER_STATE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  global.BYKYInstitutionService = {
    VERSION: '2.4.0',
    getBeijingNowParts: getBeijingNowParts,
    PROVINCE_CITIES: PROVINCE_CITIES,
    ALL_CITY_NAMES: ALL_CITY_NAMES,
    CITY_META_MAP: CITY_META_MAP,
    MEDICAL_SYSTEMS: MEDICAL_SYSTEMS,
    INSTITUTION_TYPES: INSTITUTION_TYPES,
    TIME_RANGES: TIME_RANGES,
    DISTANCE_OPTIONS: DISTANCE_OPTIONS,
    CLINIC_PLACEHOLDER_LOGO: CLINIC_PLACEHOLDER_LOGO,
    WELLNESS_PLACEHOLDER_LOGO: WELLNESS_PLACEHOLDER_LOGO,
    configureApi: configureApi,
    getLocationState: getLocationState,
    getDetectedCity: getDetectedCity,
    getInitialCity: getInitialCity,
    setManualCity: setManualCity,
    grantDemoLocation: grantDemoLocation,
    denyLocation: denyLocation,
    getCityDistricts: getCityDistricts,
    normalizeSystemParam: normalizeSystemParam,
    getSystemDisplayLabel: getSystemDisplayLabel,
    getWellnessCategories: getWellnessCategories,
    getWellnessCategoryLabel: getWellnessCategoryLabel,
    queryInstitutions: queryInstitutions,
    refreshSingleInstitution: refreshSingleInstitution,
    bookSlotWithReverify: bookSlotWithReverify,
    saveFinderSnapshot: saveFinderSnapshot,
    loadFinderSnapshot: loadFinderSnapshot
  };
})(typeof window !== 'undefined' ? window : globalThis);
