/* FuelWise: scenarios.js
   Screen 7: Scenario Analysis. */
'use strict';

/* ---- Scenario analysis ---- */
function scInit() {
  if (!ui.sc) {
    const cp = round2(latestPrice()),
      fc = forecastFor('ma3', 1),
      cm = completeMonths();
    ui.sc = {
      cur: cp.toFixed(2),
      sc: (cp + 5).toFixed(2),
      lit: String(
        Math.round(
          fc ? fc.values[0] : cm.length ? agg(filt({ month: cm[cm.length - 1] })).liters : 10000,
        ),
      ),
      name: '',
    };
  }
}
function scRes() {
  const a = +ui.sc.cur || 0,
    b = +ui.sc.sc || 0,
    l = +ui.sc.lit || 0,
    ct = a * l,
    st = b * l,
    d = st - ct,
    p = ct ? (d / ct) * 100 : 0,
    cls = d > 0 ? '' : d < 0 ? ' save' : ' none';
  const prices = [a - 5, a, a + 5, a + 10, a + 15].filter((x) => x > 0);
  return (
    '<div class="card lg"><h2 class="lg" style="margin-bottom:18px">Estimated Monthly Expense</h2><div class="cmp"><div><small>Current</small><div class="big" style="font-size:26px">' +
    peso(ct) +
    '</div></div><div class="on"><small>Scenario</small><div class="big" style="font-size:26px">' +
    peso(st) +
    '</div></div></div>' +
    '<div class="diff' +
    cls +
    '"><div><b style="font-size:13px">' +
    (d > 0 ? 'Additional cost' : d < 0 ? 'Estimated savings' : 'No change') +
    '</b><small>' +
    (p > 0 ? '+' : p < 0 ? '−' : '') +
    Math.abs(p).toFixed(1) +
    '% versus current price</small></div><b class="v">' +
    signedPeso(d) +
    '</b></div></div>' +
    '<div class="card"><h2 style="font-size:15px;margin-bottom:6px">Price sensitivity at ' +
    fmtNum(l) +
    ' L per month</h2><div class="scroll"><table class="compact"><thead><tr><th>Price per liter</th><th class="r">Monthly expense</th><th class="r">Change vs current</th></tr></thead><tbody>' +
    prices
      .map((x) => {
        const t = x * l,
          dd = t - ct;
        return (
          '<tr><td class="s">₱' +
          x.toFixed(2) +
          '</td><td class="r">' +
          peso(t) +
          '</td><td class="r s" style="color:' +
          (dd > 0 ? 'var(--bad)' : dd < 0 ? 'var(--good)' : 'var(--muted)') +
          '">' +
          (dd === 0 ? 'Current' : signedPeso(dd)) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>'
  );
}
function vScenarios() {
  scInit();
  const s = ui.sc,
    fc = forecastFor('ma3', 1);
  const saved = db.scenarios.length
    ? '<section class="card flush" style="margin-top:20px"><div style="padding:20px 20px 0"><div class="card-head"><h2>Saved Scenarios</h2><span>Included in the Scenario Analysis Report</span></div></div><div class="scroll"><table class="compact"><thead><tr><th>Name</th><th class="r">Current ₱/L</th><th class="r">Scenario ₱/L</th><th class="r">Liters</th><th class="r">Difference</th><th class="r"></th></tr></thead><tbody>' +
      db.scenarios
        .map(
          (x) =>
            '<tr><td class="s">' +
            esc(x.name) +
            '</td><td class="r">' +
            x.cur.toFixed(2) +
            '</td><td class="r">' +
            x.sc.toFixed(2) +
            '</td><td class="r">' +
            fmtNum(x.lit) +
            '</td><td class="r s">' +
            signedPeso((x.sc - x.cur) * x.lit) +
            '</td><td class="r"><div class="acts"><button class="btn ghost sm" data-act="scLoad" data-id="' +
            x.id +
            '">Load</button><button class="ibtn bad" data-act="scDel" data-id="' +
            x.id +
            '" aria-label="Delete scenario">' +
            ic('trash', 16) +
            '</button></div></td></tr>',
        )
        .join('') +
      '</tbody></table></div></section>'
    : '';
  return (
    '<div class="row"><section class="card lg stack" style="flex:1 1 320px;gap:20px"><h2 class="lg">What-If Scenario Simulator</h2>' +
    field(
      'Current fuel price (₱/L)',
      'scCur',
      '<input class="inp" id="scCur" type="number" min="0" step="0.01" value="' +
        esc(s.cur) +
        '" data-inp="sc">',
      'Starts at your latest recorded price.',
    ) +
    field(
      'Scenario fuel price (₱/L)',
      'scNew',
      '<input class="inp hl" id="scNew" type="number" min="0" step="0.01" value="' +
        esc(s.sc) +
        '" data-inp="sc">',
    ) +
    field(
      'Estimated monthly consumption (L)',
      'scLit',
      '<input class="inp" id="scLit" type="number" min="0" step="1" value="' +
        esc(s.lit) +
        '" data-inp="sc">',
      fc ? 'Starts at the ' + monthLabel(fc.targets[0]) + ' forecast.' : '',
    ) +
    '<div class="fact" style="border:0;padding:0;justify-content:space-between;align-items:flex-end"><span class="xs muted">Results update as you type.</span><button class="btn ghost sm" data-act="scReset">Reset</button></div>' +
    '<div style="border-top:1px solid var(--line);padding-top:18px" class="stack"><div class="field"><label for="scName">Save this scenario</label><input class="inp" id="scName" placeholder="e.g. Diesel +₱5 in December" value="' +
    esc(s.name) +
    '" data-inp="scName"></div><button class="btn primary" data-act="scSave">Save scenario</button></div></section>' +
    '<section id="scRes" class="stack" style="flex:1.4 1 400px;min-width:0;gap:20px">' +
    scRes() +
    '</section></div>' +
    saved
  );
}
