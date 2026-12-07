/* engine.js — expression engine for the calculator (real + complex algebra)
   Works in the browser (window.CalcEngine) and in node (module.exports). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CalcEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PI = Math.PI, E = Math.E;

  /* ======================= real algebra ======================= */
  var Real = {
    name: 'real',
    from: function (x) { return x; },
    isReal: function () { return true; },
    re: function (a) { return a; },
    im: function () { return 0; },
    add: function (a, b) { return a + b; },
    sub: function (a, b) { return a - b; },
    mul: function (a, b) { return a * b; },
    div: function (a, b) { return a / b; },
    neg: function (a) { return -a; },
    pow: function (a, b) { return Math.pow(a, b); },
    abs: Math.abs, arg: function (a) { return a >= 0 ? 0 : PI; },
    conj: function (a) { return a; },
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
    ln: Math.log, exp: Math.exp, sqrt: Math.sqrt, cbrt: Math.cbrt,
    isZero: function (a) { return a === 0; },
    finite: function (a) { return isFinite(a); }
  };

  /* ======================= complex algebra ======================= */
  var C = {
    name: 'complex',
    from: function (x) { return { re: x, im: 0 }; },
    mk: function (re, im) { return { re: re, im: im || 0 }; },
    isReal: function (a) { return Math.abs(a.im) < 1e-13; },
    re: function (a) { return a.re; },
    im: function (a) { return a.im; },
    add: function (a, b) { return { re: a.re + b.re, im: a.im + b.im }; },
    sub: function (a, b) { return { re: a.re - b.re, im: a.im - b.im }; },
    mul: function (a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; },
    div: function (a, b) {
      var d = b.re * b.re + b.im * b.im;
      return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
    },
    neg: function (a) { return { re: -a.re, im: -a.im }; },
    abs: function (a) { return Math.hypot(a.re, a.im); },
    arg: function (a) { return Math.atan2(a.im, a.re); },
    conj: function (a) { return { re: a.re, im: -a.im }; },
    exp: function (a) { var e = Math.exp(a.re); return { re: e * Math.cos(a.im), im: e * Math.sin(a.im) }; },
    ln: function (a) { return { re: Math.log(Math.hypot(a.re, a.im)), im: Math.atan2(a.im, a.re) }; },
    pow: function (a, b) { return C.exp(C.mul(b, C.ln(a))); },
    sqrt: function (a) {
      var r = Math.hypot(a.re, a.im), s = Math.sqrt((r + a.re) / 2);
      var t = (a.im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a.re) / 2));
      return { re: s, im: t };
    },
    cbrt: function (a) { return C.pow(a, { re: 1 / 3, im: 0 }); },
    sin: function (a) { return { re: Math.sin(a.re) * Math.cosh(a.im), im: Math.cos(a.re) * Math.sinh(a.im) }; },
    cos: function (a) { return { re: Math.cos(a.re) * Math.cosh(a.im), im: -Math.sin(a.re) * Math.sinh(a.im) }; },
    tan: function (a) { return C.div(C.sin(a), C.cos(a)); },
    asin: function (a) {
      var iz = { re: -a.im, im: a.re };
      var z2 = C.mul(a, a);
      var s = C.sqrt({ re: 1 - z2.re, im: -z2.im });
      var l = C.ln(C.add(iz, s));
      return { re: l.im, im: -l.re };
    },
    acos: function (a) { var s = C.asin(a); return { re: PI / 2 - s.re, im: -s.im }; },
    atan: function (a) {
      var i = { re: 0, im: 1 };
      var one = { re: 1, im: 0 };
      var num = C.sub(one, C.mul(i, a)), den = C.add(one, C.mul(i, a));
      var l = C.ln(C.div(num, den));
      return { re: -l.im / 2, im: l.re / 2 };
    },
    sinh: function (a) { var e1 = C.exp(a), e2 = C.exp(C.neg(a)); return { re: (e1.re - e2.re) / 2, im: (e1.im - e2.im) / 2 }; },
    cosh: function (a) { var e1 = C.exp(a), e2 = C.exp(C.neg(a)); return { re: (e1.re + e2.re) / 2, im: (e1.im + e2.im) / 2 }; },
    tanh: function (a) { return C.div(C.sinh(a), C.cosh(a)); },
    asinh: function (a) { return C.ln(C.add(a, C.sqrt(C.add(C.mul(a, a), { re: 1, im: 0 })))); },
    acosh: function (a) { return C.ln(C.add(a, C.mul(C.sqrt(C.add(a, { re: 1, im: 0 })), C.sqrt(C.sub(a, { re: 1, im: 0 }))))); },
    atanh: function (a) {
      var one = { re: 1, im: 0 };
      return C.mul({ re: 0.5, im: 0 }, C.ln(C.div(C.add(one, a), C.sub(one, a))));
    },
    isZero: function (a) { return Math.hypot(a.re, a.im) < 1e-14; },
    finite: function (a) { return isFinite(a.re) && isFinite(a.im); }
  };

  /* ======================= tokenizer ======================= */
  var SUP = { '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

  function dms(src) {
    // 12°30′15″ -> decimal degrees
    return src.replace(/(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*[′'])?\s*(?:(\d+(?:\.\d+)?)\s*[″"])?/g,
      function (m, d, mi, se) {
        var v = parseFloat(d) + (mi ? parseFloat(mi) / 60 : 0) + (se ? parseFloat(se) / 3600 : 0);
        return String(v);
      });
  }

  function normalize(src) {
    return dms(String(src == null ? '' : src))
      .replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
      .replace(/·/g, '*')
      .replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt')
      .replace(/π/g, 'pi').replace(/⌟/g, '/');
  }

  function tokenize(src) {
    var s = normalize(src), i = 0, out = [];
    var post = { '!': '!', '%': '%', '²': 'sq', '³': 'cu', '⁻¹': 'inv', '\u00B2': 'sq' };
    while (i < s.length) {
      var ch = s[i];
      if (ch === ' ' || ch === '\t' || ch === '\n') { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        var m = /^(\d+(\.\d*)?|\.\d+)/.exec(s.slice(i));
        if (!m) throw new Error('رقم غير صحيح');
        out.push({ t: 'num', v: parseFloat(m[1]) });
        i += m[1].length;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        var id = /^[A-Za-z][A-Za-z0-9#]*/.exec(s.slice(i))[0];
        var low = id.toLowerCase();
        // longest function name match (sin, sinh, asin, asinh, ...)
        var names = ['asinh', 'acosh', 'atanh', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
          'sqrt', 'cbrt', 'ncr', 'npr', 'ranint', 'ran#', 'sin', 'cos', 'tan', 'log', 'ln',
          'exp', 'abs', 'arg', 'conj', 'pol', 'rec', 'ans', 'pi', 'and', 'or', 'xor', 'not', 'neg'];
        var found = null;
        for (var k = 0; k < names.length; k++) {
          if (low.slice(0, names[k].length) === names[k]) { found = names[k]; break; }
        }
        if (!found) {
          if (id.length === 1) { out.push({ t: 'ident', v: id }); i += 1; continue; }
          throw new Error('رمز غير معروف: ' + id);
        }
        // 'e' handled as ident single char; names starting with e only 'exp'
        out.push({ t: 'ident', v: found });
        i += found.length;
        continue;
      }
      if (ch === 'e' || ch === 'E') { out.push({ t: 'ident', v: 'e' }); i++; continue; }
      if (s.slice(i, i + 2) === '⁻¹') { out.push({ t: 'post', v: 'inv' }); i += 2; continue; }
      if (post[ch]) { out.push({ t: 'post', v: post[ch] }); i++; continue; }
      if ('+-*/^'.indexOf(ch) >= 0) { out.push({ t: 'op', v: ch }); i++; continue; }
      if (ch === ',') { out.push({ t: 'comma' }); i++; continue; }
      if (ch === '(') { out.push({ t: 'lp' }); i++; continue; }
      if (ch === ')') { out.push({ t: 'rp' }); i++; continue; }
      throw new Error('رمز غير معروف: ' + ch);
    }
    return out;
  }

  /* ======================= functions ======================= */
  function factorial(n) {
    if (n < 0 || Math.abs(n - Math.round(n)) > 1e-9) throw new Error('n! لازم عدد صحيح موجب');
    n = Math.round(n);
    if (n > 170) return Infinity;
    var r = 1;
    for (var i = 2; i <= n; i++) r *= i;
    return r;
  }

  function num(a, alg) {
    if (!alg.isReal(a)) throw new Error('محتاج عدد حقيقي');
    return alg.re(a);
  }

  function makeFuncs(alg, ctx) {
    var toRad = function (x) { return ctx.angle === 'DEG' ? alg.mul(x, alg.from(PI / 180)) : x; };
    var fromRad = function (x) { return ctx.angle === 'DEG' ? alg.mul(x, alg.from(180 / PI)) : x; };
    var F = {
      sin: function (a) { return alg.sin(toRad(a)); },
      cos: function (a) { return alg.cos(toRad(a)); },
      tan: function (a) { return alg.tan(toRad(a)); },
      asin: function (a) { return fromRad(alg.asin(a)); },
      acos: function (a) { return fromRad(alg.acos(a)); },
      atan: function (a) { return fromRad(alg.atan(a)); },
      sinh: alg.sinh, cosh: alg.cosh, tanh: alg.tanh,
      asinh: alg.asinh, acosh: alg.acosh, atanh: alg.atanh,
      ln: alg.ln,
      log: function (a) { return alg.div(alg.ln(a), alg.from(Math.LN10)); },
      exp: alg.exp,
      sqrt: alg.sqrt, cbrt: alg.cbrt,
      abs: alg.abs, arg: alg.arg, conj: alg.conj,
      npr: function (a, b) {
        var n = num(a, alg), r = num(b, alg);
        if (r > n || r < 0) throw new Error('nPr غير صالح');
        var v = 1;
        for (var i = 0; i < r; i++) v *= (n - i);
        return v;
      },
      ncr: function (a, b) {
        var n = num(a, alg), r = num(b, alg);
        if (r > n || r < 0) throw new Error('nCr غير صالح');
        r = Math.min(r, n - r);
        var v = 1;
        for (var i = 1; i <= r; i++) v = v * (n - r + i) / i;
        return Math.round(v);
      },
      pol: function (x, y) {
        var X = num(x, alg), Y = num(y, alg);
        return { r: Math.hypot(X, Y), th: ctx.angle === 'DEG' ? Math.atan2(Y, X) * 180 / PI : Math.atan2(Y, X) };
      },
      rec: function (r, th) {
        var R = num(r, alg), T = num(th, alg);
        var rad = ctx.angle === 'DEG' ? T * PI / 180 : T;
        return { x: R * Math.cos(rad), y: R * Math.sin(rad) };
      },
      'ran#': function () { return alg.from(Math.random()); },
      ranint: function (a, b) {
        var lo = num(a, alg), hi = num(b, alg);
        return alg.from(Math.floor(Math.random() * (hi - lo + 1)) + lo);
      },
      not: function (a) { return alg.from(~num(a, alg) | 0); },
      neg: function (a) { return alg.from(~num(a, alg) | 0); },
      and: function (a, b) { return alg.from(num(a, alg) & num(b, alg)); },
      or: function (a, b) { return alg.from(num(a, alg) | num(b, alg)); },
      xor: function (a, b) { return alg.from(num(a, alg) ^ num(b, alg)); }
    };
    F['√'] = F.sqrt; F['∛'] = F.cbrt; F['Ran#'] = F['ran#'];
    return F;
  }

  /* ======================= parser ======================= */
  function parse(tokens, alg, ctx) {
    var i = 0, F = makeFuncs(alg, ctx);

    function peek() { return tokens[i]; }
    function isOp(v) { var t = tokens[i]; return t && t.t === 'op' && t.v === v; }

    function startsValue(t) {
      return t && (t.t === 'num' || t.t === 'ident' || t.t === 'lp');
    }

    function expr() {
      var left = term();
      for (;;) {
        var t = peek();
        if (t && t.t === 'op' && (t.v === '+' || t.v === '-')) {
          i++;
          var right = term();
          var rv = right.pct ? alg.mul(left.v, right.v) : right.v;
          left = { v: t.v === '+' ? alg.add(left.v, rv) : alg.sub(left.v, rv), pct: false };
        } else break;
      }
      return left;
    }

    function term() {
      var left = unary();
      for (;;) {
        var t = peek();
        if (t && t.t === 'op' && (t.v === '*' || t.v === '/')) {
          i++;
          var right = unary();
          left = { v: t.v === '*' ? alg.mul(left.v, right.v) : alg.div(left.v, right.v), pct: false };
        } else if (startsValue(t)) {              // implicit multiplication: 2π, 3(4+1)
          var r2 = unary();
          left = { v: alg.mul(left.v, r2.v), pct: false };
        } else break;
      }
      return left;
    }

    function unary() {
      var t = peek();
      if (t && t.t === 'op' && (t.v === '-' || t.v === '+')) {
        i++;
        var u = unary();
        return { v: t.v === '-' ? alg.neg(u.v) : u.v, pct: u.pct };
      }
      return power();
    }

    function power() {
      var base = postfix();
      if (isOp('^')) {
        i++;
        var ex = unary();
        return { v: alg.pow(base.v, ex.v), pct: false };
      }
      return base;
    }

    function postfix() {
      var node = primary();
      for (;;) {
        var t = peek();
        if (!t || t.t !== 'post') break;
        i++;
        if (t.v === '!') node = { v: alg.from(factorial(num(node.v, alg))), pct: false };
        else if (t.v === '%') node = { v: alg.div(node.v, alg.from(100)), pct: true };
        else if (t.v === 'sq') node = { v: alg.mul(node.v, node.v), pct: false };
        else if (t.v === 'cu') node = { v: alg.mul(alg.mul(node.v, node.v), node.v), pct: false };
        else if (t.v === 'inv') node = { v: alg.div(alg.from(1), node.v), pct: false };
      }
      return node;
    }

    function primary() {
      var t = peek();
      if (!t) throw new Error('التعبير ناقص');
      if (t.t === 'num') { i++; return { v: alg.from(t.v), pct: false }; }
      if (t.t === 'lp') {
        i++;
        var inner = expr();
        if (peek() && peek().t === 'rp') i++;
        return inner;
      }
      if (t.t === 'ident') {
        i++;
        var name = t.v;
        if (name === 'pi') return { v: alg.from(PI), pct: false };
        if (name === 'e') return { v: alg.from(E), pct: false };
        if (name === 'ans') return { v: ctx.ans, pct: false };
        if (name === 'm') return { v: ctx.vars.M || alg.from(0), pct: false };
        if (name === 'i' && alg === C) return { v: { re: 0, im: 1 }, pct: false };
        if (ctx.vars && Object.prototype.hasOwnProperty.call(ctx.vars, name.toUpperCase())) {
          return { v: ctx.vars[name.toUpperCase()], pct: false };
        }
        var fn = F[name];
        if (!fn) {
          if (name.length === 1) return { v: (ctx.vars && ctx.vars[name.toUpperCase()]) || alg.from(0), pct: false };
          throw new Error('دالة غير معروفة: ' + name);
        }
        // argument(s)
        var args = [];
        if (peek() && peek().t === 'lp') {
          i++;
          args.push(expr());
          while (peek() && peek().t === 'comma') { i++; args.push(expr()); }
          if (peek() && peek().t === 'rp') i++;
        } else if (startsValue(peek())) {
          args.push(unary());
        }
        var res = fn.apply(null, args.map(function (a) { return a.v; }));
        return { v: alg.from ? (typeof res === 'number' ? alg.from(res) : res) : res, pct: false };
      }
      throw new Error('رمز غير متوقع');
    }

    var node = expr();
    if (i < tokens.length) throw new Error('رمز زيادة');
    return node;
  }

  /* ======================= formatting ======================= */
  var SUPCH = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sup(s) { return String(s).split('').map(function (c) { return SUPCH[c] || c; }).join(''); }

  function trimZeros(s) {
    if (s.indexOf('.') < 0) return s;
    return s.replace(/0+$/, '').replace(/\.$/, '');
  }

  function clean(x) {
    if (!isFinite(x)) return x;
    if (x === 0) return 0;
    var r = parseFloat(x.toPrecision(12));
    var near = Math.round(r);
    if (near !== 0 && Math.abs(r - near) < 1e-10 * Math.max(1, Math.abs(r))) return near;
    return r;
  }

  function formatReal(x, opt) {
    opt = opt || {};
    var sig = opt.sig || 10;
    if (typeof x !== 'number' || isNaN(x)) return 'خطأ';
    if (!isFinite(x)) return x > 0 ? '∞' : '-∞';
    if (x === 0) return '0';
    var ax = Math.abs(x);
    if (ax >= 1e10 || ax < 1e-9) {
      var parts = x.toExponential(Math.max(0, sig - 1)).split('e');
      var mant = trimZeros(parts[0]);
      return mant + '×10' + sup(parts[1].replace('+', ''));
    }
    var s = x.toPrecision(sig);
    if (s.indexOf('e') >= 0) s = String(parseFloat(s));
    s = trimZeros(String(parseFloat(s)));
    return s;
  }

  function format(value, opt) {
    opt = opt || {};
    var alg = opt.algebra || Real;
    if (alg === Real || alg.isReal(value)) return formatReal(alg.re(value), opt);
    var re = clean(alg.re(value)), im = clean(alg.im(value));
    var rs = formatReal(re, opt);
    var is = Math.abs(im) === 1 ? '' : formatReal(Math.abs(im), opt);
    if (Math.abs(re) < 1e-13) return (im < 0 ? '−' : '') + is + 'i';
    if (Math.abs(im) < 1e-13) return rs;
    var sign = im < 0 ? '−' : '+';
    return rs + sign + is + 'i';
  }

  function toFraction(x, maxDen) {
    maxDen = maxDen || 1000000;
    if (!isFinite(x)) return null;
    if (Math.abs(x - Math.round(x)) < 1e-12) return { n: Math.round(x), d: 1 };
    var sign = x < 0 ? -1 : 1; x = Math.abs(x);
    var h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (var i = 0; i < 40; i++) {
      var a = Math.floor(b);
      var h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) < 1e-12 * x) break;
      var f = b - a;
      if (f < 1e-12) break;
      b = 1 / f;
    }
    if (k1 === 1) return { n: sign * h1, d: 1 };
    return { n: sign * h1, d: k1 };
  }

  function closeParens(s) {
    var open = 0;
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '(') open++;
      else if (s[i] === ')') open--;
    }
    var out = s;
    while (open-- > 0) out += ')';
    return out;
  }

  function evaluate(src, opts) {
    opts = opts || {};
    var alg = opts.algebra || Real;
    var ctx = {
      angle: opts.angle || 'DEG',
      ans: alg.from(opts.ans || 0),
      vars: {}
    };
    if (opts.vars) {
      for (var k in opts.vars) if (Object.prototype.hasOwnProperty.call(opts.vars, k)) {
        ctx.vars[k.toUpperCase()] = alg.from(opts.vars[k]);
      }
    }
    try {
      var toks = tokenize(src);
      if (!toks.length) return { ok: false, empty: true, error: '' };
      var node = parse(toks, alg, ctx);
      if (!alg.finite(node.v)) return { ok: false, error: 'النتيجة غير معرّفة' };
      return { ok: true, value: node.v, text: format(node.v, { algebra: alg }) };
    } catch (e) {
      return { ok: false, error: e.message || 'خطأ' };
    }
  }

  /* complex helpers exposed for the CMPLX mode */
  function cx(re, im) { return { re: re, im: im || 0 }; }

  return {
    Real: Real, Complex: C, cx: cx,
    tokenize: tokenize, evaluate: evaluate, format: format,
    formatReal: formatReal, toFraction: toFraction, closeParens: closeParens,
    clean: clean, sup: sup
  };
});
