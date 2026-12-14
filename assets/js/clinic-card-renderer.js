/**
 * 百医可依 · 统一机构决策卡片渲染组件 (clinic-card-renderer.js) V2.0
 * ------------------------------------------------------------------
 * - 医疗机构卡片与非医疗养生保健机构卡片共用同一卡片骨架，严格隔离业务语义
 * - 医疗 7 态与养生可约状态清晰可辨，缺失字段按需隐藏不留空白占位行
 * - 严禁凭空展示未授权定位距离或虚构医师头像
 */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  var SHIELD_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.5 2.8 3.6v3.9c0 3.3 2.2 6.1 5.2 7 3-.9 5.2-3.7 5.2-7V3.6L8 1.5Z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M5.6 8.1 7.2 9.7 10.6 6.3" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var PIN_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8a4.7 4.7 0 0 0-4.7 4.7c0 3.15 4.7 7.7 4.7 7.7s4.7-4.55 4.7-7.7A4.7 4.7 0 0 0 8 1.8Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><circle cx="8" cy="6.5" r="1.55" stroke="currentColor" stroke-width="1.3"/></svg>';
  var CLOCK_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.35"/><path d="M8 4.8V8l2.2 1.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  var DOC_FALLBACK_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8.6" r="3.6" fill="currentColor" opacity=".82"/><path d="M5.2 20.2c.6-3.9 3.2-6.2 6.8-6.2s6.2 2.3 6.8 6.2" fill="currentColor" opacity=".68"/></svg>';

  /* V2.2：医疗机构右上角直接展示规范机构类型名称（仅修改前端展示，不合并后台医疗体系与机构类型字段） */
  function formatMedicalTypeBadge(item) {
    if (!item) return '';
    if (item.verifiedInstitutionTypeName) return item.verifiedInstitutionTypeName;
    var sys = item.medicalSystem === '维吾尔医' ? '维医' : (item.medicalSystem || '');
    var typ = item.institutionType || '';
    if (sys && typ) return sys + typ;
    return typ || sys;
  }

  function formatProjectDurationNote(proj) {
    var parts = [];
    if (typeof proj.durationMinutes === 'number' && isFinite(proj.durationMinutes) && proj.durationMinutes > 0) {
      parts.push(proj.durationMinutes + '分钟');
    } else if (proj.durationNote) {
      parts.push(proj.durationNote);
    }
    if (proj.giftService) {
      var giftSuffix = '';
      if (proj.giftIncludedInDuration === false) {
        giftSuffix = typeof proj.durationMinutes === 'number' && proj.durationMinutes > 0
          ? '（不含在' + proj.durationMinutes + '分钟内）'
          : '（不含在基础时长内）';
      } else if (proj.giftIncludedInDuration === true) {
        giftSuffix = '（含在总时长内）';
      }
      parts.push(proj.giftService + giftSuffix);
    }
    return parts.join(' · ');
  }

  function renderWellnessProjectRow(item, proj) {
    var hasPrice = typeof proj.priceYuan === 'number' && isFinite(proj.priceYuan) && proj.priceYuan > 0;
    var unit = proj.priceUnit || (proj.packageCount > 1 ? (proj.packageCount + '次') : '次');
    var priceHtml = hasPrice
      ? '<span class="proj-price" aria-label="价格' + esc(proj.priceYuan) + '元每' + esc(unit) + '">' +
          '<span class="proj-price-sym">¥</span>' +
          '<strong class="proj-price-num">' + esc(proj.priceYuan) + '</strong>' +
          '<span class="proj-price-unit">/' + esc(unit) + '</span>' +
        '</span>'
      : '<span class="proj-price is-missing">门店报价</span>';

    var metaText = formatProjectDurationNote(proj);
    var promoHtml = proj.promoTag
      ? '<span class="proj-promo-tag">' + esc(proj.promoTag) + '</span>'
      : '';

    var avail = proj.availabilityStatus || 'unknown';
    var hasSlots = Array.isArray(proj.slots) && proj.slots.length > 0;
    var btnHtml = '';
    if (avail === 'available' && proj.bookableAny) {
      btnHtml = '<button class="proj-book-btn" type="button" data-book-project="' + esc(proj.projectId) + '" data-inst-id="' + esc(item.id) + '" aria-label="预约' + esc(proj.projectName) + '">预约</button>';
    } else if (avail === 'unknown' || hasSlots) {
      btnHtml = '<button class="proj-book-btn is-secondary" type="button" data-book-project="' + esc(proj.projectId) + '" data-inst-id="' + esc(item.id) + '" aria-label="查看' + esc(proj.projectName) + '可约时段">查时段</button>';
    } else {
      btnHtml = '<button class="proj-book-btn is-muted" type="button" disabled>暂不可约</button>';
    }

    return (
      '<div class="proj-row" data-project-id="' + esc(proj.projectId) + '" data-institution-id="' + esc(proj.institutionId || item.institutionId || item.id) + '">' +
        '<div class="proj-info">' +
          '<div class="proj-name">' + esc(proj.projectName) + '</div>' +
          (metaText || promoHtml
            ? '<div class="proj-meta">' +
                (metaText ? '<span class="proj-meta-txt">' + esc(metaText) + '</span>' : '') +
                promoHtml +
              '</div>'
            : '') +
        '</div>' +
        '<div class="proj-action">' +
          priceHtml +
          btnHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderWellnessProjectsSection(item, sch, opts) {
    if (sch.code === 'schedule_error') {
      return (
        '<div class="inst-projects-box is-state">' +
          '<div class="inst-projects-empty">' +
            '<span class="inst-schedule-txt is-warn">暂无法获取项目排班</span>' +
            '<button class="inst-cta is-secondary" type="button" data-card-cta="' + esc(item.id) + '" data-cta-action="retry"><span>重试</span></button>' +
          '</div>' +
        '</div>'
      );
    }
    if (sch.code === 'schedule_loading') {
      return (
        '<div class="inst-projects-box is-state">' +
          '<div class="inst-projects-empty">' +
            '<span class="inst-schedule-txt is-muted">正在查询可约项目…</span>' +
          '</div>' +
        '</div>'
      );
    }

    var projects = (Array.isArray(sch.matchedProjects) && sch.matchedProjects.length)
      ? sch.matchedProjects
      : (Array.isArray(sch.projects) ? sch.projects : []);
    if (!projects.length || sch.code === 'not_opened') {
      return (
        '<div class="inst-projects-box is-state">' +
          '<div class="inst-projects-empty">' +
            '<span class="inst-schedule-txt is-muted">' + (sch.code === 'not_opened' ? '暂未开通线上项目预约' : '暂无已审核可展示项目') + '</span>' +
            '<button class="inst-cta is-outline" type="button" data-card-cta="' + esc(item.id) + '" data-cta-action="detail"><span>查看详情</span></button>' +
          '</div>' +
        '</div>'
      );
    }

    var expanded = Boolean(opts && opts.expandedMap && opts.expandedMap[item.id]);
    var maxDefault = 2;
    var visibleProjects = expanded ? projects : projects.slice(0, maxDefault);
    var rowsHtml = visibleProjects.map(function (p) {
      return renderWellnessProjectRow(item, p);
    }).join('');

    var toggleHtml = projects.length > maxDefault
      ? '<button class="proj-toggle-btn" type="button" data-toggle-projects="' + esc(item.id) + '" aria-expanded="' + String(expanded) + '">' +
          '<span>' + (expanded ? '收起部分项目' : ('查看全部' + projects.length + '个项目')) + '</span>' +
          '<svg class="' + (expanded ? 'is-up' : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' +
        '</button>'
      : '';

    return (
      '<div class="inst-projects-box" aria-label="' + esc(item.name) + '可约项目">' +
        rowsHtml +
        toggleHtml +
      '</div>'
    );
  }

  function formatHoursText(bh) {
    if (!bh || typeof bh !== 'object') return { visible: false, text: '', isRest: false };
    if (bh.status === 'rest') return { visible: true, text: '今日休息', isRest: true };
    if (Array.isArray(bh.segments) && bh.segments.length) {
      var list = bh.segments.map(function (seg) {
        if (!seg || !seg.start || !seg.end) return '';
        return seg.start + '–' + seg.end;
      }).filter(Boolean);
      if (list.length) return { visible: true, text: list.join(' / '), isRest: false };
    }
    return { visible: false, text: '', isRest: false };
  }

  function renderDoctorAvatars(doctors, totalCount) {
    var realCount = Math.max(0, Number(totalCount) || 0);
    if (!realCount || !Array.isArray(doctors) || !doctors.length) return '';
    var visibleList = doctors.slice(0, Math.min(3, realCount, doctors.length));
    var itemsHtml = visibleList.map(function (doc) {
      var label = (doc && doc.name ? doc.name : '出诊医师') + '头像';
      var src = doc && doc.avatarUrl ? doc.avatarUrl : '';
      if (src) {
        return (
          '<span class="inst-doc-ava" title="' + esc(label) + '">' +
            '<img src="' + esc(src) + '" alt="' + esc(label) + '" loading="lazy" onerror="this.parentNode.classList.add(\'is-fallback\');this.parentNode.innerHTML=window.BYKYClinicCard.DOC_FALLBACK_SVG"/>' +
          '</span>'
        );
      }
      var ch = doc && doc.name ? String(doc.name).slice(0, 1) : '';
      return ch
        ? '<span class="inst-doc-ava is-surname" title="' + esc(label) + '">' + esc(ch) + '</span>'
        : '<span class="inst-doc-ava is-fallback" aria-hidden="true">' + DOC_FALLBACK_SVG + '</span>';
    }).join('');
    return '<span class="inst-doc-stack" data-doc-total="' + realCount + '" aria-hidden="true">' + itemsHtml + '</span>';
  }

  function renderCard(item, opts) {
    var o = opts || {};
    var service = global.BYKYInstitutionService;
    var isWellness = item.domain === 'wellness';
    var defaultLogo = isWellness
      ? (service ? service.WELLNESS_PLACEHOLDER_LOGO : '')
      : (service ? service.CLINIC_PLACEHOLDER_LOGO : '');
    var logoSrc = item.logoUrl || defaultLogo;
    var coverPosStyle = item.coverPhotoPosition ? ' style="object-position:' + esc(item.coverPhotoPosition) + '"' : '';
    var coverHtml = item.coverPhotoUrl
      ? '<img class="inst-cover-img" src="' + esc(item.coverPhotoUrl) + '"' + coverPosStyle + ' alt="' + esc(item.name) + '门店照片" loading="lazy" decoding="async" onerror="this.className=\'inst-cover-logo\';this.onerror=null;this.src=\'' + esc(logoSrc) + '\'"/>'
      : '<img class="inst-cover-logo" src="' + esc(logoSrc) + '" alt="' + esc(item.name) + '标识" loading="lazy" decoding="async"/>';

    var verifiedHtml = item.verified
      ? '<span class="inst-verified-badge" aria-label="已完成机构资质核验">' + SHIELD_SVG + '<span>已核验</span></span>'
      : '';

    var medicalAttrLabel = !isWellness ? formatMedicalTypeBadge(item) : '';

    var topRightBadgeHtml = isWellness
      ? '<span class="inst-nonmed-badge">非医疗</span>'
      : (medicalAttrLabel ? '<span class="inst-attr-badge">' + esc(medicalAttrLabel) + '</span>' : '');

    var distHtml = (o.locGranted && item.distanceText)
      ? '<span class="inst-dist-text">' + esc(item.distanceText) + '</span>'
      : '';

    var addrHtml = (item.address || distHtml)
      ? '<p class="inst-meta-line is-addr">' +
          PIN_SVG +
          (item.address ? '<span class="inst-meta-txt">' + esc(item.address) + '</span>' : '') +
          distHtml +
        '</p>'
      : '';

    var hours = formatHoursText(item.businessHours);
    var hoursHtml = hours.visible
      ? '<p class="inst-meta-line">' + CLOCK_SVG + '<span class="inst-meta-txt inst-hours' + (hours.isRest ? ' is-rest' : '') + '">' + esc(hours.text) + '</span></p>'
      : '';

    var tags = Array.isArray(item.tags) ? item.tags.slice(0, 3) : [];
    var tagsHtml = tags.length
      ? '<div class="inst-tags" aria-label="' + (isWellness ? '服务项目标签' : '科室及接诊方向') + '">' +
          tags.map(function (t) {
            return '<span class="inst-tag' + (isWellness ? ' is-gold' : '') + '">' + esc(t) + '</span>';
          }).join('') +
        '</div>'
      : '';

    var sch = item.schedule || {};
    /* 仅当展示日期为今日且存在真实今日出诊医师时展示头像堆叠，绝不将今日头像混拼至明日/周末排班 */
    var avatarsHtml = !isWellness && (sch.code === 'today_bookable' || sch.code === 'today_available') && sch.doctorCount > 0
      ? renderDoctorAvatars(sch.doctors, sch.doctorCount)
      : '';

    var statusDotCls = 'inst-status-dot';
    if (sch.code === 'schedule_error') statusDotCls += ' is-warn';
    else if (sch.code === 'schedule_loading') statusDotCls += ' is-loading';
    else if (sch.code === 'not_opened' || sch.code === 'no_slots' || sch.code === 'api_disconnected') statusDotCls += ' is-muted';
    else if (sch.code === 'tomorrow_bookable' || sch.code === 'future_bookable') statusDotCls += ' is-soon';

    var btnVariantCls = 'inst-cta';
    if (sch.ctaVariant === 'secondary') btnVariantCls += ' is-secondary';
    else if (sch.ctaVariant === 'outline') btnVariantCls += ' is-outline';
    else if (sch.ctaVariant === 'muted') btnVariantCls += ' is-muted';

    var showArrow = sch.ctaAction !== 'none' && sch.ctaAction !== 'retry';
    var btnHtml = sch.ctaAction === 'none'
      ? '<span class="' + btnVariantCls + '" aria-live="polite">' + esc(sch.ctaLabel || '查询中') + '</span>'
      : '<button class="' + btnVariantCls + '" type="button" data-card-cta="' + esc(item.id) + '" data-institution-id="' + esc(item.institutionId || item.id) + '" data-cta-action="' + esc(sch.ctaAction) + '"' +
          (sch.earliestDateIso ? ' data-earliest-date="' + esc(sch.earliestDateIso) + '"' : '') +
          ' aria-label="' + esc(item.name + ' · ' + (sch.ctaLabel || '查看')) + '">' +
          '<span>' + esc(sch.ctaLabel || '查看详情') + '</span>' +
          (showArrow ? CHEV_SVG : '') +
        '</button>';

    var bottomHtml = isWellness
      ? renderWellnessProjectsSection(item, sch, o)
      : (
        '<div class="inst-decision-bar">' +
          '<div class="inst-decision-left">' +
            (avatarsHtml || '<span class="' + statusDotCls + '" aria-hidden="true"></span>') +
            '<span class="inst-schedule-txt' + (sch.code === 'schedule_error' ? ' is-warn' : ((sch.code === 'not_opened' || sch.code === 'no_slots' || sch.code === 'api_disconnected') ? ' is-muted' : '')) + '">' + esc(sch.text || '') + '</span>' +
          '</div>' +
          btnHtml +
        '</div>'
      );

    return (
      '<article class="inst-card' + (isWellness ? ' is-wellness' : ' is-medical') + '" data-inst-id="' + esc(item.id) + '" data-domain="' + esc(item.domain) + '" data-schedule-code="' + esc(sch.code || '') + '">' +
        '<div class="inst-card-main" role="button" tabindex="0" data-open-inst="' + esc(item.id) + '" aria-label="查看' + esc(item.name) + '详情">' +
          '<div class="inst-cover' + (!item.coverPhotoUrl ? ' is-logo-mode' : '') + '">' +
            coverHtml +
            verifiedHtml +
          '</div>' +
          '<div class="inst-info">' +
            '<div class="inst-name-row">' +
              '<h3 class="inst-name">' + esc(item.name) + '</h3>' +
              topRightBadgeHtml +
            '</div>' +
            addrHtml +
            hoursHtml +
            tagsHtml +
          '</div>' +
        '</div>' +
        bottomHtml +
      '</article>'
    );
  }

  function renderSkeletonList(count) {
    var n = Math.max(1, count || 3);
    var out = '';
    for (var i = 0; i < n; i++) {
      out += (
        '<div class="inst-card inst-skeleton" aria-hidden="true">' +
          '<div class="inst-card-main">' +
            '<div class="skel-box skel-cover"></div>' +
            '<div class="inst-info">' +
              '<div class="skel-line w-75"></div>' +
              '<div class="skel-line w-45"></div>' +
              '<div class="skel-line w-90"></div>' +
              '<div class="skel-line w-60"></div>' +
            '</div>' +
          '</div>' +
          '<div class="skel-bar"></div>' +
        '</div>'
      );
    }
    return out;
  }

  global.BYKYClinicCard = {
    DOC_FALLBACK_SVG: DOC_FALLBACK_SVG,
    formatMedicalTypeBadge: formatMedicalTypeBadge,
    formatProjectDurationNote: formatProjectDurationNote,
    renderCard: renderCard,
    renderSkeletonList: renderSkeletonList,
    formatHoursText: formatHoursText
  };
})(typeof window !== 'undefined' ? window : globalThis);
