/* ==========================================================================
 * 百医可依 · 统一每日好习惯数据层 (HabitStore) V3.1
 * 暴露全局命名空间 window.BykyHabitStore（兼容 Node CommonJS 单测）
 * - 唯一运行时文案来源：window.BykyHabitCopyData（habit-copy-data.js）
 * - 唯一自然日键：Asia/Shanghai 北京时间 YYYY-MM-DD
 * - 实时派生完成度、日历印记（0/1-3/4）与奖励可见态，杜绝幽灵印记
 * - 幂等迁移旧版 byky-habits-* 与 byky-season-habits-v1，清除防复活且绝不调用 localStorage.clear()
 * - 全量存储异常容错降级内存态，支持 pageshow / visibilitychange / storage / 跨日与交节监听
 * ========================================================================== */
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
      /* UTC+8 兜底，禁止使用 toISOString().slice(0,10) */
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
          /* 损坏 JSON 不阻断启动 */
        }
      }

      /* 幂等旧数据迁移：仅当未被清除阻断时扫描旧键 */
      var meta = readMigrationMeta();
      var migratedAny = false;
      if (!meta.blockLegacyMigration) {
        var todayKey = getTodayDateKey();
        var listed = safeListKeys();
        if (listed.ok) {
          /* 1) 扫描 byky-habits-YYYY-M-D */
          for (var k = 0; k < listed.keys.length; k++) {
            var storageKey = listed.keys[k];
            var match = LEGACY_DATE_RE.exec(storageKey);
            if (!match) continue;
            var dateKey = match[1] + '-' + pad2(parseInt(match[2], 10)) + '-' + pad2(parseInt(match[3], 10));
            if (!isValidDateKey(dateKey) || dateKey > todayKey) continue;
            if (nextState.records[dateKey]) continue; /* 严禁覆盖新版已存在日期 */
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
              /* 跳过损坏旧版 JSON */
            }
          }
        }

        /* 2) 扫描旧节气详情页 byky-season-habits-v1 */
        var seasonRes = safeGetItem(LEGACY_SEASON_KEY);
        if (seasonRes.ok && seasonRes.value) {
          try {
            var seasonMap = JSON.parse(seasonRes.value);
            if (seasonMap && typeof seasonMap === 'object' && !Array.isArray(seasonMap)) {
              var sDates = Object.keys(seasonMap);
              for (var s = 0; s < sDates.length; s++) {
                var dk = sDates[s];
                if (!isValidDateKey(dk) || dk > todayKey) continue;
                if (nextState.records[dk]) continue; /* 不覆盖新版记录 */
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
            /* 跳过损坏旧版 JSON */
          }
        }
      }

      var prevSnapshot = JSON.stringify(state);
      state = nextState;

      if (migratedAny) {
        /* 先写入新版并验证成功，再写入迁移完成标记 */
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

    /* ======================================================================
     * 文案池筛选、规范化去重与无放回轮换算法（严格对齐文案库 V3.1 6.2 & 6.3）
     * ====================================================================== */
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
      var rawTiers = [[], [], []]; /* 0: term, 1: season, 2: general */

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

      /* 跨级 ID 与规范化文本去重（高优先级保留） */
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
      /* 清理已失效 ID，保留文本去重直至本轮结束 */
      rot.seenQuoteIds = rot.seenQuoteIds.filter(function (id) { return Boolean(built.validIdSet[id]); });

      var picked = null;
      for (var t = 0; t < built.tiers.length; t++) {
        if (!built.tiers[t].length) continue;
        /* 优先本轮未展示项；若该最高优先池均已展示，则仍在该最高优先池中避免相邻重复 */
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
        /* 全部候选池为空：使用内置兜底，不写入随机轮换 */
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

      /* 同一轮内：按节气 -> 季节 -> 通用依次查找未展示且不与当前重复的候选 */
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

      /* 本轮耗尽：重置本轮 seen 集合，新一轮首句严格排除当前 ID 与当前规范化文本 */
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

      /* 规则：主动点亮至 1/4、2/4、3/4 时，优先从 V3.1 正式文案库选择符合当前完成数量及刚点亮习惯的专属文案；无专属文案时回退到对应完成数量的过程文案池 */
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

    /* ======================================================================
     * 核心写操作：点亮/撤销习惯、换一句、清除全部记录
     * ====================================================================== */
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

      /* 严格在更新布尔状态前读取原始状态，锁定明确操作类型：false→true 为 light，true→false 为 unlight */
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
            /* 满格后撤销再恢复：恢复当日原满格寄语，不重复触发首次庆祝 */
            rec.rewardUnlocked = true;
            shouldCelebrate = false;
          }
        }
      } else {
        rec.lastActionType = 'unlight';
        rec.lastHabitType = habitType;
        rec.processQuoteId = null;
        rec.processQuoteText = null;
        /* 满格后撤销：内部保留 quoteId / quoteText / celebrationShown，绝不擦除 */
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
        /* 1) 先写入防复活标记，阻断旧数据重新迁移 */
        var guardMeta = {
          version: SCHEMA_VERSION,
          blockLegacyMigration: true,
          clearedAt: new Date().toISOString()
        };
        if (!safeSetItem(MIGRATION_KEY, JSON.stringify(guardMeta))) {
          clearOk = false;
        }

        /* 2) 删除新版数据与确属本功能的旧键（严禁调用 localStorage.clear()） */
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

        /* 3) 校验清除结果 */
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

      /* 4) 仅在验证清除成功后清空内存并通知全部订阅者 */
      transientUndoAllDate = null;
      state = createEmptyStore(getCopyData().version || '3.1.0');
      clearStorageWarning();
      emit({ type: 'clear' });
      return { ok: true, message: ui.clearSuccess || '已清除本设备上的全部好习惯记录。' };
    }

    /* ======================================================================
     * 视图读取 API（只读派生，绝不在读取时触发随机抽取）
     * ====================================================================== */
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
          /* 旧迁移当日满格但缺寄语快照：展示兜底文案，不篡改旧快照 */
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

      var firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); /* 0=Sun..6=Sat */
      var mondayOffset = (firstDow + 6) % 7; /* 周一为首列 */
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
          markType: getMarkType(cnt) /* 严格按 completedCount 派生：0 必为 none */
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
          /* 旧记录缺少寄语快照：绝不伪造历史寄语 */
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

    /* ======================================================================
     * 跨页 / BFCache / 跨日 / 交节同步绑定
     * ====================================================================== */
    function handleStorageEvent(e) {
      if (!e || e.key === null || e.key === STORE_KEY || e.key === MIGRATION_KEY) {
        loadAndMigrate(false);
        emit({ type: 'storage' });
      }
    }

    function handlePageRestore(reason) {
      /* 仅当本地存储可读且含有效数据时同步，禁止存储降级态下清空内存记录或误触发撤销态 */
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
            /* 同日节气交接：不重置已点亮项，不新建日记录，不重抽已解锁寄语 */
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

    /* 初始化加载并迁移 */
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
