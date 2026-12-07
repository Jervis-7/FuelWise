/* FuelWise: login.js
   Screen 1: Login. */
'use strict';

function renderLogin() {
  charts = {};
  $('#root').innerHTML =
    '<div class="login"><section class="hero"><div class="brand" style="padding:0">' +
    LOGO(36) +
    '<b style="font-size:24px">Fuel<span>Wise</span></b></div><div><svg width="300" height="190" viewBox="0 0 320 200" role="img" aria-label="Fuel gauge reading three quarters full" style="display:block;margin-bottom:36px;max-width:100%"><path d="M40 180 A120 120 0 0 1 280 180" fill="none" stroke="#FFFFFF" stroke-opacity=".16" stroke-width="14" stroke-linecap="round"/><path d="M40 180 A120 120 0 0 1 236.3 87.5" fill="none" stroke="#F2A31B" stroke-width="14" stroke-linecap="round"/><line x1="160" y1="180" x2="214" y2="114.5" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><circle cx="160" cy="180" r="9" fill="#FFFFFF"/><text x="40" y="198" fill="#9FB3CF" font-size="12" text-anchor="middle" font-family="Inter,sans-serif">E</text><text x="280" y="198" fill="#9FB3CF" font-size="12" text-anchor="middle" font-family="Inter,sans-serif">F</text></svg>' +
    '<p class="eyebrow">Fuel cost analytics</p><h2>Smarter fuel data.<br>Better decisions.</h2><p class="lead">Track consumption, forecast expenses and test price scenarios for your fleet, all in one place.</p></div><p class="copy">© 2026 FuelWise. Fuel Cost Analytics and Decision Support System.</p></section>' +
    '<section class="panel"><form class="lform" id="loginForm" data-sub="login" novalidate><div><h1>Welcome back</h1><p class="muted">Log in to your FuelWise account.</p></div>' +
    field(
      'Email or username',
      'lEmail',
      '<input class="inp" id="lEmail" autocomplete="username" placeholder="name@company.com">',
    ) +
    '<div class="field"><label for="lPw">Password</label><div class="pw"><input id="lPw" type="password" autocomplete="current-password" placeholder="Enter your password"><button type="button" data-act="showPw" aria-label="Show password">Show</button></div></div><p class="err" id="lErr" role="alert" hidden></p><button class="btn primary block" type="submit">Log in</button>' +
    '</form></section></div>';
}
