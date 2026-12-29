(() => {
  'use strict';
  const root = document.documentElement;
  const button = document.querySelector('.eclipse');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'holostasis.theme';
  const scene = document.createElement('div');
  scene.className = 'studio';
  scene.setAttribute('aria-hidden','true');
  scene.innerHTML = `
    <div class="softbox"></div><div class="sweep"></div>
    <svg viewBox="0 0 1000 800" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="strip">
          <stop stop-color="#f5f2ed" stop-opacity="0"/>
          <stop offset=".32" stop-color="#f5f2ed"/>
          <stop offset=".67" stop-color="#e8d3b8" stop-opacity=".45"/>
          <stop offset="1" stop-color="#d4a693" stop-opacity="0"/>
        </linearGradient>
        <path id="arc" d="M-110 677 C210 275 100 138 497 -54 M1080 105 C851 360 1009 562 595 873"/>
      </defs>
      <g stroke="url(#strip)">
        <use href="#arc" opacity=".037" stroke-width="52"/>
        <use href="#arc" opacity=".056" stroke-width="21"/>
        <use href="#arc" opacity=".09" stroke-width="8"/>
        <use href="#arc" opacity=".16" stroke-width="3"/>
        <use href="#arc" stroke-width="1"/>
        <use href="#arc" transform="translate(5 7)" opacity=".22"/>
      </g>
    </svg>`;
  document.body.append(scene);
  button.innerHTML = `
    <span aria-hidden="true" class="rail"><span>Dark</span><span>Light</span></span>
    <span aria-hidden="true" class="lens">
      <span class="pane">
        <span class="refraction"></span>
        <svg viewBox="-18 -18 36 36" fill="white">
          <defs><mask id="eclipse-mask" maskUnits="userSpaceOnUse" x="-18" y="-18" width="36" height="36">
            <rect x="-18" y="-18" width="36" height="36"/>
            <circle id="shadow-disc" r="9.7" fill="black"/>
          </mask></defs>
          <g id="sunbeams" stroke="white" stroke-linecap="round" stroke-width="1.9">
            ${Array.from({length:8},(_,i)=>'<path transform="rotate('+i*45+')" d="M0 -10v-3.5"/>').join('')}
          </g>
          <circle id="sun-disc" mask="url(#eclipse-mask)" r="10"/>
          <g id="totality">
            <circle r="9.6" fill="#0b0909" stroke="#ffebcd" stroke-width=".95"/>
            <g id="diamond"><circle cy="-9.7" r="1.42"/><path d="M-6 -9.7L0 -10.1L6 -9.7L0 -9.3Z"/></g>
          </g>
        </svg>
      </span>
    </span>`;
  const disc = button.querySelector('#sun-disc');
  const shade = button.querySelector('#shadow-disc');
  const ring = button.querySelector('#totality');
  const glint = button.querySelector('#diamond');
  const rays = button.querySelector('#sunbeams');
  const wave = scene.querySelector('.sweep');
  const smooth = (a,b,x) => {
    const u = Math.max(0,Math.min(1,(x-a)/(b-a)));
    return u*u*(3-2*u);
  };
  // The playhead is shared in both directions, including mid-flight reversals.
  function paint(t) {
    const x = .5*(smooth(.035,.565,t)+smooth(.435,.965,t));
    const corona = smooth(.397,.47,t)*(1-smooth(.53,.61,t));
    const sunlight = 1-smooth(.13,.32,t);
    const day = 1-smooth(.055,.43,t);
    const travel = Math.sin(Math.PI*t);
    const occult = -15*(1-smooth(.24,.453,t))+4.5*smooth(.544,.81,t);
    shade.setAttribute('transform','translate('+occult+' '+(-occult)+')');
    disc.setAttribute('r',10-3.5*sunlight);
    rays.style.opacity = sunlight;
    rays.setAttribute('transform','scale('+(.63+.37*sunlight)+')');
    ring.style.opacity = corona;
    glint.setAttribute('transform','rotate('+(22+47*smooth(.42,.58,t))+')');
    glint.style.opacity = smooth(.41,.49,t)*(1-smooth(.52,.59,t));
    const set = (k,v) => button.style.setProperty(k,v);
    set('--slide',100*x+'%');
    set('--bend',1+.048*Math.sin(Math.PI*2*t)**2-.009*smooth(.86,.94,t)*(1-smooth(.94,1,t)));
    set('--fire',corona);
    set('--sun',1-smooth(.11,.32,t));
    set('--moon',smooth(.69,.9,t));
    set('--clear',day);
    scene.style.opacity = 1-.82*corona;
    wave.style.opacity = travel*travel;
    wave.style.transform = 'translateX('+(x*150-75)+'%)';
    document.body.style.setProperty('--ambient',1-day-.91*corona);
    root.style.setProperty('--day',day*100+'%');
  }
  let target = root.dataset.theme === 'light' ? 0 : 1;
  let time = target, frame = 0, last;
  function tick(now) {
    const delta = Math.max(0,now-last)/1050;
    last = now;
    time = reduced.matches ? target : target ? Math.min(1,time+delta) : Math.max(0,time-delta);
    paint(time);
    frame = time === target ? 0 : requestAnimationFrame(tick);
    if (!frame) {
      root.style.removeProperty('--day');
      document.body.style.removeProperty('--ambient');
    }
  }
  function select(dark, animate) {
    target = Number(dark);
    button.setAttribute('aria-checked',String(dark));
    root.dataset.theme = dark ? 'dark' : 'light';
    if (!animate || reduced.matches) time = target;
    if (frame) cancelAnimationFrame(frame);
    last = performance.now();
    tick(last);
  }
  select(Boolean(target),false);
  button.disabled = false;
  button.addEventListener('click',()=>{
    select(!target,true);
    try { localStorage.setItem(key,root.dataset.theme); } catch {}
  });
  addEventListener('pageshow',e=>{
    if(e.persisted) try { select(localStorage.getItem(key)!=='light',false); } catch {}
  });
  addEventListener('storage',e=>{
    if(e.key===key) select(e.newValue!=='light',false);
  });
  const mouse = matchMedia('(hover:hover) and (pointer:fine)');
  addEventListener('pointermove',e=>{
    if (!mouse.matches || reduced.matches || e.pointerType!=='mouse' || root.classList.contains('brand-preparing')) return;
    scene.style.translate = (e.clientX/innerWidth-.5)*18+'px '+(e.clientY/innerHeight-.5)*8+'px';
    if(button.contains(e.target)) {
      const r=button.getBoundingClientRect();
      button.style.setProperty('--tilt',((e.clientX-r.left)/r.width-.5)*4+'px');
    }
  },{passive:true});
  button.addEventListener('pointerleave',()=>button.style.removeProperty('--tilt'));
})();
