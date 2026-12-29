/*
 * Solux Tafel – reine Anzeige für ein Wand-Tablet im Querformat (Home Assistant Webseiten-Karte, Fully Kiosk).
 * Drei Sonnen nebeneinander, Uhr, Sonnenhöhe, Wetter/Seeing/Wind und Newsroom. Antippen einer Sonne öffnet die Großansicht. Kein Push.
 * Nutzt die Datenanbindung der Handy-Version (api-web.js) und deren Bildbearbeitung (common.js) unverändert mit.
 * Optional in der Adresse: ?lat=50.28&lon=9.8&name=Ort  (Standort für Sonnenhöhe und Wetter)
 */
(function () {
  'use strict';
  var api = window.solux, A = window.SoluxAstro, U = window.SoluxUI, S = window.SoluxSeeing, V = window.SoluxViewer;
  var fmt = U.fmt, esc = U.esc;
  var $ = function (s) { return document.querySelector(s); };
  var KINDS = ['wl', 'ca', 'ha'];
  var state = { cfg: null, news: null, suns: {} };

  function showErr(msg) { var e = $('#err'); e.textContent = 'Solux Tafel: ' + msg; e.hidden = false; }
  window.addEventListener('error', function (e) { showErr((e && e.message) || 'Skriptfehler'); });
  window.addEventListener('unhandledrejection', function (e) { showErr((e && e.reason && e.reason.message) || 'Fehler beim Laden'); });

  /* ---------- Uhr und Kopfzeile ---------- */
  function tick() {
    var d = new Date();
    $('#clock').textContent = fmt.hm.format(d);
    $('#date').textContent = fmt.date.format(d);
  }

  /* ---------- Sonnen ---------- */
  function canvasSize(cv) {
    var box = cv.parentNode.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var css = Math.floor(Math.min(box.width, box.height));
    return { css: css, px: Math.max(200, Math.min(1400, Math.round(css * dpr))) };
  }

  function loadSun(kind) {
    var sec = document.querySelector('.sun[data-k="' + kind + '"]'), cv = sec.querySelector('canvas'), load = sec.querySelector('.load');
    return api.sunImage(kind).then(function (sun) {
      return new Promise(function (res, rej) {
        var img = new Image();
        img.onload = function () { res({ sun: sun, img: img }); };
        img.onerror = function () { rej(new Error('Bild nicht ladbar')); };
        img.src = sun.url || sun.dataUrl;
      });
    }).then(function (r) {
      var when = new Date(r.sun.date);
      return Promise.all([api.regions(r.sun.date).catch(function () { return { regions: [] }; }), api.flares(when.getTime() - 2 * 86400000).catch(function () { return []; })]).then(function (x) {
        state.suns[kind] = { sun: r.sun, img: r.img, regions: x[0].regions || [], flares: x[1] || [], canvas: null };
        draw(kind);
        load.hidden = true;
        sec.querySelector('.cap').textContent = fmt.utcDate(when) + ' ' + fmt.utcHM(when) + ' · ' + r.sun.label;
        if (kind === 'wl') renderRegions(x[0].regions || []);
      });
    }).catch(function (e) {
      load.hidden = false; load.textContent = 'nicht erreichbar – neuer Versuch in Kürze';
      setTimeout(function () { loadSun(kind); }, 120000);
    });
  }

  function draw(kind) {
    var s = state.suns[kind]; if (!s) return;
    var sec = document.querySelector('.sun[data-k="' + kind + '"]'), cv = sec.querySelector('canvas');
    var sz = canvasSize(cv); if (sz.css < 50) return;
    cv.width = cv.height = sz.px; cv.style.width = cv.style.height = sz.css + 'px';
    var W = sz.px, x = cv.getContext('2d');
    // Bild aufbereiten wie am Handy (einmal je Bild und Größe)
    if (!s.canvas || s.canvas.width !== W) s.canvas = U.tintSun(s.img, kind, W, (s.sun.radiusPx * 1024) / (s.sun.size || 1024));
    x.fillStyle = '#000'; x.fillRect(0, 0, W, W);
    var Z = 0.9; x.drawImage(s.canvas, W * (1 - Z) / 2, W * (1 - Z) / 2, W * Z, W * Z);
    var c = W / 2, R = s.sun.radiusPx * (W / s.sun.size) * Z;
    // Beschriftung (Regionen, Flares) wie in der Großansicht
    var when = new Date(s.sun.date).getTime(), ms = V ? V.markersFrom(s.regions, s.flares, kind, when) : [];
    var fs = Math.max(10, Math.round(W * 0.032));
    x.font = '600 ' + fs + 'px Menlo, Consolas, "Roboto Mono", monospace'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    var placed = [];
    ms.forEach(function (m) {
      var px = c + m.x * R, py = c - m.y * R;
      if (m.type === 'flare') {
        var rr = fs * (m.big ? 0.9 : 0.65);
        x.strokeStyle = m.color; x.lineWidth = Math.max(1.5, W / 400); x.beginPath();
        for (var k = 0; k < 8; k++) { var a = (k * Math.PI) / 4, r1 = k % 2 ? rr * 0.45 : rr; x.moveTo(px, py); x.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); }
        x.stroke(); return;
      }
      var ang = Math.atan2(m.y || 0.001, m.x || 0.001), off = R * 0.1;
      var lx = px + Math.cos(ang) * off, ly = py - Math.sin(ang) * off, tw = x.measureText(m.label).width;
      for (var t = 0; t < 6 && placed.some(function (q) { return Math.abs(q.x - lx) < tw + 4 && Math.abs(q.y - ly) < fs * 1.15; }); t++) ly += fs * 1.15 * (m.y > 0 ? -1 : 1);
      placed.push({ x: lx, y: ly });
      var tx = Math.max(2, Math.min(W - tw - 2, lx < px ? lx - tw - 3 : lx + 3));
      x.globalAlpha = m.type === 'spots' ? 1 : 0.85;
      x.strokeStyle = m.color; x.lineWidth = Math.max(1, W / 600);
      x.beginPath(); x.moveTo(px + (lx - px) * 0.35, py + (ly - py) * 0.35); x.lineTo(lx, ly); x.stroke();
      x.lineWidth = Math.max(3, fs * 0.28); x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(m.label, tx, ly);
      x.fillStyle = m.color; x.fillText(m.label, tx, ly);
      x.globalAlpha = 1;
    });
    // erwartete Rückkehrer am Ostrand
    var items = (state.news && state.news.items) || [];
    items.forEach(function (i) {
      if (i.kind !== 'return' || !i.ret || i.ret.returnedAs || Math.abs(i.ret.returnAt - when) > 2 * 86400000) return;
      var p = A.heliographicToDisk(i.ret.lat, -86, A.solarOrientation(new Date(when)).B0), px = c + p.x * R, py = c - p.y * R, rr = W * 0.022;
      x.strokeStyle = i.ret.hot ? '#ff9a3c' : 'rgba(243,181,68,.8)'; x.lineWidth = Math.max(1, W / 300);
      x.setLineDash([W / 160, W / 220]); x.beginPath(); x.arc(px, py, rr, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      var lab = '↺ ' + i.ret.region; x.textAlign = 'right';
      x.lineWidth = Math.max(3, fs * 0.28); x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(lab, Math.max(x.measureText(lab).width + 2, px - rr - 4), py);
      x.fillStyle = i.ret.hot ? '#ffb27a' : '#f3b544'; x.fillText(lab, Math.max(x.measureText(lab).width + 2, px - rr - 4), py); x.textAlign = 'left';
    });
    // Himmelsrichtungen
    x.fillStyle = '#5f5b56'; x.font = '600 ' + Math.round(fs * 0.85) + 'px Menlo, monospace'; x.textAlign = 'center';
    x.fillText('N', c, W * 0.025 + fs * 0.4); x.textAlign = 'left'; x.fillText('O', W * 0.01, c + fs * 2.2);
  }

  /* ---------- Großansicht: Sonne antippen (zoomen mit zwei Fingern, × schließt) ---------- */
  var LABEL = { wl: 'Weißlicht', ca: 'Kalzium', ha: 'H-Alpha' }, big = null, bigTimer = null;
  function openBig(kind) {
    var s = state.suns[kind]; if (!s || !V || (big && big.open)) return;
    var when = new Date(s.sun.date).getTime();
    var v = big = V.open({ title: 'Sonne · ' + LABEL[kind], sub: fmt.utcDate(when) + ' ' + fmt.utcHM(when) + ' · ' + s.sun.label, canvas: s.canvas, markers: V.markersFrom(s.regions, s.flares, kind, when), onClose: function () { clearTimeout(bigTimer); document.removeEventListener('pointerdown', idle, true); } });
    // Wandanzeige: nach 3 Minuten ohne Berührung zurück zur Übersicht
    function idle() { clearTimeout(bigTimer); bigTimer = setTimeout(function () { if (v.open) v.close(); }, 180000); }
    idle(); document.addEventListener('pointerdown', idle, true);
    api.sunImage(kind, s.sun.date, 2048).then(function (b) {
      return new Promise(function (res, rej) { var img = new Image(); img.onload = function () { res({ b: b, img: img }); }; img.onerror = rej; img.src = b.url; });
    }).then(function (r) { if (v.open) v.setImage(U.tintSun(r.img, kind, 2048, (r.b.radiusPx * 1024) / r.b.size)); })
      .catch(function () { if (v.open) v.fail('Hochaufgelöstes Bild nicht verfügbar'); });
  }
  KINDS.forEach(function (k) {
    document.querySelector('.sun[data-k="' + k + '"] canvas').addEventListener('click', function () { openBig(k); });
  });

  function renderRegions(regions) {
    var list = regions.filter(function (r) { return r.type === 'spots'; });
    var M = window.SoluxMcIntosh;
    $('#regs').innerHTML = list.length ? list.slice(0, 12).map(function (r) {
      return '<span><b>' + r.region + '</b>' + esc(r.spotClass || '') + ' ' + esc((M && M.magSymbol(r.magClass)) || '') + '</span>';
    }).join('') : '<span>keine nummerierten Fleckengruppen</span>';
  }

  /* ---------- Sonnenhöhe ---------- */
  function drawAltitude() {
    if (!state.cfg) return;
    var loc = state.cfg.location, lat = loc.lat, lon = loc.lon;
    var W = 420, H = 130, pl = 30, pr = 8, pt = 10, pb = 18, ymin = -10, ymax = 70;
    var now = new Date(), y0 = now.getFullYear();
    var X = function (h) { return pl + ((W - pl - pr) * h) / 24; };
    var Y = function (a) { return pt + ((H - pt - pb) * (ymax - Math.max(ymin, Math.min(ymax, a)))) / (ymax - ymin); };
    var curve = function (day) { var p = ''; for (var m = 0; m <= 1440; m += 10) { var d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m); p += (m ? 'L' : 'M') + X(m / 60).toFixed(1) + ',' + Y(A.sunAltAz(d, lat, lon).alt).toFixed(1); } return p; };
    var ev = A.seasonEvents(y0), today = new Date(y0, now.getMonth(), now.getDate());
    var maxA = -90, maxH = 0, rise = null, set = null, prev = null;
    for (var m = 0; m <= 1440; m += 2) {
      var a = A.sunAltAz(new Date(y0, now.getMonth(), now.getDate(), 0, m), lat, lon).alt;
      if (a > maxA) { maxA = a; maxH = m / 60; }
      if (prev != null && prev < -0.833 && a >= -0.833) rise = m / 60;
      if (prev != null && prev >= -0.833 && a < -0.833) set = m / 60;
      prev = a;
    }
    var cur = A.sunAltAz(now, lat, lon).alt, hn = now.getHours() + now.getMinutes() / 60;
    var hm = function (h) { return h == null ? '–' : String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.round((h % 1) * 60) % 60).padStart(2, '0'); };
    var g = '';
    [0, 20, 40, 60].forEach(function (v) { g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + (v ? '#1c1c20' : '#3a3a40') + '"/><text x="' + (pl - 5) + '" y="' + (Y(v) + 3) + '" fill="#5f5b56" font-size="9" text-anchor="end" font-family="Menlo, monospace">' + v + '°</text>'; });
    [0, 6, 12, 18, 24].forEach(function (h) { g += '<text x="' + X(h) + '" y="' + (H - 5) + '" fill="#5f5b56" font-size="9" text-anchor="middle" font-family="Menlo, monospace">' + String(h).padStart(2, '0') + '</text>'; });
    g += '<path d="' + curve(ev[1].date) + '" fill="none" stroke="#f3b544" stroke-opacity=".3" stroke-dasharray="3 3"/>';
    g += '<path d="' + curve(ev[3].date) + '" fill="none" stroke="#7fa7d9" stroke-opacity=".4" stroke-dasharray="3 3"/>';
    var tp = curve(today);
    g += '<clipPath id="above"><rect x="0" y="0" width="' + W + '" height="' + Y(0) + '"/></clipPath><path d="' + tp + 'L' + X(24) + ',' + Y(0) + 'L' + X(0) + ',' + Y(0) + 'Z" fill="#f3b544" fill-opacity=".14" clip-path="url(#above)"/>';
    g += '<path d="' + tp + '" fill="none" stroke="#f3b544" stroke-width="2"/>';
    g += '<line x1="' + X(hn) + '" x2="' + X(hn) + '" y1="' + pt + '" y2="' + (H - pb) + '" stroke="#ece8e1" stroke-opacity=".25"/>';
    g += '<circle cx="' + X(hn) + '" cy="' + Y(cur) + '" r="5" fill="' + (cur > 0 ? '#ffd77a' : '#3a3a40') + '" stroke="#000" stroke-width="2"/>';
    g += '<text x="' + (W - pr) + '" y="' + (pt + 7) + '" fill="#ece8e1" font-size="10.5" text-anchor="end" font-weight="600">jetzt ' + fmt.num(cur) + '° · max ' + fmt.num(maxA) + '° um ' + hm(maxH) + '</text>';
    g += '<text x="' + (W - pr) + '" y="' + (pt + 19) + '" fill="#8e8a83" font-size="9.5" text-anchor="end">Aufgang ' + hm(rise) + ' · Untergang ' + hm(set) + '</text>';
    $('#altSvg').innerHTML = g;
    var s = A.currentSeason(now);
    $('#season').innerHTML = '<span>' + esc(s.season) + ' · ' + esc(loc.name) + '</span><span>' + s.daysToNext + ' Tage bis ' + esc(s.next.name) + '</span>';
    var o = A.solarOrientation(now);
    $('#ephem').innerHTML = 'P ' + (o.P >= 0 ? '+' : '') + fmt.num(o.P) + '° · B₀ ' + (o.B0 >= 0 ? '+' : '') + fmt.num(o.B0, 2) + '° · L₀ ' + fmt.num(o.L0) + '° · CR ' + A.carringtonRotation(now);
  }

  /* ---------- Wetter / Seeing / Wind ---------- */
  function setSt(id, lv, txt) { var b = $(id); b.className = 'st ' + lv; b.querySelector('small').textContent = txt; }
  function loadWeather() {
    return api.weather().then(function (w) {
      var c = w.current;
      if (c.precip > 0.05) setSt('#stWeather', 'bad', 'Niederschlag');
      else if (c.cloud < 20) setSt('#stWeather', 'ok', 'klar · ' + Math.round(c.cloud) + ' %');
      else if (c.cloud <= 70) setSt('#stWeather', 'warn', 'Sonne/Wolken · ' + Math.round(c.cloud) + ' %');
      else setSt('#stWeather', 'bad', 'bedeckt · ' + Math.round(c.cloud) + ' %');
      var v = Math.max(c.wind, (c.gust || 0) * 0.6);
      setSt('#stWind', v < 1.6 ? 'ok' : v <= 5.4 ? 'warn' : 'bad', (v < 1.6 ? 'windstill' : v <= 5.4 ? 'leicht' : 'windig') + ' · ' + fmt.num(c.wind) + ' m/s');
      if (w.seeing && w.seeing.value != null) {
        var r = S.rating(w.seeing.value);
        setSt('#stSeeing', w.seeing.isForecast ? 'off' : r.level, w.seeing.isForecast ? fmt.num(w.seeing.value) + '″ (Prog.)' : r.label + ' · ' + fmt.num(w.seeing.value) + '″');
      } else setSt('#stSeeing', 'off', 'Sonne zu tief');
    }).catch(function () { ['#stWeather', '#stSeeing', '#stWind'].forEach(function (id) { setSt(id, 'off', 'offline'); }); });
  }

  /* ---------- Newsroom ---------- */
  function loadNews() {
    return api.news().then(function (n) {
      state.news = n;
      $('#news').innerHTML = (n.items || []).slice(0, 5).map(function (i) {
        return '<li><i class="' + esc(i.level) + '"></i><p>' + esc(i.title) + '<small>' + esc(i.detail) + ' · ' + esc(fmt.ago(i.time)) + '</small></p></li>';
      }).join('') || '<li><p>Keine aktuellen Meldungen.</p></li>';
      $('#stand').textContent = n.updated ? 'Stand ' + fmt.hm.format(new Date(n.updated)) : '';
      KINDS.forEach(draw); // Rückkehrer-Markierung aktualisieren
    }).catch(function () { /* offline: alter Stand bleibt stehen */ });
  }

  /* ---------- Start ---------- */
  function start() {
    var q = new URLSearchParams(location.search), lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon'));
    var p = (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) ? api.setConfig({ location: { lat: lat, lon: lon, name: q.get('name') || 'Standort' } }) : Promise.resolve();
    p.then(function () { return api.getConfig(); }).then(function (cfg) {
      state.cfg = cfg;
      tick(); setInterval(tick, 1000);
      drawAltitude(); setInterval(drawAltitude, 60000);
      loadNews().then(function () { KINDS.forEach(loadSun); });
      loadWeather();
      // alle 15 Minuten neue Bilder, Wetter und Meldungen
      setInterval(function () { api.refresh().catch(function () {}).then(loadNews); KINDS.forEach(loadSun); loadWeather(); }, 15 * 60000);
      // alle 6 Stunden ganz neu laden (neue Version der Seite)
      setTimeout(function () { location.reload(); }, 6 * 3600000);
      var rt = null;
      window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { KINDS.forEach(draw); }, 300); });
    });
  }
  if (!api || !A || !U) showErr('Grundbausteine fehlen – Seite bitte neu laden.'); else start();
})();
