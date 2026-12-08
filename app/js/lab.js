/* LivingFrame Playback Lab (QUEST-0003) — independent implementation, ES5.
 * Fullscreen playback tests of generated media in app/media/ (scripts/make-media.sh):
 *   - HTML5 <video loop> versus AVPlay restart-on-complete looping, 4K H.264/HEVC, light and heavy bitrates
 *   - muted versus unmuted tone clip
 *   - still image with screensaver OFF versus default, for idle / screensaver / Art Mode observation
 * Loop gap measurement: playback position is sampled every animation frame; a "stall" is the wall-clock time the
 * position stops advancing. Wrap stalls (around the loop point) are reported separately from in-clip stalls.
 * Values are approximate (bounded by the position-reporting granularity); the sweep bar in the media is the visual check. */
(function () {
  'use strict';

  var LF = window.LF = window.LF || {};
  var KEY_BACK = 10009, KEY_ENTER = 13, KEY_UP = 38, KEY_DOWN = 40;

  var TESTS = [
    { id: 'html-h264-4k', label: 'HTML loop · 4K H.264 · light', kind: 'html', src: 'media/loop-h264-2160p30.mp4', muted: true },
    { id: 'html-hevc-4k', label: 'HTML loop · 4K HEVC · light', kind: 'html', src: 'media/loop-hevc-2160p30.mp4', muted: true },
    { id: 'html-h264-4k-heavy', label: 'HTML loop · 4K H.264 · 25 Mbps', kind: 'html', src: 'media/heavy-h264-2160p30.mp4', muted: true },
    { id: 'html-hevc-4k-heavy', label: 'HTML loop · 4K HEVC · 25 Mbps', kind: 'html', src: 'media/heavy-hevc-2160p30.mp4', muted: true },
    { id: 'html-h264-1080', label: 'HTML loop · 1080p H.264 (baseline)', kind: 'html', src: 'media/loop-h264-1080p30.mp4', muted: true },
    { id: 'av-h264-1080', label: 'AVPlay restart loop · 1080p H.264 (baseline)', kind: 'avplay', src: 'media/loop-h264-1080p30.mp4', strategy: 'seek' },
    { id: 'av-h264-4k-heavy', label: 'AVPlay restart loop · 4K H.264 · 25 Mbps', kind: 'avplay', src: 'media/heavy-h264-2160p30.mp4', strategy: 'seek' },
    { id: 'av-hevc-4k-heavy', label: 'AVPlay restart loop · 4K HEVC · 25 Mbps', kind: 'avplay', src: 'media/heavy-hevc-2160p30.mp4', strategy: 'seek' },
    { id: 'av-hevc-4k-reprep', label: 'AVPlay stop/prepare loop · 4K HEVC · 25 Mbps', kind: 'avplay', src: 'media/heavy-hevc-2160p30.mp4', strategy: 'reprepare' },
    { id: 'av-hevc-4k-native', label: 'AVPlay setLooping (if present) · 4K HEVC', kind: 'avplay', src: 'media/heavy-hevc-2160p30.mp4', strategy: 'native' },
    { id: 'tone-muted', label: 'Tone clip · muted (expect silence)', kind: 'html', src: 'media/tone-h264-1080p30.mp4', muted: true },
    { id: 'tone-unmuted', label: 'Tone clip · unmuted (expect 440 Hz)', kind: 'html', src: 'media/tone-h264-1080p30.mp4', muted: false },
    { id: 'still-ss-off', label: 'Still image · screensaver OFF (idle hold)', kind: 'still', src: 'media/still-2160p.jpg', screensaver: 'off' },
    { id: 'still-ss-default', label: 'Still image · screensaver default (control)', kind: 'still', src: 'media/still-2160p.jpg', screensaver: 'on' }
  ];

  var root, menuEl, stageEl, overlayEl, statsEl, eventsEl;
  var selected = 0;
  var current = null; // running test state
  var overlayVisible = true;

  function el(tag, attrs, parent) {
    var e = document.createElement(tag);
    for (var k in attrs) { if (attrs.hasOwnProperty(k)) { e.setAttribute(k, attrs[k]); } }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  function build() {
    root = el('div', { id: 'lab' }, document.body);
    stageEl = el('div', { id: 'lab-stage' }, root);
    menuEl = el('div', { id: 'lab-menu' }, root);
    overlayEl = el('div', { id: 'lab-overlay' }, root);
    statsEl = el('pre', { id: 'lab-stats' }, overlayEl);
    eventsEl = el('pre', { id: 'lab-events' }, overlayEl);
    var h = el('h1', {}, menuEl);
    h.textContent = 'Playback Lab';
    var hint = el('p', { 'class': 'hint' }, menuEl);
    hint.textContent = 'UP/DOWN: select · OK: run · BACK: diagnostics. During a test: OK toggles this overlay, BACK stops.';
    var ol = el('ol', { id: 'lab-list' }, menuEl);
    for (var i = 0; i < TESTS.length; i++) {
      var li = el('li', {}, ol);
      li.textContent = TESTS[i].label;
    }
  }

  function renderMenu() {
    var items = document.getElementById('lab-list').childNodes;
    for (var i = 0; i < items.length; i++) { items[i].className = i === selected ? 'sel' : ''; }
  }

  var recentEvents = [];
  LF.onEvent = function (text) {
    if (!current) { return; }
    var t = ((now() - current.start) / 1000).toFixed(1);
    recentEvents.unshift('+' + t + 's ' + text);
    if (recentEvents.length > 8) { recentEvents.pop(); }
    if (eventsEl) { eventsEl.textContent = recentEvents.join('\n'); }
  };

  function log(text) { LF.logEvent('[lab] ' + text); }

  // ---- stall / loop-gap tracking, shared by HTML and AVPlay ----
  function newTracker() {
    return { lastPos: -1, lastAdvance: 0, loops: 0, wrapStalls: [], maxInClipStall: 0, started: false };
  }

  // Called with the current playback position (seconds) on every sample.
  function track(tr, pos, t) {
    if (tr.lastPos < 0) { tr.lastPos = pos; tr.lastAdvance = t; return; }
    if (pos === tr.lastPos) { return; }
    var stall = t - tr.lastAdvance;
    if (pos < tr.lastPos - 1) {
      // wrapped to the start: stall measured from the last advance before the wrap
      tr.loops++;
      tr.wrapStalls.push(stall);
      if (tr.wrapStalls.length > 50) { tr.wrapStalls.shift(); }
    } else if (tr.started && stall > tr.maxInClipStall) {
      tr.maxInClipStall = stall; // ignores the startup stall before the first 0.5 s of playback
    }
    if (pos > 0.5) { tr.started = true; }
    tr.lastPos = pos;
    tr.lastAdvance = t;
  }

  function stat(arr) {
    if (!arr.length) { return 'n/a'; }
    var max = 0, sum = 0;
    for (var i = 0; i < arr.length; i++) { sum += arr[i]; if (arr[i] > max) { max = arr[i]; } }
    return 'last ' + Math.round(arr[arr.length - 1]) + ' ms, avg ' + Math.round(sum / arr.length) + ' ms, max ' + Math.round(max) + ' ms';
  }

  // ---- HTML5 video ----
  function startHtml(test) {
    var v = el('video', { 'class': 'lab-media', preload: 'auto' }, stageEl);
    v.loop = true;
    v.muted = !!test.muted;
    v.autoplay = true;
    v.src = test.src;
    current.video = v;
    ['loadedmetadata', 'playing', 'waiting', 'stalled', 'seeking', 'seeked', 'ended', 'pause'].forEach(function (name) {
      v.addEventListener(name, function () { if (name !== 'seeking' && name !== 'seeked') { log('video ' + name); } else { current.seekEvents++; } });
    });
    v.addEventListener('error', function () { log('video error ' + (v.error && v.error.code)); current.error = 'MediaError ' + (v.error && v.error.code); });
    var p = v.play();
    if (p && p.catch) { p.catch(function (e) { log('play() rejected: ' + (e && e.name)); current.error = 'play() ' + (e && e.name); }); }
    function sample() {
      if (!current || current.video !== v) { return; }
      track(current.tracker, v.currentTime, now());
      current.raf = window.requestAnimationFrame(sample);
    }
    current.raf = window.requestAnimationFrame(sample);
  }

  function htmlStats() {
    var v = current.video;
    var lines = [];
    lines.push('decoded: ' + v.videoWidth + 'x' + v.videoHeight + '  muted: ' + v.muted + '  readyState: ' + v.readyState);
    var dropped = 'n/a';
    if (v.getVideoPlaybackQuality) {
      var q = v.getVideoPlaybackQuality();
      dropped = q.droppedVideoFrames + '/' + q.totalVideoFrames;
    } else if (typeof v.webkitDroppedFrameCount !== 'undefined') {
      dropped = v.webkitDroppedFrameCount + ' dropped / ' + v.webkitDecodedFrameCount + ' decoded';
    }
    lines.push('frames: ' + dropped + '  seek events: ' + current.seekEvents);
    return lines;
  }

  // ---- AVPlay ----
  // v0.2.0 on the test Frame: every AVPlay test failed at prepareAsync with InvalidValuesError (URL built from
  // location.href, SET_MODE_4K set, setLooping before prepare). v0.2.1 tries several source/option combinations in turn
  // and reports which one prepares, so the failing factor is identified on the TV itself.
  function avUrl(src) {
    return window.location.href.replace(/[^\/]*([?#].*)?$/, '') + src;
  }

  // v0.2.1 on the test Frame: page location is the virtual file:///index.html, so href/path variants point at nothing;
  // tizen.filesystem wgt-package resolve throws SecurityError (no filesystem privilege on TV). v0.2.2 tries the real
  // install path, a path derived from appInfo.iconPath, and an HTTP URL from a local dev media server (build-time config).
  function appInfo() {
    try { return tizen.application.getCurrentApplication().appInfo; } catch (e) { return null; }
  }

  function avCandidates(src, cb) {
    var list = [];
    var info = appInfo();
    var file = src.replace(/^media\//, '');
    if (info && info.packageId) {
      var real = '/opt/usr/apps/' + info.packageId + '/res/wgt/' + src;
      list.push({ name: 'opt-file', url: 'file://' + real });
      list.push({ name: 'opt', url: real });
    }
    if (info && info.iconPath && info.iconPath.indexOf('/res/wgt/') > 0) {
      var base = info.iconPath.slice(0, info.iconPath.indexOf('/res/wgt/') + 9);
      list.push({ name: 'icon-dir', url: base + src });
    }
    var dev = window.LF_DEV && window.LF_DEV.mediaBase;
    if (dev) { list.push({ name: 'http-dev', url: dev + file }); }
    list.push({ name: 'href', url: avUrl(src) });
    cb(list);
  }

  function startAvplay(test) {
    var av = window.webapis && webapis.avplay;
    if (!av) { current.error = 'AVPlay unavailable'; return; }
    document.body.className += ' lab-transparent';
    el('object', { id: 'lab-avplayer', type: 'application/avplayer', 'class': 'lab-media' }, stageEl);
    var run = current;
    run.av = av;
    run.avPos = 0;
    run.avAttempts = [];
    run.pageUrl = window.location.href;
    var strategy = test.strategy;
    if (strategy === 'native' && typeof av.setLooping !== 'function') {
      run.error = 'setLooping not present: using seek restart';
      strategy = 'seek';
    }
    log('avplay ' + test.src + ' strategy ' + strategy);

    function attempt(list, i) {
      if (current !== run) { return; }
      if (i >= list.length) { run.error = 'all AVPlay source variants failed to prepare'; return; }
      var c = list[i];
      var settled = false;
      try { av.close(); } catch (e) { /* not open yet */ }
      try {
        av.open(c.url);
        av.setDisplayRect(0, 0, 1920, 1080);
        try { av.setDisplayMethod('PLAYER_DISPLAY_MODE_FULL_SCREEN'); } catch (e) { log('setDisplayMethod ' + e.name); }
        av.setListener({
          onbufferingstart: function () { log('av buffering start'); },
          onbufferingcomplete: function () { log('av buffering complete'); },
          oncurrentplaytime: function (ms) { run.avPos = ms / 1000; },
          onstreamcompleted: function () { log('av stream completed'); restartAv(strategy); },
          onerror: function (type) { log('av error ' + type); run.error = 'AVPlay ' + type; },
          onevent: function (type, data) { log('av event ' + type + ' ' + data); }
        });
        av.prepareAsync(function () {
          if (settled || current !== run) { return; }
          settled = true;
          run.avAttempts.push(c.name + ': OK');
          run.avConfig = c.name;
          log('av prepared via ' + c.name);
          if (strategy === 'native') {
            try { av.setLooping(true); log('setLooping(true) after prepare ok'); } catch (e) { log('setLooping ' + e.name); run.error = 'setLooping ' + e.name; }
          }
          av.play();
          run.streamInfo = describeStream(av);
        }, function (e) {
          if (settled) { return; }
          settled = true;
          run.avAttempts.push(c.name + ': ' + (e && e.name));
          log(c.name + ' prepare ' + (e && e.name));
          attempt(list, i + 1);
        });
      } catch (e) {
        if (settled) { return; }
        settled = true;
        run.avAttempts.push(c.name + ': ' + (e && (e.name || e.message)) + ' (sync)');
        log(c.name + ' exception ' + (e && (e.name || e.message)));
        attempt(list, i + 1);
      }
    }

    avCandidates(test.src, function (list) { attempt(list, 0); });

    function sample() {
      if (!current || current.av !== av) { return; }
      // v0.2.2: oncurrentplaytime fires about every 500 ms and stops after a seek restart on the test Frame,
      // so poll getCurrentTime() every frame instead.
      try { var ms = av.getCurrentTime(); if (typeof ms === 'number') { current.avPos = ms / 1000; } } catch (e) { /* not ready */ }
      track(current.tracker, current.avPos, now());
      current.raf = window.requestAnimationFrame(sample);
    }
    current.raf = window.requestAnimationFrame(sample);
  }

  function restartAv(strategy) {
    var av = current && current.av;
    if (!av) { return; }
    var run = current;
    var t0 = now();
    run.completions++;
    var mark = function (what) { run.restartTimes = run.restartTimes || []; run.lastRestart = what + ' ' + Math.round(now() - t0) + ' ms'; };
    try {
      if (strategy === 'reprepare') {
        av.stop();
        av.prepareAsync(function () { av.play(); mark('stop/prepare/play'); }, function (e) { log('re-prepare error ' + (e && e.name)); });
      } else {
        av.seekTo(0, function () {
          try { av.play(); mark('seek+play'); } catch (e) { log('play after seek ' + e.name); }
        }, function (e) {
          log('seekTo(0) failed ' + (e && e.name) + '; stop/prepare');
          av.stop();
          av.prepareAsync(function () { av.play(); }, function (e2) { log('re-prepare error ' + (e2 && e2.name)); });
        });
      }
    } catch (e) {
      log('restart exception ' + (e && e.name));
    }
  }

  function describeStream(av) {
    try {
      var info = av.getCurrentStreamInfo();
      for (var i = 0; i < info.length; i++) {
        if (info[i].type === 'VIDEO') {
          var x = JSON.parse(info[i].extra_info);
          return (x.Width || '?') + 'x' + (x.Height || '?') + ' ' + (x.fourCC || '') + ' ' + (x.Bit_rate || '');
        }
      }
    } catch (e) { return 'stream info error ' + (e && e.name); }
    return 'no video stream info';
  }

  function avStats() {
    var lines = [];
    var state = '?';
    try { state = current.av.getState(); } catch (e) { /* ignore */ }
    lines.push('stream: ' + (current.streamInfo || 'pending') + '  state: ' + state);
    lines.push('completions: ' + current.completions + '  position: ' + current.avPos.toFixed(2) + ' s' +
      (current.lastRestart ? '  last restart: ' + current.lastRestart : ''));
    lines.push('attempts: ' + (current.avAttempts.join(' | ') || 'pending') + (current.avConfig ? '  using: ' + current.avConfig : ''));
    var info = appInfo();
    lines.push('page: ' + current.pageUrl + '  icon: ' + (info ? info.iconPath : 'n/a'));
    lines.push('dev media: ' + ((window.LF_DEV && window.LF_DEV.mediaBase) ? 'configured' : 'not configured'));
    return lines;
  }

  // ---- still image ----
  function startStill(test) {
    var img = el('img', { 'class': 'lab-media', src: test.src }, stageEl);
    img.onerror = function () { current.error = 'image failed to load'; };
    LF.setScreenSaver(test.screensaver === 'off');
  }

  // ---- lifecycle during a test ----
  document.addEventListener('visibilitychange', function () {
    if (!current) { return; }
    if (document.hidden) {
      current.hiddenAt = now();
      if (current.video) { current.video.pause(); }
      if (current.av) { try { current.av.suspend(); log('av suspend'); } catch (e) { log('av suspend ' + e.name); } }
    } else {
      if (current.hiddenAt) { log('was hidden ' + Math.round((now() - current.hiddenAt) / 1000) + ' s'); }
      if (current.video) { var p = current.video.play(); if (p && p.catch) { p.catch(function () { /* logged by events */ }); } }
      if (current.av) { try { current.av.restore(); log('av restore'); } catch (e) { log('av restore ' + e.name); } }
      if (current.test.kind === 'still') { LF.setScreenSaver(current.test.screensaver === 'off'); }
    }
  });

  function renderStats() {
    if (!current) { return; }
    var elapsed = (now() - current.start) / 1000;
    var lines = [
      current.test.label,
      'elapsed: ' + Math.floor(elapsed / 60) + 'm ' + Math.floor(elapsed % 60) + 's  loops: ' + current.tracker.loops
    ];
    if (current.test.kind !== 'still') {
      lines.push('wrap stall: ' + stat(current.tracker.wrapStalls));
      lines.push('max in-clip stall: ' + Math.round(current.tracker.maxInClipStall) + ' ms');
      lines = lines.concat(current.video ? htmlStats() : current.av ? avStats() : []);
    } else {
      lines.push('screensaver requested: ' + (current.test.screensaver === 'off' ? 'OFF' : 'ON (default)'));
      lines.push('Leave idle; note when / whether screensaver or Art Mode appears.');
    }
    if (current.error) { lines.push('ERROR: ' + current.error); }
    statsEl.textContent = lines.join('\n');
  }

  function startTest(i) {
    var test = TESTS[i];
    stopTest();
    recentEvents = [];
    eventsEl.textContent = '';
    current = { test: test, start: now(), tracker: newTracker(), seekEvents: 0, completions: 0, error: null };
    menuEl.style.display = 'none';
    overlayEl.style.display = overlayVisible ? 'block' : 'none';
    log('start ' + test.id);
    if (test.kind === 'html') { startHtml(test); }
    else if (test.kind === 'avplay') { startAvplay(test); }
    else { startStill(test); }
    current.timer = window.setInterval(renderStats, 500);
    renderStats();
  }

  function stopTest() {
    if (!current) { return; }
    var c = current;
    log('stop ' + c.test.id + ' loops ' + c.tracker.loops + ' wrap ' + stat(c.tracker.wrapStalls));
    current = null;
    window.clearInterval(c.timer);
    if (c.raf) { window.cancelAnimationFrame(c.raf); }
    if (c.video) { c.video.pause(); c.video.removeAttribute('src'); c.video.load(); }
    if (c.av) { try { c.av.stop(); c.av.close(); } catch (e) { /* ignore */ } }
    if (c.test.kind === 'still') { LF.setScreenSaver(false); }
    document.body.className = document.body.className.replace(/\s*lab-transparent/g, '');
    stageEl.innerHTML = '';
    overlayEl.style.display = 'none';
    menuEl.style.display = 'block';
  }

  LF.lab = {
    active: false,
    open: function () {
      if (!root) { build(); }
      LF.lab.active = true;
      root.style.display = 'block';
      menuEl.style.display = 'block';
      renderMenu();
    },
    close: function () {
      stopTest();
      LF.lab.active = false;
      root.style.display = 'none';
    },
    onKey: function (code) {
      if (current) {
        if (code === KEY_BACK) { stopTest(); }
        else if (code === KEY_ENTER) {
          overlayVisible = !overlayVisible;
          overlayEl.style.display = overlayVisible ? 'block' : 'none';
        }
        return;
      }
      if (code === KEY_BACK) { LF.lab.close(); }
      else if (code === KEY_UP) { selected = (selected + TESTS.length - 1) % TESTS.length; renderMenu(); }
      else if (code === KEY_DOWN) { selected = (selected + 1) % TESTS.length; renderMenu(); }
      else if (code === KEY_ENTER) { startTest(selected); }
    }
  };
}());
