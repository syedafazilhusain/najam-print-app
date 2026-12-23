import * as T from 'three';
export const C={violet:'#5B3DF5',ink:'#15132B',yellow:'#FFC21A',white:'#FFFFFF',lav:'#CFC4FF',pink:'#FF7AB8',sky:'#5CC2FF',green:'#4CD38A',peach:'#FF9466'};
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,k)=>a+(b-a)*k;
export const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const back=(a,b,x)=>{x=clamp((x-a)/(b-a));const c=1.9;return 1+(c+1)*(x-1)**3+c*(x-1)**2};
export const mat=(c,r=.5,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:r,clearcoat:.25,clearcoatRoughness:.4,...o});
const W=1.5,H=2.06,D=.17,F=.42,R=.13,NX=34,NY=46;
// outline: x range at height y (0..H), bottom and top-left rounded, top-right cut
function range(y){
  let l=-W/2,r=W/2;const cr=(d)=>R-Math.sqrt(Math.max(0,R*R-(R-d)**2));
  if(y<R){l+=cr(y);r-=cr(y)} if(y>H-R)l+=cr(H-y); if(y>H-F)r-=y-(H-F);
  return[l,r];
}
const cl=k=>{const s=2*k-1;return .5+.5*Math.sign(s)*(1-(1-Math.abs(s))**1.7)}; // denser near edges
function slab(){
  const P=[],U=[],I=[];const row=NX+1;
  for(const s of[1,-1]){
    for(let j=0;j<=NY;j++){const y=H*cl(j/NY),[l,r]=range(y);
      for(let i=0;i<=NX;i++){const x=lerp(l,r,cl(i/NX));
        let e=Math.min(x-l,r-x,y,H-y);if(y>H-F)e=Math.min(e,(W/2-x+H-F-y)*.707);if(y>H-F-.1&&x>W/2-F-.1)e=Math.min(e,Math.max(0,(W/2-x)+(H-F-y))*.707);
        const q=clamp(e/.085),z=s*D/2*Math.sqrt(Math.max(0,1-(1-q)**2));
        P.push(x,y,z);U.push(s>0?(x+W/2)/W:.02,s>0?y/H:.02);}}
  }
  const n=row*(NY+1);
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*row+i,b=a+1,c=a+row,d=c+1;I.push(a,b,d,a,d,c,n+a,n+d,n+b,n+a,n+c,n+d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.userData.rest=new Float32Array(P);return g;
}
function flap(){ // turned corner, a soft triangle standing a little off the page
  const n=16,P=[],I=[];const A=[W/2-F,H-.005],B=[W/2-.005,H-F],Cc=[W/2-F-.03,H-F-.03];
  const id=(s,i,j)=>s*((n+1)*(n+2)/2)+(i*(2*n+3-i))/2+j;
  for(const s of[0,1])for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
    const c=i/n,b=j/n,a=1-b-c,e=Math.min(a,b,c)*3;const x=a*A[0]+b*B[0]+c*Cc[0],y=a*A[1]+b*B[1]+c*Cc[1];
    const p=Math.sqrt(1-(1-clamp(e*2.2))**2)*.03;P.push(x,y,.055+c*.17+Math.sin(c*3.1)*.04+(s?-p:p));}
  for(const s of[0,1])for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){const t=[[id(s,i,j),id(s,i,j+1),id(s,i+1,j)]];if(j<n-i-1)t.push([id(s,i,j+1),id(s,i+1,j+1),id(s,i+1,j)]);for(const[a,b,c]of t)s?I.push(a,b,c):I.push(a,c,b)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.userData.rest=new Float32Array(P);return g;
}
function hose(rad,m,seg=22,rs=12){
  const g=new T.BufferGeometry(),pos=new Float32Array((seg+1)*rs*3),I=[];
  for(let i=0;i<seg;i++)for(let j=0;j<rs;j++){const a=i*rs+j,b=i*rs+(j+1)%rs,c=a+rs,d=b+rs;I.push(a,b,d,a,d,c)}
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(I);const o=new T.Mesh(g,m);o.castShadow=true;o.frustumCulled=false;
  o.set=(a,b,bend,L)=>{const d=b.clone().sub(a),l=Math.max(.001,d.length()),sag=Math.sqrt(Math.max(0,L*L-l*l))*.78;
    const u=bend.clone().sub(d.clone().multiplyScalar(bend.dot(d)/(l*l))).normalize();const m1=a.clone().lerp(b,.3).addScaledVector(u,sag),m2=a.clone().lerp(b,.72).addScaledVector(u,sag);
    const cu=new T.CubicBezierCurve3(a,m1,m2,b);let n=new T.Vector3(.3,.2,1);
    for(let i=0;i<=seg;i++){const p=cu.getPoint(i/seg),t=cu.getTangent(i/seg);n.sub(t.clone().multiplyScalar(n.dot(t))).normalize();const q=t.clone().cross(n);
      for(let j=0;j<rs;j++){const w=j/rs*Math.PI*2;const v=p.clone().addScaledVector(n,Math.cos(w)*rad).addScaledVector(q,Math.sin(w)*rad);v.toArray(pos,(i*rs+j)*3)}}
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();return cu.getTangent(1)};
  return o;
}
function sph(r,m,s=[1,1,1]){const o=new T.Mesh(new T.SphereGeometry(r,28,20),m);o.scale.set(...s);o.castShadow=true;return o}
function glove(side){const g=new T.Group(),m=mat('#FFFFFF',.45);g.add(sph(.15,m,[1,1.08,.72]));
  for(let i=-1;i<=1;i++){const f=new T.Mesh(new T.CapsuleGeometry(.054,.1,6,12),m);f.position.set(i*.083,.155-Math.abs(i)*.018,0);f.rotation.z=-i*.16;f.castShadow=true;g.add(f)}
  const t=new T.Mesh(new T.CapsuleGeometry(.052,.09,6,12),m);t.position.set(-side*.155,.035,.03);t.rotation.z=side*.95;t.castShadow=true;g.add(t);
  const c=new T.Mesh(new T.TorusGeometry(.095,.036,10,24),m);c.rotation.x=Math.PI/2;c.position.y=-.125;c.castShadow=true;g.add(c);return g}
function shoe(col){const g=new T.Group(),m=mat(col,.4);
  const b=sph(.2,m,[.86,.78,1.35]);b.position.set(0,.165,.1);g.add(b);const s=new T.Mesh(new T.CapsuleGeometry(.175,.2,8,20),mat('#FFFFFF',.5));s.rotation.x=Math.PI/2;s.scale.set(1.04,1,.36);s.position.set(0,.063,.1);s.castShadow=true;g.add(s);
  const k=new T.Mesh(new T.TorusGeometry(.085,.035,10,24),mat('#FFFFFF',.5));k.rotation.x=Math.PI/2;k.position.set(0,.25,-.03);g.add(k);return g}

export const FACE={eye:1,eyeR:null,look:[0,0],brow:0,browY:0,smile:.6,open:0,mw:1,cheek:1,mode:'',glasses:0,mx:0};
const S=512;
function drawFace(x,f,o){ // printed in ink on the page
  const h=S*H/W;x.fillStyle='#FFFFFF';x.fillRect(0,0,S,h);
  x.lineCap='round';x.lineJoin='round';
  x.strokeStyle=C.lav;x.lineWidth=13;[[.2,.8],[.2,.66],[.2,.74]].forEach(([a,b],i)=>{x.beginPath();x.moveTo(a*S,h*(.755+i*.058));x.lineTo(b*S,h*(.755+i*.058));x.stroke()});
  if(f.tape){x.fillStyle='rgba(255,236,196,.75)';x.fillRect(S*.41,0,S*.18,h*.17);x.fillRect(S*.41,h*.93,S*.18,h*.07)}
  if(f.band){x.fillStyle=f.band;x.fillRect(0,h*.125,S,h*.06);x.fillStyle='rgba(255,255,255,.85)';x.fillRect(0,h*.148,S,h*.012)}
  if(f.abs>0){x.fillStyle='#fff';x.globalAlpha=Math.min(1,f.abs*4);x.fillRect(S*.14,h*.7,S*.72,h*.22);x.globalAlpha=1;const sm=f.smear||0;x.strokeStyle=C.ink;x.lineWidth=11;let n=f.abs*6;for(let i=0;i<6;i++){const k=clamp(n-i);if(k<=0)break;const cx=S*(i%2?.605:.395),cy_=h*(.725+(i>>1)*.075);x.save();x.globalAlpha=1-.55*sm;x.setLineDash([420*k,1000]);x.beginPath();x.roundRect(cx-46+sm*Math.sin(i*2.3)*10,cy_-24+sm*(8+i*2),92,48*(1+sm*.25),20);x.stroke();x.restore()}
    if(sm>0){for(let i=0;i<15;i++){const X=S*(.29+.42*((i*37%15)/15)),Y=h*(.72+.13*((i*53%15)/15)),L=sm*(60+((i*29)%7)*24);const g=x.createLinearGradient(0,Y,0,Y+L);g.addColorStop(0,'rgba(27,24,56,.75)');g.addColorStop(1,'rgba(27,24,56,.25)');x.fillStyle=g;x.beginPath();x.roundRect(X-5,Y,10+(i%3)*3,L,7);x.fill()}x.fillStyle=`rgba(60,54,110,${.2*sm})`;x.beginPath();x.ellipse(S/2,h*.82,150,95*sm,0,0,7);x.fill()}}
  if(f.ink){x.fillStyle='#1B1838';const K=f.ink;for(const[a,b,r]of[[.1,.12,58],[.03,.2,40],[.22,.05,34],[.9,.52,46],[.97,.6,34],[.14,.86,62],[.05,.78,36],[.3,.93,30],[.78,.9,44],[.62,.66,20],[.36,.7,15],[.52,.08,17],[.86,.72,15],[.2,.6,13]]){x.beginPath();x.arc(a*S,b*h,r*K,0,7);x.fill()}x.fillRect(.13*S-6*K,.86*h,12*K,70*K);x.fillRect(.9*S-5*K,.52*h,10*K,95*K)}
  const cy=h*.405,ex=.185*S;
  if(f.cheek){x.fillStyle=`rgba(255,122,150,${.38*f.cheek})`;for(const s of[-1,1]){x.beginPath();x.ellipse(S/2+s*S*.315,cy+80,40,25,0,0,7);x.fill()}}
  for(const s of[-1,1]){const cx=S/2+s*ex;const e=s>0&&f.eyeR!=null?f.eyeR:f.eye;x.fillStyle=x.strokeStyle=C.ink;
    if(f.glasses<1||f.glasses===0){
    if(f.mode==='happy'){x.lineWidth=17;x.beginPath();x.arc(cx,cy+22,34,Math.PI*1.1,Math.PI*1.9);x.stroke()}
    else if(f.mode==='dizzy'){x.lineWidth=15;x.beginPath();x.moveTo(cx-26,cy-26);x.lineTo(cx+26,cy+26);x.moveTo(cx+26,cy-26);x.lineTo(cx-26,cy+26);x.stroke()}
    else if(e<.12){x.lineWidth=15;x.beginPath();x.arc(cx,cy-14,34,Math.PI*.15,Math.PI*.85);x.stroke()}
    else{const w=e>1?lerp(37,46,e-1):37,hh=e>1?lerp(56,68,e-1):56;
      x.save();x.beginPath();x.rect(cx-90,e<1?cy-hh+(1-e)*hh*1.6:cy-120,180,280);x.clip();
      if(e>1){x.lineWidth=12;x.beginPath();x.ellipse(cx,cy,w+10,hh+8,0,0,7);x.stroke();x.beginPath();x.ellipse(cx+f.look[0]*18,cy+f.look[1]*20,20,24,0,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(cx+f.look[0]*18+7,cy+f.look[1]*20-8,7,0,7);x.fill()}
      else{const lx=cx+f.look[0]*17,ly=cy+f.look[1]*13;x.beginPath();x.ellipse(lx,ly,w,hh,0,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(lx+12+f.look[0]*5,ly-21+f.look[1]*6,13,0,7);x.fill();x.beginPath();x.arc(lx-10+f.look[0]*5,ly+20,6,0,7);x.fill()}
      x.restore();
      if(e<.85){x.strokeStyle=C.ink;x.lineWidth=12;const yy=cy-hh+(1-e)*hh*1.6;x.beginPath();x.moveTo(cx-40,yy);x.lineTo(cx+40,yy);x.stroke()}}}
    x.strokeStyle=C.ink;x.lineWidth=16;const by=cy-88-f.browY*16;x.beginPath();x.moveTo(cx-s*30,by-f.brow*-20);x.quadraticCurveTo(cx,by-13,cx+s*32,by-f.brow*20+4);x.stroke();}
  if(f.glasses){const gy=cy-2+(1-f.glasses)*-120;x.fillStyle=C.ink;x.strokeStyle=C.ink;x.lineWidth=16;x.beginPath();x.moveTo(14,gy-32);x.lineTo(S-14,gy-32);x.stroke();
    for(const s of[-1,1]){const cx=S/2+s*ex*1.02;x.beginPath();x.roundRect(cx-80,gy-46,160,104,[18,18,52,52]);x.fill();x.save();x.clip();x.fillStyle='rgba(124,96,255,.95)';x.beginPath();x.moveTo(cx-46+f.look[0]*20,gy-46);x.lineTo(cx-8+f.look[0]*20,gy-46);x.lineTo(cx-48+f.look[0]*20,gy+60);x.lineTo(cx-86+f.look[0]*20,gy+60);x.fill();x.restore()}}
  const my=cy+112,mw=62*f.mw,mx=S/2+f.mx*20;x.fillStyle=x.strokeStyle=C.ink;x.lineWidth=15;
  if(f.open>.06){const oh=30+86*f.open,up=-f.smile*16;x.beginPath();x.moveTo(mx-mw,my+up);x.quadraticCurveTo(mx,my+(f.smile>0?12:-34),mx+mw,my+up);x.bezierCurveTo(mx+mw*1.05,my+oh,mx-mw*1.05,my+oh,mx-mw,my+up);x.closePath();x.stroke();x.fill();x.save();x.clip();x.fillStyle='#FF6B7F';x.beginPath();x.ellipse(mx,my+oh*.86,mw*.62,oh*.34,0,0,7);x.fill();x.restore()}
  else{x.beginPath();x.moveTo(mx-mw*.85,my-f.smile*16);x.quadraticCurveTo(mx,my+f.smile*36,mx+mw*.85,my-f.smile*16);x.stroke()}
}
export class Printu{
  constructor(o={}){
    this.root=new T.Group();this.bodyG=new T.Group();this.root.add(this.bodyG);
    const cv=document.createElement('canvas');cv.width=S;cv.height=Math.round(S*H/W);this.cx=cv.getContext('2d');this.tex=new T.CanvasTexture(cv);this.tex.colorSpace=T.SRGBColorSpace;this.tex.anisotropy=8;
    this.body=new T.Mesh(slab(),mat('#FFFFFF',.55,{map:this.tex,clearcoat:.12}));this.flap=new T.Mesh(flap(),mat(o.fold||C.yellow,.4));
    for(const m of[this.body,this.flap]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;this.bodyG.add(m)}
    const limb=mat(o.limb||C.ink,.45);this.armL=hose(.062,limb);this.armR=hose(.062,limb);this.legL=hose(.075,limb);this.legR=hose(.075,limb);
    this.gL=glove(-1);this.gR=glove(1);this.sL=shoe(o.shoe||C.yellow);this.sR=shoe(o.shoe||C.yellow);
    this.root.add(this.armL,this.armR,this.legL,this.legR,this.gL,this.gR,this.sL,this.sR);
  }
  def(v,p){ // bend the page
    let[x,y,z]=v;const sq=p.sq??1;const w=1/Math.sqrt(sq);x*=w;z*=w;y*=sq;const h=H*sq;
    const tw=(p.twist||0)*y/h;let c=Math.cos(tw),s=Math.sin(tw);[x,z]=[x*c+z*s,z*c-x*s];
    const roll=(ang,a)=>{if(Math.abs(ang)<1e-4)return[a,y];const k=ang/h,t=k*y,r=1/k;return[r-(r-a)*Math.cos(t),(r-a)*Math.sin(t)]};
    [x,y]=roll(p.side||0,x);[z,y]=roll(p.bend||0,z);return new T.Vector3(x,y,z);
  }
  at(x,y,z,p){const b=this.bodyG;b.updateMatrix();return this.def([x,y,z],p).applyMatrix4(b.matrix)}
  pose(p){
    this.p=p;const r=this.root;r.position.set(p.x||0,p.y||0,p.z||0);r.rotation.set(p.rx||0,p.ry||0,p.rz||0,'YXZ');r.scale.setScalar(p.s||1);
    const b=this.bodyG;b.position.set(p.hx||0,p.hy??.72,p.hz||0);b.rotation.set(p.brx||0,p.bry||0,p.brz||0);b.updateMatrix();
    for(const m of[this.body,this.flap]){const g=m.geometry,q=g.userData.rest,a=g.attributes.position;for(let i=0;i<a.count;i++){const v=this.def([q[i*3],q[i*3+1],q[i*3+2]],p);a.setXYZ(i,v.x,v.y,v.z)}a.needsUpdate=true;g.computeVertexNormals()}
    drawFace(this.cx,{...FACE,...p.face},this);this.tex.needsUpdate=true;
    const V=a=>new T.Vector3(...a);
    for(const[s,arm,g,h0,rot]of[[-1,this.armL,this.gL,p.hl,p.rl],[1,this.armR,this.gR,p.hr,p.rr]]){
      const a=this.at(s*(W/2-.03),.92,0,p),h=V(h0||[s*1.0,.95,.1]);const t=arm.set(a,h,V(p[s<0?'el':'er']||[s*.5,-1,-.25]),p.al||1.12);
      g.position.copy(h).addScaledVector(t,.1);g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),t);if(rot)g.rotateY(rot);}
    for(const[s,leg,sh,f0]of[[-1,this.legL,this.sL,p.fl],[1,this.legR,this.sR,p.fr]]){
      const f=f0||[s*.33,0,0,0,0];const a=this.at(s*.33,.05,0,p);sh.position.set(f[0],f[1],f[2]);sh.rotation.set(f[3]||0,(f[4]??s*.22),0,'YXZ');sh.updateMatrix();
      leg.set(a,new T.Vector3(0,.25,-.03).applyMatrix4(sh.matrix),V([s*.35,0,1]),p.ll||.78);}
  }
}
// feet, hips and arms for a walk; k = strength
export function walk(ph,k=1){const o={},st=.42*k;const foot=a=>{const c=Math.cos(a),s=Math.sin(a);return[0,Math.max(0,s)*.24*k,c*st,(s>0?-c*.5:Math.max(0,c)*-.35)*k,0]};
  const l=foot(ph),r=foot(ph+Math.PI);l[0]=-.28;r[0]=.28;o.fl=l;o.fr=r;o.hy=.72+Math.abs(Math.sin(ph))*.09*k;o.side=Math.sin(ph)*.09*k;o.bend=.06*k+Math.sin(ph*2)*.05*k;o.sq=1+Math.sin(ph*2+.6)*.025*k;
  o.hl=[-1.02,.95+Math.abs(Math.cos(ph))*.12*k,-Math.cos(ph)*.5*k+.1];o.hr=[1.02,.95+Math.abs(Math.cos(ph))*.12*k,Math.cos(ph)*.5*k+.1];o.brz=-Math.sin(ph)*.05*k;return o}
