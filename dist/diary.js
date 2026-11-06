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
return {read,classify,split,score};
});
