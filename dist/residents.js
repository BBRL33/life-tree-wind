// Residents' trees: a helper signs in, saves the tree on show for one resident, and gets a private link and a QR card for it.
// A visitor who opens /?tree=<id> sees only that one tree. Loaded after app.js; talks to the server's /api/helper and /api/trees.
(()=>{
const $=id=>document.getElementById(id),LT=()=>window.LifeTree;
let helper={locked:false,signedIn:false},opened=null; // opened: the saved tree now on show {id,name,note}
const api=async(path,options={})=>{const res=await fetch(path,{...options,headers:{'content-type':'application/json',...options.headers}}),data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||'Something went wrong. Try again.');return data;};
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const when=t=>t?new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';

async function refresh(){try{helper=await api('/api/helper');}catch{helper={locked:false,signedIn:false,offline:true};}render();}
function render(){
  const box=$('residentsBody');if(!box)return;
  if(helper.offline){box.innerHTML='<p class="subtle">The server is not running, so trees cannot be kept for residents.</p><div class="dialog-foot"><button type="button" id="residentsClose" class="btn small">Close</button></div>';$('residentsClose').onclick=()=>$('residentsDialog').close();return;}
  if(!helper.signedIn){box.innerHTML=`<p class="subtle">Helpers sign in to save each resident's tree and print its card. Residents need no account: they open their own tree from the card.</p><form id="helperForm"><label class="field" for="helperPassword"><span>Helper password</span><input id="helperPassword" type="password" autocomplete="current-password" required></label><p id="helperError" class="hint" role="alert"></p><button class="btn primary wide">Sign in</button></form><div class="dialog-foot"><button type="button" id="residentsClose" class="btn small">Close</button></div>`;
    $('residentsClose').onclick=()=>$('residentsDialog').close();
    $('helperForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/helper/sign-in',{method:'POST',body:JSON.stringify({password:$('helperPassword').value})});location.reload();}catch(err){$('helperError').textContent=err.message;}};return;}
  const d=LT().current();
  const privacy=helper.locked?'Only signed-in helpers can see the name and note.':'No helper password is set. Anyone who can reach this server can see names and notes and change saved trees.';
  box.innerHTML=`<h3>${opened?'This tree belongs to':'Save the tree on show for'}</h3><form id="keepForm"><label class="field" for="residentName"><span>Resident</span><input id="residentName" maxlength="80" required placeholder="For example: Margaret L., room 12" value="${esc(opened?.name)}"></label><label class="field" for="residentNote"><span>Note for helpers (optional)</span><input id="residentNote" maxlength="300" value="${esc(opened?.note)}"></label><p class="hint">“${esc(d.title||'Untitled tree')}” with its story is saved on the server. ${privacy}</p><div class="row"><button class="btn primary">${opened?'Save changes':'Save for this resident'}</button>${opened?'<button type="button" id="keepNew" class="btn">Save as a new resident</button>':''}</div></form><h3>Saved trees</h3><div id="residentList" class="resident-list"><p class="hint">Loading…</p></div><div class="dialog-foot"><button id="helperOut" class="btn small">Sign out</button><button id="residentsClose" class="btn small">Close</button></div>`;
  const keep=async asNew=>{const name=$('residentName').value.trim();if(!name)return $('residentName').focus();const payload=JSON.stringify({name,note:$('residentNote').value,design:LT().current(),story:LT().story()});
    try{const r=opened&&!asNew?await api(`/api/trees/${opened.id}`,{method:'PUT',body:payload}):await api('/api/trees',{method:'POST',body:payload});opened={id:r.id,name,note:$('residentNote').value};window.history.replaceState(null,'',`?tree=${r.id}`);LT().toast(`Saved for ${name}. Print the card to give with the tree.`);render();}catch(e){LT().toast(e.message);}};
  $('keepForm').onsubmit=e=>{e.preventDefault();keep(false);};if($('keepNew'))$('keepNew').onclick=()=>keep(true);
  $('helperOut').onclick=async()=>{await api('/api/helper/sign-out',{method:'POST'}).catch(()=>{});location.reload();};
  $('residentsClose').onclick=()=>$('residentsDialog').close();
  list();
}
async function list(){
  const box=$('residentList');let trees;try{trees=await api('/api/trees');}catch(e){box.innerHTML=`<p class="hint">${esc(e.message)}</p>`;return;}
  if(!trees.length){box.innerHTML='<p class="hint">No trees saved yet.</p>';return;}
  box.replaceChildren(...trees.map(t=>{const row=document.createElement('div');row.className='resident';row.innerHTML=`<div><strong>${esc(t.name)}</strong><small>${esc(t.title||'Untitled tree')} · ${when(t.saved)}${t.note?' · '+esc(t.note):''}</small></div><div class="resident-actions"><button class="btn small" data-act="open">Open</button><a class="btn small" href="card.html?tree=${t.id}" target="_blank" rel="noopener">Card</a><button class="btn small" data-act="copy">Copy link</button><button class="btn small" data-act="remove" aria-label="Take ${esc(t.name)}'s tree away">Remove</button></div>`;
    row.querySelector('[data-act=open]').onclick=()=>openTree(t.id,true);
    row.querySelector('[data-act=copy]').onclick=async()=>{try{await navigator.clipboard.writeText(t.link);LT().toast('Link copied.');}catch{prompt('Copy this link',t.link);}};
    const rm=row.querySelector('[data-act=remove]');rm.onclick=async()=>{if(rm.dataset.sure!=='1'){rm.dataset.sure='1';rm.textContent='Sure?';setTimeout(()=>{rm.dataset.sure='';rm.textContent='Remove';},3000);return;}try{await api(`/api/trees/${t.id}`,{method:'DELETE'});if(opened?.id===t.id){opened=null;window.history.replaceState(null,'',location.pathname);}LT().toast(`${t.name}'s tree was taken away. Its link no longer opens.`);render();}catch(e){LT().toast(e.message);}};
    return row;}));
}
async function openTree(id,fromList){
  try{const t=await api(`/api/trees/${encodeURIComponent(id)}`);LT().open(t.design,t.story);opened=t.name?{id,name:t.name,note:t.note||''}:null;window.history.replaceState(null,'',`?tree=${id}`);if(fromList){$('residentsDialog').close();LT().toast(`${t.name}'s tree is open.`);}else LT().toast(`${t.design.title||'Your tree'}. Press Play story to hear it.`);}
  catch(e){LT().toast(e.message);}
}
// The dialog and its menu entry.
const dialog=document.createElement('dialog');dialog.id='residentsDialog';dialog.className='glass tree-dialog';dialog.setAttribute('aria-labelledby','residentsTitle');
dialog.innerHTML='<h2 id="residentsTitle">Residents\' trees</h2><div id="residentsBody"></div>';document.body.appendChild(dialog);
const entry=document.createElement('button');entry.id='openResidents';entry.setAttribute('popovertarget','fileMenu');entry.setAttribute('popovertargetaction','hide');entry.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-sprout"/></svg>Residents\' trees…';
$('fileMenu').prepend(entry,document.createElement('hr'));
entry.onclick=()=>{dialog.showModal();refresh();};
// A resident's own link opens their tree, and nothing else.
const asked=new URLSearchParams(location.search).get('tree');
if(asked)openTree(asked,false);
})();
