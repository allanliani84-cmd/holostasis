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
  deadline = setTimeout(finish,9500);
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
      const lerp=(a,b,t)=>a+(b-a)*t;
      const petals=[];
      const rows=compact?28:36,columns=compact?24:32;
      const golden=Math.PI*(3-Math.sqrt(5));
      // Forty-two curved petals wrap around the upright heart in overlapping tiers.
      for(let index=0;index<42;index++) {
        const counts=[8,9,10,9,6],radii=[14,32,56,83,110],heights=[153,145,132,116,105];
        let layer=0,local=index;
        while(local>=counts[layer])local-=counts[layer++];
        const k=layer/4,turn=local*Math.PI*2/counts[layer]+layer*golden,
          spread=Math.PI/counts[layer]*1.52;
        const sheet=open=>{
          const points=[];
          for(let col=0;col<=columns;col++) {
            const u=-1+2*col/columns;
            for(let row=0;row<=rows;row++) {
              const v=row/rows,opening=.18+.82*open;
              const radius=6+Math.pow(v,.53)*radii[layer]*opening;
              const lip=Math.pow(Math.max(0,(v-.7)/.3),2)*k*20*open;
              const azimuth=turn+u*spread*(.25+.75*Math.sin(v*Math.PI/2))+v*.24;
              const ruffle=Math.sin(u*6+turn)*Math.pow(v,6)*2.2;
              const r=radius+lip;
              const height=heights[layer]*v*(1-.09*u*u)-lip*.7+ruffle;
              points.push({x:Math.cos(azimuth)*r,y:-69-height,z:Math.sin(azimuth)*r});
            }
          }
          return points;
        };
        const closed=sheet(0),open=sheet(1),patches=[];
        for(let col=0;col<columns;col++)for(let row=0;row<rows;row++) {
          const i=col*(rows+1)+row,ids=[i,i+rows+1,i+rows+2,i+1];
          patches.push({closed:ids.map(i=>closed[i]),open:ids.map(i=>open[i]),seed:random(),
            glyph:Math.floor(random()*10),edge:row===rows-1,shade:.35+.65*row/rows});
        }
        petals.push({patches,delay:2.8+(1-k)*.65});
      }
      const greenery=[];
      const stemX=h=>Math.sin(h*2.7)*7-3;
      for(let row=0;row<160;row++)for(let col=0;col<(compact?9:13);col++) {
        const h=row/159,a=col*Math.PI*2/(compact?9:13);
        greenery.push({x:stemX(h)+Math.cos(a)*5.5,y:168-h*242,z:Math.sin(a)*5.5,
          delay:.65+h*1.1,seed:random(),glyph:(col+row)%10,vein:false});
      }
      // Three arched, folded blades, tapering to a downward-pointing tip.
      for(const [side,base,length,depth] of [[-1,58,117,5],[1,0,109,-16],[1,123,64,30]]) {
        const n=compact?54:72,m=compact?12:17;
        for(let row=0;row<n;row++)for(let col=0;col<m;col++) {
          const v=row/(n-1),u=-1+2*col/(m-1),width=Math.pow(Math.sin(v*Math.PI),.9)*24;
          greenery.push({x:side*(8+v*length),y:base-44*Math.sin(v*Math.PI)+v*v*45+Math.abs(u)*width*.28,
            z:depth+u*width+Math.sin(v*Math.PI)*8,delay:1.25+v*.6,
            seed:random(),glyph:(row+col)%10,vein:Math.abs(u)<.09});
        }
      }
      // Narrow green sepals support the base of the bud.
      for(let leaf=0;leaf<5;leaf++)for(let i=0;i<160;i++) {
        const v=random(),u=(random()-.5)*Math.sin(v*Math.PI)*9,a=leaf*Math.PI*2/5;
        greenery.push({x:Math.cos(a)*v*34+u,y:-66-v*12+v*v*17,z:Math.sin(a)*v*34,
          delay:1.8+v*.25,seed:random(),glyph:i%10,vein:false});
      }
      const glyphs = document.createElement('canvas');
      glyphs.width = 160;
      glyphs.height = 48;
      const glyphContext = glyphs.getContext('2d');
      if (!glyphContext) { finish(); return; }
      glyphContext.font = 'bold 15px monospace';
      glyphContext.textBaseline = 'top';
      const colors = ['#ff8fc7','#58d8a6','#badfff'];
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
        if (elapsed >= 8.5) { finish(); return; }
        frame = requestAnimationFrame(draw);
        if (document.hidden || now-lastFrame < (compact ? 30 : 16)) return;
        lastFrame = now;
        context.fillStyle = '#050706';
        context.fillRect(0,0,size,size);
        context.save();
        context.translate(center,center+20*scale);
        context.scale(scale,scale);
        const ending = 1-smooth(elapsed,7.6,8.5);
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
        const rotate = -.22+smooth(elapsed,2.8,7.8)*.34;
        const sine = Math.sin(rotate),cosine = Math.cos(rotate);
        const project = p => {
          const x=p.x*cosine+p.z*sine,z=p.z*cosine-p.x*sine;
          return {x:x*(1+z/1400),y:(p.y+z*.48)*(1+z/1400),z:z-p.y*.48};
        };
        const stemGrowth=smooth(elapsed,.75,2);
        for(const point of greenery) {
          const reveal=smooth(elapsed,point.delay,point.delay+.55);
          if(!reveal)continue;
          const p=project({...point,y:168+(point.y-168)*stemGrowth});
          context.globalAlpha=reveal*ending*(.45+point.seed*.5);
          context.drawImage(glyphs,point.glyph*16,16,16,16,p.x,p.y,3.6,3.6);
        }
        const patches=[];
        for(const petal of petals) {
          const open=smooth(elapsed,petal.delay,petal.delay+2.5);
          for(const patch of petal.patches) {
            const arrival=1.8+Math.max(0,(-69-patch.closed[0].y)/160)*.45+patch.seed*.25;
            const reveal=smooth(elapsed,arrival,arrival+.8);
            if(!reveal)continue;
            const points=patch.open.map((p,i)=>project({
              x:patch.closed[i].x+(p.x-patch.closed[i].x)*open+Math.sin(patch.seed*31+elapsed*2)*(1-reveal)*55,
              y:patch.closed[i].y+(p.y-patch.closed[i].y)*open+(1-reveal)*120,
              z:patch.closed[i].z+(p.z-patch.closed[i].z)*open,
            }));
            patches.push({patch,points,z:points.reduce((sum,p)=>sum+p.z,0)/4,reveal});
          }
        }
        // A small depth buffer keeps the letter surfaces visible without
        // painting neighbouring glyphs over one another or showing rear petals.
        const grid=256,unit=2.4,depths=new Float32Array(grid*grid);depths.fill(-1e6);
        const raster=(a,b,c)=>{
          const ax=(a.x+307)/unit,ay=(a.y+340)/unit;
          const bx=(b.x+307)/unit,by=(b.y+340)/unit;
          const cx=(c.x+307)/unit,cy=(c.y+340)/unit;
          const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
          if(Math.abs(det)<.001)return;
          const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(grid-1,Math.ceil(Math.max(ax,bx,cx)));
          const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(grid-1,Math.ceil(Math.max(ay,by,cy)));
          for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
            const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det;
            const v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det,w=1-u-v;
            if(u>=-.06&&v>=-.06&&w>=-.06) {
              const i=y*grid+x,z=u*a.z+v*b.z+w*c.z;
              if(z>depths[i])depths[i]=z;
            }
          }
        };
        for(const {points:p} of patches){raster(p[0],p[1],p[2]);raster(p[0],p[2],p[3]);}
        patches.sort((a,b)=>a.z-b.z);
        for(const item of patches) {
          const p=item.points,a=p[0],b=p[1],c=p[3];
          const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
          const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
          const norm=Math.hypot(nx,ny,nz)||1;
          item.light=.12+.88*Math.max(0,(nx*-.35+ny*-.55+nz*.76)*Math.sign(nz)/norm);
          context.globalAlpha=ending*item.reveal;
          const l=item.light;
          context.fillStyle=`rgb(${Math.round(7+32*l)},${Math.round(2+5*l)},${Math.round(5+18*l)})`;
          context.beginPath();context.moveTo(p[0].x,p[0].y);
          for(let i=1;i<4;i++)context.lineTo(p[i].x,p[i].y);
          context.closePath();context.fill();
        }
        for(const {patch,points,reveal,light} of patches) {
          const origin={x:0,y:0,z:0};
          for(const p of points){origin.x+=p.x/4;origin.y+=p.y/4;origin.z+=p.z/4;}
          const gx=Math.floor((origin.x+307)/unit),gy=Math.floor((origin.y+340)/unit);
          if(gx<0||gy<0||gx>=grid||gy>=grid||origin.z<depths[gy*grid+gx]-4)continue;
          const dx=points[1].x-points[0].x,dy=points[1].y-points[0].y;
          const width=Math.hypot(dx,dy),height=Math.hypot(points[3].x-points[0].x,points[3].y-points[0].y);
          if(width<.3||height<.3)continue;
          const edge=patch.edge?1:.85;
          context.globalAlpha=ending*reveal*(.12+light*.88)*edge;
          context.save();context.translate(origin.x,origin.y);context.rotate(Math.atan2(dy,dx));
          context.drawImage(glyphs,patch.glyph*16,0,16,16,-2.2,-2.5,
            Math.max(4.6,Math.min(6.2,width*2.2)),Math.max(4.8,Math.min(6.5,height*2.2)));
          context.restore();
          if(patch.edge) {
            context.globalAlpha=ending*reveal*.5;context.strokeStyle='#fa8abb';context.lineWidth=.55;
            context.beginPath();context.moveTo(points[3].x,points[3].y);context.lineTo(points[2].x,points[2].y);context.stroke();
          }
          if(elapsed>6.35&&patch.seed>.982) {
            const age=elapsed-6.35,drift=age*age*18;
            context.globalAlpha=Math.max(0,1-age*.44)*ending*.7;
            context.drawImage(glyphs,patch.glyph*16,0,16,16,
              origin.x+Math.sin(patch.seed*93+age)*drift,origin.y-drift*1.3,3.5,3.5);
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
