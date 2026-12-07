/* FuelWise: users.js
   Screen 9: User Management (Admin). */
'use strict';

/* ---- Users ---- */
function vUsers() {
  const me = cur();
  return (
    '<section class="card flush mb"><div class="scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th class="r">Actions</th></tr></thead><tbody>' +
    db.users
      .map(
        (u) =>
          '<tr><td><div style="display:flex;align-items:center;gap:12px"><span class="avatar sm">' +
          initials(u.name) +
          '</span><span class="s">' +
          esc(u.name) +
          (u.id === me.id ? ' <span class="muted xs">(you)</span>' : '') +
          '</span></div></td><td style="color:var(--text-2)">' +
          esc(u.email) +
          '</td><td>' +
          badge(u.role) +
          '</td><td>' +
          badge(u.active ? 'Active' : 'Inactive', u.active ? 'ok' : '') +
          '</td>' +
          '<td><div class="acts"><button class="ibtn" data-act="userEdit" data-id="' +
          u.id +
          '" aria-label="Edit ' +
          esc(u.name) +
          '">' +
          ic('edit', 16) +
          '</button><button class="ibtn ' +
          (u.active ? 'bad' : '') +
          '" data-act="userToggle" data-id="' +
          u.id +
          '" aria-label="' +
          (u.active ? 'Deactivate ' : 'Activate ') +
          esc(u.name) +
          '"' +
          (u.id === me.id ? ' disabled style="opacity:.4;cursor:not-allowed"' : '') +
          '>' +
          ic(u.active ? 'power' : 'check', 16) +
          '</button></div></td></tr>',
      )
      .join('') +
    '</tbody></table></div></section>' +
    '<section class="row" aria-label="Role permissions">' +
    [
      ['Admin', 'Full access, including user accounts, roles and system settings.'],
      [
        'Manager',
        'Manages vehicles, views analytics, forecasts and scenarios, and generates reports.',
      ],
      ['Staff', 'Records fuel transactions and views vehicle records.'],
    ]
      .map(
        (r) =>
          '<div class="card" style="flex:1 1 220px"><h2 style="font-size:15px;margin-bottom:6px">' +
          r[0] +
          '</h2><p class="sm muted" style="line-height:1.55">' +
          r[1] +
          '</p></div>',
      )
      .join('') +
    '</section>'
  );
}
const toolsUsers = () =>
  '<button class="btn primary" data-act="userAdd">' + ic('plus', 16, 2.2) + 'Add User</button>';
function userModal(id) {
  const u = id
    ? db.users.find((x) => x.id === id)
    : { name: '', email: '', role: 'Staff', active: true };
  openModal(
    id ? 'Edit user' : 'Add user',
    '<form id="userForm" data-sub="userSave" data-id="' +
      (id || '') +
      '" class="stack" novalidate><div class="fgrid">' +
      field(
        'Full name',
        'ufName',
        '<input class="inp" id="ufName" value="' + esc(u.name) + '" autocomplete="off">',
      ) +
      field(
        'Email',
        'ufEmail',
        '<input class="inp" id="ufEmail" type="email" value="' +
          esc(u.email) +
          '" autocomplete="off">',
      ) +
      field('Role', 'ufRole', sel('ufRole', ['Admin', 'Manager', 'Staff'], u.role)) +
      field(
        id ? 'New password <small>(optional)</small>' : 'Password',
        'ufPw',
        '<input class="inp" id="ufPw" type="text" autocomplete="off" placeholder="' +
          (id ? 'Leave blank to keep current' : 'At least 6 characters') +
          '">',
      ) +
      '</div><p class="err" id="mErr" role="alert" hidden></p><div class="fact" style="border:0;padding:0"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">' +
      (id ? 'Save changes' : 'Add user') +
      '</button></div></form>',
  );
}
