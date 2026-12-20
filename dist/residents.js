// This helper interface is loaded on Home only. Public tree links go straight to Viewer.
(() => {
 'use strict';
 const $=id=>document.getElementById(id),home=window.DodonaHome;
 const dialog=$('residentsDialog'),body=$('residentsBody');
 const say=t=>{$('helperStatus').textContent=t;};
 const api=async(path,options={})=>{
  const r=await fetch(path,{...options,headers:{'content-type':'application/json'}});
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'Couldn’t reach the tree library.');
  return data;
 };
 function login(){
  if(!home.allowsLogin()){
   body.innerHTML='<p>Helpers need a sign-in cookie to manage residents’ trees. You can still view a tree from its QR code without signing in.</p><button class="btn" id="allowHelper">Cookie preferences</button>';
   $('allowHelper').onclick=home.preferences;return;
  }
  body.innerHTML=`<p>Helpers can save trees for residents and print their QR cards.</p>
   <form id="helperForm"><label class="field">Helper password<input type="password" id="helperPassword" autocomplete="current-password" required></label>
   <button class="btn primary">Sign in</button></form>`;
  $('helperForm').onsubmit=async e=>{
   e.preventDefault();
   try{await api('/api/helper/sign-in',{method:'POST',body:JSON.stringify({password:$('helperPassword').value})});await refresh();}
   catch(error){say(error.message);}
  };
 }
 async function refresh(){
  say('Loading…');body.replaceChildren();
  try{
   const helper=await api('/api/helper');say('');
   if(!helper.signedIn){login();return;}
   const locals=home.trees();
   body.innerHTML=`<p id="privacyText"></p>
    <details class="note" id="keepDetails"><summary>Save a local tree for a resident</summary>
     <form id="keepForm">
      <label class="field">Saved tree<select id="localSource" required></select></label>
      <label class="field">Resident<input id="residentName" maxlength="80" required></label>
      <label class="field">Note for helpers (optional)<input id="residentNote" maxlength="300"></label>
      <p>Anyone with the QR code or link can read the story and see the tree.</p>
      <button class="btn primary">Save for resident</button>
     </form>
    </details>
    <h3>Saved trees</h3><div id="residentList"></div>
    <button class="btn small" id="helperOut">Sign out</button>`;
   $('privacyText').textContent=helper.locked?'Only signed-in helpers can see names and notes.':'No password is set. Anyone who can reach this server can see names and notes and change trees.';
   $('helperOut').hidden=!helper.locked;
   $('helperOut').onclick=async()=>{try{await api('/api/helper/sign-out',{method:'POST'});await refresh();}catch(e){say(e.message);}};
   if(!locals.length)$('keepDetails').innerHTML='<p>To add a resident, first save a tree in the editor.</p>';
   else{
    for(const t of locals)$('localSource').add(new Option(t.design.title,t.id));
    $('keepForm').onsubmit=async e=>{
     e.preventDefault();
     const source=locals.find(t=>t.id===$('localSource').value);
     if(!source)return;
     const payload={name:$('residentName').value.trim(),note:$('residentNote').value,story:source.story,design:source.design};
     try{await api('/api/trees',{method:'POST',body:JSON.stringify(payload)});await refresh();say('Tree saved. Choose Card to print the QR code.');}
     catch(error){say(error.message);}
    };
   }
   const trees=await api('/api/trees'),list=$('residentList');
   if(!trees.length)list.textContent='No residents’ trees yet.';
   for(const t of trees){
    const row=document.createElement('section'),url='/api/trees/'+encodeURIComponent(t.id);
    row.className='resident';
    row.innerHTML=`<strong></strong><p></p><div class="resident-actions">
     <a class="btn small">View</a><a class="btn small">Edit</a><a class="btn small">Card</a>
     <button class="btn small" data-act="copy">Copy link</button>
     <button class="btn small" data-act="details">Details</button>
     <button class="btn small" data-act="remove">Remove</button></div>`;
    row.querySelector('strong').textContent=t.name;
    row.querySelector('p').textContent=[t.title,new Date(t.saved).toLocaleDateString(),t.note].filter(Boolean).join(' · ');
    row.querySelectorAll('a').forEach((a,i)=>a.href=['/viewer','/editor','/card'][i]+'?tree='+encodeURIComponent(t.id));
    row.querySelector('[data-act=copy]').onclick=async()=>{try{await navigator.clipboard.writeText(t.link);say('Link copied.');}catch{prompt('Copy this link',t.link);}};
    row.querySelector('[data-act=details]').onclick=async()=>{
     const name=prompt('Resident’s name',t.name)?.trim();if(!name)return;
     const note=prompt('Note for helpers',t.note||'');if(note==null)return;
     try{
      const {design,story}=await api(url);
      await api(url,{method:'PUT',body:JSON.stringify({name,note,design,story})});
      await refresh();
     }catch(e){say(e.message);}
    };
    row.querySelector('[data-act=remove]').onclick=async()=>{
     if(!confirm('Remove '+t.name+'’s tree? Their link and QR card will stop working.'))return;
     try{await api(url,{method:'DELETE'});await refresh();say('Tree removed.');}catch(e){say(e.message);}
    };
    list.append(row);
   }
  }catch(e){say(e.message);}
 }
 $('openResidents').onclick=()=>{dialog.showModal();refresh();};
 dialog.onclose=()=>body.replaceChildren();
 if(new URLSearchParams(location.search).get('residents')==='1'){
  window.history.replaceState(null,'','/home');
  if(!document.querySelector('dialog[open]'))$('openResidents').click();
 }
 addEventListener('cookie-choice',()=>{if(dialog.open)refresh();});
})();
