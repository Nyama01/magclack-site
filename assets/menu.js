// メニュー
// - スクロールしたら、ヘッダーに背景を付ける（上に固定したまま読めるように）
// - スマホ：右上のボタンで、青い画面の目次を開く。項目を押す・閉じるボタン・Esc で閉じる
(function () {
  var header = document.querySelector('header.site');
  var menu = document.getElementById('gmenu');
  var openBtn = document.querySelector('.menu-btn');
  var closeBtn = document.querySelector('.menu-close');
  if (!header) return;

  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (!menu || !openBtn || !closeBtn) return;

  function open() {
    menu.hidden = false;
    void menu.offsetWidth;            // 表示してから .open を付けて、ふわっと出す
    menu.classList.add('open');
    document.documentElement.classList.add('menu-open');
    openBtn.setAttribute('aria-expanded', 'true');
    closeBtn.focus();
  }
  function close(back) {
    menu.classList.remove('open');
    document.documentElement.classList.remove('menu-open');
    openBtn.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
    if (back) openBtn.focus();
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', function () { close(true); });
  // 項目を押したら閉じて、そのセクションへ（同じページ内なら、そのまま飛ぶ）
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) close(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) close(true);
  });
  // 画面を広げてパソコンの表示になったら、開いていても閉じる
  var wide = window.matchMedia('(min-width:1024px)');
  (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(function (m) {
    if (m.matches && !menu.hidden) close(false);
  });
})();

// トップの「App Store」のボタンが画面に見えている間は、右下のダウンロードボタンを隠す
(function () {
  var fab = document.querySelector('.dl-fab');
  var badge = document.querySelector('.hero .badge');
  if (!fab || !badge || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (entries) {
    fab.classList.toggle('hide', entries[0].isIntersecting);
  }).observe(badge);
})();
