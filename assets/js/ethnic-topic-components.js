/**
 * 百医可依 · 民族医独立专题可复用交互组件库 (ethnic-topic-components.js)
 * ----------------------------------------------------------------------
 * 所有民族医专题（藏医及后续蒙医、苗医、壮医等）统一复用以下三个公共组件：
 * 1. mountBookingBar     —— 底部常驻民族医预约组件（固定适配安全区，无营销动效）
 * 2. mountStickyToc      —— 章节目录吸顶组件（紧凑吸顶条 + 覆盖式目录 + 稳定滚动同步）
 * 3. mountImageLightbox  —— 曼唐及医学图谱高清原图预览器 + 缺图降级保护
 *
 * 注：本文件为 HTML 演示原型实现；正式微信小程序落地时，吸顶偏移、安全区与大图预览
 * 须分别接入 wx.getWindowInfo()、wx.getMenuButtonBoundingClientRect() 与 wx.previewImage()。
 */
(function (global) {
  'use strict';

  function escHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function prefersReducedMotion() {
    return Boolean(
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function safePushOverlayHistory(tag) {
    try {
      if (global.history && typeof global.history.pushState === 'function') {
        global.history.pushState({ bykyTopicOverlay: tag }, '');
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* ========================================================================
   * 1. 底部常驻民族医预约组件（全民族医专题统一复用）
   * ======================================================================== */
  function mountBookingBar(mountEl, config) {
    if (!mountEl) return null;
    var cfg = config || {};
    var title = cfg.title || '民族医门诊预约';
    var subtitle = cfg.subtitle || '查机构 · 查医师 · 查排班';
    var ctaText = cfg.ctaText || '查找机构';
    var targetUrl = cfg.targetUrl || '../institutions/index.html';

    mountEl.innerHTML =
      '<div class="booking-card">' +
        '<span class="booking-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"></rect>' +
            '<path d="M8 3.5V7M16 3.5V7M3.5 10h17M12 13v4M10 15h4"></path>' +
          '</svg>' +
        '</span>' +
        '<div class="booking-copy">' +
          '<p class="booking-title">' + escHtml(title) + '</p>' +
          '<p class="booking-sub">' + escHtml(subtitle) + '</p>' +
        '</div>' +
        '<a class="booking-cta" id="btnTopicBookingCta" href="' + escHtml(targetUrl) + '">' +
          '<span>' + escHtml(ctaText) + '</span>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"></path></svg>' +
        '</a>' +
      '</div>';

    var ctaLink = mountEl.querySelector('#btnTopicBookingCta');
    if (ctaLink && typeof cfg.onNavigate === 'function') {
      ctaLink.addEventListener('click', function (e) {
        cfg.onNavigate(e, targetUrl);
      });
    }

    return {
      el: mountEl,
      getRect: function () {
        return mountEl.getBoundingClientRect();
      }
    };
  }

  /* ========================================================================
   * 2. 章节目录吸顶组件（P0）
   * ======================================================================== */
  function mountStickyToc(options) {
    var opts = options || {};
    var stickyWrap = opts.stickyWrap;
    var appEl = opts.appEl;
    var topNavEl = opts.topNavEl;
    var bookingDockEl = opts.bookingDockEl;
    var sections = Array.isArray(opts.sections) ? opts.sections.filter(function (s) { return s && s.el; }) : [];

    if (!stickyWrap || !sections.length) return null;

    var activeId = sections[0].id;
    var isOpen = false;
    var pushedHistory = false;
    var programmaticLockId = null;
    var programmaticSettleTimer = null;
    var programmaticMaxTimer = null;
    var scrollRaf = 0;

    /* 吸顶探测哨兵（紧邻目录条上方，不占位） */
    var sentinel = document.createElement('div');
    sentinel.className = 'toc-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');
    sentinel.style.cssText = 'height:1px;width:100%;pointer-events:none;margin-top:-1px;';
    stickyWrap.parentNode.insertBefore(sentinel, stickyWrap);

    /* 吸顶紧凑目录条 */
    stickyWrap.innerHTML =
      '<button class="toc-bar-btn" id="tocBarBtn" type="button" aria-expanded="false" aria-controls="tocDrawerPanel">' +
        '<svg class="toc-bar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M4 6.5h16M4 12h12M4 17.5h16"></path>' +
        '</svg>' +
        '<span class="toc-bar-prefix">章节目录</span>' +
        '<span class="toc-bar-sep" aria-hidden="true">｜</span>' +
        '<span class="toc-bar-current" id="tocBarCurrent">' + escHtml(sections[0].label) + '</span>' +
        '<svg class="toc-bar-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="m6 9 6 6 6-6"></path>' +
        '</svg>' +
      '</button>';

    /* 覆盖式目录层（挂载于 body，严格按 .app 宽度与视口动态定位，展开不改变正文滚动位置） */
    var backdrop = document.createElement('div');
    backdrop.className = 'toc-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');

    var drawer = document.createElement('nav');
    drawer.className = 'toc-drawer';
    drawer.id = 'tocDrawerPanel';
    drawer.hidden = true;
    drawer.setAttribute('aria-label', '专题章节目录');
    drawer.innerHTML =
      '<div class="toc-drawer-head">' +
        '<span class="toc-drawer-title">共 ' + sections.length + ' 节 · 点击直达章节</span>' +
        '<button class="toc-drawer-close" type="button" aria-label="关闭目录">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"></path></svg>' +
        '</button>' +
      '</div>' +
      '<ul class="toc-drawer-list" role="list">' +
        sections.map(function (sec, idx) {
          return (
            '<li>' +
              '<button class="toc-drawer-item' + (idx === 0 ? ' is-active' : '') + '" type="button" data-toc-target="' + escHtml(sec.id) + '" aria-current="' + (idx === 0 ? 'location' : 'false') + '">' +
                '<span class="toc-item-main">' +
                  '<span class="toc-item-dot" aria-hidden="true"></span>' +
                  '<span class="toc-item-label">' + escHtml(sec.label) + '</span>' +
                '</span>' +
                '<span class="toc-item-badge"' + (idx === 0 ? '' : ' hidden') + '>当前</span>' +
              '</button>' +
            '</li>'
          );
        }).join('') +
      '</ul>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    var barBtn = stickyWrap.querySelector('#tocBarBtn');
    var barCurrentEl = stickyWrap.querySelector('#tocBarCurrent');
    var drawerListEl = drawer.querySelector('.toc-drawer-list');
    var drawerCloseBtn = drawer.querySelector('.toc-drawer-close');

    function getNavBottom() {
      return topNavEl ? topNavEl.getBoundingClientRect().bottom : 0;
    }

    function getStickyOffset() {
      var navH = topNavEl ? topNavEl.getBoundingClientRect().height : 48;
      var barH = stickyWrap.getBoundingClientRect().height || 42;
      return navH + barH;
    }

    function updateStuckState() {
      var navBottom = getNavBottom();
      var sentinelBottom = sentinel.getBoundingClientRect().bottom;
      var stuck = sentinelBottom <= navBottom + 1;
      stickyWrap.classList.toggle('is-stuck', stuck);
    }

    function setActiveSection(id) {
      if (!id || id === activeId) return;
      var matched = null;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].id === id) {
          matched = sections[i];
          break;
        }
      }
      if (!matched) return;
      activeId = matched.id;
      barCurrentEl.textContent = matched.label;

      var items = drawer.querySelectorAll('.toc-drawer-item');
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        var isCurrent = item.getAttribute('data-toc-target') === activeId;
        item.classList.toggle('is-active', isCurrent);
        item.setAttribute('aria-current', isCurrent ? 'location' : 'false');
        var badge = item.querySelector('.toc-item-badge');
        if (badge) badge.hidden = !isCurrent;
      }
    }

    function positionDrawer() {
      if (!isOpen) return;
      var appRect = appEl ? appEl.getBoundingClientRect() : { left: 0, width: global.innerWidth };
      var barRect = stickyWrap.getBoundingClientRect();
      var navBottom = getNavBottom();
      var dockTop = bookingDockEl ? bookingDockEl.getBoundingClientRect().top : global.innerHeight;
      var spaceBelow = dockTop - barRect.bottom - 10;

      drawer.style.left = Math.max(0, Math.round(appRect.left)) + 'px';
      drawer.style.width = Math.round(appRect.width) + 'px';

      if (spaceBelow >= 180) {
        drawer.style.top = Math.round(barRect.bottom) + 'px';
        drawer.style.maxHeight = Math.round(Math.min(460, spaceBelow)) + 'px';
        drawer.style.borderTop = '0';
        drawer.style.borderTopLeftRadius = '0';
        drawer.style.borderTopRightRadius = '0';
      } else {
        /* 极矮横屏且目录条靠近屏幕底部时，仍不改动正文滚动位置，改为从导航下方安全覆盖展开 */
        var topPos = Math.round(navBottom + 6);
        var avail = Math.max(150, Math.round(dockTop - topPos - 10));
        drawer.style.top = topPos + 'px';
        drawer.style.maxHeight = avail + 'px';
        drawer.style.borderTop = '1px solid var(--border-celadon)';
        drawer.style.borderTopLeftRadius = '14px';
        drawer.style.borderTopRightRadius = '14px';
      }
    }

    function openDrawer() {
      if (isOpen) return;
      isOpen = true;
      backdrop.hidden = false;
      drawer.hidden = false;
      barBtn.setAttribute('aria-expanded', 'true');
      positionDrawer();
      pushedHistory = safePushOverlayHistory('toc');

      var activeBtn = drawer.querySelector('.toc-drawer-item.is-active');
      if (activeBtn && drawerListEl) {
        try {
          activeBtn.scrollIntoView({ block: 'nearest' });
        } catch (e) {}
      }
    }

    function closeDrawer(optsClose) {
      if (!isOpen) return;
      var fromPopstate = optsClose && optsClose.fromPopstate;
      isOpen = false;
      backdrop.hidden = true;
      drawer.hidden = true;
      barBtn.setAttribute('aria-expanded', 'false');

      if (!fromPopstate && pushedHistory) {
        pushedHistory = false;
        try {
          if (global.history && global.history.state && global.history.state.bykyTopicOverlay === 'toc') {
            global.history.back();
          }
        } catch (e) {}
      } else {
        pushedHistory = false;
      }
    }

    function computeActiveFromScroll() {
      updateStuckState();
      if (programmaticLockId) return;

      var docEl = document.documentElement;
      var scrollTop = global.scrollY || docEl.scrollTop || 0;
      var viewportH = global.innerHeight || docEl.clientHeight || 0;
      var scrollH = docEl.scrollHeight || 0;

      /* 滚动至页面最底端时稳定高亮最后一个章节（如参考资料） */
      if (scrollH > 0 && scrollTop + viewportH >= scrollH - 22) {
        setActiveSection(sections[sections.length - 1].id);
        return;
      }

      var threshold = getStickyOffset() + 26;
      var chosen = sections[0].id;
      for (var i = 0; i < sections.length; i++) {
        var top = sections[i].el.getBoundingClientRect().top;
        if (top <= threshold) {
          chosen = sections[i].id;
        } else {
          break;
        }
      }
      setActiveSection(chosen);
    }

    function scheduleSync() {
      if (scrollRaf) return;
      scrollRaf = global.requestAnimationFrame(function () {
        scrollRaf = 0;
        computeActiveFromScroll();
        if (isOpen) positionDrawer();
      });
    }

    function releaseProgrammaticLock() {
      programmaticLockId = null;
      if (programmaticSettleTimer) {
        clearTimeout(programmaticSettleTimer);
        programmaticSettleTimer = null;
      }
      if (programmaticMaxTimer) {
        clearTimeout(programmaticMaxTimer);
        programmaticMaxTimer = null;
      }
      updateStuckState();
    }

    function scrollToSection(targetId, scrollOpts) {
      var target = null;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].id === targetId) {
          target = sections[i];
          break;
        }
      }
      if (!target) return;

      var useInstant = Boolean((scrollOpts && scrollOpts.instant) || prefersReducedMotion());
      closeDrawer();
      setActiveSection(target.id);

      if (programmaticSettleTimer) clearTimeout(programmaticSettleTimer);
      if (programmaticMaxTimer) clearTimeout(programmaticMaxTimer);
      programmaticLockId = target.id;

      var offset = getStickyOffset() + 8;
      var currentScroll = global.scrollY || document.documentElement.scrollTop || 0;
      var destY = Math.max(0, Math.round(target.el.getBoundingClientRect().top + currentScroll - offset));

      global.scrollTo({
        top: destY,
        behavior: useInstant ? 'auto' : 'smooth'
      });

      /* 定位完成或超时后解除程序定位锁，防止滚动过程章节名称来回闪烁 */
      programmaticMaxTimer = setTimeout(releaseProgrammaticLock, useInstant ? 120 : 880);
    }

    /* 事件绑定 */
    barBtn.addEventListener('click', function () {
      if (isOpen) closeDrawer();
      else openDrawer();
    });

    backdrop.addEventListener('click', function () {
      closeDrawer();
    });

    drawerCloseBtn.addEventListener('click', function () {
      closeDrawer();
      barBtn.focus();
    });

    drawerListEl.addEventListener('click', function (e) {
      var item = e.target.closest('[data-toc-target]');
      if (!item) return;
      scrollToSection(item.getAttribute('data-toc-target'));
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) {
        closeDrawer();
        barBtn.focus();
      }
    });

    global.addEventListener('popstate', function () {
      if (isOpen) {
        closeDrawer({ fromPopstate: true });
      }
    });

    global.addEventListener('scroll', function () {
      if (programmaticLockId) {
        if (programmaticSettleTimer) clearTimeout(programmaticSettleTimer);
        programmaticSettleTimer = setTimeout(releaseProgrammaticLock, 140);
      }
      scheduleSync();
    }, { passive: true });

    if ('onscrollend' in global) {
      global.addEventListener('scrollend', function () {
        if (programmaticLockId) releaseProgrammaticLock();
      }, { passive: true });
    }

    global.addEventListener('resize', scheduleSync, { passive: true });
    global.addEventListener('orientationchange', function () {
      setTimeout(scheduleSync, 120);
    });

    /* 使用 IntersectionObserver 辅助监听章节进出视口与延迟图片加载后的重算 */
    if ('IntersectionObserver' in global) {
      var io = new IntersectionObserver(function () {
        scheduleSync();
      }, {
        rootMargin: '-12% 0px -70% 0px',
        threshold: [0, 0.01]
      });
      sections.forEach(function (sec) {
        io.observe(sec.el);
      });
    }

    /* 桌面会议安全区机型切换时，监听 <html> style / data-demo-device 变动同步位置 */
    if ('MutationObserver' in global) {
      var mo = new MutationObserver(function () {
        scheduleSync();
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-demo-device'] });
    }

    /* 首次计算 */
    computeActiveFromScroll();

    return {
      open: openDrawer,
      close: closeDrawer,
      scrollTo: scrollToSection,
      refresh: computeActiveFromScroll,
      getActiveId: function () { return activeId; }
    };
  }

  /* ========================================================================
   * 3. 缺图降级处理 + 曼唐高清原图预览器 (Lightbox)
   * ======================================================================== */
  function attachImageFallback(img) {
    if (!img || img.dataset.fallbackBound === '1') return;
    img.dataset.fallbackBound = '1';

    img.addEventListener('error', function () {
      var altSrc = img.getAttribute('data-fallback-src');
      if (altSrc && img.dataset.fallbackTried !== '1') {
        img.dataset.fallbackTried = '1';
        img.src = altSrc;
        return;
      }
      var parent = img.parentElement;
      if (!parent) return;
      var label = img.getAttribute('alt') || '传统医学图谱';
      var plate = document.createElement('div');
      plate.className = 'ed-img-fallback';
      plate.setAttribute('role', 'img');
      plate.setAttribute('aria-label', label + '（图片暂未加载）');
      plate.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect x="3" y="4" width="18" height="16" rx="2"></rect>' +
          '<circle cx="8.5" cy="9.5" r="1.5"></circle>' +
          '<path d="m21 15-4.5-4.5L7 20"></path>' +
        '</svg>' +
        '<p class="ed-img-fallback-title">' + escHtml(label) + '</p>' +
        '<p class="ed-img-fallback-note">当前图谱资源暂未加载，已保留完整文献说明</p>';
      img.replaceWith(plate);
      var trigger = parent.closest('[data-lightbox-trigger]');
      if (trigger) {
        trigger.setAttribute('data-lightbox-disabled', '1');
        trigger.disabled = true;
      }
    });
  }

  function mountImageLightbox(rootEl, onImageLoaded) {
    if (!rootEl) return null;

    /* 绑定页面中所有图片的容错与加载通知 */
    var imgs = rootEl.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      attachImageFallback(imgs[i]);
      if (typeof onImageLoaded === 'function') {
        imgs[i].addEventListener('load', onImageLoaded, { passive: true });
      }
    }

    var overlay = document.createElement('div');
    overlay.className = 'lb-overlay';
    overlay.id = 'topicImageLightbox';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'lbTitle');
    overlay.innerHTML =
      '<div class="lb-topbar">' +
        '<div class="lb-title" id="lbTitle"></div>' +
        '<div class="lb-controls">' +
          '<button class="lb-btn" type="button" data-lb-act="zoom-out" aria-label="缩小">−</button>' +
          '<button class="lb-btn" type="button" data-lb-act="zoom-reset" aria-label="重置缩放" id="lbZoomVal">100%</button>' +
          '<button class="lb-btn" type="button" data-lb-act="zoom-in" aria-label="放大">+</button>' +
          '<button class="lb-btn" type="button" data-lb-act="close" aria-label="关闭大图预览">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"></path></svg>' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="lb-stage" id="lbStage">' +
        '<img class="lb-img" id="lbImg" alt=""/>' +
      '</div>' +
      '<div class="lb-foot" id="lbFoot">' +
        '<p class="lb-caption" id="lbCaption"></p>' +
        '<p class="lb-source" id="lbSource"></p>' +
      '</div>';

    document.body.appendChild(overlay);

    var titleEl = overlay.querySelector('#lbTitle');
    var stageEl = overlay.querySelector('#lbStage');
    var imgEl = overlay.querySelector('#lbImg');
    var footEl = overlay.querySelector('#lbFoot');
    var capEl = overlay.querySelector('#lbCaption');
    var srcEl = overlay.querySelector('#lbSource');
    var zoomValEl = overlay.querySelector('#lbZoomVal');

    var isOpen = false;
    var pushedHistory = false;
    var savedScrollY = 0;
    var lastTrigger = null;

    var scale = 1;
    var tx = 0;
    var ty = 0;
    var dragging = false;
    var dragStartX = 0;
    var dragStartY = 0;
    var dragBaseX = 0;
    var dragBaseY = 0;
    var pinchStartDist = 0;
    var pinchStartScale = 1;
    var lastTapTime = 0;

    function clampPan() {
      if (scale <= 1) {
        tx = 0;
        ty = 0;
        return;
      }
      var maxX = (stageEl.clientWidth * (scale - 1)) / 2 + 80;
      var maxY = (stageEl.clientHeight * (scale - 1)) / 2 + 80;
      tx = Math.max(-maxX, Math.min(maxX, tx));
      ty = Math.max(-maxY, Math.min(maxY, ty));
    }

    function applyTransform() {
      clampPan();
      imgEl.style.transform = 'translate3d(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px,0) scale(' + scale.toFixed(3) + ')';
      zoomValEl.textContent = Math.round(scale * 100) + '%';
      stageEl.classList.toggle('is-zoomed', scale > 1.02);
    }

    function setZoom(nextScale) {
      scale = Math.max(1, Math.min(3.5, nextScale));
      if (scale <= 1.02) {
        scale = 1;
        tx = 0;
        ty = 0;
      }
      applyTransform();
    }

    function openLightbox(trigger) {
      if (!trigger || trigger.getAttribute('data-lightbox-disabled') === '1') return;
      var fullSrc = trigger.getAttribute('data-full-src') || '';
      var previewSrc = trigger.getAttribute('data-preview-src') || '';
      if (!fullSrc && !previewSrc) return;

      lastTrigger = trigger;
      savedScrollY = global.scrollY || document.documentElement.scrollTop || 0;

      var title = trigger.getAttribute('data-lb-title') || '';
      var caption = trigger.getAttribute('data-lb-caption') || '';
      var source = trigger.getAttribute('data-lb-source') || '';

      titleEl.textContent = title || '图谱高清原图';
      capEl.textContent = caption;
      capEl.hidden = !caption;
      srcEl.textContent = source;
      srcEl.hidden = !source;
      footEl.hidden = !caption && !source;

      scale = 1;
      tx = 0;
      ty = 0;
      applyTransform();

      imgEl.alt = title || '图谱高清原图';
      imgEl.onerror = function () {
        if (previewSrc && imgEl.src !== previewSrc) {
          imgEl.onerror = null;
          imgEl.src = previewSrc;
        }
      };
      imgEl.src = fullSrc || previewSrc;

      isOpen = true;
      overlay.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      pushedHistory = safePushOverlayHistory('lightbox');
    }

    function closeLightbox(optsClose) {
      if (!isOpen) return;
      var fromPopstate = optsClose && optsClose.fromPopstate;
      isOpen = false;
      overlay.hidden = true;
      document.documentElement.style.overflow = '';
      imgEl.src = '';

      /* 严禁关闭预览后把用户带回文章顶部：确保原阅读位置精确保持 */
      if (Math.abs((global.scrollY || 0) - savedScrollY) > 2) {
        global.scrollTo(0, savedScrollY);
      }

      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        try { lastTrigger.focus({ preventScroll: true }); } catch (e) {}
      }

      if (!fromPopstate && pushedHistory) {
        pushedHistory = false;
        try {
          if (global.history && global.history.state && global.history.state.bykyTopicOverlay === 'lightbox') {
            global.history.back();
          }
        } catch (e) {}
      } else {
        pushedHistory = false;
      }
    }

    rootEl.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-lightbox-trigger]');
      if (!trigger) return;
      e.preventDefault();
      openLightbox(trigger);
    });

    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-lb-act]');
      if (btn) {
        var act = btn.getAttribute('data-lb-act');
        if (act === 'close') closeLightbox();
        else if (act === 'zoom-in') setZoom(scale + 0.6);
        else if (act === 'zoom-out') setZoom(scale - 0.6);
        else if (act === 'zoom-reset') setZoom(1);
        return;
      }
      if (e.target === stageEl && scale <= 1.02) {
        closeLightbox();
      }
    });

    /* 双击放大/还原 */
    stageEl.addEventListener('dblclick', function (e) {
      e.preventDefault();
      setZoom(scale > 1.2 ? 1 : 2.2);
    });

    /* 滚轮缩放（桌面预览便利） */
    stageEl.addEventListener('wheel', function (e) {
      if (!isOpen) return;
      e.preventDefault();
      var delta = e.deltaY < 0 ? 0.35 : -0.35;
      setZoom(scale + delta);
    }, { passive: false });

    /* 鼠标拖动平移 */
    stageEl.addEventListener('mousedown', function (e) {
      if (scale <= 1.02) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragBaseX = tx;
      dragBaseY = ty;
      stageEl.classList.add('is-dragging');
    });

    global.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      tx = dragBaseX + (e.clientX - dragStartX);
      ty = dragBaseY + (e.clientY - dragStartY);
      applyTransform();
    });

    global.addEventListener('mouseup', function () {
      if (!dragging) return;
      dragging = false;
      stageEl.classList.remove('is-dragging');
    });

    /* 触摸单指平移 + 双指捏合缩放 + 双击缩放 */
    stageEl.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        dragging = false;
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy) || 1;
        pinchStartScale = scale;
      } else if (e.touches.length === 1) {
        var now = Date.now();
        if (now - lastTapTime < 280) {
          setZoom(scale > 1.2 ? 1 : 2.2);
          lastTapTime = 0;
          return;
        }
        lastTapTime = now;
        if (scale > 1.02) {
          dragging = true;
          dragStartX = e.touches[0].clientX;
          dragStartY = e.touches[0].clientY;
          dragBaseX = tx;
          dragBaseY = ty;
          stageEl.classList.add('is-dragging');
        }
      }
    }, { passive: true });

    stageEl.addEventListener('touchmove', function (e) {
      if (!isOpen) return;
      if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        var dist = Math.hypot(dx, dy);
        setZoom(pinchStartScale * (dist / pinchStartDist));
      } else if (dragging && e.touches.length === 1) {
        e.preventDefault();
        tx = dragBaseX + (e.touches[0].clientX - dragStartX);
        ty = dragBaseY + (e.touches[0].clientY - dragStartY);
        applyTransform();
      }
    }, { passive: false });

    stageEl.addEventListener('touchend', function () {
      dragging = false;
      pinchStartDist = 0;
      stageEl.classList.remove('is-dragging');
    });

    document.addEventListener('keydown', function (e) {
      if (!isOpen) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === '+' || e.key === '=') setZoom(scale + 0.5);
      else if (e.key === '-') setZoom(scale - 0.5);
      else if (e.key === '0') setZoom(1);
    });

    global.addEventListener('popstate', function () {
      if (isOpen) closeLightbox({ fromPopstate: true });
    });

    return {
      open: openLightbox,
      close: closeLightbox,
      isOpen: function () { return isOpen; }
    };
  }

  global.BYKY_ETHNIC_TOPIC_UI = {
    version: '1.1.0',
    mountBookingBar: mountBookingBar,
    mountStickyToc: mountStickyToc,
    mountImageLightbox: mountImageLightbox,
    attachImageFallback: attachImageFallback
  };
})(window);
