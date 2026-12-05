/*
 * Scissor Skills Studio Pro — cutting engine.
 * Generates every practice page as SVG. All cutting paths share the same
 * furniture: a green start dot, an orange scissors marker and a direction
 * arrow, so a child always knows where to start and which way to cut.
 * Units: 100 units = 1 inch. Pages are drawn in a viewBox of pageW x pageH.
 */
var Engine = (function () {
  'use strict';

  /* ---------------- seeded RNG ---------------- */
  function RNG(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function f(n) { return Math.round(n * 10) / 10; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- path builders ---------------- */
  function sinePath(x1, y, x2, amp, waves, phase, holder) {
    var steps = Math.max(24, waves * 16), d = '', i, t, x, yy;
    for (i = 0; i <= steps; i++) {
      t = i / steps; x = x1 + (x2 - x1) * t;
      yy = y + Math.sin((t * waves * 2 + (phase || 0)) * Math.PI) * amp;
      d += (i === 0 ? 'M' : 'L') + f(x) + ' ' + f(yy) + ' ';
    }
    if (holder) holder.end = [x, yy];
    return d;
  }
  function varWavePath(x1, y, x2, amp1, amp2, w1, w2, holder) {
    var steps = 72, d = '', i, t, x, yy, amp, ph = 0, fr;
    for (i = 0; i <= steps; i++) {
      t = i / steps; x = x1 + (x2 - x1) * t;
      amp = amp1 + (amp2 - amp1) * t; fr = w1 + (w2 - w1) * t;
      ph += (Math.PI * 2 * fr) / steps;
      yy = y + Math.sin(ph) * amp;
      d += (i === 0 ? 'M' : 'L') + f(x) + ' ' + f(yy) + ' ';
    }
    if (holder) holder.end = [x, yy];
    return d;
  }
  function zigzagPath(x1, y, x2, toothH, toothW, holder) {
    var d = 'M' + f(x1) + ' ' + f(y) + ' ', x = x1, up = true;
    while (x + toothW <= x2 + 1) {
      x += toothW / 2; d += 'L' + f(x) + ' ' + f(y + (up ? -toothH : toothH)) + ' ';
      x += toothW / 2; d += 'L' + f(x) + ' ' + f(y) + ' '; up = !up;
    }
    if (holder) holder.end = [x, y];
    return d;
  }
  function sCurvePath(x1, y, x2, bend) {
    var mx = (x1 + x2) / 2;
    return 'M' + f(x1) + ' ' + f(y) + ' C' + f(x1 + (mx - x1) * 0.6) + ' ' + f(y - bend) + ', ' +
      f(mx + (x2 - mx) * 0.4) + ' ' + f(y + bend) + ', ' + f(x2) + ' ' + f(y);
  }
  function spiralPath(cx, cy, r0, r1, turns) {
    var steps = Math.floor(turns * 40), d = '', i, t, a, r;
    for (i = 0; i <= steps; i++) {
      t = i / steps; a = t * turns * Math.PI * 2 - Math.PI / 2;
      r = r0 + (r1 - r0) * t;
      d += (i === 0 ? 'M' : 'L') + f(cx + Math.cos(a) * r) + ' ' + f(cy + Math.sin(a) * r) + ' ';
    }
    return d;
  }
  function arcPath(cx, cy, r, a1, a2) {
    var x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
    var x2 = cx + Math.cos(a2) * r, y2 = cy + Math.sin(a2) * r;
    var large = (a2 - a1) > Math.PI ? 1 : 0;
    return 'M' + f(x1) + ' ' + f(y1) + ' A' + f(r) + ' ' + f(r) + ' 0 ' + large + ' 1 ' + f(x2) + ' ' + f(y2);
  }
  function starPoints(cx, cy, rO, rI, n, rot) {
    var pts = [], i, a, r;
    for (i = 0; i < n * 2; i++) {
      a = (rot || -Math.PI / 2) + i * Math.PI / n; r = i % 2 === 0 ? rO : rI;
      pts.push(f(cx + Math.cos(a) * r) + ' ' + f(cy + Math.sin(a) * r));
    }
    return 'M' + pts.join(' L') + ' Z';
  }

  /* ---- basic closed shapes, centred on cx,cy with "radius" s ---- */
  var SHAPES = {
    circle:  function (cx, cy, s) { return arcPath(cx, cy, s, 0, Math.PI * 2 - 0.001) + ' Z'; },
    square:  function (cx, cy, s) { return 'M' + f(cx - s) + ' ' + f(cy - s) + ' H' + f(cx + s) + ' V' + f(cy + s) + ' H' + f(cx - s) + ' Z'; },
    rectangle: function (cx, cy, s) { return 'M' + f(cx - s * 1.35) + ' ' + f(cy - s * 0.75) + ' H' + f(cx + s * 1.35) + ' V' + f(cy + s * 0.75) + ' H' + f(cx - s * 1.35) + ' Z'; },
    triangle: function (cx, cy, s) { return 'M' + f(cx) + ' ' + f(cy - s) + ' L' + f(cx + s * 0.95) + ' ' + f(cy + s * 0.8) + ' H' + f(cx - s * 0.95) + ' Z'; },
    oval:    function (cx, cy, s) {
      return 'M' + f(cx - s * 1.3) + ' ' + f(cy) + ' A' + f(s * 1.3) + ' ' + f(s * 0.85) + ' 0 1 0 ' + f(cx + s * 1.3) + ' ' + f(cy) +
             ' A' + f(s * 1.3) + ' ' + f(s * 0.85) + ' 0 1 0 ' + f(cx - s * 1.3) + ' ' + f(cy) + ' Z';
    },
    diamond: function (cx, cy, s) { return 'M' + f(cx) + ' ' + f(cy - s * 1.15) + ' L' + f(cx + s * 0.8) + ' ' + f(cy) + ' L' + f(cx) + ' ' + f(cy + s * 1.15) + ' L' + f(cx - s * 0.8) + ' ' + f(cy) + ' Z'; },
    star:    function (cx, cy, s) { return starPoints(cx, cy, s * 1.1, s * 0.48, 5); },
    heart:   function (cx, cy, s) {
      return 'M' + f(cx) + ' ' + f(cy + s * 0.95) +
        ' C' + f(cx - s * 1.25) + ' ' + f(cy + s * 0.25) + ', ' + f(cx - s * 1.05) + ' ' + f(cy - s * 0.75) + ', ' + f(cx - s * 0.45) + ' ' + f(cy - s * 0.8) +
        ' C' + f(cx - s * 0.15) + ' ' + f(cy - s * 0.82) + ', ' + f(cx) + ' ' + f(cy - s * 0.55) + ', ' + f(cx) + ' ' + f(cy - s * 0.4) +
        ' C' + f(cx) + ' ' + f(cy - s * 0.55) + ', ' + f(cx + s * 0.15) + ' ' + f(cy - s * 0.82) + ', ' + f(cx + s * 0.45) + ' ' + f(cy - s * 0.8) +
        ' C' + f(cx + s * 1.05) + ' ' + f(cy - s * 0.75) + ', ' + f(cx + s * 1.25) + ' ' + f(cy + s * 0.25) + ', ' + f(cx) + ' ' + f(cy + s * 0.95) + ' Z';
    }
  };
  var SHAPE_NAMES = ['circle', 'square', 'triangle', 'rectangle', 'oval', 'star', 'heart', 'diamond'];

  /* ---------------- cutting-path furniture ----------------
   * Standard marker set (ChatGPT design system): green START circle
   * (#2E9D63) + scissors icon + arrow + "START" label; blue FINISH
   * circle (#2879B8) + "FINISH" label. Labels keep both identifiable
   * in B&W mode. The start dot sits just BEFORE the first dash so it
   * never covers it. */
  var START_GREEN = '#2E9D63', FINISH_BLUE = '#2879B8';
  function marker(x, y, angleDeg, sw, icon, label, labelPos) {
    var a = (angleDeg || 0) * Math.PI / 180;
    var dx = x - Math.cos(a) * sw * 2.4, dy = y - Math.sin(a) * sw * 2.4; /* dot just before the path start */
    var ax = x + Math.cos(a) * (sw * 5.2), ay = y + Math.sin(a) * (sw * 5.2);
    var px = -Math.sin(a), py = Math.cos(a), s = sw * 2.4;
    var tip = (ax + Math.cos(a) * s * 1.6) + ' ' + (ay + Math.sin(a) * s * 1.6);
    var b1 = (ax + px * s) + ' ' + (ay + py * s), b2 = (ax - px * s) + ' ' + (ay - py * s);
    var lx = dx - Math.sin(a) * sw * 7.6, ly = dy + Math.cos(a) * sw * 7.6; /* label on the right-hand side of travel */
    var s = '<g class="cut-marker">' +
      '<polygon points="' + tip + ' ' + b1 + ' ' + b2 + '" fill="' + START_GREEN + '"/>' +
      '<circle cx="' + f(dx) + '" cy="' + f(dy) + '" r="' + f(sw * 2.1) + '" fill="' + START_GREEN + '" stroke="#fff" stroke-width="' + f(sw * 0.7) + '"/>' +
      '<text x="' + f(dx - sw * 1.5) + '" y="' + f(dy - sw * 4.8) + '" font-size="' + f(icon || sw * 10) + '" fill="#E98575">&#9986;</text>';
    if (label !== false) {
      if (labelPos === 'left') {
        /* label entirely BEFORE the start point, so a wavy first dash can
         * never graze it whatever the wave's phase */
        s += '<text x="' + f(dx - sw * 3.4) + '" y="' + f(dy + sw * 1.1) + '" text-anchor="end" font-size="' + f(sw * 3.3) + '" font-weight="800" fill="' + START_GREEN + '">START</text>';
      } else if (labelPos === 'below') {
        /* label centred under the dot (end-of-row markers with no room
         * on either side) */
        s += '<text x="' + f(dx) + '" y="' + f(dy + sw * 5.6) + '" text-anchor="middle" font-size="' + f(sw * 3.3) + '" font-weight="800" fill="' + START_GREEN + '">START</text>';
      } else {
        s += '<text x="' + f(lx) + '" y="' + f(ly + sw * 1.2) + '" text-anchor="middle" font-size="' + f(sw * 3.3) + '" font-weight="800" fill="' + START_GREEN + '">START</text>';
      }
    }
    return s + '</g>';
  }
  /* labelPos: falsy = dot only · true/'below' = label under the dot ·
   * 'right' / 'left' = label beside the dot (for vertical paths, where a
   * centred label would sit on the line itself) · 'above' = over the dot. */
  function finish(x, y, sw, labelPos) {
    var s = '<g class="finish-marker"><circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(sw * 1.9) +
      '" fill="' + FINISH_BLUE + '" stroke="#fff" stroke-width="' + f(sw * 0.7) + '"/>';
    if (labelPos) {
      /* labels keep a consistent clearance from the end dot and from the
       * last dash of the path, whichever side they sit on */
      var lx = x, ly = y + sw * 7.6, anchor = 'middle';
      if (labelPos === 'right') { lx = x + sw * 5.0; ly = y + sw * 1.1; anchor = 'start'; }
      else if (labelPos === 'left') { lx = x - sw * 5.0; ly = y + sw * 1.1; anchor = 'end'; }
      else if (labelPos === 'above') { ly = y - sw * 5.6; }
      s += '<text x="' + f(lx) + '" y="' + f(ly) + '" text-anchor="' + anchor + '" font-size="' + f(sw * 3.1) +
        '" font-weight="800" fill="' + FINISH_BLUE + '">FINISH</text>';
    }
    return s + '</g>';
  }
  function finishText(x, y, sw, anchor) {
    return '<text x="' + f(x) + '" y="' + f(y) + '" text-anchor="' + (anchor || 'middle') + '" font-size="' + f(sw * 3.1) +
      '" font-weight="800" fill="' + FINISH_BLUE + '">FINISH</text>';
  }
  function startDotPos(x, y, angleDeg, sw) {
    var a = (angleDeg || 0) * Math.PI / 180;
    return [x - Math.cos(a) * sw * 2.4, y - Math.sin(a) * sw * 2.4];
  }
  /* Marker cluster for CLOSED paths (shapes, cut-out pictures): start =
   * finish, so the whole cluster sits OUTSIDE the outline, just below the
   * start point — an up-arrow points at the start point, the green dot
   * sits below it, START to its right, FINISH to its left, the scissors
   * glyph at the far left. Nothing touches the outline itself. */
  function closedMarker(x, y, sw, icon) {
    var dy = y + sw * 6.3;
    return '<g class="cut-marker">' +
      '<polygon points="' + f(x) + ' ' + f(y + sw * 1.4) + ' ' + f(x - sw * 1.7) + ' ' + f(y + sw * 5.0) + ' ' + f(x + sw * 1.7) + ' ' + f(y + sw * 5.0) + '" fill="' + START_GREEN + '"/>' +
      '<circle cx="' + f(x) + '" cy="' + f(dy) + '" r="' + f(sw * 2.1) + '" fill="' + START_GREEN + '" stroke="#fff" stroke-width="' + f(sw * 0.7) + '"/>' +
      '<text x="' + f(x - sw * 17) + '" y="' + f(dy + sw * 1.1) + '" font-size="' + f(icon || sw * 10) + '" fill="#E98575">&#9986;</text>' +
      '<text x="' + f(x + sw * 4.6) + '" y="' + f(dy + sw * 1.1) + '" text-anchor="start" font-size="' + f(sw * 3.3) + '" font-weight="800" fill="' + START_GREEN + '">START</text>' +
      '<text x="' + f(x - sw * 4.6) + '" y="' + f(dy + sw * 1.1) + '" text-anchor="end" font-size="' + f(sw * 3.1) + '" font-weight="800" fill="' + FINISH_BLUE + '">FINISH</text>' +
      '</g>';
  }
  function dashOf(ctx) {
    return ctx.dash != null ? f(ctx.dash) + ' ' + f(ctx.gap) : f(ctx.sw * 3.4) + ' ' + f(ctx.sw * 2.4);
  }
  function cutPath(d, ctx, start, angle, end, endLabel, startLabel, labelPos) {
    var sw = ctx.sw;
    var s = '<path d="' + d + '" fill="none" stroke="' + ctx.cutColour + '" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="' + dashOf(ctx) + '"/>';
    if (end) {
      var lp = endLabel == null ? true : endLabel;
      if (lp === true) {
        /* aim the FINISH label away from the arriving path: when the path
         * RISES into its end point (a wave climbing to a crest, a zigzag
         * tooth), a label below the dot would sit on the last dash — so it
         * goes above the dot instead; every other end keeps it below */
        var nums = (d.match(/-?\d+\.?\d*/g) || []).map(Number), prev = null, k, pdx, pdy;
        for (k = nums.length - 4; k >= 0; k -= 2) {
          pdx = end[0] - nums[k]; pdy = end[1] - nums[k + 1];
          if (Math.sqrt(pdx * pdx + pdy * pdy) >= sw * 8) { prev = [nums[k], nums[k + 1]]; break; }
        }
        lp = (prev && (end[1] - prev[1]) < -sw * 2) ? 'above' : 'below';
      }
      s += finish(end[0], end[1], sw, lp);
    }
    if (start) s += marker(start[0], start[1], angle || 0, sw, ctx.icon, startLabel, labelPos);
    return s;
  }
  function cutShape(d, ctx, fill) {
    var sw = ctx.sw;
    return '<path d="' + d + '" fill="' + (fill || 'none') + '" stroke="' + ctx.cutColour + '" stroke-width="' + sw +
      '" stroke-linejoin="round" stroke-dasharray="' + dashOf(ctx) + '"/>';
  }
  function detailPath(d, ctx, w) {
    return '<path d="' + d + '" fill="none" stroke="' + ctx.detailColour + '" stroke-width="' + (w || ctx.sw * 0.55) +
      '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function detailCircle(cx, cy, r, ctx, filled) {
    return '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(r) + '" fill="' + (filled ? ctx.detailColour : 'none') +
      '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.55) + '"/>';
  }

  return {
    RNG: RNG, pick: pick, f: f, esc: esc,
    sinePath: sinePath, varWavePath: varWavePath, zigzagPath: zigzagPath,
    sCurvePath: sCurvePath, spiralPath: spiralPath, arcPath: arcPath, starPoints: starPoints,
    SHAPES: SHAPES, SHAPE_NAMES: SHAPE_NAMES,
    marker: marker, finish: finish, finishText: finishText, startDotPos: startDotPos, closedMarker: closedMarker,
    cutPath: cutPath, cutShape: cutShape, detailPath: detailPath, detailCircle: detailCircle
  };
})();

/* =====================================================================
 * Themed cut-out picture library. Each picture lives in a 240x240 box:
 * one dashed OUTLINE to cut, plus solid DETAIL lines that are NOT cut.
 * ===================================================================== */
Engine.PICTURES = (function () {
  var P = {};
  function add(theme, name, outline, details, zones) {
    (P[theme] = P[theme] || []).push({ name: name, outline: outline, details: details || [], zones: zones || [] });
  }
  var eye = function (x, y, r) { return 'M' + (x - r) + ' ' + y + ' a' + r + ' ' + r + ' 0 1 0 ' + (r * 2) + ' 0 a' + r + ' ' + r + ' 0 1 0 ' + (-r * 2) + ' 0'; };

  /* ---- Animals ---- */
  add('animals', 'Cat',
    'M52 84 L60 24 L98 52 Q120 40 142 52 L180 24 L188 84 Q208 110 200 154 Q192 216 120 218 Q48 216 40 154 Q32 110 52 84 Z',
    [eye(94, 116, 8), eye(146, 116, 8), 'M112 140 L128 140 L120 150 Z', 'M120 150 Q120 162 106 162 M120 150 Q120 162 134 162',
     'M44 133 L66 140 M46 159 L64 156 M196 133 L174 140 M194 159 L176 156'],
    [{ d: 'M52 84 L60 24 L98 52 Q120 40 142 52 L180 24 L188 84 Q208 110 200 154 Q192 216 120 218 Q48 216 40 154 Q32 110 52 84 Z', c: '#ffd9a0' }]);
  add('animals', 'Owl',
    'M120 22 L148 44 Q198 62 199 130 Q200 202 120 218 Q40 202 41 130 Q42 62 92 44 Z',
    [eye(92, 102, 17), eye(148, 102, 17), eye(92, 102, 6), eye(148, 102, 6), 'M108 128 L132 128 L120 142 Z',
     'M70 150 Q120 178 170 150', 'M84 176 Q120 196 156 176', 'M87 203 Q96 210 105 203 M135 203 Q144 210 153 203'],
    [{ d: 'M120 22 L148 44 Q198 62 199 130 Q200 202 120 218 Q40 202 41 130 Q42 62 92 44 Z', c: '#c9a7eb' }]);
  add('animals', 'Butterfly',
    'M120 106 C84 38 18 42 25 95 C29 132 84 134 117 121 C82 127 42 150 57 187 C70 219 117 198 120 158 C123 198 170 219 183 187 C198 150 158 127 123 121 C156 134 211 132 215 95 C222 42 156 38 120 106 Z',
    ['M120 106 L120 158', eye(120, 96, 9)],
    [{ d: 'M120 106 C84 38 18 42 25 95 C29 132 84 134 117 121 C82 127 42 150 57 187 C70 219 117 198 120 158 C123 198 170 219 183 187 C198 150 158 127 123 121 C156 134 211 132 215 95 C222 42 156 38 120 106 Z', c: '#ffc7dd' }]);
  add('animals', 'Bird',
    'M54 192 L88 152 Q50 110 74 64 Q94 28 140 32 Q190 36 198 80 L224 94 L198 108 Q206 134 176 162 Q144 192 96 188 Z',
    [eye(150, 76, 7), 'M196 84 L222 94 L196 106', 'M92 108 Q130 92 158 116 Q128 142 96 132', 'M98 174 L96 187 M117 176 L117 189'],
    [{ d: 'M54 192 L88 152 Q50 110 74 64 Q94 28 140 32 Q190 36 198 80 L224 94 L198 108 Q206 134 176 162 Q144 192 96 188 Z', c: '#aee3ff' }]);

  /* ---- Vehicles ---- */
  add('vehicles', 'Car',
    'M24 156 L32 108 Q36 90 58 88 L86 86 L106 54 Q112 44 126 44 L156 44 Q172 44 180 58 L198 88 L214 92 Q230 96 230 114 L228 156 Q228 168 216 168 L198 168 Q198 187 178 187 Q158 187 158 168 L92 168 Q92 187 72 187 Q52 187 52 168 L36 168 Q24 168 24 156 Z',
    ['M92 86 L110 56 L124 56 L124 86 Z', 'M132 56 L154 56 L172 86 L132 86 Z', 'M126 92 L126 160', eye(72, 168, 13), eye(178, 168, 13), 'M36 128 L84 128'],
    [{ d: 'M24 156 L32 108 Q36 90 58 88 L86 86 L106 54 Q112 44 126 44 L156 44 Q172 44 180 58 L198 88 L214 92 Q230 96 230 114 L228 156 Q228 168 216 168 L198 168 Q198 187 178 187 Q158 187 158 168 L92 168 Q92 187 72 187 Q52 187 52 168 L36 168 Q24 168 24 156 Z', c: '#ffb3b3' }]);
  add('vehicles', 'Rocket',
    'M120 12 Q170 62 174 128 L198 180 L162 170 Q158 198 136 206 L120 242 L104 206 Q82 198 78 170 L42 180 L66 128 Q70 62 120 12 Z',
    [eye(120, 96, 17), 'M84 132 Q120 148 156 132', 'M107 212 L120 236 L133 212'],
    [{ d: 'M120 12 Q170 62 174 128 L198 180 L162 170 Q158 198 136 206 L120 242 L104 206 Q82 198 78 170 L42 180 L66 128 Q70 62 120 12 Z', c: '#d7e9ff' }]);
  add('vehicles', 'Bus',
    'M36 44 L204 44 Q220 44 220 62 L220 176 Q220 192 204 192 L182 192 Q182 207 168 207 Q154 207 154 192 L86 192 Q86 207 72 207 Q58 207 58 192 L36 192 Q20 192 20 176 L20 62 Q20 44 36 44 Z',
    ['M34 62 L74 62 L74 100 L34 100 Z', 'M84 62 L118 62 L118 100 L84 100 Z', 'M128 62 L162 62 L162 100 L128 100 Z', 'M172 62 L206 62 L206 100 L172 100 Z', 'M20 118 L220 118', eye(72, 192, 12), eye(168, 192, 12)],
    [{ d: 'M36 44 L204 44 Q220 44 220 62 L220 176 Q220 192 204 192 L182 192 Q182 207 168 207 Q154 207 154 192 L86 192 Q86 207 72 207 Q58 207 58 192 L36 192 Q20 192 20 176 L20 62 Q20 44 36 44 Z', c: '#ffe08a' }]);

  /* ---- Food ---- */
  add('food', 'Apple',
    'M114 68 Q100 42 70 52 Q30 64 36 120 Q42 178 82 204 Q104 216 120 206 Q136 216 158 204 Q198 178 204 120 Q210 64 172 52 Q184 50 186 38 Q187 22 164 14 Q138 5 126 22 Q113 38 112 54 Q112 61 114 68 Z',
    ['M120 72 Q118 44 138 30', 'M138 32 Q168 22 176 44 Q152 56 138 32', 'M66 108 Q60 140 74 164'],
    [{ d: 'M114 68 Q100 42 70 52 Q30 64 36 120 Q42 178 82 204 Q104 216 120 206 Q136 216 158 204 Q198 178 204 120 Q210 64 172 52 Q184 50 186 38 Q187 22 164 14 Q138 5 126 22 Q113 38 112 54 Q112 61 114 68 Z', c: '#ffb3b3' }]);
  add('food', 'Ice Cream',
    'M60 82 A60 54 0 1 1 180 82 L128 216 Q120 226 112 216 Z',
    ['M76 118 L144 164 M160 118 L102 171 M88 96 L152 140', eye(120, 40, 11)],
    [{ d: 'M60 82 A60 54 0 1 1 180 82', c: '#ffc7dd' }]);
  add('food', 'Banana',
    'M46 48 Q34 148 112 198 Q166 230 210 192 Q148 194 102 148 Q56 102 64 42 Q54 36 46 48 Z',
    ['M64 66 Q76 130 128 168'],
    [{ d: 'M46 48 Q34 148 112 198 Q166 230 210 192 Q148 194 102 148 Q56 102 64 42 Q54 36 46 48 Z', c: '#ffec9e' }]);

  /* ---- Nature ---- */
  add('nature', 'Tree',
    'M120 18 Q150 42 178 50 Q216 64 206 102 Q230 138 198 160 Q206 198 158 200 L134 200 L134 224 L106 224 L106 200 L82 200 Q34 198 42 160 Q14 138 38 102 Q28 64 66 50 Q92 42 120 18 Z',
    [eye(84, 108, 10), eye(150, 88, 10), eye(120, 140, 10), 'M120 200 L120 224'],
    [{ d: 'M120 18 Q150 42 178 50 Q216 64 206 102 Q230 138 198 160 Q206 198 158 200 L82 200 Q34 198 42 160 Q14 138 38 102 Q28 64 66 50 Q92 42 120 18 Z', c: '#b5e3a8' }]);
  add('nature', 'Tulip',
    'M82 36 L102 76 L120 40 L138 76 L158 36 Q164 128 124 152 L124 174 Q140 150 170 152 Q162 192 124 200 L124 226 L108 226 L108 184 Q64 184 54 140 Q88 124 108 158 L108 152 Q76 128 82 36 Z',
    ['M108 180 Q72 168 62 138 Q96 140 108 162', 'M124 196 Q158 186 168 156 Q134 158 124 178'],
    [{ d: 'M82 36 L102 76 L120 40 L138 76 L158 36 Q164 128 124 152 L124 174 Q140 150 170 152 Q162 192 124 200 L124 226 L108 226 L108 184 Q64 184 54 140 Q88 124 108 158 L108 152 Q76 128 82 36 Z', c: '#ffc7dd' }]);
  add('nature', 'Sun',
    Engine.starPoints(120, 118, 106, 76, 12, -Math.PI / 2),
    [eye(96, 106, 8), eye(144, 106, 8), 'M94 140 Q120 160 146 140'],
    [{ d: Engine.starPoints(120, 118, 106, 76, 12, -Math.PI / 2), c: '#ffec9e' }]);

  /* ---- Under the Sea ---- */
  add('sea', 'Fish',
    'M24 124 Q74 50 148 60 L208 28 Q197 82 208 124 Q197 166 208 220 L148 188 Q74 198 24 124 Z',
    [eye(66, 108, 9), 'M104 76 Q88 124 104 172', 'M140 84 L140 164', 'M168 96 L168 152'],
    [{ d: 'M24 124 Q74 50 148 60 L208 28 Q197 82 208 124 Q197 166 208 220 L148 188 Q74 198 24 124 Z', c: '#aee3ff' }]);
  add('sea', 'Boat',
    'M120 16 L146 34 L121 34 L178 96 L206 96 L188 152 L68 152 L50 96 L110 96 Z',
    ['M120 16 L120 96', 'M120 16 L146 34 L120 34', eye(96, 124, 9), eye(140, 124, 9)],
    [{ d: 'M120 16 L146 34 L121 34 L178 96 L206 96 L188 152 L68 152 L50 96 L110 96 Z', c: '#ffd9a0' }]);
  add('sea', 'Whale',
    'M22 150 Q28 82 104 64 Q178 48 206 96 L228 62 Q234 112 216 142 Q226 172 194 182 Q118 208 58 188 Q26 178 22 150 Z',
    [eye(62, 128, 8), 'M60 168 Q120 186 180 168'],
    [{ d: 'M22 150 Q28 82 104 64 Q178 48 206 96 L228 62 Q234 112 216 142 Q226 172 194 182 Q118 208 58 188 Q26 178 22 150 Z', c: '#aee3ff' }]);

  /* ---- Space ---- */
  add('space', 'Planet',
    Engine.arcPath(120, 116, 76, 0, Math.PI * 2 - 0.001) + ' Z',
    ['M70 171 Q127 181 183 156', 'M55 149 Q123 167 192 133', eye(92, 96, 11), eye(140, 128, 8)],
    [{ d: Engine.arcPath(120, 116, 76, 0, Math.PI * 2 - 0.001) + ' Z', c: '#c9a7eb' }]);
  add('space', 'Star',
    Engine.starPoints(120, 120, 102, 46, 5),
    [eye(102, 112, 7), eye(138, 112, 7), 'M104 138 Q120 150 136 138'],
    [{ d: Engine.starPoints(120, 120, 102, 46, 5), c: '#ffec9e' }]);
  add('space', 'Moon',
    'M152 22 A98 98 0 1 0 152 218 A78 78 0 1 1 152 22 Z',
    ['M86 86 L90 100 L104 104 L90 108 L86 122 L82 108 L68 104 L82 100 Z'],
    [{ d: 'M152 22 A98 98 0 1 0 152 218 A78 78 0 1 1 152 22 Z', c: '#ffec9e' }]);

  /* ---- Holidays ---- */
  add('holidays', 'Pumpkin',
    'M120 54 Q108 36 118 20 Q128 8 144 16 Q154 24 148 42 Q168 40 180 58 Q216 86 204 142 Q194 198 154 210 Q120 218 86 210 Q46 198 36 142 Q24 86 60 58 Q90 34 120 54 Z',
    ['M112 52 Q114 30 132 22 L140 34 Q124 42 126 54', 'M84 108 L104 108 L94 128 Z', 'M136 108 L156 108 L146 128 Z', 'M78 152 Q120 176 162 152 Q146 190 120 192 Q94 190 78 152 Z', 'M84 66 Q66 120 78 188 M156 66 Q174 120 162 188'],
    [{ d: 'M120 54 Q108 36 118 20 Q128 8 144 16 Q154 24 148 42 Q168 40 180 58 Q216 86 204 142 Q194 198 154 210 Q120 218 86 210 Q46 198 36 142 Q24 86 60 58 Q90 34 120 54 Z', c: '#ffd9a0' }]);
  add('holidays', 'Christmas Tree',
    'M120 2 L124 10 L132 10 L126 16 L129 24 L160 74 L138 74 L178 128 L152 128 L194 186 L136 186 L136 218 L104 218 L104 186 L46 186 L88 128 L62 128 L102 74 L80 74 L111 24 L114 16 L108 10 L116 10 Z',
    [eye(104, 108, 8), eye(146, 140, 8), eye(96, 162, 8), eye(140, 88, 7), 'M120 2 L124 10 L132 10 L126 16 L129 24 L120 19 L111 24 L114 16 L108 10 L116 10 Z'],
    [{ d: 'M120 2 L124 10 L132 10 L126 16 L129 24 L160 74 L138 74 L178 128 L152 128 L194 186 L136 186 L104 186 L46 186 L88 128 L62 128 L102 74 L80 74 L111 24 L114 16 L108 10 L116 10 Z', c: '#b5e3a8' }]);
  add('holidays', 'Easter Egg',
    Engine.SHAPES.oval(120, 122, 92),
    [Engine.zigzagPath(52, 110, 188, 13, 27), Engine.zigzagPath(52, 148, 188, 13, 27), eye(84, 80, 7), eye(120, 84, 7), eye(156, 80, 7), eye(100, 182, 7), eye(140, 182, 7)],
    [{ d: Engine.SHAPES.oval(120, 122, 92), c: '#ffc7dd' }]);

  /* ---- Rich illustration layer -------------------------------------
   * Extra artwork per picture, in the same 240x240 box, used by the
   * 'art' render mode (friend / reward pictures) and, for `fills`, by
   * the colour-then-cut page as a colouring guide. `fills` are drawn
   * over the flat colour zones but UNDER the outline; `over` is drawn
   * last (cheeks, accessories, filled features); `pupils` are [x,y,r]
   * eye centres rendered as solid dots with a white sparkle. None of
   * this ever touches the dashed cutting outline in 'cut' mode. */
  function disc(x, y, r, fill, op) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>';
  }
  function FP(d, fill, op) {
    return '<path d="' + d + '" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>';
  }
  function S(d, stroke, w, op) {
    return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + (w || 5) +
      '" stroke-linecap="round" stroke-linejoin="round"' + (op ? ' opacity="' + op + '"' : '') + '/>';
  }
  function cheek(x, y, r) { return disc(x, y, r, '#ff9d9d', 0.55); }

  var ART = {
    'Cat': {
      fills: [FP('M64 38 L68 60 L88 50 Z', '#ff9fb0'), FP('M176 38 L172 60 L152 50 Z', '#ff9fb0'),
              FP('M120 158 Q154 158 152 190 Q150 215 120 215 Q90 215 88 190 Q86 158 120 158 Z', '#fff1de')],
      over: [FP('M112 140 L128 140 L120 150 Z', '#ef7d9b'), cheek(70, 140, 9), cheek(170, 140, 9)],
      pupils: [[94, 116, 4.6], [146, 116, 4.6]]
    },
    'Owl': {
      fills: [FP('M120 128 Q162 128 160 168 Q158 206 120 208 Q82 206 80 168 Q78 128 120 128 Z', '#eadcff'),
              FP('M50 108 Q34 150 54 190 Q68 148 60 116 Z', '#a982e0', 0.55),
              FP('M190 108 Q206 150 186 190 Q172 148 180 116 Z', '#a982e0', 0.55)],
      over: [FP('M108 128 L132 128 L120 142 Z', '#f5a623'), cheek(64, 126, 10), cheek(176, 126, 10)],
      pupils: [[92, 102, 6.5], [148, 102, 6.5]]
    },
    'Butterfly': {
      fills: [disc(68, 88, 14, '#d3a6ff', 0.85), disc(172, 88, 14, '#d3a6ff', 0.85),
              disc(74, 162, 10, '#d3a6ff', 0.85), disc(166, 162, 10, '#d3a6ff', 0.85),
              disc(68, 88, 6, '#ffffff', 0.8), disc(172, 88, 6, '#ffffff', 0.8),
              FP('M120 98 Q131 98 131 128 Q131 158 120 164 Q109 158 109 128 Q109 98 120 98 Z', '#8a6bc9')],
      over: [disc(120, 96, 9, '#b79ced'), S('M115 101 Q120 105.5 125 101', '#43302b', 3),
             /* antennae live in the art layer only: on a cut page they would
              * poke outside the dashed wings and be lost in the cutting */
             S('M112 66 Q92 40 74 34', '#43302b', 4), S('M128 66 Q148 40 166 34', '#43302b', 4)],
      pupils: [[116.5, 94, 2.4], [123.5, 94, 2.4]]
    },
    'Bird': {
      fills: [FP('M92 108 Q130 92 158 116 Q128 142 96 132 Z', '#7ec3ef'),
              FP('M92 138 Q126 160 162 142 Q148 178 116 184 Q90 178 86 156 Z', '#e3f4ff', 0.9)],
      over: [FP('M196 84 L222 94 L196 106 Z', '#f5a623'), cheek(126, 96, 8)],
      pupils: [[150, 76, 4.2]]
    },
    'Car': {
      fills: [FP('M92 86 L110 56 L124 56 L124 86 Z', '#bfe3ff'), FP('M132 56 L154 56 L172 86 L132 86 Z', '#bfe3ff'),
              FP('M27 122 L229 122 L229 138 L27 138 Z', '#f78d8d', 0.85)],
      over: [disc(72, 168, 13, '#43302b'), disc(178, 168, 13, '#43302b'),
             disc(72, 168, 6, '#d7dee2'), disc(178, 168, 6, '#d7dee2')],
      pupils: []
    },
    'Rocket': {
      fills: [disc(120, 96, 16, '#aee3ff'),
              FP('M66 128 L42 180 L78 170 Q70 148 66 128 Z', '#ef6461'),
              FP('M174 128 L198 180 L162 170 Q170 148 174 128 Z', '#ef6461'),
              FP('M108 214 L120 238 L132 214 Q127 219 120 219 Q113 219 108 214 Z', '#f7b733')],
      over: [FP('M112 210 L120 226 L128 210 Q120 215 112 210 Z', '#ef6461'), disc(114, 90, 5, '#ffffff', 0.85)],
      pupils: []
    },
    'Bus': {
      fills: [FP('M34 62 L74 62 L74 100 L34 100 Z', '#bfe3ff'), FP('M84 62 L118 62 L118 100 L84 100 Z', '#bfe3ff'),
              FP('M128 62 L162 62 L162 100 L128 100 Z', '#bfe3ff'), FP('M172 62 L206 62 L206 100 L172 100 Z', '#bfe3ff'),
              FP('M20 118 L220 118 L220 136 L20 136 Z', '#f59e0b', 0.9)],
      over: [disc(72, 192, 12, '#43302b'), disc(168, 192, 12, '#43302b'),
             disc(72, 192, 6, '#d7dee2'), disc(168, 192, 6, '#d7dee2')],
      pupils: []
    },
    'Apple': {
      fills: [FP('M138 32 Q168 22 176 44 Q152 56 138 32 Z', '#79c94f'),
              FP('M46 148 Q120 192 194 148 Q188 186 154 204 Q136 216 120 206 Q104 216 86 204 Q54 184 46 148 Z', '#f78d8d', 0.5)],
      over: [disc(72, 102, 11, '#ffffff', 0.5), S('M106 146 Q120 158 134 146', '#43302b', 5),
             cheek(84, 142, 8.5), cheek(156, 142, 8.5)],
      pupils: [[100, 128, 5], [140, 128, 5]]
    },
    'Ice Cream': {
      fills: [FP('M62 84 L178 84 L128 214 Q120 224 112 214 Z', '#f0b269'),
              disc(84, 86, 7, '#ffb0cd'), disc(120, 90, 8, '#ffb0cd'), disc(156, 86, 7, '#ffb0cd')],
      over: [disc(120, 38, 11, '#ef6461'), disc(116, 34, 3.5, '#ffffff', 0.9),
             S('M108 74 Q120 83 132 74', '#43302b', 4.5), cheek(84, 72, 7.5), cheek(156, 72, 7.5)],
      pupils: [[100, 60, 4.6], [140, 60, 4.6]]
    },
    'Banana': {
      fills: [FP('M64 66 Q76 130 128 168 Q116 178 102 166 Q68 126 56 72 Q58 60 64 66 Z', '#f7d54d', 0.75)],
      over: [disc(54, 44, 6, '#8a5a18')],
      pupils: []
    },
    'Tree': {
      fills: [FP('M107 198 L133 198 L133 224 L107 224 Z', '#b07a4a'),
              disc(84, 96, 20, '#8fd07e', 0.5), disc(150, 120, 22, '#8fd07e', 0.5), disc(110, 70, 18, '#8fd07e', 0.5)],
      over: [disc(84, 108, 10, '#ef6461'), disc(150, 88, 10, '#ef6461'), disc(120, 140, 10, '#ef6461'),
             disc(80, 104, 3, '#ffffff', 0.9), disc(146, 84, 3, '#ffffff', 0.9), disc(116, 136, 3, '#ffffff', 0.9)],
      pupils: []
    },
    'Tulip': {
      fills: [FP('M102 76 L120 40 L138 76 Q132 106 120 110 Q108 106 102 76 Z', '#f78fb8'),
              FP('M108 180 Q72 168 62 138 Q96 140 108 162 Z', '#8fd07e'),
              FP('M124 196 Q158 186 168 156 Q134 158 124 178 Z', '#8fd07e'),
              FP('M109 152 L123 152 L123 226 L109 226 Z', '#79c94f')],
      over: [S('M112 60 Q108 84 112 100', '#ffffff', 4, 0.6)],
      pupils: []
    },
    'Sun': {
      fills: [disc(120, 118, 56, '#ffe066', 0.65)],
      over: [cheek(68, 126, 9.5), cheek(172, 126, 9.5)],
      pupils: [[96, 106, 5], [144, 106, 5]]
    },
    'Fish': {
      fills: [FP('M148 60 L208 28 Q196 82 208 124 Q196 166 208 220 L148 188 Q162 124 148 60 Z', '#ffb26b'),
              FP('M104 76 Q88 124 104 172 Q116 178 126 176 Q112 124 126 74 Q114 70 104 76 Z', '#7ec3ef', 0.6)],
      over: [cheek(48, 126, 8)],
      pupils: [[66, 108, 5.5]]
    },
    'Boat': {
      fills: [FP('M120 16 L121 34 L178 96 L120 96 Z', '#ff8fa3'),
              FP('M57 118 L199 118 L188 152 L68 152 Z', '#e09a5a', 0.8)],
      over: [FP('M120 16 L146 34 L120 34 Z', '#ef6461'), disc(96, 124, 9, '#aee3ff'), disc(140, 124, 9, '#aee3ff')],
      pupils: []
    },
    'Whale': {
      fills: [FP('M58 166 Q120 188 182 166 Q172 190 120 198 Q68 190 58 166 Z', '#e3f4ff', 0.95)],
      over: [cheek(44, 148, 8.5), disc(76, 14, 5.5, '#7ec3ef'), disc(106, 6, 5.5, '#7ec3ef'), disc(158, 10, 5.5, '#7ec3ef'),
             /* the spout lives in the art layer only: on a cut page it would
              * float outside the dashed body and be lost in the cutting */
             S('M96 44 Q90 22 76 14', '#4a3f35', 4), S('M120 40 Q118 16 106 6', '#4a3f35', 4), S('M144 44 Q146 20 158 10', '#4a3f35', 4)],
      pupils: [[62, 128, 5]]
    },
    'Planet': {
      fills: [disc(92, 96, 11, '#b794e6', 0.75), disc(140, 128, 8, '#b794e6', 0.75)],
      over: [S('M28 158 Q120 196 212 140', '#f2a007', 9, 0.95)],
      pupils: []
    },
    'Star': {
      fills: [FP(Engine.starPoints(120, 120, 72, 33, 5), '#ffe066', 0.7)],
      over: [cheek(82, 130, 8.5), cheek(158, 130, 8.5)],
      pupils: [[102, 112, 4.4], [138, 112, 4.4]]
    },
    'Moon': {
      fills: [disc(88, 92, 10, '#f2d06b', 0.8), disc(66, 142, 7, '#f2d06b', 0.8), disc(104, 164, 6, '#f2d06b', 0.8)],
      over: [FP('M86 86 L90 100 L104 104 L90 108 L86 122 L82 108 L68 104 L82 100 Z', '#f2a007')],
      pupils: []
    },
    'Pumpkin': {
      fills: [FP('M112 52 Q114 30 132 22 L140 34 Q124 42 126 54 Z', '#79a83b')],
      over: [FP('M84 108 L104 108 L94 128 Z', '#8a5a18'), FP('M136 108 L156 108 L146 128 Z', '#8a5a18'),
             FP('M78 152 Q120 176 162 152 Q148 192 120 194 Q92 192 78 152 Z', '#8a5a18')],
      pupils: []
    },
    'Christmas Tree': {
      fills: [FP('M105 184 L135 184 L135 218 L105 218 Z', '#b07a4a'),
              S('M92 94 Q120 112 148 94', '#ef6461', 5, 0.8), S('M84 138 Q120 158 156 138', '#f2a007', 5, 0.8)],
      over: [disc(104, 108, 8, '#ef6461'), disc(146, 140, 8, '#3a86ff'), disc(96, 162, 8, '#f2a007'), disc(140, 88, 7, '#ef6461'),
             FP('M120 2 L124 10 L132 10 L126 16 L129 24 L120 19 L111 24 L114 16 L108 10 L116 10 Z', '#f2a007')],
      pupils: []
    },
    'Easter Egg': {
      fills: [],
      over: [S(Engine.zigzagPath(52, 110, 188, 13, 27), '#e98575', 6), S(Engine.zigzagPath(52, 148, 188, 13, 27), '#e98575', 6),
             disc(84, 80, 7, '#8a6bc9'), disc(120, 84, 7, '#5aa7e8'), disc(156, 80, 7, '#8a6bc9'),
             disc(100, 182, 7, '#5aa7e8'), disc(140, 182, 7, '#8a6bc9')],
      pupils: []
    }
  };
  Object.keys(P).forEach(function (t) {
    P[t].forEach(function (p) { if (ART[p.name]) p.art = ART[p.name]; });
  });

  return P;
})();

/* Start point on each picture's outline (240-box coords) + cut direction,
 * so the green start dot always sits ON the outline, never floating. */
(function () {
  var STARTS = {
    'Cat': [120, 217, 180], 'Owl': [120, 217, 180], 'Butterfly': [166, 200, 160], 'Bird': [140, 192, 180],
    'Car': [125, 168, 180], 'Rocket': [120, 242, 180], 'Bus': [120, 192, 180],
    'Apple': [120, 208, 180], 'Ice Cream': [120, 222, 180], 'Banana': [150, 218, 180],
    'Tree': [120, 224, 180], 'Tulip': [116, 226, 180], 'Sun': [120, 224, 180],
    'Fish': [120, 192, 180], 'Boat': [128, 152, 180], 'Whale': [120, 196, 180],
    'Planet': [120, 192, 180], 'Star': [60, 202, 215], 'Moon': [152, 218, 180],
    'Pumpkin': [120, 214, 180], 'Christmas Tree': [120, 218, 180], 'Easter Egg': [120, 200, 180]
  };
  Object.keys(Engine.PICTURES).forEach(function (t) {
    Engine.PICTURES[t].forEach(function (p) { p.start = STARTS[p.name] || [120, 210, 180]; });
  });
})();

/* Darken a #rrggbb colour by a factor (for richer detail inks). */
function shade(hex, factor) {
  var n = parseInt(String(hex).slice(1), 16);
  if (isNaN(n)) return hex;
  var r = Math.round(((n >> 16) & 255) * factor), g = Math.round(((n >> 8) & 255) * factor), b = Math.round((n & 255) * factor);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

/* Render one picture into a box (x,y,size). Modes:
 * 'cut'    — dashed cutting outline (NEVER changes: same dashes, same ink)
 *            over a whisper-soft colour tint, details in a deeper ink;
 * 'target' — solid outline for the cut-and-paste scene, soft tint inside;
 * 'colour' — colour-then-cut page / cover art: zones + guide fills under
 *            the same dashed outline;
 * 'art'    — full illustration for friend / reward pictures (no cutting):
 *            layered fills, solid ink outline, solid pupils with sparkle,
 *            cheeks and accessories from the picture's `art` data. */
Engine.pictureSVG = function (pic, x, y, size, ctx, mode) {
  if ((mode === 'colour' || mode === 'art') && ctx.calm) { /* Calm Classroom: soft washed illustration treatment */
    return '<g opacity="' + (mode === 'art' ? '0.55' : '0.5') + '">' +
      Engine.pictureSVG(pic, x, y, size, Object.assign({}, ctx, { calm: false }), mode) + '</g>';
  }
  var k = size / 240, s = '', sw = ctx.sw / k;
  s += '<g transform="translate(' + Engine.f(x) + ' ' + Engine.f(y) + ') scale(' + Engine.f(k) + ')">';
  function zoneFills() {
    pic.zones.forEach(function (z) { s += '<path d="' + z.d + '" fill="' + z.c + '" stroke="none"/>'; });
  }
  function detailLines(w, ink) {
    pic.details.forEach(function (d) {
      s += '<path d="' + d + '" fill="none" stroke="' + ink + '" stroke-width="' + Engine.f(w) +
        '" stroke-linecap="round" stroke-linejoin="round"/>';
    });
  }
  if (mode === 'art') {
    if (ctx.colour) {
      zoneFills();
      if (pic.art) pic.art.fills.forEach(function (a) { s += a; });
    }
    s += '<path d="' + pic.outline + '" fill="' + (ctx.colour ? 'rgba(255,255,255,0.16)' : 'none') +
      '" stroke="#3d3d3d" stroke-width="' + Engine.f(sw * 0.95) + '" stroke-linejoin="round"/>';
    detailLines(sw * 0.6, '#4a3f35');
    if (pic.art) {
      (pic.art.pupils || []).forEach(function (p) {
        s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="#43302b"/>' +
          '<circle cx="' + Engine.f(p[0] - p[2] * 0.35) + '" cy="' + Engine.f(p[1] - p[2] * 0.35) +
          '" r="' + Engine.f(Math.max(1.6, p[2] * 0.38)) + '" fill="#ffffff"/>';
      });
      if (ctx.colour) pic.art.over.forEach(function (a) { s += a; });
    }
  } else if (mode === 'target') {
    s += '<path d="' + pic.outline + '" fill="#f4f8ff" stroke="none"/>';
    if (ctx.colour && pic.zones.length) {
      s += '<path d="' + pic.outline + '" fill="' + pic.zones[0].c + '" stroke="none" opacity="0.13"/>';
    }
    s += '<path d="' + pic.outline + '" fill="none" stroke="#6886ad" stroke-width="' + Engine.f(3.8 / k) + '"/>';
    pic.details.forEach(function (d) {
      s += '<path d="' + d + '" fill="none" stroke="#8aa3c4" stroke-width="' + Engine.f(2.6 / k) + '" stroke-linecap="round"/>';
    });
  } else {
    var dash = ctx.dash != null ? Engine.f(ctx.dash / k) + ' ' + Engine.f(ctx.gap / k) : Engine.f(sw * 3.4) + ' ' + Engine.f(sw * 2.4);
    if (mode === 'colour' && ctx.colour) {
      zoneFills();
      if (pic.art) {
        s += '<g opacity="0.85">';
        pic.art.fills.forEach(function (a) { s += a; });
        s += '</g>';
      }
    }
    var fillAttr = 'none';
    if (mode === 'colour') fillAttr = 'rgba(255,255,255,0.25)';
    else if (ctx.colour && pic.zones.length) fillAttr = pic.zones[0].c; /* 'cut': whisper tint under the dashes */
    s += '<path d="' + pic.outline + '" fill="' + fillAttr + '"' + (fillAttr !== 'none' && mode === 'cut' ? ' fill-opacity="0.16"' : '') +
      ' stroke="' + ctx.cutColour + '" stroke-width="' + Engine.f(sw) + '" stroke-linejoin="round" stroke-dasharray="' + dash + '"/>';
    detailLines(sw * 0.55, mode === 'cut' ? shade(ctx.detailColour, 0.62) : ctx.detailColour);
  }
  return s + '</g>';
};

/* =====================================================================
 * Page generators. Each returns { heading, tip, svg } where svg fills the
 * content box ctx = { x, y, w, h, sw, colour, cutColour, detailColour,
 * rng, pics } (pics = flat list of pictures from the chosen themes).
 * ===================================================================== */
Engine.GENERATORS = (function () {
  var E = Engine, f = E.f;

  function rows(ctx, n, gapFn) {
    var ys = [], i, step = ctx.h / n;
    for (i = 0; i < n; i++) ys.push(ctx.y + step * (i + 0.5));
    return ys;
  }
  function nextPic(ctx) {
    if (!ctx.pics.length) return null;
    var p = ctx.pics[ctx.picIdx % ctx.pics.length]; ctx.picIdx++;
    return p;
  }
  function picByName(ctx, name) {
    for (var i = 0; i < ctx.pics.length; i++) if (ctx.pics[i].name === name) return ctx.pics[i];
    return null;
  }

  var G = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], bonus: [] };

  /* ---------- L1 · straight lines & snips ---------- */
  G[1].push(function (ctx) { // short → long horizontal lines
    var s = '', ys = rows(ctx, 4), lens = [0.35, 0.55, 0.75, 0.95];
    ys.forEach(function (y, i) {
      if (ctx.friends && ctx.pics.length) {
        var fx1 = ctx.x + 128, fx2 = fx1 + (ctx.w - 250) * lens[i];
        s += E.pictureSVG(nextPic(ctx), ctx.x + 2, y - 44, 88, ctx, 'art');
        s += E.cutPath('M' + f(fx1) + ' ' + f(y) + ' H' + f(fx2), ctx, [fx1, y], 0, [fx2, y]);
        s += E.pictureSVG(nextPic(ctx), fx2 + 16, y - 38, 76, ctx, 'art');
      } else {
        var x2 = ctx.x + ctx.w * lens[i];
        s += E.cutPath('M' + f(ctx.x + 30) + ' ' + f(y) + ' H' + f(x2), ctx, [ctx.x + 30, y], 0, [x2, y]);
      }
    });
    return { heading: 'Straight Lines — Short to Long', tip: 'Start at the green dot. Cut slowly along the dashes.', svg: s };
  });
  G[1].push(function (ctx) { // vertical lines
    var s = '', n = 4, step = ctx.w / n, i, x, len;
    var lens = [0.4, 0.6, 0.8, 0.95];
    /* the lines start lower than on other pages: the marker's scissors
     * glyph rides above the start dot and must stay clear of the title */
    var topPad = 62;
    for (i = 0; i < n; i++) {
      x = ctx.x + step * (i + 0.5); len = (ctx.h - (topPad - 20)) * lens[i];
      s += E.cutPath('M' + f(x) + ' ' + f(ctx.y + topPad) + ' V' + f(ctx.y + topPad + len), ctx, [x, ctx.y + topPad], 90, [x, ctx.y + topPad + len]);
    }
    return { heading: 'Straight Lines — Top to Bottom', tip: 'Hold the paper with your other hand. Turn the paper, not your scissors!', svg: s };
  });
  G[1].push(function (ctx) { // gentle diagonals
    var s = '', ys = rows(ctx, 4);
    ys.forEach(function (y, i) {
      var drop = (i % 2 === 0 ? 1 : -1) * ctx.h * 0.055;
      s += E.cutPath('M' + f(ctx.x + 30) + ' ' + f(y) + ' L' + f(ctx.x + ctx.w - 20) + ' ' + f(y + drop), ctx, [ctx.x + 30, y], drop > 0 ? 6 : -6, [ctx.x + ctx.w - 20, y + drop]);
    });
    return { heading: 'Sliding Lines', tip: 'Little slides! Keep your scissors pointing the way the arrow shows.', svg: s };
  });
  G[1].push(function (ctx) { // snips: grass fringe + sun rays
    var s = '', i, x;
    var gy = ctx.y + ctx.h * 0.52, gh = ctx.h * 0.4;
    s += '<rect x="' + f(ctx.x + 20) + '" y="' + f(gy) + '" width="' + f(ctx.w - 40) + '" height="' + f(gh) +
      '" rx="18" fill="' + (ctx.colour ? '#dff3d8' : '#f2f2f2') + '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.5) + '"/>';
    for (i = 0; i < 9; i++) {
      x = ctx.x + 60 + i * (ctx.w - 120) / 8;
      s += E.cutPath('M' + f(x) + ' ' + f(gy + gh - 36) + ' V' + f(gy + 26), ctx, [x, gy + gh - 36], -90, [x, gy + 26], 'right');
    }
    s += '<text x="' + f(ctx.x + ctx.w / 2) + '" y="' + f(gy - 22) + '" text-anchor="middle" font-size="' + f(ctx.sw * 5.6) +
      '" fill="' + ctx.detailColour + '" font-family="inherit" font-weight="700">SNIP THE GRASS</text>';
    var cx = ctx.x + ctx.w * 0.5, cy = ctx.y + ctx.h * 0.26, r = ctx.h * 0.125, a;
    s += '<path d="' + E.arcPath(cx, cy, r, 0, Math.PI * 2 - 0.001) + ' Z" fill="' + (ctx.colour ? '#ffec9e' : '#fff') +
      '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.5) + '"/>';
    /* the sun gets a friendly face (well inside the circle, clear of the rays) */
    s += E.detailCircle(cx - r * 0.34, cy - r * 0.1, r * 0.09, ctx, true);
    s += E.detailCircle(cx + r * 0.34, cy - r * 0.1, r * 0.09, ctx, true);
    s += E.detailPath('M' + f(cx - r * 0.3) + ' ' + f(cy + r * 0.22) + ' Q' + f(cx) + ' ' + f(cy + r * 0.48) + ' ' + f(cx + r * 0.3) + ' ' + f(cy + r * 0.22), ctx);
    if (ctx.colour) {
      s += '<circle cx="' + f(cx - r * 0.6) + '" cy="' + f(cy + r * 0.2) + '" r="' + f(r * 0.17) + '" fill="#ff9d9d" opacity="0.55"/>';
      s += '<circle cx="' + f(cx + r * 0.6) + '" cy="' + f(cy + r * 0.2) + '" r="' + f(r * 0.17) + '" fill="#ff9d9d" opacity="0.55"/>';
    }
    for (i = 0; i < 7; i++) {
      a = Math.PI * (0.15 + 0.7 * i / 6) + Math.PI;
      var x1 = cx + Math.cos(a) * (r + 44), y1 = cy + Math.sin(a) * (r + 44);
      var x2 = cx + Math.cos(a) * (r + 6), y2 = cy + Math.sin(a) * (r + 6);
      s += E.cutPath('M' + f(x1) + ' ' + f(y1) + ' L' + f(x2) + ' ' + f(y2), ctx, [x1, y1], Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, [x2, y2], true);
    }
    return { heading: 'Snip, Snip! Grass and Sun Rays', tip: 'Snips are tiny cuts. Open, cut, close — one snip at a time.', svg: s };
  });

  /* ---------- L2 · wavy lines ---------- */
  function wavePage(ctx, amp, waves, title, tip) {
    /* a repeated wave page in the same book must be new practice, not the
     * same geometry with new pictures: later runs get tighter, taller waves */
    if (ctx.genRuns) {
      var run = ctx.genRuns[title] || 0; ctx.genRuns[title] = run + 1;
      if (run > 0) { waves = waves * 1.35; amp = amp * 1.25; }
    }
    var s = '', ys = rows(ctx, 3);
    ys.forEach(function (y, i) {
      var h = {}, x1 = ctx.x + 92, x2 = ctx.x + ctx.w - 20;
      if (ctx.friends && ctx.pics.length) {
        s += E.pictureSVG(nextPic(ctx), ctx.x + 2, y - 46, 88, ctx, 'art');
        s += E.pictureSVG(nextPic(ctx), ctx.x + ctx.w - 96, y - 40, 80, ctx, 'art');
        x1 = ctx.x + 168; x2 = ctx.x + ctx.w - 122;
      }
      /* every wave gets its FINISH marker; the START label sits left of the
       * start dot ('left'), clear of the first dash at any wave phase */
      s += E.cutPath(E.sinePath(x1, y, x2, amp * (1 + i * 0.15), waves, i * 0.7, h), ctx, [x1, y], 0, h.end, true, true, 'left');
    });
    return { heading: title, tip: tip, svg: s };
  }
  G[2].push(function (ctx) { return wavePage(ctx, ctx.h * 0.035, 3, 'Gentle Waves', 'Waves go up and down, up and down. Follow the line like a little boat.'); });
  G[2].push(function (ctx) { return wavePage(ctx, ctx.h * 0.06, 2.2, 'Big Rolling Waves', 'Bigger waves! Slow down at the tops and bottoms.'); });
  G[2].push(function (ctx) {
    var s = '', ys = rows(ctx, 3);
    ys.forEach(function (y, i) {
      var h = {};
      s += E.cutPath(E.varWavePath(ctx.x + 30, y, ctx.x + ctx.w - 20, ctx.h * 0.015, ctx.h * 0.065, 1.2, 3.4, h), ctx, [ctx.x + 30, y], 0, h.end);
    });
    return { heading: 'Growing Waves', tip: 'The waves start small and grow. Watch carefully — the line changes!', svg: s };
  });

  /* ---------- L3 · zigzag lines ---------- */
  function zigPage(ctx, toothH, toothW, title, tip) {
    /* same rule as the wave pages: a repeat appearance in one book varies
     * the teeth — taller and closer together — for genuinely new practice */
    if (ctx.genRuns) {
      var run = ctx.genRuns[title] || 0; ctx.genRuns[title] = run + 1;
      if (run > 0) { toothH = toothH * 1.22; toothW = toothW * 0.78; }
    }
    var s = '', ys = rows(ctx, 3);
    ys.forEach(function (y) {
      var h = {};
      if (ctx.friends && ctx.pics.length) {
        s += E.pictureSVG(nextPic(ctx), ctx.x + 2, y - 44, 88, ctx, 'art');
        s += E.pictureSVG(nextPic(ctx), ctx.x + ctx.w - 96, y - 40, 80, ctx, 'art');
        s += E.cutPath(E.zigzagPath(ctx.x + 128, y, ctx.x + ctx.w - 122, toothH, toothW, h), ctx, [ctx.x + 128, y], -Math.atan2(toothH, toothW / 2) * 180 / Math.PI, h.end);
      } else {
        s += E.cutPath(E.zigzagPath(ctx.x + 30, y, ctx.x + ctx.w - 30, toothH, toothW, h), ctx, [ctx.x + 30, y], -Math.atan2(toothH, toothW / 2) * 180 / Math.PI, h.end);
      }
    });
    return { heading: title, tip: tip, svg: s };
  }
  G[3].push(function (ctx) { return zigPage(ctx, ctx.h * 0.05, ctx.w * 0.16, 'Zigzag Lines', 'Sharp corners! Stop at each point, turn the paper, then cut again.'); });
  G[3].push(function (ctx) { return zigPage(ctx, ctx.h * 0.085, ctx.w * 0.1, 'Lightning Zigzags', 'Fast little zigs and zags — like lightning in the sky!'); });
  G[3].push(function (ctx) { // mountain strip: closed shape with zigzag top
    var top = ctx.y + ctx.h * 0.22, bot = ctx.y + ctx.h * 0.9;
    var d = 'M' + f(ctx.x + 30) + ' ' + f(bot) + ' L' + f(ctx.x + 30) + ' ' + f(top + ctx.h * 0.1) + ' ';
    var x = ctx.x + 30, tw = ctx.w * 0.11, th = ctx.h * 0.13, up = true;
    while (x + tw <= ctx.x + ctx.w - 30) {
      x += tw / 2; d += 'L' + f(x) + ' ' + f(top + (up ? 0 : th)) + ' '; x += tw / 2; d += 'L' + f(x) + ' ' + f(top + th) + ' '; up = !up;
    }
    d += 'L' + f(ctx.x + ctx.w - 30) + ' ' + f(bot) + ' Z';
    var s = E.cutShape(d, ctx, ctx.colour ? '#e8f1fb' : '#f7f7f7') + E.marker(ctx.x + 30, top + ctx.h * 0.1, -50, ctx.sw, ctx.icon, false);
    var mdp = E.startDotPos(ctx.x + 30, top + ctx.h * 0.1, -50, ctx.sw);
    /* closed strip path: FINISH sits above the start dot, START below it —
     * both stacked to the left of the dot so they can never overlap */
    s += E.finishText(mdp[0] - ctx.sw * 3.2, mdp[1] - ctx.sw * 4.4, ctx.sw, 'end');
    s += '<text x="' + f(mdp[0] - ctx.sw * 3.2) + '" y="' + f(mdp[1] + ctx.sw * 5.6) + '" text-anchor="end" font-size="' + f(ctx.sw * 3.3) +
      '" font-weight="800" fill="#2E9D63">START</text>';
    /* two little birds flying inside the mountains, well below the peaks */
    [[0.64, 54], [0.77, 98]].forEach(function (b) {
      var bx = ctx.x + ctx.w * b[0], by = top + th + b[1];
      s += E.detailPath('M' + f(bx - 16) + ' ' + f(by) + ' Q' + f(bx - 8) + ' ' + f(by - 9) + ' ' + f(bx) + ' ' + f(by) +
        ' Q' + f(bx + 8) + ' ' + f(by - 9) + ' ' + f(bx + 16) + ' ' + f(by), ctx, ctx.sw * 0.5);
    });
    s += '<text x="' + f(ctx.x + ctx.w / 2) + '" y="' + f(bot - 40) + '" text-anchor="middle" font-size="' + f(ctx.sw * 6.5) +
      '" fill="' + ctx.detailColour + '" font-weight="700">CUT OUT THE MOUNTAINS</text>';
    return { heading: 'Mountain Tops', tip: 'Cut along the zigzag sky to make mountain tops.', svg: s };
  });

  /* ---------- L4 · curves & spirals ---------- */
  G[4].push(function (ctx) {
    var s = '', ys = rows(ctx, 3);
    ys.forEach(function (y, i) {
      s += E.cutPath(E.sCurvePath(ctx.x + 30, y, ctx.x + ctx.w - 20, ctx.h * (0.07 + i * 0.02)), ctx, [ctx.x + 30, y], -18, [ctx.x + ctx.w - 20, y]);
    });
    return { heading: 'Curvy S Lines', tip: 'Curves are smooth and slow. Let your scissors glide around the bends.', svg: s };
  });
  G[4].push(function (ctx) { // rainbow arcs
    var cx = ctx.x + ctx.w / 2, s = '', i, r;
    var r0 = Math.min(ctx.w * 0.46, ctx.h * 0.68);
    var base = ctx.y + (ctx.h + r0) / 2; /* arcs centred vertically on the page */
    if (ctx.friends && ctx.pics.length) {
      /* a smiling sun and a tulip watch from the top corners — both sit far
       * above the highest point of the outer arc at their x positions */
      var sun = picByName(ctx, 'Sun'), tulip = picByName(ctx, 'Tulip');
      if (sun) s += E.pictureSVG(sun, ctx.x + 4, ctx.y + 2, 92, ctx, 'art');
      if (tulip) s += E.pictureSVG(tulip, ctx.x + ctx.w - 96, ctx.y + 2, 92, ctx, 'art');
    }
    for (i = 0; i < 3; i++) {
      r = r0 * (1 - i * 0.26);
      s += E.cutPath(E.arcPath(cx, base, r, Math.PI, Math.PI * 2), ctx, [cx - r, base], -55, [cx + r, base], true);
    }
    return { heading: 'Rainbow Curves', tip: 'Three rainbow arcs. Start at the green dot on the left of each arc.', svg: s };
  });
  G[4].push(function (ctx) { // spiral — cut from the OUTSIDE in
    var cx = ctx.x + ctx.w / 2, cy = ctx.y + ctx.h / 2, R = Math.min(ctx.w, ctx.h) * 0.44;
    var steps = 128, d = '', i, t, a, r;
    for (i = 0; i <= steps; i++) {
      t = i / steps; a = -Math.PI / 2 + t * 3.2 * Math.PI * 2; r = R - (R - 12) * t;
      d += (i === 0 ? 'M' : 'L') + f(cx + Math.cos(a) * r) + ' ' + f(cy + Math.sin(a) * r) + ' ';
    }
    var ea = -Math.PI / 2 + 3.2 * Math.PI * 2;
    var s = E.cutPath(d, ctx, [cx, cy - R], 0, [cx + Math.cos(ea) * 12, cy + Math.sin(ea) * 12]);
    return { heading: 'The Big Spiral', tip: 'Start at the green dot on the outside. Round and round to the middle!', svg: s };
  });
  G[4].push(function (ctx) { // waves that change direction/speed
    var s = '', ys = rows(ctx, 3);
    ys.forEach(function (y, i) {
      var h = {};
      s += E.cutPath(E.varWavePath(ctx.x + 30, y, ctx.x + ctx.w - 20, ctx.h * 0.05, ctx.h * 0.02, 3.2, 1.1, h), ctx, [ctx.x + 30, y], 0, h.end);
    });
    return { heading: 'Changing Waves', tip: 'These waves change as they go — big, then small. Stay on the line!', svg: s };
  });

  /* ---------- L5 · basic shapes ---------- */
  var SHAPE_STARTS = {
    circle:    function (cx, cy, s) { return [[cx, cy + s], 180]; },
    square:    function (cx, cy, s) { return [[cx, cy + s], 180]; },
    rectangle: function (cx, cy, s) { return [[cx, cy + s * 0.75], 180]; },
    triangle:  function (cx, cy, s) { return [[cx, cy - s], 55]; },
    oval:      function (cx, cy, s) { return [[cx, cy + s * 0.85], 180]; },
    diamond:   function (cx, cy, s) { return [[cx, cy + s * 1.15], 180]; },
    star:      function (cx, cy, s) { return [[cx + Math.cos(2.2) * s * 1.1, cy + Math.sin(2.2) * s * 1.1], 215]; },
    heart:     function (cx, cy, s) { return [[cx, cy + s * 0.95], 180]; }
  };
  G[5].push(function (ctx) {
    var name = E.SHAPE_NAMES[ctx.shapeIdx % E.SHAPE_NAMES.length]; ctx.shapeIdx++;
    var cx = ctx.x + ctx.w / 2, cy = ctx.y + ctx.h / 2, s = Math.min(ctx.w, ctx.h) * 0.33;
    var d = E.SHAPES[name](cx, cy, s);
    var st = SHAPE_STARTS[name](cx, cy, s);
    /* soft drop shadow + a smaller white copy inside for a gentle glow —
     * both sit clear of the dashed outline, which is drawn on top */
    var plain = (name === 'square' || name === 'rectangle');
    var shapeFill = ctx.colour ? (plain ? (ctx.calm ? '#dfe9fa' : '#fbe3ae') : '#fdf3e3') : '#fbfbfb';
    var svg = '<path d="' + d + '" transform="translate(6 9)" fill="#44603f" opacity="0.10"/>';
    svg += E.cutShape(d, ctx, shapeFill);
    svg += '<path d="' + d + '" transform="translate(' + f(cx) + ' ' + f(cy) + ') scale(0.84) translate(' + f(-cx) + ' ' + f(-cy) + ')" fill="#ffffff" opacity="0.35"/>';
    if (plain) {
      /* plain shapes get a visible inner border + a mini copy of the shape
       * at the centre, so the page never looks bare next to the star/heart */
      svg += '<path d="' + d + '" transform="translate(' + f(cx) + ' ' + f(cy) + ') scale(0.66) translate(' + f(-cx) + ' ' + f(-cy) +
        ')" fill="rgba(255,255,255,0.45)" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.55) + '" stroke-linejoin="round"/>';
      svg += '<path d="' + d + '" transform="translate(' + f(cx) + ' ' + f(cy) + ') scale(0.24) translate(' + f(-cx) + ' ' + f(-cy) +
        ')" fill="none" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.55) + '" stroke-linejoin="round"/>';
    }
    if (name === 'triangle') {
      /* start point is the TOP vertex — the cluster goes above it instead */
      svg += E.marker(st[0][0], st[0][1], st[1], ctx.sw, ctx.icon);
      var tdp = E.startDotPos(st[0][0], st[0][1], st[1], ctx.sw);
      svg += E.finishText(tdp[0], tdp[1] - ctx.sw * 5.2, ctx.sw, 'middle');
    } else {
      svg += E.closedMarker(st[0][0], st[0][1], ctx.sw, ctx.icon);
    }
    svg += '<text x="' + f(cx) + '" y="' + f(cy + ctx.h * 0.47) + '" text-anchor="middle" font-size="' + f(ctx.sw * 7) +
      '" fill="' + ctx.detailColour + '" font-weight="700">' + name.toUpperCase() + '</text>';
    return { heading: 'Cut the ' + name.charAt(0).toUpperCase() + name.slice(1), tip: 'Cut all the way around and pop the shape out!', svg: svg };
  });

  /* ---------- L6 · detailed shapes, cut-outs, cut-and-paste ---------- */
  G[6].push(function (ctx) { // house — detailed shape
    var x = ctx.x + ctx.w * 0.16, y = ctx.y + ctx.h * 0.14, w = ctx.w * 0.68, h = ctx.h * 0.68;
    var d = 'M' + f(x) + ' ' + f(y + h * 0.42) + ' L' + f(x + w / 2) + ' ' + f(y) + ' L' + f(x + w) + ' ' + f(y + h * 0.42) +
      ' L' + f(x + w * 0.9) + ' ' + f(y + h * 0.42) + ' L' + f(x + w * 0.9) + ' ' + f(y + h) + ' L' + f(x + w * 0.1) + ' ' + f(y + h) +
      ' L' + f(x + w * 0.1) + ' ' + f(y + h * 0.42) + ' Z';
    var s = E.cutShape(d, ctx, ctx.colour ? '#fff4d6' : '#fbfbfb');
    if (ctx.colour) {
      /* warm roof shading, inset from the outline so it never touches a dash */
      s += '<path d="M' + f(x + w * 0.1) + ' ' + f(y + h * 0.392) + ' L' + f(x + w / 2) + ' ' + f(y + h * 0.056) +
        ' L' + f(x + w * 0.9) + ' ' + f(y + h * 0.392) + ' Z" fill="#e8a33d" opacity="0.45"/>';
    }
    s += E.closedMarker(x + w * 0.1, y + h, ctx.sw, ctx.icon);
    s += E.detailPath('M' + f(x + w * 0.42) + ' ' + f(y + h) + ' L' + f(x + w * 0.42) + ' ' + f(y + h * 0.62) + ' H' + f(x + w * 0.58) + ' V' + f(y + h), ctx);
    s += E.detailPath('M' + f(x + w * 0.2) + ' ' + f(y + h * 0.55) + ' H' + f(x + w * 0.34) + ' V' + f(y + h * 0.72) + ' H' + f(x + w * 0.2) + ' Z', ctx);
    s += E.detailPath('M' + f(x + w * 0.66) + ' ' + f(y + h * 0.55) + ' H' + f(x + w * 0.8) + ' V' + f(y + h * 0.72) + ' H' + f(x + w * 0.66) + ' Z', ctx);
    s += E.detailCircle(x + w * 0.545, y + h * 0.8, 5, ctx, true);
    return { heading: 'Cut Out the House', tip: 'Cut around the house. The door and windows are already drawn for you.', svg: s };
  });
  G[6].push(function (ctx) { // cut-out picture
    var pic = nextPic(ctx); if (!pic) return null;
    var size = Math.min(ctx.w, ctx.h) * 0.86;
    var px = ctx.x + (ctx.w - size) / 2, py = ctx.y + (ctx.h - size) / 2 - 10, k = size / 240;
    var s = E.pictureSVG(pic, px, py, size, ctx, 'cut');
    s += E.closedMarker(px + pic.start[0] * k, py + pic.start[1] * k, ctx.sw, ctx.icon);
    return { heading: 'Cut Out the ' + pic.name, tip: 'Cut carefully around the ' + pic.name.toLowerCase() + '. Slow at the corners!', svg: s };
  });
  G[6].push(function (ctx) { // cut-and-paste: cutting zone TOP, pasting zone BOTTOM
    var pics = [], i, p;
    for (i = 0; i < 3; i++) { p = nextPic(ctx); if (p) pics.push(p); }
    if (!pics.length) return null;
    var s = '';
    var pSize = Math.min(ctx.w / 3.4, ctx.h * 0.3);
    var py = ctx.y + 10;
    pics.forEach(function (pic, i) {
      var bx = ctx.x + ctx.w * (0.08 + i * 0.31), k = pSize / 240;
      s += '<rect x="' + f(bx - 8) + '" y="' + f(py - 8) + '" width="' + f(pSize + 16) + '" height="' + f(pSize + 16) +
        '" fill="none" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.4) + '" stroke-dasharray="4 6"/>';
      s += E.pictureSVG(pic, bx, py, pSize, ctx, 'cut');
      s += E.closedMarker(bx + pic.start[0] * k, py + pic.start[1] * k, ctx.sw * 0.85, ctx.icon ? ctx.icon * 0.85 : null);
    });
    var midY = py + pSize + 52;
    s += '<text x="' + f(ctx.x + ctx.w / 2) + '" y="' + f(midY) + '" text-anchor="middle" font-size="' + f(ctx.sw * 5.2) +
      '" fill="' + ctx.detailColour + '" font-weight="700">✂ CUT THE PIECES ABOVE — PASTE THEM IN THE SCENE BELOW ✂</text>';
    var scY = midY + 30, scH = ctx.y + ctx.h - scY - 4;
    s += '<rect x="' + f(ctx.x + 8) + '" y="' + f(scY) + '" width="' + f(ctx.w - 16) + '" height="' + f(scH) + '" rx="20" fill="' +
      (ctx.colour ? '#eef7ff' : '#fafafa') + '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.5) + '"/>';
    /* gentle scene dressing in the empty top / bottom bands — the targets
     * are vertically centred, so both bands stay clear of them */
    if (ctx.colour) {
      s += '<g fill="#ffffff" opacity="0.9"><circle cx="' + f(ctx.x + 68) + '" cy="' + f(scY + 46) + '" r="19"/>' +
        '<circle cx="' + f(ctx.x + 98) + '" cy="' + f(scY + 54) + '" r="14"/><circle cx="' + f(ctx.x + 42) + '" cy="' + f(scY + 54) + '" r="13"/></g>';
      s += '<path d="' + E.SHAPES.star(ctx.x + ctx.w - 68, scY + 44, 13) + '" fill="#ffd23e" opacity="0.85"/>';
      s += '<path d="' + E.SHAPES.star(ctx.x + ctx.w - 118, scY + 64, 8) + '" fill="#ffd23e" opacity="0.7"/>';
      [[ctx.x + 56], [ctx.x + ctx.w - 56]].forEach(function (fx) {
        var fy = scY + scH - 58, pa;
        for (pa = 0; pa < 5; pa++) {
          var ang = pa * Math.PI * 2 / 5 - Math.PI / 2;
          s += '<circle cx="' + f(fx[0] + Math.cos(ang) * 7) + '" cy="' + f(fy + Math.sin(ang) * 7) + '" r="5" fill="#f78fb8" opacity="0.85"/>';
        }
        s += '<circle cx="' + f(fx[0]) + '" cy="' + f(fy) + '" r="3.6" fill="#f2a007"/>';
      });
    }
    s += E.detailPath(E.sinePath(ctx.x + 34, scY + scH - 28, ctx.x + ctx.w - 34, 5, 3), ctx, ctx.sw * 0.5);
    var tSize = pSize; /* targets are the SAME size as the pieces — outlines match exactly */
    pics.forEach(function (pic, i) {
      s += E.pictureSVG(pic, ctx.x + ctx.w * (0.08 + i * 0.31), scY + (scH - tSize) / 2, tSize, ctx, 'target');
    });
    return { heading: 'Cut and Paste!', tip: 'Cut out each piece, then glue it onto its matching outline in the scene.', svg: s };
  });

  /* ---------- Bonus pages ---------- */
  G.bonus.push({ id: 'colour', gen: function (ctx) { // colour-then-cut
    var pic = nextPic(ctx); if (!pic) return null;
    var size = Math.min(ctx.w, ctx.h) * 0.84;
    var px = ctx.x + (ctx.w - size) / 2, py = ctx.y + (ctx.h - size) / 2, k = size / 240;
    var s = E.pictureSVG(pic, px, py, size, ctx, 'colour');
    s += E.closedMarker(px + pic.start[0] * k, py + pic.start[1] * k, ctx.sw, ctx.icon);
    return { heading: 'Colour, Then Cut — ' + pic.name, tip: 'First colour the ' + pic.name.toLowerCase() + ' any way you like. Then cut it out!', svg: s };
  } });
  G.bonus.push({ id: 'hair', gen: function (ctx) { // haircut page
    var cx = ctx.x + ctx.w / 2, cy = ctx.y + ctx.h * 0.58, R = Math.min(ctx.w, ctx.h) * 0.3, s = '';
    var top = cy - R * 0.55, i, n = 9, x, strandTop;
    /* little ears peeking out from behind the face */
    s += '<circle cx="' + f(cx - R * 0.99) + '" cy="' + f(cy + R * 0.04) + '" r="' + f(R * 0.13) + '" fill="' + (ctx.colour ? '#ffd9ae' : '#fff') +
      '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.6) + '"/>';
    s += '<circle cx="' + f(cx + R * 0.99) + '" cy="' + f(cy + R * 0.04) + '" r="' + f(R * 0.13) + '" fill="' + (ctx.colour ? '#ffd9ae' : '#fff') +
      '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.6) + '"/>';
    s += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(R) + '" fill="' + (ctx.colour ? '#ffe3c2' : '#fff') +
      '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.6) + '"/>';
    /* the hair cap is drawn BEFORE the strands, in a lighter fill, so the
     * dashed cutting lines stay fully visible on top of it */
    s += '<path d="M' + f(cx - R * 0.95) + ' ' + f(top + 10) + ' A' + f(R) + ' ' + f(R) + ' 0 0 1 ' + f(cx + R * 0.95) + ' ' + f(top + 10) +
      '" fill="' + (ctx.colour ? '#d9a066' : '#eee') + '" stroke="none" opacity="0.5"/>';
    for (i = 0; i < n; i++) {
      x = cx - R * 0.88 + (i * R * 1.76) / (n - 1);
      strandTop = top - ctx.h * (0.16 + 0.05 * Math.sin(i * 1.3));
      var sway = (i - (n - 1) / 2) * 6;
      s += E.cutPath('M' + f(x) + ' ' + f(strandTop) + ' Q' + f(x + sway) + ' ' + f((strandTop + top) / 2) + ' ' + f(x) + ' ' + f(top + 8), ctx, [x, strandTop], 90, [x, top + 8], true);
    }
    s += E.detailCircle(cx - R * 0.36, cy - R * 0.05, R * 0.07, ctx, true);
    s += E.detailCircle(cx + R * 0.36, cy - R * 0.05, R * 0.07, ctx, true);
    s += E.detailPath('M' + f(cx - R * 0.3) + ' ' + f(cy + R * 0.38) + ' Q' + f(cx) + ' ' + f(cy + R * 0.62) + ' ' + f(cx + R * 0.3) + ' ' + f(cy + R * 0.38), ctx);
    /* rosy cheeks, low on the face where no strand ever reaches */
    s += '<circle cx="' + f(cx - R * 0.55) + '" cy="' + f(cy + R * 0.2) + '" r="' + f(R * 0.11) + '" fill="' + (ctx.colour ? '#ff9d9d' : '#e8e8e8') + '" opacity="0.55"/>';
    s += '<circle cx="' + f(cx + R * 0.55) + '" cy="' + f(cy + R * 0.2) + '" r="' + f(R * 0.11) + '" fill="' + (ctx.colour ? '#ff9d9d' : '#e8e8e8') + '" opacity="0.55"/>';
    return { heading: 'Haircut Time!', tip: 'Give a haircut! Cut along each strand of hair, from the top down.', svg: s };
  } });
  G.bonus.push({ id: 'weave', gen: function (ctx) { // paper weaving
    var s = '', i;
    var mx = ctx.x + 10, my = ctx.y + ctx.h * 0.05, mw = ctx.w * 0.44, mh = ctx.h * 0.6;
    s += '<rect x="' + f(mx) + '" y="' + f(my) + '" width="' + f(mw) + '" height="' + f(mh) + '" rx="10" fill="' +
      (ctx.colour ? '#ffe9ec' : '#f6f6f6') + '" stroke="' + ctx.detailColour + '" stroke-width="' + f(ctx.sw * 0.6) + '"/>';
    for (i = 1; i < 5; i++) {
      var yy = my + mh * i / 5;
      s += E.detailPath('M' + f(mx + 14) + ' ' + f(yy) + ' H' + f(mx + mw - 14), ctx, ctx.sw * 0.7);
    }
    s += '<text x="' + f(mx + mw / 2) + '" y="' + f(my + mh + 40) + '" text-anchor="middle" font-size="' + f(ctx.sw * 4.6) +
      '" fill="' + ctx.detailColour + '" font-weight="700">THE MAT</text>';
    s += '<text x="' + f(mx + mw / 2) + '" y="' + f(my + mh + 74) + '" text-anchor="middle" font-size="' + f(ctx.sw * 4.2) +
      '" fill="' + ctx.detailColour + '">(a grown-up cuts the slots)</text>';
    var sx = ctx.x + ctx.w * 0.56, sw2 = (ctx.w * 0.42) / 5, bot = my + mh;
    for (i = 0; i <= 5; i++) {
      var xx = sx + i * sw2;
      /* every strip gets START + FINISH labels, all in the same position:
       * START right of the start dot, FINISH above the end dot */
      s += E.cutPath('M' + f(xx) + ' ' + f(bot) + ' V' + f(my + 6), ctx, [xx, bot], -90, [xx, my + 6], 'above', true);
    }
    s += '<text x="' + f(sx + ctx.w * 0.21) + '" y="' + f(bot + 40) + '" text-anchor="middle" font-size="' + f(ctx.sw * 4.6) +
      '" fill="' + ctx.detailColour + '" font-weight="700">CUT THE STRIPS</text>';
    s += '<text x="' + f(sx + ctx.w * 0.21) + '" y="' + f(bot + 74) + '" text-anchor="middle" font-size="' + f(ctx.sw * 4.2) +
      '" fill="' + ctx.detailColour + '">weave them over and under</text>';
    return { heading: 'Paper Weaving', tip: 'Cut the strips, then weave them in and out of the mat: over, under, over, under.', svg: s };
  } });

  return G;
})();
