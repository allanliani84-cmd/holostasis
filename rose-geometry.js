// Coordinates in a 512 x 680 orthographic frame. +Y is up, +Z toward the viewer.
(function(){
'use strict';
const {sin,cos,sqrt,pow,abs,min,max,PI,floor,hypot}=Math;
const N=59338,chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789{}[]()<>/+=-_*.,:;!?@#$%&';
const clamp=x=>min(1,max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),mix=(x,y,t)=>x+(y-x)*t;

const diff=(a,b)=>a.map((x,i)=>x-b[i]);

function stem(t){return -34-15*sin(t*PI)+32*t*t}
const profiles=Array.from({length:42},(_,id)=>{
 const q=id/41,k=sin(32.31*id+2);
 return {q,k,l:sin(id*7.3),R:10+232*pow(q,1.27)+k*7*q,H:261-24*q-158*q*q*q+7*k,
   side:54+22*q-58*pow(q,9),tilt:1-.72*pow(q,8)};
});
function surface(id,u,v,b,dest){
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
  const {q,k,l,R,H,side,tilt}=profiles[id],s=u*u;
  const a=id*2.39996323+.063*k+1.25+u*(1.42-.52*q+.11*l+.25*(1-b))+
    (.88-.69*q)*(v-1)+.09*u*v+b*.17*v;
  const v3=v*v*v,rim=v3*v3,edge=s*s;


  // A curved generatrix sweeps around the axis, rolls over at the lip
  // and wraps more tightly at the two lateral seams.
  const radius=R*(.065+.935*v+(.16-.045*q)*sin(PI*v)+.078*(rim-v))
    *(1-(.166+.028*q)*s+.046*u+.04*sin(5*u+id)*rim);
  const rise=H*(v+.179*sin(PI*v))+(20+12*q)*(v-rim)
    -v*(s*side+edge*4)+v*u*((28*l+12)*tilt)+rim*(4*sin(5*u+id)+2*sin(10*u+k));
  const budR=(5+q*72)*(.68+.32*v+.18*sin(PI*v)-.32*rim)*(1-.14*s+.06*u);
  const budH=(268-37*q+9*l)*v-52*s*v;
  const r=mix(budR,radius*(1-.09*edge*rim),b),y=mix(budH,rise,b)+58*q*b*(1-b)*v;
  if(!dest)return [r*sin(a),y,r*cos(a)];
  dest[0]=r*sin(a);dest[1]=y;dest[2]=r*cos(a);return dest;
}
// Approximate area by integrating the two surface derivatives on strips.
// Allocate row populations by arc length, then invert the accumulated
// distance along each row. No Poisson scatter across the text baselines.
function model(){
 let seed=59338;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stride=32, data=new Float32Array(stride*N),groups=[];
 let n=0;
 const P=new Float64Array(3),U=new Float64Array(3),V=new Float64Array(3);
 function point(id,u,v,size){
   const h=.0005, p=n++*stride;
   for(let j=0;j<2;j++){
     const pos=surface(id,u,v,j,P),du=surface(id,u+h,v,j,U),dv=surface(id,u,v+h,j,V);
     const x=du[0]-pos[0],y=du[1]-pos[1],z=du[2]-pos[2];
     const l=dv[0]-pos[0],m=dv[1]-pos[1],r=dv[2]-pos[2];
     const nx=y*r-z*m,ny=z*l-x*r,nz=x*m-y*l;
     const inv=1/(sqrt(nx*nx+ny*ny+nz*nz)||1),k=p+9*j;
     data[k]=pos[0];data[k+1]=pos[1];data[k+2]=pos[2];
     const along=id< -1, len=1/(sqrt(along?l*l+m*m+r*r:x*x+y*y+z*z)||1);
     data[k+3]=(along?l:x)*len;data[k+4]=(along?m:y)*len;data[k+5]=(along?r:z)*len;
     data[k+6]=nx*inv;data[k+7]=ny*inv;data[k+8]=nz*inv;
   }
   let a=random(),b=random(),c=random(),d=random(),e=random();
   const early=e<.072+.068*v**6+.06*abs(u)**3;
   // An inverse growth front gives the stem a slower start and finish.
   const attach=id===-1?1.52+.91*Math.acos(1-2*v)/PI+.065*a:id>=0?
     (early?3.33+.42*a+.125*v:3.68+.34*e+.09*a):
     id>=-4?2.37+.39*v+.054*a+.108*(-2-id):2.83+.18*v+.085*a;
   const release=6.05+(id>=0?.23*(1-id/41)+.095*(1-v):id===-1?.43-.035*v:.32+.06*(1-v))+.148*random();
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
// Interleave quality tiers inside each petal with a low-discrepancy sequence.
// Prefixes retain every surface, all stem characters and all three leaves.
function pack({data:D,groups}){
 const S=28,A=new Float32Array((N+1280)*S);
 const stemCount=1536,green=groups.find(g=>g.id===0).first;
 let low=green,medium=green;
 for(let j=green;j<N;j++){
   const rank=(j*.61803398875)%1;
   if(rank<.299)low++;
   if(rank<.608)medium++;
 }
 const counts=[low,medium,N];
 let first=green,second=low,third=medium;
 for(const {id,first:start,end} of groups)for(let j=start;j<end;j++){
   const i=j*32,rank=(j*.61803398875)%1;
   const p=(j<green?j:rank<.299?first++:rank<.608?second++:third++)*S;
   const u=D[i+18],v=D[i+19],a=D[i+20],b=D[i+21],c=D[i+22],d=D[i+23];
   // Bud and open positions, attachment, release, two projected baselines.
   for(let k=0;k<3;k++){A[p+k]=D[i+k];A[p+4+k]=D[i+9+k]}
   A[p+3]=D[i+25];A[p+7]=D[i+26];
   for(let m=0;m<2;m++){
     const off=i+9*m;
     let bx=D[off+3],by=-.949*D[off+4]+.315*D[off+5];
     const length=hypot(bx,by)||1;bx/=length;by/=length;
     if(m&&bx*A[p+8]+by*A[p+9]<0){bx=-bx;by=-by}
     A[p+8+2*m]=bx;A[p+9+2*m]=by;
     const nx=D[off+6],ny=D[off+7],nz=D[off+8];
     const L=abs(-.43*nx+.78*ny+.44*nz);
     let R,G,B;
     if(id>=0){
       const q=id/41,rim=smooth((v-.78)/.22),ao=.2+.8*smooth((v-.38)/.59);
       const l=clamp((.095+.39*L+.49*rim+.066*q+.08*D[off+2]/205-.14*D[off]/220+.22*q**12)*ao+
          .08*D[i+30]+.12*(a-.5)+.08*(1-m));
       const lit=clamp((l-.59)*2.44);
       R=min(255,35+298*l);G=(4+49*l+79*lit)*(.62+.38*m);B=(18+106*l+65*lit)*(.81+.19*m);
     }else{
       const shade=id===-1?(.11+.69*max(0,.72*nz-.69*nx))*(1-.72*m*smooth((v-.65)*3)):
         id>=-4?(.34+.82*L)*(.38+.62*smooth(v*1.8))*(id===-3?.47:id===-4?.88:1.55)*
         (.84+.4*sin(3*u+id)+.18*(1-abs(u))):(.66+.54*L)*(1-.89*m);
       R=6+63*shade;G=23+203*shade;B=17+158*shade;
     }
     const lum=(.81+.42*D[i+29])/255;
     A[p+12+4*m]=R*lum;A[p+13+4*m]=G*lum;A[p+14+4*m]=B*lum;
   }
   A[p+15]=D[i+27];A[p+19]=D[i+28];
   A[p+20]=u;A[p+21]=v;A[p+22]=id;A[p+23]=a;
   const drift=.4+1.2*c;
   A[p+24]=drift*(sin(6.283*b)*165+24*D[i+15]);
   A[p+25]=drift*(68+cos(6.283*b)*96);
   A[p+26]=drift*(d-.42)*230;A[p+27]=b;
   if(j<stemCount){
     A[p+24]=c;A[p+25]=d;A[p+26]=sin(v*PI)*(.51+.84*v)*23;
   }
 }
 A.copyWithin(N*S,0,1280*S);
 return {A,counts,green};
}
if(typeof self!=='undefined')self.onmessage=()=>{
 const data=pack(model());self.postMessage(data,[data.A.buffer]);
};
})();
