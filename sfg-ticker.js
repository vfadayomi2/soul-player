/* Soul Food Gospel Radio - listener ticker.
   Scrolls approved track requests and listener shout-outs across the top of the page.

   Runs on both the Soul Player (player.soulfoodgospelradio.live) and the Squarespace site
   (soulfoodgospelradio.live / soulfoodgospel.com). Where the Christmas bar is present it folds
   its items into that bar so there is only ever one strip; from 7 January, when the Christmas
   add-on switches itself off, it builds the same bar on its own.

   WHY THE MOTION IS DRIVEN IN JS RATHER THAN BY A CSS ANIMATION
   A CSS transform animation puts the whole strip on the GPU as one texture. With several
   requests in the loop the strip runs to many thousands of pixels, and on a 3x iPhone screen
   that overshoots iOS Safari's texture limit, so Safari rasterises it at reduced resolution and
   scales it up - the text goes soft while the rest of the page stays sharp. Scrolling the strip
   instead means the browser only ever paints the sliver actually on screen, at native
   resolution, so the text stays crisp however many items are in the loop.

   Add ?ticker=demo to the URL to preview with sample content without touching the live feed. */
(function () {
  if (window.__sfgTicker) return; window.__sfgTicker = true;

  var NETLIFY = 'https://hilarious-muffin-668098.netlify.app';
  var local = /netlify\.app$/.test(location.hostname);
  var FEED_REQUESTS = (local ? '' : NETLIFY) + '/api/ticker';
  var FEED_SHOUTS   = (local ? '' : NETLIFY) + '/api/wall';

  var REFRESH   = 5 * 60 * 1000;  // re-check both feeds every 5 minutes
  var SPEED     = 70;             // pixels per second
  var MAX_SHOUTS = 6;             // newest shout-outs to include
  var GOLD = '#E2B649', RED = '#76191A';
  var BAR = 34, SAFE = 'env(safe-area-inset-top, 0px)', TOP = 'calc(' + SAFE + ' + ' + BAR + 'px)';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var items = [];      // rendered HTML for each ticker entry
  var ownBar = null;   // our bar, when there is no Christmas bar to join
  var running = null;  // { bar, track, unit } currently being scrolled

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* "Valentine Fadayomi" -> "Valentine", but a handle or a name people are known by stays
     whole: "DJ Ms Elle", "Daddy Ray", "Sister Grace". Getting a listener's name wrong on a
     public bar is worse than showing one word too many. */
  var KEEP_WHOLE = /^(dj|mc|sis|sister|bro|brother|pastor|elder|minister|lady|rev|deacon|evangelist|prophet|apostle|bishop|mother|mama|mum|mummy|papa|daddy|dad|auntie|aunty|aunt|uncle|big|lil|little|baby|mr|mrs|miss|ms|dr)\b/i;

  function firstName(name) {
    var n = String(name || '').trim();
    if (!n) return '';
    if (KEEP_WHOLE.test(n)) return n;
    return n.split(/\s+/)[0];
  }

  /* "Birmingham/ UK" or "Borehamwood Hertfordshire" -> "Birmingham" / "Borehamwood" */
  function town(loc) {
    var t = String(loc || '').trim().split(/\s*[,/]\s*/)[0];
    return t.split(/\s+/).slice(0, 2).join(' ');
  }

  var NOTE = '<svg viewBox="0 0 24 22" aria-hidden="true"><path fill="' + GOLD +
    '" d="M9 18.5a3 3 0 1 1-2-2.83V4l12-2.5v12.9a3 3 0 1 1-2-2.83V5.9L9 7.6z"/></svg>';
  var QUOTE = '<svg viewBox="0 0 24 22" aria-hidden="true"><path fill="' + GOLD +
    '" d="M3 3h8v8H6.5c0 2.2 1.3 3.4 3.5 3.6V19C5.6 18.7 3 15.6 3 10.6zm11 0h8v8h-4.5c0 2.2 1.3 3.4 3.5 3.6V19c-4.4-.3-7-3.4-7-8.4z"/></svg>';

  function renderRequest(r) {
    var who = firstName(r.name), where = town(r.town || r.location);
    var line = '<b>' + esc(r.song) + '</b>';
    if (r.artist) line += ' &mdash; ' + esc(r.artist);
    if (who) line += ' &middot; for ' + esc(who) + (where ? ' in ' + esc(where) : '');
    if (r.dedication) line += ' &middot; dedicated to ' + esc(r.dedication);
    return '<span>' + NOTE + line + '</span>';
  }

  function renderShout(p) {
    var who = firstName(p.name), where = town(p.location);
    var line = '&ldquo;' + esc(p.msg) + '&rdquo;';
    if (who) line += ' &middot; <b>' + esc(who) + (where ? ' in ' + esc(where) : '') + '</b>';
    return '<span>' + QUOTE + line + '</span>';
  }

  /* ---- motion ------------------------------------------------------------ */

  function stop() {
    if (running && running.raf) cancelAnimationFrame(running.raf);
    running = null;
  }

  /* Lay out two copies of the content and scroll through one copy's width, so the hand-off
     back to the start is invisible. */
  function animate(bar, track, unitHtml) {
    stop();
    if (!unitHtml) return;

    track.style.animation = 'none';          // take over from any CSS animation on this track
    track.style.willChange = 'auto';
    track.style.transform = 'none';
    bar.style.overflow = 'hidden';

    track.innerHTML = unitHtml;
    var unit = track.scrollWidth;
    if (!unit) return;
    track.innerHTML = unitHtml + unitHtml;   // two copies is all a seamless loop needs

    var pos = 0, last = 0;
    running = { bar: bar, track: track, unit: unit, raf: 0 };

    if (reduce) { bar.scrollLeft = 0; return; }   // honour reduced-motion: show it, don't move it

    running.raf = requestAnimationFrame(function tick(t) {
      running.raf = requestAnimationFrame(tick);
      if (!last) { last = t; return; }
      var dt = Math.min(100, t - last); last = t;
      if (document.hidden) return;             // don't burn battery in a background tab
      pos += SPEED * dt / 1000;
      if (pos >= unit) pos -= unit;
      bar.scrollLeft = pos;
    });
  }

  /* ---- in season: fold into the Christmas bar ---------------------------- */

  function joinChristmasBar(bar, track) {
    var greeting = track.getAttribute('data-sfgx-item');
    if (!greeting) {                          // stash the original greeting the first time through
      greeting = (track.firstChild && track.firstChild.outerHTML) || '';
      track.setAttribute('data-sfgx-item', greeting);
    }
    animate(bar, track, greeting + items.join(''));
  }

  /* ---- out of season: our own bar, same look ---------------------------- */

  function buildOwnBar() {
    if (ownBar) return ownBar;
    var css = document.createElement('style');
    css.textContent =
      '#sfgt-bar{position:fixed;top:0;left:0;right:0;height:' + TOP + ';padding-top:' + SAFE + ';' +
      'box-sizing:border-box;z-index:2147483002;overflow:hidden;' +
      'background:linear-gradient(180deg,#8a1e20,' + RED + ');border-bottom:2px solid ' + GOLD + ';' +
      'box-shadow:0 2px 10px rgba(0,0,0,.35);-webkit-overflow-scrolling:auto}' +
      '#sfgt-bar::-webkit-scrollbar{display:none}' +
      '#sfgt-track{display:flex;width:max-content;height:100%;align-items:center}' +
      '#sfgt-track span{display:inline-flex;align-items:center;gap:22px;padding-right:22px;' +
      'white-space:nowrap;color:#fff;letter-spacing:.02em;' +
      'font:700 15px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
      '-webkit-font-smoothing:antialiased}' +
      '#sfgt-track b{color:' + GOLD + ';font-weight:800}' +
      '#sfgt-track svg{width:15px;height:14px;flex:none}' +
      'html.sfgt-push body{padding-top:' + TOP + ' !important}' +
      'html.sfgt-push #header,html.sfgt-push header.header{top:' + TOP + ' !important}' +
      '@media (max-width:600px){#sfgt-track span{font-size:13px;gap:16px;padding-right:16px}}';
    document.head.appendChild(css);

    ownBar = document.createElement('div');
    ownBar.id = 'sfgt-bar';
    ownBar.setAttribute('role', 'marquee');
    ownBar.setAttribute('aria-label', 'Listener requests and shout-outs');
    ownBar.innerHTML = '<div id="sfgt-track"></div>';
    document.body.appendChild(ownBar);
    return ownBar;
  }

  function removeOwnBar() {
    if (!ownBar) return;
    stop();
    ownBar.remove(); ownBar = null;
    document.documentElement.classList.remove('sfgt-push');
  }

  function paint() {
    var xmasTrack = document.getElementById('sfgx-track');
    var xmasBar = document.getElementById('sfgx-bar');
    if (xmasTrack && xmasBar) {               // Christmas bar is up: ride along with it
      removeOwnBar();
      joinChristmasBar(xmasBar, xmasTrack);
      return;
    }
    if (!items.length) { removeOwnBar(); return; }   // nothing to show: no empty bar
    buildOwnBar();
    document.documentElement.classList.add('sfgt-push');
    animate(ownBar, ownBar.firstChild, items.join(''));
  }

  /* ---- feeds -------------------------------------------------------------- */

  var DEMO_REQ = [{ song: "That's What The Pain Taught Me", artist: 'Blu Monroe', name: 'DJ Ms Elle',
                    town: 'Borehamwood', dedication: 'Myself and all those who experienced the same' }];
  var DEMO_SHOUT = [{ name: 'Emerald', location: 'Hackney', msg: 'I finally made it here' }];

  function getJSON(url) {
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* Requests first, then shout-outs, so the thing people asked for leads. */
  function build(reqs, shouts) {
    var out = [];
    (reqs || []).forEach(function (r) { if (r && r.song) out.push(renderRequest(r)); });
    (shouts || []).slice(0, MAX_SHOUTS).forEach(function (p) {
      if (p && p.msg) out.push(renderShout(p));
    });
    return out;
  }

  function load() {
    if (/[?&]ticker=demo/.test(location.search)) {
      items = build(DEMO_REQ, DEMO_SHOUT); paint(); return;
    }
    Promise.all([getJSON(FEED_REQUESTS), getJSON(FEED_SHOUTS)]).then(function (res) {
      var reqs = (res[0] && res[0].items) || [];
      var shouts = (res[1] && res[1].posts) || [];
      if (!res[0] && !res[1]) return;        // both feeds down: leave what is on screen
      items = build(reqs, shouts);
      paint();
    });
  }

  function start() {
    load();
    setInterval(load, REFRESH);
    var t;
    addEventListener('resize', function () { clearTimeout(t); t = setTimeout(paint, 150); });
    // the Christmas script rebuilds its own track on resize; repaint just after so ours survives
    addEventListener('orientationchange', function () { setTimeout(paint, 250); });
  }

  document.body ? start() : document.addEventListener('DOMContentLoaded', start);
})();
