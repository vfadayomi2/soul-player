/* Soul Food Gospel Radio - listener request ticker.
   Scrolls approved track requests and their dedications across the top of the Soul Player.

   In December it folds its items into the existing Christmas bar (sfg-christmas.js) so there
   is only ever one bar. From 7 January, when the Christmas add-on switches itself off, this
   builds the same bar on its own.

   Data comes from /api/ticker on this same site. Only requests Elder has approved are there.
   Add ?ticker=demo to the URL to preview with sample items without touching the live feed. */
(function () {
  if (window.__sfgTicker) return; window.__sfgTicker = true;

  /* The player page is served by GitHub Pages (player.soulfoodgospelradio.live), which can't
     run functions, so the feed is called on the Netlify site by absolute URL. When the page is
     opened on Netlify itself, the relative path is used instead. */
  var NETLIFY = 'https://hilarious-muffin-668098.netlify.app';
  var FEED = /netlify\.app$/.test(location.hostname) ? '/api/ticker' : NETLIFY + '/api/ticker';
  var REFRESH = 5 * 60 * 1000;          // re-check for new approved requests every 5 minutes
  var GOLD = '#E2B649', RED = '#76191A';
  var BAR = 34, SAFE = 'env(safe-area-inset-top, 0px)', TOP = 'calc(' + SAFE + ' + ' + BAR + 'px)';
  var items = [];                        // rendered HTML for each request
  var ownBar = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* "Valentine Fadayomi" -> "Valentine", but a handle or a name people are known by stays
     whole: "DJ Ms Elle", "Daddy Ray", "Sister Grace". Getting a listener's name wrong on a
     public bar is worse than showing one word too many, so anything that opens with one of
     these is left exactly as the listener typed it. */
  var KEEP_WHOLE = /^(dj|mc|sis|sister|bro|brother|pastor|elder|minister|lady|rev|deacon|evangelist|prophet|apostle|bishop|mother|mama|mum|mummy|papa|daddy|dad|auntie|aunty|aunt|uncle|big|lil|little|baby|mr|mrs|miss|ms|dr)\b/i;

  function firstName(name) {
    var n = String(name || '').trim();
    if (!n) return '';
    if (KEEP_WHOLE.test(n)) return n;
    var parts = n.split(/\s+/);
    // "Ray H" -> "Ray": a trailing initial is dropped, anything longer is kept
    if (parts.length === 2 && /^[A-Za-z]\.?$/.test(parts[1])) return parts[0];
    return parts[0];
  }

  /* "Borehamwood Hertfordshire" is long for a bar - keep the town, drop the county. */
  function town(loc) {
    var t = String(loc || '').trim().split(/\s*,\s*/)[0];
    return t.split(/\s+/).slice(0, 2).join(' ');
  }

  var note = '<svg viewBox="0 0 24 22" aria-hidden="true"><path fill="' + GOLD +
    '" d="M9 18.5a3 3 0 1 1-2-2.83V4l12-2.5v12.9a3 3 0 1 1-2-2.83V5.9L9 7.6z"/></svg>';

  function render(r) {
    var who = firstName(r.name), where = town(r.town || r.location);
    var line = '<b>' + esc(r.song) + '</b>';
    if (r.artist) line += ' &mdash; ' + esc(r.artist);
    if (who) line += ' &middot; for ' + esc(who) + (where ? ' in ' + esc(where) : '');
    if (r.dedication) line += ' &middot; dedicated to ' + esc(r.dedication);
    return '<span>' + note + line + '</span>';
  }

  /* ---- in season: fold our items into the Christmas bar ------------------ */

  function joinChristmasBar(track) {
    var greeting = track.getAttribute('data-sfgx-item');
    if (!greeting) {                      // stash the original greeting the first time through
      greeting = (track.firstChild && track.firstChild.outerHTML) || '';
      track.setAttribute('data-sfgx-item', greeting);
    }
    var unit = greeting + items.join('');
    if (!unit) return;

    track.innerHTML = unit;
    var w = track.scrollWidth || 600;
    var copies = Math.max(2, Math.ceil(innerWidth / w)) * 2, html = '';
    for (var c = 0; c < copies; c++) html += unit;
    track.innerHTML = html;
    track.style.setProperty('--sfgx-dur', Math.round((w * copies / 2) / 70) + 's');
  }

  /* ---- out of season: our own bar, same look ---------------------------- */

  function buildOwnBar() {
    if (ownBar) return ownBar;
    var css = document.createElement('style');
    css.textContent =
      '#sfgt-bar{position:fixed;top:0;left:0;right:0;height:' + TOP + ';padding-top:' + SAFE + ';box-sizing:border-box;' +
      'z-index:2147483002;overflow:hidden;background:linear-gradient(180deg,#8a1e20,' + RED + ');' +
      'border-bottom:2px solid ' + GOLD + ';box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
      '#sfgt-track{display:flex;width:max-content;height:100%;align-items:center;' +
      'animation:sfgtScroll var(--sfgt-dur,40s) linear infinite;will-change:transform}' +
      '#sfgt-track span{display:inline-flex;align-items:center;gap:22px;padding-right:22px;white-space:nowrap;' +
      'color:#fff;font:700 15px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.02em}' +
      '#sfgt-track b{color:' + GOLD + ';font-weight:800}' +
      '#sfgt-track svg{width:15px;height:14px;flex:none}' +
      '@keyframes sfgtScroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
      'html.sfgt-push body{padding-top:' + TOP + ' !important}' +
      'html.sfgt-push #header,html.sfgt-push header.header{top:' + TOP + ' !important}' +
      '@media (max-width:600px){#sfgt-track span{font-size:13px;gap:16px;padding-right:16px}}' +
      '@media (prefers-reduced-motion: reduce){#sfgt-track{animation:none}}';
    document.head.appendChild(css);

    ownBar = document.createElement('div');
    ownBar.id = 'sfgt-bar';
    ownBar.setAttribute('role', 'marquee');
    ownBar.setAttribute('aria-label', 'Listener track requests');
    ownBar.innerHTML = '<div id="sfgt-track"></div>';
    document.body.appendChild(ownBar);
    return ownBar;
  }

  function paintOwnBar() {
    if (!items.length) {                  // nothing approved - show no empty bar at all
      if (ownBar) { ownBar.remove(); ownBar = null; document.documentElement.classList.remove('sfgt-push'); }
      return;
    }
    buildOwnBar();
    document.documentElement.classList.add('sfgt-push');
    var track = ownBar.firstChild, unit = items.join('');
    track.innerHTML = unit;
    var w = track.scrollWidth || 600;
    var copies = Math.max(2, Math.ceil(innerWidth / w)) * 2, html = '';
    for (var c = 0; c < copies; c++) html += unit;
    track.innerHTML = html;
    track.style.setProperty('--sfgt-dur', Math.round((w * copies / 2) / 70) + 's');
  }

  function paint() {
    var track = document.getElementById('sfgx-track');
    if (track) {                          // Christmas bar is up - ride along with it
      if (ownBar) { ownBar.remove(); ownBar = null; document.documentElement.classList.remove('sfgt-push'); }
      joinChristmasBar(track);
    } else {
      paintOwnBar();
    }
  }

  /* ---- feed -------------------------------------------------------------- */

  var DEMO = [{ song: "That's What The Pain Taught Me", artist: 'Blu Monroe', name: 'DJ Ms Elle',
                town: 'Borehamwood', dedication: 'Myself and all those who experienced the same' }];

  function load() {
    if (/[?&]ticker=demo/.test(location.search)) {
      items = DEMO.map(render); paint(); return;
    }
    fetch(FEED, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var list = (data && data.items) || [];
        items = list.filter(function (r) { return r && r.song; }).map(render);
        paint();
      })
      .catch(function () { /* feed down: leave whatever is on screen, try again next refresh */ });
  }

  function start() {
    load();
    setInterval(load, REFRESH);
    addEventListener('resize', paint);
    // the Christmas script rebuilds its own track on resize; repaint just after so ours survives
    addEventListener('resize', function () { setTimeout(paint, 60); });
  }

  document.body ? start() : document.addEventListener('DOMContentLoaded', start);
})();
