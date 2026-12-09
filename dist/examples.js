/* Example stories, already read into moments, so the whole path (story → tree → music) can be tried with no AI key.
   Each has the story text, the plan a reader would return (title, kind of tree, key, tempo, ensemble, one-bar theme) and its entries. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeExamples=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
return [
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
 plan:{title:'院子里的柿子树',scene:{place:'meadow',season:'autumn',sky:'mist'},tree:'persimmon',treeReason:'院子中间的那棵柿子树。',music:{key:'G',tempo:72,ensemble:'trio',theme:[[0,2],[1,1],[2,1],[4,2],[5,2]]}},
 entries:[
  {type:'growth',label:'外婆的院子',text:'小时候，我在外婆的院子里长大，院子中间有一棵柿子树。',thread:'家',intensity:2,bloom:'leaves',reason:'开始的地方'},
  {type:'growth',label:'跟外公学二胡',text:'六岁那年，外公教我拉二胡，我每天放学后练一个小时。',thread:'二胡',intensity:2,bloom:'leaves',reason:'日复一日的练习'},
  {type:'failure',label:'第一次比赛',text:'第一次上台比赛，我紧张得拉错了好几个音，没有获奖。',thread:'二胡',intensity:2,bloom:'none',reason:'失利'},
  {type:'sadness',label:'外公住院',text:'那年冬天外公生病住院。',thread:'家',intensity:3,bloom:'none',reason:'担心与难过'},
  {type:'pause',label:'放下二胡',text:'我很久没有碰二胡。',thread:'二胡',intensity:2,bloom:'none',reason:'停了下来'},
  {type:'friendship',label:'小雨和民乐团',text:'同桌小雨拉着我加入了学校的民乐团，我们成了最好的朋友。',friend:'小雨',thread:'二胡',intensity:2,bloom:'flowers',reason:'把我拉回来的朋友'},
  {type:'success',label:'合奏一等奖',text:'初三那年，我们的合奏在市里得了一等奖。',thread:'二胡',intensity:3,bloom:'fruit',reason:'一起得到的成果'},
  {type:'hope',label:'柿子树下的《良宵》',text:'外公出院那天，我在柿子树下为他拉了一首《良宵》。',thread:'家',intensity:3,bloom:'flowers',reason:'团圆与希望'},
  {type:'leaf',label:'教孩子们拉琴',text:'现在我每个周末教邻居家的孩子拉琴，告诉他们拉错了也没关系。',thread:'二胡',intensity:2,bloom:'leaves',reason:'现在的声音'}]}
];
});
