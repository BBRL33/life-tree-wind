// Apply the user's colours before the first paint, including on shared links.
(() => {
 'use strict';
 const root=document.documentElement, key='dodona-preferences-v1';
 const system=matchMedia('(prefers-color-scheme: dark)');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const accents={spruce:'Spruce',ocean:'Ocean',iris:'Iris',rose:'Rose',clay:'Clay'};
 let prefs={};
 // External SVG images don't inherit page colours. Use the same drawing
 // for the tab and every logo, with the current palette embedded in it.
 // The public PNG stays discoverable. Only add a tab override for a custom accent.
 const icon=document.createElement('link');
 icon.rel='icon';icon.type='image/svg+xml';icon.sizes='any';
 let artwork='',logos,logoAccent='spruce';
 function tintLogo(){
  if(!logos||logoAccent===prefs.accent)return;
  if(prefs.accent==='spruce'){
   icon.remove();
   for(const logo of logos)logo.src='/dodona.svg';
   logoAccent=prefs.accent;
   return;
  }
  if(!artwork)return;
  const palette=getComputedStyle(root);
  const tile=palette.getPropertyValue('--deep').trim(),leaves=palette.getPropertyValue('--bright').trim();
  if(!tile||!leaves)return;
  const svg=artwork.replace('<svg ',`<svg style="--tile:${tile};--leaves:${leaves}" `);
  const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  for(const logo of logos)logo.src=url;
  icon.href=url;
  if(!icon.isConnected)document.head.append(icon);
  logoAccent=prefs.accent;
 }
 fetch('/dodona.svg').then(response=>response.ok?response.text():'').then(svg=>{
  artwork=svg;
  tintLogo();
 }).catch(()=>{}); // Keep the original spruce artwork if the request fails.
 function read(){
  try{prefs=JSON.parse(localStorage.getItem(key))||{};}catch{prefs={};}
  if(!Object.hasOwn(accents,prefs.accent))prefs.accent='spruce';
  if(!['light','dark','system'].includes(prefs.scheme))prefs.scheme='system';
 }
 const reduced=()=>motion.matches||!!prefs.reduce;
 const sensitivity=()=>Number.isFinite(prefs.sensitivity)?Math.max(.2,Math.min(2.5,prefs.sensitivity)):1;
 const shadowStrength=()=>Number.isFinite(prefs.shadowStrength)?Math.max(0,Math.min(1,prefs.shadowStrength)):.75;
 const distance=(value,limit)=>Number.isFinite(value)?Math.max(0,Math.min(limit,Math.round(value/4)*4)):0;
 const shadowDistance=()=>distance(prefs.shadowDistance,80);
 const lightingDistance=()=>distance(prefs.lightingDistance,160);
 window.DodonaUI={shadowStrength,shadowDistance,lightingDistance,reduced,bobbing:()=>prefs.bobbing!==false,
  jogging:()=>prefs.jogging===true,walkBody:()=>prefs.walkBody===true,sensitivity};
 function apply(){
  root.dataset.theme=prefs.scheme==='system'?(system.matches?'dark':'light'):prefs.scheme;
  root.dataset.accent=prefs.accent;
  tintLogo();
  root.dataset.motion=reduced()?'reduce':'full';
  const theme=document.querySelector('meta[name="theme-color"]');
  if(theme)theme.content=root.dataset.theme==='dark'?({spruce:'#15221f',ocean:'#15212d',iris:'#231e31',rose:'#2c1c23',clay:'#2c1d18'})[prefs.accent]:'#eaf0e9';
  document.querySelectorAll('#settingsMenu [data-setting]').forEach(button=>{
   button.setAttribute('aria-pressed',String(prefs[button.dataset.setting]===button.value));
  });
  const range=document.getElementById('cameraSensitivity');
  if(range){
   range.value=Math.round(sensitivity()*100);
   document.getElementById('sensitivityValue').textContent=range.value+'%';
  }
  const shadow=document.getElementById('shadowStrength');
  if(shadow){
   shadow.value=Math.round(shadowStrength()*100);
   document.getElementById('shadowValue').textContent=shadow.value+'%';
  }
  const distances=[];
  for(const [id,metres] of [['shadowDistance',shadowDistance()],['lightingDistance',lightingDistance()]]){
   const slider=document.getElementById(id);
   if(!slider)continue;
   const label=metres?metres+' m':'Auto';
   slider.value=metres;slider.setAttribute('aria-valuetext',label);
   document.getElementById(id+'Value').textContent=label;
   distances.push(slider);
  }
  // The customised track uses --p, while the browser positions its thumb
  // from value. Sync both when settings mount or restore from storage.
  for(const r of [range,shadow,...distances])if(r){
   r.style.setProperty('--p',(r.valueAsNumber-Number(r.min))/(Number(r.max)-Number(r.min))*100+'%');
  }
  const bob=document.getElementById('viewBobbing');
  if(bob)bob.checked=prefs.bobbing!==false;
  const body=document.getElementById('walkBody');
  if(body)body.checked=prefs.walkBody===true;
  const jogging=document.getElementById('jogging');
  if(jogging)jogging.checked=prefs.jogging===true;
  const reduce=document.getElementById('reduceMotion');
  if(reduce){reduce.checked=reduced();reduce.disabled=motion.matches;}
  dispatchEvent(new Event('dodona-preferences'));
 }
 function save(){
  try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}
  apply();
 }
 read();apply();
 for(const query of [system,motion])query.addEventListener('change',apply);
 addEventListener('storage',e=>{if(e.key===key||!e.key){read();apply();}});
 document.addEventListener('DOMContentLoaded',()=>{
  logos=document.querySelectorAll('img[src="/dodona.svg"]');
  tintLogo();
  const host=document.createElement('div');
  host.className='settings-anchor';
  host.innerHTML=`
   <button type="button" id="settingsBtn" popovertarget="settingsMenu" aria-label="Settings">
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
     <use href="/controls.svg#settings"/>
    </svg><span>Settings</span>
   </button>
   <section id="settingsMenu" aria-labelledby="settingsHeading" popover>
    <header><h2 id="settingsHeading">Settings</h2><button popovertarget="settingsMenu" popovertargetaction="hide" aria-label="Close settings">×</button></header>
    <fieldset><legend>Appearance</legend><div class="theme-switch">
     <button data-setting="scheme" value="light">Light</button><button data-setting="scheme" value="system">System</button><button data-setting="scheme" value="dark">Dark</button>
    </div></fieldset>
    <fieldset><legend>Accent colour</legend><div class="swatches"></div></fieldset>
    <label class="look-setting" for="shadowStrength">Shadow strength<output id="shadowValue" for="shadowStrength">75%</output>
     <input id="shadowStrength" type="range" min="0" max="100" step="5" value="75">
    </label>
    <label class="look-setting" for="shadowDistance">Shadow distance<output id="shadowDistanceValue" for="shadowDistance">Auto</output>
     <input id="shadowDistance" type="range" min="0" max="80" step="4" value="0" aria-describedby="shadowHelp">
     <small id="shadowHelp">Slide left for Auto. Longer distances soften nearby shadows.</small>
    </label>
    <label class="look-setting" for="lightingDistance">Lighting distance<output id="lightingDistanceValue" for="lightingDistance">Auto</output>
     <input id="lightingDistance" type="range" min="0" max="160" step="4" value="0" aria-describedby="lightingHelp">
     <small id="lightingHelp">How far you see light rays, bloom and local lights. Slide left for Auto.</small>
    </label>
    <label class="look-setting" for="cameraSensitivity">Camera sensitivity<output id="sensitivityValue" for="cameraSensitivity">100%</output>
     <input id="cameraSensitivity" type="range" min="20" max="250" step="5" value="100">
    </label>
    <label class="motion-setting walk-body-setting"><input id="jogging" type="checkbox"><span>Jog by default<small>Move faster between trees. Hold Shift to sprint at either pace.</small></span></label>
    <label class="motion-setting"><input id="viewBobbing" type="checkbox" checked>View bobbing and lean</label>
    <label class="motion-setting walk-body-setting"><input id="walkBody" type="checkbox"><span>Show body in Walk<small>Your body can cast a shadow either way.</small></span></label>
    <label class="motion-setting"><input id="reduceMotion" type="checkbox">Reduce motion</label>
   </section>`;
  const menu=host.querySelector('#settingsMenu');
  for(const [value,name] of Object.entries(accents)){
   const button=document.createElement('button');
   button.value=button.dataset.accent=value;button.dataset.setting='accent';
   button.title=name;button.setAttribute('aria-label',name);
   menu.querySelector('.swatches').append(button);
  }
  const extras=document.getElementById('preferencesExtras');
  if(extras)menu.append(...extras.children);
  (document.querySelector('.page-nav nav')||document.body).append(host);
  menu.addEventListener('click',e=>{
   const item=e.target.closest('[data-setting]');
   if(item){prefs[item.dataset.setting]=item.value;save();}
  });
  menu.querySelector('#shadowStrength').oninput=e=>{prefs.shadowStrength=e.target.valueAsNumber/100;save();};
  for(const id of ['shadowDistance','lightingDistance']){
   menu.querySelector('#'+id).oninput=e=>{prefs[id]=e.target.valueAsNumber;save();};
  }
  menu.querySelector('#cameraSensitivity').oninput=e=>{prefs.sensitivity=e.target.valueAsNumber/100;save();};
  menu.querySelector('#walkBody').onchange=e=>{prefs.walkBody=e.target.checked;save();};
  menu.querySelector('#jogging').onchange=e=>{prefs.jogging=e.target.checked;save();};
  menu.querySelector('#viewBobbing').onchange=e=>{prefs.bobbing=e.target.checked;save();};
  // Move the same settings panel so changing the renderer keeps its live bindings.
  const pause=document.getElementById('pauseSettings');
  if(pause){
   const place=()=>{
    const viewing=root.dataset.page==='viewer';
    if(viewing){menu.removeAttribute('popover');pause.append(menu);}
    else{host.append(menu);menu.setAttribute('popover','auto');}
   };
   addEventListener('dodona-mode',place);
   place();
  }
  menu.querySelector('#reduceMotion').onchange=e=>{prefs.reduce=e.target.checked;save();};
  apply();
 });
})();
