// Local palette and visual similarity. All colour distances use OKLab.
(() => {
  'use strict';
  const linear = Array.from({length:256}, (_, i) => {
    const x = i / 255;
    return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  });
  function lab(r,g,b) {
    const l = Math.cbrt(.41222147*r + .53633254*g + .05144599*b);
    const m = Math.cbrt(.21190350*r + .68069955*g + .10739696*b);
    const s = Math.cbrt(.08830246*r + .28171884*g + .62997870*b);
    return [.21045426*l + .79361779*m - .00407205*s,
            1.97799850*l - 2.42859221*m + .45059371*s,
            .02590404*l + .78277177*m - .80867577*s];
  }
  const d2 = (a,b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
  const blank = () => [0,0,0,0];
  function add(sum,p) {
    for(let k=0;k<3;k++) sum[k]+=p[k]*p[3];
    sum[3]+=p[3];
  }
  function mean(sum,total) {
    if(sum[3]) for(let k=0;k<3;k++) sum[k]/=sum[3];
    sum[3]/=total;
    return sum;
  }
  function fromPixels(rgba,width,height) {
    const n=width*height;
    if(!Number.isInteger(width) || !Number.isInteger(height) || width<1 || height<1 || rgba.length!==4*n)
      throw new RangeError('Expected a non-empty RGBA image');
    const cells=Array.from({length:16},blank), counts=new Uint32Array(16);
    const bins=new Map(), points=[], global=blank();
    for(let i=0;i<n;i++) {
      const index=Math.floor((i%width)*4/width) + 4*Math.floor(Math.floor(i/width)*4/height);
      counts[index]++;
      const j=i*4, alpha=rgba[j+3]/255;
      if(!alpha) continue;
      const r=rgba[j],g=rgba[j+1],b=rgba[j+2];
      const p=lab(linear[r],linear[g],linear[b]);
      p.push(alpha,(r<<16)|(g<<8)|b);
      add(cells[index],p);
      add(global,p);
      points.push(p);
      const key=((r>>4)<<8)|((g>>4)<<4)|(b>>4);
      if(!bins.has(key)) bins.set(key,blank());
      add(bins.get(key),p);
    }
    const mass=global[3]||1;
    mean(global,n);
    cells.forEach((cell,i)=>mean(cell,counts[i]||1));
    // Start with the most common bin. Further seeds reward both area and contrast.
    const candidates=Array.from(bins.values(),bin=>mean(bin,mass));
    let centres=[];
    while(centres.length<5) {
      let best,score=0;
      for(const p of candidates) {
        let delta=Infinity;
        for(const c of centres) delta=Math.min(delta,d2(c,p));
        const merit=centres.length ? delta*Math.sqrt(p[3]) : p[3];
        if(merit>score){score=merit;best=p}
      }
      if(!best || score<1e-9) break;
      centres.push(best);
    }
    // Refine assignments against the original sample, then take real sample colours.
    for(let pass=0;pass<8 && centres.length;pass++) {
      const sums=centres.map(blank);
      for(const p of points) {
        let best=0,delta=Infinity;
        for(let k=0;k<centres.length;k++) {
          const v=d2(p,centres[k]);
          if(v<delta){delta=v;best=k}
        }
        add(sums[best],p);
      }
      const next=sums.filter(s=>s[3]).map(s=>mean(s,mass));
      const stable=next.length===centres.length && next.every((s,i)=>d2(s,centres[i])<1e-8);
      centres=next;
      if(stable) break;
    }
    centres.sort((a,b)=>b[3]-a[3]);
    const palette=centres.map(c=>{
      let sample=points[0];
      for(const p of points) if(d2(p,c)<d2(sample,c)) sample=p;
      return '#'+sample[4].toString(16).padStart(6,'0');
    });
    // Flat colours repeat rather than inventing shades. Empty images have no mass.
    while(palette.length<5) palette.push(palette.at(-1)||'#000000');
    return {palette,centres,cells,global};
  }
  function analyse(img) {
    if(!img.naturalWidth || !img.naturalHeight) throw new Error('Wait for the photo to load');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=48;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,48,48);
    return fromPixels(ctx.getImageData(0,0,48,48).data,48,48);
  }
  function nearest(a,b) {
    let cost=0;
    for(const p of a) {
      let delta=Infinity;
      for(const q of b) delta=Math.min(delta,d2(p,q));
      cost+=p[3]*Math.sqrt(delta);
    }
    return cost;
  }
  function distance(a,b) {
    if(!a.centres.length || !b.centres.length) return +!!(a.centres.length+b.centres.length);
    let total=0,area=0;
    for(let i=0;i<16;i++) {
      const p=a.cells[i],q=b.cells[i],overlap=Math.min(p[3],q[3]);
      total+=overlap*Math.sqrt(d2(p,q)) + .22*Math.abs(p[3]-q[3]);
      area+=Math.max(p[3],q[3]);
    }
    return .4*total/area + .2*Math.sqrt(d2(a.global,b.global))
      + .2*(nearest(a.centres,b.centres)+nearest(b.centres,a.centres));
  }
  const api=Object.freeze({analyse,fromPixels,distance});
  if(typeof window!=='undefined') window.FolioColour=api;
  else if(typeof module!=='undefined') module.exports=api;
})();
