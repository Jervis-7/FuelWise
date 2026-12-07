/* FuelWise: settings.js
   Settings: profile and password. */
'use strict';

/* ---- Settings ---- */
function vAccount() {
  const u = cur();
  return (
    '<div class="row"><form id="profForm" data-sub="profSave" class="card lg stack" style="flex:1 1 320px;gap:18px" novalidate><h2 class="lg">Profile</h2>' +
    field('Full name', 'prName', '<input class="inp" id="prName" value="' + esc(u.name) + '">') +
    field(
      'Email',
      'prEmail',
      '<input class="inp" id="prEmail" value="' + esc(u.email) + '" readonly>',
      'Ask an Admin to change your email.',
    ) +
    field('Role', 'prRole', '<input class="inp" id="prRole" value="' + u.role + '" readonly>') +
    '<p class="err" id="profErr" role="alert" hidden></p><div class="fact" style="border:0;padding:0"><button class="btn primary" type="submit">Save profile</button></div></form>' +
    '<form id="pwForm" data-sub="pwSave" class="card lg stack" style="flex:1 1 320px;gap:18px" novalidate><h2 class="lg">Change password</h2>' +
    field(
      'Current password',
      'pwOld',
      '<input class="inp" id="pwOld" type="password" autocomplete="current-password">',
    ) +
    field(
      'New password',
      'pwNew',
      '<input class="inp" id="pwNew" type="password" autocomplete="new-password">',
      'At least 6 characters.',
    ) +
    field(
      'Confirm new password',
      'pwNew2',
      '<input class="inp" id="pwNew2" type="password" autocomplete="new-password">',
    ) +
    '<p class="err" id="pwErr" role="alert" hidden></p><div class="fact" style="border:0;padding:0"><button class="btn primary" type="submit">Update password</button></div></form></div>' +
    '<section class="card lg stack" style="margin-top:20px;gap:14px"><h2 class="lg">System data</h2><p class="sm muted" style="line-height:1.55;max-width:70ch">Records are stored in the PostgreSQL database and loaded through the API: ' +
    db.vehicles.length +
    ' vehicles and ' +
    db.transactions.length +
    ' fuel transactions.</p>' +
    '</section>'
  );
}
