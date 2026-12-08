{
const $ = id => document.getElementById(id);
const PI = Math.PI, C = 150, R = 112; // dial center and radius in viewBox units
const neg = s => s.replace(/^-/, '−');
const fmtN = (v, p = 7) => Math.abs(v) < 1e-10 ? '0' : neg(String(+v.toPrecision(p)));
const P = (r, deg) => [C + r * Math.cos(deg * PI / 180), C - r * Math.sin(deg * PI / 180)]; // y up, CCW positive
const piN = v => fmtN(v) === '0' ? '0' : fmtN(v) + 'π';
const f2 = ([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`;

/* ---------- shared dial ---------- */
function dial() {
  let o = `<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="var(--ink)" stroke-width="1.2"/>`;
  for (let a = 0; a < 360; a += 15) {
    const major = a % 90 === 0, mid = a % 45 === 0;
    o += `<line x1="${P(R, a)[0]}" y1="${P(R, a)[1]}" x2="${P(R - (major ? 10 : mid ? 7 : 4), a)[0]}" y2="${P(R - (major ? 10 : mid ? 7 : 4), a)[1]}" stroke="var(--ink)" stroke-width="${major ? 1.4 : 1}"/>`;
    if (major) { const [x, y] = P(R + 14, a); o += `<text x="${x}" y="${y + 4}" text-anchor="middle">${a}°</text>`; }
  }
  o += `<line x1="${C}" y1="${C}" x2="${C + R}" y2="${C}" stroke="var(--mut)" stroke-dasharray="4 3"/>`;
  return o;
}
// circular arc path from a0 to a1 (degrees, CCW positive), may exceed 360 (drawn as full circle)
function arcPath(r, a0, a1) {
  const sw = a1 - a0;
  if (Math.abs(sw) >= 359.999) return `M${f2(P(r, a0))}A${r},${r} 0 1 ${sw > 0 ? 0 : 1} ${f2(P(r, a0 + 180))}A${r},${r} 0 1 ${sw > 0 ? 0 : 1} ${f2(P(r, a0))}`;
  return `M${f2(P(r, a0))}A${r},${r} 0 ${Math.abs(sw) > 180 ? 1 : 0} ${sw > 0 ? 0 : 1} ${f2(P(r, a1))}`;
}

/* ================= angle ================= */
const AU = {
  deg: { k: 1, max: 360, step: 0.5, fmt: v => String(+v.toFixed(4)) },
  rad: { k: 180 / PI, max: 6.3, step: 0.001, fmt: v => String(+v.toFixed(6)) },
  rev: { k: 360, max: 1, step: 0.001, fmt: v => String(+v.toFixed(6)) },
  dms: { k: 1, max: 360, step: 1 / 60, fmt: v => fmtDMS(v, 2).replace('−', '-') }
};
const A = { deg: 45, unit: 'deg' };
const aIn = $('aIn'), aU = $('aU'), aR = $('aR');

function aSlider() {
  const u = AU[A.unit]; aR.min = -u.max; aR.max = u.max; aR.step = u.step;
  aR.value = Math.max(-u.max, Math.min(u.max, A.deg / u.k));
}
// arc label in the selected unit
const aLabel = d => A.unit === 'dms' ? fmtDMS(d, 0) : A.unit === 'deg' ? fmtN(d, 6) + '°' : fmtN(d / AU[A.unit].k, 5) + ' ' + A.unit;
function aDraw() {
  const d = A.deg, turns = Math.trunc(d / 360), rem = d - turns * 360, s = $('aSvg');
  let o = dial();
  if (turns) o += `<circle cx="${C}" cy="${C}" r="${R - 12}" fill="var(--acc)" fill-opacity=".08"/>`;
  if (Math.abs(rem) > 1e-9) o += `<path d="M${C},${C}L${f2(P(R - 12, 0))}${arcPath(R - 12, 0, rem).replace(/^M[^A]+/, '')}Z" fill="var(--acc)" fill-opacity=".16"/>`;
  // swept-angle arc with arrowhead
  const ar = 40;
  if (Math.abs(d) > 1e-9) {
    const end = Math.abs(rem) > 1e-9 ? rem : (d > 0 ? 360 : -360);
    o += `<path d="${arcPath(ar, 0, end)}" fill="none" stroke="var(--acc)" stroke-width="1.6"/>`;
    const sg = Math.sign(d), [hx, hy] = P(ar, end), t = (end + 90 * sg) * PI / 180, tx = Math.cos(t), ty = -Math.sin(t), nx = -ty, ny = tx;
    o += `<path d="M${hx - 8 * tx + 4 * nx},${hy - 8 * ty + 4 * ny}L${hx},${hy}L${hx - 8 * tx - 4 * nx},${hy - 8 * ty - 4 * ny}" fill="none" stroke="var(--acc)" stroke-width="1.6"/>`;
    const mid = (Math.abs(rem) > 1e-9 ? rem : end) / 2, [lx, ly] = P(ar + 24, Math.abs(rem) > 20 || !rem ? mid : rem + 14 * sg);
    o += `<text x="${lx}" y="${ly + 4}" text-anchor="middle" style="fill:var(--acc);font-weight:600">${aLabel(d)}</text>`;
  }
  if (turns) o += `<text x="${C}" y="${C + R - 26}" text-anchor="middle" style="fill:var(--ink)">${Math.abs(turns)} full turn${Math.abs(turns) > 1 ? 's' : ''} ${turns > 0 ? '+' : '−'}</text>`;
  const [ex, ey] = P(R - 2, d);
  o += `<line x1="${C}" y1="${C}" x2="${ex}" y2="${ey}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="${C}" cy="${C}" r="3.5" fill="var(--ink)"/>`;
  s.innerHTML = o;
}
function aTable() {
  const d = A.deg, cur = A.unit, row = (u, label, val, unit) => `<tr class="${u === cur ? 'cur' : ''}"><td>${label}</td><td>${val}</td><td>${unit}</td></tr>`;
  $('aTab').innerHTML = `<thead><tr><th>Unit</th><th>Value</th><th></th></tr></thead><tbody>` +
    row('deg', 'Degrees', fmtN(d), '°') +
    row('dms', 'DMS', fmtDMS(d, 2), '') +
    row('rad', 'Radians', fmtN(d * PI / 180), 'rad') +
    row('', '', piN(d / 180), 'rad') +
    row('rev', 'Revolutions', fmtN(d / 360), 'rev') + '</tbody>';
}
function aRender() { aDraw(); aTable(); }
aIn.addEventListener('input', () => {
  const r = parseAngle(aIn.value, A.unit);
  aIn.classList.toggle('inv', !r);
  $('aErr').innerHTML = r ? '' : '<span class="st-bad">Not a valid angle</span>';
  $('aNote').textContent = r && r.as !== A.unit && !(r.as === 'deg' && A.unit === 'dms') ? `Read as ${r.as === 'dms' ? 'DMS' : r.as}: = ${A.unit === 'dms' ? fmtDMS(r.deg) : fmtN(r.deg / AU[A.unit].k)} ${A.unit === 'dms' ? '' : A.unit}` : '';
  if (!r) return;
  A.deg = r.deg; aSlider(); aRender();
});
aU.addEventListener('change', () => {
  A.unit = aU.value; aIn.value = AU[A.unit].fmt(A.deg / AU[A.unit].k);
  aIn.classList.remove('inv'); $('aErr').innerHTML = ''; $('aNote').textContent = '';
  aSlider(); aRender();
});
aR.addEventListener('input', () => {
  const u = AU[A.unit]; A.deg = +aR.value * u.k;
  aIn.value = A.unit === 'dms' ? fmtDMS(+aR.value, 0).replace('−', '-') : u.fmt(+aR.value);
  aIn.classList.remove('inv'); $('aErr').innerHTML = ''; $('aNote').textContent = '';
  aRender();
});

/* ================= speed ================= */
const SU = { // rev/s per unit; slider covers about ±120 rpm in every unit
  // (slider limits are whole multiples of the step, so 0 is always reachable)
  rpm: { k: 1 / 60, max: 120, step: 1, dp: 4 },
  Hz: { k: 1, max: 2, step: 0.01, dp: 5 },
  'rad/s': { k: 1 / (2 * PI), max: 12.6, step: 0.01, dp: 5 },
  'deg/s': { k: 1 / 360, max: 720, step: 1, dp: 3 }
};
const STAIL = /\s*(rpm|r\/min|rps|r\/s|hz|rad\/s|rad\/sec|deg\/s|deg\/sec|°\/s)\.?\s*$/i;
const snorm = u => /^(rpm|r\/min)$/i.test(u) ? 'rpm' : /^(rps|r\/s|hz)$/i.test(u) ? 'Hz' : /^rad/i.test(u) ? 'rad/s' : 'deg/s';
const S = { rps: 0, unit: 'rpm', th: 0, img: null };
const sIn = $('sIn'), sU = $('sU'), sR = $('sR');

function parseSpeed(t, unit) {
  t = String(t).trim(); if (!t) return null;
  let u = unit; const m = t.match(STAIL);
  if (m) { u = snorm(m[1]); t = t.slice(0, m.index); }
  const v = evalNum(t, true);
  return isFinite(v) ? { rps: v * SU[u].k, as: u } : null;
}
function sSlider() {
  const u = SU[S.unit]; sR.min = -u.max; sR.max = u.max; sR.step = u.step;
  sR.value = Math.max(-u.max, Math.min(u.max, S.rps / u.k));
}
function sBuild() {
  const box = 2 * (R - 14);
  const body = S.img
    ? `<image href="${S.img}" x="${C - box / 2}" y="${C - box / 2}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="${C - R + 16}" y="${C - 13}" width="${2 * (R - 16)}" height="26" rx="4" fill="var(--metal)" stroke="var(--ink)" stroke-width="1.4"/>
       <circle cx="${C + R - 32}" cy="${C}" r="6" fill="var(--acc)"/>`;
  $('sSvg').innerHTML = dial() + `<g id="rot">${body}<circle cx="${C}" cy="${C}" r="3.5" fill="var(--ink)"/></g>`;
  sPose();
}
function sPose() {
  const g = $('rot'); if (g) g.setAttribute('transform', `rotate(${(-S.th).toFixed(3)} ${C} ${C})`);
  $('sRd').innerHTML = `θ = <b>${(((S.th % 360) + 360) % 360).toFixed(1)}°</b>`;
}
function sTable() {
  const r = S.rps, cur = S.unit, row = (u, label, val, unit) => `<tr class="${u === cur ? 'cur' : ''}"><td>${label}</td><td>${val}</td><td>${unit}</td></tr>`;
  $('sTab').innerHTML = `<thead><tr><th>Unit</th><th>Value</th><th></th></tr></thead><tbody>` +
    row('rpm', 'Revolutions / min', fmtN(r * 60), 'rpm') +
    row('Hz', 'Revolutions / s', fmtN(r), 'Hz') +
    row('rad/s', 'Radians / s', fmtN(r * 2 * PI), 'rad/s') +
    row('', '', piN(r * 2), 'rad/s') +
    row('deg/s', 'Degrees / s', fmtN(r * 360), 'deg/s') +
    `<tr class="sep"><td>Period</td><td>${Math.abs(r) < 1e-12 ? '∞' : fmtN(1 / Math.abs(r))}</td><td>s / rev</td></tr></tbody>`;
}
sIn.addEventListener('input', () => {
  const r = parseSpeed(sIn.value, S.unit);
  sIn.classList.toggle('inv', !r);
  $('sErr').innerHTML = r ? '' : '<span class="st-bad">Not a valid speed</span>';
  $('sNote').textContent = r && r.as !== S.unit ? `Read as ${r.as}: = ${fmtN(r.rps / SU[S.unit].k)} ${S.unit}` : '';
  if (!r) return;
  S.rps = r.rps; sSlider(); sTable();
});
sU.addEventListener('change', () => {
  S.unit = sU.value; sIn.value = String(+(S.rps / SU[S.unit].k).toFixed(SU[S.unit].dp));
  sIn.classList.remove('inv'); $('sErr').innerHTML = ''; $('sNote').textContent = '';
  sSlider(); sTable();
});
sR.addEventListener('input', () => {
  S.rps = +sR.value * SU[S.unit].k; sIn.value = String(+(+sR.value).toFixed(SU[S.unit].dp));
  sIn.classList.remove('inv'); $('sErr').innerHTML = ''; $('sNote').textContent = '';
  sTable();
});

// playback
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, last = 0;
const setPlay = v => { playing = v; $('play').textContent = v ? 'Pause' : 'Play'; last = 0; };
$('play').onclick = () => setPlay(!playing);
function tick(t) {
  if (playing) { const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; S.th = (S.th + S.rps * 360 * dt) % 360; sPose(); } else last = 0;
  requestAnimationFrame(tick);
}

// custom image
$('img').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f || !f.type.startsWith('image/')) return;
  const rd = new FileReader(); rd.onload = () => { S.img = rd.result; $('imgReset').hidden = false; sBuild(); }; rd.readAsDataURL(f);
});
$('imgReset').onclick = () => { S.img = null; $('img').value = ''; $('imgReset').hidden = true; sBuild(); };

/* ---------- init ---------- */
aU.value = A.unit; aIn.value = AU[A.unit].fmt(A.deg); aSlider(); aRender();
sU.value = S.unit; sIn.value = String(S.rps * 60); sSlider(); sTable(); sBuild();
setPlay(playing); requestAnimationFrame(tick);
}
