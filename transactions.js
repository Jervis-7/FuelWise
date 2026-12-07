/* FuelWise: transactions.js
   Screen 4: Fuel Transaction Recording. */
'use strict';

/* ---- Fuel transactions ---- */
function txLastHtml(vid) {
  const l = db.transactions
    .filter((t) => t.vehicleId === vid)
    .sort(byDateDesc)
    .slice(0, 3);
  return l.length
    ? l
        .map(
          (t) =>
            '<div class="kv"><span>' +
            fmtShort(t.date) +
            ' · ' +
            fmtL(t.liters) +
            '</span><b>' +
            peso(t.total, 2) +
            '</b></div>',
        )
        .join('')
    : '<p class="muted sm">No fuel records yet for this vehicle.</p>';
}
function txHist() {
  let l = db.transactions
    .filter(
      (t) =>
        (!ui.txHistVeh || t.vehicleId === ui.txHistVeh) &&
        (!ui.txHistMonth || t.date.slice(0, 7) === ui.txHistMonth),
    )
    .sort(byDateDesc);
  const per = 10,
    pages = Math.max(1, Math.ceil(l.length / per));
  if (ui.txPage > pages) ui.txPage = pages;
  const sl = l.slice((ui.txPage - 1) * per, ui.txPage * per),
    d = can('txDelete');
  return (
    '<div class="scroll">' +
    (l.length
      ? '<table class="compact"><thead><tr><th>Date</th><th>Vehicle</th><th>Fuel</th><th class="r">Liters</th><th class="r">₱ / L</th><th class="r">Total</th><th class="r">Odometer</th><th>Recorded by</th>' +
        (d ? '<th class="r"></th>' : '') +
        '</tr></thead><tbody>' +
        sl
          .map((t) => {
            return (
              '<tr><td>' +
              fmtDate(t.date) +
              '</td><td>' +
              esc(vehLabel(t.vehicleId)) +
              '</td><td>' +
              t.fuelType +
              '</td><td class="r">' +
              round1(t.liters).toLocaleString('en-US') +
              '</td><td class="r">' +
              t.price.toFixed(2) +
              '</td><td class="r s">' +
              peso(t.total, 2) +
              '</td><td class="r">' +
              (t.odometer != null ? fmtNum(t.odometer) + ' km' : '—') +
              '</td><td>' +
              esc(t.byName || '—') +
              '</td>' +
              (d
                ? '<td class="r"><button class="ibtn bad" data-act="txDel" data-id="' +
                  t.id +
                  '" aria-label="Delete transaction">' +
                  ic('trash', 16) +
                  '</button></td>'
                : '') +
              '</tr>'
            );
          })
          .join('') +
        '</tbody></table>'
      : empty('No transactions found', 'Change the filters or record a new fuel transaction.')) +
    '</div>' +
    (l.length
      ? '<div class="tfoot"><span>' +
        l.length +
        ' transaction' +
        (l.length === 1 ? '' : 's') +
        '</span>' +
        pager(ui.txPage, l.length, per, 'txPage') +
        '</div>'
      : '')
  );
}
function vTransactions() {
  const vs = db.vehicles.filter((v) => v.active);
  if (!vs.length)
    return (
      '<div class="card">' +
      empty('No active vehicles', 'Add or activate a vehicle before recording fuel.') +
      '</div>'
    );
  const vid = vs.find((v) => v.id === ui.txVeh) ? ui.txVeh : vs[0].id;
  ui.txVeh = vid;
  const v = vehById(vid),
    lo = lastOdo(vid);
  return (
    '<div class="row mb"><form id="txForm" data-sub="txSave" class="card lg stack" style="flex:2 1 460px;gap:22px" novalidate><h2 class="lg">Add Fuel Transaction</h2><div class="fgrid">' +
    field(
      'Vehicle',
      'txVehSel',
      sel(
        'txVehSel',
        vs.map((x) => [x.id, x.plate + ' · ' + x.name]),
        vid,
        'data-chg="txVeh"',
      ),
    ) +
    field(
      'Date',
      'txDate',
      '<input class="inp" id="txDate" type="date" value="' +
        todayStr() +
        '" max="' +
        todayStr() +
        '">',
    ) +
    field(
      'Fuel type',
      'txFuel',
      sel('txFuel', ['Diesel', 'Gasoline'], v.fuel, 'data-chg="txFuel"'),
    ) +
    field(
      'Liters',
      'txLiters',
      '<input class="inp" id="txLiters" type="number" min="0" step="0.01" inputmode="decimal" placeholder="e.g. 100" data-inp="txCalc">',
    ) +
    field(
      'Price per liter (₱)',
      'txPrice',
      '<input class="inp" id="txPrice" type="number" min="0" step="0.01" inputmode="decimal" value="' +
        latestPrice(v.fuel).toFixed(2) +
        '" data-inp="txCalc">',
    ) +
    field(
      'Total cost (auto-calculated)',
      'txTotal',
      '<input class="inp" id="txTotal" value="₱0.00" readonly>',
    ) +
    field(
      'Odometer reading (km) <small>(optional)</small>',
      'txOdo',
      '<input class="inp" id="txOdo" type="number" min="0" step="1" inputmode="numeric" placeholder="' +
        (lo != null ? 'Last: ' + fmtNum(lo) : 'e.g. 25000') +
        '">',
    ) +
    field(
      'Reference no. <small>(optional)</small>',
      'txRef',
      '<input class="inp" id="txRef" placeholder="e.g. OR-000458" autocomplete="off">',
    ) +
    '</div>' +
    field(
      'Notes <small>(optional)</small>',
      'txNotes',
      '<textarea class="inp" id="txNotes" rows="3" placeholder="Add notes"></textarea>',
    ) +
    '<p class="err" id="txErr" role="alert" hidden></p><div class="fact"><a class="btn ghost" href="#dashboard">Cancel</a><button class="btn primary" type="submit">Save transaction</button></div></form>' +
    '<aside class="stack" style="flex:1 1 280px;min-width:0"><div class="card navy"><p class="sm" style="color:var(--side-text)">Transaction summary</p><div class="big" id="txSumTotal">₱0.00</div><div class="rule"><div class="kv"><span>Vehicle</span><b id="txSumVeh">' +
    esc(v.plate) +
    '</b></div><div class="kv"><span>Volume</span><b id="txSumL">0 L</b></div><div class="kv"><span>Rate</span><b id="txSumP">' +
    peso(latestPrice(v.fuel), 2) +
    ' / L</b></div></div></div>' +
    '<div class="card stack" style="gap:14px"><h2 style="font-size:15px">Last entries for this vehicle</h2><div id="txLast" class="stack" style="gap:12px">' +
    txLastHtml(vid) +
    '</div></div></aside></div>' +
    '<section class="card flush"><div style="padding:20px 20px 0"><div class="card-head"><h2>Transaction History</h2></div><div class="toolbar"><label class="sr" for="txHistVeh">Vehicle</label>' +
    sel(
      'txHistVeh',
      [['', 'All vehicles']].concat(db.vehicles.map((x) => [x.id, x.plate])),
      ui.txHistVeh,
      'data-chg="txHist"',
    ) +
    '<label class="sr" for="txHistMonth">Month</label>' +
    sel(
      'txHistMonth',
      [['', 'All months']].concat(monthOpts()),
      ui.txHistMonth,
      'data-chg="txHist"',
    ) +
    '</div></div><div id="txHist">' +
    txHist() +
    '</div></section>'
  );
}
