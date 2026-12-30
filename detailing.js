(function () {
  'use strict';

  const Q = window.HolostasisQuote;
  const { node, range, duration, read, write, vehicles, create } = window.HolostasisBooking;
  const packages = Q.packages.filter(pack => pack.clean);
  const find = id => Q.packages.find(pack => pack.id === id);
  const root = document.querySelector('#finder');
  const list = root.querySelector('#package-list');
  const extras = root.querySelector('#extras');
  const survey = root.querySelector('#package-survey');
  const next = node('a','Continue','button primary');
  const updateSummary = create(root.querySelector('#booking-summary'));

  const exterior = ['Pre-wash','Hand wash','Wheels','Exterior glass','Towel dry','Tyre dressing'];
  const exteriorDeep = [...exterior,'Extra attention to wheels and trim','Spray protection'];
  const interior = ['Vacuum','Mats','Dashboard and plastics wipe-down','Interior glass'];
  const interiorDeep = [...interior,'More thorough vacuuming','Cleaning around vents, seams and crevices','Pet hair removal'];
  // Wording comes from each package's scope in quote-model.js.
  const about = {
    exterior: { suits:'A regular refresh for the outside.', main:exterior.slice(0,4), all:exterior },
    'exterior-deep': { suits:'A deeper clean for the outside.', main:['Everything in Exterior Maintenance','Extra attention to wheels and trim','Spray protection'], all:exteriorDeep },
    interior: { suits:'A regular refresh for the inside.', main:interior, all:interior },
    'interior-deep': { suits:'A deeper clean for the inside, including pet hair.', main:['Everything in Interior Refresh','More thorough vacuuming','Vents, seams and crevices','Pet hair removal'], all:interiorDeep, not:'Extraction is separate.' },
    mini: { suits:'A regular refresh, inside and out.', main:['Everything in Exterior Maintenance','Everything in Interior Refresh'], all:[...exterior,...interior] },
    full: { suits:'A deeper clean, inside and out.', main:['Everything in Enhanced Exterior','Everything in Interior Detail','Pet hair removal'], all:[...exteriorDeep,...interiorDeep], not:'Extraction and decontamination are separate.' },
    'clean-capture': { suits:'A refresh, then photos while it is clean.', main:['Everything in Mini Valet','5 edited photos'], all:[...exterior,...interior,'5 edited photos'] },
    signature: { suits:'A deeper clean, then photos and a reel.', main:['Everything in Full Valet','10 edited photos','One short reel'], all:[...exteriorDeep,...interiorDeep,'10 edited photos','One short reel'], not:'Extraction and decontamination are separate.' },
    'motorbike-detail': { suits:'A gentle clean for your bike.', main:['Hand wash for tank, fairings and accessible bodywork','Wheel and mudguard cleaning','Windscreen wipe','Hand drying'], not:'Chain cleaning and lubrication are excluded.' },
  };

  const state = { vehicle:'small', service:'exterior', pack:null, carPack:null, petHair:false, photos:0, filming:0, shortReels:0, longVideos:0 };

  // Only pass on extras that this package can take.
  function options(pack = state.pack) {
    const includesReel = pack.id === 'signature';
    return {
      size: pack.clean === 'bike' ? '' : state.vehicle,
      petHair: state.petHair && ['interior','both'].includes(pack.clean) && !pack.includesPetHair,
      photos: pack.photos ? 0 : state.photos,
      filming: includesReel ? 0 : state.filming,
      shortReels: state.shortReels,
      longVideos: state.longVideos,
    };
  }
  const query = () => write(state.pack,state.pack.clean === 'bike' ? 'motorbike' : 'car',options());

  function choose(pack) {
    state.pack = pack;
    if (pack.clean === 'bike') state.vehicle = 'bike';
    else {
      state.carPack = pack;
      state.service = pack.clean;
    }
    render();
  }

  function check(name, value) {
    const input = root.querySelector('input[name="'+name+'"][value="'+value+'"]');
    if (input) input.checked = true;
  }

  function card(pack) {
    const info = about[pack.id];
    const plain = Q.estimatePackage(pack.id,{ size:state.vehicle });
    const el = node('article','','package-card detail-card');
    const chosen = state.pack === pack;
    el.classList.toggle('is-chosen',chosen);
    const facts = node('p','','package-facts');
    facts.append(node('strong',range(plain),'package-price'),node('span','About '+duration(plain.onSite)));
    const main = node('ul','','ticks');
    main.append(...info.main.map(item => node('li',item)));
    el.append(node('h4',pack.name),facts,node('p',info.suits),main);
    const more = info.all && info.all.length > info.main.length;
    if (more) {
      const full = node('details','');
      const items = node('ul','','ticks');
      items.append(...info.all.map(item => node('li',item)));
      full.append(node('summary','Full list'),items);
      el.append(full);
    }
    if (info.not) el.append(node('p',info.not,'small'));
    const button = node('button',chosen ? 'Selected' : 'Select','button '+(chosen ? 'primary' : 'ghost'));
    button.type = 'button';
    button.dataset.pack = pack.id;
    button.setAttribute('aria-pressed',String(chosen));
    button.setAttribute('aria-label',(chosen ? 'Selected: ' : 'Select ')+pack.name);
    button.addEventListener('click',() => {
      choose(pack);
      root.querySelector('[data-pack="'+pack.id+'"]').focus({ preventScroll:true });
    });
    el.append(button);
    return el;
  }

  function chips(name, title, choices) {
    const group = node('fieldset','','chips');
    group.append(node('legend',title));
    for (const [value,label,price] of choices) {
      const chip = node('label','','chip');
      const input = node('input');
      input.type = 'radio';
      input.name = name;
      input.value = value;
      const text = node('span',label);
      if (price) text.append(node('small',price));
      chip.append(input,text);
      group.append(chip);
    }
    group.addEventListener('change',event => {
      state[name] = Number(event.target.value);
      render();
    });
    return group;
  }

  function stepper(name, title) {
    const group = node('div','','stepper');
    const label = node('div');
    const help = node('small');
    label.append(node('strong',title),help);
    const count = node('output','0');
    const button = (sign, change, word) => {
      const el = node('button',sign,'button ghost');
      el.type = 'button';
      el.setAttribute('aria-label',word+' '+title.toLowerCase());
      el.addEventListener('click',() => {
        state[name] = Math.max(0,state[name]+change);
        render();
      });
      return el;
    };
    const less = button('−',-1,'Fewer');
    group.append(label,less,count,button('+',1,'More'));
    return { group, show(text) {
      help.textContent = text;
      count.textContent = state[name];
      // aria-disabled keeps keyboard focus when the count reaches zero.
      less.setAttribute('aria-disabled',String(!state[name]));
    } };
  }

  const photoChips = chips('photos','Photos',[[0,'None'],...['snapshot','portfolio','editorial'].map(find)
    .map(pack => [pack.photos,pack.photos+' edited photos','+'+Q.money(pack.price)])]);
  const filmChips = chips('filming','Filming',[[0,'None'],...['filming-45','filming-90'].map(find)
    .map(pack => [pack.minutes,'Up to '+pack.minutes+' min','+'+Q.money(pack.price)])]);
  const reels = stepper('shortReels','Short reels');
  const longer = stepper('longVideos','Longer videos');
  root.querySelector('#extra-media').append(photoChips,filmChips,reels.group,longer.group);
  const pet = root.querySelector('#extra-pet');
  const petInput = pet.querySelector('input');
  petInput.addEventListener('change',() => { state.petHair = petInput.checked; render(); });

  function renderExtras() {
    const pack = state.pack;
    extras.hidden = !pack;
    if (!pack) return;
    const interiorClean = ['interior','both'].includes(pack.clean);
    pet.hidden = !interiorClean || Boolean(pack.includesPetHair);
    petInput.checked = state.petHair;
    root.querySelector('#extra-pet-included').hidden = !pack.includesPetHair;
    photoChips.hidden = Boolean(pack.photos);
    const included = pack.id === 'signature';
    filmChips.hidden = included;
    const short = find('reel');
    const long = find('long-video');
    reels.show('Up to 30 seconds · '+(included ? Q.money(short.extraPrice)+' each' : Q.money(short.price)+' for the first, then '+Q.money(short.extraPrice)+' each'));
    longer.show('31–60 seconds · '+(included ? Q.money(long.extraPrice)+' each' : Q.money(long.extraPrice)+' each, or '+Q.money(long.price)+' if it is your first edit'));
    root.querySelector('#extra-help').textContent = included
      ? 'One short reel is already included. Edits added here are extra.'
      : 'Adding an edit without a filming time also adds a 45-minute filming session.';
    check('photos',state.photos);
    check('filming',state.filming);
  }

  function render() {
    const bike = state.vehicle === 'bike';
    check('vehicle',state.vehicle);
    check('service',bike ? 'bike' : state.service);
    const shown = [state.vehicle,state.service,state.pack?.id].join();
    if (list.dataset.shown !== shown) {
      list.dataset.shown = shown;
      list.replaceChildren(...packages.filter(pack => pack.clean === (bike ? 'bike' : state.service)).map(card));
    }
    renderExtras();
    if (state.pack) {
      next.href = 'book.html'+query();
      history.replaceState(history.state,'',query()+location.hash);
      updateSummary({ quote:Q.estimatePackage(state.pack.id,options()), options:options(), vehicle:'' },next);
    } else {
      history.replaceState(history.state,'',location.pathname+location.hash);
      updateSummary({ quote:null });
    }
  }

  function setVehicle(vehicle) {
    state.vehicle = vehicle;
    if (vehicle === 'bike') state.pack = find('motorbike-detail');
    else if (state.pack?.clean === 'bike') state.pack = state.carPack;
  }
  root.querySelector('#vehicle-cards').addEventListener('change',event => { setVehicle(event.target.value); render(); });
  root.querySelector('#service-chips').addEventListener('change',event => {
    const service = event.target.value;
    if (service === 'bike') setVehicle('bike');
    else {
      if (state.vehicle === 'bike') setVehicle('small');
      state.service = service;
    }
    render();
  });

  survey.addEventListener('submit',event => {
    event.preventDefault();
    const inputs = Object.fromEntries(new FormData(survey));
    const pack = find(inputs.clean === 'bike' ? 'motorbike-detail' : Q.estimate(inputs).ids[0]);
    const button = node('button','Select '+pack.name,'button ghost');
    button.type = 'button';
    button.addEventListener('click',() => {
      if (pack.clean !== 'bike' && state.vehicle === 'bike') state.vehicle = 'small';
      choose(pack);
      const target = root.querySelector('[data-pack="'+pack.id+'"]');
      target.focus({ preventScroll:true });
      target.closest('article').scrollIntoView({ block:'center' });
    });
    root.querySelector('#package-recommendation').replaceChildren(node('span',pack.name+' · '+Q.money(pack.price)+'. '+pack.scope),button);
  });

  const table = root.querySelector('#compare-body');
  const deep = pack => pack.depth === 2;
  for (const pack of packages.filter(item => item.clean !== 'bike')) {
    const row = node('tr');
    const title = node('th',pack.name);
    title.scope = 'row';
    row.append(title,node('td',Q.money(pack.price)),node('td',duration(pack.onSite)));
    const outside = ['exterior','both'].includes(pack.clean);
    const inside = ['interior','both'].includes(pack.clean);
    row.append(...[
      outside ? (deep(pack) ? 'Deeper clean' : 'Refresh') : '–',
      inside ? (deep(pack) ? 'Deeper clean' : 'Refresh') : '–',
      pack.includesPetHair ? 'Included' : inside ? 'Optional' : '–',
      pack.photos ? pack.photos+' included' : 'Optional',
    ].map(value => node('td',value)));
    table.append(row);
  }

  // The address holds the choice, so refresh, Back and shared links restore it.
  const earlier = read(location.search);
  const restored = packages.find(pack => pack === earlier.quote?.pack);
  if (restored) {
    state.petHair = earlier.options.petHair;
    for (const [name,allowed] of [['photos',[5,12,20]],['filming',[45,90]],['shortReels'],['longVideos']]) {
      const value = Number(earlier.options[name]) || 0;
      state[name] = !allowed || allowed.includes(value) ? value : 0;
    }
    if (restored.clean !== 'bike' && vehicles[earlier.options.size]) state.vehicle = earlier.options.size;
    choose(restored);
  } else render();
})();
