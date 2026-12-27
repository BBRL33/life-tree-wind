/* A life tree read as a piece of music, composed in layers the way a piece is written:
   1. Form. Each block is one moment. A moment with a feeling is a whole phrase of four bars (eight in a short story): a statement, its answer, the statement taken further, and a close. Two phrases make a period, between an introduction and a close.
   2. Harmony. Every moment takes a short chord pattern of its kind, chosen so that it follows from the last one, a phrase stays open and a period closes with a cadence.
   3. Melody. One theme runs through the piece: the introduction states it, each moment develops it by its meaning (bar one) and answers it (bar two), and the tune runs on from each moment into the next.
   4. Counterpoint. A countermelody answers the tune from below, in thirds and sixths, moving against it and filling in where it holds; the bass walks from root to root.
   5. Arrangement. The piece is set for the ensemble that suits the story and its tree: a chamber group, an orchestra, a wind band, a piano, a violin and piano duo, a piano trio, a string quartet, a jazz combo or a folk band.
      Each thread of the story has its own instrument there, so a returning thread is heard returning, over a harmony, a figure and a bass played in that ensemble's manner. The piece rises to its strongest moment and eases after it.
      The opening can bloom, strike together or swing. Bass and moving harmony support the first period. Brass shares the foreground with the ensemble.
   6. Expression. Every kind of moment is played in its own manner: its own rhythm, register, texture, loudness and pace. Tempo glides through phrase targets in four steps per beat: it slows for sadness, presses on in conflict, gathers in hope and holds its breath in a pause. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeMusic=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const LET='CDEFGAB',MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10],mod7=n=>(n%7+7)%7;
// Minor keys use their relative major's signature; the scale steps then fall on natural minor.
const KEYS={C:{midi:60,letter:0,sig:{}},G:{midi:55,letter:4,sig:{F:1}},D:{midi:62,letter:1,sig:{F:1,C:1}},A:{midi:57,letter:5,sig:{F:1,C:1,G:1}},F:{midi:65,letter:3,sig:{B:-1}},Bb:{midi:58,letter:6,sig:{B:-1,E:-1}},Eb:{midi:63,letter:2,sig:{B:-1,E:-1,A:-1}},
 Am:{midi:57,letter:5,sig:{},minor:true},Em:{midi:64,letter:2,sig:{F:1},minor:true},Bm:{midi:59,letter:6,sig:{F:1,C:1},minor:true},Dm:{midi:62,letter:1,sig:{B:-1},minor:true},Gm:{midi:55,letter:4,sig:{B:-1,E:-1},minor:true},Cm:{midi:60,letter:0,sig:{B:-1,E:-1,A:-1},minor:true}};
const keyName=k=>k.endsWith('m')?k.slice(0,-1).replace('b','♭')+' minor':k.replace('b','♭')+' major';
// The ensembles a piece can be set for. leads: the instruments that carry the tune, one for each thread of the story (or each voice of a tree built by hand), in the order the threads appear; oct: it sounds that many octaves from where its line is written.
// leaf: what a Voice leaf sounds on (the pipe's own sound, unless the ensemble has no place for it). Under them a countermelody, a part that holds the harmony (pad), one that keeps it moving (fig) and a bass,
// each in the ensemble's own manner (style). fits: the kind of story it suits, as the story reader is told. banks: the sound files it needs beyond the main one. mix: where its balance differs.
const L=(program,name,oct=0)=>({program,name,oct}),PIPE=L(75,'Pan flute'),STRINGS={program:48,still:49,tense:44,name:'Strings',snm:'Str.'},HARP={program:46,name:'Harp',snm:'Hp.',style:'arp'};
const ENSEMBLES={
 chamber:{name:'Chamber ensemble',about:'Clarinet, flute, cello, violin, English horn and horn over soft strings, harp and bass: the winds lead.',fits:'an intimate story of several people or strands, told warmly',
  leads:[L(71,'Clarinet'),L(73,'Flute'),L(42,'Cello',-1),L(40,'Violin'),L(69,'English horn'),L(60,'Horn',-1)],leaf:PIPE,counter:{program:69,name:'English horn',snm:'E.H.'},pad:STRINGS,fig:HARP,bass:{program:43,name:'Bass',snm:'B.',style:'walk'},banks:[]},
 orchestra:{name:'Orchestra',about:'Violins, oboe, horn, flute, clarinet and trumpet over full strings and harp, with horns and timpani where the story is at its strongest.',fits:'a large story: an epic, a journey, a war, a whole life or many lives, with great heights and depths',
  leads:[L(48,'Violins'),L(68,'Oboe'),L(60,'Horn',-1),L(73,'Flute'),L(71,'Clarinet'),L(56,'Trumpet')],leaf:PIPE,counter:{program:42,name:'Cellos',snm:'Vc.'},pad:STRINGS,fig:HARP,bass:{program:43,name:'Basses',snm:'Cb.',style:'walk'},
  tutti:{program:60,name:'Horns',snm:'Hn.'},timp:{program:47,name:'Timpani',snm:'Timp.'},double:{program:73,name:'Flutes',snm:'Fl.'},banks:[],mix:{voice:{reverb:60},colour:{reverb:66}}},
 band:{name:'Wind band',about:'Trumpet, clarinet, alto saxophone, flute, trombone and oboe over clarinets, horns, a tenor saxophone, tuba and drums.',fits:'a story of striving in company: a school, a team, a town, a celebration, a public triumph, a comedy',
  leads:[L(56,'Trumpet'),L(71,'Clarinet'),L(65,'Alto saxophone'),L(73,'Flute'),L(57,'Trombone',-1),L(68,'Oboe')],leaf:PIPE,counter:{program:66,name:'Tenor saxophone',snm:'T. Sx.'},pad:{program:71,still:71,tense:57,drive:57,center:58,name:'Clarinets and trombones',snm:'Cl.'},
  fig:{program:60,name:'Horns',snm:'Hn.',style:'offbeat'},bass:{program:58,name:'Tuba',snm:'Tba.',style:'march'},drums:'band',banks:['winds','rhythm'],mix:{pad:{gain:.4,reverb:54},harp:{gain:.44,reverb:54},bass:{gain:.74,reverb:36},colour:{gain:.5,reverb:54}}},
 piano:{name:'Piano',about:'A second piano takes the moving figures when the first pianist needs both hands for melody and bass.',fits:'one person alone with their thoughts: a solitary, inward story, bright or dark',
  leads:[L(0,'Piano')],leaf:L(0,'Piano'),counter:{program:0,name:'Inner voice',snm:'Ctr.'},fig:{program:0,name:'Left hand',snm:'L.H.',style:'arp'},bass:{program:0,name:'Bass',snm:'B.',style:'root'},banks:['piano'],mix:{voice:{gain:.83,reverb:44},colour:{gain:.5,reverb:44},harp:{gain:.56,reverb:44},bass:{gain:.66,reverb:44}}},
 duo:{name:'Violin & piano',about:'Violin and piano trade the melody. The pianist plays the bass and answers the violin between phrases.',fits:'two people in conversation, a violin sonata or a duet for violin and piano',
  leads:[L(40,'Violin'),L(0,'Piano')],leaf:L(0,'Piano'),counter:{program:0,name:'Piano reply',snm:'Pno.'},fig:{program:0,name:'Piano',snm:'Pno.',style:'arp'},bass:{program:0,name:'Piano, left hand',snm:'L.H.',style:'root'},banks:['piano'],mix:{harp:{gain:.52,reverb:46},bass:{gain:.58,reverb:46}}},
 trio:{name:'Piano trio',about:'Violin and cello with a piano.',fits:'a story of two or three people close to one another: a love, a family, a friendship',
  leads:[L(40,'Violin'),L(42,'Cello',-1),L(0,'Piano')],leaf:L(0,'Piano'),counter:{program:42,name:'Cello',snm:'Vc.'},fig:{program:0,name:'Piano',snm:'Pno.',style:'arp'},bass:{program:0,name:'Piano, left hand',snm:'L.H.',style:'root'},banks:['piano'],mix:{harp:{gain:.52,reverb:46},bass:{gain:.58,reverb:46}}},
 quartet:{name:'String quartet',about:'Two violins, viola and cello.',fits:'a grave story woven between a few people: a shared grief, a matter of conscience, a quiet tragedy in a household',
  leads:[L(40,'Violin'),L(42,'Cello',-1),L(41,'Viola'),L(40,'Second violin')],leaf:L(40,'Violin'),counter:{program:41,name:'Viola',snm:'Vla.'},fig:{program:40,tense:44,name:'Second violin',snm:'Vln. II',style:'pulse'},bass:{program:42,name:'Cello',snm:'Vc.',style:'walk'},banks:[],mix:{harp:{gain:.42,reverb:50},bass:{gain:.62,reverb:40}}},
 jazz:{name:'Jazz combo',about:'Tenor saxophone, trumpet, vibraphone, trombone and alto saxophone over piano, walking bass and drums, with a swing.',fits:'a city story, a night story, a story with wit, irony, play or restlessness; anything modern and loose-limbed',
  leads:[L(66,'Tenor saxophone'),L(56,'Trumpet'),L(11,'Vibraphone'),L(57,'Trombone',-1),L(65,'Alto saxophone'),L(71,'Clarinet')],leaf:L(11,'Vibraphone'),counter:{program:26,name:'Guitar',snm:'Gtr.'},fig:{program:0,name:'Piano',snm:'Pno.',style:'comp'},bass:{program:32,name:'Double bass',snm:'B.',style:'swing'},
  drums:'jazz',swing:true,banks:['winds','rhythm','piano'],mix:{voice:{reverb:34},colour:{gain:.6,reverb:30},harp:{gain:.5,reverb:30},bass:{gain:.7,reverb:14},drums:{reverb:26}}},
 folk:{name:'Folk band',about:'Accordion, recorder, fiddle and harmonica over a picked guitar and a plucked bass.',fits:'a plain-spoken story of home, a village or the countryside: a childhood, a family table, a journey on foot',
  leads:[L(21,'Accordion'),L(74,'Recorder'),L(40,'Fiddle'),L(22,'Harmonica'),L(71,'Clarinet'),L(42,'Cello',-1)],leaf:PIPE,counter:{program:22,name:'Harmonica',snm:'Harm.'},fig:{program:24,name:'Guitar',snm:'Gtr.',style:'pick'},bass:{program:45,name:'Bass',snm:'B.',style:'two'},banks:['folk'],mix:{voice:{reverb:40},harp:{gain:.42,reverb:36},bass:{gain:.74,reverb:24}}}};
Object.assign(ENSEMBLES,{
 silk:{name:'Silk and bamboo',about:'Erhu, bamboo flute and pipa over guzheng, yangqin and a plucked bass, after the Chinese silk-and-bamboo ensemble.',fits:'a Chinese story, or one told in that spirit: a family, a home town, the seasons, long memory',
  leads:[L(110,'Erhu'),L(77,'Bamboo flute'),L(106,'Pipa'),L(15,'Yangqin')],leaf:L(77,'Bamboo flute'),counter:{program:15,name:'Yangqin',snm:'Yq.'},fig:{program:107,name:'Guzheng',snm:'Gzh.',style:'arp'},bass:{program:45,name:'Plucked bass',snm:'B.',style:'two'},banks:['silk'],mix:{voice:{reverb:46},colour:{gain:.5,reverb:44},harp:{gain:.5,reverb:46},bass:{gain:.7,reverb:24}}},
 song:{name:'Song band',about:'Electric piano, clean guitar, flute and clarinet over a strummed acoustic guitar, bass guitar and drums.',fits:'a present-day story told plainly: school, friends, a city, a first job, growing up now',
  leads:[L(4,'Electric piano'),L(27,'Electric guitar'),L(73,'Flute'),L(71,'Clarinet')],leaf:L(4,'Electric piano'),counter:{program:27,name:'Electric guitar',snm:'E. Gtr.'},fig:{program:25,name:'Acoustic guitar',snm:'Gtr.',style:'pick'},bass:{program:33,name:'Bass guitar',snm:'B.',style:'two'},
  drums:'song',banks:['pop'],mix:{voice:{reverb:36},colour:{gain:.5,reverb:32},harp:{gain:.46,reverb:30},bass:{gain:.72,reverb:12},drums:{gain:.55,reverb:22}}}});
const LEADS=ENSEMBLES.chamber.leads;
// Where each instrument sounds well, lowest to highest note (MIDI). A tune is set in the octave that keeps most of it inside.
const BASSLOW={42:36},RANGE={0:[36,96],11:[53,89],21:[53,89],22:[60,96],40:[55,96],41:[48,84],42:[36,76],48:[55,96],56:[57,84],57:[40,72],60:[41,77],65:[49,81],66:[44,76],68:[58,91],69:[52,81],71:[50,91],73:[60,96],74:[60,93],75:[55,96],4:[40,96],15:[53,89],27:[40,86],77:[55,91],106:[50,84],107:[43,91],110:[55,93]},compass=prog=>RANGE[prog]||[43,91];
function leadOf(n,voice=0,ensemble='chamber',dark=null,first=null){const E=ENSEMBLES[ensemble]||ENSEMBLES.chamber;if(n.type==='leaf')return E.leaf;const k=(Number.isInteger(n.strand)?n.strand:voice)%E.leads.length,named=E.leads.find(l=>l.program===first);if((dark===null||E.leads.length<3)&&!named)return E.leads[k];
 // Let reeds, strings and keyboard colours introduce the story. Reserve brass
 // for secondary threads unless the text itself names the instrument.
 const order=dark===null||E.leads.length<3?[...E.leads]:E.leads.map((l,i)=>[l,(SHADE[l.program]??.5)*(dark?-1:1)+([56,57,60].includes(l.program)?.38:0)+i*.001]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);if(named){order.splice(order.indexOf(named),1);order.unshift(named);}return order[k];}
// An instrument the story itself names plays its first thread, whatever the mood: a story about learning the erhu is led by an erhu.
const NAMED={110:/\berhus?\b|二胡|胡琴/gi,77:/\b(?:bamboo flutes?|dizi)\b|笛/gi,106:/\bpipas?\b|琵琶/gi,15:/\byangqins?\b|扬琴/gi,0:/\bpianos?\b|\bpianists?\b|钢琴/gi,40:/\bviolins?\b|\bfiddles?\b|小提琴/gi,41:/\bviolas?\b|中提琴/gi,42:/\bcellos?\b|大提琴/gi,56:/\btrumpets?\b|\bcornets?\b|小号/gi,57:/\btrombones?\b|长号/gi,60:/\b(?:french )?horns?\b|圆号/gi,65:/\balto sax\w*|中音萨克斯/gi,66:/\bsax(?:ophone)?s?\b|萨克斯/gi,68:/\boboes?\b|双簧管/gi,71:/\bclarinets?\b|单簧管|黑管/gi,73:/\bflutes?\b|长笛/gi,74:/\brecorders?\b|竖笛/gi,21:/\baccordions?\b|手风琴/gi,22:/\bharmonicas?\b|口琴/gi,27:/\b(?:electric )?guitars?\b|吉他/gi,11:/\bvibraphones?\b|颤音琴/gi};
function namedLead(design,ensemble){const E=ENSEMBLES[ensemble]||ENSEMBLES.chamber,text=(design.title||'')+' '+(design.nodes||[]).map(x=>(x.label||'')+' '+(x.note||'')).join(' ');let best=null,most=0;for(const l of E.leads){const k=NAMED[l.program]?(text.match(NAMED[l.program])||[]).length:0;if(k>most){most=k;best=l.program;}}return best;}
// With no ensemble chosen, the tree chooses its own. Its kind sets the leaning, and the shape of the story decides: what it is mostly made of, how long it is, how fast, how dark, and how often its mood turns.
// A band and a jazz combo need a lively tempo; a short story with a single thread leans to one piano.
const LEAN={apple:{folk:.8,song:.5},oak:{orchestra:.8,chamber:.4},willow:{quartet:.6,silk:.6},cherry:{trio:.7,song:.5},maple:{jazz:.8,folk:.4},ginkgo:{silk:.8,chamber:.4},persimmon:{silk:.7,folk:.5},pine:{band:.8,orchestra:.4},birch:{piano:.8,song:.4}};
const DARK=['sadness','failure','pause','conflict'];
// What the story is about, in its own words, counts for more than the shape of the tree: a city is jazz or a song band, the countryside a folk band, a school or a team a band, a war or a voyage an orchestra,
// a family or a love a trio, someone alone a piano, a death a quartet. Each word found adds to that ensemble, up to three.
const CUES={jazz:/\b(city|cities|street|subway|apartment|downtown|neon|taxi|traffic|skyscraper|caf[eé]|bar|nightclub|urban)\b|城市|地铁|霓虹|酒吧|出租车|高楼|街头/gi,
 song:/\b(school|college|campus|classroom|classmates?|phone|internet|online|video|office|company|startup|teenager|high school)\b|学校|同学|手机|公司|大学|高中|网络/gi,
 folk:/\b(village|farm|farmer|field|fields|harvest|cow|sheep|barn|countryside|rural|orchard|well|plough|market day)\b|村|田|农|乡下|庄稼|牛|羊/gi,
 band:/\b(team|race|match|parade|marching|competition|tournament|champion|trophy|coach|crew|regatta)\b|比赛|冠军|球队|队伍|教练/gi,
 orchestra:/\b(war|king|queen|empire|army|battle|voyage|ocean|sea|kingdom|soldiers?|revolution|century|storm)\b|战争|皇帝|军队|王国|革命/gi,
 trio:/\b(in love|lovers?|married|marriage|wife|husband|wedding|sweetheart)\b|爱情|恋|结婚|妻子|丈夫/gi,
 piano:/\b(alone|lonely|loneliness|diary|silence|silent|myself|solitude|quiet room)\b|独自|一个人|孤独|安静|日记/gi,
 quartet:/\b(died|death|dead|funeral|grave|illness|hospital|grief|mourn\w*|cancer)\b|去世|葬礼|医院|病|坟/gi};
// How dark each instrument is to the ear (0 bright to 1 dark). A dark story gives its first thread the darkest lead its ensemble has; a bright one the brightest.
const SHADE={42:1,69:.95,57:.9,110:.85,41:.8,60:.8,66:.75,68:.6,71:.55,21:.5,0:.5,4:.5,65:.45,22:.4,27:.4,40:.35,48:.35,11:.3,77:.3,106:.3,15:.2,56:.08,73:.1,74:.1};
// Set so that, over many stories, no ensemble is chosen much more often than another (measured on the 60-story test set): without it nearly every tree chose strings.
const WEIGH={chamber:-.34,orchestra:.08,band:.62,piano:-.55,trio:-.42,quartet:-.63,jazz:.84,folk:.43,silk:-.58,song:.57};
function fitEnsemble(design){const felt=(design.nodes||[]).filter(x=>x.type!=='branch'&&x.type!=='leaf').sort((a,b)=>(a.beat??0)-(b.beat??0)),n=felt.length||1,m=design.music||{},major=!KEYS[m.key]?.minor,tempo=Number(m.tempo)||84,threads=new Set(felt.map(x=>x.strand).filter(Number.isInteger)).size,chinese=/[\u3400-\u9fff]/.test((design.title||'')+felt.map(x=>x.label||'').join(''));
 // How much more of each feeling the story holds than a story usually does (0 is the usual share): loss, struggle, triumph, company, openness, and moments at full strength. And how often its mood turns from dark to bright or back.
 const more=(usual,...types)=>Math.min(2.5,felt.filter(x=>types.includes(x.type)).length/n/usual)-1,dark=more(.34,'sadness','failure','pause'),fight=more(.25,'conflict'),win=more(.1,'success'),warm=more(.12,'friendship'),open=more(.2,'hope','growth'),strong=Math.min(2.5,felt.filter(x=>x.intensity===3).length/n/.3)-1;
 let turns=0;for(let i=1;i<felt.length;i++)if(DARK.includes(felt[i].type)!==DARK.includes(felt[i-1].type))turns++;const restless=n>3?Math.max(-1.5,Math.min(1.5,(turns/(n-1)-.5)/.12))*Math.min(1,(n-1)/10):0;
 const k={chamber:.6+.5*open+(threads>=4?.6:0),orchestra:fight+.6*strong+(n>=16?.5:n>=11?.2:n<8?-1:0),band:win+(tempo>=96?.8:tempo>=80?.3:-1.4)+(major?.4:-.6),piano:(n<=5?1.4:n<=8?.6:-.6)+(threads<=2?.6:0),
  trio:warm+(threads<=3?.3:0)+(n<=12?.2:0),quartet:dark+(major?-.4:.3)+(tempo<=66?.3:tempo>=104?-1:0),jazz:restless+(tempo>=80?.6:-1.2)+(major?.3:-.3),folk:.6*open+(major?.5:-.5)-.5*Math.max(0,strong)+(tempo>=72&&tempo<=100?.3:0),
  silk:(chinese?3.8:0)+.4*warm+(tempo<=88?.3:0),song:.5*warm+.4*win+(tempo>=80&&tempo<=124?.5:-.3)+(n<=14?.2:0)},r=rng('ensemble:'+(design.title||''));for(const id in k)k[id]+=WEIGH[id]||0;
 {const told=(design.title||'')+' '+(design.nodes||[]).map(x=>(x.note||'')+' '+(x.label||'')).join(' ');for(const [id,re]of Object.entries(CUES))k[id]+=.7*Math.min(3,(told.match(re)||[]).length);}
 for(const [id,w]of Object.entries(LEAN[design.tree]||{}))k[id]+=w;
 let best='chamber',top=-1e9;for(const id in k){const v=k[id]+r()*.5;if(v>top){top=v;best=id;}}return best;}
// What each kind of moment is called in the score. A Voice leaf keeps its own sound, the pipe's.
const FAMILY={growth:{program:73,name:'Flute'},success:{program:56,name:'Trumpet'},failure:{program:42,name:'Cello',oct:-1},conflict:{program:45,name:'Pizzicato strings'},sadness:{program:69,name:'English horn'},friendship:{program:71,name:'Clarinet'},hope:{program:40,name:'Violin'},branch:{program:60,name:'Horn',oct:-1},leaf:{program:75,name:'Pan flute'},pause:{program:73,name:'Flute, breaking off'}};
const CUE={0:'Pno.',8:'Cel.',11:'Vib.',12:'Mar.',21:'Acc.',22:'Harm.',24:'Gtr.',26:'Gtr.',32:'pizz.',40:'Vln.',41:'Vla.',42:'Vc.',43:'arco',44:'trem.',45:'pizz.',46:'Hp.',47:'Timp.',48:'arco',49:'arco',52:'Choir',56:'Tpt.',57:'Tbn.',58:'Tba.',60:'Hn.',65:'A. Sx.',66:'T. Sx.',68:'Ob.',69:'E.H.',71:'Cl.',73:'Fl.',74:'Rec.',75:'Pan fl.'};
// Chords as scale degrees: root, an optional seventh, the degrees a chord alters (a borrowed iv flattens the sixth degree), and the chord tone the bass takes when it is not the root:
// a diminished triad stands on its third, as it does in any harmony book, and V6 is the dominant on its third, for a bass that steps down from the home note.
const CHORDS={major:{I:{root:0},ii:{root:1},ii7:{root:1,seventh:true},iii:{root:2},IV:{root:3},V:{root:4},vi:{root:5},viio:{root:6,bass:2},V6:{root:4,bass:2},V7:{root:4,seventh:true},iv:{root:3,alter:{5:-1}},bVII:{root:6,alter:{6:-1}},'V7/V':{root:1,seventh:true,alter:{3:1}},'V7/vi':{root:2,seventh:true,alter:{4:1}},'V7/IV':{root:0,seventh:true,alter:{6:-1}}},
 minor:{i:{root:0},iio:{root:1,bass:2},'iiø7':{root:1,seventh:true},III:{root:2},iv:{root:3},v:{root:4},V:{root:4,alter:{6:1}},V7:{root:4,seventh:true,alter:{6:1}},VI:{root:5},VII:{root:6},viio:{root:6,bass:2,alter:{6:1}},'V7/III':{root:6,seventh:true},'V7/iv':{root:0,seventh:true,alter:{2:1}}}};
// What each moment's two bars may do harmonically: [bar one, bar two], one or two chords a bar. Success closes with a full cadence,
// failure with a deceptive one, conflict leans on borrowed dominants, hope stops on the dominant, and so on.
const TEMPLATES={major:{growth:[[['I'],['IV']],[['I'],['V']],[['vi'],['IV']],[['I','vi'],['IV','V']],[['IV'],['I']],[['ii'],['V']]],
  success:[[['IV','V7'],['I']],[['ii','V7'],['I']],[['I','IV'],['V7','I']],[['V7'],['I']]],failure:[[['V7'],['vi']],[['ii','V7'],['vi']],[['IV'],['iv']],[['vi'],['ii']]],
  conflict:[[['V7/vi'],['vi']],[['vi','V7/V'],['V']],[['V7/V'],['V7']],[['ii','V7/vi'],['vi']]],sadness:[[['vi'],['iv']],[['vi'],['iii']],[['IV','iv'],['I']],[['vi','IV'],['ii']]],
  friendship:[[['I'],['IV']],[['IV'],['I']],[['I','vi'],['IV','I']],[['IV','V'],['I']]],hope:[[['IV'],['V']],[['ii'],['V7']],[['I','IV'],['V']],[['vi'],['V']]],
  branch:[[['V7/V'],['V']],[['V7/IV'],['IV']],[['bVII'],['IV']]],leaf:[[['I'],['I']]],safe:[[['I'],['I']],[['I'],['IV']],[['vi'],['IV']],[['IV'],['I']],[['I'],['vi']]]},
 minor:{growth:[[['i'],['iv']],[['i'],['VII']],[['VI'],['III']],[['i','VI'],['iv','V']],[['III'],['VII']]],
  success:[[['VI','VII'],['III']],[['iv','V7'],['i']],[['VII'],['III']],[['III'],['VI']]],failure:[[['V7'],['VI']],[['iio','V7'],['VI']],[['iv'],['v']],[['i'],['iv']]],
  conflict:[[['viio'],['i']],[['V7/iv'],['iv']],[['iio'],['V7']],[['i','viio'],['V7']]],sadness:[[['i'],['iv']],[['iv'],['i']],[['VI'],['iv']],[['i','VI'],['iv']],[['i'],['v']]],
  friendship:[[['VI'],['III']],[['III'],['VI']],[['i','III'],['VI','VII']]],hope:[[['VII'],['III']],[['VI'],['VII']],[['iv'],['VII']],[['V7/III'],['III']]],
  branch:[[['V7/iv'],['iv']],[['VII'],['VI']],[['V7/III'],['III']]],leaf:[[['i'],['i']]],safe:[[['i'],['i']],[['i'],['iv']],[['VI'],['iv']],[['iv'],['i']],[['i'],['VI']]]}};
// How well one chord leads to the next: dominants want to resolve, pre-dominants want a dominant, and standing still is dull.
const ROLE={I:'T',i:'T',vi:'T',VI:'T',iii:'T',III:'T',ii:'P',ii7:'P','iiø7':'P',iio:'P',IV:'P',iv:'P',bVII:'P',VII:'P'},role=name=>ROLE[name]||'D';
function flow(a,b){if(!a||!b)return 0;if(a===b)return -2;
 if(a==='V7'||a==='V'||a==='viio')return b==='I'||b==='i'?5:b==='vi'||b==='VI'?2:-4;
 if(a==='iv'&&b==='I')return 4;const x=role(a),y=role(b);return x==='D'?(y==='T'?3:y==='P'?-3:0):x==='P'?(y==='D'?3:1):1;}
const INTRO=2,CELL=2,LEVEL={1:.56,2:.72,3:.9},MOOD={sadness:.8,failure:.86,success:1.06,friendship:.92,hope:.92,leaf:.8,pause:.72};
// A moment with a feeling is a whole phrase: four bars, eight in a story of few moments, or as many as you choose. A pause, a turning point and a Voice leaf take two.
const SHORT=['pause','leaf','branch'],OPEN=['hope','conflict'],KIND={growth:'Growth',success:'Success',failure:'Failure',conflict:'Conflict',sadness:'Sadness',friendship:'Friendship',hope:'Hope',branch:'Turning point',leaf:'Voice',pause:'Pause'};
// How the ensemble plays each kind of moment, so that a feeling is heard in the rhythm, the register, the texture and the pace, and not only in its chords.
// fig: what the moving part does. bass: how the bass goes. pad: how the harmony is held. ctr: what the countermelody does. pace: the tempo at the start and the end of the moment, against the piece's own.
// shape: how loud it begins and ends. mark: what the score says.
//  Growth flows evenly and gains a little. Success is broad and bright: full chords struck again, a driving bass. Failure sinks: the figure falls, the bass steps down, the players drop out, and it slows.
//  Conflict is restless: accents across the beat in threes against the bar, a tremolo, a hammering bass, pressing forward. Sadness is slow, low and bare: the tune alone over a held chord with a suspension that sighs.
//  Friendship is a duet: a second voice sings with the tune in thirds and sixths over an easy lilt. Hope begins thin and quiet and climbs: rising figures, a high harmony, a bass that waits and then moves, getting faster and louder.
const MANNER={
 growth:{says:'Flowing evenly, gaining a little',fig:'flow',bass:'walk',pad:'hold',ctr:'line',pace:[1,1.03],shape:[.94,1.04],mark:'a tempo'},
 success:{says:'Broad and bright: full chords, a driving bass, faster',fig:'full',bass:'drive',pad:'strike',ctr:'line',pace:[1.05,1.07],shape:[1,1.1],mark:'più mosso',driven:true},
 failure:{says:'Sinking: the bass steps down, the players drop out, slowing',fig:'fall',bass:'sink',pad:'hold',ctr:'early',pace:[.94,.8],shape:[1.02,.74],mark:'rit.',still:true},
 conflict:{says:'Restless: accents across the beat, pressing forward',fig:'stab',bass:'pound',pad:'trem',ctr:'line',pace:[1.08,1.12],shape:[.98,1.1],mark:'agitato',driven:true},
 sadness:{says:'Slow, low and bare: the tune alone over a chord that sighs',fig:'slow',bass:'hold',pad:'low',ctr:'none',pace:[.82,.79],shape:[.98,.84],mark:'meno mosso',still:true},
 friendship:{says:'A duet in thirds and sixths over an easy lilt',fig:'lilt',bass:'lilt',pad:'hold',ctr:'duet',pace:[.96,.96],shape:[.98,1.02],mark:'tranquillo'},
 hope:{says:'Thin and quiet at first, then climbing: faster and louder',fig:'climb',bass:'pedal',pad:'high',ctr:'late',pace:[.93,1.05],shape:[.8,1.14],mark:'accel.'},
 branch:{says:'A chord held, then the music moves on another way',fig:'roll',bass:'hold',pad:'hold',ctr:'none',pace:[1,.9],shape:[1,1],mark:''},
 leaf:{says:'One held note: the pitch of this leaf\'s printed pipe',fig:'roll',bass:'hold',pad:'hold',ctr:'none',pace:[.9,.9],shape:[.92,.92],mark:'',still:true},
 pause:{says:'The phrase breaks off and the silence is held',fig:'none',bass:'stop',pad:'hold',ctr:'none',pace:[.92,.62],shape:[.92,.72],mark:''},
 intro:{fig:'slow',bass:'hold',pad:'hold',ctr:'none',pace:[.97,.97],shape:[.9,.96],mark:''},
 reprise:{says:'The theme comes home',fig:'flow',bass:'walk',pad:'hold',ctr:'none',pace:[.96,.93],shape:[1,1.04],mark:'a tempo'},
 coda:{fig:'slow',bass:'hold',pad:'hold',ctr:'none',pace:[.88,.8],shape:[1,.94],mark:'rit.',still:true},
 final:{fig:'roll',bass:'hold',pad:'hold',ctr:'none',pace:[.74,.66],shape:[.94,.86],mark:'',still:true}};
// Whole four-bar progressions, one chord or two to the bar, that a moment may take instead of two of its two-bar patterns: a failure's bass that steps down, a success that walks to its cadence, a hope that climbs to the dominant and waits.
const LONG={major:{
  growth:[[['I'],['vi'],['ii'],['V']],[['I'],['IV'],['V'],['I']],[['vi'],['IV'],['I'],['V']],[['I'],['V6'],['vi'],['IV']]],
  success:[[['I'],['IV'],['V7'],['I']],[['IV'],['I'],['ii','V7'],['I']],[['I','V'],['vi','IV'],['I','V7'],['I']]],
  failure:[[['I'],['V6'],['vi'],['iv']],[['IV'],['I'],['ii','V7'],['vi']],[['vi'],['V'],['IV'],['iv']]],
  conflict:[[['vi','V7/vi'],['vi'],['ii','V7/V'],['V']],[['V7/vi'],['vi'],['V7/V'],['V7']]],
  sadness:[[['vi'],['iii'],['IV'],['I']],[['I'],['V6'],['vi'],['IV']],[['vi'],['IV'],['ii'],['vi']]],
  friendship:[[['I'],['vi'],['IV'],['I']],[['I'],['iii'],['IV'],['I']],[['IV'],['I'],['IV','V'],['I']]],
  hope:[[['IV'],['I'],['ii'],['V']],[['vi'],['IV'],['I'],['V']],[['I'],['ii'],['IV'],['V7']]]},
 minor:{
  growth:[[['i'],['VI'],['III'],['VII']],[['i'],['iv'],['VII'],['III']],[['i'],['VII'],['VI'],['VII']]],
  success:[[['i'],['VI'],['VII'],['III']],[['VI'],['VII'],['iv','V7'],['i']],[['III'],['VII'],['VI','VII'],['III']]],
  failure:[[['i'],['VII'],['VI'],['V']],[['iv'],['i'],['iio','V7'],['VI']],[['i'],['v'],['VI'],['iv']]],
  conflict:[[['i'],['viio'],['i'],['V7']],[['V7/iv'],['iv'],['iio'],['V7']],[['i','viio'],['i'],['iv'],['V7']]],
  sadness:[[['i'],['v'],['VI'],['iv']],[['i'],['VI'],['iv'],['i']],[['i'],['iv'],['VII'],['i']]],
  friendship:[[['III'],['VI'],['VII'],['III']],[['i'],['III'],['VI'],['VII']],[['VI'],['III'],['iv'],['i']]],
  hope:[[['VI'],['III'],['iv'],['VII']],[['i'],['VI'],['III'],['VII']],[['iv'],['VII'],['III'],['VII']]]}};
// The second half of a phrase takes its first bar again, this many steps higher or lower: growth and hope climb, failure and sadness sink, friendship answers from below.
const SEQ={growth:1,success:2,failure:-1,conflict:1,sadness:-1,friendship:-2,hope:2,branch:1};
// Fallback motifs: [scale step from the incoming note, length in eighths, optional accidental]. Each sums to one measure.
const MOTIFS={growth:[[[0,2],[1,2],[2,2],[3,2]],[[0,3],[1,1],[2,2],[4,2]]],success:[[[0,2],[2,1],[4,1],[7,4]],[[0,1],[2,1],[4,2],[5,1],[4,3]]],failure:[[[0,2],[-1,2],[-3,2],[-4,2]],[[2,2],[0,1],[-1,1],[-3,4]]],
 conflict:[[[0,3],[3,1,1],[1,2],[-1,1],[0,1,1]],[[0,1],[4,1],[0,1],[3,1,1],[1,2],[-1,2]]],sadness:[[[0,4],[-1,2],[-2,2]],[[2,2],[1,2],[-1,4]]],friendship:[[[0,2],[2,2],[1,2],[2,2]],[[0,1],[1,1],[2,2],[4,2],[2,2]]],
 branch:[[[0,2],[2,2],[4,4]]],hope:[[[-1,2],[1,2],[3,3],[2,1]],[[-2,2],[0,1],[2,1],[4,4]]],pause:[[[0,2],[1,2],[null,4]],[[2,2],[0,2],[null,4]],[[0,1],[0,1],[1,2],[null,4]]],leaf:[[[0,8]]]};
const THEMES=[[[0,2],[1,1],[2,1],[4,2],[2,2]],[[0,3],[2,1],[1,2],[4,2]],[[0,1],[2,1],[4,2],[3,2],[1,2]],[[4,2],[2,1],[1,1],[0,4]]];
function rng(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return ()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return ((h^=h>>>16)>>>0)/4294967296;};}
const outputs=type=>type==='leaf'||type==='pause'?0:type==='friendship'||type==='branch'?2:1;
function validTheme(t){return Array.isArray(t)&&t.length>=2&&t.length<=8&&t.every(x=>Array.isArray(x)&&Number.isInteger(x[0])&&x[0]>=-4&&x[0]<=7&&Number.isInteger(x[1])&&x[1]>=1&&x[1]<=6)&&t.reduce((s,x)=>s+x[1],0)===8;}
// How long a phrase each moment gets when nobody has chosen: eight bars where the story has few moments, so that the piece has room; four otherwise.
const fitPhrase=felt=>felt<=6?8:4;
// A story is dark when two fifths of its moments are sadness, failure or a pause, or it is in a minor key and a quarter are. Conflict alone does not make it dark: a comedy is full of it.
function darkStory(design){const felt=(design.nodes||[]).filter(x=>x.type!=='branch'&&x.type!=='leaf'),share=felt.filter(x=>['sadness','failure','pause'].includes(x.type)).length/(felt.length||1);return share>=.4||!!KEYS[design.music?.key]?.minor&&share>=.25;}
// The ensemble is the one someone chose (the story's reader, or you), else the one that fits the tree as it stands. A tree saved when one instrument could play everything keeps its piano.
// Each pair covers two beats. Start both pairs on a stable note of the
// opening chord so harmonising a contour preserves its characteristic leap or turn.
const GESTURES={
 rising:   [[0,1,2,4],[0,2,4,5],[0,3,4,7],[2,3,4,5]],
 falling:  [[4,3,2,0],[4,2,0,-1],[7,5,4,2],[2,1,0,-3]],
 circling: [[0,1,2,0],[0,-1,2,0],[2,3,0,2],[4,5,2,4]],
 hesitant: [[0,0,2,1],[0,1,0,2],[2,2,0,1],[2,1,2,0]],
 leaping:  [[0,4,2,1],[0,5,4,2],[0,-3,0,2],[2,6,4,2]],
 rocking:  [[0,2,0,2],[0,-2,0,1],[2,4,2,3],[0,2,0,4]],
 marching: [[0,0,4,2],[0,0,2,4],[-3,-3,0,2],[2,2,4,3]]
};
function compositionOf(design){const a=design.analysis||{},m=design.music?.composition||{},active=!!a.centralIdea||(design.nodes||[]).some(n=>n.role),identity=String(m.identity||a.centralIdea||design.title||''),gesture=Object.hasOwn(GESTURES,m.gesture)?m.gesture:'circling';return {active,identity,gesture,phrasing:m.phrasing,development:String(m.development||''),ending:['resolved','open','transformed'].includes(m.ending)?m.ending:'transformed'};}
// An instrumental reading of the prose. Word length and punctuation are
// timing cues, not a pronunciation dictionary. Group short connecting
// words with the following word, and leave room at a clause boundary.
const weakWord=/^(?:a|an|the|and|or|of|in|on|to|for|as|it|is|was|by|at|i|we|my|our|his|her|he|she|they|that|had|s)$/i;
function speechGroups(text){
 const words=String(text||'').normalize('NFC').toLowerCase()
  .match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+|[,;:!?，。：；！？.…—]+/gu)||[];
 const groups=[];
 let light=0;
 for(const word of words){
  if(!/[\p{L}\p{N}]/u.test(word)){
   if(groups.length)groups.at(-1).pause=/[.!?。！？…]/.test(word)?1.4:.85;
  }else if(weakWord.test(word))light+=.44;
  else{
   groups.push({word,weight:1+Math.min(1.2,light)+Math.min(1,(word.length-1)*.14),pause:0});
   light=0;
  }
 }
 return groups;
}
// Fit an existing melodic gesture to the stresses of the first line.
// Compare all legal distributions of eight eighths among its attacks.
// The old rhythm breaks close ties. The strong notes can now syncopate
// across beat three instead of always restarting halfway through.
function setToSpeech(theme,text,phrasing){
 const words=speechGroups(text),n=theme.length;
 if(words.length<2||n<3)return theme;
 const weights=words.map(x=>x.weight+x.pause),sum=weights.reduce((a,b)=>a+b);
 const targets=[0];
 for(let j=1;j<n;j++){
  const k=j*words.length/n,index=Math.floor(k);
  targets.push(8*(weights.slice(0,index).reduce((a,b)=>a+b,0)+weights[index]*(k-index))/sum);
 }
 let best=Infinity,result=theme;
 function explore(j,at,cost,notes){
  const left=n-j-1;
  for(let len=1;len<=Math.min(4,8-at-left);len++){
   if(at+len+4*left<8)continue;
   const [p,old]=theme[j],stress=words[Math.floor(j*words.length/n)];
   const across=at<4&&at+len>4;
   const displacement=Math.abs(at-targets[j]);
   let c=cost+.75*displacement+.42*Math.abs(old-len);
   if(at%2&&stress.weight>2)c+=.42;
   if(stress.pause&&len===1)c+=.8;
   // Give a prominent leap time to register. A fifth or more can
   // carry a dotted quarter, even against a run of short syllables.
   if(j){
    const leap=Math.abs(p-theme[j-1][0]);
    if(leap>=3&&len===1)c+=1.6;
    if(leap>=4&&len<3)c+=.94;
   }
   if(across&&!([0,2,4].includes(mod7(p))))c+=1.35;
   if(j===0)c+=phrasing==='pickup'?1.65*(len-1):phrasing==='broad'&&len<2?1.4:0;
   if(j===n-1&&phrasing==='broad'&&len===1)c+=1.1;
   if(c>=best)continue;
   const next=[...notes,[p,len]];
   if(!left){best=c;result=next;}
   else explore(j+1,at+len,c,next);
  }
 }
 explore(0,0,0,[]);
 return result;
}
// A motif has a named contour and a distinctive rhythm. Its identity comes from the story, so rebuilding a tree with new node IDs cannot compose a different piece.
function storyTheme(design,composition=compositionOf(design)){
 // For readings composed from prose, editorial notes and the displayed
 // title can change without supplying any of the musical material.
 const {textSeed,phrasing}=design.music?.composition||{};
 const r=rng(textSeed||composition.identity+'|'+(design.analysis?.desire||'')+'|'+(design.analysis?.motifs||[]).map(m=>m.image).join('|'));
 const pick=items=>items[Math.floor(r()*items.length)],gesture=composition.gesture;
 const [a,b,c,d]=pick(GESTURES[gesture]);
 // Let a march state its repeated attack, leave a longer note in a sigh,
 // and give a leap or a turn room for a quicker answering figure.
 // Read the prose rhythm independently, keeping the original contour and harmony.
 const rhythm=phrasing?rng(phrasing+'|'+textSeed):r;
 const shapes=options=>options[Math.floor(rhythm()*options.length)];
 const head=gesture==='marching'?shapes([[1,1,2],[2,2],[1,3]]):
  gesture==='falling'?shapes([[4],[3,1],[2,2]]):
  phrasing==='pickup'?shapes([[1,3],[1,1,2],[1,2,1]]):
  phrasing==='broad'?shapes([[3,1],[2,2],[4]]):
  shapes([[3,1],[2,2],[1,3],[2,1,1],[1,1,2]]);
 const answers=gesture==='hesitant'?[[4],[1,3],[3,1]]:
  [[2,2],[1,3],[3,1],[1,1,2],[1,2,1],[2,1,1]];
 // Carry a longer sentence through the middle beat, with a different
 // accent in the answer. Shorter sentences can repeat a rhythmic cell.
 const tail=shapes(phrasing==='flowing'?answers.filter(x=>x[0]!==head[0]):answers);
 function pair(from,to,lengths){
  if(lengths.length===1)return [[from,4]];
  if(lengths.length===2)return [[from,lengths[0]],[to,lengths[1]]];
  // Fill a skip by step, or turn around a neighbour before landing.
  const gap=to-from,mid=from+Math.sign(gap)*(Math.abs(gap)===1?2:1);
  return [[from,lengths[0]],[mid,lengths[1]],[to,lengths[2]]];
 }
 const theme=[...pair(a,b,head),...pair(c,d,tail)];
 const first=phrasing&&design.nodes?.find(n=>n.note&&n.type!=='leaf');
 return first?setToSpeech(theme,first.note,phrasing):theme;
}
// Two-beat cells, in eighths. Keep the theme's accents when the tune
// accelerates. A run can compress the whole theme into two beats or
// subdivide one attack, then give the other half of the bar room to sing.
function phraseRhythms(s,swing){
 const {identity,gesture}=s.composition;
 const seed=identity+'|'+gesture+'|rhythm',random=rng(seed);
 const pick=items=>items[Math.floor(random()*items.length)];
 const halves=[[],[]],diminution=[];
 let t=0;
 for(const [,len] of s.theme){
  if(t<4)halves[0].push(Math.min(4-t,len));
  if(t+len>4)halves[1].push(Math.min(t+len-4,len));
  diminution.push(len/2);t+=len;
 }
 const [head,tail]=halves;
 const character=pick({
  rising:[[1,1,2],[2,1,1],[1,2,1]],falling:[[3,1],[2,2],[4]],
  rocking:[[1,2,1],[1,3],[2,2]],circling:[[1,2,1],[2,1,1],[1,1,2]],
  leaping:[[2,1,1],[3,1],[1,3]],hesitant:[[1,3],[3,1],[4]],
  marching:[[1,1,2],[2,2],[2,1,1]]
 }[gesture]);
 const divide=cell=>{
  const longest=Math.max(...cell),at=pick(cell.map((n,j)=>n===longest?j:-1).filter(j=>j>=0));
  const group=pick({
   1:[[.5,.5]],
   2:[[1.5,.5],[.5,1.5],[.5,.5,1],[1,.5,.5]],
   3:[[2,.5,.5],[.5,.5,2],[1,1.5,.5],[1.5,.5,1]],
   4:[[2,1.5,.5],[1,1,2],[1.5,.5,2]]
  }[longest]);
  return [...cell.slice(0,at),...group,...cell.slice(at+1)];
 };
 const pulses=[head,tail,character],quick=[diminution,...pulses.map(divide)];
 const echo=pick([[1,3],[2,2],[3,1]]);
 const used=new Map([[s.theme.map(n=>n[1]).join(),1]]);
 // Choose among related statements before repeating a whole bar. Track
 // attacks without counting a dropped note as a different rhythm.
 function vary(options,m,k){
  const start=Math.floor(rng(seed+'|'+m+'|'+k)()*options.length);
  let best,minimum=Infinity;
  for(let j=0;j<options.length;j++){
   const line=options[(start+j)%options.length],id=line.map(Math.abs).join();
   const penalty=used.get(id)||0;
   if(penalty<minimum){best=line;minimum=penalty;}
   if(!penalty)break;
  }
  used.set(best.map(Math.abs).join(),minimum+1);
  return best;
 }
 const driving=quick.flatMap(fast=>pulses.flatMap(plain=>[
  [...fast,...plain],[...plain,...fast]
 ]));
 const pickup=swing?[-1,2,1]:pick([[-.5,1,.5,2],[-1,1,2],[-.5,.5,1,2],[-1,2,1]]);
 const start=pick([[3,1],[2,2],[1,3]]);
 return {
  // The second bar's ending recurs verbatim whenever the refrain returns.
  answer(line){
   const landing=line.at(-1),direction=Math.sign(line.at(-2).p-landing.p)||1;
   const options=gesture==='hesitant'?['rest','hold','space']:['hold','rest','step','echo'];
   // A quick entrance can end in a full beat of air or a late pickup.
   if(s.composition.phrasing&&['marching','leaping'].includes(gesture))options.push('space','lift');
   const same={'4':'hold','1,3':'step','2,2':'echo'}[tail.join()];
   const choice=pick(options.filter(x=>x!==same));
   if(choice==='hold')return line;
   if(choice==='step'||choice==='echo'||choice==='lift'){
    const [a,b]=choice==='step'?[1,3]:choice==='lift'?[3,1]:[2,2];
    return [...line.slice(0,-1),{...landing,p:landing.p+direction,len:a},{...landing,len:b}];
   }
   const gap=choice==='space'?2:1;
   return [...line.slice(0,-1),{...landing,len:4-gap},{p:null,len:gap,acc:0}];
  },
  drive:(m,k)=>vary(driving,m,k),
  suspension:(m,k)=>vary([[1.5,.5,3,1,2],[1,2,2,2,1],[2,1,3,1,1],[1,1,4,1,1]],m,k),
  entry:(m,k)=>vary([head,tail,character,echo].map(cell=>[...pickup,...cell]),m,k),
  sequence(m,k){
   const cell=pulses[m%pulses.length];
   if(k===12||k===14)return [...(k===12?character:tail),4];
   // The initial figure stays recognisable through inversion and extension.
   return [...cell,...(k===4?character:k===6?echo:tail)];
  },
  response:(m,k)=>vary([head,tail,character,echo].map(cell=>[...cell,4]),m,k),
  crest:[...start,...echo],
  pulse:(m,k)=>vary([[1,2,1,...tail],[...head,1,2,1],[1,3,...character],
   [2,1,2,2,1],[1,1,1,3,1,1],[...character,1,2,1],[1,2,1,1,2,1]],m,k),
  pickup:(m,k)=>vary([[3,2,2,1],[2,2,3,1],[1,3,3,1],[2,3,2,1],[3,1,3,1]],m,k)
 };
}
// Pairs of [length in eighths, scale offset]. Alternate the characteristic
// figure with its reply, then broaden the landing in the fourth statement.
const STYLE_CALL={
 city:[[1,null],[2,0],[1,2],[1,4],[2,3],[1,1]],
 anime:[[1,0],[1,1],[2,2],[1,null],[1,4],[1,3],[1,2]],
 shrine:[[2,null],[3,0],[1,1],[2,3]],silk:[[2,0],[1,1],[1,2],[3,4],[1,2]],
 folk:[[3,0],[1,-2],[2,1],[2,3]],ballad:[[2,0],[1,2],[1,1],[4,4]],
 dance:[[1,null],[2,0],[1,0],[1,2],[2,3],[1,null]],samba:[[1,0],[2,2],[1,1],[2,3],[1,null],[1,2]],
 swing:[[2,0],[1,null],[1,1],[2,3],[2,2]],bossa:[[1,null],[3,0],[1,2],[2,1],[1,null]]
};
const STYLE_REPLY={
 city:[[1,null],[2,0],[1,2],[3,4],[1,2]],anime:[[1,0],[1,1],[1,2],[2,4],[1,3],[2,2]],
 shrine:[[1,null],[3,0],[4,3]],silk:[[3,0],[1,1],[2,4],[2,2]],
 folk:[[3,0],[1,-2],[4,1]],ballad:[[2,0],[3,2],[1,1],[2,4]],
 dance:[[1,null],[2,0],[1,2],[1,null],[2,3],[1,2]],samba:[[1,0],[2,2],[2,1],[1,3],[2,2]],
 swing:[[1,null],[1,0],[2,1],[1,null],[1,3],[2,2]],bossa:[[1,null],[2,0],[2,2],[2,1],[1,null]]
};
function styleFigure(feel,index){
 if(index%2===0)return STYLE_CALL[feel];
 const reply=STYLE_REPLY[feel];
 if(index%4===1)return reply;
 const [a,b]=reply.slice(-2);
 return [...reply.slice(0,-2),[a[0]+b[0],a[1]??b[1]]];
}
// Score references by how much of the story they occupy. A named musical
// practice or setting is stronger evidence than a place name or a date.
function cultureOf(design){
 const title=design.music?.composition?.textSeed?null:design.title;
 const lines=[title,...(design.nodes||[]).filter(n=>!['branch','leaf'].includes(n.type)).map(n=>n.note||n.label)].filter(Boolean);
 const text=lines.join(' ').toLowerCase(),profiles=[];
 const old=/\b(?:1[0-8]\d\ds?|ancient|traditional|medieval|imperial|dynasty|prewar|edo|meiji|joseon|19th century)\b|古代|传统|朝代/.test(text);
 const modern=/\b(?:20[0-9]{2}s?|199[0-9]s?|modern|today|contemporary|pop|idol|karaoke|streaming|nightclub|synths?)\b|现代|流行/.test(text);
 function offer(name,ensemble,feel,cue,location,boost=0){
  const hits=lines.filter(x=>cue.test(x)).length,place=location?.test(text);
  if(!hits&&!(place&&(old||modern)))return;
  const count=(text.match(new RegExp(cue.source,'gi'))||[]).length;
  const coverage=hits/Math.max(1,lines.length-(title?1:0));
  const strength=Math.min(1,hits?.14+.48*coverage+.11*Math.min(3,count)+.1*!!place+boost:.56+boost*.5);
  profiles.push({name,ensemble,feel,strength});
 }
 const jp=/\b(japan(?:ese)?|kyoto|tokyo|osaka)\b|日本|京都|東京/,cn=/\b(china|chinese|beijing|shanghai)\b|中国|北京|上海/,
 kr=/\b(korea[n]?|seoul|busan)\b|韩国|首尔/,br=/\b(brazil(?:ian)?|rio de janeiro)\b/;
 const retro=/\b(?:197\d|198\d)s?\b/.test(text);
 if(retro&&jp.test(text)||/\bcity pop\b/.test(text))offer('Japanese · city pop','song','city',/\b(city pop|197\ds?|198\ds?)\b/i,jp,.24);
 offer('J-pop · anime','song','anime',/\b(anime|anisong|j-?pop|manga|アニメ)\b|アニメ|动漫/i,modern&&!old?jp:null,.25);
 offer('Japanese · shrine','chamber','shrine',/\b(torii|shinto|shakuhachi|koto|gagaku|miko|japanese shrine)\b|神社/i,old?jp:null,.25);
 if(jp.test(text)&&/\b(shrine|shrines|tea ceremony|samurai|edo)\b/.test(text))offer('Japanese · shrine','chamber','shrine',/\b(shrines?|tea ceremony|samurai|edo)\b/i,jp,.4);
 offer('Chinese · silk and bamboo','silk','silk',/\b(erhu|guzheng|pipa|hutong|guqin|ming dynasty)\b|古筝|二胡|琵琶|琴声/i,old?cn:null,.22);
 offer('Mandopop','song','ballad',/\b(mandopop|c-?pop)\b|华语流行/i,modern&&!old?cn:null,.23);
 offer('K-pop','song','dance',/\b(k-?pop|korean idol)\b|케이팝/i,modern&&!old?kr:null,.28);
 offer('Korean · folk','chamber','folk',/\b(arirang|gayageum|pansori|joseon)\b|아리랑/i,old?kr:null,.2);
 offer('Brazilian · bossa nova','jazz','bossa',/\bbossa nova\b/i,null,.28);
 offer('Brazilian · samba','song','samba',/\b(samba|batucada)\b/i,br,.22);
 offer('Swing','jazz','swing',/\b(swing era|ragtime|big band|jazz age|speakeasy|bebop|swing dance)\b/i,null,.24);
 return profiles.sort((a,b)=>b.strength-a.strength)[0]||null;
}
const validLead=(ensemble,program)=>Object.hasOwn(ENSEMBLES,ensemble)&&ENSEMBLES[ensemble].leads.some(l=>l.program===program);
// The picker and the finished score use the same instrument selection.
function leadName(s){
 const band=ENSEMBLES[s.ensemble],program=s.parts?.[0]?.prog[0]??leadOf({strand:0},0,s.ensemble,s.dark,s.first).program;
 return [...band.leads,band.leaf].find(l=>l.program===program)?.name||band.name;
}
function instrumentation(s){
 const band=ENSEMBLES[s.ensemble];
 if(s.ensemble==='piano')return s.hands?.length>2?s.hands.length/2+' pianos':s.hands||s.solo?'Piano solo':band.name;
 return s.ensemble==='duo'?band.name:leadName(s)+' · '+band.name;
}
// Describe the players who actually carry a melody or a reply. A band's
// full roster is useful in the chooser but need not appear in every score.
function performanceNote(s){
 const band=ENSEMBLES[s.ensemble];
 if(s.hands?.length===2)return 'One piano, with a separate staff for each hand.';
 if(!s.measures||s.hands||s.ensemble==='duo')return band.about;
 const soloists=[...band.leads,band.leaf,band.counter],names=new Set();
 for(const part of s.parts){
  if(part.kind!=='voice'&&part.kind!=='colour')continue;
  part.bars.forEach((bar,b)=>{
   if(!sounds(bar))return;
   const player=soloists.find(l=>l.program===part.prog[b]);
   if(player)names.add(player.name.toLowerCase());
  });
 }
 const list=new Intl.ListFormat('en').format([...names]);
 return names.size>1?'The melody and its replies pass between '+list+'.':'The melody is played by '+list+'.';
}
function settings(design){const m=design.music||{},own=Object.hasOwn(ENSEMBLES,m.ensemble)?m.ensemble:m.program===0?'piano':null,composition=compositionOf(design),culture=cultureOf(design),
  ensemble=(own&&m.ensembleBy!=='story'?own:null)||(culture?.strength>=.58&&culture.ensemble)||own||fitEnsemble(design);
 const felt=(design.nodes||[]).filter(x=>!SHORT.includes(x.type)).length,long=[2,4,8,16].includes(m.phrase);return {key:Object.hasOwn(KEYS,m.key)?m.key:'C',tempo:Math.min(140,Math.max(50,Number(m.tempo)||84)),ensemble,culture,solo:ensemble==='piano'&&m.solo===true,chosen:!!own,dark:darkStory(design),first:validLead(ensemble,m.lead)?m.lead:namedLead(design,ensemble)??(culture?.feel==='shrine'&&ensemble==='chamber'?73:
   ensemble==='song'&&culture?culture.feel==='anime'?27:4:null),phrase:long?m.phrase:fitPhrase(felt),phraseChosen:long,composition,theme:validTheme(m.theme)?m.theme.map(x=>[x[0],x[1]]):composition.active?storyTheme(design,composition):THEMES[Math.floor(rng(String(design.title||''))()*THEMES.length)]};}
const NARRATIVE_ROLES=['setup','desire','pressure','turn','consequence','resolution'];
function dramaticPlan(design,leads){const active=compositionOf(design).active,arc=Array.isArray(design.analysis?.arc)?design.analysis.arc:[],last=leads.length-1,sections=leads.map((n,i)=>{const match=arc.find(x=>x.label===n.label),given=n.role||match?.role,role=NARRATIVE_ROLES.includes(given)?given:i===0?'setup':i===last?'resolution':['conflict','failure'].includes(n.type)?'pressure':n.type==='branch'?'turn':'consequence',raw=n.tension??match?.tension,tension=Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):({setup:.2,desire:.4,pressure:.75,turn:.95,consequence:.45,resolution:.25})[role];return {node:n.id,label:n.label||KIND[n.type],role,tension,texture:role==='setup'?'layered entrance':role==='turn'?'climax':role==='pressure'?'gathering momentum':role==='resolution'?'theme remembered':'answer and space',motif:role==='pressure'?'fragment':role==='turn'?'transformation':role==='resolution'?'return':'statement'};});
 let peak=-1;for(let i=0;i<sections.length;i++)if(!['leaf','pause'].includes(leads[i].type)&&(leads[i].type!=='branch'||sections[i].role==='turn')&&(peak<0||sections[i].tension>sections[peak].tension||sections[i].tension===sections[peak].tension&&sections[i].role==='turn'))peak=i;
 for(let i=0;i<sections.length;i++){if(i===peak)sections[i].texture='climax';else if(sections[i].role==='turn')sections[i].texture='change of direction';}return {active,peak:Math.max(0,peak),sections};}
function narrativeMotif(n,theme,r){if(n.role==='setup'||n.role==='resolution')return theme.map(([p,l])=>[p,l]);if(n.role==='pressure')return develop('conflict',theme,r);if(n.role==='turn')return develop(['failure','sadness'].includes(n.type)?'failure':'success',theme,r);if(n.role==='desire')return theme.map(([p,l])=>[p+1,l]);return develop(n.type,theme,r);}

function validNotes(notes){return Array.isArray(notes)&&notes.length>0&&notes.length<=8&&notes.every(n=>n&&(n.p===null||Number.isInteger(n.p)&&n.p>=-10&&n.p<=17)&&[-1,0,1].includes(n.acc)&&Number.isInteger(n.len)&&n.len>=1&&n.len<=8)&&notes.reduce((t,n)=>t+n.len,0)===8;}
// Trim or pad a measure to exactly 8 eighths.
function fit(notes){const out=[];let t=0;for(const n of notes){if(t>=8)break;const len=Math.min(n.len,8-t);if(len>0){out.push({p:n.p,acc:n.p===null?0:n.acc||0,len});t+=len;}}if(t<8)out.push({p:null,acc:0,len:8-t});return out;}
const modeOf=key=>KEYS[key].minor?'minor':'major',home=key=>KEYS[key].minor?'i':'I';
function chordDef(name,key){return CHORDS[modeOf(key)][name];}
function chordTones(name,key){const c=chordDef(name,key);return c?[0,2,4,...(c.seventh?[6]:[])].map(i=>mod7(c.root+i)):null;}
function chordNotes(name,key){
 const c=chordDef(name,key);
 return chordTones(name,key).map(p=>({p,acc:c.alter?.[p]||0}));
}
function snap(step,tones){if(!tones)return step;for(let d=0;d<4;d++)for(const s of [step-d,step+d])if(tones.includes(mod7(s)))return s;return step;}
function lastPitch(notes){for(let i=notes.length-1;i>=0;i--)if(notes[i].p!==null)return notes[i].p;return null;}
// Thematic development: the same theme, transformed by what the moment meant.
function develop(type,theme,r){const T=theme.map(([s,l])=>[s,l]),shift=(m,k)=>m.map(([s,l,a])=>[s===null?null:s+k,l,a]),pick=list=>list[Math.floor(r()*list.length)];
 const half=()=>{const out=[];let t=0;for(const [s,l]of T){if(t>=4)break;const len=Math.min(l,4-t);out.push([s,len]);t+=len;}if(t<4)out.push([out[out.length-1][0],4-t]);return out;};
 switch(type){
  case 'growth':return shift(T,pick([0,1,2]));                                        // statement, sequenced upward
  case 'success':return shift(T,pick([2,4]));                                         // raised
  case 'failure':return shift(T.map(([s,l])=>[-s,l]),pick([0,-1]));                  // inverted: it falls
  case 'conflict':{const h=half();return [[null,1],...h,...shift(h,1).map((x,i)=>i?x:[x[0],x[1],1])];} // fragmented, syncopated, sharpened
  case 'sadness':{const out=[];let t=0;for(const [s,l]of T){if(t>=8)break;out.push([s-1,Math.min(l*2,8-t)]);t+=l*2;}return out;} // augmented: slower, lower
  case 'branch':return T;                                                           // the theme, as a new voice begins
  case 'friendship':return shift(T,2);                                                // a third above
  case 'hope':{const steps=T.map(x=>x[0]).reverse();return T.map(([,l],i)=>[steps[i]+1,l]);} // retrograde, rising
  case 'leaf':return [[0,8]];default:return [[null,8]];}}
const chordAt=(bar,pos)=>bar.length>1&&pos>=4?bar[1]:bar[0],alterOf=(name,key)=>chordDef(name,key)?.alter||{};
// A melody note against the harmony: strong beats land on chord tones, and a degree the chord alters is altered in the melody too.
// A note held for a beat or more never sits a semitone from a chord tone; quicker notes may pass through.
function colour(note,pos,bar,key,strong){const name=chordAt(bar,pos);if(note.p===null||!name)return note;const tones=chordTones(name,key),alter=alterOf(name,key),pc=p=>midi(p,alter[mod7(p)]||0,key)%12;
 if(!note.acc&&!strong&&note.len>1&&!tones.includes(mod7(note.p))){const mine=pc(note.p);strong=tones.some(c=>[1,11].includes((pc(c)-mine+12)%12));}
 if(strong&&!note.acc)note.p=snap(note.p,tones);if(!note.acc)note.acc=alter[mod7(note.p)]||0;return note;}
function inRange(notes){const ps=notes.filter(x=>x.p!==null).map(x=>x.p);if(!ps.length)return notes;let k=0;while(Math.max(...ps)+k>12)k-=7;while(Math.min(...ps)+k<-5)k+=7;if(k)for(const x of notes)if(x.p!==null)x.p+=k;return notes;}
// Bar one of a block: the theme developed by the block's meaning (or a stock motif), starting from the note the voice arrived on.
function motif(n,anchor,bar,s,opens=false){const narrative=s.composition.active,r=rng((narrative?String(n.note||n.label||n.role||n.type):n.id)+':'+(n.seed||0)),useTheme=(narrative||r()<.75||opens)&&n.type!=='pause'&&n.type!=='leaf',m=useTheme?(narrative?narrativeMotif(n,s.theme,r):develop(n.type,s.theme,r)):MOTIFS[n.type][Math.floor(r()*MOTIFS[n.type].length)],steps=m.filter(x=>x[0]!==null).map(x=>x[0]);let a=anchor;if(steps.length){while(a+Math.max(...steps)>11)a-=7;while(a+Math.min(...steps)<-3)a+=7;}
 const own=n.type==='leaf'?[home(s.key)]:bar;let pos=0;
 const line=fit(m.map(([d,len])=>{const note=colour({p:d===null?null:a+d,acc:0,len},pos,own,s.key,pos===0||pos===4||n.type==='leaf');pos+=len;return note;}));return ['conflict','leaf','pause'].includes(n.type)?line:onward(line,own,s.key,Math.sign(SEQ[n.type]||1));}
// A voice that is not leading its moment keeps to half notes (what its motif plays on the two strong beats), so the leading voice stays clear.
function broaden(notes){const at=k=>{let pos=0;for(const x of notes){if(k<pos+x.len)return x;pos+=x.len;}return notes[notes.length-1];},a=at(0),b=at(4);return a===b?[{...a,len:8}]:[{...a,len:4},{...b,len:4}];}
// A line does not say one note twice running (conflict does, on purpose): the second moves on the way the moment goes, to the next chord tone, or by step if it is a quick note off the beat.
function onward(notes,bar,key,dir){let pos=0,last=null;for(const x of notes){if(x.p!==null){if(x.p===last){const name=chordAt(bar,pos),tones=chordTones(name,key);let p=x.p+dir;if(tones&&(pos%4===0||x.len>1))for(let k=0;k<7&&!tones.includes(mod7(p));k++)p+=dir;x.p=p;x.acc=alterOf(name,key)[mod7(p)]||0;}last=x.p;}pos+=x.len;}return notes;}
// Bar two: the answer. It picks up the head of bar one and settles on a tone of the bar's last chord, in the way the moment moves:
// growth steps up, success leaps to a high tone, failure sinks, conflict breaks off, sadness sighs, hope climbs and stays open.
function answer(n,A,bar,key){const T=n.type;if(T==='pause')return [{p:null,acc:0,len:8}];if(T==='leaf')return A.map(x=>({...x}));
 const sung=A.filter(x=>x.p!==null);if(!sung.length||!bar[0])return [{p:null,acc:0,len:8}];
 const last=sung[sung.length-1].p,tones=chordTones(bar[bar.length-1],key);
 const land=(p,dir)=>{for(let d=0;d<7;d++)for(const q of dir?[p+d*dir]:[p-d,p+d])if(tones.includes(mod7(q)))return q;return p;};
 const head=k=>{const out=[];let t=0;for(const x of A){if(t>=4)break;const len=Math.min(x.len,4-t);out.push({p:x.p===null?null:x.p+k,len});t+=len;}if(t<4)out.push({p:null,len:4-t});return out;},close=(h,up,dir)=>[...h,{p:land((lastPitch(h)??last)+up,dir),len:4}];
 let out;switch(T){
  case 'growth':out=close(head(1),0,0);break;
  case 'success':out=close(head(2),1,1);break;
  case 'failure':out=[{p:last-1,len:2},{p:last-2,len:2},{p:land(last-3,-1),len:4}];break;
  case 'conflict':out=[{p:last,len:1},{p:last,len:1},{p:last+1,len:1},{p:null,len:1},{p:last,len:1},{p:last-1,len:1},{p:land(last-2,-1),len:2}];break;
  case 'sadness':{const t=land(last-1,-1);out=[{p:t+1,len:2,lean:true},{p:t,len:6}];break;}/* a sigh: the note above leans on the beat and falls to its chord tone */
  case 'hope':out=[{p:last,len:2},{p:last+1,len:2},{p:land(last+2,1),len:4}];break;
  case 'friendship':out=close(head(0),0,0);break;
  default:out=close(head(0),1,1);}
 let pos=0;const line=fit(out.map(x=>{const note=x.lean?{p:x.p,acc:alterOf(chordAt(bar,pos),key)[mod7(x.p)]||0,len:x.len}:colour({p:x.p,acc:0,len:x.len},pos,bar,key,pos===0||pos===4);pos+=x.len;return note;}));return inRange(T==='conflict'||T==='sadness'?line:onward(line,bar,key,Math.sign(SEQ[T]||1)));}
// The later bars of a phrase. sequel: a bar again, moved by some steps and fitted to the chords it now stands over. vary: the same bar with its long notes filled in, passing on by step toward the note that follows.
function sequel(n,A,bar,key,step,lens){if(n.type==='pause')return [{p:null,acc:0,len:8}];if(n.type==='leaf'||!bar[0])return A.map(x=>({...x}));if(lens)A=reshape(A,lens);
 let pos=0;const line=fit(A.map(x=>{const note=colour({p:x.p===null?null:x.p+step,acc:0,len:x.len},pos,bar,key,pos===0||pos===4);pos+=x.len;return note;}));return inRange(n.type==='conflict'?line:onward(line,bar,key,Math.sign(step||SEQ[n.type]||1)));}
// The rhythm a kind of moment takes when its bar comes again, so that a phrase does not say the same rhythm twice: growth moves on in eighths, success is dotted like a fanfare, failure broadens, conflict is clipped, sadness lingers, friendship walks evenly, hope starts plainly and reaches.
const RHY={growth:[[2,1,1,2,2],[1,1,2,2,2],[2,2,1,1,2]],success:[[3,1,3,1],[3,1,2,2],[2,1,1,4]],failure:[[4,4],[2,2,4],[4,2,2]],conflict:[[1,1,2,1,1,2],[2,1,1,1,1,2],[1,2,1,2,2]],sadness:[[6,2],[4,4],[4,2,2]],friendship:[[2,2,2,2],[2,2,4],[4,2,2]],hope:[[2,2,3,1],[1,1,2,4],[2,1,1,4]],branch:[[2,2,4]]};
// A bar's line in another rhythm: each new note takes the pitch the line has at that point, and where that would repeat the note before it, it steps on toward where the line goes next.
function reshape(A,lens){if(!A.some(x=>x.p!==null))return A;const at=k=>{let pos=0;for(const x of A){if(k<pos+x.len)return x.p;pos+=x.len;}return null;},after=k=>{let pos=0;for(const x of A){if(pos>k&&x.p!==null)return x.p;pos+=x.len;}return null;},out=[];let pos=0,last=null;
 for(const len of lens){let p=at(pos)??last??A.find(x=>x.p!==null).p;if(p===last&&len<=2){const to=after(pos);if(to!==null&&to!==p)p+=Math.sign(to-p);}out.push({p,acc:0,len});last=p;pos+=len;}return out;}
const rhythmFor=(n,A,k=0)=>{const list=(RHY[n.type]||[]).filter(l=>l.join()!==A.map(x=>x.len).join());return list.length?list[Math.floor(rng(n.id+':rhythm:'+(n.seed||0)+k)()*list.length)]:null;};
function vary(A){const out=[];A.forEach((x,i)=>{const nx=A.slice(i+1).find(y=>y.p!==null);if(x.p===null||!nx){out.push({...x});return;}const far=nx.p-x.p,d=Math.sign(far)||1;
  if(x.len>=4)out.push({p:x.p,acc:0,len:x.len-2},{p:x.p+d,acc:0,len:1},{p:Math.abs(far)>=2?x.p+2*d:x.p,acc:0,len:1});else if(x.len===2&&Math.abs(far)===2)out.push({p:x.p,acc:0,len:1},{p:x.p+d,acc:0,len:1});else out.push({...x});});return out;}
// Where each block falls in the piece: its voice and its moment (depth).
// A tree grown from a story remembers the order of its moments (beat), and the piece follows the story, one moment at a time, whichever limb each grew on. A block without a beat comes right after the block it grows from, so a tree built by hand plays from the root outward.
// A path keeps its voice along first outlets; a side path takes the lowest voice that has fallen silent by then, so a tree with many short twigs still needs only a few staves.
function structure(design){const kids=new Map(),info=new Map(),root=design.nodes.find(n=>!n.parent);for(const n of design.nodes)if(n.parent)kids.set(n.parent+':'+n.port,n);if(!root)return {root,kids,info,voices:0};
 const when=new Map(),beat=n=>Number.isInteger(n.beat)?n.beat:null,paths=[],walk=(n,t,path)=>{when.set(n.id,t);path.nodes.push(n);path.end=Math.max(path.end,t);for(let p=0;p<outputs(n.type);p++){const c=kids.get(n.id+':'+p);if(!c)continue;const b=beat(c),tc=b===null?t+1:Math.max(b,p?t:t+1);if(p){const side={start:tc,end:tc,nodes:[]};paths.push(side);walk(c,tc,side);}else walk(c,tc,path);}};
 {const trunk={start:beat(root)??0,end:0,nodes:[]};paths.push(trunk);walk(root,trunk.start,trunk);}
 const slot=new Map([...new Set(when.values())].sort((a,b)=>a-b).map((t,i)=>[t,i])),busy=[];
 paths.map((p,i)=>({p,i})).sort((a,b)=>a.p.start-b.p.start||a.i-b.i).forEach(({p})=>{let v=busy.findIndex(end=>end<p.start);if(v<0)v=busy.length;busy[v]=p.end;for(const n of p.nodes)info.set(n.id,{voice:v,depth:slot.get(when.get(n.id))});});
 return {root,kids,info,voices:busy.length};}
// Registers are fixed in real pitch, whatever the key: a step number near a MIDI note, and the step of a degree nearest a centre.
const stepAt=(m,key)=>Math.round((m-KEYS[key].midi)*7/12),nearCls=(cls,center)=>{let p=center-mod7(center-cls);if(center-p>3)p+=7;return p;};
// Three parts for a chord, moved as little as possible from where they were, and drawn back toward the middle so that the harmony does not climb over the tune. A seventh chord leaves its root to the bass.
function voicing(name,key,prev,center,pull=1){const c=chordDef(name,key),deg=c.seventh?[2,6,4]:[0,2,4],opts=deg.map(d=>[-7,0,7].map(o=>nearCls(mod7(c.root+d),center)+o));let best=null,cost=1e9;
 for(const x of opts[0])for(const y of opts[1])for(const z of opts[2]){const v=[x,y,z].sort((a,b)=>a-b);if(v[2]-v[0]>8)continue;const k=(prev?v.reduce((t,p,i)=>t+Math.abs(p-prev[i]),0):0)+pull*Math.abs((v[0]+v[1]+v[2])/3-center);if(k<cost){cost=k;best=v;}}
 return best;}
// Let the bass supply the root. Carry the third and seventh (or sixth)
// through changes of inversion in actual semitones, including alterations.
// A ninth can replace a perfect fifth if it fits the key and the soloist.
function jazzVoicing(name,key,previous,center,final,melody){
 const c=chordDef(name,key),note=p=>({p,acc:c.alter?.[mod7(p)]||0});
 const sound=p=>midi(p,note(p).acc,key);
 const interval=i=>sound(c.root+i)-sound(c.root);
 const sixth=interval(2)===4&&interval(5)===9&&role(name)!=='D';
 const top=final?0:c.seventh?6:sixth?5:6;
 const options=!final&&interval(4)===7&&interval(1)===2?[4,1]:[4];
 let best,cost=Infinity;
 for(const fill of options){
  const degrees=[2,top,fill].map(i=>mod7(c.root+i)).sort((a,b)=>a-b);
  // Start each inversion once in each plausible octave.
  for(let low=center-7;low<=center+1;low++){
   if(!degrees.includes(mod7(low)))continue;
   const pitches=degrees.map(x=>low+mod7(x-low)).sort((a,b)=>a-b);
   const keys=pitches.map(sound);
   if(keys[0]<45||keys[2]>76)continue;
   let k=Math.abs((keys[0]+keys[2])/2-sound(center))*.62;
   for(const [j,pitch] of keys.entries()){
    if(j&&pitch-keys[j-1]===1)k+=4;
    if(previous){
     const travel=Math.abs(pitch-previous.keys[j]);
     k+=travel+Math.max(0,travel-3)*1.3;
     if(previous.guides.includes(previous.keys[j])&&mod7(pitches[j]-c.root)!==fill)
      k+=travel<3?-1.2:1.4;
    }
    if(melody.some(x=>Math.abs(x-pitch)===1))k+=5;
   }
   if(k<cost){
    best={notes:pitches.map(note),keys,guides:keys.filter((_,i)=>mod7(pitches[i]-c.root)!==fill)};
    cost=k;
   }
  }
 }
 return best;
}
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x.p===b[i].p&&x.acc===b[i].acc),sounds=bar=>bar.some(e=>e.ps);
// One block's first bar as events: a grace note for flowers, an octave for fruit.
function blockEvents(n,notes){const longest=notes.reduce((b,x,i)=>x.p!==null&&(b<0||x.len>notes[b].len)?i:b,-1),last=notes.reduce((b,x,i)=>x.p!==null?i:b,-1);
 return notes.map((x,i)=>{if(x.p===null)return {ps:null,len:x.len};const e={ps:[{p:x.p,acc:x.acc}],len:x.len};if(n.bloom==='flowers'&&i===longest)e.grace={p:x.p+1,acc:0};if(n.bloom==='fruit'&&i===last)e.ps.push({p:x.p+7,acc:x.acc});return e;});}
// Build a short reply in sounding pitch. A busy tune gets a sustained
// counterline. When it slows, the other player picks up its opening gesture.
// Put the answer in the spaces left by the foreground. The same
// subject can enter early or late, on either side of a held note.
function answerRhythm(bar,subject,fallback){
 const attacks=new Set(),releases=new Set();
 let pos=0;
 for(const e of bar){
  if(e.ps)attacks.add(pos);
  if(!e.ps||e.len>=3)releases.add(pos+(e.ps?1:0));
  pos+=e.len;
 }
 const rhythm=subject.map(e=>e.p===null?-e.len:e.len);
 const options=[fallback,rhythm];
 for(const delay of [1,2,3]){
  const line=[-delay];let left=8-delay;
  for(const duration of rhythm)if(duration>0&&left){
   const len=Math.min(left,duration);
   line.push(len);left-=len;
  }
  if(left)line.push(-left);
  if(line.filter(x=>x>0).length>=2)options.push(line);
 }
 let best=fallback,least=Infinity;
 for(const line of options){
  let t=0,cost=line===fallback?.35:0,count=0;
  for(const len of line){
   if(len>0){
    if(attacks.has(t))cost+=1.8;
    if(releases.has(t))cost-=1.25;
    count++;
   }
   t+=Math.abs(len);
  }
  cost+=.6*Math.abs(count-(attacks.size>=5?2:3));
  if(cost<least){least=cost;best=line;}
 }
 return best;
}
function melodicReply(key,chords,players,main,b,program,call,previous,answer,syncopated,soft,subject){
 const sounding=[],line=[];
 for(const part of players){
  let t=0;
  for(const e of part.bars[b]){
   for(const x of e.ps||[]){
    const pitch=midi(x.p,x.acc,key)+12*part.shift[b];
    sounding.push({from:t,to:t+e.len,pitch,lead:part===main});
    if(part===main)line.push(pitch);
   }
   t+=e.len;
  }
 }
 if(!line.length)return;
 const busy=line.length>4,base=soft?[-2,2,2,2]:busy?(answer?[4,3,-1]:[-1,3,4]):
  syncopated?(answer?[3,1,-1,2,-1]:[-1,2,1,3,-1]):answer?[3,1,2,-2]:[-2,2,2,2];
 const echo=subject&&answer;
 const pattern=echo?answerRhythm(main.bars[b],subject,base):base;
 if(echo)call=subject.filter(e=>e.p!==null).map(e=>e.p);
 const [lo,hi]=compass(program),middle=line.slice().sort((a,b)=>a-b)[Math.floor(line.length/2)];
 // A low cello can be answered from above. Keep high winds close enough
 // for the two lines to be heard as a duet.
 const violinAbove=program===40&&[0,42].includes(main.prog[b]);
 const center=Math.min(hi-4,74,Math.max(lo+4,55,violinAbove?middle+14:middle<61?middle+8:middle-8));
 const events=[];
 let pos=0,last=previous,index=0,priorLead;
 for(const duration of pattern){
  const len=Math.abs(duration),name=chordAt(chords,pos),overlap=sounding.filter(x=>x.from<pos+len&&x.to>pos);
  let best=null,cost=Infinity;
  if(duration>0&&name){
   const tones=chordTones(name,key),alt=alterOf(name,key);
   const interval=call[(index+1)%call.length]-call[index%call.length];
   const direction=Math.sign(interval)||1;
   const goal=last==null?center:last+direction*(echo?Math.min(5,Math.abs(interval)*1.7):answer?3:-3);
   const solo=overlap.find(x=>x.lead)?.pitch;
   for(let p=stepAt(center,key)-7;p<=stepAt(center,key)+7;p++){
    if(!tones.includes(mod7(p)))continue;
    const acc=alt[mod7(p)]||0,pitch=midi(p,acc,key);
    if(pitch<lo||pitch>hi||pitch<50||pitch>82)continue;
    const gaps=overlap.map(x=>Math.abs(x.pitch-pitch));
    if(gaps.some(g=>g<3||[1,11].includes(g%12)))continue;
    const leap=last==null?0:Math.abs(pitch-last);
    // A reply needs a change of pitch. Prefer another chord tone for
    // its next attack, still respecting the player's range and clashes.
    let weight=Math.abs(pitch-goal)+.44*Math.abs(pitch-center)+
     (last===pitch?(index>0?14:5):Math.max(0,leap-5)*2)+(gaps.some(g=>[3,4,8,9].includes(g%12))?0:2);
    if(subject&&solo!=null&&priorLead!=null&&last!=null){
     const motion=(solo-priorLead)*(pitch-last);
     if((solo-pitch)*(priorLead-last)<0)weight+=6;
     if(motion<0)weight-=1.4;
     if(motion>0&&Math.abs(solo-pitch)===Math.abs(priorLead-last)&&
        [0,7].includes(Math.abs(solo-pitch)%12))weight+=5;
    }
    if(weight<cost){cost=weight;best={p,acc,pitch};}
   }
  }
  if(best){
   const {p,acc,pitch}=best;
   events.push({ps:[{p,acc}],len,vel:index===0?.94:pos+len>=7?.87:1.04});
   last=pitch;priorLead=overlap.find(x=>x.lead)?.pitch;index++;
  }else events.push({ps:null,len});
  pos+=len;
 }
 if(index>=2)return {events,last};
}
// Voice the right hand around its written note. Keep fast runs single,
// and keep every added note within one octave of the melody.
function pianoAccent(key,chords,part,b,open,left){
 const bar=part.bars[b],oct=12*part.shift[b];
 const floor=Math.max(46,...left.flatMap(P=>P.bars[b].flatMap(e=>(e.ps||[]).map(x=>midi(x.p,x.acc,key)+12*P.shift[b]))));
 let t=0;
 for(const [index,e] of bar.entries()){
  const pos=t;t+=e.len;
  if(e.ps?.length!==1||e.group||e.tie||e.len<1||pos>4)continue;
  const x=e.ps[0],name=chordAt(chords,pos),tones=chordTones(name,key);
  if(!tones?.includes(mod7(x.p)))continue;
  const alt=alterOf(name,key);
  if((alt[mod7(x.p)]||0)!==x.acc)continue;
  const pitch=midi(x.p,x.acc,key)+oct,dir=pitch<70||pitch-12<floor+3?1:-1;
  if(pitch<48||pitch>96)continue;
  // When the melody circles back, let the hand leap from the chord to
  // the returning note in the next register, with time to get back.
  const repeat=open&&pos===0&&pitch<=72&&e.len>=2&&chords.length===1&&
   bar.slice(index+1).find(a=>a.len>=2&&!a.group&&!a.tie&&same(a.ps,e.ps));
  if(open&&!repeat&&pitch+12*dir<=96)e.ps.push({p:x.p+7*dir,acc:x.acc});
  else for(let i=2;i<=6&&e.ps.length<3;i++){
   const p=x.p+i*dir,acc=alt[mod7(p)]||0,m=midi(p,acc,key)+oct;
   if(m<=96&&m>=floor+3&&tones.includes(mod7(p))&&e.ps.every(y=>Math.abs(m-midi(y.p,y.acc,key)-oct)>=3))e.ps.push({p,acc});
  }
  if(e.ps.length===1)continue;
  if(repeat){
   repeat.ps=[{p:x.p+7,acc:x.acc}];
   repeat.vel=(repeat.vel||1)*.94;
  }
  e.vel=(e.vel||1)*(e.ps.length===2?.92:.84);
  e.accent=true;
  return;
 }
}
// Plan thematic time independently of the physical blocks and their
// harmonic lengths. A repeated image in the prose invites a musical
// recollection. A turn or a new idea can delay the expected return.
function thematicPlan(s,drama,lead){
 const lines=drama.sections.map((_,m)=>speechGroups(lead.get(m).note));
 const counts=new Map(),vocabulary=lines.map(words=>new Set(words.map(x=>x.word)));
 for(const words of vocabulary)for(const word of words)counts.set(word,(counts.get(word)||0)+1);
 const shared=vocabulary.map((words,m)=>{
  let value=0;
  for(const word of words){
   const n=counts.get(word);
   if(n>1&&vocabulary.slice(0,m).some(set=>set.has(word)))
    value+=(vocabulary[0].has(word)?1.5:1)*Math.log((lines.length+1)/n);
  }
  return Math.min(3,value);
 });
 const {gesture,ending}=s.composition;
 const dialogue=drama.sections.some((_,m)=>lead.get(m).type==='friendship');
 const form=dialogue||gesture==='rocking'?'dialogue':
  ['marching','circling'].includes(gesture)?'ostinato':
  ending==='open'||gesture==='hesitant'?'continuous':'arch';
 const contrast=drama.sections.findIndex((x,m)=>m>0&&x.bars>=4&&
  ['desire','pressure','turn'].includes(x.role)&&!SHORT.includes(lead.get(m).type));
 const source=contrast<0?drama.peak:contrast;
 // A short motto returns more often than a continuous line. Space the
 // statements unevenly according to the pace of the corresponding text.
 const spans={dialogue:[6,10,8],ostinato:[6,6,12],continuous:[10,14,10],arch:[8,14,6]}[form];
 const pace=lines.map(words=>words.length<2?0:Math.max(-2,Math.min(2,
  Math.round((words.length-8)/3-words.filter(w=>w.pause).length*.5))));
 return {form,source,spans,pace,shared,development:[]};
}
// Choose a complete path of refrain entries. A locally attractive
// downbeat must not force an extra refrain right before the reprise.
function scheduleReturns(slots,plan,end){
 const states=[];
 for(const x of slots){
  const candidates=new Map(),entry=x.k===0;
  const affinity=entry?plan.shared[x.m]:plan.shared[x.m]*.45;
  const fit=x.fit*.4-affinity+(x.m===plan.source&&entry?2.5:0);
  function consider(prev){
   const count=prev?.count||0,gap=x.b-(prev?.x.b||0);
   if(gap<(count?5:4))return;
   const ideal=plan.spans[count%plan.spans.length]+plan.pace[x.m];
   const cost=(prev?.cost||0)+fit+.19*(gap-ideal)**2+1.5;
   // The next spacing depends only on the position in the three-part
   // cycle. Keep the first entry separate for the minimum-return cost.
   const phase=count?1+count%plan.spans.length:0;
   if(!candidates.has(phase)||candidates.get(phase).cost>cost)
    candidates.set(phase,{x,prev,cost,count:count+1});
  }
  consider(null);
  for(const prev of states)consider(prev);
  states.push(...candidates.values());
 }
 let best=null,min=Infinity;
 for(const path of states){
  const distance=end-path.x.b;
  const cost=path.cost+.16*(distance-(plan.form==='continuous'?11:8))**2+
   (end>=24&&path.count<2?32:0);
  if(cost<min){best=path;min=cost;}
 }
 const entries=[];
 for(let p=best;p;p=p.prev)entries.push(p.x);
 return entries.reverse();
}
// A second idea grows out of the widest interval of the call. Answer
// that interval in the opposite direction and shorten it to a step.
// Its accents belong to the words at the first point of tension.
function secondSubject(theme,plan,text){
 const pitches=theme.filter(x=>x.p!==null).map(x=>x.p);
 const intervals=pitches.slice(1).map((p,i)=>p-pitches[i]);
 const gap=intervals.reduce((a,b)=>Math.abs(b)>Math.abs(a)?b:a,0);
 const dir=gap>0?-1:1,width=Math.min(4,Math.max(2,Math.abs(gap)));
 const turn=width*dir,step=turn-dir;
 const seeds={
  dialogue:[[0,2],[turn,1],[step,1],[-dir,2],[0,2]],
  ostinato:[[0,1],[step,2],[turn,1],[step,1],[0,3]],
  continuous:[[0,3],[dir,1],[turn,2],[step,2]],
  arch:[[0,2],[dir,1],[turn,2],[step,1],[0,2]]
 };
 let idea=setToSpeech(seeds[plan.form],text,theme.length>4?'broad':'flowing');
 if(idea.map(x=>x[1]).join()===theme.map(x=>x.len).join())
  idea=idea.map(([p],i)=>[p,idea[(i+1)%idea.length][1]]);
 const line=idea.map(([p,len])=>({p,len}));
 if(plan.form==='dialogue'&&line[0].len>=2){
  line[0].len--;line.unshift({p:null,len:1});
 }
 return line;
}
// Reserve room for a complete response before taking individual bar
// decisions. Never write over a quotation, a musician's edit or a pipe.
function developmentBars(plan,drama,lead,notes,refrain){
 const locations=new Map();
 let last=-Infinity,previous=null;
 for(const [m,section] of drama.sections.entries()){
  const n=lead.get(m),J=section.bars;
  if(m<plan.source||SHORT.includes(n.type)||notes.get(n.id).edited)continue;
  const slots=[];
  for(let k=1;k<J-1;k++){
   const b=section.start+k;
   if(refrain.has(b)||m===drama.peak&&Math.abs(k-J/2)<=1)continue;
   slots.push(b);
  }
  if(!slots.length)continue;
  const place=(b,kind)=>{
   const event={bar:b,section:m,kind};
   locations.set(b,event);plan.development.push(event);last=b;previous=kind;
  };
  const opening=!previous;
  const chosen=slots.filter(b=>b>=last+4);
  const bar=chosen.find(b=>chosen.includes(b+1))??chosen[0];
  if(bar===undefined)continue;
  const change=m===drama.peak||section.role==='turn';
  const restatement=section.role==='resolution'||section.role==='consequence';
  const kind=opening?'statement':restatement?'reunion':change?'inversion':
   section.role==='pressure'?'diminution':'sequence';
  place(bar,kind);
  if(slots.includes(bar+1))place(bar+1,opening?'sequence':restatement?'augmentation':'fragment');
  if(change&&J>=12){
   const after=slots.find(b=>b>=section.start+J/2+2&&b>=last+4);
   if(after!==undefined)place(after,'augmentation');
  }
 }
 return locations;
}
function developSubject(subject,theme,kind){
 const first=theme.find(e=>e.p!==null).p;
 function half(line,scale=1){
  const result=[];
  let offset=0;
  for(const e of line){
   if(offset>=4)break;
   const len=Math.min(4-offset,e.len*scale);
   result.push({p:e.p,len});offset+=len;
  }
  return result;
 }
 const shift=(line,n)=>line.map(e=>({...e,p:e.p===null?null:e.p+n}));
 const head=half(subject),tail=shift(half(theme),-first);
 switch(kind){
  case 'inversion':return subject.map(({p,len})=>({p:p===null?null:-p,len}));
  case 'diminution':return [...half(subject,.5),...shift(half(subject,.5),1)];
  case 'augmentation':return head.map(e=>({...e,len:e.len*2}));
  case 'fragment':return [...head,...shift(head,-1)];
  case 'reunion':return [...tail,...head];
  case 'sequence':return shift(subject,2);
  default:return subject;
 }
}
// The last note may be the resonance of a printed pipe several octaves
// away from the reprise. Plan the approach between two fixed endpoints.
// The melodic rhythm of the close comes from the contrasting subject.
function closeMelody(s,plan,harm,part,b,pinned){
 const {key}=s,ending=s.composition.ending,finish=part.bars[b+1];
 const open=ending==='open',z=finish[0].ps[0];
 const last=part.bars[b-1].filter(e=>e.ps).at(-1)?.ps[0];
 if(!last)return;
 const length=Math.min(3,plan.subject.at(-1).len);
 const distance=z.p+7*part.shift[b+1]-last.p-7*part.shift[b-1];
 const tonic=mod7(z.p)===0;
 const delay=tonic&&!pinned&&ending==='transformed'&&plan.form!=='ostinato';
 const rising=tonic&&!delay&&(distance>=3||distance>=0&&['rising','leaping'].includes(s.composition.gesture));
 const first=Math.abs(distance)>4||plan.form!=='continuous'?[4-length,length]:[4];
 const second=open&&Math.abs(distance)<=4?[2,-2]:
  plan.form==='ostinato'&&Math.abs(distance)<=5?[1,-1,2]:
  Math.abs(distance)>3||plan.form==='arch'?[length,4-length]:[4];
 const rhythm=[...first,...second],count=rhythm.filter(n=>n>0).length;
 const fixed=(x,bar,name)=>({source:{...x,len:2},oct:part.shift[bar],name,
  aim:x.p+7*part.shift[bar],locked:true,write(){}});
 const line=[fixed(last,b-1,harm[b-1].at(-1))],bar=[];
 const range=compass(part.prog[b]),oct=part.shift[b];
 let index=0,at=0;
 for(const duration of rhythm){
  if(duration<0){bar.push({ps:null,len:-duration});at-=duration;continue;}
  const name=chordAt(harm[b],at),lastAttack=++index===count;
  const ideal=last.p+7*part.shift[b-1]+Math.round(distance*index/(count+1))-7*oct;
  const arrival=tonic?z.p+(rising?-1:1):mod7(z.p)===2?z.p+1:z.p;
  const goal=lastAttack?snap(arrival,chordTones(name,key)):snap(ideal,chordTones(name,key));
  const note={p:goal,acc:alterOf(name,key)[mod7(goal)]||0};
  bar.push({ps:[note],len:duration,vel:at===0?.98:lastAttack?.92:.82});
  line.push({source:{...note,len:duration},name,oct,range,aim:goal+7*oct,
   weight:lastAttack?1.8:.55,anchor:true,write(p,acc){note.p=p;note.acc=acc;}});
  at+=duration;
 }
 line.push(fixed(z,b+1,home(key)));
 singLine(line,key);
 part.bars[b]=bar;
 const approach=bar.filter(e=>e.ps).at(-1).ps[0];
 if(delay&&approach.p===z.p+1){
  finish[0].len=6;
  finish.unshift({ps:[{...approach}],len:2,vel:.84});
  plan.cadence='delayed resolution';
 }else plan.cadence=open?'open':pinned?'voice leaf':approach.p<z.p?'ascending':'descending';
}
// Fit the whole line together. A strong beat may move to the nearest
// chord tone, but preserving the intervals between attacks matters more
// than snapping a string of individual notes to the same pitch.
function recallLine(source,chords,key,from,reply){
 let pos=0,prev=null,paths=[{last:from,notes:[],cost:0}];
 for(const note of source){
  if(note.p===null){
   for(const path of paths)path.notes.push({...note});
   pos+=note.len;continue;
  }
  const name=chordAt(chords,pos),tones=chordTones(name,key),alt=alterOf(name,key);
  const landing=pos===0||pos===4||note.len>=3||pos<4&&pos+note.len>4;
  const interval=prev===null?null:note.p-prev,next=[];
  for(let p=note.p-3;p<=note.p+3;p++){
   const onChord=tones.includes(mod7(p)),acc=alt[mod7(p)]||0;
   if(landing&&!onChord)continue;
   const pitch=midi(p,acc,key);
   if(!onChord&&note.len>=2&&tones.some(c=>[1,11].includes((pitch-midi(c,alt[c]||0,key)+120)%12)))continue;
   let best;
   for(const path of paths){
    const leap=path.last===null?0:p-path.last;
    const mismatch=interval===null?.35*Math.abs(leap):
      Math.abs(leap-interval)*1.35+(Math.sign(interval)===Math.sign(leap)?0:3.4);
    const cost=path.cost+mismatch+Math.abs(p-note.p)*(reply?1:1.5)+
     Math.max(0,Math.abs(leap)-4)*2+(onChord?0:.46);
    if(!best||cost<best.cost)best={cost,last:p,notes:[...path.notes,{p,acc,len:note.len}]};
   }
   next.push(best);
  }
  paths=next;pos+=note.len;prev=note.p;
 }
 return paths.sort((a,b)=>a.cost-b.cost)[0].notes;
}
// A melodic outline says where the music wants to go. Choose actual notes
// in context, including what comes *after* a passing note or a large leap.
// Keep two pitches of history. For each pair only its cheapest approach can
// win, so the search has bounded width even in a long sixteenth-note run.
function singLine(line,key){
 const abs=Math.abs,sign=Math.sign;
 let paths=[{cost:0,last:null,delta:0}],prev=null;
 for(const slot of line){
  const {name,source,oct,anchor,locked,range,goal}=slot;
  const chord=chordDef(name,key),tones=chordTones(name,key),alter=chord.alter||{};
  const original=source.p,choices=[];
  const span=locked?0:slot.fast?4:3;
  for(let p=original-span;p<=original+span;p++){
   const cls=mod7(p),member=tones.includes(cls),acc=locked?source.acc:alter[cls]||0;
   const pitch=midi(p,acc,key)+12*oct;
   if(!locked){
    if(p< -10||p>17||pitch<range[0]||pitch>range[1])continue;
    if(!member&&(anchor||source.len>2))continue;
    if(!member&&source.len>=2&&tones.some(t=>[1,11].includes((pitch-midi(t,alter[t]||0,key)+120)%12)))continue;
   }
   // Reserve the direction and rhythm of the call, but give the moving
   // notes between its accents more freedom than the structural tones.
   let cost=abs(p-original)*(slot.weight??(anchor?.97:slot.fast?.27:.48));
   if(!member)cost+=source.len>=2?.79:.25;
   if(slot.scale&&!slot.scale.includes(cls))cost+=.93;
   if(goal!=null&&cls!==goal)cost+=slot.close?5.8:1.8;
   if(slot.over&&!slot.over.includes(cls))cost+=3.6;
   choices.push({p,acc,cls,pitch,member,cost});
  }
  if(!choices.length)choices.push({p:original,acc:source.acc,pitch:midi(original,source.acc,key)+12*oct,
   cls:mod7(original),member:true,cost:0});
  const next=[];
  const change=prev&&prev.name!==name,dominant=change&&
   ((name===home(key)&&['V','V6','V7','viio'].includes(prev.name))||prev.name==='V7/'+name);
  const aim=prev?slot.aim-prev.aim:0;
  // Bucket by the last pitch instead of carrying an entire path for
  // each alternative spelling of the same interval.
  const groups=new Map();
  for(const path of paths){
   if(!groups.has(path.last))groups.set(path.last,[]);
   groups.get(path.last).push(path);
  }
  for(const x of choices)for(const [last,group] of groups){
   const delta=last?x.pitch-last.pitch:0,jump=abs(delta);
   let cost=x.cost;
   if(last){
    const singable=jump>0&&jump<=2;
    const highlight=slot.climax||slot.call&&abs(aim)>=3;
    cost+=jump*.095+Math.max(0,jump-4)*(highlight?.11:slot.fast?.93:.56)+Math.max(0,jump-7)*1.35;
    if(!delta)cost+=slot.repeat?.18:slot.fast?2.6:1.42;
    if(jump===6&&!highlight)cost+=1.5;
    if(sign(delta)!==sign(aim)&&aim&&abs(aim)<=6)cost+=slot.call?2.65:slot.fast?.27:.65;
    if(slot.call&&abs(aim)<=6)cost+=abs(x.p+7*oct-last.p-7*prev.oct-aim)*.68;
    if(!x.member&&!singable)cost+=3.8;
    if(!last.member)cost+=singable&&x.member?-.6:4.8;
    if(change){
     const prior=chordDef(prev.name,key);
     if(prior.seventh&&last.cls===mod7(prior.root+6))cost+=delta<0&&jump<=2?-1.65:2.75;
     if(dominant&&last.cls===mod7(chord.root-1))cost+=delta===1?-2.5:4.7;
     if(dominant&&last.cls===mod7(chord.root+1)&&x.cls===chord.root&&singable)cost-=1.38;
    }
   }
   let best=null,least=Infinity;
   for(const path of group){
    let k=path.cost+cost;
    if(path.prev&&last){
     const before=path.delta,turned=before*delta<0;
     if(abs(before)>=5)k+=turned&&jump<=2? -1.4:turned?.38:1.62;
     if(!delta&&!before)k+=slot.repeat?.42:3.7;
     if(jump>=4&&abs(before)>=4&&!turned)k+=1.7;
     if(delta===-before&&jump>2&&!slot.call)k+=.84;
     if(!last.member&&abs(before)<=2&&jump<=2&&jump)k-=.53;
    }
    if(k<least){least=k;best=path;}
   }
   next.push({prev:best,last:x,slot,cost:least,delta});
  }
  paths=next;prev=slot;
 }
 for(let step=paths.reduce((a,b)=>b.cost<a.cost?b:a);step.slot;step=step.prev){
  const {p,acc}=step.last;
  step.slot.write(p,acc);
 }
}

// The scene, MIDI and print views all use the same performed time.
// A faster swing straightens the offbeat. Downbeats remain fixed.
function performed(s,q){
 return s.swing?q+(s.swingDelay??1/3)*Math.min(q%2,2-q%2):q;
}

// Follow the foreground across changes of player in *sounding* register.
// Fixed notes still participate in the search as approach/arrival targets.
function phraseLines(s,score,lead,parts,periods,peak,customTheme){
 const {key}=s,{where,harm,notes,starts,spans,coda,reprise,returns}=score;
 const quotes=new Set(returns.flatMap(x=>[x.bar,x.bar+1]));
 const scale={shrine:[0,1,3,4,5],silk:[0,1,2,4,5],folk:[0,1,2,4,5]}[s.culture?.feel];
 const singable=s.composition.gesture==='marching'||s.composition.gesture==='hesitant';
 let line=[],gap=0;
 function finish(){if(line.length)singLine(line,key);line=[];}
 for(let b=0;b<coda;b++){
  const m=where[b],n=lead.get(m),i=n&&notes.get(n.id),j=b-starts[m];
  const P=parts[i?.voice??0],oct=P.shift[b],period=periods[m],bar=P.bars[b];
  const locked=i?.edited||n&&SHORT.includes(n.type)||b===0||b===reprise||
   quotes.has(b)&&harm[b].length===1&&harm[b][0]===home(key)&&quotes.has(b+1);
  const first=b<INTRO||b===reprise||quotes.has(b);
  const climax=m===peak&&j===spans[m]/2;
  let pos=0;
  for(const [idx,e] of bar.entries()){
   const at=pos;pos+=e.len;
   if(!e.ps){gap+=e.len;continue;}
   const name=chordAt(harm[b],at);
   if(!name){finish();continue;}
   if(gap>=4||period&&b===period.start&&!at||b===reprise&&!at)finish();
   gap=0;
   const source={...e.ps[0],len:e.len},accents=at===0||Math.abs(at-4)<1e-6||e.len>=3||e.accent;
   const long=e.len>=4;
   const prior=at>=4?harm[b][0]:harm[b-1]?.at(-1);
   const close=period&&b===period.start+period.bars-1;
   const resolves=(name===home(key)&&['V','V7','V6'].includes(prior))||prior==='V7/'+name;
   const goal=resolves&&(long||close)&&!first?chordDef(name,key).root:null;
   const over=harm[b].length>1&&at<4&&pos>4.01?chordTones(harm[b][1],key):null;
   const range=compass(P.prog[b]).slice();
   if(e.ps.length>1)range[1]-=12;
   const call=first||j===0||climax||score.developed.has(b);
   line.push({source,name,oct,range,goal,close,over,locked:locked||customTheme&&call,
    fast:e.len<1,anchor:accents,call,climax:climax&&at===0,repeat:singable&&call,
    scale:!first&&s.culture?.strength>=.58?scale:null,
    weight:first?1.43:climax&&at===0?3.1:score.developed.has(b)?1.2:undefined,
    aim:source.p+oct*7,
    write(p,acc){
     if(locked||customTheme&&call)return;
     const move=p-source.p;
     e.ps=e.ps.map(x=>({p:x.p+move,acc}));
     if(e.grace)e.grace={p:p+1,acc:alterOf(name,key)[mod7(p+1)]||0};
     const note=i?.phrase[j]?.[idx];
     if(note){note.p=p;note.acc=acc;}
    }});
  }
 }
 finish();
}

// The whole piece. notes: each block's phrase, bar by bar (the first bar is yours to edit). parts: every line that is played, bar by bar. pace and swell: how fast and how loud, beat by beat.
function score(design,leafSteps=new Map(),tuneOnly=false){const s=settings(design),E=ENSEMBLES[s.ensemble],key=s.key,mode=modeOf(key),H=home(key),{root,kids,info,voices}=structure(design),measures=info.size?Math.max(...[...info.values()].map(v=>v.depth))+1:0,notes=new Map();
 const swing=!!E.swing&&s.culture?.feel!=='bossa';
 const out={...s,swing,mode,measures,voices,chords:[],notes,harm:[],parts:[],sounding:[],intro:INTRO,per:s.phrase,bars:0,total:0,coda:0,starts:[],spans:[],where:[],bpm:[],tempi:[],marks:[],swell:[],clock:[0],sections:[],dramaturgy:{active:s.composition.active,peak:-1,sections:[]}};if(!root)return out;
 const at=new Map(),lead=new Map();for(const n of design.nodes){const i=info.get(n.id);if(!i)continue;if(!at.has(i.depth))at.set(i.depth,[]);at.get(i.depth).push(n);}
 // One block leads each moment and sets the harmony: a block with a feeling before a Voice leaf, a pause before the Turning point that only carries it, and the lowest voice among equals.
 const rank=n=>({leaf:1,pause:2,branch:3})[n.type]||0;for(const [d,list]of at){list.sort((a,b)=>info.get(a.id).voice-info.get(b.id).voice);lead.set(d,[...list].sort((a,b)=>rank(a)-rank(b))[0]);}
 // ---- Form: where each moment begins and how many bars it has ----
 const drama=dramaticPlan(design,Array.from({length:measures},(_,m)=>lead.get(m))),start=[],span=[];
 // Events are points along a longer musical line. Give a desire time to grow
 // and let the main turn carry a complete contrasting middle and return.
 for(let m=0;m<measures;m++){
  const section=drama.sections[m],kind=lead.get(m).type;
  const brief=SHORT.includes(kind)&&!(drama.active&&kind==='branch'&&section.role==='turn');
  span[m]=brief?CELL:!drama.active||s.phraseChosen?s.phrase:
   m===drama.peak&&measures<=7?16:section.role==='turn'&&measures<=12?8:
   measures<=9&&['desire','pressure'].includes(section.role)?8:
   section.role==='consequence'&&section.tension<.5&&span[m-1]!==16?2:measures>12&&section.role==='setup'?2:4;
 }
 // Preserve room for the ending of long, slow stories.
 if(drama.active&&!s.phraseChosen){
  const budget=Math.max(32,Math.floor(s.tempo*1.16)-6);
  for(const size of [16,8,4])for(let m=measures-1;m>=0&&span.reduce((a,b)=>a+b)>budget;m--)
   if(span[m]===size&&m!==drama.peak&&drama.sections[m].role!=='turn')span[m]/=2;
 }
 let nextBar=INTRO;
 for(let m=0;m<measures;m++){
  start[m]=nextBar;Object.assign(drama.sections[m],{start:nextBar,bars:span[m]});nextBar+=span[m];
 }
 const barOf=d=>start[d],periods=[],periodAt=[];
 // Choose boundaries across the entire piece. Avoid a dangling two-bar
 // section when two adjacent spans can share a cadence.
 if(drama.active){
  const cost=[],cut=[];cost[measures]=0;
  for(let a=measures-1;a>=0;a--){
   cost[a]=Infinity;
   for(let z=a,len=0;z<measures&&(len+=span[z])<=16;z++){
    const next=drama.sections[z+1],breakAt=lead.get(z).type==='pause'||next?.role==='turn';
    const weight=cost[z+1]+(len<8?24+(8-len)*2:2+Math.abs(len-12)*.22)-(breakAt?1.7:0);
    if(weight<cost[a]){cost[a]=weight;cut[a]=z+1;}
   }
  }
  for(let a=0;a<measures;a=cut[a]){
   const last=cut[a]-1,p={first:a,last,start:start[a],bars:start[last]+span[last]-start[a]};
   periods.push(p);for(let m=a;m<=last;m++)periodAt[m]=p;
  }
 }
 out.periods=periods;
 const continues=m=>periodAt[m]?.last>m&&!['pause','leaf'].includes(lead.get(m+1)?.type);
 // ---- Harmony. A printed leaf can only sing its own pitch, so the chords under a leaf are chosen to hold that pitch.
 const pinned=m=>at.get(m).filter(n=>n.type==='leaf'&&(validNotes(n.notes)||leafSteps.has(n.id))).map(n=>mod7(validNotes(n.notes)?lastPitch(n.notes)??0:leafSteps.get(n.id)));
 const sub=mode==='minor'?'iv':'IV',pre=mode==='minor'?'iiø7':'ii7';
 // Preserve each theme's opening. Give the answering phrase a full bar of rest on tonic.
 function cadence(pattern,goal,kind,previous){
  const t=pattern.map(bar=>bar.slice()),j=t.length-1;
  if(['leaf','pause','branch'].includes(kind))return t;
  if(['V','V7','viio'].includes(previous)&&![H,'VI','vi'].includes(t[0][0]))
   t[0]=t[0].at(-1)===H?[H]:[H,t[0].at(-1)];
  if(goal==='close'){
   const first=t[j-1][0],prior=t[j-2]?.at(-1)??previous;
   const soft=kind==='sadness'||kind==='friendship';
   const approach=first.startsWith('V7/')||['V','V7','viio','V6'].includes(first)
    ?(prior===sub?pre:sub):first;
   if(prior.startsWith('V7/'))t[j-1]=first==='V'||first==='V7'?['V7']:[first,'V7'];
   else if(soft&&j>1&&prior===sub&&mode==='major')t[j-1]=['iv'];
   else if(j>1&&['V','V7','viio'].includes(prior))t[j-1]=[H,'V7'];
   else if(j>1&&[sub,pre,'ii','iio'].includes(prior))t[j-1]=['V7'];
   else t[j-1]=[j>1&&approach===prior?pre:approach,'V7'];
   t[j]=[H];
  }else if(goal==='open'&&!['V','V7'].includes(t[j].at(-1))){
   const a=t[j-1].at(-1);
   if(a.startsWith('V7/'))t[j]=[t[j][0],'V'];
   else if(['V','V7','viio'].includes(a))t[j]=[H,'V'];
   else t[j]=[sub,'ii','iio',pre].includes(a)?['V']:[pre,'V'];
  }
  return t;
 }
 const influence=s.culture,feel=influence?.feel;
 const styled=m=>influence&&(influence.strength>=.85||rng(s.composition.identity+'|style|'+m)()<influence.strength);
 const harm=[[H],['V7']];let prev='V7';
 for(let m=0;m<measures;m++){const n=lead.get(m),cells=span[m]/CELL,ends=m===measures-1,section=drama.sections[m],harmonicType=drama.active&&!SHORT.includes(n.type)?section.role==='pressure'&&['growth','friendship','hope'].includes(n.type)?'conflict':section.role==='resolution'&&s.composition.ending==='resolved'?'success':n.type:n.type;if(n.type==='pause'){/* a pause leaves the music hanging: one unresolved chord, held */const c=pinned(m).every(p=>chordTones('V',key).includes(p))?'V':H;harm.push([c],[c]);prev=c;continue;}
  const r=rng((drama.active?String(n.note||n.label||n.type):n.id)+'#'+(n.seed||0)),pins=pinned(m),miss=t=>t.flat().reduce((k,c)=>k+pins.filter(p=>!chordTones(c,key).includes(p)).length,0),pool=[...(TEMPLATES[mode][harmonicType]||TEMPLATES[mode].growth),...(pins.length?TEMPLATES[mode].safe:[])];
  // A phrase sets out from rest. Where it should close it ends on the home chord, by way of a dominant if it can; where it should stay open it stops on a dominant. Hope and conflict stay open; of the others every second phrase closes, and so does the last.
  const want=drama.active&&drama.sections[m].role==='pressure'?'open':ends?'close':OPEN.includes(n.type)?'open':cells>1?(m%2?'close':'rest'):m%4===3?'close':m%2?'open':'rest',atHome=list=>{if(m)return list;const h=list.filter(t=>t[0][0]===H);return h.length?h:list.map(t=>[[H],...t.slice(1)]);};
  const rate=(t,to,sets,used)=>{const last=t[t.length-1],end=last[last.length-1],before=last.length>1?last[0]:t[t.length-2][t[t.length-2].length-1];let k=flow(prev,t[0][0])*2+r()*2.5-9*miss(t)-(used.includes(t)?4:0);if(sets&&role(t[0][0])==='T')k+=1.5;if(to==='close'&&end===H)k+=role(before)==='D'?3:1.5;if(to==='open'&&role(end)==='D')k+=1.5;return k;};
  const best=(list,to,sets,used=[])=>{let top=-1e9,pick=list[0];for(const t of list){const k=rate(t,to,sets,used);if(k>top){top=k;pick=t;}}return pick;},last=t=>t[t.length-1][t[t.length-1].length-1];
  let bars4;
  if(cells===1)bars4=best(atHome(pool),want,m>0&&m%2===0);
  else{const long=(LONG[mode][harmonicType]||[]).filter(t=>!miss(t)&&(m||t[0][0]===H)),half=cells===2?want:'open',whole=long.length&&r()<.6?best(long,half,m>0):null;let a,z;
   if(whole){a=whole.slice(0,2);z=whole.slice(2);}else{a=best(atHome(pool),'rest',m>0);const keep=prev;prev=last(a);z=best(pool,half,false,[a]);prev=keep;}
   // Eight bars are a period: the first four end open, the first two come again, and the last two close.
   if(cells>=4){const keep=prev;prev=last(a);const end=best(pool,want,false,[a,z]);prev=keep;bars4=[...a,...z,...a,...end];}else bars4=[...a,...z];}
  if(!pins.length){
   const goal=ends&&drama.active&&s.composition.ending==='open'?'open':want;
   if(cells>=4){
    const question=cadence(bars4.slice(0,4),'open',harmonicType,prev);
    bars4=[...question,...cadence(bars4.slice(4),goal,harmonicType,last(question))];
   }else bars4=cadence(bars4,goal,harmonicType,prev);
  }
   // A return keeps the opening rhythm, but its bass can turn toward
   // the relative key. Leave a tuned pipe's supporting chords untouched.
   if(!pins.length&&drama.active&&cells>=4){
    const minor=mode==='minor',dark=['sadness','conflict','failure'].includes(n.type);
    const variation=minor?(dark?['VI','iv']:['V7/III','III']):dark?['V7/vi','vi']:['iii','vi'];
    bars4[4]=[variation[0]];bars4[5]=[variation[1]];
   }
   if(cells===8){
    // Follow the character of the moment through the middle eight.
    // The storm avoids tonic closure, a quieter passage borrows from
    // the parallel mode, and the turn reaches out to the subdominant.
    const storm=section.role==='pressure'||n.type==='conflict',quiet=['sadness','failure','friendship'].includes(n.type);
    const middle=mode==='minor'?
     storm?[['i'],['VII'],['VI'],['V'],['iv'],['iio'],['viio'],['V7']]:
     quiet?[['VI'],['III'],['VII'],['i'],['VI'],['iv'],['iiø7'],['V']]:
     [['i'],['V7/III'],['III'],['VII'],['i','V7/iv'],['iv'],['iiø7'],['V7']]:
     storm?[['vi'],['IV'],['V7/vi'],['vi'],['ii7'],['V7/V'],['V'],['V7']]:
     quiet?[['I'],['V6'],['vi'],['iii'],['IV'],['iv'],['I','ii7'],['V7']]:
     [['I'],['V7/vi'],['vi'],['V6'],['I','V7/IV'],['IV'],['ii7'],['V7']];
    // A, a sequential bridge in two waves, then the changed answer.
    bars4=pins.length?[...bars4,...bars4]:[...bars4.slice(0,4),...middle,...bars4.slice(4)];
   }
  if(drama.active&&cells>=2&&!pins.length&&!validNotes(n.notes)&&styled(m)){
   // Keep the opening and destination. Put the new progression in the
   // middle of longer periods, or compress it into two half-bar changes.
   const loops=mode==='major'?{
    city:['ii7','V7','iii','vi'],anime:['IV','V','iii','vi'],dance:['vi','IV','I','V'],ballad:['I','V6','vi','IV'],
    shrine:['I','IV','ii','I'],silk:['I','vi','IV','I'],folk:['I','IV','I','V'],
    bossa:['ii7','V7','I','vi'],samba:['I','V7/vi','vi','V7'],swing:['I','vi','ii7','V7']
   }:{city:['iv','VII','III','VI'],anime:['VI','VII','v','i'],dance:['i','VI','III','VII'],ballad:['III','VII','i','VI'],
    shrine:['i','iv','VII','i'],silk:['i','III','VII','i'],folk:['i','iv','i','VII'],
    bossa:['iv','iiø7','V7','i'],samba:['i','V7/iv','iv','V7'],swing:['i','VI','iiø7','V7']};
   const loop=loops[feel];
   if(loop?.every(c=>chordDef(c,key))){
    if(cells>=4)bars4.splice(1,4,...loop.map(c=>[c]));
    else bars4.splice(1,2,loop.slice(0,2),loop.slice(2));
   }
  }
  for(const bar of bars4)harm.push([...bar]);prev=last(bars4);}
 // Replace internal stops with a lead-in to the *next* head chord.
 // The following downbeat supplies the resolution, even on a new thread.
 if(drama.active)for(let m=0;m+1<measures;m++){
  if(!continues(m)||SHORT.includes(lead.get(m).type)||pinned(m).length||validNotes(lead.get(m).notes))continue;
  const b=start[m+1],target=harm[b][0],minor=mode==='minor';
  const approaches=minor?{i:['iiø7','V7'],III:['V7/III'],iv:['V7/iv'],V:['iv','iiø7'],VI:['V'],VII:['iv']}:
   {I:['ii7','V7'],vi:['V7/vi'],IV:['V7/IV'],V:['V7/V'],V7:['ii7'],iii:['V6'],ii:['vi']};
  const approach=approaches[target]||[minor?'iv':'IV'];
  harm[b-1]=harm[b-2].at(-1)===approach.at(-1)?[sub,approach.at(-1)]:approach;
 }
 // Before the close the theme comes home: two bars on the home chord and its subdominant, as the piece began, and then the cadence.
 const reprise=measures>=3?harm.length:-1;if(reprise>=0){harm.push([H],[mode==='minor'?'iv':'IV']);prev=mode==='minor'?'iv':'IV';}
 const coda=harm.length;harm.push(role(prev)==='D'?[H,'V7']:[pre,'V7'],[H]);const bars=harm.length,where=new Array(bars).fill(-1);for(let m=0;m<measures;m++)for(let k=0;k<span[m];k++)where[start[m]+k]=m;
 // ---- The melody. The introduction states the theme and half-closes on the dominant. Then blocks are set in the order they are heard,
 // so the tune runs on from the last note of one moment into the next, whichever limb each is on; a block that only accompanies starts from its own limb.
 // A phrase: the theme developed by the moment's meaning and its answer; then the same bar taken higher or lower and an answer that ends the phrase. In eight bars both come again, filled in, and reach further.
 const stated=(()=>{const steps=s.theme.map(x=>x[0]);let a=0;while(a+Math.max(...steps)>9)a-=7;while(a+Math.min(...steps)<-3)a+=7;let pos=0;const A=fit(s.theme.map(([d,len])=>{const note=colour({p:a+d,acc:0,len},pos,harm[0],key,pos===0||pos===4);pos+=len;return note;}));return [A,answer({type:'growth'},A,harm[1],key)];})();
 const rhythms=drama.active?phraseRhythms(s,swing):null;
 const up=new Map();for(const n of design.nodes){let k=0;for(let x=n;x.parent;x=design.nodes.find(v=>v.id===x.parent))k++;up.set(n.id,k);}
 const endOf=ph=>{for(let k=ph.length-1;k>=0;k--){const p=lastPitch(ph[k]);if(p!==null)return p;}return null;};let tune=endOf(stated);
 for(const n of design.nodes.filter(x=>info.has(x.id)).sort((x,y)=>info.get(x.id).depth-info.get(y.id).depth||up.get(x.id)-up.get(y.id))){const i=info.get(n.id),b=barOf(i.depth),J=span[i.depth],from=n.parent?notes.get(n.parent):null,limb=from?(endOf(from.phrase)??from.anchor)-(n.port===1?2:0):0,leads=n===lead.get(i.depth),anchor=leads&&tune!==null?tune:limb;
  const musicalNode=drama.active?{...n,role:n.role||drama.sections[i.depth].role}:n;const edited=validNotes(n.notes),A=edited?n.notes:n.type==='leaf'&&leafSteps.has(n.id)?[{p:leafSteps.get(n.id),acc:0,len:8}]:leads?motif(musicalNode,anchor,harm[b],s,i.depth%(s.phrase>CELL?2:4)===0):broaden(motif(musicalNode,anchor,harm[b],s)),ph=[A,answer(n,A,harm[b+1],key)],step=SEQ[n.type]||1;
  if(J>=4){const C=sequel(n,A,harm[b+2],key,step,leads&&!edited?rhythmFor(drama.active?{...n,id:n.note||n.label||n.type}:n,A):null);ph.push(C,answer(n,C,harm[b+3],key));}
  if(J>=8){const A2=sequel(n,leads?vary(A):A,harm[b+4],key,0),C2=sequel(n,ph[2],harm[b+6],key,Math.sign(step),leads?rhythmFor(drama.active?{...n,id:n.note||n.label||n.type}:n,ph[2],1):null);ph.push(A2,answer(n,A2,harm[b+5],key),C2,answer(n,C2,harm[b+7],key));}
  if(J===16){
   for(let k=8;k<16;k+=2){
    const source=k===12?A:k===8?ph[2]:ph[k-4],offset=k===12?0:k===8?2:k===10?-1:Math.sign(step);
    const response=sequel(n,k===12?vary(source):source,harm[b+k],key,offset);
    ph.push(response,answer(n,response,harm[b+k+1],key));
   }
  }
  notes.set(n.id,{notes:A,answer:ph[1],phrase:ph,edited,...i,at:b*8,bars:J,anchor});if(leads&&n.type!=='leaf'){const end=endOf(ph);if(end!==null)tune=end;}}
 // The pipe builder needs just the unornamented pitches. Performance
 // decisions after this point never change a printed resonance.
 if(tuneOnly)return out;
 out.swingDelay=swing?Math.min(.39,Math.max(.22,1/3+(104-s.tempo)*.0021)):0;
 // Bring the two-bar refrain back at phrase boundaries, preferably on
 // the original harmony. Leave the actual dramatic high point for new
 // material. Edited melodies, tuned pipes and cadences retain their space.
 const refrain=new Set();out.returns=[];
 const plan=drama.active?thematicPlan(s,drama,lead):null;
 if(plan)out.formPlan=plan;
 if(drama.active){
  // Ornament the reply only after the underlying phrase has set the
  // branch pitches. Rephrasing the tune must not retune a physical pipe.
  if(s.composition.phrasing==='pickup'&&!validTheme(design.music?.theme)){
   // Let the ensemble sound the downbeat. Borrow the pickup from
   // the first sustained note so later accents keep their position.
   const held=stated[0].find(e=>e.len>=2);
   if(held){
    held.len--;
    stated[0].unshift({p:null,acc:0,len:1});
   }
  }
  stated[1]=recallLine(rhythms.answer(stated[1]),harm[1],key,lastPitch(stated[0]),true);
  const slots=[];
  for(let m=0;m<measures;m++){
   const n=lead.get(m),i=notes.get(n.id);
   if(SHORT.includes(n.type)||i.edited)continue;
   for(let k=0;k+2<span[m];k+=2){
    if(m===drama.peak&&Math.abs(k-span[m]/2)<3)continue;
    const b=start[m]+k;
    if(b<4||b+4>(reprise>=0?reprise:coda))continue;
    const fit=harm[b].length===1&&harm[b][0]===H?0:harm[b].length===1?2:4;
    slots.push({b,k,m,i,fit:fit+(k%4?2:k?1:0)});
   }
  }
  for(const {b,k,m,i} of scheduleReturns(slots,plan,reprise>=0?reprise:coda)){
   const A=harm[b].length===1&&harm[b][0]===H?stated[0].map(e=>({...e})):
    recallLine(stated[0],harm[b],key,null,false);
   const B=recallLine(stated[1],harm[b+1],key,lastPitch(A),true);
   i.phrase[k]=A;i.phrase[k+1]=B;
   if(!k){i.notes=A;i.answer=B;}
   refrain.add(b);refrain.add(b+1);out.returns.push({bar:b,section:m,voice:i.voice});
  }
 }
 // A phrase that ends on a long note does not stop there: its last beat walks by step to the first note of the phrase that follows, so one moment leads into the next. Not out of a sadness or a failure, which end where they end, nor into or out of a pause or a leaf.
 {const still=['sadness','failure','pause','leaf','branch'];for(let m=0;m+1<measures;m++){const a=lead.get(m),z=lead.get(m+1);if(still.includes(a.type)||['pause','leaf'].includes(z.type)||validNotes(a.notes)&&span[m]===CELL)continue;
   const ph=notes.get(a.id).phrase,bar=ph[ph.length-1],last=bar[bar.length-1],to=notes.get(z.id).notes.find(x=>x.p!==null);if(!last||last.p===null||last.len<4||!to||Math.abs(to.p-last.p)<2||Math.abs(to.p-last.p)>7)continue;
   const dir=Math.sign(to.p-last.p),far=Math.abs(to.p-last.p),name=harm[start[m]+span[m]-1].at(-1),alter=alterOf(name,key),step=k=>({p:to.p-dir*k,acc:alter[mod7(to.p-dir*k)]||0,len:1});
   bar.splice(bar.length-1,1,{...last,len:last.len-2},far>=3?step(2):{p:last.p,acc:last.acc,len:1},step(1));}}
 // A phrase needs an audible release, not a perpetual stream. Keep the user's edited bar and every pipe note exact; release the last generated answer before a new thought.
 if(drama.active)for(let m=0;m<measures;m++){const n=lead.get(m),i=notes.get(n.id),section=drama.sections[m];if(continues(m)||SHORT.includes(n.type)||i.edited&&i.bars===CELL||section.role==='pressure'||m===drama.peak)continue;const bar=i.phrase.at(-1),last=bar.at(-1);if(last?.p!==null&&last?.len>=3){const breath=section.role==='consequence'?2:1;last.len-=breath;bar.push({p:null,acc:0,len:breath});}}
 // Carry the last few notes across a change of narrator. The pickup borrows
 // the next idea's first interval and lands a step away, without an extra rest.
 for(let m=0;m+1<measures;m++){
  if(!continues(m))continue;
  const a=lead.get(m),next=notes.get(lead.get(m+1).id),i=notes.get(a.id);
  if(SHORT.includes(a.type)||i.edited||next.edited||pinned(m).length)continue;
  const head=next.notes.filter(x=>x.p!==null),to=head[0]?.p;
  if(to==null)continue;
  const bar=i.phrase.at(-1),ch=harm[start[m+1]-1],h=ch.at(-1),alt=alterOf(h,key);
  const direction=Math.sign((head[1]?.p??to)-to)||1;
  const tone=p=>({p,acc:alt[mod7(p)]||0,len:1});
  const original=bar.find(e=>e.p!==null)?.p??to;
  // Let strong beats carry the passing harmony and connect the two
  // statements with the same two-note pickup at different heights.
  const targets=[original,Math.round((original+to)/2),to-2*direction];
  const lengths=rhythms.pickup(m,0);
  let beat=0;
  const line=targets.map((p,j)=>{
   const note=colour({...tone(p),len:lengths[j]},beat,ch,key,true);beat+=note.len;return note;
  });
  line.push({...tone(to-direction),len:lengths[3]});bar.splice(0,bar.length,...line);
 }
 // ---- The lines of the tree: one part per voice ----
 const mk=(id,name,kind,clef='treble',snm=id)=>({id,name,snm,kind,clef,bars:Array.from({length:bars},()=>[{ps:null,len:8}]),prog:new Array(bars).fill(-1),shift:new Array(bars).fill(0),dyn:new Array(bars).fill(.7),pre:new Array(bars).fill(''),mark:new Array(bars).fill('')});
 const vparts=Array.from({length:voices},(_,v)=>mk(String(v+1),v?'Voice '+(v+1):'Trunk','voice')),tail=new Map(),ends=new Map(),phrases=[],reg=new Map(),own=(n,voice)=>{const lead=leadOf(n,voice,s.ensemble,s.dark,s.first);return [lead.program,lead.oct||0];};
 for(const n of design.nodes){const i=notes.get(n.id);if(!i)continue;const P=vparts[i.voice],b=i.at/8,J=i.bars,[prog,sh]=own(n,i.voice),top=n===lead.get(i.depth);
  // A generated fork only carries the next story voice. In a solo
  // reduction the left hand already provides its supporting harmony.
  if(s.solo&&!top&&n.type==='branch'&&!i.edited)continue;
  i.phrase.forEach((bar,k)=>{P.bars[b+k]=k?bar.map(x=>({ps:x.p===null?null:[{p:x.p,acc:x.acc}],len:x.len})):blockEvents(n,bar);if(n.type==='conflict')for(const e of P.bars[b+k])if(e.ps&&e.len===1)e.st=true;/* conflict is played short */
   P.prog[b+k]=prog;P.shift[b+k]=sh;P.dyn[b+k]=(LEVEL[n.intensity]||LEVEL[2])*(top?1:.5);});
  if(n.type==='leaf'&&i.notes.length===1&&i.notes[0].p!==null)for(let k=0;k<J-1;k++)P.bars[b+k][0].tie=true;if(n.type==='pause')P.bars[b+1][0].ferm=true;if(n.type==='success'&&top){const e=P.bars[b].find(x=>x.ps);if(e)e.accent=true;}
  {const ms=i.phrase.flatMap((_,k)=>P.bars[b+k].flatMap(e=>e.ps?e.ps.map(x=>midi(x.p,x.acc,key)+12*sh):[]));if(ms.length)phrases.push({P,b,J,prog,sh,ms});}
  // Over the staff: what kind of moment this is, and what it was.
  {const kind=KIND[n.type]||'',said=clean(n.label),text=!said||said.toLowerCase().startsWith(kind.toLowerCase())?said||kind:kind+': '+said,room=J>CELL?34:harm[b].length>1?12:18;P.pre[b]=`"^${text.length>room?text.slice(0,room-1).trim()+'…':text}"`;}P.mark[b]=DYN[n.intensity]||'';
  const end=endOf(i.phrase);if(end!==null&&(!tail.has(i.voice)||tail.get(i.voice).depth<i.depth))tail.set(i.voice,{depth:i.depth,p:end});
  if(n.type==='leaf'){const x=[...i.notes].reverse().find(v=>v.p!==null);if(x)ends.set(i.voice,{p:x.p,acc:x.acc});}}
 // Each instrument plays where it sounds well. It keeps one register for the whole piece: an octave higher or lower than written if more of its notes then lie within its compass. A single phrase that still goes far out of reach is moved an octave on its own.
 for(const prog of new Set(phrases.map(x=>x.prog))){const [lo,hi]=compass(prog),all=phrases.filter(x=>x.prog===prog).flatMap(x=>x.ms),inside=o=>all.filter(m=>m+12*o>=lo&&m+12*o<=hi).length-.01*Math.abs(o);reg.set(prog,[1,-1].reduce((a,o)=>inside(o)>inside(a)?o:a,0));}
 for(const x of phrases){const [lo,hi]=compass(x.prog),o=reg.get(x.prog),a=Math.min(...x.ms)+12*o,z=Math.max(...x.ms)+12*o,move=a<lo-4&&z+12<=hi?1:z>hi+4&&a-12>=lo?-1:0;for(let k=0;k<x.J;k++)x.P.shift[x.b+k]=x.sh+o+move;}
 // Keep a short interval pattern for each thread. A returning character
 // recalls their first phrase even when another instrument answers them.
 // Store relative pitches so the quote can move with the existing harmony.
 const calls=new Map();
 const contourOf=bar=>{
  const p=bar.filter(e=>e.p!==null).map(e=>e.p);
  return p.map(x=>x-p[0]);
 };
 const breathing=new Set(),arrivals=new Set(),figures=new Set();
 const themeCall=contourOf(stated[0]);
 const developed=plan&&developmentBars(plan,drama,lead,notes,refrain);
 if(plan)plan.subject=secondSubject(stated[0],plan,lead.get(plan.source).note);
 // Keep the timing (including a pickup or rest) of the first two beats.
 // This fragment can answer itself over the two halves of a new chord.
 const fragment=[];
 for(let left=4,j=0;left>0&&j<stated[0].length;j++){
  const e=stated[0][j],len=Math.min(left,e.len);
  fragment.push({len,p:e.p});left-=len;
 }
 const pitched=fragment.filter(e=>e.p!==null);
 const canEcho=pitched.length>=2&&fragment.every(e=>Number.isInteger(e.len*2));
 // The first bar stays editable. The last keeps its cadence, pickup or
 // written breath. Develop the intervening bars as one connected phrase.
 // Each subdivision ends exactly on its beat, including the last note of a tuplet.
 if(drama.active)for(let m=0;m<measures;m++){
  const n=lead.get(m),i=notes.get(n.id),P=vparts[i.voice],J=i.bars,sec=drama.sections[m];
  if(SHORT.includes(n.type)&&!(n.type==='branch'&&sec.role==='turn'))continue;
  const period=periodAt[m],source=period&&notes.get(lead.get(period.first).id);
  const thread=n.strand??i.voice,firstCall=contourOf(i.notes),returning=calls.has(thread);
  if(!returning&&firstCall.length>=2)calls.set(thread,firstCall);
  const carry=source&&period.first<m&&contourOf(source.notes);
  const call=sec.role==='resolution'?themeCall:carry?.length>=2?carry:calls.get(thread)||themeCall;
  const cell=j=>call[j%call.length]??0;
  const seed=rng([s.composition.identity,n.note||n.label,n.type,m,s.composition.gesture].join('|')),
   peakHere=m===drama.peak,quiet=['sadness','failure'].includes(n.type),
   rush=n.type==='conflict'||sec.role==='pressure'&&!quiet,
   lyric=['piano','duo','trio','chamber','quartet','silk','orchestra'].includes(s.ensemble),
   swellAt=peakHere?.59:.43+.32*seed(),turn=seed()<.5?-1:1,style=Math.floor(seed()*4);
  let prior=lastPitch(i.notes)??0;
  for(let k=1;k<J;k++){
   const b=start[m]+k,original=i.phrase[k],old=original.filter(x=>x.p!==null);
   if(refrain.has(b)){prior=lastPitch(original)??prior;continue;}
   if(!old.length)continue;
   const last=k===J-1,t=k/J,crest=Math.sin(Math.PI/2*Math.min(t/swellAt,(1-t)/(1-swellAt))),
    [lo,hi]=compass(P.prog[b]),oct=12*P.shift[b],
    playable=(p,acc)=>midi(p,acc,key)+oct>=lo&&midi(p,acc,key)+oct<=hi,
    wide=[0,4,11,40,41,42,48,106].includes(P.prog[b]),line=[];
   // Keep the cadence and its pickup. In a short phrase, leave space after the answer.
   const chord=harm[b][0],priorChord=harm[b-1].at(-1);
   const resolves=harm[b].length===1&&(['V','V7','V6','iv'].includes(priorChord)&&chord===H||
    priorChord==='V7/'+chord);
   if(last&&!resolves)continue;
   const pitch=(target,x,strong=true,flowing=false)=>{
    const name=chordAt(harm[b],x),tones=chordTones(name,key),alt=alterOf(name,key);
    let found=null,cost=Infinity;
    for(let p=-10;p<=17;p++){
     const acc=alt[mod7(p)]||0;
     if(!playable(p,acc)||strong&&!tones.includes(mod7(p)))continue;
     // Favour a sung step after a leap. Leave explicit octave calls intact.
     const leap=Math.abs(p-prior),jump=Math.abs(target-prior)===7&&wide&&peakHere&&k===arrival;
     const v=Math.abs(p-target)+(jump?0:.27*leap+1.05*Math.max(0,leap-3))+(p===prior?(flowing?2.2:1.14):0);
     if(v<cost){found={p,acc};cost=v;}
    }
    return found;
   };
   let pos=0;
   const rest=len=>{line.push({p:null,acc:0,len});pos+=len;};
   function sing(target,len,weight=1,strong=true,extra={}){
    const a=pitch(target,pos,strong,extra.flowing);if(!a){rest(len);return;}
    delete extra.flowing;
    line.push({...a,len,vel:weight,...extra});prior=a.p;pos+=len;
   }
   const head=old[0].p,tail=old.at(-1).p,mid=old[Math.floor(old.length/2)].p,
    anchor=q=>[head,mid,tail,old.at(-1).p][q]+Math.round(crest*(peakHere?5:2))-1;
   const arrival=Math.floor(J/2),beforePeak=peakHere&&k===arrival-1;
   const featured=styled(m)&&!beforePeak&&!(peakHere&&k===arrival);
   const still=['shrine','silk','folk'].includes(feel)&&featured;
   const space=(!rush||beforePeak)&&!(peakHere&&k===arrival)&&
    (beforePeak||quiet&&k%4===1||k%8===6||k===1&&sec.role==='setup'||still&&k%2===1);
   const nextChord=harm[b+1]?.[0],approach=harm[b].at(-1);
   const leadsHome=nextChord===H&&['V','V7','V6'].includes(approach)||approach==='V7/'+nextChord;
   const endOfThought=period.start+period.bars-1,close=b===endOfThought;
   const echo=(base,dir,weight)=>{
    for(const x of fragment){
     if(x.p===null){rest(x.len);continue;}
     const target=base+dir*(x.p-pitched[0].p);
     sing(target,x.len,weight*(pos%4?.86:1),pos%4===0||x.len>=2);
    }
   };
   if(developed.has(b)){
    const {kind}=developed.get(b);
    const idea=developSubject(plan.subject,stated[0],kind);
    const base=nearCls(mod7(head),prior);
    const mapped=recallLine(idea.map(e=>({...e,p:e.p===null?null:base+e.p})),harm[b],key,prior,true);
    for(const e of mapped){
     if(e.p===null){rest(e.len);continue;}
     const strong=pos===0||pos===4||e.len>=3;
     const lift=kind==='fragment'||kind==='diminution';
     sing(e.p,e.len,strong?1.04:lift?.81:.9,strong,{st:lift&&e.len<=1});
    }
   }else if(leadsHome&&!beforePeak&&!(peakHere&&k===arrival)&&!last&&harm[b+1].length===1){
    // Save the long preparation for the real cadence. In passing, come
    // into the tonic through scale degree two or the leading tone.
    const target=nearCls(chordDef(nextChord,key).root,prior);
    const broad=b+1===endOfThought||quiet,dir=(style+b)%2?1:-1;
    if(!broad&&canEcho)echo(head,1,.93);
    else if(broad&&style%2===0)sing(head,4,.96);
    else {sing(head,2+style%2,.95);rest(4-pos);}
    if(broad)sing(target+dir,4,1.02);
    else{
     const split=rush?3:2;
     sing(target+dir*3,split,.98);
     sing(target+dir,4-split,.85);
    }
   }else if(resolves&&(!peakHere||k!==arrival)&&!(last&&continues(m))){
    const goal=chordTones(chord,key)[0],p=nearCls(goal,prior);
    const roomToAnswer=b+3<endOfThought&&(style+b)%3!==0;
    const continuing=!beforePeak&&!close&&!space&&!last&&!quiet&&(rush||roomToAnswer);
    if(continuing){
     // The arrival itself starts the next idea, instead of silencing
     // the rest of the bar at every local dominant-tonic change.
     sing(p,4,1.03,true,{accent:true});
     if(canEcho)echo(p+2,turn,.87);
     else {sing(p+2,2,.87);sing(p+1,2,.78,false);}
    }else{
     const hold=close&&style%2&&!beforePeak?8:space||quiet||beforePeak||!close&&style===0?4:6;
     sing(p,hold,1.06,true,{accent:true});
     if(pos<8)rest(8-pos);
     arrivals.add(b);
    }
   }else if(last){
    prior=lastPitch(original)??prior;continue;
   }else if(space){
    breathing.add(b);
    if(harm[b].length>1){sing(head,4,.88);sing(tail,2,.78);rest(2);}
    else if((k+m)%3===0&&!beforePeak)sing(mid,8,.88);
    else if(!beforePeak&&(k+m)%3===1){rest(2);sing(head,4,.91);sing(prior+turn,2,.78);}
    else {sing(head,beforePeak?4:6,.9);rest(8-pos);}
   }else if(featured&&((k+m)%3||influence.strength>.85)){
    for(const [duration,offset] of styleFigure(feel,figures.size)){
     if(offset===null){rest(duration);continue;}
     let target=head+offset*(k%2?1:-1);
     if(still)target=snap(target,feel==='shrine'?[0,1,3,4,5]:[0,1,2,4,5]);
     sing(target,duration,pos===0||pos===4?1.07:.84,pos===0||pos===4||duration>=2);
    }
    figures.add(b);
   }else if(canEcho&&!peakHere&&b===period.start+Math.floor(period.bars/2)){
    // Fragment and sequence at the hinge of a period. The second
    // statement reverses the contour when the story changes direction.
    echo(head,1,1);
    echo(head+turn*2,sec.role==='turn'?-1:1,.9);
   }else if(J===16&&[4,6,10,12,14].includes(k)&&!beforePeak){
    // A longer line develops one cell over a sequence, then broadens it.
    const inverted=k===6||k===10,anchor=head+(k<8?1:k===10?2:0);
    const rhythm=rhythms.sequence(m,k);
    rhythm.forEach((len,j)=>sing(anchor+(inverted?-1:1)*cell(j)+(pos>=4&&k<10?1:0),
     len,pos%4===0?1.04:.87,pos%4===0||len>=2));
   }else if(peakHere&&k===arrival){
    const high=Math.max(head,prior)+ (quiet?1:3);
    const [a,b,c,d]=rhythms.crest;
    sing(high,a,1.17,true,{accent:true});
    sing(prior-1,b,.78,b>=2);
    sing(high+cell(2)-cell(1),c,1.02);
    sing(tail+1,d,.88);
   }else if(k===1&&sec.role==='pressure'&&!quiet){
    // Enter after a breath, then answer on the third beat a step higher.
    let j=0;
    for(const len of rhythms.entry(m,k)){
     if(len<0){rest(-len);continue;}
     if(pos===4)j=0;
     const accent=pos===4||len>=2;
     sing(head+(pos>=4?1:0)+cell(j),len,accent?1.08:.83,accent||j===0,{accent,st:len<=1});
     j++;
    }
   }else if((k===1&&(carry?.length>=2||returning&&sec.role==='desire'))||(J===8&&k===4)||sec.role==='resolution'&&k===2){
    // The answer inherits the contour. At the turning point invert
    // the intervals, then bring the original direction back at the end.
    const sign=sec.role==='turn'?-1:1;
    const rhythm=rhythms.response(m,k);
    rhythm.forEach((len,h)=>sing(head+sign*cell(h),len,pos===0?1:pos===4?.96:.84,pos%4===0||len>=2));
   }else if(n.type==='friendship'){
    // A delayed response in the paired voices. Leave the arrival unhurried.
    if(k%2){rest(1);sing(head,2,.95);sing(mid,1,.78);sing(tail+turn,1,.85);sing(tail,3,1);}
    else{sing(head,3,.98);sing(mid,1,.76);sing(mid+2,2,.94);sing(tail,2,.79);}
   }else if(quiet){
    // Delayed sigh, followed later by a line that falls away into silence.
    if(k%2&&style===2&&!last){sing(head+1,3,.85);sing(mid,.5,.64);sing(mid-1,.5,.58,false);sing(tail,4,.76);}
    else if(k%2){rest(1);sing(head+2,2,.88);sing(head+1,1,.68,false);sing(tail,4,.77);}
    else{sing(head+3,3,.93);sing(mid,1,.72);sing(tail,4,.65);}
   }else if(swing||s.ensemble==='song'||(!lyric&&!rush)){
    const lengths=rhythms.pulse(m,k);
    lengths.forEach((len,index)=>{
     if(!index&&k%2)return rest(len);
     const off=pos%2===1;
     sing(index===lengths.length-1?tail:wide&&index===3&&rush&&playable(prior+7,0)?prior+7:anchor(Math.floor(pos/2))+turn*(index%2?1:-1),len,off?1.12:.86,true,{accent:off&&len>1,st:len===1});
    });
   }else if(rush&&(k%2||!wide)){
    // A compressed call and a broader reply trade places. Let wind
    // players breathe before the second half, and save leaps for the crest.
    const lengths=rhythms.drive(m,k);
    let j=0;
    for(const len of lengths){
     if(!wide&&pos+len===4&&len<=1){rest(len);continue;}
     if(pos===4)j=0;
     const accent=pos%4===0,base=pos<4?head:mid;
     const jump=wide&&peakHere&&k===arrival+1&&pos===4&&playable(prior+7,0);
     const target=base+Math.round(crest*2)+(pos>=4?turn:1)*cell(j++);
     sing(jump?prior+7:target,len,accent?1.14:len>=2?1:.83,accent||len>=1.5,
      {accent,st:len<=.5,flowing:true});
    }
   }else if(!peakHere&&(k+style)%4!==3&&(!wide||k%4!==2)){
    // Carry the opening rhythm into the verse, with a quieter answer
    // on alternate bars. Keep the rapid figures for the build-up.
    const phrase=stated[k%2],first=phrase.find(e=>e.p!==null).p;
    const base=nearCls(mod7(head),prior);
    for(const x of phrase){
     if(x.p===null){rest(x.len);continue;}
     const target=base+Math.round((x.p-first)*.76);
     sing(target,x.len,pos===0?1:.86,pos%4===0||x.len>=3);
    }
   }else if((k+style)%4===3&&!peakHere){
    // Suspend the third beat over the moving lower part.
    const [a,b,c,d,e]=rhythms.suspension(m,k);
    sing(head,a);sing(head+turn,b,.72,b>1);sing(mid,c,1.12,true,{accent:true});
    sing(tail+1,d,.78);sing(tail,e);
   }else{
    // A continuous ribbon. Project the four anchor notes over quieter interior voices.
    const fast=wide&&s.tempo<=114,chains=fast&&(peakHere||rush||(style+k)%3!==0);
    for(let q=0;q<4;q++){
     const count=chains?(q===2&&s.tempo<=98&&(peakHere?k===arrival+1:k===arrival&&style===2)?5:4):
       (!wide&&s.tempo>115?2:(q===3&&!wide?1:3));
     const contour=[[0,1,3,1],[2,0,-1,1],[-1,1,2,4],[1,3,1,0]][(style+k)%4];
     // Let the listener follow the theme at the top of the moving
     // figuration. The next group is approached by step from below.
     const ridge=beat=>head+Math.round(crest*(peakHere?4:2))+cell(beat)+Math.round(contour[beat]*.5);
     const tones=chordTones(chordAt(harm[b],q*2),key);
     const top=wide?snap(ridge(q),tones):anchor(q)+contour[q],direction=wide?-1:turn;
     const lower=[top];
     for(let p=top-1;p>=top-7;p--)if(tones.includes(mod7(p)))lower.push(p);
     const offsets=count===5?[0,2,4,5,2]:count===4?[[0,2,4,2],[0,4,2,1],[0,2,5,4],[0,3,2,4]][(style+q)%4]:[0,2,1];
     for(let a=0;a<count;a++){
      const len=2*q+2*(a+1)/count-pos,group=count===3||count===5;
      const pickup=wide&&a===count-1&&q<3;
      const order=count===5?[0,1,2,3,2]:count===4?((style+q)%2?[0,2,1,2]:[0,1,2,1]):[0,1,0];
      const target=pickup?Math.min(top-1,ridge(q+1)-1):wide?lower[order[a]]:top+direction*offsets[a];
      sing(target,len,a===0?1.08:.65+.13*a/count,a===0||a<count-1,
       {flowing:true,accent:a===0&&q===0,group:group?count:0,begin:group&&a===0});
     }
    }
   }

   i.phrase[k]=line;if(k===1)i.answer=line;
   P.bars[b]=line.map(({p,acc,...event})=>({...event,ps:p===null?null:[{p,acc}]}));
   if(peakHere&&k===arrival&&P.prog[b]===0&&s.ensemble!=='piano'&&!quiet){
    const arrival=P.bars[b].find(e=>e.ps);
    if(arrival){
     const x=arrival.ps[0];
     if(playable(x.p+7,x.acc)&&!arrival.group&&arrival.len>=1)
      arrival.ps.push({p:x.p+7,acc:x.acc});
    }
   }
   P.dyn[b]*=quiet?.86:.86+.22*crest;
  }
 }
 {const P=vparts[0],[prog,sh]=own(lead.get(0)||root,0);stated.forEach((bar,k)=>{if(sounds(P.bars[k]))return;P.bars[k]=bar.map(x=>({ps:x.p===null?null:[{p:x.p,acc:x.acc}],len:x.len}));P.prog[k]=prog;P.shift[k]=sh+(reg.get(prog)||0);P.dyn[k]=.6;});P.pre[0]='"^Theme"';}
 // Recall the exact opening on the tonic. The second bar changes with
 // the ending. An open story trails off halfway through the reply. A
 // transformed one turns the opening intervals upside down over IV.
 if(reprise>=0){
  const P=vparts[0],[prog,sh]=own(root,0),shift=sh+(reg.get(prog)||0);
  const A=stated[0],ending=drama.active?s.composition.ending:'resolved';
  let B=answer({type:'growth'},A,harm[reprise+1],key);
  if(ending==='open'){
   B=[{...B.find(e=>e.p!==null),len:3},{p:null,acc:0,len:1},
      {...B.filter(e=>e.p!==null).at(-1),len:2},{p:null,acc:0,len:2}];
  }else if(ending==='transformed'){
   const [lo,hi]=compass(prog),chord=harm[reprise+1][0],tones=chordTones(chord,key);
   const base=lastPitch(A)+Math.sign(themeCall.at(-1)||1)*2;
   B=[2,1,1,4].map((len,j)=>{
    const target=base-themeCall[j%themeCall.length];
    let p=snap(target,tones);
    if(j===1)p=target;
    const acc=alterOf(chord,key)[mod7(p)]||0;
    while(midi(p,acc,key)+12*shift<lo)p+=7;
    while(midi(p,acc,key)+12*shift>hi)p-=7;
    return {p,acc,len,vel:[1,.72,.85,.81][j]};
   });
  }
  [A,B].forEach((bar,k)=>{
   P.bars[reprise+k]=bar.map(({p,acc,len,vel})=>({ps:p===null?null:[{p,acc}],len,vel}));
   P.prog[reprise+k]=prog;P.shift[reprise+k]=shift;
   P.dyn[reprise+k]=ending==='open'?(k?.46:.57):ending==='transformed'?(k?.75:.64):.76;
  });
  P.pre[reprise]=ending==='transformed'?'"^Theme varied"':'"^Theme"';
  const end=lastPitch(B);if(end!==null)tail.set(0,{depth:1e9,p:end});
 }
 // The close: the trunk steps down onto the home note, and every Voice leaf sounds its pitch in the last chord.
 {const P=vparts[0],[prog,sh]=own(root,0),c1=chordTones(harm[coda][0],key),x=snap(tail.get(0)?.p??0,c1),y=nearCls(1,x),z=ends.get(0)||{p:nearCls(drama.active&&s.composition.ending==='open'?4:0,y),acc:0};
  P.bars[coda]=[{ps:[{p:x,acc:alterOf(harm[coda][0],key)[mod7(x)]||0}],len:4},{ps:[{p:y,acc:0}],len:4}];P.bars[coda+1]=[{ps:[z],len:8,ferm:!drama.active||s.composition.ending!=='open'}];
  for(const k of [coda,coda+1]){P.prog[k]=prog;P.shift[k]=sh+(reg.get(prog)||0);P.dyn[k]=drama.active&&s.composition.ending==='open'?.56:.7;}
  for(const [v,e]of ends)if(v){const Q=vparts[v];Q.bars[coda+1]=[{ps:[e],len:8,ferm:true}];Q.prog[coda+1]=E.leaf.program;Q.shift[coda+1]=(E.leaf.oct||0)+(reg.get(E.leaf.program)||0);Q.dyn[coda+1]=.6;}}
 // Choose octaves across the whole tune. A new narrator used to start
 // in its own preferred register even halfway through a phrase.
 if(drama.active){
  let paths=[{cost:0,last:null}];
  for(let b=0;b<coda;b++){
   const n=lead.get(where[b]),i=n&&notes.get(n.id),part=vparts[i?.voice??0];
   const sung=part.bars[b].filter(e=>e.ps);
   if(!sung.length)continue;
   const prog=part.prog[b],[lo,hi]=compass(prog),original=part.shift[b];
   const ms=sung.map(e=>midi(e.ps[0].p,e.ps[0].acc,key)+12*original);
   const low=Math.min(...ms),high=Math.max(...ms),center=prog===42?58:prog===73?73:68;
   const locked=i?.edited||n&&SHORT.includes(n.type)||b<INTRO||(reprise>=0&&b>=reprise);
   const choices=locked?[0]:[0,-1,1,-2,2];
   const next=[];
   for(const oct of choices){
    const delta=oct*12,first=ms[0]+delta,last=ms.at(-1)+delta;
    if(oct&&(low+delta<lo||high+delta>hi))continue;
    const cost=Math.abs(oct)*2+Math.abs((high+low)/2+delta-center)*.17+
     Math.max(0,high+delta-Math.min(hi,84))*1.6+Math.max(0,lo-low-delta)*3;
    let best;
    for(const prev of paths){
     const leap=prev.last==null?0:Math.abs(first-prev.last);
     const split=refrain.has(b)&&refrain.has(b-1)&&prev.shift!==original+oct;
     const total=prev.cost+cost+.32*leap+Math.max(0,leap-7)*1.9+(split?19:0);
     if(!best||total<best.cost)best={last,prev,cost:total,part,b,shift:original+oct};
    }
    next.push(best);
   }
   paths=next;
  }
  for(let step=paths.sort((a,b)=>a.cost-b.cost)[0];step?.part;step=step.prev)step.part.shift[step.b]=step.shift;
  for(const {bar,voice} of out.returns){
   const P=vparts[voice];
   if(!P.pre[bar])P.pre[bar]='"^Theme"';
   for(const b of [bar,bar+1]){
    for(const e of P.bars[b])delete e.st;
    P.dyn[b]=Math.max(.71,P.dyn[b]);
   }
  }
 }
 if(drama.active)phraseLines(s,{where,harm,notes,starts:start,spans:span,coda,reprise,returns:out.returns,developed},
  lead,vparts,periodAt,drama.peak,validTheme(design.music?.theme));
 if(plan)closeMelody(s,plan,harm,vparts[0],coda,ends.has(0));
 // ---- The arrangement under the melody, in the manner of the ensemble and of the moment. One part holds the harmony, moving as little as it can. One keeps it moving in a figure of its own: a harp's or a piano's broken chords, a guitar's picking,
 // a second violin's pulse, a band's after-beats, a jazz pianist's chords. The bass gives each chord its root and goes on toward the next, and a countermelody answers the tune from below. What each of them does in a moment is that moment's manner (MANNER).
 const pad=mk('St',E.pad?.name||'Harmony','pad','treble',E.pad?.snm||''),harp=mk('Hp',E.fig.name,'harp','treble',E.fig.snm),bass=mk('Bs',E.bass.name,'bass','bass',E.bass.snm),col=mk('Co',E.counter.name,'colour','alto',E.counter.snm),
  drums=E.drums?mk('Dr','Drums','drums','perc','Dr.'):null,tutti=E.tutti?mk('Tu',E.tutti.name,'tutti','treble',E.tutti.snm):null,timp=E.timp?mk('Ti',E.timp.name,'timp','bass',E.timp.snm):null,dbl=E.double?mk('Do',E.double.name,'double','treble',E.double.snm):null,below=[pad,harp,bass,col,drums,tutti,timp,dbl].filter(Boolean);
 const cPad=stepAt(E.pad?.center||62,key),deep=stepAt(BASSLOW[E.bass.program]||29,key),cBass=stepAt(41,key),cHarp=stepAt(50,key),cCtr=stepAt(57,key),cTimp=stepAt(46,key),floor=stepAt(48,key),style=E.fig.style,walk=E.bass.style,seed=(design.music?.composition?.textSeed||design.title||'')+key;let pv=null,pr=null;
 const FIGS=style==='pick'?[[0,3,4,3,2,3,4,3],[0,3,2,3,4,3,2,3],[0,2,3,4,2,3,4,3]]:[[0,2,3,4,3,2,3,2],[0,1,2,3,4,3,2,1],[0,4,3,4,2,4,3,4]],fig=FIGS[Math.floor(rng('figure:'+seed)()*FIGS.length)];
 // A walking bass through one chord: from its root to the note that leads into the next chord by way of two chord tones, with the smallest leaps and no note twice running.
 const stroll=(r,on)=>{let best=[r+2,r+4],cost=1e9;for(const a of [-5,-3,2,4])for(const b of [-5,-3,2,4]){const x=r+a,y=r+b;if(Math.min(x,y)<deep)continue;const k=[x-r,y-x,on-y].map(Math.abs).reduce((t,d)=>t+d+(d>4?4:0)+(d?0:5),0);if(k<cost){cost=k;best=[x,y];}}return best;};
 // Where a jazz pianist places the chords in a bar, as [sounds, eighths]; one drum stroke, or several struck together; a rest; and whether any voice sounds a degree of the scale in part of a bar.
 const COMPS=[[[1,3],[1,2],[0,3]],[[0,2],[1,2],[0,1],[1,3]],[[1,2],[0,3],[1,3]],[[0,3],[1,2],[0,1],[1,2]]],placed=rng('comp:'+seed),hit=(m,len,vel=1)=>({ps:m?[].concat(m).map(x=>({m:x})):null,len,...(vel===1?{}:{vel})}),Z=len=>({ps:null,len}),ST={st:true},SA={st:true,accent:true};
 const sung=(b,from,to,cls)=>vparts.some(P=>{let t=0;for(const e of P.bars[b]){if(e.ps&&t<to&&t+e.len>from&&e.ps.some(x=>mod7(x.p)===cls))return true;t+=e.len;}return false;});
 // The piece rises to its strongest moment (the later one, of equals) and eases after it.
 let peak=drama.active?drama.peak:0;if(!drama.active)for(let m=1;m<measures;m++)if((lead.get(m).intensity||2)>=(lead.get(peak).intensity||2))peak=m;const arc=m=>drama.active?.76+.3*drama.sections[m].tension:measures<3?1:.9+.16*(1-Math.abs(m-peak)/Math.max(peak,measures-1-peak,1));
 const kindAt=b=>b<INTRO?'intro':b===bars-1?'final':b>=coda?'coda':where[b]<0?'reprise':lead.get(where[b]).type;
 let pianoChord=null;
 const openingChords=[];
 for(let b=0;b<bars;b++){const d=where[b],n=d>=0?lead.get(d):null,type=kindAt(b),W=MANNER[type]||MANNER.growth,j=d>=0?b-start[d]:0,J=d>=0?span[d]:1,second=j%2===1,early=J>CELL&&j<J/2,thin=type==='failure'&&J>CELL&&j===J-1,still=!!W.still,driven=!!W.driven,big=!!n&&type!=='pause'&&(drama.active?d===peak&&(j===Math.floor(J/2)||j===Math.floor(J/2)+1):n.intensity===3||type==='success');
  const level=n?(LEVEL[n.intensity]||LEVEL[2])*(MOOD[type]||1)*arc(d):b<INTRO?.6:type==='reprise'?.8:.74;/* where everyone plays hard (conflict, success, a moment at full strength) the accompaniment gives the tune more room */{const room=driven?.76:big?.86:1;for(const P of below)P.dyn[b]=level*room;}if(d>=0)for(const P of vparts)P.dyn[b]*=arc(d);
  pad.prog[b]=!E.pad?-1:W.pad==='trem'?E.pad.tense:still?E.pad.still:driven&&E.pad.drive||E.pad.program;bass.prog[b]=E.bass.program;harp.prog[b]=type==='conflict'&&E.fig.tense||E.fig.program;col.prog[b]=E.counter.program;if(tutti)tutti.prog[b]=E.tutti.program;if(timp)timp.prog[b]=E.timp.program;
  if(!harm[b][0])continue;const pe=[],be=[],he=[],te=[],ke=[],L=8/harm[b].length,ferm=type==='final',fg=thin?'none':type==='branch'&&second?'flow':W.fig,held=fg==='roll';
  harm[b].forEach((name,k)=>{const c=chordDef(name,key),P=p=>({p,acc:c.alter?.[mod7(p)]||0}),under=x=>mod7(x.root+(x.bass||0)),after=harm[b][k+1]||harm[b+1]?.[0],quiet=[Z(L)];
   // The bass note: the chord's root, or its third where the chord stands better on it. It comes by step from the last one where it can, so that a bass line that goes down a scale is heard going down.
   let r=nearCls(under(c),cBass);if(pr!==null){const q=nearCls(under(c),pr);if(Math.abs(q-pr)===1&&q>=deep&&q<=cBass+6)r=q;}pr=r;const f=r+(c.bass?2:4),nx=after?nearCls(under(chordDef(after,key)),r):r;
   pv=voicing(name,key,pv,cPad);const V=pv.map(P),pc=p=>midi(p,c.alter?.[mod7(p)]||0,key)%12,step=nx>r?nx-1:nx<r?nx+1:f,grates=p=>chordTones(name,key).some(t=>[1,11].includes((pc(t)-pc(p)+12)%12)),on=nx!==r&&!grates(step)?step:f;
   // The harmony. Held as a rule; struck again each half bar in success; a tremolo in conflict; high and open in hope; in sadness low and close, the third of the chord held back by the note above it, which then falls to it (a suspension).
   // In the last bar of a failure it has stopped. A small ensemble has no such part, and its figure carries the harmony.
   {const third=mod7(c.root+2),sigh=W.pad==='low'&&L===8&&!c.seventh&&!c.alter&&!(tutti&&big)&&(midi(c.root+3,0,key)-midi(c.root,0,key)+120)%12===5&&!sung(b,0,4,third),set=v=>W.pad==='low'?[v[2]-7,v[0],v[1]]:W.pad==='high'?[v[1],v[2],v[0]+7]:v,chord=set(pv).map(P);
    pe.push(...(!E.pad||thin?quiet:W.pad==='strike'&&L===8?[{ps:V,len:4,accent:true},{ps:V,len:4}]:sigh?[{ps:set(pv.map(p=>mod7(p)===third?p+1:p)).map(P),len:4,hold:true},{ps:chord,len:4,hold:true}]:[{ps:chord,len:L,hold:true}]));}
   // The bass, in the ensemble's way. As a rule: the root, the fifth, then a step toward the next root (a jazz bass walks four to the bar, a folk bass goes from root to fifth, a tuba plays short notes on the beat, a pianist's left hand lets the root ring).
   // Driven, it marks every beat. In conflict it hammers in eighths with the accents of the figure, or in octaves. In friendship it sways from root to fifth. In hope it waits on the root and then begins to move.
   // In failure it steps down through the bar where the next root lies a third below. Where the moment is still, it holds.
   {const plain=()=>walk==='swing'?(L===8?(c.bass?[[r,2],[r+2,2],[r,2],[on,2]]:[r,...stroll(r,on),on].map(p=>[p,2])):[[r,2],[on,2]]):walk==='two'?(L===4?[[r,4]]:[[r,4],[f,4]]):walk==='march'?(L===8?[[r,2],[null,2],[f,2],[null,2]]:[[r,2],[null,2]]):walk==='root'?[[r,L]]
     :L===8?(Math.abs(on-f)<=4?[[r,4],[f,2],[on,2]]:[[r,6],[on,2]])/* no leap of a seventh from the fifth to the step */:[[r,4]];
    const hard=()=>walk==='swing'?plain():walk==='two'?(L===4?[[r,2],[f,2]]:[[r,2],[f,2],[r,2],[f,2]]):walk==='march'?(L===8?[[r,2],[f,2],[r,2],[on,2]]:[[r,2],[on,2]]):walk==='root'?(L===8?[[r,4],[f,4]]:[[r,L]]):L===8?[[r,2],[r,2],[f,2],[on,2]]:[[r,2],[on,2]];
    const B=W.bass,line=B==='stop'?(second?null:[[r,L]]):B==='hold'||thin||B==='pedal'&&(early||J<=CELL&&!second)?[[r,L]]:B==='sink'?(L===8&&nx===r-2&&!c.bass?[[r,4],[r-1,4]]:[[r,L]])
     :B==='lilt'?(walk==='march'?plain():walk==='swing'&&L===8?[[r,4],[on,4]]:L===8?[[r,4],[f,4]]:[[r,4]])
     :B==='pound'?(walk==='walk'?Array.from({length:L},(_,q)=>[r,1,[0,3,6].includes(q)?SA:ST]):walk==='root'?Array.from({length:L/2},(_,q)=>[q%2?r+7:r,2]):hard()):B==='drive'?hard():plain();
    be.push(...(line?line.map(([p,len,o])=>p===null?Z(len):{ps:[P(p)],len,...o}):quiet));}
   // The figure, in the ensemble's way and the moment's. flow: the piece's own pattern of broken chords, off-beats or placed chords. lilt: a sway of bass note and chord. climb: rising, a step of the chord at a time.
   // full: whole chords, struck and rolled. stab: short accented chords in threes across the bar. slow: single tones, a quarter each. fall: the same, downward. roll: one chord rolled and held. Silent in a pause and at the end of a failure.
   const size=c.seventh?4:3,low=nearCls(c.root,cHarp),tone=i=>P(low+2*(i%size)+7*Math.floor(i/size)),hold=ferm?{ferm}:{};
   if(fg==='none')he.push(...quiet);
   else if(style==='comp'){
    const melody=[];
    for(const player of vparts){
     let at=0;
     for(const e of player.bars[b]){
      if(at<(k+1)*L&&at+e.len>k*L&&e.len>=2)
       for(const x of e.ps||[])melody.push(midi(x.p,x.acc,key)+12*player.shift[b]);
      at+=e.len;
     }
    }
    pianoChord=jazzVoicing(name,key,pianoChord,cPad,ferm,melody);
    const S=pianoChord.notes,K=(len,o)=>({ps:S,len,...o});
    if(b<INTRO&&!k)openingChords[b]=S;
    he.push(...(held||fg==='slow'||fg==='fall'?[K(L,{roll:true,...hold})]:fg==='lilt'?(L===8?[K(3),K(3),Z(2)]:[K(3),Z(1)]):fg==='climb'?(L===8?[Z(2),K(2),Z(2),K(2)]:[Z(2),K(2)]):fg==='full'?(L===8?[K(3,{accent:true}),K(3,{accent:true}),K(2)]:[K(3,{accent:true}),K(1)])
     :fg==='stab'?(L===8?[Z(1),K(1,SA),Z(2),K(1,SA),Z(1),K(1,ST),K(1,SA)]:[Z(1),K(1,SA),Z(1),K(1,SA)]):L===8?COMPS[Math.floor(placed()*COMPS.length)].map(([on2,len])=>on2?K(len):Z(len)):k?[Z(1),K(3)]:[K(3),Z(1)]));}
   // A second violin: two notes of the chord.
   else if(style==='pulse'){const U=(len,o)=>({ps:V.slice(1),len,...o});
    he.push(...(held?[U(L,hold)]:fg==='slow'||fg==='fall'||fg==='stab'?[U(L,{hold:true})]:fg==='lilt'?Array.from({length:L/2},(_,q)=>q%2?U(2):Z(2)):fg==='climb'?Array.from({length:L},()=>U(1)):fg==='full'?Array.from({length:L},(_,q)=>U(1,q%4?ST:SA)):Array.from({length:L},(_,q)=>q%2?U(1,ST):Z(1))));}
   // A band's horns: the chord after each beat of the tuba. They leave a still moment to the held harmony.
   else if(style==='offbeat'){const U=(len,o)=>({ps:V,len,...o});
    he.push(...(held?[U(L,hold)]:fg==='slow'||fg==='fall'?quiet:fg==='lilt'?Array.from({length:L/2},(_,q)=>q%2?U(2):Z(2)):fg==='climb'?Array.from({length:L/4},()=>U(4)):fg==='full'?Array.from({length:L},(_,q)=>q%2?U(1,ST):Z(1))
     :fg==='stab'?(L===8?[U(1,SA),Z(2),U(1,SA),Z(2),U(1,SA),Z(1)]:[U(1,SA),Z(2),U(1,SA)]):Array.from({length:L/2},(_,q)=>q%2?U(2,ST):Z(2))));}
   // Broken chords: a harp, a pianist's left hand, a picked guitar (which strums when the moment is at full strength).
   else{const A=(i,len,o)=>({ps:[tone(i)],len,...o}),C5=(len,o)=>({ps:[0,2,3,4,5].map(tone),len,roll:true,...o}),D2=(len,o)=>({ps:[tone(2),tone(3)],len,...o});
    const flow=()=>{
     const period=periodAt[d],line=vparts[n?notes.get(n.id).voice:0].bars[b];
     // Turn the figure around in the second half of a phrase.
     // Use half as many attacks under a run or a returning theme.
     const answer=period&&b-period.start>=period.bars/2;
     const spacious=drama.active&&(line.filter(e=>e.ps).length>=7||refrain.has(b));
     const pattern=answer?[0,...fig.slice(1).reverse()]:fig;
     const stride=spacious?2:1;
     return Array.from({length:L/stride},(_,i)=>{
      const at=i*stride;
      return A(pattern[at],stride,{ring:L-at,vel:at===0?.98:at===4?.91:.78});
     });
    };
    he.push(...(held?[C5(L,hold)]:fg==='slow'?[0,2,3,4].slice(0,L/2).map((i,q)=>A(i,2,{ring:L-2*q})):fg==='fall'?[4,3,2,0].slice(0,L/2).map((i,q)=>A(i,2,{ring:L-2*q})):fg==='lilt'?(L===8?[A(0,2,{ring:8}),D2(2),A(1,2,{ring:4}),D2(2)]:[A(0,2,{ring:4}),D2(2)])
     :fg==='climb'?(L===8?[0,1,2,3,4,5,6,7]:[0,2,3,5]).map((i,q)=>A(i,1,{ring:L-q})):fg==='full'?(style==='pick'?Array.from({length:L/2},(_,q)=>C5(2,q%2?{}:{accent:true})):L===8?[C5(2,{accent:true}),A(3,1),A(4,1),C5(2),A(4,1),A(5,1)]:[C5(2,{accent:true}),A(3,1),A(4,1)])
     :fg==='stab'?(L===8?[D2(1,SA),A(0,1,ST),A(0,1,ST),D2(1,SA),A(0,1,ST),A(0,1,ST),D2(1,SA),A(0,1,ST)]:[D2(1,SA),A(0,1,ST),A(0,1,ST),D2(1,SA)]):flow()));}
   // An orchestra adds its horns to the harmony where the story is at its strongest, and timpani on the root: on the beat there, a roll on the dominant before the last chord, and the last chord itself.
   if(tutti)te.push(big&&!thin||ferm?{ps:pv[2]>stepAt(67,key)?pv.map(p=>P(p-7)):V,len:L,hold:true,...(type==='success'&&!k?{accent:true}:{})}:quiet[0]);
   if(timp){const tp=P(nearCls(c.root,cTimp));ke.push(...(ferm?[{ps:[tp],len:L}]:type==='coda'&&role(name)==='D'?Array.from({length:L},(_,q)=>({ps:[tp],len:1,vel:.55+.1*q})):big&&!still?Array.from({length:L/2},(_,q)=>q%2?Z(2):{ps:[tp],len:2}):quiet));}});
  pad.bars[b]=pe;bass.bars[b]=be;harp.bars[b]=he;if(tutti)tutti.bars[b]=te;if(timp)timp.bars[b]=ke;if(ferm)for(const P of [pad,bass,tutti,timp])if(P?.bars[b][0].ps)P.bars[b][0].ferm=true;
  // Drums. Jazz: the swing of the ride cymbal with the hi-hat closing on two and four; brushes where the moment is still or easy; only the hi-hat as a hope begins; the snare's rim and the bass drum in conflict; a cymbal at the strongest moment.
  // A band: bass drum and snare on the march; a soft snare on two and four in friendship; one muffled stroke a bar in failure; a roll that grows through the last bar of a hope; a roll into the last chord and a cymbal on it.
  if(E.drums==='jazz'){const R=51,Hh=44,soft=still||type==='intro'||type==='friendship';drums.prog[b]=soft?40:32;
   drums.bars[b]=type==='pause'&&second||type==='leaf'||thin?[hit(0,8)]:ferm?[{...hit(R,8,.7),ferm}]:type==='hope'&&early?[hit(0,2),hit(Hh,2,.6),hit(0,2),hit(Hh,2,.6)]:soft?[hit(R,2,.7),hit([R,Hh],2,.7),hit(R,2,.7),hit([R,Hh],2,.7)]
    :type==='conflict'?[hit([R,36],2),hit([R,Hh,37],1),hit(R,1,.6),hit([R,36],2),hit([R,Hh,37],1),hit(R,1,.6)]:[hit(d===peak&&!j?[R,49]:driven?[R,36]:R,2),hit([R,Hh],1),hit(R,1,.6),hit(R,2),hit([R,Hh],1),hit(second?[R,37]:R,1,.6)];}
  else if(E.drums==='song'){const K=36,S=38,Hh=42,Op=46,soft=still||type==='intro'||type==='friendship';drums.prog[b]=0;
   drums.bars[b]=type==='pause'&&second||type==='leaf'||thin||type==='intro'?[hit(0,8)]:ferm?[{...hit([K,49],8),ferm}]:type==='coda'?[hit(K,4,.6),hit(0,4)]:type==='sadness'?[hit(0,8)]:soft?Array.from({length:4},(_,q)=>hit(q%2?[Hh,S]:Hh,2,q%2?.4:.5))
    :type==='hope'&&early?Array.from({length:8},()=>hit(Hh,1,.45)):type==='conflict'?Array.from({length:8},(_,q)=>hit(q===0||q===3||q===6?[K,Hh]:q===2||q===5?[S,Hh]:Hh,1,q%2?.6:.9))
    :Array.from({length:8},(_,q)=>hit(q===0?(d===peak&&!j?[K,49]:[K,Hh]):q===4?[S,Hh]:q===5&&driven?[K,Hh]:q===7&&second?[Op]:(q===2&&driven?[K,Hh]:Hh),1,q%2?.55:.85));}
  else if(E.drums){const S=38,B=36;drums.prog[b]=48;
   drums.bars[b]=ferm?[{...hit([B,57],8),ferm}]:type==='coda'?Array.from({length:8},(_,q)=>hit(S,1,.45+.07*q)):['sadness','pause','intro','leaf','branch'].includes(type)||thin?[hit(0,8)]:type==='failure'?[hit(B,2,.6),hit(0,6)]:type==='friendship'?[hit(0,2),hit(S,2,.4),hit(0,2),hit(S,2,.4)]
    :type==='hope'?(J>CELL&&j===J-1?Array.from({length:8},(_,q)=>hit(S,1,.3+.07*q)):[hit(B,2,.5),hit(0,2),hit(B,2,.4),hit(0,2)]):type==='success'?[hit(d===peak&&!j?[S,B,57]:[S,B],2),hit(S,1),hit(S,1,.7),hit([S,B],2),hit(S,1),hit(S,1,.7)]
    :type==='conflict'?Array.from({length:8},(_,q)=>hit(q%4?S:[S,B],1,q%2?.6:.9)):[hit(B,2,.7),hit(S,2,.5),hit(B,2,.7),hit(S,2,.5)];}
  // An orchestra also doubles the tune an octave higher where the story is at its strongest.
  if(dbl&&big&&type!=='leaf'){const T=vparts[info.get(n.id).voice],ms=T.bars[b].flatMap(e=>e.ps?e.ps.map(x=>midi(x.p,x.acc,key)+12*(T.shift[b]+1)):[]);
   if(ms.length&&Math.max(...ms)<=96){dbl.bars[b]=T.bars[b].map(e=>({ps:e.ps&&[e.ps[0]],len:e.len,group:e.group,begin:e.begin,vel:e.vel,...(e.st?{st:true}:{})}));dbl.shift[b]=T.shift[b]+1;dbl.prog[b]=T.prog[b]===E.double.program?48:E.double.program;}}}
 // ---- The countermelody. As a rule (line): on each half bar it takes a chord tone a third, a sixth or a tenth under the tune, by preference moving the other way and never in parallel fifths or octaves with it;
 // where the tune holds a long note it moves on in quarters, by step toward its next note. In friendship it is a duet: it sings the tune's own rhythm a third or a sixth below. In sadness it is silent and the tune is alone;
 // in hope it comes in halfway, and in failure it stops halfway. It enters with the second moment, rests in a pause, at a turning point and under a Voice leaf, and holds through the close.
 {const voiceOf=b=>vparts[info.get(lead.get(where[b]).id).voice],tuneAt=(b,pos)=>{let t=0;for(const e of voiceOf(b).bars[b]){if(pos<t+e.len)return e;t+=e.len;}return null;},goal=[],pcOf=x=>(midi(x.p,x.acc||0,key)%12+12)%12,rubs=(a,b)=>[1,11].includes((a-b+12)%12),
   // Every voice's notes of a quarter or longer that sound between two positions of a bar: the counterline keeps a semitone clear of all of them.
   tuneIn=(b,from,to)=>{const out=[];for(const P of vparts){let t=0;for(const e of P.bars[b]){if(e.ps&&e.len>=2&&t<to&&t+e.len>from)out.push(pcOf(e.ps[0]));t+=e.len;}}return out;};let was=null,under=null;
  for(let b=INTRO;b<coda;b++){const d=where[b];goal[b]=null;if(d<0){under=null;continue;}const n=lead.get(d),how=MANNER[n.type]?.ctr||'line',j=b-start[d],J=span[d];
   if(d<(measures>2?1:0)||how==='none'||n.type==='leaf'||!harm[b][0]||J>CELL&&(how==='late'&&j<J/2||how==='early'&&j>=J/2)){under=null;continue;}
   if(how==='duet'){let pos=0;col.bars[b]=voiceOf(b).bars[b].map(e=>{const from=pos;pos+=e.len;if(!e.ps)return Z(e.len);const mel=e.ps[0].p,c=chordDef(chordAt(harm[b],from),key),tones=chordTones(chordAt(harm[b],from),key),above=tuneIn(b,from,from+e.len),ok=p=>p>=floor&&!above.some(t=>rubs(t,pcOf({p,acc:c.alter?.[mod7(p)]||0})));
     const p=[mel-2,mel-5].sort((x,y)=>tones.includes(mod7(y))-tones.includes(mod7(x))).find(ok);return p===undefined?Z(e.len):{ps:[{p,acc:c.alter?.[mod7(p)]||0}],len:e.len};});under=null;continue;}
   goal[b]=[0,4].map(pos=>{const e=tuneAt(b,pos),mel=e?.ps?e.ps[0].p:was;if(mel===null||mel===undefined)return null;const name=chordAt(harm[b],pos),c=chordDef(name,key),tones=chordTones(name,key),above=tuneIn(b,pos,pos+4);let best=null,cost=1e9;
    for(let p=Math.max(floor,mel-9);p<=mel-2;p++){if(!tones.includes(mod7(p)))continue;const gap=mod7(mel-p),mine=pcOf({p,acc:c.alter?.[mod7(p)]||0});let k=(gap===2||gap===5?0:gap===4?1.5:gap===0?2.5:3)+Math.abs(p-cCtr)*.25+(above.some(t=>rubs(t,mine))?6:0);
     if(under!==null){k+=Math.abs(p-under.p)*.5;const dm=Math.sign(mel-under.mel),dc=Math.sign(p-under.p);if(dm&&dc===dm)k+=.8;if(dm&&(gap===4||gap===0)&&mod7(under.mel-under.p)===gap)k+=5;}if(k<cost){cost=k;best=p;}}
    if(best===null)return null;was=mel;under={p:best,mel};return {p:best,acc:c.alter?.[mod7(best)]||0,mel,pos,held:!!e?.ps&&e.len>=4,alter:c.alter||{}};});}
  for(let b=INTRO;b<coda;b++){const g=goal[b];if(!g||g.every(x=>!x))continue;const ev=[];g.forEach((x,h)=>{if(!x){ev.push({ps:null,len:4});return;}const next=h?goal[b+1]?.[0]:g[1],note={ps:[{p:x.p,acc:x.acc}],len:4};
    // It moves on in quarters where it can: a passing step when its next note lies a third away, and under a held note of the tune a step toward the next note or a neighbour and back. Never onto a semitone from the tune.
    const far=next?next.p-x.p:0,q=Math.abs(far)===2||x.held&&far?x.p+Math.sign(far):x.held&&next?x.p+1:null;
    if(q!==null&&q!==next.p){const acc=x.alter[mod7(q)]||0,clash=tuneIn(b,x.pos+2,x.pos+4).some(t=>rubs(t,pcOf({p:q,acc})));if(!clash){ev.push({ps:note.ps,len:2},{ps:[{p:q,acc}],len:2});return;}}
    ev.push(note);});col.bars[b]=ev;}
  // Through the close it holds a tone of each chord, ending on the third of the home chord.
  if(measures>1)for(let b=coda;b<bars;b++){const deg=(name,dg)=>{const c=chordDef(name,key),cls=mod7(c.root+dg);return {p:nearCls(cls,cCtr),acc:c.alter?.[cls]||0};};col.bars[b]=b===bars-1?[{ps:[deg(harm[b][0],2)],len:8,ferm:true}]:harm[b].map(name=>({ps:[deg(name,2)],len:8/harm[b].length}));}}
 // Two bars share the same thematic outline, with three different attacks.
 // A forceful beginning answers in rhythmic blocks, a quiet one unfolds over
 // broken harmony, and a dance enters on pickups. Keep the backing in the setup.
 const firstNode=lead.get(0),gesture=s.composition.gesture,
  brass=g=>[56,57,58,60].includes(g),
  opening=firstNode.type==='growth'&&(s.ensemble==='band'&&s.tempo>=94||gesture==='marching'&&s.tempo>=90)||['conflict','success'].includes(firstNode.type)||firstNode.intensity===3&&!['sadness','failure','pause'].includes(firstNode.type)||drama.sections[0].tension>=.72?'attack':
    ['sadness','failure','pause','hope'].includes(firstNode.type)?'unfold':
    (swing||s.ensemble==='song')&&s.tempo>=90?'pulse':
    ['falling','hesitant','rocking'].includes(gesture)?'unfold':
    swing||['song','folk','band'].includes(s.ensemble)||gesture==='marching'?'pulse':'unfold';
 out.opening=opening;
 if(drama.active)drama.sections[0].texture=opening==='attack'?'accented ensemble':opening==='pulse'?'interlocking pulse':'layered arpeggio';
 // Orchestration is a sequence of entrances and withdrawals. Reserve the full ensemble for the dramatic high point; let moving figures, held harmony and answering lines take turns occupying the middle register.
 if(drama.active)for(let b=0;b<bars;b++){const d=where[b],section=d>=0?drama.sections[d]:null,j=d>=0?b-start[d]:0,J=d>=0?span[d]:0,active=new Set(['bass']),isPeak=d===peak&&(j===Math.floor(J/2)||j===Math.floor(J/2)+1),harmonic=E.pad?'pad':'harp',leadPart=d>=0?vparts[info.get(lead.get(d).id).voice]:vparts[0],attacks=leadPart.bars[b].filter(e=>e.ps).length;
  if(swing&&opening==='pulse'&&(b<INTRO||section?.role==='setup'))active.add('drums');
  if(b<INTRO){active.add('harp');if(opening==='attack'||b||brass(leadPart.prog[b]))active.add('pad');}else if(b>=coda){active.add(harmonic);if(b===coda)active.add('colour');}else if(d<0){active.add('harp');if(b%2)active.add('colour');}
  else if(SHORT.includes(lead.get(d).type)&&!(lead.get(d).type==='branch'&&section.role==='turn')){active.add(harmonic);}
  else if(section.role==='setup'){active.add('harp');if(j||opening==='attack')active.add('pad');}
  else if(section.role==='desire'){active.add('harp');if(j>=J/2&&j%2&&attacks<=4)active.add('colour');if(E.drums&&j>=J/2)active.add('drums');}
  else if(section.role==='pressure'){active.add('harp');active.add('drums');if(j%4===0)active.add('pad');if(j%4===3&&attacks<=4)active.add('colour');}
  else if(section.role==='turn'){active.add('harp');if(isPeak){for(const kind of ['pad','tutti','double','timp','drums'])active.add(kind);}else if(j>=J/2)active.add('colour');}
  else if(section.role==='consequence'){active.add(harmonic);if(j%2&&attacks<=3)active.add('colour');}
  else {active.add(j%2?'harp':harmonic);if(j===J-2&&attacks<=4)active.add('colour');}
  if(isPeak)for(const kind of ['harp','pad','tutti','double','timp','drums'])active.add(kind);if(s.ensemble==='piano')active.delete('colour');if(attacks>4)active.delete('colour');
  for(const P of below)if(!active.has(P.kind))P.bars[b]=[Z(8)];
  // A counterline gets the space occupied by the pad, rather than fighting it. Tension comes from rhythm and harmony, not piling every part on top of the tune.
  if(sounds(col.bars[b])&&!isPeak)pad.bars[b]=[Z(8)];
  // Small ensembles have individual players. A cellist carrying the melody cannot also play an independent bass or counterline; the other instruments carry the harmony until that player is free.
  if(s.ensemble==='quartet'||s.ensemble==='trio'){const solo=s.ensemble==='quartet'?[41,42]:[42],busy=new Set(vparts.filter(P=>sounds(P.bars[b])).map(P=>P.prog[b]).filter(p=>solo.includes(p)));for(const P of [bass,col,harp])if(sounds(P.bars[b])&&solo.includes(P.prog[b])){if(busy.has(P.prog[b]))P.bars[b]=[Z(8)];else busy.add(P.prog[b]);}}
  const melodic=leadPart.bars[b].flatMap(e=>e.ps?e.ps.map(x=>midi(x.p,x.acc,key)+12*leadPart.shift[b]):[]),ceiling=melodic.length?Math.min(...melodic)-3:90;
  for(const P of [pad,harp]){const pitches=P.bars[b].flatMap(e=>e.ps?e.ps.map(x=>midi(x.p,x.acc,key)):[]);if(pitches.length&&Math.max(...pitches)>ceiling&&Math.min(...pitches)-12>=43)P.shift[b]=-1;}
  if(d>=0){
   // Thin out just before the arrival. In a solo score a change in
   // register and note weight supplies the contrast of an ensemble entry.
   const breath=d===peak&&J>=4&&j===Math.floor(J/2)-1;
   if(breath){
    for(const P of below)P.dyn[b]*=.69;
    if(drums)drums.bars[b]=[Z(8)];
   }
   const gain=isPeak?1.12:breath?.85:section.role==='setup'?.82:section.role==='consequence'?.88:1;
   for(const P of vparts)P.dyn[b]*=gain;
  }
 }
 // Let the hands exchange motion: a rolling lower line under a sustained tune,
 // a spare open interval when the top voice is already moving in sixteenths.
 if(drama.active&&['piano','duo','trio','orchestra','chamber','silk'].includes(s.ensemble)){
  for(let b=INTRO;b<coda;b++){
   const m=where[b];if(m<0||!sounds(harp.bars[b]))continue;
   const n=lead.get(m),j=b-start[m],sec=drama.sections[m];
   const wave=s.ensemble==='piano'&&s.tempo<=96&&span[m]>=8&&j>0&&j<span[m]-1&&
    (sec.role==='turn'||sec.role==='pressure'||m===peak);
   if(SHORT.includes(n.type)||!wave&&['sadness','failure','friendship'].includes(n.type))continue;
   const P=vparts[info.get(n.id).voice],tune=P.bars[b].filter(e=>e.ps);
   if(!tune.length)continue;
   const busy=tune.length>=10;
   if(!wave&&!busy&&(tune.length>5||s.tempo>110||sec.role==='setup'||j===span[m]-1))continue;
   const floor=Math.min(...tune.map(e=>midi(e.ps[0].p,e.ps[0].acc,key)+12*P.shift[b]));
   // The singing line leaves room for a swell of sixteenth-note triplets
   // below it. Move the apex of the arpeggio from bar to bar.
   const cascade=wave&&!busy&&tune.length<=6&&j>=span[m]*.25&&j<=span[m]*.75;
   const figure=[],[low,high]=compass(harp.prog[b]),limit=Math.min(high,Math.max(56,floor-2));
   for(let q=0;q<4;q++){
    const name=chordAt(harm[b],q*2),alt=alterOf(name,key),tones=chordTones(name,key),candidates=[];
    for(let p=-15;p<=10;p++){
     const acc=alt[mod7(p)]||0,ms=midi(p,acc,key)+12*harp.shift[b];
     if(tones.includes(mod7(p))&&ms>=Math.max(40,low)&&ms<=limit)candidates.push({p,acc});
    }
    if(candidates.length<3)break;
    const count=cascade?6:busy?1:3,curve=cascade?[0,1,2,3,2,1,2,3,4,3,4,5,6,5,4,3,4,3,2,1,2,3,2,1]:busy?[0,2,1,2]:[0,1,2,1,2,3,4,3,2,3,2,1];
    for(let h=0;h<count;h++){
     const fold=candidates.length-1,degree=(curve[q*count+h]+(cascade&&j%2&&q===1?1:0))%(2*fold),x=candidates[fold-Math.abs(fold-degree)];
     figure.push({ps:[x],len:2*q+2*(h+1)/count-figure.reduce((a,e)=>a+e.len,0),group:busy?0:3,begin:!busy&&h%3===0,vel:cascade?.54+.28*Math.sin(Math.PI*(q*6+h)/24):busy?.72:.63+.20*Math.sin(Math.PI*(q*3+h)/12)});
    }
   }
   if(figure.length===(cascade?24:busy?4:12))harp.bars[b]=figure;
  }
 }
 // Register-fit every new note, including cello and second violin. The first
 // voice keeps its theme. A bright brass lead is framed by two quieter parts.
 function bed(P,b,pattern,center,weight){
  const prog=P.prog[b],[lo,hi]=compass(prog),shift=P.shift[b]*12;
  let pos=0;
  P.bars[b]=pattern.map(([length,degree,velocity=1])=>{
   const name=chordAt(harm[b],pos);pos+=length;
   if(degree===null)return Z(length);
   const tones=chordTones(name,key),a=alterOf(name,key),tone=tones[degree%tones.length],acc=a[tone]||0;
   const target=center+12*Math.floor(degree/tones.length);
   const p=[-21,-14,-7,0,7,14,21].map(o=>tone+o)
    .filter(p=>{const v=midi(p,acc,key)+shift;return v>=lo&&v<=hi;})
    .sort((x,y)=>Math.abs(midi(x,acc,key)+shift-target)-Math.abs(midi(y,acc,key)+shift-target))[0];
   return p===undefined?Z(length):{ps:[{p,acc}],len:length,vel:velocity,accent:velocity>1.1};
  });
  P.dyn[b]=weight;
 }
 for(let b=0;b<INTRO;b++){
  const loud=opening==='attack',dance=opening==='pulse',main=vparts[0];
  main.dyn[b]=loud?(b?.81:.94):dance?.70:.48+.12*b;
  main.mark[b]=!b?(loud?'!f!':dance?'!mf!':'!p!'):'';
  if(loud){const first=main.bars[b].find(x=>x.ps);if(first)first.accent=true;}
  if(drama.active){
   // The opening attack has the same duration on each return.
   const line=main.bars[b];
   if(dance)for(const e of line)if(e.ps&&e.len===1)e.st=true;
  }
  // The cello cannot also play the bass when it has the tune. In that case
  // the continuously moving second violin or piano carries the harmony.
  if(main.prog[b]===42&&bass.prog[b]===42)bass.bars[b]=[Z(8)];
  else bed(bass,b,loud?[[3,0,1.2],[1,null],[2,2],[2,0]]:dance?[[3,0],[1,null],[3,2],[1,null]]:[[8,0]],42,loud?.86:dance?.58:.36+.09*b);
  const degree=chordTones(harm[b][0],key).length;
  // Give an active opening more space. Under a slower call, introduce
  // the broken chords that will return in the verse.
  const density=main.bars[b].filter(e=>e.ps).length;
  const rhythm=density>=5?[2,2,4]:density<=2?[1,1,1,1,1,1,2]:b?[2,1,1,2,2]:[1,1,2,1,1,2];
  const roll=rhythm.map((len,j)=>[len,j===0?0:j===2?degree:fig[j],.76+.2*Math.sin(Math.PI*j/rhythm.length)]);
  bed(harp,b,loud?[[2,1,1.2],[1,null],[1,2],[2,1,1.12],[2,2]]:dance?[[1,null],[2,1],[1,2],[1,null],[2,1],[1,2]]:roll,55,loud?.83:dance?.62:.46+.08*b);
  // Set up the swing feel immediately, with a moving bass, brushed ride
  // and two piano answers in the spaces left by the lead.
  if(dance&&swing){
   bed(bass,b,[[2,0],[2,1],[2,2],[2,1]],43,.72);
   const comp=openingChords[b];
   const stab=len=>({ps:comp,len,st:true});
   harp.bars[b]=b?[Z(2),stab(2),Z(1),stab(2),Z(1)]:[stab(2),Z(1),stab(2),Z(3)];
   harp.dyn[b]=.72;
  }
  if(loud&&['piano','duo','trio','jazz'].includes(s.ensemble)){
   const low=bass.bars[b][0]?.ps?.[0];
   if(low&&bass.prog[b]===0&&midi(low.p-7,low.acc,key)+bass.shift[b]*12>=36)
    bass.bars[b][0].ps.unshift({...low,p:low.p-7});
  }
  if(E.pad)pad.dyn[b]=loud?.75:.28+.12*b;
  if(drums&&loud){drums.bars[b]=[hit([36,49],2,.72),Z(2),hit(38,1,.62),Z(3)];drums.dyn[b]=.65;}
 }
 for(let b=0;b<bars;b++){
  const bright=vparts.filter(P=>brass(P.prog[b])&&sounds(P.bars[b]));
  // Ease from an accented opening into the first statement and keep
  // soft secondary voices audible under a louder answering instrument.
  if(drama.active&&opening==='attack'&&b===1)vparts[0].dyn[b]=.71;
  for(const P of bright)P.dyn[b]*=P.prog[b]===56?.76:.84;
  if(!bright.length)continue;
  for(const P of [bass,harp,pad])P.dyn[b]=Math.max(.54,P.dyn[b]);
  if(!sounds(bass.bars[b]))bed(bass,b,[[4,0],[4,0]],41,.5);
  if(!sounds(harp.bars[b])&&!sounds(pad.bars[b]))bed(harp,b,[[4,1],[4,2]],56,.54);
  if(b<INTRO+2&&E.pad)pad.dyn[b]=Math.max(.48,pad.dyn[b]);
 }
 // A close, syncopated rhythm section under the electric lead. The
 // quieter cadence bars below interrupt it even in the fastest arrangement.
 if(E.drums==='song'&&['anime','dance','city','samba'].includes(feel)){
  for(let b=INTRO;b<coda;b++){
   const m=where[b];if(m<0||!styled(m)||SHORT.includes(lead.get(m).type))continue;
   const phase=b-start[m],four=feel==='dance',backbeat=feel==='anime';
   const kick=four?[0,2,4,6]:backbeat?[0,3,4,7]:feel==='city'?[0,3,5]:[0,3,4,6];
   drums.bars[b]=Array.from({length:8},(_,i)=>hit([
    ...(kick.includes(i)?[36]:[]),...(i===2||i===6?[38]:[]),
    i===7&&phase%2?46:i===0&&phase===0?49:42
   ],1,i%2?.53:.87));
   drums.dyn[b]=phase===0?.48:.63;
   if(sounds(bass.bars[b]))bed(bass,b,backbeat?[[2,0],[1,2],[1,0],[2,0],[1,2],[1,1]]:
    [[3,0],[1,2],[1,0],[2,2],[1,null]],43,.72);
  }
 }
 // A rest in the tune needs air underneath it. Shorten the bass and leave
 // the next downbeat clear, except where a moving inner part is the point.
 for(const b of [...breathing,...arrivals,...figures]){
  const change=harm[b].length>1,thin=breathing.has(b),landing=arrivals.has(b);
  if(thin||landing){
   for(const part of below)if(![bass,harp].includes(part))part.bars[b]=[Z(8)];
   if(sounds(bass.bars[b]))bed(bass,b,change?[[4,0],[2,0],[2,null]]:[[landing?6:4,0],[landing?2:4,null]],43,landing?.72:.52);
   if(sounds(harp.bars[b]))bed(harp,b,change?[[4,1],[2,1],[2,null]]:thin?[[2,null],[2,1],[4,null]]:[[4,1],[4,null]],55,thin?.42:.53);
  }else if(['shrine','silk','folk'].includes(feel)){
   if(sounds(harp.bars[b]))bed(harp,b,[[3,0],[1,2],[2,1],[2,null]],57,.48);
   if(sounds(bass.bars[b]))bed(bass,b,[[4,0],[4,change?0:2]],43,.43);
  }else if(sounds(harp.bars[b])&&feel!=='swing'){
   bed(harp,b,feel==='bossa'||feel==='samba'?[[1,1],[2,null],[1,2],[2,1],[1,null],[1,2]]:
    [[1,null],[2,1],[1,2],[1,null],[2,2],[1,1]],56,.6);
  }
 }
 // Let a second player step forward for a phrase, then give the tune
 // its space back. A longer climax recalls the reply with a new contour.
 for(let d=0;d<measures;d++){
  const n=lead.get(d),sec=drama.sections[d],J=span[d],middle=Math.floor(J/2);
  const strong=n.intensity===3||drama.active&&sec.tension>=.72;
  if(!strong||['pause','leaf'].includes(n.type)||n.type==='branch'&&sec.role!=='turn')continue;
  const soft=['sadness','failure'].includes(n.type);
  if(!drama.active&&(soft||n.type==='friendship'))continue;
  const i=notes.get(n.id),main=vparts[i.voice],call=contourOf(i.notes);
  const phrases=[middle];
  if(J>=12&&!soft)phrases.push(middle+4);
  for(const offset of phrases){
   let previous=null;
   for(let j=offset;j<Math.min(offset+(soft?1:2),J);j++){
    const b=start[d]+j,answer=(j-offset+(offset!==middle?1:0))%2===1;
    if(breathing.has(b)||arrivals.has(b)||!harm[b][0]||j===J-1&&J>2)continue;
    if(s.ensemble==='piano'){
     pianoAccent(key,harm[b],main,b,!answer,[harp,bass]);
     continue;
    }
    // A structural fork can hold a background tone on the very player
    // who should answer the tune. Give that player a moving line instead.
    const forks=new Set();
    if(s.ensemble==='duo'||s.ensemble==='trio')for(const node of at.get(d)){
     const part=notes.get(node.id);
     if(node.type==='branch'&&!part.edited&&part.voice!==i.voice)forks.add(vparts[part.voice]);
    }
    const players=vparts.filter(p=>!forks.has(p));
    const busy=new Set(players.filter(P=>sounds(P.bars[b])).map(P=>P.prog[b]));
    const program=[E.counter,...E.leads].map(x=>x.program).find(g=>!busy.has(g)&&(s.ensemble==='duo'||g!==0&&g!==E.bass.program));
    if(program===undefined)continue;
    const reply=melodicReply(key,harm[b],players,main,b,program,call.length?call:themeCall,previous,answer,
     swing||['song','band'].includes(s.ensemble),soft,plan?.subject);
    if(!reply)continue;
    for(const p of forks)if(p.prog[b]===program)p.bars[b]=[Z(8)];
    previous=reply.last;
    col.prog[b]=program;col.bars[b]=reply.events;
    col.dyn[b]=main.dyn[b]*(soft?1.12:1.44);
    // Share the foreground with the tune. Pull back sustained chords
    // and leave the replying player's hands free in a small ensemble.
    pad.dyn[b]*=.58;harp.dyn[b]*=.72;
    if(harp.prog[b]===program||s.ensemble==='quartet'&&program===40)harp.bars[b]=[Z(8)];
   }
  }
 }
 // Orchestrate the two ideas as a pair. Preserve the active player's
 // existing job and never displace a written cascade or solo entrance.
 if(plan){
  const pulse=plan.subject.map((e,i)=>[e.len,e.p===null?null:[0,2,1,2,0,1][i],i?.82:1.06]);
  for(let b=INTRO;b<coda;b++){
   const d=where[b],n=lead.get(d);
   if(!n||SHORT.includes(n.type)||!harm[b][0])continue;
   const leadPart=vparts[notes.get(n.id).voice],section=drama.sections[d],j=b-start[d];
   if(d===peak&&Math.abs(j-span[d]/2)<=1)continue;
   const episode=developed.get(b);
   if(episode){
    const lift=episode.kind==='diminution'||episode.kind==='inversion';
    const fade=episode.kind==='augmentation'||episode.kind==='reunion';
    const attacks=leadPart.bars[b].filter(e=>e.ps);
    for(const [i,e] of attacks.entries()){
     const t=i/Math.max(1,attacks.length-1);
     e.vel=(e.vel||1)*(fade?1.03-.25*t:lift?.86+.23*t:.95+.13*Math.sin(Math.PI*t));
    }
    if(episode.kind==='statement'||fade){
     for(const p of [pad,harp,col])p.dyn[b]*=.78;
     if(drums)drums.dyn[b]*=.64;
    }
   }
   if(breathing.has(b)||arrivals.has(b)||figures.has(b)||!sounds(harp.bars[b])||
      harp.bars[b].some(e=>e.group)||style==='comp'||style==='offbeat')continue;
   if(plan.form==='ostinato'&&['desire','pressure'].includes(section.role)&&j<span[d]-1){
    // The accompaniment keeps the rhythm of B under a changing melody.
    bed(harp,b,pulse,54,.51+.15*section.tension);
   }else if(plan.form==='dialogue'&&refrain.has(b)&&!sounds(col.bars[b])){
    // Alternate the lead and the supporting player on successive beats.
    bed(harp,b,refrain.has(b+1)?[[2,null],[2,1],[2,null],[2,2]]:
     [[2,2],[2,null],[2,1],[2,null]],56,.56);
   }else if(plan.form==='continuous'&&episode&&episode.kind==='augmentation'){
    bed(harp,b,[[4,1],[4,2]],55,.52);
   }
  }
  for(const [i,entry] of out.returns.entries()){
   const {bar,voice,section}=entry,part=vparts[voice],tension=drama.sections[section].tension;
   const strength=plan.form==='arch'?Math.sin(Math.PI*(i+1)/(out.returns.length+1)):tension;
   part.dyn[bar]*=.86+.23*strength;
   part.dyn[bar+1]*=plan.form==='dialogue'?1.06:.84+.15*strength;
  }
 }
 // Let the identifying rhythm project, especially on its quieter returns.
 for(const b of refrain){
  for(const p of [harp,pad,col])p.dyn[b]*=.78;
  if(drums)drums.dyn[b]*=.88;
 }
 // In solo arrangements and short, quiet sketches, where the left
 // hand already spells the chord it can let the independent bass rest.
 if(s.ensemble==='piano'&&(s.solo||measures<=2&&[...lead.values()].every(n=>n.intensity!==3))){
  for(let b=0;b<bars;b++){
   col.bars[b]=[Z(8)];
   if(!sounds(harp.bars[b]))continue;
   bass.bars[b]=[Z(8)];
   const pitch=x=>midi(x.p,x.acc,key);
   for(const e of harp.bars[b])if(e.ps?.length>1){
    const sorted=e.ps.slice().sort((x,y)=>pitch(x)-pitch(y));
    e.ps=sorted.filter(x=>pitch(x)-pitch(sorted[0])<=12).slice(0,5);
   }
   const range=p=>p.bars[b].flatMap(e=>(e.ps||[]).map(x=>pitch(x)+12*p.shift[b]));
   const ceiling=Math.min(...vparts.flatMap(range))-2;
   for(const e of harp.bars[b])if(e.ps){
    const high=Math.max(...e.ps.map(pitch))+12*harp.shift[b];
    const octaves=Math.max(0,Math.ceil((high-ceiling)/12));
    if(octaves)e.ps=e.ps.map(x=>({...x,p:x.p-7*octaves})).filter(x=>pitch(x)+12*harp.shift[b]>=21);
    if(!e.ps.length)e.ps=null;
   }
  }
 }
 // In a duet the pianist's right hand can play the tune, answer it, or
 // play the moving figure. The other hand is reserved for the bass.
 if(s.ensemble==='duo')for(let b=0;b<bars;b++){
  const solo=lead.get(where[b]),first=vparts[notes.get(solo?.id)?.voice??0];
  const active=new Map();
  for(const p of [first,...vparts.filter(p=>p!==first),col,harp]){
   if(!sounds(p.bars[b]))continue;
   if(active.has(p.prog[b]))p.bars[b]=[Z(8)];
   else active.set(p.prog[b],p);
  }
  const right=active.get(0);
  if(!right||!sounds(bass.bars[b]))continue;
  const pitches=p=>p.bars[b].flatMap(e=>(e.ps||[]).map(x=>midi(x.p,x.acc,key)+12*p.shift[b]));
  const low=pitches(bass);
  let gap=Math.min(...pitches(right))-Math.max(...low);
  // Separate held bass notes from broken chords that use the same key.
  if(gap<=0&&right===harp){right.shift[b]++;gap+=12;}
  if(gap<=0){
   const drop=1+Math.floor(-gap/12);
   if(Math.min(...low)-12*drop>=21)bass.shift[b]-=drop;
   else bass.bars[b]=[Z(8)];
  }
 }
 // Strings hold a chord across the bar line when it does not change.
 {let before=null;for(let b=0;b<bars;b++)for(const e of pad.bars[b]){if(before&&before.hold&&e.hold&&same(before.ps,e.ps)&&before.prog===pad.prog[b])before.tie=true;e.prog=pad.prog[b];before=e.ps?e:null;}}
 const parts=[...vparts,...[dbl,col,tutti,pad,harp,timp,bass,drums].filter(Boolean)],fallback={voice:73,colour:71,pad:48,harp:46,bass:43,double:73,tutti:60,timp:47,drums:0};
 for(const P of parts){let last=-1;for(let b=0;b<bars;b++){if(P.prog[b]<0)P.prog[b]=last;else last=P.prog[b];}last=fallback[P.kind];for(let b=bars-1;b>=0;b--){if(P.prog[b]<0)P.prog[b]=last;else last=P.prog[b];}
  // A cue under the staff wherever the instrument changes.
  let cue='',mark='';for(let b=0;b<bars;b++){if(P.mark[b]&&P.mark[b]!==mark)P.pre[b]+=mark=P.mark[b];if(!sounds(P.bars[b]))continue;const text=P.kind==='drums'?'':(CUE[P.prog[b]]||'');if(text&&text!==cue&&text!==P.snm)P.pre[b]+=`"_${text}"`;cue=text;}}
 if(s.ensemble==='piano'){
  // An octave bass sometimes climbs onto a key held by the melody.
  // Voice those attacks down, keeping the same harmony and rhythm.
  for(let b=0;b<bars;b++){
   const top=vparts.find(p=>sounds(p.bars[b]));
   if(!top)continue;
   let t=0;
   for(const e of bass.bars[b]){
    let u=0,ceiling=Infinity;
    for(const a of top.bars[b]){
     if(u<t+e.len-1e-6&&u+a.len>t+1e-6)for(const x of a.ps||[])
      ceiling=Math.min(ceiling,midi(x.p,x.acc,key)+12*top.shift[b]);
     u+=a.len;
    }
    if(e.ps){
     const low=Math.min(...e.ps.map(x=>midi(x.p,x.acc,key)+12*bass.shift[b]));
     if(low<ceiling)e.ps=e.ps.filter(x=>midi(x.p,x.acc,key)+12*bass.shift[b]<ceiling);
     else if(low>=33)e.ps=e.ps.map(x=>({...x,p:x.p-7}));
    }
    t+=e.len;
   }
  }
  out.hands=pianoHands(parts,bars,key,s.solo);
 }
 // The wind controller samples on integer eighths. Keep this hardware view
 // separate from the fractional durations in the engraved parts and MIDI.
 for(const P of vparts)P.bars.forEach((bar,b)=>{
  let pos=0;
  const grid=x=>Math.ceil(performed(out,x)-1e-7);
  for(const e of bar){
   const t=grid(pos),len=grid(pos+e.len)-t;
   if(e.ps&&len)for(const x of e.ps)out.sounding.push({t:b*8+t,len,midi:midi(x.p,x.acc,key)});
   pos+=e.len;
  }
 });
 // ---- Time. The piece breathes: each moment has its own pace against the tempo you set, more so the stronger the moment. Sadness is slower, conflict presses on, hope gathers speed, failure slows as it goes,
 // a pause holds its silence. A slower moment is reached by slowing into it, a faster one by easing into it, and every phrase takes a little time at its end. The swell is how loud a moment begins and ends.
 const pace=new Array(bars*4),swell=[],marks=new Array(bars).fill('');let said='';
 for(let b=0;b<bars;b++){
  const d=where[b],W=MANNER[kindAt(b)]||MANNER.growth,j=d>=0?b-start[d]:0,J=d>=0?span[d]:1;
  for(let q=0;q<4;q++)swell.push(W.shape[0]+(W.shape[1]-W.shape[0])*(j+q/4)/J);
  if(b===coda)marks[b]=said=W.mark;
  else if(d>=0&&!j&&W.mark){if(W.mark!==said&&(said||W.mark!=='a tempo'))marks[b]=W.mark;said=W.mark;}
 }
 // Tempo waypoints are placed on the story, rather than on every bar line.
 // Cosine interpolation comes to rest at both ends of each glide.
 const knots=opening==='attack'?[[0,1.09],[5,1.05]]:opening==='pulse'?[[0,1],[5,1]]:[[0,.82],[5,.94]],add=(beat,value)=>knots.push([beat,value]);
 for(let m=0;m<measures;m++){
  const n=lead.get(m),a=start[m]*4,L=span[m]*4,sec=drama.sections[m],
   weight=drama.active?sec.tension:(n.intensity||2)/3,
   groove=swing||['band','song','folk'].includes(s.ensemble),
   height=(m===peak?.08:.025)*weight,
   curve={
    sadness:[.84,.77,.85,.67],failure:[.98,.94,.81,.68],pause:[.82,.72,.61,.58],
    conflict:[1.09,1.13,1.19,1.04],hope:[.88,.96,1.12,1.03],
    friendship:[.97,1,1,.92],success:[1.07,1.12,1.12,.98],
    growth:[.97,1,1.06,.97],branch:[.96,.91,.89,.82],leaf:[.92,.9,.88,.8]
   }[n.type]||[1,1,1,.96],
   steady=groove&&!['failure','pause','sadness','hope'].includes(n.type),
   [entry,body,top,end]=curve;
  const prior=knots.at(-1)[1],bridge=Math.abs(entry-prior)>.16;
  // Shape the entrance of the theme like the first spoken clause. Ease
  // into a broad opening, or let a pickup carry into the next downbeat.
  const phrasing=design.music?.composition?.phrasing;
  const approach=m||!phrasing?1:phrasing==='broad'?.94:phrasing==='pickup'?1.045:1.022;
  add(a,m&&continues(m-1)?prior*.76+entry*.24:(bridge?(entry+prior)/2:entry)*approach);
  add(a+Math.round(L*.28),steady?top:body);
  if(L>=32&&!steady&&m!==peak){add(a+L/2-2,body*.92);add(a+L/2,body);}
  // Short sections used to place the crest and release on the same
  // beat. Give the release room and let a long climax broaden at the top.
  if(m===peak&&L>=16&&!steady){
   add(a+L/2-2,top+height);
   add(a+L/2,top*.93);
  }
  add(a+Math.min(L-4,Math.round(L*.66)),steady?top:top+height);
  const next=m+1<measures?lead.get(m+1).type:'reprise';
  const rising=n.type!=='pause'&&['conflict','success'].includes(next);
  add(a+L-3,continues(m)?body*.38+top*.62:steady?top-.02:rising?Math.max(end,.93):end);
  for(let j=0;j<L;j++){
   const f=j/(L-1),arch=Math.sin(Math.PI*f),intimate=['sadness','failure','pause'].includes(n.type);
   swell[a+j]*=intimate?.92-.17*f:(.87+(.15+weight*.14)*arch+(m===peak?.08*arch:0));
  }
 }
 if(reprise>=0){add(reprise*4,.89);add(reprise*4+5,.99);}
 add(coda*4,.9);add(coda*4+3,.75);add(coda*4+4,.71);add(bars*4-1,.55);
 let segment=0;
 for(let j=0;j<pace.length;j++){
  while(segment+2<knots.length&&knots[segment+1][0]<j)segment++;
  const [a,x]=knots[segment],[z,y]=knots[segment+1];
  pace[j]=x+(y-x)*(.5-.5*Math.cos(Math.PI*(j-a)/(z-a)));
 }
 // Time is smoothed in log tempo: the same proportional change feels similar
 // at 60 and 120. Look ahead across phrase boundaries so a fast passage can
 // start gathering speed during the preceding release. Preserve steady plateaus.
 const pulse=swing||['band','song','folk'].includes(s.ensemble);
 // A single arc over the whole thought, crossing section boundaries.
 // Let the final beats lengthen and soften, keeping a dance pulse steadier.
 for(const period of periods){
  const length=4*period.bars,depth=pulse?.018:.052;
  for(let j=0;j<length;j++){
   const beat=4*period.start+j,t=j/(length-1);
   const rise=Math.sin(Math.PI*t**1.32)**2;
   const release=.5+.5*Math.cos(Math.PI*Math.min(1,(length-1-j)/5));
   pace[beat]*=1+depth*(.34*rise-release);
   swell[beat]*=1+.07*rise-.11*release;
  }
 }
 const target=pace.map(x=>Math.log(Math.max(40,Math.min(184,s.tempo*x))));
 const blur=(v,r)=>v.map((_,i)=>{
  let sum=0,w=0;
  for(let j=-r;j<=r;j++){const k=r+1-Math.abs(j);w+=k;sum+=k*v[Math.max(0,Math.min(v.length-1,i+j))];}
  return sum/w;
 });
 const path=blur(target,2),cap=Math.log(pulse?1.026:1.036);
 const backward=path.slice();
 for(let i=1;i<path.length;i++)path[i]=Math.max(path[i-1]-cap,Math.min(path[i-1]+cap,path[i]));
 for(let i=path.length-2;i>=0;i--)backward[i]=Math.max(backward[i+1]-cap,Math.min(backward[i+1]+cap,backward[i]));
 for(let i=0;i<path.length;i++)path[i]=.34*path[i]+.66*backward[i];
 // Silence is a real caesura. Keep its slow floor, then rebuild momentum
 // through the following bar instead of accelerating during the held rest.
 for(let i=0;i<path.length;i++){
  if(kindAt(Math.floor(i/4))==='pause')path[i]=Math.min(path[i],Math.log(Math.max(40,.70*s.tempo)));
  if(i)path[i]=Math.min(path[i],path[i-1]+cap);
 }
 for(let i=path.length-2;i>=0;i--)path[i]=Math.min(path[i],path[i+1]+cap);
 const smooth=blur(path,1),bpm=smooth.map(x=>Math.round(Math.exp(x))),clock=[0],subTempo=[],subClock=[0];
 // Four tempo events per beat. Integrate those same intervals for the UI,
 // seeking, video and WAV export so the performance doesn't drift from the score.
 for(let i=0;i<smooth.length;i++){
  for(let k=0;k<4;k++){
   const x=i+(k-1.5)/4,j=Math.floor(x),u=x-j;
   const t=Math.exp((1-u)*smooth[Math.max(0,j)]+u*smooth[Math.min(smooth.length-1,j+1)]);
   const us=Math.round(6e7/t);subTempo.push(6e7/us);subClock.push(subClock.at(-1)+us/4e6);
  }
  clock.push(subClock.at(-1));
 }
 out.subTempo=subTempo;out.subClock=subClock;
 return Object.assign(out,{dramaturgy:{...drama,centralIdea:design.analysis?.centralIdea||'',development:s.composition.development,gesture:s.composition.gesture},sections:drama.sections,reprise,chords:Array.from({length:measures},(_,m)=>harm[barOf(m)][0]),harm,parts,bars,total:bars*8,coda,starts:start,spans:span,where,bpm,swell,marks,clock,tempi:Array.from({length:bars},(_,b)=>Math.round(240/(clock[b*4+4]-clock[b*4]))),codaTempo:bpm[coda*4]});}
// Where the music is: the eighth-note at a time (the pace changes from beat to beat), the moment (block depth) an eighth belongs to, and how long bars take.
// Invert the same sixteenth-note tempo grid used by MIDI, including
// fractional positions reached by clicking on a swung note or a tuplet.
function secondsAt(s,eighth){
 const c=s.subClock||s.clock,x=Math.min(c.length-1,Math.max(0,eighth*(s.subClock?2:.5))),j=Math.floor(x);
 return c[j]+(x-j)*((c[j+1]??c[j])-c[j]);
}
function eighthAt(s,ms){
 const c=s.subClock||s.clock,t=ms/1000,n=c?c.length-1:0,unit=s.subClock?.5:2;
 if(!n)return ms/(30000/s.tempo);
 if(t>=c[n])return unit*n+(t-c[n])*(s.subTempo?.at(-1)??s.bpm.at(-1))/30;
 let lo=0,hi=n;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(c[mid]<=t)lo=mid;else hi=mid;}
 return unit*(lo+(t-c[lo])/(c[lo+1]-c[lo]));
}
function depthAt(s,eighth){const b=Math.floor(eighth/8);return s.where?.[b]??-1;}
function seconds(s,from=0,to=s.bars-1){return s.clock.length>1?s.clock[(to+1)*4]-s.clock[from*4]:0;}
function midi(p,acc,key){const K=KEYS[key];return K.midi+12*Math.floor(p/7)+(K.minor?MIN:MAJ)[mod7(p)]+acc;}
function hz(p,acc,key){return 440*2**((midi(p,acc,key)-69)/12);}
function spell(p,acc,key){const K=KEYS[key],i=K.letter+p,L=LET[mod7(i)],oct=Math.floor(K.midi/12)-1+Math.floor(i/7),alter=(K.sig[L]||0)+acc;return {L,oct,alter};}
function label(p,acc,key){if(p===null)return 'rest';const {L,oct,alter}=spell(p,acc,key);return L+(['𝄫','♭','','♯','𝄪'][alter+2])+oct;}
const NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],SHAPES=[[[0,4,7],''],[[0,3,7],'m'],[[0,3,6],'dim'],[[0,4,8],'aug'],[[0,4,7,10],'7'],[[0,4,7,11],'maj7'],[[0,3,7,10],'m7'],[[0,3,6,10],'m7b5'],[[0,4,7,9],'6'],[[0,3,7,9],'m6'],[[0,2,7],'sus2'],[[0,5,7],'sus4'],[[0,7],' (open fifth)']];
function chordOf(midis){const pcs=[...new Set(midis.map(m=>(Math.round(m)%12+12)%12))];if(!pcs.length)return '—';if(pcs.length===1)return NAMES[pcs[0]]+' (unison)';for(const root of pcs){const rel=new Set(pcs.map(p=>(p-root+12)%12));for(const [ints,q]of SHAPES)if(ints.length===rel.size&&ints.every(i=>rel.has(i)))return NAMES[root]+q;}return pcs.map(p=>NAMES[p]).join(' · ');}
// Chord symbol from the chord's real pitches, in ABC-safe spelling (Bb, F#).
function chordName(name,key){const c=chordDef(name,key);if(!c)return '';const tones=[0,2,4,...(c.seventh?[6]:[])].map(i=>{const p=c.root+i;return midi(p,c.alter?.[mod7(p)]||0,key);}),pcs=tones.map(m=>m%12),root=pcs[0],base=spellRoot(c.root,c.alter?.[mod7(c.root)]||0,key);
 const on=c.bass?'/'+spellRoot(c.root+c.bass,c.alter?.[mod7(c.root+c.bass)]||0,key):'';
 for(const [ints,q]of SHAPES){const rel=new Set(pcs.map(p=>(p-root+12)%12));if(ints.length===rel.size&&ints.every(i=>rel.has(i)))return base+q.trim()+on;}return base+on;}
function spellRoot(p,acc,key){const {L,alter}=spell(p,acc,key);return L+(alter>0?'#':alter<0?'b':'');}
function abcNote(n,key,seen,withLen=true){if(n.p===null)return 'z'+(withLen&&n.len!==1?n.len:'');const {L,oct,alter}=spell(n.p,n.acc,key),K=KEYS[key],id=L+oct,current=seen.has(id)?seen.get(id):K.sig[L]||0;let prefix='';if(alter!==current){prefix={'-2':'__','-1':'_',0:'=',1:'^',2:'^^'}[alter];seen.set(id,alter);}return prefix+(oct>=5?L.toLowerCase()+"'".repeat(oct-5):L+','.repeat(4-oct))+(withLen&&n.len!==1?n.len:'');}
const clean=t=>String(t).replace(/["\\%\n\r|\[\]!{}]/g,' ').trim();
const DYN={1:'!p!',2:'!mf!',3:'!f!'};
// ---- The sheet ----
// Where each drum is written on a percussion staff: bass drum low, snare in the middle, hi-hat pedal below, cymbals on top.
const PERC={35:'F',36:'F',37:'c',38:'c',40:'c',42:'g',46:'g',44:'D',49:'a',51:'f',57:'a'};
// One event as ABC. Five and seven eighths cannot be written as one note, so they are written as two tied ones.
function eventAbc(e,key,seen,shift=0){let t=e.ferm?'!fermata!':'';if(e.grace)t+=`{${abcNote({p:e.grace.p+7*shift,acc:e.grace.acc,len:1},key,new Map(),false)}}`;
 if(e.begin)t+='('+e.group+':'+(e.group===3?2:4)+':'+e.group;
 if(e.accent)t+='!accent!';
 if(e.roll&&e.ps?.length>1)t+='!arpeggio!';
 if(e.st)t+='.';
 const lens=e.group?[e.group===5||e.len<.5?.5:1]:e.len===5?[4,1]:e.len===7?[6,1]:[e.len],L=n=>n===1?'':Number.isInteger(n)?n:Math.round(n*2)+'/2';if(!e.ps)return t+lens.map(n=>'z'+L(n)).join('');
 const ns=e.ps.map(x=>x.m?PERC[x.m]||'c':abcNote({p:x.p+7*shift,acc:x.acc,len:1},key,seen,false)),body=ns.length>1?'['+ns.join('')+']':ns[0];return t+lens.map(n=>body+L(n)).join('-')+(e.tie?'-':'');}
// One bar: eighths are beamed in half bars; marks (chord symbols) go on the event at or after their position.
function barAbc(events,key,pre='',shift=0,marks=[]){const seen=new Map(),left=[...marks];let pos=0,out='';events.forEach((e,i)=>{let m='';while(left.length&&left[0][0]<=pos)m+=left.shift()[1];out+=(i&&(pos%4===0||e.begin||pos%2===0&&e.len<1)?' ':'')+(i?'':pre)+m+eventAbc(e,key,seen,shift);pos+=e.len;});return out;}
function head(design,s){return [`X:1`,`T:${clean(design.title||'My tree')}`,`M:4/4`,`L:1/8`,`Q:1/4=${s.tempo}`];}
// The sheet: one staff per branch with its life events and the chords written above (the lead sheet), and, in the full score,
// every ensemble part that plays under them.
// Each hand gets one rhythm at a time, with at most an octave under
// the fingers. The same allocation drives the grand staves and MIDI.
function pianoHands(parts,bars,key,solo){
 const hands=[],lastHand=new Map();
 function keyboard(){
  const num=hands.length/2+1;
  for(const right of [true,false]){
   const side=right?'R':'L',label='Piano '+(['','I','II','III','IV'][num]||num);
   hands.push({id:'P'+num+side,kind:right?'voice':'bass',clef:right?'treble':'bass',
    name:label+' '+side+'.H.',snm:num+' '+side+'.H.',keyboard:num,
    bars:Array.from({length:bars},()=>[{ps:null,len:8}]),shift:Array(bars).fill(0),
    prog:Array(bars).fill(0),pre:Array(bars).fill(''),dyn:Array(bars).fill(1),role:[]});
  }
 }
 keyboard();
 for(let b=0;b<bars;b++){
  const used=new Set(),placed=[];
  const pitch=x=>midi(x.p,x.acc,key);
  function place(p,line,preferred){
   const notes=[];
   let t=0;
   for(const e of line){
    for(const x of e.ps||[])notes.push({m:pitch(x)+12*p.shift[b],start:t,end:t+e.len});
    t+=e.len;
   }
   if(!notes.length)return true;
   // The closing voice leaves and the melody all last exactly one
   // measure. They can sound as a single right-hand chord if it fits.
   if(solo&&b===bars-1&&p.kind==='voice'&&placed[0]&&line.length===1&&hands[0].bars[b].length===1){
    // Move a sustained harmony by an octave if it would otherwise
    // require a third hand. Keep the melody and the bass in place.
    const shift=[0,1,-1,2,-2].find(o=>{
     const ms=placed[0].map(n=>n.m).concat(notes.map(n=>n.m+12*o));
     return ms.length<=5&&new Set(ms).size===ms.length&&Math.max(...ms)-Math.min(...ms)<=12;
    });
    if(shift!==undefined){
     p.shift[b]+=shift;
     for(const n of notes)n.m+=12*shift;
     const right=hands[0],event=right.bars[b][0],steps=7*(p.shift[b]-right.shift[b]);
     right.bars[b]=[{...event,ps:[...event.ps,...line[0].ps.map(x=>({...x,p:x.p+steps}))]}];
     placed[0].push(...notes);return true;
    }
   }
   // Don't give the other hand a key which is already held, or cross
   // the hands to accommodate an independent melody.
   const fits=h=>!used.has(h)&&!placed[h^1]?.some(a=>notes.some(n=>
    n.start<a.end-1e-6&&n.end>a.start+1e-6&&(h%2?n.m>=a.m:n.m<=a.m)));
   const prior=lastHand.get(p),held=b>0&&p.bars[b-1].at(-1)?.tie&&prior!==undefined;
   let h;
   if(held){
    const delta=p.shift[b-1]-p.shift[b];
    for(const n of notes)n.m+=12*delta;
    if(fits(prior)){h=prior;p.shift[b]=p.shift[b-1];}
    else{
     for(const n of notes)n.m-=12*delta;
     delete p.bars[b-1].at(-1).tie;
    }
   }
   if(h===undefined)h=preferred.find(k=>k<hands.length&&fits(k));
   if(h===undefined&&hands.length===4&&p.kind==='voice'&&notes.every(n=>n.m>=48)){
    for(const n of notes)n.m-=12;
    h=[3,1].find(fits);
    if(h===undefined)for(const n of notes)n.m+=12;
    else p.shift[b]--;
   }
   if(h===undefined){
    // A polyphonic tree may already fill all four hands with story
    // voices. Let optional backing rest before adding another player.
    if(hands.length>=4&&p.kind!=='voice')return false;
    for(let k=4;k<hands.length;k++)if(fits(k)){h=k;break;}
   }
   if(h===undefined){
    keyboard();h=hands.length-2+preferred[0]%2;
   }
   const hand=hands[h];
   hand.bars[b]=line;hand.shift[b]=p.shift[b];hand.role[b]=p.kind;
   hand.dyn[b]=p.dyn[b];hand.pre[b]=p.pre[b];
   used.add(h);placed[h]=notes;lastHand.set(p,h);return true;
  }
  for(const kind of ['voice','bass','harp','colour'])for(const p of parts){
   if(p.kind!==kind||!sounds(p.bars[b]))continue;
   // Pass the high point of a fast arpeggio to the free right hand.
   // Keep complete beats together so triplets stay intact on the page.
   const bar=p.bars[b];
   if(kind==='harp'&&bar.length>=12&&bar.length%4===0&&hands.length===4&&!used.has(2)&&!used.has(3)){
    const beats=Array.from({length:4},(_,i)=>bar.slice(i*bar.length/4,(i+1)*bar.length/4));
    if(beats.every(beat=>Math.abs(beat.reduce((sum,e)=>sum+e.len,0)-2)<1e-6&&beat.every(e=>e.ps?.length===1))){
     const top=beats.map(beat=>Math.max(...beat.map(e=>pitch(e.ps[0])+12*p.shift[b])));
     const pass=top.map(m=>m>=Math.max(55,Math.max(...top)-3));
     if(pass.some(Boolean)&&!pass.every(Boolean)){
      for(const right of [false,true]){
       const line=beats.flatMap((beat,i)=>pass[i]===right?beat:[{ps:null,len:2}]);
       place(p,line,[right?2:3]);
      }
      continue;
     }
    }
   }
   const lower=[],upper=[];
   for(const e of p.bars[b]){
    const xs=(e.ps||[]).slice().sort((a,b)=>pitch(a)-pitch(b));
    const cut=xs.findIndex((x,i)=>i>=5||pitch(x)-pitch(xs[0])>12);
    lower.push(cut<0?e:{...e,ps:xs.slice(0,cut)});
    upper.push(cut<0?{ps:null,len:e.len,group:e.group,begin:e.begin}:{...e,ps:xs.slice(cut)});
   }
   const high=kind==='voice'||kind==='colour';
   const order=high?[0,2,3,...(hands.length>=4?[1]:[])]:kind==='bass'?[1,3]:[3,1,2];
   if(!place(p,lower,order))p.bars[b]=[{ps:null,len:8}];
   else if(sounds(upper)&&!place(p,upper,[2,0,3,1]))p.bars[b]=lower;
  }
 }
 return hands;
}
function scoreStaves(s){
 if(s.hands)return s.hands;
 if(s.ensemble==='duo'){
  // These two players exchange roles. Keep each on the same staff even
  // when the tune moves from one branch of the story to another.
  const bass=s.parts.find(p=>p.kind==='bass');
  function staff(program,id,name,snm){
   const parts=s.parts.filter(p=>p!==bass);
   const source=Array.from({length:s.bars},(_,b)=>parts.find(p=>p.prog[b]===program&&sounds(p.bars[b])));
   return {id,name,snm,kind:'voice',clef:'treble',
    bars:source.map((p,b)=>p?.bars[b]||[{ps:null,len:8}]),
    pre:source.map((p,b)=>p?.pre[b].replace(/"_.*?"/g,'')||''),
    shift:source.map((p,b)=>p?.shift[b]||0)};
  }
  return [staff(40,'Vln','Violin','Vln.'),staff(0,'PR','Piano','R.H.'),bass];
 }
 const ensemble=ENSEMBLES[s.ensemble],parts=[];
 for(const p of s.parts){
  const programs=[...new Set(p.prog.filter((g,b)=>sounds(p.bars[b])))];
  if(!programs.length)continue;
  // String articulations share a desk. A change of soloist gets its own
  // staff, including an instrument that enters for just one sustained note.
  const splitBand=p.kind==='pad'&&s.ensemble==='band';
  const splitReply=p.kind==='colour'&&programs.some(g=>g!==ensemble.counter.program);
  if(p.kind!=='voice'&&!splitBand&&!splitReply){
   const clef=p.kind==='colour'?(programs[0]===42?'bass':programs[0]===41?'alto':'treble'):p.clef;
   parts.push({...p,clef});continue;
  }
  for(const [k,g] of programs.entries()){
   const instrument=[...ensemble.leads,ensemble.leaf,ensemble.counter].find(l=>l?.program===g);
   const name=splitBand?(g===57?'Trombones':'Clarinets'):instrument?.name||CUE[g]||p.name,clef=[42,43,57,58].includes(g)?'bass':g===41?'alto':'treble';
   parts.push({...p,id:k?'Solo'+p.id+'x'+k:p.id,name,clef,snm:CUE[g]||name,
    bars:p.bars.map((bar,b)=>p.prog[b]===g?bar:[{ps:null,len:8}]),
    pre:p.pre.map((text,b)=>p.prog[b]===g?text.replace(/"_.*?"/g,''):'')});
  }
 }
 // Keep independent players with the same instrument identifiable.
 const groups=new Map();
 for(const p of parts){if(!groups.has(p.name))groups.set(p.name,[]);groups.get(p.name).push(p);}
 for(const group of groups.values())if(group.length>1)group.forEach((p,i)=>{p.name+=' '+(i+1);p.snm+=' '+(i+1);});
 return parts;
}
function abc(design,s=score(design),full=true){if(!s.measures)return head(design,s).concat(`K:${s.key}`,'z8|]').join('\n');
 const parts=full?scoreStaves(s):s.parts.filter(p=>p.kind==='voice'),first=parts[0],ens=parts.filter(p=>p.kind!=='voice').map(p=>p.id);let shown='';
 const symbols=b=>s.harm[b].map((name,k,a)=>{const text=name?chordName(name,s.key):'';if(!text||text===shown)return null;shown=text;return [k*8/a.length,`"${text}"`];}).filter(Boolean);
 // The pace is written into the first staff bar by bar, so that the notes light up in time (the app's sheet hides those numbers and shows only the words: rit., agitato, a tempo), with a word where a moment changes it.
 const pace=b=>(b&&s.tempi[b]!==s.tempi[b-1]||!b&&s.tempi[0]!==s.tempo?`[Q:1/4=${s.tempi[b]}]`:'')+(s.marks[b]?`"^${s.marks[b]}"`:''),rows=parts.map(p=>p.bars.map((bar,b)=>barAbc(bar,s.key,(p===first?pace(b):'')+p.pre[b],p.shift[b],!full&&p===first?symbols(b):[])));
 let layout=parts.filter(p=>p.kind==='voice').map(p=>p.id).join(' ')+(ens.length?' ['+ens.join(' ')+']':'');
 if(full&&s.ensemble==='duo')layout='Vln { PR Bs }';
 if(full&&s.hands)layout=parts.filter((_,i)=>i%2===0).map((p,i)=>'{ '+p.id+' '+parts[2*i+1].id+' }').join(' ');
 const body=[];for(let m=0;m<s.bars;m+=4)parts.forEach((p,i)=>body.push(`[V:${p.id}] `+(p.kind==='drums'&&!m?'[K:C clef=perc]':'')/* drums have no key */+rows[i].slice(m,m+4).join(' | ')+(m+4>=s.bars?' |]':' |')));
 return head(design,s).concat('%%barnumbers 4',`%%score ${layout}`,parts.map(p=>`V:${p.id} clef=${p.clef} name="${p.name}" snm="${p.snm}"`),`K:${s.key}`,body).flat().join('\n');}
// The same music for abcjs's own synth, which is used when the sampled ensemble cannot load: an instrument cannot change inside
// an abcjs voice, so each (part, instrument) pair is its own track, written at sounding pitch.
function playAbc(design,s=score(design)){if(!s.measures)return abc(design,s);const tracks=[];
 for(const p of s.hands||s.parts)if(p.kind!=='drums')for(const g of new Set(p.prog.filter((_,b)=>sounds(p.bars[b]))))tracks.push({p,g});
 // abcjs only honours %%MIDI program after K:, so each track is written as one block: voice, instrument, all its bars.
 return head(design,s).concat(`K:${s.key}`,...tracks.flatMap(({p,g},i)=>[`V:${i+1}`,`%%MIDI program ${g}`,p.bars.map((bar,b)=>(s.tempi[b]!==(b?s.tempi[b-1]:s.tempo)?`[Q:1/4=${s.tempi[b]}]`:'')+(p.prog[b]===g&&sounds(bar)?barAbc(bar,s.key,'',p.shift[b]):'z8')).join(' | ')+' |]'])).join('\n');}
// ---- What is played: a standard MIDI file of the whole arrangement (or of bars from..to), with dynamics, phrasing and a little human unevenness ----
// The tune comes first. Measured on rendered audio, part by part, the accompaniment together was as loud as the tune or louder (up to 4 dB over it in conflict and success): UNDER sets every part beneath the tune
// so that the tune stands about 8 dB clear of everything else put together, and a voice that only accompanies stays well under the one that leads.
const UNDER={voice:1,drums:.86},BELOW=.74;
const MIX={voice:{gain:.98,reverb:50,legato:.97,loose:6},colour:{gain:.6,reverb:62,legato:.95,loose:5},pad:{gain:.5,reverb:72,legato:1,loose:2},harp:{gain:.62,reverb:58,legato:1,loose:8},bass:{gain:.66,reverb:24,legato:.92,loose:3},
 double:{gain:.5,reverb:62,legato:.97,loose:6},tutti:{gain:.42,reverb:72,legato:1,loose:2},timp:{gain:.62,reverb:60,legato:1,loose:3},drums:{gain:.6,reverb:36,legato:1,loose:3}};
// The sampled instruments are not equally loud at the same touch (measured: a recorder is 6 dB above a violin, a piano 4 dB below). Each is played harder or softer by this much, so that the balance is the arrangement's and not the sound bank's.
const TRIM={73:.79,75:.84,56:.70,60:.83,4:1.1,15:1,27:1.05,77:.8,106:1,107:1,110:.8,0:1.26,11:1.26,21:1.12,22:1.12,26:1.12,45:1.4,47:1.3,57:.73,58:.82,65:.87,66:.87,68:.9,69:1.26,73:.92,74:.71};
function midiFile(s,o={}){const from=Math.max(0,o.from??0),to=Math.min(s.bars-1,o.to??s.bars-1),PPQ=480,E=PPQ/2,r=rng('play:'+s.key+s.tempo+s.bars),bytes=[];
 const vlq=n=>{const v=[n&127];while(n>>=7)v.unshift(n&127|128);return v;},u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],put=a=>{for(const x of a)bytes.push(x);};
 const track=evs=>{evs.sort((a,b)=>a.t-b.t||a.o-b.o);const d=[];let t=0;for(const e of evs){const at=Math.max(t,Math.round(e.t));for(const x of vlq(at-t))d.push(x);for(const x of e.d)d.push(x);t=at;}d.push(0,255,47,0);put([77,84,114,107]);put(u32(d.length));put(d);};
 const tempo=(t,bpm)=>{const us=Math.round(6e7/bpm);return {t,o:0,d:[255,81,3,us>>>16&255,us>>>8&255,us&255]};},voicesFirst=s.hands||s.parts.filter(p=>p.kind!=='voice').concat(s.parts.filter(p=>p.kind==='voice')),CH=[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15],balance=ENSEMBLES[s.ensemble]?.mix||{};let free=0;
  // The score cursor and MIDI share the same tempo-dependent swing.
 const T=q=>performed(s,q)*E,cut=Math.round((o.skip||0)*E);
 // Re-attack notes still sounding at the seek point. Restore current program,
 // expression and tempo at tick zero, without replaying any earlier attacks.
 const emit=events=>{
  if(!cut)return track(events);
  const kept=[],state=new Map();
  for(const e of events){
   if(e.t>=cut){kept.push({...e,t:e.t-cut});continue;}
   if(e.off&&e.off.t>cut+4)kept.push({...e,t:0});
   if((e.d[0]&240)===144||(e.d[0]&240)===128)continue;
   const id=e.d[0]+':'+((e.d[0]&240)===192?'program':e.d[1]);
   if(!state.has(id)||state.get(id).t<=e.t)state.set(id,e);
  }
  track([...Array.from(state.values(),e=>({...e,t:0})),...kept]);
 };
 put([77,84,104,100]);put(u32(6));put([0,1,0,voicesFirst.length+1,PPQ>>8,PPQ&255]);
 // The pace, in sixteenth-note increments, and how loud each moment swells or fades (as expression, so that a held chord swells too).
 const conductor=[{t:0,o:0,d:[255,88,4,4,2,24,8]}],swell=[];for(let i=from*4,was=0,loud=0;i<(to+1)*4;i++){for(let k=0;k<4;k++){const speed=s.subTempo?.[4*i+k]??s.bpm[i];if(speed!==was)conductor.push(tempo((i-from*4+k/4)*PPQ,was=speed));}const x=Math.max(1,Math.min(127,Math.round(108*s.swell[i])));if(x!==loud)swell.push([(i-from*4)*PPQ,loud=x]);}emit(conductor);
 voicesFirst.forEach(p=>{/* drums have a channel of their own (10, counting from 1) */const c=p.kind==='drums'?9:CH[free++%CH.length],mix={...MIX[p.kind],...balance[p.kind]},v=p.kind==='voice'?Number(p.id)-1:0,pan=p.keyboard?(s.hands.length===2?64:p.keyboard===1?51:77):p.kind==='voice'?64+[0,-22,22,-36,36][v%5]:{colour:86,pad:60,harp:38,bass:72,double:52,tutti:44,timp:84,drums:64}[p.kind];
  const evs=[...(p.keyboard?[{t:0,o:0,d:[255,3,p.name.length,...Array.from(p.name,x=>x.charCodeAt(0))]}]:[]),{t:0,o:0,d:[176|c,7,104]},{t:0,o:0,d:[176|c,10,pan]},{t:0,o:0,d:[176|c,91,mix.reverb]},{t:0,o:0,d:[176|c,93,p.kind==='pad'?28:8]},...swell.map(([t,x])=>({t,o:1,d:[176|c,11,x]}))],flat=[];
  for(let b=from;b<=to;b++){let pos=0;for(const e of p.bars[b]){if(e.ps)flat.push({...e,b,pos,q:(b-from)*8+pos,t:T((b-from)*8+pos)});pos+=e.len;}}
  let prog=-1;const ringing=new Map();
  for(let i=0;i<flat.length;i++){const e=flat[i];if(e.dead)continue;let j=i;while(flat[j].tie&&flat[j+1]&&flat[j+1].q===e.q+e.len&&same(flat[j+1].ps,e.ps)){j++;e.len+=flat[j].len;flat[j].dead=true;if(flat[j].ferm)e.ferm=true;}
   if(p.prog[e.b]!==prog){prog=p.prog[e.b];evs.push({t:e.t,o:1,d:[192|c,prog]});}
   const section=s.where[e.b],phase=section>=0?(e.b-s.starts[section]+e.pos/8)/s.spans[section]:.5,shape=p.kind==='voice'?.93+.12*Math.sin(Math.PI*phase):1,beat=e.pos%4===0?1.04:e.pos%2===0?1:.94;
   const role=p.role?.[e.b]||p.kind,gain=balance[role]?.gain??MIX[role].gain;
   const raw=127*gain*(UNDER[role]??BELOW)*p.dyn[e.b]*shape*beat*(e.accent?1.12:1)*(e.vel||1)*(p.kind==='drums'?1:TRIM[prog]||1)+(r()-.5)*6;
   // Very high velocities select the piano's hard attack sample. Keep
   // headroom for the accents and lift the quiet end of the accompaniment.
   const level=s.dramaturgy?.active&&p.kind!=='drums'?
    raw>78?78+36*Math.tanh((raw-78)/42):raw+.11*raw*(1-raw/78):raw;
   const brightFlute=prog===73&&p.kind==='voice'&&e.ps.some(x=>midi(x.p,x.acc,s.key)+12*p.shift[e.b]>=79);
   const vel=Math.max(1,Math.min(127,Math.round(level*(brightFlute?.86:1))));
   let start=e.t+(e.t?(r()-.5)*2*mix.loose:0),dur=Math.max(40,(T(e.q+(e.ring||e.len))-e.t)*(e.st?.45:p.kind==='voice'&&[56,57,60,65,66,68,69,71,73,74,75,77].includes(prog)&&!e.tie?.91:mix.legato)*(e.ferm?1.35:1)-6);
   const on=(m,t,d,vv)=>{m=Math.max(0,Math.min(127,m+12*p.shift[e.b]));const old=ringing.get(m);if(old&&old.t>t-2)old.t=Math.max(0,t-2);const off={t:t+d,o:0,d:[128|c,m,0]};ringing.set(m,off);const startNote={t,o:2,d:[144|c,m,vv],off};evs.push(startNote,off);};
   if(e.grace){on(midi(e.grace.p,e.grace.acc,s.key),start,56,Math.round(vel*.8));start+=60;dur=Math.max(40,dur-60);}
   e.ps.forEach((x,k)=>on(x.m??midi(x.p,x.acc,s.key),start+(e.roll?k*26:0),dur,vel));}
  emit(evs);});
 return new Uint8Array(bytes);}
// The note each Voice leaf wants to sustain, before its pipe is tuned to it.
function leafNotes(design){
 // Tune the physical pipes to the underlying theme. The prose phrasing
 // varies the performance, without retuning a pipe when its rhythm changes.
 const music=design.music;
 if(music?.composition?.phrasing){
  const {phrasing,...composition}=music.composition;
  design={...design,music:{...music,composition}};
 }
 const s=score(design,new Map(),true),out=new Map();for(const n of design.nodes){const i=s.notes.get(n.id);if(n.type!=='leaf'||!i)continue;const last=[...i.notes].reverse().find(x=>x.p!==null);if(last)out.set(n.id,{p:last.p,acc:last.acc,edited:i.edited,key:s.key,hz:hz(last.p,last.acc,s.key)});}return out;}
function measureAbc(notes,key,chord,program=-1){const seen=new Map();return `X:1\nM:4/4\nL:1/8\n${program>=0?`%%MIDI program ${program}\n`:''}K:${key}\n`+(chord?`"${chordName(chord,key)}"`:'')+notes.map(n=>abcNote(n,key,seen)).join(' ')+' |]';}
const chordRoot=(name,key)=>{const c=chordDef(name,key),p=mod7(c.root+(c.bass||0));return (midi(p,c.alter?.[p]||0,key)%12+12)%12;};
return {rng,performed,validLead,leadName,instrumentation,performanceNote,cultureOf,compositionOf,storyTheme,dramaticPlan,WEIGH,chordRoot,chordNotes,chordSteps:chordTones,chordOf,KEYS,keyName,ENSEMBLES,RANGE,MANNER,KIND,fitEnsemble,fitPhrase,FAMILY,LEADS,leadOf,namedLead,NAMED,MOTIFS,THEMES,TEMPLATES,settings,validNotes,validTheme,fit,score,abc,playAbc,midiFile,eighthAt,depthAt,seconds,secondsAt,leafNotes,measureAbc,label,midi,hz,chordName,lastPitch,develop};
});
