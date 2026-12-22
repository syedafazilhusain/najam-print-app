import * as T from 'three';import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js';
import{Printu,C,walk,ss,back,lerp,clamp,mat}from'./printu.js';
const W=1080,H=1920;await document.fonts.load('800 40px P');await document.fonts.load('600 40px P');
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;
const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.72;
const sun=new T.DirectionalLight('#fff',1.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=5;Object.assign(sun.shadow.camera,{left:-5,right:5,top:6,bottom:-4});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;s.add(sun,sun.target);
const fm=new T.ShadowMaterial({color:'#160a66',opacity:.4});const fl=new T.Mesh(new T.PlaneGeometry(90,90),fm);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;s.add(fl);
const cam=new T.PerspectiveCamera(26,W/H,.1,100);
const V=(...a)=>new T.Vector3(...a);
const box=(w,h,d,c,rad=.06,ro=.45)=>{const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,5,rad),mat(c,ro));m.castShadow=m.receiveShadow=true;return m};
const at=(m,x,y,z)=>{m.position.set(x,y,z);return m};
function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const sign=(txt,w,h,bg,fg,px)=>{const g=new T.Group();g.add(box(w,h,.14,bg,.07));const p=new T.Mesh(new T.PlaneGeometry(w*.94,h*.86),new T.MeshBasicMaterial({transparent:true,toneMapped:false,map:canvas(1024,Math.round(1024*h*.86/(w*.94)),x=>{x.fillStyle=fg;x.font=`800 ${px}px P`;x.textAlign='center';x.textBaseline='middle';x.fillText(txt,512,x.canvas.height/2+px*.04)})}));p.position.z=.075;g.add(p);return g};
const page=(()=>{const t=canvas(512,724,x=>{x.fillStyle='#fff';x.fillRect(0,0,512,724);x.fillStyle=C.ink;x.fillRect(60,70,250,34);x.fillStyle='#9a96b5';for(let i=0;i<13;i++)x.fillRect(60,150+i*38,[390,360,392,300][i%4],13)});return()=>{const m=new T.Mesh(new RoundedBoxGeometry(.72,1.02,.02,2,.008),[0,0,0,0,1,1].map(k=>k?new T.MeshStandardMaterial({map:t,roughness:.7}):mat('#fff',.7)));m.castShadow=true;return m}})();
function counter(name,bg,fg,px){const g=new T.Group();g.add(at(box(1.62,1.15,1.1,'#FFFFFF',.08),0,.575,0),at(box(1.8,.16,1.3,bg,.07),0,1.2,0),at(box(1.62,.2,1.12,bg,.06),0,.1,0));
  for(const x of[-.72,.72])g.add(at(box(.1,1.6,.1,'#FFFFFF',.04),x,1.9,-.35));const b=sign(name,1.75,.56,bg,fg,px);b.position.set(0,2.72,-.32);g.add(b);return g}
function printer(){const g=new T.Group();g.add(at(box(1.15,.5,.8,C.violet,.1),0,.27,0),at(box(1.0,.12,.66,'#CFC4FF',.05),0,.56,0),at(box(.86,.05,.1,C.ink,.02),0,.3,.39),at(box(.8,.035,.42,'#8D7AF8',.015),0,.1,.52));[C.green,C.yellow].forEach((c,i)=>{const m=new T.Mesh(new T.SphereGeometry(.035,16,12),mat(c,.3));m.position.set(.38+i*.09,.63,.2);g.add(m)});return g}
// ---- cast
const cast=[['#FF7AB8'],['#4CD38A'],['#FF9466'],['#CFC4FF'],['#5CC2FF']].map(([c])=>new Printu({fold:c,shoe:c}));const P=new Printu({});for(const a of[...cast,P])s.add(a.root);
const hero=cast[4];
// ---- props
const xerox=counter('XEROX',C.ink,'#fff',250);xerox.position.set(-1.72,0,-.15);const najam=counter('NAJAM',C.yellow,C.ink,255);const pr=printer();pr.position.set(.12,1.28,0);najam.add(pr);const sheet=page();s.add(xerox,najam,sheet);
const beard=new T.Group();{const m=mat('#D6D2E6',.8,{clearcoat:0});for(let i=0;i<11;i++){const a=(i-5)/5;const L=1.0-Math.abs(a)*.5;const c=new T.Mesh(new T.ConeGeometry(.105,L,12),m);c.rotation.x=Math.PI;c.position.set(a*.33,-L/2,.05+(i%2)*.035);c.rotation.z=a*.1;c.castShadow=true;beard.add(c)}for(const k of[-1,1]){const c=new T.Mesh(new T.CapsuleGeometry(.075,.24,6,14),m);c.rotation.z=k*1.2;c.position.set(k*.15,.03,.1);beard.add(c)}for(let i=0;i<7;i++){const b=new T.Mesh(new T.SphereGeometry(.1,14,10),m);b.position.set((i-3)*.11,-.02,.05);beard.add(b)}s.add(beard)}
const spider=new T.Group();{const m=mat(C.ink,.4);const b=new T.Mesh(new T.SphereGeometry(.17,24,18),m);spider.add(b);for(const k of[-1,1]){const e=new T.Mesh(new T.SphereGeometry(.07,16,12),mat('#fff',.3));e.position.set(k*.07,.04,.13);const q=new T.Mesh(new T.SphereGeometry(.034,12,10),m);q.position.set(k*.07-.025,.035,.19);q.name='p';spider.add(e,q);for(let i=0;i<4;i++){const c=new T.CatmullRomCurve3([V(k*.1,0,0),V(k*.28,.14-i*.05,.02),V(k*(.36+i*.015),-.1-i*.05,.05)]);spider.add(new T.Mesh(new T.TubeGeometry(c,10,.016,6),m))}}const th=new T.Mesh(new T.CylinderGeometry(.008,.008,5,6),mat('#fff',.6));th.position.y=2.6;spider.add(th);s.add(spider)}
const bubble=new T.Mesh(new T.SphereGeometry(1,28,20),new T.MeshPhysicalMaterial({color:'#BFE6FF',transparent:true,opacity:.55,roughness:.1,clearcoat:1}));s.add(bubble);
const bag=new T.Mesh(new T.SphereGeometry(1,48,36),mat(C.violet,.75,{clearcoat:0}));{const p=bag.geometry.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const w=1+.02*Math.sin(Math.atan2(z,x)*9)*(1-Math.abs(y));y=y<-.55?-.55:y;if(y>0&&z>0)y*=1-.55*z;p.setXYZ(i,x*1.3*w,y*1.05,z*1.25*w)}bag.geometry.computeVertexNormals()}bag.castShadow=bag.receiveShadow=true;s.add(bag);
const cup=new T.Group();{const pts=[[0,0],[.13,0],[.17,.3],[.15,.3],[.115,.03],[0,.03]].map(a=>new T.Vector2(...a));const m=new T.Mesh(new T.LatheGeometry(pts,28),mat('#fff',.35,{side:T.DoubleSide}));m.castShadow=true;const te=new T.Mesh(new T.CircleGeometry(.147,24),mat('#A5602C',.3));te.rotation.x=-Math.PI/2;te.position.y=.25;const h=new T.Mesh(new T.TorusGeometry(.085,.024,10,20),mat('#fff',.35));h.position.set(.19,.16,0);cup.add(m,te,h);s.add(cup)}
const ph=new T.Group();const pc=document.createElement('canvas');pc.width=720;pc.height=1480;const px=pc.getContext('2d');const pt=new T.CanvasTexture(pc);pt.colorSpace=T.SRGBColorSpace;pt.anisotropy=8;{ph.add(box(.46,.94,.05,C.ink,.024));const sc=new T.Mesh(new T.PlaneGeometry(.425,.425*1480/720),new T.MeshBasicMaterial({map:pt,toneMapped:false,transparent:true}));sc.position.z=.027;ph.add(sc);s.add(ph)}
const finger=new T.Group();{const m=mat('#fff',.45);const f=new T.Mesh(new T.CapsuleGeometry(.05,.3,8,18),m);f.position.y=-.2;const k=new T.Mesh(new T.SphereGeometry(.15,24,18),m);k.position.set(.03,-.46,-.02);finger.add(f,k);for(let i=0;i<3;i++){const c=new T.Mesh(new T.SphereGeometry(.058,16,12),m);c.position.set(.06+i*.05,-.35-i*.025,.05);finger.add(c)}const a=new T.Mesh(new T.CapsuleGeometry(.055,.9,6,16),mat(C.ink,.45));a.position.set(.1,-1.02,-.06);a.rotation.z=.12;finger.add(a);finger.traverse(o=>o.castShadow=true);s.add(finger)}
const shot=await new Promise(k=>{const i=new Image();i.onload=()=>k(i);i.src='/ui1.png'});const logo=await new Promise(k=>{const i=new Image();i.onload=()=>k(i);i.src='/logo.svg'});
const props=[xerox,najam,sheet,beard,spider,bubble,bag,cup,ph,finger];
const hide=()=>{for(const p of props)p.visible=false;for(const a of[...cast,P])a.root.visible=false};
const show=(...a)=>a.forEach(o=>(o.root||o).visible=true);
// ---- overlay
const out=document.createElement('canvas');out.width=W;out.height=H;const o=out.getContext('2d');
function words(t,a,b,txt,y,size,col='#fff',hl={}){if(t<a||t>b)return;const k=back(a,a+.32,t),q=1-ss(b-.14,b,t);o.save();o.globalAlpha=clamp((t-a)/.1)*q;o.translate(W/2,y);o.scale(lerp(.7,1,k),lerp(.7,1,k));o.font=`800 ${size}px P`;o.textAlign='left';o.textBaseline='middle';txt.split('\n').forEach((ln,i)=>{const ws=ln.split(' ');const sp=size*.26;const wd=ws.map(w=>o.measureText(w).width);let x=-(wd.reduce((p,c)=>p+c,0)+sp*(ws.length-1))/2;ws.forEach((w,j)=>{o.fillStyle=hl[w]||col;o.fillText(w,x,i*size*1.14);x+=wd[j]+sp})});o.restore()}
const view=(p,l,fov=26)=>{cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(...p);cam.lookAt(...l);sun.position.set(l[0]-3.5,l[1]+6.5,l[2]+6.5);sun.target.position.set(...l);sun.target.updateMatrixWorld()};
const bgc=(c,sh='#160a66',op=.4)=>{s.background=new T.Color(c);fm.color.set(sh);fm.opacity=op};
const blink=(t,off=0)=>{const x=(t*0.37+off)%1;return x>.955?0:1};
const wob=(t,f,a,p=0)=>Math.sin(t*f+p)*a;
function setBeard(ch,k,dx=0,dy=0){beard.visible=k>.01;const p=ch.at(0,.98,.09,ch.p);p.x+=dx;p.y+=dy;ch.root.updateMatrixWorld();beard.position.copy(p.applyMatrix4(ch.root.matrixWorld));beard.quaternion.setFromEuler(new T.Euler(0,ch.p.ry||0,-(ch.p.side||0)*.5,'YXZ'));beard.scale.set(Math.min(1,k*1.4),Math.max(.01,k),Math.min(1,k*1.4))}
// queue people: bored in five different ways
function bored(i,t,ex={}){const ry=-.62;const g=[
 ()=>{const b=Math.sin(t*2.1);return{ry,hy:.6,bend:.5+b*.05,side:.1,sq:1+b*.02,hl:[-.72,.32,.55],hr:[.72,.35,.5],el:[-1,0,0],er:[1,0,0],face:{eye:0,open:.25+.2*(b>0?b:0),smile:-.1,mw:.55,cheek:.6}}},
 ()=>{const f=Math.max(0,Math.sin(t*11));return{ry:ry+.25,side:-.08,bend:-.04,fr:[.36,.0,.12,-.45*f,.3],hl:[-.2,.98,.42],hr:[.2,1.12,.42],el:[-1,-.2,.2],er:[1,-.2,.2],al:1.12,face:{eye:.62,look:[Math.sin(t*1.7)>.2?.8:-.8,-.2],brow:1,smile:-.7,cheek:0}}},
 ()=>{const y=ss(0,.5,(t*.42)%1*2)*(1-ss(.7,1,(t*.42)%1*1.4));return{ry,bend:-.28*y,sq:1+.07*y,hl:[lerp(-.85,-1.05,y),lerp(.5,2.45,y),.2],hr:[lerp(.85,1.05,y),lerp(.5,2.4,y),.2],el:[-1,-.3,0],er:[1,-.3,0],face:{eye:y>.25?0:.7,open:y,smile:0,mw:.8,browY:y,cheek:.5}}},
 ()=>{const d=wob(t,1.4,.16);return{ry,side:d,hy:.68,bend:.18,hl:[-.8,.4,.35],hr:[.8,.4,.35],el:[-1,0,0],er:[1,0,0],face:{eye:.4,look:[-.6,.6],smile:-.5,brow:-.7,cheek:.2}}}][i]();
 return{...g,...ex}}
const SC=[];
// 1 the line
SC.push([0,5.4,(t)=>{bgc(C.violet);show(xerox,...cast);cast.forEach((c,i)=>{const x=i*1.95;if(i<4){c.pose({x,z:i%2*.12,...bored(i,t+i*1.3)});return}
   const up=back(3.7,4.1,t),sad=ss(4.7,5.05,t);const li=(up-sad);c.pose({x,z:0,ry:-.5,side:.3*li,y:0,hy:.72+.14*li-.1*sad,bend:-.05+.4*sad,fl:[-.33,.05*li,0,.5*li,-.2],fr:[.33,.05*li,0,.5*li,.2],hl:[lerp(-.95,-.75,sad),lerp(.85,.35,sad),.3],hr:[lerp(.95,.75,sad),lerp(.85,.35,sad),.3],el:[-1,-.2,0],er:[1,-.2,0],face:t<4.25?{eye:blink(t),look:[-.8,-.1],browY:.8*up,smile:.4}:sad<.5?{eye:2,look:[-1,0],browY:1,open:.45,mw:.5,smile:-.3}:{eye:.5,look:[0,.7],smile:-1,brow:-1,cheek:0}})});
  const sn=.5+.5*Math.sin(t*2.1-.6);show(bubble);const q=cast[0].at(.1,.78,.16,cast[0].p).applyMatrix4(cast[0].root.matrixWorld);bubble.scale.setScalar(.03+.17*sn);bubble.position.copy(q).add(V(-.04-.12*sn,-.02,.1+.1*sn));
  const k=ss(.75,3.75,t);const x=lerp(-.72,7.9,k);view([x-1.5*ss(0,1.4,t)-.1,2.15,lerp(12.6,10.2,ss(.3,1.8,t))],[x,1.98,0]);
  words(t,.05,2.35,'Ek print\nchahiye tha…',300,118);words(t,2.5,5.3,'aur itni\nlambi line!',300,118,'#fff',{'line!':C.yellow})}]);
// 2 two hours later
SC.push([5.4,9.1,(t)=>{const d=ss(0,.35,t)*0+ (t<2.4?(t/2.4):1);const day=(t*1.7)%1;const nt=.5-.5*Math.cos(Math.min(t,2.35)*Math.PI*2/1.175);const c=new T.Color(C.violet).lerp(new T.Color('#1C1259'),nt);s.background=c;fm.color.set('#160a66');fm.opacity=.4;
  const g=Math.max(back(.35,.62,t)*.33,back(.95,1.2,t)*.66,back(1.6,1.9,t)*1.0);const sp=ss(2.0,2.75,t);const see=t>2.75;
  hero.pose({ry:-.12,bend:.2+wob(t,2,.02),side:wob(t,1.2,.03),hy:.66,hl:[-.8,.35,.35],hr:[.8,.35,.35],el:[-1,0,0],er:[1,0,0],face:{eye:see?(t>3.35?.45:blink(t,.3)):.45*blink(t*2),look:see&&t<3.3?[1,-.5]:[0,.4],brow:see&&t<3.3?0:-.8,browY:see&&t<3.3?.7:0,smile:-.4,mw:.01,cheek:.2}});show(hero);setBeard(hero,g);
  if(sp>0){show(spider);spider.position.set(.93,lerp(6,2.25,back(2,2.7,t)),.75);spider.rotation.z=wob(t,5,.09)*(1-ss(3,3.6,t));spider.rotation.y=-.5;spider.position.y+=t>3.3?-.1*ss(3.3,3.5,t):0}
  view([lerp(-.4,.2,t/3.7),2.0,lerp(9.9,9.0,t/3.7)],[.12,1.9,0]);const a=lerp(-9,9,(t*.85)%1);if(t<2.35)sun.position.set(a,6.5,5);sun.intensity=lerp(1.9,.5,t<2.35?nt:0);
  words(t,.1,3.6,'2 ghante\nbaad…',262,122)}]);
// 3 Printu at home
const lounge=(t,h)=>({y:0,z:.1,ry:.28,hy:.62,hz:.05,brx:-.5,bend:.32,side:wob(t,2.2,.03),fl:[-.36,.34+wob(t,3,.02),1.05,-.75,-.25],fr:[.34,.46+Math.abs(wob(t,5.2,.09)),1.12,-.8+wob(t,5.2,.12),.3],...h});
SC.push([9.1,12.3,(t)=>{bgc(C.yellow,'#8a4b00',.34);show(P,bag,ph,cup);bag.position.set(-.25,.52,-.95);bag.rotation.y=.28;
  const sip=ss(.25,.6,t)*(1-ss(1.05,1.4,t)),tap=t>1.75?Math.max(0,Math.sin((t-1.75)*9)):0;const dn=ss(1.45,1.65,t);
  P.pose(lounge(t,{hl:[-.62+.2*sip,1.15+.35*sip,.95-.1*sip],hr:[.55,1.22,1.12],el:[-1,-.4,.1],er:[1,-.5,.1],face:{glasses:1,look:[.1,.2],smile:sip>.6?.1:.95,mw:sip>.6?.35:1,browY:.3+tap*.5,open:t>2.5?.6*back(2.5,2.75,t):0}}));
  const m=P.root.matrixWorld;P.root.updateMatrixWorld();const hr=V(.42,1.5,1.16).applyMatrix4(m);ph.position.copy(hr);ph.scale.setScalar(.86);ph.rotation.set(-.5,.28+2.75,0,'YXZ');ph.rotation.y=.28+Math.PI-.5;const hl=V(-.62+.2*sip,1.18+.35*sip,1.12-.1*sip).applyMatrix4(m);cup.position.copy(hl);cup.rotation.set(-.5*sip,.28,0);
  view([lerp(1.1,.5,t/3.2),2.5,lerp(9.6,8.5,t/3.2)],[0,1.72,.2]);words(t,.12,3.1,'Aur Printu?\nGhar par!',270,118,C.ink,{'par!':C.violet})}]);
// 4 the app
function screen(t){const x=px;x.save();x.clearRect(0,0,720,1480);x.beginPath();x.roundRect(0,0,720,1480,70);x.clip();x.fillStyle='#F5F4FA';x.fillRect(0,0,720,1480);const f=(w,s)=>x.font=`${w} ${s}px P`;x.textBaseline='middle';
  const a=ss(.95,1.15,t),b=ss(2.35,2.55,t);
  x.save();x.translate(-720*a,0);x.drawImage(shot,0,0,720,shot.height*720/shot.width);x.restore();
  if(a>0&&b<1){x.save();x.translate(720*(1-a),0);x.fillStyle='#F5F4FA';x.fillRect(0,0,720,1480);x.fillStyle=C.violet;x.fillRect(0,0,720,190);x.fillStyle='#fff';f(800,50);x.fillText('Your files',44,125);x.fillStyle='#FFC266';x.beginPath();x.roundRect(40,240,640,420,50);x.fill();x.fillStyle='#fff';x.beginPath();x.roundRect(250,285,220,310,12);x.fill();x.fillStyle=C.ink;x.fillRect(275,315,110,16);x.fillStyle='#aaa6c0';for(let i=0;i<9;i++)x.fillRect(275,350+i*24,[170,150,165][i%3],7);x.fillStyle=C.ink;f(800,46);x.fillText('Notes.pdf',44,730);f(600,36);x.fillStyle='#686580';x.fillText('10 pages, A4, black & white',44,790);
    const n=Math.round(10*ss(1.2,1.75,t));x.fillStyle='#E6E3F0';x.fillRect(44,850,632,3);x.fillStyle=C.ink;f(600,40);x.fillText(`₹1 × ${n} pages`,44,915);x.textAlign='right';f(800,76);x.fillText(`₹${n}`,676,915);x.textAlign='left';const pz=t>2.15&&t<2.35?.95:1;x.save();x.translate(360,1130);x.scale(pz,pz);x.fillStyle=C.yellow;x.beginPath();x.roundRect(-316,-70,632,140,70);x.fill();x.fillStyle=C.ink;f(800,50);x.textAlign='center';x.fillText('Place order',0,4);x.restore();x.restore()}
  if(b>0){x.save();x.translate(0,1480*(1-b));x.fillStyle=C.violet;x.fillRect(0,0,720,1480);const k=back(2.55,2.95,t);x.save();x.translate(360,430);x.scale(k,k);x.fillStyle='#4CD38A';x.beginPath();x.arc(0,0,150,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=38;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(-62,4);x.lineTo(-16,50);x.lineTo(66,-44);x.stroke();x.restore();x.textAlign='center';x.fillStyle='#fff';f(800,62);x.fillText('Order ho gaya!',360,680);x.beginPath();x.roundRect(60,780,600,300,50);x.fill();x.fillStyle='#686580';f(600,38);x.fillText('Counter par ye code dikhao',360,860);x.fillStyle=C.ink;f(800,96);x.fillText('NJM-4821',360,970);x.restore()}
  x.restore();pt.needsUpdate=true}
SC.push([12.3,16.2,(t)=>{bgc(C.yellow,'#8a4b00',.3);show(ph,finger);screen(t);const e=back(0,.45,t);ph.position.set(0,lerp(-1,1.62,e),0);ph.scale.setScalar(2.55);ph.rotation.set(-.05,lerp(-.7,-.16,e)+wob(t,1.3,.05),wob(t,1.1,.012),'YXZ');
  const T1=.8,T2=2.15;const near=(c)=>Math.exp(-(((t-c)/.13)**2));const go=ss(1.3,1.9,t);const tx=lerp(.12,.2,go),ty=lerp(1.62,1.02,go);const pr=Math.max(near(T1),near(T2));const off=ss(2.4,2.8,t);
  finger.position.set(tx+.08*(1-pr)+off*1.2,ty-.18*(1-pr)-off*2.2-(1-ss(.1,.5,t))*2,.62-.42*pr);finger.rotation.set(-.55,-.1,.32,'YXZ');finger.scale.setScalar(1.15);
  view([0,1.75,lerp(9.2,8.3,t/3.9)],[0,1.62-.02,0]);if(t<2.45)words(t,.1,2.4,'App me file daali',205,96,C.ink,{});words(t,2.55,3.85,'Order ho gaya!',205,104,C.ink,{'gaya!':C.violet})}]);
// 5 past the line
SC.push([16.2,19.7,(t)=>{bgc(C.violet);show(...cast.slice(1),P);const X=lerp(9.6,-.4,t/3.5);cast.forEach((c,i)=>{if(!i)return;const x=i*1.95;const d=x-X;const nr=ss(-1.6,1.4,d);const lk=clamp(-(d)*.9,-1,1);const st=ss(1.7,.2,Math.abs(d)-0+.0)||0;const seen=ss(-1.3,.0,d);
   const bb=i<4?bored(i,t+i):{ry:-.3,bend:.2,hy:.66,hl:[-.8,.35,.35],hr:[.8,.35,.35],el:[-1,0,0],er:[1,0,0],face:{eye:.45,smile:-.4,brow:-.8,mw:.01}};
   const pop=back(-.5,.25,d);const pz=seen>.4?{x,z:-.55,ry:lerp(bb.ry,clamp(-d*.42,-.95,.5),seen),hy:.72,bend:-.08*pop,sq:1+.05*Math.sin(Math.min(1,Math.max(0,(d+.5)/.75))*Math.PI),hl:[-.95,.7,.3],hr:[.95,.7,.3],face:{eye:2,look:[-clamp(d*.5,-.2,1),.1],browY:1,open:i<4?.55+.3*pop:.0,mw:i<4?.6:.01,smile:-.2,cheek:.2}}:{x,z:-.55,...bb};c.pose(pz)});setBeard(hero,1);
  P.pose({x:X,z:1.15,...walk(t*8.4,1),ry:-.95,face:{glasses:1,smile:1,open:.35+.35*Math.max(0,Math.sin(t*4.2)),mx:.4}});
  view([X-.9,2.0,10.6],[X+.25,1.72,.2]);words(t,.15,3.35,'Line? Kaisi line?',285,108,'#fff',{'line?':C.yellow})}]);
// 6 the Najam counter
SC.push([19.7,22.3,(t)=>{bgc(C.violet);show(najam,P,sheet);najam.position.set(-1.0,0,-.5);najam.rotation.y=.16;
  const wk=1-ss(.55,.8,t),X=lerp(2.6,.72,ss(0,.7,t));const out=ss(.3,.95,t);const grab=ss(.95,1.15,t),up=back(1.2,1.5,t);najam.updateMatrixWorld();
  const slot=pr.localToWorld(V(0,.13,lerp(.0,.62,out)));const show_=V(X-.98,2.42,.75);const pos=slot.clone().lerp(show_,up);sheet.position.copy(pos);sheet.scale.setScalar(.98);sheet.rotation.set(lerp(-1.5,0,up),lerp(.22,-.08,up),lerp(0,.12,up)+wob(t,6,.03)*up,'YXZ');sheet.visible=out>.02;
  const w=walk(t*9,wk);const loc=(v)=>{P.root.position.set(X,0,.35);P.root.rotation.set(0,ryy,0,'YXZ');P.root.updateMatrixWorld();return P.root.worldToLocal(v.clone()).toArray()};const ryy=lerp(-.95,-.12,ss(.6,1.0,t)-0)+lerp(0,-.35,grab*(1-up));
  const hand=loc(pos.clone().add(V(up*.3,-.42*up-.02,up<.5?.25:.06)));const hl=w.hl.map((v,i)=>lerp(v,hand[i],grab));
  P.pose({...w,x:X,z:.35,ry:ryy,al:1.3,side:w.side+up*.08,hl,el:[-1,-.5,.2],hr:up>.5?[.98,lerp(.7,1.0,up),.3]:w.hr,er:[1,-.3,-.4],face:{glasses:1,smile:1,open:up*.75,browY:up*.6}});
  view([lerp(.3,.1,t/2.6),2.1,lerp(12.9,12.1,t/2.6)],[lerp(-.12,-.08,t/2.6),1.88,0]);words(t,.12,1.2,'Seedha aaya…',285,112);words(t,1.3,2.6,'print le gaya!',285,116,'#fff',{'print':C.yellow})}]);
// 6b the one who waited
SC.push([22.3,25.0,(t)=>{bgc(C.violet);show(hero);const tr=back(.05,.25,t),dr=back(.3,.5,t),fall=ss(1.25,2.0,t);const sw=t>1.1?Math.sin((t-1.1)*6.5)*.4*(1-ss(1.75,2.1,t)):0;const twitch=t>2.15?Math.max(0,Math.sin((t-2.15)*16))*.12*(1-ss(2.45,2.6,t)):0;
  hero.pose({x:sw*.5,z:-.3*fall,y:.1*fall,rx:-1.42*fall*fall,rz:sw*.45,ry:-.15*(1-fall),sq:1+.05*tr*(1-ss(.3,.6,t)),bend:-.08-.35*Math.sin(fall*Math.PI),side:sw*.8,hl:[-1.05,lerp(.7,2.0,fall),.25],hr:[1.05,lerp(.7,2.0,fall),.25],fr:[.33,twitch,twitch,0,.2],face:fall>.35?{mode:'dizzy',open:.4,smile:-.3,mw:.6,cheek:0}:{eye:1+clamp(tr),look:[-.7,.05],browY:clamp(tr),open:clamp(dr)*1.05,mw:lerp(.01,.8,clamp(dr)),smile:-.3,cheek:.2}});
  setBeard(hero,1);if(t>.55){const f=t-.55;const y=1.72-7*f*f;const land=y<.13;beard.position.set(-.02,land?.13:y,.55+Math.min(f,.48)*.5);beard.rotation.set(-1.4*ss(.2,.48,f),0,0)}
  view([0,2.2,lerp(9.8,9.2,ss(0,.5,t))],[0,1.75,0])}]);
// 7 offer
SC.push([25.0,31.6,(t)=>{bgc(C.violet);show(P);const j=ss(.05,.55,t);const h=Math.sin(clamp((t-.05)/.6)*Math.PI)*1.1;const ld=t>.65?Math.exp(-(t-.65)*7)*Math.sin((t-.65)*22):0;const hop=Math.abs(Math.sin(t*3.4))*.12*ss(1.4,1.7,t);const wv=Math.sin(t*9)*.22;
  P.pose({x:lerp(-3.4,0,j),y:h+hop,z:0,ry:-.08+wob(t,1.7,.08),sq:1-.16*ld+(hop?.03*Math.sin(t*6.8):0),hy:.72-.1*Math.max(0,ld),side:wob(t,3.4,.06),hl:[-1.12,lerp(.8,1.0,j)+wob(t,3.4,.1),.3],hr:[1.18+wv,2.35,.25],er:[1,-.55,0],fl:[-.34,h*.08,0,0,-.22],fr:[.34,h*.08,0,0,.22],face:{eye:blink(t,.2),open:.7,smile:1,browY:.7,mw:1.1,mode:t>4.6&&t<5.6?'happy':''}});
  view([0,2.6,22.4],[0,2.2,0]);
  const k=back(.55,.95,t);o.save();o.translate(W/2,178);o.scale(k,k);o.font='800 78px P';const tw=o.measureText('Najam Print').width;const x0=-(tw+128)/2;o.drawImage(logo,x0,-50,100,100);o.fillStyle='#fff';o.textAlign='left';o.textBaseline='middle';o.fillText('Najam Print',x0+128,4);o.restore();
  words(t,.95,99,'A4 black & white print sirf',292,56);
  if(t>1.2){const q=back(1.2,1.55,t),f=ss(1.2,1.32,t);o.save();o.translate(W/2,480);o.scale(lerp(2.2,1,f)*(f<1?1:lerp(.94,1,q)),lerp(2.2,1,f)*(f<1?1:lerp(.94,1,q)));o.globalAlpha=f;o.font='800 330px P';o.textAlign='center';o.textBaseline='middle';o.fillStyle=C.yellow;o.fillText('₹1',0,10);o.restore()}
  words(t,1.6,99,'per page, 28 February tak',662,56);
  if(t>2.3){const q=back(2.3,2.65,t);o.save();o.translate(W/2,1478);o.scale(q*(1+.02*Math.sin(t*6)),q*(1+.02*Math.sin(t*6)));o.fillStyle=C.yellow;o.beginPath();o.roundRect(-395,-62,790,124,62);o.fill();o.fillStyle=C.ink;o.font='800 54px P';o.textAlign='center';o.textBaseline='middle';o.fillText('App ka link neeche hai',0,3);o.restore()}
  if(t>2.7){o.save();o.globalAlpha=ss(2.7,3,t);o.fillStyle='#fff';o.font='600 40px P';o.textAlign='center';o.fillText('Najam Cyber Cafe & Xerox',W/2,1612);o.fillText('Jameel Colony, Amravati',W/2,1668);o.restore()}}]);
export const END=31.6;window.END=END;
window.frame=t=>{hide();sun.intensity=1.9;const[a,b,f]=SC.find(([a,b])=>t>=a&&t<b)||SC[SC.length-1];o.clearRect(0,0,W,H);
  // text is drawn over the picture: draw into a second pass
  const q=[];const real=o.save;f(t-a);r.render(s,cam);o.globalCompositeOperation='destination-over';o.drawImage(r.domElement,0,0);o.globalCompositeOperation='source-over';return out.toDataURL('image/jpeg',.93)};
window.ready=1;
