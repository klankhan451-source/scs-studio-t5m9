/*
 * Scissor Skills Studio Pro — book assembly.
 * Builds the full page list (front cover, how-to & safety, practice pages
 * with optional blank backs, progress chart, certificate, back cover),
 * plus the KDP wrap-cover export and Etsy listing-image pages.
 * Units: 100 = 1 inch.
 */
var Book = (function () {
  'use strict';
  var E = Engine, f = E.f;

  var SIZES = {
    letter:  { W: 850, H: 1100, label: 'US Letter 8.5 × 11 in', margin: 60 },
    a4:      { W: 827, H: 1169, label: 'A4 210 × 297 mm', margin: 58 },
    kdp8511: { W: 850, H: 1100, label: 'KDP 8.5 × 11 in', margin: 60 },
    kdp810:  { W: 800, H: 1000, label: 'KDP 8 × 10 in', margin: 56 },
    kdp69:   { W: 600, H: 900,  label: 'KDP 6 × 9 in', margin: 48 }
  };
  /* Dash specs per the design system: Beginner 3-4 = 3.2pt, dash .17in,
   * gap .11in · Developing 4-5 = 2.5pt, dash .125in, gap .085in ·
   * Confident 5-7 = 2.0pt, dash .085in, gap .055in. icon = marker size. */
  var AGES = {
    '3-4': { sw: 4.44, dash: 17, gap: 11, icon: 60, label: 'Ages 3–4', levels: [1, 2, 3] },
    '4-5': { sw: 3.47, dash: 12.5, gap: 8.5, icon: 53, label: 'Ages 4–5', levels: [1, 2, 3, 4, 5] },
    '5-6': { sw: 2.78, dash: 8.5, gap: 5.5, icon: 47, label: 'Ages 5–6', levels: [1, 2, 3, 4, 5, 6] },
    '6-7': { sw: 2.78, dash: 8.5, gap: 5.5, icon: 47, label: 'Ages 6–7', levels: [1, 2, 3, 4, 5, 6] }
  };
  var LEVEL_NAMES = { 1: 'Level 1 · Straight Lines & Snips', 2: 'Level 2 · Wavy Lines', 3: 'Level 3 · Zigzag Lines', 4: 'Level 4 · Curves & Spirals', 5: 'Level 5 · Basic Shapes', 6: 'Level 6 · Cut-Outs & Cut-and-Paste' };

  function pageSVG(W, H, inner) {
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>';
  }
  var ENCOURAGEMENTS = ['Great cutting!', 'You are a cutting star!', 'Snip, snip — well done!', 'Keep going, superstar!', 'Steady hands, super work!'];
  /* Buyer-selectable book styles. Same engine + technical specs underneath;
   * the style changes palette, header/footer treatment and illustration feel.
   * bright = "Bright & Playful" (ChatGPT set, default) · calm = "Calm
   * Classroom" (Gemini set: cream + cobalt, sparser pages, washed art). */
  var STYLES = {
    bright: { pageBg: '#ffffff', border: '#8BAE9A', eyebrow: '#E98575', badge: '#F2C65D', badgeText: '#222222', heading: '#222222', tipBg: '#fdf3d7', tipText: '#6b5a1e', foot: '#d96a4e', accent: '#e07a1f', band: null },
    calm: { pageBg: '#fffdf7', border: '#ddd5c4', eyebrow: '#8a8172', badge: '#1D4ED8', badgeText: '#ffffff', heading: '#1D4ED8', tipBg: '#f4f0e6', tipText: '#5a5344', foot: '#8a8172', accent: '#1D4ED8', band: '#f4f0e6' }
  };
  function styleOf(cfg) { return STYLES[cfg.style] || STYLES.bright; }
  /* Soft per-level page tints (Bright style, colour books only) — pure
   * background dressing; the Calm style keeps its uniform cream page. */
  var LEVEL_TINTS = { 'LEVEL 1': '#fffaf0', 'LEVEL 2': '#f2f8ff', 'LEVEL 3': '#faf3ff', 'LEVEL 4': '#f2fbf0', 'LEVEL 5': '#fff7ea', 'LEVEL 6': '#fff4f6', 'BONUS': '#f6f2ff' };
  function sparkle(x, y, r, fill, op) {
    var pts = [], i, a, rr;
    for (i = 0; i < 8; i++) { a = i * Math.PI / 4 - Math.PI / 2; rr = i % 2 === 0 ? r : r * 0.3; pts.push(f(x + Math.cos(a) * rr) + ' ' + f(y + Math.sin(a) * rr)); }
    return '<polygon points="' + pts.join(' ') + '" fill="' + fill + '" opacity="' + op + '"/>';
  }
  function frame(cfg, size, levelLabel, heading, tip, content, pageNo) {
    var k = size.W / 850, ST = styleOf(cfg);
    var bg = ST.pageBg;
    if (cfg.colour && cfg.style !== 'calm' && levelLabel && LEVEL_TINTS[levelLabel]) bg = LEVEL_TINTS[levelLabel];
    var s = '<rect width="' + size.W + '" height="' + size.H + '" fill="' + bg + '"/>';
    s += '<rect x="26" y="26" width="' + (size.W - 52) + '" height="' + (size.H - 52) + '" rx="22" fill="none" stroke="' + (cfg.colour ? ST.border : '#dddddd') + '" stroke-width="3"/>';
    if (ST.band && cfg.colour) {
      s += '<path d="M48 26 H' + (size.W - 48) + ' A22 22 0 0 1 ' + (size.W - 26) + ' 48 V' + f(150 * k) + ' H26 V48 A22 22 0 0 1 48 26 Z" fill="' + ST.band + '"/>';
    }
    if (cfg.colour) {
      /* tiny sparkles tucked into the frame corners — clear of the eyebrow,
       * badge, encouragement line and page number on every side */
      var sop = cfg.style === 'calm' ? 0.3 : 0.5;
      s += sparkle(48, 48, 10 * k, ST.accent, sop) + sparkle(size.W - 48, 48, 7 * k, ST.accent, sop) +
           sparkle(48, size.H - 48, 7 * k, ST.accent, sop) + sparkle(size.W - 48, size.H - 48, 10 * k, ST.accent, sop);
    }
    s += '<text x="' + size.margin + '" y="' + f(84 * k) + '" font-size="' + f(19 * k) + '" font-weight="700" letter-spacing="' + f(4 * k) + '" fill="' + (cfg.colour ? ST.eyebrow : '#888') + '">MY CUTTING PRACTICE</text>';
    if (levelLabel) {
      var bw = (levelLabel.length * 15.5 + 34) * k;
      s += '<g><rect x="' + f(size.W - size.margin - bw) + '" y="52" width="' + f(bw) + '" height="' + f(44 * k) + '" rx="' + f(22 * k) + '" fill="' + (cfg.colour ? ST.badge : '#666') + '"/>' +
        '<text x="' + f(size.W - size.margin - bw + 18 * k) + '" y="' + f(52 + 30 * k) + '" font-size="' + f(24 * k) + '" font-weight="800" fill="' + (cfg.colour ? ST.badgeText : '#fff') + '">' + E.esc(levelLabel) + '</text></g>';
    }
    var hFs = 37 * k, hMax = size.W - size.margin * 2;
    if (heading.length * hFs * 0.52 > hMax) hFs = hMax / (heading.length * 0.52);
    s += '<text class="heading" x="' + size.margin + '" y="' + f(140 * k + 8) + '" font-size="' + f(hFs) + '" font-weight="800" fill="' + ST.heading + '">' + E.esc(heading) + '</text>';
    s += content;
    if (tip) {
      var tipText = '★ ' + tip;
      var tipFs = 21.5 * k;
      var approx = tipText.length * tipFs * 0.52; /* average glyph advance */
      var maxW = size.W - size.margin * 2 - 30;
      if (approx > maxW) tipFs = tipFs * maxW / approx;
      s += '<g><rect x="' + size.margin + '" y="' + f(size.H - 108 * k) + '" width="' + (size.W - size.margin * 2) + '" height="' + f(50 * k) + '" rx="' + f(14 * k) + '" fill="' + (cfg.colour ? ST.tipBg : '#f4f4f4') + '"/>' +
        '<text x="' + f(size.W / 2) + '" y="' + f(size.H - 108 * k + 33 * k) + '" text-anchor="middle" font-size="' + f(tipFs) + '" fill="' + (cfg.colour ? ST.tipText : '#555') + '">' + E.esc(tipText) + '</text></g>';
    }
    s += '<text x="' + size.margin + '" y="' + f(size.H - 30) + '" font-size="' + f(16.5 * k) + '" font-weight="700" fill="' + (cfg.colour ? ST.foot : '#999') + '">' +
      E.esc(ENCOURAGEMENTS[(pageNo || 1) % ENCOURAGEMENTS.length]) + '</text>';
    if (pageNo) s += '<text x="' + f(size.W - size.margin) + '" y="' + f(size.H - 30) + '" text-anchor="end" font-size="' + f(15 * k) + '" fill="#a9b4bf">Page ' + pageNo + '</text>';
    return pageSVG(size.W, size.H, s);
  }

  /* ---------------- How to use + safety page ---------------- */
  function howToPage(cfg, size) {
    var k = size.W / 850, W = size.W, s = '';
    s += '<rect width="' + W + '" height="' + size.H + '" fill="#fffdf6"/>';
    s += '<text x="' + f(W / 2) + '" y="' + f(96 * k) + '" text-anchor="middle" font-size="' + f(40 * k) + '" font-weight="800" fill="' + styleOf(cfg).heading + '">How to Use This Book</text>';
    s += '<text x="' + f(W / 2) + '" y="' + f(140 * k) + '" text-anchor="middle" font-size="' + f(23 * k) + '" fill="#666">A note for grown-ups — please read together first!</text>';
    var nameLine = cfg.childName ? E.esc(cfg.childName) : '________________';
    s += '<g><rect x="' + size.margin + '" y="' + f(164 * k) + '" width="' + (W - size.margin * 2) + '" height="' + f(108 * k) + '" rx="16" fill="' + (cfg.colour ? '#fff1cf' : '#f4f4f4') + '"/>' +
      '<text x="' + f(W / 2) + '" y="' + f(206 * k) + '" text-anchor="middle" font-size="' + f(25 * k) + '" font-weight="700" fill="#1b365d">This book belongs to ' + nameLine + '</text>' +
      '<text x="' + f(W / 2) + '" y="' + f(246 * k) + '" text-anchor="middle" font-size="' + f(22 * k) + '" fill="#1b365d">who is learning to cut! ✂</text></g>';
    var y = 330 * k;
    s += '<text x="' + size.margin + '" y="' + f(y) + '" font-size="' + f(28 * k) + '" font-weight="800" fill="' + styleOf(cfg).accent + '">✂ Scissor safety rules</text>'; y += 50 * k;
    var rules = [
      'Sit at a table to cut. Never walk or run with scissors.',
      'Always cut AWAY from your body and your fingers.',
      'Thumb in the top loop, pointing up — "thumbs up!"',
      'Other hand holds the paper, fingers far from the line.',
      'Carry scissors closed, blades held in your fist.',
      'Pass scissors handle-first. Grown-ups: please supervise.'
    ];
    rules.forEach(function (r) {
      s += '<text x="' + f(size.margin + 8) + '" y="' + f(y) + '" font-size="' + f(22.5 * k) + '" fill="#333">•  ' + r + '</text>'; y += 41 * k;
    });
    y += 18 * k;
    s += '<text x="' + size.margin + '" y="' + f(y) + '" font-size="' + f(28 * k) + '" font-weight="800" fill="' + styleOf(cfg).accent + '">✋ How to hold your scissors</text>'; y += 54 * k;
    var steps = [
      ['1', 'Thumb in the TOP loop, fingers in the bottom loop.'],
      ['2', 'Thumb UP to the sky — thumbs up cuts straight!'],
      ['3', 'Open wide, close slow. Turn the paper, not your hand.']
    ];
    steps.forEach(function (st) {
      s += '<circle cx="' + f(size.margin + 24) + '" cy="' + f(y - 9 * k) + '" r="' + f(20 * k) + '" fill="#2fa84f"/>' +
        '<text x="' + f(size.margin + 24) + '" y="' + f(y - 1 * k) + '" text-anchor="middle" font-size="' + f(23 * k) + '" font-weight="800" fill="#fff">' + st[0] + '</text>' +
        '<text x="' + f(size.margin + 60) + '" y="' + f(y) + '" font-size="' + f(22.5 * k) + '" fill="#333">' + st[1] + '</text>';
      y += 50 * k;
    });
    y += 16 * k;
    s += '<text x="' + size.margin + '" y="' + f(y) + '" font-size="' + f(28 * k) + '" font-weight="800" fill="' + styleOf(cfg).accent + '">⭐ How the levels work</text>'; y += 48 * k;
    var lv = ['Level 1: straight lines and snips. Then wavy (2), zigzag (3).',
      'Level 4: curves and spirals. Level 5: shapes to pop out.',
      'Level 6: cut-out pictures and cut-and-paste scenes.',
      'Finish an activity page, colour a star on the progress chart.',
      'Fill all the stars to earn your certificate at the end!'];
    lv.forEach(function (r) { s += '<text x="' + f(size.margin + 8) + '" y="' + f(y) + '" font-size="' + f(22.5 * k) + '" fill="#333">' + r + '</text>'; y += 41 * k; });
    /* (the old grey footer line was removed: the levels list fills the page
     * and the line printed on top of its last lines) */
    return pageSVG(W, size.H, s);
  }

  /* ---------------- Progress chart ----------------
   * rows: [{label, count}] — one star per activity ACTUALLY in the book. */
  function progressPage(cfg, size, rows) {
    var k = size.W / 850, W = size.W, s = '';
    s += '<rect width="' + W + '" height="' + size.H + '" fill="#fffdf6"/>';
    s += '<text class="heading" x="' + f(W / 2) + '" y="' + f(96 * k) + '" text-anchor="middle" font-size="' + f(38 * k) + '" font-weight="800" fill="' + styleOf(cfg).heading + '">MY SCISSOR SKILLS ADVENTURE</text>';
    s += '<text x="' + f(W / 2) + '" y="' + f(138 * k) + '" text-anchor="middle" font-size="' + f(21 * k) + '" fill="#666">Colour a star every time you finish a page. Fill them all to earn your certificate!</text>';
    var miles = [['10', 'PAGES', 'Cutting Star'], ['15', 'PAGES', 'Scissor Pro'], ['20', 'PAGES', 'SUPERSTAR!']];
    miles.forEach(function (m, i) {
      var cxm = W * (0.25 + i * 0.25);
      s += '<circle cx="' + f(cxm) + '" cy="' + f(196 * k) + '" r="' + f(34 * k) + '" fill="' + (cfg.style === 'calm' ? '#1D4ED8' : '#f2a007') + '"/>' +
        '<text x="' + f(cxm) + '" y="' + f(206 * k) + '" text-anchor="middle" font-size="' + f(30 * k) + '" font-weight="800" fill="#fff">' + m[0] + '</text>' +
        '<text x="' + f(cxm) + '" y="' + f(252 * k) + '" text-anchor="middle" font-size="' + f(16 * k) + '" font-weight="700" fill="#888">' + m[1] + '</text>' +
        '<text x="' + f(cxm) + '" y="' + f(276 * k) + '" text-anchor="middle" font-size="' + f(20 * k) + '" font-weight="800" fill="#1b365d">' + m[2] + '</text>';
    });
    var y = 316 * k, rowH = (size.H - 400 * k) / Math.max(6, rows.length);
    rows.forEach(function (row, li) {
      s += '<text x="' + size.margin + '" y="' + f(y + rowH * 0.36) + '" font-size="' + f(25 * k) + '" font-weight="700" fill="#1b365d">' + E.esc(row.label) + '</text>';
      var step = (size.W - size.margin * 2 - 60) / Math.max(5, row.count);
      var starR = Math.min(30 * k, rowH * 0.24);
      for (var i = 0; i < row.count; i++) {
        var sx = size.margin + 30 + i * step + 40;
        s += '<path d="' + E.SHAPES.star(sx, y + rowH * 0.74, starR) + '" fill="#fff" stroke="#f2a007" stroke-width="' + f(3.4 * k) + '" stroke-linejoin="round"/>';
      }
      if (li < rows.length - 1) s += '<line x1="' + size.margin + '" y1="' + f(y + rowH) + '" x2="' + (W - size.margin) + '" y2="' + f(y + rowH) + '" stroke="#eee" stroke-width="2"/>';
      y += rowH;
    });
    return pageSVG(W, size.H, s);
  }

  /* ---------------- Certificate (landscape, rotated on the page) ---------------- */
  function certificatePage(cfg, size) {
    var W = size.W, H = size.H;
    var LW = H, LH = W, k = LW / 1100; /* landscape canvas, fonts authored at 1100 wide */
    var s = '';
    s += '<rect width="' + W + '" height="' + H + '" fill="#fffdf6"/>';
    s += '<text x="' + f(W / 2) + '" y="' + f(H - 12) + '" text-anchor="middle" font-size="17" fill="#b9a06a">turn the book sideways to read the certificate!</text>';
    s += '<g transform="translate(' + f(W / 2) + ' ' + f(H / 2) + ') rotate(-90) translate(' + f(-LW / 2) + ' ' + f(-LH / 2) + ')">';
    s += '<rect x="30" y="30" width="' + (LW - 60) + '" height="' + (LH - 60) + '" rx="26" fill="none" stroke="#f2a007" stroke-width="7"/>';
    s += '<rect x="52" y="52" width="' + (LW - 104) + '" height="' + (LH - 104) + '" rx="18" fill="none" stroke="#1b365d" stroke-width="2.5"/>';
    [84, LW - 84].forEach(function (x) { [98, LH - 98].forEach(function (y) {
      s += '<path d="' + E.SHAPES.star(x, y, 26 * k) + '" fill="#f2a007"/>';
    }); });
    s += '<text x="' + f(LW / 2) + '" y="' + f(150 * k) + '" text-anchor="middle" font-size="' + f(34 * k) + '" fill="#e07a1f">✂ ✂ ✂</text>';
    s += '<text class="heading" x="' + f(LW / 2) + '" y="' + f(248 * k) + '" text-anchor="middle" font-size="' + f(66 * k) + '" font-weight="800" fill="' + styleOf(cfg).heading + '">SCISSOR SKILLS SUPERSTAR!</text>';
    s += '<text x="' + f(LW / 2) + '" y="' + f(316 * k) + '" text-anchor="middle" font-size="' + f(27 * k) + '" fill="#666">This certificate is proudly presented to</text>';
    if (cfg.childName) {
      s += '<text x="' + f(LW / 2) + '" y="' + f(428 * k) + '" text-anchor="middle" font-size="' + f(68 * k) + '" font-weight="800" fill="#e07a1f">' + E.esc(cfg.childName) + '</text>';
    }
    s += '<line x1="' + f(LW * 0.24) + '" y1="' + f(458 * k) + '" x2="' + f(LW * 0.76) + '" y2="' + f(458 * k) + '" stroke="#999" stroke-width="2.5"/>';
    s += '<text x="' + f(LW / 2) + '" y="' + f(528 * k) + '" text-anchor="middle" font-size="' + f(26 * k) + '" fill="#333">for completing the <tspan font-weight="700">' + E.esc(cfg.title) + '</tspan> cutting adventure —</text>';
    s += '<text x="' + f(LW / 2) + '" y="' + f(568 * k) + '" text-anchor="middle" font-size="' + f(24 * k) + '" fill="#555">straight lines, waves, zigzags, curves, shapes and pictures, cut like a star!</text>';
    s += '<line x1="' + f(LW * 0.1) + '" y1="' + f(672 * k) + '" x2="' + f(LW * 0.34) + '" y2="' + f(672 * k) + '" stroke="#999" stroke-width="2.5"/>';
    s += '<text x="' + f(LW * 0.22) + '" y="' + f(706 * k) + '" text-anchor="middle" font-size="' + f(21 * k) + '" fill="#666">Date</text>';
    s += '<circle cx="' + f(LW / 2) + '" cy="' + f(690 * k) + '" r="' + f(50 * k) + '" fill="#f2a007"/>';
    s += '<text x="' + f(LW / 2) + '" y="' + f(690 * k + 17 * k) + '" text-anchor="middle" font-size="' + f(46 * k) + '" fill="#fff">★</text>';
    s += '<line x1="' + f(LW * 0.66) + '" y1="' + f(672 * k) + '" x2="' + f(LW * 0.9) + '" y2="' + f(672 * k) + '" stroke="#999" stroke-width="2.5"/>';
    s += '<text x="' + f(LW * 0.78) + '" y="' + f(706 * k) + '" text-anchor="middle" font-size="' + f(21 * k) + '" fill="#666">Parent / teacher signature</text>';
    s += '</g>';
    return pageSVG(W, H, s);
  }

  /* ---------------- Build the whole book ---------------- */
  function buildBook(cfg) {
    cfg.style = cfg.style || 'bright';
    var size = SIZES[cfg.size] || SIZES.letter;
    var age = AGES[cfg.age] || AGES['4-5'];
    var seed = cfg.seed || (Date.now() % 100000);
    var rng = E.RNG(seed);
    var pics = [];
    cfg.themes.forEach(function (t) { (E.PICTURES[t] || []).forEach(function (p) { p.theme = t; pics.push(p); }); });
    /* shuffle pictures for variety */
    for (var i = pics.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), tmp = pics[i]; pics[i] = pics[j]; pics[j] = tmp; }
    var foodIdx = -1;
    pics.forEach(function (p, pi) { if (foodIdx < 0 && p.theme === 'food') foodIdx = pi; });
    var coverCtx = { W: size.W, H: size.H, title: cfg.title, ageLabel: age.label, childName: cfg.childName, publisher: cfg.publisher, colour: cfg.colour };
    var pages = [];
    pages.push({ cls: 'cover-front', svg: Covers.front(cfg.cover, coverCtx) });
    pages.push({ cls: 'howto', svg: howToPage(cfg, size) });
    var pageNo = 1;   /* printed footer number — counts content pages only */
    var actNo = 0;    /* "Activity N" heading number — starts at Activity 1 */
    var levelsUsed = [];
    var levelCounts = {}, shapesUsed = [], picThemesUsed = {}, bonusKinds = {}, bonusCount = 0;
    var seen = {};    /* page signatures — the same generator+picture never repeats */
    var cutPicsUsed = {}; /* pictures already used on a CUT page (cut-out,
        cut-and-paste, colour-then-cut) — never reused on another cut page,
        even by a different generator */
    var genRuns = {}; /* per-generator run counts — a repeated line page
        varies its path parameters instead of repeating the geometry */
    var foodServed = false;
    function makeCtx(picIdx, shapeIdx) {
      return {
        x: size.margin + 14, y: 168 * (size.W / 850) + 6, w: size.W - (size.margin + 14) * 2,
        h: size.H - 168 * (size.W / 850) - 140 * (size.W / 850),
        sw: age.sw, dash: age.dash, gap: age.gap, icon: age.icon, colour: cfg.colour,
        cutColour: '#222222',
        detailColour: cfg.style === 'calm' ? '#a89a7d' : (cfg.colour ? '#8BAE9A' : '#9a9a9a'),
        friends: cfg.style !== 'calm', calm: cfg.style === 'calm',
        rng: rng, pics: pics, picIdx: picIdx, shapeIdx: shapeIdx, genRuns: genRuns
      };
    }
    function picsUsed(ctx, from) {
      var out = [];
      if (!pics.length) return out;
      for (var q = from; q < ctx.picIdx; q++) out.push(pics[q % pics.length].name);
      return out;
    }
    function pushPractice(levelLabel, r) {
      pageNo++; actNo++;
      pages.push({ cls: 'practice', svg: frame(cfg, size, levelLabel, 'Activity ' + actNo + ' — ' + r.heading, r.tip, r.svg, pageNo) });
      if (cfg.oneSided) pages.push({ cls: 'blank', svg: pageSVG(size.W, size.H, '<rect width="' + size.W + '" height="' + size.H + '" fill="#ffffff"/>') });
    }
    function noteCutPage(usedNames) {
      /* contents tracking for cut-out type pages only (back-cover copy) */
      usedNames.forEach(function (nm) {
        for (var q = 0; q < pics.length; q++) if (pics[q].name === nm) {
          if (pics[q].theme) picThemesUsed[pics[q].theme] = 1;
          if (pics[q].theme === 'food') foodServed = true;
        }
      });
    }
    cfg.levels.forEach(function (lv) {
      var gens = E.GENERATORS[lv]; if (!gens || !gens.length) return;
      levelsUsed.push(lv);
      levelCounts[lv] = 0;
      for (var n = 0; n < cfg.perLevel; n++) {
        var placed = false, picShift = 0, genShift = 0;
        for (var attempt = 0; attempt < 10 && !placed; attempt++) {
          var gIdx = (n + genShift) % gens.length;
          var isCutPage = (lv === 6 && (gIdx === 1 || gIdx === 2));
          var ctx = makeCtx(pages.length * 3 + n + picShift, lv === 5 ? n : n + lv);
          if (isCutPage && !foodServed && foodIdx >= 0 && attempt === 0) ctx.picIdx = foodIdx;
          var picBefore = ctx.picIdx, shapeBefore = ctx.shapeIdx;
          var r = gens[gIdx](ctx);
          if (!r) { genShift++; continue; }
          var used = picsUsed(ctx, picBefore);
          var sig = lv + '|' + gIdx + '|' + used.join(',') + '|' + (lv === 5 ? E.SHAPE_NAMES[shapeBefore % E.SHAPE_NAMES.length] : '');
          if (seen[sig]) { if (used.length) picShift++; else genShift++; continue; }
          if (isCutPage && used.some(function (nm) { return cutPicsUsed[nm]; })) { picShift++; continue; }
          seen[sig] = 1;
          if (isCutPage) used.forEach(function (nm) { cutPicsUsed[nm] = 1; });
          if (lv === 5) { var shName = E.SHAPE_NAMES[shapeBefore % E.SHAPE_NAMES.length]; if (shapesUsed.indexOf(shName) < 0) shapesUsed.push(shName); }
          if (isCutPage) noteCutPage(used);
          pushPractice('LEVEL ' + lv, r);
          levelCounts[lv]++;
          placed = true;
        }
        if (!placed) { /* last resort: the plain slot page, so the book stays complete */
          var rF = gens[n % gens.length](makeCtx(pages.length * 3 + n, lv === 5 ? n : n + lv));
          if (rF) { pushPractice('LEVEL ' + lv, rF); levelCounts[lv]++; }
        }
      }
    });
    /* bonus pages */
    var bonusWanted = [];
    E.GENERATORS.bonus.forEach(function (b) { if (cfg.bonus[b.id]) bonusWanted.push(b); });
    bonusWanted.forEach(function (b, bi) {
      var reps = b.id === 'colour' ? 2 : 1;
      for (var n = 0; n < reps; n++) {
        var placed = false, picShift = 0;
        for (var attempt = 0; attempt < 10 && !placed; attempt++) {
          var ctx = makeCtx(40 + bi * 5 + n + picShift, 0);
          if (b.id === 'colour' && !foodServed && foodIdx >= 0 && attempt === 0) ctx.picIdx = foodIdx;
          var picBefore = ctx.picIdx;
          var r = b.gen(ctx);
          if (!r) { picShift++; continue; }
          var used = picsUsed(ctx, picBefore);
          var sig = 'B|' + b.id + '|' + used.join(',');
          if (seen[sig]) { picShift++; continue; }
          if (b.id === 'colour' && used.some(function (nm) { return cutPicsUsed[nm]; })) { picShift++; continue; }
          seen[sig] = 1;
          if (b.id === 'colour') used.forEach(function (nm) { cutPicsUsed[nm] = 1; });
          if (b.id === 'colour') noteCutPage(used);
          pushPractice('BONUS', r);
          bonusCount++; bonusKinds[b.id] = 1;
          placed = true;
        }
        if (!placed) {
          var rF = b.gen(makeCtx(40 + bi * 5 + n, 0));
          if (rF) { pushPractice('BONUS', rF); bonusCount++; bonusKinds[b.id] = 1; }
        }
      }
    });
    /* the book's ACTUAL contents — drives the progress chart + back cover */
    var contents = { levelCount: levelsUsed.length, shapes: shapesUsed, picThemes: picThemesUsed, bonus: bonusKinds };
    levelsUsed.forEach(function (lv) { contents['has' + lv] = levelCounts[lv] > 0; });
    cfg._contents = contents;
    coverCtx.contents = contents;
    var rows = levelsUsed.map(function (lv) { return { label: LEVEL_NAMES[lv], count: levelCounts[lv] || 0 }; });
    if (bonusCount > 0) rows.push({ label: 'Bonus · Extra Fun Pages', count: bonusCount });
    pages.push({ cls: 'progress', svg: progressPage(cfg, size, rows) });
    pages.push({ cls: 'certificate', svg: certificatePage(cfg, size) });
    pages.push({ cls: 'cover-back', svg: Covers.back(cfg.cover, coverCtx) });
    return { pages: pages, size: size, contentPages: pageNo + 3 };
  }

  /* ---------------- KDP wrap cover ---------------- */
  function wrapCover(cfg, totalPages) {
    var size = SIZES[cfg.size] || SIZES.letter;
    var bleed = 12.5, spine = Math.max(18, totalPages * 0.2252 + 8);
    var W = Math.round(size.W * 2 + spine + bleed * 2), H = size.H + bleed * 2;
    var coverCtx = { W: size.W, H: size.H, title: cfg.title, ageLabel: (AGES[cfg.age] || AGES['4-5']).label, childName: cfg.childName, publisher: cfg.publisher, colour: cfg.colour, contents: cfg._contents || null };
    var fam = Covers.FAMILIES[cfg.cover] || Covers.FAMILIES.classroom;
    var s = '<rect width="' + W + '" height="' + H + '" fill="' + fam.bg + '"/>';
    s += '<svg x="' + bleed + '" y="' + bleed + '" width="' + size.W + '" height="' + size.H + '" viewBox="0 0 ' + size.W + ' ' + size.H + '">' +
      Covers.back(cfg.cover, coverCtx).replace(/<\/?svg[^>]*>/g, '') + '</svg>';
    s += '<rect x="' + (bleed + size.W) + '" y="0" width="' + spine + '" height="' + H + '" fill="' + fam.accent + '"/>';
    if (totalPages >= 79) { /* KDP: no spine text on books under 79 pages */
      s += '<text transform="rotate(90 ' + f(bleed + size.W + spine / 2) + ' ' + f(H / 2) + ')" x="' + f(bleed + size.W + spine / 2) +
        '" y="' + f(H / 2 + 8) + '" text-anchor="middle" font-size="24" font-weight="700" fill="#fff">' +
        E.esc(cfg.title) + ' · Scissor Skills Practice Book' + (cfg.publisher ? ' · ' + E.esc(cfg.publisher) : '') + '</text>';
    }
    s += '<svg x="' + (bleed + size.W + spine) + '" y="' + bleed + '" width="' + size.W + '" height="' + size.H + '" viewBox="0 0 ' + size.W + ' ' + size.H + '">' +
      Covers.front(cfg.cover, coverCtx).replace(/<\/?svg[^>]*>/g, '') + '</svg>';
    return { svg: pageSVG(W, H, s), W: W, H: H };
  }

  /* ---------------- Etsy listing images ---------------- */
  function listingPages(cfg, sampleSvgs) {
    var W = 1000, H = 1000, size = SIZES[cfg.size] || SIZES.letter;
    var coverCtx = { W: size.W, H: size.H, title: cfg.title, ageLabel: (AGES[cfg.age] || AGES['4-5']).label, childName: cfg.childName, publisher: cfg.publisher, colour: cfg.colour };
    var pages = [];
    var s1 = '<rect width="' + W + '" height="' + H + '" fill="#fff6df"/>' +
      '<svg x="70" y="60" width="430" height="556" viewBox="0 0 ' + size.W + ' ' + size.H + '">' + Covers.front(cfg.cover, coverCtx).replace(/<\/?svg[^>]*>/g, '') + '</svg>' +
      /* Text column runs x=540 to the card edge (1000): keep every line
       * under ~420 units wide at its font size, or it clips on the right. */
      '<text x="540" y="240" font-size="50" font-weight="800" fill="#1b365d">Build complete</text>' +
      '<text x="540" y="300" font-size="50" font-weight="800" fill="#1b365d">scissor skills</text>' +
      '<text x="540" y="360" font-size="50" font-weight="800" fill="#1b365d">books in minutes</text>' +
      '<text x="540" y="440" font-size="30" fill="#e07a1f" font-weight="700">6 cutting levels · Ages 3–7</text>' +
      '<text x="540" y="492" font-size="30" fill="#e07a1f" font-weight="700">One-sided pages</text>' +
      '<text x="540" y="544" font-size="30" fill="#e07a1f" font-weight="700">KDP + Etsy sizes</text>' +
      '<text x="540" y="596" font-size="30" fill="#e07a1f" font-weight="700">Extended licence included</text>';
    pages.push(pageSVG(W, H, s1));
    var s2 = '<rect width="' + W + '" height="' + H + '" fill="#eef7ff"/>' +
      '<text x="500" y="90" text-anchor="middle" font-size="46" font-weight="800" fill="#1b365d">Real pages from the book</text>';
    sampleSvgs.slice(0, 3).forEach(function (svg, i) {
      s2 += '<svg x="' + (40 + i * 320) + '" y="150" width="300" height="388" viewBox="0 0 ' + size.W + ' ' + size.H + '">' + svg.replace(/<\/?svg[^>]*>/g, '') + '</svg>';
    });
    s2 += '<text x="500" y="620" text-anchor="middle" font-size="30" fill="#44607c">Every path has a start dot, a ✂ marker and a direction arrow</text>';
    pages.push(pageSVG(W, H, s2));
    return pages;
  }

  return { SIZES: SIZES, AGES: AGES, LEVEL_NAMES: LEVEL_NAMES, buildBook: buildBook, wrapCover: wrapCover, listingPages: listingPages };
})();
