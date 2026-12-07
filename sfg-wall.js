/* Soul Food Gospel Radio - Soul Player Wall + Request tab behaviour.

   Replaces the old inline block that talked to Firebase. Three things changed:
     - posts now come from /api/wall on this same site (the Firebase database stopped
       answering, which is why the Wall showed "Could not load posts")
     - the word filter moved to the server, so it can't be skipped by posting directly
     - the admin password and the station mobile number are gone from this file. Deleting a
       post asks for the admin key, which is held only in Netlify, and remembers it on this
       device so you type it once.

   To unlock delete buttons on a device: open the Wall tab and add ?admin=1 to the URL, or
   just press a delete button and enter the key when asked. ?admin=0 forgets it again. */
(function () {
  /* The player page is served by GitHub Pages (player.soulfoodgospelradio.live), which can't
     run functions, so the Wall API is called on the Netlify site by absolute URL. When the page
     is opened on Netlify itself, the relative path is used instead. */
  var NETLIFY = 'https://hilarious-muffin-668098.netlify.app';
  var API = /netlify\.app$/.test(location.hostname) ? '/api/wall' : NETLIFY + '/api/wall';
  var STORE = 'sfg_wall_key';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function timeAgo(ts) {
    var diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return Math.floor(diff / 86400) + 'd ago';
  }

  /* ---- admin key, kept on this device only ------------------------------ */

  function getKey() {
    try { return sessionStorage.getItem(STORE) || localStorage.getItem(STORE) || ''; }
    catch (e) { return ''; }
  }
  function setKey(k) {
    try { k ? localStorage.setItem(STORE, k) : localStorage.removeItem(STORE); } catch (e) {}
  }
  function isAdmin() { return !!getKey(); }

  (function readAdminFlag() {
    var m = /[?&]admin=([^&]*)/.exec(location.search);
    if (!m) return;
    if (m[1] === '0') { setKey(''); return; }
    if (!getKey()) {
      var k = prompt('Admin key (from Netlify):');
      if (k) setKey(k.trim());
    }
  })();

  /* ---- posts ------------------------------------------------------------- */

  function loadPosts() {
    var el = document.getElementById('wall-posts');
    if (!el) return;
    fetch(API, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (data) {
        var posts = (data && data.posts) || [];
        if (!posts.length) { el.innerHTML = '<div class="wall-empty">No shout outs yet. Be the first!</div>'; return; }
        var admin = isAdmin(), html = '';
        posts.forEach(function (p) {
          var av = esc((p.name || '?').charAt(0).toUpperCase());
          html += '<div class="wall-post">';
          html += '<div class="wall-avatar">' + av + '</div>';
          html += '<div class="wall-content">';
          html += '<div class="wall-name">' + esc(p.name || 'Anonymous');
          if (p.location) html += ' <span class="wall-loc">' + esc(p.location) + '</span>';
          html += '</div>';
          html += '<div class="wall-msg">' + esc(p.msg || '') + '</div>';
          html += '<div class="wall-time">' + timeAgo(p.ts) + '</div>';
          html += '</div>';
          if (admin) html += '<button class="wall-del" onclick="wDel(\'' + esc(p.id) + '\')">&#128465;</button>';
          html += '</div>';
        });
        el.innerHTML = html;
      })
      .catch(function () { el.innerHTML = '<div class="wall-empty">Could not load posts.</div>'; });
  }

  window.submitShout = function () {
    var nameEl = document.getElementById('wall-name');
    var locEl = document.getElementById('wall-loc');
    var msgEl = document.getElementById('wall-msg');
    var blockedEl = document.getElementById('wall-blocked');
    var name = (nameEl || {}).value || '', loc = (locEl || {}).value || '', msg = (msgEl || {}).value || '';
    if (blockedEl) blockedEl.style.display = 'none';
    if (!name.trim() || !msg.trim()) { alert('Please enter your name and message.'); return; }

    fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), location: loc.trim(), msg: msg.trim() })
    })
      .then(function (r) {
        if (r.status === 422) { if (blockedEl) blockedEl.style.display = 'block'; return null; }
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (d) {
          alert(d.error || 'Could not post. Please try again.'); return null;
        });
        return r.json();
      })
      .then(function (ok) {
        if (!ok) return;
        if (nameEl) nameEl.value = '';
        if (locEl) locEl.value = '';
        if (msgEl) msgEl.value = '';
        loadPosts();
      })
      .catch(function () { alert('Could not post. Please try again.'); });
  };

  window.wDel = function (id) {
    var key = getKey();
    if (!key) {
      key = prompt('Admin key (from Netlify):');
      if (!key) return;
      key = key.trim();
    }
    fetch(API + '?id=' + encodeURIComponent(id), { method: 'DELETE', headers: { 'x-sfg-key': key } })
      .then(function (r) {
        if (r.status === 401) { setKey(''); alert('That key was not accepted.'); return; }
        if (!r.ok) { alert('Could not delete post.'); return; }
        setKey(key);
        loadPosts();
      })
      .catch(function () { alert('Could not delete post.'); });
  };

  /* ---- request tab: mailto fallback ------------------------------------- */
  /* The Request form posts to Netlify Forms via AJAX further down the page.
     This stays as the manual fallback if someone calls it. */

  window.sendRequest = function () {
    var v = function (id) { return (document.getElementById(id) || {}).value || ''; };
    var name = v('req-name'), loc = v('req-loc'), song = v('req-song'),
        artist = v('req-artist'), dedicate = v('req-dedicate'), msg = v('req-msg'),
        show = v('req-show') || 'Any show';
    if (!song.trim() || !artist.trim()) { alert('Please enter the Song Title and Artist.'); return; }
    var subject = encodeURIComponent('Track Request: ' + song + ' by ' + artist);
    var body = encodeURIComponent(
      'Track Request for Soul Food Gospel Radio\n' +
      (name ? 'From: ' + name : '') + (loc ? ' (' + loc + ')' : '') + '\n' +
      'Song: ' + song + '\n' +
      'Artist: ' + artist + '\n' +
      (dedicate ? 'Dedicate To: ' + dedicate + '\n' : '') +
      (msg ? 'Message: ' + msg + '\n' : '') +
      'Show: ' + show
    );
    window.location.href = 'mailto:office@soulfoodgospel.com?subject=' + subject + '&body=' + body;
  };

  /* ---- tabs -------------------------------------------------------------- */

  window.showTab = function (name) {
    var allPanels = ['player', 'schedule', 'about', 'request', 'wall'];
    var allBtns = document.querySelectorAll('.tab-btn');
    Array.prototype.forEach.call(allBtns, function (b) { b.classList.remove('active'); });
    allPanels.forEach(function (p) {
      var el = document.getElementById('panel-' + p);
      if (el) { el.classList.remove('active'); el.style.display = ''; }
    });
    var activePanel = document.getElementById('panel-' + name);
    var activeBtn = document.getElementById('tab-' + name);
    if (activePanel) activePanel.classList.add('active');
    if (activeBtn) activeBtn.classList.add('active');
    if (name === 'wall') {
      loadPosts();
      if (window._wallTimer) clearInterval(window._wallTimer);
      window._wallTimer = setInterval(loadPosts, 30000);
    } else if (window._wallTimer) {
      clearInterval(window._wallTimer);
      window._wallTimer = null;
    }
  };
})();
