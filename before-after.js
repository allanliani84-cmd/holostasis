/*
 * Before and after examples. The section stays hidden until a page has at least one example.
 *
 * Only add real photos of the same vehicle or image, taken from the same position. Put both files in assets/, then add:
 *   { page:'detailing', package:'full', title:'Full Valet on a black estate', before:'assets/a.webp', after:'assets/b.webp',
 *     width:1800, height:1013, alt:'Driver seat and carpet' }
 * page is 'detailing' or 'editing'. package is an id from quote-model.js, or for editing: photo, video, social or custom.
 */
(function () {
  'use strict';

  const examples = [];

  const section = document.querySelector('[data-before-after]');
  const shown = section ? examples.filter(item => item.page === section.dataset.beforeAfter) : [];
  if (!shown.length) return;

  const editing = { photo:'Photo editing', video:'Video editing', social:'Social media content', custom:'Custom project' };
  const packageName = item => item.page === 'editing' ? editing[item.package]
    : window.HolostasisQuote.packages.find(pack => pack.id === item.package).name;

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function comparison(item) {
    const frame = node('div','','compare-frame');
    frame.style.setProperty('--ratio',item.width/item.height);
    const picture = (src, alt, className) => {
      const image = node('img','',className);
      image.loading = 'lazy';
      image.decoding = 'async';
      image.width = item.width;
      image.height = item.height;
      image.alt = alt;
      image.draggable = false;
      image.src = src;
      return image;
    };
    const slider = node('input','','compare-range');
    slider.type = 'range';
    slider.min = 0;
    slider.max = 100;
    slider.value = 50;
    slider.setAttribute('aria-label','Show more or less of the before photo: '+item.title);
    const handle = node('span','','compare-handle');
    handle.setAttribute('aria-hidden','true');
    const update = value => {
      slider.value = value;
      slider.setAttribute('aria-valuetext',slider.value+'% before');
      frame.style.setProperty('--split',slider.value+'%');
    };
    // Dragging works anywhere on the photo. Vertical swipes still scroll the page.
    const move = event => {
      const box = frame.getBoundingClientRect();
      update(Math.round((event.clientX-box.left)/box.width*100));
    };
    let start = null;
    let dragging = false;
    frame.addEventListener('pointerdown',event => {
      if (event.button !== 0) return;
      start = { x:event.clientX, y:event.clientY };
      dragging = event.pointerType === 'mouse';
      frame.setPointerCapture(event.pointerId);
      if (dragging) move(event);
    });
    frame.addEventListener('pointermove',event => {
      if (!start) return;
      // On touch screens, wait until the finger is clearly moving sideways, so scrolling past never moves the slider.
      const sideways = Math.abs(event.clientX-start.x);
      if (!dragging && sideways > 6 && sideways > Math.abs(event.clientY-start.y)) dragging = true;
      if (dragging) move(event);
    });
    for (const type of ['pointerup','pointercancel']) frame.addEventListener(type,() => { start = null; dragging = false; });
    slider.addEventListener('input',() => update(slider.value));
    frame.append(picture(item.after,item.alt+', after'),picture(item.before,item.alt+', before','compare-before'),
      node('span','Before','compare-label'),node('span','After','compare-label is-after'),handle,slider);
    update(50);
    return frame;
  }

  function fullscreen(item, trigger) {
    const dialog = node('dialog','','compare-dialog');
    dialog.setAttribute('aria-label',item.title);
    const close = node('button','Close','button ghost');
    close.type = 'button';
    close.addEventListener('click',() => dialog.close());
    dialog.addEventListener('close',() => {
      document.documentElement.classList.remove('photo-viewer-open');
      dialog.remove();
      trigger.focus({ preventScroll:true });
    });
    dialog.append(close,comparison(item));
    document.body.append(dialog);
    document.documentElement.classList.add('photo-viewer-open');
    dialog.showModal();
  }

  function choose(item) {
    const editingWork = item.page === 'editing';
    // Uses the page's own controls, so the price, summary and address update as usual.
    const press = selector => document.querySelector(selector)?.click();
    if (!editingWork) {
      const pack = window.HolostasisQuote.packages.find(entry => entry.id === item.package);
      press('#service-chips [value="'+pack.clean+'"]');
      press('[data-pack="'+pack.id+'"]');
    } else press('#editing-enquiry [name="work"][value="'+item.package+'"]');
    const target = editingWork ? document.querySelector('#editing-enquiry') : document.querySelector('[data-pack="'+item.package+'"]').closest('article');
    target.scrollIntoView({ block:editingWork ? 'start' : 'center' });
  }

  const style = node('link');
  style.rel = 'stylesheet';
  style.href = 'before-after.css?v=1';
  document.head.append(style);

  const heading = node('h2','Before and after');
  heading.id = 'before-after-title';
  const grid = node('div','','compare-grid');
  for (const item of shown) {
    const card = node('article','','compare-card glass');
    const actions = node('div','','compare-actions');
    const pick = node('button','Choose '+packageName(item),'button primary');
    const expand = node('button','Full screen','button ghost');
    pick.type = expand.type = 'button';
    pick.addEventListener('click',() => choose(item));
    expand.addEventListener('click',() => fullscreen(item,expand));
    actions.append(pick,expand);
    card.append(comparison(item),node('h3',item.title),node('p',packageName(item)),actions);
    grid.append(card);
  }
  section.append(heading,grid);
  section.hidden = false;
})();
