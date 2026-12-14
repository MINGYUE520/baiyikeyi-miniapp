/**
 * 百医可依 · 藏医文化专题正式内容模块 (ethnic-topic-tibetan.js)
 * ----------------------------------------------------------------------
 * 内容基线：assets/ui/zangyi/藏医专题页面代码.txt（完整保留正文、图注、阅读边界及参考资料）
 * 图片资产：
 *   - 展示图使用独立高质量 WebP 衍生图（assets/images/ethnic-medicine/tibetan/）
 *   - 高清原图预览与异常回退指向原始无损 PNG（assets/ui/zangyi/）
 * 严格使用相对路径，零 Windows 绝对路径，零外部未核验图片依赖。
 */
(function (global) {
  'use strict';

  var ZOOM_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="6.5"></circle>' +
      '<path d="m16 16 4.5 4.5M11 8.5v5M8.5 11h5"></path>' +
    '</svg>';

  function buildFigureHtml(opts) {
    var base = (opts.basePrefix || '../../').replace(/\/?$/, '/');
    var displaySrc = base + opts.webpPath;
    var fullSrc = base + opts.pngPath;
    var standaloneCls = opts.standalone ? ' is-standalone' : '';

    var captionParts = [];
    if (opts.title) {
      captionParts.push('<p class="ed-fig-title">' + opts.title + '</p>');
    }
    if (opts.desc) {
      captionParts.push('<p class="ed-fig-desc">' + opts.desc + '</p>');
    }
    captionParts.push(
      '<div class="ed-fig-meta">' +
        (opts.source ? '<p class="ed-fig-source">' + opts.source + '</p>' : '<span></span>') +
        '<span class="ed-fig-zoom-hint" aria-hidden="true">' + ZOOM_ICON_SVG + '点击查看高清原图</span>' +
      '</div>'
    );

    return (
      '<figure class="ed-figure' + standaloneCls + '">' +
        '<button class="ed-figure-frame" type="button" data-lightbox-trigger ' +
          'data-full-src="' + fullSrc + '" ' +
          'data-preview-src="' + displaySrc + '" ' +
          'data-lb-title="' + (opts.title || opts.alt) + '" ' +
          'data-lb-caption="' + (opts.desc || '') + '" ' +
          'data-lb-source="' + (opts.source || '') + '" ' +
          'aria-label="查看高清原图：' + (opts.title || opts.alt) + '">' +
          '<img class="ed-figure-img" ' +
            'src="' + displaySrc + '" ' +
            'data-fallback-src="' + fullSrc + '" ' +
            'width="' + opts.width + '" ' +
            'height="' + opts.height + '" ' +
            'alt="' + opts.alt + '" ' +
            'loading="lazy" decoding="async"/>' +
        '</button>' +
        (captionParts.length ? '<figcaption class="ed-figcaption">' + captionParts.join('') + '</figcaption>' : '') +
      '</figure>'
    );
  }

  function buildTibetanTopic(basePrefix) {
    var base = (basePrefix || '../../').replace(/\/?$/, '/');

    var tocSections = [
      { id: 'sec-intro', label: '开篇 · 认识藏医' },
      { id: 'sec-ch1', label: '第一章 · 曼唐' },
      { id: 'sec-ch2', label: '第二章 · 生理之树' },
      { id: 'sec-ch3', label: '第三章 · 三因' },
      { id: 'sec-ch4', label: '第四章 · 身体生成与排出' },
      { id: 'sec-ch5', label: '第五章 · 病理之树' },
      { id: 'sec-ch6', label: '第六章 · 诊断之树' },
      { id: 'sec-ch7', label: '第七章 · 治疗之树' },
      { id: 'sec-ch8', label: '第八章 · 藏药' },
      { id: 'sec-ch9', label: '第九章 · 医者' },
      { id: 'sec-ch10', label: '第十章 · 今天的藏医' },
      { id: 'sec-summary', label: '总结' },
      { id: 'sec-notice', label: '内容说明' },
      { id: 'sec-refs', label: '参考资料' }
    ];

    var html = [
      /* ======================== 开篇 · 认识藏医 ======================== */
      '<section class="ed-section is-intro" id="sec-intro" data-toc-section data-toc-label="开篇 · 认识藏医">',
        '<p class="ed-lead-quote">如果只记住雪山、唐卡和几味藏药，其实还没有真正走进藏医。</p>',
        '<p class="ed-p">认识藏医，有一个比背概念更好的入口：</p>',
        '<p class="ed-serif-line">去看三棵树。</p>',
        buildFigureHtml({
          basePrefix: base,
          webpPath: 'assets/images/ethnic/tibetan-three-trees.webp',
          pngPath: 'assets/images/ethnic/tibetan-three-trees-hd.webp',
          width: 1298,
          height: 1212,
          alt: '藏医《四部医典》曼唐三图',
          title: '藏医《四部医典》曼唐三图',
          desc: '生理和病理图、疾病的诊断图、疾病的治疗图三幅曼唐前后相连。'
        }),
        '<p class="ed-p" style="margin-top:24px">在《四部医典八十幅曼唐》中，第二、第三、第四幅曼唐前后相连，分别讲述：</p>',
        '<div class="ed-rule-list">',
          '<div class="ed-rule-row"><p class="ed-rule-tag">第一棵树</p><p class="ed-rule-title">人体的生理和病理</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-tag">第二棵树</p><p class="ed-rule-title">疾病的诊断</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-tag">第三棵树</p><p class="ed-rule-title">疾病的治疗</p></div>',
        '</div>',
        '<p class="ed-p">一棵树回答“人为什么健康，又为什么生病”；<br/>一棵树回答“医者怎样判断疾病”；<br/>最后一棵树回答“确定病情之后，怎样治疗”。</p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">三棵树连起来，几乎就是藏医最重要的医学脉络。</p></div>',
      '</section>',

      /* ======================== 第一章 · 曼唐 ======================== */
      '<section class="ed-section is-tinted" id="sec-ch1" data-toc-section data-toc-label="第一章 · 曼唐">',
        '<p class="ed-eyebrow">第一章 · 曼唐</p>',
        '<h2 class="ed-h2">为什么藏医把医学画成了树？</h2>',
        '<p class="ed-p">藏医药唐卡简称“曼唐”。</p>',
        '<p class="ed-p">“曼”有医、药之意，“唐”是唐卡的简称。它不是简单把医学知识画得好看，而是把复杂的藏医理论变成可以观看、讲授和记忆的图谱。</p>',
        '<div class="ed-rule-list">',
          '<div class="ed-rule-row is-inline"><span class="ed-rule-key">树根</span><span class="ed-rule-val">基础问题</span></div>',
          '<div class="ed-rule-row is-inline"><span class="ed-rule-key">树干</span><span class="ed-rule-val">划分主要领域</span></div>',
          '<div class="ed-rule-row is-inline"><span class="ed-rule-key">树枝</span><span class="ed-rule-val">继续分类</span></div>',
          '<div class="ed-rule-row is-inline"><span class="ed-rule-key">树叶</span><span class="ed-rule-val">承载具体知识</span></div>',
        '</div>',
        '<p class="ed-p">于是，原本写在经典里的生理、病理、诊断、药物、治疗甚至医德，都有了可以“看见”的结构。</p>',
        '<p class="ed-p">现行通称的《四部医典八十幅曼唐》，系统表现了《四部医典》的理论与实践内容，是藏医药极具代表性的医学教学图谱。<sup class="ed-fn">[1]</sup></p>',
        '<p class="ed-p">而所有这些枝叶背后，都有一本绕不开的经典——<strong>《四部医典》</strong>。</p>',
        '<div class="ed-callout-gold">',
          '<p class="ed-p">《四部医典》形成于公元8至12世纪，由根本部、论说部、秘诀部、后续部四部分组成，共156章，系统讨论人体生理、病理、诊断、治疗、饮食起居、药物及临床实践等内容。<sup class="ed-fn">[2]</sup></p>',
        '</div>',
        '<p class="ed-p">2023年，西藏自治区藏医院保存的1546年“扎塘版”、1640年“达旦版”、1662年“甘丹平措林版”、1892年“药王山版”和1942年“金汁手抄本”五种《四部医典》，列入联合国教科文组织《世界记忆名录》。<sup class="ed-fn">[3]</sup></p>',
        '<p class="ed-serif-line is-closing">但真正有意思的是：<br/>这么庞大的一套医学，藏医先把它画成了树。</p>',
      '</section>',

      /* ======================== 第二章 · 生理之树 ======================== */
      '<section class="ed-section" id="sec-ch2" data-toc-section data-toc-label="第二章 · 生理之树">',
        '<p class="ed-eyebrow is-gold">第二章 · 生理之树</p>',
        '<h2 class="ed-h2">第一棵树：人为什么能保持健康？</h2>',
        '<p class="ed-p">第二幅曼唐名为<strong>“生理和病理图”</strong>。</p>',
        '<p class="ed-p">画面一边是生理之树，一边是病理之树。</p>',
        '<p class="ed-p">也就是说，在藏医看来，理解疾病之前，首先要回答一个更基础的问题：</p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">正常的生命，是怎样运行的？</p></div>',
        '<p class="ed-p">答案要从“五源”和“三因”说起。</p>',

        /* 五源子板块 */
        '<div class="ed-subblock">',
          '<p class="ed-eyebrow is-gold">五源</p>',
          '<h3 class="ed-h3">人不是脱离自然存在的</h3>',
          '<div class="ed-chip-row" aria-label="五源：土、水、火、风、空">',
            '<span class="ed-chip is-element is-earth">土</span>',
            '<span class="ed-chip is-element is-water">水</span>',
            '<span class="ed-chip is-element is-fire">火</span>',
            '<span class="ed-chip is-element is-wind">风</span>',
            '<span class="ed-chip is-element is-space">空</span>',
          '</div>',
          '<p class="ed-p">藏医以<strong>土、水、火、风、空</strong>五源认识自然界与生命。</p>',
          '<p class="ed-p">这里的土、水、火、风、空，并不是五种可以从人体里单独取出的物质，而是藏医学认识事物性质与生命活动的基本范畴。</p>',
          '<div class="ed-rule-list">',
            '<div class="ed-rule-row is-inline"><span class="ed-rule-key">土</span><span class="ed-rule-val">有坚实、稳定之性</span></div>',
            '<div class="ed-rule-row is-inline"><span class="ed-rule-key">水</span><span class="ed-rule-val">有湿润、结合之性</span></div>',
            '<div class="ed-rule-row is-inline"><span class="ed-rule-key">火</span><span class="ed-rule-val">体现温热与转化</span></div>',
            '<div class="ed-rule-row is-inline"><span class="ed-rule-key">风</span><span class="ed-rule-val">体现运动与推动</span></div>',
            '<div class="ed-rule-row is-inline"><span class="ed-rule-key">空</span><span class="ed-rule-val">与容纳和活动空间有关</span></div>',
          '</div>',
          '<p class="ed-p">在这样的生命观里，人并不是一个与外界隔绝的身体。</p>',
          '<p class="ed-p">季节、气候、地域、饮食、起居都会与人的生命状态发生联系。</p>',
          '<p class="ed-p">而五源进一步落实到人体生命活动中，就进入藏医最核心的理论之一：</p>',
          '<div class="ed-center-call">',
            '<p class="ed-center-call-main">隆 · 赤巴 · 培根</p>',
            '<p class="ed-center-call-sub">三因 <sup class="ed-fn">[4]</sup></p>',
          '</div>',
        '</div>',
      '</section>',

      /* ======================== 第三章 · 三因 ======================== */
      '<section class="ed-section is-tinted" id="sec-ch3" data-toc-section data-toc-label="第三章 · 三因">',
        '<p class="ed-eyebrow">第三章 · 三因</p>',
        '<h2 class="ed-h2">隆、赤巴、培根，到底是什么？</h2>',
        '<p class="ed-p">三因不是三个器官，也不宜简单翻译成现代医学中的某一种物质。</p>',
        '<p class="ed-p">它们同时具有生理与病理两方面的意义。</p>',
        '<div class="ed-humor-list">',
          '<div class="ed-humor-item is-lung">',
            '<div class="ed-humor-head">',
              '<span class="ed-humor-seal" aria-hidden="true">隆</span>',
              '<div><p class="ed-humor-branch">蓝色枝叶</p><h3 class="ed-humor-title">与运动、推动有关</h3></div>',
            '</div>',
            '<p class="ed-p">在第二幅曼唐中，隆以蓝色枝叶表示。</p>',
            '<p class="ed-p">传统藏医理论以隆解释人体中具有运动、推动性质的一系列活动，包括呼吸、语言、思维、感觉、运动以及身体内部的运行等。</p>',
          '</div>',
          '<div class="ed-humor-item is-tripa">',
            '<div class="ed-humor-head">',
              '<span class="ed-humor-seal" aria-hidden="true">赤巴</span>',
              '<div><p class="ed-humor-branch">黄色枝叶</p><h3 class="ed-humor-title">与温热、转化有关</h3></div>',
            '</div>',
            '<p class="ed-p">赤巴以黄色枝叶表示。</p>',
            '<p class="ed-p">它具有火、热的性质，与消化、吸收以及身体中的温热和转化活动密切相关。</p>',
          '</div>',
          '<div class="ed-humor-item is-beken">',
            '<div class="ed-humor-head">',
              '<span class="ed-humor-seal" aria-hidden="true">培根</span>',
              '<div><p class="ed-humor-branch">白色枝叶</p><h3 class="ed-humor-title">与稳定、滋润有关</h3></div>',
            '</div>',
            '<p class="ed-p">培根以白色枝叶表示。</p>',
            '<p class="ed-p">它具有水、土的性质，与身体的稳定、滋润、结合，以及食物运化和水液调节等活动相关。<sup class="ed-fn">[5]</sup></p>',
          '</div>',
        '</div>',
        '<div class="ed-callout-primary">',
          '<p class="ed-callout-kicker">藏医真正关心的，并不是哪一种“三因”越多越好。</p>',
          '<p class="ed-callout-serif">而是三者能否在具体的年龄、季节、饮食和生活状态下保持协调。</p>',
        '</div>',
        '<p class="ed-p">这也是理解藏医“健康观”的钥匙。</p>',
      '</section>',

      /* ======================== 第四章 · 身体生成与排出 ======================== */
      '<section class="ed-section" id="sec-ch4" data-toc-section data-toc-label="第四章 · 身体生成与排出">',
        '<p class="ed-eyebrow">第四章 · 身体生成与排出</p>',
        '<h2 class="ed-h2">三因之外，身体还要养成什么、排出什么？</h2>',
        '<p class="ed-p">第二幅曼唐的生理之树没有停在三因。</p>',
        '<p class="ed-p">它还画出了两组非常重要的内容：</p>',
        '<div class="ed-center-call">',
          '<p class="ed-center-call-main">七种身体物质</p>',
          '<p class="ed-center-call-sub" style="letter-spacing:0">与</p>',
          '<p class="ed-center-call-main">三种排泄物</p>',
        '</div>',
        '<p class="ed-p">中国藏学研究中心西藏文化博物馆的展览说明将前者称为“七种元气物质”，包括：</p>',
        '<div class="ed-chip-row" aria-label="七种身体物质">',
          '<span class="ed-chip">饮食精微</span>',
          '<span class="ed-chip">血液</span>',
          '<span class="ed-chip">肌肉</span>',
          '<span class="ed-chip">脂肪</span>',
          '<span class="ed-chip">骨骼</span>',
          '<span class="ed-chip">骨髓</span>',
          '<span class="ed-chip">精</span>',
        '</div>',
        '<p class="ed-p">藏医学以连续滋养和转化的方式认识这些身体物质。</p>',
        '<p class="ed-p">食物经过消化形成精微，再进一步参与身体各种物质的生成与滋养。</p>',
        '<p class="ed-p">与此同时，生命也必须完成正常的排出。</p>',
        '<div class="ed-pillar-grid" aria-label="三种主要排泄物">',
          '<div class="ed-pillar-cell is-primary"><span class="ed-pillar-word">粪便</span></div>',
          '<div class="ed-pillar-cell"><span class="ed-pillar-word">尿液</span></div>',
          '<div class="ed-pillar-cell is-gold"><span class="ed-pillar-word">汗液</span></div>',
        '</div>',
        '<p class="ed-p" style="margin-top:16px">三种主要排泄物是：粪便、尿液、汗液。<sup class="ed-fn">[5]</sup></p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">三因协调，身体物质正常生成与滋养，排泄保持正常，生命才能维持相对稳定的状态。</p></div>',
        '<p class="ed-p">这比一句“三因平衡”要完整得多。</p>',
      '</section>',

      /* ======================== 第五章 · 病理之树 ======================== */
      '<section class="ed-section is-tinted" id="sec-ch5" data-toc-section data-toc-label="第五章 · 病理之树">',
        '<p class="ed-eyebrow is-gold">第五章 · 病理之树</p>',
        '<h2 class="ed-h2">为什么健康和疾病，要画在同一幅曼唐里？</h2>',
        '<p class="ed-p">第二幅曼唐最值得看的地方，是生理之树与病理之树并没有分开。</p>',
        '<p class="ed-p">右侧病理树进一步讨论：</p>',
        '<div class="ed-rule-list">',
          '<div class="ed-rule-row"><span class="ed-rule-val">疾病的根源</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">发病条件</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">进入和发展的途径</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">相关部位</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">季节与地域</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">疾病转化</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">寒热等不同性质</span></div>',
        '</div>',
        '<p class="ed-fn-line">[5]</p>',
        '<p class="ed-p">这背后有一个非常重要的藏医思路：</p>',
        '<div class="ed-callout-gold"><p class="ed-callout-serif">疾病不是突然从正常生命之外冒出来的另一套东西。</p></div>',
        '<p class="ed-p">原本参与维持生命的因素发生增盛、减弱、紊乱和转化，就可能进入病理状态。</p>',
        '<p class="ed-p">病理树中还出现了“贪、瞋、痴”。</p>',
        '<p class="ed-p">这是理解藏医文化时不能直接删掉的一层。</p>',
        '<p class="ed-p">在传统藏医思想中，人的精神活动、欲望与情绪并不完全脱离身体而存在。但这并不意味着“人生病是因为品德不好”。</p>',
        '<p class="ed-p">在同一套病理结构里，饮食、起居、季节、地域以及其他致病条件同样会参与疾病的发生和变化。</p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">人生活在自然中，身体也生活在饮食、时间、环境与精神活动之中。</p></div>',
        buildFigureHtml({
          basePrefix: base,
          webpPath: 'assets/images/ethnic/tibetan-mantang-02.webp',
          pngPath: 'assets/images/ethnic/tibetan-mantang-02-hd.webp',
          width: 900,
          height: 675,
          alt: '藏医第二幅曼唐：生理和病理图',
          title: '《四部医典八十幅曼唐》第二幅：生理和病理图',
          desc: '左侧为人体生理之树，右侧为人体病理之树；蓝、黄、白色枝叶分别表现隆、赤巴、培根。',
          source: '资料来源：中国藏学研究中心西藏文化博物馆《藏医唐卡精品之一：生理和病理图》'
        }),
      '</section>',

      /* ======================== 第六章 · 诊断之树 ======================== */
      '<section class="ed-section" id="sec-ch6" data-toc-section data-toc-label="第六章 · 诊断之树">',
        '<p class="ed-eyebrow">第六章 · 诊断之树</p>',
        '<h2 class="ed-h2">第二棵树：藏医怎样判断疾病？</h2>',
        '<p class="ed-p">理解生命与疾病之后，第三幅曼唐开始回答第二个问题：</p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">医者怎样知道患者发生了什么？</p></div>',
        '<p class="ed-p">这幅“疾病的诊断图”，把藏医诊察归纳为三类：</p>',
        '<div class="ed-pillar-grid" aria-label="藏医三诊">',
          '<div class="ed-pillar-cell is-primary"><span class="ed-pillar-word">望诊</span></div>',
          '<div class="ed-pillar-cell is-gold"><span class="ed-pillar-word">切诊</span></div>',
          '<div class="ed-pillar-cell"><span class="ed-pillar-word">问诊</span></div>',
        '</div>',
        '<p class="ed-fn-line">[6]</p>',
        '<p class="ed-p">画面的树根处，一位医者正在切脉，一位正在观察和搅动尿液，还有一位正在询问患者。</p>',
        '<p class="ed-p">三个动作，长成三根诊断树干。</p>',

        '<div class="ed-subblock">',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker">望诊</p>',
            '<h3 class="ed-h3">看身体给出的线索</h3>',
            '<p class="ed-p">藏医望诊会观察患者的外在表现，其中舌诊和尿诊具有鲜明特色。</p>',
            '<p class="ed-p">传统尿诊并不只是“看尿是什么颜色”。</p>',
            '<p class="ed-p">医者还会观察尿液的颜色、气味，以及搅动后泡沫、沉淀物、漂浮物等变化。<sup class="ed-fn">[6]</sup></p>',
          '</div>',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker is-gold">切诊</p>',
            '<h3 class="ed-h3">最重要的是脉诊</h3>',
            '<p class="ed-p">切诊以脉诊为核心。</p>',
            '<p class="ed-p">第三幅曼唐以蓝、黄、白三种颜色表现与隆、赤巴、培根相关的脉诊内容，并进一步从寒热等不同性质辨察疾病。</p>',
          '</div>',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker">问诊</p>',
            '<h3 class="ed-h3">把症状放回人的生活里</h3>',
            '<p class="ed-p">医者还要询问症状、持续时间、饮食、起居及相关变化。</p>',
          '</div>',
        '</div>',

        '<div class="ed-callout-primary"><p class="ed-callout-serif">藏医诊察从来不是只凭一个脉象、一种舌象或一杯尿液便下结论。</p></div>',
        '<p class="ed-p is-strong-lead">望、切、问是在组合证据。</p>',
        '<p class="ed-p">这也是三棵医学之树之间真正的连接：</p>',
        '<p class="ed-p">第一棵树建立疾病认识，第二棵树开始寻找患者属于哪一种具体状态。</p>',
        buildFigureHtml({
          basePrefix: base,
          webpPath: 'assets/images/ethnic/tibetan-mantang-03.webp',
          pngPath: 'assets/images/ethnic/tibetan-mantang-03-hd.webp',
          width: 900,
          height: 675,
          alt: '藏医唐卡精品之二：疾病的诊断图',
          title: '《四部医典八十幅曼唐》第三幅：疾病的诊断图',
          desc: '树根表现切脉、观察尿液和询问患者，向上分别生长出望诊、切诊和问诊的知识结构。',
          source: '资料来源：中国藏学研究中心西藏文化博物馆《藏医唐卡精品之二：疾病的诊断图》'
        }),
      '</section>',

      /* ======================== 第七章 · 治疗之树 ======================== */
      '<section class="ed-section is-tinted" id="sec-ch7" data-toc-section data-toc-label="第七章 · 治疗之树">',
        '<p class="ed-eyebrow">第七章 · 治疗之树</p>',
        '<h2 class="ed-h2">第三棵树：治疗为什么长出四根树干？</h2>',
        '<p class="ed-p">完成诊察之后，才来到第四幅曼唐：</p>',
        '<div class="ed-center-call"><p class="ed-center-call-main">疾病的治疗图</p></div>',
        '<p class="ed-p">这一次，一根树根向上长出了四根非常清楚的树干：</p>',
        '<div class="ed-pillar-grid is-two-col" aria-label="藏医治疗四根树干">',
          '<div class="ed-pillar-cell is-primary"><span class="ed-pillar-word">饮食</span></div>',
          '<div class="ed-pillar-cell"><span class="ed-pillar-word">起居</span></div>',
          '<div class="ed-pillar-cell is-gold"><span class="ed-pillar-word">药物</span></div>',
          '<div class="ed-pillar-cell is-primary"><span class="ed-pillar-word">外治</span></div>',
        '</div>',
        '<p class="ed-fn-line">[7]</p>',
        '<p class="ed-p">这是理解藏医治疗观最直观的一幅画。</p>',

        '<div class="ed-subblock">',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker">第一根</p>',
            '<h3 class="ed-h3">饮食</h3>',
            '<p class="ed-p">藏医会根据患者的具体状态以及隆、赤巴、培根等因素，考虑食物和饮料的选择。</p>',
            '<p class="ed-p">食物在这里不是治疗之外的生活细节。</p>',
            '<p class="ed-p">因为饮食本身就是身体获得精微、形成和滋养各种身体物质的重要起点。</p>',
          '</div>',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker">第二根</p>',
            '<h3 class="ed-h3">起居</h3>',
            '<p class="ed-p">睡眠、活动、休息、生活环境以及不同季节中的行为方式，同样进入治疗体系。</p>',
            '<p class="ed-p">所以藏医谈“起居”，不是一句笼统的“早点睡、多运动”，而是要与患者当时的身体和疾病状态相对应。</p>',
          '</div>',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker is-gold">第三根</p>',
            '<h3 class="ed-h3">药物</h3>',
            '<p class="ed-p">药物树干最为繁密。</p>',
            '<p class="ed-p">第四幅曼唐把药味、药性以及汤剂、丸剂、散剂等不同药物形式组织在同一套知识结构中。<sup class="ed-fn">[7]</sup></p>',
          '</div>',
          '<div class="ed-sub-item">',
            '<p class="ed-sub-kicker is-gold">第四根</p>',
            '<h3 class="ed-h3">外治</h3>',
            '<p class="ed-p">在饮食、起居和药物之外，藏医还形成了自己的外治体系。</p>',
            '<p class="ed-p">但无论采用哪一种路径，都不是脱离前面的诊察单独存在。</p>',
          '</div>',
        '</div>',

        '<div class="ed-callout-primary"><p class="ed-callout-serif">先认识身体发生了什么，再决定如何干预。</p></div>',
        '<p class="ed-p">这就是第四幅曼唐真正要表达的逻辑。</p>',
        buildFigureHtml({
          basePrefix: base,
          webpPath: 'assets/images/ethnic/tibetan-mantang-04.webp',
          pngPath: 'assets/images/ethnic/tibetan-mantang-04-hd.webp',
          width: 900,
          height: 675,
          alt: '藏医唐卡精品之三：疾病的治疗图',
          title: '《四部医典八十幅曼唐》第四幅：疾病的治疗图',
          desc: '治疗之树分为饮食、起居、药物和外治四根树干，共同构成藏医治疗体系。',
          source: '资料来源：中国藏学研究中心西藏文化博物馆《藏医唐卡精品之三：疾病的治疗图》'
        }),
      '</section>',

      /* ======================== 第八章 · 藏药 ======================== */
      '<section class="ed-section" id="sec-ch8" data-toc-section data-toc-label="第八章 · 藏药">',
        '<p class="ed-eyebrow">第八章 · 藏药</p>',
        '<h2 class="ed-h2">藏药也不是“长在雪山上的神奇草药”</h2>',
        '<p class="ed-p">如果只把藏药理解成高海拔地区的珍稀植物，同样会把藏药学看得过于简单。</p>',
        '<p class="ed-p">真正进入藏药体系，一味药需要被放进自己的药物理论中认识。</p>',
        '<p class="ed-p">其中最重要的概念包括：</p>',
        '<div class="ed-num-list">',
          '<div class="ed-num-row"><span class="ed-num-idx">01</span><span class="ed-num-name">六味</span></div>',
          '<div class="ed-num-row"><span class="ed-num-idx">02</span><span class="ed-num-name">三化味</span></div>',
          '<div class="ed-num-row"><span class="ed-num-idx">03</span><span class="ed-num-name">八性</span></div>',
          '<div class="ed-num-row"><span class="ed-num-idx">04</span><span class="ed-num-name">十七效</span></div>',
        '</div>',
        '<p class="ed-p">六味为：</p>',
        '<div class="ed-chip-row" aria-label="藏药六味">',
          '<span class="ed-chip is-earth">甘</span>',
          '<span class="ed-chip is-wind">酸</span>',
          '<span class="ed-chip is-water">咸</span>',
          '<span class="ed-chip">苦</span>',
          '<span class="ed-chip is-fire">辛</span>',
          '<span class="ed-chip is-space">涩</span>',
        '</div>',
        '<p class="ed-p">八性讨论药物的寒热、轻重、润糙、钝锐等性质；三化味关注药物经消化后味性发生的转化；十七效则进一步用于分析药物性能及其对治关系。</p>',
        '<p class="ed-p">它们共同构成藏医认识药物和组织方剂的重要理论框架。</p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">怎样辨认它，怎样加工炮制，怎样理解它的味、性与效，又怎样在具体病情中配伍使用。</p></div>',
        '<p class="ed-p">这也是为什么藏药学拥有自己的重要本草经典——<strong>《晶珠本草》</strong>。</p>',
        '<p class="ed-p">《晶珠本草》系统整理藏药的来源、分类、性味、功效以及加工炮制等知识，是藏药学极具代表性的经典著作。2025年，《晶珠本草》入选第六批《中国档案文献遗产名录》。<sup class="ed-fn">[8]</sup></p>',
        '<p class="ed-serif-line is-closing">它既来自高原，也来自一代代医者对药材、文献、炮制和临床经验的持续整理。</p>',
      '</section>',

      /* ======================== 第九章 · 医者 ======================== */
      '<section class="ed-section is-tinted" id="sec-ch9" data-toc-section data-toc-label="第九章 · 医者">',
        '<p class="ed-eyebrow is-gold">第九章 · 医者</p>',
        '<h2 class="ed-h2">藏医还有一幅很特别的曼唐：专门画“什么样的人不配当医生”</h2>',
        '<p class="ed-p">如果只讲三因、诊断和药物，还会漏掉藏医文化中非常重要的一部分：</p>',
        '<div class="ed-center-call"><p class="ed-center-call-main">医者本身</p></div>',
        '<p class="ed-p">《四部医典八十幅曼唐》第三十九幅，根据《四部医典·论述部》第三十一章“医师应有的品德”绘制。<sup class="ed-fn">[9]</sup></p>',
        '<p class="ed-p">这幅曼唐用了相当大的篇幅描绘十三类“拙劣的医师”。</p>',
        '<div class="ed-rule-list">',
          '<div class="ed-rule-row"><span class="ed-rule-val">不通医学理论</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">缺乏实践经验</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">不掌握诊断技术</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">不会脉诊和尿诊</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">不懂治疗原则</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">不会配药</span></div>',
          '<div class="ed-rule-row"><span class="ed-rule-val">缺乏药械</span></div>',
        '</div>',
        '<p class="ed-p">都被明确列入其中。</p>',
        '<p class="ed-p">而对合格医者的要求，则不仅是技术。</p>',
        '<div class="ed-callout-gold"><p class="ed-callout-serif">精通医典、积累临床经验、掌握诊治方法，同时具有慈悲之心与相应的行为修养。</p></div>',
        '<p class="ed-p">这很有意思。</p>',
        '<p class="ed-p">因为在藏医传统里，医学并没有把“会治病”和“怎样做一个医生”彻底拆成两件事。</p>',
        '<div class="ed-callout-primary"><p class="ed-callout-serif">医术与医德，本来就在同一套医学知识里。</p></div>',
        '<p class="ed-p">曼唐不仅教人认识身体，也在教学习医学的人先认识自己的责任。</p>',
        buildFigureHtml({
          basePrefix: base,
          webpPath: 'assets/images/ethnic/tibetan-mantang-39.webp',
          pngPath: 'assets/images/ethnic/tibetan-mantang-39-hd.webp',
          width: 900,
          height: 675,
          alt: '藏医唐卡精品之六：医师应有的品德图',
          title: '《四部医典八十幅曼唐》第三十九幅：医师应有的品德图',
          desc: '第一到四排为优秀的医师精通医典、慈悲心肠、丰药王为楷模，消灭疾病为己任，远离“嫉、贪、慢、嗔、痴”等五毒三鬼之图；第五至七排为十三种拙劣的医师：低贱的医师，犹如兽王宝座被狐狸盘踞，绝不会受到病人的尊敬。',
          source: '资料来源：中国藏学研究中心西藏文化博物馆《藏医唐卡精品之六：医师应有的品德图》'
        }),
      '</section>',

      /* ======================== 第十章 · 今天的藏医 ======================== */
      '<section class="ed-section" id="sec-ch10" data-toc-section data-toc-label="第十章 · 今天的藏医">',
        '<p class="ed-eyebrow">第十章 · 今天的藏医</p>',
        '<h2 class="ed-h2">今天的藏医，并没有停在三百年前的唐卡里</h2>',
        '<p class="ed-serif-line" style="margin-top:0">古老，不等于停止生长。</p>',
        '<p class="ed-p">2022年出版的《藏医药基本术语标准》藏文版，以《四部医典》为主要蓝本，并参考近60部藏医经典古籍，从两万多个医学名词中遴选出一万四千多个规范术语，用于藏医理论、临床、药物和科研等领域的规范表达。<sup class="ed-fn">[10]</sup></p>',
        '<div class="ed-timeline">',
          '<div class="ed-timeline-row"><span class="ed-timeline-year">2023</span><span class="ed-timeline-text">《四部医典》进入联合国教科文组织《世界记忆名录》。<sup class="ed-fn">[3]</sup></span></div>',
          '<div class="ed-timeline-row"><span class="ed-timeline-year">2025</span><span class="ed-timeline-text">《晶珠本草》入选第六批《中国档案文献遗产名录》。<sup class="ed-fn">[8]</sup></span></div>',
          '<div class="ed-timeline-row"><span class="ed-timeline-year">2026</span><span class="ed-timeline-text">《中华医藏·藏医药卷》发布，由西藏自治区藏医院、西南民族大学、青海省藏医药研究院联合编撰，共收录藏医药古籍94种，其中包括《四部医典》7种珍贵版本及相关经典文献。<sup class="ed-fn">[11]</sup></span></div>',
        '</div>',
        '<p class="ed-p">古籍仍在校勘，术语仍在规范，经典仍在研究，藏医仍然存在于今天的院校教育、医学研究和临床医疗中。</p>',
        '<div class="ed-callout-primary">',
          '<p class="ed-callout-serif">所以今天看曼唐，并不是参观一种已经结束的医学。</p>',
          '<p class="ed-callout-sub">而是在看一套知识是怎样穿过几百年，仍然被阅读、解释和继续使用。</p>',
        '</div>',
      '</section>',

      /* ======================== 总结 ======================== */
      '<section class="ed-section is-tinted" id="sec-summary" data-toc-section data-toc-label="总结">',
        '<p class="ed-eyebrow is-gold">最后，再看一次三棵树</p>',
        '<h2 class="ed-h2">藏医真正迷人的，不是“神秘”</h2>',
        '<p class="ed-p">看完这三棵医学之树，藏医的轮廓其实已经很清楚了。</p>',
        '<div class="ed-rule-list">',
          '<div class="ed-rule-row"><p class="ed-rule-title">五源</p><p class="ed-rule-val">把人放回自然之中。</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-title">隆、赤巴、培根三因</p><p class="ed-rule-val">解释生命的运动、温热转化与稳定滋养。</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-title">七种身体物质与三种排泄物</p><p class="ed-rule-val">把饮食、身体生成与排出连接起来。</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-title">生理和病理之树</p><p class="ed-rule-val">告诉我们健康与疾病属于同一套生命秩序的不同状态。</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-title">望、切、问</p><p class="ed-rule-val">让医者从多个方向寻找疾病线索。</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-title">饮食、起居、药物、外治</p><p class="ed-rule-val">把诊察结果带入治疗。</p></div>',
          '<div class="ed-rule-row"><p class="ed-rule-title">六味、三化味、八性、十七效</p><p class="ed-rule-val">构成藏药认识药物的方法。</p></div>',
        '</div>',
        '<p class="ed-p">而到了最后，藏医甚至继续追问：</p>',
        '<div class="ed-callout-gold"><p class="ed-callout-serif"><strong>掌握这些知识的人，应该成为一个怎样的医生？</strong></p></div>',
        '<p class="ed-p">这也许正是藏医最值得认识的文化魅力。</p>',
        '<p class="ed-p">不是把雪山、唐卡和古老药材包装成神秘符号。</p>',
        '<p class="ed-p">而是在漫长的高原生活与医疗实践中，人们试着理解：</p>',
        '<div class="ed-callout-primary is-centered">',
          '<p class="ed-callout-serif">生命怎样形成秩序，<br/>疾病怎样打破秩序，<br/>医者又怎样帮助人重新寻找秩序。</p>',
          '<div class="ed-callout-rule" aria-hidden="true"></div>',
          '<p class="ed-callout-finale">一棵树，最终长成了一套医学。</p>',
        '</div>',
      '</section>',

      /* ======================== 内容说明（阅读边界） ======================== */
      '<section class="ed-section is-warm" id="sec-notice" data-toc-section data-toc-label="内容说明">',
        '<div class="ed-eyebrow-rule"><i aria-hidden="true"></i><p class="ed-eyebrow is-gold">阅读边界</p></div>',
        '<h2 class="ed-h2">内容说明</h2>',
        '<div class="ed-boundary-list">',
          '<p class="ed-boundary-item">本页用于介绍藏医药历史文化与公开知识，不作为疾病诊断、治疗、用药、饮食调养或外治操作依据。</p>',
          '<p class="ed-boundary-item">“五源”“隆、赤巴、培根”“七种身体物质”“三种排泄物”“三化味”“八性”“十七效”等，均属于藏医学专业理论，不能直接等同于现代医学中的器官、神经、胆汁、黏液、激素、营养物质或检验指标。</p>',
          '<p class="ed-boundary-item">藏医脉诊和尿诊属于专业诊察方法，必须结合问诊、其他身体表现及必要的现代医学检查。不得依据网络图表、自行采集的尿液照片或单一脉象判断疾病。</p>',
          '<p class="ed-boundary-item">《四部医典》《晶珠本草》及其他古籍中的药物和方剂，需要经过文献版本、药材基原、炮制方法、质量标准和临床条件等多方面核实，不能直接照古方自行配药。</p>',
          '<p class="ed-boundary-item">药浴、灸疗、放血、罨敷及其他藏医外治方法，可能涉及药物、温度、皮肤损伤、出血、感染及其他风险，应由依法执业并具备相应专业能力的人员，在合法医疗机构中开展。</p>',
          '<p class="ed-boundary-item">本页展示的机构、医师和排班信息，用于帮助用户查找真实医疗服务，不构成对机构医疗水平、医师能力或治疗效果的评价。</p>',
        '</div>',
      '</section>',

      /* ======================== 参考资料 ======================== */
      '<section class="ed-section is-refs" id="sec-refs" data-toc-section data-toc-label="参考资料">',
        '<div class="ed-eyebrow-rule"><i aria-hidden="true"></i><p class="ed-refs-eyebrow">参考资料</p></div>',
        '<h2 class="ed-refs-title">资料来源</h2>',
        '<ol class="ed-refs-list">',
          '<li>[1] 罗布扎西.《新时代背景下藏医药文化的传承与发展——以藏医药唐卡为例》[EB/OL]. 中国藏学研究中心, 2023-05-31；中国国家博物馆.《〈四部医典〉曼唐长卷——娘本唐卡艺术传承成果展》[EB/OL].</li>',
          '<li>[2] 国家中医药管理局名词术语成果转化与规范推广项目审核资料：《四部医典》——四部结构、156章及主要内容。</li>',
          '<li>[3] 国家档案局.《〈四部医典〉和〈澳门功德林寺档案和手稿（1645—1980）〉成功入选〈世界记忆名录〉》[EB/OL]. 2023-06-05.</li>',
          '<li>[4] 西藏自治区人民政府.《听专家讲藏医学里的养生之道》[EB/OL]. 2024-10-15——五源、三因基础理论相关资料。</li>',
          '<li>[5] 中国藏学研究中心西藏文化博物馆.《展览｜藏医唐卡精品之一：生理和病理图》[EB/OL]. 2024-02-17.</li>',
          '<li>[6] 中国藏学研究中心西藏文化博物馆.《藏医唐卡精品之二：疾病的诊断图》[EB/OL]. 2024-02-18.</li>',
          '<li>[7] 中国藏学研究中心西藏文化博物馆.《展览｜藏医唐卡精品之三：疾病的治疗图》[EB/OL]. 2024-02-19.</li>',
          '<li>[8] 国家档案局.《〈晶珠本草〉——第六批〈中国档案文献遗产名录〉》[EB/OL]. 2025；俞佳, 张艺, 聂佳, 等.《藏医药经典著作〈晶珠本草〉的学术特色探析》[J]. 世界科学技术—中医药现代化, 2014, 16(1).</li>',
          '<li>[9] 中国藏学研究中心西藏文化博物馆.《展览｜藏医唐卡精品之六：医师应有的品德图》[EB/OL]. 2024-02-22.</li>',
          '<li>[10] 西藏自治区卫生健康委员会.《〈藏医药基本术语标准〉（藏文版）正式出版发行》[EB/OL]. 2022-05-23.</li>',
          '<li>[11] 国家新闻出版署.《〈中华医藏·藏医药卷〉在京发布》[EB/OL]. 2026-05-12.</li>',
        '</ol>',
      '</section>'
    ].join('');

    return {
      id: 'tibetan',
      navTitle: '认识藏医',
      kicker: '民族医学 · 文化专题',
      badge: '藏医',
      title: '认识藏医',
      subtitle: '从《四部医典》与三棵医学之树，看懂藏医',
      boundaryHint: '传统医学文化科普，仅供阅读了解，不作为诊疗或自行用药依据。',
      hero: {
        webpSrc: base + 'assets/images/ethnic/tibetan-medicine-hero.webp',
        pngSrc: base + 'assets/images/ethnic/tibetan-medicine-hero-hd.webp',
        width: 1298,
        height: 1212,
        alt: '藏医：生于雪域，观五源三因之衡，承医典曼唐之学',
        title: '藏医专题主视觉',
        caption: '生于雪域，观五源三因之衡，承医典曼唐之学。'
      },
      tocSections: tocSections,
      articleHtml: html
    };
  }

  global.BYKY_ETHNIC_TOPICS = global.BYKY_ETHNIC_TOPICS || {};
  global.BYKY_ETHNIC_TOPICS.tibetan = buildTibetanTopic;
})(window);
