(function () {
  'use strict';

  const dialog = document.querySelector('#photo-viewer');
  const links = Array.from(document.querySelectorAll('[data-gallery-photo]'));
  if (!dialog || !links.length || typeof dialog.showModal !== 'function') return;

  const image = dialog.querySelector('#photo-viewer-image');
  const count = dialog.querySelector('#photo-viewer-count');
  const close = dialog.querySelector('#photo-viewer-close');
  const stage = dialog.querySelector('.photo-viewer-stage');
  let selected = 0;
  let trigger;
  let touchStart;

  function show(index) {
    selected = (index + links.length) % links.length;
    const thumbnail = links[selected].querySelector('img');
    image.src = links[selected].href;
    image.alt = thumbnail.alt;
    count.textContent = 'Photo ' + (selected + 1) + ' of ' + links.length;
  }

  links.forEach((link,index) => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      show(index);
      dialog.showModal();
      document.documentElement.classList.add('photo-viewer-open');
    });
  });

  close.addEventListener('click', () => dialog.close());
  dialog.querySelector('#photo-viewer-previous').addEventListener('click', () => show(selected - 1));
  dialog.querySelector('#photo-viewer-next').addEventListener('click', () => show(selected + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(selected + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target === stage) dialog.close();
  });
  dialog.addEventListener('close', () => {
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
      show(selected + (horizontal < 0 ? 1 : -1));
    }
    touchStart = null;
  }, { passive:true });
  stage.addEventListener('touchcancel', () => { touchStart = null; }, { passive:true });
})();
