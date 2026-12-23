import * as T from 'three';import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js';import{Printu,C,mat,ss,lerp}from'./printu.js';
await document.fonts.load('800 40px P');
const w=680,h=640,r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(w,h);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;r.setClearColor(0,0);
const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.72;
const k=new T.DirectionalLight('#fff',1.75);k.position.set(-4,9,6);k.castShadow=true;k.shadow.mapSize.set(2048,2048);k.shadow.radius=6;Object.assign(k.shadow.camera,{left:-6,right:6,top:6,bottom:-6});k.shadow.bias=-.0006;k.shadow.normalBias=.03;s.add(k);
const add=(g,c,x,y,z,ro=.6)=>{const m=new T.Mesh(g,typeof c==='string'?mat(c,ro):c);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;s.add(m);return m};
const box=(a,b,c,col,rad,x,y,z)=>add(new RoundedBoxGeometry(a,b,c,6,rad),col,x,y,z);
// the little town
box(6.3,.5,4.7,'#FFFFFF',.24,0,-.42,0);box(6.1,.4,4.5,'#9BE3A4',.19,0,-.2,0);
const flat=(a,c,col,x,z,y=.006)=>{const m=new T.Mesh(new T.PlaneGeometry(a,c),mat(col,.95,{clearcoat:0}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;s.add(m);return m};
flat(5.75,.62,'#8D86A8',0,-.95);flat(.62,4.1,'#8D86A8',-1.62,0,.008);flat(.62,2.9,'#8D86A8',1.72,.62,.008);
for(let i=0;i<10;i++)flat(.26,.055,'#FFFFFF',-2.62+i*.58,-.95,.014);for(let i=0;i<6;i++)flat(.055,.24,'#FFFFFF',-1.62,-.35+i*.45,.014);for(let i=0;i<5;i++)flat(.055,.24,'#FFFFFF',1.72,-.3+i*.45,.014);
const house=(x,z,c,roof,a=.72,b=.62)=>{box(a,b,a*.85,c,.06,x,b/2,z);const g=new T.Mesh(new T.ConeGeometry(a*.74,.42,4),mat(roof,.6));g.rotation.y=Math.PI/4;g.scale.z=.88;g.position.set(x,b+.2,z);g.castShadow=true;s.add(g);box(.17,.3,.04,'#5A4A9C',.015,x,.15,z+a*.43);for(const q of[-1,1])box(.13,.13,.03,'#FFE08A',.012,x+q*a*.29,b*.62,z+a*.43)};
house(-.55,-1.72,'#FFF3DC','#FF9466');house(.45,-1.75,'#E9E3FF','#7C62FF',.8,.85);house(-2.55,.35,'#FFD9EC','#FF7AB8',.66,.55);house(2.55,.2,'#D8F0FF','#3FA9F5',.66,.62);house(2.55,1.45,'#FFF3DC','#FF9466',.6,.5);
const tree=(x,z,q=1)=>{add(new T.CylinderGeometry(.05*q,.06*q,.3*q,12),'#9A6A45',x,.15*q,z);add(new T.SphereGeometry(.24*q,24,18),'#35B56B',x,.46*q,z,.85)};
tree(-2.7,1.35,1.05);tree(-2.35,1.8,.8);tree(-1.1,-1.75,.8);tree(1.05,-1.65,.85);tree(2.8,.85,.75);tree(2.45,-1.75,1);tree(-2.85,-.35,.7);
// the shop
{const x=-2.38,z=-1.72;box(1.0,.85,.7,'#FFFFFF',.06,x,.42,z);box(.72,.42,.05,C.ink,.02,x,.42,z+.35);for(let i=0;i<5;i++){const b=box(.21,.07,.36,i%2?'#FFFFFF':C.yellow,.03,x-.42+i*.21,.8,z+.47);b.rotation.x=.45}
const c=document.createElement('canvas');c.width=420;c.height=130;const o=c.getContext('2d');o.fillStyle='#5B3DF5';o.fillRect(0,0,420,130);o.fillStyle='#fff';o.font='800 88px P';o.textAlign='center';o.textBaseline='middle';o.fillText('NAJAM',210,70);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
box(1.12,.38,.1,C.violet,.05,x,1.12,z+.3);const m=new T.Mesh(new T.PlaneGeometry(1.0,.31),new T.MeshBasicMaterial({map:t,toneMapped:false}));m.position.set(x,1.12,z+.356);s.add(m)}
// map pins
const pin=(c,q)=>{const g=new T.Group();const pts=[];for(let i=0;i<=30;i++){const a=i/30*Math.PI*.637;pts.push(new T.Vector2(Math.sin(a)*.3,.72+Math.cos(a)*.3))}pts.push(new T.Vector2(.0,0));const b=new T.Mesh(new T.LatheGeometry(pts,40),mat(c,.35));b.castShadow=true;const d=new T.Mesh(new T.SphereGeometry(.135,24,18),mat('#FFFFFF',.4));d.position.set(0,.74,.21);g.add(b,d);g.scale.setScalar(q);s.add(g);return g};
const p1=pin('#FF5A6E',1.05),p2=pin(C.yellow,.8);
// the glass
const L=new T.Group();const ring=new T.Mesh(new T.TorusGeometry(.4,.062,18,60),mat(C.yellow,.3));ring.castShadow=true;const gl=new T.Mesh(new T.CircleGeometry(.39,48),new T.MeshPhysicalMaterial({color:'#CFE9FF',transparent:true,opacity:.3,roughness:.05,clearcoat:1}));const hd=new T.Mesh(new T.CapsuleGeometry(.07,.5,8,20),mat('#7C62FF',.4));hd.position.y=-.76;hd.castShadow=true;L.add(ring,gl,hd);
const eye=new T.Group();const E=(q,c,x,y,z,e=1)=>{const m=new T.Mesh(new T.CircleGeometry(q,48),new T.MeshBasicMaterial({color:c,toneMapped:false}));m.position.set(x,y,z);m.scale.y=e;eye.add(m);return m};E(.375,'#FFFFFF',0,0,.02);const pu=E(.2,'#15132B',0,0,.03,1.3),hi=E(.065,'#FFFFFF',.07,.11,.04);L.add(eye);s.add(L);L.scale.setScalar(1.32);
const q=new Printu({});s.add(q.root);
const cam=new T.PerspectiveCamera(26.5,w/h,.1,100);cam.position.set(0,6.4,14.2);cam.lookAt(0,1.16,-.1);
const D=4,W=Math.PI*2/D;const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
function draw(t){
 // left, right, then the glass goes to the eye
 const a=ss(.95,1.4,t)*(1-ss(3.5,4,t)),e=ss(2.2,2.6,t)*(1-ss(3.5,4,t)),b=Math.sin(t*W*2);
 let hr=mix([.42,.8,.8],[1.05,.85,.6],a),an=lerp(.85,-.45,a),lz=0;
 hr=mix(hr,[.66,1.2,.62],e);an=lerp(an,.5,e);
 const lk=mix([-.75,-.75],[.8,-.6],a);
 q.pose({y:.02,z:.35,s:1.28,ry:lerp(lerp(-.3,.34,a),.02,e),side:lerp(lerp(.05,-.06,a),.03*b,e),bend:.12*(1-e),sq:1+b*.012,hl:[-.8,.95+.03*b,.2],hr,el:[-1,-.1,-.3],er:[1,-.5,-.1],rr:.2,face:{eye:1,look:mix(lk,[0,0],e),smile:.9,open:e*.35,mw:lerp(.6,.8,e),cheek:1.2,browY:lerp(.1,.55,e),brow:lerp(-.15,0,e)}});
 q.root.updateMatrixWorld();const g=q.root.localToWorld(new T.Vector3(...hr));
 L.rotation.set(-.18,0,an);L.position.set(g.x-Math.sin(an)*.95,g.y+Math.cos(an)*.95,g.z+.16+.1*e);
 const bl=1-.94*Math.max(0,1-Math.abs(t-3.05)/.09);eye.visible=e>.55;eye.scale.set(1,bl,1);const lx=.07*Math.sin((t-2.6)*4.2);pu.position.x=lx;hi.position.x=lx+.07;
 const j=(o)=>Math.abs(Math.sin(t*W/2*2+o));p1.position.set(2.45,.95+.14*j(0),-1.05+.1);p1.position.set(1.72,.05+.3*j(0),-.95);p1.rotation.y=.35*Math.sin(t*W);p2.position.set(-1.62,.05+.22*j(1.2),1.2);p2.rotation.y=-.35*Math.sin(t*W);
 r.render(s,cam);return r.domElement.toDataURL('image/png')}
function found(t){const T_=.8,p=(t%T_)/T_,up=Math.max(0,Math.sin(p*Math.PI)),j=up*.5,sq=1-.1*(1-ss(0,.2,p))-.1*ss(.85,1,p)+.05*up;L.visible=false;
 q.pose({y:.02+j,z:.35,s:1.28,ry:.12*Math.sin(t*Math.PI*2/1.6),side:.08*Math.sin(t*Math.PI*2/1.6),sq,hl:[-1.0,1.75+.15*up,.15],hr:[1.0,1.75+.15*up,.15],el:[-1,-.4,0],er:[1,-.4,0],fl:[-.36,-.02*up,0,.3*up,-.25],fr:[.36,-.02*up,0,.3*up,.25],face:{mode:'happy',smile:1,open:.75,cheek:1.5,browY:.7}});
 p1.position.set(1.72,.05+.35*up,-.95);p2.position.set(-1.62,.05+.35*up,1.2);p1.rotation.y=p2.rotation.y=0;r.render(s,cam);L.visible=true;return r.domElement.toDataURL('image/png')}
window.frame=t=>t>=100?found(t-100):draw(t);window.ready=1;
