/* 追星人的手机 —— 界面逻辑（内容请改 data.js） */
const D = window.PHONE_DATA;
const screen = document.getElementById('screen');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = html => { const t = document.createElement('div'); t.innerHTML = html.trim(); return t.removeChild(t.firstElementChild); };   // 不用 <template>：iPhone 上里面的图片可能不会载入
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 图片 ----------
 * 画面上用小图（img/thumb/，由 make_thumbs.py 产生），点开看大图才用原图。
 * data-src 的图滑到附近才载入；载入失败会自动重试，最后改用原图。 */
const thumb = src => /^img\/(?!thumb\/)/.test(src) ? src.replace(/^img\//, 'img/thumb/').replace(/\.(jpg|png)$/, '.webp') : src;
const picSrc = src => `src="${thumb(src)}" data-full="${src}"`;        // 马上载入
const lazyPic = src => `data-src="${thumb(src)}" data-full="${src}"`;   // 滑到附近才载入
const showPic = img => { img.src = img.dataset.src; img.removeAttribute('data-src'); };
const picWatcher = window.IntersectionObserver && new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { picWatcher.unobserve(e.target); if (e.target.dataset.src) showPic(e.target); }
}), { rootMargin: '400px' });
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => {
  if (n.querySelectorAll) [n, ...n.querySelectorAll('img[data-src]')].forEach(i => { if (i.matches('img[data-src]')) picWatcher ? picWatcher.observe(i) : showPic(i); });
}))).observe(document.querySelector('.phone'), { childList: true, subtree: true });
document.addEventListener('error', e => {
  const i = e.target;
  if (i.tagName !== 'IMG' || !i.dataset.full) return;
  const n = +(i.dataset.retry || 0) + 1;
  if (n > 4) return;
  i.dataset.retry = n;
  setTimeout(() => { i.src = `${n % 2 ? thumb(i.dataset.full) : i.dataset.full}?r=${n}`; }, n * 1000);
}, true);
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

/* ---------- 状态 ---------- */
const state = {
  unlocked: false,
  stack: [],
  albumFilter: '全部',
  calMonth: 0,
  weiboTab: 'feed',
  liked: {},
};
/* ---------- 微信时间显示（仿微信规则） ---------- */
const parseAt = s => { const [d, t = '0:0'] = s.split(' '); const [y, mo, da] = d.split(/[-/]/).map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, mo - 1, da, h, mi); };
const hm = d => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
function dayDiff(d) { const t = now().d; return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }
function fmtSep(s) {   // 聊天里的时间分隔条
  const d = parseAt(s), n = dayDiff(d);
  if (n === 0) return hm(d);
  if (n === 1) return '昨天 ' + hm(d);
  if (d.getFullYear() === now().d.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${hm(d)}`;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${hm(d)}`;
}
function fmtList(s) {  // 聊天列表右上角的时间
  const d = parseAt(s), n = dayDiff(d);
  if (n === 0) return hm(d);
  if (n === 1) return '昨天';
  if (n < 7) return '星期' + WEEK[d.getDay()];
  return `${String(d.getFullYear()).slice(2)}/${d.getMonth() + 1}/${d.getDate()}`;
}

/* ---------- 时钟 ---------- */
// 手机时间由剧情决定（story.clock），不跟真实时间走
function now() { const d = parseAt(story.clock); return { h: d.getHours(), m: String(d.getMinutes()).padStart(2, '0'), d }; }
function tick() { const t = now(); document.getElementById('clock').textContent = `${t.h}:${t.m}`; document.querySelectorAll('[data-clock]').forEach(e => e.textContent = `${t.h}:${t.m}`); }
const isOut = at => parseAt(at) <= now().d;   // 这个日期的内容在故事里已经发生了吗

/* ---------- 剧情进度 ---------- */
const SAVE_KEY = 'fan-phone-story-v4';
const newStory = () => ({ ch: 0, step: 0, done: false, clock: D.story[0].start, log: [], unread: 0, wbSeen: D.story[0].start, pkSeen: {}, posted: [], taskDone: false, ended: false, lead: null, dySeen: [] });
let story = newStory();
let busy = false;       // 对方正在回复
let onStoryMsg = null;  // 聊天画面开着时，新消息交给它显示

function save(pending = []) {   // pending：还没播完的回复，先一起存，刷新网页也不会漏
  const s = { ...story, log: story.log.concat(pending), liked: state.liked };
  if (pending.length) {
    const last = [...pending].reverse().find(m => m.at);
    if (last) s.clock = last.at;
    if (s.step >= D.story[s.ch].script.length) { s.done = true; s.clock = D.story[s.ch].end.at; }
  }
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* 无痕模式等情况：不存档也能玩 */ }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!s || !D.story[s.ch] || !Array.isArray(s.log)) return false;
    const { liked, ...rest } = s;
    story = { ...newStory(), ...rest }; state.liked = liked || {};
    const c = D.story[story.ch];
    if (!story.done && !story.lead && story.step >= c.script.length) { story.done = true; story.clock = c.end.at; }
    return true;
  } catch (e) { return false; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 同上 */ } }

function setClock(at) { story.clock = at; tick(); }
function enterChapter(i) {   // 时间跳到第 i 段，收到对方消息
  const c = D.story[i];
  Object.assign(story, { ch: i, step: 0, done: !c.script.length, taskDone: false });
  setClock(c.start);
  clearTimeout(leadTimer);
  story.lead = c.first ? 'todo' : null;
  state.calMonth = now().d.getMonth();
  state.weiboTab = 'feed';
  if (story.lead) { story.done = false; story.unread = 0; return; }   // 先看内容，微信之后才来
  story.log.push(...c.incoming);
  if (story.done) setClock(c.end.at);   // 没有微信对话的一段
  story.unread = c.unread != null ? c.unread : c.incoming.filter(m => m.from === 'them').length;
}

/* 「先看内容，再收到微信」的一段（story 里写了 first）
 * story.lead：'todo' 还没看 → 'seen' 看了，微信快来了 → null 微信已经来了 */
let leadTimer = 0;
function leadSeen(type, id) {   // 玩家看了微博 / 播了抖音
  const f = D.story[story.ch].first;
  if (story.lead !== 'todo' || f.type !== type || (f.id && f.id !== id)) return;
  story.lead = 'seen'; save();
  leadSoon((f.wait || 5) * 1000);
}
function leadSoon(ms) { clearTimeout(leadTimer); leadTimer = setTimeout(leadArrive, ms); }
function leadArrive() {
  if (story.lead !== 'seen') return;
  story.lead = null;
  D.story[story.ch].incoming.forEach(m => {
    story.log.push(m);
    if (m.at) setClock(m.at);
    if (onStoryMsg) onStoryMsg.add(m);
    else if (m.from === 'them') story.unread++;
  });
  save();
  if (onStoryMsg) return onStoryMsg.refresh();
  if (document.querySelector('.home')) home();   // 更新红点
  storyBanner();
}
function finishChapter() {
  const { end } = D.story[story.ch];
  story.done = true;
  setClock(end.at);
  save();
  endBanner();
}
function endBanner() {
  const b = D.story[story.ch].end.banner;
  if (b) banner(b, () => { if (b.tab) state.weiboTab = b.tab; openApp(b.open || 'weibo'); });
}
// 聊完之后玩家还要做的事（发微博 / 看口袋房间），没有或做完了就是 null
const curTask = () => (story.done && !story.taskDone && D.story[story.ch].task) || null;
function jumpTo(i) {   // 直接跳到第 i 段：前面的对话用第一个选项补上
  story = newStory(); story.log = [];
  for (let c = 0; c < i; c++) {
    story.log.push(...D.story[c].incoming);
    D.story[c].script.forEach(st => { const o = st.options[0]; story.log.push({ from: 'me', text: o.text, at: o.at }, ...(o.reply || [])); });
    story.wbSeen = D.story[c].end.at;
    const tk = D.story[c].task;
    if (tk && tk.type === 'post') story.posted.push(tk.id);
    D.douyin.videos.forEach(x => { if (parseAt(x.date) <= parseAt(D.story[c].end.at) && !story.dySeen.includes(x.id)) story.dySeen.push(x.id); });
    D.pocket.rooms.forEach(r => { story.pkSeen[r.id] = D.story[c].end.at; });
  }
  enterChapter(i); save();
}
const newWeibo = () => D.weibo.feed.filter(p => isOut(p.date) && !p.byPlayer && parseAt(p.date) > parseAt(story.wbSeen)).length;

// 回到主屏幕时：这一段聊完、微博也看过了，就进入下一段
let advancing = false;
async function maybeAdvance() {
  if (story.lead === 'seen') return leadSoon(900);   // 看完就回主屏幕：微信马上来
  if (!story.done || busy || story.ended) return;
  const atHome = () => document.querySelector('.home') && !document.querySelector('.chapter');
  const last = story.ch >= D.story.length - 1;
  if (advancing || curTask() || (!last && newWeibo())) return;
  advancing = true;
  await sleep(900);
  advancing = false;
  if (!atHome() || !story.done || story.ended) return;
  if (last) { story.ended = true; save(); return showEnding(); }
  const c = D.story[story.ch + 1], d = parseAt(c.start), p2 = n => String(n).padStart(2, '0');
  const cover = el(`<div class="chapter"><b>${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}</b><span>${hm(d)}</span></div>`);
  document.querySelector('.phone').appendChild(cover);
  await sleep(900);
  enterChapter(story.ch + 1); save(); home();
  await sleep(1500);
  cover.classList.add('out');
  await sleep(500);
  cover.remove();
  storyBanner();
}
function storyBanner() {
  const f = story.lead && D.story[story.ch].first;
  if (f) return banner(f.banner, () => f.type === 'douyin' ? openApp('douyin', ['douyinVideo', { id: f.id }]) : openApp(f.type));
  if (!D.story[story.ch].script.length) return endBanner();
  const m = [...story.log].reverse().find(x => x.from === 'them');
  if (story.unread && m) banner({ app: '微信', title: storyChat().name, text: lastText(m) }, () => openApp('wechat', ['chat', { id: D.storyChat }]));
}
const storyChat = () => D.chats.find(c => c.id === D.storyChat);
function showEnding() {
  const e = D.ending || { title: '完', text: '' };
  const v = el(`<div class="chapter ending"><b>${esc(e.title)}</b>${e.text ? `<span>${esc(e.text)}</span>` : ''}<button data-a="stay">继续逛手机</button><button data-a="again">重新开始</button></div>`);
  v.onclick = ev => { const a = ev.target.dataset.a; if (a === 'stay') v.remove(); if (a === 'again') restart(); };
  document.querySelector('.phone').appendChild(v);
}
function restart() { clearSave(); location.reload(); }

/* ---------- 顶部通知 ---------- */
function banner({ app, title, text }, onTap) {
  document.querySelectorAll('.banner-n').forEach(b => b.remove());
  const b = el(`<button class="banner-n"><span class="n-head">${esc(app)}<i>现在</i></span><b>${esc(title)}</b><span>${esc(text)}</span></button>`);
  b.onclick = () => { b.remove(); onTap(); };
  document.querySelector('.phone').appendChild(b);
  setTimeout(() => b.remove(), 7000);
}

function setStatusColor(dark) { document.querySelector('.phone').style.setProperty('--sb', dark ? '#111' : '#fff'); }

/* ---------- 导航 ---------- */
const SCREENS = {};
function show(name, params = {}, opts = {}) {
  const node = SCREENS[name](params);
  node.classList.add('view');
  if (opts.anim) node.classList.add(opts.anim);
  onStoryMsg = node.onStoryMsg || null;
  screen.innerHTML = '';
  screen.appendChild(node);
  setStatusColor(node.dataset.dark === '1');
  if (name === 'home') maybeAdvance();
}
function go(name, params) { state.stack.push({ name, params }); show(name, params); }
function back() {
  if (state.stack.length > 1) state.stack.pop();
  const top = state.stack[state.stack.length - 1];
  show(top.name, top.params, { anim: 'goback' });
}
function openApp(name, next) {   // 从通知打开 App，返回键仍然能一层层退回主屏幕
  state.stack = [{ name: 'home', params: {} }, { name }];
  if (next) state.stack.push({ name: next[0], params: next[1] });
  const top = state.stack[state.stack.length - 1];
  show(top.name, top.params);
}
function home() { state.stack = [{ name: 'home', params: {} }]; show('home', {}, { anim: 'zoom' }); }
document.getElementById('homebar').onclick = () => { if (state.unlocked) home(); };

function appbar(title, sub) {
  const bar = el(`<div class="appbar"><button class="back">‹</button><h2>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</h2></div>`);
  bar.querySelector('.back').onclick = back;
  return bar;
}
function page(cls, title, sub) {
  const v = el(`<div class="${cls}" data-dark="1"></div>`);
  v.appendChild(appbar(title, sub));
  const body = el(`<div class="body"></div>`);
  v.appendChild(body);
  return { v, body };
}

/* ---------- 锁屏 ---------- */
SCREENS.lock = () => {
  const t = now();
  const lastMsg = [...story.log].reverse().find(m => m.from === 'them');
  const notifs = [];
  if (story.unread && lastMsg) notifs.push({ app: '微信', title: storyChat().name, text: lastText(lastMsg), time: '现在' });
  if (newWeibo()) notifs.push({ app: '微博', title: '微博', text: `有 ${newWeibo()} 条新微博`, time: '现在' });
  const dy = newDouyin()[0];
  if (dy) notifs.push({ app: '抖音', title: dy.author, text: '发布了新作品', time: '现在' });
  const pk = D.pocket.rooms.find(r => pkUnread(r));
  if (pk) notifs.push({ app: '口袋48', title: pk.name, text: '有新消息', time: '现在' });
  const v = el(`<div class="lock" style="background-image:url('${D.lock.wallpaper}')">
    <div class="big-time" data-clock>${t.h}:${t.m}</div>
    <div class="date">${t.d.getMonth() + 1}月${t.d.getDate()}日 星期${WEEK[t.d.getDay()]}</div>
    ${notifs.map(n => `<div class="notif"><div class="n-head"><span>${esc(n.app)}</span><span>${esc(n.time)}</span></div><b>${esc(n.title)}</b><span class="t">${esc(n.text)}</span></div>`).join('')}
    <div class="unlock-tip">点一下屏幕解锁</div></div>`);
  v.onclick = () => show('passcode', {}, { anim: 'zoom' });
  return v;
};

SCREENS.passcode = () => {
  const len = D.lock.passcode.length;
  const v = el(`<div class="pass" style="background:linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.6)),url('${D.lock.wallpaper}') center/cover">
    <div>输入密码</div><div class="dots">${'<i></i>'.repeat(len)}</div><div class="hint"></div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
    <button class="txt" data-k="cancel">取消</button><button data-k="0">0</button><button class="txt" data-k="del">删除</button></div></div>`);
  let input = '', wrong = 0;
  const dots = v.querySelector('.dots'), hint = v.querySelector('.hint');
  const paint = () => dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < input.length));
  v.querySelector('.keypad').onclick = e => {
    const k = e.target.dataset.k; if (!k) return;
    if (k === 'cancel') return show('lock', {}, { anim: 'goback' });
    if (k === 'del') { input = input.slice(0, -1); return paint(); }
    if (input.length >= len) return;
    input += k; paint();
    if (input.length === len) setTimeout(() => {
      if (input === D.lock.passcode) { state.unlocked = true; home(); }
      else {
        wrong++; input = ''; dots.classList.add('shake'); setTimeout(() => { dots.classList.remove('shake'); paint(); }, 400);
        hint.textContent = wrong >= 2 ? D.lock.hint : '密码错误';
      }
    }, 150);
  };
  return v;
};

/* ---------- 主屏幕 ---------- */
const APPS = [   // 前面有 // 的是还没用到、先收起来的 App
  { id: 'wechat', name: '微信', icon: '💬', bg: '#07c160' },
  { id: 'weibo', name: '微博', icon: '👁️', bg: 'linear-gradient(135deg,#ff8200,#e6162d)' },
  { id: 'pocket', name: '口袋48', icon: '<b>48</b>', bg: 'linear-gradient(135deg,#b58cff,#6a5cf0)' },
  { id: 'douyin', name: '抖音', icon: '<b class="dy">♪</b>', bg: '#0b0b10' },
  // { id: 'photos', name: '相册', icon: '🌸', bg: 'linear-gradient(135deg,#fff,#ffe1ee)' },
  // { id: 'notes', name: '备忘录', icon: '📝', bg: 'linear-gradient(#ffd54a 30%,#fff 30%)' },
  // { id: 'calendar', name: '日历', icon: '📅', bg: '#fff' },
  // { id: 'tickets', name: '票夹', icon: '🎫', bg: '#1c1c1e' },
  { id: 'settings', name: '设置', icon: '⚙️', bg: '#d8d8de' },
];
const DOCK = ['wechat', 'weibo', 'pocket', 'douyin'];   // 相册、备忘录恢复后可以换回 'photos', 'notes'
function unreadTotal() { return story.unread; }
function appIcon(a) {
  const n = a.id === 'wechat' ? unreadTotal() : a.id === 'weibo' ? newWeibo() || ((curTask() || {}).type === 'post' ? 1 : 0) : a.id === 'pocket' ? D.pocket.rooms.reduce((s, r) => s + pkUnread(r), 0) : a.id === 'douyin' ? newDouyin().length : 0;
  return `<button class="app" data-app="${a.id}"><span class="ic" style="background:${a.bg}">${a.icon}</span>${n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}<span>${a.name}</span></button>`;
}
SCREENS.home = () => {
  const t = now();
  const today = new Date(t.d.toDateString());
  const next = D.countdowns.find(c => parseAt(c.date) >= today);
  const left = next && Math.round((parseAt(next.date) - today) / 864e5);
  const v = el(`<div class="home" style="background-image:url('${D.homeWallpaper}')">
    <div class="apps">
      <div class="widget"><small>距离下一个行程</small>
        ${next ? `<div class="wd">${left ? left + ' 天' : '就是今天 🌹'}</div><small>${esc(next.title)} · ${next.date}</small>` : `<div class="wd">🌟 ${D.year}</div><small>这一年辛苦了</small>`}
      </div>
      ${APPS.map(appIcon).join('')}
    </div>
    <div class="dock">${DOCK.map(id => appIcon(APPS.find(a => a.id === id))).join('')}</div></div>`);
  v.querySelectorAll('[data-app]').forEach(b => b.onclick = () => go(b.dataset.app));
  return v;
};

/* ---------- 微信 ---------- */
function lastText(m) { return m.card ? (m.label || '[图片]') : m.img ? '[图片]' : m.text || ''; }
const chatLog = c => c.id === D.storyChat ? story.log : c.history.filter(m => isOut(m.at));
SCREENS.wechat = () => {
  const { v, body } = page('wx', `微信${unreadTotal() ? `(${unreadTotal()})` : ''}`);
  D.chats.forEach(c => {
    const log = chatLog(c), unread = c.id === D.storyChat ? story.unread : 0;
    const msgs = log.filter(m => !m.time);
    if (!msgs.length) return;
    const last = msgs[msgs.length - 1] || {};
    const lastAt = [...log].reverse().find(m => m.at);
    const timeTxt = lastAt ? fmtList(lastAt.at) : '';
    const row = el(`<button class="chat-row"><img ${picSrc(c.avatar)}><div class="mid"><b>${esc(c.name)}</b><p>${last.name ? esc(last.name) + '：' : ''}${esc(lastText(last).replace(/\n/g, ' '))}</p></div>
      <div class="rt">${esc(timeTxt)}${unread ? `<span class="badge dot">${unread}</span>` : ''}</div></button>`);
    row.onclick = () => go('chat', { id: c.id });
    body.appendChild(row);
  });
  return v;
};

function msgNode(m, chat) {
  if (m.time) return el(`<div class="sys">${esc(m.time)}</div>`);
  const me = m.from === 'me';
  const av = m.avatar || (me ? D.ownerAvatar : chat.memberAvatar || chat.avatar);
  const content = m.card ? `<img class="card" ${picSrc(m.card)}>` : m.img ? `<img class="pic" ${picSrc(m.img)}>` : `<div class="bubble">${esc(m.text)}</div>`;
  const node = el(`<div class="msg ${me ? 'me' : ''}"><img class="av" ${picSrc(av)}><div class="col">${!me && m.name ? `<span class="nm">${esc(m.name)}</span>` : ''}${content}</div></div>`);
  const pic = node.querySelector('.pic');
  if (pic) pic.onclick = () => openViewer([{ src: m.img, caption: '' }], 0);
  return node;
}

SCREENS.chat = ({ id }) => {
  const chat = D.chats.find(c => c.id === id);
  const isStory = id === D.storyChat;
  if (isStory && story.unread) { story.unread = 0; if (!busy) save(); }
  const { v, body } = page('wx', chat.name);
  const title = v.querySelector('h2');
  const convo = el(`<div class="convo"></div>`);
  body.appendChild(convo);
  let prevAt = null;   // 超过 5 分钟才插入时间分隔条
  const render = m => {
    if (m.at) {
      const t = parseAt(m.at);
      if (!prevAt || t - prevAt >= 5 * 60e3) convo.appendChild(el(`<div class="sys">${esc(fmtSep(m.at))}</div>`));
      prevAt = t;
    }
    convo.appendChild(msgNode(m, chat));
  };
  chatLog(chat).forEach(render);
  const composer = el(`<div class="composer"></div>`);
  v.appendChild(composer);
  const scrollEnd = () => { body.scrollTop = body.scrollHeight; };

  function renderComposer() {
    composer.innerHTML = '';
    const step = isStory && !story.done && !story.lead && D.story[story.ch].script[story.step];
    if (!step) { composer.appendChild(el(`<div class="ended">${isStory ? '— 暂时没有新消息 —' : '（没有可以发送的消息）'}</div>`)); return; }
    composer.appendChild(el(`<div class="label">${step.options.length > 1 ? '选一句话发送：' : '点击发送：'}</div>`));
    step.options.forEach(opt => {
      const row = el(`<div class="choice"><div class="fake-input">${esc(opt.text)}</div><button class="send">发送</button></div>`);
      row.querySelector('.send').disabled = busy;
      row.onclick = () => !busy && sendStory(opt);
      composer.appendChild(row);
    });
  }

  if (isStory) {
    let typing = null;
    v.onStoryMsg = {
      add(m) { render(m); scrollEnd(); },
      typing(on) {
        title.firstChild.textContent = on ? '对方正在输入…' : chat.name;
        if (typing) typing.remove();
        typing = on ? convo.appendChild(el(`<div class="typing">···</div>`)) : null;
        scrollEnd();
      },
      refresh() { renderComposer(); setTimeout(scrollEnd, 0); },
    };
  }
  renderComposer();
  setTimeout(scrollEnd, 0);
  return v;
};

// 玩家发送一句话 → 依序播放回复。中途离开聊天也会继续，回来接着看
async function sendStory(opt) {
  busy = true;
  const add = m => {
    story.log.push(m);
    if (m.at) setClock(m.at);
    if (onStoryMsg) onStoryMsg.add(m);
    else if (m.from === 'them') story.unread++;
  };
  const ui = (fn, ...a) => onStoryMsg && onStoryMsg[fn](...a);
  const replies = opt.reply || [];
  add({ from: 'me', text: opt.text, at: opt.at });
  story.step++;
  save(replies);
  ui('refresh');
  for (let i = 0; i < replies.length; i++) {
    const r = replies[i];
    await sleep(700);
    if (r.time) { await sleep(500); add(r); await sleep(1300); }
    else if (r.from === 'me') { await sleep(500); add(r); }
    else {
      ui('typing', true);
      await sleep(600 + Math.min((r.text || '').length * 60, 1600));
      ui('typing', false);
      add(r);
    }
    save(replies.slice(i + 1));
  }
  busy = false;
  if (story.step >= D.story[story.ch].script.length) { await sleep(900); finishChapter(); }
  ui('refresh');
  if (document.querySelector('.home')) home();   // 玩家已经回到主屏幕：更新红点
}

/* ---------- 微博 ---------- */
const W = D.weibo;
const fmtNum = n => n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万' : String(n);
function postAuthor(p) {
  if (W.users && W.users[p.author]) return W.users[p.author];
  return p.author === 'me' ? { name: W.profile.name, avatar: D.ownerAvatar, verified: false } : { name: p.name, avatar: p.avatar, verified: p.verified };
}
const linkAt = s => esc(s).replace(/@[\w\u4e00-\u9fa5-]+/g, '<span class="at">$&</span>');
function imgGrid(images, cls = '') {
  if (!images || !images.length) return '';
  const n = images.length === 1 ? 'one' : images.length === 2 || images.length === 4 ? 'two' : 'three';
  return `<div class="wb-imgs ${n} ${cls}">${images.slice(0, 9).map((src, i) => i === 8 && images.length > 9 ? `<span class="more" data-n="+${images.length - 9}"><img ${lazyPic(src)} data-i="8"></span>` : `<img ${lazyPic(src)} data-i="${i}">`).join('')}</div>`;
}
function bindImgs(node, images) {
  node.querySelectorAll('.wb-imgs img').forEach(img => img.onclick = e => {
    e.stopPropagation();
    const list = img.closest('.wb-repost') ? images.repost : images.own;
    openViewer(list.map(src => ({ src })), +img.dataset.i);
  });
}
const commentCount = p => p.commentCount != null ? p.commentCount : (p.comments || []).length;
function fmtWb(p) {   // 微博的发布时间
  const d = parseAt(p.date), n = dayDiff(d), p2 = x => String(x).padStart(2, '0');
  const clock = p.dateOnly ? '' : ` ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  if (n === 0) return '今天' + clock;
  if (n === 1) return '昨天' + clock;
  if (d.getFullYear() === now().d.getFullYear()) return `${d.getMonth() + 1}-${d.getDate()}${clock}`;
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
// 已经发布的微博，新的在前；[帖子, 原本的编号]
const feedNow = () => W.feed.map((p, i) => [p, i]).filter(([p]) => isOut(p.date) && (!p.byPlayer || story.posted.includes(p.byPlayer))).sort(([a], [b]) => parseAt(b.date) - parseAt(a.date));
function postNode(p, idx, detail, onProfile) {
  const a = postAuthor(p);
  const liked = !!state.liked[idx];
  const node = el(`<div class="wb-post">
    ${onProfile && p.pinned ? '<div class="wb-pin">置顶</div>' : ''}
    <div class="wb-head"><img ${lazyPic(a.avatar)}><div><b>${esc(a.name)}${a.verified ? ' <span class="v">V</span>' : ''}</b><small>${esc(fmtWb(p))}${p.from ? ' 来自 ' + esc(p.from) : ''}</small>${p.topic ? `<small class="topic">${esc(p.topic)}</small>` : ''}</div></div>
    <div class="wb-text">${linkAt(p.text)}</div>
    ${p.video ? `<div class="wb-video"><img ${lazyPic(p.images[0])}><i>▶</i><span>${esc(p.video)}</span></div>` : imgGrid(p.images)}
    ${p.repost ? `<div class="wb-repost"><div class="wb-text"><span class="at">@${esc(p.repost.name)}</span>：${esc(p.repost.text)}</div>${imgGrid(p.repost.images)}</div>` : ''}
    <div class="wb-acts"><span>↗ ${p.reposts ? fmtNum(p.reposts) : '转发'}</span><span>💬 ${commentCount(p) ? fmtNum(commentCount(p)) : '评论'}</span>
      <button class="like ${liked ? 'on' : ''}">${liked ? '❤️' : '🤍'} ${(p.likes || liked) ? fmtNum((p.likes || 0) + (liked ? 1 : 0)) : '赞'}</button></div></div>`);
  bindImgs(node, { own: p.images || [], repost: (p.repost && p.repost.images) || [] });
  node.querySelector('.like').onclick = e => {
    e.stopPropagation();
    state.liked[idx] = !state.liked[idx];
    if (!busy) save();
    node.replaceWith(postNode(p, idx, detail, onProfile));
  };
  if (!onProfile && W.users && W.users[p.author]) {
    const head = node.querySelector('.wb-head');
    head.classList.add('tap');
    head.onclick = e => { e.stopPropagation(); go('weiboUser', { id: p.author }); };
  }
  if (!detail) node.onclick = () => go('weiboPost', { i: idx });
  return node;
}
SCREENS.weibo = () => {
  story.wbSeen = story.clock;
  if (!busy) save();
  leadSeen('weibo');
  const { v, body } = page('weibo', '微博');
  const tabs = el(`<div class="wb-tabs"><button data-t="feed">关注</button><button data-t="me">我的</button></div>`);
  v.insertBefore(tabs, body);
  const paint = () => {
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === state.weiboTab));
    body.innerHTML = '';
    if (state.weiboTab === 'feed') {
      feedNow().forEach(([p, i]) => body.appendChild(postNode(p, i)));
    } else {
      const pr = W.profile;
      const mine = feedNow().filter(([p]) => p.author === 'me');
      body.appendChild(el(`<div class="wb-profile"><div class="banner" style="background-image:url('${pr.banner}')"></div>
        <img class="pav" ${picSrc(D.ownerAvatar)}><h3>${esc(pr.name)}</h3><p>${esc(pr.bio)}</p>
        <div class="stat"><span><b>${pr.following}</b> 关注</span><span><b>${pr.followers}</b> 粉丝</span><span><b>${mine.length}</b> 微博</span></div></div>`));
      mine.forEach(([p, i]) => body.appendChild(postNode(p, i)));
    }
    body.scrollTop = 0;
  };
  tabs.onclick = e => { if (e.target.dataset.t) { state.weiboTab = e.target.dataset.t; paint(); } };
  paint();
  const task = curTask();
  if (task && task.type === 'post') {   // 剧情：玩家发一条微博
    const p = W.feed.find(x => x.byPlayer === task.id);
    const box = el(`<div class="composer wb-composer"><div class="label">${p.topic ? `在 <b>${esc(p.topic)}</b> 发微博：` : '发微博：'}</div>
      <div class="choice"><div class="fake-input">${linkAt(p.text)}</div><button class="send">发布</button></div></div>`);
    box.querySelector('.choice').onclick = () => {
      story.posted.push(task.id); story.taskDone = true;
      setClock(p.date); story.wbSeen = story.clock; save();
      box.remove(); state.weiboTab = 'feed'; paint();
    };
    v.appendChild(box);
  }
  return v;
};
SCREENS.weiboUser = ({ id }) => {
  const u = W.users[id];
  const { v, body } = page('weibo', u.name);
  body.appendChild(el(`<div class="wb-profile wb-user"><div class="banner" style="background-image:url('${u.banner}')"></div>
    <img class="pav" ${picSrc(u.avatar)}><h3>${esc(u.name)}${u.verified ? ' <span class="v">V</span>' : ''}</h3><p>${esc(u.bio)}</p>
    <div class="stat"><span><b>${esc(u.following)}</b> 关注</span><span><b>${esc(u.followers)}</b> 粉丝</span><span><b>${esc(u.posts)}</b> 微博</span></div></div>`));
  const list = feedNow().filter(([p]) => p.author === id);
  [...list.filter(([p]) => p.pinned), ...list.filter(([p]) => !p.pinned)].forEach(([p, i]) => body.appendChild(postNode(p, i, false, true)));
  return v;
};
SCREENS.weiboPost = ({ i }) => {
  const p = W.feed[i];
  const { v, body } = page('weibo', '微博正文');
  body.appendChild(postNode(p, i, true));
  const cs = p.comments || [];
  body.appendChild(el(`<div class="wb-comments"><div class="ct">评论 ${fmtNum(commentCount(p))}</div>
    ${cs.length ? cs.map(c => `<div class="wb-c"><b>${esc(c.name)}</b><p>${esc(c.text)}</p></div>`).join('') : `<div class="empty">${commentCount(p) ? '评论暂时无法显示' : '还没有人评论'}</div>`}</div>`));
  return v;
};

/* ---------- 口袋48 ---------- */
const PK = D.pocket;
const pkLog = r => r.messages.filter(m => isOut(m.at));
const pkUnread = r => pkLog(r).filter(m => !story.pkSeen[r.id] || parseAt(m.at) > parseAt(story.pkSeen[r.id])).length;
function pkClock(d) {   // 口袋48 用「晚上 06:07」这种 12 小时写法
  const h = d.getHours(), p2 = n => String(n).padStart(2, '0');
  const part = h < 6 ? '凌晨' : h < 12 ? '上午' : h < 18 ? '下午' : '晚上';
  return `${part} ${p2(h % 12 || 12)}:${p2(d.getMinutes())}`;
}
function pkTime(m, short) {
  const d = parseAt(m.at), n = dayDiff(d);
  const day = n === 0 ? '今天' : n === 1 ? '昨天' : `${d.getMonth() + 1}月${d.getDate()}日`;
  if (m.dateOnly) return day;
  return n === 0 ? pkClock(d) : short ? day : `${day} ${pkClock(d)}`;
}
SCREENS.pocket = () => {
  const { v, body } = page('pocket', '房间');
  PK.rooms.forEach(r => {
    const log = pkLog(r), last = log[log.length - 1], n = pkUnread(r);
    const txt = last ? `${PK.members[last.from].name}：${last.img ? '[图片]' : last.text}` : '还没有消息';
    const row = el(`<button class="pk-row"><img ${picSrc(PK.members[r.id].avatar)}><div class="mid"><b>${esc(r.name)}</b><small>${esc(r.team)}</small><p>${esc(txt)}</p></div>
      <div class="rt"><span>${last ? esc(pkTime(last, true)) : ''}</span>${n ? `<i>${n > 99 ? '99+' : n}</i>` : ''}</div></button>`);
    row.onclick = () => go('pocketRoom', { id: r.id });
    body.appendChild(row);
  });
  return v;
};
SCREENS.pocketRoom = ({ id }) => {
  const r = PK.rooms.find(x => x.id === id), log = pkLog(r);
  story.pkSeen[id] = story.clock;
  const task = curTask();
  if (task && task.type === 'pocket' && task.room === id) story.taskDone = true;
  if (!busy) save();
  const { v, body } = page('pocket room', r.name, r.team);
  body.style.background = r.bg;
  if (!log.length) body.appendChild(el('<div class="pk-time"><span>还没有消息</span></div>'));
  let prev = null;
  log.forEach(m => {
    const t = parseAt(m.at), who = PK.members[m.from];
    if (!prev || t - prev >= 5 * 60e3) body.appendChild(el(`<div class="pk-time"><span>${esc(pkTime(m))}</span></div>`));
    prev = t;
    const content = m.img ? `<img class="pic" ${picSrc(m.img)}>`
      : m.quote ? `<div class="pk-quote">${esc(m.text)}<p><small>粉丝</small>${esc(m.quote)}</p></div>`
      : `<div class="pk-bubble ${who.bubble}">${esc(m.text)}</div>`;
    const node = el(`<div class="pk-msg"><img class="av" ${picSrc(who.avatar)}><div class="col"><span class="nm">${esc(who.name)}<i style="background:${who.tagColor}">${esc(who.tag)}</i></span>${content}</div></div>`);
    if (m.img) node.querySelector('.pic').onclick = () => openViewer([{ src: m.img }], 0);
    body.appendChild(node);
  });
  // 打开时停在最新消息；图片载入后高度会变，玩家还没滑动之前都重新对齐
  let touched = false;
  const toEnd = () => { if (!touched) body.scrollTop = body.scrollHeight; };
  ['wheel', 'touchstart', 'pointerdown'].forEach(ev => body.addEventListener(ev, () => { touched = true; }, { passive: true }));
  body.querySelectorAll('.pic').forEach(p => p.addEventListener('load', toEnd));
  setTimeout(toEnd, 0);
  return v;
};

/* ---------- 抖音（她收藏的视频）---------- */
const dyNow = () => D.douyin.videos.filter(x => isOut(x.date)).sort((a, b) => parseAt(b.date) - parseAt(a.date));
const newDouyin = () => dyNow().filter(x => !story.dySeen.includes(x.id));
SCREENS.douyin = () => {
  const list = dyNow();
  const { v, body } = page('douyin', '抖音');
  v.dataset.dark = '0';
  body.appendChild(el(`<div class="dy-tab"><span>收藏 ${list.length}</span></div>`));
  if (!list.length) { body.appendChild(el('<div class="empty">还没有收藏的视频</div>')); return v; }
  const grid = el('<div class="dy-grid"></div>');
  list.forEach(x => {
    const b = el(`<button><img ${lazyPic(x.cover)}>${story.dySeen.includes(x.id) ? '' : '<i>新</i>'}<span>▷ ${esc(x.length)}</span></button>`);
    b.onclick = () => go('douyinVideo', { id: x.id });
    grid.appendChild(b);
  });
  body.appendChild(grid);
  return v;
};
SCREENS.douyinVideo = ({ id }) => {
  const x = D.douyin.videos.find(o => o.id === id), d = parseAt(x.date), n = dayDiff(d);
  const when = n === 0 ? '今天 ' + hm(d) : n === 1 ? '昨天 ' + hm(d) : `${d.getMonth() + 1}月${d.getDate()}日`;
  const v = el(`<div class="douyin dy-play" data-dark="0">
    <button class="dy-back">‹</button>
    <div class="dy-stage"><button class="dy-cover"><img ${picSrc(x.cover)}><i>▶</i><span>点击播放</span>
      <div class="dy-info"><b>@${esc(x.author)}</b><small> · ${esc(when)}</small><p>${esc(x.text)}</p></div></button></div></div>`);
  v.querySelector('.dy-back').onclick = back;
  const stage = v.querySelector('.dy-stage');
  v.querySelector('.dy-cover').onclick = e => {
    e.currentTarget.classList.add('loading');
    // 抖音官方播放器的版面固定是 324×720，小一点就会出现滚动条：照原尺寸排版，再整个缩放到刚好
    const k = Math.min(stage.clientWidth / 324, stage.clientHeight / 720);
    const f = el(`<iframe src="https://open.douyin.com/player/video?vid=${encodeURIComponent(x.id)}&autoplay=1" referrerpolicy="unsafe-url" allow="autoplay; fullscreen" allowfullscreen></iframe>`);
    f.style.cssText = `width:324px;height:721px;left:${(stage.clientWidth - 324 * k) / 2}px;transform:scale(${k})`;
    f.onload = () => { const c = stage.querySelector('.dy-cover'); if (c) c.remove(); };
    stage.prepend(f);
    if (!story.dySeen.includes(x.id)) story.dySeen.push(x.id);
    if (!busy) save();
    leadSeen('douyin', x.id);
  };
  return v;
};

/* ---------- 相册 ---------- */
function openViewer(list, i) {
  const vw = el(`<div class="viewer"><div class="vtop"><span class="when"></span><button>✕</button></div>
    <div class="vimg"><img><div class="nav l"></div><div class="nav r"></div></div><div class="cap"></div></div>`);
  const paint = () => {
    const p = list[i];
    const img = vw.querySelector('img'), big = new Image();   // 先放小图，原图下载好再换上
    img.src = thumb(p.src);
    big.onload = () => { if (list[i] === p) img.src = p.src; };
    big.src = p.src;
    vw.querySelector('.when').textContent = list.length > 1 ? `${p.date ? p.date + '　' : ''}${i + 1} / ${list.length}` : (p.date || '');
    vw.querySelector('.cap').textContent = p.caption || '';
  };
  const prevDark = document.querySelector('.phone').style.getPropertyValue('--sb') === '#111';
  vw.querySelector('.vtop button').onclick = () => { vw.remove(); setStatusColor(prevDark); };
  vw.querySelector('.nav.l').onclick = () => { if (i > 0) { i--; paint(); } };
  vw.querySelector('.nav.r').onclick = () => { if (i < list.length - 1) { i++; paint(); } };
  paint();
  screen.appendChild(vw);
  setStatusColor(false);
}
SCREENS.photos = () => {
  const photos = D.photos.filter(p => isOut(p.date));
  const { v, body } = page('photos', '相册', `${photos.length} 张照片`);
  const chips = el(`<div class="chips">${D.albums.map(a => `<button class="${a === state.albumFilter ? 'on' : ''}">${esc(a)}</button>`).join('')}</div>`);
  v.insertBefore(chips, body);
  const grid = el(`<div class="grid"></div>`);
  body.appendChild(grid);
  const paint = () => {
    const list = photos.filter(p => state.albumFilter === '全部' || p.album === state.albumFilter);
    grid.innerHTML = '';
    list.forEach((p, i) => { const img = el(`<img ${lazyPic(p.src)}>`); img.onclick = () => openViewer(list, i); grid.appendChild(img); });
    chips.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === state.albumFilter));
  };
  chips.onclick = e => { if (e.target.tagName === 'BUTTON') { state.albumFilter = e.target.textContent; paint(); } };
  paint();
  return v;
};

/* ---------- 备忘录 ---------- */
SCREENS.notes = () => {
  const sorted = D.notes.map((n, i) => ({ ...n, i })).filter(n => isOut(n.date));
  const { v, body } = page('notes', '备忘录', `${sorted.length} 条备忘录`);
  if (!sorted.length) body.appendChild(el('<div class="empty">还没有备忘录</div>'));
  const pinned = sorted.filter(n => n.pinned), rest = sorted.filter(n => !n.pinned);
  const list = (title, arr) => {
    if (!arr.length) return;
    body.appendChild(el(`<div class="sec-title">${title}</div>`));
    const box = el(`<div class="note-list"></div>`);
    arr.forEach(n => {
      const row = el(`<button class="note-row"><b>${esc(n.title)}</b><p>${esc(n.date)}　${esc(n.body.split('\n')[0])}</p></button>`);
      row.onclick = () => go('note', { i: n.i });
      box.appendChild(row);
    });
    body.appendChild(box);
  };
  list('📌 已置顶', pinned);
  list(`${D.year} 追星记录`, rest);
  return v;
};
SCREENS.note = ({ i }) => {
  const n = D.notes[i];
  const { v, body } = page('notes', '');
  body.appendChild(el(`<div class="note-doc"><div class="nd">${esc(n.date)}</div><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p>
    ${(n.images || []).map(src => `<img src="${src}">`).join('')}</div>`));
  return v;
};

/* ---------- 日历 ---------- */
SCREENS.calendar = () => {
  const { v, body } = page('calendar', '日历');
  const horizon = now().d.getTime() + 60 * 864e5;   // 只看得到两个月内的行程，避免剧透
  const paint = () => {
    const m = state.calMonth, y = D.year;
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    const key = d => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const evs = D.events.filter(e => e.date.startsWith(key(1).slice(0, 7)) && parseAt(e.date) <= horizon);
    const t = now().d, isToday = d => t.getFullYear() === y && t.getMonth() === m && t.getDate() === d;
    let cells = WEEK.map(w => `<div class="wk">${w}</div>`).join('') + '<div></div>'.repeat(first);
    for (let d = 1; d <= days; d++) cells += `<div class="d ${evs.some(e => e.date === key(d)) ? 'ev' : ''} ${isToday(d) ? 'today' : ''}"><span>${d}</span></div>`;
    body.innerHTML = '';
    const head = el(`<div class="cal-head"><button data-d="-1">‹</button><b>${y}年 ${m + 1}月</b><button data-d="1">›</button></div>`);
    head.onclick = e => { const d = +e.target.dataset.d; if (d && m + d >= 0 && m + d <= 11) { state.calMonth += d; paint(); } };
    body.appendChild(head);
    body.appendChild(el(`<div class="cal-grid">${cells}</div>`));
    body.appendChild(el(`<div class="ev-list">${evs.length ? evs.map(e => `<div class="ev-item"><span class="em">${e.emoji || '⭐'}</span><div><b>${esc(e.title)}</b><small>${e.date}</small></div></div>`).join('') : '<div class="empty">这个月没有行程</div>'}</div>`));
  };
  paint();
  return v;
};

/* ---------- 票夹 ---------- */
SCREENS.tickets = () => {
  const { v, body } = page('tickets', '票夹');
  v.dataset.dark = '0';
  v.querySelector('.back').style.color = '#fff';
  const tickets = D.tickets.filter(tk => isOut(tk.date));
  if (!tickets.length) body.appendChild(el('<div class="empty">还没有票根</div>'));
  body.appendChild(el(`<div class="ticket-list">${tickets.map(tk => `
    <div class="ticket" style="background:linear-gradient(135deg,hsl(${tk.color},70%,55%),hsl(${(tk.color + 40) % 360},70%,40%))">
      <span class="stamp">已入场</span><h4>${esc(tk.title)}</h4>
      <div class="row"><div>时间<b>${esc(tk.date)}</b></div></div><div class="cut"></div>
      <div class="row"><div>地点<b>${esc(tk.place)}</b></div><div style="text-align:right">座位<b>${esc(tk.seat)}</b></div></div>
    </div>`).join('')}</div>`));
  return v;
};

/* ---------- 设置 ---------- */
SCREENS.settings = () => {
  const { v, body } = page('notes', '设置');
  body.appendChild(el(`<div class="sec-title">剧情进度（会自动保存）</div>`));
  const box = el(`<div class="note-list"></div>`);
  D.story.forEach((c, i) => {
    const row = el(`<button class="note-row"><b>${esc(c.title)}${i === story.ch ? ' · 目前' : ''}</b><p>${esc(c.start)}　从这一段开始玩</p></button>`);
    row.onclick = () => { if (busy) return; jumpTo(i); home(); storyBanner(); };
    box.appendChild(row);
  });
  body.appendChild(box);
  const again = el(`<div class="note-list"><button class="note-row danger"><b>重新开始</b></button></div>`);
  let sure = false;
  again.querySelector('button').onclick = e => { if (sure) return restart(); sure = true; e.currentTarget.querySelector('b').textContent = '再点一次，清除进度重来'; };
  body.appendChild(again);
  return v;
};

/* ---------- 开始：读取进度，进入锁屏 ---------- */
if (load()) { tick(); state.calMonth = now().d.getMonth(); } else { enterChapter(0); save(); }
state.stack = [{ name: 'lock' }];
show('lock');
