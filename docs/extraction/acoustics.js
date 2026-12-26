// Breakwater · procedural stereo effects. Audio never consumes the raid RNG.
class Soundscape {
 constructor(){
  this.level=.68;this.map=-1;this.paused=false;this.counts={};
  this.random=BW.rng(153);this.gust=3;this.beat=0;
 }
 open(){
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  if(!this.c||this.c.state==='closed'){
   let c;
   try{c=new Context({latencyHint:'interactive'})}catch{return}
   this.init(c);
  }
  if(this.c.state!=='running')this.c.resume().catch(()=>{});
 }
 init(c){
  this.c=c;
  this.pending=new Map();
  // Compress the mix, not the volume control. Leave headroom for simultaneous shots.
  const mix=this.mix=c.createDynamicsCompressor();
  mix.threshold.value=-14;mix.knee.value=10;mix.ratio.value=6;
  mix.attack.value=.003;mix.release.value=.15;
  const pad=c.createGain(),ceiling=c.createWaveShaper();pad.gain.value=.25;
  ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
   const x=(i-1024)/256,a=Math.abs(x);
   return a<.6?x:Math.sign(x)*(.6+.3*Math.tanh((a-.6)/.3));
  });
  this.master=c.createGain();this.master.gain.value=this.level;
  mix.connect(pad);pad.connect(ceiling);ceiling.connect(this.master);this.master.connect(c.destination);
  this.bus=c.createGain();this.bus.gain.value=this.paused?0:1;this.bus.connect(mix);
  const ir=c.createBuffer(2,Math.ceil(c.sampleRate*.88),c.sampleRate);
  for(let j=0;j<2;j++){
   const a=ir.getChannelData(j);
   for(let i=Math.floor(.024*c.sampleRate);i<a.length;i++)a[i]=(this.random()*2-1)*Math.exp(-i*7/c.sampleRate)*.19;
   for(const t of [.029,.069,.116,.205])a[Math.floor((t+j*.003)*c.sampleRate)]=.85;
  }
  const reverb=c.createConvolver();reverb.buffer=ir;
  this.send=c.createGain();this.send.connect(reverb);reverb.connect(this.bus);
  this.buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
  const data=this.buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=this.random()*2-1;
  this.wind=c.createGain();this.wind.gain.value=0;this.wind.connect(this.bus);
  this.bands=[-.74,.74,0].map((side,i)=>{
   const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
   n.buffer=this.buf;n.loop=true;
   f.type=i===2?'lowpass':'bandpass';f.Q.value=.75;g.gain.value=i===2?.28:.058;
   n.connect(f);f.connect(g);this.stereo(g,side).connect(this.wind);n.start(0,i*.59);
   return f.frequency;
  });
  this.scene(this.map);
 }
 volume(v){
  if(!Number.isFinite(v))return;
  this.level=BW.clamp(v,0,1);
  if(this.c)this.master.gain.setTargetAtTime(this.level,this.c.currentTime,.012);
 }
 scene(id){
  this.map=id;this.gust=3;this.beat=0;
  if(!this.c)return;
  // Stereo air bands, rumble cutoff, bed level, reflection send (raid.js map order).
  const preset=[[3100,4700,175,.48,.27],[720,1050,160,.29,.12],[410,600,115,.34,.14],
                [1650,2800,190,.32,.16],[880,1470,230,.42,.32]][id];
  const t=this.c.currentTime;
  if(id===-1){
   // Only interrupt unfinished actions. A lethal impact can still be in flight.
   for(const [source,at] of this.pending)if(at>t)source.stop(t);
   this.pending.clear();
  }
  if(preset)this.bands.forEach((f,i)=>f.setTargetAtTime(preset[i],t,.12));
  this.wind.gain.setTargetAtTime(preset?preset[3]:0,t,.09);
  this.send.gain.setTargetAtTime(preset?preset[4]:.14,t,.04);
 }
 pause(v){
  this.paused=!!v;
  if(!this.c)return;
  // Menu clicks can call open() while paused; keep the world independently muted.
  this.bus.gain.setTargetAtTime(v?0:1,this.c.currentTime,.012);
  if(!v&&this.c.state==='suspended')this.c.resume().catch(()=>{});
 }
 // Equal-power panning for mono sources, including wind on older Web Audio engines.
 stereo(node,pan){
  const c=this.c;
  if(c.createStereoPanner){
   const out=c.createStereoPanner();out.pan.value=pan;node.connect(out);return out;
  }
  const out=c.createChannelMerger(2),a=(pan+1)*Math.PI/4;
  for(let i=0;i<2;i++){
   const g=c.createGain();g.gain.value=i?Math.sin(a):Math.cos(a);node.connect(g);g.connect(out,0,i);
  }
  return out;
 }
 // Share a mono filter and panner across all layers at one position. Non-spatial
 // UI/result cues bypass the pause bus.
 voice(pan=0,level=1,cutoff=0,delay=0,ui=false,pending=null){
  const c=this.c,t=c.currentTime+delay,input=c.createGain();input.gain.value=level;
  let end=input;
  if(cutoff){
   const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=cutoff;f.Q.value=-2;
   end.connect(f);end=f;
  }
  end=this.stereo(end,pan);
  end.connect(ui?this.mix:this.bus);if(!ui)end.connect(this.send);
  // Most layers use filtered noise; tonal transients use a sine oscillator.
  return (hz,to,len,amp,offset=0,wave='noise',q=.78)=>{
   const at=t+offset,env=c.createGain(),noise=wave==='noise';
   let source,freq;
   if(noise){
    source=c.createBufferSource();source.buffer=this.buf;source.loop=true;
    const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=q;freq=f.frequency;
    source.connect(f);f.connect(env);
   }else{
    source=c.createOscillator();source.type=wave;freq=source.frequency;source.connect(env);
   }
   freq.setValueAtTime(hz,at);freq.exponentialRampToValueAtTime(to,at+len);
   const gain=env.gain;
   gain.setValueAtTime(0,at);gain.linearRampToValueAtTime(amp,at+Math.min(.004,len*.1));
   gain.exponentialRampToValueAtTime(.0001,at+len);gain.linearRampToValueAtTime(0,at+len+.004);
   env.connect(input);
   if(noise)source.start(at,this.random()*1.95);else source.start(at);
   source.stop(at+len+.006);
   if(pending&&offset>0){
    pending.set(source,at);
    source.onended=()=>pending.delete(source);
   }
  };
 }
 // Yaw zero faces -Z. Project onto the listener's right and forward axes, even
 // within a metre. Stop the LOS ray just short of a wall impact to avoid self-occlusion.
 at(s,p,x,z,h,level,delay=0,pending=null){
  const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),c=Math.cos(p.yaw),u=Math.sin(p.yaw);
  const pan=.94*(dx*c+dz*u)/Math.max(.25,d);
  const rear=Math.max(0,(dz*c-dx*u)/Math.max(1,d));
  const wall=d>.3&&BW.trace(s.b,p.x,p.h,p.z,dx,h-p.h,dz,1)<1-.025/d;
  const cutoff=wall?970:Math.max(2400,16500/(1+.032*d)-rear*7200);
  return this.voice(pan,level*(wall?.38:1)/(1+.087*d),cutoff,delay,false,pending);
 }
 ui(){if(this.c){const v=this.voice(0,1,0,0,true);v(2400,1250,.077,.14);v(800,650,.06,.05,.01,'sine')}}
 update(s,p){
  if(!this.c||this.paused||p.state!=='live')return;
  if(p.hp<40&&s.t>=this.beat){
   const v=this.voice();v(86,43,.29,.26,0,'sine');v(73,38,.24,.15,.18,'sine');
   this.beat=s.t+.5+p.hp*.012;
  }
  if(s.t>=this.gust){
   const v=this.voice(Math.sin(s.t)*.72,.35);
   v([320,540,225,1250,168][s.id],74,1.85,.59);
   if(s.id===0||s.id===4)v(s.id===0?119:82,77,1.65,.064,.09,'sine');
   this.gust=s.t+8+this.random()*9;
  }
 }
 shot(e,p,s){
  // For enemy shots who is the TARGET, never the owner of the muzzle.
  const enemy=e.type==='enemy',local=e.who===p.id,sil=!enemy&&e.sil;
  const [base,crack,tail]=enemy?[157,4200,.44]:[
   [192,5700,.29],[146,4850,.43],[98,3650,.68],[122,4050,.51]
  ][e.gun];
  const gun=this.at(s,p,e.x,e.z,e.h,sil?.27:1);
  gun(sil?1490:crack,680,.13,.78);
  gun(base,46,tail,.46,0,'sine');gun(390,94,tail*1.3,.72,.007);
  if(!sil)gun(1050,290,tail,.27,.057);
  if(!enemy&&local){
   const bolt=this.voice(.15);bolt(3500,1700,.08,.15,.042);bolt(5200,2600,.11,.07,.165);
  }
  const length=Math.hypot(e.x2-e.x,e.z2-e.z,e.h2-e.h),flight=length/590;
  if(enemy){
   if(e.hit){
    const hit=this.at(s,p,e.x2,e.z2,e.h2,local?1:.49,flight);
    hit(420,93,.31,.73);hit(139,48,.27,.34,0,'sine');hit(2700,740,.12,.29);
   }else if(local){
    // A miss ends near the targeted player, not at a surface. Use its actual side.
    const pass=this.at(s,p,e.x2,e.z2,e.h2,1,flight);
    pass(4800,470,.23,.29,0,'noise',3.2);pass(1500,420,.15,.06,.007,'sine');
   }
   return;
  }
  // An empty part can mean cover, ground, or a ray that expired in open air.
  if(!e.part&&length>=99.999)return;
  const impact=this.at(s,p,e.x2,e.z2,e.h2,1,flight);
  if(e.part){
   impact(760,190,.21,.61);impact(220,78,.19,.22,0,'sine');
   if(local)this.voice()(e.part==='head'?1820:940,620,.11,.102,flight,'sine');
  }else if(e.h2<.01){
   impact(480,180,.22,.48);impact(3100,1300,.18,.19,.021);
  }else{
   impact(3580,1300,.15,.42);impact(1070,530,.22,.27,.023);
  }
 }
 step(e,p,s){
  const bot=e.type==='foot',actor=bot?null:s.players[e.who];
  const strength=e.quiet?.2:bot?.91:actor?.sprint?.85:.56;
  const v=this.at(s,p,e.x,e.z,.13,strength),pitch=.93+.14*this.random();
  v(184*pitch,67,.23,.69);v(115*pitch,65,.13,.105,0,'sine');
  switch(e.surface){
   case 'steel':v(2140,920,.14,.34);v(677*pitch,642*pitch,.27,.078,.014,'sine');break;
   case 'snow':v(3900,1520,.29,.25,.018);v(1420,420,.22,.23,.085);break;
   case 'sand':v(860,345,.28,.32,.012);v(3200,850,.23,.105,.073);break;
   case 'wet':v(2300,380,.23,.31,.022);v(920,2350,.115,.19,.089, 'noise',2);break;
  }
 }
 event(e,p,s){
  if(!this.c)return;
  const k=e.type,result=k==='death'||k==='win';
  if((result||k==='kill')&&e.who!==p.id)return;
  // The host can keep receiving squad frames after its own debrief.
  if(!result&&this.map===-1&&p.state!=='live')return;
  if(k==='foot'&&BW.dist(e,p)>21)return;
  this.counts[k]=(this.counts[k]||0)+1;
  if(k==='fire'||k==='enemy')return this.shot(e,p,s);
  if(k==='step'||k==='foot')return this.step(e,p,s);
  const work=k==='wrap'||k==='search'||k==='alarm'||k==='magout';
  const v=result?this.voice(0,1,0,0,true):this.at(s,p,e.x,e.z,1.2,1,0,work?this.pending:null);
  const tone=(hz,to,len,amp,offset=0)=>v(hz,to,len,amp,offset,'sine');
  const click=(t,pitch=1)=>{v(3660*pitch,1280,.084,.33,t);tone(573*pitch,153,.082,.101,t)};
  switch(k){
   case 'dry':click(0,1.5);break;
   case 'magout':click(0,.68);v(1600,515,.24,.29,.073);break;
   case 'magin':v(870,1900,.11,.32);click(.057,.8);click(.148,1.15);break;
   case 'lock':click(0,.7);tone(1150,740,.16,.105,.074);break;
   case 'unlock':click(0);click(.081,1.25);tone(650,1290,.17,.092,.117);break;
   case 'loot':v(1130,740,.17,.26);click(.038,1.32);tone(975,1410,.125,.07,.077);break;
   case 'wrap':
    v(3400,840,.36,.25);for(let i=0;i<5;i++)v(1580,540,.43,.19,.24+i*.42);
    break;
   case 'search':
    click(0,.65);for(let i=0;i<4;i++)v(1320+i*290,790,.29,.19,.086+i*.21);
    break;
   case 'alarm':
    click(0);for(let i=0;i<4;i++)tone(i%2?512:775,448,.28,.132,.06+i*.19);
    break;
   case 'radio':v(2860,2100,.31,.19);tone(430,440,.19,.11,.035);tone(855,830,.2,.12,.17);break;
   case 'ping':tone(885,855,.22,.126);break;
   case 'heal':v(1760,490,.22,.16);tone(520,760,.24,.105,.04);break;
   case 'kill':tone(346,210,.19,.14);tone(213,132,.22,.093,.087);break;
   case 'death':v(284,36,1.55,.76);tone(120,36,1.82,.39);break;
   case 'win':tone(390,580,.43,.13);tone(780,787,.69,.106,.143);tone(1170,1168,.83,.083,.23);break;
  }
 }
}
