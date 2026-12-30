// Section navigation stays available with reduced motion or without Motion.
(() => {
  if (!('IntersectionObserver' in window)) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const content = document.querySelector('.post .post-content');
  if (!content) return;
  const heads = content.querySelectorAll(':scope > h2');
  if (heads.length < 2) return;

  const rail = document.createElement('nav');
  rail.className = 'section-rail';
  rail.setAttribute('aria-label', 'Sections');

  const byId = new Map();
  heads.forEach(function (h, i) {
    if (!h.id) h.id = 'section-' + (i + 1);
    const a = document.createElement('a');
    a.className = 'section-rail-item';
    a.href = '#' + h.id;
    const n = ('0' + (i + 1)).slice(-2);
    a.innerHTML = '<span class="section-rail-tick"></span>' +
                  '<span class="section-rail-num">' + n + '</span>' +
                  '<span class="section-rail-label"></span>';
    a.querySelector('.section-rail-label').textContent = h.textContent;
    a.addEventListener('click', function (e) {
      e.preventDefault();
      h.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#' + h.id);
    });
    rail.appendChild(a);
    byId.set(h.id, a);
  });
  document.body.appendChild(rail);

  function setActive(id) {
    byId.forEach((link, key) => link.classList.toggle('is-active', key === id));
  }

  /* The rootMargin pins a thin activation band near the top of the
     viewport; whichever heading sits in it is the current section. */
  let active = heads[0].id;
  const io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) active = en.target.id;
    });
    setActive(active);
  }, { rootMargin: '-12% 0px -78% 0px', threshold: 0 });
  heads.forEach(function (h) { io.observe(h); });
  setActive(active);
})();
