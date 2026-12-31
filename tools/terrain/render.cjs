const T = require('../../vendor/three.min.js');
require('../../js/data-map.js');
require('../../js/data-names.js');
const G = globalThis.WI;
G.util = {clamp:(x,a,b)=>Math.max(a,Math.min(b,x))};
G.MOB = [];
for (const p of G.PLACES) for (const i of p[7]) G.MOB[i] = [i,'','',1,1];
G.sim = {RUN:{}};
require('../../js/road.js');
require('../../js/cities.js');
require('../../js/terrain.js');
globalThis.THREE=T;
globalThis.window=globalThis;
globalThis.document={createElement:()=>require('@napi-rs/canvas').createCanvas(256,256)};
G.explore={exits:()=>[]};
G.isInn=p=>p.k==='inn'||p.k==='city';
require('../../js/scene/land.js');
const scene=new T.Scene(),W=Land.build(scene),cam=new T.PerspectiveCamera(48,1,.1,150);
const id=1,o=G.road.origin(id),b=G.road.origin(2),x=(b.x-o.x)*.5,z=(b.z-o.z)*.5+5,pose={x,z};
cam.aspect=1.8;cam.updateProjectionMatrix();cam.position.set(x-18,9,z+4);cam.lookAt(x,2,z);cam.updateMatrixWorld();
W.setLook('forest',13,true);
W.explore({id,pose,eye:cam.position,focus:[pose],lens:cam,clock:0});
W.update(.016,z,cam,false);scene.updateMatrixWorld(true);
const group=scene.getObjectByName(scene.children.flatMap(c=>c.children).find(q=>q.name.startsWith('atlas:')).name).parent;
for(const m of group.children)if(m.isInstancedMesh)console.log(m.count,m.geometry.attributes.position.count,m.geometry.index?.count,m.material.color,m.material.map!=null);
const fs=require('fs'),P=new Float32Array(1800000*9),v=new T.Vector3(),M=new T.Matrix4();let k=0;
for(const m of group.children){
 const terrain=m.name.startsWith('atlas:');
 if(!terrain&&!m.isInstancedMesh)continue;
 const {position:p,uv,color,trail}=m.geometry.attributes,idx=m.geometry.index,tint=m.material.color;
 if(m.material.map)fs.writeFileSync('leaf.png',m.material.map.image.toBuffer('image/png'));
 for(let n=0;n<(terrain?1:m.count);n++){
 if(terrain)M.copy(m.matrixWorld);else {m.getMatrixAt(n,M);M.premultiply(m.matrixWorld)}
 for(let i=0;i<(idx?idx.count:p.count);i++){
 const a=idx?idx.getX(i):i;
 v.fromBufferAttribute(p,a).applyMatrix4(M);
 if(k+9>P.length)throw Error('Geometry export exceeds pilot capacity');
 P[k++]=v.x-x;P[k++]=z-v.z;P[k++]=v.y;
 let c=color?[color.getX(a)*tint.r,color.getY(a)*tint.g,color.getZ(a)*tint.b]:[tint.r,tint.g,tint.b];
 if(terrain){const f=Math.min(1,Math.max(0,(trail.getX(a)-1)/1.4));c=c.map((l,j)=>l*([1.4,1,.83][j]*(1-f)+[.37,1,.85][j]*f));}
 if(m.material.map)c=[.66,.103,.059];
 P[k++]=c[0];P[k++]=c[1];P[k++]=c[2];P[k++]=uv?.getX(a)||0;P[k++]=uv?.getY(a)||0;P[k++]=m.material.map?1:0;
 }
 }
}
console.log(k/9);fs.writeFileSync('geom.bin',Buffer.from(P.buffer,0,k*4));
