/* FuelWise: forecasting.js
   Screen 6: Forecasting. */
'use strict';

/* ---- Forecasting ---- */
function fcRes() {
  const fc = forecastFor(ui.fcMethod, +ui.fcHorizon);
  if (!fc) return '';
  const pr = +ui.fcPrice || latestPrice();
  return (
    '<div class="card navy"><p class="sm" style="color:var(--side-text)">Estimated consumption · ' +
    monthLabel(fc.targets[0]) +
    '</p><div class="big" style="font-size:38px">' +
    fmtL(fc.values[0]) +
    '</div><div class="rule"><div class="kv"><span>Estimated expense at ' +
    peso(pr, 2) +
    '/L</span><b>' +
    peso(fc.values[0] * pr) +
    '</b></div></div></div>' +
    (fc.values.length > 1
      ? '<div class="card"><h2 style="font-size:15px;margin-bottom:8px">Forecast by month</h2><table class="compact"><thead><tr><th>Month</th><th class="r">Liters</th><th class="r">Expense</th></tr></thead><tbody>' +
        fc.values
          .map(
            (v, i) =>
              '<tr><td>' +
              monthLabel(fc.targets[i]) +
              '</td><td class="r">' +
              fmtL(v) +
              '</td><td class="r s">' +
              peso(v * pr) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '')
  );
}
function vForecasting() {
  const n = +ui.fcHorizon,
    fc = forecastFor(ui.fcMethod, n);
  charts = {};
  if (!fc)
    return (
      '<div class="card">' +
      empty(
        'Not enough history yet',
        'Forecasts need at least three complete months of fuel records.',
      ) +
      '</div>'
    );
  if (!ui.fcPrice) ui.fcPrice = latestPrice().toFixed(2);
  const hm = fc.months.slice(-6),
    hv = fc.hist.slice(-6),
    labels = hm.map(monthShort).concat(fc.targets.map((k) => monthShort(k) + ' est.')),
    s1 = hv.concat(fc.values.map(() => null)),
    s2 = hv.map((v, i) => (i === hv.length - 1 ? v : null)).concat(fc.values);
  const chart = chartBox('chF', (W) =>
    lineChart(
      {
        labels,
        series: [
          { name: 'Historical', color: 'var(--btn)', values: s1 },
          {
            name: 'Forecast',
            color: 'var(--amber-line)',
            values: s2,
            dash: true,
            end: 'var(--amber-line)',
            endIdx: labels.length - 1,
            label: fmtL(fc.values[fc.values.length - 1]),
          },
        ],
        fmt: kNum,
        fmtFull: fmtL,
        aria:
          'Line chart of monthly fuel consumption with a dashed forecast for ' +
          fc.targets.map(monthLabel).join(', '),
      },
      W,
    ),
  );
  const mtd = agg(filt({ month: todayStr().slice(0, 7) }));
  let method = '';
  if (ui.fcMethod === 'linear')
    method =
      '<p class="sm muted" style="line-height:1.5">Straight-line trend fitted to the last ' +
      Math.min(6, fc.hist.length) +
      ' months. Consumption is changing by about <b style="color:var(--text)">' +
      (fc.slope >= 0 ? '+' : '−') +
      fmtL(Math.abs(fc.slope)) +
      '</b> per month.</p>';
  else
    method =
      '<p class="sm muted" style="line-height:1.5">Average of the ' +
      fc.used.length +
      ' most recent complete months.</p>' +
      fc.used
        .map(
          (v, i) =>
            '<div class="kv"><span>' +
            monthLabel(fc.usedMonths[i]) +
            '</span><b>' +
            fmtL(v) +
            '</b></div>',
        )
        .join('') +
      '<div class="kv" style="padding-top:12px;border-top:1px solid var(--border)"><b>Average</b><b style="color:var(--link)">' +
      fmtL(fc.values[0]) +
      '</b></div>';
  return (
    '<div class="row"><section class="card lg" style="flex:3 1 460px;min-width:0"><div class="card-head"><h2>Fuel Consumption Forecast (liters)</h2><div class="legend"><span><svg width="24" height="8" aria-hidden="true"><line x1="0" y1="4" x2="24" y2="4" stroke="var(--btn)" stroke-width="2.5" stroke-linecap="round"/></svg>Historical</span><span><svg width="24" height="8" aria-hidden="true"><line x1="0" y1="4" x2="24" y2="4" stroke="var(--amber-line)" stroke-width="2.5" stroke-dasharray="5 4"/></svg>Forecast</span></div></div>' +
    chart +
    '<p class="note" style="margin-top:14px">This forecast is an estimate and not a guaranteed result. It uses complete months only' +
    (mtd.count
      ? ' (' + monthLabel(todayStr().slice(0, 7)) + ' so far: ' + fmtL(mtd.liters) + ' recorded).'
      : '.') +
    '</p></section>' +
    '<aside class="stack" style="flex:1 1 280px;min-width:0"><div id="fcRes" class="stack">' +
    fcRes() +
    '</div>' +
    '<div class="card stack" style="gap:12px"><h2 style="font-size:15px">Price assumption</h2>' +
    field(
      'Price per liter (₱)',
      'fcPrice',
      '<input class="inp" id="fcPrice" type="number" min="0" step="0.01" value="' +
        esc(ui.fcPrice) +
        '" data-inp="fcPrice">',
      'Defaults to the latest recorded price.',
    ) +
    '</div>' +
    '<div class="card stack" style="gap:12px"><h2 style="font-size:15px">Method used</h2><p class="sm"><b>' +
    METHODS[ui.fcMethod] +
    '</b></p>' +
    method +
    '</div>' +
    (fc.back
      ? '<div class="card stack" style="gap:8px"><h2 style="font-size:15px">Back-test</h2><p class="sm muted" style="line-height:1.5">Using data before ' +
        monthLabel(fc.back.month) +
        ', this method predicted <b style="color:var(--text)">' +
        fmtL(fc.back.predicted) +
        '</b>. Actual was <b style="color:var(--text)">' +
        fmtL(fc.back.actual) +
        '</b> (' +
        (fc.back.err >= 0 ? '+' : '−') +
        Math.abs(fc.back.err).toFixed(1) +
        '% error).</p></div>'
      : '') +
    '</aside></div>'
  );
}
const toolsForecasting = () =>
  '<label class="sr" for="fcHorizon">Forecast period</label>' +
  sel(
    'fcHorizon',
    [
      ['1', 'Next month'],
      ['3', 'Next 3 months'],
    ],
    ui.fcHorizon,
    'data-chg="fc"',
  ) +
  '<label class="sr" for="fcMethod">Method</label>' +
  sel(
    'fcMethod',
    Object.keys(METHODS).map((k) => [k, METHODS[k]]),
    ui.fcMethod,
    'data-chg="fc"',
  );
