import * as T from 'three';import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js';import{Printu,C,mat,ss,lerp,clamp}from'./printu.js';
await document.fonts.load('800 40px P');
const S=560,r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(S,S);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;r.setClearColor(0,0);
const mk=(env,sun,pos)=>{const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=env;const k=new T.DirectionalLight('#fff',sun);k.position.set(...pos);k.castShadow=true;k.shadow.mapSize.set(1024,1024);k.shadow.radius=6;Object.assign(k.shadow.camera,{left:-5,right:5,top:5,bottom:-5});k.shadow.bias=-.0006;k.shadow.normalBias=.03;s.add(k);return s};
const box=(w,h,d,c,rad,x,y,z,ro=.55)=>{const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,8,rad),mat(c,ro));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m};
const out=document.createElement('canvas');out.width=out.height=S;const o=out.getContext('2d');const TT=4,W=Math.PI*2/TT;
// ---- asleep in bed, seen from above the foot end
const A=mk(.62,1.75,[-3.5,7,3.5]);
A.add(box(2.75,.34,3.6,C.violet,.14,0,.17,-.5),box(2.55,.3,3.4,'#FFFFFF',.14,0,.45,-.5),box(2.85,1.5,.26,C.violet,.13,0,.75,-2.4),box(2.85,.62,.24,C.violet,.11,0,.35,1.32));
const pil=box(2.05,.34,1.15,'#E9E3FF',.17,0,.72,-1.5,.8);pil.rotation.x=.12;A.add(pil);
const z=new Printu({});A.add(z.root);
const bl=new T.Group();bl.add(box(2.66,.44,1.62,C.sky,.2,0,.83,.36,.85),box(2.7,.2,.36,'#FFFFFF',.1,0,1.0,-.38,.85));for(const[x,q]of[[-.85,.2],[0,.15],[.85,.2],[-.42,.62],[.42,.62]]){const d=new T.Mesh(new T.CircleGeometry(.13,28),mat('#FFFFFF',.9));d.rotation.x=-Math.PI/2;d.position.set(x,1.053,q);d.receiveShadow=true;bl.add(d)}A.add(bl);
const cap=new T.Group();{const m=mat(C.yellow,.75,{clearcoat:0});const pts=[[.62,0],[.6,.12],[.47,.42],[.3,.72],[.16,.95],[.05,1.08],[0,1.1]].map(a=>new T.Vector2(...a));const g=new T.LatheGeometry(pts,40),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=ss(.3,1.1,y);p.setX(i,p.getX(i)-k*k*.62);p.setY(i,y-k*k*.3);p.setZ(i,p.getZ(i)*.55)}g.computeVertexNormals();const c=new T.Mesh(g,m);c.castShadow=true;const rim=new T.Mesh(new T.TorusGeometry(.6,.115,16,48),mat('#B9A8FF',.9));rim.rotation.x=Math.PI/2;rim.scale.set(1,.58,1);rim.castShadow=true;const pom=new T.Mesh(new T.SphereGeometry(.17,24,18),mat('#B9A8FF',.9));pom.position.set(-.66,.8,0);pom.castShadow=true;cap.add(c,rim,pom)}A.add(cap);
const camA=new T.PerspectiveCamera(26,1,.1,100);camA.position.set(1.5,7.4,6.6);camA.lookAt(.03,.7,-.62);
function sleep(t){const b=Math.sin(t*W),tw=Math.sin(t*W+.8);
 z.pose({x:0,y:.77,z:.36,rx:-Math.PI/2+.075,s:.9,hy:.45,sq:1+b*.012,hl:[-.6,.78,.5],hr:[.6,.78,.5],el:[-1,.3,.3],er:[1,.3,.3],al:.72,fl:[-.3,-.1,0,0,0],fr:[.3,-.1,0,0,0],face:{eye:0,smile:.55,open:.16+.12*(b+1)/2,mw:.36,cheek:1.3,browY:.25}});
 z.sL.visible=z.sR.visible=z.legL.visible=z.legR.visible=false;
 bl.scale.set(1,1+b*.05,1);bl.position.y=-.02;cap.position.set(-.13,1.02,-1.74-b*.012);cap.scale.setScalar(.9);cap.rotation.set(-Math.PI/2+.62,0,.12+tw*.025);
 r.render(A,camA);o.clearRect(0,0,S,S);o.drawImage(r.domElement,0,0);
 for(let i=0;i<3;i++){const k=((t/TT)*1+i/3)%1,al=ss(0,.15,k)*(1-ss(.72,1,k));o.save();o.globalAlpha=al;o.translate(lerp(352,476,k)+Math.sin(k*7+i)*9,lerp(150,18,k)+14);o.rotate(Math.sin(k*6)*.16+.1);o.font=`800 ${lerp(26,62,k)}px P`;o.fillStyle=C.yellow;o.textAlign='center';o.textBaseline='middle';o.fillText('Z',0,0);o.restore()}
}
// ---- short break: a cup of chai
const B=mk(.8,1.7,[-4,8,7]);const q=new Printu({});B.add(q.root);
const cup=new T.Group();{const pts=[[0,0],[.15,0],[.2,.36],[.175,.36],[.13,.04],[0,.04]].map(a=>new T.Vector2(...a));const m=new T.Mesh(new T.LatheGeometry(pts,32),mat('#7C62FF',.3,{side:T.DoubleSide}));m.castShadow=true;const te=new T.Mesh(new T.CircleGeometry(.18,28),mat('#B8703A',.3));te.rotation.x=-Math.PI/2;te.position.y=.3;const h=new T.Mesh(new T.TorusGeometry(.1,.03,12,28),mat('#7C62FF',.3));h.position.set(.22,.19,0);cup.add(m,te,h);cup.scale.setScalar(1.35)}B.add(cup);
const st=document.createElement('canvas');st.width=st.height=64;{const x=st.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}const sm=[];for(let i=0;i<7;i++){const p=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(st),transparent:true,depthWrite:false}));B.add(p);sm.push(p)}
const camB=new T.PerspectiveCamera(20,1,.1,100);camB.position.set(0,2.0,10.4);camB.lookAt(0,1.5,0);
function chai(t){const up=ss(.7,1.3,t)*(1-ss(2.3,2.9,t)),yum=ss(2.7,3.0,t)*(1-ss(3.7,3.98,t)),b=Math.sin(t*W*2);
 const h=[lerp(.62,.3,up),lerp(1.12,1.52,up),lerp(.72,.62,up)];
 q.pose({ry:.12,side:.05*Math.sin(t*W),bend:-.1*up,sq:1+b*.012,hl:[-.82,.72,.35],hr:h,el:[-1,-.1,-.2],er:[1,-.6,.1],rr:.4,face:up>.5?{eye:0,open:0,smile:.3,mw:.4,cheek:1.4}:yum>.4?{mode:'happy',smile:1,open:.45,cheek:1.5,browY:.6}:{eye:1,look:[.45,.35],smile:.9,browY:.2}});
 const w=new T.Vector3(...h).applyMatrix4(q.root.matrixWorld);q.root.updateMatrixWorld();const g=q.root.localToWorld(new T.Vector3(...h));cup.position.set(g.x-.1,g.y-.06,g.z+.22);cup.rotation.set(-.5*up,.2,.12*(1-up));
 sm.forEach((p,i)=>{const k=(t/TT*2+i/7)%1;p.position.set(cup.position.x+Math.sin(k*6+i*2)*.07,cup.position.y+.5+k*.75,cup.position.z);p.scale.setScalar(.16+k*.3);p.material.opacity=ss(0,.2,k)*(1-ss(.5,1,k))*.8*(1-up)});
 r.render(B,camB);o.clearRect(0,0,S,S);o.drawImage(r.domElement,0,0)}
window.frame=(n,t)=>{(n==='sleep'?sleep:chai)(t);return out.toDataURL('image/png')};window.ready=1;
