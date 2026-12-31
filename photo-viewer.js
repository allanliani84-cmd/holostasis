(function () {
  'use strict';

  const dialog = document.querySelector('#photo-viewer');
  const links = Array.from(document.querySelectorAll('[data-gallery-photo]'));
  if (!dialog || !links.length || typeof dialog.showModal !== 'function') return;

  const image = dialog.querySelector('#photo-viewer-image');
  const count = dialog.querySelector('#photo-viewer-count');
  const close = dialog.querySelector('#photo-viewer-close');
  const stage = dialog.querySelector('.photo-viewer-stage');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // The photos to move through: all of them, or only those shown by a gallery filter.
  let current = links;
  let selected = 0;
  let trigger;
  let touchStart;
  let requestId = 0;
  let animation;

  async function animate(frames, duration) {
    if (reducedMotion.matches || !image.animate) return;
    animation = image.animate(frames, { duration,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both' });
    try { await animation.finished; } catch { /* A newer selection cancels the previous transition. */ }
  }

  async function show(index, direction = 0) {
    const request = ++requestId;
    selected = (index + current.length) % current.length;
    const link = current[selected];
    const thumbnail = link.querySelector('img');
    animation?.cancel();
    const preload = new Image();
    preload.src = link.href;
    try { await preload.decode(); } catch { /* Let the browser display its image fallback if loading fails. */ }
    if (request !== requestId || !dialog.open) return;

    if (direction) {
      await animate([
        { opacity:1,transform:'translateX(0)' },
        { opacity:0,transform:'translateX(' + (-direction * 48) + 'px)' },
      ], 120);
      if (request !== requestId || !dialog.open) return;
    }
    image.src = link.href;
    image.alt = thumbnail.alt;
    image.hidden = false;
    count.textContent = 'Photo ' + (selected + 1) + ' of ' + current.length;
    animation?.cancel();
    await animate([
      { opacity:0,transform:direction ? 'translateX(' + (direction * 48) + 'px)' : 'scale(.96)' },
      { opacity:1,transform:direction ? 'translateX(0)' : 'scale(1)' },
    ], 220);
    if (request === requestId) animation?.cancel();
  }

  links.forEach(link => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      const filtered = link.closest('[data-filter]:not([data-filter="all"])');
      current = filtered ? links.filter(item => filtered.contains(item) && !item.closest('[hidden]')) : links;
      image.hidden = true;
      count.textContent = 'Loading photo…';
      dialog.showModal();
      document.documentElement.classList.add('photo-viewer-open');
      show(current.indexOf(link));
    });
  });

  close.addEventListener('click', () => dialog.close());
  dialog.querySelector('#photo-viewer-previous').addEventListener('click', () => show(selected - 1,-1));
  dialog.querySelector('#photo-viewer-next').addEventListener('click', () => show(selected + 1,1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      show(selected + direction,direction);
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target === stage) dialog.close();
  });
  dialog.addEventListener('close', () => {
    ++requestId;
    animation?.cancel();
    document.documentElement.classList.remove('photo-viewer-open');
    image.removeAttribute('src');
    trigger?.focus({ preventScroll:true });
    touchStart = null;
  });
  stage.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? {
      x:event.touches[0].clientX, y:event.touches[0].clientY,
    } : null;
  }, { passive:true });
  stage.addEventListener('touchend', event => {
    if (!touchStart || event.touches.length || event.changedTouches.length !== 1) return;
    const horizontal = event.changedTouches[0].clientX - touchStart.x;
    const vertical = event.changedTouches[0].clientY - touchStart.y;
    if (Math.abs(horizontal) > 60 && Math.abs(horizontal) > Math.abs(vertical) * 1.5) {
      const direction = horizontal < 0 ? 1 : -1;
      show(selected + direction,direction);
    }
    touchStart = null;
  }, { passive:true });
  stage.addEventListener('touchcancel', () => { touchStart = null; }, { passive:true });
})();
