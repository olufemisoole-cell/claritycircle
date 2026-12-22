// The Clarity Circle — shared page behaviour: mobile menu, reveal on scroll, footer year.
(function () {
  // The site now lives at theclaritycirclehq.pages.dev: send old GitHub links to the same page there.
  if (/github\.io$/.test(location.hostname)) {
    location.replace('https://theclaritycirclehq.pages.dev/' + location.pathname.replace(/^\/claritycircle\/?/, '') + location.search + location.hash);
    return;
  }
  var btn = document.querySelector('.menu-btn');
  var menu = document.getElementById('menu');
  if (btn && menu) {
    btn.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    });
  }
  // dropdowns: click/tap to open, hover on desktop, Escape or outside click to close
  var dds = document.querySelectorAll('.nav .dd');
  function closeAll(except) { dds.forEach(function (d) { if (d !== except) { d.classList.remove('open'); d.querySelector('.dd-btn').setAttribute('aria-expanded', 'false'); } }); }
  dds.forEach(function (d) {
    var b = d.querySelector('.dd-btn'), t;
    b.addEventListener('click', function (e) { e.stopPropagation(); var o = !d.classList.contains('open'); closeAll(d); d.classList.toggle('open', o); b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    var wide = function () { return window.matchMedia('(min-width:1081px) and (hover:hover)').matches; };
    d.addEventListener('mouseenter', function () { if (!wide()) return; clearTimeout(t); closeAll(d); d.classList.add('open'); b.setAttribute('aria-expanded', 'true'); });
    d.addEventListener('mouseleave', function () { if (!wide()) return; t = setTimeout(function () { d.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }, 160); });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.dd')) closeAll(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add('in'); }); }
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
