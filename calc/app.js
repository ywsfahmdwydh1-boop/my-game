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
      list.innerHTML = '<div class="hist-empty"><div class="ico">⌛</div><p>لسه مفيش حسابات.<br>أي حاجة تحسبها هتلاقيها هنا، وتقدر تفتحها وتعدّل فيها.</p></div>';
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
    $('#iosExpr').textContent = pretty(ex);
    $('#iosOut').textContent = out;
  }

  /* ---------------- scientific ---------------- */
  var SCI_TOP = [
    ['SHIFT', '', '', 'shift', 'gold top'], ['ALPHA', '', '', 'alpha', 'red top'], ['PAD', '', '', 'pad', ''],
    ['MODE', 'SETUP', '', 'mode', 'fn'], ['ON', 'OFF', '', 'ac', 'fn'],
    ['SOLVE', '', '', 'eq', 'fn'], ['CALC', 'SOLVE', '', 'calc', 'fn'],
    ['x⁻¹', 'x!', '', 'inv', 'fn'], ['log▫', '', '', 'logb', 'fn']
  ];
  var SCI_FN = [
    ['a⁄b', '', '', 'frac', 'fn'], ['√', '∛', '', 'sqrt', 'fn'], ['x²', 'x³', '', 'sq', 'fn'],
    ['x^', 'ˣ√', '', 'pow', 'fn'], ['log', '10ˣ', '', 'log', 'fn'], ['ln', 'eˣ', '', 'ln', 'fn'],
    ['(-)', '', 'C', 'neg', 'fn'], ['°′″', '', 'D', 'dms', 'fn'], ['hyp', 'sinh⁻¹', 'E', 'hyp', 'fn'],
    ['sin', 'sin⁻¹', '', 'sin', 'fn'], ['cos', 'cos⁻¹', 'F', 'cos', 'fn'], ['tan', 'tan⁻¹', '', 'tan', 'fn'],
    ['RCL', 'STO', '', 'rcl', 'fn'], ['ENG', 'i', 'Y', 'eng', 'fn'], ['(', '%', 'A', 'lp', 'fn'],
    [')', ',', 'B', 'rp', 'fn'], ['S⇔D', 'd/c', 'X', 'sd', 'fn'], ['M+', 'M−', 'M', 'mplus', 'fn']
  ];
  var SCI_NUM = [
    ['7', 'CONST', '', 'd:7', 'num'], ['8', 'CONV', '', 'd:8', 'num'], ['9', 'CLR', '', 'd:9', 'num'],
    ['DEL', 'INS', '', 'del', 'act'], ['AC', 'OFF', '', 'ac', 'act'],
    ['4', 'MATRIX', '', 'd:4', 'num'], ['5', 'VECTOR', '', 'd:5', 'num'], ['6', '', '', 'd:6', 'num'],
    ['×', 'nPr', '', 'op:*', 'num'], ['÷', 'nCr', '', 'op:/', 'num'],
    ['1', 'STAT', '', 'd:1', 'num'], ['2', 'CMPLX', '', 'd:2', 'num'], ['3', 'BASE', '', 'd:3', 'num'],
    ['+', 'Pol', '', 'op:+', 'num'], ['−', 'Rec', '', 'op:-', 'num'],
    ['0', 'Rnd', '', 'd:0', 'num'], ['.', 'Ran#', '', 'dot', 'num'], ['×10ˣ', 'π', '', 'e10', 'num'],
    ['Ans', 'DRG', '', 'ans', 'num'], ['=', '', '', 'eq', 'eq']
  ];

  var SHIFT_MAP = {
    sq: 'cube', sqrt: 'cbrt', pow: 'nroot', log: 'pow10', ln: 'expe',
    sin: 'asin', cos: 'acos', tan: 'atan', hyp: 'hypinv',
    rcl: 'sto', eng: 'iota', sd: 'dc', mplus: 'mminus', del: 'ins', ac: 'off', mode: 'setup',
    'd:7': 'CONST', 'd:8': 'CONV', 'd:4': 'MATRIX', 'd:5': 'VECTOR',
    'd:1': 'STAT', 'd:2': 'CMPLX', 'd:3': 'BASE', 'd:9': 'clr',
    'd:0': 'rnd', dot: 'ran#', e10: 'pi', ans: 'drg', lp: 'lpct', rp: 'comma', inv: 'fact',
    'op:*': 'npr', 'op:/': 'ncr', 'op:+': 'pol', 'op:-': 'rec'
  };
  var ALPHA_MAP = { lp: 'A', rp: 'B', neg: 'C', dms: 'D', hyp: 'E', cos: 'F', sd: 'X', eng: 'Y', mplus: 'M' };

  function buildSci() {
    var html = '<div class="top-grid">';
    SCI_TOP.forEach(function (k) {
      if (k[3] === 'pad') { html += '<div class="pad"><div class="pad-in" id="dpad"></div></div>'; return; }
      html += '<button class="k ' + k[4] + '" data-a="' + k[3] + '">' +
        (k[1] ? '<span class="sh">' + k[1] + '</span>' : '') +
        '<span class="lb">' + k[0] + '</span></button>';
    });
    html += '</div><div class="fn-grid">';
    SCI_FN.forEach(function (k) {
      html += '<button class="k ' + k[4] + '" data-a="' + k[3] + '">' +
        (k[1] ? '<span class="sh">' + k[1] + '</span>' : '') +
        (k[2] ? '<span class="al">' + k[2] + '</span>' : '') +
        '<span class="lb">' + k[0] + '</span></button>';
    });
    html += '</div><div class="num-grid">';
    SCI_NUM.forEach(function (k) {
      html += '<button class="k ' + k[4] + '" data-a="' + k[3] + '">' +
        (k[1] ? '<span class="sh">' + k[1] + '</span>' : '') +
        (k[2] ? '<span class="al">' + k[2] + '</span>' : '') +
        '<span class="lb">' + k[0] + '</span></button>';
    });
    html += '</div>';
    $('#sciKeys').innerHTML = html;
    $('#dpad').innerHTML =
      '<span></span><button data-d="up">▲</button><span></span>' +
      '<button data-d="left">◀</button><button data-d="ok" class="ok">OK</button><button data-d="right">▶</button>' +
      '<span></span><button data-d="down">▼</button><span></span>';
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

    var keys = document.querySelectorAll('#sciKeys .k');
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
    $('#sciKeys').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.d) { dpad(b.dataset.d); return; }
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
    var screen = $('.ios-screen');
    var sh = Math.max(78, Math.round(h * 0.26));
    screen.style.height = sh + 'px';
    var avail = h - sh - 6;
    var key = Math.floor(Math.min((w - 12 - 27) / 4, (avail - 36) / 5));
    key = Math.max(40, key);
    var box = $('#iosKeys');
    box.style.gap = Math.round(key * 0.13) + 'px';
    box.style.width = (key * 4 + Math.round(key * 0.13) * 3) + 'px';
    var ks = box.querySelectorAll('.ik');
    for (var i = 0; i < ks.length; i++) {
      ks[i].style.width = key + 'px';
      ks[i].style.height = key + 'px';
      ks[i].style.fontSize = Math.round(key * 0.38) + 'px';
    }
    var z = box.querySelector('.ik.zero');
    if (z) { z.style.width = (key * 2 + Math.round(key * 0.13)) + 'px'; z.style.paddingLeft = Math.round(key * 0.28) + 'px'; }
  }

  /* ---------------- boot ---------------- */
  loadHistory();
  buildIOS();
  buildSci();
  bind();
  renderHistory();
  render();
  window.addEventListener('resize', function () { fitIOS(); });
  window.addEventListener('orientationchange', function () { setTimeout(fitIOS, 120); });
  setTimeout(fitIOS, 30);
  setTimeout(fitIOS, 400);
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
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
  if (window.CalcModes && CalcModes.init) CalcModes.init(api);
  window.CalcApp = api;
})();
