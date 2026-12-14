/**
 * 百医可依 · 首页热门机构集中数据源 (internal-preview-data.js)
 * ------------------------------------------------------------------
 * 1. 真实医疗机构（海晏县甘子河卫生院）仅保留已核验真实信息与实拍照片，
 *    不绑定任何虚构医师、虚构排班、虚构价格或虚构电话。
 * 2. 内部体验模式下的独立虚构体验机构与排班数据集中管理于此，与 UI 逻辑彻底分离；
 *    正式生产模式下不会加载内部体验记录。
 */
(function (global) {
  'use strict';

  var CLINIC_DEFAULT_LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="12" fill="#E8F4F6"/><path d="M18 46h28M21 46V24a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v22M28 31h8M32 27v8M28 46v-7h8v7" stroke="#266A7A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  var CLINIC_SHANYUAN_LOGO = './assets/images/institutions/shanyuan-logo.webp';
  var CLINIC_RENHE_LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" rx="10" fill="#F3ECD9"/><text x="30" y="38" text-anchor="middle" font-size="24" fill="#7A643C">仁</text></svg>');
  var CLINIC_XINGLIN_LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" rx="10" fill="#E0F2F6"/><text x="30" y="38" text-anchor="middle" font-size="24" fill="#266A7A">杏</text></svg>');
  var SHANYUAN_DOC_AVATAR = './assets/images/doctors/shanyuan-doctor.webp';

  /**
   * 已核验真实基础信息机构（严禁附加虚构医师、排班、电话或营业时间；
   * 真实预约接口未连接时显式标记为 api_disconnected，绝不误判为未开通线上预约）
   */
  var VERIFIED_REAL_HOME_CLINICS = [
    {
      id: 'clinic-ganzihe',
      institutionId: 'inst-ganzihe',
      city: '海北州',
      homeFeatured: true,
      district: '海晏县',
      name: '海晏县甘子河卫生院',
      address: '青海省海北藏族自治州海晏县甘子河乡',
      todayBusinessHours: null,
      publicPhone: '',
      department: '藏医科',
      institutionDirections: ['藏医诊疗'],
      physicianDirections: [],
      coverPhotoUrl: './assets/images/institutions/ganzihe-health-center.webp',
      coverPhotoPosition: '53% 75%',
      logo: CLINIC_DEFAULT_LOGO,
      verified: true,
      institutionType: '藏医',
      institutionTypeVerified: true,
      onlineBookingEnabled: null,
      scheduleLoadState: 'api_disconnected',
      doctors: [],
      schedules: []
    }
  ];

  /**
   * 内部体验模式专用体验机构（独立虚构身份，完整呈现机构卡片信息结构与预约交互，
   * 仅在 internal_preview 模式下加载，不向真实医疗机构绑定虚构医师或排班）
   */
  var INTERNAL_PREVIEW_HOME_CLINICS = [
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
      department: '中医科',
      institutionDirections: ['脾胃消化', '慢性胃炎', '脂肪肝'],
      physicianDirections: ['胃部不适与消化不良'],
      coverPhotoUrl: './assets/images/institutions/clinic-01.webp',
      logo: CLINIC_SHANYUAN_LOGO,
      verified: true,
      institutionType: '中医',
      institutionTypeVerified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      doctors: [
        { id: 'doc-1001', name: '周明远', standardAvatarUrl: SHANYUAN_DOC_AVATAR, rawAvatarUrl: null },
        { id: 'doc-1005', name: '沈清和', standardAvatarUrl: null, rawAvatarUrl: null },
        { id: 'doc-1006', name: '许文博', standardAvatarUrl: null, rawAvatarUrl: null }
      ],
      schedules: [
        { scheduleId: 'm-1001-jn-1', institutionId: 'inst-shanyuan', doctorId: 'doc-1001', dateKey: 'today', timeLabel: '14:00', period: '下午', status: 'active', remainingCount: 2 },
        { scheduleId: 'm-1005-jn-1', institutionId: 'inst-shanyuan', doctorId: 'doc-1005', dateKey: 'today', timeLabel: '15:30', period: '下午', status: 'active', remainingCount: 3 },
        { scheduleId: 'm-1006-jn-1', institutionId: 'inst-shanyuan', doctorId: 'doc-1006', dateKey: 'today', timeLabel: '17:45', period: '下午', status: 'active', remainingCount: 2 },
        { scheduleId: 'm-1001-jn-2', institutionId: 'inst-shanyuan', doctorId: 'doc-1001', dateKey: 'tomorrow', timeLabel: '09:00', period: '上午', status: 'active', remainingCount: 4 },
        { scheduleId: 'm-1005-jn-2', institutionId: 'inst-shanyuan', doctorId: 'doc-1005', dateKey: 'tomorrow', timeLabel: '10:30', period: '上午', status: 'active', remainingCount: 3 },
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
      department: '中医内科 · 针灸科',
      institutionDirections: [],
      physicianDirections: ['脾胃消化', '心脑血管', '妇科疾病', '睡眠与情志'],
      coverPhotoUrl: './assets/images/institutions/clinic-02.webp',
      logo: CLINIC_RENHE_LOGO,
      verified: true,
      institutionType: '中医',
      institutionTypeVerified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      doctors: [
        { id: 'doc-1002', name: '赵景和', standardAvatarUrl: null, rawAvatarUrl: null },
        { id: 'doc-1004', name: '林素清', standardAvatarUrl: null, rawAvatarUrl: null }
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
      department: '中医科',
      institutionDirections: [],
      physicianDirections: ['骨关节疾病', '颈椎病', '腰肌劳损', '肩周炎'],
      coverPhotoUrl: './assets/images/institutions/clinic-03.webp',
      logo: CLINIC_XINGLIN_LOGO,
      verified: true,
      institutionType: '中医',
      institutionTypeVerified: true,
      onlineBookingEnabled: true,
      scheduleLoadState: 'ready',
      doctors: [
        { id: 'doc-1003', name: '陈启安', standardAvatarUrl: null, rawAvatarUrl: null }
      ],
      schedules: [
        { scheduleId: 'm-1003-jj-1', institutionId: 'inst-xinglin-jj', doctorId: 'doc-1003', dateKey: 'today', timeLabel: '14:30', period: '下午', status: 'active', remainingCount: 1 },
        { scheduleId: 'm-1003-jj-2', institutionId: 'inst-xinglin-jj', doctorId: 'doc-1003', dateKey: 'day2', offsetDays: 2, timeLabel: '10:00', period: '上午', status: 'active', remainingCount: 3 }
      ]
    }
  ];

  function getHomeClinics(cityName) {
    var runtime = global.BYKYRuntime;
    var isProd = runtime && typeof runtime.isProduction === 'function' && runtime.isProduction();
    if (isProd) {
      return VERIFIED_REAL_HOME_CLINICS.filter(function (c) {
        return !cityName || c.city === cityName;
      });
    }
    var cityPreview = INTERNAL_PREVIEW_HOME_CLINICS.filter(function (c) {
      return !cityName || c.city === cityName;
    });
    var realInCity = VERIFIED_REAL_HOME_CLINICS.filter(function (c) {
      return !cityName || c.city === cityName;
    });
    var realOther = VERIFIED_REAL_HOME_CLINICS.filter(function (c) {
      return Boolean(cityName && c.city !== cityName && c.homeFeatured);
    });
    // 若当前城市存在已核验真实机构则优先展示；在成都等内部体验城市先呈现完整可约体验机构卡，并将已核验真实机构保留在同一轮播中
    if (realInCity.length) {
      return realInCity.concat(cityPreview);
    }
    return cityPreview.concat(realOther);
  }

  global.BYKYHomeData = {
    getHomeClinics: getHomeClinics,
    VERIFIED_REAL_HOME_CLINICS: VERIFIED_REAL_HOME_CLINICS
  };
})(typeof window !== 'undefined' ? window : globalThis);
