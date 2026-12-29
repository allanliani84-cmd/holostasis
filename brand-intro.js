(function () {
  'use strict';
  const root=document.documentElement;
  const compact=matchMedia('(max-width:760px), (pointer:coarse)').matches;
  if(compact)root.classList.add('mobile-lite');
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  if(motion.matches)return;
  // Replay for fresh visits and refreshes, regardless of earlier tab visits.
  // Keep normal page-to-page navigation and browser Back immediate.
  const navigation=performance.getEntriesByType('navigation')[0]?.type;
  let internalNavigation=false;
  try{internalNavigation=!!document.referrer&&new URL(document.referrer).origin===location.origin;}catch{}
  if(navigation==='back_forward'||(navigation!=='reload'&&internalNavigation))return;
  root.classList.add('brand-preparing');
  let intro,frame,gl,finished=false,deadline;
  const finish=()=>{
    if(finished)return;
    finished=true;cancelAnimationFrame(frame);clearTimeout(deadline);
    root.classList.remove('brand-preparing','brand-opening');
    if(intro)intro.hidden=true;
    if(gl){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  };
  let texture,buffer,program;
  deadline=setTimeout(finish,11000);
  addEventListener('pagehide',finish);
  addEventListener('pageshow',e=>{if(e.persisted)finish();});
  motion.addEventListener('change',e=>{if(e.matches)finish();});
  const smooth=(t,a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
  function start(){
    if(finished)return;
    intro=document.querySelector('.brand-intro');
    if(!intro){finish();return;}
    intro.innerHTML='<div class="water-opening-art" aria-hidden="true"><canvas class="rose-scene"></canvas><canvas class="rose-water"></canvas></div><button type="button" class="water-opening-skip">Skip intro</button>';
    intro.removeAttribute('aria-hidden');intro.setAttribute('aria-label','Holostasis opening animation');
    intro.querySelector('button').addEventListener('click',finish);
    const scene=intro.querySelector('.rose-scene'),water=intro.querySelector('.rose-water');
    const art=new Image();
    art.onload=()=>{if(!finished)render(scene,water,art);};
    art.onerror=finish;
    art.src='assets/typographic-rose.webp?v=1';
  }
  function render(scene,water,art,software=false){
    try {
      const ratio=art.naturalHeight/art.naturalWidth;
      const width=Math.min(650,innerWidth*.96,innerHeight*.76/ratio),height=width*ratio;
      const dpr=Math.min(devicePixelRatio||1,compact?1.5:2);
      for(const canvas of [scene,water]) {
        canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
        canvas.style.width=width+'px';canvas.style.height=height+'px';
      }
      const ctx=water.getContext('2d');
      gl=software?null:scene.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'low-power'});
      if(!ctx){finish();return;}
      let drawRose;
      if(gl){
      scene.addEventListener('webglcontextlost',finish,{once:true});
      const vertex=`
        precision highp float;
        attribute vec2 aUV;
        varying vec2 vUV;
        varying float vReveal;
        uniform sampler2D uArt;
        uniform float uTime;
        float ease(float a,float b,float t){return smoothstep(a,b,t);}
        void main(){
          vUV=aUV;
          float pink=1.-step(.495,aUV.y);
          float green=1.-pink;
          float x=aUV.x-.5;
          float y=.5-aUV.y;
          float stem=.425;
          float edge=clamp(abs(x)/.43,0.,1.);
          float bloom=ease(2.7-edge*.38,6.65-edge*.7,uTime);
          float unfurl=mix(.12,1.,bloom);
          float base=.035;
          // The outer petals begin to open before the folded rose heart.
          x=mix(x,x*unfurl-.06*(1.-bloom),pink);
          y=mix(y,base+(y-base)*mix(.94,1.,bloom),pink);
          float leaf=ease(1.1+(.92-aUV.y)*.45,2.7,uTime);
          x=mix(x,x*mix(.15,1.,leaf),green);
          y=mix(y,-stem+(y+stem)*mix(.15,1.,ease(.65,2.05,uTime)),green);
          float grow=ease(.65,2.1,uTime);
          float greenReveal=ease(1.-grow*.65-.035,1.-grow*.65+.035,aUV.y);
          float pinkReveal=ease(1.95,2.9,uTime);
          vReveal=mix(1.,greenReveal,green)*mix(1.,pinkReveal,pink);
          // Shallow depth gives the textured flower a restrained camera orbit.
          float depth=pink*(.10*(1.-edge)+.018*sin(aUV.y*45.));
          float orbit=sin((uTime-3.)*.5)*.065*ease(2.7,5.,uTime);
          float px=x*cos(orbit)+depth*sin(orbit);
          float breath=1.+pink*.004*sin(uTime*1.6);
          px*=breath;
          float sway=sin(uTime*.85)*.006*ease(2.,4.,uTime);
          px+=sway*(y+.45);
          gl_Position=vec4(px*2.,y*2.,0.,1.);
        }`;
      const fragment=`
        precision mediump float;
        uniform sampler2D uArt;
        uniform float uTime;
        varying vec2 vUV;
        varying float vReveal;
        void main(){
          vec3 c=texture2D(uArt,vUV).rgb;
          float light=max(c.r,max(c.g,c.b));
          float alpha=smoothstep(.008,.035,light)*vReveal;
          float fade=1.-smoothstep(8.05,8.8,uTime);
          gl_FragColor=vec4(c,alpha*fade);
        }`;
      function shader(type,source){
        const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Opening shader compilation failed');
        return s;
      }
      program=gl.createProgram();
      const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
      gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Opening program link failed');
      gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
      const vertices=[],nx=96,ny=120;
      for(let y=0;y<ny;y++)for(let x=0;x<nx;x++) {
        const a=x/nx,b=y/ny,c=(x+1)/nx,d=(y+1)/ny;
        vertices.push(a,b,c,b,c,d,a,b,c,d,a,d);
      }
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
      const location=gl.getAttribLocation(program,'aUV');
      gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
      texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
      gl.uniform1i(gl.getUniformLocation(program,'uArt'),0);
      const time=gl.getUniformLocation(program,'uTime');
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.viewport(0,0,scene.width,scene.height);
      drawRose=t=>{
        gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(time,t);gl.drawArrays(gl.TRIANGLES,0,vertices.length/2);
      };
      }else{
        const paint=scene.getContext('2d');
        if(!paint){finish();return;}
        paint.scale(dpr,dpr);
        drawRose=t=>{
          paint.clearRect(0,0,width,height);
          const fade=1-smooth(t,8.05,8.8),sway=Math.sin(t*.85)*width*.003;
          const growth=smooth(t,.65,2.1),leaf=smooth(t,1.1,2.7);
          paint.save();paint.globalAlpha=fade;
          // Reveal the stem upwards; leaves ease out from the central stalk.
          paint.beginPath();paint.rect(0,height*(1-growth*.53),width,height);paint.clip();
          const greenScale=.15+.85*leaf,cx=width*.44;
          paint.translate(cx+sway,0);paint.scale(greenScale,1);paint.translate(-cx,0);
          paint.drawImage(art,0,art.height*.495,art.width,art.height*.505,0,height*.495,width,height*.505);
          paint.restore();
          // Narrow vertical slices preserve the original letter-covered folds
          // as a closed bud widens into its fully open silhouette.
          paint.globalAlpha=fade*smooth(t,1.95,2.9);
          const slices=110;
          for(let row=0;row<slices;row++){
            const v=row/slices*.50,sourceY=v*art.height,sourceH=art.height*.50/slices+1;
            const bloom=smooth(t,2.7+(1-v/.50)*.25,6.65-(v/.50)*.35);
            const shape=.12+.88*bloom;
            const w=width*shape,y=height*v;
            const breath=1+.003*Math.sin(t*1.6);
            paint.drawImage(art,0,sourceY,art.width,sourceH,
              width*(.44+.06*bloom)-w*breath/2+sway*(1-v),y,w*breath,height*.50/slices+1);
          }
          paint.globalAlpha=1;
        };
      }
      ctx.scale(dpr,dpr);
      const glyphs='01{}*+:.~/',dust=Array.from({length:compact?65:110},(_,i)=>({
        angle:i*2.399963,x:Math.sin(i*72.13),y:Math.cos(i*32.4),seed:(i*.618034)%1,glyph:glyphs[i%glyphs.length]
      }));
      const began=performance.now();let last=-100;
      root.classList.remove('brand-preparing');root.classList.add('brand-opening');
      // Start the timeout after the asset is ready, allowing slower connections.
      clearTimeout(deadline);deadline=setTimeout(finish,9600);
      function draw(now){
        if(finished)return;
        const elapsed=(now-began)/1000;
        if(elapsed>=8.8){finish();return;}
        frame=requestAnimationFrame(draw);
        if(document.hidden||now-last<(compact?30:16))return;
        last=now;drawRose(elapsed);
        ctx.clearRect(0,0,width,height);
        const cx=width*.44,ground=height*.97,fade=1-smooth(elapsed,7.7,8.8);
        // A drop and expanding water rings lead into the typographic stem.
        const rain=(1-smooth(elapsed,.6,1.8))*fade;
        ctx.strokeStyle='#a7d5ee';ctx.lineWidth=.8;
        for(let i=0;i<28;i++) {
          const x=width*(.18+(i*.371)% .64),y=((i*71+elapsed*(120+i%5*20))%(height*.8));
          ctx.globalAlpha=rain*(.12+(i%4)*.06);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1,y+8);ctx.stroke();
        }
        if(elapsed<.8){
          const y=height*.1+smooth(elapsed,0,.8)*height*.87;
          ctx.globalAlpha=.85;ctx.fillStyle='#d1eaff';ctx.beginPath();ctx.ellipse(cx,y,1.8,5,0,0,Math.PI*2);ctx.fill();
        }
        for(let i=0;i<3;i++) {
          const age=elapsed-.7-i*.16;
          if(age<0||age>2.4)continue;
          ctx.globalAlpha=(1-age/2.4)*.28;ctx.beginPath();
          ctx.ellipse(cx,ground,age*width*.14+2,age*height*.025+1,0,0,Math.PI*2);ctx.stroke();
        }
        // Fine loose characters rise away from the petal edges at the finish.
        const release=smooth(elapsed,6.5,7.65)*fade;
        ctx.font=(compact?6:8)+'px monospace';ctx.fillStyle='#f574b4';
        for(const p of dust) {
          const age=Math.max(0,elapsed-6.3-p.seed*.7),r=width*(.24+age*.07);
          ctx.globalAlpha=release*(1-p.seed)*.55;
          ctx.fillText(p.glyph,width*.5+Math.cos(p.angle)*r,height*.24+Math.sin(p.angle)*r*.5-age*height*.025);
        }
        ctx.globalAlpha=1;
      }
      frame=requestAnimationFrame(draw);
    }catch{
      if(!software&&!finished){
        // A canvas that attempted WebGL cannot switch context types in place.
        const replacement=scene.cloneNode(false);
        scene.replaceWith(replacement);gl=null;
        render(replacement,water,art,true);
      }else finish();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
