/**
 * 百医可依 · 「找机构」V2.0 主页面交互控制器 (institution-finder-controller.js)
 * ------------------------------------------------------------------
 * 覆盖核心规范：
 * - 搜索防抖 + 回车提交 + 清空 + 请求序号竞态防护
 * - 医疗机构 / 养生保健（非医疗）双分类切换与条件继承清理
 * - 行政区 / 医疗体系 / 服务类别快捷弹层 + 草稿隔离高级筛选弹窗
 * - 城市搜索 + 按省份分组 + 区分手动选择与定位授权城市
 * - 分页加载（加载更多 / 到底提示 / 失败重试）+ 7 态排班重查
 * - 详情滑出子视图 + 实时余号二次校验预约 + 返回保活状态与滚动位置
 */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function $(id) {
    return document.getElementById(id);
  }

  function mountInstitutionFinder() {
    var svc = global.BYKYInstitutionService;
    var cardUI = global.BYKYClinicCard;
    if (!svc || !cardUI) return;

    var sp = new URLSearchParams(global.location.search || '');
    var hasExplicitUrl = Boolean(
      sp.get('category') || sp.get('domain') || sp.get('ethnic') ||
      sp.get('system') || sp.get('from') || sp.get('keyword') ||
      sp.get('city') || sp.get('simCardStates') || sp.get('simState')
    );

    var snapshot = !hasExplicitUrl ? svc.loadFinderSnapshot() : null;
    var initDomain = 'medical';
    var urlCat = (sp.get('category') || sp.get('domain') || '').toLowerCase();
    var urlFrom = (sp.get('from') || '').toLowerCase();
    var urlEthnic = sp.get('ethnic') || sp.get('system') || '';

    if (urlCat === 'wellness' || urlFrom === 'wellness') {
      initDomain = 'wellness';
    } else if (urlCat === 'medical' || urlFrom === 'tcm' || urlFrom === 'preventive-care' || urlFrom === 'hot_clinics' || urlEthnic) {
      initDomain = 'medical';
    } else if (snapshot && (snapshot.domain === 'medical' || snapshot.domain === 'wellness')) {
      initDomain = snapshot.domain;
    }

    var cityInfo = svc.getInitialCity(sp.get('city') || (snapshot && !sp.get('city') ? snapshot.city : ''));
    var initSystem = urlEthnic
      ? svc.normalizeSystemParam(urlEthnic)
      : (snapshot && initDomain === 'medical' ? (snapshot.medicalSystem || 'all') : 'all');

    var WELLNESS_QUICK_CATS = ['wellness_tuina', 'wellness_moxibustion', 'wellness_foot'];

    /* V2.4：医疗时间筛选仅支持 all / today / weekend；养生频道不保留时间筛选 */
    function sanitizeQuickDateRange(rawVal, domain) {
      if (domain === 'wellness') return 'all';
      return (rawVal === 'today' || rawVal === 'weekend') ? rawVal : 'all';
    }

    var initLocState = svc.getLocationState();
    var initDistSort = Boolean(
      initDomain === 'medical' &&
      initLocState && initLocState.status === 'granted' &&
      (sp.get('sortBy') === 'distance' || (snapshot && snapshot.sortByDistance))
    );

    var state = {
      domain: initDomain,
      city: cityInfo.city,
      district: (snapshot && !sp.get('city') ? snapshot.district : '') || sp.get('district') || '全城',
      medicalSystem: initDomain === 'medical' ? initSystem : 'all',
      institutionType: (snapshot && initDomain === 'medical' && !urlEthnic) ? (snapshot.institutionType || 'all') : 'all',
      serviceCategory: (snapshot && initDomain === 'wellness') ? (snapshot.serviceCategory || 'all') : 'all',
      dateRange: sanitizeQuickDateRange(sp.get('dateRange') || (snapshot ? snapshot.dateRange : ''), initDomain),
      sortByDistance: initDistSort,
      maxDistanceKm: (snapshot && Number(snapshot.maxDistanceKm)) || 0,
      keyword: sp.get('keyword') || (snapshot && !hasExplicitUrl ? snapshot.keyword : '') || '',
      page: 1,
      pageSize: 6,
      simState: sp.get('simState') || '',
      simCardStates: sp.get('simCardStates') || '',
      scrollY: (snapshot && !hasExplicitUrl ? Number(snapshot.scrollY) || 0 : 0)
    };

    var validDistricts = svc.getCityDistricts(state.city);
    if (validDistricts.indexOf(state.district) === -1) state.district = '全城';

    var itemsCache = [];
    var currentMeta = { totalCount: 0, totalKnown: true, hasMore: false, cityHasAny: true, locGranted: false };
    var activeReqSeq = 0;
    var debounceTimer = null;
    var toastTimer = null;
    var sheetMode = '';
    var lastSheetTrigger = null;
    var activeDetailInst = null;
    var activeFocusProjectId = '';
    var detailOriginScroll = 0;
    var citySearchTerm = '';
    var cityPickerReturnToAdvanced = false;
    var pendingDistanceSortAfterAuth = false;
    var expandedProjectCards = Object.create(null);
    var draft = {};

    function persistSnapshot() {
      svc.saveFinderSnapshot({
        domain: state.domain,
        city: state.city,
        district: state.district,
        medicalSystem: state.medicalSystem,
        institutionType: state.institutionType,
        serviceCategory: state.serviceCategory,
        dateRange: state.dateRange,
        sortByDistance: state.sortByDistance,
        maxDistanceKm: state.maxDistanceKm,
        keyword: state.keyword,
        scrollY: global.scrollY || 0
      });
    }

    function showToast(msg) {
      var t = $('toast');
      if (!t) return;
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
    }

    function syncBodyScrollLock() {
      var ovOpen = $('overlay') && !$('overlay').hidden;
      var detOpen = $('detailView') && !$('detailView').hidden;
      document.body.style.overflow = (ovOpen || detOpen) ? 'hidden' : '';
    }

    /* ----------------------------------------------------------------
     * 1. 顶部与筛选 UI 同步渲染
     * ---------------------------------------------------------------- */
    function renderTopControls() {
      var isWell = state.domain === 'wellness';
      document.body.classList.toggle('is-wellness-mode', isWell);

      $('searchInput').value = state.keyword;
      $('searchInput').placeholder = isWell
        ? '搜养生馆或保健服务项目'
        : '搜机构、医师、科室或接诊方向';
      $('searchInput').setAttribute('aria-label', $('searchInput').placeholder);
      $('btnSearchClear').hidden = !state.keyword;

      $('tabMedical').classList.toggle('is-active', !isWell);
      $('tabMedical').setAttribute('aria-selected', String(!isWell));
      $('tabWellness').classList.toggle('is-active', isWell);
      $('tabWellness').setAttribute('aria-selected', String(isWell));

      /* V2.4：频道专属单行快捷操作区（医疗：今日可约/周末可约/距离优先/筛选；养生：推拿放松/养生艾灸/足浴按摩/筛选） */
      var loc = svc.getLocationState();
      var locGranted = Boolean(loc && loc.status === 'granted');
      if (!locGranted && state.sortByDistance) {
        state.sortByDistance = false;
      }

      $('qfMedicalGroup').hidden = isWell;
      $('qfWellnessGroup').hidden = !isWell;

      var extraCount = 0;
      if (state.district !== '全城') extraCount++;
      if (!isWell && state.institutionType !== 'all') extraCount++;
      if (isWell && state.serviceCategory !== 'all' && WELLNESS_QUICK_CATS.indexOf(state.serviceCategory) === -1) extraCount++;
      if (locGranted && state.maxDistanceKm > 0) extraCount++;

      var advBtn = $('btnAdvancedFilter');
      var dotEl = $('advCountDot');
      advBtn.classList.toggle('is-active', extraCount > 0);
      dotEl.hidden = extraCount === 0;
      if (extraCount > 0) dotEl.textContent = String(extraCount);

      $('btnTimeToday').classList.toggle('is-active', !isWell && state.dateRange === 'today');
      $('btnTimeToday').setAttribute('aria-pressed', String(!isWell && state.dateRange === 'today'));
      $('btnTimeWeekend').classList.toggle('is-active', !isWell && state.dateRange === 'weekend');
      $('btnTimeWeekend').setAttribute('aria-pressed', String(!isWell && state.dateRange === 'weekend'));
      $('btnDistSort').classList.toggle('is-active', !isWell && locGranted && state.sortByDistance);
      $('btnDistSort').setAttribute('aria-pressed', String(!isWell && locGranted && state.sortByDistance));

      var quickCatBtns = $('qfWellnessGroup').querySelectorAll('[data-quick-cat]');
      for (var qi = 0; qi < quickCatBtns.length; qi++) {
        var qBtn = quickCatBtns[qi];
        var isCatOn = isWell && state.serviceCategory === qBtn.dataset.quickCat;
        qBtn.classList.toggle('is-active', isCatOn);
        qBtn.setAttribute('aria-pressed', String(isCatOn));
      }

      /* 养生非医疗提示 */
      $('nonMedNotice').hidden = !isWell;
    }

    function renderActiveChips() {
      var wrap = $('activeChipsWrap');
      var chips = [];
      if (state.district !== '全城') chips.push({ key: 'district', label: state.district });
      if (state.domain === 'medical') {
        if (state.medicalSystem !== 'all') chips.push({ key: 'medicalSystem', label: '民族医：' + svc.getSystemDisplayLabel(state.medicalSystem) });
        if (state.institutionType !== 'all') chips.push({ key: 'institutionType', label: '类型：' + state.institutionType });
      } else {
        if (state.serviceCategory !== 'all' && WELLNESS_QUICK_CATS.indexOf(state.serviceCategory) === -1) {
          chips.push({ key: 'serviceCategory', label: svc.getWellnessCategoryLabel(state.serviceCategory) });
        }
      }
      var loc = svc.getLocationState();
      if (loc.status === 'granted' && state.maxDistanceKm > 0) {
        chips.push({ key: 'maxDistanceKm', label: state.maxDistanceKm + '公里内' });
      }
      if (state.keyword) chips.push({ key: 'keyword', label: '搜：' + state.keyword });

      if (!chips.length) {
        wrap.hidden = true;
        wrap.innerHTML = '';
        return;
      }
      wrap.hidden = false;
      wrap.innerHTML = chips.map(function (c) {
        return '<button class="cond-chip" type="button" data-remove-chip="' + esc(c.key) + '"><span>' + esc(c.label) + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button>';
      }).join('') + '<button class="cond-clear-link" type="button" id="btnResetInline">清空筛选</button>';
    }

    /* ----------------------------------------------------------------
     * 2. 查询数据与状态区分渲染（骨架屏 / 无结果 / 无城市数据 / 失败 / 分页）
     * ---------------------------------------------------------------- */
    function fetchList(append) {
      renderTopControls();
      renderActiveChips();

      var reqSeq = ++activeReqSeq;
      var listEl = $('instList');
      var footEl = $('paginationArea');

      if (!append) {
        state.page = 1;
        itemsCache = [];
        listEl.innerHTML = cardUI.renderSkeletonList(3);
        footEl.innerHTML = '';
      } else {
        footEl.innerHTML = '<div class="load-more-wrap"><span class="load-end-txt">正在加载更多机构…</span></div>';
      }

      svc.queryInstitutions({
        domain: state.domain,
        city: state.city,
        district: state.district,
        medicalSystem: state.medicalSystem,
        institutionType: state.institutionType,
        serviceCategory: state.serviceCategory,
        dateRange: state.domain === 'medical' ? state.dateRange : 'all',
        sortBy: (state.domain === 'medical' && state.sortByDistance) ? 'distance' : 'default',
        maxDistanceKm: state.maxDistanceKm,
        keyword: state.keyword,
        page: state.page,
        pageSize: state.pageSize,
        simState: state.simState,
        simCardStates: state.simCardStates
      }).then(function (res) {
        if (reqSeq !== activeReqSeq) return;

        if (!res || res.ok === false) {
          if (append) {
            footEl.innerHTML = '<div class="load-more-wrap"><button class="load-more-btn" type="button" id="btnLoadMoreRetry">加载失败，点击重试</button></div>';
            return;
          }
          listEl.innerHTML =
            '<section class="state-card is-error" role="alert" data-state="network_error">' +
              '<div class="state-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></svg></div>' +
              '<h2 class="state-title">暂时无法加载机构信息</h2>' +
              '<p class="state-desc">' + esc((res && res.message) || '请检查网络连接后重试。') + '</p>' +
              '<div class="state-actions">' +
                '<button class="state-btn is-primary" type="button" data-state-act="retryFetch">重新加载</button>' +
              '</div>' +
            '</section>';
          footEl.innerHTML = '';
          return;
        }

        currentMeta = {
          totalCount: res.totalCount,
          totalKnown: res.totalKnown !== false,
          hasMore: Boolean(res.hasMore),
          cityHasAny: res.cityHasAny !== false,
          locGranted: Boolean(res.locGranted)
        };

        var newItems = Array.isArray(res.items) ? res.items : [];
        if (append) {
          var existingIds = Object.create(null);
          itemsCache.forEach(function (it) { existingIds[it.id] = true; });
          newItems.forEach(function (it) {
            if (!existingIds[it.id]) itemsCache.push(it);
          });
        } else {
          itemsCache = newItems.slice();
        }

        if (!itemsCache.length) {
          footEl.innerHTML = '';
          var hasFilters = state.keyword || state.district !== '全城' || state.dateRange !== 'all' ||
            state.maxDistanceKm > 0 ||
            (state.domain === 'medical' ? (state.medicalSystem !== 'all' || state.institutionType !== 'all') : (state.serviceCategory !== 'all'));

          if (!currentMeta.cityHasAny && !hasFilters) {
            listEl.innerHTML =
              '<section class="state-card" data-state="city_empty">' +
                '<div class="state-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M12 2a8 8 0 0 0-8 8c0 5.2 8 12 8 12s8-6.8 8-12a8 8 0 0 0-8-8Z"/><circle cx="12" cy="10" r="3"/></svg></div>' +
                '<h2 class="state-title">当前城市暂未找到相关机构</h2>' +
                '<p class="state-desc">' + esc(state.city) + '的' + (state.domain === 'wellness' ? '养生保健' : '医疗') + '机构持续收录中，可切换至其他已覆盖城市查看。</p>' +
                '<div class="state-actions">' +
                  '<button class="state-btn is-primary" type="button" data-state-act="openCity">切换城市</button>' +
                '</div>' +
              '</section>';
          } else {
            listEl.innerHTML =
              '<section class="state-card" data-state="search_empty">' +
                '<div class="state-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></div>' +
                '<h2 class="state-title">暂未找到匹配机构</h2>' +
                '<p class="state-desc">试试调整关键词或筛选条件。</p>' +
                '<div class="state-actions">' +
                  '<button class="state-btn is-primary" type="button" data-state-act="clearFilters">清除筛选条件</button>' +
                '</div>' +
              '</section>';
          }
          persistSnapshot();
          return;
        }

        listEl.innerHTML = itemsCache.map(function (it) {
          return cardUI.renderCard(it, { locGranted: currentMeta.locGranted, expandedMap: expandedProjectCards });
        }).join('');

        if (currentMeta.hasMore) {
          footEl.innerHTML = '<div class="load-more-wrap"><button class="load-more-btn" type="button" id="btnLoadMore">加载更多机构</button></div>';
        } else {
          footEl.innerHTML = '<div class="load-more-wrap"><span class="load-end-txt">已显示全部 ' + itemsCache.length + ' 家机构</span></div>';
        }

        if (refreshScheduler) {
          refreshScheduler.scheduleNext(res.nextExpiryTimestamp);
        }

        if (state.scrollY > 0 && !append) {
          var targetY = state.scrollY;
          state.scrollY = 0;
          requestAnimationFrame(function () { global.scrollTo(0, targetY); });
        }
        persistSnapshot();
      });
    }

    function clearFiltersKeepContext() {
      state.keyword = '';
      state.district = '全城';
      state.medicalSystem = 'all';
      state.institutionType = 'all';
      state.serviceCategory = 'all';
      state.dateRange = 'all';
      state.maxDistanceKm = 0;
      fetchList(false);
    }

    /* ----------------------------------------------------------------
     * 3. 底部弹窗系统：城市选择 / 快捷选择器 / 高级筛选（草稿隔离）/ 排序
     * ---------------------------------------------------------------- */
    function openSheet(mode, title, bodyHtml, footHtml) {
      sheetMode = mode;
      if ($('overlay').hidden) lastSheetTrigger = document.activeElement;
      $('sheetTitle').textContent = title;
      $('sheetBody').innerHTML = bodyHtml;
      var footEl = $('sheetFoot');
      if (footHtml) {
        footEl.innerHTML = footHtml;
        footEl.hidden = false;
      } else {
        footEl.innerHTML = '';
        footEl.hidden = true;
      }
      $('overlay').hidden = false;
      syncBodyScrollLock();
      $('btnSheetClose').focus();
    }

    function closeSheet() {
      $('overlay').hidden = true;
      if (sheetMode === 'locAuth') {
        pendingDistanceSortAfterAuth = false;
      }
      sheetMode = '';
      syncBodyScrollLock();
      if (lastSheetTrigger && typeof lastSheetTrigger.focus === 'function') {
        lastSheetTrigger.focus();
      }
    }

    function renderCitySheetBody() {
      var loc = svc.getLocationState();
      var detectedCity = svc.getDetectedCity();
      var activeCity = (cityPickerReturnToAdvanced && draft.city) ? draft.city : state.city;
      var q = citySearchTerm.trim().toLowerCase();

      var locBox = loc.status === 'granted'
        ? '<div class="city-status-box"><small>当前定位城市</small><div class="city-status-val"><span>' + esc(detectedCity || '成都') + '</span><button class="city-status-act" type="button" data-pick-city="' + esc(detectedCity || '成都') + '">使用</button></div></div>'
        : '<div class="city-status-box"><small>当前定位状态</small><div class="city-status-val"><span>未开启定位</span><button class="city-status-act" type="button" data-city-auth="1">去开启</button></div></div>';

      var selectedBox = '<div class="city-status-box"><small>当前选择城市</small><div class="city-status-val"><span>' + esc(activeCity) + '</span></div></div>';

      var groupsHtml = svc.PROVINCE_CITIES.map(function (grp) {
        var matched = grp.cities.filter(function (c) {
          if (!q) return true;
          return c.name.toLowerCase().indexOf(q) !== -1 ||
            grp.province.toLowerCase().indexOf(q) !== -1 ||
            (c.pinyin && c.pinyin.toLowerCase().indexOf(q) !== -1);
        });
        if (!matched.length) return '';
        return (
          '<div class="prov-group">' +
            '<div class="prov-title">' + esc(grp.province) + '</div>' +
            '<div class="opt-grid">' +
              matched.map(function (c) {
                var active = c.name === activeCity;
                return '<button class="opt-btn' + (active ? ' is-active' : '') + '" type="button" data-pick-city="' + esc(c.name) + '">' + esc(c.name) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        );
      }).filter(Boolean).join('');

      if (!groupsHtml) {
        groupsHtml = '<p style="text-align:center;color:var(--color-text-muted);padding:16px 0">未找到匹配城市，请尝试其他关键词</p>';
      }

      return (
        '<div class="city-search-row">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>' +
          '<input id="citySearchInput" type="search" placeholder="搜索城市名或省份" value="' + esc(citySearchTerm) + '" autocomplete="off"/>' +
        '</div>' +
        '<div class="city-status-grid">' + locBox + selectedBox + '</div>' +
        '<div id="cityGroupsWrap">' + groupsHtml + '</div>'
      );
    }

    function openCitySheet(returnToAdvanced) {
      citySearchTerm = '';
      cityPickerReturnToAdvanced = Boolean(returnToAdvanced);
      var footHtml = cityPickerReturnToAdvanced
        ? '<button class="btn-reset" style="grid-column:1/-1" type="button" data-city-back="1">返回筛选</button>'
        : '';
      openSheet('city', '选择城市', renderCitySheetBody(), footHtml);
    }

    function openLocationAuthSheet() {
      var loc = svc.getLocationState();
      var retryHint = loc.status === 'denied'
        ? '<p style="font-size:12.5px;color:var(--color-text-muted);margin-top:8px">提示：此前已选择暂不授权定位，可前往系统位置设置开启或再次尝试授权。</p>'
        : '';
      openSheet(
        'locAuth',
        '位置信息授权说明',
        '<div style="padding:12px 13px;border-radius:12px;background:var(--color-bg-canvas);font-size:13.5px;line-height:1.6;color:var(--color-text-body)">' +
          '<strong style="display:block;color:var(--color-text-primary);margin-bottom:4px">「百医可依」申请使用您的位置信息</strong>' +
          '仅用于计算与机构的实际距离、启用距离优先排序与距离范围筛选。未授权定位时，仍可通过手动选择城市与行政区查找全部机构。' +
        '</div>' + retryHint,
        '<button class="btn-reset" type="button" data-loc-act="deny">暂不授权</button>' +
        '<button class="btn-confirm" type="button" data-loc-act="allow">允许定位</button>'
      );
    }

    /* V2.3：机构入驻与居民推荐机构轻量弹层（复用现有入驻流程与邀请分享能力） */
    function openOnboardingEntrySheet() {
      var bodyHtml =
        '<div class="partner-sheet-box">' +
          '<div class="partner-hero">' +
            '<h3 class="partner-hero-title">让家门口的就医更方便</h3>' +
            '<p class="partner-hero-sub">每多一家机构加入，就多一份就医便利。</p>' +
          '</div>' +
          '<div class="partner-card">' +
            '<div class="partner-card-title">我是机构管理者</div>' +
            '<p class="partner-card-desc">欢迎符合资质要求的医疗机构及合规养生保健机构加入百医可依，让居民更方便地找到您、预约服务。</p>' +
          '</div>' +
          '<p class="partner-footnote">入驻申请须依法提供机构执业资质或备案信息，并经平台人工核验审核通过后上线展示。</p>' +
        '</div>';
      var footHtml =
        '<button class="btn-confirm" style="grid-column:1/-1" type="button" data-go-onboarding="1">申请机构入驻</button>';
      openSheet('onboarding', '机构入驻', bodyHtml, footHtml);
    }

    function openRecommendEntrySheet() {
      var bodyHtml =
        '<div class="partner-sheet-box">' +
          '<div class="partner-hero">' +
            '<h3 class="partner-hero-title">推荐家门口的机构</h3>' +
            '<p class="partner-hero-sub">常去的中医馆、诊所或养生馆还没有入驻？欢迎推荐给我们，也让更多有需要的人能够方便地找到它。</p>' +
          '</div>' +
          '<div class="partner-card">' +
            '<p class="partner-card-desc" style="margin-top:0">将百医可依机构入驻邀请转发给您熟悉的机构管理者。</p>' +
          '</div>' +
        '</div>';
      var footHtml =
        '<button class="btn-confirm" style="grid-column:1/-1" type="button" data-share-invite="1">邀请机构入驻</button>';
      openSheet('recommend', '推荐机构', bodyHtml, footHtml);
    }

    function triggerInviteShare() {
      var inviteUrl = '';
      try {
        inviteUrl = new URL('../institution-onboarding/index.html?from=invite&city=' + encodeURIComponent(state.city), global.location.href).href;
      } catch (e) {
        inviteUrl = '../institution-onboarding/index.html?from=invite&city=' + encodeURIComponent(state.city);
      }
      var shareTitle = '邀请机构入驻百医可依';
      var shareText = '让家门口的就医更方便，欢迎符合资质要求的医疗机构及合规养生保健机构加入百医可依：' + inviteUrl;

      var isTouchMobile = Boolean(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
      if (isTouchMobile && global.navigator && typeof global.navigator.share === 'function') {
        global.navigator.share({ title: shareTitle, text: '让家门口的就医更方便，欢迎符合资质要求的医疗机构及合规养生保健机构加入百医可依。', url: inviteUrl })
          .then(function () {
            closeSheet();
            showToast('已调起系统分享');
          })
          .catch(function (err) {
            if (err && err.name === 'AbortError') return;
            copyInviteFallback(shareText);
          });
        return;
      }
      copyInviteFallback(shareText);
    }

    function copyInviteFallback(text) {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(text).then(function () {
          closeSheet();
          showToast('已复制机构入驻邀请链接，可转发给机构管理者');
        }).catch(function () {
          legacyCopyText(text);
        });
        return;
      }
      legacyCopyText(text);
    }

    function legacyCopyText(text) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        closeSheet();
        showToast('已复制机构入驻邀请链接，可转发给机构管理者');
      } catch (e) {
        closeSheet();
        showToast('请将机构入驻页面转发给您熟悉的机构管理者');
      }
    }

    /* 高级筛选弹窗（V2.3 精简：仅保留城市切换/行政区域/机构类型或服务类别/距离范围/开启定位；移除医疗体系与预约时间组） */
    function renderAdvancedBody() {
      var isWell = state.domain === 'wellness';
      var loc = svc.getLocationState();
      var locGranted = loc && loc.status === 'granted';
      var goldCls = isWell ? ' is-gold' : '';

      var draftCity = draft.city || state.city;
      var dists = svc.getCityDistricts(draftCity);
      var areaHtml =
        '<div class="filter-section">' +
          '<div class="filter-sec-head">' +
            '<span class="filter-sec-title">行政区域</span>' +
            '<button class="filter-city-btn" type="button" data-adv-city="1" aria-label="切换城市，当前：' + esc(draftCity) + '">' +
              '<svg aria-hidden="true"><use href="#ic-pin"/></svg>' +
              '<span>' + esc(draftCity) + '</span>' +
              '<svg class="ic-down" aria-hidden="true"><use href="#ic-down"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="opt-grid">' +
            dists.map(function (d) {
              return '<button class="opt-btn' + goldCls + (draft.district === d ? ' is-active' : '') + '" type="button" data-draft-field="district" data-draft-val="' + esc(d) + '">' + esc(d) + '</button>';
            }).join('') +
          '</div>' +
        '</div>';

      var domainHtml = '';
      if (!isWell) {
        domainHtml +=
          '<div class="filter-section">' +
            '<div class="filter-sec-head"><span class="filter-sec-title">机构类型</span></div>' +
            '<div class="opt-grid">' +
              svc.INSTITUTION_TYPES.map(function (t) {
                return '<button class="opt-btn' + (draft.institutionType === t.id ? ' is-active' : '') + '" type="button" data-draft-field="institutionType" data-draft-val="' + esc(t.id) + '">' + esc(t.label) + '</button>';
              }).join('') +
            '</div>' +
          '</div>';
      } else {
        var cats = svc.getWellnessCategories();
        domainHtml +=
          '<div class="filter-section">' +
            '<div class="filter-sec-head"><span class="filter-sec-title">服务类别</span></div>' +
            '<div class="opt-grid cols-2">' +
              cats.map(function (c) {
                return '<button class="opt-btn is-gold' + (draft.serviceCategory === c.id ? ' is-active' : '') + '" type="button" data-draft-field="serviceCategory" data-draft-val="' + esc(c.id) + '">' + esc(c.name) + '</button>';
              }).join('') +
            '</div>' +
          '</div>';
      }

      var distHtml =
        '<div class="filter-section">' +
          '<div class="filter-sec-head">' +
            '<span class="filter-sec-title">距离范围</span>' +
            (locGranted
              ? '<span class="filter-sec-note">按当前位置筛选</span>'
              : '<button class="loc-muted-btn" type="button" data-adv-loc="1">开启定位 ›</button>') +
          '</div>' +
          '<div class="opt-grid cols-2">' +
            svc.DISTANCE_OPTIONS.map(function (d) {
              var on = locGranted && Number(draft.maxDistanceKm) === d.id;
              return '<button class="opt-btn' + goldCls + (on ? ' is-active' : '') + '" type="button" ' + (!locGranted && d.id > 0 ? 'disabled ' : '') + 'data-draft-field="maxDistanceKm" data-draft-val="' + d.id + '">' + esc(d.label) + '</button>';
            }).join('') +
          '</div>' +
        '</div>';

      return areaHtml + domainHtml + distHtml;
    }

    function openAdvancedFilterSheet(keepDraft) {
      var loc = svc.getLocationState();
      if (!keepDraft) {
        draft = {
          city: state.city,
          district: state.district,
          institutionType: state.institutionType,
          serviceCategory: state.serviceCategory,
          maxDistanceKm: loc.status === 'granted' ? state.maxDistanceKm : 0
        };
      }
      cityPickerReturnToAdvanced = false;
      var title = state.domain === 'wellness' ? '养生保健筛选' : '医疗机构筛选';
      var footHtml =
        '<button class="btn-reset" type="button" data-adv-act="reset">重置</button>' +
        '<button class="btn-confirm" type="button" data-adv-act="apply">查看符合条件的机构</button>';
      openSheet('advanced', title, renderAdvancedBody(), footHtml);
    }

    /* ----------------------------------------------------------------
     * 4. 机构详情子视图与实时二次校验预约闭环
     * ---------------------------------------------------------------- */
    var activeHighlightDateIso = '';

    function renderDetailContent(inst, focusProjectId, highlightDateIso) {
      var isWell = inst.domain === 'wellness';
      var hours = cardUI.formatHoursText(inst.businessHours);
      var locGranted = svc.getLocationState().status === 'granted';
      var subMeta = isWell
        ? (inst.serviceCategoryNames && inst.serviceCategoryNames.length ? inst.serviceCategoryNames.join(' · ') : '养生保健服务（非医疗）')
        : cardUI.formatMedicalTypeBadge(inst);

      var noticeBanner = isWell
        ? '<div class="nonmed-notice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 10.5v5.5M12 7.5h.01"/></svg><span>本机构提供非医疗养生保健服务，不涉及疾病诊断、治疗或医疗功效承诺。</span></div>'
        : '';

      var phoneRow = inst.publicPhone
        ? '<div class="detail-kv-row"><span class="detail-kv-k">联系电话</span><span class="detail-kv-v"><a class="detail-tel" href="tel:' + esc(inst.publicPhone.replace(/[^\d]/g, '')) + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M4.2 2.4h2.1l1 2.7-1.3 1a8.2 8.2 0 0 0 3.9 3.9l1-1.3 2.7 1v2.1a1.2 1.2 0 0 1-1.2 1.2C7.2 13 3 8.8 3 3.6a1.2 1.2 0 0 1 1.2-1.2Z"/></svg>' + esc(inst.publicPhone) + '</a></span></div>'
        : '';

      var scheduleSectionHtml = '';
      if (inst.schedule.code === 'schedule_error') {
        scheduleSectionHtml =
          '<section class="detail-card" id="detailScheduleSection">' +
            '<h3>' + (isWell ? '项目可约时段' : '出诊与号源信息') + '</h3>' +
            '<p style="font-size:13.5px;color:var(--color-gold-deep)">暂无法获取预约信息，请稍后重试' + (inst.publicPhone ? '或拨打机构公开电话咨询。' : '。') + '</p>' +
            '<button class="state-btn is-primary" style="margin-top:12px" type="button" data-detail-retry="' + esc(inst.id) + '">重新查询</button>' +
          '</section>';
      } else if (inst.schedule.code === 'api_disconnected') {
        scheduleSectionHtml =
          '<section class="detail-card" id="detailScheduleSection">' +
            '<h3>预约信息说明</h3>' +
            '<p style="font-size:13.5px;color:var(--color-text-body);line-height:1.6">' + esc(inst.schedule.detailText || '当前环境暂未连接实时预约接口，暂无法获取最新排班与号源状态。') + '</p>' +
          '</section>';
      } else if (inst.schedule.code === 'not_opened') {
        scheduleSectionHtml =
          '<section class="detail-card" id="detailScheduleSection">' +
            '<h3>线上预约说明</h3>' +
            '<p style="font-size:13.5px;color:var(--color-text-body);line-height:1.6">该机构暂未开通线上预约' + (inst.publicPhone ? '，您可拨打上方机构联系电话咨询预约或前往机构现场了解。' : '，可前往机构地址现场咨询。') + '</p>' +
          '</section>';
      } else if (isWell) {
        var allProjs = inst.schedule.projects || [];
        var focusedProj = focusProjectId
          ? allProjs.find(function (p) { return p.projectId === focusProjectId; })
          : null;
        var displayProjs = focusedProj ? [focusedProj] : allProjs;

        var projsHtml = displayProjs.length
          ? displayProjs.map(function (p) {
              var unit = p.priceUnit || (p.packageCount > 1 ? (p.packageCount + '次') : '次');
              var priceLabel = (typeof p.priceYuan === 'number' && p.priceYuan > 0)
                ? ('¥' + p.priceYuan + '/' + unit)
                : '门店报价';
              var durationMeta = cardUI.formatProjectDurationNote(p);
              var slotsHtml = (p.slots || []).length
                ? (p.slots || []).map(function (sl) {
                    var full = sl.remainingCount <= 0;
                    return (
                      '<div class="slot-item">' +
                        '<div class="slot-item-info">' +
                          '<strong>' + esc(sl.dateLabel + ' ' + sl.timeLabel) + '</strong>' +
                          '<small>' + (full ? '该时段已约满' : '可约名额 ' + sl.remainingCount + ' 席' + (durationMeta ? ' · ' + esc(durationMeta) : '')) + '</small>' +
                        '</div>' +
                        '<button class="slot-btn' + (full ? ' is-full' : '') + '" type="button" ' +
                          (full ? 'disabled' : 'data-book-kind="wellness" data-book-project-id="' + esc(p.projectId) + '" data-book-inst-id="' + esc(p.institutionId || inst.institutionId || inst.id) + '" data-book-slot="' + esc(sl.slotId) + '" data-book-title="' + esc(p.projectName) + '" data-book-price="' + esc(priceLabel) + '" data-book-promo="' + esc(p.promoCondition || '') + '" data-book-pkg="' + esc(p.packageCount || 1) + '" data-book-label="' + esc(sl.dateLabel + ' ' + sl.timeLabel) + '" data-book-rem="' + sl.remainingCount + '"') + '>' +
                          (full ? '已约满' : '预约') +
                        '</button>' +
                      '</div>'
                    );
                  }).join('')
                : '<p style="font-size:12.5px;color:var(--color-text-muted)">该时段暂未开放可约名额</p>';

              return (
                '<div class="detail-doc-block" data-detail-project-id="' + esc(p.projectId) + '">' +
                  '<div class="detail-doc-head">' +
                    '<span class="detail-doc-name">' + esc(p.projectName) + (p.promoTag ? ' <span class="proj-promo-tag">' + esc(p.promoTag) + '</span>' : '') + '</span>' +
                    '<span class="detail-proj-price">' + esc(priceLabel) + '</span>' +
                  '</div>' +
                  (durationMeta ? '<p style="font-size:12.5px;color:var(--color-gold-deep);margin-bottom:4px">' + esc(durationMeta) + '</p>' : '') +
                  (p.serviceContent ? '<p style="font-size:12.5px;color:var(--color-text-body);margin-bottom:6px">' + esc(p.serviceContent) + '</p>' : '') +
                  (p.promoCondition ? '<p style="font-size:12px;color:var(--color-text-muted);margin-bottom:8px">说明：' + esc(p.promoCondition) + '</p>' : '') +
                  slotsHtml +
                '</div>'
              );
            }).join('')
          : '<p style="font-size:13.5px;color:var(--color-text-muted)">近期暂无可约项目时段</p>';

        var enterHomeHtml = focusedProj
          ? '<button class="inst-home-entry-btn" type="button" id="btnEnterInstHome" data-enter-inst-home="' + esc(inst.institutionId || inst.id) + '" data-store-id="' + esc(inst.id) + '">' +
              '<span class="inst-home-entry-left">' +
                '<span class="inst-home-entry-ico" aria-hidden="true"><svg><use href="#ic-house"/></svg></span>' +
                '<span class="inst-home-entry-copy">' +
                  '<strong>进入机构首页</strong>' +
                  '<span>查看机构介绍及全部服务项目</span>' +
                '</span>' +
              '</span>' +
              '<svg class="inst-home-entry-arrow" aria-hidden="true"><use href="#ic-right"/></svg>' +
            '</button>'
          : '';

        scheduleSectionHtml =
          '<section class="detail-card" id="detailScheduleSection">' +
            '<h3>' + (focusedProj ? '预约指定项目（已选定）' : ('全部服务项目（' + allProjs.length + ' 项）')) + '</h3>' +
            projsHtml +
            enterHomeHtml +
          '</section>';
      } else {
        var docs = inst.schedule.allDoctors || [];
        var docsHtml = docs.length
          ? docs.map(function (doc) {
              var slotsHtml = (doc.slots || []).length
                ? doc.slots.map(function (sl) {
                    var full = sl.remainingCount <= 0;
                    var expired = !full && sl.isValidNow === false;
                    var disabled = full || expired;
                    var feeTxt = sl.resolvedFeeText ? (' · ' + sl.resolvedFeeText) : '';
                    var displayLabel = sl.detailFullLabel || (sl.dateLabel + ' ' + sl.timeLabel);
                    var periodTxt = sl.period ? ('（' + sl.period + '）') : '';
                    var isMatchedEarliest = Boolean(!disabled && highlightDateIso && sl.dateIso === highlightDateIso);
                    var subNote = full
                      ? '号源已约满'
                      : (expired ? '已过预约截止时间' : ('余 ' + sl.remainingCount + ' 席' + esc(feeTxt)));
                    var btnTxt = full ? '已约满' : (expired ? '已截止' : '预约');
                    return (
                      '<div class="slot-item' + (isMatchedEarliest ? ' is-highlight' : '') + '"' + (sl.dateIso ? ' data-slot-date="' + esc(sl.dateIso) + '"' : '') + '>' +
                        '<div class="slot-item-info">' +
                          '<strong>' + esc(displayLabel + periodTxt) + (isMatchedEarliest ? ' <span class="slot-soon-tag">最近可约</span>' : '') + '</strong>' +
                          '<small>' + subNote + '</small>' +
                        '</div>' +
                        '<button class="slot-btn' + (disabled ? ' is-full' : '') + '" type="button" ' +
                          (disabled ? 'disabled' : 'data-book-kind="medical" data-book-slot="' + esc(sl.slotId) + '" data-book-title="' + esc(doc.name + ' · ' + (doc.title || '医师')) + '" data-book-label="' + esc(displayLabel) + '" data-book-rem="' + sl.remainingCount + '"') + '>' +
                          btnTxt +
                        '</button>' +
                      '</div>'
                    );
                  }).join('')
                : '<p style="font-size:12.5px;color:var(--color-text-muted)">暂无开放排班</p>';

              return (
                '<div class="detail-doc-block">' +
                  '<div class="detail-doc-head">' +
                    '<span class="detail-doc-name">' + esc(doc.name) + ' <span style="font-weight:500;font-size:13px;color:var(--color-text-body)">' + esc(doc.title || '') + '</span></span>' +
                    (doc.experienceText ? '<span class="detail-doc-sub">' + esc(doc.experienceText) + '</span>' : '') +
                  '</div>' +
                  (doc.directions && doc.directions.length ? '<p style="font-size:12.5px;color:var(--color-text-body);margin-bottom:8px">接诊方向：' + esc(doc.directions.join('、')) + '</p>' : '') +
                  slotsHtml +
                '</div>'
              );
            }).join('')
          : '<p style="font-size:13.5px;color:var(--color-text-muted)">暂无已公开可约医师排班</p>';

        scheduleSectionHtml =
          '<section class="detail-card" id="detailScheduleSection" data-target-date="' + esc(highlightDateIso || '') + '">' +
            '<h3>出诊医师与可约排班</h3>' +
            docsHtml +
            '<button class="btn-reset" style="width:100%;margin-top:12px" type="button" id="btnGoMedicalPage">在中医·治未病频道查找该机构医师 ›</button>' +
          '</section>';
      }

      var coverSrc = inst.coverPhotoUrl || inst.logoUrl || (isWell ? svc.WELLNESS_PLACEHOLDER_LOGO : svc.CLINIC_PLACEHOLDER_LOGO);
      var coverPosStyle = inst.coverPhotoPosition ? ' style="object-position:' + esc(inst.coverPhotoPosition) + '"' : '';
      var coverHtml = inst.coverPhotoUrl
        ? '<img class="inst-cover-img" src="' + esc(coverSrc) + '"' + coverPosStyle + ' alt="' + esc(inst.name) + '"/>'
        : '<img class="inst-cover-logo" src="' + esc(coverSrc) + '" alt="' + esc(inst.name) + '"/>';

      $('detailNavTitle').textContent = focusProjectId ? '项目预约' : (isWell ? '机构首页' : '医疗机构详情');
      $('detailView').setAttribute('data-institution-id', inst.institutionId || inst.id);
      $('detailScroll').innerHTML =
        noticeBanner +
        '<section class="detail-card">' +
          '<div class="detail-hero-row">' +
            '<div class="inst-cover" style="width:84px;flex:0 0 84px;min-height:84px">' + coverHtml + '</div>' +
            '<div class="inst-info">' +
              '<div class="inst-name-row"><h2 class="inst-name" style="-webkit-line-clamp:3">' + esc(inst.name) + '</h2>' + (isWell ? '<span class="inst-nonmed-badge">非医疗</span>' : (subMeta ? '<span class="inst-attr-badge">' + esc(subMeta) + '</span>' : '')) + '</div>' +
              (locGranted && inst.distanceText ? '<p class="inst-meta-line is-addr" style="margin-top:2px"><span class="inst-dist-text">距您 ' + esc(inst.distanceText) + '</span></p>' : '') +
              (inst.verified ? '<p style="margin-top:4px;font-size:12px;color:var(--color-gold-deep)">已完成机构信息与资质核验（不代表医疗质量或疗效承诺）</p>' : '') +
            '</div>' +
          '</div>' +
          '<div class="detail-kv">' +
            (inst.address ? '<div class="detail-kv-row"><span class="detail-kv-k">机构地址</span><span class="detail-kv-v">' + esc(inst.address) + '</span></div>' : '') +
            (hours.visible ? '<div class="detail-kv-row"><span class="detail-kv-k">营业时间</span><span class="detail-kv-v">' + esc(hours.text) + '</span></div>' : '') +
            phoneRow +
            (inst.allTags && inst.allTags.length ? '<div class="detail-kv-row"><span class="detail-kv-k">' + (isWell ? '服务项目' : '接诊方向') + '</span><span class="detail-kv-v">' + esc(inst.allTags.join(' · ')) + '</span></div>' : '') +
          '</div>' +
        '</section>' +
        scheduleSectionHtml;
    }

    function openDetail(instId, scrollToSchedule, focusProjectId, highlightDateIso) {
      var found = itemsCache.find(function (it) { return it.id === instId; });
      if (!found) return;
      detailOriginScroll = global.scrollY || 0;
      activeFocusProjectId = focusProjectId || '';
      activeHighlightDateIso = highlightDateIso || (found.schedule && found.schedule.earliestDateIso) || '';
      var matchCtx = { keyword: state.keyword, serviceCategory: state.serviceCategory, dateRange: state.dateRange };
      activeDetailInst = svc.refreshSingleInstitution(instId, found.domain, state.dateRange, matchCtx) || found;
      renderDetailContent(activeDetailInst, activeFocusProjectId, activeHighlightDateIso);
      $('detailView').hidden = false;
      syncBodyScrollLock();
      if (scrollToSchedule || activeFocusProjectId) {
        setTimeout(function () {
          var el = $('detailScheduleSection');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      } else {
        $('detailScroll').scrollTop = 0;
      }
    }

    function closeDetail() {
      $('detailView').hidden = true;
      syncBodyScrollLock();
      activeDetailInst = null;
      activeFocusProjectId = '';
      activeHighlightDateIso = '';
      global.scrollTo(0, detailOriginScroll);
      persistSnapshot();
    }

    /* ----------------------------------------------------------------
     * 5. 事件绑定
     * ---------------------------------------------------------------- */
    $('btnOnboardingEntry').addEventListener('click', openOnboardingEntrySheet);
    $('btnRecommendEntry').addEventListener('click', openRecommendEntrySheet);
    $('btnAdvancedFilter').addEventListener('click', function () { openAdvancedFilterSheet(false); });

    $('tabMedical').addEventListener('click', function () {
      if (state.domain === 'medical') return;
      state.domain = 'medical';
      state.serviceCategory = 'all';
      state.dateRange = 'all';
      state.page = 1;
      fetchList(false);
    });

    $('tabWellness').addEventListener('click', function () {
      if (state.domain === 'wellness') return;
      state.domain = 'wellness';
      state.medicalSystem = 'all';
      state.institutionType = 'all';
      state.dateRange = 'all';
      state.sortByDistance = false;
      state.page = 1;
      fetchList(false);
    });

    $('btnTimeToday').addEventListener('click', function () {
      state.dateRange = state.dateRange === 'today' ? 'all' : 'today';
      fetchList(false);
    });
    $('btnTimeWeekend').addEventListener('click', function () {
      state.dateRange = state.dateRange === 'weekend' ? 'all' : 'weekend';
      fetchList(false);
    });
    $('btnDistSort').addEventListener('click', function () {
      if (state.sortByDistance) {
        state.sortByDistance = false;
        fetchList(false);
        return;
      }
      var loc = svc.getLocationState();
      if (loc && loc.status === 'granted' && loc.coords) {
        state.sortByDistance = true;
        fetchList(false);
        return;
      }
      pendingDistanceSortAfterAuth = true;
      openLocationAuthSheet();
    });

    $('qfWellnessGroup').addEventListener('click', function (e) {
      var catBtn = e.target.closest('[data-quick-cat]');
      if (!catBtn) return;
      var cid = catBtn.dataset.quickCat;
      state.serviceCategory = state.serviceCategory === cid ? 'all' : cid;
      fetchList(false);
    });

    $('searchInput').addEventListener('input', function () {
      var val = $('searchInput').value;
      $('btnSearchClear').hidden = !val;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        var nextKw = String(val || '').trim();
        if (nextKw !== state.keyword) {
          state.keyword = nextKw;
          fetchList(false);
        }
      }, 260);
    });

    $('btnSearchClear').addEventListener('click', function () {
      clearTimeout(debounceTimer);
      $('searchInput').value = '';
      $('btnSearchClear').hidden = true;
      state.keyword = '';
      fetchList(false);
      $('searchInput').focus();
    });

    $('searchForm').addEventListener('submit', function (e) {
      e.preventDefault();
      clearTimeout(debounceTimer);
      state.keyword = String($('searchInput').value || '').trim();
      fetchList(false);
    });

    $('activeChipsWrap').addEventListener('click', function (e) {
      if (e.target && e.target.id === 'btnResetInline') {
        clearFiltersKeepContext();
        return;
      }
      var chip = e.target.closest('[data-remove-chip]');
      if (!chip) return;
      var k = chip.dataset.removeChip;
      if (k === 'district') state.district = '全城';
      else if (k === 'medicalSystem') state.medicalSystem = 'all';
      else if (k === 'institutionType') state.institutionType = 'all';
      else if (k === 'serviceCategory') state.serviceCategory = 'all';
      else if (k === 'dateRange') state.dateRange = 'all';
      else if (k === 'maxDistanceKm') state.maxDistanceKm = 0;
      else if (k === 'keyword') state.keyword = '';
      fetchList(false);
    });

    $('instList').addEventListener('click', function (e) {
      var projToggle = e.target.closest('[data-toggle-projects]');
      if (projToggle) {
        e.stopPropagation();
        var tid = projToggle.dataset.toggleProjects;
        expandedProjectCards[tid] = !expandedProjectCards[tid];
        var targetItem = itemsCache.find(function (it) { return it.id === tid; });
        var cardEl = projToggle.closest('.inst-card');
        if (targetItem && cardEl) {
          cardEl.outerHTML = cardUI.renderCard(targetItem, { locGranted: currentMeta.locGranted, expandedMap: expandedProjectCards });
        }
        return;
      }

      var projBookBtn = e.target.closest('[data-book-project]');
      if (projBookBtn && !projBookBtn.disabled) {
        e.stopPropagation();
        var pid = projBookBtn.dataset.bookProject;
        var iid = projBookBtn.dataset.instId;
        openDetail(iid, true, pid);
        return;
      }

      var cta = e.target.closest('[data-card-cta]');
      if (cta) {
        e.stopPropagation();
        var id = cta.dataset.cardCta;
        var act = cta.dataset.ctaAction;
        if (act === 'retry') {
          var targetCard = cta.closest('.inst-card');
          var txtEl = targetCard ? targetCard.querySelector('.inst-schedule-txt') : null;
          if (txtEl) txtEl.textContent = '正在查询预约信息';
          setTimeout(function () {
            var matchCtx = { keyword: state.keyword, serviceCategory: state.serviceCategory, dateRange: state.dateRange };
            var updated = svc.refreshSingleInstitution(id, state.domain, state.dateRange, matchCtx);
            if (updated && targetCard) {
              itemsCache = itemsCache.map(function (it) { return it.id === id ? updated : it; });
              targetCard.outerHTML = cardUI.renderCard(updated, { locGranted: currentMeta.locGranted, expandedMap: expandedProjectCards });
              showToast('已更新该机构排班状态');
            }
          }, 260);
          return;
        }
        var targetItem2 = itemsCache.find(function (it) { return it.id === id; });
        var earliestDate = cta.dataset.earliestDate || (targetItem2 && targetItem2.schedule && targetItem2.schedule.earliestDateIso) || '';
        openDetail(id, act === 'book' || act === 'schedule', '', earliestDate);
        return;
      }

      var cardMain = e.target.closest('[data-open-inst]');
      if (cardMain) {
        openDetail(cardMain.dataset.openInst, false, '');
        return;
      }

      var stateAct = e.target.closest('[data-state-act]');
      if (stateAct) {
        var sa = stateAct.dataset.stateAct;
        if (sa === 'retryFetch') {
          state.simState = '';
          fetchList(false);
        } else if (sa === 'openCity') {
          openCitySheet(false);
        } else if (sa === 'clearFilters') {
          clearFiltersKeepContext();
        }
      }
    });

    $('instList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var cardMain = e.target.closest('[data-open-inst]');
      if (cardMain) {
        e.preventDefault();
        openDetail(cardMain.dataset.openInst, false);
      }
    });

    $('paginationArea').addEventListener('click', function (e) {
      if (e.target && (e.target.id === 'btnLoadMore' || e.target.id === 'btnLoadMoreRetry')) {
        if (e.target.id === 'btnLoadMore') state.page += 1;
        fetchList(true);
      }
    });

    $('btnDetailBack').addEventListener('click', closeDetail);

    $('detailScroll').addEventListener('click', function (e) {
      var enterHomeBtn = e.target.closest('[data-enter-inst-home]');
      if (enterHomeBtn && activeDetailInst) {
        activeFocusProjectId = '';
        renderDetailContent(activeDetailInst, '');
        $('detailScroll').scrollTop = 0;
        return;
      }
      if (e.target && e.target.id === 'btnGoMedicalPage') {
        persistSnapshot();
        global.location.href = '../preventive-care/index.html?city=' + encodeURIComponent(state.city) +
          '&keyword=' + encodeURIComponent(activeDetailInst ? activeDetailInst.name : '');
        return;
      }
      var retryBtn = e.target.closest('[data-detail-retry]');
      if (retryBtn && activeDetailInst) {
        var matchCtx = { keyword: state.keyword, serviceCategory: state.serviceCategory, dateRange: state.dateRange };
        activeDetailInst = svc.refreshSingleInstitution(activeDetailInst.id, activeDetailInst.domain, state.dateRange, matchCtx) || activeDetailInst;
        renderDetailContent(activeDetailInst, activeFocusProjectId, activeHighlightDateIso);
        showToast('已刷新机构排班');
        return;
      }
      var bookBtn = e.target.closest('[data-book-slot]');
      if (bookBtn && activeDetailInst) {
        var slotId = bookBtn.dataset.bookSlot;
        var kind = bookBtn.dataset.bookKind;
        var title = bookBtn.dataset.bookTitle;
        var label = bookBtn.dataset.bookLabel;
        var rem = Number(bookBtn.dataset.bookRem) || 0;
        var bookProjId = bookBtn.dataset.bookProjectId || '';
        var bookInstId = bookBtn.dataset.bookInstId || activeDetailInst.institutionId || activeDetailInst.id;
        var bookPrice = bookBtn.dataset.bookPrice || '';
        var bookPromo = bookBtn.dataset.bookPromo || '';
        var bookPkg = Number(bookBtn.dataset.bookPkg) || 1;

        /* 二次校验最新余号、截止时间与价格资格，避免列表缓存误导 */
        var mCtx = { keyword: state.keyword, serviceCategory: state.serviceCategory, dateRange: state.dateRange };
        var freshInst = svc.refreshSingleInstitution(activeDetailInst.id, activeDetailInst.domain, state.dateRange, mCtx);
        var currentRem = rem;
        var matchedFreshSlot = null;
        if (freshInst && freshInst.schedule) {
          if (kind === 'medical') {
            (freshInst.schedule.allDoctors || []).forEach(function (d) {
              (d.slots || []).forEach(function (sl) {
                if (sl.slotId === slotId) { currentRem = sl.remainingCount; matchedFreshSlot = sl; }
              });
            });
          } else {
            (freshInst.schedule.projects || []).forEach(function (p) {
              (p.slots || []).forEach(function (sl) {
                if (sl.slotId === slotId) { currentRem = sl.remainingCount; matchedFreshSlot = sl; }
              });
            });
          }
        }
        if (currentRem <= 0 || (matchedFreshSlot && matchedFreshSlot.isValidNow === false)) {
          activeDetailInst = freshInst;
          renderDetailContent(activeDetailInst, activeFocusProjectId, activeHighlightDateIso);
          showToast(currentRem <= 0 ? '该时段号源刚刚约满，请选择其他时段' : '该时段已过预约截止时间，请选择其他有效时段');
          return;
        }

        var prefixNote = kind === 'wellness'
          ? '本服务属于非医疗养生保健服务；提交预约不代表已完成线上支付，预约确认前将实时核验价格、优惠资格与可约时段。' + (bookPkg > 1 ? '（本次为 ' + bookPkg + ' 次套餐预约，须按门店多次套餐规则分次使用）' : '')
          : '预约确认前将实时核验号源余量与出诊安排；列表展示的可预约时间不构成号源锁定。';

        openSheet(
          'bookConfirm',
          kind === 'wellness' ? '确认预约保健项目' : '确认预约挂号',
          '<div style="padding:12px 13px;border-radius:12px;background:var(--color-bg-canvas);font-size:13.5px;line-height:1.65">' +
            '<strong style="display:block;font-size:15px;color:var(--color-text-primary);margin-bottom:4px">' + esc(title) + '</strong>' +
            '<div>机构：' + esc(activeDetailInst.name) + '</div>' +
            (bookPrice ? '<div>价格：' + esc(bookPrice) + '</div>' : '') +
            '<div>时段：' + esc(label) + '（余 ' + currentRem + ' 席）</div>' +
            (bookPromo ? '<div style="font-size:12px;color:var(--color-gold-deep);margin-top:2px">' + esc(bookPromo) + '</div>' : '') +
          '</div>' +
          '<p style="margin-top:10px;font-size:12.5px;color:var(--color-text-muted);line-height:1.55">' + prefixNote + '</p>',
          '<button class="btn-reset" type="button" data-book-cancel="1">取消</button>' +
          '<button class="btn-confirm" type="button" data-confirm-slot="' + esc(slotId) + '" data-confirm-kind="' + esc(kind) + '" data-confirm-rem="' + currentRem + '">确认预约</button>'
        );
      }
    });

    $('sheetBody').addEventListener('input', function (e) {
      if (e.target && e.target.id === 'citySearchInput') {
        citySearchTerm = e.target.value || '';
        var groupsEl = $('cityGroupsWrap');
        if (groupsEl) {
          var q = citySearchTerm.trim().toLowerCase();
          var activeCity = (cityPickerReturnToAdvanced && draft.city) ? draft.city : state.city;
          var html = svc.PROVINCE_CITIES.map(function (grp) {
            var matched = grp.cities.filter(function (c) {
              if (!q) return true;
              return c.name.toLowerCase().indexOf(q) !== -1 ||
                grp.province.toLowerCase().indexOf(q) !== -1 ||
                (c.pinyin && c.pinyin.toLowerCase().indexOf(q) !== -1);
            });
            if (!matched.length) return '';
            return '<div class="prov-group"><div class="prov-title">' + esc(grp.province) + '</div><div class="opt-grid">' +
              matched.map(function (c) {
                return '<button class="opt-btn' + (c.name === activeCity ? ' is-active' : '') + '" type="button" data-pick-city="' + esc(c.name) + '">' + esc(c.name) + '</button>';
              }).join('') + '</div></div>';
          }).filter(Boolean).join('');
          groupsEl.innerHTML = html || '<p style="text-align:center;color:var(--color-text-muted);padding:16px 0">未找到匹配城市</p>';
        }
      }
    });

    $('sheetBody').addEventListener('click', function (e) {
      var cityBtn = e.target.closest('[data-pick-city]');
      if (cityBtn) {
        var pickedCity = cityBtn.dataset.pickCity;
        if (cityPickerReturnToAdvanced) {
          if (draft.city !== pickedCity) {
            draft.city = pickedCity;
            draft.district = '全城';
          }
          openAdvancedFilterSheet(true);
          return;
        }
        state.city = svc.setManualCity(pickedCity);
        state.district = '全城';
        closeSheet();
        fetchList(false);
        return;
      }

      if (e.target.closest('[data-adv-city]')) {
        openCitySheet(true);
        return;
      }

      if (e.target.closest('[data-city-auth]') || e.target.closest('[data-adv-loc]')) {
        openLocationAuthSheet();
        return;
      }

      var draftBtn = e.target.closest('[data-draft-field]');
      if (draftBtn && !draftBtn.disabled) {
        var field = draftBtn.dataset.draftField;
        var val = draftBtn.dataset.draftVal;
        draft[field] = field === 'maxDistanceKm' ? Number(val) : val;
        $('sheetBody').innerHTML = renderAdvancedBody();
        return;
      }

      if (e.target && e.target.id === 'btnMineHabit') {
        closeSheet();
        if (global.BykyHabitUI && global.BykyHabitStore) {
          global.BykyHabitUI.openHistoryModal({
            store: global.BykyHabitStore,
            solarService: global.BykySolarTermService,
            assetBase: '../../'
          });
        } else {
          global.location.href = '../../index.html';
        }
      }
    });

    $('sheetFoot').addEventListener('click', function (e) {
      var locAct = e.target.closest('[data-loc-act]');
      if (locAct) {
        var shouldEnableDistSort = pendingDistanceSortAfterAuth;
        pendingDistanceSortAfterAuth = false;
        if (locAct.dataset.locAct === 'allow') {
          svc.grantDemoLocation(state.city);
          if (shouldEnableDistSort && state.domain === 'medical') {
            state.sortByDistance = true;
          }
          closeSheet();
          fetchList(false);
          showToast(shouldEnableDistSort ? '已开启定位，已按距离优先排序' : '已开启定位，可按距离范围筛选');
        } else {
          svc.denyLocation();
          state.sortByDistance = false;
          state.maxDistanceKm = 0;
          closeSheet();
          fetchList(false);
          showToast('未开启定位，暂不启用距离排序');
        }
        return;
      }

      if (e.target.closest('[data-go-onboarding]')) {
        persistSnapshot();
        closeSheet();
        global.location.href = '../institution-onboarding/index.html?from=institutions&city=' + encodeURIComponent(state.city);
        return;
      }

      if (e.target.closest('[data-share-invite]')) {
        triggerInviteShare();
        return;
      }

      if (e.target.closest('[data-city-back]')) {
        openAdvancedFilterSheet(true);
        return;
      }

      var advAct = e.target.closest('[data-adv-act]');
      if (advAct) {
        if (advAct.dataset.advAct === 'reset') {
          draft = {
            city: draft.city || state.city,
            district: '全城',
            institutionType: 'all',
            serviceCategory: 'all',
            maxDistanceKm: 0
          };
          $('sheetBody').innerHTML = renderAdvancedBody();
          return;
        }
        if (advAct.dataset.advAct === 'apply') {
          if (draft.city && draft.city !== state.city) {
            state.city = svc.setManualCity(draft.city);
            expandedProjectCards = Object.create(null);
          }
          var nextCityDists = svc.getCityDistricts(state.city);
          state.district = nextCityDists.indexOf(draft.district) !== -1 ? draft.district : '全城';
          if (state.domain === 'medical') {
            state.institutionType = draft.institutionType;
          } else {
            state.serviceCategory = draft.serviceCategory;
          }
          state.maxDistanceKm = svc.getLocationState().status === 'granted' ? (Number(draft.maxDistanceKm) || 0) : 0;
          closeSheet();
          fetchList(false);
          return;
        }
      }

      if (e.target.closest('[data-book-cancel]')) {
        closeSheet();
        return;
      }

      var confBtn = e.target.closest('[data-confirm-slot]');
      if (confBtn && activeDetailInst) {
        var slotId = confBtn.dataset.confirmSlot;
        var kind = confBtn.dataset.confirmKind;
        var rem = Number(confBtn.dataset.confirmRem) || 1;
        var slotObj = null;
        if (kind === 'medical' && activeDetailInst.schedule) {
          (activeDetailInst.schedule.allDoctors || []).forEach(function (d) {
            (d.slots || []).forEach(function (sl) { if (sl.slotId === slotId) slotObj = sl; });
          });
        }
        svc.bookSlotWithReverify(kind, slotId, rem, slotObj ? { slot: slotObj } : undefined).then(function (res) {
          if (res && res.ok) {
            if (res.previewOnly) {
              var notice = res.message || (global.BYKYRuntime && global.BYKYRuntime.getBookingPreviewNotice()) || '当前仅用于预约流程体验，不会生成真实预约。';
              openSheet(
                'bookPreviewDone',
                '预约流程确认提示',
                '<div style="padding:12px 13px;border-radius:12px;background:var(--color-bg-canvas);font-size:13.5px;line-height:1.65;color:var(--color-text-body)">' +
                  '<strong style="display:block;font-size:15px;color:var(--color-text-primary);margin-bottom:6px">已完成预约流程核验</strong>' +
                  '<div>' + esc(notice) + '</div>' +
                '</div>',
                '<button class="btn-confirm" style="grid-column:1/-1" type="button" data-book-cancel="1">我知道了</button>'
              );
              return;
            }
            closeSheet();
            var mCtx2 = { keyword: state.keyword, serviceCategory: state.serviceCategory, dateRange: state.dateRange };
            var refreshed = svc.refreshSingleInstitution(activeDetailInst.id, activeDetailInst.domain, state.dateRange, mCtx2);
            if (refreshed) {
              activeDetailInst = refreshed;
              renderDetailContent(activeDetailInst, activeFocusProjectId, activeHighlightDateIso);
              itemsCache = itemsCache.map(function (it) { return it.id === refreshed.id ? refreshed : it; });
              var cardNode = $('instList').querySelector('[data-inst-id="' + CSS.escape(refreshed.id) + '"]');
              if (cardNode) {
                cardNode.outerHTML = cardUI.renderCard(refreshed, { locGranted: currentMeta.locGranted, expandedMap: expandedProjectCards });
              }
            }
            showToast(res.remainingCount === 0 ? '预约已提交，该时段已约满' : '预约已提交');
          } else {
            closeSheet();
            showToast((res && res.message) || '预约失败，请稍后重试');
          }
        });
      }
    });

    $('btnSheetClose').addEventListener('click', closeSheet);
    $('overlay').addEventListener('click', function (e) {
      if (e.target === $('overlay')) closeSheet();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('overlay').hidden) closeSheet();
        else if (!$('detailView').hidden) closeDetail();
      }
    });

    /* 底部三栏导航 */
    $('navHome').addEventListener('click', function () {
      persistSnapshot();
      global.location.href = '../../index.html';
    });
    $('navFind').addEventListener('click', function () {
      if (!$('detailView').hidden) closeDetail();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('navMine').addEventListener('click', function () {
      openSheet(
        'mine',
        '我的',
        '<p style="font-size:14px;color:var(--color-text-body);margin-bottom:12px">查看预约记录、家庭成员与设置。</p>' +
        '<div class="menu-list"><button class="menu-opt" type="button" id="btnMineHabit"><span>今日好习惯</span><span class="menu-opt-note">岁时印记册 ›</span></button></div>',
        ''
      );
    });

    /* 跨日、号源截止及恢复前台自动校验调度（避免高频轮询） */
    var availSvc = global.BYKYBookingAvailability;
    var refreshScheduler = availSvc && typeof availSvc.createRefreshScheduler === 'function'
      ? availSvc.createRefreshScheduler(function () {
          fetchList(false);
          if (activeDetailInst && $('detailView') && !$('detailView').hidden) {
            var mCtxFg = { keyword: state.keyword, serviceCategory: state.serviceCategory, dateRange: state.dateRange };
            var updatedFg = svc.refreshSingleInstitution(activeDetailInst.id, activeDetailInst.domain, state.dateRange, mCtxFg);
            if (updatedFg) {
              activeDetailInst = updatedFg;
              renderDetailContent(activeDetailInst, activeFocusProjectId, activeHighlightDateIso);
            }
          }
        })
      : null;
    if (refreshScheduler) refreshScheduler.attach();

    /* BFCache 返回恢复保活状态 */
    global.addEventListener('pageshow', function (ev) {
      if (ev.persisted) {
        var latestSnap = svc.loadFinderSnapshot();
        if (latestSnap) {
          state.city = latestSnap.city || state.city;
          state.domain = latestSnap.domain || state.domain;
          state.dateRange = sanitizeQuickDateRange(latestSnap.dateRange, state.domain);
          state.sortByDistance = Boolean(state.domain === 'medical' && latestSnap.sortByDistance && svc.getLocationState().status === 'granted');
          state.scrollY = latestSnap.scrollY || 0;
        }
        fetchList(false);
      }
    });

    global.addEventListener('pagehide', persistSnapshot);

    /* 调试与状态验证 API */
    global.BYKY_FINDER_PAGE = {
      getState: function () { return Object.assign({}, state); },
      getItems: function () { return itemsCache.slice(); },
      refresh: function () { fetchList(false); },
      setSimulatedNetworkError: function (on) { state.simState = on ? 'error' : ''; fetchList(false); },
      setSimulatedCardStates: function (mode) { state.simCardStates = mode || ''; fetchList(false); }
    };

    fetchList(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountInstitutionFinder);
  } else {
    mountInstitutionFinder();
  }
})(typeof window !== 'undefined' ? window : globalThis);
