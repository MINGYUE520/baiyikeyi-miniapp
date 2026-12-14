/**
 * 百医可依 · 统一可预约时间与预约状态计算模块（V2.5）
 *
 * 职责边界：
 * 1. 全站统一使用 Asia/Shanghai（UTC+8）北京时间基准计算最近有效可预约号源/时段。
 * 2. 供首页热门机构、首页中医·治未病、首页养生保健、找机构·医疗机构与找机构·养生保健共用。
 * 3. 严禁以机构营业时间推断最早可约时间，严禁以医师上班时间代替剩余号源，
 *    严禁将今日预约时间简单加一天作为明日可约时间，严禁为仅有时段（上午/下午）的数据编造精确分钟。
 * 4. 严禁将数据获取失败或未开通线上预约伪装为「今日无出诊」或「暂无可预约号源」。
 */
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
      // 支持无时区后缀的 YYYY-MM-DD HH:mm(:ss) 或 YYYY-MM-DDTHH:mm(:ss)，按北京时间解析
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

  /**
   * 获取当前北京时间（Asia/Shanghai）。
   * 支持显式传入 nowInput，或在测试环境中通过 global.__BYKY_TEST_NOW__ / URL 参数 __bykyNow 注入可控时间。
   */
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

  /**
   * 本周末 / 最近周末允许的 dayOffset 列表（严格满足 V2.5 第 10 节边界）：
   * - 周一至周五：即将到来的周六与周日
   * - 周六：本周六（0）与本周日（1），绝不混入下周末
   * - 周日：仅本周日（0），绝不混入下周末
   */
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
        // 周一至周六映射到本周六；若今天已是周日，周六相对号源指向下周六（+6天，默认视窗有效但绝不计入「本周末」）
        delta = nowBj.weekday === 0 ? 6 : (6 - nowBj.weekday);
      }
    }

    if (delta === null) return null;
    return addDaysToBjDate(nowBj, delta);
  }

  /**
   * 解析并校验单条号源/时段在指定北京时间下的有效性。
   */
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

    // 1. 解析日期与精确时间/时段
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
      // 优先使用显式公历日期（除非显式标注为原型相对日期）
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

    // 2. 预约开放窗口校验
    var openMs = parseTimestampInput(slot.openAt || slot.bookingOpenAt);
    if (openMs !== null && nowBj.timestamp < openMs) {
      return baseFail('before_open_window');
    }

    // 3. 预约截止时间、预约提前量与服务开始时间校验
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

  /**
   * 按当前页面所选日期范围筛选有效号源，并按实际服务开始时间升序排列。
   */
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

    // 若 nowBj 跨年/跨日，确保排序已使用一致时间基准
    void nowBj;
    return list;
  }

  /**
   * 统一格式化最近有效可预约时间文案（严格符合 V2.5 第 08 节规范）：
   * - 精确分钟：
   *   - 周末筛选生效：周六09:30起可约 / 周日14:00起可约（必须含「起」字）
   *   - 今日有效：今日14:00起可约
   *   - 明日有效：明日09:00起可约
   *   - 其他日期：12月17日10:00起可约（跨年补年份，如 2027年1月2日10:00起可约）
   * - 仅上午/下午/晚间时段（绝不编造 09:00）：
   *   - 今日下午可约 / 明日上午可约 / 周六上午可约 / 12月17日上午可约
   */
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

  /**
   * 评估一组号源并取最近一条有效号源。
   */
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

  /**
   * 医疗机构 / 多医师排班统一状态解析（V2.5 第 06–10 节）：
   * 适用于：找机构·医疗机构、首页热门机构、其他医疗机构列表。
   */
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
        text: '暂无法获取预约信息',
        slotLabel: '',
        detailText: '暂无法获取预约信息，请点击重试',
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

    if (loadState === 'api_disconnected' || loadState === 'unconnected' || loadState === 'unavailable') {
      var confirmedOnline = cfg.onlineBookingEnabled === true;
      return {
        code: 'api_disconnected',
        doctorCount: 0,
        doctors: [],
        allDoctors: allDoctors,
        text: '预约信息暂不可用',
        slotLabel: '',
        detailText: confirmedOnline
          ? '该机构已开通线上预约，当前环境暂未连接实时排班接口，暂无法查询在线号源'
          : '当前环境暂未连接实时预约接口，暂无法获取最新排班与号源状态',
        ctaLabel: confirmedOnline ? '查排班' : '查看详情',
        ctaVariant: confirmedOnline ? 'secondary' : 'outline',
        ctaAction: confirmedOnline ? 'schedule' : 'detail',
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
        text: '暂未开通线上预约',
        slotLabel: '',
        detailText: '该机构暂未开通线上预约，可查看机构详情了解现场挂号方式',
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

    // 汇总医师索引与全部待评估号源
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

    // 统计今日真正有有效号源的出诊医师（严格按唯一 ID 去重，不将今日医师数拼接至明日/周末文案）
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

    if (validInRange.length > 0) {
      var earliest = validInRange[0];
      var slotLabel = formatEarliestSlotLabel(earliest, nowBj, dateRange);
      var text = slotLabel;
      var matchedDoctors = [];
      var matchedDoctorCount = 0;
      var code = 'future_bookable';
      var sortRank = 2;

      if (dateRange === 'weekend') {
        code = 'weekend_bookable';
        sortRank = 1;
        text = slotLabel;
      } else if (earliest.isToday) {
        code = 'today_bookable';
        sortRank = 1;
        if (todayBookableDoctors.length > 0) {
          matchedDoctors = todayBookableDoctors;
          matchedDoctorCount = todayBookableDoctors.length;
          text = '今日' + matchedDoctorCount + '位医师出诊 · ' + slotLabel;
        } else {
          text = slotLabel;
        }
      } else if (earliest.isTomorrow) {
        code = 'tomorrow_bookable';
        sortRank = 2;
        text = slotLabel;
      } else {
        code = 'future_bookable';
        sortRank = 3;
        text = slotLabel;
      }

      return {
        code: code,
        doctorCount: matchedDoctorCount,
        doctors: matchedDoctors,
        allDoctors: allDoctors,
        text: text,
        slotLabel: slotLabel,
        detailText: text,
        ctaLabel: '去预约',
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

    // 预约开放周期内（或所选日期范围内）无任何有效可预约号源
    return {
      code: 'no_slots',
      doctorCount: 0,
      doctors: [],
      allDoctors: allDoctors,
      text: '暂无可预约号源',
      slotLabel: '',
      detailText: '当前预约开放周期内暂无可预约号源，可查看医师排班计划',
      ctaLabel: '查排班',
      ctaVariant: 'secondary',
      ctaAction: 'schedule',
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

  /**
   * 单个养生保健项目的有效可预约状态计算（供首页养生保健项目频道与找机构养生门店聚合共用）。
   */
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

  /**
   * 找机构·养生保健门店卡片聚合状态（V2.5 第 04 节）：
   * - 仅统计真实已审核、上架、可公开展示的项目数 N
   * - 底部通栏：提供N项养生保健服务 + 去预约 ›
   * - 暂无可预约项目或未开通线上预约时，不展示误导性「去预约」按钮
   */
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

  /**
   * 跨日与号源截止自动校验调度器（避免高频轮询，仅在最近截止点/跨自然日及恢复前台时触发刷新）。
   */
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
