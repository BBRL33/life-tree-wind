// People and their trees, on Home. Anyone can open a tree with the short code from its card.
// A signed-in helper starts a tree for each person who shares a story. Everything about the person is optional, and only helpers see it.
(() => {
 'use strict';
 const $=id=>document.getElementById(id),home=window.DodonaHome;
 const dialog=$('peopleDialog'),body=$('peopleBody');
 const COLORS=[['Red','#c8443c'],['Orange','#e08a2e'],['Yellow','#e3c53c'],['Green','#4f9a5a'],['Teal','#2f9a97'],['Blue','#3f73c4'],['Purple','#7d5bb8'],['Pink','#dd7fa6'],['Brown','#8a623f'],['White','#f2efe6']];
 const STYLES=[['photo','Photo'],['russian','Old photo'],['real','Realistic'],['qinglu','Old tale'],['anime','Anime']];
 const MUSIC=[['solo','Solo piano'],['duo','Violin and piano'],['trio','Piano trio'],['quartet','String quartet'],['chamber','Chamber ensemble'],['orchestra','Orchestra'],['band','Wind band'],['jazz','Jazz'],['folk','Folk'],['silk','Chinese silk and bamboo'],['song','Pop song band']];
 let helper=null;
 const say=t=>{$('helperStatus').textContent=t;};
 const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const spaced=code=>code?code.slice(0,4)+'-'+code.slice(4):'';
 // Nobody has to give a name, so a tree without one is called by its code.
 const called=t=>t.person?.name||'Tree '+spaced(t.code);
 const api=async(path,options={})=>{
  const r=await fetch(path,{...options,headers:{'content-type':'application/json'}});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(data.error||'Couldn’t reach the tree library.');
  return data;
 };
 // The code on a card opens that one tree in the viewer.
 function codeForm(){
  const form=document.createElement('form');form.id='codeForm';
  form.innerHTML=`<h3>Have a card?</h3><label class="field" for="codeInput"><span>Type the code from your card</span><input id="codeInput" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCD-2345" required></label>
   <button class="btn primary">Open my tree</button>`;
  form.onsubmit=async e=>{
   e.preventDefault();
   const typed=form.querySelector('input').value.replace(/[^a-z0-9]/gi,'');
   if(typed.length!==8){say('The code has eight letters and numbers. Check your card.');return;}
   try{const tree=await api('/api/trees/'+encodeURIComponent(typed));location.assign('/viewer?tree='+encodeURIComponent(tree.id));}
   catch(error){say(error.message);}
  };
  return form;
 }
 function visitor(){
  body.replaceChildren(codeForm());
  const section=document.createElement('section');section.className='for-helpers';
  if(!home.allowsLogin()){
   section.innerHTML='<h3>For helpers</h3><p>Helpers need a sign-in cookie to keep people’s trees. Opening a tree from its card or code needs no sign-in.</p><button class="btn" id="allowHelper">Cookie preferences</button>';
   body.append(section);$('allowHelper').onclick=home.preferences;return;
  }
  section.innerHTML=`<h3>For helpers</h3><p>Sign in to start a tree for each person and print their card.</p>
   <form id="helperForm"><label class="field" for="helperPassword"><span>Helper password</span><input type="password" id="helperPassword" autocomplete="current-password" required></label>
   <button class="btn">Sign in</button></form>`;
  body.append(section);
  $('helperForm').onsubmit=async e=>{
   e.preventDefault();
   try{await api('/api/helper/sign-in',{method:'POST',body:JSON.stringify({password:$('helperPassword').value})});await refresh();}
   catch(error){say(error.message);}
  };
 }
 // What a helper may note about a person. Starting a new person also starts their tree.
 function details(who){
  const p=who?.person||{},locals=who?[]:home.trees();
  const picks=(name,list,value,none)=>`<div class="person-picks" role="radiogroup">${[['',none],...list].map(([v,label])=>`<label class="pick"><input type="radio" name="${name}" value="${esc(v)}"${v===(value||'')?' checked':''}><span>${name==='pColor'&&v?`<i class="person-dot" style="background:${esc(v)}"></i>`:''}${esc(label)}</span></label>`).join('')}</div>`;
  body.innerHTML=`<h3>${who?'About '+esc(called(who)):'Who is telling this story?'}</h3>
   <p>Everything here is optional, so ask only what the person is glad to share. Only signed-in helpers can see it.</p>
   <form id="personForm">
    <div class="person-grid"><label class="field" for="pName"><span>Name or nickname</span><input id="pName" maxlength="80" autocomplete="off" value="${esc(p.name)}"></label>
     <label class="field" for="pFrom"><span>Where they are from</span><input id="pFrom" maxlength="80" autocomplete="off" placeholder="A country, a town" value="${esc(p.from)}"></label></div>
    <label class="field" for="pBackground"><span>A little about them</span><textarea id="pBackground" maxlength="600" rows="2" placeholder="Their work, family, languages, what they love">${esc(p.background)}</textarea></label>
    <div class="field"><span>Favourite colour</span>${picks('pColor',COLORS.map(([label,hex])=>[hex,label]),p.color,'No favourite')}</div>
    <div class="field"><span>Picture style</span>${picks('pStyle',STYLES,p.style,'Let the story choose')}</div>
    <label class="field" for="pMusic"><span>Music they like</span><select id="pMusic">${[['','Let the story choose'],...MUSIC].map(([v,label])=>`<option value="${v}"${v===(p.music||'')?' selected':''}>${label}</option>`).join('')}</select></label>
    <div class="person-grid"><label class="field" for="pEmail"><span>Email, to send them their tree</span><input id="pEmail" type="email" maxlength="120" autocomplete="off" value="${esc(p.email)}"></label>
     <label class="field" for="pPhone"><span>Phone</span><input id="pPhone" type="tel" maxlength="40" autocomplete="off" value="${esc(p.phone)}"></label></div>
    <label class="field" for="pNote"><span>Note for helpers</span><input id="pNote" maxlength="300" autocomplete="off" placeholder="For example: room 12, prefers mornings" value="${esc(p.note)}"></label>
    ${locals.length?`<label class="field" for="pSource"><span>Their tree</span><select id="pSource"><option value="">Start a new story with them</option>${locals.map(t=>`<option value="${esc(t.id)}">Use “${esc(t.design.title||'Untitled tree')}”, saved in this browser</option>`).join('')}</select></label>`:''}
    <p class="footnote">Where they are from and the few words about them go to the AI reader with their story, to help it choose the scene and music. Their name, email, phone and the note never leave this site.</p>
    <div class="dialog-actions"><button type="button" class="btn" id="personBack">Back</button><button class="btn primary" id="personSave">${who?'Save':'Start their story'}</button></div>
   </form>`;
  const source=$('pSource');
  if(source)source.onchange=()=>{$('personSave').textContent=source.value?'Save their tree':'Start their story';};
  $('personBack').onclick=()=>{say('');list();};
  $('personForm').onsubmit=async e=>{
   e.preventDefault();
   const pick=name=>body.querySelector(`input[name=${name}]:checked`)?.value||'';
   const person={name:$('pName').value.trim(),from:$('pFrom').value.trim(),background:$('pBackground').value.trim(),color:pick('pColor'),style:pick('pStyle'),music:$('pMusic').value,email:$('pEmail').value.trim(),phone:$('pPhone').value.trim(),note:$('pNote').value.trim()};
   $('personSave').disabled=true;
   try{
    if(who){
     const url='/api/trees/'+encodeURIComponent(who.id),{design,story}=await api(url);
     await api(url,{method:'PUT',body:JSON.stringify({person,design,story})});
     await list();say('Saved.');return;
    }
    const local=locals.find(t=>t.id===source?.value);
    const made=await api('/api/trees',{method:'POST',body:JSON.stringify(local?{person,design:local.design,story:local.story}:{person})});
    // A new person goes straight to the editor, where their story is written and their tree grows.
    if(!local){location.assign('/editor?tree='+encodeURIComponent(made.id));return;}
    await list();say('Tree saved. Its code is '+spaced(made.code)+'. Choose Card to print it.');
   }catch(error){say(error.message);if($('personSave'))$('personSave').disabled=false;}
  };
  $('pName').focus();
 }
 async function list(){
  const trees=await api('/api/trees');
  body.innerHTML=`<p id="privacyText"></p>
   <button class="primary-action" id="personNew">Start a tree for someone new</button>
   <label class="field" for="personFind" id="findField"><span>Find a person</span><input id="personFind" type="search" placeholder="A name, a place or a code"></label>
   <div id="personList"></div>
   <button class="btn small" id="helperOut">Sign out</button>`;
  $('privacyText').textContent=helper.locked?'Each person gets a card with a QR code and a short code. What is written about them is shown only to signed-in helpers.':'No helper password is set. Anyone who can reach this server can see what is written about people and change their trees.';
  $('helperOut').hidden=!helper.locked;
  $('helperOut').onclick=async()=>{try{await api('/api/helper/sign-out',{method:'POST'});await refresh();}catch(e){say(e.message);}};
  $('personNew').onclick=()=>{say('');details(null);};
  const box=$('personList');
  $('findField').hidden=trees.length<5;
  if(!trees.length)box.textContent='No trees yet. Start one for the first person who shares a story.';
  for(const t of trees){
   const row=document.createElement('section'),url='/api/trees/'+encodeURIComponent(t.id),p=t.person||{};
   row.className='person';
   row.dataset.find=[p.name,p.from,p.note,t.title,t.code,spaced(t.code)].filter(Boolean).join(' ').toLowerCase();
   row.innerHTML=`<strong><i class="person-dot"></i><span></span><code></code></strong><p></p><div class="person-actions">
    <a class="btn small">${t.blocks?'Edit':'Start their story'}</a><a class="btn small">View</a><a class="btn small">Card</a>
    <button class="btn small" data-act="copy">Copy link</button>
    <button class="btn small" data-act="details">Details</button>
    <button class="btn small" data-act="remove">Remove</button></div>`;
   const dot=row.querySelector('.person-dot');
   if(p.color)dot.style.background=p.color;else dot.hidden=true;
   row.querySelector('strong span').textContent=called(t);
   row.querySelector('code').textContent=p.name?spaced(t.code):'';
   row.querySelector('p').textContent=[p.from,t.blocks?t.title||'Untitled tree':'No story yet',new Date(t.saved).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}),p.note].filter(Boolean).join(' · ');
   row.querySelectorAll('a').forEach((a,i)=>a.href=['/editor','/viewer','/card'][i]+'?tree='+encodeURIComponent(t.id));
   row.querySelector('[data-act=copy]').onclick=async()=>{try{await navigator.clipboard.writeText(t.link);say('Link copied.');}catch{prompt('Copy this link',t.link);}};
   row.querySelector('[data-act=details]').onclick=()=>{say('');details(t);};
   row.querySelector('[data-act=remove]').onclick=async()=>{
    if(!confirm('Remove '+(p.name?p.name+'’s tree':called(t))+'? Its link, code and QR card will stop working.'))return;
    try{await api(url,{method:'DELETE'});await list();say('Tree removed.');}catch(e){say(e.message);}
   };
   box.append(row);
  }
  $('personFind').oninput=()=>{const q=$('personFind').value.trim().toLowerCase();for(const row of box.children)row.hidden=!!q&&!row.dataset.find.includes(q);};
 }
 async function refresh(){
  say('Loading…');body.replaceChildren();
  try{
   helper=await api('/api/helper');say('');
   $('peopleTitle').textContent=helper.signedIn?'People’s trees':'Open a tree';
   if(helper.signedIn)await list();else visitor();
  }catch(e){say(e.message);}
 }
 $('openPeople').onclick=()=>{dialog.showModal();refresh();};
 dialog.onclose=()=>body.replaceChildren();
 // Returning from the editor after saving a person's tree, or following a link straight to this list.
 const asked=new URLSearchParams(location.search);
 if(asked.has('people')||asked.get('residents')==='1'){
  window.history.replaceState(null,'','/home');
  if(!document.querySelector('dialog[open]'))$('openPeople').click();
 }
 addEventListener('cookie-choice',()=>{if(dialog.open)refresh();});
})();
