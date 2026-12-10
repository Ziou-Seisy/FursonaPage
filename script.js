/* 兽设设定表渲染器
   —— 正常渲染时，页面上所有能看到的文字都来自 data.json。
   —— 角色 id 只认 URL 的 ?name=<id>：缺失或不合法直接进错误页，不做任何缓存、不做兜底。
   —— 错误页文案集中在下面的 TEXT 常量里（只改 JS 的前提下，这是唯一能放可见文字的地方）。 */

(function () {
  'use strict';

  /* ---------- 错误页文案（要改措辞只动这里）---------- */
  var TEXT = {
    missing: {
      code: '默认页',
      title: '缺少角色<id>参数',
      desc: '这个地址没有指定角色。请在链接后面加上角色<id>。'
    },
    invalid: {
      code: '400',
      title: '角色<id>不合法',
      desc: '角色<id>只能包含字母、数字、下划线或短横线。'
    },
    notfound: {
      code: '404 · QwQ',
      title: '找不到这个角色',
      desc: '服务器上没有这个角色的数据文件……'
    },
    broken: {
      code: '500 · What?',
      title: '数据内容有误',
      desc: '数据文件读到了，但内容无法解析或缺少必要字段，请检查 JSON 格式。'
    }
  };

  var SAFE_ID = /^[A-Za-z0-9_-]+$/; // 目录名白名单，防止路径穿越

  /* ---------- 基础工具 ---------- */
  function $(id) { return document.getElementById(id); }

  // HTML 转义：所有来自 JSON 的文本都要先过这一层
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // 先全量转义，再放行一小撮内联标签（<wbr>/<br>/<b>/<strong>/<em>/<i>/<sub>/<sup>），
  // 这样 JSON 里可以用 <wbr> 控制中文长串的换行点，同时挡掉脚本注入。
  function rich(s) {
    return esc(s).replace(/&lt;(\/?)(wbr|br|b|strong|em|i|sub|sup)(\s*\/?)&gt;/gi, '<$1$2>');
  }

  // 写进 style="" 的值：剔除会破坏声明的字符，只留安全片段
  function cssv(v) {
    return String(v == null ? '' : v).replace(/[<>"'`;{}]/g, '');
  }

  function setRich(id, v) {
    var el = $(id);
    if (el) { el.innerHTML = rich(v); }
  }

  /* ---------- 角色 id：只读 URL，不碰 localStorage ---------- */
  // 返回 { ok, id, reason }；reason 取 'missing' | 'invalid'
  function readId() {
    var raw = '';
    try { raw = new URLSearchParams(window.location.search).get('name') || ''; } catch (e) { raw = ''; }

    var id = String(raw).trim();
    if (!id) { return { ok: false, id: '', reason: 'missing' }; }
    if (!SAFE_ID.test(id)) { return { ok: false, id: id, reason: 'invalid' }; }
    return { ok: true, id: id, reason: '' };
  }

  // JSON 里的 img 只写文件名，这里统一拼成 data/<id>/assets/<文件>
  // 顺带剥掉可能误填的目录前缀（不支持绝对 URL 与子目录）
  function assetUrl(id, file) {
    return 'data/' + id + '/assets/' + String(file || '').replace(/^.*[\\/]/, '');
  }

  /* ---------- 错误页 ---------- */
  // 只依赖 CSS 变量做配色，样式全部内联，保证“只改 JS”也能独立成型
  function showError(spec, detail) {
    document.title = spec.title;

    var wrap = document.createElement('div');
    wrap.id = 'app-error';
    wrap.setAttribute('style',
      'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;' +
      'padding:24px;background:var(--bg,#FBFAF7);color:var(--ink,#2E2C33);' +
      'font-family:var(--sans,"Microsoft YaHei",sans-serif);z-index:30;');

    wrap.innerHTML =
      '<div style="max-width:520px;width:100%;background:var(--card,#FFF);' +
      'border:1px solid var(--line,#E2DCD4);padding:clamp(24px,5vw,44px);">' +
        '<div style="font-family:var(--serif,serif);font-size:clamp(44px,9vw,64px);' +
        'line-height:1;letter-spacing:2px;color:var(--accent,#5468A8);">' + esc(spec.code) + '</div>' +
        '<h1 style="margin:18px 0 0;font-family:var(--serif,serif);font-size:clamp(19px,3vw,23px);' +
        'letter-spacing:2px;font-weight:700;">' + esc(spec.title) + '</h1>' +
        '<div style="height:1px;background:var(--line,#E2DCD4);margin:16px 0 14px;"></div>' +
        '<p style="margin:0;font-size:13px;line-height:1.8;color:var(--ink-2,#4A4658);">' +
        esc(spec.desc) + '</p>' +
        (detail
          ? '<p style="margin:12px 0 0;font-family:var(--mono,monospace);font-size:11px;' +
            'line-height:1.7;color:var(--muted,#8A8592);word-break:break-all;">' + esc(detail) + '</p>'
          : '') +
        '<button type="button" id="app-error-retry" style="margin-top:20px;padding:8px 18px;' +
        'font-family:inherit;font-size:12px;letter-spacing:1px;cursor:pointer;' +
        'color:var(--accent,#5468A8);background:transparent;' +
        'border:1px solid var(--accent,#5468A8);">' + esc(TEXT.retry || '重新加载') + '</button>' +
      '</div>';

    document.body.appendChild(wrap);

    var btn = $('app-error-retry');
    if (btn) { btn.addEventListener('click', function () { window.location.reload(); }); }
  }

  TEXT.retry = '重新加载';

  /* ---------- 各类型区块的渲染 ---------- */

  // 通用小标题：编号 + 标题 + 细分隔线 + 右侧提示
  function headOf(sec) {
    var no = sec.no || '';
    var hint = sec.hint || '';
    if (!no && !sec.title) { return ''; }
    return '<div class="sec-head">' +
      (no ? '<span class="no">' + esc(no) + '</span>' : '') +
      '<h2>' + rich(sec.title || '') + '</h2><i></i>' +
      (hint ? '<span class="hint">' + rich(hint) + '</span>' : '') +
      '</div>';
  }

  // type: views —— 三视图（带网格纸底）+ 下方演化标签
  // 每张图可独立给 height（桌面高度）与 mobileWidth（窄屏宽度）
  function bodyViews(sec, id) {
    var figs = (sec.items || []).map(function (it) {
      var st = '--h:' + cssv(it.height || '300px') + ';--mw:' + cssv(it.mobileWidth || 'min(60vw,240px)');
      return '<div class="fig" style="' + st + '">' +
        '<img src="' + esc(assetUrl(id, it.img)) + '" alt="' + esc(it.alt || '') + '" loading="lazy">' +
        '<span class="cap">' + (it.caption ? '<b>' + rich(it.caption) + '</b>' : '') +
        (it.captionEn ? rich(it.captionEn) : '') + '</span>' +
        '</div>';
    }).join('');

    var out = '<div class="figrow"' + (sec.gap ? ' style="--gap:' + cssv(sec.gap) + '"' : '') + '>' + figs + '</div>';

    // 可选：龙 / 狼 / 狐 这类演化说明
    if (sec.tags && sec.tags.length) {
      out += '<div class="tags"' + (sec.tagMin ? ' style="--tag-min:' + cssv(sec.tagMin) + '"' : '') + '>' +
        sec.tags.map(function (t) {
          return '<div><span class="tag">' + rich(t.tag || '') + '</span>' +
            '<span class="d">' + rich(t.desc || '') +
            (t.en ? '<em>' + rich(t.en) + '</em>' : '') + '</span></div>';
        }).join('') +
        '</div>';
    }
    return out;
  }

  // type: palette —— 配色组；每组可调 chipMin（色块最小宽）与 chipHeight（色块高）
  function bodyPalette(sec) {
    return (sec.groups || []).map(function (g) {
      var st = '';
      if (g.chipMin) { st += '--chip-min:' + cssv(g.chipMin) + ';'; }
      if (g.chipHeight) { st += '--chip-h:' + cssv(g.chipHeight) + ';'; }

      var chips = (g.colors || []).map(function (c) {
        var label = c.label || c.hex || ''; // 色号：优先 label，没写就退回 hex
        return '<div class="chip">' +
          '<span class="color" style="background:' + esc(c.hex || 'transparent') + '"></span>' +
          '<span class="n">' + rich(c.name || '') + '</span>' +
          (label ? '<span class="h">' + esc(label) + '</span>' : '') +
          '</div>';
      }).join('');

      return '<div class="pal-group"><div class="pal-head">' +
        '<span class="t">' + rich(g.title || '') + '</span>' +
        '<span class="n">' + rich(g.en || '') + '</span></div>' +
        '<div class="chips"' + (st ? ' style="' + st + '"' : '') + '>' + chips + '</div></div>';
    }).join('');
  }

  // type: cards —— 等宽卡片网格（细节特写）；不带 img 的卡片走纯文字样式
  function bodyCards(sec, id) {
    var st = '';
    if (sec.cardMin) { st += '--card-min:' + cssv(sec.cardMin) + ';'; }
    if (sec.imgHeight) { st += '--img-h:' + cssv(sec.imgHeight) + ';'; }
    if (sec.gap) { st += '--gap:' + cssv(sec.gap) + ';'; }

    var items = (sec.items || []).map(function (it) {
      var hasImg = !!it.img;
      return '<div class="card' + (hasImg ? '' : ' noimg') + '">' +
        (hasImg ? '<img src="' + esc(assetUrl(id, it.img)) + '" alt="' + esc(it.alt || '') + '" loading="lazy">' : '') +
        (it.title ? '<span class="t">' + rich(it.title) + '</span>' : '') +
        (it.desc ? '<span class="d">' + rich(it.desc) + '</span>' : '') +
        '</div>';
    }).join('');

    return '<div class="grid"' + (st ? ' style="' + st + '"' : '') + '>' + items + '</div>';
  }

  // type: notes —— 多栏说明；items 可为字符串数组，也可只给单条 body
  function bodyNotes(sec) {
    var st = sec.noteMin ? '--note-min:' + cssv(sec.noteMin) + ';' : '';
    var items = (sec.items || []).map(function (it) {
      var list = Array.isArray(it.items)
        ? '<ul>' + it.items.map(function (l) { return '<li>' + rich(l) + '</li>'; }).join('') + '</ul>'
        : '<ul><li>' + rich(it.body || '') + '</li></ul>';

      return '<div class="note"><h3>' + rich(it.title || '') +
        (it.en ? '<span class="en">' + rich(it.en) + '</span>' : '') +
        '</h3>' + list + '</div>';
    }).join('');
    return '<div class="notes"' + (st ? ' style="' + st + '"' : '') + '>' + items + '</div>';
  }

  // type: text —— 纯文字段落；body 可给字符串或字符串数组（数组按多段渲染）
  function bodyText(sec) {
    var st = sec.blockMin ? '--block-min:' + cssv(sec.blockMin) + ';' : '';
    var items = (sec.items || []).map(function (it) {
      var body = Array.isArray(it.body)
        ? '<p>' + it.body.map(function (p) { return rich(p); }).join('</p><p>') + '</p>'
        : '<p>' + rich(it.body || '') + '</p>';
      return '<div class="block">' + (it.title ? '<h3>' + rich(it.title) + '</h3>' : '') + body + '</div>';
    }).join('');
    return '<div class="blocks"' + (st ? ' style="' + st + '"' : '') + '>' + items + '</div>';
  }

  // 按 type 分发
  function bodyOf(sec, id) {
    switch (sec.type) {
      case 'views':   return bodyViews(sec, id);
      case 'palette': return bodyPalette(sec);
      case 'cards':   return bodyCards(sec, id);
      case 'notes':   return bodyNotes(sec);
      case 'text':    return bodyText(sec);
      default:        return '';
    }
  }

  /* ---------- 旧扁平结构的兼容转换 ----------
     早期 data.json 是 { views:{items,lineage}, palette:{groups}, details:{items}, notes:{items} }，
     这里在内存里翻译成 sections，页面代码不用再区分新旧两种格式。 */
  function legacySections(data) {
    var out = [];

    if (data.views) {
      var v = data.views, vs = v.section || {};
      out.push({
        id: 'views', no: vs.no, title: vs.title, hint: vs.hint, type: 'views',
        items: (v.items || []).map(function (it) {
          return {
            img: it.img, alt: it.alt, caption: it.caption, captionEn: it.captionEn,
            // 旧格式没有尺寸字段，三视图按默认高度铺开
            height: '300px', mobileWidth: 'min(60vw,240px)'
          };
        }),
        tags: v.lineage
      });
    }
    if (data.palette) {
      var ps = (data.palette.section) || {};
      out.push({ id: 'palette', no: ps.no, title: ps.title, hint: ps.hint, type: 'palette', groups: data.palette.groups });
    }
    if (data.details) {
      var ds = (data.details.section) || {};
      out.push({
        id: 'details', no: ds.no, title: ds.title, hint: ds.hint, type: 'cards',
        cardMin: 'clamp(150px,18vw,240px)', imgHeight: 'clamp(120px,16vw,190px)',
        items: data.details.items
      });
    }
    if (data.notes) {
      var ns = (data.notes.section) || {};
      out.push({ id: 'notes', no: ns.no, title: ns.title, hint: ns.hint, type: 'notes', noteMin: '260px', items: data.notes.items });
    }
    return out;
  }

  /* ---------- 导航 / 页头 / 页脚 ---------- */
  // 顶部导航：左侧角色名+英文小字，右侧锚点链接
  // 没写 nav 时自动用各章节标题生成
  function renderNav(data, sections) {
    setRich('navName', data.meta.name);
    setRich('navSub', data.meta.navSub);

    var nav = data.nav;
    if (!nav || !nav.length) {
      nav = sections.filter(function (s) { return s.title; })
        .map(function (s) { return { id: s.id, label: s.title }; });
    }
    var links = $('navLinks');
    if (links) {
      links.innerHTML = nav.map(function (item) {
        return '<a href="#' + esc(item.id) + '" data-target="' + esc(item.id) + '">' + rich(item.label) + '</a>';
      }).join('');
    }
  }

  // 页头：小标题行、角色名、中文副标题 + 英文副标题、基础信息网格
  // info 可写成数组（默认 4 列），也可写成 { columns: 4|3|2, items: [...] }
  function renderHeader(data) {
    setRich('eyebrow', data.meta.eyebrow);
    setRich('charName', data.meta.name);
    setRich('subtitleCn', data.meta.subtitle);
    setRich('subtitleEn', data.meta.subtitleEn);

    var info = data.info || {};
    var items = Array.isArray(info) ? info : (info.items || []);
    var cols = Array.isArray(info) ? 4 : (info.columns || 4);
    var grid = $('infoGrid');
    if (!grid) { return; }

    grid.className = 'info' + (cols === 3 ? ' cols-3' : cols === 2 ? ' cols-2' : '');
    grid.innerHTML = items.map(function (it) {
      return '<div class="cell' + (it.em ? ' em' : '') + '">' +
        '<span class="k">' + rich(it.k) + '</span>' +
        '<span class="v">' + rich(it.v) + '</span>' +
        '</div>';
    }).join('');
  }

  // 逐个章节建 <section>，id 用 JSON 给的，没给就用序号占位
  function renderSections(data, id) {
    var host = $('content');
    if (!host) { return []; }
    host.innerHTML = '';

    var sections = data.sections || legacySections(data);
    sections.forEach(function (sec, i) {
      var el = document.createElement('section');
      el.id = sec.id || ('sec-' + (i + 1));
      el.innerHTML = headOf(sec) + bodyOf(sec, id);
      host.appendChild(el);
    });
    return sections;
  }

  function renderFooter(data) {
    setRich('footLeft', data.footer && data.footer.left);
    setRich('footRight', data.footer && data.footer.right);
  }

  /* ---------- 导航高亮（滚动到哪一节就点亮哪一项）---------- */
  function initScrollSpy() {
    if (!('IntersectionObserver' in window)) { return; }
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
    var targets = links.map(function (a) { return $(a.getAttribute('data-target')); })
      .filter(function (el) { return !!el; });
    if (!targets.length) { return; }

    // 收窄可视判定区到屏幕中段，避免两节同时命中
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        links.forEach(function (a) {
          a.classList.toggle('active', a.getAttribute('data-target') === entry.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

    targets.forEach(function (t) { io.observe(t); });
  }

  /* ---------- 总渲染 ---------- */
  // <title> 由 data.json 拼出：name + titleSep + sheetTitle
  function render(data, id) {
    var meta = (data && data.meta) || {};
    var parts = [meta.name, meta.sheetTitle].filter(Boolean);
    document.title = parts.join(meta.titleSep == null ? ' ' : meta.titleSep);
    document.documentElement.setAttribute('data-character', id);

    var sections = renderSections(data, id);
    renderNav(data, sections);
    renderHeader(data);
    renderFooter(data);
    initSpyAfterLayout();
  }

  // 放到下一帧再挂观察器，确保 section 已进 DOM 且已有布局尺寸
  function initSpyAfterLayout() {
    setTimeout(initScrollSpy, 0);
  }

  /* ---------- 取数据 ---------- */
  // 只认 data/<id>/data.json；不做本地兜底/镜像，失败一律进错误页
  function load(id) {
    var url = 'data/' + id + '/data.json';
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) {
        var e = new Error('HTTP ' + res.status);
        e.status = res.status;
        e.url = url;
        throw e;
      }
      return res.json().catch(function (err) {
        var e = new Error('JSON parse error');
        e.kind = 'parse';
        e.url = url;
        throw e;
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var got = readId();

    // name 缺失或不合法：不进渲染流程，直接报错
    if (!got.ok) {
      showError(TEXT[got.reason], got.id ? 'name=' + got.id : '报错：URL 缺少 `?name=<id>`');
      return;
    }

    var id = got.id;
    load(id)
      .then(function (data) {
        if (!data || !data.meta || (!data.sections && !data.views && !data.notes)) {
          showError(TEXT.broken, 'data/' + id + '/data.json');
          return;
        }
        render(data, id);
      })
      .catch(function (err) {
        var spec = TEXT.broken;
        var detail = err && err.url ? err.url : 'data/' + id + '/data.json';
        if (err && err.status === 404) { spec = TEXT.notfound; }
        showError(spec, detail);
        console.error('data load failed:', id, err);
      });
  });

})();
