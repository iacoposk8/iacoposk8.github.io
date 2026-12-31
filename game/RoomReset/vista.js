(() => {
  'use strict';
  const scene = document.querySelector('#scene'), stage = scene.querySelector('.scene-stage');
  const masks = window.sagome.map(data => {
    const bytes = atob(data), pixels = [];
    for (let i=0;i<4096;i++) if (bytes.charCodeAt(i>>3) & (128 >> (i&7))) pixels.push([i%64,i>>6]);
    return pixels;
  });
  // Rasterize the stack front-to-back. Transparent margins do not block other objects.
  const width = 540, map = new Uint8Array(width*360);
  let stack = [];
  function covered(items) {
    stack = items;
    map.fill(0);
    const blocked = new Set();
    for (let i=items.length-1;i>=0;i--) {
      const item = items[i];
      const start = Math.round(item.spot[1]*3.6-32)*width + Math.round(item.spot[0]*5.4-32);
      let overlap = false;
      for (const [x,y] of masks[item.art-6]) {
        const index = start + y*width+x;
        if (map[index]) overlap = true;
        else map[index] = i+1;
      }
      if (overlap) blocked.add(item.id);
    }
    return blocked;
  }
  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  let scale = 1, base, left, top;
  function paint() {
    const w=base*scale, h=w/1.5;
    left = w>scene.clientWidth ? clamp(left,scene.clientWidth-w,0) : (scene.clientWidth-w)/2;
    top = h>scene.clientHeight ? clamp(top,scene.clientHeight-h,0) : (scene.clientHeight-h)/2;
    stage.style.width = base+'px';
    stage.style.height = base/1.5+'px';
    stage.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
  }
  function reset() {
    const w=scene.clientWidth,h=scene.clientHeight;
    base = matchMedia('(max-width:780px), (pointer:coarse)').matches ? Math.max(w,1.5*h) : Math.min(w,1.5*h);
    scale=1;left=(w-base)/2;top=h-base/1.5;paint();
  }
  new ResizeObserver(reset).observe(scene);
  reset();
  const pointers = new Map();
  let moved=false, start;
  function frame() {
    const [a,b=a] = [...pointers.values()];
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function point(e) {
    const rect=scene.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  scene.addEventListener('pointerdown', e => {
    if (e.button!==0) return;
    e.preventDefault();
    scene.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,point(e));
    moved=pointers.size>1;start=frame();
  });
  scene.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev=frame();pointers.set(e.pointerId,point(e));const now=frame();
    if (!moved && Math.hypot(now.x-start.x,now.y-start.y)<6) return;
    moved=true;
    const next=prev.d ? clamp(scale*now.d/prev.d,Math.min(1,scene.clientWidth/base,scene.clientHeight*1.5/base),3.5) : scale;
    left=now.x-(prev.x-left)*next/scale;
    top=now.y-(prev.y-top)*next/scale;
    scale=next;paint();
  });
  scene.addEventListener('pointerup', e => {
    if (!pointers.delete(e.pointerId) || moved || pointers.size) return;
    const p=point(e), rect=stage.getBoundingClientRect();
    if(Math.hypot(p.x-start.x,p.y-start.y)>6) return;
    const x=Math.floor((e.clientX-rect.left)*width/rect.width), y=Math.floor((e.clientY-rect.top)*360/rect.height);
    const item=x>=0 && x<width && y>=0 && y<360 ? stack[map[y*width+x]-1] : null;
    scene.dispatchEvent(new CustomEvent('pick',{detail:item?.id || null}));
  });
  scene.addEventListener('lostpointercapture',e=>{if(pointers.delete(e.pointerId)) moved=true;});
  scene.addEventListener('click',e=>{if(e.detail) e.stopPropagation();},true);
  window.roomView={covered,reset};
})();
