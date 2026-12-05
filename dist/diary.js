/* Diary → blocks. A small keyword reader that runs locally (nothing is sent anywhere): each sentence becomes the block whose words it uses most. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeDiary=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
// Single English words match as word prefixes ("graduat" → graduated); phrases and Chinese match anywhere in the sentence.
const LEX={
 success:'won|win|award|prize|passed|graduat|achiev|accomplish|proud|promot|accepted|got into|succeed|first place|made it|scored|celebrat|champion|成功|获奖|得奖|赢|考上|毕业|通过|骄傲|录取|冠军',
 failure:'failed|fail|lost|lose|mistake|rejected|fired|dropped|broke|missed|regret|didn\'t make|couldn\'t|flunk|失败|输|失去|错|被拒|落榜|后悔|没考上',
 conflict:'argu|fight|fought|conflict|disagree|angry|yell|tension|clash|rival|struggl|torn|divorc|bully|吵架|冲突|争吵|生气|矛盾|打架|对立|欺负',
 sadness:'sad|cried|cry|tears|lonely|alone|miss|died|death|grief|griev|depress|hurt|goodbye|heartbroken|mourn|passed away|moved away|难过|伤心|哭|孤独|想念|去世|离开|痛|失落',
 friendship:'friend|met|together|team|buddy|partner|classmate|roommate|love|married|joined|family|brother|sister|mentor|朋友|认识|一起|同学|伙伴|家人|爱|结婚|老师',
 hope:'hope|dream|wish|someday|future|plan|believe|recover|heal|better|again|start over|new beginning|looking forward|will be|希望|梦想|未来|相信|重新|期待|好起来|愿',
 pause:'stopped|quit|paused|gave up|took a break|ended|stuck|waiting|blocked|on hold|停|放弃|暂停|休息|结束|卡住|搁置',
 growth:'learn|start|began|grew|grow|moved|practic|studi|new|school|born|first|improv|train|学|开始|成长|搬|第一次|练习|进步',
 leaf:'today|now|these days|nowadays|currently|my voice|i sing|i want to say|现在|如今|今天|唱|声音'
};
const WEIGHT={leaf:.6},ORDER=['pause','sadness','friendship','failure','conflict','success','hope','leaf','growth'];
function score(sentence){const text=sentence.toLowerCase(),words=text.match(/[a-z']+/g)||[],result={};for(const [type,list]of Object.entries(LEX)){let hits=0;for(const term of list.split('|'))hits+=(/[^a-z']/.test(term)?text.includes(term):words.some(w=>w.startsWith(term)))?1:0;result[type]=hits*(WEIGHT[type]||1);}return result;}
function classify(sentence){const s=score(sentence);let best='growth',top=0;for(const type of ORDER)if(s[type]>top){top=s[type];best=type;}return best;}
function split(text){return String(text).split(/(?<=[.!?。！？；;])\s*|\n+/).map(t=>t.trim()).filter(t=>t.replace(/[\s.!?。！？]/g,'').length>1);}
function shortLabel(t){const s=t.replace(/[.!?。！？；;]+$/,'');if(/[^\x00-\x7f]/.test(s)&&!/\s/.test(s.slice(0,12)))return s.length>12?s.slice(0,12)+'…':s;if(s.length<=28)return s;const cut=s.slice(0,28),at=cut.lastIndexOf(' ');return (at>12?cut.slice(0,at):cut)+'…';}
function friendName(t){return t.match(/\b(?:met|with|friend|named|and)\s+([A-Z][a-z]{1,15})/)?.[1]||null;}
function read(text){return split(text).map(t=>({text:t,type:classify(t),label:shortLabel(t),friend:friendName(t)}));}
// The kind of tree for a story when no AI reader chose one: a tree the story names, else the tree its shape of life suggests.
const NAMED={persimmon:'persimmon|柿',cherry:'cherry|sakura|樱',willow:'willow|柳',pine:'pine|spruce|evergreen|松',maple:'maple|枫',ginkgo:'ginkgo|银杏',oak:'oak|acorn|橡',birch:'birch|桦',apple:'apple|orchard|苹果'};
const WATER='river|lake|sea|ocean|row|swim|boat|rain|河|湖|海|水|船',HOME='kitchen|cook|recipe|dinner|grandmother|grandma|grandfather|grandpa|harvest|garden|家|厨房|做饭|外婆|奶奶|外公|爷爷',MOVE='moved|move to|immigra|emigra|new country|new city|abroad|left home|搬|移民|出国|离开家';
function chooseTree(text,entries=read(text)){const low=String(text).toLowerCase(),words=low.match(/[a-z']+/g)||[],has=list=>list.split('|').some(term=>/[^a-z']/.test(term)?low.includes(term):words.some(w=>w.startsWith(term))),count=(...types)=>entries.filter(e=>types.includes(e.type)).length,n=entries.length||1;
 for(const [tree,list]of Object.entries(NAMED))if(has(list))return {tree,treeReason:'The story names this tree.'};
 const sad=count('sadness'),hard=count('failure','conflict'),bright=count('success'),warm=count('friendship','hope');
 if(sad/n>=.25||sad>=2&&has(WATER))return {tree:'willow',treeReason:'Much of this story is loss carried and lived with.'};
 if(has(MOVE))return {tree:'maple',treeReason:'This is a story of moving and changing.'};
 if(has(HOME))return {tree:'persimmon',treeReason:'Home, family and food run through this story.'};
 if(hard/n>=.3&&bright)return {tree:'pine',treeReason:'This story keeps going through hard seasons.'};
 if(warm/n>=.4)return {tree:'cherry',treeReason:'Friendship and hope fill this story.'};
 if(n<=4)return {tree:'birch',treeReason:'A short story: a young tree on new ground.'};
 return {tree:bright>=2?'apple':'oak',treeReason:bright>=2?'Steady effort in this story bears fruit.':'A long, steady life with deep roots.'};}
return {read,classify,split,score,chooseTree};
});
