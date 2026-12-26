// BREAKWATER | metres, Y up, north = -Z. Batch static props by geometry and material.
class Field {
 constructor(canvas){const T=THREE;this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.r.autoClear=false;this.r.toneMapping=T.ACESFilmicToneMapping;this.r.toneMappingExposure=1.22;this.cam=new T.PerspectiveCamera(70,1,.045,300);this.eye=new T.PerspectiveCamera(55,1,.012,9);this.box=new T.BoxGeometry();this.cyl=new T.CylinderGeometry(.5,.5,1,16);this.ball=new T.SphereGeometry(.5,12,8);this.rock=new T.DodecahedronGeometry(.56);this.cone=new T.ConeGeometry(.5,1,8);this.plane=new T.PlaneGeometry();this.cache=new Map();this.batch=new Map();this.owned=[];this.parts=new Map();this.gunParts=[];this.fx=[];this.aim=0;this.quality=1;this.benchCam=new T.OrthographicCamera(-1,1,1,-1,.01,12);this.resize();this.onResize=()=>this.resize();addEventListener('resize',this.onResize);this.arms=new T.Scene();let key=new T.DirectionalLight(0xffdfa9,3.9),rim=new T.DirectionalLight(0x81dcff,4.5);key.position.set(-2,4,2);rim.position.set(4,1,-3);this.fireLight=new T.PointLight(0xff9944,0,1.5);this.fireLight.position.set(.09,-.08,-.92);this.arms.add(new T.HemisphereLight(0xdbeeff,0x5b493c,1.83),key,rim,this.fireLight)}
 resize(){let w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);this.r.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(this.quality*1800000/(w*h)),1.65));this.r.setSize(w,h,false);for(let c of [this.cam,this.eye]){c.aspect=w/h;c.updateProjectionMatrix()}}
 mat(color,k='base'){if(color?.isMaterial)return color;let id=color+k;if(!this.cache.has(id))this.cache.set(id,k==='lit'?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:k==='gun'?.48:.82,metalness:k==='gun'?.42:.1}));return this.cache.get(id)}
 obj(parent,x,y,z,w,h,d,color,geo=this.box,rx=0,ry=0,rz=0){const T=THREE,m=this.mat(color),o=parent?new T.Mesh(geo,m):new T.Object3D();o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(w,h,d);if(parent)parent.add(o);else{o.updateMatrix();let k=geo.uuid+m.uuid;if(!this.batch.has(k))this.batch.set(k,{geo,m,list:[]});this.batch.get(k).list.push(o.matrix)}return o}
 flush(){for(let {geo,m,list} of this.batch.values()){let a=new THREE.InstancedMesh(geo,m,list.length);list.forEach((v,i)=>a.setMatrixAt(i,v));a.receiveShadow=true;a.castShadow=!m.isMeshBasicMaterial;this.scene.add(a);this.owned.push(a)}this.batch.clear()}
 tex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(4,this.r.capabilities.getMaxAnisotropy());this.owned.push(t);return t}
 lamp(x,y,z,color,size){let m=this.glows[color];if(!m){m=this.glows[color]=new THREE.SpriteMaterial({map:this.glow,color,transparent:true,opacity:.72,depthWrite:false,blending:THREE.AdditiveBlending});this.owned.push(m)}let s=new THREE.Sprite(m);s.scale.set(size,size,1);s.position.set(x,y,z);this.scene.add(s)}
 // A new raid may reuse the map (and network snapshots need not retain object identity).
 resetRaid(){
  for(const f of this.fx)f.o.removeFromParent();
  for(const g of [...(this.actors||[]),...(this.cases||[])])g.removeFromParent();
  this.fx.length=0;this.actors=[];this.cases=[];this.aim=0;this.nearWall=0;
  this.fireLight.intensity=0;if(this.flame)this.flame.visible=false;
 }
 releaseMap(){
  this.scene?.clear();this.batch.clear();
  for(const a of this.owned)a.dispose();
  this.owned.length=0;this.glows={};
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;removeEventListener('resize',this.onResize);
  this.resetRaid();this.releaseMap();this.arms.clear();
  for(const a of [this.box,this.cyl,this.ball,this.rock,this.cone,this.plane,...this.cache.values()])a.dispose();
  this.cache.clear();for(const a of [...this.parts.values(),...this.gunParts])a.dispose();
  this.parts.clear();this.gunParts.length=0;this.r.dispose();
 }
 // One draw for the rigid, opaque parts of each articulated piece. Share character meshes
 // between all copies of the same type; the weapon owns only its current two meshes.
 pack(group,key=null){
  const T=THREE,items=group.children.filter(m=>m.isMesh&&m.material.isMeshStandardMaterial&&!m.material.map);
  let geo=this.parts.get(key);
  if(!geo){
   const pos=[],normal=[],colors=[],indices=[],v=new T.Vector3(),n=new T.Matrix3();
   for(const m of items){
    const {position:p,normal:q}=m.geometry.attributes,c=m.material.color,base=pos.length/3;
    m.updateMatrix();n.getNormalMatrix(m.matrix);
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(m.matrix).toArray(pos,pos.length);
     v.fromBufferAttribute(q,i).applyNormalMatrix(n).toArray(normal,normal.length);
     colors.push(c.r,c.g,c.b);
    }
    const ix=m.geometry.index;for(let j=0;j<(ix?ix.count:p.count);j++)indices.push(base+(ix?ix.getX(j):j));
   }
   geo=new T.BufferGeometry();geo.setIndex(indices);
   for(const [name,data] of [['position',pos],['normal',normal],['color',colors]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
   if(key)this.parts.set(key,geo);else this.gunParts.push(geo);
  }
  const surface=key?'actor':group===this.model?'metal':'cloth';
  if(!this.cache.has(surface))this.cache.set(surface,new T.MeshStandardMaterial({vertexColors:true,roughness:surface==='metal'?.46:.84,metalness:surface==='metal'?.33:.035}));
  group.remove(...items);group.add(new T.Mesh(geo,this.cache.get(surface)));
 }
 // Bake joints, paint loss, drip marks and edge highlights once; these maps are shared
 // across all static instances, not redrawn when a raid restarts on the same site.
 finish(kind,random){
  return this.tex(1024,512,c=>{
   const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
   fill(0,0,1024,512,'#e4e1da');
   if(kind==='sheet'||kind==='cargo'){
    const pitch=kind==='cargo'?32:16;
    for(let x=0;x<1024;x+=pitch){
     fill(x,0,pitch*.45,512,'#afb4b4');fill(x,0,2,512,'#868f90');fill(x+pitch*.45,0,2,512,'#fff');
    }
    for(let y of [14,490]){fill(0,y,1024,8,'#495363');fill(0,y-1,1024,2,'#fff')}
    if(kind==='cargo'){
     fill(51,88,312,119,'#10192340');c.font='900 92px sans-serif';c.fillStyle='#fff';c.fillText('B / W',76,182);
     c.font='bold 29px monospace';c.fillText('FREIGHT    //   07',58,254);
    }
   }else if(kind==='wood'){
    for(let y=0;y<512;y+=85){fill(0,y,1024,4,'#444');fill(0,y+4,1024,3,'#fff')}
    for(let i=0;i<3200;i++)fill(random()*1024,random()*512,random()*154,random()*4,'#25110825');
   }else{
    for(let x=70;x<1024;x+=220)for(let y of [66,424]){fill(x,y,17,19,'#fff');fill(x,y,17,15,'#5e5c58')}
    for(let i=0;i<19;i++){
     c.strokeStyle='#201b1a52';c.lineWidth=1+random()*2;c.beginPath();let x=random()*1024,y=i%2?0:512;c.moveTo(x,y);
     for(let j=0;j<9;j++){x+=random()*24-12;y+=(i%2?1:-1)*random()*23;c.lineTo(x,y)}c.stroke();
    }
   }
   const wash=c.createLinearGradient(0,0,0,512);wash.addColorStop(0,'#2e231d69');wash.addColorStop(.12,'#0000');wash.addColorStop(.67,'#0000');wash.addColorStop(1,'#14120ed9');fill(0,0,1024,512,wash);
   for(let i=0;i<510;i++){
    let x=random()*1024,y=random()*60,h=20+random()**3*255;
    fill(x,y,random()*8,h,'#50290b11');fill(x+1,y,1,h*.77,'#40200c23');
   }
   for(let i=0;i<11500;i++){
    const x=random()*1024,y=i<3300?(i%2?0:512)+(i%2?1:-1)*random()**4*65:random()*512;
    fill(x,y,1+random()**5*13,1+random()*3,random()>.47?'#fff7dc75':i<3300?'#46231798':'#211a1638');
   }
  });
 }
 siteDetails(id,blocks){
  const T=THREE,rnd=BW.rng(5441+id),side=(...a)=>this.obj(null,...a);
  const maps={},surfaces=new Map();
  const surface=(kind,color)=>{
   const key=kind+color;if(surfaces.has(key))return surfaces.get(key);
   const map=maps[kind]??=this.finish(kind,rnd);
   const m=new T.MeshStandardMaterial({map,color,roughness:kind==='cargo'?.54:.87,metalness:kind==='cargo'?.17:.035});
   this.owned.push(m);surfaces.set(key,m);return m;
  };
  const label=(title,code,accent)=>{
   const map=this.tex(512,128,c=>{
    c.fillStyle='#172226';c.fillRect(0,0,512,128);c.fillStyle=accent;c.fillRect(5,5,95,118);
    c.fillStyle='#111b21';c.font='bold 86px sans-serif';c.fillText('!',38,93);
    c.fillStyle='#f7f2d8';c.font='900 47px sans-serif';c.fillText(title,117,58,380);
    c.fillStyle=accent;c.font='bold 27px monospace';c.fillText(code,120,102,366);
    for(let i=0;i<570;i++){c.fillStyle=i%2?'#0a11169b':'#ffffff33';c.fillRect(rnd()*512,rnd()*128,rnd()*13,1+rnd()*2)}
   });
   const m=new T.MeshBasicMaterial({map});this.owned.push(m);return m;
  };
  const danger=label(['PIER 13','SALT MINE','ARRAY 03','SECTOR 04','TANK FARM'][id],'KEEP CLEAR   /   0'+(id+1),'#ffb748');
  const serial=label('BWX  307182','22G1    //    30 480 KG','#dcdcc0');
  const color=['#eeb75b','#d58952','#67badd','#a8d558','#fe6d44'][id];
  const zone=label('0'+(id+1)+'   '+BW.maps[id][1],'AUTHORIZED  ACCESS',color);
  // Place decals on outward-facing planes; neither the stripes nor letters extend
  // beyond short containers. World coordinates always come from BW.layout.
  for(const {x,z,w,d,h,t} of blocks){
   for(let f of [-1,1]){
    const yaw=f===1?0:Math.PI;
    if(t==='low'){
     side(x,h*.335,z+f*(d/2+.006),1.06,.265,1,danger,this.plane,0,yaw);
     for(let u of [-1,1]){
      side(x+w*.42*u,h*.3,z+f*(d/2+.009),.36,.115,.018,0x242a2a);
      side(x+w*.42*u,h*.88,z+f*(d/2+.01),.19,.067,.022,this.mat(0xffd378,'lit'));
     }
    }else if(t==='cargo'){
     for(let y=0;y<h-.1;y+=2.85){
      side(x+f*(w/2+.062),y+1.66,z-f*d*.26,1.46,.365,1,serial,this.plane,0,f*Math.PI/2);
      side(x,y+1.42,z+f*(d/2+.013),.044,2.65,.03,0x182329);
      for(let u of [-1,1]){
       side(x+u*(w/2-.056),y+1.43,z+f*(d/2+.015),.104,2.72,.077,0x374245);
       for(let l of [.22,2.59])side(x+u*(w/2-.072),y+l,z+f*(d/2+.052),.132,.15,.07,0xb1935e);
       side(x+u*w*.23,y+.89,z+f*(d/2+.096),w*.155,.045,.067,0xc0baa9);
      }
     }
    }else if(t==='hall'){
     side(x+f*(w/2+.18),2.21,z-f*d*.32,2.5,.625,1,zone,this.plane,0,f*Math.PI/2);
     for(let j=-4;j<=4;j+=2)side(x+f*(w/2+.055),.48,z+j,.13,.96,.24,0x9e662c);
     side(x+f*(w/2+.12),h-.26,z,.22,.22,d+.18,0x242f31);
     side(x+f*(w/2+.13),h*.48,z+f*(d/2-.26),.14,h-.35,.14,0x929995,this.cyl);
    }else if(t==='tank'){
     side(x+f*(w/2+.077),h*.47,z,4,1,1,zone,this.plane,0,f*Math.PI/2);
     side(x,h+.9,z+f*(d/2-.23),w-.4,.06,.066,0xd88836);
     side(x+f*(w/2-.23),h+.9,z,.066,.06,d-.4,0xd88836);
     for(let k=-4;k<=4;k+=2){
      side(x+k,h+.45,z+f*(d/2-.23),.055,.9,.055,0x58666a);
      side(x+f*(w/2-.23),h+.45,z+k,.055,.9,.055,0x58666a);
     }
    }else if(t==='box')side(x,h*.43,z+f*(d/2+.009),w*.52,w*.13,1,serial,this.plane,0,yaw);
    else if(t==='wall'&&d>w)side(x+f*(w/2+.016),2,z,3,.75,1,zone,this.plane,0,f*Math.PI/2);
   }
  }
  return surface;
 }
 set(id){
  this.resetRaid();if(this.id===id)return;
  this.releaseMap();this.id=id;let T=THREE,scene=this.scene=new T.Scene(),b=BW.layout(id),rnd=BW.rng(86+id),box=(...a)=>this.obj(null,...a),metal=0x303d42,rail=0x58666a,yellow=0xd88836,sun=BW.maps[id][4],ice=id===2,dark=id===4||!id,sky=BW.maps[id][3];scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,[.021,.015,.019,.024,.026][id]);scene.add(new T.HemisphereLight(ice?0xe7f4ff:dark?0x99ccec:0xfff0e0,dark?0x454756:0x807163,dark?1.38:1.82));let light=new T.DirectionalLight(sun,dark?1.74:2.65);light.position.set(-38,51,-24);light.castShadow=true;Object.assign(light.shadow.camera,{left:-70,right:70,top:72,bottom:-72,near:.1,far:180});light.shadow.mapSize.set(2048,2048);light.shadow.normalBias=.04;light.shadow.bias=-.0002;scene.add(light);this.owned.push(light.shadow);this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFShadowMap;this.r.shadowMap.autoUpdate=false;this.r.shadowMap.needsUpdate=true;
 let skyGeo=new T.SphereGeometry(200,42,24),skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color(['#101f32','#764550','#47749a','#365769','#111321'][id])},horizon:{value:new T.Color(sky)},sun:{value:new T.Color(sun)},intensity:{value:dark?.48:1.2}},vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 ray;uniform vec3 top,horizon,sun;uniform float intensity;float hash(vec2 n){return fract(sin(dot(n,vec2(42.19,75.37)))*4375.123);}float cloud(vec2 x){vec2 i=floor(x),u=fract(x);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);}void main(){vec3 d=normalize(ray);float h=max(d.y,.0);vec2 p=d.xz/(h+.12)*1.6;float a=cloud(p)*.52+cloud(p*2.3)*.26+cloud(p*5.1)*.15+cloud(p*12.)*.07;float q=max(0.,dot(d,normalize(vec3(-.32,.21,-1.))));vec3 c=mix(horizon,top,pow(h,.48));c=mix(c,c*(.24+a*.34)+horizon*.18,smoothstep(.35,.73,a)*smoothstep(.0,.22,h));c+=sun*intensity*(.42*pow(q,19.)+.89*pow(q,166.)+4.*smoothstep(.9991,.9994,q))*(1.-a*.57);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});this.sky=new T.Mesh(skyGeo,skyMat);scene.add(this.sky);this.owned.push(skyGeo,skyMat);
 this.glow=this.tex(96,96,c=>{let g=c.createRadialGradient(48,48,0,48,48,48);['#fff','#ffffff75','#ffffff19','#ffffff00'].forEach((v,i)=>g.addColorStop([0,.13,.46,1][i],v));c.fillStyle=g;c.fillRect(0,0,96,96)});
 let floorTex=this.tex(2048,2048,c=>{c.fillStyle=['#37444a','#96775c','#bbcad3','#535849','#343642'][id];c.fillRect(0,0,2048,2048);c.translate(1024,1024);c.scale(20.48,20.48);for(let i=0;i<17000;i++){let x=rnd()*100-50,z=rnd()*100-50;c.fillStyle=rnd()<.5?'#050a1015':'#fff5de11';c.fillRect(x,z,rnd()**5*1.2+.03,rnd()**5*.42+.016)}for(let i=-50;i<51;i+=5){c.fillStyle='#141d242e';c.fillRect(i,-50,.04,100);c.fillRect(-50,i,100,.04)}c.fillStyle=ice?'#57687d77':'#1621265a';c.fillRect(-4,-50,8,100);for(let side of [-1,1]){c.fillStyle='#e3ae56c0';c.fillRect(3.35*side,-50,.1,100);c.fillStyle='#fff5d499';for(let z=-48;z<50;z+=3){c.fillRect(.14*side,z,.062,1.53);c.fillRect(3.01*side,z,.12,.83)}for(let z=-41;z<43;z+=21){c.fillRect(side*4,z,28*side,.1);for(let x=5;x<34;x+=1.2)c.fillRect(x*side,z+.36,.55,.19)}}for(let o of b){c.shadowColor='#080b10';c.shadowBlur=28;c.fillStyle='#0d111bab';c.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d)}c.shadowBlur=0;for(let i=0;i<9500;i++){c.fillStyle='#151b214d';c.fillRect(rnd()*94-47,rnd()*100-50,rnd()*.26,.065)}for(let z of [42,20,-2,-24,-45]){c.fillStyle='#e8e0b377';c.font='bold 1.2px monospace';c.fillText('N ↑  13',-2.4,z);for(let k=0;k<13;k++){c.fillStyle=k%2?'#15192191':'#ffb649b0';c.fillRect(-3.25+k*.5,z+.4,.48,.24)}}});let rough=this.tex(512,512,c=>{c.fillStyle='#aaa';c.fillRect(0,0,512,512);for(let i=0;i<39000;i++){c.fillStyle='rgba(0,0,0,'+rnd()*.52+')';c.fillRect(rnd()*512,rnd()*512,1+rnd()*18,1+rnd()*3)}});rough.colorSpace=T.NoColorSpace;rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.repeat.set(14,14);let floorMat=new T.MeshStandardMaterial({map:floorTex,roughness:dark?.36:.94,metalness:dark?.31:.03,bumpMap:rough,bumpScale:dark?.14:.36});this.owned.push(floorMat);let floor=this.obj(scene,0,0,0,100,100,1,floorMat,this.plane,-Math.PI/2);floor.receiveShadow=true;
 let signTex=this.tex(512,240,c=>{c.fillStyle='#172527';c.fillRect(0,0,512,240);c.fillStyle='#ebad4a';c.fillRect(0,0,15,240);c.font='900 142px sans-serif';c.fillText('0'+(id+1),38,160);c.font='bold 30px monospace';c.fillStyle='white';c.fillText(BW.maps[id][1]+'  //  RESTRICTED',40,211);for(let i=0;i<13;i++)c.fillRect(308+i*13,70,4+(i%3),75)}),sign=new T.MeshBasicMaterial({map:signTex});this.owned.push(sign);
 const surface=this.siteDetails(id,b);
 const paint=[0x507e87,0xb05741,0xbb7834,0x517c73,0x436498];let lamp=this.mat(0xffcf81,'lit'),red=this.mat(0xff4826,'lit'),teal=this.mat(0x4cffe5,'lit');for(let o of b){let {x,w,z,d,h,t}=o,color=paint[Math.floor(rnd()*5)];if(t==='rock'||t==='pine'){box(x,h*.48,z,w*1.1,h*1.12,d*1.1,t==='pine'?0x404534:ice?0x9ba8ab:0x7c604d,this.rock,0,rnd());if(t==='pine')for(let f=0;f<4;f++)box(x,h+f*1.4,z,w*1.65-f*.68,5,d*1.65-f*.68,0x293f36,this.cone);continue}
 if(t==='tank'){box(x,h/2,z,w,h,d,surface('sheet',ice?0xbccad4:0x82908c));for(let k=0;k<h;k+=1.75)box(x,k+.42,z,w+.12,.16,d+.12,k<3?yellow:metal);for(let k of [-.36,.36])box(x+k,h/2,z+d/2,.065,h,.07,metal);for(let y=0;y<h;y+=.32)box(x,y,z+d/2,.77,.04,.08,rail);box(x,h+.35,z,1,.69,1,metal,this.cyl);box(x,h+.82,z,.25,.22,.25,red);this.lamp(x,h+.89,z,0xff5630,1.9);continue}
 if(t==='cargo'){
  for(let y=0;y<h-.1;y+=2.85){
   box(x,y+1.42,z,w,2.82,d,surface('cargo',color));
   for(let f of [-1,1]){
    for(let j=-d/2+.19;j<d/2;j+=.43)box(x+f*w/2,y+1.4,z+j,.085,2.63,.125,color);
    for(let j of [-.41,-.235,.235,.41])box(x+w*j,y+1.46,z+f*(d/2+.06),.049,2.47,.062,rail);
    for(let l of [.12,2.73])box(x,y+l,z+f*(d/2+.04),w,.13,.14,metal);
   }
   box(x+.2*w,y+1.87,z+d/2+.12,.31*w,.145*w,.02,sign);
  }continue
 }
 if(t==='hall'){box(x,h/2,z,w,h,d,surface('sheet',ice?0xb0c3d0:0x728186));box(x,h,z,w+.52,.32,d+.52,ice?0xdfecf4:metal);for(let f of [-1,1]){box(x,1.91,z+f*(d/2+.026),6,3.8,.1,metal);for(let j=0;j<23;j++)box(x,.14+j*.159,z+f*(d/2+.1),5.8,.053,.05,rail);for(let j=-5;j<6;j+=1.45)box(x+j,h-.95,z+f*(d/2+.08),1.28,.85,.08,rnd()>.84?lamp:0x243337);for(let j=-5;j<=5;j+=1.5)box(x+f*(w/2+.05),h*.55,z+j,.16,h*.9,.19,metal);box(x+f*(w/2+.13),h*.55,z,.08,1.7,3.54,sign);box(x,4.08,z+f*(d/2+.1),1.3,.09,.25,lamp);this.lamp(x,4.08,z+f*(d/2+.28),0xffb463,3.3)}box(x-4.37,2.46,z+d/2+.12,2.36,1.1,.05,sign);continue}
 box(x,h/2,z,w,h,d,t==='box'?surface('wood',0x96764b):surface('cement',t==='low'?0xb4b3ab:0x77878b));box(x,h-.08,z,w+.08,.16,d+.08,ice?0xd4e6ef:rail);if(t==='fence'){for(let j=-42;j<=42;j+=4)box(x+(w>d?j:0),1.93,z+(d>w?j:0),1.16,3.84,1.16,metal)}else{for(let f of [-1,1]){box(x+w*.37*f,h/2,z,.12,h+.02,d+.05,metal);box(x,h*.72,z+f*d/2,w,.21,.058,t==='low'?yellow:metal)}if(t==='low')for(let f of [-1,1])for(let j=-w/2+.32;j<w/2;j+=.5)box(x+j,h*.72,z+f*(d/2+.042),.18,.21,.03,0x221f19,this.box,0,0,-f*.38)}}
 for(let j=0;j<55;j++){let a=j*2.399,r=65+rnd()*35,h=7+rnd()*27;box(Math.sin(a)*r,h*.18,Math.cos(a)*r,18+rnd()*20,h,22,ice?0x8ea1b2:0x394651,id===1||ice||id===3?this.rock:this.box,0,a)}
 for(let i=0;i<8;i++){let x=(i%2?1:-1)*(40+rnd()*13),z=42-Math.floor(i/2)*26,h=15+rnd()*15;box(x,h/2,z,1.3,h,1.3,metal,this.cyl);box(x,h,z,.35,.48,.35,red);this.lamp(x,h,z,0xff4019,3);if(id===0||id===1){box(x-5,h-4,z,21,.75,1,yellow);box(x-5,h-2.6,z,21,.16,.74,metal);for(let m=0;m<14;m++)box(x-15+m*1.5,h-3.35,z,.14,2,.18,yellow,this.box,0,0,m%2?.85:-.85);box(x-14,h-8,z,.055,8,.055,metal);box(x-14,h-12,z,.66,.94,.52,yellow);box(x,h-5,z,3,2,2.6,rail)}else if(ice){box(x,h-1,z,9,1.6,9,0xc2d5de,this.ball,.76,.4)}else{for(let j=0;j<5;j++)box(x,h-1-j*2,z,1.38,.74,1.38,j%2?0xcecfba:0x914332,this.cyl)}}
 for(let z of [39,19,-1,-21,-41]){let f=z===19||z===-21?-1:1;box(f*4.7,3.3,z,.14,6.6,.14,metal,this.cyl);box(f*3.8,6.6,z,2,.13,.18,metal);box(f*2.9,6.48,z,.72,.13,.31,lamp);this.lamp(f*2.9,6.37,z,0xffbf72,4);if(dark){let l=new T.PointLight(0xff9544,36,13,1.7);l.position.set(f*2.9,5.9,z);scene.add(l)}}
 for(let [x,z] of [[0,-43],[-37,-6]]){for(let f of [-1,1]){box(x+f*3,2,z,.19,4,.19,rail);box(x+f*3,2.7,z,.22,2,.22,teal);this.lamp(x+f*3,3,z,0x51ffe1,4)}box(x,4,z,6.24,.16,.22,teal);let ring=new T.RingGeometry(3.5,3.62,60);this.owned.push(ring);this.obj(scene,x,.031,z,1,1,1,teal,ring,-Math.PI/2)}
 this.flush();let arr=[];for(let j=0;j<(id===0?1600:660);j++){let x=rnd()*52-26,z=rnd()*52-26,y=rnd()*24;arr.push(x,y,z,x+(id===0?.049:.018),y+(id===0?.52:.019),z)}let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));let rain=new T.LineBasicMaterial({color:ice?0xffffff:id===1?0xffd597:0xc0dae3,transparent:true,opacity:ice?.88:id===0?.27:.41,depthWrite:false});this.weather=new T.LineSegments(geo,rain);this.weather.frustumCulled=false;scene.add(this.weather);this.owned.push(geo,rain)}
 actor(type,ally){let g=new THREE.Group(),m=ally?0x285964:[0x4c5648,0x74624b,0x30353a][type],web=0x242928,strap=0x867456,b=(...v)=>this.obj(g,...v),tag=this.mat(ally?0x66ffdf:0xff6734,'lit');g.legs=[];for(let f of [-1,1]){let l=new THREE.Group();g.add(l);l.position.set(f*.146,.85,0);this.obj(l,0,-.36,0,.225,.74,.236,m);this.obj(l,0,-.48,-.093,.214,.22,.131,web);this.obj(l,0,-.747,-.055,.236,.21,.36,web);g.legs.push(l);b(f*.319,1.23,-.118,.162,.46,.22,m,this.box,.61);b(f*.267,1.14,-.354,.17,.17,.395,web,this.box,-.38,f*.35);b(f*.32,1.37,-.14,.18,.07,.24,tag);b(f*.246,.9,-.06,.146,.25,.23,strap)}
 b(0,1.15,0,type===2?.66:.54,.69,.38,m);b(0,1.226,-.18,.52,.43,.16,web);b(0,1.17,.24,.46,.62,.21,m);for(let i=-1;i<2;i++)b(i*.148,1.06,-.27,.13,.216,.115,strap);b(0,1.594,0,.367,.415,.35,web,this.ball);b(0,1.712,0,.437,.216,.458,m,this.ball);b(0,1.64,-.15,.32,.077,.105,tag);b(0,1.32,-.39,.136,.153,.695,web);b(.01,1.35,-.833,.067,.081,.31,web);g.flash=b(0,1.36,-1,.28,.24,.31,this.mat(0xffdb72,'lit'),this.ball);g.flash.visible=false;this.pack(g,'torso'+(ally?'ally':type));for(const l of g.legs)this.pack(l,'leg'+(ally?'ally':type));this.scene.add(g);return g}
 crate(o){let g=new THREE.Group(),b=(...v)=>this.obj(g,...v),c=o.vault?0xa84329:o.body?0x353a32:0x636745;g.position.set(o.x,0,o.z);b(0,.257,0,1.1,.5,.74,c);g.lid=b(0,.55,0,1.15,.142,.77,c);for(let f of [-1,1]){b(.39*f,.27,0,.064,.54,.78,0x262c29);b(0,.32,.381*f,.39,.116,.024,0x282e2c);b(0,.32,.402*f,.28,.045,.023,this.mat(o.vault?0xff482c:0xffcb5a,'lit'))}g.light=b(0,.635,0,.48,.032,.095,this.mat(0xffc35b,'lit'));this.scene.add(g);return g}
 weapon(gear){let T=THREE,id=BW.stats(gear).i;if(this.gun)this.arms.remove(this.gun);let g=this.gun=new T.Group();this.arms.add(g);
 this.model=new T.Group();this.hands=new T.Group();g.add(this.model,this.hands);
 let part=this.model,b=(x,y,z,w,h,d,col,geo,rx,ry,rz)=>this.obj(part,x,y,z,w,h,d,this.mat(col,'gun'),geo,rx,ry,rz),steel=0x434b4f,blk=0x1a2025,accent=0xd39445,paint=[0x354955,0x6b6451,0x787c67,0x635844][id],barrel=[.21,.33,.5,.39][id];
 b(0,0,0,.089,.127,.36,paint);b(0,-.018,.055,.093,.085,.249,blk);b(0,.063,0,.078,.026,.342,steel);b(0,-.035,.257,.084,.148,.216,blk);b(0,-.067,.35,.1,.179,.062,steel);b(0,-.135,.071,.058,.164,.082,blk,this.box,-.25);b(0,-.091,-.028,.049,.016,.098,steel);b(0,-.074,-.014,.008,.035,.013,accent,this.box,-.34);b(0,-.163,-.104,id===3?.16:.067,gear.includes('mag')?.258:.202,.099,steel,this.box,.16);for(let i=0;i<5;i++)b(0,-.116-i*.022,-.109-i*.003,.07,.01,.101,blk,this.box,.16);
 b(0,.011,-.18-barrel/2,.073,.098,barrel,paint);for(let i=0;i<barrel*60;i++){let z=-.18-i*.0165;b(0,.057,z,.083,.023,.011,blk);if(i%2)b(0,.018,z,.075,.025,.019,blk)}for(let i=0;i<19;i++)b(0,.082,.166-i*.017,.079,.015,.01,blk);for(let f of [-1,1]){b(.047*f,.022,.026,.009,.039,.112,steel);b(.053*f,.024,.021,.009,.018,.08,blk);for(let z of [-.13,-.083,.102,.16])b(.049*f,-.014,z,.012,.012,.014,steel,this.cyl,0,0,Math.PI/2);b(f*.046,.045,.113,.006,.009,.051,accent)}
 let end=-.18-barrel;b(0,.025,end-.07,.037,.178,.037,blk,this.cyl,Math.PI/2);b(0,.07,end+.012,.023,.105,.029,blk);let sil=gear.includes('can'),brake=gear.includes('brake');b(0,.025,end-.16,sil?.068:.051,sil?.215:brake?.111:.057,sil?.068:.051,steel,this.cyl,Math.PI/2);if(brake||sil)for(let i=0;i<5;i++)b(0,.025,end-.12-i*.015,sil?.071:.055,.007,sil?.071:.055,blk,this.cyl,Math.PI/2);if(gear.includes('grip'))b(0,-.104,-.319,.059,.146,.061,blk,this.cyl,-.23);
 let scope=gear.includes('scope'),dot=gear.includes('optic');if(dot||scope){b(0,.102,-.03,.075,.035,.152,blk);let n=scope?22:14;for(let i=0;i<n;i++){let a=i*2*Math.PI/n;b(.054*Math.cos(a),.157+.054*Math.sin(a),-.03,.017,.385/n,scope?.228:.062,steel,this.box,0,0,a)}if(scope){b(.057,.159,0,.038,.039,.04,blk);b(0,.219,.012,.042,.033,.042,blk,this.cyl)}}else for(let f of [-1,1])b(f*.026,.101,.095,.013,.044,.034,blk);
 part=this.hands;
 for(let j=0;j<2;j++){let f=j?1:-1,x=f*.049,z=j?.071:-.314;b(x,-.079,z,.118,.13,.138,0x2a302d,this.ball);for(let i=0;i<4;i++)b(x*.84,-.059,z-.05+i*.027,.098,.069,.024,0x393b32,this.box,.035,0,-f*.24);b(f*.15,-.192,z+.12,.16,.17,.356,0x383e38,this.cyl,1.08,f*.32,-f*.55);b(f*.105,-.139,z+.063,.165,.059,.155,0x232a28,this.cyl,1.08,f*.32,-f*.55)}
 this.flame=this.obj(g,0,.025,end-(sil?.27:.23),.108,.11,.24,this.mat(0xffd19a,'lit'),this.ball);this.flame.visible=false;this.sil=sil;this.sight=dot||scope?.157:.129;
 // Measure vertices once, excluding hands and muzzle flash. No time-dependent drift into UI.
 this.benchPose=new T.Euler(.12,1.39,.023,'ZXY');g.rotation.copy(this.benchPose);g.updateMatrixWorld();
 const bounds=new T.Box3().setFromObject(this.model,true);
 this.modelCenter=bounds.getCenter(new T.Vector3());this.modelSize=bounds.getSize(new T.Vector3());
 }
 showBench(){
  const c=this.benchCam,g=this.gun,a=this.eye.aspect,size=this.modelSize;
  const scale=Math.min(.52*a/size.x,.46/size.y);
  c.left=-a/2;c.right=a/2;c.top=.5;c.bottom=-.5;c.updateProjectionMatrix();
  g.rotation.copy(this.benchPose);g.scale.setScalar(scale);
  g.position.set(.07*a,.09,-3).addScaledVector(this.modelCenter,-scale);
  this.r.clearDepth();this.r.render(this.arms,c);
 }
 effect(e){if(!['fire','enemy'].includes(e.type))return;let a=new THREE.Vector3(e.x,e.h-.1,e.z),b=new THREE.Vector3(e.x2,e.h2,e.z2),m=this.mat(e.type==='enemy'?0xff8140:0xffe09a,'lit'),line=this.obj(this.scene,0,0,0,.014,.014,a.distanceTo(b)*.28,m);line.position.lerpVectors(a,b,.78);line.lookAt(b);this.fx.push({o:line,life:.055});for(let i=0;i<5;i++){let o=this.obj(this.scene,b.x,b.y,b.z,.036,.055,.034,m);this.fx.push({o,life:.08+Math.random()*.16,v:[Math.random()*4-2,Math.random()*3,Math.random()*4-2]})}}
 render(s,p,dt,menu=false,bench=false){let r=this.r,c=this.cam,t=s.t;c.rotation.order='YXZ';let ads=this.aim+=(Number(!!p.aim&&!p.sprint&&!p.wait&&!menu)-this.aim)*Math.min(1,dt*15),bob=p.walk?Math.sin(t*(p.sprint?19:14))*.035:Math.sin(t*2)*.006;
 if(menu){c.position.set(1.2,2.2,45);c.rotation.set(.068,.228+Math.sin(t*.13)*.039,0,'YXZ')}else{c.position.set(p.x,p.h+bob*(1-ads),p.z);c.rotation.set(p.pitch,-p.yaw,p.hurt>0?.018*Math.sin(t*54):0,'YXZ')}
 this.sky.position.copy(c.position);c.fov=menu?64:72+6*+p.sprint-(72-72/p.gun.zoom)*ads;c.updateProjectionMatrix();this.weather.position.set(c.position.x,0,c.position.z);let attr=this.weather.geometry.attributes.position;for(let i=0;i<attr.count;i+=2){let y=(attr.getY(i)-dt*(this.id===0?16:1.3)+24)%24;attr.setY(i,y);attr.setY(i+1,y+(this.id===0?.52:.036))}attr.needsUpdate=true;
 if(!menu){
 const people=[...s.bots,...s.players.filter(a=>a.id!==p.id)];this.actors.forEach(o=>o.visible=false);people.forEach((a,i)=>{let ally=i>=s.bots.length,g=this.actors[i];if(!g||g.role!==(ally?3:a.type)){if(g)this.scene.remove(g);g=this.actors[i]=this.actor(a.type,ally);g.role=ally?3:a.type}g.visible=!menu&&(ally?a.state==='live':a.hp>0||t-a.dead<.72);if(!g.visible)return;g.position.set(a.x,0,a.z);g.rotation.set(a.hp<=0?Math.min(1.54,(t-a.dead)*4):0,-a.yaw,0,'YXZ');g.scale.y=ally?a.h/1.58:1;g.legs.forEach((l,j)=>l.rotation.x=a.walk?.52*Math.sin(t*9+j*Math.PI):0);g.flash.visible=a.flash>0||a.recoil>.65});
 while(this.actors.length>people.length)this.actors.pop().removeFromParent();
 while(this.cases.length>s.crates.length)this.cases.pop().removeFromParent();
 s.crates.forEach((o,i)=>{
  const kind=o.vault?'vault':o.body?'body':'supply';let g=this.cases[i];
  if(g?.kind!==kind){g?.removeFromParent();g=this.cases[i]=this.crate(o);g.kind=kind}
  g.visible=!menu&&!!o.list.length;g.position.set(o.x,0,o.z);g.lid.rotation.x=o.seen?-.73:0;g.lid.position.y=o.seen?.8:.55;g.light.visible=!o.seen});
 }else{
  for(const g of this.actors)g.visible=false;
  for(const g of this.cases)g.visible=false;
 }
 this.fx=this.fx.filter(f=>{if((f.life-=dt)<=0){this.scene.remove(f.o);return false}if(f.v){f.o.position.x+=f.v[0]*dt;f.o.position.y+=f.v[1]*dt;f.o.position.z+=f.v[2]*dt}return true});r.clear();r.render(this.scene,c);let g=this.gun;if(!g)return;const aspect=this.eye.aspect;
 this.hands.visible=!menu;
 g.scale.setScalar(1);this.flame.visible=false;this.fireLight.intensity=0;
 if(menu){
  if(bench)return this.showBench();
  if(aspect<.94)return;
  g.position.set(aspect*.17,-.064,-1.18);g.scale.setScalar(Math.min(1.14,aspect*.83));
  g.rotation.set(.077,1.09+Math.sin(t*.4)*.046,-.15,'YXZ');
 }else{
  const hip=1-ads,load=p.wait&&p.span?Math.sin(Math.PI*p.wait/p.span):0;
  // Keep the sight axis on the HUD dot, including while walking and firing.
  g.position.set((.192+bob*.38)*hip*Math.min(1,aspect*1.6),(-.206+bob*.29)*hip-this.sight*ads-load*.137,-.448+p.recoil*.035+load*.059);
  g.rotation.set((.048+p.recoil*.059)*hip+load*.18,.155*hip+load*.45+(p.sprint?.48:0),-.064*hip-load*.86,'YXZ');
  this.flame.visible=p.recoil>.57&&!this.sil;this.fireLight.intensity=this.flame.visible?.48:0;
 }
 r.clearDepth();r.render(this.arms,this.eye)}
}
