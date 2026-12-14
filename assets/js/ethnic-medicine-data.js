/* 百医可依 · 民族医统一配置数据源与专题路由映射（V2.1）
 * 首页 8 项与民族医专题总览 11 项、民族医独立专题母版、机构筛选页、机构入驻页共用本唯一数据源。
 * 注：当前为独立 HTML 演示原型数据层；正式上线须接入真实后端民族医分类库、文化专题内容库、医疗机构资质核验库与自助入驻审核接口。
 */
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

  /* 内部体验机构数据：正式环境启用 production 模式后不加载 */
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

  function resolveAssetUrl(basePrefix, file) {
    var prefix = (basePrefix || './').replace(/\/?$/, '/');
    return prefix + 'assets/images/home/ethnic-medicine/' + file;
  }

  function resolveInstitutionCover(basePrefix, file) {
    var prefix = (basePrefix || './').replace(/\/?$/, '/');
    return prefix + 'assets/images/institutions/' + file;
  }

  /* 统一路由映射：基于稳定类别 ID，禁止依赖展示文字拼接路径 */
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

  /* 严格区分四类返回状态：ok_data / ok_empty / backend_unsupported / network_error */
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
    resolveInstitutionCover: resolveInstitutionCover,
    queryPrototypeInstitutions: queryPrototypeInstitutions
  };
})(window);

