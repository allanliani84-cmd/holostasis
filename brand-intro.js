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
  deadline = setTimeout(finish,7500);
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
      // Curved, overlapping cups spiral into an upright rose heart.
      // Each patch carries its own dark surface and luminous code texture.
      const petals = [];
      const resolution = compact ? 16 : 22;
      const layers = [
        { count:5, radius:109, height:122, base:-69, curl:14, turn:.15 },
        { count:6, radius:84, height:130, base:-72, curl:13, turn:.72 },
        { count:5, radius:59, height:140, base:-76, curl:7, turn:1.4 },
        { count:4, radius:36, height:143, base:-79, curl:3, turn:2.2 },
        { count:3, radius:17, height:138, base:-81, curl:1, turn:2.9 },
      ];
      for (let layer=0;layer<layers.length;layer++) {
        const spec=layers[layer];
        for (let petal=0;petal<spec.count;petal++) {
          const angle=petal*Math.PI*2/spec.count+spec.turn+Math.sin(petal*2.4+layer)*.12;
          const surface=(u,v,open)=>{
            const edge=Math.abs(u);
            const spread=(.68+layer*.04)*u*(.25+.75*Math.sin(v*Math.PI/2));
            const turn=angle+spread+v*.21;
            const roll=Math.pow(Math.max(0,(v-.72)/.28),2);
            const radius=7+Math.pow(v,.48)*(spec.radius-7)*( .25+.75*open )+roll*spec.curl;
            const crown=1-.085*Math.pow(edge,2);
            const y=spec.base-spec.height*v*crown+roll*spec.curl*.85
              +Math.sin(u*3+angle)*3*v;
            return {x:Math.cos(turn)*radius,y,z:Math.sin(turn)*radius};
          };
          const patches=[];
          for(let row=0;row<resolution;row++)for(let col=0;col<resolution;col++) {
            const u=-1+col*2/resolution,v=row/resolution;
            const uv=[[u,v],[u+2/resolution,v],[u+2/resolution,v+1/resolution],[u,v+1/resolution]];
            patches.push({closed:uv.map(([a,b])=>surface(a,b,0)),open:uv.map(([a,b])=>surface(a,b,1)),
              seed:random(),jitter:random(),glyph:Math.floor(random()*10),edge:row===resolution-1,
              shade:.35+.5*(row/resolution)+.15*Math.cos(angle-.7)});
          }
          petals.push({patches,delay:1.9+(4-layer)*.15});
        }
      }
      const greenery=[];
      // A gently curved substantial stem, with pointed, veined rose leaves.
      for(let i=0;i<(compact?1300:2000);i++) {
        const h=random(),a=random()*Math.PI*2;
        greenery.push({x:Math.sin(h*3.4)*8+Math.cos(a)*5.4,y:168-h*244,z:Math.sin(a)*5.4,
          delay:.7+h*1.1,seed:random(),glyph:i%10,vein:false});
      }
      for(const [side,base,length] of [[-1,75,100],[1,34,88]]) {
        for(let i=0;i<(compact?750:1150);i++) {
          const v=random(),u=random()*2-1;
          const width=Math.pow(Math.sin(v*Math.PI),.85)*24*(1+.055*Math.sin(v*70));
          greenery.push({x:side*(7+v*length),y:base-v*67+u*width*.72,
            z:u*width*.75+Math.sin(v*Math.PI)*14,delay:1.15+v*.55,
            seed:random(),glyph:i%10,vein:Math.abs(u)<.065 || Math.abs(u-((v*7)%1)*1.8+.9)<.04});
        }
      }
      const glyphs = document.createElement('canvas');
      glyphs.width = 160;
      glyphs.height = 48;
      const glyphContext = glyphs.getContext('2d');
      if (!glyphContext) { finish(); return; }
      glyphContext.font = '14px monospace';
      glyphContext.textBaseline = 'top';
      const colors = ['#edb3cd','#69c7a2','#badfff'];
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
        if (elapsed >= 6.4) { finish(); return; }
        frame = requestAnimationFrame(draw);
        if (document.hidden || now-lastFrame < (compact ? 30 : 16)) return;
        lastFrame = now;
        context.fillStyle = '#050706';
        context.fillRect(0,0,size,size);
        context.save();
        context.translate(center,center+20*scale);
        context.scale(scale,scale);
        const ending = 1-smooth(elapsed,5.55,6.4);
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
        const rotate = -.24+smooth(elapsed,1.6,4.8)*.34;
        const sine = Math.sin(rotate),cosine = Math.cos(rotate);
        const project = p => {
          const x=p.x*cosine+p.z*sine,z=p.z*cosine-p.x*sine;
          return {x:x*(1+z/1400),y:(p.y+z*.43)*(1+z/1400),z};
        };
        const stemGrowth=smooth(elapsed,.75,2);
        for(const point of greenery) {
          const reveal=smooth(elapsed,point.delay,point.delay+.55);
          if(!reveal)continue;
          const p=project({...point,y:168+(point.y-168)*stemGrowth});
          context.globalAlpha=reveal*ending*(.45+point.seed*.5);
          context.fillStyle=point.vein?'#b3dfb0':point.seed>.55?'#6daa83':'#387856';
          context.fillRect(p.x,p.y,point.vein?1.6:1.25,point.vein?1.6:1.25);
          if(point.seed>.88)context.drawImage(glyphs,point.glyph*16,16,16,16,p.x,p.y,3.5,3.5);
        }
        const patches=[];
        for(const petal of petals) {
          const open=smooth(elapsed,petal.delay,petal.delay+1.35);
          const reveal=smooth(elapsed,1.65,2.55);
          if(!reveal)continue;
          for(const patch of petal.patches) {
            const points=patch.open.map((p,i)=>project({
              x:patch.closed[i].x+(p.x-patch.closed[i].x)*open,
              y:p.y+(1-reveal)*((168+p.y)*-.42),
              z:patch.closed[i].z+(p.z-patch.closed[i].z)*open,
            }));
            patches.push({patch,points,z:points.reduce((sum,p)=>sum+p.z,0)/4,reveal});
          }
        }
        // Painter order hides rear petals and preserves distinct overlapping folds.
        patches.sort((a,b)=>a.z-b.z);
        for(const {patch,points,reveal} of patches) {
          const shade=patch.shade;
          context.globalAlpha=ending*reveal;
          context.fillStyle=`rgb(${Math.round(15+shade*14)},${Math.round(8+shade*6)},${Math.round(13+shade*12)})`;
          context.beginPath();
          context.moveTo(points[0].x,points[0].y);
          for(let i=1;i<4;i++)context.lineTo(points[i].x,points[i].y);
          context.closePath();context.fill();
          const u=.12+patch.seed*.76,v=.12+patch.jitter*.76;
          const x=points[0].x*(1-u)*(1-v)+points[1].x*u*(1-v)+points[2].x*u*v+points[3].x*(1-u)*v;
          const y=points[0].y*(1-u)*(1-v)+points[1].y*u*(1-v)+points[2].y*u*v+points[3].y*(1-u)*v;
          context.globalAlpha=ending*reveal*(.6+shade*.3);
          context.fillStyle=patch.edge?'#f5b8ce':patch.seed>.5?'#d58da9':'#a96285';
          context.fillRect(x,y,1+patch.seed*.5,1+patch.seed*.5);
          if(patch.seed>.35)context.drawImage(glyphs,patch.glyph*16,0,16,16,x,y,2.7+patch.seed,2.7+patch.seed);
          if(patch.edge) {
            context.strokeStyle='#e8a7bf';context.lineWidth=.65;
            context.globalAlpha=ending*reveal*.7;
            context.beginPath();context.moveTo(points[3].x,points[3].y);context.lineTo(points[2].x,points[2].y);context.stroke();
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
