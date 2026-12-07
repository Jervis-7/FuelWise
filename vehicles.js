/* FuelWise: vehicles.js
   Screen 3: Vehicle Management. */
'use strict';

/* ---- Vehicles ---- */
function vehTable() {
  const q = ui.vehQ.trim().toLowerCase();
  const list = db.vehicles.filter(
    (v) =>
      (!q || (v.plate + ' ' + v.name).toLowerCase().includes(q)) &&
      (!ui.vehType || v.type === ui.vehType) &&
      (!ui.vehStatus || (ui.vehStatus === 'Active') === v.active),
  );
  const per = 6,
    pages = Math.max(1, Math.ceil(list.length / per));
  if (ui.vehPage > pages) ui.vehPage = pages;
  const slice = list.slice((ui.vehPage - 1) * per, ui.vehPage * per),
    m = can('vehManage');
  if (!list.length)
    return (
      '<div class="card flush">' +
      empty('No vehicles match', 'Try a different search or clear the filters.') +
      '</div>'
    );
  return (
    '<div class="card flush"><div class="scroll"><table><thead><tr><th>Plate No.</th><th>Vehicle Name</th><th>Type</th><th>Fuel Type</th><th>Status</th>' +
    (m ? '<th class="r">Actions</th>' : '') +
    '</tr></thead><tbody>' +
    slice
      .map(
        (v) =>
          '<tr><td class="s">' +
          esc(v.plate) +
          '</td><td>' +
          esc(v.name) +
          '</td><td>' +
          v.type +
          '</td><td>' +
          v.fuel +
          '</td><td>' +
          badge(v.active ? 'Active' : 'Inactive', v.active ? 'ok' : '') +
          '</td>' +
          (m
            ? '<td><div class="acts"><button class="ibtn" data-act="vehEdit" data-id="' +
              v.id +
              '" aria-label="Edit ' +
              esc(v.plate) +
              '">' +
              ic('edit', 16) +
              '</button><button class="ibtn ' +
              (v.active ? 'bad' : '') +
              '" data-act="vehToggle" data-id="' +
              v.id +
              '" aria-label="' +
              (v.active ? 'Deactivate ' : 'Activate ') +
              esc(v.plate) +
              '">' +
              ic(v.active ? 'power' : 'check', 16) +
              '</button></div></td>'
            : '') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div><div class="tfoot"><span>Showing ' +
    ((ui.vehPage - 1) * per + 1) +
    '–' +
    Math.min(list.length, ui.vehPage * per) +
    ' of ' +
    list.length +
    ' vehicles</span>' +
    pager(ui.vehPage, list.length, per, 'vehPage') +
    '</div></div>'
  );
}
function vVehicles() {
  return (
    '<section class="toolbar"><div class="search">' +
    ic('search', 16, 2) +
    '<label class="sr" for="vehQ">Search vehicles</label><input class="inp" id="vehQ" type="search" placeholder="Search by plate number or name" value="' +
    esc(ui.vehQ) +
    '" data-inp="vehQ"></div>' +
    '<label class="sr" for="vehType">Vehicle type</label>' +
    sel(
      'vehType',
      [['', 'All types'], 'Truck', 'Van', 'Car', 'Motorcycle'],
      ui.vehType,
      'data-chg="vehFilter"',
    ) +
    '<label class="sr" for="vehStatus">Status</label>' +
    sel(
      'vehStatus',
      [['', 'All statuses'], 'Active', 'Inactive'],
      ui.vehStatus,
      'data-chg="vehFilter"',
    ) +
    '</section><div id="vehBody">' +
    vehTable() +
    '</div>' +
    (can('vehManage')
      ? ''
      : '<p class="note" style="margin-top:16px">Your role (Staff) can view vehicle records. Ask a Manager or Admin to add or change vehicles.</p>')
  );
}
const toolsVehicles = () =>
  can('vehManage')
    ? '<button class="btn primary" data-act="vehAdd">' +
      ic('plus', 16, 2.2) +
      'Add Vehicle</button>'
    : '';
function vehModal(id) {
  const v = id ? vehById(id) : { plate: '', name: '', type: 'Truck', fuel: 'Diesel', active: true };
  openModal(
    id ? 'Edit vehicle' : 'Add vehicle',
    '<form id="vehForm" data-sub="vehSave" data-id="' +
      (id || '') +
      '" class="stack" novalidate><div class="fgrid">' +
      field(
        'Plate no.',
        'vfPlate',
        '<input class="inp" id="vfPlate" value="' +
          esc(v.plate) +
          '" placeholder="e.g. TRK-007" autocomplete="off">',
      ) +
      field(
        'Vehicle name',
        'vfName',
        '<input class="inp" id="vfName" value="' +
          esc(v.name) +
          '" placeholder="e.g. Truck 007" autocomplete="off">',
      ) +
      field('Type', 'vfType', sel('vfType', ['Truck', 'Van', 'Car', 'Motorcycle'], v.type)) +
      field('Fuel type', 'vfFuel', sel('vfFuel', ['Diesel', 'Gasoline'], v.fuel)) +
      '</div>' +
      (id
        ? '<label style="display:flex;gap:10px;align-items:center;font-weight:500"><input type="checkbox" id="vfActive"' +
          (v.active ? ' checked' : '') +
          '> Active (can be selected for new transactions)</label>'
        : '') +
      '<p class="err" id="mErr" role="alert" hidden></p><div class="fact" style="border:0;padding:0"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">' +
      (id ? 'Save changes' : 'Add vehicle') +
      '</button></div></form>',
  );
}
