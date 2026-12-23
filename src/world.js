/* Palette studies for the five mail routes. The landscape is cached in
   independent layers so only the moving shapes are painted during play. */
(() => {
  'use strict';
  const {draw,sheet,round,mod,clamp,seeded,mix}=Pixel;
  const palettes=[
    { sky:['#5484c8','#91b8de','#ffac99','#ffd17c','#ffdc86'], cloud:['#a978a1','#dd8392','#fc9a83','#ffbf8c','#ffe4ab'],sea:['#ed8f75','#755691','#443d75'], ridge:['#e78c75','#bd6773','#814e72','#513758'],sun:'#fffaca',shade:'#fcac68'},
    { sky:['#257eb3','#5ec5d3','#89e4ce','#ffe1a6','#ffeab3'], cloud:['#508fba','#70bdcd','#a9e2df','#fff0c6','#fffce6'],sea:['#57b9b1','#2e96ae','#175f88'], ridge:['#85b8ac','#388d97','#366689','#273a63'],sun:'#fffbe3',shade:'#dfcd8b'},
    { sky:['#624d9b','#b577b2','#f78694','#ffa979','#ffd495'], cloud:['#664b8b','#945589','#e47586','#ff9a7e','#ffd08f'],sea:['#c56587','#694480','#342c5c'], ridge:['#d47a88','#a2507a','#783e6c','#483259'],sun:'#fff4bb',shade:'#fa825d'},
    { sky:['#14173e','#393776','#6255a2','#9c73b4','#ef94a3'],cloud:['#2c285e','#40377c','#634c94','#846aa7','#be91cb'],sea:['#745899','#303067','#191938'],ridge:['#855a9e','#5b4584','#363467','#241f47'],sun:'#fff4dc',shade:'#aec3ff'},
    { sky:['#4363a3','#979ddd','#f0a9c0','#ffcc8b','#fff4bb'],cloud:['#76649a','#bb80a2','#ee9c9f','#ffd399','#fff5c4'],sea:['#e88483','#5e608d','#303769'],ridge:['#b77e94','#8d608d','#56477c','#2d2d56'],sun:'#fffacc',shade:'#ffc26d'}
  ];
  function gradient(d,y0,y1,colors,w){
    for(let y=y0;y<y1;y++){
      const v=(colors.length-1)*(y-y0)/(y1-y0),i=Math.floor(v);
      d.rect(0,y,w,1,mix(colors[i],colors[i+1],v-i));
    }
  }
  // Eroded, sunlit edges on a cluster of cumulus clouds.
  function cloud(d,rng,x,y,w,h,pal,side=1){
    const {oval,rect,ctx}=d;
    ctx.save();ctx.translate(round(x),round(y));ctx.scale(side,1);
    const parts=[];
    for(let i=0;i<32;i++){
      const tx=rng(-.5,.5),ty=Math.pow(1-Math.abs(tx)*1.98,1.28);
      const ry=h*(.12+rng(.07,.26)*ty),rx=ry*rng(.9,2.25);
      const cy=-rng(.1,.78)*h*ty;
      parts.push([round(tx*w),round(cy),round(rx),round(ry)]);
    }
    parts.push([-w*.06,-h*.54,h*.41,h*.48],[w*.08,-h*.39,h*.38,h*.31]);
    for(const [a,b,rx,ry] of parts)oval(a,b,rx,ry,pal[4]);
    for(const [a,b,rx,ry] of parts)oval(a-2,b+Math.max(1,h*.045),rx,ry,pal[3]);
    for(const [a,b,rx,ry] of parts){
      const v=round(Math.max(2,ry*.32));oval(a-v,b+v,rx,ry*.92,pal[2]);
    }
    for(let i=0;i<21;i++){
      const tx=rng(-.48,.48),u=1-Math.abs(tx)*2,k=rng(.11,.34),v=h*k*u;
      oval(tx*w,-v*.47,v*1.9+4,v+1,pal[1]);
    }
    for(let i=0;i<24;i++){
      const tx=rng(-.45,.45),v=h*rng(.06,.2)*(1-Math.abs(tx));
      oval(tx*w,v*.2,v*1.8+5,v,pal[0]);
    }
    for(let i=0;i<38;i++){
      const a=rng(-.57,.57),v=rng(.04,.24)*h;
      rect(a*w,v,rng(4,w*.17),rng(1,3),pal[rng()<.5?1:0]);
    }
    ctx.restore();
  }
  function sky(w,p,route,menu){
    const c=sheet(w,360),d=draw(c),{ctx,rect,oval,dot,glint}=d, rng=seeded(867+route);
    const portrait=w<380, horizon=256;
    const sx=round(w*(portrait?.75:.758)),sy=route===3?104:menu?portrait?209:201:180;
    const radius=round(Math.min(38,w*.108)*(route===3?.67:1));
    gradient(d,0,horizon,p.sky,w);
    const halo=ctx.createRadialGradient(sx,sy,radius*.65,sx,sy,178);
    halo.addColorStop(0,p.sun+'cd');halo.addColorStop(.31,p.shade+'7d');halo.addColorStop(1,p.shade+'00');
    rect(0,0,w,256,halo);
    for(let i=0;i<w*(route===3?.62:.093);i++){
      const x=rng(0,w),y=rng(2,route===3?204:115);
      ctx.globalAlpha=rng(.25,.88);if(i%12===0)glint(x,y,1,p.sun);else dot(x,y,p.sun);
    }
    ctx.globalAlpha=1;
    for(let i=0;i<39;i++){
      const y=rng(55,249),x=rng(-12,w+7);
      ctx.globalAlpha=rng(.12,.35);rect(x,y,rng(4,49),rng(1,3),p.cloud[4]);
      rect(x+rng(-16,16),y+3,rng(3,28),1,p.cloud[4]);
    }
    ctx.globalAlpha=.2;oval(sx,sy,radius+5,radius+5,p.sun);ctx.globalAlpha=1;
    if(route===3){
      const moon=sheet(radius*2+1,radius*2+1),m=draw(moon);
      m.oval(radius,radius,radius,radius,p.sun);
      m.ctx.globalCompositeOperation='destination-out';
      m.oval(radius-8,radius-5,radius-3,radius-3,p.sun);
      d.stamp(moon,sx-radius,sy-radius);
    }
    else {
      oval(sx,sy,radius,radius,p.sun);
      for(let i=0;i<6;i++){
        ctx.globalAlpha=.23+i*.075;rect(sx-radius,sy+radius*(.22+i*.135),radius*2,1+(i>2),p.sky[3]);
      }
    }
    ctx.globalAlpha=1;
    gradient(d,horizon,360,p.sea,w);
    for(let y=horizon; y<360;y++){
      const delta=12+(y-horizon)*.55;
      ctx.globalAlpha=.36;
      rect(sx-delta+rng(-6,6),y,delta*2,1,p.shade);
      for(let j=0;j<w/30;j++){
        const x=rng(-30,w),l=rng(1,17);
        ctx.globalAlpha=rng(.09,.44);rect(x,y,l,1,p.sea[rng()<.55?2:0]);
      }
      ctx.globalAlpha=rng(.37,.98);rect(sx-delta+rng(-8,delta*1.7),y,rng(5,delta),1,p.sun);
    }
    ctx.globalAlpha=1;
    return {c,sx,sy};
  }
  function banks(w,p,route,menu){
    // Keep the ends of each cloud intact as the camera moves. The longest
    // route scrolls the sky by 166 pixels; the title sways by only four.
    const c=sheet(w+(menu?10:200),360),d=draw(c),rng=seeded(6061+route),pal=p.cloud;
    if(menu)d.ctx.translate(5,0);
    const size=Math.min(1.4,w/560);
    // Three staggered banks leave a quiet patch of sky behind the title.
    const specs=[[-.05,112,198,78],[.07,197,186,54],[.31,248,223,35],[.48,231,132,36],[.57,222,132,19],[.99,176,190,66],[1,65,149,66],[.88,79,115,17],[.1,71,116,16]];
    if(!menu)specs.push([.38,95,158,30],[.66,146,120,19]);
    for(const [u,v,b,h] of specs){
      cloud(d,rng,u*w,v+4*route-6,b*size,h*(.53+.47*size),pal,u<.52?1:-1);
    }
    if(!menu){
      cloud(d,rng,w+108,105,157,32,pal,-1);
      cloud(d,rng,w+161,207,204,66,pal,-1);
      cloud(d,rng,w+68,237,130,37,pal,-1);
    }
    for(let i=0;i<23;i++){
      const x=rng(-80,w),y=rng(177,248),l=rng(8,69);
      d.ctx.globalAlpha=rng(.25,.7);d.rect(x,y,l,1,pal[3]);d.rect(x+rng(1,15),y+2,l*.73,1,pal[4]);
    }
    d.ctx.globalAlpha=1;
    return c;
  }
  function mountains(w,p,layer,seed){
    const c=sheet(w,360),d=draw(c),rng=seeded(601*layer+seed+73);
    const y=260+layer*13,heights=[];
    const nx=Math.round(w/24),values=Array.from({length:nx},()=>rng(.05,1));
    let rough=0;
    for(let x=0;x<w;x++){
      const n=x/w,k=n*nx,i=Math.floor(k),frac=k-i;
      const ridge=values[i]*(1-frac)+values[(i+1)%nx]*frac;
      rough=rough*.77+rng(-1.4,1.4);
      const mask=clamp((Math.abs(n-.732)-.039)*8,0,1);
      const peak=(.22+ridge*.46+.15*Math.sin(18*n+3*layer)+.12*Math.cos(48*n+seed))*(1+.32*Math.cos(6.28*n));
      const h=round(Math.max(0,(65-layer*5)*peak*mask+rough));heights.push(h);
      const color=p.ridge[layer];
      d.rect(x,y-h,1,h,color);
      if(h>3&&x%3!==0)d.rect(x,y-h,1,rng(1,4),color);
      if(layer>0 && h>11 && rng()<.27){
        const hh=round(rng(2,7));d.rect(x,y-h-hh,1,hh,color);d.rect(x-1,y-h-hh+3,3,hh-1,color);
      }
      if(h>6){d.ctx.globalAlpha=.3;d.rect(x,y,1,h*rng(.11,.3),color);d.ctx.globalAlpha=1;}
    }
    for(let i=0;i<w*.24;i++){
      const x=Math.floor(rng(0,w)),h=heights[x];
      if(h<7)continue;
      const yy=round(y-rng(2,h*.65));
      d.ctx.globalAlpha=rng(.26,.81);d.rect(x,yy,rng(1,3),1,p.cloud[4]);
      if(layer===2&&i%2===0)d.rect(x,y+rng(3,10),rng(2,4),1,p.cloud[2]);
    }
    d.ctx.globalAlpha=1;
    return c;
  }
  function cache(w,route,menu){
    const p=palettes[route],base=sky(w,p,route,menu),clouds=banks(w,p,route,menu);
    const hills=[0,1,2].map(i=>mountains(w,p,i,route+1));
    const rng=seeded(324),twinkles=Array.from({length:round(w/14)},()=>[rng(6,w),rng(8,155),rng(0,7)]);
    const waves=Array.from({length:50},()=>[rng(-1,1),rng(258,360),rng(0,7)]);
    const assets={light:PostIslands.island(52,98,'light'),grove:PostIslands.island(41,64,'grove'),tiny:PostIslands.island(24,52,'house'),port:PostIslands.island(304,131,'port'),tower:PostIslands.island(125,66,'tower')};
    const left=menu?PostIslands.coast('left',4):null,right=menu?PostIslands.coast('right',3):null;
    const pad=menu?null:PostIslands.terminal();
    // Repeating layers support arbitrarily long flights on a narrow screen.
    function track(d,img,x){
      x=round(mod(x,w));d.stamp(img,-x,0);if(x)d.stamp(img,w-x,0);
    }
    function land(d,key,x,y,z,t,opacity=1){
      const img=assets[key];
      if(x<-img.width*z||x>w+img.width*z)return;
      d.ctx.globalAlpha=opacity;
      d.stamp(img,x-img.width*z/2,y-100*z,z);
      if(key==='light'||key==='tower'){
        const u=x+(key==='light'?1:0),v=y-(key==='light'?57:35)*z;
        d.ctx.globalAlpha=opacity*(.64+.3*Math.sin(t*1.9));d.glint(u,v,round(4*z),'#fffecb');
      }
      d.ctx.globalAlpha=1;
    }
    function paint(d,t,flight=null){
      const {ctx,stamp,glint,rect,line}=d,dist=flight?.distance||0;
      stamp(base.c,0,0);
      for(const [x,y,a] of twinkles){
        const k=Math.sin(t*1.6+a);if(k<.38)continue;
        ctx.globalAlpha=k*.87;glint(x,y,k>.91?2:1,p.sun);
      }
      ctx.globalAlpha=1;
      stamp(clouds,menu?Math.sin(t*.16)*4-5:-dist*.036,0);
      for(const [xx,yy,a] of waves){
        const k=.48+.46*Math.sin(t*2.5+a);ctx.globalAlpha=k;
        rect(base.sx+xx*(2+yy-217)+Math.sin(t+a)*3,yy,round(k*8),1,p.sun);
      }
      ctx.globalAlpha=1;
      for(let i=0;i<3;i++)track(d,hills[i],dist*[.065,.12,.19][i]);
      for(let i=0;i<5;i++){
        const x=w*.59+Math.sin(t*.17+i*.14)*14+(i-2)*10,y=192+Math.abs(i-2)*5+Math.cos(i+t)*2;
        const j=Math.sin(t*4+i*2)>0?1:-1;line(x-2,y-j,x,y,p.ridge[2]);line(x,y,x+2,y-j,p.ridge[2]);
      }
      if(menu){
        const s=Math.min(1,w/505);
        land(d,'tower',w*.492,248+Math.cos(t)*1.6,.53*s,t,.78);
        land(d,'grove',w*.135,197+Math.cos(t+.9)*2,.45*s,t,.71);
        land(d,'tiny',w*.87,126+Math.sin(t*.7)*2,.55*s,t,.82);
        land(d,'grove',w*.8,156+Math.cos(t+.8)*1.4,.32*s,t,.61);
        land(d,'light',w*(w<380?.83:.61),268+Math.sin(t*.84)*2,.86*s,t);
        const sc=clamp(w/620,.48,1.26);
        stamp(left,-26*sc,360-160*sc,sc);stamp(right,w-212*sc,360-160*sc,sc);
        const hx=w-212*sc+(240-69)*sc,hy=360-160*sc+round(83+.28*69+6*Math.sin(69/30)-57*1.23)*sc;
        ctx.globalAlpha=.74+.22*Math.cos(t*2);glint(hx,hy,3,p.sun);ctx.globalAlpha=1;
        for(let i=0;i<6;i++){
          const y=mod(t*7+i*6,38);ctx.globalAlpha=(1-y/38)*.58;
          d.oval(14*sc-y*.56+Math.sin(i+t)*1.6,360-(122+y)*sc,2+y*.11,2+y*.09,p.cloud[4]);
        }
        ctx.globalAlpha=1;
      }else{
        const sets=[['grove',53,190,.55],['port',261,224,.76],['tiny',459,123,.6],['light',626,253,.91],['grove',830,160,.81],['tower',941,199,.65]];
        for(let i=0;i<sets.length;i++){
          const [key,x,y,z]=sets[i];
          for(let xx=mod(x+route*162-dist*.34+120,1080)-120;xx<w+100;xx+=1080) land(d,key,xx,y+Math.sin(i+t*.84)*2,z,t,.68);
        }
        if(route>0){ctx.globalAlpha=[0,.09,.15,.19,.13][route];rect(0,0,w,360,p.sky[0]);ctx.globalAlpha=1;}
        if(flight){
          for(let k=0;k<9;k++){
            const x=135+k*436-dist*.68;
            land(d,k%2?'grove':'port',x,359+7*Math.sin(t*.69+k),1.25,t);
          }
          const end=flight.length-dist+flight.x-68;
          if(end<w+1){for(let x=end;x<w;x+=650)stamp(pad,x,230);}
        }
      }
    }
    return {paint,w,route,menu};
  }
  globalThis.PostWorld={cache,palettes};
})();
