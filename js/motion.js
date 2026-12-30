(() => {
  const root = document.documentElement;
  if (!root.classList.contains('js-motion')) return;

  const headings = document.querySelectorAll('.post-content > h2');
  if (headings.length) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    root.classList.add('js-reveal');
    headings.forEach(heading => observer.observe(heading));
  }

  import('https://cdn.jsdelivr.net/npm/motion@11.11.13/+esm')
    .then(({ animate, inView, scroll, stagger }) => {
      // Skip a late import if the visibility fallback has already run.
      if (!root.classList.contains('js-motion')) return;
      clearTimeout(motionFallback);

      // Release inline transforms after entrance so hover and parallax can take over.
      function enter(target, keyframes, options) {
        const elements = typeof target === 'string' ? Array.from(document.querySelectorAll(target)) : [target];
        return animate(elements, keyframes, options).then(() => {
          for (const el of elements) {
            el.style.opacity = '1';
            el.style.transform = '';
            el.style.translate = '';
            el.style.scale = '';
          }
        });
      }

      enter('.page-content', { opacity: [0, 1], y: [16, 0] },
        { duration: 0.5, ease: [0.16, 1, 0.3, 1] });

      const frame = document.querySelector('.hero-photo-frame');
      if (frame) {
        enter(frame, { opacity: [0, 1], y: [28, 0], scale: [0.94, 1] },
          { type: 'spring', visualDuration: 0.7, bounce: 0.35, delay: 0.1 }
        ).then(() => {
          scroll(animate(frame, { y: [0, -40] }, { ease: 'linear' }),
            { target: frame, offset: ['start start', 'end start'] });
        });
        enter('.hero-text .title, .hero-text .subtitle, .hero-connect, .hero-stack-label',
          { opacity: [0, 1], y: [22, 0] },
          { type: 'spring', visualDuration: 0.6, bounce: 0.3, delay: stagger(0.1, { start: 0.22 }) });
        enter('.tech-tile', { opacity: [0, 1], y: [20, 0], scale: [0.9, 1] },
          { type: 'spring', visualDuration: 0.55, bounce: 0.4, delay: stagger(0.035, { start: 0.45 }) });

        document.querySelectorAll('.post-list > li').forEach((item, index) => {
          inView(item, () => {
            enter(item, { opacity: [0, 1], y: [24, 0] },
              { type: 'spring', visualDuration: 0.6, bounce: 0.28, delay: Math.min(index, 4) * 0.06 }
            );
          }, { amount: 0.15 });
        });
      }

      const bar = document.querySelector('.reading-progress');
      if (bar) scroll(animate(bar, { scaleX: [0, 1] }, { ease: 'linear' }));

      if (matchMedia('(pointer: fine)').matches) {
        document.querySelectorAll('.tech-tile, .project-button').forEach(el => {
          const offset = { x: 0, y: 0 };
          function apply() {
            el.style.transform = 'translate(' + offset.x + 'px,' + offset.y + 'px)';
          }
          el.addEventListener('pointermove', event => {
            const rect = el.getBoundingClientRect();
            offset.x = (event.clientX - rect.left - rect.width / 2) * 0.3;
            offset.y = (event.clientY - rect.top - rect.height / 2) * 0.3 - 2;
            apply();
          });
          el.addEventListener('pointerleave', () => {
            animate(offset, { x: 0, y: 0 }, {
              type: 'spring', stiffness: 220, damping: 16, mass: 0.5,
              onUpdate: apply,
              onComplete() { el.style.transform = ''; }
            });
          });
        });
      }
    })
    .catch(() => root.classList.remove('js-motion'));
})();
