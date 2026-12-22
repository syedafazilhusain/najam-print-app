import * as T from 'three';import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';import{Printu,C,walk}from'./printu.js';
const W=1080,Hh=1920;const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,Hh);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;
const s=new T.Scene();s.background=new T.Color(C.violet);s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.55;
const k=new T.DirectionalLight('#fff',2.1);k.position.set(-4,8,7);k.castShadow=true;k.shadow.mapSize.set(2048,2048);k.shadow.radius=6;Object.assign(k.shadow.camera,{left:-6,right:6,top:7,bottom:-5});k.shadow.bias=-.0006;k.shadow.normalBias=.03;s.add(k);
const fl=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({color:'#160a66',opacity:.42}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;s.add(fl);

fl.visible=false;s.background=null;r.setClearColor(0,0);s.environmentIntensity=.8;k.intensity=1.7;
import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js';import{mat}from'./printu.js';
const box=new T.Group();const bx=new T.Mesh(new RoundedBoxGeometry(1.05,.72,.8,4,.07),mat('#F0A24E',.6));bx.castShadow=bx.receiveShadow=true;const tp=new T.Mesh(new RoundedBoxGeometry(.24,.735,.815,3,.05),mat(C.violet,.45));box.add(bx,tp);
const P={
 hi:[{shoe:C.yellow},{ry:-.12,side:.12,bend:-.06,hl:[-1.0,.78,.25],hr:[1.22,2.42,.25],er:[1,-.55,0],rr:.3,fr:[.42,.0,.15,0,.5],face:{open:.75,smile:1,browY:.8,mw:1.1,look:[-.3,.1]}}],
 run:[{},{...walk(.55,1.15),ry:-.75,brx:.12,hl:[-.66,1.0,.9],hr:[.7,1.0,.85],el:[-1,-.3,0],er:[1,-.3,0],face:{glasses:1,open:.5,smile:1}}],
 jump:[{},{ry:.1,hy:1.0,y:.35,side:-.1,hl:[-1.18,2.5,.2],hr:[1.2,2.45,.2],el:[-1,-.4,0],er:[1,-.4,0],fl:[-.55,.25,-.1,.7,-.4],fr:[.62,.42,.1,.5,.5],face:{mode:'happy',open:1,smile:1,browY:1,mw:1.15}}]};
window.pose=n=>{for(const o of[...s.children])if(o.isGroup)s.remove(o);const[o,p]=P[n];const a=new Printu(o);s.add(a.root);a.pose(p);if(n==='run'){box.position.set(0,1.12,1.02);a.root.add(box)}
 const c=new T.PerspectiveCamera(20,1,.1,100);c.position.set(0,2.0,11.4);c.lookAt(0,1.62,0);r.setSize(1200,1200);r.render(s,c);return r.domElement.toDataURL('image/png')};window.ready=1;
