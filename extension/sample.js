// Original short fiction and editorial notes. No provider calls for this document.
const entries = [
  [
    'At low tide, a path of flat stones came to light between the town and its smallest library. By noon the sea would put it away again.',
    '退潮时，镇子和镇上最小的图书馆之间，露出一条平石铺成的小路。到了正午，海又会把它收起来。',
    'came to light', '显露出来', 'come to light 常说原先不为人知的事被发现。这里写石头真正见了光，也为后文的发现留了一个伏笔。',
    'A missing page came to light during the move.', '搬家时，人们找到了那张遗失的书页。',
    '海会把路“收起来”，仿佛这条路是每天用完就能收进抽屉的小物件。第一段就给借书定下了时限。',
    '把 put it away 换成 cover it，涨潮的意思还在，但海不再像会收拾东西的人。'
  ],
  [
    'On my first morning behind the desk, I found a pair of dry socks in every drawer. I took them for a joke until my third visitor arrived.',
    '第一天早上坐到借阅台后面，我发现每个抽屉里都有一双干袜子。我还以为是谁在开玩笑，直到第三位读者进门。',
    'took them for', '把它们当成了', 'take A for B 常带有看错、误认的意思。这里的 them 指那些干袜子。',
    'I took the distant bell for a phone ringing.', '我把远处的钟声听成了电话铃。',
    '袜子没有马上得到解释。读者先跟着叙述者笑，再一起等第三位来客。',
    '“每个抽屉”暗示这是日常准备。初来的人觉得奇怪，熟悉潮水的人早就习惯了。'
  ],
  [
    'She set a wet book on the counter. A drop of water made its way down the spine and stopped at the gold number seven.',
    '她把一本湿书放在台面上。一滴水顺着书脊慢慢往下走，停在烫金的数字七上。',
    'made its way', '缓缓移动', 'make one’s way 把移动写成一段有过程的路程。主语也可以是一滴水、一缕光。',
    'A thin stripe of sun made its way across the rug.', '一道细细的阳光缓缓移过地毯。',
    '叙述从整条石路缩到一滴水，最后停在数字七。镜头变小，读者的目光也收到了书上。',
    '如果只说“书湿了”，我们就不会特意记住七这个数字，后面的呼应也会变弱。'
  ],
  [
    '“I can pay for the book,” she said. “It’s the notes in the margins I can’t replace.” She opened it to a map of the bay.',
    '“书我赔得起，”她说，“可页边的那些笔记，我没法赔。”她翻到一张海湾地图。',
    'in the margins', '在页边空白处', 'margin 在书页上是留白。复数常指多处页边，也可以借指较少被人注意的地方。',
    'He drew tiny bicycles in the margins of his notebook.', '他在笔记本的页边画了一辆辆小自行车。',
    '她把书分成可以买到的印刷内容和没法重买的手写内容。接下来要找的正是后者。',
    'pay 和 replace 的差别很关键。付清价钱，原来那些人留下的字也不会因此回来。'
  ],
  [
    'Seven small arrows pointed out to sea. Beside each one, a different hand had written the time of the last safe crossing.',
    '七支小箭头指向海面。每支箭旁边，都有一种不同的笔迹，写着最后还能安全过海的时刻。',
    'a different hand', '不同的笔迹', 'hand 可以指一个人的书写风格。a different hand 让人从字迹想到写字的人。',
    'The last two lines were written in a different hand.', '末尾两行换了一种笔迹。',
    '七支箭头和书脊上的七彼此呼应。字迹各异，说明这张地图经由许多人的手慢慢补全。',
    '书里没有交代七个人的名字。笔迹足以让我们意识到，地图背后还有一群人。'
  ],
  [
    'By the time I fetched a towel, the ink had begun to run. We laid the pages flat and waited for the paper to let go of the water.',
    '等我拿来毛巾，墨已经开始洇了。我们把书页摊平，等纸一点点松开含着的水。',
    'let go of', '松开，放开', 'let go of 后面接原本抓住的东西，也常用来写终于放下某种情绪。',
    'She let go of the rope with one hand.', '她用一只手松开了绳子。',
    '纸像一只抓着水的手。上一段里看不见的书写者，到了这里仿佛又隐约出现了。',
    'run 在这里写墨迹流散。水和墨都在动，人能做的动作却只剩下等。'
  ],
  [
    'At eleven, the door swung open. One by one, people came in with pencils. Nobody asked what had happened.',
    '十一点，门一下子开了。人们一个接一个地带着铅笔走进来。谁也没问出了什么事。',
    'One by one', '一个接一个地', '强调各自依次发生，读起来有停顿感。all at once 则表示一齐发生。',
    'One by one, the lights across the river went out.', '河对岸的灯一盏接一盏地熄灭了。',
    '人们带着铅笔出现，读者可以自己推断他们打算做什么。没人开口，行动已经给出了答案。',
    '离正午只剩一小时。时间在收紧，陆续进门的节奏却很平静。'
  ],
  [
    'When the tide turned, the map was dry. It held eight arrows now. I slipped a fresh pair of socks into the empty drawer.',
    '潮水转向时，地图已经干了。现在上面有八支箭头。我往空抽屉里悄悄放进了一双干净袜子。',
    'slipped', '轻轻地放进', 'slip something into something 常写一个迅速、轻巧、不引人注意的动作。',
    'I slipped a note into the lunch bag.', '我悄悄往午餐袋里塞了张纸条。',
    '七变成了八。这张地图多了一次新的经验。叙述者补上袜子，也接过了照看后来者的工作。',
    '故事没有说第八支箭是谁画的。最后一双袜子让我们看见，参与照料这件事也可以很小。'
  ]
]

export const sample = {
  sample: true, title: 'The Library at Low Tide', url: '',
  blocks: entries.map(([text, translation, term, meaning, usage, example, exampleZh, first, next]) =>
    ({ text, translation, term, word: { meaning, usage, example, exampleZh }, first, next }))
}
