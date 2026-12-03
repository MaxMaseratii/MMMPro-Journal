/* Admin · MMM Personal Strategy tab (Dec 3 2026).
   Two SEPARATE pages, no page inside a page:
   1. /admin/personal/  = Max's own private page. New work lands here first.
   2. /mmm-personal/    = what paying members see. It changes only after a "push" (tools/personal-draft.mjs push). */
(function () {
  'use strict';
  var done = false;
  window.MMMStrategy = function () {
    if (done) return; done = true;
    var box = document.getElementById('stx'); if (!box) return;
    var card = 'border:1px solid var(--rule2);border-radius:10px;padding:18px;display:grid;gap:10px;background:var(--sheet,transparent)';
    box.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px">' +
      '<div style="' + card + '"><b style="font-size:17px">1. My personal page · private</b>' +
      '<span style="color:var(--mute);font-size:14px;line-height:1.5">Only your admin login opens it. New tests and new sections go here first. It opens in its own tab, so there is one header only.</span>' +
      '<span style="color:var(--mute);font-size:13.5px"><b>Waiting here, not pushed yet:</b> MMM ONE + MMM Pro Edge on one chart (how to link them + the 6 mix results).</span>' +
      '<a class="btn gold" href="/admin/personal/" target="_blank" rel="noopener">Open my page</a></div>' +
      '<div style="' + card + '"><b style="font-size:17px">2. Members page · what paid users see</b>' +
      '<span style="color:var(--mute);font-size:14px;line-height:1.5">MMM Pro members and page-plan members. It stays as it is until you tell Claude "push my personal page to members".</span>' +
      '<span style="color:var(--mute);font-size:13.5px">Plans: <a href="https://whop.com/checkout/plan_YlacP2u8BmLXz" target="_blank" rel="noopener">MMM Pro $79.99</a> · ' +
      '<a href="https://whop.com/checkout/plan_FmSImcTSTpHtj" target="_blank" rel="noopener">page monthly $10 → $4.99</a> · <a href="https://whop.com/checkout/ch_gEVsCTqdcJjBXO6/" target="_blank" rel="noopener">lifetime $100</a></span>' +
      '<a class="btn" href="/mmm-personal/" target="_blank" rel="noopener">Open the members page</a></div></div>';
  };
})();
