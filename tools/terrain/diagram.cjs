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
const {createCanvas}=require('@napi-rs/canvas'),cv=createCanvas(1600,940),ctx=cv.getContext('2d');
ctx.fillStyle='#111e21';ctx.fillRect(0,0,1600,940);
function label(s,x,y,size,color='#f4edce',font='DejaVu Sans'){
 ctx.font=size+'px "'+font+'"';ctx.fillStyle=color;ctx.fillText(s,x,y);
}
label('SHERWOOD     /     TERRAIN STUDY                                      01    ELMWOOD VALE',70,65,21,'#acd7be');
label('Goldenshire to Gemwater Lake',65,144,58,'#fff2d1','DejaVu Serif');
label('160 m across   ·   0.8 m mesh   ·   2× vertical scale',71,193,24,'#c2d1c8');
const o=G.road.origin(1),b=G.road.origin(2),cx=(o.x+b.x)/2,cz=(o.z+b.z)/2+5;
const i0=Math.round(cx/.8)-100,j0=Math.round(cz/.8)-100;
const points=[];
for(let j=0;j<=200;j++){
 const row=[];
 for(let i=0;i<=200;i++){
 const x=(i0+i)*.8,z=(j0+j)*.8,h=G.terrain.height(1,x,z);
 const road=Math.abs((z-o.z-5)*(b.x-o.x)-(x-o.x)*(b.z-o.z))/Math.hypot(b.x-o.x,b.z-o.z);
 row.push({x:800+(i-j)*3.53,y:225+(i+j)*1.58-h*11.6,h,road});
 }
 points.push(row);
}
function poly(p,c){
 ctx.beginPath();for(const a of p)ctx.lineTo(a.x,a.y);ctx.closePath();ctx.fillStyle=ctx.strokeStyle=c;ctx.lineWidth=.85;ctx.fill();ctx.stroke()
}
for(let j=0;j<200;j++)for(let i=0;i<200;i++){
 const a=points[j][i],b=points[j][i+1],c=points[j+1][i+1],d=points[j+1][i];
 for(const [l,r] of [...(j===199?[[d,c]]:[]),...(i===199?[[b,c]]:[])]){
 poly([l,r,{x:r.x,y:r.y+r.h*11.6+14},{x:l.x,y:l.y+l.h*11.6+14}],j===199?'#795940':'#533e34');
 }
 const h=(a.h+b.h+c.h+d.h)/4,light=Math.min(1.42,.98+(b.h-d.h)*.97),v=h/8;
 const col=(a.road+b.road+c.road+d.road<7?[224,177,105]:[58+136*v,121+78*v,99-3*v]).map(x=>Math.min(255,Math.round(x*light)));
 poly([a,b,c,d],'rgb('+col.join(',')+')');
}
label('ROAD',71,859,20,'#edb774');label('Low cut through the ridge',71,900,24);
label('RELIEF',1220,859,20,'#b8dea2');label('0–7.84 m sampled in zone',1220,900,24);
require('fs').writeFileSync('elmwood.png',cv.toBuffer('image/png'));
