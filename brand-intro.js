// Coordinates in a 512 x 680 orthographic frame. +Y is up, +Z toward the viewer.
(function(){
'use strict';
const {sin,cos,sqrt,pow,abs,min,max,PI,floor,hypot}=Math;
const N=59338,chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789{}[]()<>/+=-_*.,:;!?@#$%&';
const clamp=x=>min(1,max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),mix=(x,y,t)=>x+(y-x)*t;
function atlas(){
 const sheet=document.createElement('canvas');sheet.width=512;sheet.height=384;
 const ctx=sheet.getContext('2d',{willReadFrequently:true});
 ctx.font='bold 28px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#fff';ctx.shadowColor='#ffffff70';ctx.shadowBlur=2;
 for(let i=0;i<chars.length;i++)ctx.fillText(chars[i],16+32*(i%16),15+floor(i/16)*64,23);
 return sheet;
}
// Point sprites use one vertex per glyph. The atlas carries its own soft edge.
function gpu(gl,sheet){
 const program=gl.createProgram();
 function compile(type,source){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,'#version 300 es\n'+source);
   gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 const parallel=gl.getExtension('KHR_parallel_shader_compile');
 compile(gl.VERTEX_SHADER,`precision highp float;
layout(location=0) in vec4 bud;
layout(location=1) in vec4 rose;
layout(location=2) in vec4 axes;
layout(location=3) in vec4 dark;
layout(location=4) in vec4 light;
layout(location=5) in vec4 param;
layout(location=6) in vec4 drift;
uniform float t,px,spacing;
uniform vec2 frameSize;
flat out vec4 glyph;
flat out vec4 tint;
float sat(float x){return clamp(x,0.,1.);}
float s(float x){x=sat(x);return x*x*x*(x*(x*6.-15.)+10.);}
vec2 direction(float a){return vec2(cos(a),sin(a));}
void main(){
 gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
 float u=param.x,v=param.y,id=param.z,a=param.w,b=drift.w;
 float age=t-bud.w,freeTime=t-rose.w;
 float ground=.3*frameSize.y;
 vec3 pos=vec3(0.);vec2 axis=axes.zw;float size=dark.w,alpha=1.;
 float phase=s((t-3.7)/1.7),frame=s((t-1.8)/2.65);
 vec3 color=mix(dark.rgb,light.rgb,phase);
 float spin=.07*(a-.5);
 if(gl_VertexID>=59338){
   int j=gl_VertexID-59338;
   float ring=float(j%3),dt=t-1.1-.123*ring;
   if(dt<=0.)return;
   float k=6.283185*fract(float(j)*.618034);
   vec2 n=direction(k);
   float f=sat(dt/(1.9-.22*ring));
   float r=12.+182.*f*(1.59-.59*f)+3.*(a-.5)+2.*sin(6.*k-5.*f);
   float h=0.;alpha=(1.-s(f))*(.29+.71*b)*(.74+.26*cos(k*4.+ring+f));
   if(j<105){
     float g=sat(dt/(.48+.36*drift.x));
     r=20.+g*(51.+47.*b);h=4.*g*(1.-g)*(10.+43.*drift.y);
     alpha=(1.-s(g))*(.45+.52*a);
   }else if(j<300){r*=.32;h=-drift.y*19.;alpha*=.37*(1.-s(dt/.74));}
   alpha*=smoothstep(0.,.105,dt);
   pos=vec3(n.y*r,ground+.245*n.x*r-h,n.x*r);
   axis=n;size=3.6+1.7*b;color=vec3(.38,.68,1.)+drift.y*vec3(.57,.29,0.);
 }else{
   bool stalk=id== -1.;
   bool petal=id>=0.;
   bool leaf=id<= -2.&&id>= -4.;
   float span=petal?(bud.w<3.68?.52:.24):.23;
   if(!stalk&&age<= -span)return;
   float bound=stalk?1.:smoothstep(-span,0.,age);
   float loose=1.-bound;
   alpha=stalk?1.:smoothstep(-span,-span*.42,age);
   vec3 P=rose.xyz;
   if(petal){
     float q=id/41.;
     float lag=.42*(1.-q)+.037*sin(id*19.);
     float f=sat((t-3.7-lag)/ (1.64-.79*lag));
     float open=.5-.5*cos(3.14159265*f);
     float bend=open*(1.-open);
     float m=open+bend*(.36*(1.-v)-.22*u*u);
     P=mix(bud.xyz,rose.xyz,m);
     P.xz*=mix(.52+.48*s((t-3.09)/1.07),1.,m)+.003*sin(t*2.55)*open;
     float pivot=.27*bend*q;
     P.y+=v*(pivot*155.+open*1.25*sin(t+id));
     P.y+=v*v*(2.9+1.6*a)*smoothstep(.58,.9,f)*(1.-s((t-5.18-.12*q)/.46));
     P.xz*=1.+pivot*v*P.y/(length(P.xz)+1.);
     P.y*=.14+.86*s((t-2.78)/.89);
     axis=normalize(mix(axes.xy,axes.zw,m));
     color=mix(dark.rgb,light.rgb,m);
     size*=spacing;
     if(loose>0.){
       float az=b*6.283+loose*2.55+.011*P.y;
       float h=25.+210.*a*a;
       vec2 stream=direction(az)*(16.+55.*a);
       P=mix(P,vec3(stream.x-.13*h,-h,stream.y),loose*(span>.3?1.:.15));
       spin+=loose*(az-4.)*.49;
     }
     if(t>5.28&&a>.994&&v>.78)P+=s((t-5.28)/.94)*vec3(16.*(b-.5),9.,6.);
   }else if(leaf){
     float base=id== -2.?.47:(id== -3.?.635:.29);
     float branch=-34.-15.*sin(base*3.14159)+32.*base*base;
     float g=s((age+.3)/.48);
     float curl=(1.-g)*v;
     vec2 arc=direction((id== -2.?-1.:1.)*curl*1.03);
     vec2 stem=vec2(branch,336.*(base-1.));
     vec2 ray=P.xy-stem;
     P.xy=stem+mat2(arc.x,arc.y,-arc.y,arc.x)*ray*(.38+.62*g);
     P.y+=v*v*(3.4*smoothstep(.06,.21,age)*(1.-s((age-.19)/.37))+sin(t*2.1));
     P.z*=.26+.74*g;
     P.y-=(1.-g)*u*12.;
     color=mix(vec3(.56,.81,.93),color,g);
     spin+=curl*.7;
   }else if(!stalk){
     P.xz*=.25+.75*bound;P.y+=loose*7.;
   }
   float turn=.109*(t-5.67)+.02*sin(t*1.4);
   vec2 cs=direction(petal?turn+.011*sin(id+t):.25*turn);
   P.xz=mat2(cs.x,-cs.y,cs.y,cs.x)*P.xz;
   if(freeTime>0.){
     float f=sat(freeTime/(6.99-rose.w));
     float ease=f*f*(2.-f);
     vec3 path=drift.xyz;
     if(stalk)path=vec3(149.*sin(b*6.28),104.+56.*a,125.*(a-.5));
     path.x+=.26*P.x;
     P+=ease*path+sin(3.14159*f)*f*vec3(41.*cos(6.*b),27.*sin(4.*a),16.);
     spin+=(a-.5)*3.8*ease;
     size*=1.+ease*(path.z*.0021-.24);
     alpha*=1.-smoothstep(0.,1.,f*(1.+.68*a));
   }
   pos=vec3(P.x+1.65*sin(t*1.9)*sat(1.+P.y/336.)+34.*(1.-frame),
       -11.2-.949*P.y+.315*P.z+(ground-307.66)*(1.-frame),.949*P.z+.315*P.y);
   if(stalk&&age<.32){
     float link=s(age/.32);
     float dt=t-1.1;
     float squash=smoothstep(-.015,.063,dt);
     float az=u+v*1.48+.26*t+.037*sin(6.*t+v*3.);
     vec2 n=direction(az);
     float radius=drift.z*(1.+.46*squash+.025*sin(8.*t+v*6.28));
     float fall=sat((t-.16)/.94);
     float start=-.5*frameSize.y+83.;
     float bottom=mix(start,ground,fall*fall*(.88+.12*fall));
     float tail=drift.y>.977?30.*drift.x+16.:0.;
     float height=54.*(1.-v)*(1.+.27*fall)*(1.-.83*squash)+tail*(1.-squash);
     float L=sat(.105+.15*b+.78*pow(abs(n.y),6.)+.73*pow(v,7.)+
       .88*exp(-13.*dot(vec2(v-.55,n.y+.52),vec2(v-.55,n.y+.52)))+
       .56*exp(-96.*pow(abs(v-.84+.08*n.y),2.)));
     float wave=smoothstep(.01,.133,dt);
     float k=u+v*6.283,crown=.52+.48*cos(k*8.);
     float g=sat((dt-.031)/(.34+.28*crown+.14*drift.y));
     float r=(19.+42.*g)*(1.+.18*b)*(1.-.89*s((dt-.48)/.59));
     float h=4.*g*(1.-g)*(8.+32.*crown)*(.28+.72*drift.x);
     vec2 xz=mix(n.yx*radius,direction(k).yx*r,wave);
     vec3 liquid=vec3(xz.x,mix(bottom-height,ground-h,wave)+.245*xz.y,xz.y);
     pos=mix(liquid,pos,link)+sin(3.14159*link)*vec3(10.*sin(5.*b+3.*link),-8.-12.*a,0.);
     L=mix(L,.20+.58*drift.x+.21*crown,wave);
     color=mix(vec3(.027+.973*pow(L,1.58),.114+.882*L,.204+.796*sqrt(L)),color,link);
     alpha=mix(mix(smoothstep(0.,.16,t)*(tail>0.?.32:1.),.97-.81*g,wave),1.,link);
     size=mix(mix(3.45,4.65,wave)*(.8+.36*drift.x),size,link);
     spin+=(1.-link)*(az*.36+g*(b-.5)*2.);
   }
 }
 if(alpha<.009)return;
 vec2 rot=direction(spin);
 axis=mat2(rot.x,rot.y,-rot.y,rot.x)*axis;
 glyph=vec4(axis,mod(light.w,16.)*32.+16.,floor(light.w/16.)*64.+16.);
 tint=vec4(color*(1.+.029*sin(2.*t+19.*b))*alpha,alpha);
 gl_Position=vec4(pos.xy*vec2(2.,-2.)/frameSize,-pos.z/640.,1.);
 gl_PointSize=max(2.,size*1.13*px);
}
`);
 compile(gl.FRAGMENT_SHADER,`precision highp float;
flat in vec4 glyph;
flat in vec4 tint;
uniform sampler2D letters;
out vec4 pixel;
void main(){
 vec2 d=gl_PointCoord-.5;
 vec2 q=mat2(glyph.x,-glyph.y,glyph.y,glyph.x)*d;
 vec2 uv=(glyph.zw+q*32.)/vec2(512.,384.);
 vec2 ink=texture(letters,uv).aa;
 if(abs(q.x)>.36||abs(q.y)>.43||ink.r<.05)discard;
 float a=min(1.,ink.r*1.91);
 pixel=vec4(tint.rgb*a,a*tint.a);
}
`);
 gl.linkProgram(program);
 const tex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.enable(gl.DEPTH_TEST);
 const buf=gl.createBuffer();
 let clock,spacing,view,px,green,counts;
 function draw(t,tier){
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform1f(clock,t);
   gl.uniform1f(spacing,tier===2?1:tier===1?1.16:1.33);
   gl.drawArrays(gl.POINTS,0,t<1.84?1536:t<2.8?green:counts[tier]);
   if(t>1.1&&t<3)gl.drawArrays(gl.POINTS,59338,1280);
   // The splash rings again, as a shockwave when the rose bursts open.
   if(t>4.5&&t<6.4){gl.uniform1f(clock,1.1+t-4.5);gl.drawArrays(gl.POINTS,59338,1280)}
 }
 return {
   ready:()=>!parallel||gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR),
   upload(data){
     if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
     gl.useProgram(program);
     counts=data.counts;green=data.green;
     clock=gl.getUniformLocation(program,'t');spacing=gl.getUniformLocation(program,'spacing');
     view=gl.getUniformLocation(program,'frameSize');px=gl.getUniformLocation(program,'px');
     gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.A,gl.STATIC_DRAW);
     for(let j=0;j<7;j++){
       gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,4,gl.FLOAT,false,112,16*j);
     }
   },
   fit(w,h){
     gl.viewport(0,0,canvas.width,canvas.height);
     gl.uniform2f(view,w,h);gl.uniform1f(px,canvas.width/w);
   },
   draw,
   dispose(){gl.deleteBuffer(buf);gl.deleteTexture(tex);gl.deleteProgram(program)}
 };
}
// Standalone preview only. The live homepage bypasses the intro without WebGL2.
function cpu(canvas,sheet){
 const ctx=canvas.getContext('2d',{alpha:false}),ink=sheet.getContext('2d').getImageData(0,0,512,384).data;
 let data,frame,z,W,H,k,count,green;
 const stamps=[];
 // Cache low-resolution masks for all glyphs before the first frame.
 for(let n=0;n<chars.length;n++){
   const stamp=[],origin=32*(n%16)+16+512*(64*floor(n/16)+16);
   for(let y=-3;y<=3;y++)for(let x=-2;x<=2;x++){
     let coverage=0;
     for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)coverage+=ink[(origin+x*5+a+(y*5+b)*512)*4+3]||0;
     if(coverage>335)stamp.push(x,y,min(1,coverage/3090));
   }
   stamps.push(new Float32Array(stamp));
 }
 const waterState=new Float32Array(3000*10);
 let seeds;
 function stamp(x,y,depth,index,r,g,b){
   const sx=Math.round(W*.5+x*k),sy=Math.round(H*.5+y*k);
   if(sx<3||sy<4||sx>=W-3||sy>=H-4)return;
   const mask=stamps[index],center=sx+sy*W,rgba=frame.data;
   for(let i=0;i<mask.length;i+=3){
     let p=center+mask[i]+mask[i+1]*W;
     if(z[p]>depth)continue;
     z[p]=depth;p*=4;
     const l=mask[i+2];rgba[p]=l*r;rgba[p+1]=l*g;rgba[p+2]=l*b;
   }
 }
 return {
   ready:()=>true,
   upload(obj){
     data=obj.A;green=obj.green;count=obj.counts[0];
     seeds=new Float32Array(1536*32);
     for(let i=0;i<1536;i++){
       const p=28*i,j=32*i;
       seeds[j+18]=data[p+20];seeds[j+19]=data[p+21];seeds[j+20]=data[p+23];
       seeds[j+21]=data[p+27];seeds[j+22]=data[p+24];seeds[j+23]=data[p+25];seeds[j+28]=data[p+19];
     }
   },
   fit(w){W=canvas.width;H=canvas.height;k=W/w;frame=ctx.createImageData(W,H);z=new Float32Array(W*H);this.rgb=new Uint32Array(frame.data.buffer)},
   draw(t){
     this.rgb.fill(0xff000000);z.fill(-1000);
     const ground=.3*H/k,base=smooth((t-1.8)/2.65),phase=smooth((t-3.7)/1.7);
     const A=data,L=t<1.84?1536:t<2.8?green:count;
     const turn=.109*(t-5.67)+.02*sin(t*1.4),cs=cos(turn),sn=sin(turn);
     for(let i=0;i<L*28;i+=28){
       const age=t-A[i+3],id=A[i+22],u=A[i+20],v=A[i+21],a=A[i+23],b=A[i+27];
       const span=id>=0?(A[i+3]<3.68?.52:.24):.23;
       if(id!==-1&&age<=-span)continue;
       let x=A[i+4],y=A[i+5],d=A[i+6],m=phase,alpha=id===-1?1:smooth((age+span)/(.58*span));
       if(id>=0){
         const q=id/41,lag=.42*(1-q)+.037*sin(id*19);
         const f=clamp((t-3.7-lag)/(1.64-.79*lag));
         const open=.5-.5*cos(PI*f),bend=open*(1-open);
         m=open+bend*(.36*(1-v)-.22*u*u);
         const radius=mix(.52+.48*smooth((t-3.09)/1.07),1,m);
         x=mix(A[i],x,m)*radius;d=mix(A[i+2],d,m)*radius;
         y=mix(A[i+1],y,m)+v*(42*q*bend+1.25*open*sin(t+id));
         const pivot=.27*bend*q*v*y/(sqrt(x*x+d*d)+1);
         x*=1+pivot;d*=1+pivot;
         y*=.14+.86*smooth((t-2.78)/.89);
         if(age<0){
           const loose=smooth(-age/span),r=b*6.283+loose*2.55+.011*y;
           x=mix(x,cos(r)*(16+55*a),loose);y=mix(y,-25-210*a*a,loose*(span>.3?1:.15));
         }
         const tmp=x*cs+d*sn;d=d*cs-x*sn;x=tmp;
       }else if(id<=-2&&id>=-4){
         const l=id===-2?.47:id===-3?.635:.29,g=smooth((age+.30)/.48),j=336*(l-1);
         const h=-34-15*sin(l*PI)+32*l*l;
         const angle=(id===-2?-1:1)*(1-g)*v*1.03,s=.38+.62*g;
         const dx=x-h,dy=y-j;
         x=h+s*(dx*cos(angle)-dy*sin(angle));y=j+s*(dx*sin(angle)+dy*cos(angle));
       }
       if(t>A[i+7]){
         const f=clamp((t-A[i+7])/(6.99-A[i+7])),ease=f*f*(2-f);
         x+=ease*((id===-1?145*sin(b*6.28):A[i+24])+.26*x);y+=ease*(id===-1?116:A[i+25]);
         alpha*=1-smooth(f*(1+.68*a));
       }
       let r=mix(A[i+12],A[i+16],m)*255*alpha,g=mix(A[i+13],A[i+17],m)*255*alpha,blue=mix(A[i+14],A[i+18],m)*255*alpha;
       x+=34*(1-base);y=-11.2-.949*y+.315*d+(ground-307.66)*(1-base);
       if(id===-1&&age<.32){
         const p=i/28*10,link=smooth(age/.32);
         water(seeds,i/28*32,t,waterState,p,ground+340,340-H/k*.5);
         x=mix(waterState[p]-256,x,link);y=mix(waterState[p+1]-340,y,link);
         r=mix(waterState[p+6],r,link);g=mix(waterState[p+7],g,link);blue=mix(waterState[p+8],blue,link);
       }
       if(alpha>.01)stamp(x,y,d,A[i+19],r,g,blue);
     }
     const rings=ripples(seeds,waterState,0,t,ground+340);
     for(let p=0;p<rings*10;p+=10)stamp(waterState[p]-256,waterState[p+1]-340,waterState[p+2],waterState[p+9],waterState[p+6],waterState[p+7],waterState[p+8]);
     ctx.putImageData(frame,0,0);
   },
   dispose(){data=frame=z=seeds=null}
 };
}
function water(D,i,t,out,p,ground,top){
 const u=D[i+18],v=D[i+19],a=D[i+20],b=D[i+21],c=D[i+22],d=D[i+23];
 const impact=(t-1.1)*.65, squash=smooth((impact+.017)/.056);
 const latitude=v*PI,az=u+v*1.48+.19*t;
 const trail=d>.968;
 const radius=23*sin(latitude)*(.51+.84*v)*(1+.46*squash);
 const stretch=(1+.24*t)*(1-.81*squash);
 const bottom=mix(top+83,ground,clamp((t-.16)/.94)**2);
 let x=radius*sin(az),z=radius*cos(az);
 let y=bottom-54*(1-v)*stretch-(trail?35*c+17:0)*(1-squash);
 let light=clamp(.105+.15*b+.78*abs(sin(az))**6+.73*v**7+
   .88*Math.exp(-13*((v-.55)**2+(sin(az)+.52)**2))+
   .56*Math.exp(-96*(v-.84+.08*sin(az))**2));
 let alpha=clamp((t-.008)*16)*(trail?.36:1);
 let rotation=az*.36;
 const wave=smooth((impact-.012)/.082);
 if(wave>0){
   const k=u+v*6.28, age=max(0,impact-.025);
   const crown=.52+.48*cos(k*8);
   const flight=clamp(age/(.21+.20*crown+.1*d));
   const r=(19+42*flight)*(1+.18*b)*(1-.82*smooth((impact-.31)/.35));
   const height=4*flight*(1-flight)*(8+32*crown)*(.28+.72*c);
   x=mix(x,r*sin(k),wave);z=mix(z,r*cos(k),wave);
   y=mix(y,ground-height,wave);
   light=mix(light,.2+.58*c+.21*crown,wave);
   rotation+=flight*(b-.5)*3;
   alpha=mix(alpha,.97-.79*flight,wave);
 }
 out[p]=256+x;out[p+1]=y+.245*z;out[p+2]=z;
 out[p+3]=cos(rotation);out[p+4]=sin(rotation);
 out[p+5]=mix(3.45,4.65,wave)*(.8+.36*c);
 out[p+6]=alpha*(7+248*light**1.58);out[p+7]=alpha*(29+225*light);
 out[p+8]=alpha*(52+203*sqrt(light));out[p+9]=D[i+28];
}
function ripples(D,out,count,t,ground){
 if(t<=1.1||t>3)return count;
 for(let j=0;j<1280;j++){
   const i=j*32,a=D[i+20],b=D[i+21],c=D[i+22],d=D[i+23];
   const ring=j%3,age=(t-1.1)*.65-.082*ring;
   if(age<=0)continue;
   const k=6.283185*(j*.618034+.002*a),s=sin(k),z=cos(k);
   const f=clamp(age/(1.2-.16*ring));
   let r=(12+178*f*(1.46-.46*f))+3*(a-.5)+2*sin(6*k-5*f);
   let h=0,alpha=(1-smooth(f))*(.29+.71*b)*(.74+.26*cos(k*4+ring+f));
   if(j<105){
     const g=clamp(age/(.28+.29*c));
     r=(20+g*(51+47*b));h=4*g*(1-g)*(10+43*d);
     alpha=(1-smooth(g))*(.45+.52*a);
   }else if(j<300){
     r*=.32;h=-d*19;alpha*=.37*(1-smooth(age/.55));
   }
   alpha*=smooth(age/.075);
   if(alpha<.012)continue;
   const p=count++*10;
   out[p]=256+s*r;out[p+1]=ground+.245*z*r-h;out[p+2]=z*r;
   out[p+3]=cos(k);out[p+4]=sin(k);out[p+5]=3.6+1.7*b;
   out[p+6]=alpha*(96+146*d);out[p+7]=alpha*(173+75*d);out[p+8]=alpha*255;
   out[p+9]=D[i+28];
 }
 return count;
}

// Playback
// The drawing above runs on a 7-second story. This plays it in 3.4 seconds, rushing the growth and easing into the bloom.
const real=[0,.45,.85,1.45,2.3,2.7,3.4],story=[0,1.1,1.8,3.7,5.45,6.05,7];
const length=real[6],opening=real[5];
const pace=real.slice(1).map((x,i)=>(story[i+1]-story[i])/(x-real[i]));
const slope=real.map((x,i)=>i&&i<6?2/(1/pace[i-1]+1/pace[i]):pace[i?5:0]);
function retime(x){
 if(x>=length)return 7;
 let i=0;while(x>=real[i+1])i++;
 const d=real[i+1]-real[i],f=(x-real[i])/d,g=1-f;
 return story[i]*g*g*(1+2*f)+slope[i]*d*f*g*g+story[i+1]*f*f*(3-2*f)-slope[i+1]*d*f*f*g;
}
const root=document.documentElement;
const standalone=root.hasAttribute('data-rose-only');
const home=root.hasAttribute('data-rose-home');
const compact=matchMedia('(max-width:760px), (pointer:coarse)').matches;
if(compact)root.classList.add('mobile-lite');
if(!standalone&&!home)return;
const motion=matchMedia('(prefers-reduced-motion:reduce)');
const key='holostasis:intro:water';
if(motion.matches&&!standalone)return;
// A refresh explicitly requests a replay, even after skipping the intro.
const navType=performance.getEntriesByType?.('navigation')?.[0]?.type;
const reload=navType ? navType==='reload' : performance.navigation?.type===1;
if(!standalone&&!reload){
  if(navType==='back_forward')return;
  try{if(sessionStorage.getItem(key))return}catch{}
}
const canvas=document.createElement('canvas');
let gl;
try{gl=canvas.getContext('webgl2',{antialias:false,alpha:true,depth:true,premultipliedAlpha:true})}catch{}
if(!gl&&!standalone)return;
if(!standalone&&!document.documentElement.animate){gl?.getExtension("WEBGL_lose_context")?.loseContext();return}
let worker,intro,renderer,frame,done=false,epoch,resize=true,W,H;
const events=new AbortController(),options={signal:events.signal};
const entrance=[],locked=[];
let deadline=setTimeout(finish,4000);
function finish(){
 if(done)return;
 done=true;if(home)root.classList.add('rose-complete');
 clearTimeout(deadline);cancelAnimationFrame(frame);events.abort();worker?.terminate();
 root.classList.remove('rose-ready','brand-preparing','brand-opening');
 root.classList.remove("rose-reveal");
 intro?.remove();
 for(const item of locked)item.inert=false;
 for(const anim of entrance)anim.cancel();
 try{renderer?.dispose()}finally{
   renderer=null;
   gl?.getExtension('WEBGL_lose_context')?.loseContext();
   gl=null;
 }
}
function skip(){
 if(done||standalone)return;
 try{sessionStorage.setItem(key,'1')}catch{}
 finish();
}
// Let the compositor play the entrance. No frame-by-frame DOM writes.
function reveal(){
 function add(node,delay,duration,from,to){
   if(!node)return;
   const a=node.animate([from,to],{duration,delay,fill:'both',easing:'cubic-bezier(.2,.64,.24,1)'});
   a.pause();a.currentTime=0;entrance.push(a);
 }
 add(intro.firstChild,100,735,{opacity:1},{opacity:0});
 add(canvas,610,310,{opacity:1},{opacity:0});
 add(intro.querySelector('.skip-intro'),100,300,{opacity:1},{opacity:0});
 for(const el of document.querySelectorAll('.hero-bio img,.creator-carousel'))
   add(el,102,796,{opacity:0,scale:'1.035'},{opacity:1,scale:'1'});
 add(document.querySelector('.site-header'),450,441,{opacity:0,translate:'0 -10px'},{opacity:1,translate:'0 0'});
 let i=0;
 for(const el of document.querySelectorAll('.welcome-copy > *, .hero-bio')){
   const d=450+23*i++;
   add(el,d,922-d,{opacity:0,translate:'0 14px'},{opacity:1,translate:'0 0'});
 }
}
function start(){
 if(done)return;
 intro=document.querySelector('.brand-intro');
 if(!intro)return finish();
 try{
   const backing=document.createElement('div');backing.className='rose-veil';
   intro.replaceChildren(backing,canvas);
   if(!standalone){
     for(const el of document.querySelectorAll('body > header,body > main,body > footer')){
       if(!el.inert){el.inert=true;locked.push(el)}
     }
     canvas.setAttribute('aria-hidden','true');
     const button=document.createElement('button');
     button.type='button';button.className='skip-intro';button.textContent='Skip intro';
     intro.append(button);
     // Click only: finishing on pointerup would let the tap land on the page underneath.
     intro.addEventListener('click',skip,options);
     addEventListener('keydown',e=>{if(e.key==='Escape')skip()},options);
     motion.addEventListener('change',finish,options);
     addEventListener('pagehide',finish,options);
     reveal();
   }
   canvas.addEventListener('webglcontextlost',finish,options);
   addEventListener('resize',()=>{resize=true},options);
   worker=new Worker('rose-geometry.js?v=silk1');
   worker.onerror=finish;
   worker.postMessage(!gl);
   renderer=gl?gpu(gl,atlas()):cpu(canvas,atlas());
   let tier=gl?2:0,resolution=tier,startedReveal=false,painted=false;
   function fit(){
     const width=intro.clientWidth,height=intro.clientHeight;
     if(!width||!height)throw Error('Empty viewport');
     const scale=min(width/512,height/788);
     H=height/scale;W=min(width/scale,1024);
     const limit=resolution===2?1.85:resolution===1?1.42:1.12;
     const pixels=resolution===2?1910000:resolution===1?1190000:720000;
     const quality=gl?min(max(1.2,devicePixelRatio)*scale,limit*scale,sqrt(pixels/(W*H))):min(1,scale*1.25);
     canvas.style.width=W*scale+'px';
     canvas.width=Math.round(W*quality);canvas.height=Math.round(H*quality);
     renderer.fit(W,H);
     resize=false;
   }
   // Use a hidden full-load draw and a nonblocking GPU fence before playback.
   // Frame pacing during the drop can lower the tier before any pink appears.
   let probeTime,sync=null,prev=0,samples=0,late=0;
   function arm(){
     if(done)return;
     try{
       let cost=0;
       if(sync){
         const status=gl.clientWaitSync(sync,0,0);
         if(status===gl.TIMEOUT_EXPIRED){frame=requestAnimationFrame(arm);return}
         if(status===gl.WAIT_FAILED)throw Error('Probe failed');
         gl.deleteSync(sync);sync=null;
         cost=performance.now()-probeTime;
       }
       if(gl&&(gl.isContextLost()||gl.getError()!==gl.NO_ERROR))return finish();
       if(gl&&cost>30){
         resolution=cost>48?0:1;
         fit();
         if(cost>48)tier=cost>78?0:1;
       }
       canvas.style.visibility='visible';
       clearTimeout(deadline);
       if(!standalone)deadline=setTimeout(finish,length*1000+800);
       frame=requestAnimationFrame(tick);
     }catch{finish()}
   }
   function prepare(data){
     if(done)return;
     try{
       if(!renderer.ready()){frame=requestAnimationFrame(()=>prepare(data));return}
       canvas.style.visibility='hidden';
       renderer.upload(data);fit();
       if(gl){
         renderer.draw(5.63,1);
         gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
         if(gl.getError()!==gl.NO_ERROR)return finish();
         probeTime=performance.now();
         renderer.draw(6.56,2);
         sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
         gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
       }
       frame=requestAnimationFrame(arm);
     }catch(error){finish();console.warn('Intro unavailable',error)}
   }
   worker.onmessage=e=>{worker.terminate();worker=null;prepare(e.data)};
   function tick(now){
     if(done)return;
     try{
       if(resize)fit();
       if(epoch===undefined){
         epoch=now;
         if(!standalone)try{sessionStorage.setItem(key,'1')}catch{}
       }
       const elapsed=(now-epoch)/1000;
       if(!standalone&&elapsed>=length)return finish();
       const t=standalone&&motion.matches?5.7:retime(elapsed%length);
       if(gl&&t<2.57&&elapsed>.1&&prev){
         samples++;
         if(now-prev>22)late++;
         if(samples>=12){
           if(late>3){
             if(resolution>0){resolution--;fit()}
             else if(tier>0)tier--;
           }
           samples=late=0;
         }
       }
       prev=now;
       if(!standalone&&t>=1.21&&!painted){
         painted=true;root.classList.add('rose-ready');
       }
       if(!standalone&&elapsed>=opening&&!startedReveal){
         startedReveal=true;
         root.classList.add('rose-reveal');
         for(const a of entrance){a.playbackRate=.95/(length-opening);a.play();a.startTime=epoch+opening*1000}
       }
       renderer.draw(t,tier);
       if(!standalone||!motion.matches)frame=requestAnimationFrame(tick);
     }catch(error){finish();console.warn('Intro skipped',error)}
   }
 }catch(error){finish();console.warn('Intro unavailable',error)}
}
root.classList.add('brand-preparing');
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
