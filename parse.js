/* engrtools shared parsing: lengths (to inches) and angles (to degrees).
   Exposes parseLen, parseLenInfo, toFrac, evalNum, parseAngle, fmtDMS on window. */
(function (g) {
  'use strict';
  const PI = Math.PI;

  // A plain number: mixed number (1 1/4, space only) or simple arithmetic (3/8, 1+1/16, 1-1/4, (2*3)/4).
  // A dash is always subtraction: 1-1/4 = 0.75. Leading zeros are ignored: 05 = 5, 1/08 = 1/8.
  // With pi=true, "π" and "pi" are allowed (2pi, pi/4, 3π/2).
  function evalNum(s, pi) {
    s = String(s).trim();
    if (!s) return NaN;
    // strip leading zeros from whole numbers (strict mode reads 010 as an error), keeping 0.5 and 1.05
    s = s.replace(/(^|[^\d.])0+(?=\d)/g, '$1');
    const m = s.match(/^([+-]?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (m) { const v = +m[2] + +m[3] / +m[4]; return m[1] === '-' ? -v : v; }
    if (pi) s = s.replace(/([\d.)])\s*(π|pi)/gi, '$1*$2').replace(/(π|pi)\s*([\d.(])/gi, '$1*$2').replace(/π|pi/gi, '(' + PI + ')');
    if (!/^[\d.\s+\-*/()]+$/.test(s) || /\d\s+[\d.]/.test(s)) return NaN;
    try { const v = Function('"use strict";return (' + s + ')')(); return typeof v === 'number' && isFinite(v) ? v : NaN; }
    catch (_) { return NaN; }
  }

  // inches per unit
  const LEN = { '': 1, in: 1, inch: 1, inches: 1, '"': 1, '″': 1, "''": 1,
    ft: 12, foot: 12, feet: 12, "'": 12, '′': 12,
    yd: 36, yard: 36, yards: 36 };
  const DIV = { mm: 25.4, cm: 2.54, m: 0.0254 }; // exact: 1 in = 25.4 mm
  const snap = v => +v.toFixed(12); // so 9.525 mm reads as exactly 3/8 in
  const INCH = new Set(['', 'in', 'inch', 'inches', '"', '″', "''"]);
  const TAIL = /\s*(inches|inch|in|"|″|''|feet|foot|ft|'|′|yards|yard|yd|mm|cm|m)\.?\s*$/i;

  function single(s) {
    s = String(s).trim();
    let unit = '';
    const t = s.match(TAIL);
    if (t) { unit = t[1].toLowerCase(); s = s.slice(0, t.index); }
    const v = evalNum(s);
    return isFinite(v) ? { v: unit in DIV ? snap(v / DIV[unit]) : v * LEN[unit], unit, raw: v } : null;
  }

  // Lengths in inches. Accepts: 0.375, 3/8, 1 1/4, 3/8", 2 in., 1.5 ft, 18', 25.4 mm, 2 cm, 1 m, 1 yd,
  // and feet-inches: 5' 3 1/2", 5'-3", 5ft 3in, 5 ft 3.
  function parseLenInfo(s) {
    s = String(s).trim();
    if (!s) return null;
    const c = s.match(/^(.*?\S)\s*(feet|foot|ft|'|′)\.?\s*(?:-\s*)?(\S.*)$/i);
    if (c) {
      const A = evalNum(c[1]), B = single(c[3]);
      if (isFinite(A) && B && INCH.has(B.unit) && B.raw >= 0) {
        const neg = A < 0 || Object.is(A, -0) || /^\s*-/.test(c[1]);
        return { v: A * 12 + (neg ? -B.v : B.v), unit: 'ft-in' };
      }
    }
    const r = single(s);
    return r ? { v: r.v, unit: r.unit } : null;
  }
  const parseLen = s => { const r = parseLenInfo(s); return r ? r.v : NaN; };
  const isInchUnit = u => INCH.has(u);

  // nearest 1/64 as a fraction string, else a decimal
  function toFrac(v) {
    const n = Math.round(v * 64); if (Math.abs(v * 64 - n) > 1e-9) return String(+v.toFixed(4));
    if (n === 0) return '0'; const sg = n < 0 ? '-' : '', a = Math.abs(n), w = Math.floor(a / 64); let f = a % 64, d = 64;
    while (f && f % 2 === 0) { f /= 2; d /= 2; }
    return sg + (w || '') + (w && f ? ' ' : '') + (f ? f + '/' + d : '');
  }

  /* ---- angles ---- */
  const ANG = { deg: 1, rad: 180 / PI, rev: 360 };
  const ATAIL = /\s*(degrees|degree|deg|°|radians|radian|rad|revolutions|revolution|revs|rev|turns|turn)\.?\s*$/i;
  const anorm = u => /^d|°/.test(u) ? 'deg' : /^ra/.test(u) ? 'rad' : 'rev';
  // DMS: 12° 30' 15", 12°30′, 30' , -12 30 15 (space form only when unit is 'dms')
  function dms(s, spaced) {
    const sym = s.match(/^([+-]?)\s*(?:(\d+(?:\.\d+)?)\s*(?:°|d))?\s*(?:(\d+(?:\.\d+)?)\s*(?:'|′|m))?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|″|''|s))?$/i);
    if (sym && (sym[2] || sym[3] || sym[4])) return (sym[1] === '-' ? -1 : 1) * ((+sym[2] || 0) + (+sym[3] || 0) / 60 + (+sym[4] || 0) / 3600);
    if (spaced) {
      const sp = s.match(/^([+-]?)\s*(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?(?:\s+(\d+(?:\.\d+)?))?$/);
      if (sp) return (sp[1] === '-' ? -1 : 1) * (+sp[2] + (+sp[3] || 0) / 60 + (+sp[4] || 0) / 3600);
    }
    return NaN;
  }
  // Returns {deg, as} where `as` is the unit actually read ('deg'|'rad'|'rev'|'dms'), or null.
  function parseAngle(s, unit) {
    s = String(s).trim();
    if (!s) return null;
    if (/[°'′"″]/.test(s)) { const d = dms(s, false); if (isFinite(d)) return { deg: d, as: /['′"″]/.test(s) ? 'dms' : 'deg' }; }
    const t = s.match(ATAIL);
    if (t) { const u = anorm(t[1].toLowerCase()), v = evalNum(s.slice(0, t.index), true); return isFinite(v) ? { deg: v * ANG[u], as: u } : null; }
    if (unit === 'dms') { const d = dms(s, true); if (isFinite(d)) return { deg: d, as: 'dms' }; }
    const v = evalNum(s, true);
    if (!isFinite(v)) return null;
    const u = unit === 'dms' ? 'deg' : unit;
    return { deg: v * ANG[u], as: u };
  }
  function fmtDMS(deg, secDp = 2) {
    const sg = deg < 0 ? '−' : '', a = Math.abs(deg), k = 10 ** secDp;
    let tot = Math.round(a * 3600 * k) / k, d = Math.floor(tot / 3600 + 1e-12); tot -= d * 3600;
    let m = Math.floor(tot / 60 + 1e-12), sec = tot - m * 60;
    sec = +sec.toFixed(secDp);
    if (sec >= 60) { sec -= 60; m++; } if (m >= 60) { m -= 60; d++; }
    return `${sg}${d}° ${m}′ ${+sec.toFixed(secDp)}″`;
  }

  Object.assign(g, { evalNum, parseLen, parseLenInfo, isInchUnit, toFrac, parseAngle, fmtDMS, ANG_PER: ANG });
})(window);
