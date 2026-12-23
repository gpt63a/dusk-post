/* Hand-lettered title, block type and HUD pictograms. */
(() => {
  'use strict';
  const {draw, sheet, rim} = Pixel;
  const indigo='#302039', paper='#fff6d6';
  function title() {
    const ink=sheet(123,28), {ctx,rect,path}=draw(ink);
    let x=0;
    const box=(a,b,w,h)=>rect(x+a,b,w,h,'white');
    const bar=(v,n=3)=>path(v.map((p,i)=>i%2?p:x+p),'white',n);
    // 晚: little sun, then the curved legs of 免
    box(0,4,9,3);box(0,5,3,19);box(6,5,3,17);box(1,11,7,3);box(1,19,7,3);
    bar([15,0,13,4,10,6]);box(15,2,9,3);bar([21,4,17,8]);
    box(11,8,17,3);box(11,9,3,8);box(25,9,3,8);box(11,15,17,3);
    bar([18,10,18,15,17,19,15,22,12,24,9,25]);
    bar([21,17,21,23,22,25,26,25,27,24,27,21]);
    // 风
    x=33;box(3,1,20,4);box(3,3,4,14);bar([3,15,2,21,0,24],4);
    bar([21,2,21,14,22,20,23,23,24,24,25,24,26,21],4);
    bar([9,8,12,11,15,15,18,20]);bar([17,7,15,12,12,17,8,22]);
    // 邮
    x=66;box(0,5,15,3);box(0,7,3,18);box(12,7,3,18);box(1,13,13,3);box(0,21,15,3);box(6,0,3,23);
    box(17,1,3,27);box(18,1,10,3);bar([25,3,24,7,22,10,25,13,26,16,26,18,24,20,21,20]);
    // 差
    x=99;bar([4,0,6,3]);bar([17,0,15,3]);box(1,4,22,3);box(2,9,20,3);
    box(0,14,24,3);box(10,6,4,10);bar([8,14,6,18,3,21,0,23]);box(8,19,15,3);box(13,20,4,7);box(5,25,19,3);
    ctx.globalCompositeOperation='source-atop';
    rect(0,0,123,28,'#fff9df');rect(0,16,123,8,'#ffecb3');rect(0,24,123,4,'#ffdb94');
    const mid=rim(ink,'#c45142',0,2);
    const outlined=rim(mid,indigo,2,1);
    const final=sheet(outlined.width+16,outlined.height+4);
    const d=draw(final);
    d.stamp(outlined,8,0);
    d.glint(2,8,2,'#fff7b9');d.glint(140,25,2,'#fff5a7');
    d.glint(7,32,3,'#fff7cd');d.glint(135,3,3,'#fff9cc');
    return final;
  }
  const small={D:[30,17,17,17,17,17,30],U:[17,17,17,17,17,17,14],S:[15,16,16,14,1,1,30],K:[17,18,20,24,20,18,17],P:[30,17,17,30,16,16,16],O:[14,17,17,17,17,17,14],T:[31,4,4,4,4,4,4]};
  function subtitle() {
    const im=sheet(105,9),d=draw(im);
    let x=20;
    for(const c of 'DUSK POST'){
      if(c===' '){x+=4;continue;}
      small[c].forEach((row,i)=>{for(let j=0;j<5;j++)if(row&(16>>j))d.dot(x+j,i+1,paper);});x+=8;
    }
    for(let i=0;i<2;i++){
      d.glint(i?92:12,4,3,'#ffdc80');
      d.rect(i?98:0,4,7,1,'#ffecba');
    }
    return rim(im,'#563449',1,1);
  }
  function buttonText(){
    const im=sheet(72,16),{rect,line,path}=draw(im);
    const b=(...p)=>rect(...p,indigo),l=(p)=>path(p,indigo,2);
    // 开 始 飞 行
    b(1,1,14,2);b(0,7,16,2);b(10,2,2,14);l([4,2,4,10,3,12,1,14]);
    l([21,0,19,9,23,13]);l([18,4,24,4,23,10,22,12,18,14]);
    l([28,0,26,5,32,5]);l([31,2,33,6]);b(26,8,8,2);b(26,9,2,7);b(32,9,2,7);b(27,13,6,2);
    l([38,1,44,1,44,6,45,10,47,13,49,14,51,14,51,12]);l([50,3,46,7,50,10]);
    l([60,0,56,4]);l([60,5,56,9]);b(59,8,2,8);b(63,1,8,2);b(62,6,10,2);l([67,7,67,14,65,14]);
    return im;
  }
  function icon(name, muted=false) {
    const im=sheet(20,20),{rect:r,poly:p,line:l,path:b,dot,oval:o,glint}=draw(im);
    const red='#d2423e', gold='#ffc147';
    switch(name){
      case 'sound':
        p([2,7,6,7,10,3,11,3,11,17,10,17,6,13,2,13],indigo);
        if(!muted){b([13,7,14,8,14,11,13,12],indigo,2);b([16,4,18,7,18,12,16,15],indigo,1);}
        else{l(13,7,17,11,red,2);l(17,7,13,11,red,2);}break;
      case 'help':b([4,6,4,4,6,2,11,2,13,4,13,7,9,10,9,11],indigo,3);r(9,15,3,3,indigo);break;
      case 'pause':r(4,3,4,14,indigo);r(12,3,4,14,indigo);break;
      case 'close':l(4,4,14,14,indigo,3);l(14,4,4,14,indigo,3);break;
      case 'play':p([4,2,6,2,17,9,17,10,6,18,4,18],indigo);break;
      case 'mail': case 'album':{
        if(name==='album'){r(4,1,16,14,indigo);r(5,2,14,12,'#dc674c');r(1,4,17,13,indigo);}
        const c=name==='mail'?'#ffd15c':'#fff4ce';
        r(0,5,19,13,indigo);r(1,6,17,11,c);r(1,15,17,2,'#efa95a');
        l(1,16,8,10,'#ba7047');l(17,16,10,10,'#ba7047');
        b([1,6,8,12,10,12,17,6],indigo);b([2,6,9,11,16,6],'#fffce5');
        o(9,12,2,2,red);r(8,11,2,1,'#ff9460');break;}
      case 'check':b([2,9,7,14,16,4],indigo,3);break;
      case 'back':b([10,4,4,10,10,16],indigo,2);r(5,10,12,2,indigo);break;
      case 'home':p([1,10,10,2,19,10,16,10,16,18,4,18,4,10],indigo);r(8,12,4,6,paper);break;
      case 'lock':o(10,8,5,6,indigo);o(10,8,3,4,'#fff1ce');r(3,8,15,10,indigo);r(9,11,3,4,gold);break;
      case 'again':b([3,9,4,6,7,4,12,4,15,7,15,12,12,15,7,15,5,13],indigo,2);p([0,4,8,10,1,11],indigo);break;
      case 'star':glint(10,10,7,indigo);glint(10,10,6,gold);break;
    }
    return im;
  }
  function replace(node,im){
    node.width=im.width; node.height=im.height;
    draw(node).stamp(im,0,0);
  }
  globalThis.PostType={title,subtitle,buttonText,icon,replace};
})();
