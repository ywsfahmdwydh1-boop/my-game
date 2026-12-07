/* app.js — calculator UI: simple (iPhone), scientific (Casio replica), history */
(function () {
  'use strict';
  var E = window.CalcEngine;
  var $ = function (s, r) { return (r || document).querySelector(s); };

  var S = {
    tab: 'simple',
    angle: 'DEG',
    mode: 'COMP',
    simple: { expr: '', ans: 0, fresh: false },
    sci: {
      expr: '', pos: 0, ans: 0, mem: 0,
      vars: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0 },
      shift: false, alpha: false, hyp: false, ins: true, frac: false, eng: 0,
      done: false, last: '', lastVal: 0
    },
    history: []
  };

  /* ---------------- storage ---------------- */
  var HKEY = 'calc.history.v1';
  function loadHistory() {
    try { S.history = JSON.parse(localStorage.getItem(HKEY) || '[]') || []; } catch (e) { S.history = []; }
    if (!Array.isArray(S.history)) S.history = [];
  }
  function saveHistory() {
    try { localStorage.setItem(HKEY, JSON.stringify(S.history.slice(0, 300))); } catch (e) {}
  }

  /* ---------------- helpers ---------------- */
  function engFormat(x, mode) {
    if (typeof x !== 'number' || !isFinite(x) || x === 0) return E.formatReal(x);
    var exp = Math.floor(Math.log10(Math.abs(x)));
    var e3 = Math.floor(exp / 3) * 3;
    if (mode === 2) e3 = Math.ceil(exp / 3) * 3;
    var m = x / Math.pow(10, e3);
    return E.formatReal(E.clean(m)) + '\u00d710' + E.sup(String(e3));
  }

  function pretty(s) {
    return String(s).replace(/\*/g, '×').replace(/\//g, '÷').replace(/(^|[^\d)])-/g, '$1−');
  }
  function raw(s) { return String(s).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-'); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 1700);
  }
  function haptic() { if (navigator.vibrate) { try { navigator.vibrate(6); } catch (e) {} } }

  var algFor = function () { return S.mode === 'CMPLX' ? E.Complex : E.Real; };
  function evalOpts() {
    return {
      angle: S.angle, ans: S.sci.ans, vars: S.sci.vars,
      algebra: algFor()
    };
  }
  function evalExpr(src, opts) {
    if (!src) return { ok: false, empty: true };
    var o = opts || evalOpts();
    return E.evaluate(E.closeParens(src), o);
  }

  /* ---------------- history ---------------- */
  function addHistory(src, expr, res, val) {
    if (!expr || !res) return;
    S.history.unshift({
      id: String(Date.now()) + Math.random().toString(16).slice(2, 6),
      src: src, expr: expr, res: res,
      val: (val && typeof val === 'object') ? null : val,
      cx: (val && typeof val === 'object') ? val : null,
      ts: Date.now()
    });
    if (S.history.length > 300) S.history.length = 300;
    saveHistory(); renderHistory();
  }

  function renderHistory() {
    var list = $('#histList'), n = S.history.length;
    $('#histCount').textContent = n ? (n + ' حساب') : '';
    if (!n) {
      list.innerHTML = '<div class="hist-empty"><div class="ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.4V12l3.3 2.1"/></svg></div>' +
        '<h3>لسه مفيش حسابات</h3><p>أي عملية تحسبها هتتسجل هنا، وتقدر ترجع لها وتكمّل منها.</p></div>';
      return;
    }
    var html = '';
    for (var i = 0; i < n; i++) {
      var h = S.history[i];
      html += '<div class="hist-item" data-i="' + i + '">' +
        '<div class="hr"><span class="he">' + esc(pretty(h.expr)) + '</span>' +
        '<span class="hb">' + (h.src === 'simple' ? 'بسيطة' : 'علمية') + '</span></div>' +
        '<div class="hv">' + esc(h.res) + '</div></div>';
    }
    list.innerHTML = html;
  }

  function loadHistoryItem(i) {
    var h = S.history[i]; if (!h) return;
    if (h.src === 'simple') {
      S.simple.expr = raw(h.expr); S.simple.fresh = false;
      S.simple.ans = typeof h.val === 'number' ? h.val : S.simple.ans;
      setTab('simple'); render();
    } else {
      S.sci.expr = h.expr; S.sci.pos = h.expr.length; S.sci.done = false;
      if (typeof h.val === 'number') S.sci.ans = h.val;
      setTab('sci'); render();
    }
    toast('اتفتح في الآلة — عدّل براحتك');
  }

  /* ---------------- tabs ---------------- */
  function setTab(t) {
    S.tab = t;
    var panes = { simple: '#pane-simple', sci: '#pane-sci', history: '#pane-history' };
    Object.keys(panes).forEach(function (k) {
      $(panes[k]).classList.toggle('on', k === t);
    });
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].dataset.tab === t);
    if (t === 'history') renderHistory();
    render();
    if (t === 'sci') fitSkin();
    if (t === 'simple') fitIOS();
  }

  /* ---------------- simple (iPhone) ---------------- */
  var IOS_KEYS = [
    ['AC', 'fn', 'ac'], ['±', 'fn', 'neg'], ['%', 'fn', 'pct'], ['÷', 'op', 'op:/'],
    ['7', '', 'd:7'], ['8', '', 'd:8'], ['9', '', 'd:9'], ['×', 'op', 'op:*'],
    ['4', '', 'd:4'], ['5', '', 'd:5'], ['6', '', 'd:6'], ['−', 'op', 'op:-'],
    ['1', '', 'd:1'], ['2', '', 'd:2'], ['3', '', 'd:3'], ['+', 'op', 'op:+'],
    ['0', 'zero', 'd:0'], ['.', '', 'dot'], ['=', 'op', 'eq']
  ];

  function buildIOS() {
    var box = $('#iosKeys'), html = '';
    IOS_KEYS.forEach(function (k) {
      html += '<button class="ik ' + k[1] + '" data-a="' + k[2] + '"><span>' + k[0] + '</span></button>';
    });
    box.innerHTML = html;
  }

  function iosPress(a) {
    var st = S.simple, ex = st.expr;
    if (a.indexOf('d:') === 0) {
      if (st.fresh) { st.expr = ''; st.fresh = false; ex = ''; }
      if (ex === '0') ex = '';
      st.expr = ex + a.slice(2);
    } else if (a === 'dot') {
      if (st.fresh) { st.expr = '0.'; st.fresh = false; }
      else if (!/\.[^.]*$/.test(st.expr) || /[+\-*/^]$/.test(st.expr) || !st.expr) {
        st.expr = st.expr + (/(\d)$/.test(st.expr) ? '.' : '0.');
      }
    } else if (a.indexOf('op:') === 0) {
      var op = a.slice(3);
      if (st.fresh) { st.expr = E.formatReal(S.simple.ans) + op; st.fresh = false; }
      else if (!st.expr) st.expr = '0' + op;
      else if (/[+\-*/^]$/.test(st.expr)) st.expr = st.expr.slice(0, -1) + op;
      else if (/[+\-*/^]/.test(st.expr)) { doEquals('simple'); st.expr = (st.expr || '0') + op; }
      else st.expr += op;
    } else if (a === 'eq') {
      doEquals('simple');
    } else if (a === 'back') {
      if (st.fresh) { st.expr = ''; st.fresh = false; }
      else if (st.expr) st.expr = st.expr.slice(0, -1);
    } else if (a === 'ac') {
      st.expr = ''; st.ans = 0; st.fresh = false;
    } else if (a === 'neg') {
      if (/(^|[+\-*/^(])-(\d*\.?\d+)$/.test(st.expr)) st.expr = st.expr.replace(/-(\d*\.?\d+)$/, '$1');
      else if (/(\d*\.?\d+)$/.test(st.expr)) st.expr = st.expr.replace(/(\d*\.?\d+)$/, '-$1');
    } else if (a === 'pct') {
      if (/(\d*\.?\d+)$/.test(st.expr)) st.expr += '%';
    }
    haptic(); render();
  }

  function iosView() {
    var st = S.simple, ex = st.expr;
    var r = ex ? evalExpr(ex) : { ok: false };
    var out;
    if (!ex) out = '0';
    else if (r.ok) out = r.text;
    else {
      var m = /(\d*\.?\d+)$/.exec(ex);
      out = m ? m[1] : '0';
    }
    var _pe = pretty(ex);
    $('#iosExpr').textContent = (_pe === out) ? '' : _pe;
    $('#iosOut').textContent = out;
    fitIOSNum();
  }

  /* ---------------- scientific ---------------- */
  var SCI_TOP = [
    ['SHIFT', '', '', 'shift', '1/1', 'gold'],
    ['ALPHA', '', '', 'alpha', '1/2', 'red'],
    ['SOLVE', '', '', 'eq', '2/1', ''],
    ['CALC', '', '', 'calc', '3/1', ''],
    ['x\u207b\u00b9', 'x!', '', 'inv', '2/2', ''],
    ['log\u25ab', '', '', 'logb', '3/2', ''],
    ['MODE', '', 'SETUP', 'mode', '1/5', ''],
    ['ON', '', 'OFF', 'ac', '2/5', '']
  ];
  var SCI_FN = [
    ['a\u2044b', '', '', 'frac', '', ''], ['\u221a', '\u221b', '', 'sqrt', '', ''], ['x\u00b2', 'x\u00b3', '', 'sq', '', ''],
    ['x^', '\u02e3\u221a', '', 'pow', '', ''], ['log', '10\u02e3', '', 'log', '', ''], ['ln', 'e\u02e3', '', 'ln', '', ''],
    ['(-)', '', 'C', 'neg', '', ''], ['\u00b0\u2032\u2033', '', 'D', 'dms', '', ''], ['hyp', 'sinh\u207b\u00b9', 'E', 'hyp', '', ''],
    ['sin', 'sin\u207b\u00b9', '', 'sin', '', ''], ['cos', 'cos\u207b\u00b9', 'F', 'cos', '', ''], ['tan', 'tan\u207b\u00b9', '', 'tan', '', ''],
    ['RCL', 'STO', '', 'rcl', '', ''], ['ENG', 'i', 'Y', 'eng', '', ''], ['(', '%', 'A', 'lp', '', ''],
    [')', ',', 'B', 'rp', '', ''], ['S\u21d4D', 'd/c', 'X', 'sd', '', ''], ['M+', 'M\u2212', 'M', 'mplus', '', '']
  ];
  var SCI_NUM = [
    ['7', 'CONST', '', 'd:7', '', ''], ['8', 'CONV', '', 'd:8', '', ''], ['9', 'CLR', '', 'd:9', '', ''],
    ['DEL', 'INS', '', 'del', '', 'del'], ['AC', 'OFF', '', 'ac', '', 'ac'],
    ['4', 'MATRIX', '', 'd:4', '', ''], ['5', 'VECTOR', '', 'd:5', '', ''], ['6', '', '', 'd:6', '', ''],
    ['\u00d7', 'nPr', '', 'op:*', '', 'ops'], ['\u00f7', 'nCr', '', 'op:/', '', 'ops'],
    ['1', 'STAT', '', 'd:1', '', ''], ['2', 'CMPLX', '', 'd:2', '', ''], ['3', 'BASE', '', 'd:3', '', ''],
    ['+', 'Pol', '', 'op:+', '', 'ops'], ['\u2212', 'Rec', '', 'op:-', '', 'ops'],
    ['0', 'Rnd', '', 'd:0', '', ''], ['.', 'Ran#', '', 'dot', '', ''], ['\u00d710\u02e3', '\u03c0', '', 'e10', '', ''],
    ['Ans', 'DRG', '', 'ans', '', ''], ['=', '\u2248', '', 'eq', '', 'eq']
  ];

  function cell(k) {
    return '<div class="cell" data-a="' + k[3] + '"' + (k[4] ? ' style="grid-area:' + k[4] + '"' : '') + '>' +
      '<span class="up">' + (k[1] || '&nbsp;') + '</span>' +
      '<span class="fk ' + (k[5] || '') + '">' + k[0] + '</span>' +
      '<span class="dn">' + (k[2] || '&nbsp;') + '</span></div>';
  }
  function ncell(k) {
    return '<div class="ncell" data-a="' + k[3] + '">' +
      '<span class="up">' + (k[1] || '&nbsp;') + '</span>' +
      '<span class="nk ' + (k[5] || '') + '">' + k[0] + '</span>' +
      '<span class="dn">' + (k[2] || '&nbsp;') + '</span></div>';
  }

  var SKIN_KEYS = [
    ["shift","shift",11.85,36.98,8.12,3.97],
    ["alpha","alpha",24.51,36.98,8.12,3.97],
    ["mode","mode",66.07,37.06,9.42,3.81],
    ["on","ac",81.01,37.14,7.47,3.65],
    ["up","@up",46.59,36.83,9.09,4.44],
    ["left","@left",35.88,40.4,9.74,4.44],
    ["ok","@ok",46.75,40.48,8.77,4.29],
    ["right","@right",56.49,40.4,9.74,4.44],
    ["down","@down",46.59,43.97,9.09,4.44],
    ["calc","calc",10.39,45.56,11.36,3.65],
    ["solve","eq",24.35,45.56,10.39,3.65],
    ["inv","inv",64.77,45.56,11.69,3.65],
    ["logb","logb",79.38,45.56,11.36,3.65],
    ["frac","frac",9.58,50.48,12.01,3.65],
    ["sqrt","sqrt",23.86,50.48,12.01,3.65],
    ["sq","sq",37.66,50.48,12.01,3.65],
    ["pow","pow",50.97,50.48,12.01,3.65],
    ["log","log",64.77,50.48,12.01,3.65],
    ["ln","ln",78.25,50.48,12.01,3.65],
    ["neg","neg",11.04,57.06,11.69,3.65],
    ["dms","dms",24.03,57.06,11.69,3.65],
    ["hyp","hyp",37.82,57.06,11.69,3.65],
    ["sin","sin",51.62,57.06,11.69,3.65],
    ["cos","cos",65.42,57.06,11.69,3.65],
    ["tan","tan",78.41,57.06,11.69,3.65],
    ["rcl","rcl",10.39,62.62,12.01,3.65],
    ["eng","eng",24.19,62.62,12.01,3.65],
    ["lp","lp",38.47,62.62,12.01,3.65],
    ["rp","rp",51.46,62.62,12.01,3.65],
    ["sd","sd",64.77,62.62,12.01,3.65],
    ["mplus","mplus",78.25,62.62,12.01,3.65],
    ["k7","d:7",10.06,68.89,14.29,5.08],
    ["k8","d:8",26.3,68.89,14.29,5.08],
    ["k9","d:9",42.53,68.89,14.29,5.08],
    ["del","del",59.9,68.89,13.96,5.08],
    ["ac","ac",77.6,68.89,13.64,5.08],
    ["k4","d:4",10.06,76.03,14.29,5.08],
    ["k5","d:5",26.3,76.03,14.29,5.08],
    ["k6","d:6",42.53,76.03,14.29,5.08],
    ["mul","op:*",59.74,76.03,12.34,5.08],
    ["div","op:/",77.76,76.03,12.66,5.08],
    ["k1","d:1",10.06,83.25,14.29,5.08],
    ["k2","d:2",26.3,83.25,14.29,5.08],
    ["k3","d:3",42.53,83.25,14.29,5.08],
    ["plus","op:+",59.74,83.25,12.34,5.08],
    ["minus","op:-",77.76,83.25,12.66,5.08],
    ["k0","d:0",10.88,90.0,14.29,5.08],
    ["dot","dot",27.6,90.0,13.64,5.08],
    ["e10","e10",43.02,90.0,14.94,5.08],
    ["ans","ans",59.9,90.0,13.96,5.08],
    ["eq","eq",77.6,90.0,13.64,5.08]
  ];

  function buildSci() {
    var html = '';
    for (var i = 0; i < SKIN_KEYS.length; i++) {
      var k = SKIN_KEYS[i], act = k[1];
      var attr = act.charAt(0) === '@' ? 'data-d="' + act.slice(1) + '"' : 'data-a="' + act + '"';
      html += '<button class="hit" ' + attr + ' aria-label="' + k[0] + '" style="left:' + k[2] +
        '%;top:' + k[3] + '%;width:' + k[4] + '%;height:' + k[5] + '%"></button>';
    }
    $('#sciKeys').innerHTML = html;
    fitSkin();
  }

  function fitSkin() {
    var st = $('#sciStage'), sk = $('#sciSkin');
    if (!st || !sk) return;
    var w = st.clientWidth, h = st.clientHeight;
    if (!w || !h) return;
    var R = 1260 / 616;
    var W = w, H = w * R;
    if (H > h) { H = h; W = h / R; }
    sk.style.width = W + 'px';
    sk.style.height = H + 'px';
    sk.style.setProperty('--sh', H + 'px');
    var hs = $('#sciKeys');
    if (hs) { hs.style.position = 'absolute'; hs.style.top = '0'; hs.style.left = '0';
      hs.style.width = W + 'px'; hs.style.height = H + 'px'; }
  }
  function sciInsert(txt) {
    var st = S.sci;
    if (st.done) { st.expr = ''; st.pos = 0; st.done = false; }
    if (!st.ins && st.pos < st.expr.length) {
      st.expr = st.expr.slice(0, st.pos) + txt + st.expr.slice(st.pos + 1);
    } else {
      st.expr = st.expr.slice(0, st.pos) + txt + st.expr.slice(st.pos);
    }
    st.pos += txt.length;
  }

  function sciPress(a) {
    var st = S.sci;
    var shift = st.shift, alpha = st.alpha;
    st.shift = false; st.alpha = false;
    if (shift && SHIFT_MAP[a]) a = SHIFT_MAP[a];
    else if (alpha && ALPHA_MAP[a]) { sciInsert(ALPHA_MAP[a]); haptic(); return render(); }
    var hyp = st.hyp; st.hyp = false;

    if (a.indexOf('d:') === 0) { sciInsert(a.slice(2)); }
    else if (a === 'dot') { sciInsert('.'); }
    else if (a.indexOf('op:') === 0) { sciInsert(a.slice(3)); }
    else if (a === 'neg') { sciInsert('-'); }
    else if (a === 'lp') { sciInsert('('); }
    else if (a === 'rp') { sciInsert(')'); }
    else if (a === 'comma') { sciInsert(','); }
    else if (a === 'sqrt') { sciInsert('√('); }
    else if (a === 'cbrt') { sciInsert('∛('); }
    else if (a === 'sq') { sciInsert('²'); }
    else if (a === 'cube') { sciInsert('³'); }
    else if (a === 'pow') { sciInsert('^'); }
    else if (a === 'nroot') { sciInsert('^(1/'); }
    else if (a === 'inv') { sciInsert('⁻¹'); }
    else if (a === 'fact') { sciInsert('!'); }
    else if (a === 'log') { sciInsert('log('); }
    else if (a === 'logb') { sciInsert('log('); }
    else if (a === 'pow10') { sciInsert('10^('); }
    else if (a === 'ln') { sciInsert('ln('); }
    else if (a === 'expe') { sciInsert('e^('); }
    else if (a === 'sin') { sciInsert(hyp ? 'sinh(' : 'sin('); }
    else if (a === 'cos') { sciInsert(hyp ? 'cosh(' : 'cos('); }
    else if (a === 'tan') { sciInsert(hyp ? 'tanh(' : 'tan('); }
    else if (a === 'asin') { sciInsert('asin('); }
    else if (a === 'acos') { sciInsert('acos('); }
    else if (a === 'atan') { sciInsert('atan('); }
    else if (a === 'hypinv') { st.hyp = false; sciInsert('asinh('); }
    else if (a === 'pi') { sciInsert('π'); }
    else if (a === 'e10') { sciInsert('×10^('); }
    else if (a === 'ans') { sciInsert('Ans'); }
    else if (a === 'frac') { sciInsert('/'); }
    else if (a === 'dms') { sciInsert('°'); }
    else if (a === 'rcl') { sciInsert('M'); }
    else if (a === 'sto') {
      var r0 = evalExpr(st.expr);
      if (r0.ok) { st.mem = E.clean(r0.value); toast('اتخزنت في الذاكرة M'); }
      else toast('مفيش نتيجة تتخزن');
    }
    else if (a === 'mplus') {
      var r1 = evalExpr(st.expr);
      if (r1.ok) { st.mem = E.clean(st.mem + r1.value); toast('M = ' + E.formatReal(st.mem)); }
    }
    else if (a === 'mminus') {
      var r2 = evalExpr(st.expr);
      if (r2.ok) { st.mem = E.clean(st.mem - r2.value); toast('M = ' + E.formatReal(st.mem)); }
    }
    else if (a === 'eng') { st.eng = (st.eng + 1) % 3; }
    else if (a === 'iota') { sciInsert('i'); }
    else if (a === 'sd') { st.frac = !st.frac; }
    else if (a === 'dc') { st.frac = false; }
    else if (a === 'del') { st.expr = st.expr.slice(0, Math.max(0, st.pos - 1)) + st.expr.slice(st.pos); st.pos = Math.max(0, st.pos - 1); }
    else if (a === 'ins') { st.ins = !st.ins; toast(st.ins ? 'إدخال' : 'كتابة فوق'); }
    else if (a === 'ac' || a === 'off') {
      st.expr = ''; st.pos = 0; st.done = false; st.frac = false; closePanel();
      if (window.CalcModes && CalcModes.reset) CalcModes.reset();
    }
    else if (a === 'eq' || a === 'calc') {
      if (window.CalcModes && CalcModes.handleEquals && CalcModes.handleEquals()) { haptic(); return render(); }
      doEquals('sci');
    }
    else if (a === 'mode') { openModeMenu(); }
    else if (a === 'setup') { openSetup(); }
    else if (a === 'shift') { st.shift = true; }
    else if (a === 'alpha') { st.alpha = true; }
    else if (a === 'hyp') { st.hyp = true; }
    else if (a === 'drg') { S.angle = S.angle === 'DEG' ? 'RAD' : (S.angle === 'RAD' ? 'GRAD' : 'DEG'); toast('الزاوية: ' + S.angle); }
    else if (a === 'rnd') { sciInsert('round('); }
    else if (a === 'ran#') { sciInsert('Ran#'); }
    else if (a === 'percent') { sciInsert('%'); }
    else if (a === 'npr') { sciInsert('nPr('); }
    else if (a === 'ncr') { sciInsert('nCr('); }
    else if (a === 'pol') { sciInsert('Pol('); }
    else if (a === 'rec') { sciInsert('Rec('); }
    else if (a === 'clr') { openClearMenu(); }
    else if (['CONST', 'CONV', 'MATRIX', 'VECTOR', 'STAT', 'CMPLX', 'BASE'].indexOf(a) >= 0) { openMode(a); }
    haptic(); render();
  }

  function doEquals(src) {
    if (src === 'simple') {
      var st = S.simple;
      if (!st.expr) return;
      var r = evalExpr(st.expr);
      if (!r.ok) { toast(r.error || 'تعبير غير مكتمل'); return; }
      var val = E.clean(r.value);
      st.ans = val; st.fresh = true;
      addHistory('simple', pretty(st.expr), r.text, val);
      st.expr = E.formatReal(val); st.fresh = true;
      render();
      return;
    }
    var s = S.sci;
    if (!s.expr) return;
    var pr = /^(pol|rec)\(([^,]*),([^)]*)\)$/i.exec(s.expr.replace(/\s+/g, ''));
    if (pr) {
      var a1 = evalExpr(pr[2]), a2 = evalExpr(pr[3]);
      if (!a1.ok || !a2.ok) { toast('قيم غير صالحة'); return; }
      var out, val;
      if (pr[1].toLowerCase() === 'pol') {
        val = Math.hypot(a1.value, a2.value);
        var th = Math.atan2(a2.value, a1.value) * (S.angle === 'DEG' ? 180 / Math.PI : 1);
        out = 'r=' + E.formatReal(E.clean(val)) + '  \u03b8=' + E.formatReal(E.clean(th));
      } else {
        var rad = S.angle === 'DEG' ? a2.value * Math.PI / 180 : a2.value;
        var X = a1.value * Math.cos(rad), Y = a1.value * Math.sin(rad);
        val = X;
        out = 'x=' + E.formatReal(E.clean(X)) + '  y=' + E.formatReal(E.clean(Y));
      }
      s.ans = val; s.last = s.expr; s.lastVal = val; s.done = true;
      addHistory('sci', s.expr, out, val);
      toast(out); render();
      return;
    }
    var r2 = evalExpr(s.expr);
    if (!r2.ok) { toast(r2.error || 'تعبير غير مكتمل'); return; }
    s.ans = (typeof r2.value === 'number') ? r2.value : r2.value;
    s.last = s.expr; s.lastVal = r2.value;
    s.done = true; s.frac = false;
    addHistory('sci', s.expr, r2.text, (typeof r2.value === 'number') ? r2.value : null);
    render();
  }

  /* ---------------- mode panel ---------------- */
  function openPanel(html) {
    var p = $('#modePanel');
    p.innerHTML = html; p.classList.add('on');
  }
  function closePanel() { $('#modePanel').classList.remove('on'); $('#modePanel').innerHTML = ''; }

  function openModeMenu() {
    if (window.CalcModes && CalcModes.menu) return CalcModes.menu(api);
    openPanel('<div class="mp-t">MODE</div><div class="mp-hint">COMP</div>');
  }
  function openSetup() {
    openPanel('<div class="mp-t">SETUP</div>' +
      '<div class="mp-row"><b>الزاوية</b><span>' + S.angle + '</span></div>' +
      '<div class="mp-hint">اضغط AC للرجوع</div>');
  }
  function openClearMenu() {
    openPanel('<div class="mp-t">CLR</div><div class="mp-row"><b>1</b><span>مسح التعبير</span></div>' +
      '<div class="mp-row"><b>2</b><span>مسح الذاكرة</span></div>' +
      '<div class="mp-row"><b>3</b><span>مسح السجل</span></div>');
  }
  function openMode(id) {
    if (window.CalcModes) return CalcModes.open(id, api);
    toast('الوضع ' + id);
  }

  /* ---------------- render ---------------- */
  function render() {
    iosView();
    var st = S.sci;
    var exprEl = $('#lcdExpr');
    if (st.expr) {
      var left = esc(pretty(st.expr.slice(0, st.pos)));
      var right = esc(pretty(st.expr.slice(st.pos)));
      exprEl.innerHTML = left + '<span class="lcd-cursor"></span>' + right;
      exprEl.scrollLeft = exprEl.scrollWidth;
    } else {
      exprEl.innerHTML = '<span class="lcd-cursor"></span>';
    }
    var out = '0';
    if (st.done && st.last) {
      var lv = st.lastVal;
      if (st.frac && typeof lv === 'number') {
        var f = E.toFraction(lv);
        out = f ? (f.d === 1 ? String(f.n) : f.n + '/' + f.d) : E.formatReal(lv);
      } else if (typeof lv === 'object' && lv) {
        out = E.format(lv, { algebra: E.Complex });
      } else if (st.eng) {
        out = engFormat(lv, st.eng);
      } else {
        out = E.formatReal(lv, { sig: 10 });
      }
    } else if (st.expr) {
      var r = evalExpr(st.expr);
      if (r.ok) out = r.text;
      else { var m = /(\d*\.?\d+)$/.exec(st.expr); out = m ? m[1] : '0'; }
    }
    $('#lcdRes').textContent = out;

    $('#indShift').className = st.shift ? 'on' : '';
    $('#indAlpha').className = st.alpha ? 'on' : '';
    $('#indMem').className = st.mem ? 'on' : '';
    $('#indAngle').textContent = S.angle === 'DEG' ? 'D' : (S.angle === 'RAD' ? 'R' : 'G');
    $('#indMode').textContent = S.mode;

    var keys = document.querySelectorAll('#sciKeys [data-a]');
    for (var i = 0; i < keys.length; i++) {
      var a = keys[i].dataset.a;
      keys[i].classList.toggle('on-glow', !!(st.shift && SHIFT_MAP[a]) || !!(st.alpha && ALPHA_MAP[a]));
    }
  }

  /* ---------------- events ---------------- */
  function bind() {
    $('#iosKeys').addEventListener('click', function (e) {
      var b = e.target.closest('.ik'); if (!b) return;
      iosPress(b.dataset.a);
    });
    (function () {
      var del = $('#iosDel'); if (!del) return;
      var lp = null, held = false;
      function down(e) {
        held = false;
        del.classList.add('pressed');
        lp = setTimeout(function () { held = true; del.classList.remove('pressed'); iosPress('ac'); }, 520);
      }
      function up() {
        clearTimeout(lp);
        del.classList.remove('pressed');
      }
      del.addEventListener('pointerdown', down, true);
      del.addEventListener('touchstart', down, true);
      del.addEventListener('pointerup', up, true);
      del.addEventListener('pointercancel', up, true);
      del.addEventListener('touchend', up, true);
      del.addEventListener('click', function () {
        if (held) { held = false; return; }
        iosPress('back');
      });
    })();
    (function () {
      var kb = $('#iosKeys');
      var cur = null;
      function on(e) {
        var b = e.target.closest ? e.target.closest('.ik') : null;
        if (!b) return;
        if (cur && cur !== b) cur.classList.remove('pressed');
        cur = b; b.classList.add('pressed');
      }
      function off() {
        if (!cur) return;
        var b = cur; cur = null;
        setTimeout(function () { b.classList.remove('pressed'); }, 90);
      }
      kb.addEventListener('pointerdown', on, true);
      kb.addEventListener('touchstart', on, true);
      kb.addEventListener('pointerup', off, true);
      kb.addEventListener('pointercancel', off, true);
      kb.addEventListener('touchend', off, true);
      window.addEventListener('pointerup', off, true);
    })();
    $('#sciKeys').addEventListener('click', function (e) {
      var d = e.target.closest('[data-d]');
      if (d) { dpad(d.dataset.d); return; }
      var b = e.target.closest('[data-a]'); if (!b) return;
      sciPress(b.dataset.a);
    });
    $('#tabbar').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      setTab(b.dataset.tab);
    });
    $('#histList').addEventListener('click', function (e) {
      var it = e.target.closest('.hist-item'); if (!it) return;
      loadHistoryItem(+it.dataset.i);
    });
    $('#histBack').addEventListener('click', function () {
      setTab(S.history.length ? (S.history[0].src || 'sci') : 'sci');
    });
    var armed = false;
    $('#histClear').addEventListener('click', function () {
      var btn = this;
      if (!armed) {
        armed = true; btn.classList.add('arm'); btn.textContent = 'متأكد؟ دوس تاني';
        setTimeout(function () { armed = false; btn.classList.remove('arm'); btn.textContent = 'مسح السجل كله'; }, 3000);
        return;
      }
      S.history = []; saveHistory(); renderHistory();
      armed = false; btn.classList.remove('arm'); btn.textContent = 'مسح السجل كله';
      toast('اتمسح السجل');
    });
    document.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'Escape') { if (S.tab === 'sci') sciPress('ac'); return; }
      if (S.tab === 'sci') {
        if (/^[0-9]$/.test(k)) sciPress('d:' + k);
        else if (k === '.') sciPress('dot');
        else if ('+-*/'.indexOf(k) >= 0) sciPress('op:' + k);
        else if (k === '(') sciPress('lp');
        else if (k === ')') sciPress('rp');
        else if (k === 'Enter' || k === '=') { e.preventDefault(); sciPress('eq'); }
        else if (k === 'Backspace') { e.preventDefault(); sciPress('del'); }
        else if (k === 'ArrowLeft') { S.sci.pos = Math.max(0, S.sci.pos - 1); render(); }
        else if (k === 'ArrowRight') { S.sci.pos = Math.min(S.sci.expr.length, S.sci.pos + 1); render(); }
      } else if (S.tab === 'simple') {
        if (/^[0-9]$/.test(k)) iosPress('d:' + k);
        else if (k === '.') iosPress('dot');
        else if (k === '+') iosPress('op:+');
        else if (k === '-') iosPress('op:-');
        else if (k === '*') iosPress('op:*');
        else if (k === '/') iosPress('op:/');
        else if (k === 'Enter' || k === '=') { e.preventDefault(); iosPress('eq'); }
        else if (k === 'Backspace') { e.preventDefault(); S.simple.expr = S.simple.expr.slice(0, -1); render(); }
      }
    });
  }

  function dpad(dir) {
    var st = S.sci;
    if (dir === 'left') { st.pos = Math.max(0, st.pos - 1); }
    else if (dir === 'right') { st.pos = Math.min(st.expr.length, st.pos + 1); }
    else if (dir === 'up') {
      var last = S.history[0];
      if (last) { st.expr = last.expr; st.pos = st.expr.length; st.done = false; }
    } else if (dir === 'down') { st.expr = ''; st.pos = 0; st.done = false; }
    else if (dir === 'ok') { doEquals('sci'); }
    render();
  }

  /* ---------------- fit iOS keypad ---------------- */
  function fitIOS() {
    var pane = $('#pane-simple');
    if (!pane) return;
    var h = pane.clientHeight, w = pane.clientWidth;
    var screen = pane.querySelector('.ios-screen');
    var sh = Math.round(Math.min(Math.max(h * 0.30, 170), 300));
    if (screen) screen.style.height = sh + 'px';
    var avail = Math.max(200, h - sh - 8);
    var pad = 20;
    var gap = Math.max(8, Math.round(w * 0.028));
    var keyW = Math.floor((w - pad - gap * 3) / 4);
    var keyH = Math.floor((avail - gap * 4) / 5);
    var key = Math.max(38, Math.min(keyW, keyH));
    var box = $('#iosKeys');
    box.style.width = (key * 4 + gap * 3) + 'px';
    box.style.height = avail + 'px';
    box.style.gap = gap + 'px';
    var ks = box.querySelectorAll('.ik');
    for (var i = 0; i < ks.length; i++) {
      ks[i].style.width = key + 'px';
      ks[i].style.height = key + 'px';
      ks[i].style.fontSize = Math.round(key * 0.40) + 'px';
    }
    var z = box.querySelector('.ik.zero');
    if (z) {
      z.style.width = (key * 2 + gap) + 'px';
      z.style.paddingLeft = Math.round(key * 0.34) + 'px';
    }
    fitIOSNum();
  }

  /* big number, bottom-right, shrinks as it grows (iPhone behaviour) */
  function fitIOSNum() {
    var el = $('#iosOut'); if (!el) return;
    var pane = $('#pane-simple'); if (!pane) return;
    var max = Math.round(Math.min(pane.clientWidth * 0.26, 96));
    var guard = 0;
    el.style.setProperty('font-size', max + 'px', 'important');
    while (el.scrollWidth > el.clientWidth + 1 && max > 28 && guard++ < 40) {
      max -= 4;
      el.style.setProperty('font-size', max + 'px', 'important');
    }
  }

  /* ---------------- boot ---------------- */
  loadHistory();
  buildIOS();
  buildSci();
  bind();
  renderHistory();
  render();
  window.addEventListener('resize', function () { fitIOS(); fitSkin(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { fitIOS(); fitSkin(); }, 120); });
  setTimeout(fitIOS, 30);
  setTimeout(fitIOS, 400);
  if (window.ICON_192) {
    var _ai = document.createElement('link');
    _ai.rel = 'apple-touch-icon'; _ai.sizes = '180x180'; _ai.href = window.ICON_192;
    document.head.appendChild(_ai);
  }
  if (window.SKIN_DATA) { var _si = document.querySelector('.skin-img'); if (_si) _si.src = window.SKIN_DATA; }
  setTimeout(fitSkin, 30);
  setTimeout(fitSkin, 400);
  var hash = (location.hash || '').replace('#', '');
  if (hash === 'sci' || hash === 'history' || hash === 'simple') setTab(hash);

  /* API for modes.js */
  var api = {
    S: S, E: E, evalExpr: evalExpr, sciInsert: sciInsert, render: render,
    toast: toast, openPanel: openPanel, closePanel: closePanel, setTab: setTab,
    addHistory: addHistory, pretty: pretty, esc: esc, algFor: algFor, doEquals: doEquals,
    setMode: function (m) { S.mode = m; render(); },
    insert: sciInsert, press: sciPress
  };
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        try {
          if (sessionStorage.getItem('calc.reloaded')) return;
          sessionStorage.setItem('calc.reloaded', '1');
        } catch (e) { if (window.__calcReloaded) return; window.__calcReloaded = true; }
        location.reload();
      });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        setTimeout(function () { try { reg.update(); } catch (e) {} }, 1500);
        setInterval(function () { try { reg.update(); } catch (e) {} }, 60000);
      }).catch(function () {});
    } catch (e) {}
  }
  if (window.CalcModes && CalcModes.init) CalcModes.init(api);
  window.CalcApp = api;
})();
