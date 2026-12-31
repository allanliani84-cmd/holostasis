// The photo and video package picker on Wheel Wonders. Prices and durations come from quote-model.js.
(function () {
  'use strict';

  const Q = window.HolostasisQuote;
  const { node, read, write, check, stepper, packageCard, create } = window.HolostasisBooking;
  const packages = Q.packages.filter(pack => !pack.clean && pack.extraPrice === undefined);
  const find = id => Q.packages.find(pack => pack.id === id);
  const root = document.querySelector('#finder');
  const list = root.querySelector('#package-list');
  const survey = root.querySelector('#package-survey');
  const next = node('a','Continue','button primary');
  const updateSummary = create(root.querySelector('#booking-summary'));
  const reel = find('reel');
  const longVideo = find('long-video');

  // Wording comes from each package's scope in quote-model.js.
  const about = {
    snapshot: { suits:'A few strong shots of your vehicle.', main:['5 edited photos','Up to 30 minutes','One location'] },
    portfolio: { suits:'More angles and details.', main:['12 edited photos','Up to 60 minutes','One location'] },
    editorial: { suits:'The largest set of photos.', main:['20 edited photos','Up to 2 hours','Up to two nearby locations'] },
    'filming-45': { suits:'Filming for a short clip or two.', main:['Up to 45 minutes of filming','One stationary vehicle'], not:'Finished videos are added separately.' },
    'filming-90': { suits:'More time for more angles.', main:['Up to 90 minutes of filming','One stationary vehicle'], not:'Finished videos are added separately.' },
    'photo-reel': { suits:'Photos and a reel from one visit.', main:['5 edited photos','One short reel, up to 30 seconds','Up to an hour on location'], not:'Extra videos can be added.' },
  };
  const kindOf = pack => pack.id === 'photo-reel' ? 'both' : pack.minutes ? 'video' : 'photo';

  const state = { vehicle:'car', kind:'photo', pack:null, shortReels:0, longVideos:0 };
  const options = () => kindOf(state.pack) === 'photo' ? {} : { shortReels:state.shortReels, longVideos:state.longVideos };
  const query = () => write(state.pack,state.vehicle,options());
  const set = (name, value) => { state[name] = value; render(); };

  function choose(pack) {
    state.pack = pack;
    state.kind = kindOf(pack);
    render();
  }

  function card(pack) {
    return packageCard({
      pack, info:about[pack.id], quote:Q.estimatePackage(pack.id), chosen:state.pack === pack,
      onChoose() {
        choose(pack);
        root.querySelector('[data-pack="'+pack.id+'"]').focus({ preventScroll:true });
      },
    });
  }

  const reels = stepper('Short reels',value => set('shortReels',value));
  const longer = stepper('Longer videos',value => set('longVideos',value));
  root.querySelector('#extra-media').append(reels.group,longer.group);

  function renderVideos() {
    const kind = state.pack && kindOf(state.pack);
    root.querySelector('#extras').hidden = !kind || kind === 'photo';
    if (!kind || kind === 'photo') return;
    const included = kind === 'both';
    reels.show(state.shortReels,'Vertical, up to 30 seconds · '+(included ? Q.money(reel.extraPrice)+' each'
      : Q.money(reel.price)+' for the first, then '+Q.money(reel.extraPrice)+' each'));
    longer.show(state.longVideos,'31–60 seconds · '+(included ? Q.money(longVideo.extraPrice)+' each'
      : Q.money(longVideo.extraPrice)+' each, or '+Q.money(longVideo.price)+' if it is your first video'));
    const help = included ? 'One short reel is already included. Videos added here are extra.'
      : state.shortReels || state.longVideos ? ''
      : 'No finished video is included yet. Add at least one if you would like an edited clip.';
    const helpText = root.querySelector('#extra-help');
    helpText.hidden = !help;
    if (helpText.textContent !== help) helpText.textContent = help;
  }

  function render() {
    check(root,'vehicle',state.vehicle);
    check(root,'kind',state.kind);
    const shown = [state.kind,state.pack?.id].join();
    if (list.dataset.shown !== shown) {
      list.dataset.shown = shown;
      list.replaceChildren(...packages.filter(pack => kindOf(pack) === state.kind).map(card));
    }
    renderVideos();
    if (!state.pack) return;
    next.href = 'book.html'+query();
    history.replaceState(history.state,'',query()+location.hash);
    updateSummary({ quote:Q.estimatePackage(state.pack.id,options()), options:options(), vehicle:state.vehicle },next);
  }

  root.querySelector('#vehicle-cards').addEventListener('change',event => set('vehicle',event.target.value));
  root.querySelector('#media-chips').addEventListener('change',event => set('kind',event.target.value));

  survey.addEventListener('submit',event => {
    event.preventDefault();
    const pack = find(new FormData(survey).get('media'));
    const button = node('button','Select '+pack.name,'button ghost');
    button.type = 'button';
    button.addEventListener('click',() => {
      choose(pack);
      const target = root.querySelector('[data-pack="'+pack.id+'"]');
      target.focus({ preventScroll:true });
      target.closest('article').scrollIntoView({ block:'center' });
    });
    root.querySelector('#package-recommendation').replaceChildren(node('span',pack.name+' · '+Q.money(pack.price)+'. '+pack.scope),button);
  });

  // The address holds the choice, so refresh, Back and shared links restore it.
  const earlier = read(location.search);
  const restored = packages.find(pack => pack === earlier.quote?.pack);
  if (earlier.vehicle === 'motorbike') state.vehicle = 'motorbike';
  if (restored) {
    for (const name of ['shortReels','longVideos']) state[name] = Number(earlier.options[name]) || 0;
    choose(restored);
  } else render();
})();
