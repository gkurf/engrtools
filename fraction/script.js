const $ = id => document.getElementById(id);
const fmtDec = num => num.toFixed(6).replace(/\.?0+$/, '');

function initializeMaxDenominatorSelect() {
  const select = $('maxDenominator');
  select.innerHTML = '';
  MAX_DENOMINATORS.forEach(denom => {
    const option = document.createElement('option');
    option.value = denom;
    option.textContent = `1/${denom}`;
    if (denom === 32) option.selected = true;
    select.appendChild(option);
  });
}

function findDyadRange(n, max_base) {
  if (typeof n !== 'number') throw new Error('n must be a number');
  if (typeof max_base !== 'number') throw new Error('base must be a number');
  if (!Frac.isPowerOfTwo(max_base)) throw new Error('base must be a power of 2');

  const [whole] = Frac.parseFloat(n);
  let min = new Frac(whole, 0, 1);
  let max = new Frac(whole, 1, 1);
  let base = 1;

  while (base < max_base) {
    base *= 2;
    min = min.toBaseDenom(base);
    max = max.toBaseDenom(base);
    const midpoint = new Frac(whole, (min.numerator + max.numerator) / 2, base);

    if (n === min.toDecimal()) return [min, min];
    if (n === midpoint.toDecimal()) return [midpoint, midpoint];
    if (n === max.toDecimal()) return [max, max];
    if (n < midpoint.toDecimal()) max = midpoint;
    else min = midpoint;
  }
  return [min.simplified(), max.simplified()];
}

// Length in inches from text such as 0.375, 3/8", 1 1/4 in, 5' 3 1/2", 1.5 ft, 25 mm, 2 cm, 1 m, 1 yd
function parseInput(value) {
  if (!value.trim()) throw new Error('Enter a length');
  const r = parseLenInfo(value);
  if (!r) throw new Error('Not a valid length. Try 0.375, 3/8, 1 1/4, 5\' 3", 1.5 ft or 25 mm');
  if (r.v < 0) throw new Error('Enter a length of zero or more');
  return r;
}

const UNIT_NAME = { ft: 'ft', foot: 'ft', feet: 'ft', "'": 'ft', '′': 'ft', yd: 'yd', yard: 'yd', yards: 'yd', mm: 'mm', cm: 'cm', m: 'm', 'ft-in': 'ft-in' };

function updateResults() {
  const text = $('decimalInput').value;
  const maxDenominator = parseInt($('maxDenominator').value);
  const resultsDiv = $('results'), errorPanel = $('errorPanel'), note = $('note'), rulerContainer = $('ruler-container');

  resultsDiv.innerHTML = '';
  errorPanel.innerHTML = '';
  note.textContent = '';
  rulerContainer.style.display = '';
  $('decimalInput').classList.remove('inv');

  let r;
  try {
    r = parseInput(text);
  } catch (error) {
    errorPanel.innerHTML = `<span class="st-bad">${error.message.replace(/</g, '&lt;')}</span>`;
    $('decimalInput').classList.add('inv');
    rulerContainer.style.display = 'none';
    return;
  }
  const decimalInput = r.v;
  // show the value in inches whenever it was not typed as a plain decimal number of inches
  if (!isInchUnit(r.unit) || !/^\s*\d*\.?\d+\s*$/.test(text.replace(/\s*(inches|inch|in|"|″|'')\.?\s*$/i, '')))
    note.textContent = `= ${fmtDec(decimalInput)} in${UNIT_NAME[r.unit] ? ` (from ${UNIT_NAME[r.unit]})` : ''}`;

  initializeRuler(decimalInput, maxDenominator);

  let exactMatchFound = false;
  Object.keys(DENOMINATOR_COLORS).forEach(denomKey => {
    const denom = parseInt(denomKey);
    if (denom > maxDenominator || exactMatchFound) return;
    const [min, max] = findDyadRange(decimalInput, denom);
    const isExact = min.toDecimal() === decimalInput;
    if (isExact) exactMatchFound = true;

    const frac = min === max ? min.toMathFraction()
      : `${min.toMathFraction()}<span class="fsep">↔</span>${max.toMathFraction()}`;
    const bound = min === max ? `<b>${fmtDec(min.toDecimal())}</b>`
      : `${fmtDec(min.toDecimal())} &lt; <b>${fmtDec(decimalInput)}</b> &lt; ${fmtDec(max.toDecimal())}`;

    const card = document.createElement('div');
    card.className = 'fcard';
    card.innerHTML = `
      <div class="cbar" style="background:${DENOMINATOR_COLORS[denom]}"><span class="fraction"><span class="fraction-top">1</span><span class="fraction-bottom">${denom}</span></span></div>
      <div class="fc"><div class="fd">${frac}</div><div class="bd">${bound}</div></div>
      ${isExact ? '<span class="exact">Exact match</span>' : ''}`;
    resultsDiv.appendChild(card);
  });
}

// arrow keys step by 1/16" (Shift: 1/4"), like the cam designer
$('decimalInput').addEventListener('keydown', ev => {
  if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
  const v = parseLen(ev.target.value); if (!isFinite(v)) return; ev.preventDefault();
  const d = (ev.shiftKey ? 1 / 4 : 1 / 16) * (ev.key === 'ArrowUp' ? 1 : -1);
  ev.target.value = toFrac(Math.max(0, v + d)); updateResults();
});
$('decimalInput').addEventListener('input', updateResults);
$('maxDenominator').addEventListener('change', updateResults);

initializeMaxDenominatorSelect();
updateResults();
