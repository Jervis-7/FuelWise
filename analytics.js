/* FuelWise: analytics.js
   Screen 5: Data Processing & Analytics. */
'use strict';

/* ---- Analytics ---- */
function vAnalytics() {
  const months = monthsAll(),
    m = months.includes(ui.anaMonth) ? ui.anaMonth : months[months.length - 1];
  ui.anaMonth = m;
  const F = { veh: ui.anaVeh, fuel: ui.anaFuel },
    c = agg(filt(Object.assign({ month: m }, F))),
    p = agg(filt(Object.assign({ month: addM(m, -1) }, F))),
    tm = trendMonths(m, 6);
  charts = {};
  let body = '';
  if (ui.anaTab === 'cost') {
    const tv = tm.map((k) => agg(filt(Object.assign({ month: k }, F))).cost),
      pv = {};
    filt(Object.assign({ month: m }, F)).forEach(
      (t) => (pv[t.vehicleId] = (pv[t.vehicleId] || 0) + t.liters),
    );
    const items = Object.keys(pv)
      .sort((a, b) => pv[b] - pv[a])
      .slice(0, 5)
      .map((k) => [vehById(k).name, pv[k], fmtL(pv[k])]);
    body =
      '<section class="grid g3 mb">' +
      stat('Total Expense', 'peso', peso(c.cost), delta(c.cost, p.cost)) +
      stat('Total Consumption', 'drop', fmtL(c.liters), delta(c.liters, p.liters)) +
      stat('Avg. Price per Liter', 'tag', peso(c.price, 2), delta(c.price, p.price), 'amber') +
      '</section>' +
      '<section class="row"><div class="card" style="flex:3 1 420px"><div class="card-head"><h2>Fuel Expense by Month</h2><span>' +
      (tm.length ? monthLabel(tm[0]) + ' – ' + monthLabel(tm[tm.length - 1]) : '') +
      '</span></div>' +
      chartBox('chA', (W) =>
        barChart(
          {
            labels: tm.map(monthShort),
            values: tv,
            fmt: kPeso,
            fmtFull: (v) => peso(v),
            aria: 'Bar chart of monthly fuel expense',
          },
          W,
        ),
      ) +
      '</div>' +
      '<div class="card stack" style="flex:2 1 300px;gap:18px"><div class="card-head" style="margin:0"><h2>Vehicle Consumption</h2><span>Top 5 · ' +
      monthLabel(m) +
      '</span></div>' +
      (items.length
        ? bars(items, items[0][1])
        : '<p class="muted">No fuel records for this selection.</p>') +
      '</div></section>';
  } else if (ui.anaTab === 'consumption') {
    const tv = tm.map((k) => agg(filt(Object.assign({ month: k }, F))).liters),
      act = db.vehicles.filter((v) => v.active).length,
      rows = [];
    ['Diesel', 'Gasoline'].forEach((f) => {
      const a = agg(filt(Object.assign({}, F, { month: m, fuel: f })));
      if (a.count)
        rows.push(
          '<tr><td class="s">' +
            f +
            '</td><td class="r">' +
            a.count +
            '</td><td class="r">' +
            fmtL(a.liters) +
            '</td><td class="r">' +
            (c.liters ? ((a.liters / c.liters) * 100).toFixed(1) : 0) +
            '%</td></tr>',
        );
    });
    body =
      '<section class="grid g3 mb">' +
      stat('Total Consumption', 'drop', fmtL(c.liters), delta(c.liters, p.liters)) +
      stat(
        'Average per Fill-up',
        'pump',
        c.count ? fmtL(c.liters / c.count) : '—',
        c.count + ' fill-ups in ' + monthLabel(m),
      ) +
      stat(
        'Average per Vehicle',
        'truck',
        fmtL(c.liters / (ui.anaVeh ? 1 : Math.max(1, act))),
        ui.anaVeh ? 'Selected vehicle' : act + ' active vehicles',
        'amber',
      ) +
      '</section>' +
      '<section class="row"><div class="card" style="flex:3 1 420px"><div class="card-head"><h2>Fuel Consumption by Month</h2><span>Liters</span></div>' +
      chartBox('chB', (W) =>
        barChart(
          {
            labels: tm.map(monthShort),
            values: tv,
            fmt: kNum,
            fmtFull: (v) => fmtL(v),
            aria: 'Bar chart of monthly fuel consumption in liters',
          },
          W,
        ),
      ) +
      '</div>' +
      '<div class="card" style="flex:2 1 300px"><div class="card-head"><h2>By Fuel Type</h2><span>' +
      monthLabel(m) +
      '</span></div>' +
      (rows.length
        ? '<div class="scroll"><table class="compact"><thead><tr><th>Fuel</th><th class="r">Fill-ups</th><th class="r">Liters</th><th class="r">Share</th></tr></thead><tbody>' +
          rows.join('') +
          '</tbody></table></div>'
        : '<p class="muted">No records.</p>') +
      '</div></section>';
  } else if (ui.anaTab === 'performance') {
    const ef = effEntries().filter(
        (e) =>
          e.month === m && (!F.veh || e.vehicleId === F.veh) && (!F.fuel || e.fuelType === F.fuel),
      ),
      typeEff = {};
    const rows = db.vehicles
      .map((v) => {
        const l = filt(Object.assign({ month: m }, F, { veh: v.id })),
          a = agg(l),
          e = ef.filter((x) => x.vehicleId === v.id),
          km = sum(e, (x) => x.km),
          el = sum(e, (x) => x.liters);
        return { v, a, km, kmL: el ? km / el : null };
      })
      .filter((r) => r.a.count)
      .sort((a, b) => b.a.liters - a.a.liters);
    rows.forEach((r) => {
      if (r.kmL) (typeEff[r.v.type] = typeEff[r.v.type] || []).push(r.kmL);
    });
    Object.keys(typeEff).forEach((k) => (typeEff[k] = avg(typeEff[k])));
    body =
      '<div class="card flush"><div style="padding:20px 20px 0"><div class="card-head"><h2>Vehicle Performance</h2><span>' +
      monthLabel(m) +
      ' · km/L is calculated from odometer readings</span></div></div>' +
      (rows.length
        ? '<div class="scroll"><table><thead><tr><th>Vehicle</th><th>Type</th><th class="r">Fill-ups</th><th class="r">Liters</th><th class="r">Expense</th><th class="r">Avg ₱/L</th><th class="r">Distance</th><th class="r">km/L</th><th>Efficiency</th></tr></thead><tbody>' +
          rows
            .map((r) => {
              const ta = typeEff[r.v.type],
                low = r.kmL && ta && r.kmL < ta * 0.92,
                hi = r.kmL && ta && r.kmL > ta * 1.08;
              return (
                '<tr><td class="s">' +
                esc(r.v.plate) +
                '</td><td>' +
                r.v.type +
                '</td><td class="r">' +
                r.a.count +
                '</td><td class="r">' +
                fmtL(r.a.liters) +
                '</td><td class="r">' +
                peso(r.a.cost) +
                '</td><td class="r">' +
                r.a.price.toFixed(2) +
                '</td><td class="r">' +
                (r.km ? fmtNum(r.km) + ' km' : '—') +
                '</td><td class="r s">' +
                (r.kmL ? r.kmL.toFixed(1) : '—') +
                '</td><td>' +
                (low
                  ? badge('Below ' + r.v.type.toLowerCase() + ' average', 'warn')
                  : hi
                    ? badge('Above average', 'ok')
                    : r.kmL
                      ? badge('Typical')
                      : badge('No odometer data')) +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : empty('No records', 'No fuel was recorded for this selection.')) +
      '</div>';
  } else {
    const tm12 = trendMonths(m, 12),
      ser = ['Diesel', 'Gasoline']
        .map((f, i) => ({
          name: f,
          color: i ? 'var(--chart-2)' : 'var(--btn)',
          values: tm12.map((k) => {
            const a = agg(filt(Object.assign({}, F, { month: k, fuel: f })));
            return a.count ? a.price : null;
          }),
          area: false,
        }))
        .filter((s) => !F.fuel || s.name === F.fuel);
    const pr = filt(Object.assign({ month: m }, F)).map((t) => t.price),
      prP = filt(Object.assign({ month: addM(m, -1) }, F)).map((t) => t.price);
    body =
      '<section class="grid g3 mb">' +
      stat(
        'Average Price',
        'tag',
        pr.length ? peso(c.price, 2) : '—',
        delta(c.price, p.price),
        'amber',
      ) +
      stat(
        'Lowest Price Paid',
        'down',
        pr.length ? peso(Math.min.apply(null, pr), 2) : '—',
        'in ' + monthLabel(m),
      ) +
      stat(
        'Highest Price Paid',
        'trend',
        pr.length ? peso(Math.max.apply(null, pr), 2) : '—',
        prP.length ? 'Last month: ' + peso(Math.max.apply(null, prP), 2) : 'in ' + monthLabel(m),
      ) +
      '</section>' +
      '<div class="card"><div class="card-head"><h2>Average Price per Liter</h2><div class="legend">' +
      ser
        .map(
          (s) =>
            '<span><svg width="14" height="14" aria-hidden="true"><rect width="14" height="14" rx="3" fill="' +
            s.color +
            '"/></svg>' +
            s.name +
            '</span>',
        )
        .join('') +
      '</div></div>' +
      chartBox('chP', (W) =>
        lineChart(
          {
            labels: tm12.map(monthShort),
            series: ser,
            fmt: (v) => '₱' + v.toFixed(1),
            fmtFull: (v) => peso(v, 2) + ' / L',
            aria: 'Line chart of average fuel price per liter by month',
          },
          W,
        ),
      ) +
      '</div>';
  }
  return (
    '<div class="tabs" role="tablist" aria-label="Analytics views">' +
    [
      ['cost', 'Fuel Cost'],
      ['consumption', 'Consumption'],
      ['performance', 'Vehicle Performance'],
      ['price', 'Price Trend'],
    ]
      .map(
        (t) =>
          '<button role="tab" data-act="anaTab" data-tab="' +
          t[0] +
          '" aria-selected="' +
          (ui.anaTab === t[0]) +
          '">' +
          t[1] +
          '</button>',
      )
      .join('') +
    '</div>' +
    body
  );
}
const toolsAnalytics = () =>
  '<label class="sr" for="anaVeh">Vehicle</label>' +
  sel(
    'anaVeh',
    [['', 'All vehicles']].concat(db.vehicles.map((v) => [v.id, v.plate])),
    ui.anaVeh,
    'data-chg="anaF"',
  ) +
  '<label class="sr" for="anaFuel">Fuel type</label>' +
  sel('anaFuel', [['', 'All fuel types'], 'Diesel', 'Gasoline'], ui.anaFuel, 'data-chg="anaF"') +
  '<label class="sr" for="anaMonth">Month</label>' +
  sel('anaMonth', monthOpts(), ui.anaMonth || monthsAll().pop(), 'data-chg="anaF"');
