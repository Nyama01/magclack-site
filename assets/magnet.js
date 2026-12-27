// マウスで見ている人だけ：矢印の先にマグネットがぶら下がって、少し遅れて（慣性で）ついてくる。
// クリックすると、そのマグネットがページに「パチッ」と貼りつく（音つき）。
(function () {
  if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  var COLORS = ['#3A7BF0', '#E0775A', '#F2BE45', '#1E2A4F', '#4CAF6A', '#F28DB2'];
  var MAX = 40;                  // 貼れる数。超えたら古いものから外す
  var OFFSET_X = 13, OFFSET_Y = 15; // 矢印の先から、マグネットの中心までのずれ
  var EASE = 0.16;               // ついてくる速さ（小さいほどゆっくり）
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var placed = [];
  var audio = null;

  function pick() { return COLORS[Math.floor(Math.random() * COLORS.length)]; }

  // 矢印の先についてくるマグネット
  var follower = document.createElement('span');
  follower.className = 'mag-follower';
  follower.setAttribute('aria-hidden', 'true');
  follower.style.setProperty('--c', pick());
  document.body.appendChild(follower);
  follower.addEventListener('animationend', function () { follower.classList.remove('back'); });

  var tx = -100, ty = -100, x = -100, y = -100, seen = false;

  document.addEventListener('mousemove', function (e) {
    tx = e.clientX + OFFSET_X; ty = e.clientY + OFFSET_Y;
    if (!seen) { x = tx; y = ty; seen = true; follower.classList.add('on'); }
  }, { passive: true });
  document.addEventListener('mouseleave', function () { follower.classList.remove('on'); seen = false; });

  (function loop() {
    if (reduceMotion) { x = tx; y = ty; } else { x += (tx - x) * EASE; y += (ty - y) * EASE; }
    follower.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    requestAnimationFrame(loop);
  })();

  // 「パチッ」：アプリと同じ 3 つの音（冷蔵庫にマグネットを付けた録音）から、ランダムに 1 つ鳴らす。
  // 前と同じ音は続けない。音の読み込みは、マウスを動かしたときに 1 回だけ（合わせて約 90KB）
  var SOUNDS = ['assets/sound/magnet_snap_1.wav', 'assets/sound/magnet_snap_2.wav', 'assets/sound/magnet_snap_3.wav'];
  // 音量：3 つの音の大きさを、真ん中の大きさの音にそろえてから、全体を 80% にする
  var VOLUME = 0.8;
  var raw = null, decoded = null, gains = [], lastIndex = -1;

  // 音の大きさ：いちばん大きい 50 ミリ秒の RMS（短い「パチッ」なので、無音の長さに左右されないように）
  function loudness(buffer) {
    var d = buffer.getChannelData(0), win = Math.max(1, Math.round(buffer.sampleRate * 0.05));
    var sum = 0, best = 0;
    for (var i = 0; i < d.length; i++) {
      sum += d[i] * d[i];
      if (i >= win) sum -= d[i - win] * d[i - win];
      if (sum > best) best = sum;
    }
    return Math.sqrt(best / Math.min(win, d.length));
  }

  // それぞれの音にかける倍率：真ん中の大きさ ÷ その音の大きさ
  function levelGains(buffers) {
    var levels = buffers.map(function (b) { return b ? loudness(b) : 0; });
    var sorted = levels.filter(function (v) { return v > 0; }).sort(function (x, y) { return x - y; });
    if (!sorted.length) return levels.map(function () { return 1; });
    var target = sorted[Math.floor((sorted.length - 1) / 2)];
    return levels.map(function (v) { return v > 0 ? target / v : 1; });
  }

  // マウスを動かしたら、ファイルだけ先に取ってくる（音の準備は、クリックしたときにする）
  function fetchSounds() {
    if (raw || !window.fetch || !window.Promise) return;
    raw = Promise.all(SOUNDS.map(function (url) {
      return fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; });
    }));
  }
  document.addEventListener('mousemove', fetchSounds, { once: true, passive: true });

  function decodeSounds(a) {
    if (decoded) return decoded;
    fetchSounds();
    if (!raw) return null;
    decoded = raw.then(function (list) {
      return Promise.all(list.map(function (data) {
        if (!data) return null;
        // 古い Safari は Promise を返さないので、コールバックの形で呼ぶ
        return new Promise(function (ok) { a.decodeAudioData(data, ok, function () { ok(null); }); });
      })).then(function (buffers) { gains = levelGains(buffers); return buffers; });
    });
    return decoded;
  }

  function clack() {
    try {
      var a = audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (a.state === 'suspended') a.resume();
      var p = decodeSounds(a);
      if (!p) { synthClack(a); return; }
      p.then(function (buffers) {
        var ready = [];
        for (var k = 0; k < buffers.length; k++) if (buffers[k]) ready.push(k);
        if (!ready.length) { synthClack(a); return; }
        // ランダムに選ぶ。ただし前と同じ音は続けない（アプリと同じ）
        var candidates = ready.length > 1 ? ready.filter(function (k) { return k !== lastIndex; }) : ready;
        var index = candidates[Math.floor(Math.random() * candidates.length)];
        lastIndex = index;
        var src = a.createBufferSource(); src.buffer = buffers[index];
        var g = a.createGain(); g.gain.value = VOLUME * (gains[index] || 1);
        src.connect(g); g.connect(a.destination); src.start();
      });
    } catch (e) { /* 音が出せない環境では、何もしない */ }
  }

  // 音のファイルがまだ読めていないときの代わり：短い高い音と、低い「コッ」を重ねる
  function synthClack(audio) {
    try {
      var t = audio.currentTime;
      var len = Math.floor(audio.sampleRate * 0.04);
      var buf = audio.createBuffer(1, len, audio.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      var noise = audio.createBufferSource(); noise.buffer = buf;
      var band = audio.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 3200; band.Q.value = 1.2;
      var g1 = audio.createGain(); g1.gain.setValueAtTime(0.45, t); g1.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      noise.connect(band); band.connect(g1); g1.connect(audio.destination); noise.start(t);
      var osc = audio.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(320, t); osc.frequency.exponentialRampToValueAtTime(90, t + 0.06);
      var g2 = audio.createGain(); g2.gain.setValueAtTime(0.35, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g2); g2.connect(audio.destination); osc.start(t); osc.stop(t + 0.09);
    } catch (e) { /* 音が出せない環境では、何もしない */ }
  }

  // クリック：ついてきていたマグネットを、今いる場所に貼る → 新しい色のマグネットが矢印の先に戻ってくる
  // ボタン・リンク・開閉（よくある質問）など、クリックできる所では貼らない
  var CLICKABLE = 'a, button, summary, label, input, select, textarea, video, [role="button"], [tabindex]:not([tabindex="-1"]), .badge, .dl-fab, .gmenu';

  // 画像・動画はドラッグできないようにする（クリックしたつもりで掴んでしまわないように）
  document.addEventListener('dragstart', function (e) {
    if (e.target.closest && e.target.closest('img, video, svg, .phone, .board')) e.preventDefault();
  });
  // マグネットを続けて貼るとき、ダブルクリック扱いで文字が選択されないようにする
  document.addEventListener('mousedown', function (e) {
    if (e.detail > 1 && !(e.target.closest && e.target.closest(CLICKABLE))) e.preventDefault();
  });

  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    if (e.target.closest && e.target.closest(CLICKABLE)) return;
    var m = document.createElement('span');
    m.className = 'mag-drop' + (reduceMotion ? '' : ' snap');
    m.style.left = (x + window.scrollX) + 'px';
    m.style.top = (y + window.scrollY) + 'px';
    m.style.setProperty('--c', follower.style.getPropertyValue('--c'));
    m.setAttribute('aria-hidden', 'true');
    document.body.appendChild(m);
    placed.push(m);
    if (placed.length > MAX) placed.shift().remove();
    clack();

    follower.style.setProperty('--c', pick());
    follower.classList.remove('back'); void follower.offsetWidth; follower.classList.add('back');
  }, { passive: true });
})();
