// Only the small, static photograph behind the navigation needs refraction.
// Retain the rendered pixels and release the GPU immediately after capture.
(() => {
  const hero = document.querySelector('#feature');
  const heroReel = hero?.querySelector('.reel');
  const heroScene = hero?.querySelector('#scene');
  let reel = heroReel, scene = heroScene;
  let backing;
  const surfaces = '.reel,.mast nav,.surprise,.search,.regions,.swatch,.card,.plain,.viewer-head>div,.sequence,#views,.credits-page>a:first-child,footer>a';
  const frozen = new WeakMap();


  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let seen = false;
  let inView = false;
  let library;
  let lens;
  let host;
  let timeout;
  let update;
  let generation = 0;
  let signature = '';

  const eligible = () => seen && inView && !document.hidden &&
    reel?.isConnected && !motion.matches && !connection?.saveData;

  function release() {
    clearTimeout(timeout);
    lens?.destroy();
    lens = null;
    host?.remove();
    host = null;
  }

  function reset() {
    generation++;
    clearTimeout(update);
    release();
    reel?.querySelector('.earth-glass-frame')?.remove();
    if (reel) { delete reel.dataset.liquidGl; frozen.delete(reel); }
    signature = '';
  }

  function placeFrame(canvas) {
    canvas.className = 'earth-glass-frame';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;pointer-events:none;z-index:-1';
    reel.querySelector('.earth-glass-frame')?.remove();
    reel.prepend(canvas);
    reel.dataset.liquidGl = 'rendered';
    frozen.set(reel,signature);
  }

  function freeze(instance, token) {
    if (token !== generation || !instance.renderer) return;
    // Rendering and reading in the same frame also works with transient
    // WebGL drawing buffers. The stored surface has only the pill's pixels.
    const renderer = instance.renderer;
    const surface = renderer.canvas;
    renderer.render();
    const origin = surface.getBoundingClientRect();
    const box = reel.getBoundingClientRect();
    if (!origin.width || !box.width || !box.height) return;
    const scale = surface.width / origin.width;
    const frame = document.createElement('canvas');
    frame.width = Math.max(1, Math.round(box.width * scale));
    frame.height = Math.max(1, Math.round(box.height * scale));
    const ctx = frame.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(surface, (box.x-origin.x)*scale, (box.y-origin.y)*scale,
      frame.width, frame.height, 0, 0, frame.width, frame.height);
    if (ctx.getImageData(frame.width >> 1, frame.height >> 1, 1, 1).data[3]) placeFrame(frame);
  }

  async function render() {
    if (!eligible()) return;
    const image = scene.querySelector('img');
    if (image && (!image.complete || !image.naturalWidth)) return;
    const box = reel.getBoundingClientRect();
    const photo = scene.getBoundingClientRect();
    const key = [image?.currentSrc || 'water', photo.width, photo.height, box.width, box.height,
      Math.round(box.x-photo.x), Math.round(box.y-photo.y)].join('|');
    if (key === signature || frozen.get(reel) === key) return;
    const token = ++generation;
    release();
    try {
      library ||= import('./vendor/liquidgl/liquidGL.min.js');
      await library;
      if (token !== generation || !eligible()) return;
      signature = key;
      // The lens target is purely decorative. The actual buttons retain
      // their DOM, focus order, selection and pointer handling throughout.
      host = document.createElement('div');
      host.setAttribute('aria-hidden','true');
      host.style.cssText = 'position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:-1';
      const target = document.createElement('div');
      target.className = 'earth-glass-target';
      target.style.cssText = 'position:sticky;top:0;width:100%;height:100%;border-radius:inherit;pointer-events:none';
      host.append(target);
      reel.prepend(host);
      reel.style.isolation = 'isolate';
      lens = window.liquidGL({
        target: '.earth-glass-target', snapshot: scene === heroScene ? '#scene' : '.earth-glass-snapshot', engine: 'webgl2',
        resolution: .85, content: false, reveal: 'none', shadow: false,
        refraction: .026, bevelDepth: .13, bevelWidth: .18, magnify: 1.04,
        tint: 'rgba(14,23,28,.30)',
        on: { init(instance) {
          requestAnimationFrame(() => {
            if (token !== generation) return;
            try { freeze(instance, token); }
            finally { release(); }
          });
        }}
      });
      if (!lens?.renderer) release();
      else timeout = setTimeout(release, 3000);
    } catch { release(); }
  }

  function schedule() {
    if (!eligible()) return;
    clearTimeout(update);
    update = setTimeout(render, 130);
  }

  function activate(event) {
    const surface=event.target.closest?.(surfaces);
    const next=surface?.matches('.card') ? surface.querySelector('.glass-corner') : surface || (hero?.contains(event.target) ? heroReel : null);
    if (!next || motion.matches || connection?.saveData) return;
    if (next !== reel) {
      generation++;clearTimeout(update);release();
      scene?.classList.remove('earth-glass-snapshot');backing?.remove();backing=null;
      reel=next;signature='';
      if (next===heroReel) scene=heroScene;
      else if(surface.matches('.card')){
        scene=surface.querySelector('.frame');scene.classList.add('earth-glass-snapshot');
      } else {
        backing=document.createElement('span');backing.className='earth-glass-snapshot';backing.setAttribute('aria-hidden','true');
        backing.style.cssText='position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-2;background:linear-gradient(120deg,#9ad8ec48,#ffffff27 37%,#75c1df42 75%,#bcedfc60)';
        if(getComputedStyle(reel).position==='static')reel.style.position='relative';
        reel.prepend(backing);scene=backing;
      }
    }
    seen=true;inView=true;schedule();
  }
  for (const event of ['pointerover','pointerdown','focusin'])document.addEventListener(event,activate,{passive:true});
  document.addEventListener('earth:scene',()=>{if(reel===heroReel){reset();schedule();}});
  window.addEventListener('resize',()=>{if(reel){reset();schedule();}},{passive:true});
  document.addEventListener('visibilitychange',()=>document.hidden ? reset() : schedule());
  motion.addEventListener('change',()=>{reset();if(motion.matches)document.querySelectorAll('.earth-glass-frame').forEach(c=>c.remove());else schedule();});
  connection?.addEventListener('change',()=>{reset();schedule();});
})();
