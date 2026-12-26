// Breakwater | fixed step, metres, radians, seconds. No DOM or render clock dependency.
'use strict';
const BW=(()=>{
const weapons=[
 ['灰雀 9','冲锋枪',0,26,24,.083,1.6,.013,2.2],['渡鸦 56','突击步枪',4200,38,30,.107,2.05,.018,3.5],['山猫 7','精确步枪',8100,81,12,.265,2.35,.03,4.3],['狂潮 64','轻机枪',12500,45,48,.098,3.4,.023,6.7]
];
const items={};weapons.forEach(([n,t,b,d,m,f,r,k,w],j)=>items['w'+j]=[n,b,w,'主武器']);
Object.assign(items,{optic:['棱镜瞄具',1300,.32,'瞄具'],scope:['猎隼四倍镜',3200,.62,'瞄具'],grip:['止滑握把',850,.25,'下挂'],can:['静默抑制器',2200,.46,'枪口'],brake:['稳压制退器',780,.24,'枪口'],mag:['扩容弹匣',1450,.38,'弹匣'],plate:['陶瓷背心',2050,3.8,'防具'],bag:['远征背包',1600,1.1,'背具'],kit:['急救包',280,.55,'消耗品'],ammo:['备弹盒',180,.65,'消耗品'],wire:['铜线圈',530,1.2,'回收物'],cell:['电池阵列',920,2.3,'回收物'],chip:['导航芯片',2450,.2,'回收物'],lens:['红外镜组',1760,.68,'回收物'],gold:['钨金锭',6300,5.7,'回收物'],core:['黑匣子',9600,3.6,'任务物'],key:['快艇密钥',900,.08,'回收物'],watch:['绝版潜水表',4900,.18,'回收物'],fuel:['燃料棒',3450,4.6,'回收物']});
const price=k=>Math.round(items[k][1]*(['回收物','任务物'].includes(items[k][3])?1:.6)),mass=a=>a.reduce((n,k)=>n+items[k][2],0),value=a=>a.reduce((n,k)=>n+price(k),0),has=(p,k)=>p.gear.includes(k);
const fresh=()=>({cash:8400,gear:['w1','kit','kit','ammo'],stash:['grip','plate','ammo','kit','optic'],runs:0,wins:0,kills:0,record:0,cleared:[],pending:null});
const known=k=>typeof k==='string'&&Object.hasOwn(items,k);
const insurable=k=>known(k)&&items[k][2]<=1;
const full=(gear,k)=>gear.filter(x=>x===k).length>=4;
function trade(s,op,k){
 if(s.pending||!known(k))return false;
 const [,cost,,slot]=items[k],i=s.stash.indexOf(k),j=s.gear.indexOf(k);
 const lootOnly=slot==='回收物'||slot==='任务物';
 switch(op){
 case 'buy':
  if(!cost||lootOnly||!Number.isSafeInteger(s.cash)||s.cash<cost)return false;
  s.cash-=cost;s.stash.push(k);break;
 case 'sell':
  if(i<0||!cost||!Number.isSafeInteger(s.cash+price(k)))return false;
  s.cash+=price(k);s.stash.splice(i,1);break;
 case 'equip': {
  if(i<0||lootOnly||k==='w0'||(slot==='消耗品'&&full(s.gear,k)))return false;
  const old=slot==='消耗品'?-1:s.gear.findIndex(x=>items[x][3]===slot);
  s.stash.splice(i,1);
  if(old>=0){const prev=s.gear.splice(old,1)[0];if(prev!=='w0')s.stash.push(prev)}
  s.gear.push(k);break;
 }
 case 'off':
  if(j<0||k==='w0')return false;
  s.stash.push(s.gear.splice(j,1)[0]);if(slot==='主武器')s.gear.push('w0');break;
 default:return false;
 }
 return true;
}
const maps=[['雾港十三号','HARBOR 13','雨夜 · 码头','#748d9d','#ffbb71',1,8,'port'],['盐碱边陲','SALT RIDGE','黄昏 · 矿场','#d8a37d','#ffda92',1.18,10,'sand'],['霜线哨站','FROSTLINE','降雪 · 雷达站','#b6cdd9','#fff9e0',1.36,12,'snow'],['绿锈电厂','VERDIGRIS','晨雾 · 林区','#899f86','#ffeaca',1.54,14,'wood'],['极夜炼厂','BLACK FLARE','深夜 · 油库','#505875','#ffa444',1.75,16,'night']];
const hypot=Math.hypot,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function layout(id){let blocks=[],add=(x,z,w,d,h,t='box')=>blocks.push({x,z,w,d,h,t});for(let f of [-1,1]){add(f*45,0,1,100,3,'fence');add(0,f*50,90,1,3,'fence')}
 const templates=[['CCWH','WHCC','CTCW','WHCT'],['RWHR','HTRR','RWWT','TRRW'],['WTHW','WRWH','HRWT','TWHR'],['RHTR','TWRR','WRHR','HRRT'],['THCT','CTTH','HCHC','TTCH']];
 let rand=rng(22+id);for(let i=0;i<4;i++)for(let j=0;j<4;j++){
 let x=[-28,-10,10,28][j],z=[32,12,-10,-31][i],t=templates[id][i][j];
 if(t==='C'){add(x-3,z,3,12,2.85,'cargo');add(x+2,z+1,3,12,rand()>.5?5.7:2.85,'cargo')}
 if(t==='T'){add(x,z,9,9,8+rand()*5,'tank');add(x-5,z+4,2,3,2)}
 if(t==='W'){add(x,z,12,11,5+rand()*4,'hall');add(x+4,z+6.6,2,2,1.55)}
 if(t==='H'){add(x-5,z,1,13,4,'wall');add(x+5,z,1,13,4,'wall');add(x,z-6,10,1,4,'wall');add(x,z+2,3,2,1.25)}
 if(t==='R'){for(let n=0;n<5;n++)add(x+rand()*8-4,z+rand()*8-4,2+rand()*3,2+rand()*3,1+rand()*4,id===3?'pine':'rock')}
 }
 for(let z of [36,22,3,-18,-36]){let s=rand()<.5?-1:1;add(s*3.8,z,5,1,1.29,'low');add(-s*17,z-1,4,1.1,1.29,'low');add(s*24,z+1,3,2,2.3);add(-s*40,z,2,5,2.85,'cargo')}
 // Keep the guard at (-1,-6); leave room for his collision radius on either side.
 for(let z of [17,-6,-28])add((rand()<.5?-1:1)*(z===-6?3.2:2.7),z,3,3,2.6,id===1?'rock':'box');
 return blocks;
}
function clear(b,x,z,r=.41){return Math.abs(x)<44.6-r&&Math.abs(z)<49.6-r&&!b.some(o=>Math.abs(o.x-x)<o.w*.5+r&&Math.abs(o.z-z)<o.d*.5+r)}
function move(b,p,x,z){
 let ox=p.x,oz=p.z;
 if(x&&clear(b,p.x+x,p.z))p.x+=x;
 if(z&&clear(b,p.x,p.z+z))p.z+=z;
 return p.x!==ox||p.z!==oz;
}
// Slab intersection. Parallel rays outside a slab must never hit its far edge.
function trace(b,x,y,z,u,v,w,max=100,pad=0){
 let best=v<0?Math.min(max,-y/v):max;
 for(const o of b){
  const dx=o.x-x,dz=o.z-z,rx=o.w*.5+pad,rz=o.d*.5+pad;
  if((!u&&Math.abs(dx)>rx)||(!w&&Math.abs(dz)>rz)||(!v&&(y<0||y>o.h)))continue;
  let near=0,far=best;
  if(u){const a=dx/u,r=rx/Math.abs(u);near=Math.max(near,a-r);far=Math.min(far,a+r)}
  if(w){const a=dz/w,r=rz/Math.abs(w);near=Math.max(near,a-r);far=Math.min(far,a+r)}
  if(near>far)continue;
  if(v){const a=-y/v,c=(o.h-y)/v;near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c))}
  if(near<=far)best=near;
 }
 return best;
}
function los(b,a,c,ay=1.58,cy=1.56){return trace(b,a.x,ay,a.z,c.x-a.x,cy-ay,c.z-a.z,1)>=1}
const walkLine=(b,a,c)=>trace(b,a.x,.5,a.z,c.x-a.x,0,c.z-a.z,1,.41)>=1;
const W=91,N=W*101,offsets=[-1,1,-W,W];
const cell=(x,z)=>Math.round(x)+45+W*(Math.round(z)+50);
const point=i=>({x:i%W-45,z:Math.floor(i/W)-50});
// Rasterize expanded cover once. Only the component connected to spawn is usable.
function navigation(b){
 const blocked=new Uint8Array(N),open=new Uint8Array(N),queue=new Int16Array(N);
 for(const o of b){
  const rx=o.w/2+.5,rz=o.d/2+.5;
  for(let z=Math.max(-50,Math.ceil(o.z-rz));z<=Math.min(50,o.z+rz);z++)
   for(let x=Math.max(-45,Math.ceil(o.x-rx));x<=Math.min(45,o.x+rx);x++)blocked[cell(x,z)]=1;
 }
 const root=cell(0,43);queue[0]=root;open[root]=1;
 for(let i=0,n=1;i<n;i++)for(const step of offsets){
  const next=queue[i]+step;
  if(blocked[next]===0&&!open[next]){open[next]=1;queue[n++]=next}
 }
 return open;
}
function stats(g){let i=+g.find(k=>/^w\d$/.test(k))[1],a=weapons[i];return {i,dmg:a[3],cap:a[4]+(g.includes('mag')?Math.ceil(a[4]/2):0),delay:a[5],reload:a[6],kick:a[7]*(g.includes('grip')?.62:1)*(g.includes('brake')?.65:1),noise:g.includes('can')?15:g.includes('brake')?65:48,zoom:g.includes('scope')?4:g.includes('optic')?2:1.4}}
// Keep the local insurance receipt out of game snapshots and serialized equipment.
const receipts=new WeakMap(),loadouts=new WeakMap();
function player(gear,i=0){
 const gun=stats(gear),p={id:i,gear:[...gear],gun,x:i?-1:0,z:43,yaw:0,pitch:0,hp:100,
  armor:gear.includes('plate')?85:0,h:1.58,st:100,rounds:gun.cap,reserve:gun.cap*(1+gear.filter(k=>k==='ammo').length),
  loot:[],safe:null,max:gear.includes('bag')?24:13,bleed:0,limp:0,cd:0,step:0,work:'',wait:0,span:1,
  exit:0,state:'live',kills:0,aim:false,walk:false,sprint:false,notice:'',note:0,hit:0,hurt:0,recoil:0};
 if(receipts.has(gear))receipts.set(p,receipts.get(gear));
 return p;
}
function start(id,gears,seed=Date.now(),hard=false){let b=layout(id),rnd=rng(seed),level=maps[id][5]*(hard?1.48:1),s={id,hard,seed,level,t:0,left:hard?235:360,b,players:gears.map(player),bots:[],crates:[],exits:[{x:0,z:-43,name:'北堤索降'},{x:-37,z:-6,name:'西岸快艇'}],events:[],rnd};
 // Keep the tutorial box and vault fixed. Other boxes vary locally, not across the map.
 const positions=rng(seed^0x719c2f03);
 s.walkable=navigation(b);
 const usable=(x,z)=>s.walkable[cell(x,z)]&&clear(b,x,z,.65);
 const apart=(list,q,r)=>list.every(a=>dist(a,q)>=r);
 function place(x,z,r,valid){
  for(let n=0;n<60;n++){
   const q={x:x+(positions()*2-1)*r,z:z+(positions()*2-1)*r};
   if(usable(q.x,q.z)&&valid(q))return q;
  }
  // Bounded deterministic fallback, including for cramped corners of the map.
  let best=null,d=Infinity;
  for(let i=0;i<N;i++)if(s.walkable[i]){
   const q=point(i),f=hypot(q.x-x,q.z-z);
   if(f<d&&usable(q.x,q.z)&&valid(q)){best=q;d=f}
  }
  if(!best)throw new Error('No reachable spawn');
  return best;
 }
 const loot=['wire','cell','kit','ammo','chip','lens','gold','grip','optic','can','scope','fuel','plate','mag','watch','w2','w3'];
 const anchors=[[1,40.6],[-18,40],[22,42],[36,22],[-22,22],[2,10],[-37,12],[18,4],[-19,-19],[37,-15],[2,-23],[24,-41],[-32,-43],[0,-3]];
 for(const [j,[x,z]] of anchors.entries()){
  const vault=j===13;
  const pos=!j||vault?{x,z}:place(x,z,3,q=>apart(s.crates,q,4)&&apart(s.exits,q,5));
  const list=!j?['chip','kit','ammo']:vault?['core','watch','key']:
   Array.from({length:2+(rnd()<.38?1:0)},()=>loot[Math.min(loot.length-1,Math.floor(rnd()**1.6*(10+level*2.7)))]);
  if(j===4||j===8)list.push('key');
  s.crates.push({...pos,list,seen:false,vault});
 }
 // Spread the first patrols out towards the flanks. The centre gets busier on later maps.
 const flank=Math.max(0,16-3*id-(hard?6:0));
 const valid=q=>Math.abs(q.x)>=flank&&Math.abs(q.x)<=39&&q.z>=-39&&q.z<=18&&apart(s.players,q,31)&&
  apart(s.exits,q,Math.max(8,flank+4))&&apart(s.crates,q,2)&&apart(s.bots,q,4.5);
 for(let j=0;j<maps[id][6]+(hard?4:0)+(gears.length-1)*4;j++){
  const a=!j?{x:0,z:27}:j===1?{x:-1,z:-6}:place(0,-10,39,valid);
  const type=j===1?2:j%3===2?1:0;
  s.bots.push({...a,home:{...a},id:j,hp:[82,67,168][type],type,yaw:j?rnd()*6.28:Math.PI,mode:'巡逻',goal:null,path:[],seen:0,think:.1,aim:0,cd:.3,step:0,walk:false,flash:0});
 }
 return s;
}
function emit(s,p,type,extra={}){s.events.push({type,x:p.x,z:p.z,...extra})}
function note(p,str){p.notice=str;p.note=2.2}
function near(s,p){
 let found=-1,best=3.4;
 for(const [i,c] of s.crates.entries()){
  const d=dist(c,p);
  if(c.list.length&&d<best&&los(s.b,p,c,p.h,.58)){found=i;best=d}
 }
 return found;
}
function exitIndex(s,p){return s.exits.findIndex(e=>dist(e,p)<3.6)}
const load=p=>mass(p.loot)+(p.safe?items[p.safe][2]:0);
function investigate(a,p,seconds){
 // Remember a point, not a live reference to a player behind cover.
 if(!a.goal||a.mode==='巡逻'||dist(a.goal,p)>1.4)a.think=0;
 a.mode='搜查';a.goal={x:p.x,z:p.z};a.seen=Math.max(a.seen,seconds);
}
function noise(s,p,r){
 for(const a of s.bots){
  if(a.hp<=0||(a.type===2&&dist(a.home,p)>20)||a.mode==='交火')continue;
  const d=dist(p,a);
  if(d<r&&(d<r*.55||los(s.b,a,p,1.52,p.h)))investigate(a,p,r>=30?8:4.5);
 }
}
function work(p,k,d){p.work=k;p.span=p.wait=d}
function action(s,p,key,index){
 if(!p||p.state!=='live'||p.wait||s.left<=0)return;
 const ci=near(s,p),c=s.crates[ci];
 if(['safe','take','drop','supply'].includes(key)){
  const list=key==='take'?c?.list:p.loot;
  if(!list||!Number.isInteger(index)||index<0||index>=list.length)return;
  const k=list[index];if(!known(k))return;
  if(key==='safe'){
   if(!insurable(k))return note(p,'保险格仅收纳 ≤ 1 kg 的物品');
   if(p.safe)list[index]=p.safe;else list.splice(index,1);
   p.safe=k;
   const receipt=receipts.get(p);if(receipt)receipt.safe=k;
   emit(s,p,'lock');return;
  }
  if(key==='take'){
   if(!c.seen)return;
   if(load(p)+items[k][2]>p.max+1e-8)return note(p,'超重 · 先丢弃部分物资');
   p.loot.push(k);note(p,items[k][0]+'  +'+price(k));
  }else if(key==='drop'){
   if(c?.seen)c.list.push(k);else s.crates.push({x:p.x,z:p.z,seen:true,list:[k],body:true});
  }else if(k==='kit'){
   if(full(p.gear,k))return note(p,'急救包已满');
   p.gear.push(k);
  }else if(k==='ammo')p.reserve+=p.gun.cap;
  else return;
  list.splice(index,1);emit(s,p,'loot');return;
 }
 if(key==='use'&&c){
  if(c.seen)return action(s,p,'take',0);
  p.search=ci;work(p,'搜索',c.vault?3.6:1.15);noise(s,p,c.vault?55:8);emit(s,p,c.vault?'alarm':'search');
 }
 if(key==='reload'&&p.rounds<p.gun.cap&&p.reserve){work(p,'换弹',p.gun.reload);emit(s,p,'magout')}
 if(key==='heal'){
  if(!has(p,'kit'))return note(p,'没有急救包');
  if(p.hp>=100&&!p.bleed&&!p.limp)return;
  work(p,'包扎',2.7);emit(s,p,'wrap');
 }
}
function finish(s,p,state){
 if(p.state!=='live')return;
 p.state=state;p.work='';p.wait=0;p.walk=p.sprint=false;
 if(state!=='out')p.exit=0;
 emit(s,p,state==='out'?'win':'death',{who:p.id});
}
// Horizontal ray parameter, with the vertical interval clipped to each finite cylinder.
// The first body surface (not the centre of the bot) competes with the nearest wall.
const zones=[['head',1.46,1.83,.23],['body',.78,1.46,.40],['legs',.02,.78,.29]];
function fire(s,p){
 const g=p.gun,r=s.rnd;
 if(!p.rounds){
  if(p.reserve)action(s,p,'reload');
  else{emit(s,p,'dry');note(p,'弹药耗尽 · 搜索备弹盒');p.cd=.45}
  return;
 }
 p.rounds--;p.cd+=g.delay;p.recoil=1;noise(s,p,g.noise);
 const sway=(p.aim?.0025:.013)*(p.walk?2:1)*(p.h<1.25?.6:1);
 const y=p.yaw+(r()-.5)*sway,t=clamp(p.pitch+(r()-.5)*sway,-1.38,1.38);
 const u=Math.sin(y),w=-Math.cos(y),v=Math.tan(t);
 let range=trace(s.b,p.x,p.h,p.z,u,v,w,100*Math.cos(t)),victim=null,part='';
 for(const a of s.bots){
  if(a.hp<=0)continue;
  const dx=a.x-p.x,dz=a.z-p.z,f=u*dx+w*dz,side=Math.abs(w*dx-u*dz);
  if(f<0||f-.4>=range||side>.4)continue;
  for(const [zone,low,high,radius] of zones){
   if(side>radius)continue;
   const half=Math.sqrt(radius*radius-side*side);
   let near=Math.max(0,f-half),far=f+half;
   if(v){
    const bottom=(low-p.h)/v,top=(high-p.h)/v;
    near=Math.max(near,Math.min(bottom,top));far=Math.min(far,Math.max(bottom,top));
   }else if(p.h<low||p.h>high)continue;
   if(near<=far&&near<range){range=near;victim=a;part=zone}
  }
 }
 emit(s,p,'fire',{x2:p.x+range*u,z2:p.z+range*w,h:p.h,h2:p.h+range*v,sil:has(p,'can'),gun:g.i,who:p.id,part});
 p.pitch=clamp(p.pitch+g.kick*(p.aim?.64:1)*(p.h<1.3?.7:1),-1.38,1.38);
 p.yaw+=(r()-.5)*g.kick*(p.aim?.64:1);
 if(!victim)return;
 const a=victim;
 a.hp-=g.dmg*(part==='head'?2.8:part==='legs'?.72:a.type===2&&g.i!==2?.62:1);
 investigate(a,p,10);p.hit=.17;
 if(a.hp<=0){
  p.kills++;a.mode='倒地';a.dead=s.t;a.walk=false;
  s.crates.push({x:a.x,z:a.z,seen:false,body:true,list:a.type===2?['w2','gold','plate']:['ammo',r()<.5?'kit':'lens',r()<.55?'cell':'brake']});
  note(p,(part==='head'?'精准击杀':'击倒')+' · '+['巡逻兵','游猎者','守卫长'][a.type]);emit(s,a,'kill',{who:p.id});
 }
}
function route(s,a,target){
 if(clear(s.b,target.x,target.z)&&walkLine(s.b,a,target))return [target];
 // The nearest rounded cell can be blocked when the bot is against a corner.
 const start=cell(a.x,a.z);
 let src=-1,best=Infinity;
 for(let z=-2;z<=2;z++)for(let x=-2;x<=2;x++){
  const i=start+z*W+x;if(!s.walkable[i])continue;
  const q=point(i),d=dist(a,q);
  if(d<best&&walkLine(s.b,a,q)){src=i;best=d}
 }
 if(src<0)return [];
 const prev=new Int16Array(N),queue=new Int16Array(N);
 queue[0]=src;prev[src]=-1;
 let closest=src;best=Infinity;
 for(let i=0,n=1;i<n;i++){
  const cur=queue[i],d=dist(point(cur),target);
  if(d<best){closest=cur;best=d}
  if(d<1)break;
  for(const step of offsets){
   const next=cur+step;
   if(s.walkable[next]&&!prev[next]){prev[next]=cur;queue[n++]=next}
  }
 }
 const path=[];
 for(let i=closest;i!==-1;i=prev[i])path.push(point(i));
 // Cut corners only if the *whole* collision footprint fits, not just a sight ray.
 while(path.length>1&&walkLine(s.b,a,path[path.length-2]))path.pop();
 return path.reverse();
}
function follow(s,a,dt){
 // Once sight is lost the vault guard defends the post, not a distant exit.
 if(a.type===2&&a.goal&&dist(a.home,a.goal)>12){a.goal=a.home;a.seen=0;a.think=0}
 const alert=a.seen>0,r=s.rnd;
 if(!alert&&a.mode==='搜查'){a.goal=null;a.think=0}
 a.mode=alert?'搜查':'巡逻';
 if(a.think<=0){
  if(!a.goal||dist(a,a.goal)<1.25||(!alert&&!a.path.length)){
   const center=alert&&a.goal?a.goal:a.home;
   for(let i=0;i<12;i++){
    const q={x:center.x+(r()-.5)*12,z:center.z+(r()-.5)*12};
    if(s.walkable[cell(q.x,q.z)]&&clear(s.b,q.x,q.z,.52)){a.goal=q;break}
   }
  }
  a.path=route(s,a,a.goal||a.home);a.think=alert?.85:2+r()*2;
 }
 while(a.path.length&&dist(a,a.path[0])<.035)a.path.shift();
 const g=a.path[0];if(!g)return;
 a.yaw=Math.atan2(g.x-a.x,a.z-g.z);
 const k=Math.min(1,dt*(alert?2.85:1.18)/dist(a,g));
 a.walk=move(s.b,a,(g.x-a.x)*k,(g.z-a.z)*k);
 if(!a.walk){a.path=[];a.think=Math.min(a.think,.2)}
}
function separate(s,a,other){
 const dx=a.x-other.x,dz=a.z-other.z,d2=dx*dx+dz*dz;
 if(d2>=.9*.9)return;
 const d=Math.sqrt(d2),nx=d?dx/d:1,nz=d?dz/d:0,push=.901-d;
 if(!move(s.b,a,nx*push,nz*push)){
  // Step sideways if pinned between a wall and another actor.
  const side=a.id%2?1:-1;
  if(!move(s.b,a,-nz*push*side,nx*push*side))move(s.b,a,nz*push*side,-nx*push*side);
 }
}
function enemyFire(s,a,p,d,pressure){
 const r=s.rnd;
 a.cd=(a.type===2?.78:1.05)+r()*.4-pressure*.42;a.flash=.09;
 const chance=clamp(.75-d*.019,.1,.75)*(p.sprint?.32:p.walk?.59:1)*(p.h<1.2?.76:1);
 const hit=r()<chance&&los(s.b,a,p,1.45,p.h-.22);
 emit(s,a,'enemy',{h:1.45,h2:p.h-.22,x2:p.x+(hit?0:r()-.5),z2:p.z+(hit?0:r()-.5),who:p.id,hit});
 if(!hit)return;
 const dmg=(8.5+r()*6+a.type*1.15)*(1+pressure),abs=Math.min(p.armor,dmg*.72);
 p.armor-=abs;p.hp=Math.max(0,p.hp-dmg+abs);p.hurt=.4;p.bearing=Math.atan2(a.x-p.x,p.z-a.z);
 if(abs<2&&r()<.15)p.bleed=1;
 if(abs<2&&r()<.12)p.limp=1;
 if(!p.hp)finish(s,p,'dead');
}
function ai(s,a,dt){
 if(a.hp<=0)return;
 a.cd-=dt;a.think-=dt;a.seen=Math.max(0,a.seen-dt);a.flash=Math.max(0,a.flash-dt);
 let target=null,d=Infinity;
 for(const p of s.players){
  if(p.state!=='live')continue;
  const f=dist(a,p);
  if(f>=d||f>(a.type===2?20:a.seen>0?27:23)*(p.h<1.26?.76:1))continue;
  const yaw=Math.atan2(p.x-a.x,a.z-p.z);
  if(f>5&&Math.abs(wrap(yaw-a.yaw))>(a.seen>0?1.65:1.13))continue;
  if(los(s.b,a,p,1.55,p.h)){target=p;d=f}
 }
 a.walk=false;
 if(target){
  const p=target;
  if(a.target!==p.id){a.aim=0;a.target=p.id}
  a.mode='交火';a.yaw=Math.atan2(p.x-a.x,a.z-p.z);a.seen=6;
  a.goal={x:p.x,z:p.z};a.aim+=dt;a.think=0;
  // Enemy counts already scale with the map. Compress the additional damage and
  // reaction bonuses instead of multiplying both by the full loot difficulty.
  const pressure=(s.level-1)*.20,delay=(a.type===1?1.12:1.48)-pressure;
  if(s.t>=(s.hard?3:3.6)&&a.aim>=delay&&a.cd<=0)enemyFire(s,a,p,d,pressure);
  const strafe=Math.sin(s.t*1.8+a.id)*1.25,go=d>(a.type===1?5:16)?1.65:d<3?-1:0;
  if(a.id>0||s.t>4){
   const u=Math.sin(a.yaw),w=Math.cos(a.yaw);
   a.walk=move(s.b,a,(u*go+w*strafe)*dt,(-w*go+u*strafe)*dt);
  }
 }else{
  a.target=null;a.aim=0;follow(s,a,dt);
 }
 for(const p of s.players)if(p.state==='live')separate(s,a,p);
 for(const other of s.bots)if(other!==a&&other.hp>0)separate(s,a,other);
 if(a.walk&&(a.step-=dt)<=0){a.step=a.mode==='巡逻'?.59:.34;emit(s,a,'foot',{surface:surface(s,a)})}
}
function surface(s,p){return Math.abs(p.x)<4?'steel':['wet','sand','snow','sand','steel'][s.id]}
const EPS=1e-9,STEP=1/60;
function updateWork(s,p,dt){
 if(!p.wait)return;
 if(p.work==='搜索'&&near(s,p)!==p.search){
  p.wait=0;p.work='';note(p,'已离开物资点');return;
 }
 p.wait-=dt;if(p.wait>EPS)return;
 p.wait=0;
 if(p.work==='搜索'){
  s.crates[p.search].seen=true;emit(s,p,'unlock');note(p,'已搜出 · F 拾取 / Tab 选择');
 }else if(p.work==='换弹'){
  const n=Math.min(p.reserve,p.gun.cap-p.rounds);
  p.reserve-=n;p.rounds+=n;emit(s,p,'magin');
 }else if(p.work==='包扎'&&has(p,'kit')){
  p.hp=Math.min(100,p.hp+56);p.bleed=p.limp=0;
  p.gear.splice(p.gear.indexOf('kit'),1);emit(s,p,'heal');
 }
 p.work='';
}
function updatePlayer(s,p,k,dt){
 p.note-=dt;p.hit-=dt;p.hurt-=dt;p.recoil=Math.max(0,p.recoil-dt*8);
 p.hp=Math.max(0,p.hp-p.bleed*dt*.85);
 if(!p.hp)return finish(s,p,'dead');
 p.h=k.crouch?1.01:1.58;p.aim=!!k.aim;
 const x=k.x||0,z=k.z||0,len=hypot(x,z);
 p.walk=len>.07;
 p.sprint=!!(p.walk&&k.run&&!k.crouch&&!p.aim&&p.st>0&&!p.wait&&!p.exhausted);
 if(p.walk){
  const speed=(p.sprint?7.8:k.crouch?2.05:p.aim?2.45:4.6)*(p.limp?.69:1)*(p.wait?.55:1)*
   clamp(1-(mass(p.gear)+load(p)-5)*.013,.59,1)*dt/Math.max(len,1);
  const u=Math.sin(p.yaw),w=Math.cos(p.yaw);
  p.walk=move(s.b,p,(w*x+u*z)*speed,(u*x-w*z)*speed);
  if(!p.walk)p.sprint=false;
  else if((p.step-=dt)<=0){
   p.step=p.sprint?.27:k.crouch?.62:.42;
   emit(s,p,'step',{who:p.id,surface:surface(s,p),quiet:!!k.crouch});noise(s,p,p.sprint?23:k.crouch?2:9);
  }
 }
 p.st=clamp(p.st+dt*(p.sprint?-17:10),0,100);
 if(!p.st)p.exhausted=true;if(p.st>20)p.exhausted=false;
 updateWork(s,p,dt);
 // Carry fractional cooldown into sustained fire, never bank a frame while idle.
 p.cd=p.cd>EPS?p.cd-dt:0;
 if(k.fire&&!p.wait&&!p.sprint&&p.cd<=EPS)fire(s,p);
}
function extract(s,p,dt){
 const i=exitIndex(s,p);
 if(i<0||(i===1&&!p.loot.includes('key')&&p.safe!=='key')){p.exit=0;return}
 if(p.exitZone!==undefined&&p.exitZone!==i)p.exit=0;
 p.exitZone=i;
 if(!p.exit)emit(s,p,'radio');
 const before=p.exit;p.exit+=dt;
 if(Math.floor(p.exit+EPS)>Math.floor(before+EPS))emit(s,p,'ping');
 if(p.exit>=5-EPS){p.exit=5;finish(s,p,'out')}
}
function tick(s,inputs=[],dt=STEP){
 if(!Number.isFinite(dt)||dt<=0)return;
 // Fixed substeps keep colliders, fire rates and the deadline consistent on a slow frame.
 while(dt>EPS&&s.players.some(p=>p.state==='live')){
  const step=Math.min(dt,STEP,Math.max(0,s.left));dt-=step;s.t+=step;s.left-=step;
  if(s.left<=EPS){
   s.left=0;for(const p of s.players)finish(s,p,'time');return;
  }
  for(const p of s.players)if(p.state==='live')updatePlayer(s,p,inputs[p.id]||{},step);
  for(const a of s.bots)ai(s,a,step);
  // A lethal hit on the last frame takes precedence over boarding.
  for(const p of s.players)if(p.state==='live')extract(s,p,step);
 }
}
function deploy(save){
 if(save.pending)return null;
 const gear=save.gear.slice();save.gear=['w0'];save.pending={safe:null};save.runs++;
 receipts.set(gear,save.pending);loadouts.set(save.pending,gear.slice());
 return gear;
}
function settle(save,p,id,hard){
 const receipt=save.pending;
 if(!receipt||!p||!['out','dead','time','quit'].includes(p.state))return 0;
 if(receipts.has(p)&&receipts.get(p)!==receipt)return 0;
 const win=p.state==='out',loot=[];
 let bonus=0;
 if(win){
  // The client can start before deploy. Match the actual loadout in either order.
  const issued=loadouts.get(receipt),fixed=g=>g.filter(k=>k!=='kit').join(',');
  if(!p.gear.every(known)||(issued&&fixed(issued)!==fixed(p.gear)))return 0;
  if(!p.loot.every(known)||mass(p.loot)+(insurable(p.safe)?items[p.safe][2]:0)>p.max+EPS)return 0;
  loot.push(...p.loot);
  save.gear=p.gear.filter(k=>k!=='ammo');save.wins++;
  if(loot.includes('core')){
   bonus=hard?8000:4000;if(!save.cleared.includes(id))save.cleared.push(id);
  }
  save.cash+=bonus;
 }
 if(insurable(p.safe))loot.push(p.safe);
 if(win)save.record=Math.max(save.record,value(loot)+bonus);
 save.stash.push(...loot);save.kills+=p.kills;
 receipts.set(p,receipt);save.pending=null;
 return bonus;
}
return {weapons,items,maps,stats,trade,fresh,deploy,settle,price,value,mass,has,start,layout,clear,trace,los,near,exitIndex,tick,action,finish,rng,clamp,dist,wrap};})();
if(typeof module!=='undefined')module.exports=BW;
