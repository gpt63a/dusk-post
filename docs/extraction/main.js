'use strict';
// Breakwater · home, persistent loadouts and raid director
const $ = id=>document.getElementById(id), B=BW, I=B.items, M=B.maps;
const cash=n=>Number(n).toLocaleString('en-US'), pad=n=>String(n).padStart(2,'0');
const clock=t=>pad(Math.floor(Math.max(t,0)/60))+':'+pad(Math.floor(Math.max(t,0)%60));
const nameOf=k=>I[k][0], count=(a,k)=>a.filter(x=>x===k).length;
const unique=a=>Array.from(new Set(a));
const btn=(action,label,cls='',off=false)=>`<button type="button" data-do="${action}" class="${cls}" ${off?'disabled':''}>${label}</button>`;
const small=t=>`<small>${t}</small>`, tag=t=>`<kbd>${t}</kbd>`, section=(en,cn)=>`<div class="eyebrow">${en}</div><h2>${cn}</h2>`;
const sound=new Soundscape(), STORE='breakwater.camp.1', OPT='breakwater.prefs.1';
const settings={volume:65,sensitivity:50,quality:1,map:0,hard:false};
let save=B.fresh(), map=0, hard=false, page='deploy', modal='', market='全部', benchSlot='瞄具';
let field, demo, state=null, me=0, result=null, squad=null, lobby=null, timer, oldData=null, readOnly=false, ephemeral=false;
let aim=false, fire=false, tap=false, dragging=false, mouse=null, wantLock=false, last=0, accumulator=0;
const keys=new Set(), self=()=>state?.players[me], isLive=()=>self()?.state==='live';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function toast(msg,ms=2700){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=msg;timer=setTimeout(()=>$('toast').hidden=true,ms)}
function persist(){
 if(readOnly||ephemeral)return;
 try{
  if(localStorage.getItem(STORE)!==oldData){readOnly=true;toast('存档已在另一个页面更新，请刷新本页。',15000);return}
  const next=JSON.stringify(save);localStorage.setItem(STORE,next);oldData=next;
 }catch{ephemeral=true;toast('无法保存到浏览器，本次进度仅在本页有效。',10000)}
}
function preferences(){settings.map=map;settings.hard=hard;try{localStorage.setItem(OPT,JSON.stringify(settings))}catch{}}
function load(){
 try{
  oldData=localStorage.getItem(STORE);
  if(oldData){let s=JSON.parse(oldData);if(![s.stash,s.gear,s.cleared].every(Array.isArray)||!s.gear.some(k=>/^w[0-3]$/.test(k))||![...s.gear,...s.stash].every(k=>Object.hasOwn(I,k))||!Number.isFinite(s.cash))throw Error();save={...save,...s}}
  if(save.pending){if(Object.hasOwn(I,save.pending.safe))save.stash.push(save.pending.safe);save.pending=null;persist();toast('上次行动中断 · 仅保险格物资已回仓。',6500)}
 }catch{ephemeral=true;toast('本地存档不可用 · 临时模式，不会覆盖原档。',7500)}
 try{let s=JSON.parse(localStorage.getItem(OPT));if(s){for(let k of ['volume','sensitivity'])if(Number.isFinite(s[k]))settings[k]=B.clamp(s[k],0,100);if([.45,1,1.6].includes(s.quality))settings.quality=s.quality;if(Number.isInteger(s.map)&&M[s.map])map=s.map;hard=s.hard===true}}catch{}
 sound.volume(settings.volume/100);home();
}
const tabs={deploy:'行动',stash:'仓库',market:'市场',bench:'改枪台',record:'战绩'};
const hints={optic:'2× 放大',scope:'4× 放大',grip:'后坐 −38%',can:'枪声范围 15 m',brake:'后坐 −35% · 更响',mag:'弹容量 +50%',bag:'增加背负上限',plate:'吸收来袭伤害',kit:'止血 · 治疗跛行',ammo:'增加一匣备弹',key:'解锁西岸快艇',core:'安全带出可领额外赏金'};
const slots=['瞄具','枪口','下挂','弹匣'];
function detail(k){const w=B.weapons[+k[1]];return I[k][3]==='主武器'?`${w[1]} · ${w[3]} 伤害 / ${w[4]} 发`:hints[k]||I[k][3]}
const gunKey=g=>'w'+B.stats(g).i;
const equipped=(slot,g=save.gear)=>g.find(k=>I[k][3]===slot);
const quantity=(a,k)=>count(a,k)>1?` ×${count(a,k)}`:'';
function graphics(){
 if(!field){try{field=new Field($('world'));field.quality=settings.quality;field.resize()}catch(e){console.error(e);toast('无法启动 WebGL 2，请在桌面浏览器开启硬件加速。',10000);return false}}
 return true;
}
function setWorld(id,g){if(!graphics())return false;field.set(id);field.weapon(g);field.resize();return true}
function home(next=page){
 page=next;const bench=page==='bench',g=save.gear;
 document.body.className=page;$('home').hidden=false;$('hud').hidden=true;
 $('nav').innerHTML=Object.entries(tabs).map(([k,t])=>btn('page:'+k,t,page===k?'on':'')).join('');
 $('account').innerHTML=`<b class="money">₡ ${cash(save.cash)}</b>`+btn('help','操作','bare')+btn('settings','设置','bare');
 let html='';
 if(page==='deploy'){
  const m=M[map],gun=gunKey(g);
  html=`<div class="hero"><div class="eyebrow">EXTRACTION &nbsp; / &nbsp; 01 — 05</div><h1>防波堤</h1><div class="wordmark">BREAKWATER</div><p>搜集物资，夺回黑匣子。<br>在封锁前，从北堤或西岸撤离。</p>${btn('help','<span class="accent">▸</span> &nbsp; 行动指南 &nbsp; '+tag('?'),'bare guide')}</div>
  <div class="console"><div class="rail"><span><i class="led"></i> ${lobby?esc(lobby.text):'单兵待命'}　 <b>${nameOf(gun)}</b>　${g.includes('plate')?'已穿甲':'无护甲'} · 急救包 ×${count(g,'kit')}</span>${btn('page:stash','调整装备　↗','bare')}</div>
  <div class="launchbar">${btn('maps',small('01　/　行动区域')+`<strong>${m[0]}　<em>${m[2]}</em></strong>`,'select')}
  ${btn('difficulty',small('02　/　威胁等级')+`<strong>${hard?'高危':'标准'}　<em>${hard?'03:55':'06:00'}</em></strong>`,'select')}
  ${btn('team',small('03　/　小队')+`<strong>${lobby?'双人合作':'单人行动'}</strong>`,'select')}
  ${btn(lobby?'team':'play',`<b>${lobby?'返回小队':'开始行动'}</b> <span>⟶</span>`,'primary launch')}</div></div>`;
 }else if(page==='stash'){
  html=`${section('01 / INVENTORY','仓库')}<div class="columns"><section><h3>出战装备 <em>${B.mass(g).toFixed(1)} kg</em></h3>${itemRows(g,'gear')}<p>出战会带上左栏全部装备。阵亡时，只有保险格里的物资能带回来。灰雀 9 永久免费。</p></section><section><h3>安全仓库 <em>${save.stash.length} 件</em></h3>${itemRows(save.stash,'stash')}</section></div>`;
 }else if(page==='market'){
  const choices=Object.keys(I).filter(k=>I[k][1]&&!['回收物','任务物'].includes(I[k][3]));
  const filter=k=>I[k][3]==='主武器'?'武器':slots.includes(I[k][3])?'配件':'补给与护具';
  html=section('02 / EXCHANGE','物资市场')+`<div class="filters">${['全部','武器','配件','补给与护具','出售'].map(t=>btn('filter:'+t,t,t===market?'on':'')).join('')}</div>${market==='出售'?itemRows(save.stash,'sell'):`<div class="goods">${choices.filter(k=>market==='全部'||market===filter(k)).map(k=>`<article>${small(I[k][3]+'　 /　'+I[k][2]+' kg')}<h3>${nameOf(k)}</h3><p>${detail(k)}</p>${btn('buy:'+k,'购入　₡ '+cash(I[k][1]),'buy',I[k][1]>save.cash)}</article>`).join('')}</div>`}<p>买入后存放于安全仓库，需在仓库装备。带回物资可在「出售」兑换现金。</p>`;
 }else if(bench){
  if(!demo||demo.id!==map){demo=B.start(map,[g.slice()],99);if(!setWorld(map,g)){demo=null;return home('stash')}}else field.weapon(g);
  const gun=B.stats(g),k=gunKey(g);
  html=`<aside>${section('03 / WORKBENCH',nameOf(k))}${small(B.weapons[gun.i][1]+'　 /　'+B.mass(g).toFixed(1)+' kg 全装')}<div class="stats">${[['伤害',gun.dmg],['弹容量',gun.cap],['射速',Math.round(60/gun.delay)+' RPM'],['后坐',Math.round(gun.kick*1000)+' mrad'],['声距',gun.noise+' m'],['倍率',gun.zoom+'×']].map(([a,b])=>`<div>${small(a)}<b>${b}</b></div>`).join('')}</div>${btn('page:stash','仓库换枪　↗')}</aside>
  <section class="fittings"><div class="filters">${slots.map(t=>btn('slot:'+t,t,t===benchSlot?'on':'')).join('')}</div>${Object.keys(I).filter(k=>I[k][3]===benchSlot).map(k=>`<div class="row"><span><b>${nameOf(k)}</b>${small(detail(k))}</span>${g.includes(k)?btn('off:'+k,'已装 · 卸下','on'):save.stash.includes(k)?btn('equip:'+k,'安装'):btn('fit:'+k,'购装 ₡ '+cash(I[k][1]),'buy',I[k][1]>save.cash)}</div>`).join('')}</section>`;
 }else{
  html=section('04 / SERVICE RECORD','行动档案')+`<div class="stats big">${[['出击',save.runs],['撤离',save.wins],['击倒',save.kills],['单局最高价值','₡ '+cash(save.record)]].map(([a,b])=>`<div>${small(a)}<b>${b}</b></div>`).join('')}</div><h3>黑匣子回收记录</h3>${M.map((m,i)=>`<div class="row"><b>${m[0]}</b><span class="${save.cleared.includes(i)?'green':''}">${save.cleared.includes(i)?'✓ 已回收':'尚未回收'}</span></div>`).join('')}<p>进度保存在本浏览器，清除站点数据将重置游戏。</p>`;
 }
 const back=page==='deploy'?'':btn('page:deploy','←　返回行动','back');
 $('panel').innerHTML=html+back;$('panel').scrollTop=0;
}
function itemRows(items,mode){return unique(items).map(k=>{
 const usable=!['回收物','任务物'].includes(I[k][3]);
 return `<div class="row"><span><b>${nameOf(k)}${quantity(items,k)}</b>${small(detail(k))}</span><div>${mode==='gear'?(k==='w0'?small('常备'):btn('off:'+k,'卸下')):(usable&&mode!=='sell'?btn('equip:'+k,'装备'):'')+btn('sell:'+k,'卖 ₡'+cash(B.price(k)),'sell')}</div></div>`
}).join('')||'<p>暂无物品</p>'}
// Tactical chart uses the simulation's collision geometry, not a separate hand-drawn map.
function chart(id,s,p){
 const x=n=>n+45,z=n=>n+50;
 let svg=`<svg class="chart" viewBox="-4 -4 98 108" role="img" aria-label="战术平面图"><path fill="#102023" stroke="#3a5152" stroke-width=".4" d="M0 0h90v100H0z"/>`;
 for(let i=10;i<100;i+=10)svg+=`<path d="M0 ${i}h90 M${i} 0v100" stroke="#273b3d" stroke-width=".26"/>`;
 for(let b of s?.b||B.layout(id))svg+=`<rect x="${x(b.x)-b.w/2}" y="${z(b.z)-b.d/2}" width="${b.w}" height="${b.d}" fill="${b.h>1.5?'#657679':'#435556'}"/>`;
 if(s){
  for(let c of s.crates)if(c.list.length)svg+=`<rect width="${c.vault?4:1.6}" height="${c.vault?4:1.6}" x="${x(c.x)-(c.vault?2:.8)}" y="${z(c.z)-(c.vault?2:.8)}" fill="${c.vault?'#ff9644':c.seen?'#798884':'#f7d48b'}"/>`;
  s.exits.forEach((e,i)=>{svg+=`<circle cx="${x(e.x)}" cy="${z(e.z)}" r="3.6" stroke-width=".65" stroke="#7afcd1" fill="#32675c"/><text text-anchor="middle" font-size="4" font-weight="bold" fill="white" x="${x(e.x)}" y="${z(e.z)+1.4}">${i?'B':'A'}</text>`});
  for(let a of s.players)if(a.state==='live')svg+=`<path transform="translate(${x(a.x)} ${z(a.z)}) rotate(${a.yaw*180/Math.PI})" d="M0 -4L2.8 2.5 0 1.4 -2.8 2.5Z" fill="${a===p?'white':'#42c6fa'}" stroke="#080e10" stroke-width=".45"/>`;
 }
 return svg+'</svg>';
}
function release(){keys.clear();fire=tap=aim=dragging=false;mouse=null}
function unlock(){wantLock=false;if(document.pointerLockElement)document.exitPointerLock()}
function lock(){
 if(!isLive()||modal||document.pointerLockElement||wantLock)return;
 try{wantLock=true;const then=$('world').requestPointerLock();then?.catch(()=>{wantLock=false})}catch{wantLock=false}
}
function show(id,heading,body,cls=''){
 const o=$('overlay'),old=modal===id?o.firstElementChild?.scrollTop||0:0;
 if(modal!==id){release();modal=id;unlock()}
 o.hidden=false;o.className=cls;
 o.innerHTML=`<section class="dialog"><div class="dialogtop"><h2>${heading}</h2>${id==='result'?'':btn('close','✕','close')}</div>${body}</section>`;
 o.firstElementChild.scrollTop=old;
}
function hide(resume=true){
 modal='';$('overlay').hidden=true;$('overlay').replaceChildren();
 if(isLive()&&resume){last=performance.now();sound.pause(false);lock()}
}
function maps(){show('maps','选择战区',`<div class="mapgrid">${M.map(([name,en,weather,color,,level,bots],i)=>btn('map:'+i,`<div style="--sky:${color}">${small('0'+(i+1)+' / '+en)}${chart(i)}<b>${name}</b><p>${weather}</p><span class="threat">${'▰'.repeat(i+1)}${'▱'.repeat(4-i)}</span>${save.cleared.includes(i)?'<span class="green"> ✓</span>':''}</div>`,map===i?'chosen':'')).join('')}</div><p>威胁从左至右递增。首次行动推荐雾港十三号。每张地图的物资、巡逻路线会随战局变化。</p>`,'wide')}
function how(){
 show('help','行动指南',`<p class="intro">在出生点按 <b>F</b> 搜索，进度满后再按 <b>F</b> 拾取。看向正前方，解决巡逻兵，沿中央通道向北。进入绿色撤离区，坚持 <b>5 秒</b>。</p>
 <div class="keygrid">${[['W A S D','移动'],['鼠标','转身 · 瞄准'],['左键 / 右键','射击 / 开镜'],['R / H','换弹 / 急救'],['Shift / C','按住冲刺 / 蹲伏'],['F','搜索 / 拾取一件'],['Tab','背包 · 保险格'],['M','战术地图'],['Esc / P','暂停 / 菜单'],['方向键 / 空格','调整视角 / 射击']].map(([a,b])=>`<span>${tag(a)} ${b}</span>`).join('')}</div><p>黄色箱子存放物资，橙色目标箱有黑匣子和快艇密钥，打开会触发警报。任务可选，撤离后到仓库出售物资。阵亡、断线或超时将丢失未保险的随身物品。</p><p>鼠标未锁定时，可拖动视角或用方向键。建议电脑键鼠、立体声耳机。按 Esc 退出鼠标锁定。</p>${btn('close',isLive()?'继续行动':'知道了','primary')}`)
}
function options(){show('settings','设置',`<div class="options">${[['volume','总音量'],['sensitivity','鼠标灵敏度']].map(([k,t])=>`<label>${t}<input type="range" min="0" max="100" data-setting="${k}" value="${settings[k]}"><output>${settings[k]}</output></label>`).join('')}<h3>渲染分辨率</h3><div class="filters">${[.45,1,1.6].map((v,i)=>btn('quality:'+v,['性能','均衡','精细'][i],settings.quality===v?'on':'')).join('')}</div><p>调低分辨率可提升帧率。音量和灵敏度会自动保存。</p>${btn('full',document.fullscreenElement?'退出全屏':'切换全屏')} ${btn('close','确定','primary')}</div>`)}
function pause(){if(!isLive())return;show('pause',squad?'小队行动中':'已暂停',`<p>${M[state.id][0]}　 /　${clock(state.left)}　${squad?'联机时战局不会暂停':''}</p><div class="actions">${btn('close','继续行动','primary')}${btn('help','操作')}${btn('settings','设置')}${btn('abandon','放弃行动','danger')}</div>`);if(!squad)sound.pause(true)}
function backpack(){let p=self(),c=state.crates[B.near(state,p)];show('pack','战术背包',`<div class="columns"><section><h3>携带 ${B.mass([...p.loot,...(p.safe?[p.safe]:[])]).toFixed(1)} / ${p.max} kg</h3>${p.loot.map((k,i)=>`<div class="row"><span><b>${nameOf(k)}</b>${small(I[k][2]+' kg · ₡ '+cash(B.price(k)))}</span><div>${['kit','ammo'].includes(k)?btn('supply:'+i,'转为补给'):''}${I[k][2]<=1?btn('safe:'+i,'保险'):''}${btn('drop:'+i,'丢弃','sell')}</div></div>`).join('')||'<p>还没拾取任何物品。</p>'}<h3 class="green">保险格　${p.safe?nameOf(p.safe):'空'}</h3><p>仅限一件 ≤ 1 kg 的物品。换入时原物品回到背包。</p></section>
 <section><h3>${c?.body?'敌方装备':c?.vault?'目标箱':'附近物资'}</h3>${c?.seen?c.list.map((k,i)=>`<div class="row"><span><b>${nameOf(k)}</b>${small(I[k][2]+' kg · ₡ '+cash(B.price(k)))}</span>${btn('take:'+i,'拾取')}</div>`).join(''):c?btn('search',p.wait?'搜索中…':'开始搜索','',!!p.wait):'<p>靠近物资箱或被击倒的敌人。</p>'}<h3>随身装备</h3><p>${unique(p.gear).map(k=>nameOf(k)+quantity(p.gear,k)).join('　')}</p></section></div>${btn('close','返回战局　Tab','primary')}<p class="warn">背包打开时战斗仍在继续。</p>`,'wide tactical')}
function tactical(){let s=state,p=self();show('mapview','战术地图',`<div class="mapview">${chart(s.id,s,p)}<div>${small('N ↑　 /　'+clock(s.left))}<h3>${M[s.id][0]}</h3><p>▲ 你的位置　 <span class="accent">▪ 物资</span><br><span style="color:#ff9644">■ 目标箱</span>　${squad?'蓝色为队友':''}</p><h3 class="green">A　北堤索降</h3><p>无条件撤离</p><h3 class="green">B　西岸快艇</h3><p>携带快艇密钥</p><p>站在绿色区内满 5 秒，离开会重置。<br>地图打开时战斗仍在继续。</p>${btn('close','返回　M','primary')}</div></div>`,'wide tactical')}
// Rooms use the same fixed-step simulation as solo. No network is opened in solo.
function team(){
 let g=save.gear,body=`<p>${M[map][0]}　·　${hard?'高危':'标准'}　/　${nameOf(gunKey(g))}</p>`;
 if(!lobby){body+=`<p>先选好地图、难度和配装。由一人创建房间，另一人在自己的设备输入房间码并准备。实际战区由房主决定。</p><div class="actions">${btn('host','创建房间','primary')}<input id="code" autocomplete="off" maxlength="12" placeholder="输入房间码" aria-label="房间码">${btn('join','加入')}</div>`}
 else {let {phase,text,code,host,locked}=lobby;body+=`<h3 class="green">${esc(text)}</h3>${code?`<div class="roomcode">${esc(code)}</div>`:''}<div class="actions">${host?btn('launch','小队出发','primary',phase!=='ready'):btn('ready',locked?'已准备':'确认装备并准备','primary',phase!=='connected'||locked)}${btn('leave','离开小队')}</div>`}
 body+=`<p>双人合作 · 测试版。仅和信任的好友分享房间码。房间使用第三方信令与浏览器点对点连接，部分网络可能无法直连。联机中不会暂停，断线按行动失败结算。单人模式无需联机服务。</p>`;show('team','双人小队',body)
}
function disconnect(){const prev=squad;squad=null;lobby=null;prev?.close()}
function connect(host){
 const code=host?'':$('code').value.trim().toUpperCase();if(!host&&!code)return toast('请输入队友的房间码');
 if(typeof Squad!=='function'||typeof Peer!=='function')return toast('联机服务暂时不可用，单人模式不受影响');
 if(!graphics())return;disconnect();
 lobby={host,phase:'connecting',code,text:'正在连接…',locked:false};team();
 const room=squad=new Squad({
  status(phase,text,code){if(room!==squad||state)return;Object.assign(lobby,{phase,text,code:code||lobby.code});if(modal==='team')team();home('deploy')},
  start(s,id){if(room!==squad)return;begin(s,id)},
  frame(s){if(room!==squad||!state)return;state=s;consume();if(result&&me===0&&result.waiting&&s.players[1].state!=='live'){result.waiting=false;summary()}},
  lost(msg){if(room!==squad)return;disconnect();if(isLive()){B.finish(state,self(),'dead');consume()}else if(result){result.waiting=false;summary()}else{hide();home('deploy')}toast(msg||'与队友断开连接',5500)}
 });
 if(host)room.host();else room.join(code)
}
function begin(s,id){
 const p=s.players[id];if(!setWorld(s.id,p.gear))return;
 state=s;me=id;result=null;B.deploy(save);persist();release();hide(false);
 $('home').hidden=true;$('hud').hidden=false;document.body.className='raid';
 sound.open();sound.scene(s.id);sound.pause(false);last=performance.now();accumulator=0;
 lock();paint();field.render(state,p,.016,false,false);
 toast(`${M[s.id][0]}　/　F 搜索物资，再按 F 拾取　·　M 地图`,3800)
}
function act(name,i=0){
 if(!isLive())return;if(squad)squad.action(name,i);else{if(name==='quit')B.finish(state,self(),'dead');else B.action(state,self(),name,i);consume()}
}
function consume(){
 const p=self();if(!p)return;
 for(const e of state.events){sound.event(e,p,state);field.effect(e)}state.events.length=0;
 if(save.pending&&save.pending.safe!==p.safe){save.pending.safe=p.safe;persist()}
 if(p.state!=='live'&&!result){
  const win=p.state==='out',bonus=B.settle(save,p,state.id,state.hard),loot=win?[...p.loot]:[];
  if(p.safe)loot.push(p.safe);persist();
  result={win,loot,bonus,kills:p.kills,time:state.t,waiting:!!squad&&!me&&state.players[1].state==='live'};
  $('toast').hidden=true;$('hud').hidden=true;sound.scene(-1);summary()
 }
}
function summary(){
 const {win,loot,bonus,kills,time,waiting}=result;
 show('result',win?'撤离成功':self().state==='time'?'封锁超时':'行动失败',`<div class="eyebrow ${win?'green':'red'}">${win?'EXTRACTED':'MISSING IN ACTION'}　/　${M[state.id][0]}</div><div class="stats"><div>${small('作战时间')}<b>${clock(time)}</b></div><div>${small('击倒')}<b>${kills}</b></div><div>${small('带回价值')}<b>₡ ${cash(B.value(loot)+bonus)}</b></div></div>
 <h3>${win?'入库物资':'保险格回收'}</h3><p>${unique(loot).map(k=>nameOf(k)+quantity(loot,k)).join('　')||'无'}</p>${bonus?`<p class="green">黑匣子赏金 + ₡ ${cash(bonus)} 已到账</p>`:''}<p>${win?'战利品已存入安全仓库，可在市场出售。':'未保险的装备和物资已丢失。可使用免费灰雀 9 再次出战。'}</p>${waiting?'<p class="warn">你是房主，队友仍在战斗，请保持页面开启。</p>':''}<div class="actions">${btn('return','返回营地','primary',waiting)}${btn('warehouse','查看仓库','',waiting)}</div>`,'summary');
}
function camp(next){if(result?.waiting)return;disconnect();state=null;me=0;result=null;demo=null;release();hide(false);home(next)}
function doTrade(op,k){
 if(lobby?.locked)return toast('已准备，请先离开小队再调整装备');
 if(op==='fit'){if(!B.trade(save,'buy',k))return toast('余额不足');op='equip'}
 if(!B.trade(save,op,k))return toast('操作未完成 · 检查库存、余额或携带上限');
 persist();const old=$('panel').scrollTop;home();$('panel').scrollTop=old;
 toast(nameOf(k)+'　'+({buy:'已购入仓库',sell:'售出　+ ₡ '+cash(B.price(k)),equip:'已装备',off:'已卸下'})[op],1450)
}
function command(a,k){
 if(readOnly&&['play','launch','ready','host','join','fit','buy','sell','off','equip'].includes(a))return toast('另一页正在使用此存档，请关闭其他游戏页并刷新');
 switch(a){
  case 'page':return home(k);
  case 'filter':market=k;return home();
  case 'slot':benchSlot=k;return home();
  case 'buy':case 'sell':case 'fit':case 'equip':case 'off':return doTrade(a,k);
  case 'maps':return maps();
  case 'map':map=+k;preferences();hide();return home();
  case 'difficulty':return show('difficulty','威胁等级',`<div class="choices">${btn('mode:0','<b>标准　06:00</b><p>正常巡逻密度　·　黑匣子赏金 ₡ 4,000</p>',!hard?'chosen':'')}${btn('mode:1','<b>高危　03:55</b><p>增援部队，交火更凶猛　·　黑匣子赏金 ₡ 8,000</p>',hard?'chosen':'')}</div>`);
  case 'mode':hard=!!+k;preferences();hide();return home();
  case 'help':return how();case 'settings':return options();
  case 'quality':settings.quality=+k;if(field){field.quality=+k;field.resize()}preferences();return options();
  case 'full':return (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())?.then(options).catch(()=>toast('本浏览器未允许全屏'));
  case 'team':return team();case 'host':case 'join':return connect(a==='host');
  case 'leave':disconnect();hide();return home('deploy');
  case 'ready':lobby.locked=true;squad.ready(save.gear.slice());return team();
  case 'launch':return squad.launch(map,hard,save.gear.slice());
  case 'play':return begin(B.start(map,[save.gear.slice()],Date.now()>>>0,hard),0);
  case 'close':return hide();
  case 'abandon':return show('confirm','确定放弃行动？',`<p>本次按阵亡结算，除保险格外所有随身装备与物资都会丢失。</p><div class="actions">${btn('close','继续行动','primary')}${btn('quit','确认放弃','danger')}</div>`);
  case 'quit':sound.pause(false);return act('quit');
  case 'search':hide();return act('use');
  case 'take':case 'supply':case 'safe':case 'drop':act(a,+k);if(isLive())backpack();return;
  case 'return':case 'warehouse':return camp(a==='return'?'deploy':'stash');
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b||b.disabled||b.closest('[hidden]'))return;sound.open();sound.ui();command(...b.dataset.do.split(':'))});
document.addEventListener('input',e=>{let k=e.target.dataset.setting;if(!k)return;settings[k]=+e.target.value;e.target.nextElementSibling.textContent=settings[k];sound.volume(settings.volume/100);preferences()});
// Combat HUD: use the same north, exit radii, progress and item order as the simulation.
function write(id,html){let el=$(id);if(el._value!==html){el.innerHTML=html;el._value=html}}
function bar(n,c){return `<span class="meter"><i style="background:${c};width:${B.clamp(n,0,100)}%"></i></span>`}
function paint(){
 const s=state,p=self(),c=s.crates[B.near(s,p)],g=p.gun,ammo=p.rounds;
 const heading=(Math.round(p.yaw*180/Math.PI)+360)%360;
 const bearing=t=>B.wrap(Math.atan2(t.x-p.x,p.z-t.z)-p.yaw)*180/Math.PI;
 const nav=t=>`<span class="direction" style="transform:rotate(${Math.round(bearing(t))}deg)">↑</span> ${Math.ceil(B.dist(p,t))} m`;
 const vault=s.crates.find(v=>v.vault&&v.list.includes('core'));
 const hasKey=p.safe==='key'||p.loot.includes('key'),ally=s.players[1-me];
 write('headings',`<span>${['北','东北','东','东南','南','西南','西','西北'][Math.round(heading/45)%8]}　${String(heading).padStart(3,'0')}°</span><b class="${s.left<60?'red':''}">${clock(Math.ceil(s.left))}</b>`);
 write('objective',`${small(M[s.id][0]+'　 /　'+(s.hard?'高危':'标准'))}<div class="green">A　北堤索降　${nav(s.exits[0])}</div><div class="${hasKey?'green':''}">B　西岸快艇　${hasKey?nav(s.exits[1]):'需密钥'}</div><div class="accent">◇　黑匣子　${p.loot.includes('core')?'已携带':vault?nav(vault):'已转移'}</div>${ally?`<div class="blue">队友　${ally.state==='live'?nav(ally)+' · '+Math.ceil(ally.hp)+' HP':ally.state==='out'?'已撤离':'已离场'}</div>`:''}`);
 $('hurt').style.opacity=B.clamp(Math.max(p.hurt*2,(33-p.hp)/52),0,.92);
 $('cross').className=(p.aim?'ads ':'')+(p.sprint||p.wait?'inactive':'');$('hit').style.opacity=p.hit>0?'1':'0';
 write('notice',p.note>0?esc(p.notice):'');
 let prompt='';
 if(p.exit>0)prompt=`<b class="green">正在撤离　${(5-p.exit).toFixed(1)} s</b>${bar(p.exit*20,'#65efc0')}`;
 else if(p.wait>0)prompt=`${esc(p.work)}　${p.wait.toFixed(1)} s${bar((1-p.wait/p.span)*100,'#ffb562')}`;
 else if(c)prompt=tag('F')+' '+(c.seen?'拾取 '+nameOf(c.list[0])+'　'+tag('Tab')+' 选择物资':'搜索'+(c.body?'敌方装备':c.vault?'目标箱 · 会触发警报':'物资箱'));
 else if(B.exitIndex(s,p)===1&&!hasKey)prompt='快艇已锁定　·　需要密钥';
 else if(!ammo)prompt=p.reserve?tag('R')+' 换弹':'弹药耗尽 · 搜索备弹盒';
 write('interact',prompt);
 write('vitals',`<div class="red">${p.bleed?'流血　':''}${p.limp?'腿伤　':''}${p.bleed||p.limp?tag('H')+' 急救':''}</div><div><strong>+ ${Math.ceil(p.hp)}</strong>　护甲 ${Math.ceil(p.armor)}　${tag('H')} ×${count(p.gear,'kit')}</div>${bar(p.hp,p.hp<35?'#f76c58':'#eef5ec')}${bar(p.st,'#65e4c1')}`);
 write('bullets',`${small(nameOf('w'+g.i)+'　 /　击倒 '+p.kills)}<strong class="${ammo<6?'red':''}">${pad(ammo)}</strong> <span> / ${pad(p.reserve)}</span>　${tag('R')}`);
 write('keys',`${tag('Tab')} 背包　${tag('M')} 地图　${tag('P')} 菜单`);
}
const pressed=k=>+keys.has(k);
function look(dx,dy){if(!isLive()||modal)return;const p=self(),s=(.00045+.000034*settings.sensitivity)/(aim?Math.sqrt(p.gun.zoom):1);p.yaw=B.wrap(p.yaw+dx*s);p.pitch=B.clamp(p.pitch-dy*s,-1.38,1.38)}
function input(){
 const p=self();if(!p||!isLive())return {};
 if(!modal)look((pressed('ArrowRight')-pressed('ArrowLeft'))*13,(pressed('ArrowDown')-pressed('ArrowUp'))*11);
 const i={yaw:p.yaw,pitch:p.pitch,x:pressed('KeyD')-pressed('KeyA'),z:pressed('KeyW')-pressed('KeyS'),crouch:keys.has('KeyC')||keys.has('ControlLeft'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),aim,fire:fire||tap||keys.has('Space')};tap=false;return i;
}
addEventListener('keydown',e=>{
 if(e.target.tagName==='INPUT'&&e.code!=='Escape')return;
 const k=e.code;
 if(result)return;
 if(k==='Escape'||k==='KeyP'){
  if(e.repeat)return;if(modal)hide();else if(isLive())pause();return;
 }
 if(!isLive()){if(e.key==='?'&&!modal)how();return}
 if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='Tab'||k==='KeyM'){
  if(modal===(k==='Tab'?'pack':'mapview'))return hide();
  if(!modal||modal==='pack'||modal==='mapview')return k==='Tab'?backpack():tactical();
 }
 if(modal)return;
 if(k==='KeyF')act('use');else if(k==='KeyR')act('reload');else if(k==='KeyH')act('heal');else keys.add(k)
});
addEventListener('keyup',e=>keys.delete(e.code));
$('world').addEventListener('mousedown',e=>{
 if(!isLive()||modal)return;e.preventDefault();sound.open();lock();dragging=true;
 if(e.button===0)tap=fire=true;if(e.button===2)aim=true;
});
addEventListener('mouseup',e=>{if(e.button===0)fire=false;if(e.button===2)aim=false;if(!e.buttons)dragging=false});
addEventListener('mousemove',e=>{if(document.pointerLockElement||dragging)look(e.movementX,e.movementY)});
$('world').addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{wantLock=false;if(!document.pointerLockElement&&!modal&&isLive())pause();else if(document.pointerLockElement&&(!isLive()||modal))unlock()});
document.addEventListener('pointerlockerror',()=>{wantLock=false});
function blurGame(){release();if(isLive()&&!modal&&!squad)pause()}
addEventListener('blur',blurGame);document.addEventListener('visibilitychange',()=>{if(document.hidden)blurGame()});
addEventListener('resize',()=>field?.resize());
addEventListener('storage',e=>{if(e.key===STORE&&e.newValue!==oldData){readOnly=true;toast('另一个标签页更新了存档，请关闭本页或刷新。',10000)}});
let lastPanel='',nextChart=0;
function frame(now){
 const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now;
 const active=state&&(!result||result.waiting)&&(!modal||squad||modal==='pack'||modal==='mapview');
 if(active){
  accumulator+=dt;
  while(accumulator>=1/60){accumulator-=1/60;
   if(squad){if(isLive())squad.input(input());squad.tick(1/60)}
   else if(isLive()){B.tick(state,[input()],1/60);consume()}
   if(!state||(result&&!result.waiting))break;
  }
  if(isLive()){
   const p=self();sound.update(state,p);field.render(state,p,dt);paint();
   if(modal==='pack'){const c=state.crates[B.near(state,p)],stamp=[p.loot,p.safe,p.gear,!!p.wait,c?.seen,c?.list].join('|');if(lastPanel!==stamp){backpack();lastPanel=stamp}}
   if(modal==='mapview'&&now>nextChart){tactical();nextChart=now+450}
  }
 }else if(!state&&page==='bench'&&demo){demo.t+=dt;field.render(demo,demo.players[0],dt,true,true)}
 requestAnimationFrame(frame);
}
load();requestAnimationFrame(frame);
