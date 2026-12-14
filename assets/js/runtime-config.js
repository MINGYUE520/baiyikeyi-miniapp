/**
 * 百医可依 · 运行模式与接口边界配置 (runtime-config.js)
 * ------------------------------------------------------------------
 * 一套正式页面代码，支持两种独立运行模式：
 * - internal_preview：内部员工体验模式，加载集中管理的内部体验数据，禁止调用真实写入接口，
 *   所有预约与入驻提交仅完成格式与规则校验，不生成真实预约订单或真实交易。
 * - production：正式生产模式，仅通过真实业务接口获取数据，绝不加载体验数据，
 *   亦绝不因接口异常静默回退至体验数据。
 *
 * 部署切换方式：由运维/技术人员在发布包中修改本文件或部署前注入 window.__BYKY_DEPLOY_CONFIG__，
 * 居民端界面不提供任何模式切换按钮。
 */
(function (global) {
  'use strict';

  var injected = (global && global.__BYKY_DEPLOY_CONFIG__ && typeof global.__BYKY_DEPLOY_CONFIG__ === 'object')
    ? global.__BYKY_DEPLOY_CONFIG__
    : {};

  var mode = injected.dataMode === 'production' ? 'production' : 'internal_preview';

  var config = {
    dataMode: mode,
    allowFallbackToPreview: false,
    apiBaseUrl: typeof injected.apiBaseUrl === 'string' ? injected.apiBaseUrl.trim() : '',
    bookingWriteEnabled: mode === 'production' && injected.bookingWriteEnabled === true,
    onboardingWriteEnabled: mode === 'production' && injected.onboardingWriteEnabled === true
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
