// Coordinates in a 512 x 680 orthographic frame. +Y is up, +Z toward the viewer.
(function(){
'use strict';
const {sin,cos,sqrt,pow,abs,min,max,PI,floor,hypot}=Math;
const N=59338,chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789{}[]()<>/+=-_*.,:;!?@#$%&';
const clamp=x=>min(1,max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),mix=(x,y,t)=>x+(y-x)*t;
const unit=([x,y,z])=>{let k=1/(hypot(x,y,z)||1);return [x*k,y*k,z*k]};
const diff=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
function stem(t){return -34-15*sin(t*PI)+32*t*t}
function surface(id,u,v,b){
  if(id===-1){
    const r=7.5+.85*cos(v*6)+15*pow(max(0,v),15);
    return [stem(v)+r*sin(u),336*(v-1),r*cos(u)];
  }
  if(id>=-4&&id<=-2){
    const j=-id-2,base=[.47,.635,.29][j],side=j===0?-1:1;
    const w=pow(max(0,sin(PI*v)),1.05)*(1-.055*abs(sin(68*v)))*[39,35,25][j];
    const twist=[.61,-.5,.82][j]+[.53,.65,.75][j]*v;
    const x=stem(base)+side*([183,165,86][j]*v+u*w*.32*sin(PI*v));
    const y=336*(base-1)+[86,80,58][j]*sin(PI*v*.96)-[48,56,76][j]*v
      +w*(u*sin(twist)+.3*abs(u)-.12*u*u);
    return [x,y,v*[35,-34,40][j]+w*(u*cos(twist)+.28*abs(u))];
  }
  if(id<0){
    const a=2.39996*id+.51*u*(1-v*v)+.24*v,r=10+81*v;
    return [r*sin(a),-5+12*v-6*sin(PI*v)+8*abs(u),r*cos(a)];
  }
  const q=id/41,k=sin(32.31*id+2),l=sin(id*7.3),s=u*u;
  const a=id*2.39996323+.063*k+1.25+u*(1.42-.52*q+.11*l+.25*(1-b))+
    (.88-.69*q)*(v-1)+.09*u*v+b*.17*v;
  const rim=pow(max(0,v),6),edge=pow(s,2);
  const R=10+232*pow(q,1.27)+k*7*q;
  const H=261-24*q-158*q*q*q+7*k;
  // A curved generatrix sweeps around the axis, rolls over at the lip
  // and wraps more tightly at the two lateral seams.
  const radius=R*(.065+.935*v+(.16-.045*q)*sin(PI*v)+.078*(rim-v))
    *(1-(.166+.028*q)*s+.046*u+.04*sin(5*u+id)*rim);
  const rise=H*(v+.179*sin(PI*v))+(20+12*q)*(v-rim)
    -v*(s*(54+22*q-58*pow(q,9))+edge*4)+v*u*((28*l+12)*(1-.72*pow(q,8)))+rim*(4*sin(5*u+id)+2*sin(10*u+k));
  const budR=(5+q*72)*(.68+.32*v+.18*sin(PI*v)-.32*rim)*(1-.14*s+.06*u);
  const budH=(268-37*q+9*l)*v-52*s*v;
  const r=mix(budR,radius*(1-.09*edge*rim),b),y=mix(budH,rise,b)+58*q*b*(1-b)*v;
  return [r*sin(a),y,r*cos(a)];
}
// Approximate area by integrating the two surface derivatives on strips.
// Allocate row populations by arc length, then invert the accumulated
// distance along each row. No Poisson scatter across the text baselines.
function model(){
 let seed=59338;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stride=32, data=new Float32Array(stride*N),groups=[];
 let n=0;
 function point(id,u,v,size){
   const h=.0005, p=n++*stride;
   for(let j=0;j<2;j++){
     const pos=surface(id,u,v,j),du=unit(diff(surface(id,u+h,v,j),pos)),dv=unit(diff(surface(id,u,v+h,j),pos));
     const tangent=id===-1?du:id<0?dv:du;
     const normal=unit(cross(du,dv));
     data.set(pos,p+9*j); data.set(tangent,p+9*j+3);data.set(normal,p+9*j+6);
   }
   let a=random(),b=random(),c=random(),d=random(),e=random();
   let attach=id===-1?.28+1.36*v+.2*a:id>=0?3.63+3.62*a+.16*v:
     id>=-4?1.95+1.16*v+.25*a+.08*(-2-id):2.42+.56*v+.21*a;
   // Reserve the dense inner layers for the final spiral of arrivals.
   // Keep each character in continuous flight until it binds to its petal.
   if(id>=0){
     const early=.061+.046*v**6+.058*abs(u)**3+.042*smooth((v-.87)*10);
     if(e>early){
       const f=clamp((e-early)/(1-early));
       attach=6.60+1.18*(.5-Math.sin(Math.asin(1-2*f)/3))+.2*(a-.5);
     }
   }
   const release=random()<(id>=0?.021+.18*v**5:.007)?10+4.97*random():99;
   data.set([u,v,a,b,c,d,e,attach,release,size*(.88+.23*random()),floor(random()*chars.length),
     random(),sin(4*u+id)+.02*(random()-.5),random()],p+18);
 }
 function group(id,total,rows){
   const first=n,table=[],lengths=[],steps=30;
   let area=0;
   for(let row=0;row<rows;row++){
     let v=(row+.5)/rows,arc=[0],p=surface(id,-1,v,1);
     for(let i=1;i<=steps;i++){
       let next=surface(id,2*i/steps-1,v,1);
       arc.push(arc[i-1]+hypot(...diff(next,p)));p=next;
     }
     table.push(arc);area+=arc[steps];lengths.push(area);
   }
   for(let row=0;row<rows;row++){
     let arc=table[row],count=Math.round(total*lengths[row]/area)+first-n,i=1;
     for(let j=0;j<count;j++){
       let s=arc[steps]*(j+.35+.25*(row%2)+.13*(random()-.5))/count;
       while(i<steps&&arc[i]<s)i++;
       let u=2*(i-1+(s-arc[i-1])/(arc[i]-arc[i-1]))/steps-1;
       point(id,u,(row+.5+.09*(random()-.5))/rows,id>=0?6.05:id>=-4?4.75:4.9);
     }
   }
   groups.push({id,first,end:n});
 }
 for(let j=0;j<16;j++)for(let k=0;k<96;k++)point(-1,j*PI/8,(k+.4*random())/96,5.4);
 groups.push({id:-1,first:0,end:n});
 group(-2,1330,54);group(-3,1140,48);group(-4,690,38);
 for(let i=5;i<=11;i++)group(-i,206,26);
 const start=n;
 let weight=0;
 for(let i=0;i<42;i++)weight+=.14+(i/41)**2;
 let w=0;
 for(let i=0;i<42;i++){
   w+=.14+(i/41)**2;
   group(i,start+Math.round((N-start)*w/weight)-n,Math.round(25+23*i/41));
 }
 return {data,groups,stride};
}
// Instance layout: projected xyz, baseline xy, height, rgb, atlas index.
// Shared simulation for hardware instancing and the CPU depth rasterizer.
function pose({data:D,groups,stride},out,t){
 let count=0;
 const phase=smooth((t-6)/2.5),turn=.094*(t-9)+.025*sin(.8*t),growth=99*(1-smooth((t-1.7)/1.53));
 const sway=2*sin(.86*t),breath=sin(1.55*t),settle=smooth((t-8)/4);
 for(const {id,first,end} of groups){
   const pink=id>=0,leaf=id>=-4&&id<=-2,q=id/41;
   if(t<(pink?2.68:id===-1?0:leaf?1.5:2.1))continue;
   const delay=.34*(1-q)+.065*sin(id*19);
   const open=pink?smooth((t-6-delay)/(2.43-delay*.7)):1;
   const bend=open*(1-open),pivot=.27*bend*q;
   const rot=pink?turn+.012*sin(id+t):.25*turn;
   const cs=cos(rot),sn=sin(rot);
   const outer=pink?pow(q,12):0;
   const wide=.53+.47*smooth((t-3.85)/2.4);
   for(let i=first*stride;i<end*stride;i+=stride){
     const u=D[i+18],v=D[i+19],a=D[i+20],b=D[i+21],c=D[i+22],d=D[i+23],e=D[i+24];
     const age=t-D[i+25],free=t-D[i+26],span=pink?(D[i+25]>6.25?.38:1.06):.34;
     if(age<=-span||free>=3.8)continue;
     const loose=smooth(-age/span),bound=1-loose;
     let alpha=smooth((age+span)/(.48*span)),size=D[i+27];
     let x,y,z,nx,ny,nz,tx,ty,tz;
     if(pink){
       const f=open+bend*(.36*(1-v)-.22*u*u);
       const radius=wide+(1-wide)*f+.004*breath*open;
       x=mix(D[i],D[i+9],f)*radius;
       z=mix(D[i+2],D[i+11],f)*radius;
       y=mix(D[i+1],D[i+10],f)+v*(pivot*155+open*1.55*sin(t+id));
       // Rotate the distal part out from the receptacle before the rim rolls back.
       const dr=pivot?pivot*v*y/(sqrt(x*x+z*z)+1):0;
       x*=1+dr;z*=1+dr;
       nx=mix(D[i+6],D[i+15],f);ny=mix(D[i+7],D[i+16],f);nz=mix(D[i+8],D[i+17],f);
       tx=mix(D[i+3],D[i+12],f);ty=mix(D[i+4],D[i+13],f);tz=mix(D[i+5],D[i+14],f);
       const arrival=smooth((t-2.63)/1.38);
       y*=.12+.88*arrival;
       const density=smooth((t-6.28)/1.34);
       alpha*=mix(.79+.48*smooth((v-.62)*2.64),1,density);

     }else{
       x=D[i];y=D[i+1];z=D[i+2];tx=D[i+3];ty=D[i+4];tz=D[i+5];
       nx=D[i+6];ny=D[i+7];nz=D[i+8];
       if(leaf){
         const grow=smooth((age+.24)/.61),base=[.47,.635,.29][-id-2];
         const center=stem(base);
         x=mix(center,x,.8+.2*grow);
         y=mix(336*(base-1),y,.64+.36*grow)+27*v*(1-grow)+v*1.4*breath;
         z*=.3+.7*grow;
       }
     }
     let X=x*cs+z*sn,Z=z*cs-x*sn,Y=y;
     // Detached glyphs keep the orientation at the instant of release.
     if(free>0){
       const at=t-free,theta=.094*(at-9)+.025*sin(.8*at);
       const a0=pink?theta+.012*sin(id+at):.25*theta;
       X=x*cos(a0)+z*sin(a0);Z=z*cos(a0)-x*sin(a0);
     }
     const normalX=nx*cs+nz*sn,normalZ=nz*cs-nx*sn;
     let angle=0;
     if(loose>0){
       const spin=b*6.283+loose*3.9+.018*y;
       if(pink){
         const h=c<.62?313*d:54*d;
         const stream=span>.6?1:.085;
         X=mix(X,cos(spin)*(18+80*d)-.16*h,loose*stream);
         Z=mix(Z,sin(spin)*(18+80*d),loose*stream);
         Y=mix(Y,-h,loose*stream)+12*loose*sin(spin);
         alpha*=1-loose*(.16+.2*b);
       }else{
         X+=loose*(b-.5)*76;Z+=loose*(c-.5)*56;
         Y=Y*(1-loose*.04)+loose*(d-.8)*55;
         alpha*=1-loose*(.23+.2*sin(16*t+c*12));
       }
       angle=loose*(spin-4);
     }
     if(free>0){
       const f=free*(.65+1.05*c)*(d>.91?1.7:1);
       const k=.029*X+b*6.28,h=.029*Y+e*5,j=.029*Z+d*7;
       // Curl of a cyclic sine vector potential integrated along the drift.
       const dx=sin(j+f)-sin(j),dy=sin(k+f)-sin(k),dz=sin(h+f)-sin(h);
       const sign=normalZ<0?-1:1;
       X+=sign*normalX*19*f+f*f*(b-.5)*7+dx*9;
       Y+=sign*ny*17*f+f*f*4+dy*8;
       Z+=abs(normalZ)*16*f+dz*10;
       alpha*=1-smooth((free-1.25)/2.55);
       angle+=(a-.5)*4*free;
     }
     const tilt=.315;
     const py=.949*Y-tilt*Z,depth=.949*Z+tilt*Y;
     const edge=clamp((min(259-abs(X),min(318-py,371+py)))/22);
     alpha*=edge;
     if(alpha<.007)continue;
     const light=abs(-.43*normalX+.78*ny+.44*normalZ);
     let r,g,blue;
     if(pink){
       const rim=smooth((v-.78)/.22);
       const occlusion=.2+.8*smooth((v-.38)/.59);
       const level=clamp((.095+.39*light+.49*rim+.066*q+.08*Z/205-.14*X/220+.22*outer)*occlusion+
          .08*D[i+30]+.12*(a-.5)+.08*(1-open));
       const lit=clamp((level-.59)*2.44);
       r=min(255,35+298*level);g=4+49*level+79*lit;blue=18+106*level+65*lit;
       g*=.62+.38*open;blue*=.81+.19*open;if(free>0){let glint=smooth(free*3);r=mix(r,255,glint);g=mix(g,82,glint);blue=mix(blue,134,glint)}
     }else{
       const shade=id===-1?(.11+.69*max(0,.72*normalZ-.69*normalX))*(1-.72*phase*smooth((v-.65)*3)):
         leaf?(.34+.82*light)*(.38+.62*smooth(v*1.8))*(id===-3?.47:id===-4?.88:1.55)*
         (.84+.40*sin(3*u+id)+.18*(1-abs(u))):
         (.66+.54*light)*(1-.89*phase);
       r=6+63*shade;g=23+203*shade;blue=17+158*shade;
     }
     const lum=alpha*(.81+.42*D[i+29]+.035*sin(2*t+19*b));
     let bx=tx*cs+tz*sn,by=.949*ty-tilt*(tz*cs-tx*sn);
     
     const scale=1/sqrt(bx*bx+by*by+.002);
     angle+=.075*(D[i+31]-.5);
     const co=(abs(angle)<.05?1:cos(angle))*scale,si=(abs(angle)<.05?angle:sin(angle))*scale;
     const p=count++*10;
     out[p]=256+X+sway*(1+min(0,y/336));out[p+1]=332-py-10*settle-growth*clamp(1+Y/336);
     out[p+2]=depth;out[p+3]=bx*co-by*si;out[p+4]=-by*co-bx*si;
     out[p+5]=size*(.88+.12*bound);
     out[p+6]=r*lum;out[p+7]=g*lum;out[p+8]=blue*lum;out[p+9]=D[i+28];
   }
 }
 return count;
}
function atlas(){
 const sheet=document.createElement('canvas');sheet.width=512;sheet.height=384;
 const ctx=sheet.getContext('2d',{willReadFrequently:true});
 ctx.font='bold 28px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#fff';ctx.shadowColor='#ffffff70';ctx.shadowBlur=2;
 for(let i=0;i<chars.length;i++)ctx.fillText(chars[i],16+32*(i%16),15+floor(i/16)*64,23);
 return sheet;
}
function hardware(canvas,gl,sheet,instances){
 const program=gl.createProgram();
 function shader(type,src,target=program){
   const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(target,s);gl.deleteShader(s);
 }
 shader(gl.VERTEX_SHADER,`precision highp float;
 layout(location=0) in vec3 pos;
 layout(location=1) in vec3 axis;
 layout(location=2) in vec4 tint;
 out vec2 uv;
 out vec3 color;
 void main(){
   vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)-.5;
   vec2 offset=mat2(axis.xy,-axis.y,axis.x)*(q*vec2(.77,1.08))*axis.z;
   gl_Position=vec4((pos.xy+offset)/vec2(256.,-340.)+vec2(-1.,1.),-pos.z/640.,1.);
   uv=(vec2(mod(tint.w,16.)*32.+16.,floor(tint.w/16.)*64.+16.)+q*vec2(22.,31.))/vec2(512.,384.);
   color=tint.rgb/255.;
 }`);
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 in vec2 uv;in vec3 color;uniform sampler2D glyphs;out vec4 pixel;
 void main(){
   float ink=texture(glyphs,uv).a;
   if(ink<.065)discard;
   pixel=vec4(color*min(1.,ink*1.72),1.);
 }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,instances.byteLength,gl.DYNAMIC_DRAW);
 for(let j=0;j<3;j++){
   gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,j===2?4:3,gl.FLOAT,false,40,12*j);gl.vertexAttribDivisor(j,1);
 }
 // Downsample the emissive glyph layer for a small halo without
 // blurring the type itself. The clear colour remains absolute black.
 const composite=gl.createProgram();
 shader(gl.VERTEX_SHADER,`out vec2 uv;
 void main(){
   uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   gl_Position=vec4(uv*2.-1.,0.,1.);
 }`,composite);
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 in vec2 uv;uniform sampler2D field;out vec4 pixel;
 void main(){
   vec3 textColor=textureLod(field,uv,0.).rgb;
   vec3 glow=textureLod(field,uv,3.5).rgb*.16+textureLod(field,uv,5.).rgb*.075;
   pixel=vec4(textColor+glow,1.);
 }`,composite);
 gl.linkProgram(composite);
 if(!gl.getProgramParameter(composite,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(composite));
 const target=gl.createFramebuffer(),field=gl.createTexture(),depth=gl.createRenderbuffer();
 gl.bindFramebuffer(gl.FRAMEBUFFER,target);
 gl.bindTexture(gl.TEXTURE_2D,field);
 for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,canvas.width,canvas.height);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,field,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth buffer unavailable');
 gl.clearColor(0,0,0,1);
 return {draw(count){
   gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.useProgram(program);
   gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   if(count){gl.bufferSubData(gl.ARRAY_BUFFER,0,instances,0,count*10);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
   gl.bindTexture(gl.TEXTURE_2D,field);gl.generateMipmap(gl.TEXTURE_2D);
   gl.useProgram(composite);gl.drawArrays(gl.TRIANGLES,0,3);
 },dispose(){
   gl.deleteProgram(composite);gl.deleteFramebuffer(target);gl.deleteRenderbuffer(depth);gl.deleteTexture(field);
   gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteTexture(texture)}};
}
// CPU fallback: stamp prefiltered, rotated glyphs into a z-buffer.
function software(canvas,sheet,A){
 const ctx=canvas.getContext('2d',{alpha:false});
 const mask=sheet.getContext('2d').getImageData(0,0,512,384).data;
 let frame,z,cache;
 const glow=document.createElement('canvas');glow.width=86;glow.height=114;
 const glowContext=glow.getContext('2d');
 function stamp(index,rotation,size){
   const a=rotation*PI/16,c=cos(a),s=sin(a),k=29/size;
   const start=(index%16)*32+16+512*(floor(index/16)*64+16);
   let pixels=[];
   for(let y=-size;y<=size;y++)for(let x=-size;x<=size;x++){
     const u=(x*c+y*s)*k,v=(y*c-x*s)*k;
     if(abs(u)>11||abs(v)>15)continue;
     let val=0;
     for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)
       val+=mask[4*(start+Math.round(u+i*k*.33)+512*Math.round(v+j*k*.33))+3]||0;
     if(val>150)pixels.push(x+y*canvas.width,min(1,val/1350));
   }
   return new Float32Array(pixels);
 }
 return {draw(count){
   const W=canvas.width,H=canvas.height,S=W/512;
   if(!frame||W!==frame.width){
     frame=ctx.createImageData(W,H);z=new Float32Array(W*H);cache=[];
   }
   z.fill(-1000);
   const rgba=frame.data;new Uint32Array(rgba.buffer).fill(0xff000000);
   for(let i=0;i<count*10;i+=10){
     const x=Math.round(S*A[i]),y=Math.round(S*A[i+1]),size=Math.round(S*A[i+5]);
     if(x<size||x>=W-size||y<size||y>=H-size)continue;
     const rot=Math.round(Math.atan2(A[i+4],A[i+3])*16/PI)+16;
     const key=(size*34+rot)*100+A[i+9];
     const glyph=cache[key]||(cache[key]=stamp(A[i+9],rot-16,size));
     const center=x+y*W;
     for(let j=0;j<glyph.length;j+=2){
       let p=center+glyph[j];
       if(z[p]>A[i+2])continue;
       z[p]=A[i+2];p*=4;
       const k=glyph[j+1];rgba[p]=A[i+6]*k;rgba[p+1]=A[i+7]*k;rgba[p+2]=A[i+8]*k;
     }
   }
   ctx.putImageData(frame,0,0);
   glowContext.drawImage(canvas,0,0,glow.width,glow.height);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.19;
   ctx.drawImage(glow,0,0,W,H);
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 },dispose(){cache=frame=z=null}};
}
// Playback
const standalone=document.documentElement.hasAttribute('data-rose-only');
const root=document.documentElement,compact=matchMedia('(max-width:760px), (pointer:coarse)').matches;
if(compact)root.classList.add('mobile-lite');
const motion=matchMedia('(prefers-reduced-motion:reduce)');
const navigation=performance.getEntriesByType('navigation')[0]?.type;
let internal=false;
try{internal=!!document.referrer&&new URL(document.referrer).origin===location.origin}catch{}
if(!standalone&&(motion.matches||navigation==='back_forward'||(navigation!=='reload'&&internal)))return;
root.classList.add('brand-preparing');
let frame,intro,renderer,done=false,deadline=setTimeout(finish,20000);
function finish(){
 if(done)return;
 done=true;
 clearTimeout(deadline);cancelAnimationFrame(frame);
 root.classList.remove('brand-preparing','brand-opening');
 if(intro){intro.hidden=true;intro.replaceChildren()}
 renderer?.dispose();renderer=null;
 removeEventListener('keydown',escape);removeEventListener('pagehide',finish);
 motion.removeEventListener('change',finish);
}
function escape(e){if(e.key==='Escape')finish()}
function start(){
 if(done)return;
 intro=document.querySelector('.brand-intro');
 if(!intro)return finish();
 intro.innerHTML='<canvas aria-hidden="true"></canvas><button type="button">Skip intro</button>';
 intro.removeAttribute('aria-hidden');
 if(standalone)intro.querySelector('button').remove();
 else intro.querySelector('button').onclick=finish;
 addEventListener('keydown',escape);if(!standalone)addEventListener('pagehide',finish);
 motion.addEventListener('change',finish);
 root.classList.add('brand-opening');
 let canvas=intro.querySelector('canvas');
 try{
   const sheet=atlas(),instances=new Float32Array(N*10),sim=model();
   function fallback(){
     if(done)return;
     const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;
     canvas.width=640;canvas.height=850;
     renderer=software(canvas,sheet,instances);
   }
   try{
     const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false});
     if(!gl)throw Error('WebGL2 unavailable');
     const factor=compact?2:3;
     canvas.width=512*factor;canvas.height=680*factor;
     renderer=hardware(canvas,gl,sheet,instances);
     canvas.addEventListener('webglcontextlost',fallback,{once:true});
   }catch{fallback()}
   let epoch;
   function tick(now){
     if(done)return;
     if(epoch===undefined)epoch=now;
     const t=(now-epoch)/1000;
     if(!standalone&&t>=15)return finish();
     try{
       const count=pose(sim,instances,t%15);
       renderer.draw(count);
       frame=requestAnimationFrame(tick);
     }catch(error){console.warn('Rose playback stopped',error);finish()}
   }
   clearTimeout(deadline);if(!standalone)deadline=setTimeout(finish,16500);
   frame=requestAnimationFrame(tick);
 }catch(error){console.warn('Rose initialization failed',error);finish()}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
