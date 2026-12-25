/* 追星人的手机 —— 界面逻辑（内容请改 data.js） */
const D = window.PHONE_DATA;
const screen = document.getElementById('screen');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = html => { const t = document.createElement('div'); t.innerHTML = html.trim(); return t.removeChild(t.firstElementChild); };   // 不用 <template>：iPhone 上里面的图片可能不会载入
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 图片 ----------
 * 画面上用小图（img/thumb/，由 make_thumbs.py 产生），点开看大图才用原图。
 * data-src 的图滑到附近才载入；载入失败、或 12 秒还没载完（网络卡住时不会报错）都会自动重试。 */
const thumb = src => /^img\/(?!thumb\/)/.test(src) ? src.replace(/^img\//, 'img/thumb/').replace(/\.(jpg|png|anim\.webp)$/, '.webp') : src;
const picSrc = src => `src="${thumb(src)}" data-full="${src}"`;        // 马上载入
const lazyPic = src => `data-src="${thumb(src)}" data-full="${src}"`;   // 滑到附近才载入
const showPic = img => { img.src = img.dataset.src; img.removeAttribute('data-src'); watchPic(img); };
const picWatcher = window.IntersectionObserver && new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { picWatcher.unobserve(e.target); if (e.target.dataset.src) showPic(e.target); }
}), { rootMargin: '400px' });
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => {
  if (n.querySelectorAll) [n, ...n.querySelectorAll('img[data-src]')].forEach(i => { if (i.matches('img[data-src]')) picWatcher ? picWatcher.observe(i) : showPic(i); });
  if (n.querySelectorAll) [n, ...n.querySelectorAll('img[data-full]')].forEach(i => { if (i.matches('img[data-full]') && !i.dataset.src) watchPic(i); });
}))).observe(document.querySelector('.phone'), { childList: true, subtree: true });
const picOk = i => i.complete && i.naturalWidth > 0;
const picTimer = new WeakMap();
function watchPic(i) {
  clearTimeout(picTimer.get(i));
  if (!picOk(i)) picTimer.set(i, setTimeout(() => { if (i.isConnected && !picOk(i)) retryPic(i, true); }, 12000));
}
function retryPic(i, stuck) {   // stuck：卡住而不是失败，只重试小图
  const n = +(i.dataset.retry || 0) + 1;
  if (n > 4) return;
  i.dataset.retry = n;
  clearTimeout(picTimer.get(i));
  picTimer.set(i, setTimeout(() => {
    i.src = `${stuck || n % 2 ? thumb(i.dataset.full) : i.dataset.full}?r=${Date.now()}`;
    watchPic(i);
  }, stuck ? 0 : n * 1000));
}
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.dataset.full) retryPic(e.target); }, true);
document.addEventListener('load', e => { if (e.target.tagName === 'IMG' && e.target.dataset.full) { clearTimeout(picTimer.get(e.target)); e.target.classList.add('ok'); } }, true);
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

/* ---------- 状态 ---------- */
const state = {
  unlocked: false,
  stack: [],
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
const SAVE_KEY = 'fan-phone-story-v5';
const newStory = () => ({ ch: 0, step: 0, done: false, clock: D.story[0].start, log: [], unread: 0, wbSeen: D.story[0].start, pkSeen: {}, qqSeen: {}, posted: [], taskDone: false, ended: false, lead: null, dySeen: [], commented: [], th: 0, rest: [] });
let story = newStory();
let busy = false;       // 对方正在回复
let onStoryMsg = null;  // 聊天画面开着时，新消息交给它显示

function save(pending = []) {   // pending：还没播完的回复，先一起存，刷新网页也不会漏
  const s = { ...story, log: story.log.concat(pending), liked: state.liked };
  if (pending.length) {
    const last = [...pending].reverse().find(m => m.at);
    if (last && parseAt(last.at) > parseAt(s.clock)) s.clock = last.at;
    if (allTalked()) { s.done = true; s.clock = D.story[s.ch].end.at; }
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
    if (story.ended && story.ch < D.story.length - 1) story.ended = false;   // 玩到结尾之后又加了新剧情：接着玩
    if (!story.done && !story.lead && allTalked()) { story.done = true; story.clock = c.end.at; }
    return true;
  } catch (e) { return false; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 同上 */ } }

function setClock(at) { story.clock = at; tick(); }
// 这一段在跟谁聊（story 里写 chat，不写就是 D.storyChat）；别人的消息存进 log 时要记下是哪个聊天
const chatIdOf = c => c.chat || D.storyChat;
/* 一段里可以同时跟好几个人聊（threads）；一般的段落就是只有自己这一个。
 * story.th = 现在聊的是第几个，进度在 story.step / story.unread；其他人的进度先放在 story.rest */
const threadsOf = c => c.threads || [c];
const curThread = () => threadsOf(D.story[story.ch])[story.th];
const talks = c => threadsOf(c).some(t => t.script.length);
const allTalked = () => threadsOf(D.story[story.ch]).every((t, i) => (i === story.th ? story.step : story.rest[i].step) >= t.script.length);
const themCount = t => t.incoming.filter(m => m.from === 'them').length;
const unreadChats = () => threadsOf(D.story[story.ch]).map((t, i) => ({ id: chatIdOf(t), n: i === story.th ? story.unread : story.rest[i].unread })).filter(x => x.n);
function useThread(i) {
  story.rest[story.th] = { step: story.step, unread: story.unread };
  Object.assign(story, story.rest[i], { th: i });
}
const tagged = (c, list) => c.chat ? list.map(m => ({ ...m, chat: c.chat })) : list;
const logOf = id => story.log.filter(m => (m.chat || D.storyChat) === id);
const lastThem = (id = storyChat().id) => logOf(id).filter(m => m.from === 'them').pop();
function enterChapter(i) {   // 时间跳到第 i 段，收到对方消息
  const c = D.story[i], list = threadsOf(c);
  Object.assign(story, { ch: i, step: 0, done: !talks(c), taskDone: false, th: 0, rest: list.map(t => ({ step: 0, unread: themCount(t) })) });
  setClock(c.start);
  if (c.task && c.task.type === 'clip' && !story.dySeen.includes(c.task.id)) story.dySeen.push(c.task.id);
  clearTimeout(leadTimer);
  story.lead = c.first ? 'todo' : null;
  state.calMonth = now().d.getMonth();
  state.weiboTab = 'feed';
  if (story.lead) { story.done = false; story.unread = 0; return; }   // 先看内容，微信之后才来
  list.forEach(t => story.log.push(...tagged(t, t.incoming)));
  if (story.done) setClock(c.end.at);   // 没有微信对话的一段
  story.unread = c.unread != null ? c.unread : themCount(list[0]);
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
  const c = D.story[story.ch];
  tagged(c, c.incoming).forEach(m => {
    story.log.push(m);
    if (m.at) setClock(m.at);
    if (onStoryMsg) onStoryMsg.add(m);
    else if (m.from === 'them') story.unread++;
  });
  if (!c.script.length && !c.incoming.length) { finishChapter(); refreshHome(); return; }   // 没有微信：直接跳出 end 的通知
  if (!c.script.length) { story.done = true; setClock(c.end.at); }   // 只看不回：看过就算完
  save();
  if (onStoryMsg) return onStoryMsg.refresh();
  refreshHome();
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
  if (b) banner(b, () => {
    if (b.tab) state.weiboTab = b.tab;
    openApp(b.open || 'weibo', bannerTo(b));
  });
}
// 点通知时直接进到哪一页：comment = 可以留言的那篇微博，group = QQ 群
const bannerTo = b => b.comment ? ['weiboPost', { i: W.feed.findIndex(p => p.myComment && p.myComment.id === b.comment) }] : b.group ? ['qqChat', { id: b.group }] : null;
// 聊完之后玩家还要做的事（发微博 / 看口袋房间 / 看抖音），没有或做完了就是 null
const curTask = () => (story.done && !story.taskDone && D.story[story.ch].task) || null;
function jumpTo(i) {   // 直接跳到第 i 段：前面的对话用第一个选项补上
  story = newStory(); story.log = [];
  for (let c = 0; c < i; c++) {
    threadsOf(D.story[c]).forEach(t => { story.log.push(...tagged(t, t.incoming)); t.script.forEach(st => { const o = st.options[0]; story.log.push(...tagged(t, [{ from: 'me', text: o.text, at: o.at }, ...(o.reply || [])])); }); });
    story.wbSeen = D.story[c].end.at;
    const tk = D.story[c].task;
    if (tk && tk.type === 'post') story.posted.push(tk.id);
    D.douyin.videos.forEach(x => { if (parseAt(x.date) <= parseAt(D.story[c].end.at) && !story.dySeen.includes(x.id)) story.dySeen.push(x.id); });
    D.pocket.rooms.forEach(r => { story.pkSeen[r.id] = D.story[c].end.at; });
    D.qq.groups.forEach(g => { story.qqSeen[g.id] = D.story[c].end.at; });
  }
  enterChapter(i); save();
}
const newWeibo = (from = '2000-01-01') => D.weibo.feed.filter(p => isOut(p.date) && p.author !== 'me' && parseAt(p.date) > parseAt(story.wbSeen) && parseAt(p.date) >= parseAt(from)).length;

// 回到主屏幕时：这一段聊完、微博也看过了，就进入下一段
let advancing = false;
async function maybeAdvance() {
  if ((curTask() || {}).type === 'clip' && !document.querySelector('.chapter')) return playClip();
  if (story.lead === 'seen') return leadSoon(900);   // 看完就回主屏幕：微信马上来
  if (!story.done || busy || story.ended) return;
  if (story.unread && !talks(D.story[story.ch])) return;   // 只看不回的微信还没看
  const atHome = () => document.querySelector('.home') && !document.querySelector('.chapter');
  const last = story.ch >= D.story.length - 1;
  if (advancing || curTask() || (!last && newWeibo(D.story[story.ch].start))) return;   // 这一段开始之前的旧微博没看也没关系
  advancing = true;
  let next = story.ch + 1;
  while (!last && D.story[next].replayOnly && next < D.story.length - 1) next++;   // 只给「设置」重玩用的段落：平常跳过
  const nextTask = !last && D.story[next].task;
  if (nextTask && nextTask.type === 'clip') prepClip(nextTask.src);
  await sleep(900);
  advancing = false;
  if (!atHome() || !story.done || story.ended) return;
  if (last) { story.ended = true; save(); return showEnding(); }
  const c = D.story[next], d = parseAt(c.start), p2 = n => String(n).padStart(2, '0');
  // soft：同一天往后跳，不显示日期，只是慢慢黑屏再亮起来
  const cover = c.soft ? el('<div class="chapter soft"></div>') : el(`<div class="chapter"><b>${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}</b><span>${hm(d)}</span></div>`);
  document.querySelector('.phone').appendChild(cover);
  await sleep(c.soft ? 1500 : 900);
  D.story.slice(story.ch + 1, next).forEach(x => story.log.push(...tagged(x, x.incoming)));   // 跳过的段落：聊天照样放进记录
  enterChapter(next); save(); home();
  await sleep(c.soft ? 500 : 1500);
  if ((curTask() || {}).type === 'clip') playClip();
  cover.classList.add('out');
  await sleep(c.soft ? 1400 : 500);
  cover.remove();
  storyBanner();
}
function storyBanner() {
  if ((curTask() || {}).type === 'clip') return playClip();
  const f = story.lead && D.story[story.ch].first;
  if (f) return banner(f.banner, () => f.type === 'douyin' ? openApp('douyin', ['douyinVideo', { id: f.id }]) : openApp(f.type, bannerTo(f.banner)));
  if (!talks(D.story[story.ch]) && !story.unread) return endBanner();
  const list = unreadChats();
  if (list.length > 1) return banner({ app: '微信', title: list.map(x => D.chats.find(c => c.id === x.id).name).join('、'), text: `${unreadTotal()} 条新消息` }, () => openApp('wechat'));   // 好几个人同时传来
  if (list.length) banner({ app: '微信', title: D.chats.find(c => c.id === list[0].id).name, text: lastText(lastThem(list[0].id)) }, () => openApp('wechat', ['chat', { id: list[0].id }]));
}

/* 剧情影片：占满整个手机直接播放（task.type 是 clip）
 * 手机浏览器只准「玩家点击的当下」播放有声影片，所以在点击回主屏幕时先准备好，日期画面之后才接着播 */
let clip = null;
function prepClip(src) {
  if (clip && clip.dataset.src === src) return;
  clip = document.createElement('video');
  ['playsinline', 'webkit-playsinline', 'x5-playsinline'].forEach(a => clip.setAttribute(a, ''));
  clip.dataset.src = src; clip.preload = 'auto'; clip.src = src;
  clip.play().catch(() => {}); clip.pause();
}
function playClip() {
  if (document.querySelector('.clip')) return;
  prepClip(curTask().src);
  const video = clip;
  const box = el('<div class="clip"><span class="clip-tip">载入中…</span><button class="clip-go" hidden>▶<small>点一下播放</small></button><button class="clip-skip">跳过</button></div>');
  const tip = box.querySelector('.clip-tip'), btn = box.querySelector('.clip-go');
  const start = () => { btn.hidden = true; video.play().catch(e => { if (e.name === 'NotAllowedError') { tip.hidden = true; btn.hidden = false; } }); };
  const close = () => {
    if (!box.isConnected) return;
    video.pause(); box.remove(); clip = null;
    story.taskDone = true; save(); home();
  };
  video.onplaying = () => { tip.hidden = true; btn.hidden = true; };
  video.onwaiting = () => { tip.hidden = false; };
  video.onerror = () => { tip.hidden = false; tip.textContent = '影片载入失败'; };
  video.onended = close;
  btn.onclick = start;
  box.querySelector('.clip-skip').onclick = close;
  box.prepend(video);
  document.querySelector('.phone').appendChild(box);
  if (video.error) video.onerror();
  start();
}
const storyChat = () => D.chats.find(c => c.id === chatIdOf(curThread()));   // 现在这一段的聊天对象
async function showEnding() {
  const e = D.ending, phone = document.querySelector('.phone');
  const lines = D.notes.find(n => n.title === e.list).versions.filter(x => isOut(x.at)).pop().body.split('\n').filter(l => !e.skip.includes(l.slice(1).trim()));
  const v = el(`<div class="chapter ending"><div class="end-list"><b>${esc(e.list)}</b>${lines.map(l => `<p><i>□</i><span>${esc(l.slice(1).trim())}</span></p>`).join('')}<p class="wish"><i>□</i><span></span></p></div></div>`);
  phone.appendChild(v);
  let hurry = false;   // 点一下可以跳过动画
  v.onclick = () => { hurry = true; };
  const pause = async ms => { for (let t = 0; t < ms && !hurry; t += 50) await sleep(50); };
  await pause(1200);
  for (const [i, p] of [...v.querySelectorAll('p:not(.wish)')].entries()) {
    p.classList.add('in');
    await pause(350);
    if (lines[i][0] === '☑') { p.querySelector('i').textContent = '☑'; p.classList.add('ok'); } else { await pause(1000); p.classList.add('cut'); await pause(900); }
    await pause(350);
  }
  const wish = v.querySelector('.wish');
  wish.classList.add('in');
  await pause(500);
  for (const ch of e.wish) { wish.querySelector('span').textContent += ch; await pause(170); }
  await pause(2600);
  if (!v.isConnected) return;
  v.classList.add('swap');
  await sleep(500);
  v.onclick = ev => {
    const a = ev.target.dataset.a;
    if (a === 'stay') v.remove();
    if (a === 'again') restart();
    if (a === 'share') shareGame(ev.target);
  };
  v.innerHTML = `<div class="end-card"><img src="${e.cover}"><div class="end-in"><button data-a="stay">继续逛手机</button><button data-a="share">分享给朋友</button><button data-a="again">重新开始</button></div></div>`;
  v.classList.remove('swap');
}
// 分享：复制游戏网址。有些手机浏览器不准网页复制，就把网址显示出来让玩家自己长按
async function shareGame(btn) {
  const url = location.origin + location.pathname.replace(/index\.html$/, '');
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (err) {
    const t = el('<textarea readonly style="position:fixed;top:0;left:0;opacity:0;font-size:16px"></textarea>');
    t.value = url; document.body.appendChild(t); t.select(); t.setSelectionRange(0, url.length);
    try { ok = document.execCommand('copy'); } catch (e2) { /* 下面会显示网址 */ }
    t.remove();
  }
  if (ok) { btn.textContent = '网址已复制 ✓'; setTimeout(() => { btn.textContent = '分享给朋友'; }, 2000); return; }
  if (!btn.parentNode.querySelector('.end-url')) btn.after(el(`<div class="end-url">长按复制网址<b>${esc(url)}</b></div>`));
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

// 锁屏、主屏幕的桌布：挑日期已经到了的最后一组
const wall = k => [...D.wallpapers].reverse().find((w, i, a) => isOut(w.from) || i === a.length - 1)[k];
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
// 停在主屏幕时更新红点：只换图标，不重画整个画面（重画会闪一下）
function refreshHome() {
  const h = document.querySelector('.home');
  if (!h) return false;
  const fresh = SCREENS.home();
  ['.apps', '.dock'].forEach(c => h.querySelector(c).replaceWith(fresh.querySelector(c)));
  return true;
}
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
  const notifs = [];
  unreadChats().forEach(x => { const m = lastThem(x.id); if (m) notifs.push({ app: '微信', title: D.chats.find(c => c.id === x.id).name, text: lastText(m), time: '现在' }); });
  if (newWeibo()) notifs.push({ app: '微博', title: '微博', text: `有 ${newWeibo()} 条新微博`, time: '现在' });
  const dy = newDouyin()[0];
  if (dy) notifs.push({ app: '抖音', title: dy.author, text: '发布了新作品', time: '现在' });
  const qq = D.qq.groups.find(qqNew);
  if (qq) notifs.push({ app: 'QQ', title: qq.name, text: `${qq.unread} 条新消息`, time: '现在' });
  const pk = D.pocket.rooms.find(r => pkUnread(r));
  if (pk) notifs.push({ app: '口袋48', title: pk.name, text: '有新消息', time: '现在' });
  const v = el(`<div class="lock" style="background-image:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.05) 45%,rgba(0,0,0,.35)),url('${wall('lock')}')">
    <div class="big-time" data-clock>${t.h}:${t.m}</div>
    <div class="date">${t.d.getMonth() + 1}月${t.d.getDate()}日 星期${WEEK[t.d.getDay()]}</div>
    ${notifs.map(n => `<div class="notif"><div class="n-head"><span>${esc(n.app)}</span><span>${esc(n.time)}</span></div><b>${esc(n.title)}</b><span class="t">${esc(n.text)}</span></div>`).join('')}
    <div class="unlock-tip">点一下屏幕解锁</div></div>`);
  v.onclick = () => show('passcode', {}, { anim: 'zoom' });
  return v;
};

SCREENS.passcode = () => {
  const len = D.lock.passcode.length;
  const v = el(`<div class="pass" style="background:linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.6)),url('${wall('lock')}') center/cover">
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
  { id: 'qq', name: 'QQ', icon: '🐧', bg: 'linear-gradient(135deg,#4cc3ff,#1677ff)' },
  { id: 'photos', name: '相册', icon: '🌸', bg: 'linear-gradient(135deg,#fff,#ffe1ee)' },
  { id: 'notes', name: '备忘录', icon: '📝', bg: 'linear-gradient(#ffd54a 30%,#fff 30%)' },
  // { id: 'calendar', name: '日历', icon: '📅', bg: '#fff' },
  { id: 'tickets', name: '票夹', icon: '🎫', bg: '#1c1c1e' },
  { id: 'settings', name: '设置', icon: '⚙️', bg: '#d8d8de' },
];
const DOCK = ['photos', 'notes', 'tickets', 'settings'];   // 放在底部那一列的 App，上面就不再重复
function unreadTotal() { return unreadChats().reduce((s, x) => s + x.n, 0); }
function appIcon(a) {
  const n = a.id === 'wechat' ? unreadTotal() : a.id === 'weibo' ? newWeibo() || ((curTask() || {}).type === 'post' ? 1 : 0) : a.id === 'pocket' ? D.pocket.rooms.reduce((s, r) => s + pkUnread(r), 0) : a.id === 'douyin' ? newDouyin().length : a.id === 'qq' && D.qq.groups.some(qqNew) ? 100 : 0;
  return `<button class="app" data-app="${a.id}"><span class="ic" style="background:${a.bg}">${a.icon}</span>${n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}<span>${a.name}</span></button>`;
}
SCREENS.home = () => {
  const t = now();
  const today = new Date(t.d.toDateString());
  const next = D.countdowns.find(c => parseAt(c.date) >= today && (!c.from || isOut(c.from)));
  const left = next && Math.round((parseAt(next.date) - today) / 864e5);
  const v = el(`<div class="home" style="background-image:linear-gradient(rgba(0,0,0,.12),transparent 30%,rgba(0,0,0,.38) 60%),url('${wall('home')}')">
    <div class="apps">
      <div class="widget"><small>距离下一个行程</small>
        ${next ? `<div class="wd">${left ? left + ' 天' : '就是今天 🌹'}</div><small>${esc(next.title)} · ${next.date}</small>` : `<div class="wd">🌟 ${D.year}</div><small>这一年辛苦了</small>`}
      </div>
      ${APPS.filter(a => !DOCK.includes(a.id)).map(appIcon).join('')}
    </div>
    <div class="dock">${DOCK.map(id => appIcon(APPS.find(a => a.id === id))).join('')}</div></div>`);
  v.querySelectorAll('[data-app]').forEach(b => b.onclick = () => { document.querySelectorAll('.banner-n').forEach(x => x.remove()); go(b.dataset.app); });
  return v;
};

/* ---------- 微信 ---------- */
function lastText(m) { return m.card ? (m.label || '[图片]') : m.img ? '[图片]' : m.text || ''; }
const chatLog = c => [...c.history.filter(m => isOut(m.at)), ...logOf(c.id)];
SCREENS.wechat = () => {
  const { v, body } = page('wx', `微信${unreadTotal() ? `(${unreadTotal()})` : ''}`);
  D.chats.forEach(c => {
    const log = chatLog(c), unread = (unreadChats().find(x => x.id === c.id) || { n: 0 }).n;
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
  if (pic) pic.onclick = () => {
    if (picOk(pic)) return openViewer([{ src: m.img, caption: '' }], 0);
    pic.dataset.retry = 0; retryPic(pic, true);   // 还没载出来：点一下重新载入
  };
  return node;
}

SCREENS.chat = ({ id }) => {
  const chat = D.chats.find(c => c.id === id);
  const ti = threadsOf(D.story[story.ch]).findIndex(t => chatIdOf(t) === id);
  if (ti >= 0 && ti !== story.th && !busy) useThread(ti);   // 同一段还有别人：换成跟这个人聊
  const isStory = id === storyChat().id, soon = ti >= 0 && !isStory;   // soon：另一个人还在回复，等他说完
  let waiting = isStory && story.unread > 0;   // 刚打开、有新消息：先让玩家看到消息，选项晚一点才出现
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
  let stick = true;   // 图片载入后会变高：玩家还没自己滑动时，继续停在最底
  const scrollEnd = () => { stick = true; body.scrollTop = body.scrollHeight; };
  ['touchstart', 'wheel', 'mousedown'].forEach(e => body.addEventListener(e, () => { stick = false; }, { passive: true }));
  convo.addEventListener('load', () => { if (stick) scrollEnd(); }, true);

  function renderComposer() {
    composer.innerHTML = '';
    if (soon || (isStory && (busy || waiting))) { composer.appendChild(el('<div class="choice idle"><div class="fake-input">&nbsp;</div></div>')); return; }   // 对方的消息还没到齐：不显示选项
    const step = isStory && !story.done && !story.lead && curThread().script[story.step];
    if (!step) { composer.appendChild(el(`<div class="ended">${D.story.some(c => threadsOf(c).some(t => chatIdOf(t) === id)) ? '— 暂时没有新消息 —' : '（没有可以发送的消息）'}</div>`)); return; }
    composer.appendChild(el(`<div class="label">${step.options.length > 1 ? '选一句话发送：' : '点击发送：'}</div>`));
    step.options.forEach(opt => {
      const row = el(`<div class="choice"><div class="fake-input">${esc(opt.text)}</div><button class="send">发送</button></div>`);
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
  if (waiting) setTimeout(() => { waiting = false; renderComposer(); scrollEnd(); }, 1200);
  setTimeout(scrollEnd, 0);
  return v;
};

// 玩家发送一句话 → 依序播放回复。中途离开聊天也会继续，回来接着看
async function sendStory(opt) {
  busy = true;
  const c = curThread();
  const add = m => {
    story.log.push(m);
    if (m.at && parseAt(m.at) > parseAt(story.clock)) setClock(m.at);
    if (onStoryMsg) onStoryMsg.add(m);
    else if (m.from === 'them') story.unread++;
  };
  const ui = (fn, ...a) => onStoryMsg && onStoryMsg[fn](...a);
  const [mine, ...replies] = tagged(c, [{ from: 'me', text: opt.text, at: opt.at }, ...(opt.reply || [])]);
  add(mine);
  story.step++;
  save(replies);
  ui('refresh');
  for (let i = 0; i < replies.length; i++) {
    const r = replies[i];
    const jump = r.at && parseAt(r.at) - parseAt(story.clock) >= 5 * 60e3;   // 过了一段时间才聊的：停久一点，手机时间先走过去
    await sleep(jump ? 2200 : 700);
    if (jump) setClock(r.at);
    if (r.time) { await sleep(500); add(r); await sleep(1300); }
    else if (r.from === 'me') { await sleep(Math.min(900 + (r.text || '').length * 80, 2400)); add(r); }
    else {
      ui('typing', true);
      await sleep(600 + Math.min((r.text || '').length * 60, 1600));
      ui('typing', false);
      add(r);
    }
    save(replies.slice(i + 1));
  }
  busy = false;
  if (allTalked()) { await sleep(900); finishChapter(); }
  ui('refresh');
  const top = state.stack[state.stack.length - 1];
  if (top.name === 'chat' && top.params.id !== storyChat().id && threadsOf(D.story[story.ch]).some(t => chatIdOf(t) === top.params.id)) show('chat', top.params);   // 等着的另一个人：现在可以聊了
  if (refreshHome()) maybeAdvance();   // 玩家已经回到主屏幕
}

/* ---------- 微博 ---------- */
const W = D.weibo;
const fmtNum = n => n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万' : String(n);
function postAuthor(p) {
  if (W.users && W.users[p.author]) return W.users[p.author];
  return p.author === 'me' ? { name: W.profile.name, avatar: W.profile.avatar, verified: false } : { name: p.name, avatar: p.avatar, verified: p.verified };
}
const linkAt = s => esc(s).replace(/@[\w\u4e00-\u9fa5-]+/g, '<span class="at">$&</span>');
function imgGrid(images, cls = '', clips = {}) {
  if (!images || !images.length) return '';
  const n = images.length === 1 ? 'one' : images.length === 2 || images.length === 4 ? 'two' : 'three';
  return `<div class="wb-imgs ${n} ${cls}">${images.slice(0, 9).map((src, i) => i === 8 && images.length > 9 ? `<span class="more" data-n="+${images.length - 9}"><img ${lazyPic(src)} data-i="8"></span>` : clips[i] ? `<span class="vid" data-len="${clips[i]}"><img ${lazyPic(src)} data-i="${i}"></span>` : `<img ${lazyPic(src)} data-i="${i}">`).join('')}</div>`;
}
function bindImgs(node, images) {
  node.querySelectorAll('.wb-imgs img').forEach(img => img.onclick = e => {
    e.stopPropagation();
    const list = img.closest('.wb-repost') ? images.repost : images.own;
    openViewer(list.map(src => ({ src })), +img.dataset.i);
  });
}
const myComment = p => p.myComment && story.commented.includes(p.myComment.id);   // 玩家留言了吗
const commentCount = p => (p.commentCount != null ? p.commentCount : (p.comments || []).length) + (myComment(p) ? 1 : 0);
const videoBox = p => `<div class="wb-video"><img ${lazyPic(p.images[0])}><i>▶</i><span>${esc(p.video)}</span></div>`;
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
    ${p.video ? videoBox(p) : imgGrid(p.images, '', p.clips)}
    ${p.repost ? `<div class="wb-repost"><div class="wb-text"><span class="at">@${esc(p.repost.name)}</span>：${linkAt(p.repost.text)}</div>${p.repost.video ? videoBox(p.repost) : imgGrid(p.repost.images)}</div>` : ''}
    ${!detail && p.myComment && !myComment(p) ? '<div class="wb-say">写评论…</div>' : ''}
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
        <img class="pav" ${picSrc(pr.avatar)}><h3>${esc(pr.name)}</h3><p>${esc(pr.bio)}</p>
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
  body.appendChild(el(`<div class="wb-profile wb-user"><div class="banner" style="background-image:url('${u.banner}');background-position:${u.bannerPos || 'center 30%'}"></div>
    <img class="pav" ${picSrc(u.avatar)}><h3>${esc(u.name)}${u.verified ? ' <span class="v">V</span>' : ''}</h3><p>${esc(u.bio)}</p>
    <div class="stat"><span><b>${esc(u.following)}</b> 关注</span><span><b>${esc(u.followers)}</b> 粉丝</span><span><b>${esc(u.posts)}</b> 微博</span></div></div>`));
  const list = feedNow().filter(([p]) => p.author === id);
  [...list.filter(([p]) => p.pinned), ...list.filter(([p]) => !p.pinned)].forEach(([p, i]) => body.appendChild(postNode(p, i, false, true)));
  return v;
};
SCREENS.weiboPost = ({ i }) => {
  const p = W.feed[i];
  if (parseAt(p.date) > parseAt(story.wbSeen)) { story.wbSeen = story.clock; if (!busy) save(); }   // 从通知直接点进来也算看过微博
  if (parseAt(p.date) >= parseAt(D.story[story.ch].start)) leadSeen('weibo');
  const { v, body } = page('weibo', '微博正文');
  body.appendChild(postNode(p, i, true));
  const cs = [...(myComment(p) ? [{ name: W.profile.name, text: p.myComment.text }] : []), ...(p.comments || [])];
  if (p.myComment && !myComment(p)) {   // 可以留言的微博（不留也能继续）
    const box = el(`<div class="composer wb-composer"><div class="label">写评论：</div>
      <div class="choice"><div class="fake-input">${esc(p.myComment.text)}</div><button class="send">发送</button></div></div>`);
    box.querySelector('.choice').onclick = () => { story.commented.push(p.myComment.id); if (!busy) save(); show('weiboPost', { i }); };
    v.appendChild(box);
  }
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
    const txt = last ? `${PK.members[last.from].name}：${last.live ? '[直播]' : last.img ? '[图片]' : last.text}` : '还没有消息';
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
  if (task && task.type === 'pocket' && (task.all ? !PK.rooms.some(pkUnread) : !task.room || task.room === id)) story.taskDone = true;
  if (!busy) save();
  leadSeen('pocket', id);
  const { v, body } = page('pocket room', r.name, r.team);
  body.style.background = r.bg;
  if (!log.length) body.appendChild(el('<div class="pk-time"><span>还没有消息</span></div>'));
  let prev = null;
  log.forEach(m => {
    const t = parseAt(m.at), who = PK.members[m.from];
    if (!prev || t - prev >= 5 * 60e3) body.appendChild(el(`<div class="pk-time"><span>${esc(pkTime(m))}</span></div>`));
    prev = t;
    const pic = m.live || m.img;
    const content = pic ? `<img class="pic ${m.live ? 'live' : ''}" ${picSrc(pic)}>`
      : m.quote ? `<div class="pk-quote">${esc(m.text)}<p><small>粉丝</small>${esc(m.quote)}</p></div>`
      : `<div class="pk-bubble ${who.bubble}">${esc(m.text)}</div>`;
    const node = el(`<div class="pk-msg"><img class="av" ${picSrc(who.avatar)}><div class="col"><span class="nm">${esc(who.name)}<i style="background:${who.tagColor}">${esc(who.tag)}</i></span>${content}</div></div>`);
    if (pic) node.querySelector('.pic').onclick = () => openViewer([{ src: pic }], 0);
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

/* ---------- QQ 群（只能看，不能发）---------- */
const qqLog = g => g.messages.filter(m => isOut(m.at));
const qqNew = g => qqLog(g).some(m => !story.qqSeen[g.id] || parseAt(m.at) > parseAt(story.qqSeen[g.id]));
function qqTime(d) {   // QQ 的「上午11:38」；不是今天就加上日期
  const p2 = x => String(x).padStart(2, '0');
  return `${dayDiff(d) ? `${p2(d.getMonth() + 1)}/${p2(d.getDate())} ` : ''}${d.getHours() < 12 ? '上午' : '下午'}${d.getHours() % 12 || 12}:${p2(d.getMinutes())}`;
}
SCREENS.qq = () => {
  const { v, body } = page('qq', '消息');
  const list = D.qq.groups.filter(g => qqLog(g).length).sort((a, b) => parseAt(qqLog(b).pop().at) - parseAt(qqLog(a).pop().at));
  if (!list.length) body.appendChild(el('<div class="empty">暂时没有消息</div>'));
  list.forEach(g => {
    const last = qqLog(g).filter(m => m.text).pop();
    const row = el(`<button class="chat-row"><img ${picSrc(g.avatar)}><div class="mid"><b>${esc(g.name)}</b><p>${esc(last.from)}：${esc(last.text.replace(/\n/g, ' '))}</p></div>
      <div class="rt">${esc(qqTime(parseAt(last.at)))}${qqNew(g) ? `<i>${esc(g.unread)}</i>` : ''}</div></button>`);
    row.onclick = () => go('qqChat', { id: g.id });
    body.appendChild(row);
  });
  return v;
};
SCREENS.qqChat = ({ id }) => {
  const g = D.qq.groups.find(x => x.id === id), seen = story.qqSeen[id], fresh = qqNew(g);
  story.qqSeen[id] = story.clock;
  const task = curTask();
  if (task && task.type === 'qq' && task.id === id) story.taskDone = true;
  if (!busy) save();
  leadSeen('qq', id);
  const { v, body } = page('qq room', g.count ? `${g.name}(${g.count})` : g.name);
  let prev = null, firstNew = null;
  qqLog(g).forEach(m => {
    const t = parseAt(m.at);
    if (!prev || t - prev >= 5 * 60e3) body.appendChild(el(`<div class="qq-sys">${esc(qqTime(t))}</div>`));
    prev = t;
    const u = g.members[m.from] || {};
    const node = m.recall ? el(`<div class="qq-sys"><b>${esc(m.from)}</b>撤回了一条消息</div>`)
      : el(`<div class="qq-msg"><img class="av" ${picSrc(u.avatar)}><div class="col"><span class="nm"><i class="${u.admin ? 'admin' : ''}">LV${u.lv}${u.admin ? ' 管理员' : ''}</i>${esc(m.from)}</span><div class="qq-bubble">${m.quote ? `<div class="qq-quote">${esc(m.quote)}</div>` : ''}${esc(m.text)}</div></div></div>`);
    if (!firstNew && (!seen || t > parseAt(seen))) firstNew = node;
    body.appendChild(node);
  });
  v.appendChild(el('<div class="composer"><div class="choice idle"><div class="fake-input">&nbsp;</div></div></div>'));
  setTimeout(() => { body.scrollTop = body.scrollHeight; }, 0);
  if (fresh && firstNew) {   // 跟 QQ 一样停在最新的一条，点「100+条新消息」回到没看过的第一条
    const pill = el(`<button class="qq-new">︿ ${esc(g.unread)}条新消息</button>`);
    pill.onclick = () => { pill.remove(); body.scrollTo({ top: firstNew.offsetTop - body.offsetTop - 44, behavior: 'smooth' }); };
    v.appendChild(pill);
  }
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
  // 打开这个画面就算看过，不用真的播放（官方播放器载入比较慢）
  if (!story.dySeen.includes(x.id)) story.dySeen.push(x.id);
  const task = curTask();
  if (task && task.type === 'douyin' && task.id === x.id) story.taskDone = true;
  if (!busy) save();
  leadSeen('douyin', x.id);
  const t = x.dateOnly ? '' : ' ' + hm(d), when = n === 0 ? '今天' + t : n === 1 ? '昨天' + t : `${d.getMonth() + 1}月${d.getDate()}日`;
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
  };
  return v;
};

/* ---------- 相册 ---------- */
function openViewer(list, i) {
  const vw = el(`<div class="viewer"><div class="vtop"><span class="when"></span><button>✕</button></div>
    <div class="vimg"><img></div><div class="cap"></div></div>`);
  const box = vw.querySelector('.vimg'), img = vw.querySelector('img');
  img.onload = () => box.classList.toggle('tall', img.naturalHeight > img.naturalWidth * 2.4);   // 长图：占满宽度，可以上下滑
  const paint = () => {
    const p = list[i], big = new Image();   // 先放小图，原图下载好再换上
    box.scrollTop = 0;
    img.src = thumb(p.src);
    big.onload = () => { if (list[i] === p) img.src = p.src; };
    big.src = p.src;
    vw.querySelector('.when').textContent = list.length > 1 ? `${p.date ? p.date.split(' ')[0] + '　' : ''}${i + 1} / ${list.length}` : (p.date || '').split(' ')[0];
    vw.querySelector('.cap').textContent = p.caption || '';
  };
  const prevDark = document.querySelector('.phone').style.getPropertyValue('--sb') === '#111';
  vw.querySelector('.vtop button').onclick = () => { vw.remove(); setStatusColor(prevDark); };
  box.onclick = e => {   // 点左边上一张、点右边下一张
    const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (x < .35 && i > 0) { i--; paint(); } else if (x > .65 && i < list.length - 1) { i++; paint(); }
  };
  paint();
  screen.appendChild(vw);
  setStatusColor(false);
}
SCREENS.photos = () => {
  const photos = D.photos.filter(p => isOut(p.date)).sort((a, b) => parseAt(b.date) - parseAt(a.date));   // 新的在前
  const { v, body } = page('photos', '相册', `${photos.length} 张照片`);
  if (!photos.length) body.appendChild(el('<div class="empty">还没有照片</div>'));
  let day = '', grid;
  photos.forEach((p, i) => {   // 照日期分组
    const d = parseAt(p.date), key = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    if (key !== day) { day = key; body.appendChild(el(`<div class="ph-day">${key}</div>`)); grid = body.appendChild(el('<div class="grid"></div>')); }
    const img = el(`<img ${lazyPic(p.src)}>`); img.onclick = () => openViewer(photos, i); grid.appendChild(img);
  });
  return v;
};

/* ---------- 备忘录 ---------- */
// 每条备忘录现在显示哪一版；最近改过的在前
const notesNow = () => D.notes.map((n, i) => ({ i, title: n.title, pinned: n.pinned, ...n.versions.filter(x => isOut(x.at)).pop() })).filter(n => n.at).sort((a, b) => parseAt(b.at) - parseAt(a.at));
SCREENS.notes = () => {
  const list = notesNow();
  const { v, body } = page('notes', '备忘录', `${list.length} 条备忘录`);
  [['📌 置顶', list.filter(n => n.pinned)], ['备忘录', list.filter(n => !n.pinned)]].forEach(([title, arr]) => {
    if (!arr.length) return;
    body.appendChild(el(`<div class="sec-title">${title}</div>`));
    const box = el(`<div class="note-list"></div>`);
    arr.forEach(n => {
      const row = el(`<button class="note-row"><b>${esc(n.title)}</b><p>${esc(n.at.split(' ')[0])}　${esc(n.body.split('\n')[0])}</p></button>`);
      row.onclick = () => go('note', { i: n.i });
      box.appendChild(row);
    });
    body.appendChild(box);
  });
  return v;
};
SCREENS.note = ({ i }) => {
  const n = notesNow().find(x => x.i === i);
  const { v, body } = page('notes', '');
  const line = s => /^[□☑]/.test(s) ? `<div class="todo ${s[0] === '☑' ? 'on' : ''}"><i></i><span>${esc(s.slice(1).trim())}</span></div>` : `<p>${esc(s)}</p>`;
  body.appendChild(el(`<div class="note-doc"><div class="nd">${esc(n.at.split(' ')[0])}</div><h3>${esc(n.title)}</h3>${n.body.split('\n').map(line).join('')}</div>`));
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
  const tickets = D.tickets.filter(tk => isOut(tk.at)).sort((a, b) => parseAt(a.date) - parseAt(b.date));
  if (!tickets.length) body.appendChild(el('<div class="empty">还没有门票</div>'));
  body.appendChild(el(`<div class="ticket-list">${tickets.map(tk => {
    const d = parseAt(tk.date), used = isOut(tk.usedAt || tk.date);
    return `<div class="ticket ${used ? 'used' : ''}" style="background:linear-gradient(135deg,hsl(${tk.color},60%,48%),hsl(${(tk.color + 40) % 360},60%,34%))">
      <span class="stamp">${used ? '已入场' : '待使用'}</span><h4>${esc(tk.title)}</h4>
      <div class="row"><div>时间<b>${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} 周${WEEK[d.getDay()]}${tk.date.includes(' ') ? ' ' + hm(d) : ''}</b></div><div style="text-align:right">座位<b>${esc(tk.seatNew && isOut(tk.seatNew.at) ? tk.seatNew.seat : tk.seat)}</b></div></div><div class="cut"></div>
      <div class="row"><div>地点<b>${esc(tk.place)}</b>${esc(tk.address)}</div></div></div>`;
  }).join('')}</div>`));
  return v;
};

/* ---------- 设置 ---------- */
SCREENS.settings = () => {
  const { v, body } = page('notes', '设置');
  body.appendChild(el(`<div class="sec-title">从这个月开始重玩（进度会自动保存）</div>`));
  const box = el(`<div class="note-list"></div>`);
  // 一个月份一个按钮，从那个月的第一段开始玩
  const month = c => +c.start.slice(5, 7);
  D.story.forEach((c, i) => {
    if (i && month(D.story[i - 1]) === month(c)) return;
    const row = el(`<button class="note-row"><b>${month(c)}月${month(D.story[story.ch]) === month(c) ? ' · 目前' : ''}</b></button>`);
    row.onclick = () => { if (busy) return; jumpTo(i); home(); storyBanner(); };
    box.appendChild(row);
  });
  body.appendChild(box);
  if (story.ended) {
    const end = el('<div class="note-list"><button class="note-row"><b>再看一次结尾</b></button></div>');
    end.querySelector('button').onclick = () => { home(); showEnding(); };
    body.appendChild(end);
  }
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
