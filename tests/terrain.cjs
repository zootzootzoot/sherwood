// node tests/terrain.cjs [--pilot=n_1]
// CPU checks. Use the actual road graph, world rebasing, city lots and Three.js
// plane triangles. No renderer or gameplay loop. Only combat inputs are stubbed.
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

const {road,terrain} = G;
const pilot = process.argv[2]?.match(/^--pilot=(n_\d+)$/)?.[1];
assert(!process.argv[2] || (pilot && pilot in G.CONT), 'Expected --pilot=<zone id>');
const zones = new Map(Object.keys(G.CONT).map(z=>[z, {sites:0,min:Infinity,max:-Infinity}]));
const worlds = new Map();
const grades = [], roadGrades = [];
let haloChecks = 0, samples = 0, roads = 0, maxHitError = 0, rays = 0, seamChecks = 0;
function near(a,b,eps,label) {
  assert(Math.abs(a-b)<=eps, label+' got '+a+', expected '+b+' ± '+eps);
}
function h(id,x,z) {
  const y = terrain.height(id,x,z);
  assert(Number.isFinite(y), 'Non-finite terrain at '+[id,x,z]);
  samples++;
  return y;
}
function local(id,x,z) {
  const o = road.origin(id);
  return terrain.local(id,x-o.x,z-o.z);
}
// Independent ray/triangle check against the same PlaneGeometry topology
// used by land.js. Include both triangle halves and both sides of tile edges.
function probeTile(id,x,z) {
  const a = 32*Math.floor(x/32), b = 32*Math.floor(z/32);
  const geo = new T.PlaneGeometry(32,32,40,40).rotateX(-Math.PI/2).translate(a+16,0,b+16);
  const grid = terrain.grid(id,a/32,b/32), stride = terrain.stride;
  const east = terrain.grid(id,a/32+1,b/32), south = terrain.grid(id,a/32,b/32+1);
  // The shared vertex and its central-difference neighbours must match
  // exactly. Matching heights alone would still allow a lighting seam.
  for (let i=0;i<stride;i++) for (let j=0;j<3;j++) {
    assert.equal(grid[i*stride+40+j],east[i*stride+j],'East halo '+id);
    assert.equal(grid[(40+j)*stride+i],south[j*stride+i],'South halo '+id);
    haloChecks+=2;
  }
  const p = geo.attributes.position;
  for (let i=0;i<p.count;i++) p.setY(i,grid[(Math.floor(i/41)+1)*stride+1+i%41]);
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial());
  const ray = new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for (const [u,v] of [[.01,8.2],[31.99,8.2],[8.2,.01],[8.2,31.99],[16.14,16.21],[16.64,16.69],[7.2,22.4]]) {
    const wx = a+u, wz = b+v;
    ray.ray.origin.set(wx,1000,wz);
    const hit = ray.intersectObject(mesh,false)[0];
    assert(hit,'Missing ground triangle at '+[id,wx,wz]);
    const delta = Math.abs(hit.point.y-local(id,wx,wz));
    near(delta,0,.002,'Mesh mismatch at '+[id,wx,wz]);
    maxHitError = Math.max(maxHitError,delta);
    rays++;
  }
  geo.dispose();
  mesh.material.dispose();
}
for (const {i:id,z:zone} of G.PLACE) {
  const o = road.origin(id), x = o.x, z = o.z+5;
  const row = zones.get(zone);
  if (!worlds.has(o.world)) worlds.set(o.world,id);
  const other = worlds.get(o.world);
  near(h(id,x,z),0,1e-6,'Site '+id);
  near(local(id,x,z),0,1e-6,'Site footing '+id);
  if (!row.sites++) probeTile(id,x+99,z-83);
  for (let j=0;j<32;j++) {
    const r = 48+8*j, u = x+r*Math.cos(2.4*j), v = z+r*Math.sin(2.4*j);
    const y = h(id,u,v);
    row.min = Math.min(row.min,y);
    row.max = Math.max(row.max,y);
    if (!pilot || zone===pilot) grades.push(Math.hypot(h(id,u+.8,v)-y,h(id,u,v+.8)-y)/.8);
    near(h(other,u,v),y,1e-7,'Rebased height '+[id,other,u,v]);
    near(local(other,u,v),local(id,u,v),1e-6,'Rebased mesh '+[id,other,u,v]);
  }
  for (const alongX of [false,true]) {
    const u = alongX ? 32*Math.round(x/32)+96 : x+6.32;
    const v = alongX ? z-7.15 : 32*Math.round(z/32)-96;
    const dx = alongX ? .00001 : 0, dz = alongX ? 0 : .00001;
    near(local(id,u-dx,v-dz),local(other,u+dx,v+dz),.001,'Tile edge '+[id,u,v]);
    seamChecks++;
  }
}
for (const t of G.cities.towns) {
  for (const lot of t.lots) for (const dx of [-lot.a,lot.a]) for (const dz of [-lot.b,lot.b]) {
    near(local(t.id,t.x+lot.x+dx,t.z+lot.z+dz),0,1e-6,'City lot '+[t.id,lot.i]);
  }
  for (const walk of t.walks) for (const p of walk) {
    near(local(t.id,t.x+p.x,t.z+p.z),0,1e-6,'City walk '+t.id);
  }
}
for (const id of worlds.values()) {
  const land = road.land(id);
  const east = Math.max(...land.sites.map(p=>p.x))+1000;
  near(h(id,east,0),-.6,1e-6,'Ocean '+id);
  const w = road.wharf(id);
  if (w) {
    near(h(id,w.x,w.z),0,1e-6,'Pier '+id);
    near(h(id,w.x+w.side*15,w.z),-.6,1e-6,'Slip '+id);
  }
}
for (const [a,b,len] of G.ROADS) {
  const p = road.origin(a), q = road.origin(b);
  if (p.world!==q.world || len>=2600) continue;
  roads++;
  const dx = q.x-p.x, dz = q.z-p.z, d = Math.hypot(dx,dz);
  if (!d) continue;
  const n = Math.ceil(d/12);
  for (let i=1;i<n;i++) {
    const x = p.x+dx*i/n, z = p.z+5+dz*i/n;
    const y = local(a,x,z);
    near(local(b,x,z),y,1e-6,'Road rebase '+[a,b,i]);
    if (!pilot || G.PLACE[a].z===pilot || G.PLACE[b].z===pilot) roadGrades.push(Math.abs(local(a,x+dx/d,z+dz/d)-y));
  }
}
assert.equal(roads,[...worlds.values()].reduce((sum,id)=>sum+road.land(id).roads.length,0));
function stats(values) {
  values.sort((a,b)=>a-b);
  return {samples:values.length,p95:values[Math.floor(values.length*.95)],max:values.at(-1)};
}
for (const [zone,row] of zones) {
  assert(row.sites,'No sites for '+zone);
  const relief = row.max-row.min;
  console.log(zone,G.NAMES[zone],row.sites,'sites, sampled range (m)',row.min.toFixed(2),row.max.toFixed(2));
  if (!pilot || zone===pilot) {
    assert(terrain.profiles[zone],'Missing profile '+zone);
    assert(relief>1,'No meaningful relief sampled for '+zone);
  }
}
console.log({pilot,worlds:worlds.size,zones:zones.size,sites:G.PLACE.length,roads,cities:G.cities.towns.length,
  samples,seamChecks,haloChecks,rays,maxHitError,grade:stats(grades),roadGrade:stats(roadGrades)});
