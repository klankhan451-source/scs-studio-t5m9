/*
 * Scissor Skills Studio Pro — cover system.
 * Four coded front+back families. Covers are deliberately kept OUT of the
 * engine: restyle a family here without touching any cutting logic.
 * ctx = { W, H, title, ageLabel, childName, publisher, colour }
 */
var Covers = (function () {
  'use strict';
  var E = Engine, f = E.f;

  /* 12 cover families (ChatGPT system). `art` names a composition in ART or
   * 'pics:<theme>' for the picture-trio composition. Restyle freely — the
   * engine never reads this file. */
  var FAMILIES = {
    ocean:     { name: 'Ocean Explorers',    bg: '#7ed3f7', bgGrad: ['#29a7e1', '#8fdcff'], ink: '#0d3b66', accent: '#f28c13', accent2: '#ffd23e', soft: '#cdeffb', art: 'ocean', strip: '&#10004; CUT&ensp;&#8226;&ensp;&#10004; LEARN&ensp;&#8226;&ensp;&#10004; GROW!' },
    woodland:  { name: 'Woodland Friends',   bg: '#f6f3eb', ink: '#2d5a3c', accent: '#c87d4b', accent2: '#7c9a6e', soft: '#e3dcc8', art: 'pics:animals' },
    dino:      { name: 'Dino Adventure',     bg: '#eef7e6', ink: '#2e5d33', accent: '#e07a1f', accent2: '#7cb342', soft: '#d9ecc7', art: 'pics:animals' },
    rainbow:   { name: 'Boho Rainbow',       bg: '#fdf3e3', ink: '#6b4a2b', accent: '#e98575', accent2: '#8bae9a', soft: '#f7e3c3', art: 'rainbow' },
    builders:  { name: 'Little Builders',    bg: '#eef4fb', ink: '#1d4ed8', accent: '#f59e0b', accent2: '#10b981', soft: '#dbeafe', art: 'classroom' },
    garden:    { name: 'Little Garden',      bg: '#f2f8ec', ink: '#35652f', accent: '#e98575', accent2: '#8bae9a', soft: '#dcefd2', art: 'pics:nature' },
    shapes:    { name: 'Shape Explorers',    bg: '#e8f6ff', ink: '#103a6b', accent: '#f28c13', accent2: '#2fa84f', soft: '#cdeffb', art: 'classroom' },
    minimal:   { name: 'Minimal Modern',     bg: '#ffffff', ink: '#222222', accent: '#2879b8', accent2: '#f2c65d', soft: '#eef2f5', art: 'classroom' },
    retro:     { name: 'Retro Playtime',     bg: '#fdeed3', ink: '#7a3b12', accent: '#e8503a', accent2: '#f2a007', soft: '#f7dfae', art: 'rainbow' },
    storybook: { name: 'Storybook Watercolor', bg: '#fdf8ef', ink: '#5b4636', accent: '#c87d4b', accent2: '#7c9a6e', soft: '#f3e6cf', art: 'pics:animals' },
    space:     { name: 'Space Explorers',    bg: '#131b2e', ink: '#ffffff', accent: '#ffbe0b', accent2: '#3a86ff', soft: '#26314e', art: 'space', dark: true },
    inksaver:  { name: 'Ink Saver Classic',  bg: '#ffffff', ink: '#222222', accent: '#444444', accent2: '#888888', soft: '#eeeeee', art: 'classroom' }
  };
  var COVER_ORDER = ['ocean', 'woodland', 'dino', 'rainbow', 'builders', 'garden', 'shapes', 'minimal', 'retro', 'storybook', 'space', 'inksaver'];

  function wrapTitle(title, max) {
    var words = String(title || '').split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }
  function picCtx(colour) {
    return { sw: 4, colour: colour, cutColour: '#3a3a3a', detailColour: '#5b6b7a' };
  }
  function dashedTrail(W, y, colour) {
    var d = E.sinePath(30, y, W - 30, 26, 2.4, 0);
    return '<path d="' + d + '" fill="none" stroke="' + colour + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="16 13" opacity="0.65"/>' +
      '<text x="' + f(W - 92) + '" y="' + f(y - 24) + '" font-size="52" fill="' + colour + '">&#9986;</text>';
  }
  function confetti(rng, W, H, colours, n) {
    var s = '', i;
    for (i = 0; i < n; i++) {
      var x = rng() * W, y = rng() * H, r = 4 + rng() * 7;
      s += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '" fill="' + colours[i % colours.length] + '" opacity="0.5"/>';
    }
    return s;
  }
  function titleBlock(ctx, fam, y) {
    var lines = wrapTitle(ctx.title, 13), s = '', size = ctx.W > 700 ? 92 : 76;
    lines.forEach(function (ln, i) {
      s += '<text class="heading" x="' + f(ctx.W / 2) + '" y="' + f(y + i * size * 1.04) + '" text-anchor="middle" font-size="' + size +
        '" font-weight="800" fill="' + fam.ink + '">' + E.esc(ln) + '</text>';
    });
    return { svg: s, height: lines.length * size * 1.04 };
  }
  function ageBadge(ctx, fam, x, y) {
    return '<g><rect x="' + f(x - 118) + '" y="' + f(y - 34) + '" width="236" height="58" rx="29" fill="' + fam.accent + '"/>' +
      '<text x="' + f(x) + '" y="' + f(y + 6) + '" text-anchor="middle" font-size="30" font-weight="800" fill="#fff">' +
      E.esc(ctx.ageLabel) + '</text></g>';
  }
  function frontBase(ctx, fam, art) {
    var tb = titleBlock(ctx, fam, 236);
    var s = '';
    if (fam.bgGrad) {
      s += '<defs><linearGradient id="fbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + fam.bgGrad[0] + '"/><stop offset="1" stop-color="' + fam.bgGrad[1] + '"/></linearGradient></defs>';
    }
    s += '<rect width="' + ctx.W + '" height="' + ctx.H + '" fill="' + (fam.bgGrad ? 'url(#fbg)' : fam.bg) + '"/>';
    s += dashedTrail(ctx.W, 92, fam.accent2);
    s += ageBadge(ctx, fam, ctx.W - 172, 152);
    s += tb.svg;
    var subY = 236 + tb.height + 26;
    s += '<text x="' + f(ctx.W / 2) + '" y="' + f(subY) + '" text-anchor="middle" font-size="37" font-weight="700" fill="' + fam.accent + '">Scissor Skills Practice Book</text>';
    var artTop = subY + 48;
    s += art(artTop, ctx.H - 218 - artTop);
    /* 3-benefit strip */
    s += '<g><rect x="60" y="' + f(ctx.H - 198) + '" width="' + (ctx.W - 120) + '" height="58" rx="29" fill="' + fam.soft + '"/>' +
      '<text x="' + f(ctx.W / 2) + '" y="' + f(ctx.H - 160) + '" text-anchor="middle" font-size="28" font-weight="800" fill="' + fam.ink + '">' + (fam.strip || '&#9986; SNIP&ensp;&#8226;&ensp;&#9986; CUT&ensp;&#8226;&ensp;&#9986; CREATE') + '</text></g>';
    if (ctx.childName) {
      s += '<text x="' + f(ctx.W / 2) + '" y="' + f(ctx.H - 104) + '" text-anchor="middle" font-size="28" fill="' + fam.ink + '">Made for ' + E.esc(ctx.childName) + ' &#9998;</text>';
    }
    s += '<text x="' + f(ctx.W / 2) + '" y="' + f(ctx.H - 52) + '" text-anchor="middle" font-size="23" font-weight="700" fill="' + fam.ink + '" opacity="0.85">' + E.esc(ctx.publisher || '') + '</text>';
    return '<svg viewBox="0 0 ' + ctx.W + ' ' + ctx.H + '" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>';
  }

  var ART = {
    classroom: function (ctx, fam, top, zoneH) {
      var rng = E.RNG(7), s = confetti(rng, ctx.W, ctx.H, [fam.accent, fam.accent2, '#2fa84f', '#5ec8e6'], 26);
      var y = top + 16, bw = ctx.W * 0.62, bx = (ctx.W - bw) / 2, bh = Math.min(330, zoneH - 16);
      s += '<rect x="' + f(bx) + '" y="' + f(y) + '" width="' + f(bw) + '" height="' + f(bh) + '" rx="26" fill="#fff" stroke="' + fam.soft + '" stroke-width="8"/>';
      var c = { sw: 5, colour: ctx.colour, cutColour: '#3a3a3a', detailColour: '#8a97a5' };
      s += '<g transform="translate(' + f(bx + 36) + ' ' + f(y + 40) + ')">' +
        E.cutPath(E.sinePath(0, 60, bw - 72, 26, 3, 0), c, [0, 60], 0) +
        E.cutPath(E.zigzagPath(0, 160, bw - 72, 34, 62), c, [0, 160], -45) + '</g>';
      s += '<path d="' + E.SHAPES.star(bx + bw / 2, y + bh - 62, 44) + '" fill="' + fam.accent2 + '" opacity="0.85"/>';
      return s;
    },
    animals: function (ctx, fam, top, zoneH) {
      var s = '', c = picCtx(ctx.colour), zf = Math.min(1, zoneH / 380);
      s += '<ellipse cx="' + f(ctx.W * 0.5) + '" cy="' + f(top + zoneH * 0.62) + '" rx="' + f(ctx.W * 0.62) + '" ry="' + f(zoneH * 0.55) + '" fill="' + fam.soft + '"/>';
      s += E.pictureSVG(E.PICTURES.animals[0], ctx.W * 0.13, top + 10, ctx.W * 0.34 * zf + 60, c, 'colour');
      s += E.pictureSVG(E.PICTURES.animals[1], ctx.W * 0.56, top + 24, ctx.W * 0.32 * zf + 50, c, 'colour');
      s += E.pictureSVG(E.PICTURES.animals[2], ctx.W * 0.37, top + zoneH * 0.52, ctx.W * 0.26 * zf + 40, c, 'colour');
      return s;
    },
    rainbow: function (ctx, fam, top, zoneH) {
      var s = '', cx = ctx.W / 2, base = top + Math.min(330, zoneH), cols = ['#e8503a', '#f2a007', '#f7d038', '#2fa84f', '#5ec8e6', '#7b5ee0'], i;
      for (i = 0; i < cols.length; i++) {
        s += '<path d="' + E.arcPath(cx, base, 300 - i * 34, Math.PI, Math.PI * 2) + '" fill="none" stroke="' + cols[i] + '" stroke-width="30"/>';
      }
      s += '<ellipse cx="' + f(cx - 300) + '" cy="' + f(base) + '" rx="86" ry="42" fill="#fff"/>';
      s += '<ellipse cx="' + f(cx + 300) + '" cy="' + f(base) + '" rx="86" ry="42" fill="#fff"/>';
      s += '<circle cx="' + f(cx) + '" cy="' + f(base - 120) + '" r="52" fill="#f7d038"/>';
      s += E.detailCircle(cx - 18, base - 132, 6, { sw: 4, detailColour: '#1b365d' }, true);
      s += E.detailCircle(cx + 18, base - 132, 6, { sw: 4, detailColour: '#1b365d' }, true);
      s += '<path d="M' + f(cx - 22) + ' ' + f(base - 104) + ' Q' + f(cx) + ' ' + f(base - 88) + ' ' + f(cx + 22) + ' ' + f(base - 104) + '" fill="none" stroke="#1b365d" stroke-width="5" stroke-linecap="round"/>';
      return s;
    },
    space: function (ctx, fam, top, zoneH) {
      var rng = E.RNG(11), s = '', i, c = picCtx(ctx.colour), zf = Math.min(1, zoneH / 420);
      for (i = 0; i < 40; i++) {
        s += '<circle cx="' + f(rng() * ctx.W) + '" cy="' + f(top + rng() * zoneH) + '" r="' + f(2 + rng() * 3.4) + '" fill="#fff" opacity="' + f(0.4 + rng() * 0.6) + '"/>';
      }
      s += E.pictureSVG(E.PICTURES.space[0], ctx.W * 0.08, top + 120 * zf, ctx.W * 0.36 * zf + 50, c, 'colour');
      s += E.pictureSVG(E.PICTURES.vehicles[1], ctx.W * 0.46, top, ctx.W * 0.42 * zf + 50, c, 'colour');
      s += E.pictureSVG(E.PICTURES.space[2], ctx.W * 0.68, top + 200 * zf, ctx.W * 0.22 * zf + 40, c, 'colour');
      return s;
    },
    /* Lead family (owner's pick — the ChatGPT sample look): bright sky,
     * a big dashed star to cut, worksheet cards and sea friends. */
    ocean: function (ctx, fam, top, zoneH) {
      var s = '', c = picCtx(ctx.colour), u = Math.max(0.68, Math.min(1, zoneH / 560));
      var dc = { sw: 3.6, dash: 11, gap: 7.5, colour: false, cutColour: '#222222', detailColour: '#5b6b7a' };
      s += E.pictureSVG(E.PICTURES.nature[2], ctx.W * 0.76, top - 8, 148 * u, c, 'colour');
      /* big cut-out star, left-centre */
      var sx = ctx.W * 0.27, sy = top + zoneH * 0.40, sr = Math.min(148, zoneH * 0.33);
      s += '<path d="' + E.SHAPES.star(sx, sy, sr) + '" fill="#ffd23e" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>';
      s += '<path d="' + E.SHAPES.star(sx, sy, sr * 0.8) + '" fill="none" stroke="#d99a06" stroke-width="4" stroke-dasharray="10 8" stroke-linejoin="round"/>';
      s += '<text x="' + f(ctx.W * 0.05) + '" y="' + f(top + zoneH * 0.16) + '" font-size="' + f(104 * u) + '" fill="#ffffff" opacity="0.92">&#9986;</text>';
      /* worksheet cards, right side */
      var ccx = ctx.W * 0.55 + 131 * u, ccy = top + zoneH * 0.06 + 98 * u, cr = 60 * u;
      s += '<g transform="rotate(6 ' + f(ctx.W * 0.68) + ' ' + f(top + zoneH * 0.22) + ')">' +
        '<rect x="' + f(ctx.W * 0.55) + '" y="' + f(top + zoneH * 0.06) + '" width="' + f(262 * u) + '" height="' + f(196 * u) + '" rx="14" fill="#ffffff"/>' +
        '<circle cx="' + f(ccx) + '" cy="' + f(ccy) + '" r="' + f(cr) + '" fill="none" stroke="' + dc.cutColour + '" stroke-width="' + dc.sw + '" stroke-dasharray="' + dc.dash + ' ' + dc.gap + '"/>' + '</g>';
      s += '<g transform="rotate(-6 ' + f(ctx.W * 0.68) + ' ' + f(top + zoneH * 0.68) + ')">' +
        '<rect x="' + f(ctx.W * 0.56) + '" y="' + f(top + zoneH * 0.52) + '" width="' + f(246 * u) + '" height="' + f(178 * u) + '" rx="14" fill="#ffffff"/>' +
        '<g transform="translate(' + f(ctx.W * 0.56 + 22 * u) + ' ' + f(top + zoneH * 0.52 + 84 * u) + ')">' +
        E.cutPath(E.sinePath(0, 0, 200 * u, 30 * u, 2, 0), dc, [0, 0], 0) + '</g></g>';
      /* sea friends + bubbles along the bottom (thin-detail ctx so the
       * small pictures stay readable) */
      var c2 = { sw: 2.3, colour: ctx.colour, cutColour: '#3a3a3a', detailColour: '#5b6b7a' };
      s += E.pictureSVG(E.PICTURES.sea[0], ctx.W * 0.04, top + zoneH - 152 * u, 150 * u, c2, 'colour');
      s += E.pictureSVG(E.PICTURES.sea[2], ctx.W * 0.31, top + zoneH - 122 * u, 126 * u, c2, 'colour');
      [[0.47, 0.30, 13], [0.51, 0.18, 9], [0.44, 0.12, 7]].forEach(function (b) {
        s += '<circle cx="' + f(ctx.W * b[0]) + '" cy="' + f(top + zoneH * b[1]) + '" r="' + b[2] + '" fill="#ffffff" opacity="0.75"/>';
      });
      return s;
    }
  };

  function picsArt(set) {
    return function (ctx, fam, top, zoneH) {
      var s = '', c = picCtx(ctx.colour), zf = Math.min(1, zoneH / 380), set_pics = E.PICTURES[set] || E.PICTURES.animals;
      s += '<ellipse cx="' + f(ctx.W * 0.5) + '" cy="' + f(top + zoneH * 0.62) + '" rx="' + f(ctx.W * 0.62) + '" ry="' + f(zoneH * 0.55) + '" fill="' + fam.soft + '"/>';
      s += E.pictureSVG(set_pics[0], ctx.W * 0.13, top + 10, ctx.W * 0.34 * zf + 60, c, 'colour');
      s += E.pictureSVG(set_pics[1], ctx.W * 0.56, top + 24, ctx.W * 0.32 * zf + 50, c, 'colour');
      s += E.pictureSVG(set_pics[2], ctx.W * 0.37, top + zoneH * 0.42, ctx.W * 0.24 * zf + 30, c, 'colour');
      return s;
    };
  }

  function front(family, ctx) {
    var fam = FAMILIES[family] || FAMILIES.ocean;
    var artFn = fam.art && fam.art.indexOf('pics:') === 0 ? picsArt(fam.art.slice(5)) : (ART[fam.art] || ART.classroom);
    return frontBase(ctx, fam, function (top, zoneH) { return artFn(ctx, fam, top, zoneH); });
  }

  /* ---- back-cover contents lines, generated from the book's ACTUAL
   * contents (Book.buildBook passes ctx.contents) so the copy is always
   * true for the book in hand. Falls back to the standard list. ---- */
  var THEME_LABELS = { animals: 'animals', vehicles: 'vehicles', food: 'food', nature: 'nature', sea: 'sea creatures', space: 'space', holidays: 'holiday favourites' };
  var BONUS_LABELS = { colour: 'Colour-then-cut', hair: 'haircut fun', weave: 'paper weaving' };
  function joinWords(arr) {
    if (arr.length <= 1) return arr.join('');
    if (arr.length === 2) return arr[0] + ' and ' + arr[1];
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function contentItems(c) {
    var items = [];
    items.push('✂ ' + c.levelCount + ' levels of cutting practice, from first snips');
    items.push('     ' + (c.has6 ? 'to cut-and-paste scenes' : (c.has5 ? 'to pop-out shapes and pictures' : 'to confident, careful cutting')));
    var kinds = [];
    if (c.has1) kinds.push('Straight');
    if (c.has2) kinds.push('wavy');
    if (c.has3) kinds.push('zigzag');
    if (kinds.length) items.push('✂ ' + joinWords(kinds) + ' lines' + (c.has4 ? ' · curves · spirals' : ''));
    else if (c.has4) items.push('✂ Curves and spirals');
    if (c.shapes && c.shapes.length) items.push('✂ Cut-out shapes: ' + c.shapes.join(', '));
    var themes = [];
    Object.keys(c.picThemes || {}).forEach(function (t) { themes.push(THEME_LABELS[t] || t); });
    if (themes.length) items.push('✂ Cut-out ' + joinWords(themes));
    var bonus = [];
    Object.keys(c.bonus || {}).forEach(function (b) { bonus.push(BONUS_LABELS[b] || b); });
    if (bonus.length) items.push('✂ ' + cap(joinWords(bonus)));
    items.push('✂ Progress chart and a Certificate of Achievement');
    return items;
  }

  function back(family, ctx) {
    var fam = FAMILIES[family] || FAMILIES.ocean;
    var dark = !!fam.dark;
    var ink = fam.ink, s = '';
    s += '<rect width="' + ctx.W + '" height="' + ctx.H + '" fill="' + (dark ? fam.bg : fam.soft) + '"/>';
    s += '<text x="60" y="118" font-size="46" font-weight="800" fill="' + ink + '">Inside this book&#8230;</text>';
    var items = ctx.contents ? contentItems(ctx.contents) : [
      '✂ 6 levels of cutting practice, from first snips',
      '     to cut-and-paste scenes',
      '✂ Straight, wavy and zigzag lines · curves · spirals',
      '✂ Circles, squares, stars, hearts and more shapes',
      '✂ Cut-out animals, vehicles, food, nature, space',
      '✂ Colour-then-cut, haircut fun and paper weaving',
      '✂ Progress chart and a Certificate of Achievement'
    ];
    items.forEach(function (t, i) {
      s += '<text x="64" y="' + (192 + i * 54) + '" font-size="' + (t.length > 56 ? 23 : 27) + '" fill="' + ink + '">' + E.esc(t) + '</text>';
    });
    /* mini preview tiles */
    var c = { sw: 4.4, colour: ctx.colour, cutColour: dark ? '#e8eef7' : '#3a3a3a', detailColour: dark ? '#aebfd6' : '#8a97a5' };
    var tileY = 620, tileW = (ctx.W - 120 - 40) / 3, i2;
    var tiles = [
      function (x) { return E.cutPath(E.sinePath(x + 18, tileY + 92, x + tileW - 18, 22, 3, 0), c, [x + 18, tileY + 92], 0); },
      function (x) { return E.cutShape(E.SHAPES.star(x + tileW / 2, tileY + 92, 58), c, 'none') + E.marker(x + tileW / 2 - 34, tileY + 92 + 44, 215, 4.4); },
      function (x) { return E.pictureSVG(E.PICTURES.animals[3], x + tileW / 2 - 75, tileY + 22, 150, c, 'cut'); }
    ];
    for (i2 = 0; i2 < 3; i2++) {
      var tx = 60 + i2 * (tileW + 20);
      s += '<rect x="' + f(tx) + '" y="' + tileY + '" width="' + f(tileW) + '" height="196" rx="14" fill="#ffffff"/>' + tiles[i2](tx);
    }
    s += '<text x="60" y="' + (tileY + 268) + '" font-size="27" fill="' + ink + '" opacity="0.9">One-sided pages with blank backs — made for real cutting.</text>';
    s += '<text x="60" y="' + (tileY + 312) + '" font-size="27" font-weight="700" fill="' + ink + '">' + E.esc(ctx.publisher || '') + '</text>';
    /* blank barcode box */
    var bw = 200, bh = 120, bx = ctx.W - 60 - bw, by = ctx.H - 60 - bh;
    s += '<rect x="' + f(bx) + '" y="' + f(by) + '" width="' + bw + '" height="' + bh + '" fill="#ffffff" stroke="#c9c9c9" stroke-width="2"/>';
    return '<svg viewBox="0 0 ' + ctx.W + ' ' + ctx.H + '" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>';
  }

  var COVERS = COVER_ORDER.map(function (id) { return { id: id, name: FAMILIES[id].name }; });
  return { FAMILIES: FAMILIES, COVERS: COVERS, front: front, back: back };
})();
