/* =========================================================
 *  追星人的手机 —— 内容资料档
 *  之后要换成真正的偶像、图片、记录，只需要改这个文件。
 *  图片：把文件放进 img/ 文件夹，然后把 ph('...') 换成 'img/文件名.jpg'
 * ========================================================= */

// 占位图生成器：ph('文字', 色相0-360)
function ph(label, hue) {
  hue = hue == null ? 330 : hue;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="hsl(${hue},80%,78%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},70%,60%)"/>
  </linearGradient></defs><rect width="600" height="600" fill="url(#g)"/>
  <text x="300" y="320" font-size="44" text-anchor="middle" fill="#fff" font-family="sans-serif">${label}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// 微博配图：wbImgs('zyx-1222', 3) = img/weibo/zyx-1222-1.jpg ～ -3.jpg
const wbImgs = (key, n) => Array.from({ length: n }, (_, i) => `img/weibo/${key}-${i + 1}.jpg`);

// 口袋房间：同一天的一串消息，[谁, 文字或 { img / quote… }]；只标日期，不标几点
const pkDay = (at, list) => list.map(([from, m]) => ({ from, at, dateOnly: true, ...(typeof m === 'string' ? { text: m } : m) }));

window.PHONE_DATA = {
  year: 2026,
  /* ---------- 手机主人 ---------- */
  owner: '小星',
  ownerAvatar: ph('星', 330),
  identity: '追星女',
  idol: '柏里挑怡（柏欣妤、朱怡欣）',   // 粉丝属性：柏里挑怡的 CP 粉
  // 主屏幕「距离下一个行程」：自动挑还没过的第一个
  countdowns: [
    { title: '4周年', date: '2026-02-27' },
    { title: '5周年', date: '2027-02-27' },
  ],

  /* ---------- 锁屏 ---------- */
  lock: {
    passcode: '0227',                 // 四位数密码
    hint: '提示：一个很重要的纪念日（月月日日）',
    wallpaper: ph('', 300),
  },

  homeWallpaper: ph('', 260),

  /* ---------- 剧情 ----------
   * 一段 = 手机时间跳到 start → 微信收到 incoming → 玩家照 script 对话 → 时间走到 end.at → 新内容出现
   * 玩家看完微博、回到主屏幕，就会自动进入下一段。
   *
   * 微博、相册、备忘录、票夹、其他聊天都只看自己的日期：手机时间到了那天才会出现，不用在这里设置。
   *
   * incoming：对方先传来的消息；unread 不写就等于对方消息的条数
   * script  ：每一步的 options 是玩家可以按的话（一个 = 直接发送，多个 = 选一句），按了之后依序出现 reply
   *   - from:'me' 的 reply 会自动发出，不用玩家点
   *   - { time:'文字' } 是聊天中间的灰色旁白，用来带过时间
   * end.banner：时间走到 end.at 时跳出的通知；tab:'me' 表示点开后停在「我的」；open:'pocket' 表示点开口袋48
   * task（可以不写）：聊完之后玩家要做的事，做完才会进入下一段
   *   - { type:'post', id:'jan01' }    玩家自己发一条微博；内容写在 weibo.feed，那条要有同样的 byPlayer:'jan01'
   *   - { type:'pocket', room:'zyx' }  打开口袋48，看这个人的房间
   * 没有微信对话的一段：incoming 和 script 都写 []
   *
   * first（可以不写）：先看内容，看了之后才收到 incoming 的微信
   *   - { type:'weibo', banner:{…} }              打开微博就算看了
   *   - { type:'douyin', id:'视频编号', banner:{…} }  按下播放就算看了
   *   - wait：看了之后隔几秒微信才来（不写是 5 秒；提早回主屏幕会马上来）
   */
  storyChat: 'y',
  story: [
    {
      title: '元旦',
      start: '2026-01-01 00:00',
      incoming: [
        { from: 'them', text: '新年快乐', at: '2026-01-01 00:00' },
      ],
      script: [
        { options: [{ text: '新年快乐!', at: '2026-01-01 00:01' }] },
      ],
      end: { at: '2026-01-01 22:00', banner: { app: '微博', title: '微博', text: '你关注的博主发布了新微博' } },
      task: { type: 'post', id: 'jan01' },
    },
    {
      title: '口袋爱!',
      start: '2026-01-06 20:00',
      incoming: [
        { from: 'them', text: '!!!!', at: '2026-01-06 20:00' },
        { from: 'them', text: '口袋爱!', at: '2026-01-06 20:00' },
      ],
      script: [
        { options: [{ text: '我去康康', at: '2026-01-06 20:01' }] },
      ],
      end: { at: '2026-01-06 20:06', banner: { app: '口袋48', title: '朱怡欣的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', room: 'zyx' },
    },
    {
      title: '谢谢你的星星✨',
      start: '2026-01-25 00:41',
      incoming: [], script: [],
      end: { at: '2026-01-25 00:41', banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '发布了新微博' } },
      task: { type: 'post', id: 'jan25' },
    },
    {   // 表上没写几点，时间是暂定的
      title: '晚会花絮',
      start: '2026-02-17 20:00',
      first: { type: 'weibo', banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '发布了新微博' } },
      incoming: [
        { from: 'them', text: '花絮看了吗', at: '2026-02-17 20:10' },
      ],
      script: [
        { options: [
          { text: '看了', at: '2026-02-17 20:11', reply: [
            { from: 'them', text: '黏黏糊糊xql', at: '2026-02-17 20:11' },
          ] },
          { text: '公司这么穷吗 两个人坐一张椅子', at: '2026-02-17 20:11', reply: [
            { from: 'them', text: '你豹猫日常罢了', at: '2026-02-17 20:12' },
          ] },
        ] },
      ],
      end: { at: '2026-02-17 20:12' },
    },
    {   // 17:17 是抖音真正的发布时间，聊天时间是暂定的
      title: '双人抖音',
      start: '2026-02-19 17:17',
      first: { type: 'douyin', id: '7608502929172515947', wait: 22, banner: { app: '抖音', title: '道明五', text: '发布了新作品：#我们俩 #新年快乐' } },
      incoming: [
        { from: 'them', text: '啊啊啊啊啊啊啊', at: '2026-02-19 17:19' },
      ],
      script: [
        { options: [
          { text: '今天是什么日子', at: '2026-02-19 17:20', reply: [
            { from: 'them', text: '好日子', at: '2026-02-19 17:20' },
          ] },
          { text: '啊啊啊啊啊啊啊', at: '2026-02-19 17:20' },
        ] },
      ],
      end: { at: '2026-02-19 17:21' },
    },
    /* 【先收起来】2/19 之后的剧情：写好后删掉这一行和下面的结束行就会恢复（app.js 的 SAVE_KEY 版本号要加一）
    {
      title: '0227 四周年',
      start: '2026-02-26 10:54',
      incoming: [
        { from: 'them', text: '两人上线啦!!!', at: '2026-02-26 10:54' },
      ],
      script: [
        { options: [{ text: '来了来了', at: '2026-02-26 10:54', reply: [
          { from: 'them', text: '快点', at: '2026-02-26 10:55' },
          { from: 'them', text: '我手机都快拿不稳了', at: '2026-02-26 10:55' },
          { time: '你们一边看直播，一边聊天' },
          { from: 'them', text: '昨晚23:43 两个人同一分钟发微博 你看到没', at: '2026-02-26 11:20' },
        ] }] },
        { options: [
          { text: '看到了 我截图了', at: '2026-02-26 11:21', reply: [
            { from: 'them', text: '谁没截', at: '2026-02-26 11:21' },
          ] },
          { text: '巧合吧（冷静）', at: '2026-02-26 11:21', reply: [
            { from: 'them', text: '你先把嘴角放下来再打字', at: '2026-02-26 11:21' },
          ] },
        ] },
        { options: [{ text: '先不说了 我专心看', at: '2026-02-26 11:22', reply: [
          { from: 'them', text: '你刚刚就该专心看', at: '2026-02-26 11:22' },
          { time: '看完直播又看了一整天切片，不知不觉就到了半夜' },
          { from: 'them', text: '还有两分钟', at: '2026-02-26 23:58' },
        ] }] },
        { options: [{ text: '四年了', at: '2026-02-26 23:59', reply: [
          { from: 'them', text: '四年了', at: '2026-02-26 23:59' },
          { from: 'them', text: '0227快乐🌹', at: '2026-02-27 00:00' },
        ] }] },
      ],
      end: { at: '2026-02-27 00:00', banner: { app: '微博', title: '啥时候再跳牛奶香槟', text: '你的微博已发布', tab: 'me' } },
    },
    {
      title: '跨年夜',
      start: '2026-12-31 13:31',
      unread: 1,
      incoming: [
        { from: 'me', text: '我这么大个豹猫呢', at: '2026-12-31 12:06' },
        { from: 'them', text: '狗窝安眠药发力', at: '2026-12-31 12:06' },
        { from: 'them', text: '起了', at: '2026-12-31 13:31' },
      ],
      script: [
        { options: [{ text: '这么累昨晚干嘛去了', at: '2026-12-31 13:31', reply: [
          { from: 'them', text: '明知故问', at: '2026-12-31 13:32' },
          { from: 'me', text: '今年难得一起跨年耶', at: '2026-12-31 13:33' },
        ] }] },
        { options: [
          { text: '会直播吗', at: '2026-12-31 13:33', reply: [
            { from: 'them', text: '窥私欲警告', at: '2026-12-31 13:35' },
          ] },
          { text: '可以一起吃12颗葡萄', at: '2026-12-31 13:33', reply: [
            { from: 'them', text: '好不容易忘了那篇文', at: '2026-12-31 13:35' },
          ] },
        ] },
      ],
      end: { at: '2026-12-31 13:36' },
    },
    【收起来的部分到这里】 */
  ],
  ending: { title: '试玩版到这里', text: '后面的剧情之后再补上' },

  /* ---------- 微信 ----------
   * 列表顺序 = 下面 chats 的顺序（某半的对话写在上面的 story）
   * history 里的消息到了 at 的时间才会出现；一条都还没有的聊天不会显示在列表
   * 消息格式：{ from:'me'|'them', text:'...', at:'2026-12-31 13:31' }，图片用 img:，红包这类卡片用 card:
   */
  chats: [
    {
      id: 'y',
      name: '某半',
      avatar: ph('Y', 200),
      history: [],
    },
    {
      id: 'bot',
      name: '🤖',
      avatar: 'img/bot-group.png',          // 列表里的头像（外面）
      memberAvatar: 'img/bot-avatar.png',   // 聊天里每条消息的头像（里面）
      history: [
        { from: 'them', text: '【朱怡欣房间】\n朱怡欣: 😵\n2026/12/31 13:30:24', at: '2026-12-31 13:30:24' },
        { from: 'them', text: '【柏欣妤房间】\n柏欣妤: 🥱\n2026/12/31 13:30:29', at: '2026-12-31 13:30:29' },
      ],
    },
    {
      id: 'niu',
      name: '🟡🐂',
      avatar: 'img/niu-avatar.png',
      history: [
        { from: 'them', text: '总共700', at: '2026-08-20 11:05' },
        { from: 'me', card: 'img/hongbao.png', label: '[微信红包]', at: '2026-08-20 11:08' },   // card：红包/转账这类卡片图，原尺寸显示、不加气泡
      ],
    },
  ],

  /* ---------- 微博 ----------
   * author：'me' 表示手机主人；其他人直接写 name + avatar
   * date：发布时间，手机时间到了才会出现；画面上的「昨天」「2-25」会自动换算
   * pinned：置顶（只在该博主的主页显示标记，并排在最前）
   * byPlayer：玩家自己按「发布」之后才会出现（对应剧情的 task）
   * video：影片长度，第一张图会显示成影片封面
   * commentCount：显示的评论数；不写就用 comments 的条数
   * repost：转发的原微博（可选）
   * comments：点进微博后看到的评论
   */
  weibo: {
    profile: {
      name: '啥时候再跳牛奶香槟',
      bio: '柏里挑怡🌹',
      banner: ph('', 320),
      following: 128, followers: 356,
    },
    // 其他博主：帖子里写 author: 'zyx' 就会套用这里的资料，点头像或名字能进主页
    users: {
      zyx: {
        name: 'GNZ48-朱怡欣-', bio: '人气偶像组合GNZ48 成员 朱怡欣', verified: true,
        avatar: 'img/weibo/zyx-avatar.jpg', banner: 'img/weibo/zyx-banner.jpg',
        following: '264', followers: '110.3万', posts: '1110',
      },
      bxy: {
        name: 'SNH48-柏欣妤', bio: '人气偶像团体SNH48成员 柏欣妤', verified: true,
        avatar: 'img/weibo/bxy-avatar.jpg', banner: ph('', 210),   // 封面之后换成真的
        following: '79', followers: '63.4万', posts: '740',
      },
      zyx2: {   // 朱怡欣小号
        name: '我这佛光普照艳阳高照那你呢', bio: '没有暴风雪🌨️', verified: false,
        avatar: 'img/weibo/zyx2-avatar.jpg', banner: ph('', 30),
        following: '25', followers: '6.1万', posts: '158',
      },
      yyh: {    // 应援会
        name: '柏里挑怡的玫瑰花园', bio: 'SNH48-柏欣妤✖️GNZ48-朱怡欣 🌹b站抖音同名', verified: true,
        avatar: 'img/weibo/yyh-avatar.jpg', banner: ph('', 340),
        following: '13', followers: '3.5万', posts: '3680',
      },
      lu: {     // 同好
        name: '河边有只鹿', bio: '🦌O_o', verified: true,
        avatar: 'img/weibo/lu-avatar.jpg', banner: ph('', 120),
        following: '224', followers: '239', posts: '1210',
      },
    },
    feed: [
      { author: 'me', date: '2026-12-21 14:00', text: '今年最后一次线下应援，杯套发完了！大家明天一起蹲年末舞台🎤',
        images: [ph('杯套', 15), ph('应援墙', 45), ph('合照', 350)], reposts: 12, likes: 230,
        comments: [{ name: '阿柚', text: '你手机记得充电啊！' }] },
      { author: 'zyx', date: '2026-12-22 17:23', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '世界变化不停 没有小猪寸步难行🐽', images: wbImgs('zyx-1222', 3),
        reposts: 408, commentCount: 656, likes: 2505, comments: [] },
      { author: 'zyx', date: '2026-12-21 18:28', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '你会喜欢吗', images: wbImgs('zyx-1221', 8),
        reposts: 685, commentCount: 1028, likes: 5256, comments: [] },
      { author: 'me', date: '2026-11-28 22:00', text: '拿奖了！！！！！哭到隐形眼镜掉出来',
        repost: { name: '偶像A', text: '谢谢一直陪在我身边的你们，这个奖属于大家。', images: [ph('奖杯', 50)] },
        reposts: 3, likes: 88, comments: [] },
      { author: 'zyx', date: '2026-11-22 19:12', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '封印解除💞', images: wbImgs('zyx-1122', 6),
        reposts: 604, commentCount: 1675, likes: 6132, comments: [] },
      { author: 'zyx', pinned: true, date: '2026-08-09 21:15', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '谁说少年心气是不可再生之物🍂\n明明就是野火烧不尽 春风吹又生🍃', images: wbImgs('zyx-0809', 4),
        reposts: 12000, commentCount: 4789, likes: 16000, comments: [] },
      { author: 'zyx', pinned: true, date: '2026-07-15 22:13', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '和你们一起以心为注💘', images: wbImgs('zyx-0715', 9),
        reposts: 87000, commentCount: 3115, likes: 15000, comments: [] },
      { author: 'me', date: '2026-02-27 00:00', text: '柏里挑怡0227四周年快乐🌹', images: [], reposts: 27, likes: 227, comments: [{ name: '某半', text: '🌹' }] },
      { author: 'zyx', date: '2026-02-25 23:43', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '🌼', images: [], reposts: 1450, commentCount: 3467, likes: 14000, comments: [] },
      { author: 'bxy', date: '2026-02-25 23:43', from: 'iPhone 17 Pro Max', topic: '柏欣妤超话',
        text: '🌊💨', images: [], reposts: 1271, commentCount: 2337, likes: 14000, comments: [] },
      { author: 'bxy', date: '2026-01-01 21:19', from: 'iPhone 17 Pro Max', topic: '柏欣妤超话',
        text: '把🍄吃掉的话\n你就要死翘翘啦😮', images: wbImgs('bxy-0101', 11), reposts: 729, commentCount: 2113, likes: 7869, comments: [] },
      { author: 'zyx2', date: '2026-01-01 22:00', dateOnly: true,   // 原微博已看不到，转发、评论、赞的数字不明，所以不写
        text: '新年快乐💗 祝你愿望成真✨', images: wbImgs('zyx2-0101', 4) },
      { author: 'me', byPlayer: 'jan01', date: '2026-01-01 22:05',
        text: '新年快乐~\n@SNH48-柏欣妤 @GNZ48-朱怡欣- \n@我这佛光普照艳阳高照那你呢 @就一小波波', images: [], reposts: 0, likes: 0, comments: [] },
      { author: 'yyh', date: '2026-01-25 00:41', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n2026.01.25 柏柏直播\n\n“谢谢你的星星✨”\n\n信誉生日快乐🎂', images: wbImgs('yyh-0125', 1), video: '3:11',
        reposts: 136, commentCount: 68, likes: 1208, comments: [] },
      { author: 'me', byPlayer: 'jan25', date: '2026-01-25 00:45', topic: '柏里挑怡超话',
        text: '星星📝\n月亮📝\n羽绒服📝\n不叫阿姨，是妈妈📝', images: [], reposts: 0, likes: 0, comments: [] },
      { author: 'yyh', date: '2026-02-13 10:38', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260212 柏柏朱朱直播\n\n宝宝们一起直播咯🤩', images: wbImgs('yyh-0213', 1), video: '26:55',
        reposts: 41, commentCount: 12, likes: 897, comments: [] },
      { author: 'yyh', date: '2026-02-17 20:00', dateOnly: true, from: 'iPhone客户端', topic: '柏里挑怡超话',   // 实际是 2/18 11:23 发的，剧情放在 2/17，所以不显示几点
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260217 SNH48官博\n\n🎆湖北卫视新年晚会录制Vlog柏朱cut\n\n大家新年快乐🤩', images: wbImgs('yyh-0217', 1), video: '7:02',
        reposts: 44, commentCount: 32, likes: 880, comments: [] },
      { author: 'lu', date: '2025-12-26 17:07', from: 'Android客户端', topic: '柏里挑怡超话',
        text: '又来发传单了\n全糖菜单参考一下(・∀・)つ📃', images: wbImgs('lu-1226', 1),
        reposts: 104, commentCount: 92, likes: 899, comments: [] },
    ],
  },

  /* ---------- 口袋48（只有朱怡欣、柏欣妤的房间）----------
   * members：昵称、头像、昵称旁的小标签、气泡样式（bubble：'lace' 紫色花边 / 'white' 白底黑框）
   * rooms  ：每个房间的消息，照时间先后写，手机时间到了那天才会出现
   *   { from:'zyx'|'bxy', at:'2026-01-06 20:06', text:'...' }
   *   - 两个人可以互相串门：在朱的房间写 from:'bxy' 就是柏来说话
   *   - dateOnly:true  只知道日期、不确定几点，画面上就只显示日期
   *   - img:'img/xxx.jpg'  图片；还没有图时用 ph('说明')
   *   - quote:'...'  翻牌：灰色框里粉丝的留言，text 是她的回复
   */
  pocket: {
    members: {
      zyx: { name: 'GGB_', avatar: 'img/weibo/zyx-avatar.jpg', tag: 'Z', tagColor: '#e8547a', bubble: 'lace' },
      bxy: { name: 'SNH48-柏欣妤', avatar: 'img/weibo/bxy-avatar.jpg', tag: 'NII', tagColor: '#a77bc0', bubble: 'white' },
    },
    rooms: [
      { id: 'zyx', name: '朱怡欣的房间', team: 'GNZ48-朱怡欣', bg: '#c6c6c8', messages: [
        ...pkDay('2026-01-06 20:06', [
          ['zyx', '白新宇这个人'], ['zyx', '小学生辣条音'], ['zyx', '然后每局一开始就嗷嗷喊'],
          ['zyx', '有没有人给我买一把奥丁'], ['zyx', '每次听到她这个声音'], ['zyx', '我就会忍不住感叹'], ['zyx', '她一定没法网恋'],
          ['bxy', '不需要哈'], ['bxy', '一转头就在贼笑'], ['bxy', '我就知道！'], ['bxy', '蛐蛐我！'],
          ['zyx', { img: 'img/pocket/paijian.png' }],
          ['zyx', '没事的'], ['zyx', '各花入各眼'], ['zyx', '小学生也有自己的市场'],
          ['bxy', { img: 'img/pocket/baigou.png' }],
          ['zyx', '爱吃辣条的人也很多❤️'], ['bxy', '恶评'], ['zyx', '中国第一辣条奥丁杀手🇨🇳'],
          ['bxy', { img: 'img/pocket/daibu.png' }], ['bxy', '别太爱吃辣条🫰谢谢'],
        ]),
        ...pkDay('2026-03-06 18:17', [
          ['zyx', '老师的🐶'], ['zyx', { img: 'img/pocket/lvyigou.png' }], ['zyx', '125水瓶🐶'],
          ['bxy', { img: 'img/pocket/maomao.png' }],
          ['zyx', '闻味儿来了？'], ['zyx', { img: 'img/pocket/paijian.png' }], ['zyx', '好狗'],
        ]),
        { from: 'zyx', at: '2026-12-31 13:30:24', text: '😵' },
      ] },
      { id: 'bxy', name: '柏欣妤的房间', team: 'SNH48-柏欣妤', bg: 'linear-gradient(#5d7b9c,#25324a 55%,#1b2233)', messages: [
        ...pkDay('2026-03-08 16:04', [
          ['bxy', { img: 'img/pocket/hua.png' }], ['bxy', '出门洗头理发店老板送了花'], ['bxy', '我没洗'], ['bxy', '注意心在洗'], ['bxy', '我陪她洗头'],
          ['bxy', '她请我喝了一杯归云南'], ['bxy', '然后在群里抢了两个红包'], ['bxy', '回本了'],
          ['bxy', '抢了我37'], ['bxy', '抢了tcc23'], ['bxy', '😤😤😤'],
        ]),
        ...pkDay('2026-07-08 21:37', [
          ['bxy', '🐽在排练'], ['bxy', '我坐在旁边剥了一个晚上🦞'], ['bxy', '老师编舞还没编好呢'], ['bxy', '这两天还没那么忙'], ['bxy', '就对接对接对接内容'],
          ['bxy', '剥了两盆'], ['bxy', '然后她练完了正好也剥完了'], ['bxy', { img: 'img/pocket/longxia.jpg' }], ['bxy', '爽吃了一下'],
          ['bxy', '这个🦞店唯一不好的'], ['bxy', '素'], ['bxy', '他说吃🦞就是要享受剥虾的过程'], ['bxy', '🙄'], ['bxy', '没有一个人会享受的🙄'],
        ]),
        ...pkDay('2026-07-16 17:44', [
          ['bxy', { text: '偷跑啦', quote: '双巡1000多个我现在都怕抢不到' }], ['bxy', '不会的'], ['bxy', '双巡争取的大场馆'], ['bxy', '位置更多'], ['bxy', '1700的'], ['bxy', '也担心呢'],
          ['bxy', '效果好后面的话就能进馆了'], ['bxy', '👀'], ['bxy', '所以第一场很重要的'],
          ['bxy', { text: '一步一个🐾', quote: '看着我们信誉从小小的剧场300+到个巡600+到生日会700+到双巡1700+ 泪目了。。' }], ['bxy', '能来的都来'],
        ]),
        { from: 'bxy', at: '2026-12-31 13:30:29', text: '🥱' },
      ] },
    ],
  },

  /* ---------- 抖音（她收藏的视频）----------
   * id：影片编号，打开分享链接后网址 douyin.com/video/ 后面那串数字；播放时直接用抖音官方播放器
   * date：发布时间，手机时间到了才会出现；length：影片长度；cover：封面图
   */
  douyin: {
    videos: [
      { id: '7608502929172515947', date: '2026-02-19 17:17', author: '道明五', text: '#我们俩 #新年快乐', length: '00:17', cover: 'img/douyin/douyin-0219.jpg' },
    ],
  },

  /* ---------- 相册 ---------- */
  albums: ['全部', '舞台', '应援', '周边', '日常'],
  photos: [
    { src: ph('1月 · 新年舞台', 330), album: '舞台', date: '2026-01-01', caption: '新年第一个舞台，开年就被帅到' },
    { src: ph('2月 · 四周年', 280), album: '应援', date: '2026-02-27', caption: '0227 四周年快乐' },
    { src: ph('3月 · 签售', 10), album: '应援', date: '2026-03-21', caption: '第一次签售，讲话都在抖' },
    { src: ph('4月 · 应援手灯', 190), album: '周边', date: '2026-04-08', caption: '手灯到货' },
    { src: ph('5月 · 演唱会', 300), album: '舞台', date: '2026-05-20', caption: '演唱会！全场一起合唱' },
    { src: ph('6月 · 专辑开箱', 40), album: '周边', date: '2026-06-02', caption: '新专辑开箱，抽到本命小卡！' },
    { src: ph('7月 · 综艺截图', 160), album: '日常', date: '2026-07-15', caption: '这个表情包我收了' },
    { src: ph('8月 · 机场', 220), album: '日常', date: '2026-08-30', caption: '接机（远远看到一眼也值了）' },
    { src: ph('9月 · 拼图', 350), album: '周边', date: '2026-09-09', caption: '' },
    { src: ph('10月 · 巡演', 260), album: '舞台', date: '2026-10-24', caption: '巡演第二站' },
    { src: ph('11月 · 颁奖', 50), album: '舞台', date: '2026-11-28', caption: '拿奖了！！！哭死' },
    { src: ph('12月 · 应援咖啡', 15), album: '应援', date: '2026-12-21', caption: '今年最后一次应援～' },
  ],

  /* ---------- 备忘录（这一年的追星记录）---------- */
  notes: [
    { title: '2026 追星年度总结', date: '2026-12-20', pinned: true,
      body: '今年看了 3 场演唱会、1 次签售、买了 6 张专辑。\n最难忘：2/27 四周年，零点一起倒数。\n明年目标：抢到内场第一排！' },
    { title: '1 月', date: '2026-01-31', body: '1/1 新年舞台直播\n1/15 新歌预告' },
    { title: '2 月', date: '2026-02-28', body: '2/26 一起看直播\n2/27 柏里挑怡四周年！' },
    { title: '3 月', date: '2026-03-31', body: '3/21 第一次去签售！说了「请照顾好身体」' },
    { title: '4 月', date: '2026-04-30', body: '（待补）' },
    { title: '5 月', date: '2026-05-31', body: '5/20 演唱会' },
    { title: '6 月 ～ 12 月', date: '2026-12-01', body: '（之后再补上详细记录）' },
    { title: '抢票清单', date: '2026-09-01', body: '☐ 巡演第三站\n☑ 巡演第二站\n☑ 5/20 演唱会' },
  ],

  /* ---------- 日历 ---------- */
  events: [
    { date: '2026-01-01', title: '新年舞台', emoji: '🎤' },
    { date: '2026-02-27', title: '柏里挑怡 四周年', emoji: '🌹' },
    { date: '2026-03-21', title: '签售会', emoji: '✍️' },
    { date: '2026-05-20', title: '演唱会', emoji: '🎤' },
    { date: '2026-06-02', title: '新专辑发行', emoji: '💿' },
    { date: '2026-08-30', title: '接机', emoji: '✈️' },
    { date: '2026-10-24', title: '巡演第二站', emoji: '🎤' },
    { date: '2026-11-28', title: '年度颁奖典礼', emoji: '🏆' },
    { date: '2026-12-21', title: '年末应援咖啡', emoji: '☕' },
    { date: '2026-12-22', title: '年末舞台 直播 20:00', emoji: '📺' },
  ],

  /* ---------- 票夹 ---------- */
  tickets: [
    { title: '偶像A 演唱会', date: '2026-05-20 19:30', place: '某某体育馆', seat: '内场 B 区 12 排 8 号', color: 300 },
    { title: '偶像A 巡演 第二站', date: '2026-10-24 19:00', place: '某某巨蛋', seat: '看台 3 楼 F 区', color: 200 },
    { title: '年度颁奖典礼', date: '2026-11-28 18:00', place: '某某中心', seat: '观众席 A-22', color: 40 },
  ],
};
