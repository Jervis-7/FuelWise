/* FuelWise: dashboard.js
   Screen 2: Dashboard. */
'use strict';

/* ---- Dashboard ---- */
function vDashboard() {
  const months = monthsAll();
  const m = months.includes(ui.dashMonth) ? ui.dashMonth : months[months.length - 1];
  ui.dashMonth = m;
  const c = agg(filt({ month: m })),
    p = agg(filt({ month: addM(m, -1) })),
    act = db.vehicles.filter((v) => v.active).length,
    fueled = new Set(filt({ month: m }).map((t) => t.vehicleId)).size;
  const tm = trendMonths(m, 6),
    tv = tm.map((k) => agg(filt({ month: k })).cost);
  charts = {};
  const trend = chartBox('chTrend', (W) =>
    lineChart(
      {
        labels: tm.map(monthShort),
        series: [
          {
            color: 'var(--btn)',
            values: tv,
            area: true,
            end: 'var(--amber)',
            endIdx: tv.length - 1,
            label: peso(tv[tv.length - 1]),
          },
        ],
        fmt: kPeso,
        fmtFull: (v) => peso(v),
        aria:
          'Line chart of monthly fuel expense, ' +
          tm.map((k, i) => monthLabel(k) + ' ' + peso(tv[i])).join(', '),
      },
      W,
    ),
  );
  const ins = [];
  if (p.cost) {
    const d = ((c.cost - p.cost) / p.cost) * 100;
    ins.push(
      '<div class="insight"><i class="ico ' +
        (d >= 0 ? 'red' : '') +
        '">' +
        ic(d >= 0 ? 'trend' : 'down', 16, 2) +
        '</i><p>Fuel expenses ' +
        (d >= 0 ? 'rose' : 'fell') +
        ' <b>' +
        Math.abs(d).toFixed(1) +
        '%</b> compared to ' +
        monthLabel(addM(m, -1)) +
        '.</p></div>',
    );
  }
  const pv = {};
  filt({ month: m }).forEach((t) => (pv[t.vehicleId] = (pv[t.vehicleId] || 0) + t.liters));
  const top = Object.keys(pv).sort((a, b) => pv[b] - pv[a])[0];
  if (top)
    ins.push(
      '<div class="insight"><i class="ico amber">' +
        ic('warn', 16, 2) +
        '</i><p><b>' +
        esc(vehById(top).name) +
        '</b> has the highest consumption in ' +
        monthLabel(m) +
        ' at ' +
        fmtL(pv[top]) +
        '.</p></div>',
    );
  const fc = forecastFor('ma3', 1);
  if (fc)
    ins.push(
      '<div class="insight"><i class="ico">' +
        ic('cal', 16, 2) +
        '</i><p>Estimated consumption for ' +
        monthLabel(fc.targets[0]) +
        ': <b>' +
        fmtL(fc.values[0]) +
        '</b>.</p></div>',
    );
  const recent = db.transactions.slice().sort(byDateDesc).slice(0, 5);
  return (
    '<section class="grid g4 mb" aria-label="Key metrics">' +
    stat('Total Fuel Expense', 'peso', peso(c.cost), delta(c.cost, p.cost)) +
    stat('Total Consumption', 'drop', fmtL(c.liters), delta(c.liters, p.liters)) +
    stat(
      'Avg. Fuel Price',
      'tag',
      peso(c.price, 2) + '<small> /L</small>',
      delta(c.price, p.price),
      'amber',
    ) +
    stat(
      'Active Vehicles',
      'truck',
      act,
      fueled + ' fueled in ' + monthLabel(m) + ' · ' + db.vehicles.length + ' registered',
    ) +
    '</section>' +
    '<section class="row mb"><div class="card" style="flex:2 1 460px"><div class="card-head"><h2>Monthly Fuel Expense Trend</h2><span>' +
    (tm.length ? monthLabel(tm[0]) + ' – ' + monthLabel(tm[tm.length - 1]) : '') +
    '</span></div>' +
    trend +
    '</div>' +
    '<div class="card stack" style="flex:1 1 280px"><h2>Quick Insights</h2>' +
    (ins.join('') || '<p class="muted">Insights appear once there are two months of data.</p>') +
    (ROUTES.forecasting.roles.includes(cur().role)
      ? '<a class="link" href="#forecasting">View forecast →</a>'
      : '') +
    '</div></section>' +
    '<section class="card"><div class="card-head"><h2>Recent Fuel Transactions</h2><a class="link" href="#transactions">Record new →</a></div><div class="scroll"><table class="compact"><thead><tr><th>Date</th><th>Vehicle</th><th>Fuel Type</th><th class="r">Liters</th><th class="r">Total Cost</th></tr></thead><tbody>' +
    recent
      .map(
        (t) =>
          '<tr><td>' +
          fmtDate(t.date) +
          '</td><td>' +
          esc(vehLabel(t.vehicleId)) +
          '</td><td>' +
          t.fuelType +
          '</td><td class="r">' +
          round1(t.liters).toLocaleString('en-US') +
          ' L</td><td class="r s">' +
          peso(t.total, 2) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div></section>'
  );
}
const toolsDashboard = () =>
  sel('dashMonth', monthOpts(), ui.dashMonth, 'data-chg="dashMonth" aria-label="Month"');
