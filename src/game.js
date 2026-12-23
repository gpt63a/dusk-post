(() => {
  'use strict';
  const {draw,round,sheet,clamp,mod,seeded}=Pixel;
  const {plane,letter,cloud,ring}=PostSprites;
  const audio=PostAudio;
  const $=id=>document.getElementById(id);
  const game=$('game'), canvas=$('sky'), panel=$('dialog');
  const destinations=[
    ['蜜橘湾','海风吹开了信封，整座小镇都闻到了橘子香。'],
    ['青柠群岛','鲸鱼刚从窗下游过。我数了数，它背着七座岛。'],
    ['蔷薇岬','今天的晚霞像一枚邮票。我把它贴在了海平线上。'],
    ['星灯海','每当你的红飞机经过，海上的灯就多亮一盏。'],
    ['晨羽港','最后一封信写给你：辛苦啦，小邮差，回家吃早饭吧！']
  ];
  const key='dusk-post:v1';
  function load(){
    let raw={};
    try{raw=JSON.parse(localStorage.getItem(key))||{};}catch{/* An offline or private window can still play. */}
    return {sound:raw.sound!==false,records:destinations.map((_,i)=>{
      const entry=raw.records?.[i];
      return entry && Number.isInteger(entry.letters) && entry.letters>=0 && Number.isInteger(entry.combo)? {letters:entry.letters,combo:entry.combo}:null;
    })};
  }
  const save=load();
  function persist(){try{localStorage.setItem(key,JSON.stringify(save));}catch{/* In-memory save for this session. */}}
  const collected=()=>save.records.filter(Boolean).length;
  function suggested(){const i=save.records.indexOf(null);return i===-1?0:i;}
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let scene='title', flight=null, renderer, ctx, aspect=1, menuTime=0, animationTime=0;
  let selected=0, previousButton=null, down=false, pointer=null, noteUntil=0, completed=0;
  const sparks=[], random=seeded(51), cards=new Map(),heldKeys=new Set();
  const controls=['Space','ArrowUp','KeyW'];
  const replace=PostType.replace;
  document.querySelectorAll('[data-icon]').forEach(node=>replace(node,PostType.icon(node.dataset.icon)));
  replace($('logo'),PostType.title());replace($('wordmark'),PostType.subtitle());replace($('start-type'),PostType.buttonText());
  replace($('example-letter'),letter);replace($('example-ring'),ring);replace($('example-cloud'),cloud);
  function soundState(){
    audio.setEnabled(save.sound);
    replace($('sound').firstElementChild,PostType.icon('sound',!save.sound));
    const msg=save.sound?'关闭声音':'开启声音';
    $('sound').setAttribute('aria-label',msg);$('sound').title=msg+'（M）';
  }
  function size(){
    const w=Math.max(1,game.clientWidth),h=Math.max(1,game.clientHeight);
    aspect=w/h;
    // Keep gameplay in the same 360-high space at every device pixel ratio.
    const width=clamp(round(360*aspect),90,1920);
    if(flight)PostFlight.resize(flight,width/360);
    const route=flight?.route||0;
    if(renderer&&renderer.w===width&&renderer.menu===!flight&&renderer.route===route)return;
    canvas.width=width;canvas.height=360;ctx=draw(canvas);
    renderer=PostWorld.cache(width,route,!flight);
  }
  function clearInput(){down=false;heldKeys.clear();pointer=null;}
  function focus(node){node?.focus({preventScroll:true});}
  function change(next){
    clearInput();scene=next;
    game.dataset.scene=next;
    const modal=['album','arrival','pause','help'].includes(next);
    $('intro').hidden=!!flight||modal;
    $('topbar').hidden=modal;
    $('album').hidden=$('help').hidden=!!flight;
    $('pause').hidden=!flight;
    $('flight-info').hidden=!flight||modal;
    $('album-count').textContent=`${collected()}/5`;
    $('shade').hidden=!modal;
    $('instructions').hidden=next!=='help';$('paused').hidden=next!=='pause';
    $('collection').hidden=next!=='arrival'&&next!=='album';
    $('heading').textContent={help:'怎么玩',album:'我的明信片',pause:'飞行暂停',arrival:collected()===5?'五站集齐！':'平安送达！'}[next]||'';
    if(modal){
      panel.scrollTop=$('shade').scrollTop=0;
      focus(panel);
    }else if(document.activeElement instanceof HTMLElement){document.activeElement.blur();}
    audio.scene(next==='help'?'album':next,flight?.route||0);
    size();
  }
  function title(returnFocus=false){
    flight=null;sparks.length=0;change('title');
    if(returnFocus)focus(previousButton||$('start'));
  }
  function speak(text){$('status').textContent=text;}
  function note(text,duration){
    $('fly-note').textContent=text;noteUntil=animationTime+duration;
    $('fly-note').hidden=false;speak(text);
  }
  function start(route=suggested()){
    audio.unlock();sparks.length=0;flight=PostFlight.create(route,aspect);
    completed=0;
    $('route-label').textContent=`${route+1} / 5　${destinations[route][0]}`;
    $('total').textContent='/'+flight.total;
    $('pause-route').textContent=destinations[route][0]+' · 按住上升，松开下降';
    change('flight');audio.play('start');note('按住上升　·　松开下降',3.5);hud();
  }
  function pause(){if(scene==='flight'&&!flight.finished){change('pause');speak('飞行已暂停');}}
  function resume(){change('flight');note('按住上升　·　松开下降',1.6);}
  function dismiss(){if(scene==='pause')resume();else title(scene!=='arrival');}
  function showAlbum(route,arrived=false){
    selected=route;
    $('tabs').hidden=$('visit').hidden=arrived;
    $('arrival-actions').hidden=!arrived;
    $('next').textContent=route===4?'查看明信片':'下一站';
    const found=save.records[route];
    const total=PostFlight.create(route).total;
    for(const [i,n] of [...$('tabs').children].entries()){
      n.classList.toggle('done',!!save.records[i]);n.setAttribute('aria-pressed',i===route?'true':'false');
    }
    if(!cards.has(route)){
      const v=sheet(440,360), postcard=sheet(440,173),d=draw(v);
      PostWorld.cache(440,route,false).paint(d,4.2);
      d.stamp(PostIslands.island(1052,115,route%2?'port':'light'),277,140,.85);
      d.stamp(plane(.38),59,109,.85);
      draw(postcard).stamp(v,0,-86);cards.set(route,postcard);
    }
    replace($('view'),cards.get(route));$('postmark').hidden=!found;
    $('postmark').textContent=found?.letters===total?'全收集':'已送达';
    $('place').textContent=destinations[route][0];
    $('letter').textContent=found?destinations[route][1]:'飞到这座小岛，收下寄给你的明信片。';
    $('stats').textContent=arrived?`收信 ${flight.letters} / ${total}　·　最高连收 ${flight.bestCombo}`:
      found?`最多收信 ${found.letters} / ${total}　·　最高连收 ${found.combo}`:`已收到 ${collected()} / 5 张明信片`;
    $('visit').textContent=(found?'再飞一次':'飞往')+' · '+destinations[route][0];
  }
  function album(){
    selected=flight?.route??Math.max(0,save.records.findIndex(Boolean));flight=null;
    showAlbum(selected);change('album');
  }
  function arrive(){
    const {route,letters,bestCombo}=flight,prev=save.records[route];
    save.records[route]={letters:Math.max(letters,prev?.letters||0),combo:Math.max(bestCombo,prev?.combo||0)};
    persist();showAlbum(route,true);change('arrival');audio.play('stamp');
    speak(`${destinations[route][0]}已到达，收信 ${letters} 封。`);
  }
  function toggleSound(){save.sound=!save.sound;soundState();if(save.sound){audio.unlock();audio.play('click');}persist();}
  function button(id,fn){
    $(id).addEventListener('click',()=>{
      if(scene==='title'&&id!=='sound')previousButton=$(id);
      if(id!=='sound'){audio.unlock();audio.play('click');}fn();
      if(id==='sound'&&scene==='flight')$(id).blur();
    });
  }
  button('sound',toggleSound);button('start',()=>start());button('try',()=>start());button('pause',pause);
  button('help',()=>change('help'));button('dismiss',dismiss);button('album',album);
  button('resume',resume);button('home',()=>title());button('restart',()=>start(flight.route));
  button('visit',()=>start(selected));button('retry',()=>start(flight.route));
  button('next',()=>{if(flight.route===4)album();else start(flight.route+1);});
  destinations.forEach(([name],i)=>{
    const n=document.createElement('button');n.textContent=`0${i+1}`;n.className='chunk';n.setAttribute('aria-label',name);
    n.onclick=()=>{audio.play('click');showAlbum(i);};$('tabs').append(n);
  });
  $('shade').addEventListener('click',e=>{if(e.target===$('shade')&&scene!=='arrival')dismiss();});
  function onKey(e){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='KeyM'&&!e.repeat){toggleSound();return;}
    if(scene==='flight'&&!flight.finished){
      if(['KeyP','Escape'].includes(e.code)&&!e.repeat){e.preventDefault();pause();return;}
      if(controls.includes(e.code)&&!(e.target instanceof HTMLButtonElement&&e.code==='Space')){
        e.preventDefault();heldKeys.add(e.code);return;
      }
    }else if(scene==='title'){
      if(!(e.target instanceof HTMLButtonElement)&&['Space','Enter','ArrowUp'].includes(e.code)&&!e.repeat){
        e.preventDefault();start();if(e.code!=='Enter')heldKeys.add(e.code);
      }
    }else if(!$('shade').hidden){
      if(e.code==='Escape'&&!e.repeat){e.preventDefault();dismiss();return;}
      if(e.code==='Tab'){
        const btns=Array.from(panel.querySelectorAll('button, a[href]')).filter(b=>b.offsetHeight&&!b.disabled);
        if(!btns.length)return;
        const first=btns[0],last=btns.at(-1);
        if(e.shiftKey&&(e.target===first||e.target===panel)){e.preventDefault();focus(last);}
        else if(!e.shiftKey&&e.target===last){e.preventDefault();focus(first);}
      }
      if(!e.repeat&&!(e.target instanceof HTMLAnchorElement)&&(e.code==='KeyP'&&scene==='pause'||!(e.target instanceof HTMLButtonElement)&&['Enter','Space'].includes(e.code))){
        e.preventDefault();$({pause:'resume',arrival:'next',album:'visit',help:'try'}[scene]).click();
      }
    }
  }
  window.addEventListener('keydown',onKey);
  window.addEventListener('keyup',e=>heldKeys.delete(e.code));
  game.addEventListener('pointerdown',e=>{
    if(scene!=='flight'||e.target.closest('button')||e.button!==0||pointer!==null)return;
    e.preventDefault();audio.unlock();down=true;pointer=e.pointerId;
    try{game.setPointerCapture(pointer);}catch{/* pointerup is also bound to window */}
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,e=>{
    if(e.pointerId===pointer){down=false;pointer=null;}
  });
  game.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('blur',()=>{clearInput();pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();audio.setHidden(document.hidden);last=0;});
  window.addEventListener('resize',size);

  function hero(t){
    const w=renderer.w, narrow=aspect<=1;
    const s=narrow?Math.min(w/194,.895):clamp(w/393,1.02,1.94);
    const x=w*(narrow?.5:aspect<1.3?.728:.7),y=(narrow?170:138)+Math.sin(t*1.64)*4;
    const {ctx:c,rect,oval,line,glint,stamp}=ctx;
    // A dotted pen stroke loops behind the plane like a postal cancellation.
    const nodes=narrow?[[0,11],[-37,23],[-68,22],[-90,0],[-68,-18],[-50,-1],[-85,31],[-146,12]]:
      [[0,11],[-25,24],[-45,32],[-54,18],[-47,9],[-36,15],[-38,28],[-65,56]];
    const base=x-47*s,yy=y+9*s;
    c.globalAlpha=.9;
    for(let i=0;i<nodes.length-1;i++){
      const a=nodes[Math.max(i-1,0)],b=nodes[i],e=nodes[i+1],f=nodes[Math.min(i+2,nodes.length-1)];
      const steps=round(Math.hypot(e[0]-b[0],e[1]-b[1])*1.6);
      for(let j=0;j<steps;j++){
        const v=j/steps;
        const at=q=>.5*(2*b[q]+(e[q]-a[q])*v+(2*a[q]-5*b[q]+4*e[q]-f[q])*v*v+(-a[q]+3*b[q]-3*e[q]+f[q])*v*v*v);
        const phase=(i+v)*3.5-t*.6;
        if(mod(phase,1)<.55)rect(base+at(0)*s,yy+at(1)*s,Math.max(1,s),Math.max(1,s),'#fff6d2');
      }
    }
    c.globalAlpha=1;
    for(let i=0;i<5;i++){
      const q=mod(t*1.36+i*.3,1.5);c.globalAlpha=.89-q*.52;
      oval(x-(46+q*25)*s,y+(13+q*10)*s,(2+q*2)*s,(1.2+q*1.5)*s,'#fff4dc');
    }
    c.globalAlpha=1;
    for(const [a,b,r] of [[-39,-26,3],[-60,-13,2],[39,-27,2],[55,-17,3],[58,8,1],[-32,40,2]]){
      glint(x+a*s,y+b*s,r+round(Math.sin(t*2.4+a)*.6),'#fff9ce');
    }
    c.save();c.translate(round(x),round(y));c.rotate(-.073+Math.sin(t*1.37)*.028);stamp(plane(t),-60*s,-42*s,s);c.restore();
    // A few petals drifting across the lower corners.
    for(let i=0;i<17;i++){
      const u=mod(t*(9+i%5)+i*63,w+20)-10,v=289+22*Math.sin(t+i*14)+i%5*12;
      line(u,v,u+2,v-1,i%3===0?'#fd8755':'#ffda74');
    }
  }
  function burst(e){
    if(reduced.matches)return;
    const tones=e.type==='hit'?['#73557f','#ffbe65','#fff5cd']:e.type==='boost'?['#76ffe4','#dcfff3','#f4ff8b']:['#fffbe3','#ffb526','#ffea80'];
    const size=e.type==='letter'?10:e.type==='finish'?70:21;
    for(let i=0;i<size;i++){
      const a=random(0,Math.PI*2),v=random(28,e.type==='finish'?190:88);
      sparks.push({x:e.x,y:e.y,vx:v*Math.cos(a),vy:v*Math.sin(a)-(e.type==='finish'?72:0),life:random(.23,.6),tone:tones[i%3]});
    }
  }
  function hud(){
    const f=flight;
    $('count').textContent=f.letters;
    $('track').firstElementChild.style.transform=`scaleX(${f.distance/f.length})`;
    $('track').setAttribute('aria-valuenow',round(100*f.distance/f.length));
    $('combo').hidden=f.combo<2;$('combo').textContent=`连收 ×${f.combo}`;
    $('fly-note').hidden=animationTime>=noteUntil;
  }
  function renderFlight(t,dt){
    const {ctx:c,stamp,glint,oval,rect}=ctx,f=flight;
    const x=f.x,y=f.y;
    for(const item of f.items){
      const ix=item.x-f.distance,iy=item.y;
      if(item.used||ix<-35||ix>renderer.w+35)continue;
      if(item.type==='letter'){
        const v=iy+Math.sin(item.x*.1+t*4)*1.6;
        c.globalAlpha=.26;oval(ix,v,14,13,'#fff5b2');c.globalAlpha=1;
        stamp(letter,ix-11,v-11);
        if(Math.cos(t*3+ix)>.31)glint(ix+9,v-8,2,'#fffde9');
      }else if(item.type==='ring'){
        stamp(ring,ix-16,iy-25);
        for(let i=0;i<5;i++){const u=mod(t*36-i*7,28);rect(ix-u,iy+Math.sin(i*42)*12,3,1,'#a1ffef');}
      }else stamp(cloud,ix-28,iy-18+Math.sin(t*2)*1.25);
    }
    if(!f.finished){
      for(let i=0;i<8;i++){
        let n=mod(i*4+t*32,34);c.globalAlpha=.8-n/45;
        oval(x-23-n,y+6+Math.sin(i*5+t)*2-f.vy*n*.002,2+n/7,1+n/8,f.boost?'#78ffdf':'#fff6df');
      }
      c.globalAlpha=1;
    }
    if(f.boost>0){
      c.globalAlpha=.36;oval(x,y,38,28,'#aaffed');c.globalAlpha=1;
      for(let i=0;i<15;i++)rect(mod(i*71-t*289,renderer.w),mod(i*59,360),15,1,'#c3fff4');
    }
    c.save();c.translate(round(x),round(y));c.rotate(f.vy*.00138);
    if(f.hurt>0&&!reduced.matches&&Math.sin(t*26)>.2)c.globalAlpha=.58;
    stamp(plane(t),-34,-25,.56);c.restore();
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i];s.x+=(s.vx-f.speed*.43)*dt;s.y+=s.vy*dt;s.vy+=94*dt;s.life-=dt;
      if(s.life<=0){sparks.splice(i,1);continue;}
      c.globalAlpha=Math.min(1,s.life*6);glint(s.x,s.y,round(s.life*3),s.tone);
    }
    c.globalAlpha=1;
  }
  function advance(dt){
    for(const event of PostFlight.step(flight,dt,down||heldKeys.size>0)){
      burst(event);audio.play(event.type,event.combo);
      if(event.type==='hit')note('遇到乌云，稍微慢一点',1.3);
      if(event.type==='boost')note('顺风冲刺！',1.35);
      if(event.type==='finish')note('平安落地！',.8);
    }
    if(flight.finished){completed+=dt;if(completed>.82)arrive();}
    hud();
  }
  let last=0;
  function tick(now){
    const dt=last?clamp((now-last)/1000,0,.085):0;last=now;
    if(!document.hidden){
      if(scene==='flight'){animationTime+=dt;advance(dt);}
      if(!flight&&!reduced.matches)menuTime+=dt;
      const t=flight?animationTime:menuTime;
      renderer.paint(ctx,t,flight);
      if(flight)renderFlight(t,scene==='flight'?dt:0);else hero(t);
    }
    requestAnimationFrame(tick);
  }
  soundState();title();requestAnimationFrame(tick);
})();
