/* Example stories, already read into moments, so the whole path (story → tree → music) can be tried with no AI key.
   Keep the reading, key, tempo, ensemble and lead instrument here. Leave notes, themes and phrase lengths to the current composer when the tree grows. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeExamples=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const EXAMPLES=[
{id:'rowing',name:'Come up laughing',blurb:'A grandfather’s team photo brings a rower back to the river after a painful season.',
 text:"The first time I sat in a rowing shell, I flipped it within thirty seconds and came up laughing in the cold river. I started training every morning at five, learning to move with seven other people as one body. That winter my erg times barely improved, and I was cut from the varsity boat while my best friend Maya made it. I was jealous of her and we stopped talking for weeks. My coach, Mr. Ortiz, pulled me aside and told me my stroke was strong but my mind quit before my legs did. I spent the spring doing extra pieces alone, hating every minute and every split. In June my grandfather, who drove me to every regatta, passed away, and for a month I didn't want to row at all. Maya came to my house with his old team photo and asked me to come back. At the fall head race we rowed in the same boat for the first time and finished second, a minute faster than ever before. Now I coach the novice rowers on Saturday mornings, and when one of them flips a boat, I tell them to come up laughing.",
 plan:{title:'Come Up Laughing',scene:{place:'lake',season:'spring',sky:'clear'},tree:'willow',treeReason:'A life on the river: cut, grieving, and never broken.',music:{key:'D',tempo:96,ensemble:'band',lead:68}},
 entries:[
  {type:'growth',label:'Flipped in thirty seconds',text:'The first time I sat in a rowing shell, I flipped it within thirty seconds and came up laughing in the cold river.',thread:'rowing',intensity:2,bloom:'flowers',reason:'a joyful, clumsy beginning'},
  {type:'growth',label:'Five a.m. mornings',text:'I started training every morning at five, learning to move with seven other people as one body.',thread:'rowing',intensity:1,bloom:'leaves',reason:'steady training'},
  {type:'failure',label:'Cut from varsity',text:'That winter my erg times barely improved, and I was cut from the varsity boat while my best friend Maya made it.',thread:'rowing',intensity:3,bloom:'none',reason:'rejection from the boat'},
  {type:'conflict',label:'Jealous of Maya',text:'I was jealous of her and we stopped talking for weeks.',thread:'Maya',intensity:2,bloom:'none',reason:'jealousy and silence'},
  {type:'friendship',label:'Mr. Ortiz, honestly',text:'My coach, Mr. Ortiz, pulled me aside and told me my stroke was strong but my mind quit before my legs did.',friend:'Mr. Ortiz',thread:'rowing',intensity:2,bloom:'none',reason:'a coach who told the truth'},
  {type:'conflict',label:'Extra pieces, alone',text:'I spent the spring doing extra pieces alone, hating every minute and every split.',thread:'rowing',intensity:2,bloom:'none',reason:'pushing through alone'},
  {type:'sadness',label:'Grandfather',text:"In June my grandfather, who drove me to every regatta, passed away, and for a month I didn't want to row at all.",thread:'family',intensity:3,bloom:'none',reason:'grief'},
  {type:'hope',label:'Maya at the door',text:'Maya came to my house with his old team photo and asked me to come back.',thread:'Maya',intensity:2,bloom:'flowers',reason:'a friend reaching out'},
  {type:'success',label:'Second place, together',text:'At the fall head race we rowed in the same boat for the first time and finished second, a minute faster than ever before.',thread:'rowing',intensity:3,bloom:'fruit',reason:'a result earned together'},
  {type:'leaf',label:'Come up laughing',text:'Now I coach the novice rowers on Saturday mornings, and when one of them flips a boat, I tell them to come up laughing.',thread:'rowing',intensity:2,bloom:'flowers',reason:'her voice today'}]},
{id:'kitchens',name:'Two kitchens',blurb:'A child moves from Chengdu to Ohio and tries to recreate a grandmother’s dumplings.',
 text:"When I was nine we left my grandmother's kitchen in Chengdu, where I had learned to fold dumplings standing on a stool. In our new apartment in Ohio nothing smelled right, and I ate lunch alone for most of fourth grade. I stopped speaking Chinese at school because a boy laughed at my accent. My mother worked nights, so I started cooking dinner for my little brother from memory. The first dumplings fell apart in the pot and we ate the soup anyway. In seventh grade Ms. Alvarez asked everyone to bring a dish from home, and my classmates lined up twice for mine. I started a cooking club with my friend Dani, who taught me her abuela's tamales in return. Last summer I flew back and cooked for my grandmother in her kitchen, and she said my folds were better than hers. Now I write every recipe down in two languages so that neither kitchen is lost.",
 plan:{title:'Two Kitchens',scene:{place:'meadow',season:'autumn',sky:'golden'},tree:'ginkgo',form:'bonsai',treeReason:"A ginkgo small enough to keep near the kitchen table carries a grandmother's memory between two homes.",music:{key:'F',tempo:80,ensemble:'folk',lead:22}},
 entries:[
  {type:'growth',label:"Grandmother's kitchen",text:"When I was nine we left my grandmother's kitchen in Chengdu, where I had learned to fold dumplings standing on a stool.",thread:'home',intensity:2,bloom:'leaves',reason:'where it began'},
  {type:'sadness',label:'Lunch alone',text:'In our new apartment in Ohio nothing smelled right, and I ate lunch alone for most of fourth grade.',thread:'school',intensity:2,bloom:'none',reason:'loneliness in a new place'},
  {type:'conflict',label:'Hiding my Chinese',text:'I stopped speaking Chinese at school because a boy laughed at my accent.',thread:'school',intensity:2,bloom:'none',reason:'shame against belonging'},
  {type:'growth',label:'Dinner for my brother',text:'My mother worked nights, so I started cooking dinner for my little brother from memory.',thread:'home',intensity:2,bloom:'leaves',reason:'quiet responsibility'},
  {type:'failure',label:'Dumplings fell apart',text:'The first dumplings fell apart in the pot and we ate the soup anyway.',thread:'home',intensity:1,bloom:'none',reason:'a small failure, taken lightly'},
  {type:'success',label:'They lined up twice',text:'In seventh grade Ms. Alvarez asked everyone to bring a dish from home, and my classmates lined up twice for mine.',thread:'school',intensity:3,bloom:'fruit',reason:'being seen'},
  {type:'friendship',label:'Cooking club with Dani',text:"I started a cooking club with my friend Dani, who taught me her abuela's tamales in return.",friend:'Dani',thread:'school',intensity:2,bloom:'flowers',reason:'a friend who trades recipes'},
  {type:'success',label:'Better folds than hers',text:'Last summer I flew back and cooked for my grandmother in her kitchen, and she said my folds were better than hers.',thread:'home',intensity:3,bloom:'fruit',reason:'pride, come full circle'},
  {type:'leaf',label:'Two languages',text:'Now I write every recipe down in two languages so that neither kitchen is lost.',thread:'home',intensity:2,bloom:'leaves',reason:'her voice today'}]},
{id:'persimmon',name:'院子里的柿子树',blurb:'外公教我拉二胡。多年后，我在柿子树下为他演奏，又把琴艺传给邻居家的孩子。',
 text:'小时候，我在外婆的院子里长大，院子中间有一棵柿子树。六岁那年，外公教我拉二胡，我每天放学后练一个小时。第一次上台比赛，我紧张得拉错了好几个音，没有获奖。那年冬天外公生病住院。我很久没有碰二胡。同桌小雨拉着我加入了学校的民乐团，我们成了最好的朋友。初三那年，我们的合奏在市里得了一等奖。外公出院那天，我在柿子树下为他拉了一首《良宵》。现在我每个周末教邻居家的孩子拉琴，告诉他们拉错了也没关系。',
 plan:{title:'院子里的柿子树',scene:{place:'courtyard',season:'autumn',sky:'golden'},tree:'persimmon',treeReason:'院子中间的那棵柿子树。',music:{key:'G',tempo:72,ensemble:'silk',lead:110}},
 entries:[
  {type:'growth',label:'外婆的院子',text:'小时候，我在外婆的院子里长大，院子中间有一棵柿子树。',thread:'家',intensity:2,bloom:'leaves',reason:'开始的地方'},
  {type:'growth',label:'跟外公学二胡',text:'六岁那年，外公教我拉二胡，我每天放学后练一个小时。',thread:'二胡',intensity:2,bloom:'leaves',reason:'日复一日的练习'},
  {type:'failure',label:'第一次比赛',text:'第一次上台比赛，我紧张得拉错了好几个音，没有获奖。',thread:'二胡',intensity:2,bloom:'none',reason:'失利'},
  {type:'sadness',label:'外公住院',text:'那年冬天外公生病住院。',thread:'家',intensity:3,bloom:'none',reason:'担心与难过'},
  {type:'pause',label:'放下二胡',text:'我很久没有碰二胡。',thread:'二胡',intensity:2,bloom:'none',reason:'停了下来'},
  {type:'friendship',label:'小雨和民乐团',text:'同桌小雨拉着我加入了学校的民乐团，我们成了最好的朋友。',friend:'小雨',thread:'二胡',intensity:2,bloom:'flowers',reason:'把我拉回来的朋友'},
  {type:'success',label:'合奏一等奖',text:'初三那年，我们的合奏在市里得了一等奖。',thread:'二胡',intensity:3,bloom:'fruit',reason:'一起得到的成果'},
  {type:'hope',label:'柿子树下的《良宵》',text:'外公出院那天，我在柿子树下为他拉了一首《良宵》。',thread:'家',intensity:3,bloom:'flowers',reason:'团圆与希望'},
  {type:'leaf',label:'教孩子们拉琴',text:'现在我每个周末教邻居家的孩子拉琴，告诉他们拉错了也没关系。',thread:'二胡',intensity:2,bloom:'leaves',reason:'现在的声音'}]},
{"id": "lasttrain", "name": "The last train", "blurb": "A bass player takes the last train home after the band falls apart.", "text": "I was fourteen when I carried a double bass, taller than I was, up four flights to our apartment in the city. Dee from the next building played trumpet on her fire escape, and we started playing across the street to each other. At nineteen we got a Thursday night at a bar downtown, and the room went quiet when we played. The drummer wanted to tour and Dee wanted to stay, and one night they shouted on the street until the taxi drivers stared. I took a job in a hotel lobby, playing to people who were waiting for something else. For a year the bass stayed in its case behind the door. Then one night on the last subway home I heard a trumpet two cars down, and I knew the tune. Dee and I play Thursdays again, in a smaller bar, to people who came to listen. When a kid asks me how to start, I say: open the window and play it across the street.", "plan": {"title": "The Last Train", "scene": {"style": "real", "place": "shore", "season": "summer", "sky": "night"}, "tree": "maple", "treeReason": "A life of changes: from one stage, one street and one self to the next.", "music": {"key": "Gm", "tempo": 108, "ensemble": "jazz", "lead": 56}}, "entries": [{"type": "growth", "label": "A bass too big to carry", "text": "I was fourteen when I carried a double bass, taller than I was, up four flights to our apartment in the city.", "thread": "music", "intensity": 2, "bloom": "leaves", "reason": "a beginning"}, {"type": "friendship", "label": "Dee on the fire escape", "text": "Dee from the next building played trumpet on her fire escape, and we started playing across the street to each other.", "thread": "Dee", "intensity": 2, "bloom": "flowers", "reason": "a friend found through music", "friend": "Dee"}, {"type": "success", "label": "First night at the bar", "text": "At nineteen we got a Thursday night at a bar downtown, and the room went quiet when we played.", "thread": "music", "intensity": 3, "bloom": "fruit", "reason": "a first real stage"}, {"type": "conflict", "label": "The band splits", "text": "The drummer wanted to tour and Dee wanted to stay, and one night they shouted on the street until the taxi drivers stared.", "thread": "Dee", "intensity": 3, "bloom": "none", "reason": "the band pulls apart"}, {"type": "failure", "label": "Playing to nobody", "text": "I took a job in a hotel lobby, playing to people who were waiting for something else.", "thread": "music", "intensity": 2, "bloom": "none", "reason": "music nobody hears"}, {"type": "pause", "label": "The bass in its case", "text": "For a year the bass stayed in its case behind the door.", "thread": "music", "intensity": 2, "bloom": "none", "reason": "he stops playing"}, {"type": "hope", "label": "A trumpet on the subway", "text": "Then one night on the last subway home I heard a trumpet two cars down, and I knew the tune.", "thread": "Dee", "intensity": 2, "bloom": "flowers", "reason": "a sign that it is not over"}, {"type": "success", "label": "Thursdays again", "text": "Dee and I play Thursdays again, in a smaller bar, to people who came to listen.", "thread": "music", "intensity": 2, "bloom": "fruit", "reason": "the music comes back"}, {"type": "leaf", "label": "Play it across the street", "text": "When a kid asks me how to start, I say: open the window and play it across the street.", "thread": "music", "intensity": 2, "bloom": "leaves", "reason": "his voice today"}]},
{"id": "lighthouse", "name": "The keeper's daughter", "blurb": "A daughter keeps the lighthouse burning through a winter of grief.", "text": "I grew up in the lighthouse on the headland, where my father kept the lamp and I counted ships. Every dusk he let me carry the oil up the stairs, and told me which captain was which. The winter I was sixteen he fell ill, and the doctor could not cross the ice for nine days. He died in February, and we buried him in the snow above the harbour. For three nights I could not climb the stairs, and the lamp stayed dark. On the fourth night a storm came up and I heard a ship's bell out past the rocks. I climbed the stairs and lit the lamp with his matches. I am the keeper now, and it has not been dark one night since.", "plan": {"title": "The Keeper's Daughter", "scene": {"style": "russian", "place": "shore", "season": "winter", "sky": "snow"}, "tree": "pine", "treeReason": "Staying green through the hardest season, alone on a headland.", "music": {"key": "Dm", "tempo": 60, "ensemble": "quartet", "lead": 40}}, "entries": [{"type": "growth", "label": "The light on the headland", "text": "I grew up in the lighthouse on the headland, where my father kept the lamp and I counted ships.", "thread": "home", "intensity": 2, "bloom": "leaves", "reason": "childhood"}, {"type": "friendship", "label": "Lamp oil and stories", "text": "Every dusk he let me carry the oil up the stairs, and told me which captain was which.", "thread": "father", "intensity": 2, "bloom": "none", "reason": "a father and daughter", "friend": "Father"}, {"type": "sadness", "label": "The winter he fell ill", "text": "The winter I was sixteen he fell ill, and the doctor could not cross the ice for nine days.", "thread": "father", "intensity": 3, "bloom": "none", "reason": "illness"}, {"type": "sadness", "label": "The funeral in the snow", "text": "He died in February, and we buried him in the snow above the harbour.", "thread": "father", "intensity": 3, "bloom": "none", "reason": "death"}, {"type": "pause", "label": "The lamp unlit", "text": "For three nights I could not climb the stairs, and the lamp stayed dark.", "thread": "home", "intensity": 2, "bloom": "none", "reason": "grief stops everything"}, {"type": "conflict", "label": "The storm", "text": "On the fourth night a storm came up and I heard a ship's bell out past the rocks.", "thread": "home", "intensity": 3, "bloom": "none", "reason": "danger and a choice"}, {"type": "hope", "label": "I lit it", "text": "I climbed the stairs and lit the lamp with his matches.", "thread": "home", "intensity": 3, "bloom": "flowers", "reason": "she takes up the light"}, {"type": "leaf", "label": "Still burning", "text": "I am the keeper now, and it has not been dark one night since.", "thread": "home", "intensity": 2, "bloom": "leaves", "reason": "her voice today"}]},
{"id": "summit", "name": "The north ridge", "blurb": "Four hundred metres from the summit, a climbing team must decide whether to turn back.", "text": "For ten years a photograph of the north ridge hung over my desk. We trained for three seasons, the four of us, on smaller mountains in worse weather. Tenzing, who had been up twice, agreed to rope with us. On the ninth day we reached camp three, higher than any of us had stood. That night the storm came over the ridge like an army, and the tent poles sang. At dawn two of us wanted the summit and two wanted to go down, and nobody would say it first. We turned back four hundred metres below the top. From the valley the ridge was clear and white, as if nothing had happened there. All four of us walked out. Tenzing said that is the only summit that counts. The photograph is still over my desk. I like it better now.", "plan": {"title": "The North Ridge", "scene": {"style": "russian", "place": "cliff", "season": "autumn", "sky": "storm"}, "tree": "oak", "treeReason": "Endurance, and the people who lean on it.", "music": {"key": "Em", "tempo": 84, "ensemble": "orchestra", "lead": 60}}, "entries": [{"type": "hope", "label": "A photograph of the ridge", "text": "For ten years a photograph of the north ridge hung over my desk.", "thread": "mountain", "intensity": 2, "bloom": "none", "reason": "a long ambition"}, {"type": "growth", "label": "Three seasons of training", "text": "We trained for three seasons, the four of us, on smaller mountains in worse weather.", "thread": "team", "intensity": 2, "bloom": "leaves", "reason": "preparation"}, {"type": "friendship", "label": "Tenzing ties in", "text": "Tenzing, who had been up twice, agreed to rope with us.", "thread": "team", "intensity": 2, "bloom": "flowers", "reason": "a guide joins", "friend": "Tenzing"}, {"type": "success", "label": "Camp three", "text": "On the ninth day we reached camp three, higher than any of us had stood.", "thread": "mountain", "intensity": 3, "bloom": "fruit", "reason": "a height won"}, {"type": "conflict", "label": "The storm on the ridge", "text": "That night the storm came over the ridge like an army, and the tent poles sang.", "thread": "mountain", "intensity": 3, "bloom": "none", "reason": "the mountain turns on them"}, {"type": "conflict", "label": "Go on or go down", "text": "At dawn two of us wanted the summit and two wanted to go down, and nobody would say it first.", "thread": "team", "intensity": 3, "bloom": "none", "reason": "the team divided"}, {"type": "failure", "label": "We turned back", "text": "We turned back four hundred metres below the top.", "thread": "mountain", "intensity": 3, "bloom": "none", "reason": "the summit is given up"}, {"type": "sadness", "label": "Looking up from the valley", "text": "From the valley the ridge was clear and white, as if nothing had happened there.", "thread": "mountain", "intensity": 2, "bloom": "none", "reason": "regret"}, {"type": "success", "label": "All four of us", "text": "All four of us walked out. Tenzing said that is the only summit that counts.", "thread": "team", "intensity": 3, "bloom": "fruit", "reason": "everyone lives"}, {"type": "leaf", "label": "The photograph stays", "text": "The photograph is still over my desk. I like it better now.", "thread": "mountain", "intensity": 2, "bloom": "leaves", "reason": "his voice today"}]},
{"id": "clocks", "name": "The room of soft clocks", "blurb": "In a desert dream, a staircase leads nowhere and a clock loses its shape.", "text": "Last night I dreamed of a door standing by itself in the desert, and I opened it. Inside was a staircase, and at the top of it a light like morning. I climbed for an hour, alone, and found I was below where I had begun. On a table lay my mother's kitchen clock, soft as cloth, sliding toward the edge. I tried to call out, and there was no sound at all. I caught the clock and it ran through my hands like water. Then I saw a window, and through it my own room, and myself asleep. I woke, and went to the kitchen, and wound the clock.", "plan": {"title": "The Room of Soft Clocks", "scene": {"style": "real", "place": "desert", "season": "summer", "sky": "golden"}, "tree": "birch", "treeReason": "A thin pale tree alone on cleared ground, where a dream begins.", "music": {"key": "Am", "tempo": 66, "ensemble": "piano", "lead": 0}}, "entries": [{"type": "growth", "label": "A door in the sand", "text": "Last night I dreamed of a door standing by itself in the desert, and I opened it.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "the dream begins"}, {"type": "hope", "label": "The staircase", "text": "Inside was a staircase, and at the top of it a light like morning.", "thread": "dream", "intensity": 2, "bloom": "flowers", "reason": "something promised"}, {"type": "conflict", "label": "The stairs that turn", "text": "I climbed for an hour, alone, and found I was below where I had begun.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "the dream turns on itself"}, {"type": "sadness", "label": "My mother's clock", "text": "On a table lay my mother's kitchen clock, soft as cloth, sliding toward the edge.", "thread": "dream", "intensity": 3, "bloom": "none", "reason": "time and loss"}, {"type": "pause", "label": "No sound at all", "text": "I tried to call out, and there was no sound at all.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "silence"}, {"type": "failure", "label": "It ran through my hands", "text": "I caught the clock and it ran through my hands like water.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "what cannot be held"}, {"type": "hope", "label": "The window", "text": "Then I saw a window, and through it my own room, and myself asleep.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "a way back"}, {"type": "leaf", "label": "I wound the clock", "text": "I woke, and went to the kitchen, and wound the clock.", "thread": "dream", "intensity": 2, "bloom": "leaves", "reason": "waking"}]},
{"id": "channel", "name": "Forty-one subscribers", "blurb": "Three friends keep making videos for an empty audience until one reaches a teacher.", "text": "In tenth grade I started filming science experiments on my phone, with a tripod made of textbooks. Sam did the editing and Priya did the voice, because my voice shook. Our first video got six views, and four of them were us. Someone at school posted that it was the most boring thing online, and the whole classroom saw it. We made one a week anyway, all winter, in the classroom after school. In March a teacher in Lagos wrote that she showed our video to her class of sixty. We have forty-one subscribers now, and we know most of their names. If your voice shakes, press record anyway.", "plan": {"title": "Forty-One Subscribers", "scene": {"style": "anime", "place": "meadow", "season": "spring", "sky": "clear"}, "tree": "cherry", "treeReason": "Youth, and moments that pass quickly.", "music": {"key": "A", "tempo": 116, "ensemble": "song", "lead": 4}}, "entries": [{"type": "growth", "label": "A phone and a tripod", "text": "In tenth grade I started filming science experiments on my phone, with a tripod made of textbooks.", "thread": "channel", "intensity": 1, "bloom": "leaves", "reason": "a small start"}, {"type": "friendship", "label": "Sam and Priya", "text": "Sam did the editing and Priya did the voice, because my voice shook.", "thread": "friends", "intensity": 2, "bloom": "flowers", "reason": "friends join in", "friend": "Sam"}, {"type": "failure", "label": "Six views", "text": "Our first video got six views, and four of them were us.", "thread": "channel", "intensity": 2, "bloom": "none", "reason": "nobody watches"}, {"type": "conflict", "label": "The comment", "text": "Someone at school posted that it was the most boring thing online, and the whole classroom saw it.", "thread": "school", "intensity": 2, "bloom": "none", "reason": "mockery"}, {"type": "growth", "label": "One a week anyway", "text": "We made one a week anyway, all winter, in the classroom after school.", "thread": "channel", "intensity": 2, "bloom": "leaves", "reason": "persistence"}, {"type": "success", "label": "The teacher in Lagos", "text": "In March a teacher in Lagos wrote that she showed our video to her class of sixty.", "thread": "channel", "intensity": 3, "bloom": "fruit", "reason": "it reaches someone"}, {"type": "hope", "label": "Forty-one", "text": "We have forty-one subscribers now, and we know most of their names.", "thread": "channel", "intensity": 2, "bloom": "flowers", "reason": "a small real audience"}, {"type": "leaf", "label": "Press record", "text": "If your voice shakes, press record anyway.", "thread": "channel", "intensity": 2, "bloom": "flowers", "reason": "her voice today"}]}
];
// The scene of each example as the app's own reader read it from the story text: style, place, season, sky, the set (the things of the story that stand around the tree, from TreeModel.PARTS) and the setting in words.
// Nothing here was written by hand: rerun the reader on the texts above to replace them.
const SCENES={
 "channel": {
  "style": "anime",
  "place": "meadow",
  "season": "spring",
  "sky": "clear",
  "picture": "A present-day school classroom after hours, opened onto a small green yard in early spring. Near the front-left stands a blackboard on its easel, with a pile of textbooks stacked at its foot like a makeshift tripod. Late afternoon, the sky clear after winter, soft bright light coming low across the grass. Painted in a light, hopeful anime manner suited to a plain-spoken story of school friends.",
  "set": [
   {"part":"blackboard","at":"front-left","tone":"green"},
   {"part":"books","at":"front-left"}
  ]
 },
 "lighthouse": {
  "style": "real",
  "place": "shore",
  "season": "winter",
  "sky": "snow",
  "picture": "A rocky northern headland above a small frozen harbour in winter, some time in the past. A white lighthouse stands far off to the right, its beam turning through the falling snow at nightfall. Snow lies deep on the slope and the sea below is dark, the only warmth the steady lamp. Painted in a sober, lyrical realist manner, plain and quiet like a remembered true account.",
  "set": [
   {"part":"lighthouse","at":"far-right","tone":"white"}
  ]
 },
 "lasttrain": {
  "style": "real",
  "place": "city",
  "season": "spring",
  "sky": "night",
  "picture": "A city street in the present day at night, between two old brick apartment buildings. Recessed windows glow above shopfronts, connected pavements and a small planted square; taller offices rise behind the apartment blocks. The air is cool and still after dusk, with warm yellow light spilling from glass onto the dark street. Painted in a realistic, intimate manner, plain and lyrical like a late-night memory told to a friend.",
  "set": [
   {"part":"bench","at":"left","tone":"wood"}
  ]
 },
 "rowing": {
  "style": "real",
  "place": "river",
  "season": "autumn",
  "sky": "golden",
  "picture": "A riverbank in present-day America on a cool autumn morning. A wooden rowing boat floats at the end of a small jetty to the front-left, oars resting across it. Low golden sunlight slants over the water and the turning grass, mist lifting off the river. Painted realistically, in a warm, plain, quietly hopeful contemporary manner.",
  "set": [
   {"part":"boat","at":"front-left","tone":"wood"},
   {"part":"pier","at":"front-left","tone":"wood"}
  ]
 },
 "summit": {
  "style": "real",
  "place": "cliff",
  "season": "winter",
  "sky": "clear",
  "picture": "A high Himalayan valley below a snow-white ridge, the morning after a storm. A single tent stands to the left, its poles still, with a stone cairn beside it marking the way down. The sky has cleared to a cold blue, snow lies fresh on the slopes and early sun touches the summit. Painted realistically, in a plain, quiet manner suited to a calm first-person memoir.",
  "set": [
   {"part":"tent","at":"left","tone":"yellow"},
   {"part":"cairn","at":"left","tone":"grey"}
  ]
 },
 "kitchens": {
  "style": "qinglu",
  "place": "bamboo",
  "season": "autumn",
  "sky": "golden",
  "picture": "Bamboo shelters a family table behind a home in Chengdu. A small ginkgo bonsai stands in a pottery tray in the autumn sunlight. To the front-right stands a laid table with steaming bowls and two stools, and beside it a small wooden stool. Warm golden light slants low through still air, catching the steam as it rises. Painted in a soft blue-green Chinese landscape manner, lyrical and gentle, like a long family memory.",
  "set": [
   {"part":"meal","at":"front-right","tone":"wood"},
   {"part":"stool","at":"front-right","tone":"wood"}
  ]
 },
 "persimmon": {
  "style": "qinglu",
  "place": "courtyard",
  "season": "autumn",
  "sky": "golden",
  "picture": "A grandmother's courtyard in a Chinese town, present day, late autumn afternoon. A small wooden stool stands to the front-left, waiting for someone to sit and play; behind on the right, a low grey house wall with a lit window. Soft golden light falls across swept brick and grey tiles, the air still and warm. Painted in the blue-green landscape tradition, gentle and lyrical, like a remembered scroll of family and home.",
  "set": [
   {"part":"stool","at":"front-left","tone":"wood"},
   {"part":"window","at":"back-right","tone":"grey"}
  ]
 },
 "clocks": {
  "style": "real",
  "place": "desert",
  "season": "spring",
  "sky": "night",
  "picture": "An empty desert of pale sand at the edge of dawn, still and windless, the sky dark blue fading at the horizon. To the left a lone wooden doorway stands ajar with soft morning light behind it; to the right a table holds a clock melting over its edge. Long cool shadows lie across the dunes. Painted as a surrealist dream, smooth and uncanny, time bending quietly.",
  "set": [
   {"part":"doorway","at":"left","tone":"wood"},
   {"part":"softclock","at":"right"}
  ]
 }
};
for(const e of EXAMPLES)if(SCENES[e.id])e.plan.scene=SCENES[e.id];
// Curated whole-story readings. These are editorial interpretations of the
// supplied texts, with exact evidence, not output attributed to an AI reader.
const READINGS={
 rowing:{
  centralIdea:'Resilience becomes generous when the rower learns to return with other people and passes that welcome on to beginners.',
  protagonist:'The rower telling the story.',
  desire:'Earn a place in the boat and feel capable; after loss, find a reason to row again.',
  obstacle:'Rejection becomes jealousy and isolating effort; the grandfather’s death then takes away the desire to row.',
  stakes:'The narrator could lose both a friendship and the activity that connected them with their grandfather.',
  turningPoint:'Maya arrives with the grandfather’s team photo and asks the narrator to return; the later shared race shows that invitation was accepted.',
  resolution:'The narrator now coaches novices and repeats the opening invitation to come up laughing.',
  transformation:'A beginner’s instinctive joy, narrowed by comparison and grief, returns as a deliberate way of caring for others.',
  motifs:[{image:'Coming up laughing',meaning:'The opening accident returns as a teaching principle: mistakes can invite another attempt.'},{image:'The shared boat',meaning:'Moving as one body answers the period of jealous, solitary effort.'},{image:'The old team photo',meaning:'Memory becomes an invitation back into company.'}],
  evidence:[['centralIdea',9],['desire',1],['obstacle',2],['obstacle',6],['stakes',3],['turningPoint',7],['resolution',9],['transformation',0]],
  composition:{identity:'A shared rowing pulse survives rivalry and grief, then returns as an invitation for someone else to begin.',gesture:'rocking',development:'Establish a buoyant call and answer. Break its shared pulse during jealousy, thin it to a held line in grief, and let a second voice invite the theme back. Recall the opening gently in the teaching coda.',ending:'transformed'},
  moments:[
   ['setup',.12,'Meet a first mistake with laughter.','Joy precedes comparison and supplies the idea the ending will recover.'],
   ['desire',.28,'Train to move with the crew as one body.','The personal ambition depends on learning a shared rhythm.'],
   ['pressure',.68,'Continue seeking a place in the varsity boat.','Maya’s selection turns improvement into painful comparison.'],
   ['consequence',.77,'The wish to succeed collides with loyalty to Maya.','Jealousy costs the narrator the friendship’s easy companionship.'],
   ['pressure',.62,'Hear why strength alone has not been enough.','The coach redirects the problem toward the narrator’s response to difficulty.'],
   ['consequence',.74,'Try to answer the setback through extra effort.','Isolated work intensifies strain without repairing the relationship.'],
   ['pressure',.94,'Grief makes continuing to row feel impossible.','The loss threatens the meaning of rowing, beyond any race result.'],
   ['turn',.63,'Maya asks the narrator to return with a shared memory.','A relationship offers a way back that solitary effort could not provide.'],
   ['consequence',.37,'Row with Maya again.','Their improvement matters as something earned together.'],
   ['resolution',.16,'Help novices begin again after mistakes.','The opening laughter becomes a gift the narrator can pass on.']
  ]},
 kitchens:{
  centralIdea:'Belonging grows through sharing an inherited practice, so a new home can enlarge a cultural identity instead of replacing it.',
  protagonist:'The child who moves from Chengdu to Ohio and learns to cook across two homes.',
  desire:'Care for a younger brother, find acceptance at school, and keep the grandmother’s kitchen alive in a new place.',
  obstacle:'Migration brings loneliness; mockery of the narrator’s accent makes hiding Chinese feel easier than sharing it.',
  stakes:'Seeking acceptance could sever the narrator’s language and food from the people and memories that give them meaning.',
  turningPoint:'Classmates come back for a second helping of the dish brought from home; what had marked the narrator as different becomes something worth sharing.',
  resolution:'The narrator writes recipes in two languages to preserve both kitchens.',
  transformation:'Concealment gives way to exchange: the narrator can receive Dani’s family recipes and carry their own inheritance forward.',
  motifs:[{image:'Dumpling folds',meaning:'A learned gesture carries family memory across distance, including imperfect attempts.'},{image:'Two languages',meaning:'The ending keeps both homes in use rather than choosing one.'},{image:'A shared meal',meaning:'Food changes cultural difference from a source of shame into reciprocal care.'}],
  evidence:[['centralIdea',8],['protagonist',0],['desire',3],['obstacle',2],['stakes',8],['turningPoint',5],['resolution',8],['transformation',6]],
  composition:{identity:'One remembered kitchen melody learns to answer a second voice while keeping its original shape.',gesture:'circling',development:'Begin with a warm returning phrase. Leave space around it during displacement, keep a small pulse through imperfect cooking, and introduce a responding line when the food is shared. End with both lines present.',ending:'transformed'},
  moments:[
   ['setup',.2,'Carry the grandmother’s learned gestures into a new home.','The kitchen is a practice and relationship, not simply a location.'],
   ['pressure',.56,'Find familiarity and companionship after the move.','The new place offers neither the old smells nor an easy social place.'],
   ['pressure',.84,'Avoid the humiliation attached to speaking Chinese.','Belonging appears to demand hiding part of the narrator’s identity.'],
   ['desire',.57,'Feed the younger brother while their mother works.','A family responsibility gives the remembered kitchen a new use.'],
   ['consequence',.49,'Make dinner even when the dumplings fail.','Eating the soup allows imperfect practice to continue.'],
   ['turn',.33,'Bring a dish from home into the classroom.','Classmates value the very inheritance the narrator had concealed.'],
   ['consequence',.24,'Share cooking and learn Dani’s family recipes in return.','Acceptance becomes reciprocal exchange.'],
   ['consequence',.18,'Cook for the grandmother who first taught the skill.','The return confirms a living inheritance that can change and grow.'],
   ['resolution',.12,'Preserve the recipes in both languages.','Both homes remain part of one continuing practice.']
  ]},
 persimmon:{
  centralIdea:'拉琴的意义从不出错、拿奖，转向一起演奏、陪伴亲人，并把允许犯错的勇气传给孩子。',
  protagonist:'在外婆院子里长大、跟外公学二胡的叙述者。',
  desire:'把二胡拉好；后来重新找到与朋友合奏、为外公演奏的意义。',
  obstacle:'第一次比赛的紧张与失利，加上外公住院，让叙述者长时间放下二胡。',
  stakes:'如果一直停下，跟外公学来的技艺和通过音乐维系的陪伴也会中断。',
  turningPoint:'小雨拉着叙述者加入学校民乐团，演奏从一个人面对失误变成与朋友一起参与。',
  resolution:'叙述者教邻居家的孩子拉琴，并告诉他们拉错也没关系。',
  transformation:'曾因错音受挫的人，开始把音乐作为陪伴，也给下一位初学者留下犯错的空间。',
  motifs:[{image:'柿子树下',meaning:'童年的场所后来成为为外公演奏的地方，让成长回到最初的关系中。'},{image:'错音',meaning:'从比赛里的挫败，转为教学中可以被接纳的一部分。'},{image:'二胡与合奏',meaning:'外公传下的技艺，通过朋友重新接续，最后传给孩子。'}],
  evidence:[['centralIdea',8],['protagonist',0],['desire',1],['obstacle',2],['obstacle',4],['stakes',1],['turningPoint',5],['resolution',8],['transformation',7]],
  composition:{identity:'一段从外公那里学来的旋律，经过停顿，被合奏接住，再传给孩子。',gesture:'leaping',development:'用清楚、留有呼吸的五声性主题开篇。比赛失利后打断乐句，住院和停琴处缩减织体；小雨出现时让回应声部进入。结尾重现主题，保留亲切的空间，不把获奖写成唯一高潮。',ending:'transformed'},
  moments:[
   ['setup',.12,'在熟悉的院子与家人相伴。','柿子树是后来重返的关系与场所。'],
   ['desire',.3,'跟外公学习，把琴练好。','每天的练习建立技艺，也建立代际联系。'],
   ['pressure',.67,'想在第一次比赛中把曲子拉好。','紧张造成错音，让努力与结果发生冲突。'],
   ['pressure',.88,'牵挂生病住院的外公。','家庭的担忧加深了演奏之外的压力。'],
   ['consequence',.76,'暂时没有再拿起二胡。','失利与担忧之后，音乐的联系停了下来。'],
   ['turn',.46,'接受小雨的邀请，加入民乐团。','朋友让重新开始成为可以一起做的事。'],
   ['consequence',.28,'与伙伴完成合奏。','成果属于共同演奏的人，而不是独自避免错音。'],
   ['consequence',.19,'为出院的外公演奏《良宵》。','技艺回到亲人的陪伴中，回应最初的学习。'],
   ['resolution',.1,'让孩子敢于尝试，也允许他们拉错。','从外公接过的音乐变成传给下一代的鼓励。']
  ]},
 lasttrain:{
  centralIdea:'Music recovers its purpose as a conversation between people, even when the stage becomes smaller.',
  protagonist:'The city bass player remembering a partnership with Dee.',
  desire:'Make music with someone who answers and for people who listen.',
  obstacle:'The band’s incompatible plans break the partnership; paid playing without an attentive audience leads to a year of silence.',
  stakes:'Playing could become empty work, or disappear from the narrator’s life entirely.',
  turningPoint:'A familiar trumpet tune on the last subway interrupts the year of silence; the next scene returns the narrator and Dee to playing together.',
  resolution:'They play Thursdays in a smaller bar for listeners who came for the music, and the narrator invites a beginner to start a musical conversation.',
  transformation:'A promising public stage yields to disconnection, then to a deliberately modest setting whose value is mutual listening.',
  motifs:[{image:'The open window',meaning:'The simplest beginning is an offered phrase with room for another person’s answer.'},{image:'The bass in its case',meaning:'Silence is the cost of losing musical connection.'},{image:'The familiar trumpet tune',meaning:'Recognition makes the possibility of shared music audible again.'}],
  evidence:[['centralIdea',7],['desire',1],['obstacle',3],['stakes',5],['turningPoint',6],['resolution',7],['transformation',8]],
  composition:{identity:'A bass-and-trumpet conversation loses its answer, then returns in a smaller, more attentive room.',gesture:'hesitant',development:'Let short calls leave space for replies. Build the first public performance, interrupt that exchange at the argument, and strip the hotel passage toward silence. Bring back the recognisable call before restoring the ensemble; finish intimately.',ending:'transformed'},
  moments:[
   ['setup',.19,'Bring the double bass into everyday city life.','The instrument is physically demanding before a musical partnership exists.'],
   ['desire',.22,'Answer Dee’s trumpet across the street.','Music first matters as a conversation.'],
   ['consequence',.29,'Play together for a room that listens.','The public stage fulfils the promise of that first exchange.'],
   ['pressure',.92,'Keep a band whose members want different futures.','Touring and staying pull the partnership apart.'],
   ['consequence',.72,'Continue working as a musician.','Employment preserves the activity but removes the shared attention.'],
   ['pressure',.79,'Playing has stopped; the story states no further motive for the silence.','The instrument’s closed case makes the loss of connection concrete.'],
   ['turn',.48,'Attend to a tune recognised on the subway.','A musical answer becomes imaginable again; the trumpet player is not identified here.'],
   ['consequence',.2,'Play with Dee for people who choose to listen.','A smaller room offers the relationship the larger career path had lost.'],
   ['resolution',.12,'Help a beginner start by playing to another person.','The ending passes on the original window-to-window invitation.']
  ]},
 lighthouse:{
  centralIdea:'Keeping the light becomes a way to carry grief into responsibility for other people, without undoing the loss.',
  protagonist:'The lighthouse keeper’s daughter, who becomes the keeper.',
  desire:'Stay connected with her father’s shared work; when a storm arrives, restore the light for a ship near the rocks.',
  obstacle:'Her father’s illness and death leave her unable to climb the stairs, while isolation prevents timely medical help.',
  stakes:'The dark lighthouse can no longer guide ships through dangerous water; continuing her father’s work also requires facing the place of their shared life.',
  turningPoint:'Hearing a ship’s bell in the storm, she climbs the stairs and lights the lamp with her father’s matches.',
  resolution:'She becomes the keeper and maintains the light every night.',
  transformation:'The child who helped carry oil becomes the person who can keep the light for strangers while bearing her father’s absence.',
  motifs:[{image:'The stairs',meaning:'An ordinary route shared with the father becomes a barrier in grief and then an action she can take.'},{image:'His matches',meaning:'The father’s material trace enables a new act of care.'},{image:'The lamp',meaning:'Its continuity answers the loss through responsibility, not through a claim that grief has ended.'}],
  evidence:[['centralIdea',6],['desire',1],['obstacle',2],['obstacle',4],['stakes',5],['turningPoint',6],['resolution',7],['transformation',1]],
  composition:{identity:'A descending memory becomes a sustained light: grief stays audible beneath the act of keeping watch.',gesture:'falling',development:'Give the quartet a long, quiet shared line. Widen the rests when the stairs cannot be climbed, concentrate the storm’s pressure, and let the remembered line support a renewed pulse at the lighting of the lamp. End steadily without a triumphant major-key conversion.',ending:'transformed'},
  moments:[
   ['setup',.17,'Learn the lighthouse world by watching ships beside her father.','The lamp first belongs to a shared childhood.'],
   ['desire',.23,'Take part in the father’s evening work.','Carrying the oil turns affection into a repeated practical action.'],
   ['pressure',.78,'Wait for medical help that cannot cross the ice.','Isolation makes the illness harder to answer.'],
   ['consequence',.95,'Face the father’s death and burial.','The central loss cannot be reversed by what follows.'],
   ['pressure',.86,'Grief makes climbing the stairs impossible.','Private loss leaves the public light unlit.'],
   ['pressure',1,'Respond to a ship heard beyond the rocks.','Another person’s danger makes continued inaction consequential.'],
   ['turn',.7,'Light the lamp using her father’s matches.','Memory becomes a means of acting for someone else.'],
   ['resolution',.38,'Keep the light burning every night.','Sustained responsibility carries the grief forward without erasing it.']
  ]},
 summit:{
  centralIdea:'Judgment changes the meaning of achievement: bringing everyone home becomes a greater success than reaching the summit.',
  protagonist:'The narrator and climbing team, with Tenzing as their experienced companion.',
  desire:'Reach the north ridge’s summit after a decade of imagining it and three seasons of preparation.',
  obstacle:'A severe storm makes continuing dangerous, while divided ambitions make the decision to retreat difficult to voice.',
  stakes:'The team’s safe return is set against the narrator’s long-held image of success.',
  turningPoint:'The team turns back four hundred metres below the top.',
  resolution:'Everyone walks out, and the narrator still keeps the photograph but values it differently.',
  transformation:'An image of a place to conquer becomes a reminder of sound judgment and the people who returned.',
  motifs:[{image:'The photograph',meaning:'The unchanged object frames a changed standard of success.'},{image:'The rope',meaning:'The ambition binds people whose safety must matter together.'},{image:'The clear ridge',meaning:'The mountain’s indifference leaves the human decision to supply the story’s meaning.'}],
  evidence:[['centralIdea',8],['desire',0],['obstacle',4],['obstacle',5],['stakes',8],['turningPoint',6],['resolution',9],['transformation',9]],
  composition:{identity:'An ascending expedition theme earns its resolution by turning back, so descent becomes purposeful rather than defeated.',gesture:'rising',development:'Build the ascending figure through preparation and altitude. Tighten the ensemble at the storm and suspend its expected arrival at the divided decision. Reverse the direction at the retreat, then recall the photograph’s theme with a calmer, grounded ending.',ending:'transformed'},
  moments:[
   ['desire',.28,'Reach the ridge imagined for ten years.','The photograph establishes the original standard of achievement.'],
   ['setup',.36,'Prepare together for the expedition.','Shared effort gives the ambition weight.'],
   ['setup',.3,'Climb roped with an experienced companion.','The goal depends on trust as well as aspiration.'],
   ['consequence',.54,'Reach ground higher than the team has stood before.','Progress makes abandoning the summit more costly emotionally.'],
   ['pressure',.91,'Weather the storm at altitude.','The physical conditions change the terms of the ambition.'],
   ['pressure',1,'Decide whether the summit is worth continuing toward.','Unspoken disagreement threatens the shared decision.'],
   ['turn',.76,'Choose to descend before reaching the top.','The team acts on a different measure of success.'],
   ['consequence',.42,'Look back at the ridge from the valley.','Its apparent calm does not invalidate the decision made in danger.'],
   ['consequence',.24,'Count success in the people who walked out.','Tenzing names the value their decision protected.'],
   ['resolution',.15,'Keep the photograph with a changed understanding.','The ambition is reinterpreted rather than erased.']
  ]},
 clocks:{
  centralIdea:'After a dream frustrates control over time and direction, a small waking act of care offers a foothold without explaining the dream away.',
  protagonist:'The narrator moving through a dream and then waking in their own home.',
  desire:'Reach the light, make a sound, and catch the familiar clock as the dream takes those possibilities away.',
  obstacle:'The staircase reverses progress, the voice produces no sound, and the clock cannot keep its shape.',
  stakes:'Within the dream the narrator loses orientation and the ability to hold a familiar object; the text does not establish a real-world bereavement or danger.',
  turningPoint:'A window reveals the narrator’s own room and sleeping self, shifting attention from impossible control inside the dream toward waking.',
  resolution:'The narrator wakes, goes to the kitchen, and winds the clock.',
  transformation:'An impossible attempt to hold time gives way to one possible act of tending an ordinary object; the dream’s larger meaning remains open.',
  motifs:[{image:'The soft kitchen clock',meaning:'A familiar household object becomes unstable; its association with the mother does not prove that she has died.'},{image:'Stairs and morning light',meaning:'Apparent progress fails to bring the promised arrival.'},{image:'Door and window',meaning:'The doorway admits the dream; the window allows the narrator to see a different frame around it.'}],
  evidence:[['centralIdea',7],['protagonist',0],['desire',5],['obstacle',2],['obstacle',4],['stakes',5],['turningPoint',6],['resolution',7],['transformation',7]],
  composition:{identity:'A piano phrase circles below its promised arrival until a simple repeated gesture becomes possible.',gesture:'circling',development:'Let an opening figure repeatedly miss its expected landing. Stretch its rhythm around the soft clock, interrupt it at the failed call, then restate a small fragment plainly after the window. Leave the harmony open enough to preserve the dream’s ambiguity.',ending:'open'},
  moments:[
   ['setup',.22,'Open the door found in the desert.','A chosen threshold admits a world with unstable rules.'],
   ['desire',.34,'Move toward the light at the top of the stairs.','The dream offers a seemingly clear direction.'],
   ['pressure',.7,'Keep climbing toward that promised arrival.','Effort reverses progress instead of completing it.'],
   ['pressure',.79,'Attend to the familiar clock sliding toward an edge.','The instability reaches an object from ordinary family life.'],
   ['pressure',.88,'Call out for a response.','Even the voice cannot produce an effective action.'],
   ['pressure',.96,'Catch the clock before it falls.','Trying to hold it exposes another impossible form of control.'],
   ['turn',.54,'Look through the window at the sleeping self.','The narrator can see a frame beyond the dream’s immediate demands.'],
   ['resolution',.32,'Wind the kitchen clock after waking.','A limited practical action replaces the impossible dream task.']
  ]},
 channel:{
  centralIdea:'The value of making something lies in reaching and helping real people, and courage can mean recording while the voice still shakes.',
  protagonist:'The student narrator making science videos with Sam and Priya.',
  desire:'Make science experiments into videos and find people who will watch them.',
  obstacle:'A shaking voice, almost no outside views, and public mockery make continuing socially difficult.',
  stakes:'The friends could stop sharing their work before discovering whom it might help.',
  turningPoint:'The friends keep making one video a week despite the mockery; the teacher’s later response reveals the value that their persistence made possible.',
  resolution:'Their audience remains small but personal, and the narrator encourages another hesitant maker to press record anyway.',
  transformation:'Attention shifts from a discouraging count of views to identifiable people who use the work; confidence no longer has to precede action.',
  motifs:[{image:'The shaking voice',meaning:'The final invitation accepts fear instead of requiring it to vanish.'},{image:'The textbook tripod',meaning:'Making begins with available means and shared effort.'},{image:'Six views, sixty students, forty-one names',meaning:'Numbers acquire meaning through actual people rather than scale alone.'}],
  evidence:[['centralIdea',7],['protagonist',0],['desire',0],['obstacle',1],['obstacle',3],['stakes',4],['turningPoint',4],['turningPoint',5],['resolution',6],['transformation',7]],
  composition:{identity:'A tentative repeated pickup becomes a dependable weekly groove, valued for the people who answer it.',gesture:'hesitant',development:'Start with a small, slightly interrupted hook and add complementary voices as the friends join. Keep the hook recognisable through the mockery and weekly repetition. At the teacher’s response, broaden the answer rather than simply making everything louder; end as an invitation.',ending:'transformed'},
  moments:[
   ['desire',.27,'Share science experiments using a phone and available books.','Making starts before ideal equipment or confidence arrives.'],
   ['setup',.39,'Let friends contribute editing and a steadier voice.','Cooperation makes the narrator’s hesitation workable.'],
   ['pressure',.6,'Reach people beyond the makers themselves.','The first view count offers little evidence of an audience.'],
   ['pressure',.89,'Keep making despite public embarrassment.','Mockery turns low attention into a social cost.'],
   ['turn',.68,'Make a video each week anyway.','The group chooses a practice before it receives reassurance.'],
   ['consequence',.3,'Discover that a class is learning from their work.','The teacher’s response changes how the earlier effort can be valued.'],
   ['consequence',.18,'Know the people in a modest audience.','A small count can hold meaningful relationships.'],
   ['resolution',.14,'Invite someone else to record even with a shaking voice.','The opening vulnerability becomes permission to act.']
  ]}
};
// Each line is both the source sentence and the evidence for its moment.
function addStory(id,name,blurb,plan,reading,lines){
 const entries=lines.map(([type,label,text,role,tension,reason,thread='work',friend])=>({
  type,label,text,role,tension,reason,thread,intensity:tension>.7?3:tension>.32?2:1,
  bloom:type==='hope'?'flowers':type==='success'?'fruit':'leaves',...(friend?{friend}:{})
 }));
 READINGS[id]={...reading,evidence:[['obstacle',0],['desire',1],['stakes',2],['turningPoint',3],['transformation',4],['resolution',5]],
  moments:lines.map(([,label,,role,tension,reason])=>[role,tension,reason,label+'. '+reason])};
 EXAMPLES.unshift({id,name,blurb,text:entries.map(e=>e.text).join(' '),plan:{title:name,...plan},entries});
}
// Field stories pair a named location with six quoted moments. Keep their
// source sentences intact so a pasted story and a library selection agree.
const fieldProps={
 west:['fence','cairn'],waste:['fence','signpost'],apocalypse:['streetlamp','boat'],liminal:['suitcase','lamp'],
 town:['clock','suitcase'],mountain:['signpost','bench'],zen:['stool'],sunflowers:['chair','bench'],
 salt:['stone','signpost'],canyon:['stool','tent'],mesa:['desk','chair'],arch:['bench','books'],
 hoodoos:['flag'],dunes:['suitcase','cairn'],crater:['lamp','chair','books'],quarry:['stone','bench'],
 scree:['signpost'],cornice:['lantern'],fjord:['pier'],stacks:['desk','lamp'],
 islands:['table','stool'],gorge:['bicycle','stone'],reef:['cairn'],aqueduct:['clock','stone']
};
function fieldStory(place,name,blurb,protagonist,[variant,season,weather,time,style],
 [tree,stage,treeReason],[ensemble,lead,key,tempo,gesture,ending,development],lines){
 const roles=['setup','desire','pressure','turn','consequence','resolution'];
 const [start,want,risk,turn,change,end]=lines;
 const music={ensemble,lead,key,tempo,...(ensemble==='piano'?{solo:true}:{})};
 const set=fieldProps[place].map((part,i)=>({part,at:['back-right','left','back'][i]}));
 const scene={place,season,weather,time,style,set,picture:treeReason+' '+blurb+' '+start[2],...(variant?{variant}:{})};
 addStory('field-'+place,name,blurb,{
  tree,stage,treeReason,scene,music,...(place==='zen'?{form:'bonsai'}:{})
 },{
  centralIdea:blurb,protagonist,obstacle:start[2],desire:want[2],stakes:risk[2],
  turningPoint:turn[2],transformation:change[2],resolution:end[2],
  motifs:[{image:start[1],meaning:start[3]},{image:end[1],meaning:end[3]}],
  composition:{identity:development,gesture,ending,development}
 },lines.map(([type,label,text,reason,tension],i)=>[type,label,text,roles[i],tension,reason]));
}
fieldStory('west','The bell on the mare','A runaway mare leads a reluctant guide back to the open range.','The youngest hand on a cattle drive.',
 ['wild','summer','sandstorm','golden','russian'],
 ['acacia','dying','The old crown leans away from the dust like a rider sheltering a small flame.'],
 ['folk',40,'G',106,'marching','transformed','Let the fiddle trade a brisk hoofbeat for the unsteady ring of a bell.'],[
 ['failure','The empty halter','On my first day in charge I lost the lead mare in a wall of red dust.','Face the cost of being in charge.',.72],
 ['hope','A clean record','I rode out alone to find her before the others noticed.','Prove I could manage alone.',.43],
 ['conflict','Buried tracks','The wind covered her tracks and I could no longer see our wagons.','Find a way back before dark.',.96],
 ['growth','The dinner bell','I swallowed my pride and rang the brass dinner bell for help.','Ask the whole camp to listen.',.68],
 ['success','Three replies','Two riders answered from the ridge and a third, smaller bell rang in the wash.','Recognise the sound of the mare.',.26],
 ['leaf','A little brass bell','She still wears that little bell, and these days I ride beside her.','Share the work of leading.',.16]
]);
fieldStory('waste','The colour of litmus','A daughter tests the water her father once pronounced clean.','A field chemist returning to an abandoned plant.',
 ['lagoon','autumn','rain','dawn','real'],
 ['cypress','dying','An old cypress marks the height the poisoned water used to reach.'],
 ['chamber',73,'Cm',78,'hesitant','open','Break a high flute call into small questions and leave the final one unanswered.'],[
 ['sadness','A green tide line','The waste lagoon behind our old refinery left a green line across the kitchen door.','Remember what the water touched.',.58],
 ['hope','His signature','I came back to prove that the last water report my father signed was right.','Recover trust in his work.',.33],
 ['conflict','Red paper','The test strip went red while children waited for the gate to open.','Keep the children out of the water.',.95],
 ['growth','The padlock','I locked the gate and pinned my results over his signature.','Choose the result I could defend.',.79],
 ['failure','The call','My brother put the phone down before I could tell him why.','Accept the rift at home.',.7],
 ['leaf','Two test strips','Each dawn I bring two strips in case he wants to try one himself.','Leave room for a second witness.',.41]
]);
fieldStory('apocalypse','Channel nine','A rooftop broadcast brings a flooded neighbourhood back within earshot.','The last operator of a community radio station.',
 ['flood','winter','storm','night','anime'],
 ['willow','dying','Low branches reach down toward the windows of the drowned street.'],
 ['song',27,'Em',118,'leaping','resolved','Send three bright guitar notes across a gap and gather the replies into one refrain.'],[
 ['failure','A dead transmitter','When the river took the lower city, our radio station went silent.','Find the limit of the old equipment.',.76],
 ['hope','Roll call','I wanted to hear every block answer the evening roll call again.','Reconnect the streets.',.36],
 ['conflict','One battery','There was only enough charge for a minute on the air.','Spend the minute where it matters.',.93],
 ['growth','Open channel','I cut the news bulletin and read out the frequency of my pocket radio.','Give the neighbours a way to answer.',.66],
 ['success','Kitchen voices','Someone on the roof of the bakery asked who needed a loaf.','Make space for practical kindness.',.29],
 ['leaf','Channel nine','Now the whole district meets on channel nine at supper.','Keep an ordinary ritual alive.',.15]
]);
fieldStory('liminal','Every exit says home','A night courier finds company on a road that keeps repeating.','A courier working the night route.',
 ['highway','autumn','mist','night','photo'],
 ['maple','dying','A bent maple is the one landmark the driver can recognise in the fog.'],
 ['jazz',57,'Gm',82,'circling','open','Circle the same low trombone note, shifting the entrance on each return.'],[
 ['failure','A bent tree','I passed the same bent tree on an empty highway three times in an hour.','Notice the loop in the road.',.52],
 ['hope','The last parcel','I wanted to deliver the last parcel and sleep in my own bed.','Finish the night route.',.27],
 ['conflict','No turnings','The fuel light came on and every exit sign said Home.','Avoid running out in the fog.',.88],
 ['pause','Lights off','I switched off the engine under a streetlamp and waited.','Stop chasing the next exit.',.62],
 ['growth','A second van','A second van pulled up and the driver showed me a parcel with my name on it.','Let a stranger interrupt the pattern.',.7],
 ['leaf','Two open doors','We sit with both doors open now, watching the fog for a third pair of lights.','Wait in company.',.4]
]);
fieldStory('town','Tea at platform two','An empty station café gets a second life between trains.','A café owner on the last day of the timetable.',
 ['detail','winter','snow','golden','russian'],
 ['birch','adult','The birch outside the café stands in a row like the old platform posts.'],
 ['piano',0,'F',76,'rocking','resolved','Rock gently between two piano registers and let the final chord ring in the empty station.'],[
 ['sadness','The timetable','The railway took our stop off the winter timetable and my café emptied out.','Name the loss of passing trade.',.6],
 ['hope','One more morning','I wanted to sell one more pot of tea before I gave back the keys.','Give the shop a proper goodbye.',.28],
 ['conflict','Snow on the points','Snow shut both tracks and stranded the repair crew outside my locked door.','Decide whether to reopen.',.82],
 ['growth','The big pot','I turned the sign around and put the biggest pot on the stove.','Welcome the people already here.',.54],
 ['success','A standing order','The foreman booked breakfast for twelve every morning until spring.','Build a trade close to home.',.34],
 ['leaf','Platform two','No train stops here now, but the tables on platform two are always full.','Keep the station a meeting place.',.14]
]);
fieldStory('mountain','A name for the pass','Two maps disagree about the name of a mountain pass.','A surveyor on the last day of a climb.',
 ['detail','spring','overcast','dawn','qinglu'],
 ['pine','dying','An old pine stands over the trail that predates both maps.'],
 ['orchestra',68,'D',90,'rising','transformed','Carry the climbing oboe figure into the strings and return by a longer route.'],[
 ['failure','The blank pass','The name of our mountain pass had rubbed off the survey map.','Recognise a gap in the record.',.46],
 ['hope','A clean copy','I climbed up to ask the two oldest guides for the proper spelling.','Record the local name.',.23],
 ['conflict','Two valleys','Each gave a different name and said the other had stolen the trail.','Avoid erasing either valley.',.87],
 ['growth','Facing east','I turned the map around and asked each guide to draw the way home.','Look from the other direction.',.59],
 ['success','A shared ridge','Their lines met precisely under the old pine at the top.','Find the shared landmark.',.29],
 ['leaf','A double name','My new map gives the pass a name on each side of the ridge.','Keep both ways of remembering.',.17]
]);
fieldStory('zen','The empty corner','A beginner learns what to leave out of a bonsai garden.','An apprentice tending a courtyard garden.',
 ['detail','spring','mist','dawn','qinglu'],
 ['juniper','dying','The weathered trunk of a small juniper frames a patch of untouched gravel.'],
 ['piano',0,'Bb',64,'hesitant','open','Let the piano rest after each small interval and leave the last response suspended.'],[
 ['failure','A broken bowl','I cracked the shallow bowl that stood beside the oldest bonsai.','Acknowledge a careless moment.',.57],
 ['hope','A perfect match','I searched every stall for a bowl the same shade of blue.','Restore the corner exactly.',.26],
 ['conflict','Opening day','On opening day the empty corner looked enormous in the morning mist.','Face the visitors without a replacement.',.82],
 ['growth','A shadow','I stopped raking when the juniper threw a shadow across the bare gravel.','Watch the garden change unaided.',.36],
 ['growth','A little room','I shifted the lantern back a handspan to give the shadow more room.','Make a place for the changing light.',.22],
 ['leaf','An empty corner','I keep the corner empty and visit at a different hour each day.','Leave space for surprise.',.12]
]);
fieldStory('sunflowers','Ninety yellow faces','A child turns a field of flowers into a giant family portrait.','A child with a borrowed camera.',
 ['detail','summer','clear','golden','anime'],
 ['lemon','adult','Yellow fruit echoes the circle of faces above the farm gate.'],
 ['song',73,'A',121,'leaping','resolved','Bounce a flute tune above a quick backbeat and hold the highest note for the photograph.'],[
 ['failure','The tiny frame','My cousins would not all fit in the picture at the sunflower farm.','Find the edge of the frame.',.41],
 ['hope','Grandma’s wall','I wanted a portrait of everyone for Grandma’s bare kitchen wall.','Include every cousin.',.21],
 ['conflict','The bus horn','The bus sounded its horn and half the children ran for the gate.','Catch the family before it scatters.',.79],
 ['growth','Hands up','I climbed onto a hay bale and asked everyone to wave above the flowers.','Change the angle of view.',.64],
 ['success','A roll of film','The picture came back full of small waving hands among ninety yellow faces.','Recognise the family by gesture.',.18],
 ['leaf','One blue mitten','Grandma can pick me out by the blue mitten I lent my little brother.','Find a self in a gift.',.1]
]);
fieldStory('salt','Where the lake was','A survey line crosses the place where a family learned to swim.','A surveyor tracing a vanished lake.',
 ['detail','summer','overcast','day','photo'],
 ['acacia','sapling','A young acacia marks the shoreline after the water has gone.'],
 ['quartet',41,'Bm',68,'falling','open','Draw a descending viola line across long, level string chords.'],[
 ['sadness','White water','All that remained of our swimming lake was a plain of white salt.','Measure the absence of water.',.67],
 ['hope','The old jetty','I took a survey job to find the end of the old jetty.','Recover a childhood landmark.',.37],
 ['conflict','A straight line','Our proposed haul road ran straight through its last two posts.','Keep the last trace of the lake.',.93],
 ['growth','The blue pencil','I drew a bend in blue pencil and marked the posts for inspection.','Find another route.',.74],
 ['success','A small detour','The new road curves by less than the length of a boat.','Preserve a fragment of the shore.',.31],
 ['leaf','Two posts','I walk between the posts on hot days and remember how deep it was.','Carry the depth in memory.',.26]
]);
fieldStory('canyon','An answer in red','A singer tries to record the echo that once frightened her.','A singer revisiting a narrow canyon.',
 ['detail','autumn','storm','golden','real'],
 ['cedar','sapling','A small cedar at the trailhead measures the height of the red walls.'],
 ['chamber',69,'Dm',84,'falling','transformed','Answer a long English horn note an octave away and draw the echo closer.'],[
 ['sadness','A second voice','As a child I ran from the second voice I heard in the red canyon.','Remember a fear without dismissing it.',.66],
 ['hope','A clean echo','I came back with a recorder to catch the echo of a single note.','Hear the place clearly.',.32],
 ['conflict','Thunder','Thunder rolled over the rim and the trail closed before I could sing.','Give up the perfect recording.',.93],
 ['pause','Under the awning','I waited under the ranger’s awning and listened to the storm.','Let another sound take the lead.',.55],
 ['growth','The low part','I found the low note beneath the thunder and sang along from shelter.','Join the sound that frightened me.',.39],
 ['leaf','A duet','The only recording I kept is a duet with the weather.','Let the place have a voice.',.15]
]);
fieldStory('mesa','The kite ledger','A weather observer discovers a different way to measure the wind.','The keeper of a remote weather station.',
 ['detail','spring','clear','dawn','photo'],
 ['juniper','adult','A juniper growing sideways keeps its own record of the wind.'],
 ['band',73,'Eb',108,'rising','resolved','Let a flute climb in short bursts above the steady pulse of the station clock.'],[
 ['failure','A still needle','The wind gauge on our mesa stuck at zero for a week.','Identify a broken instrument.',.52],
 ['hope','Seven blank spaces','I needed seven readings to finish the spring ledger.','Keep a complete record.',.24],
 ['conflict','A truck delayed','The parts truck broke down a hundred miles short of base camp.','Find another measure before sunset.',.86],
 ['growth','A paper kite','I carried my daughter’s paper kite outside and measured the angle of its string.','Try the tool at hand.',.61],
 ['success','A second column','She drew the shape of the tail beside each estimate.','Record what a number misses.',.31],
 ['leaf','The kite ledger','The gauge works again and the ledger still has a column for drawings.','Keep a place for observation.',.12]
]);
fieldStory('arch','The long exposure','A photographer waits for a shadow to cross a sandstone arch.','A photographer carrying an unfinished roll of film.',
 ['detail','autumn','clear','golden','russian'],
 ['olive','adult','An olive shelters a memorial stone in the slow path of a shadow.'],
 ['trio',0,'Am',70,'rocking','transformed','Place a rocking piano phrase under the strings, then bring it gently to the foreground.'],[
 ['sadness','Half a roll','My father left half a roll of film in his camera when he died.','Hold the work he left unfinished.',.73],
 ['hope','His arch','I went to the sandstone arch to repeat his favourite photograph.','See through his viewfinder.',.35],
 ['conflict','The wrong light','Every angle put my own shadow across the stone.','Decide who belongs in the picture.',.84],
 ['growth','The timer','I set the timer and stood beside the arch with my hand on the rock.','Let myself enter the frame.',.58],
 ['success','Side by side','The lab printed his last picture and my first on the same strip.','Find a meeting across time.',.26],
 ['leaf','Two shadows','Our shadows touch where the two frames meet.','Keep a small accident of light.',.16]
]);
fieldStory('hoodoos','A pocket of arrows','A lost runner learns to read the silhouettes of stone spires.','A runner marking a desert race.',
 ['detail','winter','mist','dawn','qinglu'],
 ['oak','adult','A low fork in the oak repeats the fork between two towers.'],
 ['folk',71,'C',102,'circling','resolved','Loop a clarinet figure around a steady tread and break the circle at the fork.'],[
 ['failure','Loose arrows','I found all my trail arrows in a heap below the stone spires.','Admit the course was unmarked.',.62],
 ['hope','The first race','I wanted the youngest runners to finish their first race without a wrong turn.','Make the route legible.',.27],
 ['conflict','The fog','Fog hid the paint on the rocks and the starting whistle was minutes away.','Protect the runners in poor visibility.',.94],
 ['growth','Two rabbits','I postponed the start and asked the children to name the shapes above the fog.','Let the runners read their own landscape.',.61],
 ['success','An illustrated map','By noon we had a map of two rabbits, a boot and a very tall spoon.','Build directions everyone could remember.',.25],
 ['leaf','The spoon','We still turn left at the spoon.','Pass along a shared landmark.',.1]
]);
fieldStory('dunes','The brass compass','A guide loses sight of camp as the dunes shift in a sandstorm.','A guide leading a desert caravan.',
 ['detail','summer','sandstorm','day','real'],
 ['palm','dying','A battered palm bends above the place where the caravan waits.'],
 ['orchestra',56,'Gm',112,'marching','resolved','Break the trumpet march into short signals and reunite them when camp comes into view.'],[
 ['failure','A moving ridge','A sandstorm erased the ridge I had followed for twenty years.','Accept that the familiar route had gone.',.74],
 ['hope','Before dark','I meant to bring everyone back to camp before dark.','Keep the caravan together.',.42],
 ['conflict','A spinning needle','The needle in my brass compass spun loose inside its case.','Avoid leading the party astray.',.97],
 ['pause','The order to wait','I called a halt in shelter and gave the youngest traveller the signal horn.','Let the weather pass.',.63],
 ['success','Two short calls','At dusk a pair of short calls came back from the far side of the dune.','Locate the party already in camp.',.29],
 ['leaf','The signal horn','We carry two horns on every crossing now.','Make finding each other a shared task.',.17]
]);
fieldStory('crater','A bowl of stars','A child helps an astronomer through a power cut on a crater rim.','A parent running a public observatory.',
 ['detail','winter','clear','night','real'],
 ['alien','sapling','Pale buds rise like pinpricks of light above the rim.'],
 ['jazz',11,'Bb',88,'leaping','open','Scatter high vibraphone notes across a quiet bass and hold the final answer in the air.'],[
 ['failure','Black screens','The observatory lost power on the longest night of the year.','Face a silent control room.',.58],
 ['hope','Her first planet','I had promised my daughter a look at Saturn through the big telescope.','Keep a promise to a child.',.3],
 ['conflict','The last bus','The last bus down from the crater was already warming up.','Decide what to do with ten minutes.',.88],
 ['growth','Look up','She took my hand and led me outside where the path lights had gone dark.','Follow her attention.',.56],
 ['success','The Milky Way','We could see a river of stars from one side of the rim to the other.','Discover what the lights concealed.',.23],
 ['leaf','A dark minute','Every public night begins with a minute in the dark.','Save time for an unaided view.',.11]
]);
fieldStory('quarry','A stone for the stairs','A retired mason returns to the quarry for one last commission.','A mason with an injured hand.',
 ['detail','autumn','rain','day','photo'],
 ['sequoia','sapling','A young sequoia grows a new ring above each step in the cut stone.'],
 ['band',57,'F',94,'marching','transformed','Turn a square trombone rhythm into an exchange of short hammer strokes.'],[
 ['sadness','A stiff hand','After the accident I could barely hold a chisel in my right hand.','Understand the limits of the injury.',.68],
 ['hope','A single step','I returned to the quarry to cut the last step for the library.','Finish an old commission.',.32],
 ['conflict','The fracture','My first blow split the stone clean through the middle.','Find another use for the broken slab.',.93],
 ['growth','Two halves','I drew a pair of shallow steps across the two halves and handed the chalk to my apprentice.','Invite another pair of hands.',.62],
 ['success','Her cut','She cut the edges while I checked the fit from my stool.','Share responsibility for the finish.',.29],
 ['leaf','Two signatures','Both our initials are under the top step.','Give the work two names.',.13]
]);
fieldStory('scree','The red thread','A mountain rescue volunteer finds an unexpected trail across loose rock.','A new volunteer on a search team.',
 ['detail','spring','rain','day','real'],
 ['spruce','sapling','A small spruce grips the moving slope between loose stones.'],
 ['quartet',42,'Em',96,'hesitant','resolved','Pass a hesitant cello figure up through the quartet until the four parts meet.'],[
 ['failure','A washed path','The rain washed a whole section of our mountain path into the scree.','Recognise the break in the route.',.77],
 ['hope','The missing walker','I wanted to be the first volunteer to find the missing walker.','Prove myself to the team.',.46],
 ['conflict','Falling stones','A run of stones cut me off from the search line.','Avoid becoming another missing person.',.98],
 ['pause','A red thread','I stopped and radioed the position of a red wool thread caught on a spruce.','Share the clue from a safe place.',.65],
 ['success','A torn scarf','The team above me found the walker wrapped in a torn red scarf.','Let the nearest team act.',.24],
 ['leaf','The search line','I take the radio desk now and keep the whole line in sight.','Look after every searcher.',.14]
]);
fieldStory('cornice','The weight of snow','A climber turns back at the edge of a snow cornice.','A climber trying to match an older sister.',
 ['detail','winter','snow','dawn','real'],
 ['pine','sapling','A young pine at high camp marks the safe side of the ridge.'],
 ['chamber',42,'Bm',72,'falling','resolved','Let the cello descend in measured steps after a single high point.'],[
 ['failure','A white edge','The ridge ahead of high camp ended in an overhang of fresh snow.','Read a change in the route.',.64],
 ['hope','Her photograph','I wanted a summit photo to hang beside my sister’s.','Match a family achievement.',.34],
 ['conflict','A low crack','A low crack travelled across the slope as we packed our bags.','Choose whether to continue.',.97],
 ['growth','The call home','I called my sister and told her we were coming down.','Make the decision aloud.',.68],
 ['success','The other picture','She met us with a picture of her own first retreat.','Learn the part of the story I missed.',.22],
 ['leaf','The kitchen wall','We hung the two pictures of high camp side by side.','Make room for turning back.',.13]
]);
fieldStory('fjord','The blue house','A fisher returns to a village where the harbour has moved.','A fisher returning after years at sea.',
 ['detail','winter','overcast','day','russian'],
 ['birch','dying','A silver birch stands at the old waterline below the painted houses.'],
 ['folk',21,'Dm',83,'rocking','transformed','Rock the accordion between two chords, then shift the accent as the harbour moves.'],[
 ['sadness','An empty pier','I came home to the fjord and found our harbour empty.','Notice how the village had changed.',.6],
 ['hope','A blue door','I wanted to tie up outside the blue house where I grew up.','Return by the familiar route.',.25],
 ['conflict','Thin ice','Ice barred the old landing and a new breakwater hid the boats.','Find a safe berth before night.',.85],
 ['growth','A lamp','I followed a waving lamp around the headland to the new pier.','Trust a signal from shore.',.58],
 ['success','The painted shed','My mother was painting the door of the fishing shed exactly the old blue.','Recognise a familiar welcome.',.28],
 ['leaf','The spare brush','She always leaves a spare brush beside the door for me.','Help make the new place home.',.17]
]);
fieldStory('stacks','The keeper’s alphabet','A lighthouse keeper teaches an island class to read flashes of light.','A keeper on an isolated stretch of coast.',
 ['detail','autumn','storm','night','photo'],
 ['cypress','sapling','The narrow cypress repeats the silhouette of a sea stack beside the beacon.'],
 ['band',71,'Eb',110,'leaping','resolved','Let the clarinet flash in pairs and lengthen the schoolchildren’s reply.'],[
 ['sadness','An empty classroom','A storm shut the island school for the third week that autumn.','Understand the long interruption.',.54],
 ['hope','A lesson by light','I wanted to teach the class a signal they could read across the sea stacks.','Reach the children from the tower.',.31],
 ['conflict','The cable','The phone cable failed before I could send them the alphabet.','Find a way to teach without words.',.91],
 ['growth','Two flashes','I held a pocket torch to the cottage window and flashed twice.','Begin with something easy to copy.',.65],
 ['success','A dozen windows','A dozen little pairs of flashes came back from the village.','Notice how far the lesson spread.',.27],
 ['leaf','Good night','Two flashes still mean good night on our island.','Keep a small common language.',.15]
]);
fieldStory('islands','An hour on foot','A tide table changes the way two neighbours meet.','An islander who has just sold a boat.',
 ['detail','summer','rain','golden','anime'],
 ['mangrove','sapling','A young mangrove takes root where the path and the tide meet.'],
 ['duo',40,'G',101,'circling','resolved','Let violin and piano cross in alternating phrases and arrive together at low tide.'],[
 ['failure','A boat sold','I sold my little boat and lost the quick way to the next island.','Notice a new distance.',.55],
 ['hope','Friday chess','I wanted to keep my Friday chess game with the neighbour across the channel.','Hold on to our weekly game.',.24],
 ['conflict','An hour of sand','The sandbar stayed open for less time than a single game took us.','Get home before the tide.',.83],
 ['growth','A folded board','I marked the positions on paper and folded the board at the first sign of water.','Let the game last beyond one visit.',.56],
 ['success','The next move','A week later my neighbour was waiting at the landing with his next move.','Enjoy the time between turns.',.23],
 ['leaf','Move forty','We have been playing the same game all summer.','Make a pleasure of slow progress.',.11]
]);
fieldStory('gorge','Half a bridge','Two villages build a crossing from opposite sides of a river gorge.','The youngest member of a bridge crew.',
 ['detail','spring','mist','dawn','qinglu'],
 ['banyan','sapling','Roots trail toward the opposite bank like the first ropes of the crossing.'],
 ['silk',77,'D',92,'rising','transformed','Raise a bamboo flute call from the river and braid it with a plucked reply.'],[
 ['failure','The last plank','A flood carried the last plank of our footbridge down the gorge.','See the gap between villages.',.71],
 ['hope','Market day','We wanted a crossing before the first spring market.','Reopen the route to the market.',.33],
 ['conflict','Two heights','The platform on the opposite bank stood a full metre above ours.','Reconcile incompatible plans.',.89],
 ['growth','A chalk line','We pulled a chalked rope between the two crews and marked a common level.','Make one measure together.',.6],
 ['success','A gentle slope','The two ramps met in the mist with a gentle slope between them.','Allow a little difference in height.',.32],
 ['leaf','The middle plank','The fruit sellers meet on the middle plank before the stalls even open.','Turn a crossing into a meeting place.',.15]
]);
fieldStory('reef','The quiet reef','A diver hears the first signs of life on a damaged coral shelf.','A diver collecting underwater sound.',
 ['detail','summer','clear','day','real'],
 ['jungle','sapling','The tree spreads above the coral like a fan opening toward the light.'],
 ['chamber',40,'Am',79,'hesitant','open','Space the violin entries like isolated clicks and let their replies overlap.'],[
 ['sadness','A silent reef','The coral shelf where I learned to dive had fallen almost silent.','Listen to the loss underwater.',.65],
 ['hope','An hour of sound','I lowered a microphone to record an hour of the reef each morning.','Look for a change over time.',.28],
 ['conflict','Engine noise','Tour boats filled every recording with the thump of their engines.','Find a quiet listening window.',.86],
 ['growth','Before breakfast','I asked the skippers for ten quiet minutes before the first departure.','Share the experiment with the boats.',.59],
 ['success','A single click','On the ninth morning we heard the click of a snapping shrimp.','Recognise a small sign of life.',.32],
 ['leaf','Ten minutes','We still give the reef its ten minutes and listen together on the dock.','Hold space for the next sound.',.21]
]);
fieldStory('aqueduct','The water clock','A watchmaker follows a broken rhythm along an ancient aqueduct.','A watchmaker tending a public clock.',
 ['detail','autumn','clear','golden','qinglu'],
 ['olive','sapling','A new olive grows beside the stone channel that waters the town.'],
 ['trio',40,'C',104,'marching','resolved','Start with a clipped violin tick and let it flow into a broad piano answer.'],[
 ['failure','A slow clock','Our water clock lost an hour every afternoon.','Identify the broken rhythm.',.5],
 ['hope','The evening bell','I wanted the clock to strike as the market closed.','Restore the public signal.',.25],
 ['conflict','A dry channel','I followed the aqueduct uphill and found a farmer drawing water for his olives.','Choose between the trees and the clock.',.9],
 ['growth','A second wheel','I fitted a smaller wheel that would turn in the remaining trickle.','Adapt the clock to the available water.',.64],
 ['success','Six strokes','The bell rang six times as the farmer packed his last crate.','Hear the two tasks finish together.',.28],
 ['leaf','The first olives','He brings the first olives of each harvest to the clock tower.','Remember who shares the water.',.12]
]);
// Each miniature pairs six exact source sentences with a musical answer.
// Keep a single source for the card, its evidence and the six scene notes.
function miniature(id,name,blurb,protagonist,tree,place,weather,parts,score,images,lines,options={}){
 const [season,sky,style]=weather,[key,tempo,ensemble,lead,gesture,ending,development]=score;
 const roles=['setup','desire','pressure','turn','consequence','resolution'];
 const [obstacle,desire,stakes,turningPoint,transformation,resolution]=lines.map(l=>l[3]);
 const set=parts.map((part,i)=>({part,at:i?'back-right':'left'}));
 addStory(id,name,blurb,{tree,treeReason:images[1][1],...options,
  scene:{place,season,sky,style,set,picture:blurb+' '+lines[0][2]+' '+lines[5][2]},
  music:{key,tempo,ensemble,lead}
 },{
  centralIdea:blurb,protagonist,obstacle,desire,stakes,turningPoint,transformation,resolution,
  motifs:images.map(([image,meaning])=>({image,meaning})),
  composition:{identity:images[0][0]+' and '+images[1][0]+'. '+development,gesture,development,ending}
 },lines.map(([type,label,text,reason,tension,thread,friend],i)=>[type,label,text,roles[i],tension,reason,thread,friend]));
}
miniature('cups','The Chipped Cup','Two rival tea growers share a harvest after a spring storm.','A grower on a small tea estate','magnolia','tea',
 ['spring','golden','qinglu'],['table','chair'],
 ['G',76,'silk',15,'rocking','resolved','Let the yangqin rock between two notes while plucked strings mark the beat.'],
 [['A chipped cup','The last survivor of a family set.'],['The magnolia','New magnolia flowers open before the broken hedge has healed.']],[
 ['failure','The broken hedge','A spring storm tore down the hedge that divided our tea gardens.','The boundary has been swept away.',.61],
 ['hope','One basket','I wanted a basket of our first leaves for the spring tasting.','Gather enough leaves to enter.',.37],
 ['conflict','Whose leaves','The wind had mixed my best leaves with my rival’s.','Neither grower can claim the crop.',.86],
 ['friendship','A chipped cup','Mei brewed a pot of the mixture and passed me her chipped cup.','Taste the accident before undoing it.',.56,'neighbours','Mei'],
 ['success','A joint entry','Our blend won a blue ribbon under both names.','Share the credit and the harvest.',.28],
 ['leaf','Spring again','We planted a magnolia where the hedge used to be.','Let one tree stand on both farms.',.13]
 ],{stage:'sapling'});
miniature('ink','Violet Ink','A printer on a floating island runs out of ink on election day.','The only newspaper printer','jacaranda','skyland',
 ['spring','clear','anime'],['desk','flag'],
 ['D',118,'jazz',11,'leaping','resolved','Bounce the typewriter rhythm between walking bass and short horn replies.'],
 [['A blank page','A town waiting to be heard.'],['The jacaranda','Violet jacaranda blossoms turn a whole island into a printing press.']],[
 ['failure','The dropped crate','A gust blew the last crate of ink off our floating island.','There is nothing left to print with.',.54],
 ['hope','The results','I had promised to print the election results before sunset.','Keep a promise to the islanders.',.27],
 ['conflict','Rumours','By lunch three different people had claimed to be mayor.','A rumour could decide the election.',.88],
 ['growth','Purple hands','A girl handed me a fistful of crushed jacaranda petals and showed me her purple fingers.','Test a surprising source of colour.',.62],
 ['success','The first sheet','The first violet sheet came off the press as the clouds turned gold.','Print the real result in time.',.31],
 ['leaf','Still violet','We print the front page in violet every year on this day.','Remember the child who saved the paper.',.12]
 ]);
miniature('peel','A Lemon in December','A baker spends one winter saving the last citrus tree in an orchard.','The owner of a small bakery','lemon','orchard',
 ['winter','clear','real'],['counter','stool'],
 ['Bb',89,'folk',74,'rising','resolved','Let a bright recorder rise out of quiet guitar chords in the last phrase.'],
 [['One peel','A scent remembered from childhood.'],['The lemon','A lemon sapling carries a new beginning in a bitter season.']],[
 ['sadness','An empty orchard','The old orchard was down to one lemon tree after a bitter December.','A familiar part of winter has disappeared.',.58],
 ['hope','A recipe','I wanted to make my mother’s lemon bread for the longest night.','Recover the smell of the old kitchen.',.33],
 ['failure','Hard frost','The only fruit fell green and hard before it was ripe.','The original recipe seems impossible.',.83],
 ['growth','Zest','I grated the peel into my hands and the whole kitchen smelled like home.','Try the peel without the juice.',.62],
 ['success','A loaf','We ate warm slices in the dark and saved every seed.','Enjoy the bread and keep its seeds.',.24],
 ['leaf','New leaves','A tiny lemon tree stands on the counter where the flour used to be.','Care for the next generation.',.11]
 ],{stage:'sapling'});
miniature('gravity','A Good Place to Fall','A lunar gardener tries to teach a seed which way is down.','A gardener on the moon','oak','moon',
 ['autumn','night','photo'],['tent','suitcase'],
 ['Em',77,'chamber',71,'circling','transformed','Orbit a held note in the clarinet, then turn the figure upside down.'],
 [['A compass','An instrument that cannot help here.'],['The oak','An oak raised from one acorn finds its direction in an unfamiliar sky.']],[
 ['failure','Upside down','My first oak on the moon grew its roots across the lid of its tray.','The young roots have nowhere to go.',.6],
 ['hope','One red leaf','I wanted to show my son one red leaf from the lunar base.','Bring a season to the moon.',.42],
 ['conflict','A deadline','The crew wanted the tray back for potatoes by morning.','There is no spare growing space.',.9],
 ['growth','A slow turn','I fixed the tray to a spare wheel and turned it slowly through the night.','Try changing the direction of the tray.',.68],
 ['success','Down','By breakfast the roots had found the soil.','Watch a new pattern take hold.',.34],
 ['leaf','Autumn','My son calls the little turning wheel autumn.','Share a word from Earth.',.22]
 ],{stage:'sapling'});
miniature('kiln','Fireproof','A potter salvages a cracked bowl after a volcanic evacuation.','A third-generation potter','pine','volcano',
 ['summer','night','real'],['stove','shelf'],
 ['Gm',105,'orchestra',48,'marching','transformed','Let the strings repeat their notes with growing force, then thin out the orchestra.'],
 [['The bowl','A memory carried in a pocket.'],['The pine','A pine takes root in the cracks left by fire.']],[
 ['failure','A red line','A glowing fissure opened in the lane below the volcano.','The workshop is suddenly unsafe.',.77],
 ['hope','One bowl','I wanted to save the bowl my father made on my birthday.','Carry one family object away.',.59],
 ['conflict','The siren','The siren sounded while I was still fumbling at the locked door.','There is no time left to search.',.99],
 ['growth','Leave','I put the key down and ran for the last bus.','Choose to leave without the bowl.',.81],
 ['sadness','A blue shard','Months later I found one blue shard among the black stones.','Accept what remains of the workshop.',.52],
 ['leaf','Drainage','It covers the drainage hole under the pine on my new windowsill.','Give the surviving fragment a job.',.26]
 ]);
miniature('kites','The Blue Kite','A paper kite carries a message between two rice terraces.','A child on the upper farm','apple','paddies',
 ['autumn','golden','qinglu'],['flag','bridge'],
 ['F',94,'silk',106,'leaping','resolved','Leap from the low terrace to the high one and answer in shorter plucked notes.'],
 [['Blue paper','A letter that can fly.'],['The apple tree','Wide apple branches catch a letter between two farms.']],[
 ['failure','No crossing','Rain carried off the footbridge between our rice terraces.','The children are cut off from each other.',.57],
 ['hope','A birthday','I wanted to get my cousin’s birthday card to the lower farm.','Deliver the message today.',.39],
 ['conflict','A rising stream','The adults told us the stream would stay too high for a week.','The birthday will pass before the water falls.',.78],
 ['growth','A tail','I tied the envelope to the tail of my blue kite.','Let the wind carry the card.',.66],
 ['success','A catch','My cousin caught it in the branches of the old apple tree.','The message reaches the lower farm.',.28],
 ['leaf','Replies','Every afternoon a different colour rises from the fields.','Keep writing across the water.',.16]
 ]);
miniature('tunnel','The Whales Below','A sound engineer finds an unexpected choir beneath an ice chasm.','A field recording engineer','cedar','crevasse',
 ['winter','mist','russian'],['lantern','flag'],
 ['Bm',63,'quartet',42,'falling','open','Descend in long bow strokes and let the bass answer just after the silence.'],
 [['A hanging cable','A line between two worlds.'],['The cedar','A weathered cedar at the edge of the ice shelters the listening post in its last years.']],[
 ['failure','The split','A crevasse opened across the path to our winter station.','The usual recording site is out of reach.',.72],
 ['hope','One more take','I needed one more minute of clean sound for the ice archive.','Complete a winter of recordings.',.42],
 ['conflict','Interference','A low sliding note kept spoiling the silence.','The last recording seems unusable.',.81],
 ['pause','Headphones','I stopped the noise filter and heard a second voice answer the first.','Listen to the unwanted sound.',.57],
 ['growth','The sea below','The sea beneath the ice was carrying whale songs up through the crack.','Recognise a living chorus in the ice.',.35],
 ['leaf','Listening post','We built a listening post under the cedar and left the filter off.','Keep space for unexpected voices.',.23]
 ],{stage:'dying'});
miniature('wire','The Last Coil','A greenhouse apprentice inherits a juniper and a pair of wire cutters.','A nursery apprentice','juniper','greenhouse',
 ['spring','clear','russian'],['stool','books'],
 ['Dm',72,'trio',40,'hesitant','transformed','Move a tight turn between piano and strings until the intervals widen.'],
 [['Copper wire','A lesson held too tightly.'],['The juniper','The old bend in a bonsai survives after the wire comes off.']],[
 ['failure','Copper scars','On my first morning alone in the greenhouse I found wire biting into my teacher’s juniper bonsai.','A trusted method is hurting the tree.',.66],
 ['hope','The winter sketch','I wanted to keep every branch exactly where she had drawn it in her winter notebook.','Preserve the teacher’s design.',.36],
 ['conflict','Exhibition day','The exhibition was a week away and the wire had nearly disappeared under the bark.','Saving the shape could cost a living branch.',.93],
 ['growth','One cut','I cut the last coil and watched the tip lift a finger’s width.','Choose the branch over the drawing.',.71],
 ['success','New light','By Friday a new bud had opened in the gap.','The new shape admits more light.',.39],
 ['leaf','Two hands','On the label I put both our names and left room for another.','Pass the work to the next apprentice.',.17]
 ],{form:'bonsai',stage:'adult'});
miniature('bell','Above the Switchbacks','A lookout follows a lost bell through the high valley.','A new fire lookout','sequoia','valley',
 ['summer','mist','russian'],['signpost','cairn'],
 ['G',87,'orchestra',60,'rising','resolved','Climb in fourths, then give the low strings the high call.'],
 [['A cowbell','A signal carried by the fog.'],['The sequoia','A giant sequoia measures a long climb in tiers of branches.']],[
 ['sadness','White trail','Mist erased the switchbacks of the hanging valley on my first shift.','The new lookout loses the trail.',.45],
 ['hope','A sound below','I wanted to bring the last calf home before the weather turned.','Find the straggler before dark.',.34],
 ['conflict','Double echo','Its bell seemed to ring from opposite cliffs at once.','Following the wrong echo means another night outside.',.84],
 ['pause','Listen low','I lay flat and heard hooves moving below the trail.','Use the ground to locate the sound.',.53],
 ['success','Downhill','I found her under a giant sequoia and she followed my torch all the way down.','Lead the calf out of the mist.',.22],
 ['leaf','The morning path','Now I mark the turn with a little bell.','Leave a guide for the next lost walker.',.14]
 ]);
miniature('press','Three Rows East','A returning daughter tries to save a hillside vineyard from frost.','A winemaker’s daughter','cypress','vineyard',
 ['autumn','golden','russian'],['fence','bicycle'],
 ['F',96,'folk',21,'rocking','resolved','Set the accordion against a rocking guitar and resolve their different accents.'],
 [['A frost lamp','One small patch of warmth.'],['The cypress','A narrow line of cypress trees marks a path back home.']],[
 ['failure','Black fruit','The frost took half the hillside vineyard the week I came home.','A ruined harvest threatens the farm.',.72],
 ['hope','Three rows','I asked for the last three rows east of the cypress hedge.','Save enough fruit to fill a barrel.',.28],
 ['conflict','The buyer','A buyer offered my father more for the empty land than we earned in a year.','A sale would end the family harvest.',.95],
 ['growth','Before dawn','I hung lamps along the wires and my father silently lit the far end.','Work beside one another again.',.68],
 ['success','A late press','We pressed a single barrel of sweet late grapes.','The last rows yield something new.',.38],
 ['leaf','East','We named it East and kept the first bottle for ourselves.','Celebrate a harvest on a smaller scale.',.15]
 ]);
miniature('cistern','Rain on the Tin Lid','A village repairs its well in a season of drought.','The keeper of the well','baobab','badlands',
 ['summer','golden','real'],['well','flag'],
 ['Am',92,'band',65,'marching','transformed','Start with two dry attacks and spread them into a canopy of long chords.'],
 [['A tin lid','A humble alarm for a village.'],['The baobab','A baobab stores enough water to carry life through lean years.']],[
 ['failure','Dust','Wind blew dust up from the well in the painted badlands.','The last source of water has dried up.',.69],
 ['hope','The old spring','I thought the spring under the baobab might still be running.','Find the buried spring.',.33],
 ['conflict','No tools','My neighbours had packed their tools and were ready to leave.','The village may scatter before the rains.',.89],
 ['growth','Two knocks','I tapped a tin lid against the shaft and heard a hollow answer.','Follow the sound behind the lining.',.74],
 ['success','A trickle','We lifted a fallen slab and water began to bead on the stone.','Open the blocked channel together.',.45],
 ['leaf','A roof of tin','The first rain in months is playing on that lid tonight.','Listen to a new rhythm of abundance.',.2]
 ]);
miniature('names','A Hundred Doorways','A child maps the families living between limestone peaks.','The youngest village courier','banyan','karst',
 ['summer','mist','qinglu'],['bridge','signpost'],
 ['Eb',82,'silk',77,'circling','open','Pass a circling figure from flute to plucked strings and let a final answer hang.'],
 [['A blank map','The people missing from the records.'],['The banyan','One canopy sends roots down into many different homes.']],[
 ['failure','No address','The new map of our karst valley showed only a road and a river.','The village is missing from the map.',.5],
 ['hope','The envelopes','I wanted to deliver every envelope in my grandfather’s bag.','Find a hundred unmarked doors.',.39],
 ['conflict','Three paths','Three paths crossed beneath a banyan and nobody agreed which one was north.','Even the landmarks seem to disagree.',.8],
 ['friendship','A different map','Lin took my pencil and drew the route to her aunt’s kitchen by smell.','Let a neighbour describe her own route.',.61,'homes','Lin'],
 ['success','Kitchen by kitchen','We added the baker, the tea seller and the house where someone always played the erhu.','Build a map out of familiar lives.',.32],
 ['leaf','A pencil line','There is still a pencil tied to the map by the bridge.','Leave the map open to new arrivals.',.25]
 ]);
miniature('drift','Postmark at Low Tide','A letter circles a coral atoll twice before reaching its writer.','A homesick deckhand','palm','atoll',
 ['summer','clear','photo'],['boat','suitcase'],
 ['A',102,'song',4,'rocking','transformed','Repeat a loping electric piano figure over the guitar and bass.'],
 [['The bottle','A message without an address.'],['The palm','Wind bends the palm toward the route the letter travelled.']],[
 ['sadness','Last crossing','The mail boat left our coral atoll without my letter.','A letter misses the last crossing.',.51],
 ['hope','Blue glass','I slipped it into a blue bottle and sent it past the reef.','Trust the letter to the current.',.23],
 ['failure','Back again','Twice the tide returned it to the same coconut palm.','Every attempt comes back unopened.',.85],
 ['growth','Read aloud','The second time I read my own words to the men mending nets beside me.','Say out loud what was meant for home.',.57],
 ['friendship','A chair','Pio pulled up a chair and told me about his first year away.','Make a friend on this side of the water.',.33,'crew','Pio'],
 ['leaf','The next boat','I still write home but now I have stories to send.','Share a new sense of belonging.',.18]
 ]);
miniature('stones','The Empty Plinth','A stone carver returns to a ruined temple to repair an old mistake.','A retired stone carver','olive','ruins',
 ['autumn','overcast','russian'],['stone','lantern'],
 ['Cm',65,'quartet',41,'falling','open','Let the viola phrase sink lower and stop before the expected reply.'],
 [['The chisel','A wish to correct the past.'],['The olive','Gnarled olive wood carries scars without hiding them.']],[
 ['failure','A split face','A statue I carved at nineteen split down the middle in the temple ruins.','The old work has broken apart.',.7],
 ['hope','One last job','I carried my chisels uphill to make another face.','Restore what the years have taken.',.44],
 ['conflict','A root','A thick olive root had grown through the empty plinth.','Replacing the stone would mean cutting the tree.',.92],
 ['pause','The shadow','I sat until the shadow of the leaves traced a pair of eyes on the stone.','Give the old place time to speak.',.49],
 ['growth','A seat','I carved a seat out of the broken pieces instead.','Make the pieces useful to visitors.',.33],
 ['leaf','At noon','At noon a different face appears above the seat each day.','Accept a portrait that keeps changing.',.27]
 ],{stage:'dying'});
addStory('falls','The Missing Beat','A drummer learns to play beside a waterfall.',{
 tree:'willow',stage:'sapling',treeReason:'A young willow bends in the spray as the drummer learns a new rhythm.',
 scene:{place:'waterfall',style:'russian',season:'summer',sky:'clear',picture:'A willow on the bank of a mountain stream. Sunlight catches spray above the plunge pool. A wooden stool waits beside a rock.',set:[{part:'stool',at:'left'},{part:'stone',at:'back-right'}]},
 music:{key:'D',tempo:106,ensemble:'band',lead:57}
},{
 centralIdea:'A missed beat becomes the first piece of music the drummer can call her own.',protagonist:'A parade drummer',
 obstacle:'A stiff wrist keeps her from playing the old march.',desire:'Play with the band again on Sunday.',
 stakes:'The substitute might take her place for good.',turningPoint:'A gap between two splashes suggests a new rhythm.',
 transformation:'She starts writing the rests into the score.',resolution:'The whole band listens for the quiet in her new march.',
 motifs:[{image:'A stiff wrist',meaning:'The limits of repeating the past.'},{image:'Two splashes',meaning:'A space the other players can share.'}],
 composition:{identity:'A broken march draws a new pulse from falling water.',gesture:'marching',development:'Break up the opening repeated note, then give its rhythm to the whole band.',ending:'transformed'}
},[
 ['failure','The cast came off','After six weeks in a cast I could hold the sticks, but my right hand always missed the fourth beat.','setup',.59,'Find out how much the wrist can do.'],
 ['hope','One week','I carried my practice stool down to the waterfall to learn our Sunday march again.','desire',.35,'Practise where nobody can hear a mistake.'],
 ['conflict','A name in pencil','The band leader pencilled another name beside mine on the parade list.','pressure',.92,'Keep a place in the line.','band'],
 ['growth','Two splashes','A branch caught in the falls struck the rock twice, waited a beat, then struck it twice again.','turn',.72,'Try the uneven rhythm with one hand.'],
 ['success','A bar of my own','I wrote the silence into a new march and sent the parts around that night.','consequence',.38,'Give the other players the same pause.'],
 ['leaf','Sunday','On Sunday a hundred boots hung in the air for my missing beat.','resolution',.13,'Hear the whole band wait together.','band']
]);
addStory('frames','The Summer We Outran Time','Two friends finish an anime on opposite sides of the sea.',{
 tree:'cherry',treeReason:'Two paths meet again under a crown of spring blossom.',
 scene:{place:'hill',style:'anime',season:'spring',sky:'golden',picture:'On a windswept hill in Japan two weathered rocks frame a flowering cherry tree. A bicycle leans beside a wooden bench in the late sun.',set:[{part:'bicycle',at:'left'},{part:'bench',at:'back-right'}]},
 music:{key:'A',tempo:132,ensemble:'song',lead:27}
},{
 centralIdea:'Two young artists learn to finish a film together after a parting.',protagonist:'The guitarist and animator',
 obstacle:'Hana must move overseas before the film is finished.',desire:'Complete their first anime in time for the school festival.',
 stakes:'An argument threatens the friendship along with the film.',turningPoint:'A parcel contains the missing frames of their future.',
 transformation:'The guitarist leaves room in the chorus for Hana to sing.',resolution:'They sing in different time zones at the same screening.',
 motifs:[{image:'Blank frames',meaning:'A future neither friend can see yet.'},{image:'A shared chorus',meaning:'Two places joined by a song.'}],
 composition:{identity:'An electric guitar hook crosses an ocean to find its answer.',gesture:'leaping',development:'Let a quiet middle passage interrupt the hook, then return it over a quicker backbeat.',ending:'resolved'}
},[
 ['sadness','Six weeks','With six weeks left before our school festival in Japan, Hana told me her family was moving overseas.','setup',.61,'Take in the news.'],
 ['hope','The last scene','On our windswept hill beneath the cherry tree I promised to finish our anime before graduation.','desire',.34,'Give both friends a deadline.'],
 ['conflict','A silent summer','We fought over the ending and I stopped answering her calls.','pressure',.96,'Protect the ending we had imagined.','Hana'],
 ['friendship','A parcel','Hana mailed me thirty drawings of the two of us ten years older, still making anime under that tree.','turn',.69,'See the friendship through her eyes.','Hana','Hana'],
 ['growth','An empty chorus','I recorded a J-pop opening on my electric guitar and left the second half of the chorus for her.','consequence',.42,'Make space in the song for her voice.'],
 ['leaf','Two time zones','Her voice filled the school hall at sunset while she watched the sunrise on our video call.','resolution',.17,'Share the premiere from two shores.','Hana']
]);
addStory('polar','Six Minutes of Green','A polar night, an old spruce and a missed photograph.',{
 tree:'spruce',treeReason:'The last spruce at the ice edge carries green through the long night.',stage:'dying',
 scene:{place:'aurora',sky:'night',season:'winter',style:'photo',picture:'An old wind-broken spruce on an exposed moraine at the edge of a glacier. Green aurora folds above blue ice, a tent and a red flag.',set:[{part:'tent',at:'back-left'},{part:'flag',at:'right',tone:'red'}]},
 music:{key:'Bm',tempo:66,ensemble:'quartet',lead:41}
},{
 centralIdea:'A failed photograph gives a parent and child their first quiet moment in months.',protagonist:'A parent on a winter expedition',
 obstacle:'The camera freezes in the cold.',desire:'Bring home a picture of the northern lights.',
 stakes:'The child is tired of waiting for a parent to look up.',turningPoint:'A small mitten covers the viewfinder.',
 transformation:'Six minutes pass without a record of them.',resolution:'A child draws what the parent could never have photographed.',
 motifs:[{image:'The viewfinder',meaning:'A frame that leaves someone out.'},{image:'Green pencil',meaning:'An image made from shared memory.'}],
 composition:{identity:'A long high string tone gradually changes colour over a held bass.',gesture:'falling',development:'Leave gaps in the descent for the cello, then let the two lines end together.',ending:'open'}
},[
 ['failure','Frozen shutter','On our last polar night the shutter froze beside the old spruce at the edge of the glacier.','setup',.58,'Recover a failing camera.'],
 ['hope','One picture','I wanted a single photograph of the northern lights for my daughter’s bedroom.','desire',.32,'Take the sky back home.'],
 ['conflict','Still waiting','She asked if I planned to spend her whole birthday fixing things.','pressure',.82,'Decide what the remaining minutes are for.','family'],
 ['friendship','A mitten','Nell put her mitten over my viewfinder and pointed straight up.','turn',.43,'Follow the child’s attention.','family','Nell'],
 ['pause','Six minutes','For six minutes the aurora moved like a green curtain and neither of us spoke.','consequence',.12,'Stay beside her without recording it.'],
 ['leaf','Green pencil','The drawing above her bed shows two tiny people looking out of the page.','resolution',.24,'Keep her version of the night.','family']
]);
addStory('skyline','The Forty-Ninth Floor','A rooftop gardener and a saxophonist share the night shift.',{
 tree:'ginkgo',treeReason:'A city tree turns a bare maintenance deck into a meeting place.',
 scene:{place:'rooftop',style:'photo',season:'autumn',sky:'night',picture:'A golden ginkgo grows from a circular planter on a high skyscraper roof. A chair and a blue lamp overlook hundreds of lit office windows.',set:[{part:'chair',at:'left'},{part:'lamp',at:'left',tone:'blue'}]},
 music:{key:'Bb',tempo:112,ensemble:'jazz',lead:66}
},{
 centralIdea:'Night workers turn a locked rooftop into a place for a regular concert.',protagonist:'The overnight building caretaker',
 obstacle:'The only garden in the building is about to close.',desire:'Save a ginkgo planted by the first night crew.',
 stakes:'The day staff have never seen anyone use the roof.',turningPoint:'A saxophonist offers to play for the whole shift.',
 transformation:'The gardener invites everyone who works after midnight.',resolution:'The roof becomes a weekly concert hall.',
 motifs:[{image:'The roof key',meaning:'Permission to gather.'},{image:'Yellow fans',meaning:'A quiet audience made visible.'}],
 composition:{identity:'An after-hours swing tune climbs the floors one answer at a time.',gesture:'rising',development:'Introduce the saxophone alone, then let the walking bass and offbeat piano answer it.',ending:'resolved'}
},[
 ['failure','A notice','A notice on the lift said the rooftop garden of our downtown skyscraper would close on Friday.','setup',.67,'Find the reason for the closure.'],
 ['hope','The first crew','I wanted to save the ginkgo the first night crew planted forty-nine floors above the street.','desire',.46,'Keep the garden open.'],
 ['conflict','Nobody comes','The manager showed me a photograph taken at noon and said nobody ever came up here.','pressure',.87,'Show her what the photograph missed.','office'],
 ['friendship','A rehearsal','At two in the morning Leon from security asked if he could practise his saxophone under the tree.','turn',.5,'Ask the musician to stay.','crew','Leon'],
 ['success','Open invitation','I invited every cleaner in the tower and sent the manager a picture of thirty people dancing.','consequence',.31,'Let the night crew speak for the roof.','crew'],
 ['leaf','Fridays','Now on Fridays the yellow leaves tremble over a whole jazz combo.','resolution',.18,'Let the new ritual carry on.']
]);
addStory('signal','The Second Moon','An alien tree learns to answer a stranded botanist.',{
 tree:'alien',treeReason:'A Starbloom winds around an invisible axis and answers sound with light.',
 scene:{place:'orbit',style:'real',season:'summer',sky:'night',picture:'A luminous turquoise alien tree spirals out of violet mineral soil beside a black survey flag. A ringed planet and a small moon hang beyond floating stones.',set:[{part:'flag',at:'back-left',tone:'black'},{part:'stone',at:'right'}]},
 music:{key:'Em',tempo:78,ensemble:'chamber',lead:69}
},{
 centralIdea:'A stranded botanist discovers a living language while trying to call home.',protagonist:'The botanist at a remote survey camp',
 obstacle:'The radio can receive a signal but can no longer send one.',desire:'Tell the rescue ship where to land.',
 stakes:'The ship has fuel for one more pass.',turningPoint:'The alien tree flashes back a rhythm with an extra beat.',
 transformation:'The botanist answers the extra beat instead of repeating a distress code.',resolution:'Both species keep up the conversation after rescue.',
 motifs:[{image:'A broken aerial',meaning:'The limits of the equipment.'},{image:'An extra pulse',meaning:'The first sign of a reply.'}],
 composition:{identity:'An English horn call comes back from the dark with an unfamiliar accent.',gesture:'leaping',development:'Trade high and low replies, giving each return a longer final tone.',ending:'transformed'}
},[
 ['failure','Dead transmitter','A stone fell upward on the alien world and snapped my radio aerial clean off.','setup',.71,'Check what still works.'],
 ['hope','Two moons','I tapped my landing code on the hull beneath two moons, hoping the survey ship could hear it.','desire',.47,'Reach the ship on its next pass.'],
 ['conflict','One orbit','The captain’s voice broke through the hiss to say she had fuel for just one more orbit.','pressure',.97,'Send a signal before the ship must leave.','ship'],
 ['growth','An extra beat','The alien tree beside my flag lit its star-shaped leaves in the same rhythm, then added a beat.','turn',.74,'Listen to a possible reply.','signal'],
 ['success','A field of light','When I answered that last beat, a thousand trees lit a path across the plain to my camp.','consequence',.36,'Give the pilot a runway of light.','signal'],
 ['leaf','Still talking','From the departing ship I tapped the window and watched the whole valley answer.','resolution',.27,'Continue the exchange from above.','ship']
]);
addStory('echo','The Third Echo','Two brothers find daylight in a crystal cavern.',{
 tree:'birch',treeReason:'A pale birch leans into the only shaft of light in the chamber.',stage:'sapling',
 scene:{place:'cave',style:'russian',season:'summer',sky:'mist',picture:'A pale birch sapling reaches for daylight in a limestone cavern. Blue crystals grow near a lantern and a stone cairn below a narrow opening.',set:[{part:'lantern',at:'left'},{part:'cairn',at:'back-right'}]},
 music:{key:'Gm',tempo:69,ensemble:'trio',lead:42}
},{
 centralIdea:'A lost brother learns the value of waiting for a reply.',protagonist:'The older of two brothers',
 obstacle:'A flood has hidden the marks leading out of a cave.',desire:'Guide both brothers back to daylight.',
 stakes:'The lantern is fading while the water rises.',turningPoint:'The younger brother hears a third sound after two echoes.',
 transformation:'The older boy gives his brother the lantern.',resolution:'They follow the air to a birch growing beneath a skylight.',
 motifs:[{image:'The third echo',meaning:'A voice that is easy to miss.'},{image:'A white trunk',meaning:'A line leading to daylight.'}],
 composition:{identity:'A low cello call leaves space for a higher echo.',gesture:'hesitant',development:'Repeat the call more quietly, then bring the two lines together.',ending:'resolved'}
},[
 ['failure','Chalk in the water','A flash flood washed our chalk arrows off the cave wall.','setup',.73,'Recognise that the familiar route is gone.'],
 ['hope','Two calls','I called twice into each tunnel, listening for a way back to daylight.','desire',.46,'Find an opening in the rock.'],
 ['conflict','One lantern','The water reached our knees and I shouted at my little brother for wasting the last lantern.','pressure',.95,'Protect the remaining light.','brothers'],
 ['friendship','The third sound','Eli squeezed my wrist and made me wait through two echoes until we heard leaves rustle.','turn',.64,'Listen for what the echoes conceal.','brothers','Eli'],
 ['growth','His turn','I put the lantern in his hand and followed him up a slope of blue crystals.','consequence',.38,'Trust him to lead.','brothers'],
 ['leaf','White bark','Where the roof of the cavern opened, a little white birch was growing straight into the sun.','resolution',.14,'Find the sky at the end of the climb.']
]);
addStory('canopy','Above the Rain','Two sisters try to hear the forest again.',{
 tree:'jungle',treeReason:'Vines connect the two paths high above the forest floor.',
 scene:{place:'forest',style:'russian',season:'summer',sky:'mist',picture:'Mist rises from a tropical rainforest. A narrow rope bridge disappears into the canopy beyond a small field station.',set:[{part:'bridge',at:'back-right'},{part:'lantern',at:'left'}]},
 music:{key:'G',tempo:93,ensemble:'duo',lead:40}
},{
 centralIdea:'A damaged recording leaves space for two sisters to listen to each other.',protagonist:'Two sisters returning to a field station.',
 desire:'Record the dawn chorus their mother studied.',obstacle:'Rain ruined the tape and the sisters disagree about the replacement.',
 stakes:'A fight could end their only trip together.',turningPoint:'They switch the recorder off and wait together.',
 resolution:'They leave the sound of their own voices on the recording.',transformation:'Copying the past gives way to making a shared record.',
 motifs:[{image:'The tape',meaning:'The wish to hear the past unchanged.'},{image:'Two calls',meaning:'Listening makes a reply possible.'}],
 composition:{identity:'Two calls meet above a restless patter of rain.',gesture:'leaping',development:'Let the violin call over the piano, then give the piano a turn to lead.',ending:'transformed'}
},[
 ['failure','A ruined tape','Rain had soaked the last tape of our mother’s jungle recordings.','setup',.76,'Find what can still be heard.'],
 ['hope','Back to the bridge','I brought a microphone to her old rainforest bridge to record the same dawn chorus.','desire',.34,'Reconstruct the lost chorus.'],
 ['conflict','Whose morning?','My sister wanted a different place and threatened to walk home.','pressure',.9,'Keep the sisters together.','sisters'],
 ['friendship','The switch','I switched it off and sat with my sister June until we could hear each other breathe.','turn',.51,'Listen before asking for another take.','sisters','June'],
 ['success','Two calls','We whistled two bird calls and laughed when the forest answered both.','consequence',.28,'Let the present morning answer.'],
 ['leaf','Leave the laughter','On our new tape you can hear us laughing, and this time I left it in.','resolution',.12,'Keep both voices on the tape.']
]);
addStory('tideline','The Tide Marks','A flood, two neighbours and a boat that becomes a ferry.',{
 tree:'mangrove',treeReason:'The tide changes twice a day. A web of roots holds the neighbours together.',
 scene:{place:'lake',season:'summer',sky:'golden',picture:'A tidal inlet at golden hour with a weathered wooden boat, distant water and warm light catching the roots of a mangrove.',set:[{part:'boat',at:'front-left',tone:'wood'},{part:'signpost',at:'right'}]},
 music:{key:'Dm',tempo:84,ensemble:'chamber',lead:71}
},{
 centralIdea:'A boat saved for escape becomes a way to keep a neighbourhood together.',protagonist:'The keeper of a small boat on the tidal flats.',
 desire:'Leave the marsh with the one possession that survived.',obstacle:'The tide has taken the road and the neighbours need a crossing.',
 stakes:'Leaving alone would strand the people across the inlet.',turningPoint:'Mara brings a second oar and asks for one crossing.',
 resolution:'The two row a daily ferry.',transformation:'A private route out becomes a shared way home.',
 motifs:[{image:'The high water line',meaning:'A warning becomes a timetable.'},{image:'Two oars',meaning:'Responsibility can be shared.'}],
 composition:{identity:'A rising tide meets two alternating oar strokes.',gesture:'rocking',development:'Let a lone rising line gather an answer in the woodwinds, then return together over moving bass.',ending:'transformed'}
},[
 ['failure','The road washed out','The flood tore our road away and left a brown stripe on every door in the marsh.','setup',.78,'Find a way out after the flood.'],
 ['hope','One boat left','I meant to take my little boat out with the tide and never come back.','desire',.39,'Get safely across the inlet.'],
 ['conflict','The far bank','People on the far bank shouted for a lift, and I shouted that I owed them nothing.','pressure',.94,'Protect the only means of escape.'],
 ['friendship','A second oar','My neighbour Mara climbed in with a second oar and asked for just one crossing.','turn',.68,'Try one journey together.','crossing','Mara'],
 ['success','Room for three','On the way back we took three children to school.','consequence',.32,'See what another crossing makes possible.','crossing'],
 ['leaf','A timetable','Now we mark the tides on my door so everyone knows when the ferry leaves.','resolution',.19,'Keep the crossing open for everyone.']
]);
for(const e of EXAMPLES){const r=READINGS[e.id];if(!r)continue;const {moments,composition,evidence,...analysis}=r;
 e.entries.forEach((entry,i)=>{const [role,tension,motivation]=moments[i];Object.assign(entry,{role,tension,motivation});});
 e.plan.analysis={...analysis,method:'edited',questions:[],evidence:evidence.map(([field,index])=>({field,quote:e.entries[index].text})),arc:e.entries.map((entry,i)=>({label:entry.label,role:entry.role,tension:entry.tension,summary:moments[i][3]}))};
 e.plan.music.composition=composition;
}

// Match the visible weather to the moment pictured in the story.
const conditions={
 canopy:['rain','dawn'],cistern:['sandstorm','golden'],kites:['rain','day'],
 cups:['storm','day'],rowing:['overcast','dawn'],peel:['snow','day'],tunnel:['snow','day']
};
for(const ex of EXAMPLES)if(conditions[ex.id]){
 const [weather,time]=conditions[ex.id];
 delete ex.plan.scene.sky;
 Object.assign(ex.plan.scene,{weather,time});
}
// The species describes the form. Age is a separate artistic choice.
for(const ex of EXAMPLES){
 const profile={
  summit:['spruce','A single leader climbs out of a ledge, with a tier of branches for each ascent.'],
  lighthouse:['cedar','Level boughs shelter the coast like the light kept by two generations.'],
  clocks:['acacia','A wide umbrella hangs over the soft clocks in the desert.'],
  channel:['cherry','The young channel has only begun to flower.','sapling']
 }[ex.id];
 if(profile){const [tree,treeReason,stage]=profile;Object.assign(ex.plan,{tree,treeReason,...(stage?{stage}:{})});}
}
return EXAMPLES;
});
