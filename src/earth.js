'use strict';
const $ = id => document.getElementById(id);
const drawings = {
  share: '<path d="M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  shuffle: '<path d="M3 6h2c5 0 7 12 12 12h4m-4-4 4 4-4 4M3 18h2c1.8 0 3.2-1.5 4.7-3.7M14 8.3C15.2 6.8 16.1 6 18 6h3m-4-4 4 4-4 4"/>',
  left: '<path d="M20 12H4m7-7-7 7 7 7"/>', right: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  'arrow-up-right': '<path d="M5 19 19 5M6 5h13v13"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  down: '<path d="m6 9 6 6 6-6"/>', close: '<path d="m5 5 14 14M19 5 5 19"/>'
};
function icons(root) {
  for (const i of root.querySelectorAll('[data-icon]')) {
    i.outerHTML = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">' + drawings[i.dataset.icon] + '</svg>';
  }
}
icons(document);
const rows = new Map(catalog.map(row => [row[0], row]));
const photoPath = (row, width) => 'photos/' + row[0] + '-' + row[4] + '-' + width + '.webp';
const featurePath = (id, size) => rows.get(id)?.[5] ? (size === 800 ? photoPath(rows.get(id),640) : 'full/' + id + '.webp') : 'featured/' + id + '-' + size + '.webp';
const featured = [
  ['len-is-maranhenses-brazil', 'Sunset over the pale dunes and freshwater lagoons of Lençóis Maranhenses'],
  ['senja-norway', 'Mountains reflected in still water on Senja'],
  ['exuma-cays-bahamas','Pale tidal plumes curling through the Exuma Cays, photographed from orbit'],
  ['sandwich-harbour-namibia', 'The Namib dunes meet the Atlantic surf at Sandwich Harbour'],
  ['guilin-xianggong-mountain-china', 'Limestone peaks rising above a bend in the Li River'],
  ['aitutaki-lagoon-cook-islands', 'A pale sandbar reaching into Aitutaki Lagoon'],
  ['quiraing-skye-scotland','Sunlight moving across folded green slopes on the Isle of Skye'],
  ['seceda-italy', 'Cloud brushing the sharp ridgeline of Seceda in the Dolomites']
];
const featuredIds = new Set(featured.map(([id]) => id));
let featureIndex = 0, featureVersion = 0;
const pad = n => String(n).padStart(2, '0');
function reelLabel(i) { $('reelCount').textContent = pad(i+1) + '  /  ' + pad(featured.length); }
reelLabel(0);
function moveFeature(delta) { return setFeature((featureIndex + delta + featured.length) % featured.length); }
async function setFeature(next) {
  featureIndex = next;
  const index = featureIndex, version = ++featureVersion, [id, alt] = featured[index];
  const img = new Image();
  img.alt = alt;
  img.src = featurePath(id, matchMedia('(max-width:700px)').matches ? 800 : 1600);
  try { await img.decode(); }
  catch { img.src = photoPath(rows.get(id), 640); }
  if (version !== featureVersion) return;
  const [ , name, area] = rows.get(id);
  $('scene').replaceChildren(img);
  $('featureLocation').textContent = area;
  $('featureOpen').textContent = name;
  $('featureOpen').href = $('featureExplore').href = '#place/' + id;
  reelLabel(index);
  for (const [i,b] of [...$('reelPhotos').children].entries()) b.setAttribute('aria-pressed',String(i===index));
  document.dispatchEvent(new Event('earth:scene'));
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
    img.animate([{opacity:.72},{opacity:1}],{duration:220,easing:'ease-out'});
  }
}
$('featurePrev').onclick = () => moveFeature(-1);
$('featureNext').onclick = () => moveFeature(1);

function toggleReel(open) {
  $('reelPhotos').hidden = !open;
  $('reelToggle').setAttribute('aria-expanded',String(open));
  if (!open || $('reelPhotos').children.length) return;
  featured.forEach(([id],i)=>{
    const row=rows.get(id), b=document.createElement('button'), im=new Image();
    b.setAttribute('aria-label','Feature '+row[1]);b.setAttribute('aria-pressed',String(i===featureIndex));
    im.alt='';im.src=photoPath(row,208);b.append(im);
    b.onclick=()=>{setFeature(i);toggleReel(false);$('reelToggle').focus({preventScroll:true});};
    $('reelPhotos').append(b);
  });
}
$('reelToggle').onclick=()=>toggleReel($('reelPhotos').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('.reel-wrap'))toggleReel(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !$('reelPhotos').hidden){toggleReel(false);$('reelToggle').focus();}
});

const storageKey = 'earth.saved.v1';
function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return new Set(Array.isArray(ids) ? ids.filter(id => rows.has(id)) : []);
  } catch { return new Set(); }
}
let saved = readSaved(), savedOnly = false, results = [], shown = 0;
let active = null, sequence = [], metadata = null, photoIndex = 0, version = 0;
const searchText = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const searchable = new Map(catalog.map(row => [row[0], searchText(row.slice(1,4).join(' '))]));
for (const group of [...new Set(catalog.map(row=>row[5]).filter(Boolean)), ...new Set(catalog.map(row => row[3]).sort())]) $('region').add(new Option(group,group));

// Each colour is a short, hand-selected walk through the photographs.
const walks = [
  ['Glacial','#abcbd9','lemaire-channel|ilulissat|petermann|lake-vanda|cuverville|mendenhall|mount-vinson|brooks-falls|perito-moreno|upsala-glacier'],
  ['Lagoon','#36afa5','aitutaki|bazaruto|bora-bora|raja-ampat|fakarava|great-blue-hole|semuc|huanglong|champagne-beach|to-sua|derawan|exuma-cays'],
  ['Canopy','#84924f','mu-cang|shiratani|shiretoko|sete-cidades|batanes|chocolate-hills|detian|flores-|kalsoy|segara-anak|kelimutu|sundarbans|taranaki-maunga'],
  ['Ochre','#da933f','deadvlei|huacachina|sandwich-harbour|bayanzag|bisti|sossusvlei|khongoryn|tadrart|coyote-buttes|spitzkoppe|valle-de-la|betsiboka-delta'],
  ['Afterglow','#af7290','len-is|guilin|senja|avenue-of-the-baobabs|anse-source|cradle-mountain|lake-natron|laguna-colorada|remarkable-rocks|salar-de-uyuni']
];
let shade = null;
for (const [name,colour,prefixes] of walks) {
  const button = document.createElement('button');
  button.className='swatch';button.style.setProperty('--swatch',colour);button.dataset.name=name;
  button.setAttribute('aria-label',name+' colour walk');button.setAttribute('aria-pressed','false');
  const route = new Set(prefixes.split('|').flatMap(prefix => catalog.filter(row=>row[0].startsWith(prefix)).map(row=>row[0])));
  button.onclick = () => {
    const chosen = button.getAttribute('aria-pressed') !== 'true';
    clearShade();
    if (chosen) {shade=route;button.setAttribute('aria-pressed','true');$('shadeName').textContent=name;}
    filter();
  };
  $('swatches').append(button);
}
function clearShade(){
  shade=null; $('shadeName').textContent='';
  for(const button of $('swatches').children)button.setAttribute('aria-pressed','false');
}

function card(row) {
  const [id,name,area] = row;
  const link = document.createElement('a');
  link.className = 'card';
  link.href = '#place/' + id;
  const frame = document.createElement('span');
  frame.className = 'frame';
  const img = new Image();
  img.alt = '';
  img.width = 640; img.height = 400; img.decoding = 'async';
  img.dataset.id = id;
  frame.append(img);
  const title = document.createElement('span'), location = document.createElement('span');
  title.className = 'card-title'; title.textContent = name;
  location.className = 'card-area'; location.textContent = area;
  const corner=document.createElement('span');
  corner.className='glass-corner';corner.setAttribute('aria-hidden','true');
  corner.innerHTML='<svg viewBox="0 0 24 24">'+drawings['arrow-up-right']+'</svg>';
  link.append(frame,corner,title,location);
  cardObserver.observe(img);
  return link;
}
const cardObserver = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    const img = entry.target, row = rows.get(img.dataset.id);
    cardObserver.unobserve(img);
    img.sizes = Math.ceil(entry.boundingClientRect.width) + 'px';
    img.srcset = [208,320,640].map(w => photoPath(row,w) + ' ' + w + 'w').join(',');
    img.src = photoPath(row,320);
  }
},{rootMargin:'96px 0px'});
function append() {
  const fragment = document.createDocumentFragment();
  for (const row of results.slice(shown,shown+18)) fragment.append(card(row));
  shown += fragment.childElementCount;
  $('wall').append(fragment);
  $('more').hidden = shown >= results.length;
}
function updateSaved() {
  $('savedCount').textContent = saved.size ? String(saved.size) : '';
  const kept = saved.has(active?.[0]);
  $('save').setAttribute('aria-pressed',String(kept));
  $('save').querySelector('span').textContent = kept ? 'Saved' : 'Save';
}
function filter() {
  const query = searchText($('query').value.trim()), group = $('region').value;
  results = catalog.filter(row => (!shade || shade.has(row[0])) && (!savedOnly || saved.has(row[0])) && (!group || group === row[3] || group === row[5]) && searchable.get(row[0]).includes(query));
  shown = 0;
  cardObserver.disconnect(); $('wall').replaceChildren(); append();
  $('count').textContent = results.length + (results.length === 1 ? ' place' : ' places');
  $('empty').hidden = results.length > 0;
  const noSaves = savedOnly && !saved.size;
  $('emptyText').textContent = noSaves ? 'Save a place to find it here.' : 'No places found.';
  $('reset').textContent = noSaves ? 'Explore the atlas' : 'Clear filters';
}
function setSection(only) {
  if (savedOnly !== only) { clearShade(); $('query').value = ''; $('region').value = ''; }
  savedOnly = only;
  $('feature').hidden = only;
  $('sectionTitle').textContent = only ? 'Saved places' : 'The atlas';
  (only ? $('savedLink') : $('browse')).setAttribute('aria-current','page');
  (only ? $('browse') : $('savedLink')).removeAttribute('aria-current');
  filter(); updateSaved();
}
$('more').onclick = append;
const nextPage = new IntersectionObserver(entries=>{
  if (entries.some(entry=>entry.isIntersecting) && shown && shown<results.length) append();
},{rootMargin:'220px 0px'});
nextPage.observe($('sentinel'));
$('region').onchange = filter; $('query').oninput = filter;
$('reset').onclick = () => {
  if (savedOnly && !saved.size) { location.hash = 'atlas'; return; }
  clearShade(); $('query').value = ''; $('region').value = ''; filter(); $('query').focus();
};
$('save').onclick = () => {
  if (!active) return;
  const id = active[0];
  saved.has(id) ? saved.delete(id) : saved.add(id);
  try { localStorage.setItem(storageKey,JSON.stringify([...saved])); }
  catch { $('announce').textContent = 'Saved places are available during this visit.'; }
  updateSaved();
  if (savedOnly) filter();
};
window.addEventListener('storage',event => {
  if (event.key === storageKey || event.key === null) { saved=readSaved(); updateSaved(); if(savedOnly) filter(); }
});

const detailsCache = new Map();
async function getDetails(id) {
  if (!detailsCache.has(id)) {
    const pending = fetch('places/' + id + '.json').then(response => {
      if (!response.ok) throw Error('Place details unavailable');
      return response.json();
    }).catch(error => { detailsCache.delete(id); throw error; });
    detailsCache.set(id,pending);
  }
  return detailsCache.get(id);
}
function displayCover(row) {
  $('full').alt = row[1] + ', ' + row[2];
  $('full').src = featuredIds.has(row[0]) ? featurePath(row[0], matchMedia('(max-width:700px)').matches ? 800 : 1600) : photoPath(row,640);
  $('full').hidden = false;
  $('photoError').hidden = true;
}
async function showPhoto(index) {
  if (!metadata) return;
  $('loadingPhoto').hidden=true;
  photoIndex = index;
  const token = ++version, photo = metadata.photos[index];
  const keepFocus=$('views').contains(document.activeElement);
  $('source').href = photo.page; $('source').hidden = false;
  $('photoCredit').href='credits.html#'+active[0];
  $('photoCredit').textContent = active[5] ? photo.credit : 'Credits';
  $('photoCredit').hidden = false;
  $('views').replaceChildren();
  if (metadata.photos.length > 1) metadata.photos.forEach((p,i) => {
    const b = document.createElement('button');
    b.textContent = pad(i+1); b.setAttribute('aria-label','Photograph '+(i+1)+', '+p.title);
    b.setAttribute('aria-pressed',String(i===index)); b.onclick=()=>showPhoto(i);
    $('views').append(b);
  });
  if(keepFocus)$('views').children[index]?.focus({preventScroll:true});
  if (!index) {
    displayCover(active);
    if (featuredIds.has(active[0])) return;
  } else {
    $('full').hidden = true; $('photoError').hidden = true; $('loadingPhoto').hidden=false;
  }
  const image = new Image();
  image.referrerPolicy='no-referrer'; image.alt=photo.title;
  image.src=photo.img;
  try {
    await image.decode();
    if (token !== version) return;
    $('loadingPhoto').hidden=true; image.id='full'; $('full').replaceWith(image);
  } catch {
    if (token !== version || !index) return;
    $('loadingPhoto').hidden=true; $('photoError').hidden=false;
  }
}
async function openPlace(row) {
  const token = ++version;
  if (!$('viewer').open) {
    sequence = results.some(r=>r===row) ? [...results] : [...catalog];
    $('viewer').showModal(); $('close').focus({preventScroll:true});
  }
  active = row; metadata = null; photoIndex = 0;
  $('stage').setAttribute('aria-busy','false');
  $('placeName').textContent = row[1]; $('placeArea').textContent = row[2]; $('viewRegion').textContent = row[3];
  $('placePosition').textContent = (sequence.indexOf(row)+1) + ' / ' + sequence.length;
  $('prev').disabled = $('next').disabled = sequence.length<=1;
  $('note').textContent=''; $('views').replaceChildren(); $('source').hidden=true; $('photoCredit').hidden=true;
  $('loadingPhoto').hidden=true; displayCover(row); updateSaved();
  try {
    const data = await getDetails(row[0]);
    if (token !== version) return;
    metadata = data; $('note').textContent = data.note; showPhoto(0);
  } catch {
    if (token !== version) return;
    const retry = document.createElement('button'); retry.textContent='Retry place details'; retry.onclick=()=>openPlace(row);
    $('note').replaceChildren(retry);
  }
}
function step(delta) {
  if (sequence.length<=1) return;
  const next=sequence[(sequence.indexOf(active)+delta+sequence.length)%sequence.length];
  history.replaceState(history.state,'','#place/'+next[0]); openPlace(next);
}
function closePlace() {
  if (history.state?.atlasEntry) history.back();
  else { history.replaceState(null,'',savedOnly?'#saved':'#atlas'); syncRoute(); }
}
$('share').onclick=async()=>{
  const title=active[1]+', '+active[2];
  try {
    if(navigator.share){await navigator.share({title,url:location.href});return;}
    await navigator.clipboard.writeText(location.href);
    $('announce').textContent='Place link copied.';
    $('share').setAttribute('aria-label','Link copied');
    const message=document.createElement('span');message.textContent='Copied';$('share').append(message);
    setTimeout(()=>{message.remove();$('share').setAttribute('aria-label','Share place');},1500);
  } catch(error) {
    if(error.name!=='AbortError')window.prompt('Copy this place link',location.href);
  }
};
$('tryPhoto').onclick = () => showPhoto(photoIndex);
$('next').onclick = () => step(1); $('prev').onclick = () => step(-1);
$('close').onclick = closePlace;
function immerse(on) {
  $('viewer').classList.toggle('immersive',on);
  $('immerse').setAttribute('aria-pressed',String(on));
  $('immerse').setAttribute('aria-label',on?'Show place details':'Expand photograph');
}
$('immerse').onclick=()=>immerse(!$('viewer').classList.contains('immersive'));
$('viewer').oncancel=e=>{
  e.preventDefault();
  if ($('viewer').classList.contains('immersive')) immerse(false);
  else closePlace();
};
$('viewer').onclick = e => {
  if(e.target!==$('viewer'))return;
  const r=$('viewer').getBoundingClientRect();
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closePlace();
};
$('viewer').onkeydown=e=>{
  if (e.key==='ArrowLeft' || e.key==='ArrowRight') {e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
};
function swipe(surface, visual, move) {
  let origin = null, horizontal = false, distance = 0, suppressClick = false;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  function reset() {
    const image = visual();
    if (image) image.style.transform='';
    origin=null; horizontal=false; distance=0;
  }
  surface.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || e.target.closest('button')) {reset();return;}
    origin={x:e.clientX,y:e.clientY,id:e.pointerId};suppressClick=false;
  });
  surface.addEventListener('pointermove',e=>{
    if (!origin || e.pointerId!==origin.id)return;
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
    if (!horizontal && Math.abs(dy)>12 && Math.abs(dy)>Math.abs(dx)) {reset();return;}
    if (!horizontal && Math.abs(dx)>12 && Math.abs(dx)>Math.abs(dy)*1.4) {
      horizontal=true;surface.setPointerCapture(e.pointerId);
    }
    if(horizontal){
      distance=dx;
      const image=visual();
      if(image && !reduced.matches)image.style.transform='translateX('+Math.max(-20,Math.min(20,dx*.12))+'px) scale(1.04)';
    }
  });
  surface.addEventListener('pointerup',e=>{
    if (!origin || e.pointerId!==origin.id)return;
    const dx=distance;suppressClick=horizontal;reset();
    if(Math.abs(dx)>45)move(dx<0?1:-1);
  });
  surface.addEventListener('pointercancel',reset);
  surface.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopPropagation();suppressClick=false;}},true);
}
swipe($('stage'),()=>$('full'),step);
swipe($('feature'),()=>$('scene').querySelector('img'),moveFeature);
function enter(id) {
  history.pushState({atlasEntry:true},'','#place/'+id); openPlace(rows.get(id));
}
document.addEventListener('click',e=>{
  if(e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
  const a=e.target.closest('a[href^="#place/"]');
  if(a){e.preventDefault();enter(a.hash.slice(7));}
});
$('surprise').onclick=()=>{
  const pool = results.length ? results : catalog;
  enter(pool[Math.floor(Math.random()*pool.length)][0]);
};
function syncRoute() {
  const hash = location.hash;
  if (hash.startsWith('#place/') && rows.has(hash.slice(7))) {openPlace(rows.get(hash.slice(7)));return;}
  if($('viewer').open){++version;immerse(false);$('viewer').close();active=null;}
  if(savedOnly !== (hash==='#saved')) setSection(hash==='#saved');
}
window.addEventListener('hashchange',syncRoute);
setSection(location.hash==='#saved');
syncRoute();
