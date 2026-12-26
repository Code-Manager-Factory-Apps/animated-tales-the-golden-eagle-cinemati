import * as T from '../../shared/three.module.js';

const COUNT = 148;
const spread = 25;
const fract = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function instanceTransform(dummy, x, y, z, s, rz=0) {
  dummy.position.set(x,y,z); dummy.rotation.set(0,0,rz); dummy.scale.setScalar(s); dummy.updateMatrix();
}
function mistLayer(parent, x, y, z, width, opacity, phase) {
  const material = new T.MeshBasicMaterial({ color:0xb6c1bd, transparent:true, opacity, depthWrite:false, side:T.DoubleSide });
  const plane = new T.Mesh(new T.PlaneGeometry(width, 1.8, 12, 2), material);
  plane.position.set(x,y,z); plane.rotation.y=0.11; plane.userData.phase=phase; parent.add(plane); return plane;
}
export function makeWeather(shot) {
  const root = new T.Group(); root.name=`weather-${shot.id}`;
  const id = shot.id.toLowerCase(), text = `${shot.weather} ${shot.place} ${shot.action}`.toLowerCase();
  const frozen = /snow|frozen|blizzard|winter|ice/.test(text) || shot.hour?.includes('snow');
  const raining = /rain|wet trench|storm/.test(text);
  const water = /river|ford|ister|shallows|marsh|causeway|skiff/.test(text);
  const fire = /battle|burn|torch|smoke|siege|mutiny|wagon|red snow/.test(text) || shot.sound==='battle';
  const dim = /night|midnight|dusk|dark|evening/.test(shot.hour||'');
  const dummy = new T.Object3D();
  let precipitation = null;
  const particles = [];
  if (frozen || raining || fire) {
    const geo = frozen ? new T.SphereGeometry(0.055,5,4) : raining ? new T.CylinderGeometry(0.012,0.02,0.36,5) : new T.TetrahedronGeometry(0.07,0);
    const mat = frozen
      ? new T.MeshBasicMaterial({color:0xe4eff0,transparent:true,opacity:.87})
      : raining
        ? new T.MeshBasicMaterial({color:0xb7c9c8,transparent:true,opacity:.54})
        : new T.MeshBasicMaterial({color:0xff9a53,transparent:true,opacity:.52});
    const count = frozen ? 132 : raining ? 148 : 72;
    precipitation = new T.InstancedMesh(geo,mat,count); precipitation.frustumCulled=false; root.add(precipitation);
    for(let i=0;i<count;i++) {
      particles.push({x:(fract(i+4)-.5)*spread, y:fract(i+39)*8, z:-13+fract(i+91)*27,
        speed:frozen?.65+fract(i+1)*.7:raining?4.7+fract(i+1)*2.5:.38+fract(i+1)*.55,
        phase:fract(i+17)*6.28, size:frozen?.68+fract(i+14)*.72:.7+fract(i+14)*.7});
    }
  }
  const mist=[];
  if(water || raining || frozen) {
    for(let i=0;i<5;i++) mist.push(mistLayer(root,-1.5+(i%2)*2.7,.45+(i%3)*.23,-8-i*1.65,13+(i%2)*4,.045+(frozen?.025:0),i*.91));
  }
  const ash=[];
  if(fire) for(let i=0;i<3;i++) ash.push(mistLayer(root,-3+i*3.1,2.4+i*.3,-4-i*1.4,2.8,.07,i*2.7));
  const splashMat = new T.MeshBasicMaterial({color:0x9caeaa,transparent:true,opacity:.23,side:T.DoubleSide});
  const splashes=[];
  if(raining && !frozen) for(let i=0;i<9;i++) {
    const ring=new T.Mesh(new T.TorusGeometry(.23,.012,4,16),splashMat); ring.rotation.x=Math.PI/2;
    ring.position.set(-5+(i*19%10),.075,-7+(i*13%12)); ring.userData.phase=i*.69; root.add(ring); splashes.push(ring);
  }
  const clearMat=new T.MeshBasicMaterial({color:dim?0x18232a:0x59666a,transparent:true,opacity:dim?.15:.1,side:T.BackSide,depthWrite:false});
  const haze=new T.Mesh(new T.SphereGeometry(48,18,12),clearMat); haze.position.y=8; root.add(haze);
  return {root,tick(t,dt) {
    if(precipitation) for(let i=0;i<particles.length;i++) {
      const p=particles[i];
      p.y -= p.speed*dt;
      if(p.y<-.15) {p.y=7.8;p.x=(fract(i+t*0.003)-.5)*spread; p.z=-13+fract(i*3+Math.floor(t))*27;}
      const sway=frozen?Math.sin(t*.6+p.phase)*.42:raining?.06*Math.sin(t*2+p.phase):Math.sin(t*1.8+p.phase)*.24;
      instanceTransform(dummy,p.x+sway,p.y,p.z,p.size,raining?.18:0);
      precipitation.setMatrixAt(i,dummy.matrix);
    }
    if(precipitation) precipitation.instanceMatrix.needsUpdate=true;
    for(const m of mist) { m.position.x += Math.sin(t*.13+m.userData.phase)*dt*.12; m.position.y=.48+Math.sin(t*.5+m.userData.phase)*.1; m.material.opacity=(frozen?.065:.045)+((Math.sin(t*.32+m.userData.phase)+1)*.012); }
    for(const a of ash) { a.position.y=2.2+((t*.12+a.userData.phase)%1)*1.5; a.position.x+=Math.sin(t*.55+a.userData.phase)*dt*.14; a.material.opacity=.035+((Math.sin(t*.8+a.userData.phase)+1)*.025); }
    for(const r of splashes) { const pulse=(Math.sin(t*2.4+r.userData.phase)+1)/2; r.scale.setScalar(.52+pulse*.85); r.material.opacity=.13+pulse*.16; }
  }};
}
