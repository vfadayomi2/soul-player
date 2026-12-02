/* Soul Food Gospel Radio - Christmas add-on (snow, twinkling lights, greeting).
   Works on the Squarespace site and the Soul Player app.
   Shows automatically from 1 Dec to 6 Jan, then switches itself off. */
(function () {
  var now = new Date(), m = now.getMonth(), d = now.getDate();
  var inSeason = (m === 11) || (m === 0 && d <= 6);
  if (!inSeason && !/[?&]xmas=1/.test(location.search)) return;
  if (window.__sfgXmas) return; window.__sfgXmas = true;

  var me = document.currentScript, greetTop = (me && me.getAttribute('data-top')) || '46';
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
      '#sfgx-hi{position:fixed;left:50%;top:' + greetTop + 'px;transform:translate(-50%,-20px);opacity:0;z-index:2147483002;' +
      'background:rgba(8,6,6,.92);color:#fff;border:1px solid ' + GOLD + ';border-radius:999px;padding:10px 18px 10px 14px;' +
      'font:600 15px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;align-items:center;gap:10px;' +
      'box-shadow:0 8px 30px rgba(0,0,0,.45);transition:all .6s cubic-bezier(.2,.9,.2,1);cursor:pointer;max-width:92vw}' +
      '#sfgx-hi.on{transform:translate(-50%,0);opacity:1}' +
      '#sfgx-hi b{color:' + GOLD + ';font-weight:800}' +
      '#sfgx-hi .x{opacity:.6;font-size:18px;line-height:1;margin-left:4px}' +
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

    /* greeting, once per visit */
    var seen = false; try { seen = sessionStorage.getItem('sfgxHi') === '1'; } catch (e) {}
    if (!seen) {
      var hi = document.createElement('div'); hi.id = 'sfgx-hi'; hi.setAttribute('role', 'status');
      hi.innerHTML = '<span aria-hidden="true">🎄</span><span><b>Merry Christmas</b> from Soul Food Gospel Radio</span><span class="x" aria-label="Close">×</span>';
      document.body.appendChild(hi);
      var close = function () { hi.classList.remove('on'); setTimeout(function () { hi.remove(); }, 700); };
      hi.addEventListener('click', close);
      setTimeout(function () { hi.classList.add('on'); }, 900);
      setTimeout(close, 9000);
      try { sessionStorage.setItem('sfgxHi', '1'); } catch (e) {}
    }
  });
})();
