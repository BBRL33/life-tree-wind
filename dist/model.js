/* Shared geometry for the editor, sound estimates, and component export. Units: mm. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./music.js'):root.TreeMusic,typeof module==='object'&&module.exports?require('./narrative.js'):root.TreeNarrative);if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeModel=api;})(typeof self!=='undefined'?self:this,function(Music,Narrative){
'use strict';
const TYPES={
 growth:{bark:'#6e5a43',label:'Growth',icon:'↑',color:'#557862',description:'A steady stretch. Choose where it leads.'},
 success:{bark:'#5e4b33',label:'Success',icon:'↗',color:'#a17c36',description:'A step forward, on your own terms.'},
 failure:{bark:'#7d746a',label:'Failure',icon:'↶',color:'#a36550',description:'A reversal can become the start of another route.'},
 conflict:{bark:'#584239',label:'Conflict',icon:'ϟ',color:'#8a6882',description:'Different directions pulling on the same path.'},
 sadness:{bark:'#857a6c',label:'Sadness',icon:'⌁',color:'#627f95',description:'A path that bends downward still belongs to the tree.'},
 friendship:{bark:'#66523b',label:'Friendship',icon:'⑂',color:'#5e8f83',description:'One shared path makes room for two.'},
 branch:{bark:'#5f4c37',label:'Turning point',icon:'⑃',color:'#8a7440',description:'A path divides: a new part of your life begins.'},
 hope:{bark:'#6f6a45',label:'Hope',icon:'⤴',color:'#819556',description:'A return toward an opening.'},
 pause:{bark:'#7a6a55',label:'Pause / block',icon:'⊣',color:'#8b8073',description:'A closed end. You can replace it when you are ready.'},
 leaf:{bark:'#5f6a3f',label:'Voice leaf',icon:'♧',color:'#527c64',description:'An experimental wind window at the end of a path.'}
};
const BLOOMS=['none','leaves','flowers','fruit'];
// ---- Where the tree stands, in what season and under what sky ----
// The story's reader chooses them (fits is what the reader is told), or you do; anything left open is fitted to the tree and to the mood of its story (fitScene).
const PLACES={
 west:{name:'Wild West',about:'A frontier settlement or open range below sandstone buttes.',fits:'the American frontier, cowboys, desert outlaws and the old West'},
 waste:{name:'Acid waste',about:'A corroded treatment plant drains into luminous channels.',fits:'acid lakes, toxic waste, contaminated rivers'},
 apocalypse:{name:'Apocalyptic city',about:'Vegetation breaks through the remains of a deserted city.',fits:'a city after a disaster, abandoned skyscrapers'},
 liminal:{name:'Liminal spaces',about:'Familiar places stretch on without anyone in sight.',fits:'a lonely highway, endless suburbia or the backrooms'},
 city:{name:'City neighbourhood',about:'A planted tree square enclosed by streets, pavements and connected city blocks.',fits:'an urban story: apartments, downtown streets, a subway, city work or nightlife'},
 town:{name:'Railway town',about:'Low-rise shops and homes along a main street and railway, with platforms and a station shelter.',fits:'a small town or village beside a railway, a local station, a journey through the countryside'},
 meadow:{name:'Meadow',about:'Open grass under a wide sky.',fits:'home ground: a childhood, a family, a village, a school, ordinary days'},
 lake:{name:'Lakeside',about:'Still water that holds the tree\'s reflection.',fits:'memory and reflection, grief, a love, a quiet inward story'},
 cave:{name:'Cave',about:'Underground chambers with shafts of light and rock formations.',fits:'a cave, an underground refuge, finding light after isolation'},
 orbit:{name:'Alien world',about:'A ringed planet hangs above a field of suspended, prismatic crystals.',fits:'first contact, strange planets, a home beyond Earth'},
 rooftop:{name:'Skyscraper roof',about:'A planted terrace high above a city of lit windows.',fits:'a rooftop, a sky garden, a private refuge over a busy city'},
 aurora:{name:'Aurora glacier',about:'Ribbons of polar light above a fractured ice field.',fits:'northern lights, polar expeditions, a long winter watch'},
 forest:{name:'Forest clearing',about:'A clearing among younger and older trees.',fits:'steady growth, family, community, woodland and jungle'},
 river:{name:'River bend',about:'A winding channel between grassy banks.',fits:'following a river, learning to row, a journey through change'},
 cliff:{name:'Cliffside',about:'A narrow shelf of rock above a wooded valley.',fits:'early adversity, a precipice, surviving a fall'},
 hill:{name:'Windswept hill',about:'An exposed ridge between weathered outcrops.',fits:'headwinds, endurance and persistence on open ground'},
 waterfall:{name:'Waterfall',about:'A cascade drops from a wooded ridge into a stream.',fits:'a waterfall, release after prolonged struggle, a sudden breakthrough'},
 mountain:{name:'Mountains',about:'High ground with ranges behind.',fits:'a climb, an ambition, endurance, solitude, a hard-won height'},
 desert:{name:'Desert',about:'Dunes and bare ground to the horizon.',fits:'exile, thirst, emptiness, a long trial far from help, survival'},
 shore:{name:'Seashore',about:'Sand, and the sea out to the horizon.',fits:'a departure or an arrival, a voyage, longing, a wide-open future'},
 courtyard:{name:'Courtyard · 四合院',about:'A Chinese courtyard house: grey brick and tile, red columns, the tree in the middle of the yard.',fits:'a story set in a Chinese home or yard: a grandparent\'s house, a hutong, a family under one roof, a childhood in China'}};
// Group the place picker by landscape. "Level" counts a site as flat even
// when distant mountains or buildings give the horizon a vertical profile.
const DISTRICTS={
 'Gardens & farms':['meadow','courtyard','greenhouse','zen','orchard','bamboo','sunflowers','paddies','tea','vineyard'],
 'Water & coast':['lake','river','shore','waterfall','fjord','stacks','atoll','islands','gorge','reef'],
 'Woods & mountains':['forest','hill','mountain','cliff','cave','karst','valley','scree','cornice','crevasse'],
 'Desert & stone':['desert','canyon','mesa','arch','hoodoos','badlands','dunes','salt','volcano','crater'],
 'Cities & history':['city','town','rooftop','ruins','quarry','aqueduct','west'],
 'Other worlds':['aurora','orbit','skyland','moon','waste','apocalypse','liminal']
};
const LEVEL=new Set(['west','apocalypse','liminal','city','town','meadow','lake','cave','orbit','rooftop','forest','river','desert','shore','courtyard',
 'greenhouse','zen','orchard','bamboo','sunflowers','salt','ruins']);
const NEW_PLACES=[
 ['greenhouse','Glasshouse','A glazed roof shelters rows of seedlings on timber benches.','greenhouses?|glasshouses?|conservatory|botanical conservatory|hothouse','温室|暖房','#817868','garden'],
 ['zen','Bonsai garden','Raked gravel, clipped shrubs and a timber screen surround a quiet garden.','bonsai garden|zen garden|raked gravel|rock garden','枯山水|盆景园','#c5bca2','garden'],
 ['orchard','Orchard','Rows of low fruit trees flank a harvest path.','orchards?|fruit farm|apple picking','果园','#82935b','garden'],
 ['bamboo','Bamboo grove','Tall canes and scattered leaves filter the light.','bamboo(?: grove| forest)?','竹林|竹园','#657845','garden'],
 ['sunflowers','Sunflower field','Golden flower heads crowd a path through the field.','sunflowers?','向日葵|葵花田','#a49b50','garden'],
 ['salt','Salt flats','A pale crust of salt is broken into polygonal pans.','salt flats?|salt pans?|salt desert','盐滩|盐田','#d2cbbd','stone'],
 ['ruins','Ruins','Broken walls, ancient columns and buried halls surround the tree.','temple ruins?|ruined temple|ancient ruins?|lost temple','神庙遗迹|古寺遗址','#908970','garden'],
 ['canyon','Red canyon','A twisting passage between sheer bands of red sandstone.','(?:red |slot |grand )?canyons?','红岩峡谷|大峡谷','#b07454','stone'],
 ['mesa','Mesa edge','A flat-topped promontory drops away on three sides.','mesas?|table mountain|desert plateau','桌山|平顶山','#ac6846','stone'],
 ['arch','Sandstone arch','A natural bridge spans a wind-carved ravine.','natural (?:arch|bridge)|(?:rock|sandstone|stone|desert) arch','天然石桥|石拱门','#c78957','stone'],
 ['hoodoos','Stone spires','Capped pinnacles stand along a descending amphitheatre.','hoodoos?|stone spires?|fairy chimneys?|rock pinnacles?','石林|石柱群','#c5926b','stone'],
 ['badlands','Painted badlands','Shallow gullies cut across folded ochre and purple ridges.','badlands|painted hills|rainbow mountains?','丹霞|彩虹山','#ad755e','stone'],
 ['dunes','Dune crest','A narrow crest curls above sweeping ridges of sand.','sand dunes?|dune crest|dune sea|sahara','沙丘|撒哈拉','#e4ba7d','sand'],
 ['volcano','Volcanic fissure','Lava spills through the broken rim of a smoking crater and pools below a field of basalt.','volcano(?:es)?|volcanic|lava(?: flow)?|magma','火山|熔岩','#58494b','stone'],
 ['crater','Crater rim','A shattered rim surrounds a deep impact bowl.','meteor(?:ite)? crater|impact crater|crater rim','陨石坑','#99816b','stone'],
 ['quarry','Stepped quarry','Cut stone terraces descend to the old quarry floor.','quarr(?:y|ies)|open pit mine|strip mine','采石场|露天矿','#a59a85','stone'],
 ['karst','Karst peaks','Steep limestone cones rise from a green valley.','karst|limestone peaks?|guilin','桂林|喀斯特','#61835d','woods'],
 ['valley','Hanging valley','An alpine shelf opens above the valley floor.','hanging valley|alpine valley|high valley','悬谷|高山谷地','#83905d','woods'],
 ['scree','Rockslide slope','A fan of loose boulders descends below a broken ridge.','rockslide|landslide|scree|talus slope','山体滑坡|碎石坡','#8e897c','stone'],
 ['cornice','Snow cornice','Snow curls over a sudden drop on a high ridge.','snow cornice|snow ridge|snowy ridge|snowdrifts?|avalanche','雪檐|雪崩','#d2e3ef','ice'],
 ['crevasse','Ice chasm','Blue ice splits open beside a narrow snowy ledge.','crevasses?|ice (?:canyon|chasm|ravine)','冰裂缝|冰峡谷','#96cfe1','ice'],
 ['paddies','Rice terraces','Curving flooded steps climb the hillside.','rice (?:paddies|paddy|terraces?|fields?)|terraced rice','梯田|稻田','#94ac5a','farm'],
 ['tea','Tea hills','Rounded lines of tea bushes follow a succession of soft hills.','tea (?:plantations?|estates?|hills?|gardens?|fields?)','茶山|茶园','#668940','farm'],
 ['vineyard','Hillside vineyard','Grape vines climb in rows up a sunlit slope.','vineyards?|winery|grape vines?','葡萄园|酒庄','#8e9557','farm'],
 ['fjord','Glacial fjord','Dark water fills a glacial trough between steep mountain walls.','fjords?','峡湾','#7c9082','water'],
 ['stacks','Sea stacks','Rock towers emerge from the sea below an eroded bluff.','sea stacks?|rock stacks?|sea pillars?|coastal bluff','海蚀柱|海蚀崖','#8e896e','water'],
 ['atoll','Coral atoll','A curved sand ridge encloses a turquoise lagoon.','atolls?|coral island|tropical lagoon','环礁|珊瑚岛','#e8d3a2','water'],
 ['islands','Tidal islands','Small islands surface on different sides of a drowned ridge.','archipelago|tidal islands?|island chain|islets?','群岛|列岛','#779963','water'],
 ['gorge','River gorge','A gorge cuts through the hills below the riverbank.','gorges?|whitewater|river canyon|river ravine','峡谷|激流','#718460','water'],
 ['reef','Coral shelf','Branched coral crowns a shelf above a deep ocean trench.','coral reefs?|coral shelf|underwater|ocean floor|sea floor|seabed','海底|珊瑚礁','#508b8d','reef'],
 ['aqueduct','Hilltop aqueduct','A line of stone arches crosses the hollow behind the tree.','aqueducts?|viaducts?','高架桥|渡槽','#948d6d','woods'],
 ['skyland','Floating islands','A grassy fragment of land floats among broken islands in the clouds.','floating islands?|sky islands?|island in the sky|above the clouds','浮岛|天空之城|云海之上','#80a671','sky'],
 ['moon','Lunar basin','Dusty craters curve away beneath a blue planet.','lunar(?: surface| base| colony)?|on the moon|moon base|moon landing','月球|月面','#96949f','moon']
];
const PLACE_CUES=[];
for(const [id,name,about,words,zh,ground,biome] of NEW_PLACES){
 const land={id,biome,ground,grass:['woods','farm','sky'].includes(biome)?.74:biome==='water'?.26:0,
  far:biome==='ice'||biome==='woods'?'peaks':biome==='sand'?'dunes':'hills',
  farCol:ground,barren:true,water:biome==='water',level:LEVEL.has(id)};
 PLACES[id]={name,about,fits:name+'. '+about,land};
 PLACE_CUES.push([id,new RegExp('\\b(?:'+words+')\\b|'+zh,'i')]);
}
for(const id of Object.keys(PLACES))PLACES[id].level=LEVEL.has(id);
// The first entry is the original setting. Smaller variations reuse real,
// removable set pieces, while larger ones have their own layouts in habitats.
const VARIANTS={
 city:{square:'Town center',parking:'Parking lot',roadside:'Roadside'},
 cave:{crystal:'Crystal cavern',limestone:'Limestone grotto',ice:'Ice cave',mine:'Mineshaft'},
 ruins:{citadel:'Ruined city',pillars:'Pillars',jungle:'Jungle ruins',desert:'Desert ruins',tomb:'Underground tomb'},
 west:{town:'Frontier town',wild:'Open range'},
 waste:{lagoon:'Acid lagoon',refinery:'Abandoned refinery'},
 apocalypse:{downtown:'Collapsed downtown',flood:'Flooded district'},
 liminal:{highway:'Lonely road',suburbs:'Endless suburban roundabout',backrooms:'Backrooms'},
 cliff:{ledge:'Rock ledge',cascade:'Cliff waterfall'},
 forest:{clearing:'Clearing',camp:'Forest campsite',pines:'Pine grove'}
};
const accents={
 town:['Platform café','table','chair'],meadow:['Picnic','meal','bicycle'],lake:['Boathouse landing','pier','boat'],
 orbit:['Landing expedition','tent','flag'],rooftop:['Observation terrace','bench','lamp'],aurora:['Polar outpost','tent','flag'],
 river:['River crossing','bridge','signpost'],hill:['Trail junction','signpost','fence'],waterfall:['Lookout camp','tent','bench'],
 mountain:['Summit trail','cairn','flag'],desert:['Caravan well','well','suitcase'],shore:['Beacon beach','lighthouse','boat'],
 courtyard:['Family supper','meal','lantern'],greenhouse:['Reading nook','chair','books'],zen:['Lantern garden','lantern','stone'],
 orchard:['Childhood garden','swing','fence'],bamboo:['Lantern path','lantern','bench'],sunflowers:['Farm gate','fence','bicycle'],
 salt:['Survey camp','tent','flag'],canyon:['Trailhead','signpost','cairn'],mesa:['Base camp','tent','lantern'],
 arch:['Memorial','stone','cairn'],hoodoos:['Waymarkers','cairn','signpost'],badlands:['Homestead','house','well'],
 dunes:['Desert camp','tent','flag'],volcano:['Observation post','flag','fence'],crater:['Research camp','tent','desk'],
 quarry:['Work site','stairs','stool'],karst:['Mountain shrine','lantern','stone'],valley:['Farmhouse','house','fence'],
 scree:['Mountain pass','cairn','flag'],cornice:['High camp','tent','cairn'],crevasse:['Expedition','tent','flag'],
 paddies:['Farm track','bicycle','signpost'],tea:['Tea ceremony','meal','lantern'],vineyard:['Harvest table','table','chair'],
 fjord:['Fishing village','house','boat'],stacks:['Signal point','lighthouse','flag'],atoll:['Castaway camp','tent','boat'],
 islands:['Island landing','pier','boat'],gorge:['Crossing','bridge','signpost'],reef:['Sunken garden','stone','stairs'],
 aqueduct:['Road to the city','signpost','bench'],skyland:['Sky port','flag','suitcase'],moon:['Lunar expedition','flag','tent']
};
for(const [place,[label]] of Object.entries(accents))VARIANTS[place]={original:'Original',detail:label};
function variationFor(place,text=''){
 const options=VARIANTS[place];
 const cues={forest:{camp:/\bcamp(?:site|ing)?\b|帐篷/i,pines:/pine (grove|forest)/i},city:{parking:/parking (lot|garage)|car park|停车场/i,roadside:/roadside|curbside/i},
  cave:{mine:/mine ?shaft|underground mine|矿井/i,ice:/ice cave|冰洞/i,limestone:/limestone grotto/i},
  cliff:{cascade:/waterfall|cascade|瀑布/i},west:{wild:/open range|wilderness|prairie/i},waste:{refinery:/refinery/i},
  apocalypse:{flood:/flood|submerged/i},liminal:{backrooms:/back ?rooms|后室/i,suburbs:/suburb|roundabout/i},
  ruins:{tomb:/tomb|mausoleum|古墓|墓室/i,jungle:/jungle|rainforest/i,desert:/desert|sandstone/i,pillars:/pillars|columns/i}};
 return Object.keys(options).find(id=>cues[place]?.[id]?.test(text))||Object.keys(options)[0];
}
// Preserve a named variation from the source even when the reader condenses
// that sentence into a short node label. Leave unmentioned options automatic.
function sceneDetails(place,text,sky){
 const details={},options=VARIANTS[place];
 if(options){
  const selected=variationFor(place,text);
  if(selected!==Object.keys(options)[0])details.variant=selected;
 }
 const night=/\b(?:at night|midnight|nighttime|by moonlight|nightfall)\b|夜晚|夜里|半夜/i.test(text);
 const dawn=/\b(?:dawn|sunrise|daybreak)\b|日出|黎明/i.test(text);
 const dusk=/\b(?:at sunset|at dusk|golden hour)\b|夕阳|黄昏/i.test(text);
 const time=dawn?'dawn':night?'night':dusk?'golden':'';
 if(time&&sky!==time)details.time=time;
 if(/\b(?:sandstorm|dust storm)\b|沙尘暴/i.test(text))details.weather='sandstorm';
 else if(time||sky==='night'||sky==='golden'){
  const match=/\b(?:thunderstorm|lightning)\b|雷暴/i.test(text)?'storm':
   /\b(?:snow|snowed|snowing|snowfall|blizzard)\b|下雪/i.test(text)?'snow':
   /\b(?:rain|rained|raining|rainy|drizzle)\b|下雨/i.test(text)?'rain':
   /\b(?:fog|mist|foggy)\b|雾/i.test(text)?'mist':'';
  if(match&&match!==sky&&!['rain','snow','storm','mist'].includes(sky))details.weather=match;
 }
 return details;
}
function variationSet(place,variant){
 const parts=variant==='detail'?accents[place]?.slice(1):variant==='camp'?['tent','lantern']:null;
 return (parts||[]).map((part,i)=>({part,at:i?'right':'back-left'}));
}
function isBonsai(text){return /\b(?:bonsai|bonzai)\b|盆景|盆栽树/i.test(text);}
const SEASONS={
 spring:{name:'Spring',about:'New leaf and blossom.',fits:'beginnings, recovery, hope after hardship'},
 summer:{name:'Summer',about:'Full leaf, and fruit.',fits:'fullness: happiness, success, a life in its strength'},
 autumn:{name:'Autumn',about:'Turning colours and falling leaves.',fits:'loss, defeat, parting, growing old, a bittersweet ending'},
 winter:{name:'Winter',about:'Bare boughs and dormant buds.',fits:'grief, despair, loneliness, an ending with no comfort'}};
const SKIES={
 clear:{name:'Clear',about:'A bright, open sky.',fits:'ease, clarity, joy'},
 golden:{name:'Golden evening',about:'Low warm light at the end of the day.',fits:'warmth, friendship, gratitude, looking back'},
 overcast:{name:'Overcast',about:'Flat grey light.',fits:'dullness, waiting, defeat'},
 mist:{name:'Mist',about:'The far ground is lost in mist.',fits:'uncertainty, sorrow, remembering'},
 rain:{name:'Rain',about:'Steady rain.',fits:'sadness, mourning, remorse'},
 snow:{name:'Snow',about:'Falling snow.',fits:'stillness, cold, an ending'},
 storm:{name:'Storm',about:'Dark cloud, hard rain and lightning.',fits:'conflict, danger, rage, fear'},
 night:{name:'Night',about:'Stars and a moon.',fits:'solitude, secrecy, dreaming, despair before dawn'}};
const TIMES={dawn:{name:'Dawn'},day:{name:'Day'},golden:{name:'Golden hour'},night:{name:'Night'}};
const WEATHER={clear:SKIES.clear,overcast:SKIES.overcast,mist:SKIES.mist,rain:SKIES.rain,storm:SKIES.storm,snow:SKIES.snow,
 sandstorm:{name:'Sandstorm',about:'Wind drives sheets of sand across the landscape.'}};
function weatherFor(place,season,variant){
 const sand=['desert','west','dunes','badlands','mesa','canyon','arch','hoodoos','salt'].includes(place)||variant==='desert';
 const cold=['mountain','aurora','cornice','crevasse','fjord','scree','valley','cliff','forest','hill'].includes(place);
 if(['cave','moon','reef','greenhouse'].includes(place)||['backrooms','tomb'].includes(variant))return ['clear','mist'];
 const choices=['clear','overcast','mist','rain','storm'];
 if(sand)choices.push('sandstorm');
 else if(cold||season==='winter'&&!['atoll','orbit','volcano','waste'].includes(place))choices.push('snow');
 return choices;
}
const STYLES={
 photo:{name:'Photo',about:'Natural colour and contrast.',fits:'a snapshot or documentary'},
 russian:{name:'Old photo',about:'Faded film, warm highlights and fine grain.',fits:'a memory, a winter journey, a family album'},
 real:{name:'Realistic',about:'Deep shadows and crisp surface details.',fits:'a story told as it happened'},
 qinglu:{name:'Old tale',about:'Mineral blues, green washes and ink on silk.',fits:'a Chinese story, mountains or a folktale'},
 anime:{name:'Anime',about:'Clean line, flat bright colour, a big summer sky.',fits:'a story of youth, school, first love, an adventure told lightly'}};
const ARCHITECTURES={contemporary:{name:'Contemporary',about:'Brick apartments, shopfronts and offices with stepped rooflines.'},european:{name:'European masonry',about:'Stone and stucco façades, pitched roofs, dormers and street-level shops.'}};
// A rooftop or cave can coexist with a city in the text. Keep the
// immediate setting ahead of broader location hints.
function specialPlace(text){
 const s=String(text||'').toLowerCase();
 if(/back ?rooms|liminal space|endless suburb|suburban roundabout|lonely (highway|road)|后室/.test(s))return 'liminal';
 if(/wild west|old west|frontier town|cowboy|西部荒野/.test(s))return 'west';
 if(/acid (waste|lake|pool|river|lagoon|marsh)|toxic (waste|wasteland|lagoon|runoff)|litmus lantern|酸液/.test(s))return 'waste';
 if(/apocalyptic city|post.apocalyptic|abandoned skyscrapers|末日城市/.test(s))return 'apocalypse';
 if(/ancient tomb|tomb raid|underground tomb|tomb ruins|(?:jungle|desert) ruins|ruined city|古墓|墓室/.test(s))return 'ruins';
 if(/mine ?shaft|underground mine|ice cave|矿井/.test(s))return 'cave';
 if(/forest camp|woodland camp|pine grove/.test(s))return 'forest';
 if(/parking lot|car park|city roadside|town cent(?:re|er)|停车场/.test(s))return 'city';
 if(/cliff.{0,20}waterfall|waterfall.{0,20}cliff/.test(s))return 'cliff';
 for(const [id,re] of PLACE_CUES)if(re.test(s))return id;
 if(/\b(caves?|caverns?|grotto|stalactites?|stalagmites?|underground lake|limestone chamber)\b|洞穴|山洞|岩洞|溶洞/.test(s))return 'cave';
 if(/\b(rooftops?|roof gardens?|sky gardens?|green roofs?|roof terraces?|roof of (?:a |the |our )?(?:skyscraper|high[- ]rise|tower)|(?:atop|(?:on (?:the )?)?top of) (?:a |the |our )?(?:skyscraper|high[- ]rise|tower))\b|屋顶|楼顶|天台|空中花园/.test(s))return 'rooftop';
 if(/\b(aliens?|starblooms?|extraterrestrials?|exoplanets?|otherworldly tree|(?:another|distant|foreign|new|strange|ringed) planet|two moons|twin suns|martian|on mars|lunar colony|off[- ]world)\b|外星|异星|异世界|火星上|两个月亮/.test(s))return 'orbit';
 if(/\b(aurora(?: borealis| australis)?|northern lights|southern lights|polar night|arctic circle|ice shelf|antarctica)\b|极光|南极洲|北极圈/.test(s))return 'aurora';
 return '';
}
function landscapeOf(text){
 const s=String(text||'').toLowerCase();
 const special=specialPlace(s);if(special)return special;
 if(/\b(waterfalls?|cascades?)\b|瀑布/.test(s))return 'waterfall';
 if(/\b(cliffs?(?:ide|side|top)?|precipice|rock ledge|sheer drop)\b|悬崖|峭壁/.test(s))return 'cliff';
 if(/\b(windswept|wind[- ]beaten|windy hill|headwinds?|exposed ridge)\b|风吹|大风的山坡/.test(s))return 'hill';
 if(/\b(river(?:bank|side)?s?|creek|brook|rapids)\b|河岸|江畔|小溪/.test(s))return 'river';
 if(/\b(woodlands?|rain ?forests?|forests?|jungle|the woods)\b|森林|丛林/.test(s))return 'forest';
 return '';
}
function styleOf(text,m,place){
 const s=text.toLowerCase();
 if(/\b(anime|manga|j-?pop|animation|cartoon)\b|动漫|漫画/.test(s))return 'anime';
 if(place==='orbit')return 'real';
 if(place==='rooftop'||place==='aurora')return 'photo';
 if(place==='cave')return 'real';
 if(/\b(surreal|dreamt|dreamlike|impossible|nightmare|dreamscape)\b|梦境/.test(s))return 'real';
 if(/\b(guqin|erhu|guzheng|ink wash|hutong|chinese landscape)\b|山水|水墨|古筝|二胡/.test(s))return 'qinglu';
 if(/\b(camera|photograph(?:y|er)?|documentary|snapshot)\b/.test(s)||['city','town'].includes(place))return 'photo';
 if(m.sad>=.25||m.dark>.5||['forest','hill'].includes(place))return 'russian';
 return 'real';
}
// Actual setting takes precedence over a mood-derived landscape. A train alone
// does not imply a country station: a subway belongs to a city.
function settlementOf(text){const s=String(text||'').toLowerCase();if(/\b(subway|downtown|skyscrapers?|high[- ]rise|city streets?|urban neighbourhood|urban neighborhood|apartment buildings?|fire escapes?)\b|地铁|市中心|高楼|城市街道/.test(s))return 'city';if(/\b(railway town|railroad town|station village|village station|small[- ]town station)\b|铁路小镇|火车站旁的小镇/.test(s))return 'town';if(/\b(city|urban|apartments?)\b|城市|公寓/.test(s)&&!/\b(countryside|rural|village|small town)\b|乡村|小镇/.test(s))return 'city';if(/\b(railway|railroad|rail line|train tracks?|train station|station platform)\b|铁路|铁轨|火车站/.test(s))return 'town';return '';}
function settingText(design){return [design.title,...(design.nodes||[]).map(n=>n.note||n.label)].filter(Boolean).join('. ');}
function fitArchitecture(design){const s=design.scene?.picture||settingText(design);return /\b(europe|european|prague|praha|paris|vienna|amsterdam|rome|berlin|london)\b|欧洲|布拉格|巴黎|维也纳|柏林|伦敦/i.test(s)?'european':'contemporary';}
// Each kind of tree has ground it belongs on; the story's mood can send it somewhere else.
const habitatSpecies={waste:'litmus',orbit:'alien',moon:'alien',reef:'tideglass',volcano:'ember'};
function habitatTree(place){return Object.hasOwn(habitatSpecies,place)?habitatSpecies[place]:null;}
const GROUND={tideglass:['reef','reef'],ember:['volcano','volcano'],litmus:['waste','waste'],juniper:['zen','cliff'],sequoia:['forest','valley'],cypress:['vineyard','ruins'],baobab:['badlands','hill'],banyan:['karst','forest'],palm:['atoll','islands'],olive:['ruins','vineyard'],magnolia:['greenhouse','courtyard'],jacaranda:['town','meadow'],lemon:['orchard','greenhouse'],spruce:['mountain','mountain'],cedar:['mountain','meadow'],acacia:['desert','meadow'],mangrove:['lake','shore'],jungle:['lake','meadow'],apple:['meadow','lake'],oak:['meadow','mountain'],willow:['lake','meadow'],cherry:['lake','meadow'],maple:['mountain','lake'],ginkgo:['meadow','mountain'],persimmon:['meadow','desert'],pine:['mountain','shore'],birch:['lake','mountain']},
 TURNED={maple:'autumn',ginkgo:'autumn',persimmon:'autumn',cherry:'spring'};
// The mood of a story, from its moments in order: how much of it is dark, how it begins and how it ends (-1 dark to 1 bright), and what it is mostly made of.
function mood(design){const felt=(design.nodes||[]).filter(x=>x.type!=='branch'&&x.type!=='leaf').sort((a,b)=>(a.beat??0)-(b.beat??0)),n=felt.length||1,share=(...types)=>felt.filter(x=>types.includes(x.type)).length/n,
  tone=x=>(['sadness','failure','pause'].includes(x.type)?-1:x.type==='conflict'?-.7:x.type==='growth'?.3:1)*(.6+.2*(x.intensity||2)),mean=list=>list.length?list.reduce((t,x)=>t+tone(x),0)/list.length:0,third=Math.max(1,Math.round(n/3));
 return {n:felt.length,dark:share('sadness','failure','pause','conflict'),begins:mean(felt.slice(0,third)),ends:mean(felt.slice(-third)),sad:share('sadness'),fight:share('conflict'),lost:share('failure','pause'),warm:share('friendship'),won:share('success'),hoped:share('hope')};}
// A sad story stands in autumn, a hopeless one in winter, one that climbs out of trouble in spring, a happy one in summer. Conflict brings a storm, sorrow rain or mist, friendship evening light.
// A hard and friendless story stands in a desert; otherwise the tree stands on the ground of its kind.
function fitScene(design){const m=mood(design),kind=design.tree||DEFAULT_TREE,settlement=settlementOf(design.scene?.picture)||settlementOf(settingText(design)),architecture=fitArchitecture(design);let h=2166136261;for(const c of String(design.title||'')+kind)h=Math.imul(h^c.charCodeAt(0),16777619);const pick=(h>>>0)%100/100;
 if(!m.n&&design.form==='bonsai')return {place:'zen',season:'spring',sky:'golden',style:'qinglu',architecture};
 if(!m.n&&kind==='ember')return {place:'volcano',season:'summer',sky:'night',style:'real',architecture};
 if(!m.n&&kind==='litmus')return {place:'waste',season:'summer',sky:'golden',style:'real',architecture};
 if(!m.n&&kind==='alien')return {place:'orbit',season:'summer',sky:'night',style:'real',architecture};
 if(!m.n)return {place:settlement||(GROUND[kind]||GROUND.apple)[0],season:TURNED[kind]||'summer',sky:'clear',style:'real',architecture};
 const season=m.ends<-.35&&m.dark>=.6?'winter':m.ends<-.1||m.dark>=.5?'autumn':m.begins<0&&m.ends>.25||m.hoped>=.3&&m.dark>=.2?'spring':m.dark<.25?(TURNED[kind]==='spring'?'spring':'summer'):TURNED[kind]||'summer';
 const sky=m.fight>=.3?'storm':season==='winter'?(m.sad>=.25?'snow':m.ends<-.6?'night':'snow'):m.sad>=.3?(season==='autumn'?'rain':'mist'):m.lost>=.3?'overcast':m.warm>=.22?'golden':m.dark>=.45?'mist':'clear';
 const own=GROUND[kind]||GROUND.apple,place=['spruce','acacia','jungle','mangrove'].includes(kind)?own[0]:m.begins<-.5&&['failure','conflict'].includes(design.nodes[0]?.type)&&m.dark<.55?'mountain':m.dark>=.55&&m.warm<.08&&kind!=='willow'?'desert':m.dark<.3&&m.hoped+m.won>=.4&&pick<.35?'shore':own[pick<.7?0:1];
 const text=settingText(design),felt=design.nodes.filter(n=>!['branch','leaf'].includes(n.type));
 const landscape=specialPlace(text)||specialPlace(design.scene?.picture)||settlement||landscapeOf(text)||(design.form==='bonsai'?'zen':habitatTree(own[0])===kind?own[0]:'')||
  (felt.every(n=>n.type==='growth')||kind==='jungle'?'forest':
   ['juniper','sequoia','cypress','baobab','banyan','palm','olive','magnolia','jacaranda','lemon'].includes(kind)?own[pick<.72?0:1]:
   m.begins<-.4&&['failure','conflict'].includes(felt[0]?.type)&&m.ends>.2?'cliff':
   m.fight>=.35&&m.dark<.55?'hill':m.lost>=.22&&m.won>=.22&&m.ends>.4?'waterfall':place);
 return {place:landscape,season,sky,style:styleOf(text,m,landscape),architecture,...habitatDefaults(landscape)};}
function habitatDefaults(place){
 if(place==='aurora')return {season:'winter',sky:'night'};
 if(['cornice','crevasse'].includes(place))return {season:'winter',sky:'clear'};
 if(['moon','volcano'].includes(place))return {sky:'night'};
 if(['zen','vineyard','sunflowers','badlands','dunes','aqueduct'].includes(place))return {sky:'golden'};
 if(['greenhouse','skyland','atoll','reef','paddies'].includes(place))return {sky:'clear'};
 if(['karst','bamboo','fjord'].includes(place))return {sky:'mist'};
 if(place==='orbit'||place==='rooftop')return {sky:'night'};
 return place==='cave'?{sky:'mist'}:{};
}
// The scene as it stands: what was chosen (design.scene holds only that), and the fit for the rest.
function sceneOf(design){
 const own=design.scene||{},fit=fitScene(design);
 let place=Object.hasOwn(PLACES,own.place)?own.place:fit.place,set=SETOF(own.set);
 const defaults=habitatDefaults(place);
 if(place!==fit.place&&defaults.sky)Object.assign(fit,defaults,{style:styleOf(settingText(design),mood(design),place)});
 const style=filterId(own.style)||fit.style;
 // Migrate old skyline-on-landscape scenes. An explicit place chosen in the
 // editor is respected; its incompatible skyline is omitted instead.
 if(!PLACES[place]?.land&&own.placeBy!=='you'&&!['west','waste','apocalypse','liminal','city','town','courtyard','cave','rooftop','orbit','aurora'].includes(place)&&(set.some(p=>p.part==='city')||place==='meadow'&&['city','town'].includes(fit.place)))place=['city','town'].includes(fit.place)?fit.place:'city';
 const text=settingText(design),season=Object.hasOwn(SEASONS,own.season)?own.season:fit.season;
 fit.variant=variationFor(place,text+' '+(own.picture||''));
 const custom=Object.hasOwn(VARIANTS[place],own.variant),variant=custom?own.variant:fit.variant;
 set=set.filter(p=>canPlace(place,p.part,variant));
 const allowed=weatherFor(place,season,variant),legacy=Object.hasOwn(SKIES,own.sky)?own.sky:null;
 fit.time=['night','golden'].includes(fit.sky)?fit.sky:/\b(dawn|sunrise)\b|黎明/i.test(text)?'dawn':'day';
 fit.weather=allowed.includes(fit.sky)?fit.sky:fit.sky==='snow'?(allowed.includes('sandstorm')?'sandstorm':'mist'):'clear';
 if(allowed.includes('sandstorm')&&/sandstorm|dust storm|沙尘暴/i.test(text))fit.weather='sandstorm';
 const time=Object.hasOwn(TIMES,own.time)?own.time:['night','golden'].includes(legacy)?legacy:legacy?'day':fit.time;
 const weather=allowed.includes(own.weather)?own.weather:allowed.includes(legacy)?legacy:['night','golden'].includes(legacy)?'clear':fit.weather;
 const sky=weather==='clear'&&['golden','night'].includes(time)?time:weather==='sandstorm'?'overcast':weather;
 if(!own.customSet)set=[...variationSet(place,variant),...set].slice(0,10);
 return {place,variant,season,weather,time,sky,style,architecture:Object.hasOwn(ARCHITECTURES,own.architecture)?own.architecture:fit.architecture,
  picture:PICTURE(own.picture),painted:PAINTED(own.painted),set,fit,
  chosen:{place:Object.hasOwn(PLACES,own.place),variant:custom,season:Object.hasOwn(SEASONS,own.season),sky:!!legacy,
   time:Object.hasOwn(TIMES,own.time)||!!legacy,weather:allowed.includes(own.weather)||!!legacy,
   style:!!filterId(own.style),architecture:Object.hasOwn(ARCHITECTURES,own.architecture)}};}
function filterId(value){return Object.hasOwn(STYLES,value)?value:value==='classical'?'russian':value==='dali'?'real':'';}
function canPlace(place,part,variant){
 if(part==='city')return false;
 if(['city','town'].includes(place)&&['window','doorway','wall','rails','platform'].includes(part))return false;
 if((['rooftop','cave'].includes(place)||['backrooms','tomb'].includes(variant))&&['house','lighthouse','pier','boat','platform','rails'].includes(part))return false;
 return Object.hasOwn(PARTS,part);
}
// A story read by an AI also carries a picture of its own setting (picture: the brief, in words) and, once painted, the file it was painted to (painted). The stage stands the tree in that picture; without one it uses the place.
const PICTURE=x=>typeof x==='string'&&x.trim()?x.trim().slice(0,900):'',PAINTED=x=>typeof x==='string'&&/^(?:painted|vendor\/painted)\/[\w-]+\.jpg$/.test(x)?x:'';
// The set: things a story names, built in 3D and stood around the tree (dist/setkit.js builds each one). A story's reader chooses them from this list (scene.set: [{part, at, tone}]);
// at is one of SPOTS, tone one of TONES and colours the part's main surface. Parts given the same spot stand together as one group, as the corner of a room does.
const PARTS={
 wall:{name:'Wall',fits:'a stretch of a room\'s wall, to stand furniture against'},doorway:{name:'Door',fits:'a door standing ajar in its frame, light behind it: a home, a threshold, a leaving or a return'},window:{name:'Window',fits:'a window in a piece of wall, lit from inside at dusk'},
 table:{name:'Table',fits:'a bare table'},meal:{name:'Laid table',fits:'a table laid with bowls, plates and a steaming pot, two stools: cooking, a family meal, dumplings, a feast'},chair:{name:'Chair',fits:'a wooden chair, an empty seat'},stool:{name:'Stool',fits:'a small stool'},
 stove:{name:'Stove',fits:'a kitchen stove with a steaming pot'},counter:{name:'Kitchen counter',fits:'kitchen cupboards with a sink and jars'},shelf:{name:'Bookshelf',fits:'a shelf of books: study, a library, a reader'},bed:{name:'Bed',fits:'a bed: sleep, illness, a hospital, a childhood room, a dream'},
 desk:{name:'Desk',fits:'a writing desk with books and a lit lamp: study, work, letters, exams'},lamp:{name:'Floor lamp',fits:'a standing lamp, lit'},clock:{name:'Tall clock',fits:'a pendulum clock: time passing, waiting'},softclock:{name:'Soft clocks',fits:'clocks melting over a block as in a dream or a surrealist painting'},
 piano:{name:'Piano',fits:'an upright piano and its stool'},books:{name:'Pile of books',fits:'books piled on the ground'},suitcase:{name:'Suitcases',fits:'luggage: emigration, a journey, leaving home'},stairs:{name:'Stairs',fits:'a flight of stairs going up: a climb, an ascent, a way out'},
 streetlamp:{name:'Street lamp',fits:'a street lamp: a city street, a night walk'},bench:{name:'Bench',fits:'a park bench: waiting, a meeting, old age'},fence:{name:'Fence',fits:'a picket fence: a garden, a boundary, a neighbour'},well:{name:'Well',fits:'a village well'},
 signpost:{name:'Signpost',fits:'a signpost with arms pointing different ways: a choice, a crossroads'},swing:{name:'Swing',fits:'a child\'s swing: childhood, a playground'},stone:{name:'Memorial stone',fits:'a gravestone with flowers: a death, remembrance'},lantern:{name:'Paper lanterns',fits:'red paper lanterns on a pole: a festival, New Year, a Chinese or Japanese street'},
 tent:{name:'Tent',fits:'a tent: a camp, an expedition, a refuge'},bridge:{name:'Footbridge',fits:'an arched footbridge over a stream: a crossing, a garden'},boat:{name:'Rowing boat',fits:'a rowing boat with oars, afloat where there is water'},pier:{name:'Jetty',fits:'a wooden jetty running out over the water'},
 rails:{name:'Railway',fits:'a stretch of railway with a signal: a train, a departure'},platform:{name:'Station platform',fits:'a station platform with a sign, a bench and a lamp'},lighthouse:{name:'Lighthouse',fits:'a lighthouse in the distance, its beam turning at night'},blackboard:{name:'Blackboard',fits:'a blackboard on an easel: a school, a teacher, a lesson'},
 cairn:{name:'Cairn',fits:'a pile of stones marking a summit or a path'},flag:{name:'Flag',fits:'a flag on a pole: a summit reached, a finish line, a camp'},bicycle:{name:'Bicycle',fits:'a bicycle on its stand'},house:{name:'House',fits:'a small house with a lit window, a little way off: home'},city:{name:'City skyline',fits:'tall buildings in the distance, their windows lit at night'}};
const SPOTS={left:'to the left of the tree',right:'to the right of the tree',back:'behind the tree','back-left':'behind the tree to the left','back-right':'behind the tree to the right','front-left':'in front of the tree to the left','front-right':'in front of the tree to the right',far:'in the distance','far-left':'in the distance to the left','far-right':'in the distance to the right'};
const TONES=['wood','white','red','blue','green','yellow','grey','black'];
const SETOF=x=>Array.isArray(x)?x.filter(p=>p&&Object.hasOwn(PARTS,p.part)).slice(0,10).map(p=>({part:p.part,at:Object.hasOwn(SPOTS,p.at)?p.at:'left',...(TONES.includes(p.tone)?{tone:p.tone}:{})})):[];
const cleanScene=s=>{const out={};if(s&&Array.isArray(s.set))out.set=SETOF(s.set);if(s&&PICTURE(s.picture))out.picture=PICTURE(s.picture);if(s&&PAINTED(s.painted))out.painted=PAINTED(s.painted);if(s&&Object.hasOwn(PLACES,s.place)){out.place=s.place;if(s.placeBy==='you')out.placeBy='you';}if(s&&Object.hasOwn(ARCHITECTURES,s.architecture))out.architecture=s.architecture;if(s&&Object.hasOwn(SEASONS,s.season))out.season=s.season;if(s&&Object.hasOwn(SKIES,s.sky))out.sky=s.sky;if(s&&filterId(s.style))out.style=filterId(s.style);
 if(s&&Object.hasOwn(TIMES,s.time))out.time=s.time;
 if(s&&Object.hasOwn(WEATHER,s.weather))out.weather=s.weather;
 if(s&&Object.hasOwn(VARIANTS[out.place]||{},s.variant))out.variant=s.variant;
 if(s?.customSet===true)out.customSet=true;
 return out;};
// ---- The kind of tree a life grows as ----
// leaf names a leaf outline below; the 3D stage, the previews and the printed sprays all draw that same outline.
// spread: how far from upright the kind holds its side limbs: a birch keeps them rising, an oak holds them wide. trunk: how straight the kind keeps its stem, whatever the stem's blocks are: a pine's is a mast, a willow's may lean and wind.
const TREES={
 juniper:{name:'Juniper',leaf:'needle',spread:.84,trunk:.63,meaning:'An old twisting stem supports separate pads of blue-green needles.'},
 sequoia:{name:'Giant sequoia',leaf:'needle',spread:.43,trunk:.98,meaning:'Red bark and a towering crown record time across generations.'},
 cypress:{name:'Italian cypress',leaf:'needle',spread:.27,trunk:.97,meaning:'A narrow evergreen column marks a road, a memory or a vigil.'},
 baobab:{name:'Baobab',leaf:'lobed',spread:1.1,trunk:.86,meaning:'A water-storing trunk and an open crown hold reserves through a long drought.'},
 banyan:{name:'Banyan',leaf:'broad',spread:1.19,trunk:.49,meaning:'A wide crown lowers aerial roots to make a home for many families.'},
 palm:{name:'Coconut palm',leaf:'narrow',spread:.33,trunk:.99,meaning:'A bent stem and a fountain of fronds follow the trade winds.'},
 olive:{name:'Olive',leaf:'narrow',spread:1.04,trunk:.56,meaning:'Silver leaves and a gnarled trunk recall peace and generations of care.'},
 magnolia:{name:'Magnolia',leaf:'ovate',spread:.88,trunk:.65,meaning:'Large ivory flowers mark the first brave step into spring.'},
 jacaranda:{name:'Jacaranda',leaf:'oval',spread:1.04,trunk:.58,meaning:'A violet canopy brings a familiar street back into bloom.'},
 lemon:{name:'Lemon',leaf:'ovate',spread:.76,trunk:.6,meaning:'A small bright crown carries both blossom and fruit from patient tending.'},
 tideglass:{name:'Tideglass',leaf:'fan',spread:1.24,trunk:.6,meaning:'A fictional reef tree whose luminous fans bend in the current and shelter tiny lives.'},
 ember:{name:'Emberheart',leaf:'lobed',spread:.98,trunk:.94,meaning:'A fictional tree with basalt bark and glowing buds that open in the heat of a volcanic fissure.'},
 litmus:{name:'Litmus lantern',leaf:'narrow',spread:.94,trunk:.88,meaning:'A fictional wetland tree that stores acid in hanging luminous pods. Its leaves change colour as a warning, a sign of survival in poisoned ground.'},
 alien:{name:'Starbloom',leaf:'star',spread:1.04,trunk:.75,meaning:'An alien tree with a spiralling stem, luminous star leaves and suspended seed pods for encounters with unfamiliar life.'},
 spruce:{name:'Spruce',leaf:'needle',spread:.33,trunk:.98,meaning:'A single high spire, each tier recording another winter endured.'},
 cedar:{name:'Cedar',leaf:'needle',spread:.84,trunk:.88,meaning:'Shelter built over generations, held in broad, level tiers.'},
 acacia:{name:'Acacia',leaf:'ovate',spread:1.17,trunk:.49,meaning:'A wide umbrella of shade offered after drought and hardship.'},
 jungle:{name:'Jungle tree',leaf:'broad',spread:.72,trunk:.86,meaning:'A tall canopy and interwoven vines for lives that grow together.'},
 mangrove:{name:'Mangrove',leaf:'oval',spread:1.06,trunk:.35,meaning:'Many roots hold one life steady where the tide keeps changing.'},
 apple:{name:'Apple',leaf:'oval',spread:.85,trunk:.5,meaning:'Learning and care: everyday effort that slowly bears fruit.'},
 oak:{name:'Oak',leaf:'lobed',spread:1,trunk:.55,meaning:'Endurance and deep roots: a long, steady life that others lean on.'},
 willow:{name:'Willow',leaf:'narrow',spread:.8,trunk:.4,meaning:'Grief carried with grace: bending without breaking, close to water.'},
 cherry:{name:'Cherry',leaf:'oval',spread:.85,trunk:.5,meaning:'Youth, love and moments that pass quickly: a life told in its blossoming.'},
 maple:{name:'Maple',leaf:'star',spread:.75,trunk:.6,meaning:'Change: moving between places, seasons and selves.'},
 ginkgo:{name:'Ginkgo',leaf:'fan',spread:.55,trunk:.85,meaning:'Memory and survival: elders, and what lasts across generations.'},
 persimmon:{name:'Persimmon',leaf:'broad',spread:.75,trunk:.5,meaning:'Home and family tables: a sweet harvest after patience.'},
 pine:{name:'Pine',leaf:'needle',spread:.6,trunk:.92,meaning:'Perseverance: staying green through hard seasons, often alone.'},
 birch:{name:'Birch',leaf:'ovate',spread:.45,trunk:.8,meaning:'Fresh starts: light, quick growth on cleared ground.'}
},DEFAULT_TREE='apple';
const STAGES={sapling:'Young',adult:'Mature',dying:'Elder'};
function growthStage(design){
 if(Object.hasOwn(STAGES,design.stage))return design.stage;
 const life=(design.nodes||[]).filter(n=>!['branch','leaf'].includes(n.type)).sort((a,b)=>(a.beat??0)-(b.beat??0));
 const end=life.slice(-2).map(n=>n.note||n.text||n.label).join(' ');
 if(/\b(withering|dying (?:tree|spruce|cedar|acacia|mangrove|apple|oak|willow|cherry|maple|ginkgo|persimmon|pine|birch)|last breath|final days|end of (?:my|his|her|their) life|withered away)\b|枯萎|生命尽头|弥留/i.test(end))return 'dying';
 if(life.length<=2||/\b(sapling|seedling|just beginning|only the beginning)\b|幼苗|树苗|刚刚开始/i.test(end))return 'sapling';
 return 'adult';
}
// Living growth only. Strand, role and tension change the crown and its
// timing without moving a pipe, changing its tuning or altering a print.
function crownTraits(n){
 const t=n.tension??.6,pressure=n.role==='pressure',turn=n.role==='turn',
  release=n.role==='resolution'&&!['failure','conflict','sadness'].includes(n.type),
  paired=n.type==='friendship',strand=n.strand??0;
 const meaning=n.type==='pause'?'The exposed rings mark where growth stopped.':
  n.type==='leaf'?'The last leaf carries the pitch of this path.':
  paired?'Paired sprays reach out from the same point.':
  turn?'Longer shoots fan out where the story changes direction.':
  pressure?'The shoots draw close and bend under pressure.':
  release?'The tips lift and open as the story settles.':
  n.type==='hope'?'Pale tips reach up toward the light.':
  n.type==='sadness'?'The grey-green shoots hang low.':
  n.type==='failure'?'Sparse shoots leave room for regrowth.':
  n.type==='conflict'?'Rust-coloured leaves mark the twisted limb.':'';
 return {paired,meaning,angle:strand*2.39996,
  tint:['#b9ca68','#64ada1','#efac54','#9eb0cc','#d28a72'][strand%5],
  lift:pressure?-.45*t:release?.38:turn?.22:0,
  reach:turn?1.2:pressure?1-.29*t:release?1.09:1,
  rate:pressure?.9-.25*t:turn?1.28:release?.88:1};
}
// Leaf outlines as closed polygons: the stem is at the origin and the tip at (0, 1). LEAF_MM is the printed length of one leaf.
const LEAVES=(()=>{const RAD=Math.PI/180,blade=(w,f)=>{const side=[];for(let i=1;i<12;i++){const k=i/12;side.push([w*f(k),k]);}return [[0,0],...side,[0,1],...side.reverse().map(([x,y])=>[-x,y])];},polar=(cy,list)=>list.map(([a,r])=>[r*Math.sin(a*RAD),cy+r*Math.cos(a*RAD)]);
 const fan=[[.03,0],[.03,.26]];for(let a=56;a>=-56;a-=8)fan.push([Math.sin(a*RAD)*(Math.abs(a)<4?.74:.95+.05*Math.cos(a*RAD*9)),Math.cos(a*RAD)*(Math.abs(a)<4?.74:.95+.05*Math.cos(a*RAD*9))]);fan.push([-.03,.26],[-.03,0]);
 const needle=[[.035,0]];for(const a of [40,20,0,-20,-40]){const c=Math.cos(a*RAD),s=Math.sin(a*RAD),L=a?.92:1,at=(x,y)=>[x*c+y*s,-x*s+y*c];needle.push(at(.05,.32),at(.032,L),at(-.032,L),at(-.05,.32));}needle.push([-.035,0]);
 return {oval:blade(.27,k=>Math.sin(Math.PI*k**.85)),broad:blade(.36,k=>Math.sin(Math.PI*k**.8)),narrow:blade(.105,k=>Math.sin(Math.PI*k**.8)),ovate:blade(.34,k=>Math.sin(Math.PI*k**.62)),
  lobed:blade(.3,k=>Math.sin(Math.PI*k)**.55*(.7+.3*Math.cos(Math.PI*2*4*k+Math.PI))),
  star:[[.03,0],[.03,.25],...polar(.42,[[150,.19],[110,.4],[82,.2],[55,.53],[27,.22],[0,.58],[-27,.22],[-55,.53],[-82,.2],[-110,.4],[-150,.19]]),[-.03,.25],[-.03,0]],fan,needle};})();
const LEAF_MM={oval:15,broad:18,narrow:23,ovate:12,lobed:18,star:19,fan:16,needle:17};
// Derived from reviewed events, never from names or prose hashes. Recompute on
// edit/import so a saved profile cannot disagree with the moments it describes.
function morphology(design){
 const tree=TREES[design.tree]||TREES[DEFAULT_TREE],moments=new Map();
 for(const [i,n] of (design.nodes||[]).entries()){
  const key=Number.isInteger(n.beat)?n.beat:'manual-'+i;
  if(!moments.has(key)||moments.get(key).type==='branch')moments.set(key,n);
 }
 const events=[...moments].sort(([a],[b])=>typeof a==='number'&&typeof b==='number'?a-b:
  typeof a===typeof b?0:typeof a==='number'?-1:1).map(([,n])=>n),count=Math.max(1,events.length),threads=new Map();
 for(const n of events){const key=n.strand??0;threads.set(key,(threads.get(key)||0)+1);}
 const turns=events.filter(n=>n.role==='turn'),pauses=events.filter(n=>n.type==='pause');
 const persistence=Math.max(0,...threads.values())/count,activity=events.reduce((s,n)=>s+(n.intensity||2),0)/count;
 const bark=['birch','cherry','palm','magnolia','baobab','tideglass'].includes(design.tree)?'band':
  ['pine','spruce','ember','litmus','persimmon'].includes(design.tree)?'plate':'furrow';
 return {version:1,tree:design.tree||DEFAULT_TREE,leaf:tree.leaf,bark,
  arrangement:['maple','alien'].includes(design.tree)?'opposite':tree.leaf==='needle'?'needle':'alternate',
  leader:clamp(.28+.48*tree.trunk+.32*persistence-.32*turns.length/count,.2,.95),
  density:clamp(.62+.22*activity-.48*pauses.length/count,.55,1.3),
  ramification:clamp(.35+.9*turns.length/count+.35*(1-persistence),.35,1.3),
  relief:clamp(.7+.06*events.length+.25*(1-persistence),.7,1.55),
  leafWidth:clamp(.78+.13*activity,.9,1.2),curl:.3+.65*turns.length/count,
  growth:events.map(n=>(n.intensity||2)/3),
  droop:design.tree==='willow'?.85:design.tree==='birch'?.25:0,
  evidence:events.map(n=>({id:n.id,beat:n.beat??null,strand:n.strand??0,role:n.role||'setup',intensity:n.intensity||2,closed:n.type==='pause'}))};
}
// ---- Clip-on leaf sprays (printed foliage) ----
// A spray is a flat branch of twigs and leaves, printed lying down. Its tab pushes into a slot of a leaf clip, so the spray stands in a
// plane that holds the limb: u runs outward from the limb, v up along it.
const SPRAY={T:1.6,TAB_W:5,TAB_L:7.4,SLOT_AT:1.2,CLIP_H:7.6,BOSS_ANGLE:105};
// Which spray a block's joint carries: sorrow (and every willow) weeps, failure and conflict are sparse, hope is young growth.
function sprayKind(design,n){if(!n||!n.parent||n.type==='pause')return null;const tree=TREES[design.tree]||TREES[DEFAULT_TREE],habit=n.type==='leaf'||n.type==='hope'?'young':n.type==='failure'||n.type==='conflict'?'sparse':n.type==='sadness'||design.tree==='willow'?'weeping':'lush',bloom=habit==='sparse'?'none':n.bloom==='flowers'||n.bloom==='fruit'?n.bloom:'none';return {leaf:tree.leaf,habit,bloom,name:`spray-${tree.leaf}-${habit}${bloom==='none'?'':'-'+bloom}`};}
function spray({leaf,habit,bloom}){let h=2166136261;for(const c of leaf+habit+bloom)h=Math.imul(h^c.charCodeAt(0),16777619);const rand=()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;},RAD=Math.PI/180;
 const cfg={lush:{len:100,a0:54,bend:-20,fill:1,N:10},sparse:{len:80,a0:50,bend:-10,fill:.34,N:8},young:{len:58,a0:62,bend:-8,fill:.85,N:7},weeping:{len:116,a0:42,bend:-128,fill:.92,N:10}}[habit],L=LEAF_MM[leaf],stems=[],leaves=[],blooms=[],N=cfg.N,step=cfg.len/N;
 // Nothing may reach back into the limb, or down into the clip the spray stands on.
 const clear=(cx,cy,r)=>cx-r>-4&&(cy-r>3||cx-r>9),leafAt=(x,y,ang,scale=1)=>{const len=L*scale*(.85+.3*rand());if(rand()<=cfg.fill&&clear(x+Math.cos(ang)*len*.5,y+Math.sin(ang)*len*.5,len*.5))leaves.push({x,y,ang,len});};
 let x=SPRAY.TAB_W/2,y=1,a=cfg.a0*RAD;stems.push({a:[x,0],b:[x,y],r0:1.9,r1:1.9});
 for(let i=0;i<N;i++){const k=i/N,nx=x+Math.cos(a)*step,ny=y+Math.sin(a)*step;stems.push({a:[x,y],b:[nx,ny],r0:1.9-.9*k,r1:1.9-.9*(k+1/N)});x=nx;y=ny;a+=cfg.bend*RAD/N*(habit==='weeping'?.4+1.2*k:1);
  // A twig at every joint of the stem, alternating sides; the lowest ones point away from the limb.
  const side=i<2?-1:i%2?1:-1,ta=habit==='weeping'?-90*RAD+side*(14+12*rand())*RAD:a+side*(46+16*rand())*RAD,tl=(13+10*rand())*(1-.3*k),mx=x+Math.cos(ta)*tl*.5,my=y+Math.sin(ta)*tl*.5,tb=ta+side*-.25,tx=mx+Math.cos(tb)*tl*.5,ty=my+Math.sin(tb)*tl*.5;
  if(i===N-1)break;if(habit==='weeping'&&i<2||!clear(tx,ty,1))continue;stems.push({a:[x,y],b:[mx,my],r0:.95,r1:.85},{a:[mx,my],b:[tx,ty],r0:.85,r1:.75});
  leafAt(mx,my,ta+side*.9);leafAt(mx,my,ta-side*.8,.9);
  if(bloom==='flowers'&&rand()<.6&&clear(tx,ty,5))blooms.push({kind:'flower',x:tx+Math.cos(tb)*3,y:ty+Math.sin(tb)*3,r:4.4});else leafAt(tx,ty,tb);
  if(bloom==='fruit'&&rand()<.55&&clear(mx,my-10,6)){const r=leaf==='broad'?6.2:leaf==='needle'?4:4.8;stems.push({a:[mx,my],b:[mx,my-5],r0:.75,r1:.75});blooms.push({kind:'fruit',x:mx,y:my-5-r+.6,r});}}
 leafAt(x,y,a);leafAt(x,y,a+.85,.9);leafAt(x,y,a-.85,.9);if(!leaves.length)leaves.push({x,y,ang:a,len:L});
 // Bounds from every primitive, with the tab.
 let minX=-1.8,maxX=SPRAY.TAB_W+1.8,minY=-SPRAY.TAB_L,maxY=2.4;const grow=(px,py,r)=>{minX=Math.min(minX,px-r);maxX=Math.max(maxX,px+r);minY=Math.min(minY,py-r);maxY=Math.max(maxY,py+r);};
 for(const s of stems){grow(s.a[0],s.a[1],s.r0);grow(s.b[0],s.b[1],s.r1);}for(const f of leaves)grow(f.x+Math.cos(f.ang)*f.len*.5,f.y+Math.sin(f.ang)*f.len*.5,f.len*.8);for(const b of blooms)grow(b.x,b.y,b.r+.6);
 return {leaf,habit,bloom,stems,leaves,blooms,tab:{u0:0,u1:SPRAY.TAB_W,v0:-SPRAY.TAB_L,v1:.4},shoulder:{u0:-1.8,u1:SPRAY.TAB_W+1.8,v0:0,v1:2.4},bounds:{minX,maxX,minY,maxY,width:maxX-minX,depth:maxY-minY,height:SPRAY.T}};}
// What foliage a kit holds: leaf clips by joint size and sprays by kind (two per clip).
function foliagePlan(design,lay=layout(design)){const clips=new Map(),sprays=new Map();if(design.print.foliage===false)return {clips,sprays};for(const n of design.nodes){const kind=sprayKind(design,n);if(!kind)continue;const j=joints(n,design.print,girth(design,n,design.print,lay)).inlet;clips.set(j.name,{J:j.radius,qty:(clips.get(j.name)?.qty||0)+1});sprays.set(kind.name,{kind,qty:(sprays.get(kind.name)?.qty||0)+2});}return {clips,sprays};}
// Print size. The whole kit can be exported smaller: every part keeps its shape and its place in the assembly, and the gap in each
// socket and leaf slot is widened before scaling so the printed gap is still the clearance setting. Below full size the pipes are too
// narrow to be expected to sound, so a smaller tree is a display model. 40% is the floor: walls stay about 1 mm, clip lips 0.6 mm.
const SCALES=[{k:1,name:'Full size',hint:'The size the sound is worked out for.'},{k:.5,name:'Half size',hint:'A display model: about an eighth of the plastic.'},{k:.4,name:'Miniature',hint:'A desk model: the smallest size the clips and walls allow.'}];
const scaleOf=design=>SCALES.some(s=>s.k===design.print?.scale)?design.print.scale:1;
// How tall the assembled tree stands and roughly how much filament the limbs, base and leaves take (PLA, three walls, 15% infill).
// The weight is an estimate from the limbs' length and girth, good to about a fifth; a slicer gives the real figure.
function printSize(design,lay=layout(design)){const P=design.print,k=scaleOf(design),b=P.bore/2,shell=1.25,fill=.15;let top=0,vol=0,area=0,leaf=0;
 for(const n of design.nodes){const g=girth(design,n,P,lay),split=printPlan(n,g,P)==='split',J=joints(n,P,g).inlet.radius;for(const p of lay.get(n.id).paths)for(const q of p)top=Math.max(top,q.y);
  for(const t of tubes(n,P,g)){const N=24;for(let i=0;i<N;i++){const r=Math.max(b+P.wall,t.radius((i+.5)/N*t.L)),ds=t.L/N;vol+=Math.PI*(r*r-b*b)*ds;area+=(2*Math.PI*(r+b)+(split?4*(r-b):0))*ds;}}
  vol+=Math.PI*(J*J-b*b)*SPIGOT*.6;area+=2*Math.PI*J*SPIGOT*2;if(n.parent){vol+=2500;area+=2000;}if(sprayKind(design,n)&&P.foliage!==false)leaf+=2*2300;}
 vol+=55000;area+=16000;const weigh=(v,a)=>{const V=v*k**3,S=Math.min(V,a*k*k*shell);return (S+(V-S)*fill)*1.24/1000;};
 return {scale:k,height:(top+22)*k,grams:weigh(vol,area),leafGrams:leaf*k**3*1.24/1000};}
// The order of assembly, one step per part, from the base up. Each step names the files of the kit it uses, what to do (lines),
// and how to undo it when the tree is taken apart (undo). The 3D guide and the kit's printed notes both read this.
function assembly(design,lay=layout(design)){const P=design.print,num=n=>String(design.nodes.indexOf(n)+1).padStart(2,'0'),steps=[{kind:'base',title:'Root base',files:['root-base'],lines:['Stand root-base on a flat board or table, peg up. Fix it down if the tree will be tall.'],undo:['Lift the base away.']}];
 // Parents go on before their children, whatever order the blocks were made in.
 const done=new Set(),order=[];for(let pass=0;pass<design.nodes.length&&order.length<design.nodes.length;pass++)for(const n of design.nodes)if(!done.has(n.id)&&(!n.parent||done.has(n.parent))){done.add(n.id);order.push(n);}
 for(const n of order){const g=girth(design,n,P,lay),split=printPlan(n,g,P)==='split',part=num(n)+'-'+n.type,parent=design.nodes.find(p=>p.id===n.parent),kind=P.foliage!==false?sprayKind(design,n):null,size=joints(n,P,g).inlet.name,clip=parent?(kind?'leaf-clip-':'clip-')+size:null,where=parent?(outputCount(parent)>1?'outlet '+(n.port+1):'the outlet')+' of part '+num(parent):'',lines=[],undo=[];
  if(split)lines.push(`Glue ${part}-a and ${part}-b into one airtight tube and let the glue set.`);
  lines.push(parent?`Push ${split?'its':part+'’s'} socket over ${where} until the two flanges meet.`:`Stand ${split?'it':part} on the peg of the base, socket down.`);
  if(clip)lines.push(`Snap ${clip} over both flanges${kind?', a quarter turn round from the clip below':''}.`);
  if(kind)lines.push(`Push the tab of a ${kind.name} down into each of the clip’s two slots${n.type==='leaf'?', clear of the leaf’s window':''}.`);
  if(kind)undo.push('Pull the two sprays up out of the clip.');if(clip)undo.push(`Unsnap ${clip} from the joint.`);undo.push(parent?`Pull part ${num(n)} off ${where}.`:`Lift part ${num(n)} off the peg.`);
  steps.push({kind:'block',id:n.id,number:num(n),title:num(n)+' · '+n.label,files:[...(split?[part+'-a',part+'-b']:[part]),...(clip?[clip]:[]),...(kind?[kind.name]:[])],split,clip,spray:kind?.name||null,lines,undo});}
 const caps=new Map();for(const v of freePorts(design)){const n=design.nodes.find(x=>x.id===v.node),size=joints(n,P,girth(design,n,P,lay)).outlets[v.port].name;caps.set(size,(caps.get(size)||0)+1);}
 if(caps.size){const list=[...caps].map(([size,q])=>`${q} × bud-cap-${size} with clip-${size}`).join(', ');steps.push({kind:'caps',title:'Bud caps',files:[...caps.keys()].flatMap(size=>['bud-cap-'+size,'clip-'+size]),lines:[`Push a bud cap onto every open outlet and snap a plain clip over each: ${list}.`,'A capped outlet stays airtight. Unclip the cap later to grow a new branch there.'],undo:['Unsnap the clips on the bud caps and pull the caps off.']});}
 return steps;}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const point=(x,y)=>({x,y});
function bez(a,b,c,d,n=18){const p=[];for(let i=0;i<=n;i++){const t=i/n,s=1-t;p.push(point(s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]));}return p;}
// Each block has three shapes (variant 0-2) so a tree of many similar moments still grows varied.
function rawPaths(type,ext=0,variant=0){switch(type+variant){
// Shapes follow tree habit: a straight leader, a vigorous upward limb, regrowth below a broken limb, a gnarled twist, a weeping droop, a diverging fork, a shoot turning back toward light, a pruned stub, a leafy twig.
case 'growth0':return [[point(0,0),point(0,100)]];
case 'growth1':return [bez([0,0],[0,35],[12,65],[10,100])];
case 'growth2':return [bez([0,0],[0,45],[-10,70],[-8,112])];
case 'success0':return [bez([0,0],[0,40],[22,62],[30,110])];
case 'success1':return [bez([0,0],[0,30],[30,50],[34,118])];
case 'success2':return [[...bez([0,0],[0,30],[18,40],[20,60],12),...bez([20,60],[22,80],[26,95],[26,122],12).slice(1)]];
case 'failure0':return [[...bez([0,0],[0,22],[22,38],[42,56],12),...bez([42,56],[52,65],[56,80],[56,100],12).slice(1)]];
case 'failure1':return [[...bez([0,0],[0,30],[40,25],[45,60],12),...bez([45,60],[48,85],[40,95],[40,112],12).slice(1)]];
case 'failure2':return [[...bez([0,0],[0,40],[0,45],[20,60],12),...bez([20,60],[30,68],[30,85],[28,106],12).slice(1)]];
case 'conflict0':return [[...bez([0,0],[0,25],[-28,28],[-28,45],10),...bez([-28,45],[-28,62],[28,61],[28,78],12).slice(1),...bez([28,78],[28,94],[0,94],[0,115],10).slice(1)]];
case 'conflict1':return [[...bez([0,0],[0,20],[-18,22],[-18,36],10),...bez([-18,36],[-18,50],[18,48],[18,62],10).slice(1),...bez([18,62],[18,76],[-18,74],[-18,88],10).slice(1),...bez([-18,88],[-18,100],[0,100],[0,112],10).slice(1)]];
case 'conflict2':return [[...bez([0,0],[0,25],[-35,35],[-25,60],12),...bez([-25,60],[-15,85],[25,80],[20,110],12).slice(1)]];
case 'sadness0':return [bez([0,0],[0,45],[40,78],[78,58],22)];
case 'sadness1':return [bez([0,0],[0,40],[55,70],[85,30],22)];
case 'sadness2':return [bez([0,0],[0,50],[30,80],[70,72],20)];
case 'friendship0':return [bez([0,0],[0,40],[-18,58],[-34,95]),bez([0,0],[0,40],[18,58],[34,95])];
case 'friendship1':return [bez([0,0],[0,40],[-15,60],[-28,105]),bez([0,0],[0,35],[22,45],[42,80])];
case 'friendship2':return [bez([0,0],[0,30],[-40,40],[-40,90]),bez([0,0],[0,30],[40,40],[40,90])];
// A turning point grows like a real lateral branch: the stem carries on, a side branch leaves at an angle.
case 'branch0':return [bez([0,0],[0,40],[4,70],[4,100]),bez([0,0],[0,30],[25,45],[50,80])];
case 'branch1':return [bez([0,0],[0,40],[-4,70],[-6,105]),bez([0,0],[0,25],[30,35],[60,60],16)];
case 'branch2':return [bez([0,0],[0,45],[6,75],[6,110]),bez([0,0],[0,40],[18,60],[38,100])];
case 'hope0':return [bez([0,0],[0,40],[-15,75],[-50,95],20)];
case 'hope1':return [[...bez([0,0],[0,30],[-40,50],[-20,95],16),...bez([-20,95],[-10,105],[-10,115],[-10,125],8).slice(1)]];
case 'hope2':return [bez([0,0],[0,50],[-30,90],[-30,125],20)];
case 'pause0':return [[point(0,0),point(0,40)]];
case 'pause1':return [[point(0,0),point(0,30)]];
case 'pause2':return [bez([0,0],[0,20],[8,30],[10,45],10)];
case 'leaf0':case 'leaf1':case 'leaf2':{const side=[18,0,-18][variant],twig=side?bez([0,ext],[0,ext+25],[side,ext+25],[side,ext+55],14):[point(0,ext),point(0,ext+55)];return [ext>.01?[point(0,0),...twig]:twig];}
default:throw Error('Unknown block type');}}
const DROOP=2,SPREAD=.65,spreadOf=design=>(TREES[design.tree]||TREES[DEFAULT_TREE]).spread??SPREAD;
// Gravitropism: given the inlet's world heading (0 = up), a limb turns back toward vertical as it grows. Sadness weeps and Pause is cut, so they don't.
// A limb that carries much of the tree is stiff: 0 for a twig, up to .85 for a trunk under many tips or a long run of blocks. A stiff limb keeps only a hint of its shape and stands nearly upright, as a trunk does.
function stiffness(design,node){let load=0;for(let i=0;i<outputCount(node);i++)load+=tips(design,node.id,i);const own=clamp(Math.max((load-1)/5,(descendants(design,node.id).size-4)/14),0,.85);for(let n=node;n.parent;n=design.nodes.find(v=>v.id===n.parent))if(n.port)return own;/* on the stem itself, the kind of tree has its say */return Math.max(own,(TREES[design.tree]||TREES[DEFAULT_TREE]).trunk||0);}
function paths(node,heading=0,ext=0,stiff=0,spread=SPREAD){const base=node.type==='sadness'||node.type==='pause'||node.type==='leaf'&&ext>60?0:.55,/* a long tuned twig is a straight pipe */droop=node.type==='sadness';return rawPaths(node.type,ext/(node.size||1),node.variant||0).map((raw,arm)=>{const k=arm?0:stiff,lift=arm&&node.type==='branch'?.15:base&&base+(1-base)*k;/* a side branch keeps its angle; only leaders turn upward */const p=raw.map(v=>point(v.x*node.size*(node.mirror?-1:1),v.y*node.size));if(!lift&&!k&&!droop)return p;const tip=p[p.length-1],L0=length(p),shrink=1-k*(1-Math.hypot(tip.x-p[0].x,tip.y-p[0].y)/L0),L=L0*shrink,/* straightened, a winding limb would be longer than it stood: it keeps its height instead */out=[p[0]],aim=Math.abs(heading)>.12?Math.sign(heading)*(Math.abs(heading)*.8+spread)/2:0;/* a limb that leans settles toward the angle its kind of tree holds its limbs at (spread), however heavy it is; an upright one aims straight up */let s=0;for(let i=1;i<p.length;i++){const dx=p[i].x-p[i-1].x,dy=p[i].y-p[i-1].y,l=Math.hypot(dx,dy)*shrink;s+=l;/* the segment's angle from upright in the world; a weeping limb droops no further than DROOP, so it never curls back on itself */const w=heading+Math.atan2(-dx,dy)*(1-k),a=(droop?clamp(w,-DROOP,DROOP):aim+(w-aim)*(1-lift*(s-l/2)/L))-heading,q=out[i-1];out.push(point(q.x-Math.sin(a)*l,q.y+Math.cos(a)*l));}/* however it is straightened, a block never reaches more than 1.12 times as far as its shape was drawn, so a winding block still fits the print bed */const far=Math.hypot(tip.x-p[0].x,tip.y-p[0].y)*1.12,end=out[out.length-1],reach=Math.hypot(end.x-out[0].x,end.y-out[0].y);if(arm===0&&reach>far&&node.type!=='leaf'){const f=far/reach;return out.map(v=>point(out[0].x+(v.x-out[0].x)*f,out[0].y+(v.y-out[0].y)*f));}return out;});}
function length(path){let l=0;for(let i=1;i<path.length;i++)l+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);return l;}
function direction(p){const a=p[p.length-2],b=p[p.length-1],l=Math.hypot(b.x-a.x,b.y-a.y);return point((b.x-a.x)/l,(b.y-a.y)/l);}
function outputCount(node){return node.type==='leaf'||node.type==='pause'?0:node.type==='friendship'||node.type==='branch'?2:1;}
function descendants(design,id){const ids=new Set([id]);let change=true;while(change){change=false;for(const n of design.nodes)if(ids.has(n.parent)&&!ids.has(n.id)){ids.add(n.id);change=true;}}return ids;}
function occupied(design,id,port){return design.nodes.some(n=>n.parent===id&&n.port===port);}
// A block can become another kind if the new kind has room for what already grows from it. A second limb moves to the first outlet when that is the only one left.
function canRetype(design,id,type){const n=design.nodes.find(v=>v.id===id);if(!n||!TYPES[type])return false;const kids=design.nodes.filter(v=>v.parent===id).length;return kids<=outputCount({type});}
function retype(design,id,type){if(!canRetype(design,id,type))return false;const n=design.nodes.find(v=>v.id===id),was=n.type;if(was===type)return true;n.type=type;if(outputCount(n)===1)for(const v of design.nodes)if(v.parent===id)v.port=0;
 if(n.label===TYPES[was].label)n.label=TYPES[type].label;n.notes=null;return true;}
function freePorts(design){return design.nodes.flatMap(n=>Array.from({length:outputCount(n)},(_,port)=>({node:n.id,port}))).filter(v=>!occupied(design,v.node,v.port));}
function transform(p,origin,angle){const c=Math.cos(angle),s=Math.sin(angle);return point(origin.x+c*p.x-s*p.y,origin.y+s*p.x+c*p.y);}
// Each Voice leaf's straight twig (ext) is lengthened so the whole root-to-leaf pipe resonates at the leaf's final note, an octave or more lower when the path is already longer than that note's pipe.
// The twig stays printable (EXT_MAX), so when no octave of the wanted note fits, the leaf takes the nearest home-chord tone that does (C E G A in C; A C E in A minor, where a sixth would grate against the fifth); the score shows that tuned note.
const EXT_MAX=160;
function soundSpeed(design){return (331.3+.606*(design.temp??20))*1000;}
function tune(n,heading,distance,want,bore,c=343000,used=new Set()){const base=length(paths(n,heading,0)[0]),extFor=f=>c/(4*f)+10-.6*bore/2-distance-base,pc=x=>Music.midi(x.p,x.acc,want.key)%12,ok=c=>{const e=extFor(Music.hz(c.p,c.acc,want.key));return e>=0&&e<=EXT_MAX;},same=Array.from({length:6},(_,k)=>({p:want.p-7*k,acc:want.acc})),tones=[];if(!want.edited)for(let p=-35;p<=14;p++)if((Music.KEYS[want.key]?.minor?[0,2,4]:[0,2,4,5]).includes((p%7+7)%7))tones.push({p,acc:0});const far=c=>{const d=Math.log2(Music.hz(c.p,c.acc,want.key)/want.hz);return Math.abs(d-Math.round(d));};
 const fresh=x=>!used.has(pc(x)),reach=tones.filter(ok).sort((a,b)=>far(a)-far(b)),pick=want.edited?same.find(ok):same.find(x=>ok(x)&&fresh(x))||reach.find(fresh)||same.find(ok)||reach[0];if(pick)used.add(pc(pick));if(!pick){const e=extFor(Music.hz(same[same.length-1].p,want.acc,want.key));return {ext:clamp(e,0,EXT_MAX),hz:null,exact:false,scoreP:want.p};}const f=Music.hz(pick.p,pick.acc,want.key);return {ext:extFor(f),hz:f,exact:true,retuned:pick.acc!==want.acc||((pick.p-want.p)%7+7)%7!==0,scoreP:pick.p+7*Math.round((want.p-pick.p)/7)};}
function layout(design){const spread=spreadOf(design),used=new Set(),result=new Map(),notes=design.nodes.some(n=>n.type==='leaf')?Music.leafNotes(design):new Map();function visit(n){if(result.has(n.id))return result.get(n.id);const parent=n.parent?visit(design.nodes.find(v=>v.id===n.parent)):null;const port=parent?parent.outputs[n.port]:{point:point(0,0),angle:0,distance:0};if(!port)throw Error('Invalid connection');const tuned=n.type==='leaf'&&notes.has(n.id)?tune(n,port.angle,port.distance,notes.get(n.id),design.print.bore,soundSpeed(design),used):null,stiff=stiffness(design,n),ps=paths(n,port.angle,tuned?.ext||0,stiff,spread),world=ps.map(p=>p.map(v=>transform(v,port.point,port.angle)));const outputs=ps.map((p,i)=>{const d=direction(p),wd=transform(d,point(0,0),port.angle);return {point:world[i][world[i].length-1],angle:Math.atan2(-wd.x,wd.y),distance:port.distance+length(p)};});const item={node:n,tuned,ext:tuned?.ext||0,stiff,spread,paths:world,localPaths:ps,origin:port.point,angle:port.angle,outputs,distance:port.distance+length(ps[0])};result.set(n.id,item);return item;}for(const n of design.nodes)visit(n);return result;}
function newNode(type,parent=null,port=0,id){return {id:id||'n'+Math.random().toString(36).slice(2,10),type,parent,port,size:1,mirror:false,label:TYPES[type].label,note:'',seed:0,notes:null,variant:0,intensity:2,bloom:'none',beat:null,strand:null};}
// treeBy: who chose the kind of tree. 'story': a reader, for the story it read. 'you': the person, with the Tree button. '': nobody yet, so the app keeps the kind fitted to what the tree holds.
function empty(){return {version:2,title:'My tree',nodes:[],wind:{speed:5,gust:45,direction:0},print:{bore:14,wall:2.4,clearance:.3,bedX:220,bedY:220,bedZ:250,foliage:true,scale:1},tree:DEFAULT_TREE,treeBy:'',temp:20,octave:0,valve:'cascade',music:{key:'C',tempo:84}};}
// Put a block on an outlet. With insert, the block already there moves onto the new block's first outlet.
function place(design,type,at,label,note,rand=Math.random){const n=newNode(type,at.node,at.port,'n'+rand().toString(36).slice(2,10));if(label)n.label=label.slice(0,60);if(note)n.note=note.slice(0,600);if(at.insert){const child=design.nodes.find(c=>c.parent===at.node&&c.port===at.port);if(child){child.parent=n.id;child.port=0;}}design.nodes.push(n);return n;}
// An empty tree for a story that has been read: its title, its kind of tree and its music.
function plant(plan){const d=empty(),m=plan?.music||{};d.title=plan?.title||'My tree';const analysis=Narrative.normalize(plan?.analysis);if(analysis)d.analysis=analysis;if(plan?.form==='bonsai')d.form='bonsai';if(Object.hasOwn(STAGES,plan?.stage))d.stage=plan.stage;if(Object.hasOwn(TREES,plan?.tree)){d.tree=plan.tree;d.treeBy=plan.treeBy==='you'?'you':'story';}d.music={...d.music,...(Object.hasOwn(Music.KEYS,m.key)?{key:m.key}:{}),...(m.tempo?{tempo:m.tempo}:{}),...(Narrative.composition(m.composition)?{composition:Narrative.composition(m.composition)}:{}),...(Music.validTheme(m.theme)?{theme:m.theme}:{}),...(m.solo===true&&m.ensemble==='piano'?{solo:true}:{}),...(Music.validLead(m.ensemble,m.lead)?{lead:m.lead}:{}),.../* the ensemble the story's reader chose, or you did before growing; without one the tree fits its own */(Music.ENSEMBLES[m.ensemble]?{ensemble:m.ensemble,ensembleBy:m.ensembleBy==='you'?'you':'story'}:{}),...([2,4,8,16].includes(m.phrase)?{phrase:m.phrase}:{})};{const s=cleanScene(plan?.scene);if(Object.keys(s).length)d.scene=s;}
 const adapted=habitatTree(d.scene?.place||specialPlace(d.scene?.picture));
 if(adapted&&d.treeBy!=='you'){d.tree=adapted;d.treeBy='story';}
 return d;}
// A story's moments become blocks, starting at the outlet `start`. Each thread of life (the reader names them) grows its own branch: a new thread forks off the main stem at a Turning point.
// Pause and Voice-leaf moments end a path, so they grow as a side branch and the story keeps going; a friendship adds the friend's voice on its second outlet.
function grow(design,entries,start,rand){
 // Node IDs feed the score, and branch placement affects leaf tuning. Replay both
 // from the same musical idea on a fresh tree. Extensions still need new IDs.
 const identity=design.music?.composition?.identity;
 rand ??= !design.nodes.length && identity ? Music.rng('growth:'+identity) : Math.random;
 const thread=e=>String(e.thread||'life').trim().toLowerCase(),tips=new Map([[thread(entries[0]||{}),start]]),added=[],known=new Set(),isEnd=e=>e.type==='pause'||e.type==='leaf',cjk=e=>/[㐀-鿿]/.test((e.text||'')+(e.label||''));
 // Each moment keeps its place in the story (beat), so the music can follow the story whichever limb a moment grows on.
 const first=design.nodes.reduce((m,n)=>Math.max(m,(n.beat??-1)+1),design.nodes.length),put=(type,at,label,note,beat,th)=>{const n=place(design,type,at,label,note,rand);n.beat=beat;n.strand=strand(th);added.push(n.id);return n;};
 // ...and which thread of the story it belongs to (strand), so each thread can keep its own instrument. A story added to a tree carries on the strand it grows from, and its new threads are numbered after the ones already there.
 const strands=new Map(),held=design.nodes.find(n=>n.id===start?.node)?.strand;let next=design.nodes.reduce((k,n)=>Math.max(k,(n.strand??-1)+1),0);if(Number.isInteger(held))strands.set(thread(entries[0]||{}),held);const strand=th=>{if(!strands.has(th))strands.set(th,next++);return strands.get(th);};
 // A long story must fit the 48 blocks a tree holds: friends' leaves are the first thing left out.
 let need=design.nodes.length;{const seen=new Set([thread(entries[0]||{})]);for(const e of entries){need+=1+(isEnd(e)?1:0)+(e.type==='friendship'?1:0)+(seen.has(thread(e))?0:1);seen.add(thread(e));}}const lean=need>48;
 // The stem belongs to one thread at a time (main). When that thread has said its last, the next new thread carries the stem on instead of forking from it, so the tree keeps one leader and no fork is left with an empty arm.
 let main=thread(entries[0]||{}),at=start,count=0,last=null,cut=false;const more=(th,from)=>entries.slice(from).some(x=>thread(x)===th);
 for(const [i,e]of entries.entries()){if(design.nodes.length>45){cut=true;break;}const th=thread(e),beat=first+count;if(!tips.has(th)&&design.nodes.length){const base=tips.get(main)||freePorts(design)[0];if(!base)break;if(tips.has(main)&&!more(main,i)){tips.set(th,base);tips.delete(main);main=th;}else{const fork=put('branch',base,'Turning point','',beat,main);tips.set(main,{node:fork.id,port:0,insert:occupied(design,fork.id,0)});tips.set(th,{node:fork.id,port:1});}}at=tips.get(th)||freePorts(design)[0];if(!at)break;
  // A pause or a Voice leaf ends a path. If its thread goes on, it grows from a Turning point beside the path; if this is the thread's last word, it simply ends the limb.
  const end=isEnd(e),closing=end&&!at.insert&&!more(th,i+1)&&(th!==main||i===entries.length-1),n=put(end&&!closing?'branch':e.type,at,end&&!closing?'Turning point':e.label,end&&!closing?'':e.text,beat,th),shape=x=>{Object.assign(x,Narrative.event(e));x.intensity=e.intensity||2;x.bloom=e.bloom||'none';x.size={1:.85,2:1,3:1.2}[x.intensity];return x;};if(!end||closing)shape(n);
  if(closing){tips.delete(th);at=null;last=n;count++;continue;}
  if(end)shape(put(e.type,{node:n.id,port:1},e.label,e.text,beat,th));else if(e.type==='friendship'&&!lean){/* one leaf for each friend: a friend who returns is already singing */const who=(e.friend||'').trim().toLowerCase();if(!who||!known.has(who))put('leaf',{node:n.id,port:1},e.friend||(cjk(e)?'一位朋友':'A friend'),cjk(e)?'你的歌里，有他们的声音。':'Their voice in your song.',beat,th);if(who)known.add(who);}
  at={node:n.id,port:0,insert:occupied(design,n.id,0)};tips.set(th,at);last=n;count++;}
 arrange(design,added,rand);design.morphology=morphology(design);return {count,last,at,cut};}
// A tree whose every path has ended can still grow: its last ending moves onto the side arm of a new Turning point, and the path goes on from the other arm.
function reopen(design,rand=Math.random){const end=[...design.nodes].reverse().find(n=>n.parent&&outputCount(n)===0);if(!end||design.nodes.length>=48)return null;const fork=place(design,'branch',{node:end.parent,port:end.port,insert:true},'Turning point','',rand);fork.beat=end.beat;end.port=1;arrange(design,[fork.id],rand);return {node:fork.id,port:0};}
// Give each of the blocks `ids` a shape (variant) and a side (mirror) so that limbs keep clear of each other, a side limb stays on its own side of the stem it left, the crown is balanced and nothing grows into the ground.
// Blocks are settled from the root outward: each tries its six shapes and keeps the one with the most room around it and ahead of it. The whole tree is tried a few times and the try with the fewest limbs touching is kept. Blocks not in `ids` stay as they are.
function arrange(design,ids,rand=Math.random){const fresh=new Set(ids),order=[],ext=new Map(),CLEAR=40,GROUND=60;for(let level=design.nodes.filter(n=>!n.parent);level.length;level=level.flatMap(n=>design.nodes.filter(c=>c.parent===n.id)))order.push(...level);
 try{for(const [id,item]of layout(design))ext.set(id,item.ext);}catch{}const stiff=new Map(design.nodes.map(n=>[n.id,stiffness(design,n)]));
 // A straight twig is drawn with two points; for measuring room it is given a point every 8 mm, like a curved limb.
 const dense=p=>p.flatMap((v,i)=>{if(!i)return [v];const u=p[i-1],k=Math.ceil(Math.hypot(v.x-u.x,v.y-u.y)/8);return Array.from({length:k},(_,j)=>point(u.x+(v.x-u.x)*(j+1)/k,u.y+(v.y-u.y)*(j+1)/k));});
 const spread=spreadOf(design),shape=(n,port)=>{const ps=paths(n,port.angle,ext.get(n.id)||0,stiff.get(n.id),spread),world=ps.map(p=>dense(p.map(v=>transform(v,port.point,port.angle))));return {parent:n.parent,from:port.point,paths:world,outputs:ps.slice(0,outputCount(n)).map((p,i)=>{const d=direction(p),wd=transform(d,point(0,0),port.angle);return {point:world[i][world[i].length-1],angle:Math.atan2(-wd.x,wd.y)};})};},
  gap=(p,item,from)=>{let best=Infinity;for(const path of item.paths)for(let i=Math.floor(path.length*from);i<path.length;i++){const d=Math.hypot(p.x-path[i].x,p.y-path[i].y);if(d<best)best=d;}return best;};
 const attempt=noise=>{const placed=new Map(),home=new Map();let sum=0,tips=0;
  for(const n of order){const port=n.parent?placed.get(n.parent)?.outputs[n.port]:{point:point(0,0),angle:0};if(!port)continue;const options=!fresh.has(n.id)?[{variant:n.variant,mirror:n.mirror}]:n.type==='leaf'&&ext.get(n.id)>100?[{variant:1,mirror:false}]/* a long tuned twig stays straight, so the leaf still fits a print bed corner to corner */:[0,1,2].flatMap(variant=>[false,true].map(mirror=>({variant,mirror}))),side=home.get(n.id);let best=null;
   for(const o of options){const s=shape({...n,...o},port),own=s.paths.flatMap(p=>p.slice(Math.ceil(p.length*.3))),ends=s.paths.map(p=>p[p.length-1]);let cost=rand()*noise;
    // Room around the limb itself, then along the next 18 cm each outlet points at.
    const ahead=s.outputs.flatMap(out=>[60,120,180].map(k=>({p:point(out.point.x-Math.sin(out.angle)*k,out.point.y+Math.cos(out.angle)*k),w:14-k/20})));
    for(const [id,item]of placed){if(id===n.parent)continue;const from=item.parent===n.parent?.5:0;let d=Infinity;for(const p of own)d=Math.min(d,gap(p,item,from));if(d<CLEAR)cost+=40+160*(1-d/CLEAR);for(const a of ahead){const e=gap(a.p,item,from);if(e<CLEAR*1.4)cost+=a.w*(1-e/(CLEAR*1.4));}}
    for(const p of own)if(p.y<GROUND)cost+=(GROUND-p.y)*.5;for(const a of ahead)if(a.p.y<GROUND)cost+=(GROUND-a.p.y)*.08;
    // A side limb keeps to the side on which it left its stem, and no outlet turns back across it.
    if(side){let over=0;for(const p of [...own,...ahead.map(a=>a.p)])over=Math.max(over,-(p.x-side.x)*side.dir);if(over>15)cost+=45+over*.6;for(const out of s.outputs){const dx=-Math.sin(out.angle)*side.dir;if(dx<-.3)cost+=16*-dx;}}
    // An outlet should lead up and outward, and the whole crown should not lean to one side.
    for(const out of s.outputs)cost+=Math.max(0,Math.abs(out.angle)-1.15)*12;
    cost+=.15*Math.abs((sum+ends.reduce((t,p)=>t+p.x,0))/(tips+ends.length));
    if(!best||cost<best.cost)best={cost,o,s};}
   placed.set(n.id,{...best.s,o:best.o});for(const p of best.s.paths){sum+=p[p.length-1].x;tips++;}
   // Whatever grows from the second outlet lives on that outlet's side of the first; whatever grows from the first inherits this block's side.
   const [lead,arm]=best.s.outputs;for(const c of design.nodes)if(c.parent===n.id){if(c.port===1&&arm){const dir=Math.sign(arm.point.x-lead.point.x)||1;home.set(c.id,{x:port.point.x,dir});}else if(side)home.set(c.id,side);}}
  // Limbs that touch: two blocks that are not parent and child or siblings, closer than a pipe is wide.
  let touching=0;const items=[...placed];for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const [a,A]=items[i],[b,B]=items[j];if(A.parent===b||B.parent===a||A.parent&&A.parent===B.parent)continue;let d=Infinity;for(const path of A.paths)for(const p of path)d=Math.min(d,gap(p,B,0));if(d<22)touching++;}
  return {placed,touching};};
 let best=null;for(const noise of [.4,5,10,16,24]){const t=attempt(noise);if(!best||t.touching<best.touching)best=t;if(!best.touching)break;}
 for(const n of design.nodes){const p=best.placed.get(n.id);if(p){n.variant=p.o.variant;n.mirror=p.o.mirror;}}
 // The twig lengths are known for certain only now: any long one that came out bent is straightened.
 try{for(const [id,item]of layout(design))if(fresh.has(id)&&item.node.type==='leaf'&&item.ext>100)item.node.variant=1;}catch{}
 return design;}
function sample(){const d=empty();d.title='A life, still unfolding';const add=(type,parent,port=0,mirror=false)=>{const n=newNode(type,parent,port,'n'+(d.nodes.length+1));n.mirror=mirror;d.nodes.push(n);return n.id;};const a=add('growth',null),b=add('friendship',a),c=add('conflict',b,0),e=add('success',b,1),f=add('leaf',c),g=add('friendship',e),h=add('sadness',g,0,true),i=add('failure',g,1),j=add('hope',h,0,true),k=add('leaf',j),l=add('friendship',i),m=add('pause',l,0);d.morphology=morphology(d);return d;}
function validate(value){if(!value||value.version!==2||!Array.isArray(value.nodes)||value.nodes.length>48)throw Error('Choose a Dodona v2 JSON file with at most 48 blocks.');const d=empty();d.title=typeof value.title==='string'?value.title.slice(0,90):d.title;const ids=new Set();d.nodes=value.nodes.map(n=>{if(!n||typeof n.id!=='string'||!(/^[A-Za-z0-9_-]{1,60}$/).test(n.id)||ids.has(n.id)||!Object.hasOwn(TYPES,n.type))throw Error('Invalid or duplicate block.');ids.add(n.id);return {...Narrative.event(n),id:n.id,type:n.type,parent:typeof n.parent==='string'?n.parent:null,port:Number.isInteger(n.port)?n.port:0,size:clamp(Number(n.size)||1,.65,1.5),mirror:!!n.mirror,label:typeof n.label==='string'?n.label.slice(0,60):TYPES[n.type].label,note:typeof n.note==='string'?n.note.slice(0,600):'',seed:Number.isInteger(n.seed)&&n.seed>=0&&n.seed<1e6?n.seed:0,variant:[0,1,2].includes(n.variant)?n.variant:0,intensity:[1,2,3].includes(n.intensity)?n.intensity:2,bloom:BLOOMS.includes(n.bloom)?n.bloom:'none',beat:Number.isInteger(n.beat)&&n.beat>=0&&n.beat<1e4?n.beat:null,strand:Number.isInteger(n.strand)&&n.strand>=0&&n.strand<48?n.strand:null,notes:Music.validNotes(n.notes)?n.notes.map(x=>({p:x.p,acc:x.acc,len:x.len})):null};});if(d.nodes.length&&d.nodes.filter(n=>n.parent===null).length!==1)throw Error('A tree needs exactly one root.');const used=new Set();for(const n of d.nodes){if(n.parent){const p=d.nodes.find(v=>v.id===n.parent);if(!p||n.port<0||n.port>=outputCount(p))throw Error('A block is attached to a missing or closed port.');const key=n.parent+':'+n.port;if(used.has(key))throw Error('Two blocks occupy one port.');used.add(key);}const seen=new Set([n.id]);let p=n;while(p.parent){if(seen.has(p.parent))throw Error('The tree contains a connection cycle.');seen.add(p.parent);p=d.nodes.find(v=>v.id===p.parent);if(!p)break;}}
for(const [k,min,max] of [['speed',0,14],['gust',0,100],['direction',0,359]])d.wind[k]=clamp(Number(value.wind?.[k])||0,min,max);
if(typeof value.print?.separate==='boolean')d.print.separate=value.print.separate;
if(typeof value.print?.modules==='boolean')d.print.modules=value.print.modules;
if(value.print?.bank===true)d.print.bank=true;
if(typeof value.print?.wideLeaves==='boolean')d.print.wideLeaves=value.print.wideLeaves;
if(typeof value.print?.together==='boolean')d.print.together=value.print.together;
if(value.print?.picks&&typeof value.print.picks==='object'){
 const picks={};
 for(const [key,id] of Object.entries(value.print.picks)){
  if(/^[bf](base|root|t[0-2]|a\d|l\d_[0-2]|crown)$/.test(key)&&typeof id==='string'&&/^[LBTSVPRCGF](0[1-9]|1\d|2[0-5])$/.test(id))picks[key]=id;
 }
 if(Object.keys(picks).length)d.print.picks=picks;
}
if(['full','bonsai','wind'].includes(value.print?.shape))d.print.shape=value.print.shape;
if(Array.isArray(value.print?.colors)&&value.print.colors.length===3&&value.print.colors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))d.print.colors=value.print.colors.slice();
for(const [k,min,max] of [['bore',10,24],['wall',2,4],['clearance',.15,.6],['bedX',100,500],['bedY',100,500],['bedZ',100,600]])if(Number.isFinite(value.print?.[k]))d.print[k]=clamp(value.print[k],min,max);if(typeof value.print?.printer==='string')d.print.printer=value.print.printer.slice(0,60);d.print.foliage=value.print?.foliage!==false;d.print.scale=SCALES.some(s=>s.k===Number(value.print?.scale))?Number(value.print.scale):1;if(value.form==='bonsai')d.form='bonsai';if(Object.hasOwn(STAGES,value.stage))d.stage=value.stage;if(Object.hasOwn(TREES,value.tree))d.tree=value.tree;if(Object.hasOwn(TREES,value.beforeHabitat))d.beforeHabitat=value.beforeHabitat;/* a tree saved before treeBy existed keeps a kind someone must have picked; only the old default is open to fitting */d.treeBy=['you','story'].includes(value.treeBy)?value.treeBy:value.treeBy===undefined&&Object.hasOwn(TREES,value.tree)&&value.tree!==DEFAULT_TREE?'you':'';d.octave=clamp(Math.round(Number(value.octave)||0),-2,0);if(VALVES.includes(value.valve))d.valve=value.valve;{const m=Music.settings(value);d.music={key:m.key,tempo:m.tempo,...(m.chosen?{ensemble:m.ensemble,ensembleBy:value.music.ensembleBy==='story'?'story':'you'}:{}),...(m.phraseChosen?{phrase:m.phrase}:{}),...(Music.validTheme(value.music?.theme)?{theme:m.theme}:{}),...(m.solo?{solo:true}:{}),...(Music.validLead(m.ensemble,value.music?.lead)?{lead:value.music.lead}:{})};}const analysis=Narrative.normalize(value.analysis);if(analysis)d.analysis=analysis;const composition=Narrative.composition(value.music?.composition);if(composition)d.music.composition=composition;if(Number.isFinite(value.temp))d.temp=clamp(value.temp,-10,45);{const s=cleanScene(value.scene);if(Object.keys(s).length)d.scene=s;}d.morphology=morphology(d);return d;}
function note(f){const m=69+12*Math.log2(f/440),n=Math.round(m),names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];return {name:names[(n%12+12)%12]+(Math.floor(n/12)-1),cents:Math.round((m-n)*100)};}
// Keep the intended note in the digital score if a pipe cannot be tuned.
// Only exact pipes have a physical frequency and are reported as tuned.
function leafSteps(lay){return new Map([...lay.values()].filter(i=>i.tuned?.scoreP!==undefined).map(i=>[i.node.id,i.tuned.scoreP]));}
function resonance(item,design){const r=design.print.bore/2;return soundSpeed(design)/(4*(Math.max(20,item.distance-10)+.6*r));}
// Joints come in standard sizes (S..3XL, outer collar radius in mm) so clips are interchangeable like LEGO parts.
const JOINTS=[12.5,16,20,24,28,32],JOINT_NAMES=['S','M','L','XL','2XL','3XL'];
function joint(r){const i=JOINTS.findIndex(j=>j>=r-1e-9);const k=i<0?JOINTS.length-1:i;return {radius:JOINTS[k],name:JOINT_NAMES[k]};}
function joints(node,settings,g){const min=settings.bore/2+settings.wall*2+settings.clearance,R=settings.bore/2+settings.wall;return {inlet:joint(Math.max(min,g?.in||0)),outlets:Array.from({length:outputCount(node)},(_,i)=>joint(Math.max(min,g?.out?.[i]||R)))};}
// Pipe-model taper: a limb is as thick as the tips it carries. Only the outer wall grows; bore and connector stay standard.
const SPIGOT=12;
function tips(design,id,port){const child=design.nodes.find(n=>n.parent===id&&n.port===port);if(!child)return 1;let t=0;for(let i=0;i<outputCount(child);i++)t+=tips(design,child.id,i);return t||1;}
function remaining(design,node,lay){const item=lay.get(node.id);if(!item)return 0;return Math.max(...item.localPaths.map((p,i)=>{const child=i<outputCount(node)?design.nodes.find(n=>n.parent===node.id&&n.port===i):null;return length(p)+(child?remaining(design,child,lay):0);}));}
function girth(design,node,settings=design.print,lay=layout(design)){const R=settings.bore/2+settings.wall,item=lay.get(node.id),rad=(t,rem)=>R*Math.min(3.2,Math.sqrt(t)*(1+.6*rem/(rem+200))),open=outputCount(node),arms=(item?.localPaths||paths(node)).map((p,i)=>{const child=i<open?design.nodes.find(n=>n.parent===node.id&&n.port===i):null;return {tips:i<open?tips(design,node.id,i):1,after:child?remaining(design,child,lay):0,L:length(p)};}),total=open?arms.reduce((a,b)=>a+b.tips,0):1,inR=rad(total,remaining(design,node,lay));return {R,in:inR,out:open?arms.map(a=>rad(a.tips,a.after)):[],arms,rad,heading:item?.angle||0,ext:item?.ext||0,stiff:item?.stiff||0,spread:item?.spread??SPREAD};}
function tubes(node,settings,g){const R=settings.bore/2+settings.wall,rIn=g?.in||R,open=outputCount(node)>0;return paths(node,g?.heading,g?.ext,g?.stiff,g?.spread).map((points,i)=>{const s=[0];for(let j=1;j<points.length;j++)s.push(s[j-1]+Math.hypot(points[j].x-points[j-1].x,points[j].y-points[j-1].y));const L=s[s.length-1],rOut=open?g?.out?.[i]||R:R,arm=g?.arms?.[i],own=arm?at=>g.rad(arm.tips,arm.after+L-at):()=>R,B=outputCount(node)>1?.25*L:0;return {points,s,L,open,rOut,radius:arm?at=>at<B?rIn+(own(B)-rIn)*at/B:own(at):()=>R};});}
function componentBounds(node,settings,g){const ps=paths(node,g?.heading,g?.ext,g?.stiff,g?.spread),j=joints(node,settings,g),flange=Math.max(j.inlet.radius,...j.outlets.map(o=>o.radius))+2,R=Math.max(settings.bore/2+settings.wall,g?.in||0,...(g?.out||[]),flange),outer=flange;let minX=-outer,maxX=outer,minY=-12,maxY=0;for(const p of ps)for(const v of p){minX=Math.min(minX,v.x-R);maxX=Math.max(maxX,v.x+R);minY=Math.min(minY,v.y-R);maxY=Math.max(maxY,v.y+R);}return {minX,maxX,minY,maxY,width:maxX-minX,depth:maxY-minY,height:outer*2};}
// Note valve: the wind is cut on and off so each voice speaks as a note (fast onset, short decay, rest) instead of a drone.
const VALVES=['off','pulse','cascade'],VALVE={attack:.06,hold:.7,release:.25,rest:.5},VALVE_PERIOD=VALVE.attack+VALVE.hold+VALVE.release+VALVE.rest;
function valveGate(t){const {attack,hold,release}=VALVE,u=(t%VALVE_PERIOD+VALVE_PERIOD)%VALVE_PERIOD,s=x=>x*x*(3-2*x),onset=u<attack+.1;if(u<attack)return {gate:s(u/attack),onset};if(u<attack+hold)return {gate:1,onset};if(u<attack+hold+release)return {gate:s(1-(u-attack-hold)/release),onset};return {gate:0,onset};}
// Straight parts print standing on their socket; every bent tube is split at the bore centre plane so no support ever forms inside the air channel.
function printPlan(node,g,p){const upright=node.type==='pause'||node.type==='growth'&&Math.abs(g?.heading||0)<1e-6;if(!upright)return 'split';if(p&&componentBounds(node,p,g).depth*(p.scale||1)>p.bedZ)return 'split';return 'upright';}
function printBounds(node,settings,g){const b=componentBounds(node,settings,g);return printPlan(node,g,settings)==='upright'?{...b,depth:b.height,height:b.depth}:{...b,height:b.height/2};}
function bedFit(bounds,p){return (bounds.width<=p.bedX&&bounds.depth<=p.bedY||bounds.width<=p.bedY&&bounds.depth<=p.bedX||bedDiagonal(bounds,p))&&bounds.height<=p.bedZ;}
// A long, narrow part that fits neither way round still fits turned 45 degrees, corner to corner.
function bedDiagonal(bounds,p){return !(bounds.width<=p.bedX&&bounds.depth<=p.bedY||bounds.width<=p.bedY&&bounds.depth<=p.bedX)&&(bounds.width+bounds.depth)/Math.SQRT2<=Math.min(p.bedX,p.bedY);}
// Render in growth space. Transform every point, including shared sockets and
// ornaments, with the same smooth field. Print lengths and tuning stay in mm.
function growthForm(design,place,height,stage){
 const first=design.nodes.filter(n=>n.type!=='branch').sort((a,b)=>(a.beat??0)-(b.beat??0))[0];
 const bonsai=design.form==='bonsai';
 const cliff=!bonsai&&(place==='cliff'||['mountain','desert','meadow','shore'].includes(place)&&
  (['failure','conflict'].includes(first?.type)||first?.tension>=.74||place==='mountain'&&design.tree==='spruce'));
 let [width,rise,bow]=({juniper:[1.08,.88,.23],sequoia:[.6,1.64,.014],cypress:[.34,1.38,.02],baobab:[1.28,.81,.07],
  banyan:[1.46,.88,.12],palm:[.42,1.32,.25],olive:[1.19,.85,.18],magnolia:[.96,.95,.07],
  jacaranda:[1.3,.91,.11],lemon:[.92,.76,.09],tideglass:[1.37,.85,.19],ember:[1.08,.98,.23],litmus:[1.14,1.03,.29],alien:[1.1,1.13,.16],spruce:[.52,1.48,.025],cedar:[1.09,1.15,.055],
  acacia:[1.39,.78,.16],mangrove:[1.24,.79,.14],
  jungle:[1.03,1.39,.08],willow:[1.1,.91,.12],birch:[.76,1.18,.06]})[design.tree]||[1,1,.075];
 if(stage==='sapling'){width*=.57;rise*=.57;bow*=.68;}
 if(stage==='dying'){rise*=.91;bow*=1.44;}
 if(bonsai){width*=.69;rise*=.48;bow=.11;}
 const H=Math.max(1,height),h=Math.max(.5,H*rise),lean=cliff?.83:0;
 const point=(x,y)=>{
  const f=y/H,t=Math.max(0,f),bend=1-Math.exp(-y*1.55);
  // Stretch the lower bole and crowd the high internodes. A cliff stem
  // reaches away from the rock, then turns back toward overhead light.
  const extension=design.tree==='jungle'||design.tree==='acacia'?.46:design.tree==='spruce'?.23:.11;
  const training=bonsai?.24*Math.min(H,5)*Math.sin(f*8)*Math.exp(-1.2*t)*bend:0;
   const arc=design.tree==='palm'?.17*H*t*(1.6-t):0;
   const spiral=design.tree==='alien'?Math.min(1.35,H*.16)*bend:0;
  return [training+arc+spiral*Math.sin(9*f)+x*width*(1+extension*(t-.45))+lean*bend+bow*Math.sin(4.7*f)*Math.min(1,H/4),
   y*rise*(1+extension*(1-Math.min(1,t)))+.043*h*Math.sin(6.28*f)*(.5+bow),
   bow*Math.min(2,H*.36)*Math.sin(5*f+x*.8)+spiral*(Math.cos(9*f)-1)*.68];
 };
 return {point,cliff,bonsai,stilt:!bonsai&&design.tree==='mangrove'};
}

return {morphology,growthForm,habitatTree,DISTRICTS,VARIANTS,variationFor,variationSet,sceneDetails,weatherFor,WEATHER,TIMES,canPlace,isBonsai,PLACES,SEASONS,SKIES,STYLES,ARCHITECTURES,settlementOf,landscapeOf,specialPlace,PARTS,SPOTS,TONES,setOf:SETOF,mood,fitScene,sceneOf,canRetype,retype,crownTraits,growthStage,STAGES,TREES,DEFAULT_TREE,LEAVES,LEAF_MM,SPRAY,sprayKind,spray,foliagePlan,assembly,SCALES,scaleOf,printSize,TYPES,clamp,paths,length,direction,outputCount,descendants,occupied,freePorts,transform,newNode,place,plant,grow,reopen,arrange,stiffness,empty,sample,validate,layout,note,resonance,componentBounds,bedFit,bedDiagonal,BLOOMS,JOINTS,JOINT_NAMES,joint,joints,VALVES,VALVE_PERIOD,valveGate,printPlan,printBounds,SPIGOT,girth,tubes,leafSteps,EXT_MAX};
});
