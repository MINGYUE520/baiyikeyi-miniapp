/* ==========================================================================
 * 百医可依 · 共享二十四节气服务 (SolarTermService) V3.1
 * 暴露全局命名空间 window.BykySolarTermService（兼容 Node CommonJS 单测）
 * - 年度交节时间表（香港天文台北京时间 UTC+08:00）独立于 24 节气内容表
 * - 统一时间戳判定，禁止按月/日硬编码，超范围明确降级不默认回退固定节气
 * - 独立监听北京时间自然日跨日、实际节气交接、pageshow 与 visibilitychange
 * ========================================================================== */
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

  /* 独立年度交节时间表（按北京时间精确交节时刻升序，含 2025/2028 跨年边界） */
  var RAW_TRANSITIONS = [
    /* 2025 跨年边界（支撑 2026-01-01 至 2026-01-05 16:22） */
    { year: 2025, id: 'dongzhi',     at: '2025-12-21T23:03:00+08:00' },
    /* 2026 年二十四节气 */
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
    /* 2027 年二十四节气 */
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
    /* 2028 跨年结束边界 */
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

  /* 辅助生成其他 23 节气的核心问题解读（明确区分传统医学文化与现代健康科普，非医疗建议） */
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

  /* 24 节气内容与资产映射表（独立于交节时间表，避免每年重复维护） */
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
    /* 大雪视觉与内容母版（严格对齐节气视觉规范与 V3.1 指令） */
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

  /* ========================================================================
   * 北京时间（Asia/Shanghai）日期与格式工具（严禁使用 toISOString().slice(0,10)）
   * ======================================================================== */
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
    /* 兜底：显式按 UTC+8 偏移计算，不依赖系统本地时区 */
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
    /* 次日 00:00:00+08:00 对应 UTC 时间 */
    return Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0) - 8 * 3600 * 1000;
  }

  function getNextBeijingMidnightMs(input) {
    var nowTs = toTimestamp(input);
    return Math.max(250, getNextBeijingMidnightTs(nowTs) - nowTs + 150);
  }

  /* ========================================================================
   * 节气查询与判定（严格时间戳比较 + 超范围显式降级）
   * ======================================================================== */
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
    /* 二分/倒序查找最后一个 cur.ts <= ts 的区间 */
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
    /* 若指定年份无匹配，尝试当前真实年份或 2026 */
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

  /* ========================================================================
   * 运行时状态机与生命周期监听（北京时间午夜 + 节气交接独立调度）
   * ======================================================================== */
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
      /* 1) 独立调度下一次北京时间自然日 00:00（上限 6 小时，防休眠漂移） */
      var msToMidnight = Math.min(getNextBeijingMidnightMs(nowTs), 6 * 3600 * 1000);
      midnightTimer = setTimeout(function () { checkNow('midnight-timer'); }, msToMidnight);
      /* 2) 独立调度下一次精确交节时刻（上限 6 小时） */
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
