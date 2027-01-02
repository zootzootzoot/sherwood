// One material library for instanced scenery. The opaque maps are sampled as
// relative pigment values so the region palettes and night lighting still apply.
{
const G=globalThis.WI,T=globalThis.THREE;
const loader=new T.TextureLoader();
function pigment(file){
  const ready={value:0};
  const map=loader.load(file,()=>{ready.value=1});
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
  map.anisotropy=2;
  return {map:{value:map},ready};
}
const stone=pigment('art/field-stone.webp?v=86f3f9f71f33');
const timber=pigment('art/field-timber.webp?v=3b7a5e085d90');
const canvas=pigment('art/field-canvas.webp?v=2d6e47a3c1be');
const bark=pigment('art/field-bark.webp?v=849facbb4a99');
const roots=pigment('art/field-roots.webp?v=8bcc6342c358');
const clay=pigment('art/field-road.webp?v=71fa8e58525c');
const craft=pigment('art/field-craft.webp?v=26402414bd73');
const masonry=pigment('art/field-masonry.webp?v=8d9d95829783');
const heraldry=pigment('art/field-heraldry.webp?v=5c50c8d1af72');
heraldry.map.value.colorSpace=T.SRGBColorSpace;
const turf=pigment('art/field-sward.webp?v=164137040a3a');
const sprays=pigment('art/field-boughs.webp?v=c4f824c1da32');
sprays.map.value.colorSpace=T.SRGBColorSpace;
const leaves=loader.load('art/field-weeds.webp?v=1aef49916b12');
const grass=loader.load('art/field-grass.webp?v=b7078bb3028f');
const flora=loader.load('art/field-flora.webp?v=7e7c9f2653ca');
for(const map of [leaves,grass,flora]){
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
}

// Project in three directions to avoid pulling a flat texture down a cliff.
// Use atlas metres on terrain, object space on movable props.
function rockShader(s){
  s.uniforms.fieldStone=stone.map;
  s.uniforms.stoneReady=stone.ready;
  s.fragmentShader=`
    uniform sampler2D fieldStone;
    uniform float stoneReady;
    vec3 rockPaint(vec3 p,vec3 n){
      vec3 w=n*n;w*=w;
      w/=max(dot(w,vec3(1.)),.0001);
      vec3 c=texture2D(fieldStone,p.zy).rgb*w.x
            +texture2D(fieldStone,p.xz).rgb*w.y
            +texture2D(fieldStone,p.xy).rgb*w.z;
      return mix(vec3(1.),clamp(c*c*4.45,.28,2.4),stoneReady);
    }
  `+s.fragmentShader;
}
function rockMaterial(mat){
  mat.onBeforeCompile=s=>{
    rockShader(s);
    const varying='varying vec3 rockPoint,rockFace;\n';
    s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      rockPoint=position;rockFace=normal;`);
    s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=rockPaint(rockPoint*1.22+.45,rockFace);`);
  };
  return mat;
}

// The mine renderer shares a material across both floors. Request the atlas
// on first entry only. Its last square supplies loose gravel for every floor.
let strata;
function cavern(mat,deposit){
  strata??=pigment('art/field-strata.webp?v=b11b300824d3');
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{caveMap:strata.map,caveReady:strata.ready,deposit:{value:deposit}});
    const varying='varying vec3 rockPoint,rockFace; varying float rockAmount;\n';
    s.vertexShader='attribute float bedrock;\n'+varying+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      rockPoint=position;rockFace=normal;rockAmount=bedrock;`);
    s.fragmentShader=varying+`
      uniform sampler2D caveMap;
      uniform float caveReady;
      uniform vec4 deposit;
      vec3 strataAt(vec2 p,vec2 cell){
        vec2 uv=1.-abs(mod(p,2.)-1.);
        return texture2D(caveMap,(cell+.022+uv*.956)*vec2(.25,.5)).rgb;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // Warp the bands across room boundaries without any per-frame motion.
      vec3 p=rockPoint*.139+.072*sin(rockPoint.zxy*.58+rockPoint*.32);
      vec3 w=rockFace*rockFace; w*=w;
      w/=max(dot(w,vec3(1.)),.0001);
      vec3 grain=strataAt(p.zy,deposit.xy)*w.x+strataAt(p.xz,deposit.xy)*w.y
                +strataAt(p.xy,deposit.xy)*w.z;
      vec2 cut=mat2(.78,-.63,.63,.78)*(rockPoint.xz+rockPoint.y*vec2(.4,-.8))*.24;
      vec3 chips=strataAt(cut,vec2(3.,0.));
      vec3 paint=mix(grain*deposit.z,chips*2.85,.08+.41*w.y);
      float amount=rockAmount*caveReady;
      diffuseColor.rgb*=mix(vec3(1.),clamp(paint*paint,.24,3.2),amount);
      float fire=smoothstep(.62,.95,grain.r)*max(0.,grain.r-grain.b);
      totalEmissiveRadiance+=vec3(.89,.19,.018)*fire*amount*deposit.w;`);
  };
  return mat;
}

// Preserve the primitive UVs before merging triangles. Grain follows the
// longest axis of a beam. The two roof panels each get a whole cloth patch.
const surfaces={stone:1,timber:2,canvas:3,bone:4,brass:5,leather:6,shingle:7,
  ashlar:8,plaster:9,paving:10,thatch:11,
  spire:12,forge:13,grove:14,school:15,crag:16,bluff:17,crypt:18,stripe:19,wicker:20,
  roadBadge:21,herb:22,rush:23,deer:24,hare:25,bison:26,moth:27,gull:28,scale:29,bat:30};
function appendUV(out,shape,finish,horizontal=false,roofSide=0){
  const {position,uv}=shape.attributes,index=shape.index;
  const id=surfaces[finish]||0;
  for(let i=0,n=index?index.count:position.count;i<n;i++){
    const j=index?index.getX(i):i;
    let u=uv?.getX(j)??0,v=uv?.getY(j)??0;
    if(id>=24){
      u=.5+(id===24?position.getZ(j):position.getX(j));
      v=.5+([27,28,30].includes(id)?position.getZ(j):position.getY(j));
      if(id===27)u*=.5;
    }
    if(id===3){u=position.getZ(j)+.5;v=.5-roofSide*position.getX(j);}
    if(id===2&&horizontal)[u,v]=[v,u];
    // Inset each quadrant to keep bilinear samples off the neighbouring skin.
    if(id>=4&&id<12){
      u=(id%2)*.5+.012+.476*Math.min(1,Math.max(0,u));
      v=(id%4<2?.5:0)+.012+.476*Math.min(1,Math.max(0,v));
    }
    out.push(u,v,id);
  }
}

// One surface code per triangle keeps all pieces in one instance batch.
function props(mat,field=false){
  const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-field-paint-'+field;
  mat.onBeforeCompile=(s,r)=>{
    original.call(mat,s,r);
    Object.assign(s.uniforms,{fieldStone:stone.map,fieldTimber:timber.map,fieldCanvas:canvas.map,
      stoneReady:stone.ready,timberReady:timber.ready,canvasReady:canvas.ready,
      fieldCraft:craft.map,craftReady:craft.ready,fieldMasonry:masonry.map,masonryReady:masonry.ready,
      fieldCloth:heraldry.map,clothReady:heraldry.ready});
    s.vertexShader='attribute vec3 finishUV; varying vec3 finishCoord;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nfinishCoord=finishUV;');
    if(field){
      s.uniforms.fieldPlants={value:flora};
      s.vertexShader='attribute float regionCell;\n'+s.vertexShader.replace('finishCoord=finishUV;',`
        finishCoord=finishUV;
        if(finishUV.z>21.5){
          float cell=finishUV.z>22.5?7.:max(0.,regionCell);
          float row=floor(cell/3.);
          float base=row<.5?.69:row<1.5?.37:.034;
          finishCoord.xy=vec2(mod(cell,3.)/3.+.004,base)+finishUV.xy*vec2(.324,.308);
        }else if(finishUV.z>20.5){
          finishCoord.z=regionCell<0.?2.:12.+regionCell;
        }`);
    }
    // The hand-painted cloth rows have slightly different heights.
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
      if(finishCoord.z==10.)finishCoord.xy=position.xz/5.;
      if(finishCoord.z>11.5&&finishCoord.z<20.5){
        float cell=finishCoord.z-12.;
        float row=floor(cell/3.);
        vec2 span=row<.5?vec2(.692,.302):row<1.5?vec2(.366,.312):vec2(.008,.345);
        finishCoord.xy=vec2(mod(cell,3.)/3.+.006,span.x)+finishCoord.xy*vec2(.321,span.y);
      }
      #include <project_vertex>`);
    s.fragmentShader=`
      varying vec3 finishCoord;
      uniform sampler2D fieldStone,fieldTimber,fieldCanvas,fieldCraft;
      uniform float stoneReady,timberReady,canvasReady,craftReady;
      uniform sampler2D fieldMasonry,fieldCloth;
      uniform float masonryReady,clothReady;
      ${field?'uniform sampler2D fieldPlants;':''}
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 paintUV=finishCoord.xy;
      float finishId=finishCoord.z;
      ${field?`if(finishId>21.5){
        vec4 plant=texture2D(fieldPlants,paintUV);
        if(plant.a<.42)discard;
        diffuseColor.rgb=plant.rgb;
      }else`:''}
      if(finishId>11.5){
        vec3 dye=texture2D(fieldCloth,paintUV).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,dye,clothReady);
      }else if(finishId>7.5){
        if(abs(finishId-10.)<.5)paintUV=.012+.476*abs(fract(paintUV*.5)*2.-1.);
        vec3 tile=texture2D(fieldMasonry,paintUV).rgb;
        float mid=finishId<8.5?.78:finishId<9.5?.71:finishId<10.5?.53:.56;
        float relief=clamp(1.+(tile.g-mid)*3.05,.32,1.72);
        diffuseColor.rgb*=mix(1.,relief,masonryReady);
      }else if(finishId>3.5){
        vec3 patina=texture2D(fieldCraft,paintUV).rgb;
        vec3 baseTone=finishId<4.5?vec3(.87,.74,.54):finishId<5.5?vec3(.69,.45,.19):
                      finishId<6.5?vec3(.5,.26,.13):vec3(.33,.35,.38);
        vec3 wear=patina/baseTone;
        diffuseColor.rgb*=mix(vec3(1.),clamp(wear*wear,.24,2.25),craftReady);
      }else if(finishId>2.5){
        vec3 cloth=texture2D(fieldCanvas,paintUV).rgb;
        diffuseColor.rgb*=mix(vec3(1.),clamp(cloth*vec3(1.6,4.4,7.),.28,2.6),canvasReady);
      }else if(finishId>1.5){
        vec3 wood=texture2D(fieldTimber,paintUV).rgb;
        diffuseColor.rgb*=mix(vec3(1.),clamp(wood*wood*vec3(3.3,12.,35.),.26,2.45),timberReady);
      }else if(finishId>.5){
        vec3 stone=texture2D(fieldStone,paintUV).rgb;
        diffuseColor.rgb*=mix(vec3(1.),clamp(stone*stone*4.5,.3,2.5),stoneReady);
      }`);
  };
  return mat;
}

function weeds(sway,feet,focusXZ,fine,regional=false){
  // Crossed fans lean away from a common root. Offset the root to account
  // for the transparent margin beneath each painted clump.
  const positions=[],uv=[],indices=[];
  const fans=fine?3:2;
  for(let i=0;i<fans;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a);
    const j=i*4;
    indices.push(j,j+1,j+2,j+2,j+3,j);
    for(const [u,t] of [[0,0],[1,0],[1,1],[0,1]]){
      // The blade tips occupy only the middle half of the grass map.
      const v=fine?.24+t*.48:t;
      const x=(u-.5)*(fine?1.93:regional?1.12:1.45);
      const y=(v-(fine?.20:regional?.025:.14))*(fine?1.13:1.14-.12*i);
      const z=y*.24*(i===1?-1:1)+(fine?.34*i:0);
      positions.push(x*c-z*s,y,x*s+z*c);
      uv.push(i===1?1-u:u,v);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const normals=new T.Float32BufferAttribute(new Float32Array(positions.length),3);
  for(let i=0;i<normals.count;i++)normals.setY(i,1);
  geo.setAttribute('normal',normals);
  // As with the existing grass blades, keep the depth contour on the
  // ground. A cutout in the depth pass inks every individual stalk.
  const mat=sway(new T.MeshLambertMaterial({map:regional?flora:fine?grass:leaves,side:T.DoubleSide,
    transparent:true,alphaTest:.18,depthWrite:false,forceSinglePass:true}),'.095',s=>{
    if(regional)s.vertexShader='attribute vec4 plantRect;\n'+s.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\n vMapUv=plantRect.xy+vMapUv*plantRect.zw;');
    // Feather both the cut sides and the soil contact. A hard clipped
    // baseline reads as a dark line from the low gameplay camera.
    if(fine)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 edge=min(vMapUv,1.-vMapUv);
      diffuseColor.a*=.97*smoothstep(.01,.17,edge.x)*smoothstep(.245,.42,vMapUv.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35)*diffuse,.14);`);
    s.uniforms.uFeet=feet;
    s.uniforms.focusXZ=focusXZ;
    s.vertexShader='uniform vec2 focusXZ; uniform vec3 uFeet[4];\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec3 root=(modelMatrix*ip).xyz;
      float nearFoot=1.;
      for(int i=0;i<4;i++){
        vec3 q=root-uFeet[i];nearFoot=min(nearFoot,dot(q,q));
      }
      transformed.y*=1.-.75*exp(-nearFoot*4.);
      transformed*=1.-smoothstep(16.,26.,distance(root.xz,focusXZ));
      #include <project_vertex>`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  });
  if(fine)mat.alphaTest=.05;
  mat.customProgramCacheKey=()=>regional?'field-flora':fine?'field-grass':'field-weeds';
  return {geometry:geo,material:mat};
}
// Painted grass carries the continuous layer into the distance. Derivatives
// choose the mip level. Warp the sample with the existing ground pigment.
function meadow(s,density){
  Object.assign(s.uniforms,{swardMap:turf.map,swardReady:turf.ready,swardDensity:density});
  s.fragmentShader='uniform sampler2D swardMap; uniform float swardReady,swardDensity;\n'+s.fragmentShader.replace(
    'float imprint=',`
      float growth=verge*(1.-exposure)*swardReady*swardDensity;
      vec2 meadowUV=vWp.xz*.218+.086*vec2(patchTone,g1);
      float blades=clamp((texture2D(swardMap,meadowUV).g-.53)*3.8,-.56,.63);
      diffuseColor.rgb*=1.+growth*(blades+vec3(.05,.075,-.04)+.23*(patchTone-.5));
      float imprint=`);
}
// The original crown stays in place while the cutout is being decoded.
// All streamed copies share this texture and the regional color multiplier.
function crown(texture){
  const painted={value:0};
  loader.load('art/field-leaves.webp?v=771243b4adf9',map=>{
    texture.image=map.image;
    texture.needsUpdate=true;
    painted.value=1;
  });
  return s=>{
    s.uniforms.paintedCrown=painted;
    s.fragmentShader='uniform float paintedCrown;\n'+s.fragmentShader.replace(
      '#include <map_fragment>',`#include <map_fragment>
      diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.39,.55),paintedCrown);`);
  };
}

function trunk(mat){
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{oakBark:bark.map,rootGrain:roots.map,barkReady:bark.ready,rootReady:roots.ready,
      boughMap:sprays.map,boughReady:sprays.ready});
    s.vertexShader='attribute vec3 barkCoord; varying vec3 oakUV;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\noakUV=barkCoord;');
    s.fragmentShader=`
      varying vec3 oakUV;
      uniform sampler2D oakBark,rootGrain,boughMap;
      uniform float barkReady,rootReady,boughReady;
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(oakUV.z>-.5){
        bool root=oakUV.z>.5;
        vec3 patina=root?texture2D(rootGrain,oakUV.xy).rgb:texture2D(oakBark,oakUV.xy).rgb;
        vec3 tone=patina*(root?vec3(1.65,2.48,3.55):vec3(2.23,2.56,2.95));
        diffuseColor.rgb*=mix(vec3(1.),clamp(tone*tone,.19,2.55),root?rootReady:barkReady);
      }else if(oakUV.z< -1.5){
        vec4 leaf=texture2D(boughMap,oakUV.xy);
        if(oakUV.z< -2.5){
          float lightness=clamp(.41+2.8*leaf.g,.42,1.72);
          diffuseColor.rgb*=mix(1.,lightness,leaf.a*boughReady);
        }else{
          if(leaf.a*boughReady<.39)discard;
          diffuseColor.rgb*=leaf.rgb*1.35;
        }
      }`);
  };
  return mat;
}

function road(s){
  s.uniforms.clayMap=clay.map;
  s.uniforms.clayReady=clay.ready;
  // Both projections repeat over the 30 m travelling scene. In the atlas
  // vWp is continuous across every tile and independent of the nearest site.
  s.fragmentShader='uniform sampler2D clayMap; uniform float clayReady;\n'+s.fragmentShader.replace(
    'float damp=',`
      vec2 track=vWp.xz/30.;
      vec3 clay=texture2D(clayMap,track*8.+.055*g1).rgb;
      vec3 grit=texture2D(clayMap,mat2(10.,-8.,8.,10.)*track+.19).rgb;
      vec3 pigment=mix(clay,grit,.35)*vec3(1.46,2.25,3.38);
      diffuseColor.rgb*=mix(vec3(1.),clamp(pigment*pigment*pigment,.42,1.82),clayReady*(1.-verge));
      float damp=`);
}
// Project each part before batching so patterns move with the joint.
// Enemies already expose local positions, emission and metal masks.
const pelts=pigment('art/field-fauna.webp?v=1146f17efb19');
const enemies={wolf:7,spider:8,boar:2,bear:2,raptor:5,dragon:5};
function wildlife(mat,kind){
  const enemy=kind!==undefined,cell=enemies[kind];
  if(enemy&&!Number.isInteger(cell))return mat;
  const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-fauna-'+enemy;
  mat.onBeforeCompile=(s,r)=>{
    original.call(mat,s,r);
    Object.assign(s.uniforms,{peltMap:pelts.map,peltReady:pelts.ready});
    if(enemy)s.uniforms.speciesCell={value:cell};
    else s.vertexShader='attribute vec3 finishUV; varying vec3 coatUV;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncoatUV=finishUV;');
    s.fragmentShader=(enemy?'uniform float speciesCell;':'varying vec3 coatUV;')+
      'uniform sampler2D peltMap; uniform float peltReady;\n'+s.fragmentShader.replace(
      '#include <alphatest_fragment>',`
      {
        ${enemy?`
          float tile=speciesCell;
          vec2 st=1.-abs(mod(vec2(vO.z+.53*vO.x,vO.y)*.89+.5,2.)-1.);
          float gain=(1.-coatData.x)*(1.-step(.001,vG));
        `:`
          float tile=max(0.,coatUV.z-24.);
          vec2 st=clamp(coatUV.xy,0.,1.);
          float gain=step(23.5,coatUV.z);
        `}
        vec2 origin=vec2(mod(tile,3.),2.-floor(tile/3.));
        vec3 dye=texture2D(peltMap,(origin+.025+.95*st)/3.).rgb;
        vec3 base=diffuseColor.rgb;
        vec3 painted=base*clamp(dye*dye*4.,.26,2.6);
        ${enemy?'painted=mix(base,painted,tile==2.? .47 : .72);':'painted=mix(painted,dye*dye,tile==3.? .94 : .48);'}
        ${enemy?'':'if(tile==4. || tile==1.)painted=mix(dye*dye,base,.29);'}
        diffuseColor.rgb=mix(base,painted,gain*peltReady);
      }
      #include <alphatest_fragment>`);
  };
  return mat;
}

// Shared by the equipment shader and companion skins. Mirror within each
// cell, leaving a margin for filtered samples at the fold.
const forge=pigment('art/field-forge.webp?v=6f2cfab25a8b');
const atlasGLSL=`
  uniform sampler2D forgeMap;
  uniform float forgeReady;
  vec3 swatch(float tile,vec2 uv){
    vec2 origin=vec2(mod(tile,3.),2.-floor(tile/3.));
    vec2 folded=1.-abs(mod(uv,2.)-1.);
    return texture2D(forgeMap,(origin+.025+.95*folded)/3.).rgb;
  }
`;
function equipment(s){
  Object.assign(s.uniforms,{forgeMap:forge.map,forgeReady:forge.ready});
  Object.assign(s.uniforms,{shaftWood:timber.map,woodReady:timber.ready});
  s.fragmentShader='uniform sampler2D shaftWood; uniform float woodReady;\n'+atlasGLSL+s.fragmentShader;
}

const companions={cat:0,felhound:1,demon:2,ghost:3,imp:4,wolf:7,bear:2};
function companion(mat,kind){
  const cell=companions[kind],fur=kind==='wolf'||kind==='bear';
  if(!Number.isInteger(cell))return;
  const sheet=fur?pelts:forge;
  const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-companion';
  mat.onBeforeCompile=(s,r)=>{
    original.call(mat,s,r);
    Object.assign(s.uniforms,{forgeMap:sheet.map,forgeReady:sheet.ready,
      coatCell:{value:cell},softFur:{value:fur||kind==='cat'?1:0}});
    s.vertexShader='attribute vec2 coatRest; varying vec2 animalUV;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nanimalUV=coatRest;');
    s.fragmentShader=atlasGLSL+'varying vec2 animalUV; uniform float coatCell,softFur;\n'+s.fragmentShader
      .replace('#include <alphatest_fragment>',`
        vec2 rest=softFur>.5?animalUV-vec2(0.,.53):vec2(vO.z+.67*vO.x,vO.y+.18*vO.x);
        vec3 pattern=swatch(coatCell,rest*mix(1.36,.86,softFur)+.5);
        float mask=forgeReady*(1.-coatData.x)*(1.-step(.001,vG));
        // Let the original coat show through on dark paws and pale muzzles.
        if(softFur>.5){
          float lightness=dot(diffuseColor.rgb,vec3(.33));
          mask*=smoothstep(.009,.05,lightness)*(1.-smoothstep(.42,.77,lightness));
          if(coatCell!=0.)mask*=.74;
        }
        float detail=dot(pattern,vec3(.35,.5,.15));
        vec3 stained=diffuseColor.rgb*clamp(detail*detail*4.2,.2,2.35);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(stained,pattern*pattern,.26),mask);
        #include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>',`
        // Backlit fibre sheen, pulsing seams in volcanic hides and
        // travelling light inside the voidguard's painted wisps.
        vec3 accent=vec3(.34,.24,.15)*smoothstep(.03,.82,fr)*(.26+detail);
        if(softFur<.5){
          float wave=.67+.33*sin(uT*2.7+rest.y*9.+pattern.r*3.);
          if(coatCell==3.)accent=pattern*pattern*(.53+wave*1.6);
          else if(coatCell==2.)accent=vec3(.64,.055,.18)*pattern.r*(fr+.12);
          else accent=vec3(1.55,.33,.04)*smoothstep(.32,.76,pattern.g)*wave;
        }
        outgoingLight+=mask*accent;
        #include <opaque_fragment>`);
  };
}
G.fieldPaint={equipment,companion,wildlife,rockShader,rockMaterial,cavern,appendUV,props,weeds,trunk,crown,road,meadow};
}
