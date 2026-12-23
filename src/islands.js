/* Original scenery: roofs, lights, airmail stations and wind-carved islands. */
(() => {
  'use strict';
  const {sheet, draw, round, seeded}=Pixel;
  const ink='#332541', wine='#8d3742', deep='#432945', plum='#663650', rose='#aa5360', hot='#ed6746', peach='#ffac59', ivory='#ffe8ae', white='#fff7d8';
  const leaf=['#262844','#323452','#345260','#54825b','#9aaf51','#f5ce60'];
  const flowers=['#f46b51','#ffb944','#fceba4','#ff9884'];
  function pine(d,x,y,h,c=leaf){
    const {poly:p,rect:r,line:l}=d;
    r(x-1,y-h*.68,3,h*.68,c[0]);
    for(let j=0;j<4;j++){
      const a=y-h+j*h*.165, w=round(h*(.11+j*.032)), b=a+h*.38;
      p([x,a,x+w,b-3,x+2,b-4,x+4,b,x-w,b-1],c[0]);
      p([x,a,x+w-1,b-6,x+1,b-8,x+1,b-5,x-w+3,b-5],c[1]);
      if(w>=5)l(x,a+1,x+w-2,b-7,c[2]);
    }
  }
  function bush(d,x,y,size,rng,c=leaf){
    const {rect,oval}=d;
    for(let j=0;j<8;j++){
      const bx=round(x+rng(-.72,.72)*size),by=round(y-rng(0,.6)*size);
      const rad=round(rng(.31,.65)*size);
      oval(bx,by,rad,rad*.86,c[1]);oval(bx,by-2,rad,rad*.75,c[2]);
      oval(bx+1,by-rad*.48,rad*.78,rad*.4,c[3]);
      for(let i=0;i<rad*1.6;i++){
        const h=rng(-.85,.85);
        rect(bx+h*rad,by-Math.sqrt(1-h*h)*rad+rng(-1,3),rng(1,4),rng(1,3),c[rng()<.78?4:5]);
      }
    }
  }
  function house(d,x,y,s=1,flip=false){
    const {ctx,rect:r,poly:p,path:b,line:l,oval:o}=d;
    ctx.save();ctx.translate(round(x),round(y));ctx.scale(flip?-s:s,s);
    // timber, plaster, eaves and a glowing round window
    r(-15,-21,32,21,ink);r(-14,-20,16,19,'#aa5350');r(2,-20,14,19,'#ffd083');
    p([1,-20,8,-31,16,-20],ivory);
    for(let i=-17;i<-2;i+=4)r(-14,i,15,1,'#844355');
    r(-13,-31,6,17,deep);r(-12,-30,3,7,rose);r(-14,-32,8,2,ink);r(-13,-32,6,1,peach);
    p([-20,-17,-10,-32,9,-32,20,-17,16,-17,8,-27,2,-17],ink);
    p([-18,-19,-9,-31,8,-31,0,-19],'#c3443a');
    p([-16,-21,-9,-31,8,-31,1,-21],hot);
    for(let i=0;i<4;i++)l(-10-2*i,-29+3*i,6-2*i,-29+3*i,'#b53a3b');
    for(let i=0;i<3;i++)l(-7+6*i,-30,-10+6*i,-25,'#ff8950');
    b([-9,-31,8,-31,18,-18],peach,2);l(8,-28,1,-18,white);
    o(8,-20,4,4,deep);o(8,-20,3,3,peach);o(8,-20,2,2,white);r(8,-22,1,5,rose);r(6,-20,5,1,rose);
    r(-12,-13,9,9,deep);r(-11,-12,7,7,'#ffac49');r(-11,-12,7,3,ivory);r(-8,-12,1,7,plum);r(-11,-9,7,1,plum);
    r(-13,-5,11,2,ink);r(-13,-5,10,1,peach);
    r(5,-13,8,13,plum);r(6,-12,6,11,deep);r(7,-11,4,4,'#ffa345');r(7,-11,4,2,white);r(10,-5,1,1,ivory);
    r(3,-15,13,3,ink);for(let i=0;i<6;i++)r(3+i*2,-15,2,3,i%2?white:hot);
    r(2,-1,14,2,'#9e5653');r(3,-1,12,1,ivory);
    ctx.restore();

  }
  function lighthouse(d,x,y,scale=1){
    const {ctx,rect:r,poly:p,line:l,oval:o}=d;
    ctx.save();ctx.translate(round(x),round(y));ctx.scale(scale,scale);
    p([-12,0,-7,-51,7,-51,12,0],deep);
    p([-11,0,-6,-50,6,-50,10,0],rose);
    p([-10,-1,-6,-50,2,-50,4,-1],ivory);
    p([-10,-1,-6,-50,-3,-50,-5,-1],white);
    for(let i=0;i<2;i++){
      const a=-44+i*23,w=6+i*2;
      p([-w,a,w,a,w+1,a+10,-w-1,a+10],'#ab3940');p([-w,a,1,a,2,a+10,-w-1,a+10],hot);l(-w,a,-w-1,a+9,'#ff8053',2);
    }
    for(let i=0;i<3;i++){r(-2,-42+i*11,3,5,deep);r(-2,-42+i*11,1,4,peach);}
    r(-3,-9,6,9,deep);r(-2,-7,3,7,plum);r(-11,-2,23,2,deep);
    r(-10,-52,21,3,ink);r(-9,-52,19,1,peach);r(-6,-62,13,10,ink);r(-5,-61,11,9,'#ff993f');r(-5,-61,7,8,'#ffdf66');r(-4,-61,3,8,white);r(1,-61,1,9,deep);
    r(-10,-57,21,1,plum);for(let i=-10;i<=10;i+=5)r(i,-57,1,6,plum);
    p([-9,-62,-3,-69,0,-70,3,-69,9,-62],ink);p([-7,-63,0,-70,7,-63],hot);l(-7,-63,-1,-69,peach);
    r(-9,-63,19,2,deep);r(0,-75,1,6,ink);o(0,-75,1,1,hot);
    ctx.restore();
  }
  function island(seed,w,kind){
    const rng=seeded(700+seed),im=sheet(w+30,184),d=draw(im);
    const {poly:p,rect:r,line:l,ctx}=d;
    ctx.translate(15,100);
    const h=Math.min(63,w*.53);
    // Floating basalt shelf. Long hanging columns break up the silhouette.
    for(let x=0;x<w;){
      const a=Math.sin(x/w*Math.PI),dx=round(rng(4,11)),dy=round((.6+.4*rng())*a*h+4);
      const c=rng();
      p([x,-2,x+dx,-2,x+dx,dy*.76,x+dx/2,dy,x,dy*.87],c>.65?deep:ink);
      p([x,-1,x+dx*.5,-1,x+dx*.3,dy*.72,x,dy*.9],c>.6?plum:deep);
      p([x,0,x+dx,0,x+dx*.5,dy*.3,x,dy*.4],c>.67?rose:plum);
      if(rng()<.3)r(x+1,dy+3,2,3,deep);
      x+=dx-1;
    }
    for(let i=0;i<14;i++){
      const x=rng(6,w-5),h=rng(8,30);
      pine(d,x,0,h);
    }
    if(kind==='light'){
      lighthouse(d,w*.52,-2);house(d,w*.78,-1,.83,true);
    }else if(kind==='port'){
      house(d,w*.37,-1,1.55);house(d,w*.65,0,.85);
      r(w*.8,-43,1,44,deep);p([w*.8+1,-42,w*.8+16,-39,w*.8+1,-35],hot);r(w*.8,-36,8,1,peach);
    }else if(kind==='tower'){
      lighthouse(d,w*.5,-2,.62);
    }else if(kind==='grove'){
      for(let i=0;i<6;i++)pine(d,rng(9,w-12),-1,rng(20,52));
    }else house(d,w*.53,-1,1,true);
    r(0,-1,w,5,leaf[1]);
    for(let x=0;x<w;x+=3){
      const h=round(rng(0,4));r(x,-h,4,h+4,leaf[3]);r(x,-h,4,2,leaf[5]);
      if(rng()<.23){const y=rng(8,26);l(x,1,x-1,y,leaf[3]);r(x-2,y-3,3,3,leaf[4]);}
    }
    for(let i=0;i<9;i++)bush(d,rng(1,w-1),1,rng(2,7),rng);
    return im;
  }
  function coast(side,seed){
    const im=sheet(240,160),d=draw(im),{rect:r,poly:p,line:l,oval:o,ctx}=d, rng=seeded(400+seed);
    if(side==='right'){ctx.translate(240,0);ctx.scale(-1,1);}
    function ground(x){return round(83+.28*x+6*Math.sin(x/30)+Math.max(0,x-120)*.2);}
    // Layered woodland and a bright grassy edge
    for(let i=0;i<24;i++){const x=rng(0,144);pine(d,x,ground(x),rng(27,85)*(1-x/225),['#37304f','#4c4161','#8d6264']);}
    for(let i=0;i<17;i++){const x=rng(0,132);bush(d,x,ground(x),rng(10,23),rng);}
    if(side==='left'){
      house(d,63,ground(63)-2,2);
      r(110,51,2,ground(110)-51,ink);r(110,51,1,ground(110)-51,peach);
      o(111,51,2,2,peach);p([112,54,136,59,127,62,132,66,112,65],wine);p([112,54,135,59,126,61,131,64,112,63],hot);r(114,55,3,9,ivory);
      // Roadside letter box
      const xx=139,yy=ground(139);
      r(xx-2,yy-18,5,19,ink);r(xx,yy-17,2,15,rose);r(xx-8,yy-29,18,16,ink);o(xx,yy-29,8,4,ink);
      r(xx-6,yy-28,14,13,'#ab3442');o(xx,yy-28,7,4,hot);r(xx,yy-28,8,13,hot);r(xx+1,yy-27,6,2,ink);r(xx+2,yy-22,5,3,ivory);
    }else{
      lighthouse(d,69,ground(69),1.23);house(d,105,ground(105),1.12,false);
    }
    for(let i=0;i<20;i++){
      const x=rng(0,196),y=ground(x);
      l(x,y-12,x,y,deep,3);l(x+1,y-12,x+1,y-3,rose);l(x,y-10,x+20,ground(x+20)-10,plum,2);
    }
    for(let x=0;x<240;x++){
      const y=ground(x)+round(rng(-2,2));r(x,y,1,160-y,leaf[0]);r(x,y,1,rng(7,16),leaf[2]);r(x,y,1,rng(3,7),leaf[3]);r(x,y,1,rng(1,4),leaf[5]);
    }
    for(let i=0;i<32;i++){
      const x=rng(0,214);bush(d,x,ground(x)+rng(9,25),rng(7,19),rng);
    }
    for(let i=0;i<9;i++){const x=rng(0,36);pine(d,x,ground(x)+8,rng(29,86));}
    for(let i=0;i<75;i++){
      const x=rng(0,220),y=ground(x)+rng(5,42),h=rng(5,15),c=flowers[Math.floor(rng(0,flowers.length))];
      l(x,y,x+3,y-h,leaf[4]);r(x+1,y-6,4,2,leaf[3]);r(x+2,y-h,3,2,c);r(x+3,y-h-1,1,1,ivory);
    }
    for(let i=0;i<12;i++){const x=rng(0,134);bush(d,x,166,rng(8,20),rng,['#201f39','#292540','#322948','#4e3754','#644354','#b56558']);}
    return im;
  }
  function terminal(){
    const a=sheet(652,152),d=draw(a),{rect:r,poly:p,line:l}=d,random=seeded(844);
    for(let i=0;i<45;i++)pine(d,random(140,650),86,random(19,65));
    house(d,174,86,2.2);lighthouse(d,257,86);house(d,307,86,1.45);house(d,360,86,.85,true);
    r(50,43,2,42,deep);p([52,43,78,47,75,52,52,50],hot);r(53,44,6,7,white);r(65,46,4,5,ivory);
    for(let i=0;i<65;i++)bush(d,random(130,650),88,random(3,11),random);
    r(2,87,650,65,deep);r(0,86,652,6,'#f0aa54');r(0,86,652,2,ivory);r(4,92,648,2,plum);
    for(let i=0;i<652;i+=19){l(i+7,95,i+1,105,rose,3);r(i+8,98,2,2,peach);}
    for(let i=0;i<54;i++)bush(d,random(0,652),133,random(10,30),random);
    return a;
  }
  globalThis.PostIslands={coast, island, terminal};
})();
