/* Dusk Post · tiny integer rasterizer. All coordinates are in artwork pixels. */
(() => {
  'use strict';
  const round = Math.round;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mod = (x, n) => ((x % n) + n) % n;
  function seeded(seed) {
    let s = seed | 0;
    return (lo = 0, hi = 1) => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return lo + s / 4294967296 * (hi - lo);
    };
  }
  function mix(a, b, t) {
    const v = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
    const ch = (n) => round(((v >> n) & 255) * (1-t) + ((q >> n) & 255) * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }
  function sheet(w, h) {
    const c = document.createElement('canvas');
    c.width = round(w); c.height = round(h);
    c.getContext('2d').imageSmoothingEnabled = false;
    return c;
  }
  function draw(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function rect(x, y, w, h, ink) {
      ctx.fillStyle = ink;
      ctx.fillRect(round(x),round(y),round(w),round(h));
    }
    function dot(x,y,ink) { rect(x,y,1,1,ink); }
    function line(x0,y0,x1,y1,ink,weight=1) {
      x0=round(x0);x1=round(x1);y0=round(y0);y1=round(y1);
      const dx = Math.abs(x1-x0), sx = x0<x1 ? 1 : -1;
      const dy = -Math.abs(y1-y0), sy = y0<y1 ? 1 : -1;
      let err = dx+dy;
      for (;;) {
        rect(x0,y0,weight,weight,ink);
        if(x0===x1 && y0===y1) break;
        const e=2*err;
        if(e>=dy){err+=dy;x0+=sx;}
        if(e<=dx){err+=dx;y0+=sy;}
      }
    }
    function path(coords, ink, weight=1) {
      for(let i=2; i<coords.length;i+=2)
        line(coords[i-2],coords[i-1],coords[i],coords[i+1],ink,weight);
    }
    // Scanline fill keeps every edge hard even when a sprite is enlarged.
    function poly(v, ink) {
      let lo=Infinity, hi=-Infinity;
      for(let i=1;i<v.length;i+=2){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i]);}
      for(let y=Math.floor(lo); y<=hi; ++y) {
        const xs=[];
        for(let i=0,j=v.length-2;i<v.length;j=i,i+=2) {
          const a=v[i+1], b=v[j+1];
          if((a>y)!==(b>y)) xs.push(round(v[i]+(y-a)*(v[j]-v[i])/(b-a)));
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length-1;i+=2)rect(xs[i],y,xs[i+1]-xs[i]+1,1,ink);
      }
    }
    function oval(x,y,rx,ry,ink) {
      rx=round(rx);ry=round(ry);
      if(ry<=0){rect(x-rx,y,2*rx+1,1,ink);return;}
      for(let j=-ry;j<=ry;j++) {
        const r=round(rx*Math.sqrt(1-j*j/(ry*ry)));
        rect(x-r,y+j,2*r+1,1,ink);
      }
    }
    function stamp(img,x,y,s=1) {ctx.drawImage(img,round(x),round(y),round(s*img.width),round(s*img.height));}
    function glint(x,y,r,ink) {
      rect(x-r,y,2*r+1,1,ink);rect(x,y-r,1,2*r+1,ink);
      if(r>2)rect(x-1,y-1,3,3,ink);
    }
    return {ctx,rect,dot,line,path,poly,oval,stamp,glint};
  }
  function rim(image, ink, size=1, drop=0) {
    const out=sheet(image.width+size*2,image.height+size*2+drop);
    const {ctx,stamp,rect}=draw(out);
    for(let y=-size;y<=size+drop;y++)for(let x=-size;x<=size;x++) {
      if(Math.abs(x)+Math.max(0,Math.abs(y-drop/2)-drop/2)<=size+.5) stamp(image,size+x,size+y);
    }
    ctx.globalCompositeOperation='source-in';
    rect(0,0,out.width,out.height,ink);
    ctx.globalCompositeOperation='source-over';stamp(image,size,size);
    return out;
  }
  globalThis.Pixel = {round, clamp, mod, seeded, mix, sheet, draw, rim};
})();
