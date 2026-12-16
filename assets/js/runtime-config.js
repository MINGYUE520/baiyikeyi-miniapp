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
