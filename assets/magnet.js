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

  // 「パチッ」：短い高い音（マグネットが当たる音）と、低い「コッ」を重ねる
  function clack() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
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
  var CLICKABLE = 'a, button, summary, label, input, select, textarea, video, [role="button"], [tabindex]:not([tabindex="-1"]), .badge, .dl-fab';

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
