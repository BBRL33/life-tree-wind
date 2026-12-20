// People and their trees: everyone who shares a story gets a tree kept on the server, a short code and a QR card.
// A helper signs in and starts a tree for one person. Their name and everything else about them is optional. The tree then saves itself as it grows.
// Anyone with the card opens that one tree with /?tree=<id or code>. Loaded after app.js; talks to the server's /api/helper and /api/trees.
(()=>{
const $=id=>document.getElementById(id),LT=()=>window.LifeTree;
const COLORS=[['Red','#c8443c'],['Orange','#e08a2e'],['Yellow','#e3c53c'],['Green','#4f9a5a'],['Teal','#2f9a97'],['Blue','#3f73c4'],['Purple','#7d5bb8'],['Pink','#dd7fa6'],['Brown','#8a623f'],['White','#f2efe6']];
const STYLES=[['photo','Photo'],['russian','Old photo'],['real','Realistic'],['qinglu','Old tale'],['anime','Anime']];
const MUSIC=[['solo','Solo piano'],['duo','Violin and piano'],['trio','Piano trio'],['quartet','String quartet'],['chamber','Chamber ensemble'],['orchestra','Orchestra'],['band','Wind band'],['jazz','Jazz'],['folk','Folk'],['silk','Chinese silk and bamboo'],['song','Pop song band']];
let helper={locked:false,signedIn:false},view='home';
// now: the person whose tree is on show {id,code,person,state}. state: saved | waiting | saving | failed.
let now=null,quiet=false,timer=0,sending=null;
const api=async(path,options={})=>{const res=await fetch(path,{...options,headers:{'content-type':'application/json',...options.headers}}),data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||'Something went wrong. Try again.');return data;};
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const when=t=>t?new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
const dashed=code=>code?`${code.slice(0,4)}-${code.slice(4)}`:'';
const called=(person,code)=>person?.name||`Tree ${dashed(code)}`;
const dot=color=>`<span class="person-dot"${color?` style="background:${esc(color)}"`:''}></span>`;
const setUrl=id=>window.history.replaceState(null,'',id?`?tree=${id}`:location.pathname);

// ---- Saving. A person's tree saves itself a moment after each change, so nothing is lost if the page is closed.
const payload=()=>JSON.stringify({person:now.person,design:LT().current(),story:LT().story()});
function mark(state){if(now)now.state=state;chip();const line=$('personState');if(line&&now)line.textContent=stateText();}
const stateText=()=>({saved:'Saved',waiting:'Saving…',saving:'Saving…',failed:'Not saved. Check the connection.'}[now?.state]||'');
function changed(){if(!now||quiet||!helper.signedIn)return;mark('waiting');clearTimeout(timer);timer=setTimeout(save,1800);}
// Sends what is on show now. A change made while one save is on its way is sent after it.
function save(){
  clearTimeout(timer);timer=0;if(!now)return Promise.resolve();
  const who=now,body=payload();
  const send=async()=>{if(now===who)mark('saving');try{await api(`/api/trees/${who.id}`,{method:'PUT',body});if(now===who&&now.state==='saving')mark('saved');}catch(e){if(now===who)mark('failed');LT().toast(`${called(who.person,who.code)} is not saved yet: ${e.message}`);}};
  return sending=(sending||Promise.resolve()).then(send);
}
// Before another tree replaces this one on screen: send any last change, then let go of the person.
function leave(){if(!now)return;const unsent=now.state==='waiting'||now.state==='failed';if(unsent)save();clearTimeout(timer);timer=0;now=null;setUrl(null);chip();}
window.addEventListener?.('beforeunload',e=>{if(now&&['waiting','saving','failed'].includes(now.state)){save();e.preventDefault();e.returnValue='';}});

// ---- The button in the top bar: who the tree on show belongs to. Only helpers see it.
const cluster=document.createElement('div');cluster.className='glass cluster people-chip';cluster.hidden=true;
cluster.innerHTML='<button id="peopleBtn" class="text-btn" data-tip="People and their trees"></button>';
document.querySelector('.tools')?.prepend(cluster);
function chip(){
  const b=$('peopleBtn');if(!b)return;cluster.hidden=!helper.signedIn;
  b.innerHTML=now?`${dot(now.person.color)}<span class="people-name">${esc(called(now.person,now.code))}</span><small>${esc(now.state==='saved'?'Saved':now.state==='failed'?'Not saved':'Saving…')}</small>`:'<svg class="ic" aria-hidden="true"><use href="#i-sprout"/></svg><span>People</span>';
  entry.lastChild.textContent=helper.signedIn?'People and their trees…':'Open a tree with a code…';
}

// ---- The dialog.
async function refresh(){try{helper=await api('/api/helper');}catch{helper={locked:false,signedIn:false,offline:true};}chip();render();}
const close=()=>$('peopleDialog').close();
const foot=more=>`<div class="dialog-foot">${more||''}<button type="button" id="peopleClose" class="btn small">Close</button></div>`;
function render(){
  const box=$('peopleBody');if(!box)return;
  if(helper.offline)box.innerHTML='<p class="subtle">The server is not running, so trees cannot be kept or opened with a code.</p>'+foot();
  else if(!helper.signedIn)visitor(box);
  else if(view==='home')home(box);
  else details(box,view==='edit'?now:null);
  $('peopleClose').onclick=close;
}
// Someone holding a card: type its code. Helpers sign in below.
function visitor(box){
  box.innerHTML=`<h3>Open your tree</h3><p class="subtle">Type the code printed on your card.</p><form id="codeForm" class="person-code"><input id="codeInput" aria-label="Code on the card" placeholder="ABCD-2345" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="11" required><button class="btn primary">Open</button></form><p id="codeError" class="hint" role="alert"></p>
   <details class="note"><summary>For helpers</summary><p class="hint">Helpers sign in to start a tree for each person and print its card. The people themselves need no account.</p><form id="helperForm"><label class="field" for="helperPassword"><span>Helper password</span><input id="helperPassword" type="password" autocomplete="current-password" required></label><p id="helperError" class="hint" role="alert"></p><button class="btn primary wide">Sign in</button></form></details>`+foot();
  $('codeForm').onsubmit=async e=>{e.preventDefault();$('codeError').textContent='';try{await openTree($('codeInput').value.trim(),false,true);close();}catch(err){$('codeError').textContent=err.message;}};
  $('helperForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/helper/sign-in',{method:'POST',body:JSON.stringify({password:$('helperPassword').value})});location.assign(location.pathname+'?people');}catch(err){$('helperError').textContent=err.message;}};
}
// A helper: start someone's tree, see whose is open, find the others.
function home(box){
  const open=now?`<h3>Open now</h3><div class="person current">${dot(now.person.color)}<div><strong>${esc(called(now.person,now.code))}</strong><small>Code ${dashed(now.code)} · <span id="personState">${stateText()}</span></small></div><div class="person-actions"><button class="btn small" id="personEdit">Details</button><a class="btn small" href="card.html?tree=${now.id}" target="_blank" rel="noopener">Card</a><button class="btn small" id="personDone">Finish</button></div></div>`:'';
  const warn=helper.locked?'':'<p class="hint">No helper password is set. Anyone who can reach this server can see what is written about people and change their trees.</p>';
  box.innerHTML=`<button id="personNew" class="btn primary wide"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>Start a tree for someone new</button>${warn}${open}<h3>Everyone's trees</h3><label class="field person-find" for="personFind"><input id="personFind" type="search" placeholder="Find by name, place or code" aria-label="Find a tree by name, place or code"></label><div id="personList" class="person-list"><p class="hint">Loading…</p></div>`+foot('<button id="helperOut" class="btn small">Sign out</button>');
  $('personNew').onclick=()=>{view='new';render();};
  if(now){$('personEdit').onclick=()=>{view='edit';render();};
    $('personDone').onclick=async()=>{const name=called(now.person,now.code);await save();leave();quiet=true;LT().begin('');quiet=false;LT().toast(`${name} is saved and put away. Ready for the next person.`);render();};}
  $('helperOut').onclick=async()=>{await save();await api('/api/helper/sign-out',{method:'POST'}).catch(()=>{});location.assign(location.pathname);};
  list();
}
async function list(){
  const box=$('personList');let trees;try{trees=await api('/api/trees');}catch(e){box.innerHTML=`<p class="hint">${esc(e.message)}</p>`;return;}
  if(!$('personList'))return;
  if(!trees.length){box.innerHTML='<p class="hint">No trees yet. Start one above.</p>';$('personFind').closest('label').hidden=true;return;}
  const rows=trees.map(t=>{const row=document.createElement('div'),name=called(t.person,t.code);row.className='person';row.dataset.find=[t.person.name,t.person.from,t.code,dashed(t.code),t.title].join(' ').toLowerCase();
    row.innerHTML=`${dot(t.person.color)}<div><strong>${esc(name)}</strong><small>${t.person.name?dashed(t.code)+' · ':''}${t.blocks?esc(t.title||'Untitled tree'):'No story yet'}${t.person.from?' · '+esc(t.person.from):''} · ${when(t.saved)}</small></div><div class="person-actions"><button class="btn small" data-act="open">Open</button><a class="btn small" href="card.html?tree=${t.id}" target="_blank" rel="noopener">Card</a><button class="btn small" data-act="copy">Copy link</button><button class="btn small" data-act="remove" aria-label="Take ${esc(name)} away">Remove</button></div>`;
    row.querySelector('[data-act=open]').onclick=async()=>{try{await openTree(t.id,true);close();}catch(e){LT().toast(e.message);}};
    row.querySelector('[data-act=copy]').onclick=async()=>{try{await navigator.clipboard.writeText(t.link);LT().toast('Link copied.');}catch{prompt('Copy this link',t.link);}};
    const rm=row.querySelector('[data-act=remove]');rm.onclick=async()=>{if(rm.dataset.sure!=='1'){rm.dataset.sure='1';rm.textContent='Sure?';setTimeout(()=>{rm.dataset.sure='';rm.textContent='Remove';},3000);return;}
      try{if(now?.id===t.id){clearTimeout(timer);now=null;setUrl(null);chip();}await api(`/api/trees/${t.id}`,{method:'DELETE'});LT().toast(`${name} was taken away. Its card no longer opens a tree.`);render();}catch(e){LT().toast(e.message);}};
    return row;});
  box.replaceChildren(...rows);
  $('personFind').oninput=()=>{const q=$('personFind').value.trim().toLowerCase().replace(/\s+/g,' ');for(const row of rows)row.hidden=!!q&&!row.dataset.find.includes(q);};
}
// The few things worth knowing about a person, all optional. For a new person this also starts their tree.
function details(box,who){
  const p=who?.person||{},shown=LT().current(),carry=!who&&!now&&shown.nodes.length>0;
  const picks=(name,list,value,none)=>`<div class="person-picks" role="radiogroup">${[['',none],...list].map(([v,label])=>`<label class="pick"><input type="radio" name="${name}" value="${esc(v)}"${v===(value||'')?' checked':''}><span>${name==='pColor'&&v?dot(v):''}${esc(label)}</span></label>`).join('')}</div>`;
  box.innerHTML=`<h3>${who?`About ${esc(called(p,who.code))}`:'Who is telling this story?'}</h3><p class="subtle">Everything here is optional, so ask only what the person is glad to share. Only signed-in helpers can see it.</p>
  <form id="personForm"><div class="person-grid"><label class="field" for="pName"><span>Name or nickname</span><input id="pName" maxlength="80" autocomplete="off" value="${esc(p.name)}"></label><label class="field" for="pFrom"><span>Where they are from</span><input id="pFrom" maxlength="80" autocomplete="off" placeholder="A country, a town" value="${esc(p.from)}"></label></div>
   <label class="field" for="pBackground"><span>A little about them</span><textarea id="pBackground" maxlength="600" rows="2" placeholder="Their work, family, languages, what they love">${esc(p.background)}</textarea></label>
   <div class="field"><span>Favourite colour</span>${picks('pColor',COLORS.map(([label,hex])=>[hex,label]),p.color,'No favourite')}</div>
   <div class="field"><span>Picture style</span>${picks('pStyle',STYLES,p.style,'Let the story choose')}</div>
   <label class="field" for="pMusic"><span>Music they like</span><select id="pMusic">${[['','Let the story choose'],...MUSIC].map(([v,label])=>`<option value="${v}"${v===(p.music||'')?' selected':''}>${label}</option>`).join('')}</select></label>
   <div class="person-grid"><label class="field" for="pEmail"><span>Email, to send them their tree</span><input id="pEmail" type="email" maxlength="120" autocomplete="off" value="${esc(p.email)}"></label><label class="field" for="pPhone"><span>Phone</span><input id="pPhone" type="tel" maxlength="40" autocomplete="off" value="${esc(p.phone)}"></label></div>
   <label class="field" for="pNote"><span>Note for helpers</span><input id="pNote" maxlength="300" autocomplete="off" placeholder="For example: room 12, prefers mornings" value="${esc(p.note)}"></label>
   ${carry?`<label class="person-carry"><input id="pCarry" type="checkbox"> This is their tree already: keep “${esc(shown.title||'Untitled tree')}” and its story for them</label>`:''}
   <p class="hint">Where they are from and the few words about them go to the AI reader with their story, to help it choose the scene and music. Their name, email, phone and the note never leave this site.</p>
   <p id="personError" class="hint" role="alert"></p>
   <div class="row"><button class="btn primary">${who?'Save details':'Start their story'}</button><button type="button" id="personBack" class="btn">Back</button></div></form>`+foot();
  $('personBack').onclick=()=>{view='home';render();};
  $('personForm').onsubmit=async e=>{e.preventDefault();
    const picked=name=>document.querySelector(`input[name=${name}]:checked`)?.value||'';
    const person={name:$('pName').value.trim(),from:$('pFrom').value.trim(),background:$('pBackground').value.trim(),color:picked('pColor'),style:picked('pStyle'),music:$('pMusic').value,email:$('pEmail').value.trim(),phone:$('pPhone').value.trim(),note:$('pNote').value.trim()};
    try{
      if(who){who.person=person;await save();if(who.state==='failed')return;LT().toast('Details saved.');}
      else{const keep=!!$('pCarry')?.checked;await save();
        const made=await api('/api/trees',{method:'POST',body:JSON.stringify(keep?{person,design:LT().current(),story:LT().story()}:{person})});
        leave();now={id:made.id,code:made.code,person,state:'saved'};setUrl(made.id);
        if(!keep){quiet=true;LT().begin('');quiet=false;}
        chip();close();LT().toast(keep?`Saved for ${called(person,made.code)}. Code ${dashed(made.code)}.`:`${called(person,made.code)} is ready, code ${dashed(made.code)}. Write or speak the story, then press Read my story.`);}
      view='home';render();
    }catch(err){$('personError').textContent=err.message;}};
  $('pName').focus();
}
// Opens one tree: from a card's link, a typed code, or the helpers' list.
async function openTree(key,fromList,strict){
  try{
    const t=await api(`/api/trees/${encodeURIComponent(key)}`);
    if(now){await save();leave();}
    quiet=true;if(t.person&&!t.design.nodes.length)LT().begin(t.story);else LT().open(t.design,t.story);quiet=false;
    // Only a signed-in helper is sent the person, so the tree can then be changed and saves itself.
    if(t.person){helper.signedIn=true;now={id:t.id,code:t.code,person:t.person,state:'saved'};}
    setUrl(t.id);chip();
    LT().toast(t.person?`${called(t.person,t.code)} is open. Changes save themselves.`:`${t.design.title||'Your tree'}. Press Play story to hear it.`);
  }catch(e){quiet=false;if(strict||fromList)throw e;LT().toast(e.message);}
}

const dialog=document.createElement('dialog');dialog.id='peopleDialog';dialog.className='glass tree-dialog';dialog.setAttribute('aria-labelledby','peopleTitle');
dialog.innerHTML='<h2 id="peopleTitle">People and their trees</h2><div id="peopleBody"></div>';document.body.appendChild(dialog);
const entry=document.createElement('button');entry.id='openPeople';entry.setAttribute('popovertarget','fileMenu');entry.setAttribute('popovertargetaction','hide');entry.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-sprout"/></svg><span>Open a tree with a code…</span>';
$('fileMenu').prepend(entry,document.createElement('hr'));
const show=()=>{view='home';dialog.showModal();refresh();};
entry.onclick=show;cluster.onclick=show;

// The editor asks who is telling the story, and says when the tree changes or an example is about to replace it.
Object.assign(LT(),{
  teller:()=>now&&{about:[now.person.from&&`From: ${now.person.from}.`,now.person.background&&`About them: ${now.person.background}`].filter(Boolean).join(' '),style:now.person.style,music:now.person.music},
  changed,
  leaving:()=>{if(!now)return;const name=called(now.person,now.code);leave();LT().toast(`${name} is saved and put away.`);}});
$('storyText')?.addEventListener?.('input',changed);

// A card's link opens that tree and nothing else. Without one, helpers get their button, and /?people opens the list.
const asked=new URLSearchParams(location.search);
if(asked.get('tree'))openTree(asked.get('tree'),false);
else api('/api/helper').then(h=>{helper=h;chip();if(asked.has('people')){setUrl(null);show();}}).catch(()=>{});
})();
