// Stream actual atlas tiles in Node. Canvas paint operations are inert.
'use strict';
const assert = require('node:assert/strict');
const T = require('../vendor/three.min.js');
require('../js/data-map.js');
require('../js/data-names.js');
const G = globalThis.WI;
G.util = {clamp:(x,a,b)=>Math.max(a,Math.min(b,x))};
G.MOB = [];
for (const p of G.PLACES) for (const i of p[7]) G.MOB[i] = [i,'','',1,1];
G.sim = {RUN:{}};
require('../js/road.js');
require('../js/cities.js');
require('../js/terrain.js');
globalThis.THREE=T;
globalThis.window=globalThis;
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
G.explore={exits:()=>[]};
G.isInn=p=>p.k==='inn'||p.k==='city';
require('../js/scene/land.js');
const scene=new T.Scene(),W=Land.build(scene),cam=new T.PerspectiveCamera(48,1,.1,150);
let hits=0;
for(const [id,x,z] of [[1,85,60],[1,115,61],[0,0,5],[2,0,5],[77,0,10],[164,0,10],[1,85,60]]){
  const pose={x,z};
  cam.position.set(x,32,z+24);cam.lookAt(x,2,z);cam.updateMatrixWorld();
  W.setLook('forest',13,true);
  W.explore({id,pose,eye:cam.position,focus:[pose],lens:cam,clock:0});
  W.update(.016,z,cam,false);
  scene.updateMatrixWorld(true);
  let count=0;
  scene.traverse(o=>{if(o.name.startsWith('atlas:'))count++});
  assert.equal(count,25);
  for(let i=-40;i<=40;i+=4)for(let j=-40;j<=40;j+=4){
    const ray=new T.Raycaster(new T.Vector3(x+i,50,z+j),new T.Vector3(0,-1,0));
    const p=W.intersect(ray,new T.Vector3());
    assert(p&&Math.abs(p.y-G.terrain.local(id,x+i,z+j))<.002,'Mesh mismatch '+[id,i,j]);
    hits++;
  }
}
W.explore(null);
assert.equal(W.intersect(new T.Raycaster(),new T.Vector3()),null);
console.log(hits+' streamed mesh picks passed');
