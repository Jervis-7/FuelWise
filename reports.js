/* FuelWise: reports.js
   Screen 8: Reports (preview + CSV export). */
'use strict';

/* ---- Reports ---- */
const REPORTS = [
  ['expense', 'Fuel Expense Report', 'Spending by month and vehicle.', 'peso'],
  ['consumption', 'Fuel Consumption Report', 'Liters used by vehicle and fuel type.', 'drop'],
  ['performance', 'Vehicle Performance Report', 'Compare consumption and km/L.', 'bars'],
  ['forecast', 'Forecast Report', 'Estimated consumption and expense ahead.', 'trend'],
  ['scenario', 'Scenario Analysis Report', 'Saved what-if results and cost impact.', 'sliders'],
];
function periodMonths(p) {
  const all = monthsAll();
  if (p === 'all') return all;
  if (p === 'last3') return all.slice(-3);
  if (p === 'ytd') {
    const y = todayStr().slice(0, 4);
    const r = all.filter((m) => m.slice(0, 4) === y);
    return r.length ? r : all;
  }
  if (p === 'latest') return all.slice(-1);
  return [p];
}
const periodLabel = (p) =>
  p === 'all'
    ? 'All data'
    : p === 'last3'
      ? 'Last 3 months'
      : p === 'ytd'
        ? 'Year to date'
        : p === 'latest'
          ? monthLabel(monthsAll().slice(-1)[0] || todayStr().slice(0, 7))
          : monthLabel(p);
function buildReport(o) {
  const months = periodMonths(o.period),
    F = { veh: o.veh, fuel: o.fuel, months },
    list = filt(F),
    a = agg(list),
    meta = REPORTS.find((r) => r[0] === o.type);
  const scope = [
    periodLabel(o.period),
    o.veh ? vehLabel(o.veh) : 'All vehicles',
    o.fuel || 'All fuel types',
  ].join(' · ');
  const rep = {
    slug: o.type,
    title: meta[1],
    subtitle: scope,
    periodLabel: periodLabel(o.period),
    summary: [],
    tables: [],
  };
  const money = (v) => peso(v),
    lit = (v) => fmtL(v),
    p2 = (v) => peso(v, 2),
    pct = (v) => v.toFixed(1) + '%';
  if (o.type === 'expense') {
    rep.summary = [
      ['Total expense', money(a.cost)],
      ['Total liters', lit(a.liters)],
      ['Average price', p2(a.price) + ' / L'],
      ['Fill-ups', String(a.count)],
    ];
    const ms = [...new Set(list.map((t) => t.date.slice(0, 7)))].sort();
    rep.tables.push({
      title: 'By month',
      cols: [
        { h: 'Month' },
        { h: 'Fill-ups', r: 1 },
        { h: 'Liters', r: 1, f: lit },
        { h: 'Expense', r: 1, f: money },
        { h: 'Avg ₱/L', r: 1, f: p2 },
      ],
      rows: ms.map((k) => {
        const x = agg(list.filter((t) => t.date.slice(0, 7) === k));
        return [monthLabel(k), x.count, x.liters, x.cost, x.price];
      }),
      foot: ['Total', a.count, a.liters, a.cost, a.price],
    });
    const vs = db.vehicles
      .map((v) => ({ v, x: agg(list.filter((t) => t.vehicleId === v.id)) }))
      .filter((r) => r.x.count)
      .sort((p, q) => q.x.cost - p.x.cost);
    rep.tables.push({
      title: 'By vehicle',
      cols: [
        { h: 'Vehicle' },
        { h: 'Type' },
        { h: 'Liters', r: 1, f: lit },
        { h: 'Expense', r: 1, f: money },
        { h: 'Avg ₱/L', r: 1, f: p2 },
      ],
      rows: vs.map((r) => [
        r.v.plate + ' · ' + r.v.name,
        r.v.type,
        r.x.liters,
        r.x.cost,
        r.x.price,
      ]),
    });
  } else if (o.type === 'consumption') {
    rep.summary = [
      ['Total liters', lit(a.liters)],
      ['Fill-ups', String(a.count)],
      ['Avg per fill-up', a.count ? lit(a.liters / a.count) : '—'],
      ['Vehicles', String(new Set(list.map((t) => t.vehicleId)).size)],
    ];
    const vs = db.vehicles
      .map((v) => ({ v, x: agg(list.filter((t) => t.vehicleId === v.id)) }))
      .filter((r) => r.x.count)
      .sort((p, q) => q.x.liters - p.x.liters);
    rep.tables.push({
      title: 'By vehicle',
      cols: [
        { h: 'Vehicle' },
        { h: 'Type' },
        { h: 'Fuel' },
        { h: 'Fill-ups', r: 1 },
        { h: 'Liters', r: 1, f: lit },
        { h: 'Share', r: 1, f: pct },
      ],
      rows: vs.map((r) => [
        r.v.plate + ' · ' + r.v.name,
        r.v.type,
        r.v.fuel,
        r.x.count,
        r.x.liters,
        a.liters ? (r.x.liters / a.liters) * 100 : 0,
      ]),
      foot: ['Total', '', '', a.count, a.liters, 100],
    });
  } else if (o.type === 'performance') {
    const ef = effEntries().filter(
        (e) =>
          months.includes(e.month) &&
          (!o.veh || e.vehicleId === o.veh) &&
          (!o.fuel || e.fuelType === o.fuel),
      ),
      km = sum(ef, (e) => e.km),
      el = sum(ef, (e) => e.liters);
    rep.summary = [
      ['Fleet distance', fmtNum(km) + ' km'],
      ['Fleet km/L', el ? (km / el).toFixed(1) : '—'],
      ['Total liters', lit(a.liters)],
      ['Total expense', money(a.cost)],
    ];
    const rows = db.vehicles
      .map((v) => {
        const x = agg(list.filter((t) => t.vehicleId === v.id)),
          e = ef.filter((y) => y.vehicleId === v.id),
          k = sum(e, (y) => y.km),
          l = sum(e, (y) => y.liters);
        return { v, x, k, kl: l ? k / l : null };
      })
      .filter((r) => r.x.count)
      .sort((p, q) => q.x.liters - p.x.liters);
    rep.tables.push({
      title: 'By vehicle',
      cols: [
        { h: 'Vehicle' },
        { h: 'Fill-ups', r: 1 },
        { h: 'Liters', r: 1, f: lit },
        { h: 'Expense', r: 1, f: money },
        { h: 'Distance (km)', r: 1, f: (v) => fmtNum(v) },
        { h: 'km/L', r: 1, f: (v) => (v == null ? '—' : v.toFixed(1)) },
      ],
      rows: rows.map((r) => [
        r.v.plate + ' · ' + r.v.name,
        r.x.count,
        r.x.liters,
        r.x.cost,
        r.k,
        r.kl,
      ]),
    });
  } else if (o.type === 'forecast') {
    const fc = forecastFor(ui.fcMethod, 3),
      pr = +ui.fcPrice || latestPrice();
    rep.subtitle = fc
      ? METHODS[ui.fcMethod] + ' · assumed ' + peso(pr, 2) + '/L · fleet-wide, filters not applied'
      : '';
    if (fc) {
      rep.summary = [
        ['Next month', fmtL(fc.values[0])],
        ['Estimated expense', money(fc.values[0] * pr)],
        ['Based on', fc.months.length + ' complete months'],
        ['Assumed price', p2(pr) + ' / L'],
      ];
      rep.tables.push({
        title: 'Forecast',
        cols: [
          { h: 'Month' },
          { h: 'Estimated liters', r: 1, f: lit },
          { h: 'Estimated expense', r: 1, f: money },
        ],
        rows: fc.values.map((v, i) => [monthLabel(fc.targets[i]), v, v * pr]),
      });
      rep.tables.push({
        title: 'Note',
        cols: [{ h: 'This forecast is an estimate and not a guaranteed result.' }],
        rows: [],
      });
    }
  } else {
    rep.subtitle = 'Saved scenarios · filters not applied';
    const s = db.scenarios;
    rep.summary = [
      ['Saved scenarios', String(s.length)],
      [
        'Largest increase',
        s.length
          ? signedPeso(
              Math.max.apply(
                null,
                s.map((x) => (x.sc - x.cur) * x.lit),
              ),
            )
          : '—',
      ],
    ];
    rep.tables.push({
      title: 'Scenarios',
      cols: [
        { h: 'Name' },
        { h: 'Current ₱/L', r: 1, f: p2 },
        { h: 'Scenario ₱/L', r: 1, f: p2 },
        { h: 'Liters / month', r: 1, f: (v) => fmtNum(v) },
        { h: 'Current cost', r: 1, f: money },
        { h: 'Scenario cost', r: 1, f: money },
        { h: 'Difference', r: 1, f: signedPeso },
      ],
      rows: s.map((x) => [
        x.name,
        x.cur,
        x.sc,
        x.lit,
        x.cur * x.lit,
        x.sc * x.lit,
        (x.sc - x.cur) * x.lit,
      ]),
    });
  }
  rep.empty =
    o.type === 'scenario'
      ? !db.scenarios.length
      : o.type === 'forecast'
        ? !rep.tables.length
        : !list.length;
  return rep;
}
const cell = (c, v) => (c.f && v != null && v !== '' ? c.f(v) : v == null ? '—' : v);
function repHtml(rep) {
  if (rep.empty)
    return (
      '<div class="card">' +
      empty(
        'Nothing to report',
        rep.slug === 'scenario'
          ? 'Save a scenario on the <a class="link" href="#scenarios">Scenario Analysis</a> page first.'
          : 'No fuel records match these filters.',
      ) +
      '</div>'
    );
  return (
    '<section class="card lg rep" id="repOut"><div class="card-head" style="margin:0"><div><h2>' +
    esc(rep.title) +
    '</h2><p class="muted sm" style="margin-top:4px">' +
    esc(rep.subtitle) +
    '</p></div><button class="btn primary" data-act="repExport">' +
    ic('dl', 16, 2) +
    'Export CSV</button></div><div class="sumrow">' +
    rep.summary
      .map((s) => '<div><small>' + esc(s[0]) + '</small><b>' + esc(s[1]) + '</b></div>')
      .join('') +
    '</div>' +
    rep.tables
      .filter((t) => t.rows.length)
      .map(
        (t) =>
          '<h3 style="font:700 15px var(--font-head);margin:18px 0 6px">' +
          esc(t.title) +
          '</h3><div class="scroll"><table class="compact"><thead><tr>' +
          t.cols.map((c) => '<th' + (c.r ? ' class="r"' : '') + '>' + esc(c.h) + '</th>').join('') +
          '</tr></thead><tbody>' +
          t.rows
            .map(
              (r) =>
                '<tr>' +
                r
                  .map(
                    (v, i) =>
                      '<td class="' +
                      (t.cols[i].r ? 'r' : '') +
                      (i === 0 ? ' s' : '') +
                      '">' +
                      esc(cell(t.cols[i], v)) +
                      '</td>',
                  )
                  .join('') +
                '</tr>',
            )
            .join('') +
          '</tbody>' +
          (t.foot
            ? '<tfoot><tr>' +
              t.foot
                .map(
                  (v, i) =>
                    '<td class="' +
                    (t.cols[i].r ? 'r' : '') +
                    '">' +
                    esc(cell(t.cols[i], v)) +
                    '</td>',
                )
                .join('') +
              '</tr></tfoot>'
            : '') +
          '</table></div>',
      )
      .join('') +
    '</section>'
  );
}
function toCSV(rep) {
  const q = (v) => {
      const s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    },
    L = ['FuelWise', rep.title, rep.subtitle, ''];
  rep.summary.forEach((s) => L.push([s[0], s[1]].map(q).join(',')));
  rep.tables.forEach((t) => {
    if (!t.rows.length) return;
    L.push('', q(t.title), t.cols.map((c) => q(c.h)).join(','));
    t.rows.forEach((r) => L.push(r.map((v) => q(typeof v === 'number' ? round2(v) : v)).join(',')));
    if (t.foot) L.push(t.foot.map((v) => q(typeof v === 'number' ? round2(v) : v)).join(','));
  });
  return '﻿' + L.join('\r\n');
}
function vReports() {
  const r = ui.rep,
    months = monthsAll(),
    pOpts = [
      [
        'latest',
        'Latest month (' + (months.length ? monthLabel(months[months.length - 1]) : '—') + ')',
      ],
      ['last3', 'Last 3 months'],
      ['ytd', 'Year to date'],
      ['all', 'All data'],
    ].concat(
      months
        .slice()
        .reverse()
        .map((m) => [m, monthLabel(m)]),
    );
  const ex = db.exports;
  return (
    '<section class="card lg mb"><h2 class="lg" style="margin-bottom:20px">Generate Report</h2><form id="repForm" data-sub="repGen" class="stack" style="gap:22px"><div class="fgrid c4">' +
    field(
      'Report type',
      'rpType',
      sel(
        'rpType',
        REPORTS.map((x) => [x[0], x[1]]),
        r.type,
      ),
    ) +
    field('Date range', 'rpPeriod', sel('rpPeriod', pOpts, r.period)) +
    field(
      'Vehicle',
      'rpVeh',
      sel(
        'rpVeh',
        [['', 'All vehicles']].concat(db.vehicles.map((v) => [v.id, v.plate + ' · ' + v.name])),
        r.veh,
      ),
    ) +
    field(
      'Fuel type',
      'rpFuel',
      sel('rpFuel', [['', 'All fuel types'], 'Diesel', 'Gasoline'], r.fuel),
    ) +
    '</div>' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap"><button class="btn primary" type="submit">Generate report</button><button class="btn ghost" type="button" data-act="repReset">Reset</button></div></form></section>' +
    (ui.repOut ? '<div class="mb">' + repHtml(ui.repOut) + '</div>' : '') +
    '<section class="mb"><h2 style="font:700 16px var(--font-head);margin-bottom:14px">Available Reports</h2><div class="row">' +
    REPORTS.map(
      (x) =>
        '<button class="card tile' +
        (ui.repSel === x[0] && ui.repOut && ui.repOut.slug === x[0] ? ' sel' : '') +
        '" data-act="repTile" data-type="' +
        x[0] +
        '"><i class="ico">' +
        ic(x[3], 20) +
        '</i><div><h3>' +
        x[1] +
        '</h3><p>' +
        x[2] +
        '</p></div><span class="link">Generate with current filters →</span></button>',
    ).join('') +
    '</div></section>' +
    '<section class="card"><h2 style="margin-bottom:6px">Recent Exports</h2>' +
    (ex.length
      ? '<div class="scroll"><table class="compact"><thead><tr><th>Report</th><th>Period</th><th>Exported by</th><th>Format</th><th>When</th></tr></thead><tbody>' +
        ex
          .map(
            (e) =>
              '<tr><td class="s">' +
              esc(e.name) +
              '</td><td>' +
              esc(e.period) +
              '</td><td>' +
              esc(e.by) +
              '</td><td>' +
              e.fmt +
              '</td><td>' +
              fmtDate(e.at.slice(0, 10)) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '<p class="muted sm" style="padding-top:8px">Exports you save appear here.</p>') +
    '</section>'
  );
}
