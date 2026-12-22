/* Diary → blocks. A small keyword reader that runs locally (nothing is sent anywhere): it finds the feeling each sentence's words carry,
   gathers the sentences into moments, and plans a tree and its music from the shape of the whole story. It is a fallback: an AI reader understands far more. */
(function(root,factory){const common=typeof module==='object'&&module.exports,api=factory(common?require('./narrative.js'):root.TreeNarrative,()=>common?require('./model.js'):root.TreeModel,common?require('./music.js'):root.TreeMusic,()=>common?require('./examples.js'):root.TreeExamples);if(common)module.exports=api;else root.TreeDiary=api;})(typeof self!=='undefined'?self:this,function(Narrative,getModel,Music,getExamples){
'use strict';
// English terms match as whole words with the endings their spelling takes (fail, fails, failed, failing; hope, hopes, hoped), so that win does not find wind or winter; a term ending in * matches any word that starts with it; Chinese matches anywhere in the sentence.
const LEX={
 success:'won|win|winning|winner|award*|prize|passed|graduat*|achiev*|accomplish*|proud|pride|promot*|accepted|got into|succe*|first place|made it|scored|celebrat*|champion*|triumph*|victor*|reward*|rescued|saved|freed|set free|rejoic*|cheered|at last|成功|获奖|得奖|赢|考上|毕业|通过|骄傲|录取|冠军|胜利|终于|凯旋',
 failure:'failed|fail|lost|lose|losing|mistake|rejected|fired|dropped|broke|broken|missed|regret*|didn\'t make|couldn\'t|could not|flunk*|defeat*|ruin*|too late|in vain|debt*|fell|stumbl*|collaps*|worthless|useless|失败|输|失去|错|被拒|落榜|后悔|没考上|来不及|徒劳|落空',
 conflict:'argu*|fight|fighting|fought|conflict|disagree*|angry|anger|yell|tension|clash*|rival*|struggl*|torn|divorc*|bully|bullied|quarrel*|kill|murder*|struck|strike|beat|beaten|war|battle*|enemy|enemies|threat*|rage|furious|hate|hated|afraid|fear|terror|terrified|scream*|shout*|attack*|chase|storm|danger*|mock*|cruel|吵架|冲突|争吵|生气|矛盾|打架|对立|欺负|愤怒|害怕|恐惧|战|嘲笑|逼',
 sadness:'sad|sadly|sadness|cried|cry|crying|tears|wept|weep*|sob|sobbed|sobbing|lonely|loneliness|alone|missing|miss him|miss her|miss them|miss you|miss my|died|die|dying|dead|death|grief|griev*|depress*|hurt|goodbye|farewell|heartbroken|mourn*|passed away|moved away|funeral|grave|buried|sorrow*|sigh|froze to death|难过|伤心|哭|孤独|想念|去世|离开|痛|失落|死|悲|泪|凄|寂寞|叹',
 friendship:'friend*|met|together|team|buddy|partner*|classmate*|roommate*|love|loving|beloved|married|marry|joined|family|brother*|sister*|mentor*|helped|kindness|embrac*|hug|hugged|kiss|thank*|comfort*|cared for|companion*|朋友|认识|一起|同学|伙伴|家人|爱|结婚|老师|帮|陪|感谢|拥抱',
 hope:'hope|hoping|hopeful|dream|wish|someday|one day|future|believe|believing|recover*|heal|better|start over|new beginning|looking forward|will be|dawn|sunrise|promis*|pray|prayer*|determined|resolv*|希望|梦想|未来|相信|重新|期待|好起来|愿|盼|决心',
 pause:'stopped|stop|stopping|quit|quitting|paused|gave up|give up|given up|took a break|ended|stuck|waiting|waited|blocked|on hold|locked|trapped|prison*|imprison*|silence|silent|no longer|fell asleep|停|放弃|暂停|休息|结束|卡住|搁置|等|沉默|不再',
 growth:'learn*|start|began|begin|beginning|grew|grow|growing|moved|practic*|studi*|study|new|school|born|first|improv*|train|trained|training|work|built|build|building|travel*|journey*|学|开始|成长|搬|第一次|练习|进步|出发',
 leaf:'today|now|these days|nowadays|currently|to this day|ever since|still|my voice|i sing|i want to say|现在|如今|今天|至今|唱|声音'
};
const esc=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),ascii=t=>/^[\x00-\x7f]+$/.test(t),ending=t=>/e$/.test(t)?'(?:s|d|ly)?':/(?:s|x|z|ch|sh)$/.test(t)?'(?:es|ed|ing)?':/y$/.test(t)?'(?:s|ed|ing)?':'(?:s|ed|ing|ly)?',word=list=>new RegExp("(?<![a-z'])(?:"+list.map(t=>t.endsWith('*')?esc(t.slice(0,-1))+"[a-z']*":esc(t)+ending(t)).join('|')+")(?![a-z'])",'g');
const MATCH=Object.fromEntries(Object.entries(LEX).map(([type,list])=>{const terms=list.split('|');return [type,{re:word(terms.filter(ascii)),zh:terms.filter(t=>!ascii(t))}];}));
// A word that is denied (never stopping, did not win, 没有哭) does not count.
const DENIED=/(?:\bnever|\bnot|\bno|n't|\bwithout|\bnor)\s+(?:[a-z']+\s+)?$/,hits=(m,low)=>{const seen=new Set();for(const x of low.matchAll(m.re))if(!DENIED.test(low.slice(Math.max(0,x.index-26),x.index)))seen.add(x[0]);return seen.size+m.zh.filter(t=>low.includes(t)&&!['不','没','没有','未'].some(no=>low.includes(no+t))).length;};
const WEIGHT={leaf:.6},ORDER=['pause','sadness','friendship','failure','conflict','success','hope','leaf','growth'],FIRST=/(?<![a-z'])(?:i|i'm|i've|my|me|we|our)(?![a-z'])|我/;
// A Voice leaf is the teller speaking in the present, so it needs a first person as well as a "now".
function score(sentence){const low=String(sentence).toLowerCase(),result={};for(const [type,m]of Object.entries(MATCH))result[type]=hits(m,low)*(WEIGHT[type]||1);if(!FIRST.test(low))result.leaf=0;return result;}
function best(s){let type='growth',top=0;for(const t of ORDER)if(s[t]>top){top=s[t];type=t;}return {type,top};}
function classify(sentence){return best(score(sentence)).type;}
// Sentences end at . ! ? and their Chinese forms, after any closing quote. A title (Mr. Dr. St.) or an initial does not end one, a quotation is not cut from the "he said" that follows it, and a scrap of a word or two joins the sentence before it.
const DOT='\u2024',TITLES=/\b(Mr|Mrs|Ms|Mx|Dr|St|Prof|Sr|Jr|Mt|Col|Gen|Capt|Lt|Sgt|Rev|Hon|Mme|Mlle|vs|etc|No|[A-Z])\./g,CLOSE='"\'\u201d\u2019\u300d\u300f)\\]',SPLIT=new RegExp('(?<=[.!?;]['+CLOSE+']*)\\s+(?=["\'\u201c\u2018(\\[]?[A-Z0-9\u3400-\u9fff])|(?<=[\u3002\uff01\uff1f\uff1b]['+CLOSE+']*)(?![\\s'+CLOSE+'\u3002\uff01\uff1f\uff1b])\\s*|\\n+');
const small=t=>{const bare=t.replace(/[\s.!?。！？；;,，"'“”‘’「」『』]/g,'');return /[\u3400-\u9fff]/.test(bare)?bare.length<5:(t.match(/[A-Za-z0-9']+/g)||[]).length<3;};
function split(text){const out=[];for(const raw of String(text).replace(TITLES,'$1'+DOT).split(SPLIT)){const t=(raw||'').trim().replaceAll(DOT,'.');if(t.replace(/[\s.!?。！？]/g,'').length<2)continue;if(out.length&&small(t))out[out.length-1]+=(/[\u3400-\u9fff]/.test(out[out.length-1]+t)?'':' ')+t;else out.push(t);}return out;}
function shortLabel(t){const s=t.replace(/[.!?。！？；;]+["'”’」』]*$/,'');if(/[^\x00-\x7f]/.test(s)&&!/\s/.test(s.slice(0,12)))return s.length>12?s.slice(0,12)+'…':s;if(s.length<=28)return s;const cut=s.slice(0,28),at=cut.lastIndexOf(' ');return (at>12?cut.slice(0,at):cut)+'…';}
const NOT_NAMES=new Set('The A An He She It They We I You His Her Their Its My Our Your Then When But And So Now There This That These Those In On At For With After Before Mr Mrs Ms Dr Miss Sir Lady Madame Old Little Uncle Aunt One All Each Every No Not If As To From By God Christmas'.split(' '));
function friendName(t){for(const m of t.matchAll(/(?<![\p{L}])(?:met|with|friend|named|and)\s+(\p{Lu}[\p{Ll}'’-]{1,20})(?![\p{L}])/gu))if(!NOT_NAMES.has(m[1]))return m[1];return null;}
// A long story is gathered into at most MOMENTS moments, so that it grows a tree and not a pole: a sentence with no feeling in it joins the moment before, then neighbours of the same feeling join, then the faintest moment joins a neighbour.
const MOMENTS=18;
function read(text){const unit=/[㐀-鿿]/.test(text)?.4:1,list=split(text).map(t=>{const {type,top}=best(score(t));return {texts:[t],type,top,lead:t};});
 const join=(a,b)=>{const keep=b.top>a.top?b:a;return {texts:[...a.texts,...b.texts],type:keep.type,top:Math.max(a.top,b.top),lead:keep.lead};},size=m=>m.texts.join(' ').length;
 // Each pass joins the smallest pair it may join, and stops as soon as the story fits; a Chinese character carries about as much as two and a half letters.
 const gather=(may,limit,weight=(a,b)=>size(a)+size(b))=>{while(list.length>MOMENTS){let at=0,low=Infinity;for(let i=1;i<list.length;i++){if(!may(list[i-1],list[i])||size(list[i-1])+size(list[i])>limit*unit)continue;const k=weight(list[i-1],list[i]);if(k<low){low=k;at=i;}}if(!at)break;list.splice(at-1,2,join(list[at-1],list[at]));}};
 gather((a,b)=>!b.top,420);gather((a,b)=>a.type===b.type,560);gather(()=>true,Infinity,(a,b)=>a.top+b.top+(size(a)+size(b))/(400*unit));
 return list.map(m=>{const t=m.texts.join(/[㐀-鿿]/.test(m.lead)?'':' ');return {text:t,type:m.type,label:shortLabel(m.lead),friend:friendName(t),intensity:m.top>=3||/[!！]/.test(m.lead)&&m.top?3:m.top?2:1};});}
// The kind of tree for a story when no AI reader chose one: a tree the story keeps returning to, else the tree its shape of life suggests.
const NAMED={mangrove:/\bmangroves?\b|红树林/g,spruce:/\bspruces?\b|云杉/g,cedar:/\bcedars?\b|雪松/g,acacia:/\bacacias?\b|金合欢/g,jungle:/\b(?:jungle|rainforest) trees?\b|热带雨林/g,persimmon:/\bpersimmons?\b|柿子|柿树/g,cherry:/\bcherry[- ](?:trees?|blossoms?)\b|\bsakura\b|樱花|樱桃树/g,willow:/\bwillows?\b|柳树|杨柳|垂柳|柳枝/g,pine:/\bpines\b|\bpine[- ](?:trees?|forests?|woods?)\b|松树|松柏|青松|松林/g,maple:/\bmaples?\b|枫树|枫叶/g,ginkgo:/\bginkgos?\b|银杏/g,oak:/\boaks?\b|\bacorns?\b|橡树/g,birch:/\bbirch(?:es)?\b|桦树|白桦/g,apple:/\bapple[- ]trees?\b|\borchards?\b|苹果树|果园/g};
const WATER=/\b(?:river|lake|sea|ocean|row(?:ed|ing)?|swim\w*|swam|boat|rain\w*)\b|河|湖|海|船|雨/g,HOME=/\b(?:kitchen|cook(?:ed|ing)?|recipe|dinner|supper|grandmother|grandma|grandfather|grandpa|harvest|garden|hearth)\b|厨房|做饭|外婆|奶奶|外公|爷爷|团圆|饭桌/g,MOVE=/\bmoved (?:to|away)\b|\bmove to\b|\bimmigra\w*|\bemigra\w*|\bnew (?:country|city|land)\b|\babroad\b|\bleft home\b|搬|移民|出国|离开家|异乡/g;
const WHY={en:{mangrove:'Changing water calls for a web of supporting roots.',spruce:'A high, narrow crown rises through the winter.',cedar:'The tiers shelter those who come after.',acacia:'A broad crown offers shade through the dry season.',jungle:'Vines link many lives in one tall canopy.',named:'The story keeps returning to this tree.',willow:'Much of this story is loss carried and lived with.',maple:'This is a story of moving and changing.',persimmon:'Home, family and food run through this story.',pine:'This story keeps going through hard seasons.',cherry:'Friendship and hope fill this story.',birch:'A short story: a young tree on new ground.',apple:'What is striven for in this story is won.',oak:'A long, steady life with deep roots.'},
 zh:{mangrove:'潮水起落，许多支柱根一起稳住树身。',spruce:'尖尖的树冠穿过寒冬。',cedar:'层层枝叶为后来的人遮风挡雨。',acacia:'伞状树冠在旱季投下绿荫。',jungle:'藤蔓把许多生命连在一起。',named:'这个故事一再回到这棵树。',willow:'这个故事里有许多失去，被默默地背负着。',maple:'这是一个迁徙与改变的故事。',persimmon:'家、亲人和饭桌贯穿着这个故事。',pine:'这个故事在艰难的季节里一直走下去。',cherry:'友情与希望充满了这个故事。',birch:'一个短短的故事：新土上的一棵小树。',apple:'故事里所追求的，终于得到了。',oak:'漫长而安稳的一生，根扎得很深。'}};
const FEELS={sadness:'willow',failure:'pine',conflict:'pine',pause:'pine',friendship:'cherry',hope:'cherry',success:'apple'};
const SPECIES_WORDS={
 juniper:/\bjunipers?\b|杜松|真柏/,sequoia:/\b(sequoias?|redwoods?)\b|红杉/,cypress:/\bcypress(?:es)?\b|柏树/,
 baobab:/\bbaobabs?\b|猴面包树/,banyan:/\bbanyans?\b|榕树/,palm:/\b(coconut palms?|palm trees?|palm grove|coconut trees?)\b|椰树|椰子树|棕榈/,
 olive:/\bolive (?:trees?|groves?|orchards?|bonsai)\b|橄榄树/,magnolia:/\bmagnolias?\b|木兰|玉兰/,jacaranda:/\bjacarandas?\b|蓝花楹/,
 lemon:/\blemon (?:trees?|orchards?|groves?|blossoms?|bonsai)\b|柠檬树/
};
// Ordinary starters only. Species tied to a particular habitat are chosen below.
const STARTERS=['apple','birch','maple','oak','cedar','ginkgo','cherry','magnolia','jacaranda','pine'];
function starterTree(previous){
 const choices=STARTERS.filter(tree=>tree!==previous);
 return choices[Math.floor(Math.random()*choices.length)];
}
function chooseTree(text,entries=read(text),currentTree){const low=String(text).toLowerCase(),found=re=>new Set(low.match(re)||[]).size,times=re=>(low.match(re)||[]).length,n=entries.length||1,why=WHY[/[㐀-鿿]/.test(text)?'zh':'en'],as=(tree,reason=tree)=>({tree,treeReason:why[reason]});
 const catalogue=getModel();
 const species=tree=>({tree,treeReason:catalogue.TREES[tree].meaning});
 const adapted=catalogue?.habitatTree(catalogue.specialPlace(low));
 if(adapted&&adapted!=='alien')return species(adapted);
 if(adapted==='alien'||/\b(starblooms?|alien trees?|extraterrestrial trees?)\b|外星树/.test(low))return {tree:'alien',treeReason:/[㐀-鿿]/.test(text)?'发光的星叶在陌生的星球上寻找同伴。':'A twisting Starbloom reaches for light in an unfamiliar world.'};
 for(const [id,re] of Object.entries(SPECIES_WORDS))if(re.test(low))return species(id);
 if(catalogue?.isBonsai(text)){
  for(const [tree,re] of Object.entries(NAMED))if(times(re))return as(tree,'named');
  return species('juniper');
 }
 // One passing mention (hands like pine bark, an apple thrown) is not what the story is about, unless the story is only a few lines long.
 for(const [tree,re]of Object.entries(NAMED))if(times(re)>=(split(text).length>3?2:1))return as(tree,'named');
 const local={greenhouse:'lemon',atoll:'palm',islands:'palm',vineyard:'cypress',ruins:'olive',karst:'banyan',badlands:'baobab',valley:'sequoia',zen:'juniper',orchard:'apple'};
 const native=local[catalogue?.specialPlace(text)];if(native)return species(native);
 // Use habitat and relationships even when the narrator never names a species.
 if(/\b(mangroves?|estuary|tidal|marsh|delta|swamp|brackish)\b|红树林|潮滩|沼泽/.test(low))return as('mangrove');
 if(/\b(jungle|rainforest|monsoon|tropical forest)\b|雨林|丛林/.test(low))return as('jungle');
 if(/\b(savanna|savannah|drought|oasis|acacia)\b|草原|干旱/.test(low))return as('acacia');
 if(/\b(spruce|alpine|summit|blizzard|glacier)\b|山顶|暴雪|冰川/.test(low))return as('spruce');
 if(/\b(cedar|generations|ancestors|ancestral)\b|祖辈|世代/.test(low))return as('cedar');
 const tally={willow:0,pine:0,cherry:0,apple:0};for(const e of entries)if(FEELS[e.type])tally[FEELS[e.type]]++;
 if(tally.willow>=2&&found(WATER))return as('willow');if(found(MOVE))return as('maple');if(found(HOME)>=2)return as('persimmon');
 // Otherwise the feeling that fills most of the story chooses; when two fill it equally, the one the story ends on.
 const top=Math.max(...Object.values(tally));if(top>=Math.max(1,n*.2)){const tied=Object.keys(tally).filter(k=>tally[k]===top),ending=FEELS[[...entries].reverse().find(e=>FEELS[e.type])?.type];return as(tied.includes(ending)?ending:tied[0]);}
 if(n>4)return as('oak');
 // An unfinished branch keeps its existing species through redraws and save/load.
 // For a fresh reading, use the same words to break ties consistently.
 if(/\b(remember|memories|childhood|reminisce)\b|记得|回忆|童年/.test(low))return species('ginkgo');
 if(/\b(learn\w*|practi[cs]\w*|studied|taught)\b|学习|练习/.test(low))return species('apple');
 if(/\b(start(?:ed)? (?:over|again)|fresh start|new beginning)\b|重新开始|新的开始/.test(low))return as('birch');
 if(STARTERS.includes(currentTree))return species(currentTree);
 return species(STARTERS[hash(storyKey(low))%STARTERS.length]);
}
// The ensemble for a story that is itself about making music: the one it names most (a single passing mention does not count, unless the story is only a few lines long).
// Any other story leaves the choice to the tree once it has grown (TreeMusic.fitEnsemble).
const PLAYED={silk:/\berhus?\b|\bpipas?\b|\bguzhengs?\b|\bdizi\b|二胡|琵琶|古筝|笛子|扬琴|民乐/g,jazz:/\bjazz\w*|\bsax(?:ophone)?s?\b|\bblues\b|\bvibraphones?\b|\bimprovis\w*|爵士|萨克斯/g,band:/\b(?:marching|wind|concert|brass|pep) bands?\b|\bband (?:camp|practice|room|director)\b|\btrumpets?\b|\btrombones?\b|\btubas?\b|\bclarinets?\b|\bparades?\b|军乐|管乐|铜管|小号|长号|鼓号队/g,
 orchestra:/\borchestras?\b|\bsymphon\w*|\bconductors?\b|\bconcertos?\b|交响|管弦|乐团|指挥/g,quartet:/\bquartets?\b|\bviolas?\b|四重奏|中提琴/g,trio:/\bviolins?\b|\bcellos?\b|\bduets?\b|\btrios?\b|小提琴|大提琴|二重奏|三重奏/g,
 piano:/\bpianos?\b|\bpianists?\b|\bsonatas?\b|钢琴/g,folk:/\bguitars?\b|\bfiddles?\b|\bbanjos?\b|\baccordions?\b|\bharmonicas?\b|\bfolk (?:songs?|music|tunes?)\b|\bcampfires?\b|吉他|民谣|口琴|手风琴|山歌/g};
function chooseEnsemble(text){const low=String(text).toLowerCase();
 if(/\bviolins?\b|小提琴/.test(low)&&/\bpiano(s|ists?)?\b|钢琴/.test(low)&&!/\b(cellos?|trios?|orchestras?|quartets?)\b|大提琴|三重奏|四重奏|管弦/.test(low))return 'duo';
 const tally=Object.entries(PLAYED).map(([id,re])=>[id,(low.match(re)||[]).length]).sort((a,b)=>b[1]-a[1]);return tally[0][1]>=(split(text).length>3?2:1)?tally[0][0]:null;}
// Where a story is plainly set, and in what season and weather, if it says so more than in passing: the offline reader's choice of scene. Whatever it does not say is fitted to the tree and its mood.
const SET={place:{shore:/\b(sea|ocean|beach|shore|harbou?r|waves?|sail(?:ed|ing|or)?|island|tide)\b|海|沙滩|码头|港口/g,lake:/\b(lake|river|pond|stream|row(?:ed|ing)|canal)\b|湖|河|池塘|小溪/g,mountain:/\b(mountains?|peak|summit|climb(?:ed|ing)?|cliff|ridge|valley)\b|山|峰|悬崖/g,desert:/\b(desert|dunes?|sand|drought|oasis|wasteland)\b|沙漠|戈壁|荒原/g,meadow:/\b(meadow|field|farm|garden|orchard|village|yard)\b|田野|村|果园|花园/g,courtyard:/\b(courtyards?|hutongs?|siheyuan)\b|院子|四合院|胡同|庭院|天井|老宅/g},
 season:{winter:/\b(winter|snow(?:ed|ing|y)?|frost|frozen|ice|christmas)\b|冬|雪|冰/g,autumn:/\b(autumn|fall(?:en)? leaves|harvest|october|november)\b|秋|落叶/g,spring:/\b(spring|blossoms?|april|thaw)\b|春|花开/g,summer:/\b(summer|july|august|heat)\b|夏/g},
 sky:{storm:/\b(storm|thunder|lightning|gale|hurricane)\b|暴风|雷|闪电/g,rain:/\b(rain(?:ed|ing|y)?|drizzle|downpour)\b|雨/g,snow:/\b(snow(?:ed|ing)|blizzard)\b|下雪|大雪/g,mist:/\b(mist|fog|foggy|haze)\b|雾/g,night:/\b(night|midnight|stars|moon(?:light)?)\b|夜|星|月亮/g,golden:/\b(sunset|dusk|evening)\b|黄昏|夕阳|傍晚/g}};
// The things a story names that the stage can build (TreeModel.PARTS): the offline reader's set. Only the two most named are stood, left and right, and one thing far off.
const KIT={meal:/\b(dumplings?|dinner|supper|feast|noodles?|soup|tamales?|meal|cook(?:ed|ing)?|recipe)\b|饺子|年夜饭|做饭|饭桌|面条/g,stove:/\b(stove|kitchen|oven|wok)\b|灶|厨房|炉子/g,doorway:/\b(doors?|doorway|threshold|gate)\b|门口|房门|大门/g,window:/\bwindows?\b|窗/g,bed:/\b(bed|bedroom|hospital|ward|asleep|illness)\b|床|病房|医院/g,
 desk:/\b(desk|homework|exams?|essay|study(?:ing)?|letters?)\b|书桌|作业|考试|写信/g,shelf:/\b(library|bookshel(?:f|ves)|bookshop)\b|图书馆|书架/g,books:/\bbooks?\b|书本|课本/g,clock:/\b(clocks?|pendulum|midnight)\b|钟/g,piano:/\b(piano|keys)\b|钢琴/g,suitcase:/\b(suitcases?|luggage|emigrat\w+|immigra\w+|packed)\b|行李|箱子|移民/g,
 stairs:/\b(stairs?|staircase|steps)\b|楼梯|台阶/g,streetlamp:/\b(street ?lamps?|streetlights?|streets?|alley)\b|路灯|街/g,bench:/\b(bench|park)\b|长椅|公园/g,fence:/\b(fence|garden|neighbou?rs?)\b|篱笆|栅栏/g,well:/\b(well|village)\b|水井|村/g,signpost:/\b(crossroads|signpost|fork in the road)\b|路口|岔路/g,swing:/\b(swing|playground)\b|秋千|操场/g,
 stone:/\b(grave|funeral|buried|died|death|cemetery)\b|坟|墓|去世|葬礼/g,lantern:/\b(lanterns?|new year|festival)\b|灯笼|春节|过年|元宵/g,tent:/\b(tent|camp(?:ed|ing|site)?|expedition)\b|帐篷|露营/g,bridge:/\bbridges?\b|桥/g,boat:/\b(boats?|row(?:ed|ing)|oars?|shell|canoe|ferry)\b|船|划/g,pier:/\b(pier|jetty|dock|harbou?r)\b|码头/g,
 rails:/\b(trains?|railway|railroad|tracks)\b|火车|铁轨|铁路/g,platform:/\b(platform|station)\b|站台|车站/g,lighthouse:/\blighthouses?\b|灯塔/g,blackboard:/\b(school|teacher|classroom|lesson|blackboard)\b|学校|老师|教室|黑板/g,cairn:/\b(cairn|summit|ridge|peak)\b|山顶|顶峰/g,flag:/\b(flag|finish line|medal|won the)\b|旗|终点|冠军/g,
 bicycle:/\b(bicycles?|bikes?|cycl(?:ed|ing))\b|自行车|单车/g,house:/\b(home|house|cottage|farmhouse)\b|老家|房子|家里/g,city:/\b(city|skyscrapers?|downtown|skyline|subway)\b|城市|高楼|地铁/g,softclock:/\b(dream(?:ed|t|s|ing)?|melting|surreal)\b|梦/g,table:/\btable\b|桌子/g,chair:/\b(chair|empty seat)\b|椅子/g},KIT_FAR=['lighthouse','city','house'];
// Resolve Model when reading, after its browser script has loaded. Doors and
// windows belong to buildings; a city or railway is a whole place, not a prop.
const BUILT_PARTS=new Set(['city','house','window','doorway','wall','rails','platform']);
function chooseSet(text,place=getModel()?.settlementOf(text)){const low=String(text).toLowerCase(),sentences=split(text),ending=sentences.slice(-Math.max(1,Math.ceil(sentences.length/3))).join(' ').toLowerCase(),built=place==='city'||place==='town'||place==='rooftop',found=Object.entries(KIT).map(([id,re])=>({id,count:(low.match(re)||[]).length,end:(ending.match(re)||[]).length})).filter(x=>x.count&&!['city','window','doorway'].includes(x.id)&&!(built&&BUILT_PARTS.has(x.id))).sort((a,b)=>(b.count+b.end)-(a.count+a.end));
 const near=found.filter(x=>!KIT_FAR.includes(x.id)),main=near[0],related={meal:['stove','table','chair'],stove:['meal','table'],desk:['books','chair'],piano:['chair'],rails:['platform'],platform:['rails'],boat:['pier'],pier:['boat'],table:['meal','chair'],chair:['table']};
 const companion=main&&near.find(x=>x.id!==main.id&&(related[main.id]||[]).includes(x.id)),far=found.find(x=>KIT_FAR.includes(x.id)&&x.count>1);
 return [...(main?[{part:main.id,at:'left'}]:[]),...(companion?[{part:companion.id,at:'left'}]:[]),...(far?[{part:far.id,at:'far-right'}]:[])];}
function chooseScene(text){const low=String(text).toLowerCase(),need=split(text).length>3?2:1,out={};for(const [key,table]of Object.entries(SET)){const top=Object.entries(table).map(([id,re])=>[id,(low.match(re)||[]).length]).sort((a,b)=>b[1]-a[1])[0];if(top[1]>=need)out[key]=top[0];}const settlement=getModel()?.specialPlace(text)||getModel()?.settlementOf(text)||getModel()?.landscapeOf(text);if(settlement)out.place=settlement;
 Object.assign(out,getModel()?.sceneDetails(out.place,text,out.sky));
 const set=chooseSet(text,out.place);if(set.length)out.set=set;return out;}
// Compare the whole text, tolerating copy/paste formatting but keeping edits meaningful.
const storyKey=text=>String(text).normalize('NFC').trim().replace(/\s+/g,' ').replace(/[‘’]/g,"'").replace(/[“”]/g,'"');
// A story can be read without any knowledge of the gallery. Only after
// reading it do we attach the gallery's title, interpretation and artwork.
let examplesByText;
function exampleFor(text){
 if(!examplesByText)examplesByText=new Map((getExamples()||[]).map(ex=>[storyKey(ex.text),ex]));
 return examplesByText.get(storyKey(text));
}
function story(text){
 const example=exampleFor(text);
 if(!example)return generate(text);
 // Restore typography after a paste. The score and events come from the
 // words, even if somebody has changed the preview plan in memory.
 const reading=generate(example.text);
 const {title,scene,tree,treeReason,stage,form,analysis}=example.plan;
 Object.assign(reading.plan,structuredClone({title,scene,tree,treeReason,stage,...(form?{form}:{}),analysis}));
 return reading;
}
const hash=t=>{let h=2166136261;for(const c of String(t)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;};

// Shape a musical arc even if the writer shows a decision through an
// action instead of spelling it out. Keep the reader's explicit choices.
function phraseArc(reading){
 const a=reading.entries,last=a.length-1;
 const pressure=e=>['failure','conflict','sadness','pause'].includes(e.type);
 const centre=Math.round(last*.55);
 let turn=a.findIndex(e=>e.role==='turn');
 if(turn<0){
  const change=a.findIndex((e,i)=>i>=Math.ceil(last*.5)&&i<last&&
   /\b(instead|decided|turned back|offered|admitted|let go|realised|realized|chose|asked (?:me|us) to|took my hand)\b|^then\b|终于|后来|于是|拉着我/i.test(e.text));
  turn=change>0?change:centre;
 }
 const grief=a.some(e=>e.type==='sadness')||/\b(miss him|miss her|died|lost my|grief)\b/i.test(a[last].text);
 for(const [i,e] of a.entries()){
  const dark=pressure(e),weight=e.intensity===3?.1:e.intensity===2?.04:0;
  const role=i===last?'resolution':i===turn?'turn':i===0?'setup':i>turn?'consequence':
   dark||i===turn-1?'pressure':e.role==='desire'||i===1?'desire':'setup';
  e.role=role;
  const level={setup:dark?.52:.2,desire:.33,pressure:dark?.84:.66,
   turn:dark?.86:.76,consequence:dark?.59:.36,resolution:dark?.58:grief?.32:.12};
  e.tension=+(level[role]+weight).toFixed(2);
  if(!e.motivation)e.motivation=e.text.slice(0,300);
  Object.assign(reading.analysis.arc[i],{role,tension:e.tension});
 }
}
// The first breath can shape even a one-sentence miniature.
function phrasingOf(first){
 const opening=storyKey(first).split(/[.!?。！？]/)[0];
 const lengthOf=s=>(s.replace(/[㐀-鿿]/g,' $& ').match(/[\p{L}\p{N}]+/gu)||[]).length;
 const clause=opening.split(/[,，:：—]/)[0];
 // A light run-in to the first image can act as an anacrusis even
 // without a comma. Follow the clause boundary before sentence length.
 const leadIn=/^(?:by|at|on|in|as|if|when|while|before|after|until|with|during|for|from|there (?:was|were)|it was)\b/i.test(opening.trim());
 return leadIn||clause!==opening&&lengthOf(clause)<=6?'pickup':
  lengthOf(clause)<=11||/^[^.!?。！？]*[?？]/.test(first)?'broad':'flowing';
}
// The subject suggests an ensemble. When several voices would fit,
// choose among them reproducibly from the whole text. An explicitly
// named instrument or musical tradition has priority.
function orchestration(text,reading,explicit,culture,key,tempo){
 const a=reading.entries,low=text.toLowerCase(),seed=hash(storyKey(text)).toString(36);
 const pick=(items,tag)=>items[Math.floor(Music.rng(seed+'|'+tag)()*items.length)];
 const grief=/\b(grief|funeral|died|death|buried|mourning|widow|ashes|miss him|miss her)\b|去世|葬礼/.test(low);
 const urgent=/\b(emergency|rescue|alarm|injured|danger|search team|accident|medic|frightened|warned|risk|survive|shouted|threatened|evacuate)\b|危险|救援/.test(low);
 const pulse=/\b(race|march|marching|runners|whistle|team|drums?|stroke|rhythm|rowers?|tapped|rehearsal|clock|timing)\b/.test(low);
 const intimate=/\b(quiet|lone|alone|remember|memory|dream\w*|silence|silent|photograph|empty|letters?|sleep|woke|nights?)\b/.test(low);
 const kin=/\b(grand\w+|mum|mom|dad|mother|father|family|daughter|son|recipe|uncles?|aunt|childhood|married|wedding)\b/.test(low);
 const pair=/\b(sisters?|brothers?|friends?|both|each other|together|we two|the two of us|neighbou?r)\b/.test(low);
 const playful=/\b(laugh\w*|playing|jokes?|dance\w*|smile\w*|game|funny|video|birthdays?|song|sang|singers?)\b/.test(low);
 const maker=/\b(apprentice|craft|tools?|paint\w*|baked?|bread|hands|workshop|carved|cooking|teacher|notebook)\b/.test(low);
 const phrasing=phrasingOf(a[0]?.text||text);
 const gesture=pulse?'marching':grief?'falling':urgent?'leaping':pair?'rocking':
  intimate?'hesitant':playful?'leaping':maker?'circling':pick(['rising','circling','falling'],'contour');
 if(a.length<5){
  // Preserve a choice or obstacle the short reading already identified.
  // Leave automatic instrumentation to the shape of the growing tree.
  const source=reading.composition;
  const composition={...source,gesture:source.gesture==='circling'?gesture:source.gesture,phrasing,textSeed:seed};
  return {composition,key,tempo,theme:null,...(explicit?{ensemble:explicit}:{})};
 }
 const idiom=/\bjazz\b/.test(low)?'jazz':/\b(erhu|pipa|yangqin|guzheng|dizi)\b|二胡|琵琶|古筝/.test(low)?'silk':null;
 const instrument=/\b(?:fiddle|accordion|harmonica|banjo|recorder)\b/.test(low)?'folk':
  /\b(?:vibraphone|saxophone)\b/.test(low)?'jazz':
  /\b(?:on (?:the |my |her |his )?piano|solo piano|piano solo|piano recital)\b/.test(low)?'piano':null;
 const chosen=idiom||explicit||instrument||(culture?.strength>=.58&&culture.ensemble);
 const choices=urgent?['orchestra','band','orchestra']:
  grief?['quartet','trio','chamber','quartet']:
  /\b(dreamed|dreamt|nightmare|solitude)\b/.test(low)?['piano']:
  pulse?['band','jazz','orchestra','chamber']:
  playful?['song','jazz','song','folk']:
  pair?['trio','duo','chamber','quartet']:
  intimate?['piano','quartet','chamber','piano']:
  kin||maker?['folk','chamber','trio','folk']:['chamber','jazz','folk','orchestra','song'];
 const ensemble=chosen||pick(choices,'ensemble'),band=Music.ENSEMBLES[ensemble];
 const named=Music.namedLead({nodes:[{note:text}]},ensemble);
 const leads=band.leads.filter(l=>l.name!=='Second violin');
 const lead=named??(culture?.feel==='anime'&&ensemble==='song'?27:
  culture?.feel==='shrine'&&ensemble==='chamber'?73:
  ensemble==='chamber'&&intimate?69:
  ensemble==='folk'&&/\b(child|children|kids?|cousin|school|games?|birthday)\b/.test(low)?74:
  pick(leads,'lead').program);
 const solo=ensemble==='piano'&&!/\b(two pianos|four hands|dream\w*|nightmare)\b/.test(low);
 const last=a.at(-1).text;
 const open=/\b(never|still (?:don['’]t|wonder|miss|wait|haven['’]t)|waiting|unanswered|unresolved|no longer|not yet|nightmare)\b|未解|还在等/i.test(last);
 const ending=open?'open':grief||pair||a.some(e=>e.type==='failure')?'transformed':'resolved';
 const variation={marching:'a measured pulse',falling:'a descending phrase',leaping:'wide intervals',rocking:'alternating replies',
  hesitant:'breaths between entries',rising:'a climbing line',circling:'a turning figure'};
 const development=/[㐀-鿿]/.test(text)?'开头的动机在转折处展开，最后让熟悉的旋律重新出现。':
  'Begin with '+variation[gesture]+', develop the tune at the turning point and '+({open:'leave the last reply open.',transformed:'bring it back with a changed ending.',resolved:'settle on the home chord.'})[ending];
 const composition={...reading.composition,gesture,ending,development,phrasing,textSeed:seed};
 const pace=tempo+(pulse||urgent?8:intimate||grief?-8:0);
 return {composition,key,tempo:culture?tempo:Math.min(132,Math.max(58,pace)),ensemble,lead,...(solo?{solo}:{})};
}
function generate(text){
 const zh=/[\u3400-\u9fff]/.test(text),names=zh?{life:'人生',people:'身边的人',trials:'坎坷'}:{life:'life',people:'people',trials:'trials'},strand=t=>['friendship','sadness'].includes(t)?'people':['failure','conflict','pause'].includes(t)?'trials':'life';
 const said=name=>(String(text).match(new RegExp('(?<![\\p{L}])'+name+'(?![\\p{L}])','gu'))||[]).length,me=(String(text).match(/(?<![A-Za-z'])(?:I|my|My|me|we|We)(?![A-Za-z'])/g)||[]).length,read1=read(text),hero=[...new Set(read1.map(e=>e.friend).filter(Boolean))].map(f=>[f,said(f)]).sort((a,b)=>b[1]-a[1])[0];
 // In a tale told about someone, the name heard most is the hero, not the hero's friend.
 // A first-person reflection can close a long recollection even when
 // it mentions other people or contains a word about work.
 if(read1.length>=5){
  const close=read1.at(-1),low=close.text.toLowerCase();
  if(FIRST.test(low)&&/\b(now|today|still|these days|to this day)\b|现在|如今|至今/.test(low))close.type='leaf';
  for(const e of read1.slice(0,-1)){
   if(e.type==='leaf')e.type=best({...score(e.text),leaf:0}).type;
   if(e.type==='friendship'&&!e.friend){
    const relation=e.text.match(/\b(sisters?|brothers?|friends?|family|team|partners?|classmates?)\b(?:\s+([A-Z][a-z]{1,20}))?/);
    e.friend=relation?.[2]||relation?.[1]||(zh?'伙伴':'Companion');
   }
   if(e.type!=='growth')continue;
   if(/\b(fell ill|passed away|in hospital|couldn['’]t bear|grieving)\b|生病|住院/i.test(e.text))e.type='sadness';
   else if(/\b(refused|afraid|argued|threatened|angry|furious|fought|frightened|embarrassed|shame|panic|shouting|winced)\b|紧张|吵架/i.test(e.text))e.type='conflict';
   else if(/\b(couldn['’]t|failed|cracked|jammed|tore|split|bitter|rejected|missed|broke|broken|ran out|gave out)\b|拿反|拉错/i.test(e.text))e.type='failure';
   else if(/\b(i|we) (wanted|needed|meant|intended|planned|tried|hoped) to\b|我想|希望/i.test(e.text))e.type='hope';
  }
 }
 const entries=read1.map(e=>({...e,friend:hero&&hero[1]>=3&&hero[1]>me&&e.friend===hero[0]?null:e.friend,thread:names[strand(e.type)],bloom:{success:'fruit',friendship:'flowers',growth:'leaves',hope:'flowers'}[e.type]||'none'})),n=entries.length||1,share=(...types)=>entries.filter(e=>types.includes(e.type)).length/n;
 let dark=0,bright=0,last=null;entries.forEach((e,i)=>{const w=i>=n*2/3?2:1;if(['failure','conflict','sadness','pause'].includes(e.type)){dark+=w;last='dark';}else if(['success','hope','friendship'].includes(e.type)){bright+=w;last='bright';}});
 const ratio=dark/(dark+bright||1),minor=ratio>.55||ratio>=.45&&last==='dark',lively=share('conflict','success')>=.3,grieving=share('sadness','pause')>=share('conflict','failure');
 const keys=minor?(grieving?['Dm','Gm','Bm']:['Am','Em','Cm']):(lively?['D','G','A']:['C','F','Bb','Eb']),key=keys[hash(text)%keys.length],tempo=Math.max(60,Math.min(112,Math.round((84+56*share('conflict','success')-40*share('sadness','pause')-(minor?6:0))/4)*4));
 const culture=Music?.cultureOf({nodes:split(text).map(note=>({note}))}),styleTempo={anime:132,city:106,dance:121,shrine:68,silk:78,folk:78,swing:116,samba:104,bossa:88}[culture?.feel];
 const pace=styleTempo?Math.round(tempo+(styleTempo-tempo)*culture.strength*.85):tempo;
 const ensemble=chooseEnsemble(text)||(culture?.strength>=.58?culture.ensemble:null);
 const scene=chooseScene(text),reading=Narrative.offline(text,entries);
 if(entries.length>=5)phraseArc(reading);
 const music=entries.length?orchestration(text,reading,ensemble,culture,key,pace):
  {composition:reading.composition,key,tempo:pace,theme:null,...(ensemble?{ensemble}:{})};
 return {entries:reading.entries,plan:{analysis:reading.analysis,title:null,
  ...(getModel()?.isBonsai(text)?{form:'bonsai'}:{}),music,
  ...(Object.keys(scene).length?{scene}:{}),...chooseTree(text,entries)}};
}
return {read,classify,split,score,starterTree,chooseTree,chooseEnsemble,chooseScene,chooseSet,exampleFor,generate,story};
});
