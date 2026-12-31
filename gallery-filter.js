// Filters the gallery using each photo's data-category. A filter appears once at least two photos support it.
(function () {
  'use strict';

  const gallery = document.querySelector('.service-photo-gallery[data-filter]');
  const bar = document.querySelector('.gallery-filters');
  const status = document.querySelector('#gallery-status');
  const items = Array.from(gallery.querySelectorAll('[data-category]'));
  const fits = (item, filter) => filter === 'all' || item.dataset.category.split(' ').includes(filter);
  const labels = { all:'All', cars:'Cars', motorbikes:'Motorbikes', details:'Details', portraits:'Portraits' };

  for (const [filter,label] of Object.entries(labels)) {
    const count = items.filter(item => fits(item,filter)).length;
    if (count < 2) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed',String(filter === 'all'));
    button.addEventListener('click',() => {
      gallery.dataset.filter = filter;
      for (const item of items) item.hidden = !fits(item,filter);
      for (const other of bar.children) other.setAttribute('aria-pressed',String(other === button));
      status.textContent = 'Showing '+count+' photos.';
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gallery.animate?.([{ opacity:.3 },{ opacity:1 }],{ duration:250, easing:'ease-out' });
      }
    });
    bar.append(button);
  }
  bar.hidden = false;
})();
