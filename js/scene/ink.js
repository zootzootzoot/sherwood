// Ink and contact shadows from the same depth buffer. Compare opposing
// samples so that a tilted flat surface receives no self-shadow.
(() => {
  const T=THREE;
  const relief=(rings=3)=>`
    uniform sampler2D reliefDepth;
    uniform vec2 reliefPx, clipRange;
    uniform float strokeWidth, inkWeight, occlusion;
    float distanceAt(vec2 uv){
      float z=texture2D(reliefDepth,uv).x;
      return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
    }
    vec3 relief(vec3 color,vec2 uv){
      float d=distanceAt(uv);
      if(d>8.5||inkWeight+occlusion<.001)return color;
      float edge=0.,contact=0.,weight=0.;
      vec2 stepUV=reliefPx*strokeWidth;
      for(int j=0;j<4;j++){
        vec2 axis=j==0?vec2(1.,0.):j==1?vec2(0.,1.):j==2?vec2(.707,.707):vec2(-.707,.707);
        vec2 dp=axis*stepUV;
        float a=distanceAt(uv+dp)/d-1.,b=distanceAt(uv-dp)/d-1.;
        // The dark side of a break owns the line. Avoid outlining pores.
        float delta=max(max(-a,-b),max(a,b)*.46);
        // Full-width ink at the silhouette, quieter marks between locks and folds.
        float contour=smoothstep(.24,.65,delta);
        float crease=smoothstep(.013,.072,delta);
        edge=max(edge,max(contour,crease*.72));
        for(int i=0;i<${rings};i++){
          float k=i==0?${rings===1?3.3:2.1}:i==1?5.3:11.;
          float scale=k*reliefPx.y*strokeWidth;
          vec2 q=vec2(d-distanceAt(uv+dp*k),d-distanceAt(uv-dp*k))/d;
          vec2 vis=1.-smoothstep(vec2(.038),vec2(.115),abs(q));
          float block=dot(clamp(q/(scale*1.38),-1.,1.),vis);
          contact+=max(0.,block-.086);
          weight+=1.;
        }
      }
      float occ=clamp(1.81*contact/weight,0.,.88);
      vec3 shadow=color*mix(vec3(1.),vec3(.15,.11,.22),occlusion*occ);
      float line=edge*inkWeight;
      return mix(shadow,vec3(.004,.0015,.012)+shadow*.014,line);
    }
  `;
  // Work in linear light. Ease the saturation near black, where the
  // smallest channel otherwise clips to zero across the entire shadow.
  const pigment=`
    vec3 pigment(vec3 x,float weight){
      float y=dot(x,vec3(.24,.65,.11));
      float room=y/max(.001,y-min(x.r,min(x.g,x.b)));
      vec3 hue=(x-y)*min(1.+weight,max(1.,room*.94));
      vec3 col=y+hue;
      col*=mix(vec3(.89,.75,1.32),vec3(1.09,1.035,.91),smoothstep(.028,.42,y));
      return max(vec3(0.),col);
    }
  `;
  function setup(target){
    const depth=new T.DepthTexture(target.width,target.height,T.UnsignedIntType);
    target.depthTexture=depth;
    const u={reliefDepth:{value:depth},reliefPx:{value:new T.Vector2()},clipRange:{value:new T.Vector2()},
      strokeWidth:{value:1},inkWeight:{value:.91},occlusion:{value:1}};
    return {u,update(camera,ratio=1){
      u.clipRange.value.set(camera.near,camera.far);
      u.reliefPx.value.set(1/target.width,1/target.height);
      u.strokeWidth.value=ratio;
    }};
  }
  function studio(renderer){
    const target=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType});
    const {u,update}=setup(target), screen=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const m=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...u,source:{value:target.texture}},
      vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 at;uniform sampler2D source;${relief()}${pigment}
        void main(){
          vec3 base=texture2D(source,at).rgb;
          vec3 col=relief(pigment(base,.34),at);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`});
    screen.add(new T.Mesh(new T.PlaneGeometry(2,2),m));
    return {u,render(scene,camera){
      const {width,height}=renderer.domElement;
      target.setSize(width,height);
      update(camera,Math.max(1.1,Math.min(2.5,height/415)));
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.setRenderTarget(null);renderer.render(screen,ortho);
    }};
  }
  // World-space contact, projected each frame so it follows camera kick.
  // One dominant accent at a time. A flurry cannot restart a critical hit.
  function accent(){
    const pos=new T.Vector3(), clip=new T.Vector3();
    const point={value:new T.Vector2()}, beat={value:new T.Vector4(-1,0,0,0)};
    const calm=matchMedia('(prefers-reduced-motion:reduce)');
    let age=1, strength=0;
    return {
      uniforms:{point,beat},
      start(p,heavy,magic=false,incoming=false,tilt=.58){
        if(calm.matches || window.WI?.stage?.calm || age<.115 || (strength && age<.26 && !heavy))return;
        pos.copy(p);age=0;strength=heavy?1:0;
        beat.value.set(0,strength,magic?2:incoming?1:0,tilt);
      },
      clear(){age=1;beat.value.x=-1;},
      update(dt,cam){
        if(age>=1)return;
        clip.copy(pos).project(cam);
        if(calm.matches || window.WI?.stage?.calm || age>.31 || clip.z>1 || clip.z< -1){this.clear();return;}
        point.value.set(clip.x*.5+.5,clip.y*.5+.5);
        beat.value.x=age;
        age+=dt;
      }
    };
  }
  const strike=`
    uniform vec2 point;
    uniform vec4 beat;
    vec3 strike(vec3 col,vec2 v,float aspect){
      if(beat.x<0.)return col;
      float heavy=beat.y,age=beat.x,spell=step(1.5,beat.z);
      vec2 p=(v-point)*vec2(aspect,1.);
      float radius=length(p);
      float punch=heavy*(1.-smoothstep(.036,.18,age));
      float angle=atan(p.y,p.x+.000001);
      // Tapering brush marks converge on the blow. No full-screen flash.
      if(punch>0.){
        float ray=angle*15.279;
        float seed=fract(sin(floor(ray)*47.17)*452.45);
        float mask=smoothstep(.21+.35*seed,.73,radius);
        float brush=1.-smoothstep(.008,.038+mask*.18,abs(fract(ray)-.5));
        col=mix(col,col*vec3(.48,.36,.78),punch*smoothstep(.12,.57,radius));
        col=mix(col,vec3(.012,.003,.033),mask*brush*punch*.94);
      }
      float life=age/mix(.19,.31,heavy);
      if(life>=1. || radius>.55)return col;
      vec3 ink=vec3(.009,.002,.027),cream=vec3(1.,.985,.7);
      vec3 hot=mix(vec3(1.,.61,.015),vec3(.14,1.,1.),spell);
      vec3 red=mix(vec3(1.,.043,.005),vec3(.27,.041,1.),spell);
      if(beat.z==1.)hot=vec3(1.,.17,.07);
      float sweep=beat.w,cs=cos(sweep),sn=sin(sweep);
      vec2 q=mat2(cs,sn,-sn,cs)*p;
      float scale=mix(.54,.84,heavy)*min(1.,aspect*1.46);
      q/=scale;
      float fade=1.-smoothstep(.44,1.,life);
      // Strike, compress to a narrow two-tone print, then spring open.
      // Keep the bright area on the blade. The surroundings stay readable.
      float snap=heavy*smoothstep(.009,.029,age)*(1.-smoothstep(.052,.073,age));
      if(snap>0.){
        vec3 violet=vec3(.29,.022,.92), mint=vec3(.43,1.,.43);
        vec3 dark=vec3(.018,.003,.067);
        float travel=clamp((age-.015)/.06,0.,1.);
        // Offset the second cut from the first, with a chipped leading edge.
        vec2 blade=mat2(.8,-.6,.6,.8)*q;
        blade/=mix(.72,1.,smoothstep(.5,1.25,aspect));
        float along=blade.x+.08-.16*travel;
        float across=blade.y+.17*along*along;
        float grain=fract(sin(floor(across*197.)*23.9)*847.3);
        float worn=abs(along)+abs(across)*1.64+grain*.076;
        float field=(1.-smoothstep(.39,.53,worn))*snap;
        float luma=dot(col,vec3(.25,.6,.15));
        float screen=sin((q.x+q.y)*342.)*sin((q.x-q.y)*342.);
        vec3 print=mix(dark,violet,.8*smoothstep(.092,.145,luma+.031*screen));
        print=mix(print,vec3(.74,.54,1.),smoothstep(.35,.42,luma));
        col=mix(col,print,field*.94);
        if(spell>.5){
          // Four needles close on the caster's ring, then scatter.
          vec2 axis=abs(blade);
          float spoke=max(axis.x,axis.y);
          float gap=.044+.046*abs(2.*travel-1.);
          float tip=max(0.,1.-abs(spoke-gap-.047)/.24);
          float edge=min(axis.x,axis.y);
          if(spoke>gap && edge<.052*tip)
            col=mix(col,edge<.015*tip?mint:ink,snap);
          if(abs(length(blade)-gap-.108)<.007 && edge>.03)col=mix(col,mint,snap);
        }else{
          float tip=max(0.,1.-abs(along)*2.22);
          float split=abs(across+.011*tip);
          if(split<.039*tip)col=mix(col,split<.01*tip?mint:violet,snap);
          if(abs(across-.047*tip)<.004*tip)col=mix(col,mint,snap);
        }
        // Pull the old arc taut so the release has space to expand into.
        hot=mix(hot,mint,snap);
        red=mix(red,violet,snap);
        cream=mix(cream,vec3(.89,1.,.91),snap);
      }
      // A hooked edge, two dry strokes and an exposed ivory cutting edge.
      if(spell<.5){
        float h=q.y+.92*q.x*q.x+.052*life;
        float tip=1.-pow(abs((q.x+.055-life*.15)/.355),2.);
        float width=.035*tip*(1.-.71*snap)*(1.-smoothstep(.23,.67,life));
        if(width>0.){
          float band=h/width;
          if(abs(band)<1.19)col=mix(col,ink,fade);
          if(band>-.88&&band<.89)col=mix(col,band<-.26?red:band<.04?hot:cream,fade);
          if(abs(h-.057*tip)<width*.09 || abs(h+.076*tip)<width*.13)col=mix(col,ink,fade);
        }
      }
      float r=radius/scale;
      float a=angle+sweep;
      float turn=a*2.22817;
      float k=fract(sin(floor(turn)*14.2+8.1)*851.78);
      float tooth=abs(fract(turn)-.5)*2.;
      float spine=pow(1.-tooth,3.)*(.037+.138*k);
      float spread=(.7+smoothstep(0.,.24,life)*.45)*(1.-.42*snap);
      float shape=(.053+spine*(.56+.58*abs(cos(a))))*spread*fade;
      float gap=smoothstep(.31,.92,life)*.198;
      if(r<shape+.008 && (gap<.003 || r>gap)){
        float edge=(r-gap)/max(.001,shape-gap);
        col=mix(col,edge>1.?ink:edge>.73?red:edge>.43?hot:cream,fade);
      }
      float chip=r-(.09+life*(.15+.19*k));
      if(abs(chip)<.049 && tooth<.092*(1.-abs(chip)/.049))
        col=mix(col,k>.55?hot:red,fade);
      if(spell>.5&&abs(r-.05-life*.29)<.006*fade)col=mix(col,hot,fade);
      return col;
    }
  `;
  window.Ink={accent,strike,setup,studio,relief,pigment};
})();
