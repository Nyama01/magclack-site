// 画面収録の動画を、画面に入ったときだけ再生する（視差効果を減らす設定なら再生しない）
(function(){
  var vids=document.querySelectorAll('video.screen-rec'); if(!vids.length) return;
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(!('IntersectionObserver' in window)){ vids.forEach(function(v){ v.play(); }); return; }
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){
    var v=e.target; if(e.isIntersecting){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); } else { v.pause(); }
  }); },{threshold:0.35});
  vids.forEach(function(v){ io.observe(v); });
})();
