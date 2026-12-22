import * as T from 'three';import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js';import{Printu,C,walk,mat,ss,lerp,clamp}from'./printu.js';
await document.fonts.load('800 40px P');
const W=600,H=560,r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;r.setClearColor(0,0);
const mk=(env,sun,pos)=>{const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=env;const k=new T.DirectionalLight('#fff',sun);k.position.set(...pos);k.castShadow=true;k.shadow.mapSize.set(1024,1024);k.shadow.radius=6;Object.assign(k.shadow.camera,{left:-5,right:5,top:5,bottom:-5});k.shadow.bias=-.0006;k.shadow.normalBias=.03;s.add(k);return s};
const box=(w,h,d,c,rad,x,y,z,ro=.55)=>{const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,8,rad),mat(c,ro));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m};

const S=mk(.8,1.7,[-4,8,7]);const P=new Printu({});S.add(P.root);const fill=new T.DirectionalLight('#fff',.75);fill.position.set(6,3,7);S.add(fill);
const cap=new T.Group();{const m=mat(C.yellow,.75,{clearcoat:0});const pts=[[.62,0],[.6,.12],[.47,.42],[.3,.72],[.16,.95],[.05,1.08],[0,1.1]].map(a=>new T.Vector2(...a));const g=new T.LatheGeometry(pts,40),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=ss(.3,1.1,y);p.setX(i,p.getX(i)-k*k*.62);p.setY(i,y-k*k*.3);p.setZ(i,p.getZ(i)*.55)}g.computeVertexNormals();const c=new T.Mesh(g,m);c.castShadow=true;const rim=new T.Mesh(new T.TorusGeometry(.6,.115,16,48),mat('#B9A8FF',.9));rim.rotation.x=Math.PI/2;rim.scale.set(1,.58,1);rim.castShadow=true;const pom=new T.Mesh(new T.SphereGeometry(.17,24,18),mat('#B9A8FF',.9));pom.position.set(-.66,.8,0);pom.castShadow=true;cap.add(c,rim,pom)}S.add(cap);
const cup=new T.Group();{const pts=[[0,0],[.15,0],[.2,.36],[.175,.36],[.13,.04],[0,.04]].map(a=>new T.Vector2(...a));const m=new T.Mesh(new T.LatheGeometry(pts,32),mat('#7C62FF',.3,{side:T.DoubleSide}));m.castShadow=true;const te=new T.Mesh(new T.CircleGeometry(.18,28),mat('#B8703A',.3));te.rotation.x=-Math.PI/2;te.position.y=.3;const h=new T.Mesh(new T.TorusGeometry(.1,.03,12,28),mat('#7C62FF',.3));h.position.set(.22,.19,0);cup.add(m,te,h);cup.scale.setScalar(1.35)}S.add(cup);
const st=document.createElement('canvas');st.width=st.height=64;{const x=st.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}const sm=[];for(let i=0;i<7;i++){const p=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(st),transparent:true,depthWrite:false}));S.add(p);sm.push(p)}

const cam=new T.PerspectiveCamera(22.6,W/H,.1,100);cam.position.set(0,2.2,11.6);cam.lookAt(0,1.95,0);
const mix=(a,b,k)=>{const o={};for(const n of new Set([...Object.keys(a),...Object.keys(b)])){const p=a[n],q=b[n];if(Array.isArray(p||q)){const u=p||q,v=q||p;o[n]=u.map((x,i)=>lerp(x,v[i]??x,k))}else if(typeof(p??q)==='number'){const d={hy:.72,sq:1,al:1.12}[n]||0;o[n]=lerp(p??d,q??d,k)}else o[n]=k<.5?p??q:q??p}return o};
const foot={fl:[-.33,0,0,0,-.22],fr:[.33,0,0,0,.22]};
const TN=7.6,X=4.1;
// where he is, how much he is walking, and which way he looks
function path(t){const a=2.25,b=TN-2.25;const x=t<a?lerp(-X,0,1-(1-t/a)**1.25):t>b?lerp(0,X,((t-b)/2.25)**1.25):0;const w=t<TN/2?1-ss(a-.3,a+.15,t):ss(b-.15,b+.3,t);return{x,w,ry:lerp(-.05,1.02,t<TN/2?1-ss(a-.35,a+.2,t):ss(b-.2,b+.35,t)),ph:x*4.3}}
function capOn(p){P.root.updateMatrixWorld();const q=P.at(-.1,2.0*1,-.0,p).applyMatrix4(P.root.matrixWorld);cap.position.copy(q);const s=.98;cap.scale.set(s,s,s);cap.quaternion.setFromEuler(new T.Euler((p.bend||0)*.9,p.ry||0,-(p.side||0)*.95+.1-(p.brz?-p.brz:0),'YXZ'))}
function night(t){cap.visible=true;cup.visible=false;sm.forEach(p=>p.visible=false);const g=path(t);
 const wk={...walk(g.ph,.72),bend:.16,hl:[-.82,.62,.42+Math.sin(g.ph)*.12],hr:[.82,.62,.42-Math.sin(g.ph)*.12],el:[-1,-.1,-.2],er:[1,-.1,-.2]};
 const u=ss(2.5,3.25,t)*(1-ss(4.35,4.85,t)),sh=Math.sin(t*17)*.012*u,rub=ss(4.75,5.0,t)*(1-ss(5.3,5.5,t));
 let sd={...foot,hy:.72+.05*u,sq:1-.05*ss(2.3,2.6,t)*(1-ss(2.6,2.9,t))+.085*u,bend:-.2*u,side:Math.sin((t-2.5)*2.2)*.13*u+sh,
  hl:[lerp(-.88,-1.12,u),lerp(.62,3.12,u),lerp(.3,.05,u)],hr:[lerp(lerp(.88,1.2,u),.34,rub),lerp(lerp(.62,3.02,u),1.98+Math.sin(t*15)*.035,rub),lerp(lerp(.3,.05,u),.42,rub)],el:[-1,-.25,-.1],er:[1,-.25,-.1],al:1.12+.42*u};
 const p=mix(sd,wk,g.w);p.x=g.x;p.ry=g.ry;
 const slow=.42+.12*Math.sin(t*1.7);p.face=u>.25?{eye:0,open:1.05*ss(.25,.8,u),smile:.05,mw:.78,cheek:1.3,browY:.7*u}:rub>.4?{eye:.45,eyeR:0,smile:.35,open:0,cheek:1.3}:{eye:(t>1.2&&t<1.4)||(t>6.2&&t<6.4)?0:slow,look:[.35*g.w,.45],smile:.35,browY:-.1,brow:-.15,cheek:1.2};
 P.pose(p);capOn(p);r.render(S,cam)}
function day(t){cap.visible=false;cup.visible=true;const g=path(t);const sip=ss(2.6,3.0,t)*(1-ss(3.5,3.9,t)),wv=ss(3.9,4.25,t)*(1-ss(5.2,5.5,t));
 const wk={...walk(g.ph,1),hl:[-.98,.88,-Math.cos(g.ph)*.45+.1],hr:[.72,1.1,.68],er:[1,-.6,.1],rr:.4};
 const sd={...foot,hy:.72,bend:-.1*sip,side:.09*wv+Math.sin(t*3)*.02,sq:1+Math.sin(t*6)*.008,hl:[lerp(-.88,-1.16+Math.sin(t*11)*.2,wv),lerp(.7,2.35,wv),.25],hr:[lerp(.66,.3,sip),lerp(1.1,1.52,sip),lerp(.72,.62,sip)],el:[-1,-.35,0],er:[1,-.6,.1],rr:.4};
 const p=mix(sd,wk,g.w);p.x=g.x;p.ry=g.ry;p.face={glasses:1,open:sip>.4?0:.25+.55*wv,smile:sip>.4?.3:1,mw:sip>.4?.4:1.05,cheek:1.2,look:[Math.sin(t*2)*.4,0],browY:.4*wv};
 P.pose(p);P.root.updateMatrixWorld();const h=P.root.localToWorld(new T.Vector3(...p.hr));cup.position.set(h.x-.08*Math.cos(p.ry),h.y-.06,h.z+.2);cup.rotation.set(-.5*sip,p.ry*.6,.1);
 sm.forEach((q,i)=>{q.visible=true;const k=(t/TN*4+i/7)%1;q.position.set(cup.position.x+Math.sin(k*6+i*2)*.07-g.w*k*.35,cup.position.y+.5+k*.7,cup.position.z);q.scale.setScalar(.16+k*.3);q.material.opacity=ss(0,.2,k)*(1-ss(.5,1,k))*.8*(1-sip)});
 r.render(S,cam)}
const POSES={
 sorry:{hy:.7,bend:.14,side:.1,hl:[-.3,.95,.62],hr:[.3,.95,.62],el:[-1,-.2,.2],er:[1,-.2,.2],face:{eye:1,look:[-.2,.45],brow:-1.1,browY:.5,smile:-.7,cheek:1.2}},
 ok:{ry:.1,hy:1.0,side:-.1,hl:[-1.18,2.5,.2],hr:[1.2,2.45,.2],el:[-1,-.4,0],er:[1,-.4,0],face:{mode:'happy',open:1,smile:1,browY:1,mw:1.15}},
 hi:{ry:-.12,side:.12,bend:-.06,hl:[-1.0,.78,.25],hr:[1.22,2.42,.25],er:[1,-.55,0],rr:.3,face:{open:.75,smile:1,browY:.8,mw:1.1}},
 wait:{ry:.05,side:.14,hl:[-.9,.7,.3],hr:[.5,1.12,.62],er:[1,-.8,.1],face:{eye:1.5,look:[.1,-.5],smile:.2,browY:.9,cheek:1.3}},
 cool:{ry:-.15,side:-.06,hl:[-.95,.8,.3],hr:[.98,1.55,.5],er:[1,-.6,0],face:{glasses:1,open:.5,smile:1}}};
window.icon=(n,bg)=>{cap.visible=cup.visible=false;sm.forEach(p=>p.visible=false);P.pose({x:0,...POSES[n]});const c=new T.PerspectiveCamera(20,1,.1,100);c.position.set(0,2.0,8.6);c.lookAt(0,1.86,0);r.setSize(320,320);S.background=new T.Color(bg);r.render(S,c);const u=r.domElement.toDataURL('image/png');S.background=null;r.setSize(W,H);return u};
window.frame=(n,t)=>{(n==='night'?night:day)(t);return r.domElement.toDataURL('image/png')};window.ready=1;
