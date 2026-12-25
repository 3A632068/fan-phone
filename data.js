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

// 简单的头像占位图：face('羊', 色相)，一个颜色配一个字
const face = (ch, hue) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="hsl(${hue},45%,68%)"/><text x="50" y="52" font-size="50" text-anchor="middle" dominant-baseline="central" fill="#fff" font-family="sans-serif">${ch}</text></svg>`);

// QQ 群消息：同一个时间的几条写在一起，[谁, 内容]；只写名字 = 撤回了一条消息
const qqAt = (at, list) => list.map(([from, text, quote]) => text ? { from, at, text, quote } : { from, at, recall: true });   // quote：回复别人时，气泡里灰底的原消息

// 微博配图：wbImgs('zyx-1222', 3) = img/weibo/zyx-1222-1.jpg ～ -3.jpg
const wbImgs = (key, n) => Array.from({ length: n }, (_, i) => `img/weibo/${key}-${i + 1}.jpg`);

// 口袋房间：同一天的一串消息，[谁, 文字或 { img / quote… }]；只标日期，不标几点
const pkDay = (at, list) => list.map(([from, m]) => ({ from, at, dateOnly: true, ...(typeof m === 'string' ? { text: m } : m) }));

window.PHONE_DATA = {
  year: 2026,
  /* ---------- 手机主人 ---------- */
  owner: '小星',
  ownerAvatar: 'img/me-avatar.jpg',   // 微信头像；微博的头像写在 weibo.profile
  identity: '追星女',
  idol: '柏里挑怡（柏欣妤、朱怡欣）',   // 粉丝属性：柏里挑怡的 CP 粉
  // 主屏幕「距离下一个行程」：自动挑还没过的第一个
  countdowns: [
    { title: '4周年', date: '2026-02-27' },
    { title: '金曲大赏', date: '2026-03-14' },
    { title: '常州汽水音乐节', date: '2026-03-29' },
    { title: '杭州双巡', date: '2026-08-22', from: '2026-07-17 15:29' },   // from：到了这时候才知道有这个行程
    { title: '柏欣妤生日公演', date: '2026-10-04', from: '2026-09-30 19:00' },
    { title: '5周年', date: '2027-02-27' },
  ],

  /* ---------- 锁屏 ---------- */
  lock: {
    passcode: '0227',                 // 四位数密码
    hint: '提示：一个很重要的纪念日（月月日日）',
  },

  // 桌布：手机时间到了 from 那天就换成那一组
  wallpapers: [
    { from: '2025-01-01', lock: 'img/wallpaper/lock-1.webp', home: 'img/wallpaper/home-1.webp' },
    { from: '2026-05-11 14:01', lock: 'img/wallpaper/lock-2.webp', home: 'img/wallpaper/both-2.webp' },
  ],

  /* ---------- 剧情 ----------
   * 一段 = 手机时间跳到 start → 微信收到 incoming → 玩家照 script 对话 → 时间走到 end.at → 新内容出现
   * 玩家看完微博、回到主屏幕，就会自动进入下一段。
   *
   * 微博、相册、备忘录、票夹、其他聊天都只看自己的日期：手机时间到了那天才会出现，不用在这里设置。
   *
   * replayOnly:true  不算剧情，只有从「设置」选那个月才会玩到，平常直接跳过、聊天照样放进记录
   * incoming：对方先传来的消息；unread 不写就等于对方消息的条数
   * script  ：每一步的 options 是玩家可以按的话（一个 = 直接发送，多个 = 选一句），按了之后依序出现 reply
   *   - from:'me' 的 reply 会自动发出，不用玩家点
   *   - { time:'文字' } 是聊天中间的灰色旁白，用来带过时间
   * end.banner：时间走到 end.at 时跳出的通知；tab:'me' 表示点开后停在「我的」；open:'pocket' 表示点开口袋48；group:'bai' 表示打开那个 QQ 群（open 要写 'qq'）；comment:'feb21' 表示直接点进那篇可以留言的微博
   * reply 的 at 比上一句晚 5 分钟以上时，会停一下、手机时间先走过去，再继续
   * task（可以不写）：聊完之后玩家要做的事，做完才会进入下一段
   *   - { type:'post', id:'jan01' }    玩家自己发一条微博；内容写在 weibo.feed，那条要有同样的 byPlayer:'jan01'
   *   - { type:'pocket', room:'zyx' }  打开口袋48，看这个人的房间（不写 room：看哪一间都可以）
   *   - { type:'douyin', id:'视频编号' }  打开抖音里的这部视频（不用真的播放）
   *   - { type:'clip', src:'video/xxx.mp4', id:'视频编号' }  影片直接在手机上全屏播放；id 是抖音收藏里的同一部，不会再亮红点
   *   - { type:'pocket', all:true }     两个人的房间都要看过
   *   - { type:'qq', id:'bai' }        打开 QQ 群
   * 没有微信对话的一段：incoming 和 script 都写 []
   * 只看微信、不用回：只有 script 写 []，看过就能继续
   * chat（可以不写）：这一段是跟谁聊，写 chats 里的 id；不写就是 storyChat（某半）
   * threads（可以不写）：同一段有好几个人同时传来，先回谁都可以，全部聊完才算完；[{ chat, incoming, script }, …]，这一段就不用再写 incoming、script（不能和 first 一起用）
   * soft:true（可以不写）：同一天往后跳，不显示日期画面，只是慢慢黑屏再亮起来
   *
   * first（可以不写）：先看内容，看了之后才收到 incoming 的微信
   *   - { type:'weibo', banner:{…} }              打开微博就算看了
   *   - { type:'douyin', id:'视频编号', banner:{…} }  打开这部视频就算看了（不用真的播放）
   *   - { type:'pocket', id:'zyx', banner:{…} }   打开这个人的口袋房间就算看了
   *   - { type:'qq', id:'bai', banner:{…} }       打开这个 QQ 群就算看了
   *   - 看完之后没有微信（incoming 和 script 都是 []）：直接跳出 end 的通知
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
    {
      title: '晚会花絮',
      start: '2026-02-17 22:30',
      first: { type: 'weibo', banner: { app: '微博', title: 'SNH48', text: '发布了新微博' } },
      incoming: [
        { from: 'them', text: '花絮看了吗', at: '2026-02-17 22:45' },
      ],
      script: [
        { options: [
          { text: '看了', at: '2026-02-17 22:46', reply: [
            { from: 'them', text: '黏黏糊糊xql', at: '2026-02-17 22:46' },
          ] },
          { text: '公司这么穷吗 两个人坐一张椅子', at: '2026-02-17 22:46', reply: [
            { from: 'them', text: '你豹猫日常罢了', at: '2026-02-17 22:46' },
          ] },
        ] },
      ],
      end: { at: '2026-02-17 22:46' },
    },
    {
      title: '双人抖音',
      start: '2026-02-19 17:25',
      first: { type: 'douyin', id: '7608502929172515947', wait: 22, banner: { app: '抖音', title: '道明五', text: '发布了新作品：#我们俩 #新年快乐' } },
      incoming: [
        { from: 'them', text: '啊啊啊啊啊啊啊', at: '2026-02-19 17:28' },
      ],
      script: [
        { options: [
          { text: '今天是什么日子', at: '2026-02-19 17:29', reply: [
            { from: 'them', text: '好日子', at: '2026-02-19 17:29' },
          ] },
          { text: '啊啊啊啊啊啊啊', at: '2026-02-19 17:29' },
        ] },
      ],
      end: { at: '2026-02-19 17:29' },
    },
    {   // 应援会转发 SNH48 官博；留言可以不留，看过就能继续
      title: '金曲采访',
      start: '2026-02-21 12:00',
      incoming: [], script: [],
      end: { at: '2026-02-21 12:00', banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '金曲双人小采访来啦', comment: 'feb21' } },
    },
    {
      title: '两人上线啦',
      start: '2026-02-26 22:55',
      incoming: [
        { from: 'them', text: '两人上线啦!', at: '2026-02-26 22:55' },
      ],
      script: [
        { options: [{ text: '躁候!', at: '2026-02-26 22:56' }] },
      ],
      end: { at: '2026-02-26 23:00', banner: { app: '口袋48', title: '柏欣妤、朱怡欣', text: '正在直播', open: 'pocket' } },
      task: { type: 'pocket' },
    },
    {   // 23:43、23:54 的对话会自己跑出来，玩家不用按
      title: '边看直播边聊',
      start: '2026-02-26 23:38',
      incoming: [
        { from: 'them', text: '开始了', at: '2026-02-26 23:38' },
        { from: 'them', text: '两个人', at: '2026-02-26 23:38' },
      ],
      script: [
        { options: [{ text: '不用提问', at: '2026-02-26 23:38' }] },
        { options: [{ text: '时间到了她俩会自己聊起来', at: '2026-02-26 23:39', reply: [
          { from: 'them', text: '哈哈哈哈哈是这样的', at: '2026-02-26 23:39' },
          { from: 'them', text: '我就知道！', at: '2026-02-26 23:43' },
          { from: 'them', text: '狗爪在腰上！', at: '2026-02-26 23:43' },
          { from: 'me', text: '我以为会在🫢', at: '2026-02-26 23:43' },
          { from: 'them', text: '对抗路妻妻', at: '2026-02-26 23:54' },
          { from: 'me', text: '她俩氛围跟三周年真的不一样了', at: '2026-02-26 23:54' },
        ] }] },
      ],
      end: { at: '2026-02-26 23:55' },
    },
    {   // 有引号的两句是在引用直播里的话
      title: '0227 四周年',
      start: '2026-02-27 00:00',
      incoming: [
        { from: 'them', text: '四岁快乐!', at: '2026-02-27 00:00' },
      ],
      script: [
        { options: [{ text: '四岁快乐!', at: '2026-02-27 00:00', reply: [
          { from: 'me', text: '手是什么时候纠缠在一块的', at: '2026-02-27 00:38' },
          { from: 'me', img: 'img/chat/mao.png', at: '2026-02-27 00:38' },
          { from: 'them', text: '慢慢的', at: '2026-02-27 00:38' },
          { from: 'them', text: '就纠缠了', at: '2026-02-27 00:38' },
          { from: 'them', text: '“我的进步的点呢”', at: '2026-02-27 00:55' },
        ] }] },
        { options: [{ text: '“更喜欢我了”', at: '2026-02-27 00:55' }] },
      ],
      end: { at: '2026-02-27 22:30', banner: { app: '抖音', title: '见习反派GGB😾', text: '发布了新作品：四周年🎂💜', open: 'douyin' } },
      task: { type: 'douyin', id: '7611549637309580133' },
    },
    {   // 没有通知：日期画面之后影片直接占满手机，自动播放
      title: '汽水音乐节',
      start: '2026-03-02 18:00',
      incoming: [], script: [],
      end: { at: '2026-03-02 18:00' },
      task: { type: 'clip', src: 'video/dy-0302.mp4', id: '7612583515801274310' },
    },
    {
      title: '太公钓🐶',
      start: '2026-03-06 18:00',
      first: { type: 'pocket', id: 'zyx', wait: 10, banner: { app: '口袋48', title: '朱怡欣的房间', text: '有新消息' } },
      incoming: [
        { from: 'them', text: '🐽太公钓🐶', at: '2026-03-06 18:05' },
      ],
      script: [
        { options: [{ text: '愿🐶上钩', at: '2026-03-06 18:06' }] },
      ],
      end: { at: '2026-03-06 18:06' },
    },
    {
      title: '陪她洗头',
      start: '2026-03-08 16:00',
      incoming: [], script: [],
      end: { at: '2026-03-08 16:00', banner: { app: '口袋48', title: '柏欣妤的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', room: 'bxy' },
    },
    {
      title: '排练悄悄话',
      start: '2026-03-12 19:30',
      incoming: [], script: [],
      end: { at: '2026-03-12 19:30', banner: { app: '抖音', title: 'GNZ48', text: '排练直击！两小只又在说什么悄悄话呢？', open: 'douyin' } },
      task: { type: 'douyin', id: '7616306711142402234' },
    },
    /* ---- 3/14 金曲大赏，一整天分成五段 ---- */
    {
      title: '金曲大赏 · 中午',
      start: '2026-03-14 12:00',
      first: { type: 'qq', id: 'bai', wait: 20, banner: { app: 'QQ', title: '3.14金曲大赏白猪线下群', text: '100+ 条新消息', group: 'bai' } },
      incoming: [
        { from: 'them', text: '你在哪呀', at: '2026-03-14 12:05' },
      ],
      script: [
        { options: [
          { text: '痛楼', at: '2026-03-14 12:06', reply: [
            { from: 'them', text: '我在大屏这', at: '2026-03-14 12:06' },
            { from: 'them', img: 'img/chat/0314-daping.jpg', at: '2026-03-14 12:06' },
          ] },
          { text: '场馆', at: '2026-03-14 12:06', reply: [
            { from: 'them', text: '我在气球这', at: '2026-03-14 12:06' },
            { from: 'them', img: 'img/chat/0314-qiqiu.jpg', at: '2026-03-14 12:06' },
          ] },
        ] },
        { options: [{ text: '看到你了!', at: '2026-03-14 12:08' }] },
      ],
      end: { at: '2026-03-14 12:08' },
    },
    {
      title: '金曲大赏 · 进场前', soft: true,
      start: '2026-03-14 18:00',
      incoming: [], script: [],
      end: { at: '2026-03-14 18:00', banner: { app: 'QQ', title: '3.14金曲大赏白猪线下群', text: '100+ 条新消息', open: 'qq', group: 'bai' } },
      task: { type: 'qq', id: 'bai' },
    },
    {
      title: '金曲大赏 · 开场', soft: true, chat: 'yang',
      start: '2026-03-14 19:10',
      incoming: [
        { from: 'them', text: '吓死', at: '2026-03-14 19:10' },
        { from: 'them', text: '灯牌差点没带进来', at: '2026-03-14 19:10' },
      ],
      script: [
        { options: [
          { text: '闯关成功!', at: '2026-03-14 19:11', reply: [
            { from: 'them', text: '🎉🎉🎉', at: '2026-03-14 19:11' },
          ] },
          { text: '我的被收走了😭', at: '2026-03-14 19:11', reply: [
            { from: 'them', text: '哦漏😭', at: '2026-03-14 19:11' },
          ] },
        ] },
      ],
      end: { at: '2026-03-14 19:11' },
    },
    {   // 看完微博（留言可以不留）→ 口袋通知，两个人的房间都看过才算完
      title: '金曲大赏 · 连冠', soft: true,
      start: '2026-03-14 22:37',
      first: { type: 'weibo', wait: 12, banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '恭喜《夏之回忆》拿到本届金曲第一名', comment: 'mar14' } },
      incoming: [], script: [],
      end: { at: '2026-03-14 22:38', banner: { app: '口袋48', title: '朱怡欣、柏欣妤的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', all: true },
    },
    {
      title: '《夏之回忆》花絮',
      start: '2026-03-19 17:52',
      incoming: [], script: [],
      end: { at: '2026-03-19 17:52', banner: { app: '微博', title: 'GNZ48', text: '《夏之回忆》INTRO拍摄花絮', comment: 'mar19' } },
    },
    {
      title: '只有一张椅子', soft: true,
      start: '2026-03-19 20:00',
      incoming: [], script: [],
      end: { at: '2026-03-19 20:00', banner: { app: '抖音', title: 'SNH48', text: '又又又只有一张椅子的等候区', open: 'douyin' } },
      task: { type: 'douyin', id: '7618819314635836708' },
    },
    {
      title: '夏之回忆 / 不止夏天',
      start: '2026-03-21 16:29',
      incoming: [], script: [],
      end: { at: '2026-03-21 16:29', banner: { app: '微博', title: 'GNZ48-朱怡欣-、SNH48-柏欣妤', text: '发布了新微博' } },
    },
    /* ---- 3/29 常州汽水音乐节 ---- */
    {
      title: '汽水音乐节 · 早上',
      start: '2026-03-29 08:20',
      incoming: [], script: [],
      end: { at: '2026-03-29 08:20', banner: { app: '口袋48', title: '朱怡欣、柏欣妤的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', all: true },
    },
    {
      title: '汽水音乐节 · 领物料', soft: true,
      start: '2026-03-29 08:40',
      incoming: [], script: [],
      end: { at: '2026-03-29 08:40', banner: { app: 'QQ', title: '3.29常州汽水音乐节白猪线下群', text: '100+ 条新消息', open: 'qq', group: 'chang' } },
      task: { type: 'qq', id: 'chang' },
    },
    {   // 应援会 18:38 的那篇也在这时候一起看到
      title: '汽水音乐节 · 晚上', soft: true,
      start: '2026-03-29 20:07',
      incoming: [], script: [],
      end: { at: '2026-03-29 20:07', banner: { app: '微博', title: 'SNH48、柏里挑怡的玫瑰花园', text: '发布了新微博' } },
    },
    {
      title: '文艺指南专访 · 上集',
      start: '2026-03-30 17:30',
      incoming: [], script: [],
      end: { at: '2026-03-30 17:30', banner: { app: '微博', title: '文艺指南Fresh', text: '在柏里挑怡超话发布了新微博', comment: 'mar30' } },
    },
    {   // 微信只看不回：看过就算完
      title: '全员围观',
      start: '2026-04-03 19:04',
      first: { type: 'weibo', wait: 12, banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '第十二届金曲大赏Vlog（上）柏朱cut' } },
      incoming: [
        { from: 'them', img: 'img/chat/0403-weiguan.jpg', at: '2026-04-03 19:30' },
        { from: 'them', text: '全员围观😏', at: '2026-04-03 19:30' },
      ],
      script: [],
      end: { at: '2026-04-03 19:30' },
    },
    {
      title: '文艺指南专访 · 下集',
      start: '2026-04-08 17:30',
      first: { type: 'weibo', wait: 15, banner: { app: '微博', title: '文艺指南Fresh', text: '在柏里挑怡超话发布了新微博', comment: 'apr08' } },
      incoming: [
        { from: 'them', img: 'img/chat/0408-qiyang.jpg', at: '2026-04-08 17:50' },
      ],
      script: [
        { options: [{ text: '豹猫是真爱，小半是意外', at: '2026-04-08 17:51' }] },
      ],
      end: { at: '2026-04-08 17:51' },
    },
    {   // SNH48 18:06 的那篇也在这时候一起看到
      title: '两篇Vlog',
      start: '2026-04-09 20:21',
      incoming: [], script: [],
      end: { at: '2026-04-09 20:21', banner: { app: '微博', title: '柏里挑怡的玫瑰花园、SNH48', text: '发布了新微博' } },
    },
    {   // 有引号的两句是在引用直播里的话
      title: '0422 生日直播',
      start: '2026-04-22 00:16',
      incoming: [
        { from: 'them', text: '电脑!!!', at: '2026-04-22 00:16' },
      ],
      script: [
        { options: [{ text: '😮😮😮', at: '2026-04-22 00:16', reply: [
          { from: 'them', text: '今天开始', at: '2026-04-22 00:16' },
          { from: 'them', text: '不管其他人问什么', at: '2026-04-22 00:17' },
          { from: 'them', text: 'zyx:你怎么知道我有电脑啦😁', at: '2026-04-22 00:17' },
          { from: 'me', text: '抱了抱了快看!', at: '2026-04-22 00:17' },
          { from: 'them', text: '“因为世界在这呀”', at: '2026-04-22 00:21' },
        ] }] },
        { options: [{ text: '“因为世界在这呀”', at: '2026-04-22 00:21' }] },
      ],
      end: { at: '2026-04-22 01:14', banner: { app: '口袋48', title: '柏欣妤的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', room: 'bxy' },
    },
    {
      title: '女王和狗', soft: true,
      start: '2026-04-22 02:03',
      incoming: [], script: [],
      end: { at: '2026-04-22 02:03', banner: { app: '口袋48', title: '朱怡欣的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', room: 'zyx' },
    },
    {
      title: '文艺指南专访 · 加更',
      start: '2026-04-29 17:26',
      incoming: [], script: [],
      end: { at: '2026-04-29 17:26', banner: { app: '微博', title: '文艺指南Fresh', text: '在柏里挑怡超话发布了新微博', comment: 'apr29' } },
    },
    {   // 聊完之后（14:01）换新桌布，相册也多两张
      title: '旅行小波',
      start: '2026-05-11 13:54',
      first: { type: 'weibo', wait: 15, banner: { app: '微博', title: 'SNH48-柏欣妤、我这佛光普照艳阳高照那你呢', text: '发布了新微博' } },
      incoming: [
        { from: 'them', img: 'img/chat/0511-suoping.jpg', at: '2026-05-11 14:00' },
        { from: 'them', text: '拿来当新锁屏 嘿嘿', at: '2026-05-11 14:00' },
      ],
      script: [
        { options: [{ text: '我也换了', at: '2026-05-11 14:01' }] },
      ],
      end: { at: '2026-05-11 14:01' },
    },
    {
      title: '502粘上了',
      start: '2026-05-30 22:38',
      incoming: [
        { from: 'them', text: '有两只动物偷牵手！', at: '2026-05-30 22:38' },
      ],
      script: [
        { options: [{ text: '这个手是分不开吗', at: '2026-05-30 22:38', reply: [
          { from: 'them', text: '502粘上了', at: '2026-05-30 22:39' },
          { from: 'them', text: '啊啊啊啊啊啊啊啊啊啊', at: '2026-05-30 23:00' },
          { from: 'them', img: 'img/chat/0530-jinbu.jpg', at: '2026-05-30 23:00' },
        ] }] },
      ],
      end: { at: '2026-05-30 23:00' },
    },
    {
      title: '青春大使官宣',
      start: '2026-06-09 10:00',
      first: { type: 'weibo', wait: 15, banner: { app: '微博', title: 'YALGET雅丽洁', text: '官宣 | 欢迎品牌青春大使SNH48柏欣妤＆GNZ48朱怡欣', comment: 'jun09' } },
      incoming: [
        { from: 'them', text: '连防晒都抢不到', at: '2026-06-09 11:10' },
        { from: 'them', img: 'img/chat/0609-chuang.jpg', at: '2026-06-09 11:10' },
      ],
      script: [
        { options: [
          { text: '买到了', at: '2026-06-09 11:11', reply: [
            { from: 'them', text: '搞得像在抢合影还是抢票一样', at: '2026-06-09 11:11' },
          ] },
          { text: '我也😶', at: '2026-06-09 11:11', reply: [
            { from: 'them', text: '补货了!', at: '2026-06-09 11:11' },
          ] },
        ] },
      ],
      end: { at: '2026-06-09 11:11' },
    },
    {
      title: '直播战报',
      start: '2026-06-10 22:00',
      incoming: [], script: [],
      end: { at: '2026-06-10 22:00', banner: { app: '微博', title: 'YALGET雅丽洁', text: 'SNH48柏欣妤＆GNZ48朱怡欣直播战报来袭', comment: 'jun10' } },
    },
    {
      title: '剥了一个晚上🦞',
      start: '2026-07-08 21:30',
      incoming: [], script: [],
      end: { at: '2026-07-08 21:30', banner: { app: '口袋48', title: '柏欣妤的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', room: 'bxy' },
    },
    {   // 应援会 21:12 的那篇也在这时候一起看到
      title: '以心为注',
      start: '2026-07-11 22:43',
      incoming: [], script: [],
      end: { at: '2026-07-11 22:43', banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '朱怡欣《以心为注》生日定制 读信cut' } },
    },
    {
      title: '双巡预备',
      start: '2026-07-16 17:40',
      incoming: [], script: [],
      end: { at: '2026-07-16 17:40', banner: { app: '口袋48', title: '柏欣妤的房间', text: '有新消息', open: 'pocket' } },
      task: { type: 'pocket', room: 'bxy' },
    },
    {   // 柏 15:00、朱 15:29 发的，从 15:29 开始才能一次看到两篇
      title: 'PRIVATE SIGNAL 官宣', chat: 'yang',
      start: '2026-07-17 15:29',
      first: { type: 'weibo', wait: 15, banner: { app: '微博', title: 'SNH48-柏欣妤、GNZ48-朱怡欣-', text: '官宣啦！「PRIVATE SIGNAL」杭州站' } },
      incoming: [
        { from: 'them', text: '在杭州', at: '2026-07-17 15:30' },
        { from: 'them', text: '老师去吗', at: '2026-07-17 15:30' },
      ],
      script: [
        { options: [{ text: '去!', at: '2026-07-17 15:31', reply: [
          { from: 'me', text: '抢得到票的话😶', at: '2026-07-17 15:31' },
          { from: 'them', text: '1700+应该可以的', at: '2026-07-17 15:31' },
          { from: 'them', text: '吧....', at: '2026-07-17 15:31' },
        ] }] },
      ],
      end: { at: '2026-07-17 15:31' },
    },
    {   // 两个人同时传来，先回谁都可以
      title: '抢票!!!',
      start: '2026-07-22 13:08',
      threads: [
        { chat: 'yang',
          incoming: [{ from: 'them', text: '抢到了吗', at: '2026-07-22 13:08' }],
          script: [{ options: [{ text: '抢到了🎉', at: '2026-07-22 13:08', reply: [
            { from: 'them', text: '🎉', at: '2026-07-22 13:08' },
          ] }] }] },
        { chat: 'y',
          incoming: [{ from: 'them', text: '如何？', at: '2026-07-22 13:08' }],
          script: [{ options: [{ text: '双巡见😎', at: '2026-07-22 13:08', reply: [
            { from: 'them', text: '🎉', at: '2026-07-22 13:08' },
            { from: 'them', text: '咱俩要不拼房呗', at: '2026-07-22 13:09' },
            { from: 'me', img: 'img/chat/0722-zhong.jpg', at: '2026-07-22 13:09' },
          ] }] }] },
      ],
      end: { at: '2026-07-22 13:09' },
    },
    {
      title: '《暗示》',
      start: '2026-07-25 20:25',
      incoming: [{ from: 'them', text: '啊啊啊啊啊啊', at: '2026-07-25 20:25' }],
      script: [
        { options: [{ text: '刚刚是亲了吗!!!!!', at: '2026-07-25 20:25', reply: [
          { from: 'me', text: '是亲了对吧!!!!!', at: '2026-07-25 20:25' },
          { from: 'them', text: '啊啊啊啊啊啊啊啊啊', at: '2026-07-25 20:26' },
        ] }] },
      ],
      end: { at: '2026-07-25 20:34', banner: { app: '微博', title: '白白的猪饲养指南', text: '2026.07.25 当我们一起走过 柏欣妤生日会《暗示》' } },
    },
    {
      title: '小半出生现场', soft: true,
      start: '2026-07-25 20:50',
      incoming: [{ from: 'them', text: '这是在干嘛!!!!!', at: '2026-07-25 20:50' }],
      script: [
        { options: [
          { text: '演绎小半出生现场', at: '2026-07-25 20:50', reply: [
            { from: 'them', text: '啊啊啊啊啊啊', at: '2026-07-25 20:50' },
            { from: 'them', text: '“沙发比较舒服”', at: '2026-07-25 20:55' },
          ] },
          { text: '在工作', at: '2026-07-25 20:50', reply: [
            { from: 'them', text: '啊啊啊啊啊啊', at: '2026-07-25 20:50' },
            { from: 'them', text: '“沙发比较舒服”', at: '2026-07-25 20:55' },
          ] },
        ] },
        { options: [{ text: '想买同款沙发干嘛呢', at: '2026-07-25 20:55', reply: [
          { from: 'them', text: '话说这part是预热双巡吗', at: '2026-07-25 20:56' },
          { from: 'them', text: '好突然', at: '2026-07-25 20:56' },
        ] }] },
      ],
      end: { at: '2026-07-25 20:56' },
    },
    {   // 20:48 柏房间的直播只亮红点，不看也能继续
      title: '宿敌就是妻子',
      start: '2026-07-26 22:15',
      unread: 1,
      incoming: [
        { from: 'them', text: '🐶说🐽想当瓜又改不了她当花的习惯hhhh', at: '2026-07-26 21:55' },
        { from: 'them', text: '在re 暗示pv', at: '2026-07-26 22:15' },
      ],
      script: [{ options: [{ text: '“宿敌就是妻子”', at: '2026-07-26 22:15' }] }],
      end: { at: '2026-07-26 22:15' },
    },
    {   // 7/31 的聊天不算剧情，已经看过（unread: 0），往前翻就有
      title: '主视觉海报花絮',
      start: '2026-08-04 12:00',
      unread: 0,
      incoming: [
        { from: 'them', text: '豹猫都re双机位了', at: '2026-07-31 11:05' },
        { from: 'them', text: '小花园wb有cut', at: '2026-07-31 11:05' },
        { from: 'me', text: '昨晚直播看了😁', at: '2026-07-31 11:05' },
      ],
      script: [],
      end: { at: '2026-08-04 12:00', banner: { app: '微博', title: 'SNH48', text: '主视觉海报-花絮VLOG高能发布🚨', comment: 'aug04' } },
    },
    {
      title: '杭州双巡 · 上午',
      start: '2026-08-22 11:30',
      incoming: [], script: [],
      end: { at: '2026-08-22 11:30', banner: { app: 'QQ', title: '8.22杭州Private Signal白猪双巡线下群', text: '100+ 条新消息', open: 'qq', group: 'hang' } },
      task: { type: 'qq', id: 'hang' },
    },
    {
      title: '杭州双巡 · 拿物料', soft: true, chat: 'yang',
      start: '2026-08-22 12:00',
      incoming: [{ from: 'them', text: '你要先拿物料吗', at: '2026-08-22 12:00' }],
      script: [
        { options: [{ text: '好呀 你在哪', at: '2026-08-22 12:00', reply: [
          { from: 'them', img: 'img/chat/0822-zhanban.jpg', at: '2026-08-22 12:01' },
          { from: 'them', text: '在这旁边', at: '2026-08-22 12:01' },
        ] }] },
        { options: [{ text: '来了~', at: '2026-08-22 12:01' }] },
      ],
      end: { at: '2026-08-22 12:01' },
    },
    {
      title: '杭州双巡 · 看动画片的年纪', soft: true,
      start: '2026-08-22 20:03',
      unread: 1,
      incoming: [
        { from: 'me', text: '小金那也有糖', at: '2026-08-22 17:00' },
        { from: 'them', text: '有点雷人(x', at: '2026-08-22 17:00' },
        { from: 'them', text: '刚刚那是啥', at: '2026-08-22 20:03' },
      ],
      script: [
        { options: [
          { text: '幼儿频道', at: '2026-08-22 20:03', reply: [{ from: 'them', text: '四岁正是爱看动画片的年纪', at: '2026-08-22 20:04' }] },
          { text: '四岁正是爱看动画片的年纪', at: '2026-08-22 20:03', reply: [{ from: 'them', text: '确实', at: '2026-08-22 20:04' }] },
        ] },
      ],
      end: { at: '2026-08-22 20:04' },
    },
    {
      title: '杭州双巡 · 散场', soft: true,
      start: '2026-08-22 22:35',
      incoming: [], script: [],
      end: { at: '2026-08-22 22:35', banner: { app: '微博', title: '白白的猪饲养指南', text: '2026.08.22 双人巡演杭州站 双人扭腰' } },
    },
    {
      title: '每次相遇',
      start: '2026-08-25 16:18',
      incoming: [], script: [],
      end: { at: '2026-08-25 16:18', banner: { app: '微博', title: 'GNZ48-朱怡欣-、SNH48-柏欣妤', text: '发布了新微博' } },
    },
    {   // replayOnly：一路玩下来会跳过这一段（聊天照样放进记录，往前翻就有）；只有在「设置」选 9 月才会停在这里，看完微信就进下一段
      title: '九月', replayOnly: true,
      start: '2026-09-30 19:51',
      unread: 1,
      incoming: [
        { from: 'me', text: '昨晚🐶坐着轮椅🐽推着在医院', at: '2026-09-02 15:51' },
        { from: 'them', text: '怎么知道的', at: '2026-09-02 15:51' },
        { from: 'me', text: '🐶在上麦', at: '2026-09-02 15:51' },
        { from: 'them', img: 'img/chat/0930-fanpen.jpg', at: '2026-09-30 19:51' },
        { from: 'me', img: 'img/chat/0930-laji.jpg', at: '2026-09-30 19:51' },
      ],
      script: [],
      end: { at: '2026-09-30 19:51' },
    },
    {   // 应援会 20:52 的那篇也在这时候一起看到
      title: '柏欣妤生日公演',
      start: '2026-10-04 21:43',
      unread: 1,
      incoming: [
        { from: 'me', text: '串场pv玩游戏\n题目：谁最舔狗\ntcc说你豹：有时候跟某人一起的时候...\n你豹：你有病吧！', at: '2026-10-04 20:11' },
        { from: 'them', text: '哈哈哈哈哈哈哈', at: '2026-10-04 20:11' },
        { from: 'them', text: '纯爱！！！', at: '2026-10-04 20:41' },
        { from: 'them', text: '玫瑰花！！！！', at: '2026-10-04 20:41' },
        { from: 'me', text: '“是吧注意心”', at: '2026-10-04 21:21' },
        { from: 'them', text: '结果你猫没在听hhhh', at: '2026-10-04 21:21' },
        { from: 'them', text: '啊啊啊啊啊啊啊啊啊啊啊啊', at: '2026-10-04 21:34' },
        { from: 'me', text: '啊啊啊啊啊啊啊啊啊啊啊啊', at: '2026-10-04 21:34' },
        { from: 'them', text: '同居宣言都有了', at: '2026-10-04 21:43' },
      ],
      script: [{ options: [{ text: '结婚结婚结婚', at: '2026-10-04 21:43' }] }],
      end: { at: '2026-10-04 22:00', banner: { app: '微博', title: '柏里挑怡的玫瑰花园', text: '20261004 柏欣妤生日公演 朱怡欣念信cut' } },
    },
    {   // 两篇都可以留言
      title: '看看地址👀',
      start: '2026-10-13 23:03',
      incoming: [], script: [],
      end: { at: '2026-10-13 23:03', banner: { app: '微博', title: 'SNH48-柏欣妤、GNZ48-朱怡欣-', text: '发布了新微博' } },
    },
    {
      title: '夏之回忆 · 预告',
      start: '2026-11-20 13:00',
      first: { type: 'weibo', wait: 12, banner: { app: '微博', title: 'SNH48', text: '热歌组TOP1《夏之回忆》MV敬请期待', comment: 'nov20' } },
      incoming: [{ from: 'them', text: '夏之回忆终于要来了', at: '2026-11-20 13:01' }],
      script: [{ options: [{ text: '终于啊😭', at: '2026-11-20 13:01' }] }],
      end: { at: '2026-11-20 13:01' },
    },
    {   // SNH48 13:00 的访谈不用看，往前翻就有
      title: '我眼中的你',
      start: '2026-12-01 13:06',
      incoming: [{ from: 'them', text: '访谈上线了', at: '2026-12-01 13:06' }],
      script: [{ options: [{ text: '但是', at: '2026-12-01 13:06', reply: [
        { from: 'me', img: 'img/chat/1201-yidian.jpg', at: '2026-12-01 13:06' },
      ] }] }],
      end: { at: '2026-12-01 13:06' },
    },
    {
      title: '夏之回忆 · 上线',
      start: '2026-12-02 13:00',
      first: { type: 'weibo', wait: 15, banner: { app: '微博', title: 'SNH48', text: '《夏之回忆》MV正式版 12月2日全平台正式上线！', comment: 'dec02' } },
      incoming: [{ from: 'them', text: '剧情', at: '2026-12-02 13:07' }],
      script: [
        { options: [
          { text: '看懂了', at: '2026-12-02 13:07', reply: [{ from: 'them', text: '看懂了???', at: '2026-12-02 13:07' }] },
          { text: '没看懂', at: '2026-12-02 13:07', reply: [{ from: 'them', text: '请豹猫解说一下', at: '2026-12-02 13:07' }] },
        ] },
      ],
      end: { at: '2026-12-02 13:07' },
    },
    {
      title: '拍摄花絮 · 上',
      start: '2026-12-03 13:00',
      incoming: [], script: [],
      end: { at: '2026-12-03 13:00', banner: { app: '微博', title: 'SNH48', text: '金曲MV《夏之回忆》拍摄花絮-上', comment: 'dec03a' } },
    },
    {
      title: '拍摄花絮 · 下', soft: true,
      start: '2026-12-03 14:00',
      incoming: [], script: [],
      end: { at: '2026-12-03 14:00', banner: { app: '微博', title: 'SNH48', text: '金曲MV《夏之回忆》拍摄花絮-下', comment: 'dec03b' } },
    },
    {   // 有引号的那句是在引用别人说过的话。聊完就进结尾
      title: '平安夜',
      start: '2026-12-24 23:50',
      incoming: [
        { from: 'them', text: '有看直播吗', at: '2026-12-24 23:50' },
        { from: 'them', text: '🐶说找的中介还跟她告状', at: '2026-12-24 23:50' },
      ],
      script: [{ options: [{ text: '莫名想起增锅之前说的', at: '2026-12-24 23:51', reply: [
        { from: 'me', text: '“还在和她吐槽她的宝贝”', at: '2026-12-24 23:51' },
      ] }] }],
      end: { at: '2026-12-24 23:51' },
    },
    /* 【先收起来】跨年夜：恢复时删掉这一行和下面的结束行（app.js 的 SAVE_KEY 版本号要加一）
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
  /* 结尾：先照备忘录 list 那一条一项一项打勾，没打勾的画掉，再一个字一个字打出 wish，最后是 cover 照片和按钮 */
  ending: {
    list: '今年要全勤!!!',
    skip: ['03.02抢票', '07.22抢票'],   // 备忘录里有、结尾不显示的
    wish: '2027也要继续喜欢小白猪猪',
    cover: 'img/album/0822-3.jpg',
  },

  /* ---------- 微信 ----------
   * 列表顺序 = 下面 chats 的顺序（某半的对话写在上面的 story）
   * history 里的消息到了 at 的时间才会出现；一条都还没有的聊天不会显示在列表
   * 消息格式：{ from:'me'|'them', text:'...', at:'2026-12-31 13:31' }，图片用 img:，红包这类卡片用 card:
   */
  chats: [
    {
      id: 'y',
      name: '某半',
      avatar: 'img/y-avatar.jpg',
      history: [],
    },
    {
      id: 'yang',
      name: '某羊',
      avatar: face('🐑', 200),   // 占位头像
      history: [   // 3/14 当天稍早的对话；时间是暂定的
        { from: 'them', text: '帮你留了物料', at: '2026-03-14 14:20' },
        { from: 'me', text: '谢谢老师!!!', at: '2026-03-14 14:21' },
        { from: 'them', text: '我到痛楼啰', at: '2026-03-14 15:05' },
        { from: 'me', text: '来🐦', at: '2026-03-14 15:06' },
      ],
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
        { from: 'them', text: '总共700', at: '2026-08-20 19:00' },
        { from: 'me', card: 'img/hongbao.png', label: '[微信红包]', at: '2026-08-20 19:00' },   // card：红包/转账这类卡片图，原尺寸显示、不加气泡
      ],
    },
  ],

  /* ---------- QQ（只能看，不能发）----------
   * messages 的时间到了才会出现；有没看过的消息就显示 unread（固定写 100+，不用真的放一百条）
   * 群头像：猪、狗轮流用（3.14 猪、3.29 狗，下一个是猪）
   * members：名字都是改过的，头像是占位图；admin:true 会显示「管理员」
   */
  qq: {
    groups: [
      {
        id: 'bai', name: '3.14金曲大赏白猪线下群', count: 525, unread: '100+', avatar: face('🐷', 270),
        members: {
          '团子': { lv: 10, admin: true, avatar: face('团', 340) },
          'A2区第六排': { lv: 12, admin: true, avatar: face('A', 160) },
          '今天也想喝奶茶': { lv: 2, avatar: face('茶', 30) },
          '小熊软糖': { lv: 8, avatar: face('熊', 20) },
          '晚睡冠军': { lv: 9, avatar: face('晚', 230) },
          '好好睡觉🌙': { lv: 7, avatar: face('睡', 250) },
          'C区看台': { lv: 2, avatar: face('C', 190) },
          'b区十一排': { lv: 2, avatar: face('b', 210) },
          '一颗青梅': { lv: 3, avatar: face('梅', 100) },
          '气泡水': { lv: 2, avatar: face('泡', 180) },
          '月月': { lv: 4, avatar: face('月', 50) },
          '洗衣机-07': { lv: 5, avatar: face('洗', 200) },
          '打瞌睡': { lv: 6, avatar: face('困', 0) },
          '草莓大王': { lv: 9, avatar: face('莓', 350) },
          '循环播放中': { lv: 8, avatar: face('循', 290) },
        },
        messages: [
          ...qqAt('2026-03-14 10:02', [
            ['团子', '✨应援礼包、灯牌、奶茶券发放通知\n领取地点：协信星光广场北里N1门（进商场后左手）\n领取时间：14:00——17:00\n\n✨大合影\n合影地点：静安体育中心北广场（十米展板处）\n合影时间：17:30\n\n请各位小半留意时间[收到]'],
            ['团子', '@全体成员'], ['月月', '好嘟'], ['小熊软糖', '好嘟'], ['今天也想喝奶茶', '好嘟'], ['晚睡冠军', '好嘟'],
            ['晚睡冠军', '想问问场馆里面有行李寄存吗？'], ['好好睡觉🌙', '好像没得'], ['晚睡冠军', 'ohno'],
          ]),
          ...qqAt('2026-03-14 10:40', [
            ['打瞌睡', '场馆那边的展板好像要被风吹倒了'], ['A2区第六排', '在附近的帮忙扶一下谢谢'], ['A2区第六排', '我们暂时在商场没有在场馆'], ['草莓大王', '扶了，有风危险，还要倒'],
          ]),
          ...qqAt('2026-03-14 11:09', [['C区看台', '有人在痛楼吗'], ['b区十一排', '有']]),
          ...qqAt('2026-03-14 11:14', [['一颗青梅', '正在放夏之回忆']]),
          ...qqAt('2026-03-14 11:21', [['气泡水', '接驳车的上车点是在商场门口吗？'], ['循环播放中', '对的，看到柏朱的大巴就是']]),
          ...qqAt('2026-03-14 11:38', [['月月', '大巴多久一辆呀，几点没得坐哇']]),
          ...qqAt('2026-03-14 11:43', [
            ['洗衣机-07'], ['打瞌睡', '大巴最晚一辆大概几点啊'], ['草莓大王', '平板能带进场馆吗'], ['循环播放中', '应该可以'],
          ]),
          ...qqAt('2026-03-14 11:56', [['今天也想喝奶茶', '老师们可以领物料'], ['今天也想喝奶茶', '痛楼这边']]),
          ...qqAt('2026-03-14 17:34', [['团子', '合影的小半往展板这边靠一靠'], ['小熊软糖', '来了来了']]),
          ...qqAt('2026-03-14 17:46', [
            ['一颗青梅', '灯牌能带进去吗'], ['打瞌睡', '我前面的人灯牌被拦下来了😭'], ['C区看台', '啊？？'], ['草莓大王', '大的不让带吗'], ['洗衣机-07', '我的小灯牌过了，没说什么'],
            ['A2区第六排', '灯牌请大家先收进包里，不要拿在手上过安检'], ['A2区第六排', '@全体成员'], ['好好睡觉🌙', '收到'], ['月月', '收到'],
          ]),
          ...qqAt('2026-03-14 17:53', [
            ['气泡水', '有没有人有多的电池🥹'], ['气泡水', '灯牌刚刚打开不亮了'], ['b区十一排', '要几号的'], ['气泡水', '5号，两颗'], ['b区十一排', '我有，我在北门这边'], ['气泡水', '来了来了谢谢老师！！'],
            ['晚睡冠军', '还有吗，我也缺两颗'], ['循环播放中', '便利店的已经卖完了'], ['小熊软糖', '我多带了一盒，进场找我拿'], ['晚睡冠军', '救命恩人'],
          ]),
          ...qqAt('2026-03-14 17:59', [['团子', '大家进场后先检查一下灯牌和电池，晚上一起把紫海点亮💜']]),
        ],
      },
      {   // 只有「正在发放中」那则照截图，其他是暂定的
        id: 'chang', name: '3.29常州汽水音乐节白猪线下群', unread: '100+', avatar: face('🐶', 140),
        members: {
          '团子': { lv: 10, admin: true, avatar: face('团', 340) },
          'A2区第六排': { lv: 12, admin: true, avatar: face('A', 160) },
          '小熊软糖': { lv: 8, avatar: face('熊', 20) },
          '月月': { lv: 4, avatar: face('月', 50) },
          '草莓大王': { lv: 9, avatar: face('莓', 350) },
          '循环播放中': { lv: 8, avatar: face('循', 290) },
          '冰汽水': { lv: 3, avatar: face('冰', 185) },
          '早八人': { lv: 5, avatar: face('早', 40) },
          '春天在哪里': { lv: 2, avatar: face('春', 110) },
          'V区站姐路过': { lv: 6, avatar: face('V', 260) },
        },
        messages: [
          ...qqAt('2026-03-29 08:24', [['早八人', '到了到了，排队的人好多'], ['月月', '你们都不睡觉的吗'], ['草莓大王', '根本睡不着'], ['春天在哪里', '餐车在哪里呀'], ['冰汽水', '同问']]),
          ...qqAt('2026-03-29 08:30', [
            ['团子', '餐车餐食/大旗/礼包正在发放中🎉\n\n具体位置：检票口夜排区厕所向前步行50米左右（C区停车场内）\n\n辛苦各位线下小半！吃点东西补充体力吧🙋'],
            ['团子', '@全体成员'], ['小熊软糖', '收到'], ['月月', '收到'], ['循环播放中', '收到'], ['冰汽水', '谢谢老师！！'],
          ]),
          ...qqAt('2026-03-29 08:34', [
            ['春天在哪里', '大旗要怎么领'], ['A2区第六排', '到餐车旁边找工作人员登记就可以'], ['A2区第六排', '领了大旗的小半注意不要挡到后面的人哦'], ['春天在哪里', '好嘟'],
          ]),
          ...qqAt('2026-03-29 08:39', [
            ['早八人', '看到餐车了，好好看'], ['V区站姐路过', '礼包还有吗，我还在路上'], ['团子', '还有的，慢慢来不着急'], ['草莓大王', '吃上了，满血复活'], ['小熊软糖', '下午见💜'],
          ]),
        ],
      },
      {   // 照使用者给的截图，名字改过
        id: 'hang', name: '8.22杭州Private Signal白猪双巡线下群', count: 1632, unread: '100+', avatar: face('🐷', 340),
        members: {
          '团子': { lv: 18, admin: true, avatar: face('团', 340) },
          '乐池十一排': { lv: 7, avatar: face('乐', 220) },
          '东区靠走道': { lv: 4, avatar: face('东', 30) },
          '西区小板凳': { lv: 4, avatar: face('西', 160) },
          '西区第五排': { lv: 18, avatar: face('5', 195) },
          '乐池前排': { lv: 10, avatar: face('池', 240) },
          '青柚': { lv: 9, avatar: face('柚', 90) },
          '墨水瓶': { lv: 13, avatar: face('墨', 265) },
          '乐池九排': { lv: 7, avatar: face('9', 205) },
          '糖炒栗子🌰': { lv: 4, avatar: face('栗', 25) },
          '今天没烦恼': { lv: 16, avatar: face('烦', 320) },
          '东区二十排': { lv: 3, avatar: face('廿', 275) },
          '晴空万里': { lv: 8, avatar: face('晴', 200) },
          '星期五': { lv: 16, avatar: face('五', 50) },
        },
        messages: [
          ...qqAt('2026-08-22 08:52', [['西区小板凳', '我去 没赶上高铁😭😭']]),
          ...qqAt('2026-08-22 08:56', [
            ['乐池十一排', '应援棒不一定还有'], ['西区小板凳', '😭😭😭'], ['西区小板凳', '希望能有吧'], ['西区第五排', '不是你们都去那么早吗'], ['乐池前排', '那个留言板什么时候可以写呀'],
            ['青柚', '@西区小板凳 嗯对，我也是改签的', '西区小板凳 08/22 上午8:52\n我去 没赶上高铁😭😭'],
          ]),
          ...qqAt('2026-08-22 09:06', [
            ['乐池十一排', '去看看，接不到就打卡换物料😁'], ['东区靠走道', '这也太早了 我还在床上🙁'], ['墨水瓶', '在思考先去痛楼打卡还是先去剧场'], ['乐池十一排', '十点先打卡痛楼，打完卡去剧场等上班'],
          ]),
          ...qqAt('2026-08-22 09:11', [['乐池十一排', '建议大家带伞，感觉要下雨'], ['东区靠走道', '外边热么'], ['乐池十一排', '不算热，有点闷']]),
          ...qqAt('2026-08-22 11:10', [['今天没烦恼', '杭州下雨了不？我忘了带伞了，点了个伞放酒店了😵']]),
          ...qqAt('2026-08-22 11:12', [
            ['乐池九排', '大家现在都在哪里？'],
            ['糖炒栗子🌰', '@今天没烦恼 带伞吧以防万一', '今天没烦恼 08/22 上午11:10\n杭州下雨了不？我忘了带伞了，点了个伞放酒店了😵'],
            ['糖炒栗子🌰', '@乐池九排 大家在痛楼这边', '乐池九排 08/22 上午11:12\n大家现在都在哪里？'],
            ['今天没烦恼', 'OK谢谢老师'], ['东区二十排', '下雨了'], ['今天没烦恼', '😦'],
          ]),
          ...qqAt('2026-08-22 11:18', [['团子', '现场周边开始售卖，奶茶券也可以来领啦@全体成员']]),
          ...qqAt('2026-08-22 11:23', [['晴空万里', '在剧场外还是痛楼'], ['星期五', '痛楼']]),
        ],
      },
    ],
  },

  /* ---------- 微博 ----------
   * author：'me' 表示手机主人；其他人直接写 name + avatar
   * date：发布时间，手机时间到了才会出现；画面上的「昨天」「2-25」会自动换算
   * pinned：置顶（只在该博主的主页显示标记，并排在最前）
   * byPlayer：玩家自己按「发布」之后才会出现（对应剧情的 task）
   * video：影片长度，第一张图会显示成影片封面
   * clips：{ 4: '0:26' } 九宫格里第几张是影片封面（从 0 开始数）和长度
   * myComment：{ id, text } 玩家可以在这篇底下留言（不留也能继续）
   * commentCount：显示的评论数；不写就用 comments 的条数
   * repost：转发的原微博（可选）
   * comments：点进微博后看到的评论
   */
  weibo: {
    profile: {
      name: '啥时候再跳牛奶香槟',
      bio: '柏里挑怡🌹', avatar: 'img/me-weibo-avatar.jpg',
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
        avatar: 'img/weibo/bxy-avatar.jpg', banner: 'img/weibo/bxy-banner.jpg', bannerPos: 'bottom',   // 原图是两张上下拼的，只露出下面那张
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
      snh: {
        name: 'SNH48', bio: 'SNH48团体官方微博', verified: true,
        avatar: 'img/weibo/snh-avatar.jpg', banner: ph('', 320),
        following: '515', followers: '946.9万', posts: '4.4万',
      },
      gnz: {
        name: 'GNZ48', bio: 'GNZ48团体官方微博', verified: true,
        avatar: 'img/weibo/gnz-avatar.jpg', banner: ph('', 100),
        following: '421', followers: '204.2万', posts: '2.4万',
      },
      wyzn: {
        name: '文艺指南Fresh', bio: '聊电影，找好剧，赏戏剧，听音乐，逛展览，读好书。发现文艺新势力～我随缘，你随意。', verified: true,
        avatar: 'img/weibo/wyzn-avatar.jpg', banner: ph('', 200),
        following: '796', followers: '25.2万', posts: '4715',
      },
      ylj: {
        name: 'YALGET雅丽洁', bio: '雅丽洁，29年国民护肤品牌，让美轻松自在', verified: true,
        avatar: 'img/weibo/ylj-avatar.jpg', banner: ph('', 40),
        following: '23', followers: '7064', posts: '205',
      },
      bbz: {    // 同好
        name: '白白的猪饲养指南', bio: '超话粉丝大咖（柏里挑怡超话）', verified: true,
        avatar: 'img/weibo/bbz-avatar.jpg', banner: ph('', 200),
        following: '58', followers: '1.8万', posts: '727',
      },
      lu: {     // 同好
        name: '河边有只鹿', bio: '🦌O_o', verified: true,
        avatar: 'img/weibo/lu-avatar.jpg', banner: ph('', 120),
        following: '224', followers: '239', posts: '1210',
      },
    },
    feed: [
      /* 【先收起来】还是假资料，等整理好再放
      { author: 'me', date: '2026-12-21 14:00', text: '今年最后一次线下应援，杯套发完了！大家明天一起蹲年末舞台🎤',
        images: [ph('杯套', 15), ph('应援墙', 45), ph('合照', 350)], reposts: 12, likes: 230,
        comments: [{ name: '阿柚', text: '你手机记得充电啊！' }] },
      */
      { author: 'zyx', date: '2026-12-22 17:23', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '世界变化不停 没有小猪寸步难行🐽', images: wbImgs('zyx-1222', 3),
        reposts: 408, commentCount: 656, likes: 2505, comments: [] },
      { author: 'zyx', date: '2026-12-21 18:28', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '你会喜欢吗', images: wbImgs('zyx-1221', 8),
        reposts: 685, commentCount: 1028, likes: 5256, comments: [] },
      /* 【先收起来】还是假资料，等整理好再放
      { author: 'me', date: '2026-11-28 22:00', text: '拿奖了！！！！！哭到隐形眼镜掉出来',
        repost: { name: '偶像A', text: '谢谢一直陪在我身边的你们，这个奖属于大家。', images: [ph('奖杯', 50)] },
        reposts: 3, likes: 88, comments: [] },
      */
      { author: 'zyx', date: '2026-11-22 19:12', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '封印解除💞', images: wbImgs('zyx-1122', 6),
        reposts: 604, commentCount: 1675, likes: 6132, comments: [] },
      { author: 'zyx', pinned: true, date: '2026-08-09 21:15', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '谁说少年心气是不可再生之物🍂\n明明就是野火烧不尽 春风吹又生🍃', images: wbImgs('zyx-0809', 4),
        reposts: 12000, commentCount: 4789, likes: 16000, comments: [] },
      { author: 'zyx', pinned: true, date: '2026-07-15 22:13', from: 'iPhone 16 Pro Max', topic: '朱怡欣超话',
        text: '和你们一起以心为注💘', images: wbImgs('zyx-0715', 9),
        reposts: 87000, commentCount: 3115, likes: 15000, comments: [] },
      { author: 'me', date: '2026-02-27 02:27', text: '四周年快乐💜', images: [], reposts: 0, likes: 0, comments: [] },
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
      { author: 'snh', date: '2026-02-17 22:30', from: '微博网页版', topic: 'SNH48超话',
        text: '🐴#2026湖北卫视春晚#\n湖北卫视春晚录制VLOG送上🤩\n接收和小机器人们初见的惊喜&快乐下班的喜悦\n祝大家假期快乐🎏\n#湖北卫视春晚嘚驾舞春风#', images: wbImgs('snh-0217', 1), video: '16:08',
        reposts: 139, commentCount: 484, likes: 10883, comments: [] },
      { author: 'yyh', date: '2026-02-21 12:00', dateOnly: true, from: 'iPhone客户端', topic: '柏里挑怡超话',   // 实际是 12:31 转发的，剧情从 12:00 开始，所以不显示几点
        text: '💜#心动穿越千里 所爱柏里挑怡# 金曲双人小采访来啦📣3.14白色情人节和小白猪猪相约上海，一起期待她们的精彩舞台吧🤩', images: [],
        repost: { name: 'SNH48', text: '#SNH48年度金曲大赏#\nSNH48 GROUP 第十二届年度金曲大赏演唱会\n@SNH48-柏欣妤 @GNZ48-朱怡欣- 特别采访掉落\n利用默契“萌”混过关中——🤩\n2026年3月14日 19:00 丨上海静安体育中心-体育馆\n期待与你相见', images: wbImgs('snh-0221', 1), video: '1:22' },
        myComment: { id: 'feb21', text: '期待金曲唯一双冠王柏里挑怡的精彩表现 💜3月14日金曲现场见💜' },
        reposts: 173, commentCount: 6, likes: 330, comments: [] },
      { author: 'yyh', date: '2026-03-14 22:37', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#柏里挑怡金曲大赏演出顺利#\n\n2026.03.14 第十二届金曲大赏柏朱cut\n\n恭喜《夏之回忆》拿到本届金曲第一名，恭喜小白猪猪拿下金曲连冠。\n\n属于我们的长夏永不凋零，\n我们的故事也永远不会在此刻结局。💜', images: wbImgs('yyh-0314', 1), video: '8:49',
        myComment: { id: 'mar14', text: '恭喜小白猪猪💜' },
        reposts: 194, commentCount: 88, likes: 1567, comments: [] },
      { author: 'gnz', date: '2026-03-19 17:52', from: '微博网页版', topic: 'GNZ48超话',
        text: '第十二届#SNH48GROUP年度金曲大赏#\n《夏之回忆》INTRO拍摄花絮\n那一天 那一刻 那个场景\n@SNH48-柏欣妤 @GNZ48-朱怡欣-', images: wbImgs('gnz-0319', 1), video: '11:12',
        myComment: { id: 'mar19', text: '小绿爱你😘' },
        reposts: 457, commentCount: 393, likes: 5191, comments: [] },
      { author: 'bxy', date: '2026-03-21 16:29', from: 'iPhone 17 Pro Max',   // 比朱晚 18 秒，排在上面
        text: '夏之回忆🎬', images: wbImgs('bxy-0321', 9), reposts: 3976, commentCount: 4894, likes: 12433, comments: [] },
      { author: 'zyx', date: '2026-03-21 16:29', from: 'iPhone 16 Pro Max',
        text: '不止夏天🎬', images: wbImgs('zyx-0321', 9), reposts: 4017, commentCount: 4947, likes: 12513, comments: [] },
      { author: 'yyh', date: '2026-03-29 18:38', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#柏里挑怡汽水音乐节#\n\n20260329 汽水音乐节全程cut\n\n✨《月光下》\n✨《不可阻挡》\n✨《多巴胺木马》\n✨《4 Letters Long（坠）》\n✨《circle》\n✨《听到请回答》\n✨Talking环节\n\n两位宝宝和大家都辛苦啦🤩', images: wbImgs('yyh-0329', 1), video: '36:14',
        reposts: 94, commentCount: 29, likes: 732, comments: [] },
      { author: 'snh', date: '2026-03-29 20:07', topic: 'SNH48超话',
        text: '#常州汽水音乐节##汽水音乐节#\n@SNH48-柏欣妤 @GNZ48-朱怡欣- \n好事的旋律🎵是与你共舞的春天🌸\n期待下次舞台再见👋', images: wbImgs('snh-0329', 9),
        reposts: 162, commentCount: 245, likes: 4805, comments: [] },
      { author: 'wyzn', date: '2026-03-30 17:30', topic: '柏里挑怡超话',
        text: '🫰#文艺指南星光秀#\n欢迎@SNH48-柏欣妤 和@GNZ48-朱怡欣- 做客星光秀✨上集来啦～\n🎤从最初并肩站上舞台到金曲大赏二连冠，四年的时间，让她们成为彼此的“百里挑一”💓她们把每个舞台都当作独一无二的机会，绽放得漂亮💐\n🌊曾许下希望对方更依赖自己的愿望，正在实现～三亚之旅没有刻意的安排，散步、看海都是最平凡而真实的浪漫🥥\n🏠柏朱的对抗路日常，是土象星座的沉默遇上想把话说开的直球😺但情绪起伏大的时候，彼此永远是最安心的存在🤗\n她们最喜欢的双人舞台是什么？上一次发生争执竟是因为….快点击⬇️收看吧～', images: wbImgs('wyzn-0330', 1), video: '7:18',
        myComment: { id: 'mar30', text: '感谢邀请柏里挑怡💜' },
        reposts: 386, commentCount: 538, likes: 4541, comments: [] },
      { author: 'yyh', date: '2026-04-03 19:04', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260403 第十二届金曲大赏Vlog（上）柏朱cut', images: wbImgs('yyh-0403', 1), video: '6:59',
        reposts: 37, commentCount: 15, likes: 539, comments: [] },
      { author: 'wyzn', date: '2026-04-08 17:30', topic: '柏里挑怡超话',
        text: '🫰#文艺指南星光秀#\n欢迎@SNH48-柏欣妤 和@GNZ48-朱怡欣- 做客星光秀✨下集来啦～\n🎙️「互相提问」小柏最近的幸福时刻，是金曲后和朱朱一起吃饭收拾🤲🏻如果有时光机，朱朱最想回到两个人第一次吵架的时候💧\n👀「对视挑战」为逗笑对方使出浑身解数，最后柏欣妤险败，喜提“撒娇八连”～快点击⬇️收看吧～', images: wbImgs('wyzn-0408', 1), video: '7:25',
        myComment: { id: 'apr08', text: '感谢邀请柏里挑怡🌹' },
        reposts: 450, commentCount: 485, likes: 5468, comments: [] },
      { author: 'snh', date: '2026-04-09 18:06', from: '微博网页版', topic: 'SNH48超话',
        text: '#常州汽水音乐节##汽水音乐节#\n@SNH48-柏欣妤 @GNZ48-朱怡欣- 活动VLOG送达\n风里有一段独属于我们的旋律\n见证着相遇的每个画面', images: wbImgs('snh-0409', 1), video: '9:04',
        reposts: 430, commentCount: 359, likes: 6323, comments: [] },
      { author: 'yyh', date: '2026-04-09 20:21', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260409 第十二届金曲大赏Vlog（下）柏朱cut', images: wbImgs('yyh-0409', 1), video: '3:05',
        reposts: 23, commentCount: 11, likes: 603, comments: [] },
      { author: 'wyzn', date: '2026-04-29 17:26', topic: '柏里挑怡超话',
        text: '🎵#文艺指南星光秀#\n📣加更掉落～分享朋友圈，@GNZ48-朱怡欣- 最新的一条是和@SNH48-柏欣妤 的合照，柏子的朋友圈却让朱朱大喊没意思🐶明明是单人任务，却被柏朱变成了双人福利，双人「比心+可爱」三连拍请查收～', images: wbImgs('wyzn-0429', 1), video: '1:28',
        myComment: { id: 'apr29', text: '感谢邀请柏里挑怡😘' },
        reposts: 205, commentCount: 279, likes: 2743, comments: [] },
      { author: 'bxy', date: '2026-05-11 13:54', from: 'iPhone 17 Pro Max',
        text: '旅行小波🎒🎒🎒🎒', images: wbImgs('bxy-0511', 18), reposts: 1282, commentCount: 3457, likes: 12625, comments: [] },
      { author: 'zyx2', date: '2026-05-11 13:54', dateOnly: true,   // 照粉丝转的截图还原（QEVjLwQc3），几点发的、数字都不明，所以不写
        text: '⪩. .⪨', images: wbImgs('zyx2-0511', 2) },
      { author: 'yyh', date: '2026-06-08 10:23', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260607 GNZ48官🫘男装PV后台reaction\n\n喜欢这样的🤔', images: wbImgs('yyh-0608', 1), video: '1:21',
        reposts: 14, commentCount: 4, likes: 387, comments: [] },
      { author: 'ylj', date: '2026-06-09 10:00', from: '微博网页版',
        text: '官宣 | 欢迎品牌青春大使SNH48柏欣妤＆GNZ48朱怡欣\n\n欢迎雅丽洁新朋友👏\n雅丽洁品牌青春大使—\n@SNH48-柏欣妤  ＆ @GNZ48-朱怡欣- \n\n聚光灯落处，她们是耀眼的光\n辗转旅途中，她们是自由的风\n\n光会留下晒痕\n风会带走水润\n随身防晒 她们首选\n雅丽洁#水感美白防晒乳# \n\n#雅丽洁#  #雅丽洁品牌青春大使SNH48柏欣妤#  #雅丽洁品牌青春大使GNZ48朱怡欣#  #水感防晒自在逐光#  #SNH48柏欣妤#  #GNZ48朱怡欣#  #官宣#', images: wbImgs('ylj-0609', 1),
        myComment: { id: 'jun09', text: '感谢@YALGET雅丽洁 ，邀请柏里挑怡💜把清爽感装满整个夏天🫧@YALGET雅丽洁 携手@SNH48-柏欣妤 & @GNZ48-朱怡欣- 🌿共同守护每一刻自在时光☀️#柏里挑怡雅丽洁品牌青春大使#' },
        reposts: 13865, commentCount: 10336, likes: 17475, comments: [] },
      { author: 'ylj', date: '2026-06-10 22:00', from: 'iPhone客户端',
        text: '报‼️SNH48柏欣妤＆GNZ48朱怡欣直播战报来袭\n\n〉官宣2天全域GMV100W+\n〉直播观看人次20W+\n〉超级套组累计销售8500套\n\n感谢所有粉丝宝宝的支持与喜爱\n未来雅丽洁将继续携手品牌青春大使\n@SNH48-柏欣妤  ＆ @GNZ48-朱怡欣- \n共逐更闪耀的光芒🎉🎉🎉\n\n#雅丽洁##雅丽洁品牌青春大使SNH48柏欣妤##雅丽洁品牌青春大使GNZ48朱怡欣##水感防晒自在逐光##SNH48柏欣妤##GNZ48朱怡欣#', images: wbImgs('ylj-0610', 1),
        myComment: { id: 'jun10', text: '感谢@YALGET雅丽洁，邀请柏里挑怡💜已美美下单期待到货✅' },
        reposts: 861, commentCount: 659, likes: 4686, comments: [] },
      { author: 'ylj', date: '2026-06-18 18:30', from: '微博网页版',   // 动图：列表里是静态小图，点开会动
        text: '🎞️你有一份糖份待查收...\n\n雅丽洁惊喜放送品牌青春大使\n@SNH48-柏欣妤 ＆@GNZ48-朱怡欣- \n📷片场友爱「互动」瞬间\n\n这份惊喜当然要“白”着看！☀️\n不怕晒、晒不黑，美白防晒\n就选雅丽洁#水感美白防晒乳#\n一瓶防晒黑、晒伤、晒老\n\n#雅丽洁##雅丽洁品牌青春大使SNH48柏欣妤##雅丽洁品牌青春大使GNZ48朱怡欣##SNH48柏欣妤##GNZ48朱怡欣##水感防晒自在逐光#', images: wbImgs('ylj-0618', 6).map(s => s.replace('.jpg', '.anim.webp')),
        reposts: 216, commentCount: 444, likes: 4208, comments: [] },
      { author: 'yyh', date: '2026-07-11 21:12', topic: '柏里挑怡超话',
        text: '🫰#心动穿越千里 所爱柏里挑怡#\n\n20260711 朱怡欣《以心为注》生日定制\n\n双人PV➕舞台《忧闭》', images: wbImgs('yyh-0711a', 1), video: '7:39',
        reposts: 175, commentCount: 48, likes: 1266, comments: [] },
      { author: 'yyh', date: '2026-07-11 22:43', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260711 朱怡欣《以心为注》生日定制\n\n读信cut\n\n宝宝们一起走更远的路吧🌸', images: wbImgs('yyh-0711b', 1), video: '16:55',
        reposts: 232, commentCount: 77, likes: 1369, comments: [] },
      { author: 'yyh', date: '2026-07-17 13:44', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260717 GNZ48官博\n\n《以心为注》演出花絮🌸柏朱cut', images: wbImgs('yyh-0717', 1), video: '4:21',
        reposts: 47, commentCount: 20, likes: 890, comments: [] },
      { author: 'bxy', date: '2026-07-17 15:00', from: 'iPhone 17 Pro Max',
        text: '终于可以说啦！\n8月22日，SNH48柏欣妤 X GNZ48朱怡欣「PRIVATE SIGNAL」杭州站，我们在杭州新天地太阳剧场见。\n\n很开心这次可以和@GNZ48-朱怡欣- 一起，把属于我们的讯号带到现场。\n期待和大家见面！\n#柏欣妤朱怡欣PRIVATESIGNAL巡演#', images: wbImgs('bxy-0717', 1), reposts: 5405, commentCount: 2162, likes: 7137, comments: [] },
      { author: 'zyx', date: '2026-07-17 15:29', from: 'iPhone 16 Pro Max',
        text: '官宣啦！\n8月22日，SNH48柏欣妤 X GNZ48朱怡欣「PRIVATE SIGNAL」杭州站，我们会在杭州新天地太阳剧场和大家见面。\n\n这次想和@SNH48-柏欣妤 一起，把一路以来的舞台、默契和只属于现场的讯号，都好好送给大家。\n杭州见，一起来接收我们的「PRIVATE SIGNAL」吧！\n#柏欣妤朱怡欣PRIVATESIGNAL巡演#', images: wbImgs('zyx-0717', 1), reposts: 5774, commentCount: 2254, likes: 7565, comments: [] },
      { author: 'snh', date: '2026-07-22 13:06', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣- \n2026双人巡演-PRIVATE SIGNAL\n杭州站开票即售罄🎉 感谢支持💖\n2026年8月22日(六)19:00\n杭州新天地太阳剧场不见不散！\n#柏欣妤朱怡欣PRIVATESIGNAL巡演#', images: wbImgs('snh-0722', 1),
        reposts: 373, commentCount: 647, likes: 4379, comments: [] },
      { author: 'bbz', date: '2026-07-25 20:34', from: 'Xiaomi 14', topic: '柏里挑怡超话',
        text: '👩‍❤️‍💋‍👩 #心动穿越千里 所爱柏里挑怡#\n\n2026.07.25 当我们一起走过 柏欣妤生日会\n\n《暗示》 ·Focus', images: wbImgs('bbz-0725', 1), video: '3:37',
        reposts: 573, commentCount: 234, likes: 3394, comments: [] },
      { author: 'bxy', pinned: true, date: '2026-07-27 17:39', from: 'iPhone 17 Pro Max',
        text: '有热爱有恨☔️☔️☔️\n有未知的前程🤍🤍🤍\n\n#柏欣妤当我们一起走过音乐舞台畅享会#', images: wbImgs('bxy-0727', 15), clips: { 4: '0:26', 14: '0:31' },
        reposts: 1331, commentCount: 3097, likes: 10436, comments: [] },
      { author: 'yyh', date: '2026-07-31 11:02', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260730 柏柏朱朱直播\n\n《暗示》双机位Reaction', images: wbImgs('yyh-0731a', 2), clips: { 0: '8:57', 1: '9:36' },
        reposts: 59, commentCount: 18, likes: 608, comments: [] },
      { author: 'yyh', date: '2026-07-31 18:47', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20260731 SNH48官博\n\nbxy《当我们一起走过》生日会Vlog 柏朱cut🌸', images: wbImgs('yyh-0731b', 1), video: '5:33',
        reposts: 53, commentCount: 19, likes: 861, comments: [] },
      { author: 'snh', date: '2026-08-04 12:00', from: '微博网页版', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n主视觉海报-花絮VLOG高能发布🚨\n2026双人巡演·PRIVATE SIGNAL\n8月22日(六)19:00\n杭州新天地太阳剧场，敬请期待！\n#柏欣妤朱怡欣PRIVATESIGNAL巡演#', images: wbImgs('snh-0804', 1), video: '7:04',
        myComment: { id: 'aug04', text: '铃铃铃⏰心动狙击💗相遇的信号已经响起📶来杭州新天地太阳剧场📍向@SNH48-柏欣妤 & @GNZ48-朱怡欣- 大声表达你的爱意吧💜#柏欣妤朱怡欣PRIVATESIGNAL巡演#' },
        reposts: 752, commentCount: 746, likes: 7341, comments: [] },
      { author: 'snh', date: '2026-08-06 12:00', from: '微博网页版', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n双人信号短视频震撼来袭：\n拥抱的背后，是彼此的唯一🫂\n2026双人巡演·PRIVATE SIGNAL\n8月22日(六)19:00\n杭州新天地太阳剧场，敬请期待！\n#柏欣妤朱怡欣PRIVATESIGNAL巡演#', images: wbImgs('snh-0806', 1), video: '0:14',
        reposts: 336, commentCount: 431, likes: 4790, comments: [] },
      { author: 'bbz', date: '2026-08-22 22:35', from: '🐽🐶iPhone客户端', topic: '柏里挑怡超话',
        text: '🫰 #心动穿越千里 所爱柏里挑怡#\n\n2026.08.22 Private Signal 私人信号 双人巡演杭州站\n\n双人扭腰', images: wbImgs('bbz-0822', 1), video: '0:23',
        reposts: 133, commentCount: 26, likes: 1127, comments: [] },
      { author: 'zyx', date: '2026-08-25 16:18', from: 'iPhone 16 Pro Max',
        text: '相信 要相信\n幸福它终将会越靠越近', images: wbImgs('zyx-0825', 6), reposts: 3432, commentCount: 2354, likes: 13618, comments: [] },
      { author: 'bxy', date: '2026-08-25 16:18', from: 'iPhone 17 Pro Max',
        text: '每次相遇\n都会有一种让人感动的美丽', images: wbImgs('bxy-0825', 6), reposts: 3218, commentCount: 2401, likes: 13508, comments: [] },
      { author: 'snh', date: '2026-08-28 12:00', from: '微博网页版', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n内心的声音就是彼此给的回应💓\n2026双人巡演·PRIVATE SIGNAL\n8月22日杭州站回顾VLOG发布：\n感谢彼此给予夏之回忆的新连接👭🏻\n#柏欣妤朱怡欣PRIVATESIGNAL巡演#', images: wbImgs('snh-0828', 1), video: '26:30',
        reposts: 444, commentCount: 279, likes: 4609, comments: [] },
      { author: 'yyh', date: '2026-10-04 20:52', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20261004 柏欣妤生日公演\n\n舞台《爱情养成日记》cut', images: wbImgs('yyh-1004a', 1), video: '4:56',
        reposts: 309, commentCount: 105, likes: 1254, comments: [] },
      { author: 'yyh', date: '2026-10-04 22:00', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20261004 柏欣妤生日公演\n\n朱怡欣念信cut', images: wbImgs('yyh-1004b', 1), video: '14:13',
        reposts: 413, commentCount: 127, likes: 1739, comments: [] },
      { author: 'bxy', date: '2026-10-08 15:21', from: 'iPhone 17 Pro Max',
        text: '这一刻最重要的事\n是属于我们的故事\n🤍🤍', images: wbImgs('bxy-1008', 9), clips: { 4: '0:17' },
        reposts: 855, commentCount: 1188, likes: 10486, comments: [] },
      { author: 'yyh', date: '2026-10-12 12:13', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20261012 SNH48星梦剧院官🫘\n\n后台合照拍摄花絮🌸', images: wbImgs('yyh-1012', 1), video: '0:34',
        reposts: 31, commentCount: 17, likes: 741, comments: [] },
      { author: 'bxy', date: '2026-10-13 23:03', from: 'iPhone 17 Pro Max',
        text: '看看地址👀', images: wbImgs('bxy-1013', 10),
        myComment: { id: 'oct13b', text: '玩得开心！' },
        reposts: 1416, commentCount: 1687, likes: 15555, comments: [] },
      { author: 'zyx', date: '2026-10-13 23:03', from: 'iPhone 16 Pro Max',
        text: '🍊', images: wbImgs('zyx-1013', 10),
        myComment: { id: 'oct13z', text: '玩得开心！' },
        reposts: 1412, commentCount: 1866, likes: 13973, comments: [] },
      { author: 'yyh', date: '2026-11-08 21:02', from: 'iPhone客户端', topic: '柏里挑怡超话',
        text: '💜#心动穿越千里 所爱柏里挑怡#\n\n20261108  Z队公演MC\n\n理想型世界杯🏆\n“还用选吗”😽', images: wbImgs('yyh-1108', 1), video: '0:36',
        reposts: 38, commentCount: 24, likes: 655, comments: [] },
      { author: 'snh', date: '2026-11-20 13:00', topic: 'SNH48超话',
        text: '海风漫过济州岛的海岸线🌊\n@SNH48-柏欣妤 @GNZ48-朱怡欣-\nSNH48 GROUP第12届年度金曲大赏\n热歌组TOP1《夏之回忆》MV敬请期待\n#柏欣妤朱怡欣夏之回忆金曲MV#', images: wbImgs('snh-1120', 1),
        myComment: { id: 'nov20', text: '回忆随烟火幻灭🎇难忘初见的惊鸿一瞥🔍 和@SNH48-柏欣妤 & @GNZ48-朱怡欣- 赴一场音乐邂逅🎶在《夏之回忆》里许下浪漫心愿💗' },
        reposts: 916, commentCount: 1198, likes: 10638, comments: [] },
      { author: 'snh', date: '2026-12-01 13:00', from: '微博网页版', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n深夜访谈时刻之相互采访-我眼中的你\n12月2日(三)《夏之回忆》MV上线倒计时1天！\n#柏欣妤朱怡欣夏之回忆金曲MV#', images: wbImgs('snh-1201', 1), video: '5:17',
        reposts: 379, commentCount: 273, likes: 3294, comments: [] },
      { author: 'snh', date: '2026-12-02 13:00', from: '微博网页版', topic: 'SNH48超话',
        text: '海岸与黄昏漫开温柔的蓝\n林间书屋藏着翻不完的心事📝\n流动的晴光与片刻的安静\n在海岛的风里温柔拼凑着\n一部慢镜头写成的回忆电影🎞️\n镜头定格下的心动与想念\n会永远留存于夏之回忆🎬\n@SNH48-柏欣妤 @GNZ48-朱怡欣-\nSNH48 GROUP第12届年度金曲大赏\n热歌组TOP1《夏之回忆》MV正式版\n12月2日全平台正式上线！\n#柏欣妤朱怡欣夏之回忆金曲MV#', images: wbImgs('snh-1202', 1), video: '5:08',
        myComment: { id: 'dec02', text: '终于等到你😭😭😭' },
        reposts: 11412, commentCount: 5005, likes: 19268, comments: [] },
      { author: 'snh', date: '2026-12-03 13:00', from: '微博网页版', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n在海岛共同写下《夏之回忆》篇章\n金曲MV《夏之回忆》拍摄花絮-上\n#柏欣妤朱怡欣夏之回忆金曲MV#', images: wbImgs('snh-1203a', 1), video: '9:12',
        myComment: { id: 'dec03a', text: '还有中和下对吗🤩' },
        reposts: 369, commentCount: 238, likes: 3410, comments: [] },
      { author: 'snh', date: '2026-12-03 14:00', from: '微博网页版', topic: 'SNH48超话',
        text: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n在海岛共同写下《夏之回忆》篇章\n金曲MV《夏之回忆》拍摄花絮-下\n#柏欣妤朱怡欣夏之回忆金曲MV#', images: wbImgs('snh-1203b', 1), video: '11:02',
        myComment: { id: 'dec03b', text: '你咋了？' },
        reposts: 319, commentCount: 195, likes: 2734, comments: [] },
      { author: 'bxy', date: '2026-12-05 16:49', from: 'iPhone 17 Pro Max',
        text: '天青色等烟雨🍁', images: wbImgs('bxy-1205', 10), reposts: 748, commentCount: 1370, likes: 8734, comments: [] },
      { author: 'bxy', date: '2026-12-14 16:43', from: 'iPhone 17 Pro Max',
        text: '🆕✅', images: wbImgs('bxy-1214', 9), reposts: 630, commentCount: 1182, likes: 7117, comments: [] },
      { author: 'bxy', date: '2026-12-22 23:20', from: 'iPhone 17 Pro Max',
        text: '冬至啦💘💘💘', images: wbImgs('bxy-1222', 9), reposts: 669, commentCount: 1111, likes: 6340, comments: [] },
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
   *   - live:'img/xxx.jpg'  直播卡片的截图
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
        ...pkDay('2026-02-26 23:00', [['zyx', { live: 'img/pocket/live-zyx.jpg' }]]),
        ...pkDay('2026-03-06 18:00', [   // 应援会 18:17 转的，剧情从 18:00 开始
          ['zyx', '老师的🐶'], ['zyx', { img: 'img/pocket/lvyigou.png' }], ['zyx', '125水瓶🐶'],
          ['bxy', { img: 'img/pocket/maomao.png' }],
          ['zyx', '闻味儿来了？'], ['zyx', { img: 'img/pocket/paijian.png' }], ['zyx', '好狗'],
        ]),
        ...pkDay('2026-03-14 22:38', [
          ['zyx', '辛苦噜各位💜'], ['zyx', { img: 'img/pocket/zihai-zyx.jpg' }], ['zyx', '最后一次了😶'], ['zyx', '时间好快啊'],
        ]).map(m => ({ ...m, dateOnly: false })),   // 截图上有时间，所以显示几点
        ...pkDay('2026-03-29 08:20', [
          ['zyx', { img: 'img/pocket/qie-zyx.jpg' }], ['zyx', '主办方准备的'], ['zyx', '也太可爱了😻'],
        ]).map(m => ({ ...m, dateOnly: false })),
        ...pkDay('2026-04-22 02:03', [
          ['zyx', { img: 'img/pocket/nvwang.jpg' }], ['zyx', '舒淇大作'], ['zyx', '——'], ['zyx', '《女王和狗》'], ['zyx', { img: 'img/pocket/hecha.jpg' }],
          ['bxy', { img: 'img/pocket/shouji.jpg' }], ['bxy', '我是女王👸🏻'],
        ]).map(m => ({ ...m, dateOnly: false })),
        { from: 'zyx', at: '2026-12-31 13:30:24', text: '😵' },
      ] },
      { id: 'bxy', name: '柏欣妤的房间', team: 'SNH48-柏欣妤', bg: 'linear-gradient(#5d7b9c,#25324a 55%,#1b2233)', messages: [
        ...pkDay('2026-02-26 23:00', [['bxy', { live: 'img/pocket/live-bxy.jpg' }]]),
        ...pkDay('2026-03-08 16:00', [   // 应援会 16:04 转的，剧情从 16:00 开始
          ['bxy', { img: 'img/pocket/hua.png' }], ['bxy', '出门洗头理发店老板送了花'], ['bxy', '我没洗'], ['bxy', '注意心在洗'], ['bxy', '我陪她洗头'],
          ['bxy', '她请我喝了一杯归云南'], ['bxy', '然后在群里抢了两个红包'], ['bxy', '回本了'],
          ['bxy', '抢了我37'], ['bxy', '抢了tcc23'], ['bxy', '😤😤😤'],
        ]),
        ...pkDay('2026-03-14 22:38', [
          ['bxy', '辛苦啦'], ['bxy', '💜'], ['bxy', { img: 'img/pocket/zihai-bxy.jpg' }], ['bxy', 'hhhhh'], ['bxy', '下次见stf非要让说hhhh'],
          ['bxy', '我的最后一届咯'], ['bxy', '辛苦啦'], ['bxy', '谢谢大家啦'],
        ]).map(m => ({ ...m, dateOnly: false })),
        ...pkDay('2026-03-29 08:20', [
          ['bxy', { img: 'img/pocket/qie-bxy.jpg' }], ['bxy', '主办方还给准备了🍰'], ['bxy', '小企鹅和小狗'],
        ]).map(m => ({ ...m, dateOnly: false })),
        ...pkDay('2026-04-22 01:05', [['zyx', { img: 'img/pocket/mua-gou.jpg' }]]),   // 截图没拍到几点，只知道比 01:14 早
        ...pkDay('2026-04-22 01:14', [['bxy', '😚😚'], ['bxy', { img: 'img/pocket/mua-ya.jpg' }]]).map(m => ({ ...m, dateOnly: false })),
        ...pkDay('2026-07-08 21:30', [   // 应援会 21:37 转的，剧情从 21:30 开始
          ['bxy', '🐽在排练'], ['bxy', '我坐在旁边剥了一个晚上🦞'], ['bxy', '老师编舞还没编好呢'], ['bxy', '这两天还没那么忙'], ['bxy', '就对接对接对接内容'],
          ['bxy', '剥了两盆'], ['bxy', '然后她练完了正好也剥完了'], ['bxy', { img: 'img/pocket/longxia.jpg' }],
        ]),
        ...pkDay('2026-07-16 17:40', [   // 应援会 17:44 转的，剧情从 17:40 开始
          ['bxy', { text: '偷跑啦', quote: '双巡1000多个我现在都怕抢不到' }], ['bxy', '不会的'], ['bxy', '双巡争取的大场馆'], ['bxy', '位置更多'], ['bxy', '1700的'], ['bxy', '也担心呢'],
          ['bxy', { text: '素', quote: '那个场馆之前国风巡过嘞，台子还会转的' }], ['bxy', '自己切'], ['bxy', '都可以应该'],
          ['bxy', { text: '但也没办法', quote: '这个巡演也太紧张了吧，总选结束就2周，你们都没多少时间排练吧' }], ['bxy', '开会定的时间'],
          ['bxy', '场子大的基本上'], ['bxy', '都没档期'], ['bxy', '到处都在开演唱会'], ['bxy', '想要大场子只有这个时间'], ['bxy', '就是多方考量定下来'], ['bxy', '后面时间都没档期'],
          ['bxy', { text: '布吉岛啊', quote: '这几个月过后就不这么连轴转了吧' }], ['bxy', '真是没停过没停过'], ['bxy', '开了好几次会'], ['bxy', '我觉得有几场这个不是现在的重点哇'], ['bxy', '第一场的压力还是挺大的'],
          ['bxy', '先卖完👀'], ['bxy', { text: '1700！', quote: '1400也秒没咋整🥹' }], ['bxy', '和公司谈🐦'], ['bxy', '效果好后面的话就能进馆了'], ['bxy', '👀'], ['bxy', '所以第一场很重要的'],
        ]),
        ...pkDay('2026-07-26 20:48', [['bxy', { live: 'img/pocket/live-bxy.jpg' }]]).map(m => ({ ...m, dateOnly: false })),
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
      { id: '7611549637309580133', date: '2026-02-27 22:20', author: '见习反派GGB😾', text: '四周年🎂💜 #金牛水瓶 #周年纪念日', length: '00:14', cover: 'img/douyin/douyin-0227.jpg' },
      { id: '7612583515801274310', date: '2026-03-02 17:12', author: '道明五', text: '我们来啦！#常州汽水音乐节 #汽水音乐APP #许愿汽水音乐节 #汽水音乐节 #常州汽水音乐节福利', length: '00:27', cover: 'img/douyin/douyin-0302.jpg' },
      { id: '7616306711142402234', date: '2026-03-12 17:59', author: 'GNZ48', text: '排练直击！两小只又在说什么悄悄话呢？ #排练 #悄悄说话 #柏朱 #幕后花絮', length: '00:32', cover: 'img/douyin/douyin-0312.jpg' },
      // 实际是 12:30 发布的，剧情 20:00 才提醒，所以不显示几点
      { id: '7618819314635836708', date: '2026-03-19 20:00', dateOnly: true, author: 'SNH48', text: '#SNH48 又又又只有一张椅子的等候区（是故意的还是故意的）小柏朱朱金曲记录（上）来了！@道明五(4.11广州个巡版) @见习反派GGB😾 #snh48第十二届金曲大赏 #snh48金曲大赏直播 #柏欣妤 #朱怡欣', length: '03:50', cover: 'img/douyin/douyin-0319.jpg' },
    ],
  },

  /* ---------- 相册 ----------
   * 手机时间到了 date 才会出现（不会有提醒，玩家要自己发现），画面照日期分组；caption 是点开后下面的字，可以不写
   */
  photos: [
    ...[1, 2, 3, 4, 5].map(n => ({ src: `img/album/0314-${n}.jpg`, date: '2026-03-14 22:37' })),
    ...[1, 2, 3].map(n => ({ src: `img/album/0329-${n}.jpg`, date: '2026-03-29 20:07' })),
    ...[1, 2].map(n => ({ src: `img/album/0511-${n}.jpg`, date: '2026-05-11 14:00' })),   // 新的锁屏、主屏幕
    ...[1, 2, 3].map(n => ({ src: `img/album/0822-${n}.jpg`, date: '2026-08-22 20:03' })),
  ],

  /* ---------- 备忘录 ----------
   * 一条备忘录可以有好几个版本：手机时间到了 at，内容就换成那一版（不会有提醒，玩家要自己发现）
   */
  notes: [
    { title: '宝宝们', versions: [
      { at: '2026-01-01 00:00', body: '@SNH48-柏欣妤 @GNZ48-朱怡欣-\n@我这佛光普照艳阳高照那你呢 @就一小波波' },
    ] },
    { title: '今年要全勤!!!', pinned: true, versions: [
      { at: '2026-01-01 00:00', body: '□ 03.14金曲\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-02-13 10:38', body: '□ 03.14金曲\n□ 03.29常州汽水音乐节(0302抢票)\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-03-02 18:00', body: '□ 03.14金曲\n☑ 03.02抢票\n□ 03.29常州汽水音乐节\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-03-14 22:38', body: '☑ 03.14金曲\n☑ 03.02抢票\n□ 03.29常州汽水音乐节\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-03-29 20:07', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-07-11 22:43', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-07-15 22:13', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n□ 07.25🐶生日会\n□ 双巡\n□ 双巡二巡' },
      { at: '2026-07-17 15:29', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n□ 07.25🐶生日会\n□ 08.22 双巡.杭州站(0722抢票!!!)\n□ 双巡二巡' },
      { at: '2026-07-22 13:06', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n☑ 07.22抢票\n□ 07.25🐶生日会\n□ 08.22 双巡.杭州站\n□ 双巡二巡' },
      { at: '2026-07-25 20:25', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n☑ 07.22抢票\n☑ 07.25🐶生日会\n□ 08.22 双巡.杭州站\n□ 双巡二巡' },
      { at: '2026-08-22 22:35', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n☑ 07.22抢票\n☑ 07.25🐶生日会\n☑ 08.22 双巡.杭州站\n□ 双巡二巡' },
      { at: '2026-09-30 19:00', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n☑ 07.22抢票\n☑ 07.25🐶生日会\n☑ 08.22 双巡.杭州站\n□ 10.04🐶生公\n□ 双巡二巡' },
      { at: '2026-10-04 21:43', body: '☑ 03.14金曲\n☑ 03.02抢票\n☑ 03.29常州汽水音乐节\n☑ 07.11🐽定制\n☑ 07.22抢票\n☑ 07.25🐶生日会\n☑ 08.22 双巡.杭州站\n☑ 10.04🐶生公\n□ 双巡二巡' },
    ] },
    { title: '💜📝', versions: [
      { at: '2026-04-22 00:21', body: '“因为世界在这呀”' },
      { at: '2026-05-30 23:00', body: '“因为世界在这呀”\n“她进步了!不许这么说她!”' },
      { at: '2026-07-11 22:43', body: '“因为世界在这呀”\n“她进步了!不许这么说她!”\n“To 我的宝宝”\n“我不是王子，所以没有ending，只会有两个小女孩没完没了的叙写篇章，无限连载”\n“你会来找我啊”' },
      { at: '2026-10-04 21:43', body: '“因为世界在这呀”\n“她进步了!不许这么说她!”\n“To 我的宝宝”\n“我不是王子，所以没有ending，只会有两个小女孩没完没了的叙写篇章，无限连载”\n“你会来找我啊”\n“智者不入爱河，还好我是笨蛋”\n“在你身边也想你”\n“每天一封信”\n“有人来接我”\n“恨也好爱也好，我要你记我一辈子”' },
    ] },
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

  /* ---------- 票夹 ----------
   * at：买到票的时间，手机时间到了才会出现（不会有提醒）；date：演出时间，过了会盖上「已入场」（只有日期、没有几点的演出，可以另外写 usedAt）
   * seatNew（可以不写）：{ at, seat } 到了 at 座位就换成新的
   */
  tickets: [
    { at: '2026-02-13 10:38', date: '2026-03-14 19:00', title: 'SNH48 GROUP 第十二届年度金曲大赏', place: '上海静安体育中心-体育馆', address: '上海市静安区汶水路116号', seat: '座位未出', seatNew: { at: '2026-03-06 18:00', seat: '2排27' }, color: 330 },
    { at: '2026-03-02 18:00', date: '2026-03-29', usedAt: '2026-03-29 15:15', title: '常州汽水音乐节', place: '新龙生态林', address: '江苏省常州市新北区新桥街道北海中路188号', seat: 'V区', color: 130 },
    { at: '2026-07-08 21:30', date: '2026-07-11 19:30', title: '朱怡欣《以心为注》生日定制演出', place: '久米空间Livehouse', address: '广州市白云区机场路1733号', seat: '4排22', color: 95 },
    { at: '2026-07-15 22:13', date: '2026-07-25 18:30', title: 'SNH48柏欣妤《当我们一起走过》音乐舞台畅享会', place: '上海恺悦·星在文化中心', address: '', seat: '1排25', color: 210 },
    { at: '2026-07-22 13:06', date: '2026-08-22 19:00', title: 'SNH48柏欣妤 X GNZ48朱怡欣「PRIVATE SIGNAL」杭州站', place: '杭州新天地太阳剧场', address: '浙江省杭州市拱墅区东文街90号', seat: '座位未定', seatNew: { at: '2026-08-22 11:30', seat: '22排7' }, color: 265 },
    { at: '2026-09-30 19:00', date: '2026-10-04 18:30', title: 'TEAM NII全新原创公演《肆时墟》柏欣妤生日公演', place: 'SNH48星梦剧院', address: '嘉兴路267号', seat: '普座', color: 290 },
  ],
};
