// Shared by the detailing page and the booking page. Prices and durations come from quote-model.js.
(function () {
  'use strict';

  const Q = window.HolostasisQuote;
  const extraNames = ['photos','filming','shortReels','longVideos'];
  const vehicles = { small:'Small / standard car', medium:'Medium / estate', large:'Large / SUV / 7-seater', bike:'Motorbike' };

  function node(tag, value, className) {
    const el = document.createElement(tag);
    if (value) el.textContent = value;
    if (className) el.className = className;
    return el;
  }

  const range = line => Q.money(line.min) + (line.max === line.min ? '' : '–' + Q.money(line.max));

  function duration(minutes) {
    const hours = Math.floor(minutes/60);
    return [hours && hours + (hours === 1 ? ' hour' : ' hours'), minutes%60 && minutes%60 + ' min'].filter(Boolean).join(' ');
  }

  function read(search) {
    const query = new URLSearchParams(search);
    const options = Object.fromEntries(['size',...extraNames].map(name => [name,query.get(name) || '']));
    options.petHair = query.get('petHair') === '1';
    const quote = Q.estimatePackage(query.get('package'),options);
    return { quote, options, vehicle:query.get('vehicle') || '' };
  }

  function write(pack, vehicle, options) {
    const query = new URLSearchParams({ package:pack.id, vehicle });
    for (const name of ['size',...extraNames]) {
      const value = options[name];
      if (value && value !== 'small') query.set(name,String(value));
    }
    if (options.petHair) query.set('petHair','1');
    return '?' + query;
  }

  function vehicleLabel({ quote, options, vehicle }) {
    if (quote.pack.clean === 'bike') return vehicles.bike;
    if (quote.pack.clean) return vehicles[options.size] || vehicles.small;
    return { car:'Car', motorbike:'Motorbike' }[vehicle] || '';
  }

  function breakdown(quote) {
    const list = node('ul','','summary-lines');
    const row = (label, value, className) => {
      const item = node('li','',className);
      item.append(node('span',label),node('strong',value));
      list.append(item);
    };
    for (const line of quote.lines) {
      // A photo add-on is priced as a photography package; say what the customer gets.
      const photos = quote.pack.clean && Q.packages.find(item => !item.clean && item.photos && item.name === line.label);
      row(photos ? photos.photos+' edited photos' : line.label,range(line));
    }
    if (quote.pack.includesPetHair) row('Pet hair removal','Included');
    if (['photo-reel','signature'].includes(quote.pack.id)) row('One short reel','Included');
    row('Travel','Quoted separately');
    row('Estimated total',range(quote),'summary-total-row');
    return list;
  }

  // A sidebar on wide screens and a compact bar at the bottom of phones.
  function create(aside) {
    const head = node('div','','summary-head');
    const name = node('p','','summary-name');
    const detail = node('p','','summary-detail');
    const total = node('p','','summary-total');
    const toggle = node('button','Details','summary-toggle');
    const body = node('div','','summary-body');
    const actions = node('div','','summary-actions');
    const live = node('p','','visually-hidden');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls','summary-body');
    body.id = 'summary-body';
    live.setAttribute('role','status');
    toggle.addEventListener('click',() => {
      const open = aside.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded',String(open));
    });
    // Phones: the bar leaves the screen to the field and keyboard while typing. It comes back a moment after,
    // so it can never slide under a finger that is already pressing something else.
    const textField = 'input:not([type="radio"],[type="checkbox"]),textarea,select';
    let typing;
    aside.parentElement.addEventListener('focusin',event => {
      clearTimeout(typing);
      if (event.target.matches(textField)) aside.classList.add('is-typing');
      else typing = setTimeout(() => aside.classList.remove('is-typing'),400);
    });
    aside.parentElement.addEventListener('focusout',() => {
      clearTimeout(typing);
      typing = setTimeout(() => aside.classList.remove('is-typing'),400);
    });
    head.append(name,detail,total);
    aside.append(body,head,toggle,actions);
    aside.after(live);

    function set(el, text) {
      if (el.textContent === text) return;
      const changed = Boolean(el.textContent);
      el.textContent = text;
      if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.animate?.([{ opacity:.2, translate:'0 4px' },{ opacity:1, translate:'0 0' }],{ duration:200, easing:'ease-out' });
      }
    }

    return function update(choice, action) {
      const { quote } = choice;
      aside.hidden = !quote;
      if (!quote) return;
      const time = duration(quote.onSite);
      set(name,quote.pack.name);
      set(detail,[vehicleLabel(choice),'about '+time].filter(Boolean).join(' · '));
      set(total,range(quote));
      body.replaceChildren(breakdown(quote),node('p','The final price, including any travel, is agreed with you before the work.','summary-note'));
      actions.replaceChildren(...(action ? [action] : []));
      const message = quote.pack.name+', estimated '+range(quote)+', about '+time+'. Travel is quoted separately.';
      if (live.textContent !== message) live.textContent = message;
    };
  }

  window.HolostasisBooking = { node, range, duration, read, write, vehicles, vehicleLabel, breakdown, create };
})();
