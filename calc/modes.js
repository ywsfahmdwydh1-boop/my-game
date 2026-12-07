/* modes.js — Casio-style modes: COMP CMPLX STAT BASE MATRIX VECTOR EQN TABLE RATIO + CONST/CONV */
(function () {
  'use strict';
  var E = window.CalcEngine;
  var api = null, flow = null, menuState = null;
  var MX = { A: null, B: null, C: null }, VC = { A: null, B: null };

  function f(x) { return E.formatReal(E.clean(x)); }
  function panel(html) { api.openPanel(html); }
  function rows(list) {
    var h = '';
    for (var i = 0; i < list.length; i++) {
      h += '<div class="mp-row"><b>' + list[i][0] + '</b><span>' + list[i][1] + '</span></div>';
    }
    return h;
  }
  function btns(list) {
    var h = '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px">';
    for (var i = 0; i < list.length; i++) {
      h += '<button data-act="' + list[i][1] + '" style="flex:1 1 44%;min-width:44%;padding:6px 4px;border-radius:6px;border:1px solid rgba(30,45,25,.28);background:rgba(255,255,255,.45);font:800 10px system-ui;color:#1b2418">' + list[i][0] + '</button>';
    }
    return h + '</div>';
  }

  /* ---------------- constants & conversions ---------------- */
  var CONST = [
    ['c', 'سرعة الضوء', 299792458],
    ['g', 'عجلة الجاذبية', 9.80665],
    ['G', 'ثابت الجذب العام', 6.6743e-11],
    ['h', 'ثابت بلانك', 6.62607015e-34],
    ['e', 'شحنة الإلكترون', 1.602176634e-19],
    ['mₑ', 'كتلة الإلكترون', 9.1093837015e-31],
    ['mₚ', 'كتلة البروتون', 1.67262192369e-27],
    ['mₙ', 'كتلة النيوترون', 1.67492749804e-27],
    ['NA', 'عدد أفوجادرو', 6.02214076e23],
    ['R', 'ثابت الغازات', 8.314462618],
    ['k', 'ثابت بولتزمان', 1.380649e-23],
    ['F', 'ثابت فاراداي', 96485.33212],
    ['ε₀', 'سماحية الفراغ', 8.8541878128e-12],
    ['μ₀', 'نفاذية الفراغ', 1.25663706212e-6],
    ['σ', 'ثابت شتيفان', 5.670374419e-8],
    ['a₀', 'نصف قطر بور', 5.29177210903e-11],
    ['R∞', 'ثابت ريدبرج', 10973731.56816],
    ['μB', 'مغناطيسية بور', 9.2740100783e-24],
    ['α', 'ثابت البنية الدقيقة', 7.2973525693e-3],
    ['u', 'وحدة الكتلة الذرية', 1.6605390666e-27],
    ['atm', 'ضغط جوي', 101325],
    ['Vm', 'الحجم المولي', 22.41396954e-3],
    ['g0', 'معامل الجاذبية القياسي', 9.80665],
    ['re', 'نصف قطر الإلكترون', 2.8179403262e-15]
  ];
  var CONV = [
    ['بوصة ← سم', 2.54], ['قدم ← متر', 0.3048], ['ياردة ← متر', 0.9144],
    ['ميل ← كم', 1.609344], ['ميل بحري ← متر', 1852], ['فدان ← م²', 4046.8564224],
    ['جالون أمريكي ← لتر', 3.785411784], ['جالون إنجليزي ← لتر', 4.54609],
    ['باوند ← كجم', 0.45359237], ['أونصة ← جرام', 28.349523125],
    ['ضغط جوي ← باسكال', 101325], ['ملم زئبق ← باسكال', 133.322387415],
    ['حصان ← وات', 745.6998715822702], ['كجم/سم² ← باسكال', 98066.5],
    ['سعر ← جول', 4.184], ['كيلو سعر ← كيلو جول', 4.184],
    ['باوند قوة ← نيوتن', 4.4482216152605], ['كجم قوة ← نيوتن', 9.80665],
    ['بار ← باسكال', 100000], ['ميل/ساعة ← كم/ساعة', 1.609344],
    ['عقدة ← م/ث', 0.5144444444], ['وحدة فلكية ← كم', 149597870.7],
    ['سنة ضوئية ← كم', 9.4607304725808e12], ['كيلوواط ساعة ← جول', 3.6e6]
  ];

  /* ---------------- flow engine ---------------- */
  function startFlow(spec) { flow = { spec: spec, i: 0, v: {}, res: null }; step(); }
  function step() {
    if (!flow) return;
    if (flow.res) return;
    var s = flow.spec, st = s.steps[flow.i];
    panel('<div class="mp-t">' + s.title + ' · ' + (flow.i + 1) + '/' + s.steps.length + '</div>' +
      '<div class="mp-line">' + st.label + '</div>' +
      '<div class="mp-hint">' + (st.hint || 'اكتب القيمة ودوس =') + '</div>');
    api.S.sci.expr = ''; api.S.sci.pos = 0; api.S.sci.done = false;
    api.render();
  }
  function showResult(title, list, note) {
    if (!flow) flow = { spec: { steps: [] }, i: 0, v: {}, res: false };
    flow.res = true;
    panel('<div class="mp-t">' + title + '</div>' + rows(list) +
      (note ? '<div class="mp-hint">' + note + '</div>' : '') +
      '<div class="mp-hint">AC للرجوع للآلة</div>');
    api.render();
  }
  function handleEquals() {
    if (!flow) return false;
    if (flow.stat) { if (flow.res) { endFlow(); return true; } statAdd(); return true; }
    if (flow.base) {
      if (flow.res) { endFlow(); return true; }
      if (!api.S.sci.expr.trim()) { endFlow(); return true; }
      flow.res = true; baseRun(flow.base); return true;
    }
    if (flow.res) { endFlow(); return true; }
    var txt = api.S.sci.expr.trim();
    var st0 = flow.spec.steps[flow.i];
    if (st0 && st0.raw) {
      if (!txt) { api.toast('اكتب التعبير الأول'); return true; }
      flow.v[st0.key] = txt; flow.i++;
      if (flow.i >= flow.spec.steps.length) { try { flow.spec.done(flow.v); } catch (e) { api.toast(e.message || 'خطأ'); endFlow(); } }
      else step();
      return true;
    }
    var r = api.evalExpr(txt);
    if (!r.ok) { api.toast('محتاج قيمة صحيحة'); return true; }
    var v = (typeof r.value === 'number') ? r.value : NaN;
    if (!isFinite(v)) { api.toast('محتاج قيمة صحيحة'); return true; }
    flow.v[flow.spec.steps[flow.i].key] = v;
    flow.i++;
    if (flow.i >= flow.spec.steps.length) {
      try { flow.spec.done(flow.v); } catch (e) { api.toast(e.message || 'خطأ'); endFlow(); }
    } else step();
    return true;
  }
  function endFlow() { flow = null; menu(); }

  /* ---------------- menus ---------------- */
  function menu() {
    menuState = 'root';
    var items = [
      ['1', 'COMP', 'حساب عادي', 'mode:COMP'],
      ['2', 'CMPLX', 'أعداد مركبة', 'mode:CMPLX'],
      ['3', 'STAT', 'إحصاء', 'mode:STAT'],
      ['4', 'BASE', 'أنظمة عد', 'mode:BASE'],
      ['5', 'MATRIX', 'مصفوفات', 'mode:MATRIX'],
      ['6', 'VECTOR', 'متجهات', 'mode:VECTOR'],
      ['7', 'EQN', 'معادلات', 'mode:EQN'],
      ['8', 'TABLE', 'جدول دالة', 'mode:TABLE'],
      ['9', 'RATIO', 'تناسب', 'mode:RATIO']
    ];
    var h = '<div class="mp-t">MODE</div>';
    for (var i = 0; i < items.length; i++) {
      h += '<div class="mp-row" data-act="' + items[i][3] + '" style="cursor:pointer;padding:1.5px 0">' +
        '<b>' + items[i][0] + ' ' + items[i][1] + '</b><span>' + items[i][2] + '</span></div>';
    }
    h += '<div class="mp-hint">دوس على الوضع اللي عايزه</div>';
    panel(h);
  }

  function open(id) {
    if (id === 'COMP' || id === 'CMPLX') {
      api.S.mode = id; api.closePanel(); api.toast(id === 'COMP' ? 'الوضع: COMP' : 'الوضع: CMPLX — استخدم i');
      api.render(); return;
    }
    if (id === 'CONST') return listConst();
    if (id === 'CONV') return listConv();
    if (id === 'STAT') return statMenu();
    if (id === 'BASE') return baseMenu();
    if (id === 'MATRIX') return matrixMenu();
    if (id === 'VECTOR') return vectorMenu();
    if (id === 'EQN') return eqnMenu();
    if (id === 'TABLE') return tableFlow();
    if (id === 'RATIO') return ratioFlow();
  }

  /* ---------------- CONST / CONV ---------------- */
  function listConst() {
    var h = '<div class="mp-t">CONST</div>';
    for (var i = 0; i < CONST.length; i++) {
      h += '<div class="mp-row" data-act="const:' + i + '" style="cursor:pointer;padding:1px 0">' +
        '<b>' + (i + 1) + ' ' + CONST[i][0] + '</b><span>' + CONST[i][1] + '</span></div>';
    }
    h += '<div class="mp-hint">دوس على الثابت يتحط في الآلة</div>';
    panel(h);
  }
  function listConv() {
    var h = '<div class="mp-t">CONV</div>';
    for (var i = 0; i < CONV.length; i++) {
      h += '<div class="mp-row" data-act="conv:' + i + '" style="cursor:pointer;padding:1px 0">' +
        '<b>' + (i + 1) + '</b><span>' + CONV[i][0] + '</span></div>';
    }
    h += '<div class="mp-hint">دوس على التحويل يتحسب على النتيجة الحالية</div>';
    panel(h);
  }

  /* ---------------- STAT ---------------- */
  var stat = { mode: '1VAR', data: [] };
  function statMenu() {
    panel('<div class="mp-t">STAT</div>' + btns([['1 متغير', 'stat:1VAR'], ['2 متغيران', 'stat:2VAR'], ['عرض النتائج', 'stat:RES']]) +
      '<div class="mp-hint">بعد كده: اكتب القيمة ودوس = لكل قيمة</div>');
  }
  function statStart(kind) {
    stat.mode = kind; stat.data = []; api.S.mode = 'STAT';
    panel('<div class="mp-t">STAT · ' + kind + '</div><div class="mp-line">أدخل القيم</div>' +
      '<div class="mp-hint">كل قيمة وبعدها =. ودوس = على خانة فاضية للنتائج.</div>');
    api.S.sci.expr = ''; api.S.sci.pos = 0; api.render();
    flow = { stat: true, res: false };
  }
  function statAdd() {
    var txt = api.S.sci.expr.trim();
    if (!txt) { statResult(); return; }
    var r = api.evalExpr(txt);
    if (!r.ok) { api.toast('قيمة غير صحيحة'); return; }
    stat.data.push(r.value);
    api.S.sci.expr = ''; api.S.sci.pos = 0; api.render();
    panel('<div class="mp-t">STAT · ' + stat.mode + '</div><div class="mp-line">العدد: ' + stat.data.length + '</div>' +
      '<div class="mp-hint">آخر قيمة: ' + f(r.value) + '</div>');
  }
  function statResult() {
    var d = stat.data;
    if (d.length < 2) { api.toast('محتاج قيمتين على الأقل'); return; }
    var out = [];
    if (stat.mode === '1VAR') {
      var n = d.length, s = 0, s2 = 0;
      for (var i = 0; i < n; i++) { s += d[i]; s2 += d[i] * d[i]; }
      var mean = s / n, varP = s2 / n - mean * mean, varS = n > 1 ? (s2 - n * mean * mean) / (n - 1) : 0;
      out = [['n', String(n)], ['Σx', f(s)], ['Σx²', f(s2)], ['x̄', f(mean)],
        ['σx', f(Math.sqrt(Math.max(0, varP)))], ['sx', f(Math.sqrt(Math.max(0, varS)))]];
    } else {
      if (d.length % 2) { api.toast('لازم أزواج (x بعدها y)'); return; }
      var m = d.length / 2, sx = 0, sy = 0, sxy = 0, sx2 = 0, sy2 = 0;
      for (var k = 0; k < m; k++) {
        var X = d[2 * k], Y = d[2 * k + 1];
        sx += X; sy += Y; sxy += X * Y; sx2 += X * X; sy2 += Y * Y;
      }
      var den = m * sx2 - sx * sx;
      var a = den ? (m * sxy - sx * sy) / den : NaN;
      var b = (sy - a * sx) / m;
      var r = den ? (m * sxy - sx * sy) / Math.sqrt((m * sx2 - sx * sx) * (m * sy2 - sy * sy)) : NaN;
      out = [['n', String(m)], ['Σx', f(sx)], ['Σy', f(sy)], ['Σxy', f(sxy)],
        ['a (ميل)', f(a)], ['b', f(b)], ['r', f(r)]];
    }
    flow = { stat: true, res: true };
    panel('<div class="mp-t">نتائج STAT</div>' + rows(out) + '<div class="mp-hint">AC للرجوع</div>');
  }

  /* ---------------- BASE ---------------- */
  function baseMenu() {
    panel('<div class="mp-t">BASE</div>' + btns([['DEC', 'base:DEC'], ['HEX', 'base:HEX'], ['OCT', 'base:OCT'], ['BIN', 'base:BIN']]) +
      '<div class="mp-hint">اختار النظام، وبعدها اكتب الرقم ودوس =</div>');
  }
  function basePick(b) {
    flow = { base: b, res: false };
    panel('<div class="mp-t">BASE · ' + b + '</div><div class="mp-line">اكتب الرقم</div>' +
      '<div class="mp-hint">اكتب الرقم (بالنظام العشري) ودوس =</div>');
    api.S.sci.expr = ''; api.S.sci.pos = 0; api.render();
  }
  function baseRun(b) {
    var txt = api.S.sci.expr.trim();
    var r = api.evalExpr(txt);
    if (!r.ok) { api.toast('رقم غير صالح'); return; }
    var v = Math.round(r.value);
    var neg = v < 0; v = Math.abs(v);
    var out = [
      ['DEC', (neg ? '-' : '') + String(v)],
      ['HEX', (neg ? '-' : '') + v.toString(16).toUpperCase()],
      ['OCT', (neg ? '-' : '') + v.toString(8)],
      ['BIN', (neg ? '-' : '') + v.toString(2)]
    ];
    panel('<div class="mp-t">BASE · ' + b + '</div>' + rows(out) + '<div class="mp-hint">اكتب رقم تاني ودوس =</div>');
  }

  /* ---------------- MATRIX ---------------- */
  function matrixMenu() {
    var list = [];
    ['A', 'B'].forEach(function (k) {
      list.push(['تعريف Mat' + k, 'mx:def' + k]);
    });
    list.push(['A+B', 'mx:add'], ['A×B', 'mx:mul'], ['A−B', 'mx:sub']);
    list.push(['det A', 'mx:detA'], ['inv A', 'mx:invA'], ['det B', 'mx:detB'], ['inv B', 'mx:invB']);
    list.push(['عرض A', 'mx:showA'], ['عرض B', 'mx:showB']);
    panel('<div class="mp-t">MATRIX</div>' + btns(list) +
      '<div class="mp-hint">' + mxInfo() + '</div>');
  }
  function mxInfo() {
    function d(k) { return MX[k] ? ('Mat' + k + ' ' + MX[k].m + '×' + MX[k].n) : ('Mat' + k + ' فاضي'); }
    return d('A') + ' · ' + d('B');
  }
  function defMatrix2(k) {
    api.S.mode = 'MATRIX';
    startFlow({
      title: 'MATRIX · Mat' + k,
      steps: [{ key: 'm', label: 'صفوف Mat' + k + ' (1-4)' }, { key: 'n', label: 'أعمدة Mat' + k + ' (1-4)' }],
      done: function (v) {
        var m = Math.round(v.m), n = Math.round(v.n);
        if (m < 1 || n < 1 || m > 4 || n > 4) { api.toast('من 1 لـ4'); endFlow(); return; }
        var steps = [];
        for (var i = 1; i <= m; i++) for (var j = 1; j <= n; j++) steps.push({ key: i + '_' + j, label: 'Mat' + k + i + j });
        startFlow({
          title: 'MATRIX · Mat' + k + ' (' + m + 'x' + n + ')',
          steps: steps,
          done: function (vv) {
            var d = [];
            for (var r = 1; r <= m; r++) { var row = []; for (var c = 1; c <= n; c++) row.push(vv[r + '_' + c]); d.push(row); }
            MX[k] = { m: m, n: n, d: d };
            showResult('Mat' + k + ' اتحفظت', [['الأبعاد', m + 'x' + n], ['العناصر', matText(MX[k])]], 'AC للرجوع');
          }
        });
      }
    });
  }
  function matMul(A, B) {
    if (A.n !== B.m) throw new Error('الأبعاد مش متوافقة');
    var out = [];
    for (var i = 0; i < A.m; i++) {
      var row = [];
      for (var j = 0; j < B.n; j++) {
        var s = 0;
        for (var k = 0; k < A.n; k++) s += A.d[i][k] * B.d[k][j];
        row.push(s);
      }
      out.push(row);
    }
    return { m: A.m, n: B.n, d: out };
  }
  function matAdd(A, B, sign) {
    if (A.m !== B.m || A.n !== B.n) throw new Error('الأبعاد مش متطابقة');
    var d = A.d.map(function (row, i) { return row.map(function (x, j) { return x + sign * B.d[i][j]; }); });
    return { m: A.m, n: A.n, d: d };
  }
  function matDet(A) {
    if (A.m !== A.n) throw new Error('لازم مربعة');
    var n = A.m, M = A.d.map(function (r) { return r.slice(); }), det = 1;
    for (var i = 0; i < n; i++) {
      var p = i;
      for (var r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-14) return 0;
      if (p !== i) { var t = M[p]; M[p] = M[i]; M[i] = t; det = -det; }
      det *= M[i][i];
      for (var r2 = i + 1; r2 < n; r2++) {
        var fac = M[r2][i] / M[i][i];
        for (var c = i; c < n; c++) M[r2][c] -= fac * M[i][c];
      }
    }
    return det;
  }
  function matInv(A) {
    if (A.m !== A.n) throw new Error('لازم مربعة');
    var n = A.m, M = A.d.map(function (r, i) {
      var row = r.slice();
      for (var j = 0; j < n; j++) row.push(i === j ? 1 : 0);
      return row;
    });
    for (var i = 0; i < n; i++) {
      var p = i;
      for (var r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-14) throw new Error('المصفوفة ليس لها معكوس');
      var t = M[p]; M[p] = M[i]; M[i] = t;
      var pv = M[i][i];
      for (var c = 0; c < 2 * n; c++) M[i][c] /= pv;
      for (var r2 = 0; r2 < n; r2++) {
        if (r2 === i) continue;
        var fac = M[r2][i];
        for (var c2 = 0; c2 < 2 * n; c2++) M[r2][c2] -= fac * M[i][c2];
      }
    }
    return { m: n, n: n, d: M.map(function (row) { return row.slice(n); }) };
  }
  function matText(A) {
    return A.d.map(function (r) { return r.map(f).join('  '); }).join('\n');
  }
  function matRun(op) {
    try {
      if (op === 'defA') return defMatrix2('A');
      if (op === 'defB') return defMatrix2('B');
      var needB = ['add', 'sub', 'mul'];
      if (!MX.A) { api.toast('عرّف MatA الأول'); return; }
      if (needB.indexOf(op) >= 0 && !MX.B) { api.toast('عرّف MatB الأول'); return; }
      if (op === 'add') return showResult('A+B', [['الناتج', matText(matAdd(MX.A, MX.B, 1))]]);
      if (op === 'sub') return showResult('A−B', [['الناتج', matText(matAdd(MX.A, MX.B, -1))]]);
      if (op === 'mul') return showResult('A×B', [['الناتج', matText(matMul(MX.A, MX.B))]]);
      if (op === 'detA') return showResult('det A', [['القيمة', f(matDet(MX.A))]]);
      if (op === 'detB') return showResult('det B', [['القيمة', f(matDet(MX.B))]]);
      if (op === 'invA') return showResult('MatA⁻¹', [['الناتج', matText(matInv(MX.A))]]);
      if (op === 'invB') return showResult('MatB⁻¹', [['الناتج', matText(matInv(MX.B))]]);
      if (op === 'showA') return showResult('MatA', [['العناصر', matText(MX.A)]]);
      if (op === 'showB') return showResult('MatB', [['العناصر', matText(MX.B)]]);
    } catch (e) { api.toast(e.message || 'خطأ'); }
  }

  /* ---------------- VECTOR ---------------- */
  function vectorMenu() {
    panel('<div class="mp-t">VECTOR</div>' + btns([
      ['تعريف VctA', 'vc:defA'], ['تعريف VctB', 'vc:defB'],
      ['A·B', 'vc:dot'], ['A×B', 'vc:cross'], ['|A|', 'vc:absA'], ['الزاوية', 'vc:ang']
    ]) + '<div class="mp-hint">' + vcInfo() + '</div>');
  }
  function vcInfo() {
    function d(k) { return VC[k] ? ('Vct' + k + ' (' + VC[k].length + 'D)') : ('Vct' + k + ' فاضي'); }
    return d('A') + ' · ' + d('B');
  }
  function defVector(k) {
    startFlow({
      title: 'VECTOR · Vct' + k,
      steps: [{ key: 'dim', label: 'الأبعاد: 2 أو 3' }],
      done: function (v) {
        var dim = Math.round(v.dim);
        if (dim !== 2 && dim !== 3) { api.toast('2 أو 3 بس'); endFlow(); return; }
        var steps = [];
        for (var i = 1; i <= dim; i++) steps.push({ key: 'v' + i, label: 'Vct' + k + i });
        startFlow({
          title: 'VECTOR · Vct' + k,
          steps: steps,
          done: function (vv) {
            var arr = [];
            for (var i = 1; i <= dim; i++) arr.push(vv['v' + i]);
            VC[k] = arr;
            showResult('Vct' + k + ' اتحفظ', [['المتجه', arr.map(f).join('  ')]], 'AC للرجوع');
          }
        });
      }
    });
  }
  function vecRun(op) {
    try {
      if (op === 'defA') return defVector('A');
      if (op === 'defB') return defVector('B');
      var A = VC.A, B = VC.B;
      if (op === 'absA') { if (!A) throw new Error('عرّف VctA'); return showResult('|A|', [['الطول', f(Math.hypot.apply(null, A))]]); }
      if (!A || !B) throw new Error('عرّف VctA وVctB الأول');
      if (A.length !== B.length) throw new Error('نفس الأبعاد مطلوب');
      if (op === 'dot') {
        var s = 0; for (var i = 0; i < A.length; i++) s += A[i] * B[i];
        return showResult('A·B', [['الناتج', f(s)]]);
      }
      if (op === 'cross') {
        if (A.length !== 3) throw new Error('الضرب الاتجاهي لـ3 أبعاد');
        var c = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
        return showResult('A×B', [['الناتج', c.map(f).join('  ')]]);
      }
      if (op === 'ang') {
        var d = 0, na = 0, nb = 0;
        for (var j = 0; j < A.length; j++) { d += A[j] * B[j]; na += A[j] * A[j]; nb += B[j] * B[j]; }
        var ang = Math.acos(Math.max(-1, Math.min(1, d / Math.sqrt(na * nb)))) * 180 / Math.PI;
        return showResult('الزاوية', [['بين A و B', f(ang) + '°']]);
      }
    } catch (e) { api.toast(e.message || 'خطأ'); }
  }

  /* ---------------- EQN ---------------- */
  function eqnMenu() {
    panel('<div class="mp-t">EQN</div>' + btns([
      ['مجهولان', 'eq:2'], ['3 مجاهيل', 'eq:3'], ['تربيعية', 'eq:q'], ['تكعيبية', 'eq:c']
    ]) + '<div class="mp-hint">اكتب المعاملات ودوس = لكل واحد</div>');
  }
  function eqnRun(kind) {
    if (kind === '2' || kind === '3') {
      var n = kind === '2' ? 2 : 3, steps = [];
      for (var i = 1; i <= n; i++) for (var j = 1; j <= n; j++) steps.push({ key: 'a' + i + j, label: 'a' + i + j });
      for (var i2 = 1; i2 <= n; i2++) steps.push({ key: 'b' + i2, label: 'b' + i2 });
      startFlow({
        title: 'EQN · ' + n + ' مجاهيل', steps: steps,
        done: function (v) {
          var A = [], B = [];
          for (var r = 1; r <= n; r++) {
            var row = [];
            for (var c = 1; c <= n; c++) row.push(v['a' + r + c]);
            A.push(row); B.push(v['b' + r]);
          }
          var x = gauss(A, B);
          var names = n === 2 ? ['x', 'y'] : ['x', 'y', 'z'];
          showResult('الحل', x.map(function (val, i) { return [names[i], f(val)]; }));
        }
      });
      return;
    }
    var deg = kind === 'q' ? 2 : 3;
    var st = [];
    for (var k = deg; k >= 0; k--) st.push({ key: 'c' + k, label: (k === deg ? 'a' : (k === 2 ? 'b' : (k === 1 ? 'c' : 'd'))) + ' (معامل x^' + k + ')' });
    startFlow({
      title: 'EQN · درجة ' + deg, steps: st,
      done: function (v) {
        var co = [];
        for (var k = deg; k >= 0; k--) co.push(v['c' + k]);
        var roots = polyRoots(co);
        showResult('الجذور', roots.map(function (r, i) {
          var txt = (typeof r === 'number') ? f(r) : E.format(r, { algebra: E.Complex });
          return ['x' + (i + 1), txt];
        }));
      }
    });
  }
  function gauss(A, B) {
    var n = A.length, M = A.map(function (r, i) { return r.concat([B[i]]); });
    for (var i = 0; i < n; i++) {
      var p = i;
      for (var r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-14) throw new Error('مفيش حل وحيد');
      var t = M[p]; M[p] = M[i]; M[i] = t;
      for (var r2 = 0; r2 < n; r2++) {
        if (r2 === i) continue;
        var fac = M[r2][i] / M[i][i];
        for (var c = i; c <= n; c++) M[r2][c] -= fac * M[i][c];
      }
    }
    return M.map(function (row, i) { return row[n] / row[i]; });
  }
  function polyRoots(co) {
    var C = E.Complex;
    function cx(re, im) { return { re: re, im: im || 0 }; }
    // normalize
    var a = co.slice();
    while (a.length > 1 && Math.abs(a[0]) < 1e-14) a.shift();
    if (a.length === 3) {
      var A = a[0], B = a[1], Cc = a[2];
      var D = B * B - 4 * A * Cc;
      if (D >= 0) {
        var sq = Math.sqrt(D);
        return [E.clean((-B + sq) / (2 * A)), E.clean((-B - sq) / (2 * A))];
      }
      var im = Math.sqrt(-D) / (2 * A);
      return [cx(E.clean(-B / (2 * A)), E.clean(im)), cx(E.clean(-B / (2 * A)), E.clean(-im))];
    }
    if (a.length === 4) {
      // depressed cubic via trigonometric/Cardano
      var b = a[1] / a[0], c = a[2] / a[0], d = a[3] / a[0];
      var p = c - b * b / 3, q = 2 * b * b * b / 27 - b * c / 3 + d;
      var disc = q * q / 4 + p * p * p / 27;
      var roots = [];
      if (disc > 0) {
        var u = Math.cbrt(-q / 2 + Math.sqrt(disc)), v = Math.cbrt(-q / 2 - Math.sqrt(disc));
        var real = u + v - b / 3;
        roots.push(E.clean(real));
        var re = -(u + v) / 2 - b / 3, im2 = (u - v) * Math.sqrt(3) / 2;
        roots.push(cx(E.clean(re), E.clean(im2)));
        roots.push(cx(E.clean(re), E.clean(-im2)));
      } else {
        var rr = Math.sqrt(-p * p * p / 27);
        var phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * rr))));
        for (var k = 0; k < 3; k++) {
          roots.push(E.clean(2 * Math.cbrt(rr) * Math.cos((phi + 2 * Math.PI * k) / 3) - b / 3));
        }
      }
      return roots;
    }
    throw new Error('درجة غير مدعومة');
  }

  /* ---------------- TABLE ---------------- */
  function tableFlow() {
    startFlow({
      title: 'TABLE',
      steps: [
        { key: 'f', raw: true, label: 'f(x) — استخدم x', hint: 'مثال: x^2+1 ثم =' },
        { key: 'start', label: 'من (Start)' },
        { key: 'end', label: 'إلى (End)' },
        { key: 'step', label: 'الخطوة (Step)' }
      ],
      done: function (v) {
        var expr = v.f;
        if (!expr) throw new Error('اكتب الدالة الأول');
        var lines = [], x = v.start, guard = 0;
        if (v.step === 0) throw new Error('الخطوة مش صفر');
        while ((v.step > 0 ? x <= v.end + 1e-12 : x >= v.end - 1e-12) && guard++ < 60) {
          var r = api.evalExpr(expr, { angle: api.S.angle, ans: 0, vars: withX(x) });
          lines.push('x=' + f(x) + '   f=' + (r.ok ? r.text : '—'));
          x += v.step;
        }
        showResult('TABLE', [['الصفوف', String(lines.length)]],
          '<span class="mp-line">' + lines.join('\n') + '</span>');
      }
    });
  }
  function withX(x) {
    var v = {};
    for (var k in api.S.sci.vars) v[k] = api.S.sci.vars[k];
    v.X = x;
    return v;
  }

  /* ---------------- RATIO ---------------- */
  function ratioFlow() {
    startFlow({
      title: 'RATIO · a:b = c:x',
      steps: [{ key: 'a', label: 'a' }, { key: 'b', label: 'b' }, { key: 'c', label: 'c' }],
      done: function (v) {
        if (!v.a) throw new Error('a مش صفر');
        var x = v.b * v.c / v.a;
        showResult('RATIO', [['x', f(x)]], 'a:b = c:x  →  ' + f(v.a) + ':' + f(v.b) + ' = ' + f(v.c) + ':' + f(x));
      }
    });
  }

  /* ---------------- panel clicks ---------------- */
  function onPanelClick(e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act, parts = act.split(':'), k = parts[0], v = parts[1];
    if (k === 'mode') return open(v);
    if (k === 'const') { api.sciInsert(E.formatReal(CONST[+v][2])); api.closePanel(); api.render(); return; }
    if (k === 'conv') {
      var last = api.S.sci.lastVal;
      var base = (typeof last === 'number') ? last : null;
      if (base === null) { api.toast('احسب قيمة الأول'); return; }
      var out = base * CONV[+v][1];
      api.closePanel();
      api.toast(CONV[+v][0] + ': ' + f(out));
      return;
    }
    if (k === 'stat') {
      if (v === 'RES') return statResult();
      return statStart(v);
    }
    if (k === 'base') { api.S.mode = 'BASE'; return basePick(v); }
    if (k === 'mx') return matRun(v);
    if (k === 'vc') return vecRun(v);
    if (k === 'eq') return eqnRun(v);
  }

  window.CalcModes = {
    init: function (a) {
      api = a;
      var p = document.getElementById('modePanel');
      if (p) p.addEventListener('click', onPanelClick);

    },
    menu: function (a) { api = a || api; menu(); },
    open: function (id, a) { api = a || api; open(id); },
    handleEquals: handleEquals,
    reset: function () { flow = null; }
  };
})();
