/*
 * Scissor Skills Studio Pro — main app.
 * Licence gate: the TEST codes (SCS-TEST01 / SCS-TEST02) are checked
 * locally and never touch the network. Real codes are verified
 * against the Apps Script licence endpoint (see license/README.md) —
 * the wiring is complete; the ONLY thing left for go-live is pasting
 * the deployed /exec URL into LICENSE_API_URL below.
 */
var LICENSE_API_URL = 'https://script.google.com/macros/s/AKfycbzMPEd7vjuXbV3Q49OkG1gcMyug-Al34UEjqgAJKjG0QQ6abnUC8h9GRC6ga_BYMz6AqQ/exec'; /* ★ stage 2 go-live: paste the Apps Script /exec URL here */
var TEST_CODES = { 'SCS-TEST01': true, 'SCS-TEST02': true };

(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }

  var NAME_KEY = 'scs_license_name', CODE_KEY = 'scs_license_code';
  var lastBook = null, lastCfg = null;

  /* ---------------- licence gate ---------------- */
  function unlock(name, code) {
    $('lock-screen').hidden = true;
    $('app').hidden = false;
    $('license-bar').hidden = false;
    $('license-name').textContent = name || 'Builder';
    $('license-code').textContent = code;
    try { localStorage.setItem(NAME_KEY, name || ''); localStorage.setItem(CODE_KEY, code); } catch (e) {}
  }
  /* Buyer-friendly wording for the licence API's error codes. The
   * API contract (license/apps_script.gs) is: { ok: true } on success,
   * { ok: false, error: "<code>" } on failure. */
  var API_ERROR_MESSAGES = {
    invalid_code: 'This code was not found. Please check the code from your purchase and try again.',
    code_registered_to_another_name: 'This code is already registered to a different name. Please enter the exact name the code was first activated with — or contact Songlap Deals support if you bought this licence.',
    missing_fields: 'Please enter both your name and your code.'
  };
  var NETWORK_ERROR_MESSAGE = 'We could not reach the licence server. Please check your internet connection and try again.';

  /* The local part of the check: blank fields and TEST codes are
   * settled with NO network call. Returns a result object, or null
   * when the code must be verified with the licence API. */
  function localCheck(name, code) {
    if (!name || !code) return { ok: false, msg: API_ERROR_MESSAGES.missing_fields };
    if (TEST_CODES[code]) return { ok: true };
    return null;
  }

  /* Real licence check against the Apps Script endpoint. The JSON
   * goes as a plain-text body — the same pattern as the buyer claim
   * page; it keeps the request CORS-simple for Apps Script, which
   * answers after a redirect that fetch follows automatically. The
   * endpoint can take several seconds (cold start), so the request
   * gets a generous timeout. Never rejects: resolves to
   * { ok: true } or { ok: false, msg }. */
  function apiCheck(name, code) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 45000) : null;
    function done() { if (timer) clearTimeout(timer); }
    return fetch(LICENSE_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name: name, code: code }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      done();
      return res.json();
    }).then(function (data) {
      if (data && data.ok) return { ok: true };
      var msg = (data && API_ERROR_MESSAGES[data.error]) || NETWORK_ERROR_MESSAGE;
      return { ok: false, msg: msg };
    }, function () {
      done();
      return { ok: false, msg: NETWORK_ERROR_MESSAGE };
    });
  }

  /* Full licence check: local shortcuts first, then the API.
   * Always resolves to { ok: true } / { ok: false, msg }. */
  function checkCode(name, code) {
    name = (name || '').trim();
    code = (code || '').trim().toUpperCase();
    var local = localCheck(name, code);
    if (local) return Promise.resolve(local);
    if (!LICENSE_API_URL) {
      /* Go-live URL not pasted in yet: there is nowhere to verify a
       * real code against, so keep the plain "not found" answer. */
      return Promise.resolve({ ok: false, msg: API_ERROR_MESSAGES.invalid_code });
    }
    return apiCheck(name, code);
  }

  var lockBusy = false;
  $('lock-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (lockBusy) return; /* a check is already running */
    var name = $('lock-name').value.trim(), code = $('lock-input').value.trim().toUpperCase();
    var errBox = $('lock-error'), btn = $('lock-submit'), btnLabel = btn.textContent;
    lockBusy = true;
    btn.disabled = true;
    btn.textContent = 'Checking…'; /* Apps Script can take a few seconds */
    errBox.hidden = true;
    checkCode(name, code).then(function (r) {
      lockBusy = false;
      btn.disabled = false;
      btn.textContent = btnLabel;
      if (r.ok) unlock(name, code);
      else { errBox.textContent = r.msg; errBox.hidden = false; }
    });
  });

  /* Returning visitor: revalidate the saved name+code instead of
   * trusting it blindly. A saved TEST code still unlocks locally with
   * no network call. A saved real code is checked with the licence
   * API first; if the API rejects it (e.g. the code was reset after
   * a refund) the saved login is cleared and the gate stays up so the
   * buyer can type their details afresh. If the server simply cannot
   * be reached, the saved login is kept for next time and the gate
   * shows the connection message. */
  try {
    var sn = localStorage.getItem(NAME_KEY), sc = localStorage.getItem(CODE_KEY);
    if (sn && sc) {
      if (TEST_CODES[sc]) {
        unlock(sn, sc);
      } else if (LICENSE_API_URL) {
        checkCode(sn, sc).then(function (r) {
          if (r.ok) { unlock(sn, sc); return; }
          if (r.msg === NETWORK_ERROR_MESSAGE) {
            var e = $('lock-error'); e.textContent = r.msg; e.hidden = false;
            return;
          }
          try { localStorage.removeItem(NAME_KEY); localStorage.removeItem(CODE_KEY); } catch (ignore) {}
        });
      }
      /* LICENSE_API_URL still empty (go-live pending): a saved real
       * code cannot be revalidated yet — the gate simply stays up. */
    }
  } catch (e) {}

  /* ---------------- controls ---------------- */
  /* Cover picker: all 12 families, lead family (Ocean Explorers) first. */
  Covers.COVERS.forEach(function (c) {
    var o = document.createElement('option');
    o.value = c.id; o.textContent = c.name;
    $('ctl-cover').appendChild(o);
  });
  $('ctl-cover').value = 'ocean';
  function readCfg() {
    var levels = [], themes = [];
    document.querySelectorAll('#ctl-levels input:checked').forEach(function (c) { levels.push(parseInt(c.value, 10)); });
    document.querySelectorAll('#ctl-themes input:checked').forEach(function (c) { themes.push(c.value); });
    if (!levels.length) levels = [1];
    if (!themes.length) themes = ['animals'];
    return {
      title: $('ctl-title').value.trim() || 'My First Scissor Skills',
      childName: $('ctl-child').value.trim(),
      publisher: $('ctl-publisher').value.trim(),
      age: $('ctl-age').value,
      levels: levels, themes: themes,
      perLevel: parseInt($('ctl-perlevel').value, 10),
      size: $('ctl-size').value,
      colour: $('ctl-colour').value === 'colour',
      style: $('ctl-style').value,
      cover: $('ctl-cover').value,
      oneSided: $('ctl-onesided').checked,
      bonus: { colour: $('ctl-bonus-colour').checked, hair: $('ctl-bonus-hair').checked, weave: $('ctl-bonus-weave').checked }
    };
  }
  function setLevels(list) {
    document.querySelectorAll('#ctl-levels input').forEach(function (c) {
      c.checked = list.indexOf(parseInt(c.value, 10)) >= 0;
    });
  }
  $('preset-all').addEventListener('click', function () { setLevels([1, 2, 3, 4, 5, 6]); });
  $('preset-starter').addEventListener('click', function () { setLevels([1, 2, 3]); });
  $('ctl-age').addEventListener('change', function () {
    var a = Book.AGES[$('ctl-age').value];
    if (a) setLevels(a.levels.slice());
  });

  function setPageStyle(wIn, hIn) {
    var old = $('page-style'); if (old) old.remove();
    var st = document.createElement('style');
    st.id = 'page-style';
    st.textContent = '@page { size: ' + wIn + 'in ' + hIn + 'in; margin: 0; }';
    document.head.appendChild(st);
  }
  function renderPages(container, pages, size) {
    container.innerHTML = '';
    pages.forEach(function (p) {
      var d = document.createElement('div');
      d.className = 'page' + (p.cls ? ' ' + p.cls : '');
      d.style.setProperty('--pw', size.W);
      d.style.setProperty('--ph', size.H);
      d.innerHTML = p.svg || p;
      container.appendChild(d);
    });
  }

  function doBuild(cfg) {
    lastCfg = cfg || readCfg();
    lastBook = Book.buildBook(lastCfg);
    renderPages($('book-preview'), lastBook.pages, lastBook.size);
    setPageStyle(lastBook.size.W / 100, lastBook.size.H / 100);
    document.body.classList.remove('print-alt');
    $('btn-print').disabled = false;
    $('btn-open').disabled = false;
    $('btn-wrap').disabled = false;
    $('btn-listing').disabled = false;
    $('build-status').textContent = 'Book built: ' + lastBook.pages.length + ' pages total (' +
      lastBook.contentPages + ' content pages' + (lastCfg.oneSided ? ', plus blank backs for one-sided cutting' : '') +
      ') · ' + lastBook.size.label + ' · ' + (lastCfg.colour ? 'Colour' : 'B&W') + '.';
    return lastBook;
  }
  $('btn-build').addEventListener('click', function () { doBuild(); });
  $('btn-print').addEventListener('click', function () {
    document.body.classList.remove('print-alt');
    setPageStyle(lastBook.size.W / 100, lastBook.size.H / 100);
    window.print();
  });
  $('btn-wrap').addEventListener('click', function () {
    var wrap = Book.wrapCover(lastCfg, lastBook.pages.length);
    renderPages($('print-area'), [{ svg: wrap.svg }], { W: wrap.W, H: wrap.H });
    $('print-area').hidden = false;
    document.body.classList.add('print-alt');
    setPageStyle(wrap.W / 100, wrap.H / 100);
    $('build-status').textContent = 'KDP wrap cover ready in the print area below the preview — Print / PDF saves the wrap (front + spine + back at exact size for ' + lastBook.pages.length + ' pages). Use "Print / PDF" for the book itself.';
    $('print-area').scrollIntoView({ behavior: 'smooth' });
  });
  $('btn-listing').addEventListener('click', function () {
    var samples = lastBook.pages.filter(function (p) { return p.cls === 'practice'; }).slice(0, 3).map(function (p) { return p.svg; });
    var pages = Book.listingPages(lastCfg, samples).map(function (svg) { return { svg: svg }; });
    renderPages($('print-area'), pages, { W: 1000, H: 1000 });
    $('print-area').hidden = false;
    document.body.classList.add('print-alt');
    setPageStyle(10, 10);
    $('build-status').textContent = 'Etsy listing images ready in the print area — Print / PDF or screenshot them. Use "Print / PDF" for the book itself.';
    $('print-area').scrollIntoView({ behavior: 'smooth' });
  });

  /* Phone-safe export: Android Chrome ignores window.print() called from a
   * page, so the book is offered as a standalone print-ready document in a
   * new tab; the buyer prints / saves PDF from the browser's own menu. */
  $('btn-open').addEventListener('click', function () {
    if (!lastBook) return;
    var wIn = lastBook.size.W / 100, hIn = lastBook.size.H / 100;
    var pagesHtml = lastBook.pages.map(function (p) {
      return '<div class="page" style="width:' + wIn + 'in;height:' + hIn + 'in">' + (p.svg || p) + '</div>';
    }).join('');
    var doc = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' + (lastCfg.title || 'Scissor Skills Book') + '</title><style>' +
      '@page { size: ' + wIn + 'in ' + hIn + 'in; margin: 0; }' +
      'body{margin:0;font-family:"Nunito Sans","Segoe UI",Arial,sans-serif;background:#eee}' +
      '.page{page-break-after:always;break-after:page;overflow:hidden;background:#fff;margin:0 auto}' +
      '.page:last-child{page-break-after:auto;break-after:auto}' +
      '.page svg{display:block;width:100%;height:100%}' +
      'svg text{font-family:"Nunito Sans","Segoe UI",Arial,sans-serif} svg text.heading{font-family:"Fredoka","Nunito Sans",sans-serif}' +
      '.tip{background:#fdf3d7;color:#6b5a1e;padding:12px 14px;font-size:14px;text-align:center}' +
      '@media print{body{background:#fff}.tip{display:none}}' +
      '</style></head><body><div class="tip">To save this book as a PDF: open your browser menu → <strong>Print</strong> → <strong>Save as PDF</strong>. The paper size is already set.</div>' +
      pagesHtml + '</body></html>';
    var url = URL.createObjectURL(new Blob([doc], { type: 'text/html' }));
    window.open(url, '_blank');
  });

  /* ---------------- proof / test mode ---------------- */
  var proofMatch = /[?&]proof=(1|calm)/.exec(location.search);
  if (proofMatch) {
    unlock('Proof Tester', 'SCS-TEST01');
    if (proofMatch[1] === 'calm') { $('ctl-style').value = 'calm'; $('ctl-cover').value = 'woodland'; }
    var cfg = readCfg();
    cfg.seed = 20261205;
    doBuild(cfg);
    document.title = 'PROOF READY';
  }
})();
