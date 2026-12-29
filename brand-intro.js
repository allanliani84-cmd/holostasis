(function () {
  'use strict';

  const root = document.documentElement;
  const compact = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  if (compact) root.classList.add('mobile-lite');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;

  const navigation = performance.getEntriesByType('navigation')[0];
  const storageKey = 'holostasis-water-opening-v1';
  try {
    if (sessionStorage.getItem(storageKey) && navigation?.type !== 'reload') return;
    sessionStorage.setItem(storageKey,'shown');
  } catch { /* The opening also works when browser storage is disabled. */ }

  root.classList.add('brand-preparing');
  let frame;
  let deadline;
  let finished = false;
  let intro;
  const finish = () => {
    finished = true;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    root.classList.remove('brand-preparing','brand-opening');
    if (intro) intro.hidden = true;
  };
  // Always release the page, including if canvas initialization fails.
  deadline = setTimeout(finish,6500);
  window.addEventListener('pageshow', event => { if (event.persisted) finish(); });
  window.addEventListener('pagehide',finish);
  motion.addEventListener('change',event => { if (event.matches) finish(); });

  function start() {
    if (finished) return;
    intro = document.querySelector('.brand-intro');
    if (!intro) { finish(); return; }
    try {
      intro.removeAttribute('aria-hidden');
      intro.setAttribute('aria-label','Holostasis opening animation');
      intro.innerHTML = '<div class="water-opening-art" aria-hidden="true"><canvas></canvas></div>' +
        '<div class="water-opening-signature" aria-hidden="true"><span>Holostasis</span><p>No rain, no flowers.</p></div>' +
        '<button type="button" class="water-opening-skip">Skip intro</button>';
      intro.querySelector('button').addEventListener('click',finish);
      const canvas = intro.querySelector('canvas');
      const context = canvas.getContext('2d',{ alpha:false });
      if (!context) { finish(); return; }
      const size = Math.min(620,innerWidth,innerHeight * .78);
      const density = Math.min(devicePixelRatio || 1,compact ? 1.5 : 2);
      canvas.width = Math.round(size * density);
      canvas.height = Math.round(size * density);
      context.scale(density,density);
      const scale = size / 620 * 1.22;
      const center = size / 2;
      const smooth = (value,start,end) => {
        const amount = Math.max(0,Math.min(1,(value-start)/(end-start)));
        return amount*amount*(3-2*amount);
      };
      let seed = 9128;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const particles = [];
      // Overlapping curved surfaces give the bloom its depth and folded petal edges.
      for (let ring=0;ring<5;ring++) {
        const petals = 5+ring*2;
        for (let petal=0;petal<petals;petal++) {
          const angle = petal*Math.PI*2/petals + ring*.67;
          const samples = compact ? 125 : 220;
          for (let sample=0;sample<samples;sample++) {
            const along = sample%3 === 0 ? .94+random()*.06 : random();
            const across = random()*2-1;
            const radius = 12+ring*20 + along*(27+ring*11);
            const spread = across*(.38+ring*.025)*Math.sin(along*Math.PI*.7);
            const turn = angle+spread+along*.55;
            const cup = -20-(4-ring)*11 - along*(32+ring*3) + Math.sin(along*Math.PI)*12 + across*across*along*12;
            particles.push({
              x:Math.cos(turn)*radius,
              y:-78+cup,
              z:Math.sin(turn)*radius,
              delay:1.7+ring*.14+along*.35,
              kind:0,seed:random(),glyph:Math.floor(random()*10),
            });
          }
        }
      }
      // The stem and two leaves are particle surfaces, matching the digital flower.
      for (let i=0;i<(compact ? 700 : 1100);i++) {
        const height = random();
        const angle = random()*Math.PI*2;
        particles.push({
          x:Math.sin(height*3.4)*9+Math.cos(angle)*3,
          y:168-height*252,z:Math.sin(angle)*3,
          delay:.85+height*.9,kind:1,seed:random(),glyph:i%10,
        });
      }
      for (const side of [-1,1]) {
        for (let i=0;i<(compact ? 240 : 380);i++) {
          const along = random();
          const across = random()*2-1;
          particles.push({
            x:side*(8+along*100),
            y:78-along*58+across*Math.sin(along*Math.PI)*21,
            z:across*Math.sin(along*Math.PI)*24,
            delay:1.15+along*.45,kind:1,seed:random(),glyph:i%10,
          });
        }
      }
      particles.sort((a,b)=>a.z-b.z);
      const glyphs = document.createElement('canvas');
      glyphs.width = 160;
      glyphs.height = 48;
      const glyphContext = glyphs.getContext('2d');
      if (!glyphContext) { finish(); return; }
      glyphContext.font = '14px monospace';
      glyphContext.textBaseline = 'top';
      const colors = ['#ef729b','#69c7a2','#badfff'];
      for (let row=0;row<3;row++) {
        glyphContext.fillStyle = colors[row];
        for (let column=0;column<10;column++) glyphContext.fillText('01{}*+:.~/'[column],column*16,row*16);
      }
      const drops = Array.from({length:compact ? 28 : 44},()=>({
        x:(random()-.5)*380,y:random()*480,speed:190+random()*160,seed:random(),
      }));
      root.classList.remove('brand-preparing');
      root.classList.add('brand-opening');
      const began = performance.now();
      let lastFrame = -100;

      function draw(now) {
        if (finished) return;
        const elapsed = (now-began)/1000;
        if (elapsed >= 5.35) { finish(); return; }
        frame = requestAnimationFrame(draw);
        if (document.hidden || now-lastFrame < (compact ? 30 : 16)) return;
        lastFrame = now;
        context.fillStyle = '#050706';
        context.fillRect(0,0,size,size);
        context.save();
        context.translate(center,center+20*scale);
        context.scale(scale,scale);
        const ending = 1-smooth(elapsed,3.9,4.65);
        const rainAlpha = (1-smooth(elapsed,.8,2.1))*ending;
        context.strokeStyle = '#b9dcf5';
        context.lineWidth = 1;
        for (const drop of drops) {
          const y = ((drop.y+elapsed*drop.speed)%480)-290;
          context.globalAlpha = rainAlpha*(.15+drop.seed*.4);
          context.beginPath();
          context.moveTo(drop.x,y);
          context.lineTo(drop.x-1,y+7+drop.seed*8);
          context.stroke();
        }
        // A central drop meets the water before the stem grows from its ripple.
        if (elapsed < .85) {
          const y = -240+smooth(elapsed,0,.8)*422;
          context.globalAlpha = .9;
          context.fillStyle = '#d4edff';
          context.beginPath();
          context.ellipse(0,y,2.5,7,0,0,Math.PI*2);
          context.fill();
        }
        for (let ring=0;ring<3;ring++) {
          const age = elapsed-.68-ring*.16;
          if (age<0 || age>3.1) continue;
          context.globalAlpha = (1-age/3.1)*.6*ending;
          context.strokeStyle = '#b9dcf5';
          context.beginPath();
          context.ellipse(0,183,age*85+3,age*19+1,0,0,Math.PI*2);
          context.stroke();
        }
        const rotate = -.42+elapsed*.13;
        const sine = Math.sin(rotate);
        const cosine = Math.cos(rotate);
        const bloom = smooth(elapsed,1.6,3.35);
        for (const point of particles) {
          const reveal = smooth(elapsed,point.delay,point.delay+.5);
          if (!reveal || !ending) continue;
          const opening = point.kind===0 ? .18+.82*bloom : 1;
          const x = point.x*opening;
          const z = point.z*opening;
          const worldX = x*cosine+z*sine;
          const worldZ = z*cosine-x*sine;
          const rise = (1-reveal)*(18+point.seed*35);
          const y = point.y+(point.kind===0 ? worldZ*.4 : worldZ*.2)+rise;
          const depth = 1+worldZ/900;
          const px = worldX*depth;
          const py = y*depth;
          const color = reveal<.75 ? 2 : point.kind===0 ? 0 : 1;
          context.globalAlpha = reveal*ending*(.5+point.seed*.5);
          if (point.seed>.38) {
            const letterSize = 3+depth*1.6+point.seed;
            context.drawImage(glyphs,point.glyph*16,color*16,16,16,px,py,letterSize,letterSize);
          } else {
            context.fillStyle = colors[color];
            context.fillRect(px,py,1.1+point.seed,1.1+point.seed);
          }
          // Water beads peel away from the petals as the flower resolves.
          if (point.kind===0 && point.seed>.985 && elapsed>3.2) {
            const age = elapsed-3.2;
            context.globalAlpha = Math.max(0,1-age)*.6;
            context.fillStyle = '#badfff';
            context.beginPath();
            context.arc(px+age*worldX*.25,py+age*age*95,1.5,0,Math.PI*2);
            context.fill();
          }
        }
        context.restore();
      }
      frame = requestAnimationFrame(draw);
    } catch { finish(); }
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
