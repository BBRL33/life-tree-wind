(() => {
 'use strict';
 const $=id=>document.getElementById(id),M=TreeModel,L=DodonaLibrary;
 const svgNS='http://www.w3.org/2000/svg';
 const say=t=>{$('homeStatus').textContent=t;};
 let trees=[],failure='';
 const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 function write(key,value){try{localStorage.setItem(key,value);}catch{say('Browser storage is unavailable. Preferences will reset after this visit.');}}
 // A fixed skyline, with two layers of conifers at different scales.
 for(let i=0;i<95;i++){
  const x=236+7*i,near=i%3===1,y=near?267-(x-531)**2*.00043:226-((x-490)**2)*.00038;
  const pine=document.createElementNS(svgNS,'use');
  pine.setAttribute('href','#fir');
  const scale=(near?.42:.17)*(.6+.9*Math.sin(i*7.8)**2)*(x>725?2:1);
  pine.setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');
  $(near?'groveNear':'groveFar').append(pine);
 }
 // Render an older save or a save made in Plan/Walk using the same local
 // Viewer. Only one renderer is ever active here, and only on a cache miss.
 let pending=Promise.resolve();
 async function renderPreview(item){
  const frame=document.createElement('iframe');
  frame.className='preview-renderer';frame.inert=true;frame.tabIndex=-1;
  frame.setAttribute('aria-hidden','true');frame.title='Tree preview';
  frame.src='/viewer?id='+encodeURIComponent(item.id);
  document.body.append(frame);
  try{
   for(let i=0;i<160;i++){
    await new Promise(resolve=>setTimeout(resolve,150));
    const viewer=frame.contentWindow;
    if(viewer.document.getElementById('loadError')?.open)break;
    if(!viewer.LifeTree?.thumbnail)continue;
    const image=await viewer.LifeTree.thumbnail();
    if(image){
     await L.preview(item,image).catch(()=>{});
     return image;
    }
   }
  }finally{frame.remove();}
 }
 const visible='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   visible.unobserve(entry.target);entry.target.loadPreview();
  }
 },{rootMargin:'240px'}):null;
 function showPreview(art,item){
  art.loadPreview=async()=>{
   let image=await L.preview(item).catch(()=>null);
   if(!image){
    pending=pending.then(async()=>{
     if(!art.isConnected)return;
     return await L.preview(item).catch(()=>null)||renderPreview(item);
    }).catch(()=>null);
    image=await pending;
   }
   if(!art.isConnected)return;
   if(!image){art.textContent='View tree';return;}
   const img=new Image(),url=URL.createObjectURL(image);
   img.alt='';img.onload=img.onerror=()=>URL.revokeObjectURL(url);
   img.src=url;art.replaceChildren(img);
  };
  if(visible)visible.observe(art);else art.loadPreview();
 }
 function card(item){
  const article=document.createElement('article'),design=item.design;
  article.className='saved-tree';
  article.innerHTML=`<a class="card-art">Loading preview…</a>
   <div class="card-info"><h2></h2><p></p>
   <div class="card-actions">
   <a class="edit btn"><svg class="ic" aria-hidden="true"><use href="/controls.svg#edit"/></svg>Edit</a>
   <a class="view btn"><svg class="ic" aria-hidden="true"><use href="/controls.svg#view"/></svg>View</a>
   <button class="add-woods btn" title="Add to Woods"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>Woods</button>
   <button class="delete-tree btn"><svg class="ic" aria-hidden="true"><use href="#i-trash-2"/></svg></button></div></div>`;
  const find=s=>article.querySelector(s),title=design.title||'Untitled tree';
  const art=find('.card-art');
  art.href=find('.view').href='/viewer?id='+item.id;art.setAttribute('aria-label','View '+title);
  find('.edit').href='/editor?id='+item.id;
  find('h2').textContent=title;
  find('p').textContent=M.TREES[design.tree].name+' · '+new Date(item.saved).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
  showPreview(art,item);
  find('.add-woods').onclick=()=>{
   try{localStorage.setItem('life-tree-woods-pending',JSON.stringify(design));location.assign('/woods');}
   catch{say('Couldn’t add the tree. Check your browser storage.');}
  };
  const remove=find('.delete-tree');
  remove.setAttribute('aria-label','Delete '+title);
  remove.onclick=()=>{
   if(!confirm('Delete “'+title+'” from this browser? This cannot be undone.'))return;
   try{L.remove(item.id);refresh();}catch{say('Couldn’t delete this tree.');}
  };
  return article;
 }
 function render(){
  const query=$('findTree').value.trim().toLowerCase(),order=$('sortTrees').value;
  const rows=trees.filter(t=>(t.design.title+' '+M.TREES[t.design.tree].name).toLowerCase().includes(query));
  if(order!=='recent'){
   const by=t=>order==='name'?t.design.title:M.TREES[t.design.tree].name;
   rows.sort((a,b)=>by(a).localeCompare(by(b)));
  }
  $('libraryCount').textContent=trees.length?trees.length+' saved '+(trees.length===1?'tree':'trees')+' on this device':'Your stories, scenes and music in one place.';
  $('welcome').hidden=!!trees.length;
  document.querySelector('.library-tools').hidden=!trees.length;
  visible?.disconnect();
  $('collection').replaceChildren(...rows.map(card));
  say(failure||(trees.length&&!rows.length?'No trees match your search.':''));
 }
 function refresh(){
  failure='';
  const unreadable=()=>{failure='One or more saves couldn’t be opened. Their data is still in browser storage.';};
  try{
   try{L.migrate();}catch{unreadable();}
   trees=L.list(unreadable);
   if(read('life-tree-story-draft')&&!read('life-tree-builder-v2')&&!read('dodona-draft-recovered')){
    if(!L.get('draft')){
     const design=M.empty();design.title='Recovered draft';
     const seed=M.newNode('growth');seed.size=.65;design.nodes.push(seed);
     L.save({id:'draft',design,story:read('life-tree-story-draft')});
    }
    write('dodona-draft-recovered','yes');trees=L.list(unreadable);
   }
  }catch{failure='Couldn’t read all your trees. Check browser storage before saving new work.';}
  render();
 }
 $('sortTrees').onchange=$('findTree').oninput=render;
 addEventListener('pageshow',refresh);
 addEventListener('storage',e=>{if(!e.key||e.key.startsWith('dodona-tree-v1:'))refresh();});
 $('newTree').onclick=()=>$('startDialog').showModal();
 $('writeFirst').onclick=()=>location.assign('/editor?new=story');
 $('buildFirst').onclick=()=>location.assign('/editor?new=manual');
 $('importFirst').onclick=()=>$('importFile').click();
 $('importFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   if(file.size>300000)throw Error('This design is too large.');
   const design=M.validate(JSON.parse(await file.text()));
   const saved=L.save({id:L.fresh(),design});
   location.assign('/editor?id='+saved.id);
  }catch(error){$('startDialog').close();say('Import failed. '+error.message);}
  finally{e.target.value='';}
 };
 function leafIcon(name){
  const svg=document.createElementNS(svgNS,'svg'),p=document.createElementNS(svgNS,'path');
  svg.setAttribute('viewBox','-.8 -1.06 1.6 1.12');svg.setAttribute('class','leaf-ic');svg.setAttribute('aria-hidden','true');
  p.setAttribute('d','M'+M.LEAVES[name].map(([x,y])=>x+' '+(-y)).join('L')+'Z');svg.append(p);return svg;
 }
 const browse=TreeExamplePicker.mount(M,TreeMusic,TreeExamples,leafIcon,ex=>location.assign('/editor?example='+encodeURIComponent(ex.id)));
 $('exploreFirst').onclick=()=>{$('startDialog').close();browse();};

 const lessons=[
  ['Start with a story','Choose New tree to write, build by hand, open a file or browse examples. If you’re writing, select Read my story, check the Breakdown, then choose Grow my tree.','lasttrain'],
  ['Shape a branch','Pick a path on the left to extend your tree. Select a branch in 3D or Plan to edit its details. Select it again or click the ground to return to Paths.','forest-camp'],
  ['Make it sound like you','Press Play story to listen. Open Score and choose Music to change the ensemble, key or tempo. Build holds the printable parts and assembly guide.','falls'],
  ['Save and explore','Exit returns here. After an edit, choose Save & exit to keep your changes. Choose View on a saved tree, then Walk. Move with WASD, sprint with Shift and jump with Space. Press Esc to pause. On touchscreens, drag on the left to move and on the right to look around.','aurora-detail']
 ];
 let lesson=0;
 function showLesson(n){
  lesson=n;
  const [title,text,image]=lessons[n];
  $('stepNumber').textContent='Tutorial · '+(n+1)+' / '+lessons.length;
  $('lessonTitle').textContent=title;$('lessonText').textContent=text;
  $('lessonImage').src='previews/'+image+'.webp?v=100';$('lessonBack').disabled=!n;
  $('lessonNext').textContent=n===lessons.length-1?'Got it':'Next';
  if(!$('tutorial').open)$('tutorial').showModal();
  $('lessonNext').focus();
 }
 $('lessonBack').onclick=()=>showLesson(lesson-1);
 $('lessonNext').onclick=()=>lesson+1===lessons.length?$('tutorial').close():showLesson(lesson+1);
 $('tutorial').onclose=()=>write('dodona-tutorial-v1','seen');
 $('tourBtn').onclick=()=>showLesson(0);
 const privacy=$('privacyDialog'),cookieKey='dodona-sign-in-cookie';
 let allow=read(cookieKey);
 function firstTour(){if(!read('dodona-tutorial-v1'))showLesson(0);}
 function preferences(){privacy.showModal();}
 async function decide(yes){
  if(!yes){
   try{
    const status=await fetch('/api/helper').then(r=>r.json());
    if(status.locked&&status.signedIn){
     const r=await fetch('/api/helper/sign-out',{method:'POST'});
     if(!r.ok)throw Error();
     $('peopleDialog').close();
    }
   }catch{say('Couldn’t check an existing sign-in. You can clear this site’s cookies in your browser.');}
  }
  allow=yes?'allow':'decline';write(cookieKey,allow);privacy.close();
  dispatchEvent(new Event('cookie-choice'));
 }
 $('cookieYes').onclick=()=>decide(true);
 $('cookieNo').onclick=()=>decide(false);
 privacy.oncancel=e=>{e.preventDefault();if(allow)privacy.close();else decide(false);};
 privacy.onclose=firstTour;
 $('cookieSettings').onclick=preferences;
 window.DodonaHome={preferences,allowsLogin:()=>allow==='allow',trees:()=>trees,say};
 if(!allow)preferences();else firstTour();
})();
