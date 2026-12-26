import { createAquila } from '../cast/kit.js';
import * as T from '../../shared/three.module.js';

const M = {
  wood: new T.MeshStandardMaterial({ color: 0x59402e, roughness: 0.9 }),
  cut: new T.MeshStandardMaterial({ color: 0x856342, roughness: 0.82 }),
  dark: new T.MeshStandardMaterial({ color: 0x30271f, roughness: 0.92 }),
  iron: new T.MeshStandardMaterial({ color: 0x62676a, roughness: 0.4, metalness: 0.66 }),
  bronze: new T.MeshStandardMaterial({ color: 0x9b713b, roughness: 0.34, metalness: 0.68 }),
  red: new T.MeshStandardMaterial({ color: 0x74251f, roughness: 0.9 }),
  faded: new T.MeshStandardMaterial({ color: 0x8c7854, roughness: 0.94 }),
  canvas: new T.MeshStandardMaterial({ color: 0x88765d, roughness: 1, side: T.DoubleSide }),
  flame: new T.MeshBasicMaterial({ color: 0xff8a35 }),
};
for (const material of Object.values(M)) material.userData.sharedWorld = true;
function mesh(g, m, p, x=0, y=0, z=0) { const o = new T.Mesh(g,m); o.position.set(x,y,z); p.add(o); return o; }
function box(p,m,x,y,z,sx,sy,sz) { return mesh(new T.BoxGeometry(sx,sy,sz),m,p,x,y,z); }
function beam(p,a,b,r1=0.07,r2=r1,mat=M.wood) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A);
  const o = mesh(new T.CylinderGeometry(r2,r1,d.length(),7),mat,p,...A.clone().add(B).multiplyScalar(0.5).toArray());
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()); return o;
}
function plankWall(p, x, z, count=11, h=2.3, spacing=0.38) {
  for(let i=0;i<count;i++) {
    const xx=x+(i-(count-1)/2)*spacing, tall=h+(i%3)*0.13;
    const post=mesh(new T.CylinderGeometry(0.095,0.14,tall,7),M.wood,p,xx,tall/2,z);
    post.rotation.z=(i%2?0.035:-0.025);
    mesh(new T.ConeGeometry(0.095,0.28,7),M.cut,p,xx,tall+0.12,z);
    for(let k=0;k<3;k++) box(p,M.cut,xx+(k-1)*0.035,tall*(0.2+k*0.25),z+0.135,0.025,tall*0.17,0.012);
  }
  box(p,M.dark,x,0.52,z+0.07,count*spacing,0.12,0.18);
}
function banner(p,x,y,z,color=0x74251f,angle=0) {
  const cloth=new T.MeshStandardMaterial({color,roughness:0.96,side:T.DoubleSide});
  beam(p,[x,0,z],[x,y+1.15,z],0.035,0.045,M.wood);
  const flag=mesh(new T.PlaneGeometry(0.8,0.9,8,7),cloth,p,x+0.4,y+0.62,z);
  flag.rotation.y=angle; flag.userData.flag=true; flag.userData.phase=x*2+z;
  mesh(new T.SphereGeometry(0.08,8,6),M.bronze,p,x,y+1.22,z);
}
function torch(p,x,y,z) {
  beam(p,[x,y-0.65,z],[x,y+0.28,z],0.045,0.03,M.dark);
  const f=mesh(new T.ConeGeometry(0.13,0.42,7),M.flame,p,x,y+0.49,z); f.userData.flame=true; f.userData.phase=x*3+z;
  const light=new T.PointLight(0xff7334,1.3,6,2); light.position.set(x,y+0.6,z); p.add(light); light.userData.flicker=true; light.userData.phase=x+z;
}
function tent(p,x,z,scale=1) {
  const g=new T.Group(); p.add(g); g.position.set(x,0,z); g.scale.setScalar(scale);
  const canvas=mesh(new T.ConeGeometry(1.7,2.25,4,1,true),M.canvas,g,0,1.13,0); canvas.rotation.y=Math.PI/4;
  box(g,M.dark,0,0.13,0,3.2,0.22,2.8);
  beam(g,[-1.28,0.12,-1.15],[0,2.25,0],0.06,0.05,M.wood); beam(g,[1.28,0.12,-1.15],[0,2.25,0],0.06,0.05,M.wood);
  const flap=mesh(new T.PlaneGeometry(1.05,1.15),M.canvas,g,0,0.72,1.44); flap.rotation.x=-0.16;
  return g;
}
function crate(p,x,y,z,s=0.8) {
  box(p,M.wood,x,y+s/2,z,s,s,s*0.82);
  for(let k=-1;k<=1;k++) box(p,M.cut,x+k*s*0.28,y+s/2,z+s*0.42,0.045,s*0.9,0.025);
  for(const xx of [x-s/2,x+s/2]) for(const yy of [y,y+s]) mesh(new T.SphereGeometry(0.035,6,5),M.iron,p,xx,yy,z+s*0.42);
}
function scaleSet(p) {
  beam(p,[-1,0.12,-1],[1,0.12,-1],0.09,0.09,M.wood); beam(p,[0,0.18,-1],[0,1.95,-1],0.055,0.055,M.iron);
  beam(p,[-0.8,1.85,-1],[0.8,1.85,-1],0.045,0.045,M.bronze);
  for(const x of [-0.62,0.62]) { beam(p,[x,1.82,-1],[x,1.1,-1],0.018,0.018,M.iron); mesh(new T.CylinderGeometry(0.37,0.37,0.04,18),M.bronze,p,x,1.05,-1); }
  const grain=mesh(new T.SphereGeometry(0.19,9,6),new T.MeshStandardMaterial({color:0xb79a57,roughness:1}),p,-0.62,1.12,-1); grain.scale.set(1.45,.42,.8);
  crate(p,-1.55,0,-1.7,0.72); crate(p,1.4,0,-1.65,0.82);
}
function siegeTower(p,x,z) {
  const g=new T.Group(); p.add(g); g.position.set(x,0,z);
  for(const xx of [-0.9,0.9]) for(const zz of [-0.65,0.65]) beam(g,[xx,0.18,zz],[xx*0.84,4.2,zz*0.83],0.12,0.1,M.wood);
  for(const y of [0.55,1.75,3.0,4.05]) {
    box(g,M.wood,0,y,-0.68,1.95,0.13,0.14); box(g,M.wood,0,y,0.68,1.95,0.13,0.14);
    box(g,M.wood,-0.93,y,0,0.14,0.13,1.38); box(g,M.wood,0.93,y,0,0.14,0.13,1.38);
  }
  for(let i=0;i<5;i++) box(g,M.dark,-0.72+i*0.36,3.57,0.72,0.25,0.84,0.08);
  for(const xx of [-1,1]) mesh(new T.CylinderGeometry(0.32,0.32,0.18,12),M.iron,g,xx,0.35,0.75).rotation.z=Math.PI/2;
  const awning=mesh(new T.BoxGeometry(2.2,0.16,1.8),M.faded,g,0,4.18,0); awning.rotation.z=-0.06;
  return g;
}
function standardGroup(p) {
  const standard = createAquila({ ashWood: M.wood, brass: M.bronze, wool: M.red });
  standard.scale.setScalar(1.13);
  standard.position.set(-1.8, 0.27, -4);
  p.add(standard);
}
function makeDetail(shot,p) {
  const i=shot.i, place=(shot.place+' '+shot.action).toLowerCase();
  const anim=[];
  // Timber frontier architecture.
  if(/rampart|wall|fort|drubeta/.test(place)) { plankWall(p,-5,-5,13,2.8,.4); plankWall(p,5,-6,12,2.5,.4); }
  if(/watchtower|ravine|parade ground/.test(place)) {
    for(const x of [-5.2,5.2]) {
      box(p,M.wood,x,1.75,-5,1.8,3.5,1.8); box(p,M.dark,x,3.55,-5,2.35,.2,2.35);
      for(let j=0;j<7;j++) box(p,M.cut,x-0.9+j*.3,3.75,-5,0.12,.35,0.14);
      beam(p,[x-.7,2.5,-4],[x+.6,2.8,-4],.045,.045,M.wood);
    }
  }
  if(/tent|pavilion|quarters|bivouac|command headquarters/.test(place) || [0,1,6,7,12,16].includes(i)) {
    tent(p,3.8,-4,1.12); if(i===12 || i===16) tent(p,-4.2,-6,.92);
  }
  if(/granary|quartermaster|barley|ration|scales/.test(place) || i===4) scaleSet(p);
  if(/eagle shrine|shrine|before the eagle|standard/.test(place) || [0,10,17].includes(i)) standardGroup(p);
  if(/siege|drubeta|engines/.test(place) || i===11) { siegeTower(p,-4.1,-6); siegeTower(p,4.2,-8); plankWall(p,0,-10,15,2.2,.43); }
  if(/supper|muster-roll|dispatch|envoy|wax/.test(place) || [7,12,16].includes(i)) {
    box(p,M.wood,0,0.88,-1.45,2.35,.12,1.15); for(const x of [-.9,.9]) for(const z of [-1.85,-1.05]) beam(p,[x,.12,z],[x,.84,z],.05,.05,M.wood);
    const scroll=mesh(new T.CylinderGeometry(.19,.19,.04,14),M.faded,p,.15,.98,-1.45); scroll.rotation.x=Math.PI/2;
    for(let n=0;n<3;n++) box(p,M.dark,-.72+n*.28,.955,-1.45,.18,.012,.02);
    crate(p,-2.1,0,-1.6,.64);
  }
  if(/burn|fire|torch|mutiny|red snow|night|torch-bearing/.test(place) || [8,9,13].includes(i)) {
    for(const [x,z] of [[-4,-2],[4,-4],[-5,-8]]) torch(p,x,1.1,z);
  }
  if(/wagon/.test(place) || i===8) {
    box(p,M.wood,0,0.8,-3,2.5,.18,1.4); for(const x of [-.9,.9]) for(const z of [-3.6,-2.4]) {
      const w=mesh(new T.CylinderGeometry(.42,.42,.12,16),M.iron,p,x,.47,z); w.rotation.z=Math.PI/2;
    }
    beam(p,[-.85,.85,-2.5],[-2.4,.15,-1.8],.07,.05,M.wood); beam(p,[.85,.85,-2.5],[2.5,.15,-1.8],.07,.05,M.wood);
  }
  if(/ford|river|skiff/.test(place) || i===2 || i===3) {
    const boat=mesh(new T.CylinderGeometry(.12,.52,2.8,8,1,true),M.wood,p,2.6,.35,-5); boat.rotation.x=Math.PI/2; boat.rotation.z=Math.PI/2;
    box(p,M.dark,2.6,.5,-5,.14,.12,2.0);
    beam(p,[2.6,.46,-5],[2.6,1.8,-5],.035,.035,M.wood);
  }
  if(/envoy|dispatch|imperial/.test(place) || i===12) {
    const seal=mesh(new T.CylinderGeometry(.12,.12,.07,12),M.red,p,.62,1.0,-1.42); seal.rotation.x=Math.PI/2;
    mesh(new T.SphereGeometry(.055,8,6),M.bronze,p,.62,1.06,-1.46);
  }
  // Scattered logistics provide scale and authored life around the central action.
  for(let n=0;n<4;n++) crate(p,-6+(n%2)*1.0,0,-3.3-Math.floor(n/2)*1.0,.62+(n%2)*.12);
  for(let n=0;n<3;n++) { const b=mesh(new T.CylinderGeometry(.16,.18,.62,9),M.iron,p,5+n*.45,.34,-2.7); b.rotation.z=Math.PI/2; }
  for(const x of [-2.4,2.4]) {
    const stake=beam(p,[x,0.15,-7],[x,1.7,-7],.07,.04,M.wood); stake.rotation.z=x*.04;
    beam(p,[x,1.55,-7],[x+(x<0?-.3:.3),1.85,-7],.04,.025,M.wood);
  }
  if(i===9) { for(let n=0;n<5;n++) { const f=mesh(new T.CylinderGeometry(.15,.22,.55,8),M.wood,p,-1.5+n*.72,1.35,-4.5); f.rotation.x=.22*n; } }
  banner(p,5.6,2.25,-5,i===17?0xd9bb74:0x74251f,-0.2);
  for(const o of p.children) if(o.userData.flag || o.userData.flame || o.userData.flicker) anim.push(o);
  return { tick(t) { for(const o of anim) { if(o.userData.flag) { o.rotation.y=-0.18+Math.sin(t*1.65+o.userData.phase)*0.11; o.rotation.z=Math.sin(t*2.2+o.userData.phase)*0.045; } if(o.userData.flame) o.scale.y=.82+Math.sin(t*8+o.userData.phase)*.18; if(o.userData.flicker) o.intensity=1.05+Math.sin(t*7+o.userData.phase)*.42; } } };
}
export function makeSet(shot) {
  const root=new T.Group(); root.name=`set-${shot.id}`;
  const detail=makeDetail(shot,root);
  return {root,tick(t,dt){detail.tick(t,dt);}};
}
