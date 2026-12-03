/* Soul Food Gospel Radio - Christmas add-on (snow, twinkling lights, scrolling greeting bar).
   Works on the Squarespace site and the Soul Player app.
   Shows automatically from 1 Dec to 6 Jan, then switches itself off. */
(function () {
  var now = new Date(), m = now.getMonth(), d = now.getDate();
  var inSeason = (m === 11) || (m === 0 && d <= 6);
  if (!inSeason && !/[?&]xmas=1/.test(location.search)) return;
  if (window.__sfgXmas) return; window.__sfgXmas = true;

  var me = document.currentScript;
  var MSG = (me && me.getAttribute('data-msg')) || 'Wishing You a Merry Christmas and a Great Start to 2027';
  var BAR = 34, SAFE = 'env(safe-area-inset-top, 0px)', TOP = 'calc(' + SAFE + ' + ' + BAR + 'px)';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GOLD = '#E2B649', RED = '#76191A';

  function ready(fn) { document.body ? fn() : document.addEventListener('DOMContentLoaded', fn); }

  ready(function () {
    var css = document.createElement('style');
    css.textContent =
      '#sfgx-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000}' +
      '#sfgx-lights{position:fixed;top:0;left:0;right:0;height:34px;pointer-events:none;z-index:2147483001}' +
      '#sfgx-lights svg{width:100%;height:100%;display:block;overflow:visible}' +
      '.sfgx-b{animation:sfgxTw 2.4s ease-in-out infinite}' +
      '@keyframes sfgxTw{0%,100%{opacity:1}50%{opacity:.35}}' +
      '#sfgx-bar{position:fixed;top:0;left:0;right:0;height:' + TOP + ';padding-top:' + SAFE + ';box-sizing:border-box;z-index:2147483002;overflow:hidden;' +
      'background:linear-gradient(180deg,#8a1e20,' + RED + ');border-bottom:2px solid ' + GOLD + ';box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
      '#sfgx-track{display:flex;width:max-content;height:100%;align-items:center;animation:sfgxScroll var(--sfgx-dur,40s) linear infinite;will-change:transform}' +
      '#sfgx-track span{display:inline-flex;align-items:center;gap:22px;padding-right:22px;white-space:nowrap;color:#fff;' +
      'font:700 15px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.02em}' +
      '#sfgx-track b{color:' + GOLD + ';font-weight:800}' +
      '#sfgx-track svg{width:15px;height:14px;flex:none}' +
      '@keyframes sfgxScroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
      '#sfgx-lights{top:' + TOP + ' !important}' +
      'html.sfgx-push body{padding-top:' + TOP + ' !important}' +
      'html.sfgx-push #header,html.sfgx-push header.header{top:' + TOP + ' !important}' +
      '@media (max-width:600px){#sfgx-track span{font-size:13px;gap:16px;padding-right:16px}' +
        'html.sfgx-push body{padding-top:calc(' + SAFE + ' + ' + (BAR + 26) + 'px) !important}}' +
      '@media (prefers-reduced-motion: reduce){#sfgx-track{animation:none}}' +
      '@media (prefers-reduced-motion: reduce){.sfgx-b{animation:none}}';
    document.head.appendChild(css);

    /* twinkling lights */
    var wrap = document.createElement('div'); wrap.id = 'sfgx-lights';
    var cols = ['#ff3b3b', GOLD, '#3ddc84', '#ffffff', '#ff3b3b', GOLD, '#4fc3ff'];
    var n = Math.max(10, Math.round(window.innerWidth / 70)), s = '';
    s += '<path d="M0 6 ' ;
    for (var i = 0; i <= n; i++) { var x = (i / n) * 1000; s += 'Q ' + (x - 500 / n) + ' 22 ' + x + ' 6 '; }
    s += '" fill="none" stroke="#2a1a12" stroke-width="2"/>';
    for (var j = 0; j < n; j++) {
      var bx = ((j + 0.5) / n) * 1000, c = cols[j % cols.length], dl = ((j * 0.37) % 2.4).toFixed(2);
      s += '<g class="sfgx-b" style="animation-delay:-' + dl + 's">' +
        '<rect x="' + (bx - 3) + '" y="12" width="6" height="5" rx="1" fill="#3a2a1e"/>' +
        '<ellipse cx="' + bx + '" cy="23" rx="5" ry="7.5" fill="' + c + '" style="filter:drop-shadow(0 0 5px ' + c + ')"/></g>';
    }
    wrap.innerHTML = '<svg viewBox="0 0 1000 34" preserveAspectRatio="none" aria-hidden="true">' + s + '</svg>';
    document.body.appendChild(wrap);

    /* snow */
    if (!reduce) {
      var cv = document.createElement('canvas'); cv.id = 'sfgx-snow'; document.body.appendChild(cv);
      var ctx = cv.getContext('2d'), W, H, dpr = Math.min(2, window.devicePixelRatio || 1), flakes = [];
      function size() { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; }
      size(); addEventListener('resize', size);
      var count = innerWidth < 600 ? 45 : 90;
      for (var k = 0; k < count; k++) flakes.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6,
        v: 0.25 + Math.random() * 0.6, p: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5 });
      var last = 0;
      (function tick(t) {
        requestAnimationFrame(tick);
        if (document.hidden) return;
        var dt = Math.min(50, t - last || 16) / 16; last = t;
        ctx.clearRect(0, 0, W, H);
        for (var q = 0; q < flakes.length; q++) {
          var f = flakes[q];
          f.y += f.v * dt * 0.0016 * (1 + f.r / 3); f.p += 0.01 * dt;
          if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
          ctx.globalAlpha = f.a; ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc((f.x + Math.sin(f.p) * 0.01) * W, f.y * H, f.r * dpr, 0, 6.283); ctx.fill();
        }
      })(0);
    }

    /* scrolling greeting bar */
    var heart = '<svg viewBox="0 0 24 22" aria-hidden="true"><path fill="' + GOLD + '" d="M12 21.5 1.8 11.4A6 6 0 0 1 12 3.3a6 6 0 0 1 10.2 8.1z"/></svg>';
    var bar = document.createElement('div'); bar.id = 'sfgx-bar'; bar.setAttribute('role', 'marquee'); bar.setAttribute('aria-label', MSG);
    var item = '<span><b>' + MSG.replace(/</g, '&lt;') + '</b>' + heart + 'Soul Food Gospel Radio' + heart + '</span>';
    var track = document.createElement('div'); track.id = 'sfgx-track';
    bar.appendChild(track); document.body.appendChild(bar);
    function build() {
      // repeat enough copies to fill twice the screen width, then scroll by half for a seamless loop
      track.innerHTML = item; var w = track.firstChild.offsetWidth || 600;
      var copies = Math.max(2, Math.ceil(innerWidth / w)) * 2, html = '';
      for (var c = 0; c < copies; c++) html += item;
      track.innerHTML = html;
      track.style.setProperty('--sfgx-dur', Math.round((w * copies / 2) / 70) + 's');
    }
    build(); addEventListener('resize', build);
    document.documentElement.classList.add('sfgx-push');
  });
})();
