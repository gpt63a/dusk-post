/* The post plane and its passenger, drawn one layer at a time. */
(() => {
  'use strict';
  const {sheet,draw,rim,round}=Pixel;
  const ink='#311f38', wine='#732c43', rust='#a73238', red='#e74034', orange='#ff7042', sun='#ffba5e';
  const snow='#fff7dc', shade='#ecc1a2', deep='#343053', slate='#63557a', light='#c4b7b2';
  function aeroplane(frame, blink) {
    const im=sheet(128,88),{poly:p,rect:r,path:b,line:l,oval:o,dot,ctx}=draw(im);
    const wave=Math.sin(frame*Math.PI/4);
    // Far airfoil, wheel and struts
    p([74,53,94,41,105,41,106,44,97,56],ink);
    p([80,51,95,43,104,43,93,52],orange);l(93,45,103,45,red,2);
    l(87,64,93,75,ink,3);o(95,75,5,6,ink);o(96,75,3,4,deep);o(97,74,1,2,light);
    // A long ribbon with a swallowtail end
    const t=round(3*wave),t2=round(2*Math.cos(frame*Math.PI/4));
    p([56,34,45,34,35,29+t2,27,28+t2,14,31+t,7,29+t,10,34+t,6,37+t,15,39+t,28,36+t2,34,37+t2,44,42,56,43],ink);
    p([55,36,44,36,34,31+t2,27,30+t2,14,33+t,10,32+t,12,35+t,9,36+t,15,37+t,28,34+t2,34,35+t2,44,40,55,41],red);
    b([15,33+t,29,30+t2,34,31+t2,43,36,52,37],orange);
    b([26,34+t2,34,34+t2,43,39,50,40],rust);
    // Tailplane
    p([20,53,15,40,17,38,25,38,28,40,37,50,44,52],ink);
    p([21,51,17,41,18,40,24,40,34,51],red);r(19,41,6,2,orange);
    p([19,45,28,45,30,47,20,47],snow);
    // The rabbit's ears and small, turned-up aviator cap
    p([56,24,43,15,38,10,37,5,39,3,46,3,54,7,63,16],ink);
    p([55,21,43,13,40,9,39,6,40,5,46,5,53,9,62,18],snow);
    p([57,20,43,9,43,8,48,8,58,16],'#ff987b');
    p([61,16,51,6,51,2,53,0,58,0,62,3,68,14],ink);
    p([63,15,53,6,53,3,54,2,57,2,61,5,66,14],snow);
    l(56,5,63,13,'#f39882',2);
    o(63,28,17,16,ink);o(63,28,15,14,'#a65133');
    p([53,18,58,15,66,15,75,20,69,22,63,18,57,19],'#e99549');
    // Cream cheeks, pink blush and mouth
    o(70,31,13,12,ink);o(74,34,11,9,ink);o(69,32,13,10,snow);o(75,34,8,7,snow);
    p([58,30,65,27,63,36,67,39,77,40,74,42,64,42,58,38],shade);
    r(67,34,5,2,'#ff9c87');r(68,33,3,1,'#ffb28d');
    if(blink)b([72,31,74,30,76,31],ink);else{r(73,28,3,5,ink);dot(73,28,snow);}
    b([80,33,81,33,80,34,80,35,78,36,77,35],ink);dot(81,35,ink);
    // Leather earpiece, strap and brass goggles
    o(57,31,7,8,ink);o(57,31,5,6,'#8a4732');o(58,30,4,4,'#d88742');o(58,30,2,2,'#743537');r(57,28,3,1,sun);
    l(49,24,67,19,ink,4);l(49,25,67,20,'#ed9943',2);
    o(77,19,6,7,ink);o(77,18,5,5,'#fca748');o(78,18,3,4,'#396883');b([78,15,79,16,79,18],'#b0f9f2');
    o(67,19,8,8,ink);o(67,19,7,6,'#f7a442');o(67,19,5,5,ink);o(67,19,4,4,'#42839a');
    p([63,18,65,16,70,16,66,21,63,21],'#80d7d3');l(64,18,66,16,'#feffdc',2);dot(67,21,snow);
    // Scarf knot and jacket
    o(63,43,14,5,ink);o(63,43,12,3,red);b([53,42,59,43,68,43,74,42],orange);
    o(51,40,4,4,ink);o(51,40,3,2,red);o(65,49,13,5,'#945239');
    // Cockpit glass
    p([79,48,79,38,81,36,85,36,90,42,92,52],ink);
    p([81,47,81,39,83,38,85,39,89,47],'#71bfd1');l(82,40,84,39,snow);l(82,43,85,41,'#c8f8e1');
    // Fuselage, bright cowling and stripe
    p([17,51,34,49,46,47,63,47,77,47,84,44,96,44,101,46,106,53,106,62,101,69,91,72,74,73,53,68,35,62,20,58],ink);
    p([19,52,46,49,77,49,85,46,96,46,100,48,104,53,104,61,100,67,91,70,74,71,54,66,36,60,21,56],rust);
    p([20,52,47,49,77,49,85,46,96,46,100,48,102,55,97,63,87,66,71,67,52,63,22,56],red);
    p([28,52,47,49,77,49,85,46,95,46,96,49,83,51,73,53,41,53],orange);
    r(84,47,11,1,sun);r(45,50,8,1,sun);
    p([27,54,57,55,80,56,93,54,93,57,80,60,57,58,32,56],snow);
    // Airmail insignia
    r(57,52,14,10,wine);r(58,53,12,8,'#ffeac3');b([58,53,63,57,64,57,69,53],rust);l(58,60,62,57,'#de9463');l(65,57,69,60,'#de9463');
    p([5,54,8,52,24,51,30,54,22,57,7,57],ink);r(8,54,15,2,red);r(10,53,11,1,orange);
    o(73,48,5,3,ink);o(73,47,4,2,snow);r(73,47,1,2,shade);
    // Motor housing
    p([92,45,98,45,104,49,107,56,105,64,100,69,91,71,94,65,95,53],ink);
    p([95,46,99,47,103,51,105,56,103,64,99,68,94,69,97,61,97,53],deep);
    p([96,47,99,48,102,51,104,57,98,56],slate);l(97,48,100,50,light);
    b([91,46,93,52,93,62,91,68],'#ffbd4a',2);b([90,46,92,52,92,60],'#fff29a');
    for(let i=0;i<3;i++){r(79+4*i,52,2,3,wine);r(79+4*i,52,2,1,ink);}
    // Near landing gear
    l(75,69,77,78,ink,3);l(86,70,79,78,ink,2);o(78,79,6,6,ink);o(79,79,4,4,slate);o(79,79,3,3,deep);o(79,79,2,2,light);r(78,78,2,1,snow);
    // Forward wing, white band
    p([22,70,47,62,62,60,75,60,78,63,68,67,41,74,23,74,20,72],ink);
    p([24,70,51,63,61,62,74,62,65,66,42,72,24,72],red);
    b([26,70,51,63,62,62,73,62],orange,2);b([30,69,54,63,61,62],sun);
    p([35,68,41,66,48,70,42,72],snow);r(23,71,15,1,orange);
    // Propeller and hub
    const f=frame%4, q=[21,15,5,16][f], u=[-2,2,5,-4][f];
    ctx.globalAlpha=.32;o(109,57,4,22,'#ffefbf');ctx.globalAlpha=1;
    for(const s of [-1,1]){
      const x=108+s*u,y=56+s*q;
      l(108,56,x,y,ink,3);l(109,56,x+1,y,slate,1);r(x,y,3,3,sun);r(x,y,3,1,snow);
    }
    o(109,57,5,4,ink);o(110,57,3,3,'#ff9b36');r(109,55,3,2,'#ffed98');
    return im;
  }
  const planeFrames=new Map();
  function plane(t){
    const i=Math.floor(t*16)%8, shut=(t%4.3>4.16), k=i+8*shut;
    if(!planeFrames.has(k)) planeFrames.set(k,aeroplane(i,shut));
    return planeFrames.get(k);
  }
  function storm(){
    const a=sheet(54,34),{oval:o,rect:r,poly:p,line:l}=draw(a);
    const c='#4a447f';
    o(11,18,9,8,c);o(25,12,13,11,c);o(38,14,8,8,c);o(44,20,8,6,c);r(10,15,35,12,c);
    o(12,16,9,6,'#756bb4');o(25,10,11,8,'#756bb4');o(38,14,7,6,'#756bb4');o(44,19,6,4,'#756bb4');
    o(25,14,13,8,c);o(37,18,6,5,c);l(18,6,23,3,'#b598d7',2);r(24,3,5,1,'#e0b8e2');
    l(17,14,21,16,'#fff4dd',2);l(34,14,30,16,'#fff4dd',2);r(20,17,2,2,'#ffd99b');r(31,17,2,2,'#ffd99b');
    p([25,22,32,22,28,26,32,26,22,34,25,28,21,28],'#ffbe41');l(26,23,23,27,'#fff9b8');
    return rim(a,'#322440');
  }
  function windGate(){
    const a=sheet(32,50),{oval:o,ctx,poly:p,glint:g}=draw(a);
    o(16,25,14,24,'#22647e');o(16,25,13,23,'#59fcdd');o(16,25,11,21,'#fffdd4');
    ctx.globalCompositeOperation='destination-out';o(16,25,10,20,'#ffffff');ctx.globalCompositeOperation='source-over';
    for(let i of [7,14]){p([i,17,i+3,17,i+10,25,i+3,33,i,33,i+6,25],'#217b89');p([i,18,i+2,18,i+8,25,i+2,31,i,31,i+5,25],'#89ffdf');}
    g(4,14,3,snow);g(27,37,2,snow);return a;
  }
  const letter=rim(PostType.icon('mail'),'#ffdd67',1);
  globalThis.PostSprites={plane,letter,cloud:storm(),ring:windGate()};
})();
