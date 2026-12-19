/* Example stories, already read into moments, so the whole path (story → tree → music) can be tried with no AI key.
   Each has the story text, the plan a reader would return (title, kind of tree, key, tempo, ensemble, one-bar theme) and its entries. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeExamples=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const EXAMPLES=[
{id:'rowing',name:'Come up laughing',blurb:'A rower is cut from the boat, loses her grandfather, and comes back. Bright, in D major.',
 text:"The first time I sat in a rowing shell, I flipped it within thirty seconds and came up laughing in the cold river. I started training every morning at five, learning to move with seven other people as one body. That winter my erg times barely improved, and I was cut from the varsity boat while my best friend Maya made it. I was jealous of her and we stopped talking for weeks. My coach, Mr. Ortiz, pulled me aside and told me my stroke was strong but my mind quit before my legs did. I spent the spring doing extra pieces alone, hating every minute and every split. In June my grandfather, who drove me to every regatta, passed away, and for a month I didn't want to row at all. Maya came to my house with his old team photo and asked me to come back. At the fall head race we rowed in the same boat for the first time and finished second, a minute faster than ever before. Now I coach the novice rowers on Saturday mornings, and when one of them flips a boat, I tell them to come up laughing.",
 plan:{title:'Come Up Laughing',scene:{place:'lake',season:'spring',sky:'clear'},tree:'willow',treeReason:'A life on the river: cut, grieving, and never broken.',music:{key:'D',tempo:96,ensemble:'band',theme:[[0,1],[2,1],[4,2],[3,1],[2,1],[4,2]]}},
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
{id:'kitchens',name:'Two kitchens',blurb:'A move from Chengdu to Ohio, told through cooking. Warm, in F major.',
 text:"When I was nine we left my grandmother's kitchen in Chengdu, where I had learned to fold dumplings standing on a stool. In our new apartment in Ohio nothing smelled right, and I ate lunch alone for most of fourth grade. I stopped speaking Chinese at school because a boy laughed at my accent. My mother worked nights, so I started cooking dinner for my little brother from memory. The first dumplings fell apart in the pot and we ate the soup anyway. In seventh grade Ms. Alvarez asked everyone to bring a dish from home, and my classmates lined up twice for mine. I started a cooking club with my friend Dani, who taught me her abuela's tamales in return. Last summer I flew back and cooked for my grandmother in her kitchen, and she said my folds were better than hers. Now I write every recipe down in two languages so that neither kitchen is lost.",
 plan:{title:'Two Kitchens',scene:{place:'meadow',season:'autumn',sky:'golden'},tree:'ginkgo',treeReason:"Chengdu's own tree: a grandmother's memory kept across two homes.",music:{key:'F',tempo:80,ensemble:'folk',theme:[[0,2],[2,1],[1,1],[4,2],[2,2]]}},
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
{id:'persimmon',name:'院子里的柿子树',blurb:'中文示例：外公、二胡和一棵柿子树。五声音阶，G 大调。',
 text:'小时候，我在外婆的院子里长大，院子中间有一棵柿子树。六岁那年，外公教我拉二胡，我每天放学后练一个小时。第一次上台比赛，我紧张得拉错了好几个音，没有获奖。那年冬天外公生病住院。我很久没有碰二胡。同桌小雨拉着我加入了学校的民乐团，我们成了最好的朋友。初三那年，我们的合奏在市里得了一等奖。外公出院那天，我在柿子树下为他拉了一首《良宵》。现在我每个周末教邻居家的孩子拉琴，告诉他们拉错了也没关系。',
 plan:{title:'院子里的柿子树',scene:{place:'courtyard',season:'autumn',sky:'golden'},tree:'persimmon',treeReason:'院子中间的那棵柿子树。',music:{key:'G',tempo:72,ensemble:'silk',theme:[[0,2],[1,1],[2,1],[4,2],[5,2]]}},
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
{"id": "lasttrain", "name": "The last train", "blurb": "A bass player in the city, a band that breaks up, and a late train home. Jazz, at night.", "text": "I was fourteen when I carried a double bass, taller than I was, up four flights to our apartment in the city. Dee from the next building played trumpet on her fire escape, and we started playing across the street to each other. At nineteen we got a Thursday night at a bar downtown, and the room went quiet when we played. The drummer wanted to tour and Dee wanted to stay, and one night they shouted on the street until the taxi drivers stared. I took a job in a hotel lobby, playing to people who were waiting for something else. For a year the bass stayed in its case behind the door. Then one night on the last subway home I heard a trumpet two cars down, and I knew the tune. Dee and I play Thursdays again, in a smaller bar, to people who came to listen. When a kid asks me how to start, I say: open the window and play it across the street.", "plan": {"title": "The Last Train", "scene": {"style": "real", "place": "shore", "season": "summer", "sky": "night"}, "tree": "maple", "treeReason": "A life of changes: from one stage, one street and one self to the next.", "music": {"key": "Gm", "tempo": 108, "ensemble": "jazz", "theme": [[0, 3], [2, 1], [4, 1], [3, 1], [1, 2]]}}, "entries": [{"type": "growth", "label": "A bass too big to carry", "text": "I was fourteen when I carried a double bass, taller than I was, up four flights to our apartment in the city.", "thread": "music", "intensity": 2, "bloom": "leaves", "reason": "a beginning"}, {"type": "friendship", "label": "Dee on the fire escape", "text": "Dee from the next building played trumpet on her fire escape, and we started playing across the street to each other.", "thread": "Dee", "intensity": 2, "bloom": "flowers", "reason": "a friend found through music", "friend": "Dee"}, {"type": "success", "label": "First night at the bar", "text": "At nineteen we got a Thursday night at a bar downtown, and the room went quiet when we played.", "thread": "music", "intensity": 3, "bloom": "fruit", "reason": "a first real stage"}, {"type": "conflict", "label": "The band splits", "text": "The drummer wanted to tour and Dee wanted to stay, and one night they shouted on the street until the taxi drivers stared.", "thread": "Dee", "intensity": 3, "bloom": "none", "reason": "the band pulls apart"}, {"type": "failure", "label": "Playing to nobody", "text": "I took a job in a hotel lobby, playing to people who were waiting for something else.", "thread": "music", "intensity": 2, "bloom": "none", "reason": "music nobody hears"}, {"type": "pause", "label": "The bass in its case", "text": "For a year the bass stayed in its case behind the door.", "thread": "music", "intensity": 2, "bloom": "none", "reason": "he stops playing"}, {"type": "hope", "label": "A trumpet on the subway", "text": "Then one night on the last subway home I heard a trumpet two cars down, and I knew the tune.", "thread": "Dee", "intensity": 2, "bloom": "flowers", "reason": "a sign that it is not over"}, {"type": "success", "label": "Thursdays again", "text": "Dee and I play Thursdays again, in a smaller bar, to people who came to listen.", "thread": "music", "intensity": 2, "bloom": "fruit", "reason": "the music comes back"}, {"type": "leaf", "label": "Play it across the street", "text": "When a kid asks me how to start, I say: open the window and play it across the street.", "thread": "music", "intensity": 2, "bloom": "leaves", "reason": "his voice today"}]},
{"id": "lighthouse", "name": "The keeper's daughter", "blurb": "A winter of grief by the sea, and the light that is kept burning. A string quartet, slow, in D minor.", "text": "I grew up in the lighthouse on the headland, where my father kept the lamp and I counted ships. Every dusk he let me carry the oil up the stairs, and told me which captain was which. The winter I was sixteen he fell ill, and the doctor could not cross the ice for nine days. He died in February, and we buried him in the snow above the harbour. For three nights I could not climb the stairs, and the lamp stayed dark. On the fourth night a storm came up and I heard a ship's bell out past the rocks. I climbed the stairs and lit the lamp with his matches. I am the keeper now, and it has not been dark one night since.", "plan": {"title": "The Keeper's Daughter", "scene": {"style": "russian", "place": "shore", "season": "winter", "sky": "snow"}, "tree": "pine", "treeReason": "Staying green through the hardest season, alone on a headland.", "music": {"key": "Dm", "tempo": 60, "ensemble": "quartet", "phrase": 4, "theme": [[4, 4], [3, 1], [2, 1], [0, 2]]}}, "entries": [{"type": "growth", "label": "The light on the headland", "text": "I grew up in the lighthouse on the headland, where my father kept the lamp and I counted ships.", "thread": "home", "intensity": 2, "bloom": "leaves", "reason": "childhood"}, {"type": "friendship", "label": "Lamp oil and stories", "text": "Every dusk he let me carry the oil up the stairs, and told me which captain was which.", "thread": "father", "intensity": 2, "bloom": "none", "reason": "a father and daughter", "friend": "Father"}, {"type": "sadness", "label": "The winter he fell ill", "text": "The winter I was sixteen he fell ill, and the doctor could not cross the ice for nine days.", "thread": "father", "intensity": 3, "bloom": "none", "reason": "illness"}, {"type": "sadness", "label": "The funeral in the snow", "text": "He died in February, and we buried him in the snow above the harbour.", "thread": "father", "intensity": 3, "bloom": "none", "reason": "death"}, {"type": "pause", "label": "The lamp unlit", "text": "For three nights I could not climb the stairs, and the lamp stayed dark.", "thread": "home", "intensity": 2, "bloom": "none", "reason": "grief stops everything"}, {"type": "conflict", "label": "The storm", "text": "On the fourth night a storm came up and I heard a ship's bell out past the rocks.", "thread": "home", "intensity": 3, "bloom": "none", "reason": "danger and a choice"}, {"type": "hope", "label": "I lit it", "text": "I climbed the stairs and lit the lamp with his matches.", "thread": "home", "intensity": 3, "bloom": "flowers", "reason": "she takes up the light"}, {"type": "leaf", "label": "Still burning", "text": "I am the keeper now, and it has not been dark one night since.", "thread": "home", "intensity": 2, "bloom": "leaves", "reason": "her voice today"}]},
{"id": "summit", "name": "The north ridge", "blurb": "An expedition, a storm high on the mountain, and the turn back that saves them. An orchestra.", "text": "For ten years a photograph of the north ridge hung over my desk. We trained for three seasons, the four of us, on smaller mountains in worse weather. Tenzing, who had been up twice, agreed to rope with us. On the ninth day we reached camp three, higher than any of us had stood. That night the storm came over the ridge like an army, and the tent poles sang. At dawn two of us wanted the summit and two wanted to go down, and nobody would say it first. We turned back four hundred metres below the top. From the valley the ridge was clear and white, as if nothing had happened there. All four of us walked out. Tenzing said that is the only summit that counts. The photograph is still over my desk. I like it better now.", "plan": {"title": "The North Ridge", "scene": {"style": "classical", "place": "mountain", "season": "autumn", "sky": "storm"}, "tree": "oak", "treeReason": "Endurance, and the people who lean on it.", "music": {"key": "Em", "tempo": 84, "ensemble": "orchestra", "theme": [[0, 2], [2, 2], [4, 1], [5, 1], [7, 2]]}}, "entries": [{"type": "hope", "label": "A photograph of the ridge", "text": "For ten years a photograph of the north ridge hung over my desk.", "thread": "mountain", "intensity": 2, "bloom": "none", "reason": "a long ambition"}, {"type": "growth", "label": "Three seasons of training", "text": "We trained for three seasons, the four of us, on smaller mountains in worse weather.", "thread": "team", "intensity": 2, "bloom": "leaves", "reason": "preparation"}, {"type": "friendship", "label": "Tenzing ties in", "text": "Tenzing, who had been up twice, agreed to rope with us.", "thread": "team", "intensity": 2, "bloom": "flowers", "reason": "a guide joins", "friend": "Tenzing"}, {"type": "success", "label": "Camp three", "text": "On the ninth day we reached camp three, higher than any of us had stood.", "thread": "mountain", "intensity": 3, "bloom": "fruit", "reason": "a height won"}, {"type": "conflict", "label": "The storm on the ridge", "text": "That night the storm came over the ridge like an army, and the tent poles sang.", "thread": "mountain", "intensity": 3, "bloom": "none", "reason": "the mountain turns on them"}, {"type": "conflict", "label": "Go on or go down", "text": "At dawn two of us wanted the summit and two wanted to go down, and nobody would say it first.", "thread": "team", "intensity": 3, "bloom": "none", "reason": "the team divided"}, {"type": "failure", "label": "We turned back", "text": "We turned back four hundred metres below the top.", "thread": "mountain", "intensity": 3, "bloom": "none", "reason": "the summit is given up"}, {"type": "sadness", "label": "Looking up from the valley", "text": "From the valley the ridge was clear and white, as if nothing had happened there.", "thread": "mountain", "intensity": 2, "bloom": "none", "reason": "regret"}, {"type": "success", "label": "All four of us", "text": "All four of us walked out. Tenzing said that is the only summit that counts.", "thread": "team", "intensity": 3, "bloom": "fruit", "reason": "everyone lives"}, {"type": "leaf", "label": "The photograph stays", "text": "The photograph is still over my desk. I like it better now.", "thread": "mountain", "intensity": 2, "bloom": "leaves", "reason": "his voice today"}]},
{"id": "clocks", "name": "The room of soft clocks", "blurb": "A dream: a desert, a staircase that goes nowhere, and a clock that will not keep its shape. One piano.", "text": "Last night I dreamed of a door standing by itself in the desert, and I opened it. Inside was a staircase, and at the top of it a light like morning. I climbed for an hour, alone, and found I was below where I had begun. On a table lay my mother's kitchen clock, soft as cloth, sliding toward the edge. I tried to call out, and there was no sound at all. I caught the clock and it ran through my hands like water. Then I saw a window, and through it my own room, and myself asleep. I woke, and went to the kitchen, and wound the clock.", "plan": {"title": "The Room of Soft Clocks", "scene": {"style": "dali", "place": "desert", "season": "summer", "sky": "golden"}, "tree": "birch", "treeReason": "A thin pale tree alone on cleared ground, where a dream begins.", "music": {"key": "Am", "tempo": 66, "ensemble": "piano", "phrase": 4, "theme": [[0, 3], [4, 1], [3, 2], [-1, 2]]}}, "entries": [{"type": "growth", "label": "A door in the sand", "text": "Last night I dreamed of a door standing by itself in the desert, and I opened it.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "the dream begins"}, {"type": "hope", "label": "The staircase", "text": "Inside was a staircase, and at the top of it a light like morning.", "thread": "dream", "intensity": 2, "bloom": "flowers", "reason": "something promised"}, {"type": "conflict", "label": "The stairs that turn", "text": "I climbed for an hour, alone, and found I was below where I had begun.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "the dream turns on itself"}, {"type": "sadness", "label": "My mother's clock", "text": "On a table lay my mother's kitchen clock, soft as cloth, sliding toward the edge.", "thread": "dream", "intensity": 3, "bloom": "none", "reason": "time and loss"}, {"type": "pause", "label": "No sound at all", "text": "I tried to call out, and there was no sound at all.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "silence"}, {"type": "failure", "label": "It ran through my hands", "text": "I caught the clock and it ran through my hands like water.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "what cannot be held"}, {"type": "hope", "label": "The window", "text": "Then I saw a window, and through it my own room, and myself asleep.", "thread": "dream", "intensity": 2, "bloom": "none", "reason": "a way back"}, {"type": "leaf", "label": "I wound the clock", "text": "I woke, and went to the kitchen, and wound the clock.", "thread": "dream", "intensity": 2, "bloom": "leaves", "reason": "waking"}]},
{"id": "channel", "name": "Forty-one subscribers", "blurb": "Three friends, a school project and a video nobody watched, until someone did. A song band, bright and quick.", "text": "In tenth grade I started filming science experiments on my phone, with a tripod made of textbooks. Sam did the editing and Priya did the voice, because my voice shook. Our first video got six views, and four of them were us. Someone at school posted that it was the most boring thing online, and the whole classroom saw it. We made one a week anyway, all winter, in the classroom after school. In March a teacher in Lagos wrote that she showed our video to her class of sixty. We have forty-one subscribers now, and we know most of their names. If your voice shakes, press record anyway.", "plan": {"title": "Forty-One Subscribers", "scene": {"style": "anime", "place": "meadow", "season": "spring", "sky": "clear"}, "tree": "cherry", "treeReason": "Youth, and moments that pass quickly.", "music": {"key": "A", "tempo": 116, "ensemble": "song", "theme": [[0, 1], [0, 1], [2, 2], [4, 1], [2, 1], [1, 2]]}}, "entries": [{"type": "growth", "label": "A phone and a tripod", "text": "In tenth grade I started filming science experiments on my phone, with a tripod made of textbooks.", "thread": "channel", "intensity": 1, "bloom": "leaves", "reason": "a small start"}, {"type": "friendship", "label": "Sam and Priya", "text": "Sam did the editing and Priya did the voice, because my voice shook.", "thread": "friends", "intensity": 2, "bloom": "flowers", "reason": "friends join in", "friend": "Sam"}, {"type": "failure", "label": "Six views", "text": "Our first video got six views, and four of them were us.", "thread": "channel", "intensity": 2, "bloom": "none", "reason": "nobody watches"}, {"type": "conflict", "label": "The comment", "text": "Someone at school posted that it was the most boring thing online, and the whole classroom saw it.", "thread": "school", "intensity": 2, "bloom": "none", "reason": "mockery"}, {"type": "growth", "label": "One a week anyway", "text": "We made one a week anyway, all winter, in the classroom after school.", "thread": "channel", "intensity": 2, "bloom": "leaves", "reason": "persistence"}, {"type": "success", "label": "The teacher in Lagos", "text": "In March a teacher in Lagos wrote that she showed our video to her class of sixty.", "thread": "channel", "intensity": 3, "bloom": "fruit", "reason": "it reaches someone"}, {"type": "hope", "label": "Forty-one", "text": "We have forty-one subscribers now, and we know most of their names.", "thread": "channel", "intensity": 2, "bloom": "flowers", "reason": "a small real audience"}, {"type": "leaf", "label": "Press record", "text": "If your voice shakes, press record anyway.", "thread": "channel", "intensity": 2, "bloom": "flowers", "reason": "her voice today"}]}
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
  "place": "lake",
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
  "place": "mountain",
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
  "place": "courtyard",
  "season": "autumn",
  "sky": "golden",
  "picture": "A quiet yard behind a family home in present-day Chengdu, late on an autumn afternoon. To the front-right stands a laid table with steaming bowls and two stools, and beside it a small wooden stool. Warm golden light slants low through still air, catching the steam as it rises. Painted in a soft blue-green Chinese landscape manner, lyrical and gentle, like a long family memory.",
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
  "style": "dali",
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
for(const e of EXAMPLES){const r=READINGS[e.id];if(!r)continue;const {moments,composition,evidence,...analysis}=r;
 e.entries.forEach((entry,i)=>{const [role,tension,motivation]=moments[i];Object.assign(entry,{role,tension,motivation});});
 e.plan.analysis={...analysis,method:'edited',questions:[],evidence:evidence.map(([field,index])=>({field,quote:e.entries[index].text})),arc:e.entries.map((entry,i)=>({label:entry.label,role:entry.role,tension:entry.tension,summary:moments[i][3]}))};
 e.plan.music.composition=composition;
}

return EXAMPLES;
});
