/* LivingFrame Diagnostic — independent implementation, ES5 for older Tizen runtimes.
 * Every probe is guarded: an unavailable API reports "unsupported" or an error, never breaks the page.
 * Deliberately does NOT read device unique identifiers (e.g. DUID) or network addresses. */
(function () {
  'use strict';

  var APP_VERSION = '0.2.0'; // must match config.xml widget@version (checked by scripts/check.mjs)
  var KEY_BACK = 10009;
  var KEY_ENTER = 13;
  var KEY_UP = 38;
  var KEY_DOWN = 40;
  var KEY_RIGHT = 39;
  var LAUNCH_KEY = 'livingframe.launches';

  var resultsEl = document.getElementById('results');
  var eventsEl = document.getElementById('events');
  var startTime = Date.now();

  function has(path) {
    var o = window;
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (o === null || o === undefined || typeof o[parts[i]] === 'undefined') { return false; }
      o = o[parts[i]];
    }
    return true;
  }

  function row(label, value, cls) {
    var tr = document.createElement('tr');
    var a = document.createElement('td');
    var b = document.createElement('td');
    a.textContent = label;
    b.textContent = String(value);
    if (cls) { b.className = cls; }
    tr.appendChild(a);
    tr.appendChild(b);
    resultsEl.appendChild(tr);
    return b;
  }

  function probe(label, fn) {
    try {
      var v = fn();
      if (v === undefined || v === null) { return row(label, 'unsupported', 'no'); }
      return row(label, v, v === false ? 'no' : 'ok');
    } catch (e) {
      return row(label, 'error: ' + (e && (e.name || e.message) || e), 'err');
    }
  }

  function logEvent(text) {
    if (window.LF && window.LF.onEvent) { try { window.LF.onEvent(text); } catch (e) { /* ignore */ } }
    var li = document.createElement('li');
    var t = ((Date.now() - startTime) / 1000).toFixed(1);
    li.textContent = '+' + t + 's ' + text;
    eventsEl.insertBefore(li, eventsEl.firstChild);
    while (eventsEl.childNodes.length > 18) { eventsEl.removeChild(eventsEl.lastChild); }
  }

  function canPlay(type) {
    var v = document.createElement('video');
    if (!v.canPlayType) { return null; }
    var r = v.canPlayType(type);
    return r === '' ? false : r;
  }

  function mseSupported(type) {
    if (!has('MediaSource') || !window.MediaSource.isTypeSupported) { return null; }
    return window.MediaSource.isTypeSupported(type);
  }

  function runChecks() {
    resultsEl.innerHTML = '';

    var versionEl = document.getElementById('version');
    var appVersion = APP_VERSION;
    try {
      if (has('tizen.application')) {
        appVersion = tizen.application.getCurrentApplication().appInfo.version || APP_VERSION;
      }
    } catch (e) { /* desktop or restricted runtime */ }
    versionEl.textContent = 'v' + appVersion;

    probe('App version (bundled)', function () { return APP_VERSION; });
    probe('Tizen Web API', function () { return has('tizen'); });
    probe('Samsung webapis', function () { return has('webapis'); });
    probe('App ID', function () {
      return has('tizen.application') ? tizen.application.getCurrentApplication().appInfo.id : null;
    });
    probe('Platform version', function () {
      return has('tizen.systeminfo') ? tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version') : null;
    });
    probe('Web API version', function () {
      return has('tizen.systeminfo') ? tizen.systeminfo.getCapability('http://tizen.org/feature/platform.web.api.version') : null;
    });
    probe('Model', function () { return has('webapis.productinfo') ? webapis.productinfo.getModel() : null; });
    probe('Model code', function () { return has('webapis.productinfo') ? webapis.productinfo.getModelCode() : null; });
    probe('Firmware', function () { return has('webapis.productinfo') ? webapis.productinfo.getFirmware() : null; });
    probe('Product API version', function () {
      return has('webapis.productinfo.getVersion') ? webapis.productinfo.getVersion() : null;
    });
    probe('UHD panel', function () {
      return has('webapis.productinfo.isUdPanelSupported') ? webapis.productinfo.isUdPanelSupported() : null;
    });
    probe('8K panel', function () {
      return has('webapis.productinfo.is8KPanelSupported') ? webapis.productinfo.is8KPanelSupported() : null;
    });
    probe('User agent', function () { return navigator.userAgent; });
    probe('Viewport (CSS px)', function () { return window.innerWidth + 'x' + window.innerHeight; });
    probe('Screen', function () { return screen.width + 'x' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x'; });

    var displayCell = row('Display (systeminfo)', 'pending', 'no');
    if (has('tizen.systeminfo')) {
      try {
        tizen.systeminfo.getPropertyValue('DISPLAY', function (d) {
          displayCell.textContent = d.resolutionWidth + 'x' + d.resolutionHeight;
          displayCell.className = 'ok';
        }, function (e) {
          displayCell.textContent = 'error: ' + (e && e.name);
          displayCell.className = 'err';
        });
      } catch (e) {
        displayCell.textContent = 'error: ' + (e && e.name);
        displayCell.className = 'err';
      }
    } else {
      displayCell.textContent = 'unsupported';
    }

    probe('H.264 High 5.1 (video)', function () { return canPlay('video/mp4; codecs="avc1.640033"'); });
    probe('HEVC Main10 5.1 (video)', function () { return canPlay('video/mp4; codecs="hvc1.2.4.L153.B0"'); });
    probe('H.264 (MSE)', function () { return mseSupported('video/mp4; codecs="avc1.640033"'); });
    probe('HEVC (MSE)', function () { return mseSupported('video/mp4; codecs="hvc1.2.4.L153.B0"'); });
    probe('AVPlay API', function () { return has('webapis.avplay'); });
    probe('Seamless loop API', function () { return has('webapis.avplay.setSeamlessLooping'); });
    probe('Screensaver API', function () { return has('webapis.appcommon.setScreenSaver'); });
    probe('Input device API', function () { return has('tizen.tvinputdevice'); });
    probe('localStorage', function () {
      var k = 'livingframe.diag';
      var v = String(Date.now());
      window.localStorage.setItem(k, v);
      var ok = window.localStorage.getItem(k) === v;
      window.localStorage.removeItem(k);
      return ok;
    });
    probe('IndexedDB', function () { return has('indexedDB'); });
    probe('AVPlay setLooping', function () { return has('webapis.avplay.setLooping'); });
    probe('Dropped-frame API', function () {
      var v = document.createElement('video');
      if (v.getVideoPlaybackQuality) { return 'getVideoPlaybackQuality'; }
      if (typeof v.webkitDroppedFrameCount !== 'undefined') { return 'webkitDroppedFrameCount'; }
      return false;
    });
    probe('Launch history', function () { return launchSummary; });
    probe('Page Visibility', function () { return typeof document.hidden !== 'undefined'; });

    logEvent('checks run');
  }

  function setScreenSaver(off) {
    if (!has('webapis.appcommon.setScreenSaver')) {
      logEvent('screensaver API unsupported');
      return;
    }
    try {
      var states = webapis.appcommon.AppCommonScreenSaverState || {};
      var state = off ? (states.SCREEN_SAVER_OFF !== undefined ? states.SCREEN_SAVER_OFF : 0)
                      : (states.SCREEN_SAVER_ON !== undefined ? states.SCREEN_SAVER_ON : 1);
      webapis.appcommon.setScreenSaver(state, function () {
        logEvent('screensaver ' + (off ? 'OFF' : 'ON') + ' ok');
      }, function (e) {
        logEvent('screensaver error: ' + (e && e.name));
      });
    } catch (e) {
      logEvent('screensaver error: ' + (e && (e.name || e.message)));
    }
  }

  function exitApp() {
    logEvent('exit requested');
    try {
      if (has('tizen.application')) {
        tizen.application.getCurrentApplication().exit();
        return;
      }
    } catch (e) {
      logEvent('exit error: ' + (e && e.name));
    }
  }

  document.addEventListener('keydown', function (ev) {
    var code = ev.keyCode;
    if (window.LF.lab && window.LF.lab.active) {
      window.LF.lab.onKey(code);
      ev.preventDefault();
      return;
    }
    logEvent('key ' + code);
    if (code === KEY_RIGHT && window.LF.lab) { window.LF.lab.open(); }
    else if (code === KEY_BACK) { exitApp(); }
    else if (code === KEY_ENTER) { runChecks(); }
    else if (code === KEY_UP) { setScreenSaver(true); }
    else if (code === KEY_DOWN) { setScreenSaver(false); }
  });

  document.addEventListener('visibilitychange', function () {
    logEvent('visibility ' + (document.hidden ? 'hidden' : 'visible'));
  });
  window.addEventListener('pagehide', function () { logEvent('pagehide'); });
  window.addEventListener('focus', function () { logEvent('focus'); });
  window.addEventListener('blur', function () { logEvent('blur'); });

  // Persistent launch history: shows whether storage survives exit, HDMI switching and reboot (QUEST-0003).
  var launchSummary = 'unavailable';
  try {
    var hist = JSON.parse(window.localStorage.getItem(LAUNCH_KEY) || '[]');
    var prev = hist.length ? new Date(hist[hist.length - 1]).toLocaleString() : 'none';
    hist.push(Date.now());
    while (hist.length > 20) { hist.shift(); }
    window.localStorage.setItem(LAUNCH_KEY, JSON.stringify(hist));
    var reqd = null;
    try { reqd = tizen.application.getCurrentApplication().getRequestedAppControl(); } catch (e) { /* desktop */ }
    var op = reqd && reqd.appControl ? String(reqd.appControl.operation).replace(/^.*\//, '') : 'n/a';
    launchSummary = 'launch #' + hist.length + ' (stored max 20); previous: ' + prev + '; appControl: ' + op;
  } catch (e) {
    launchSummary = 'error: ' + (e && (e.name || e.message));
  }

  window.LF = window.LF || {};
  window.LF.has = has;
  window.LF.logEvent = logEvent;
  window.LF.setScreenSaver = setScreenSaver;
  window.LF.version = APP_VERSION;

  logEvent('load');
  runChecks();
}());
