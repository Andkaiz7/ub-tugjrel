(function () {
  if (/[?&]menu=1(&|$)/.test(location.search)) return;
  var n = 0;
  var iv = setInterval(function () {
    var m = document.getElementById('menu');
    var b = document.getElementById('menuGo');
    if (m && b && !m.hidden) { clearInterval(iv); b.click(); }
    else if (++n > 600) clearInterval(iv);
  }, 15);
})();
