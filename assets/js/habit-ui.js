/* ==========================================================================
 * 百医可依 · 每日好习惯与岁时印记册共享 UI 组件 (habit-ui.js) V3.1
 * 暴露全局命名空间 window.BykyHabitUI
 * - 动态实像素非拉伸宋式弧形外框渲染器 (mountSongFrame)
 * - 首页与节气详情页共用同一每日好习惯组件 (mountHabitWidget)
 * - 首页与节气详情页共用同一岁时印记册底部弹窗 (openHistoryModal)
 * - 动态文本一律使用 textContent 渲染，杜绝 HTML 拼接注入
 * ========================================================================== */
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

  /* ========================================================================
   * 1. 纯净宋式海棠双细线外框已由 CSS border-image 九宫格原生实现，保留兼容空函数
   * ======================================================================== */
  function mountSongFrame() {
    return function destroy() { };
  }

  /* ========================================================================
   * 2. 每日好习惯共享交互组件 (mountHabitWidget)
   * ======================================================================== */
  function mountHabitWidget(container, options) {
    if (!container) return { render: function () { }, destroy: function () { } };
    var opts = options || {};
    var store = opts.store || root.BykyHabitStore;
    if (!store) return { render: function () { }, destroy: function () { } };

    var zone = document.createElement('div');
    zone.className = 'byky-habit-zone' + (opts.standalone ? ' is-standalone' : '');

    /* 头部：左「| 每日好习惯」+ 轻量进度胶囊「已点亮 X/4 / 今日满格 4/4」 + 右「我的记录 ›」 */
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

    /* 四枚宋瓷工笔圆章按钮 */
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

    /* 0/4–3/4 单行紧凑引导与过程鼓励（绝无第二行辅助说明） */
    var feedbackBox = document.createElement('div');
    feedbackBox.className = 'byky-habit-feedback';
    feedbackBox.setAttribute('role', 'status');
    feedbackBox.setAttribute('aria-live', 'polite');
    var feedbackMain = document.createElement('div');
    feedbackMain.className = 'byky-habit-feedback-main';
    feedbackBox.appendChild(feedbackMain);

    /* 4/4 满格小惊喜卡片 */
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

    /* 存储异常容错提示 */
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

  /* ========================================================================
   * 3. 共享「我的好习惯 · 岁时印记册」底部弹窗 (openHistoryModal)
   * ======================================================================== */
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

    /* 头部 */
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

    /* 空态/稀疏鼓励语 */
    var banner = document.createElement('div');
    banner.className = 'byky-history-banner';
    banner.hidden = true;

    /* 月历区 */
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

    /* 选中日期详情区 */
    var detail = document.createElement('div');
    detail.className = 'byky-day-detail';

    /* 可展开记录管理面板 */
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

    /* 渲染月历格（严格依据 completedCount 派生印记，0 项完全空白） */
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

    /* 图例（颜色+形状双重识别） */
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

    /* 选中日期详情 */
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

    /* 记录管理面板 */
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

    /* 首次打开定位至当前月份及今日 */
    var todayKey = store.getHistoryOverview().todayKey;
    var parts = todayKey.split('-');
    modalState.viewYear = parseInt(parts[0], 10);
    modalState.viewMonth = parseInt(parts[1], 10);
    modalState.selectedDateKey = todayKey;

    if (modalState.unsubStore) modalState.unsubStore();
    modalState.unsubStore = store.subscribe(function (ev) {
      if (!modalState.isOpen) return;
      if (ev && ev.type === 'dayChange') {
        /* 午夜跨日：更新今日高亮；若用户正在主动看历史月，不强制跳回当前月 */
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
