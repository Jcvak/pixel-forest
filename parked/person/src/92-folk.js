/* ───────── 動物狀態視窗 ─────────
   左邊的視窗像一本觀察筆記：一頁是所有動物的名單，另一頁是某一隻的近況、生平與族譜 */
/* ── 頭像：依紀錄畫出這隻動物現在的樣子，腳下是牠平常待的地方 ── */
//            畫得多大  朝向   仰角   站的位置（x、離底邊幾格）
const POSE = { deer: [0.45, 0.42, 0.03, 0.44, 2], fox: [0.76, 0.4, 0.05, 0.5, 2], rabbit: [1.1, 0.45, 0.05, 0.47, 2], squirrel: [1.04, 0.35, 0.03, 0.56, 2], hedgehog: [1.4, 0.4, 0.06, 0.5, 2], duck: [1.32, 0.35, 0.05, 0.46, 3], frog: [1.6, 0.6, 0.05, 0.5, 3], bird: [1.7, 0.5, 0.04, 0.5, 4], owl: [0.94, 1.35, 0.02, 0.5, 4], koi: [1.4, -0.32, 0.95, 0.5, 0] };
const BIG = { deer: 1.85, fox: 1.85, rabbit: 1.95, squirrel: 1.9, hedgehog: 2.3, duck: 2.35, frog: 2.5, bird: 2.4, owl: 1.85, koi: 2.1 };
function looks(r) {
  const K = KIN[r.sp], a = Life.age(r), kid = a < K.grown, k = clamp(a / K.grown), sz = lerp(K.small, 1, 1 - (1 - k) * (1 - k)) * r.sz;
  return { sz, o: { deer: { fawn: a < K.grown * 0.8 ? 1 : 0, antler: r.s === 'm' && !kid ? 1 : 0 }, rabbit: { mat: M[r.look] }, duck: { kind: kid ? 'duckling' : r.s === 'f' ? 'hen' : 'drake', swim: 1, dab: 0 }, bird: { kind: r.sub }, koi: r.sp === 'koi' ? { col: M[r.look[0]], id: r.look[1], wag: 4, wa: 1.7 } : 0 }[r.sp] || {} };
}
function habitat(g, w, h, sp, seed) {
  const px = (x, y, c, a = 1, b = 1) => { g.fillStyle = c; g.fillRect(x, y, a, b); }, q = RNG(seed * 13 + 7);
  if (sp === 'koi') { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot((x + 0.5 - w / 2) / (w * 0.5), (y + 0.5 - h * 0.56) / (h * 0.46)); if (d < 1) px(x, y, d > 0.9 ? '#2d6672' : hash2(x >> 2, y, seed) > 0.86 ? '#3b8290' : '#1f4f5e'); } return; }
  if (sp === 'bird' || sp === 'owl') { px(3, h - 4, '#7a5236', w - 6, 3); px(3, h - 2, '#54382a', w - 6, 1); px(5, h - 4, '#9a6f48', w - 14, 1); px(w - 7, h - 6, '#5d9a4c', 3, 2); px(w - 5, h - 7, '#86b85c', 2, 1); return; }
  const water = sp === 'duck'; px(2, h - 2, water ? '#2d6672' : '#3f7544', w - 4, 2); px(4, h - 3, water ? '#4f9aa3' : '#5d9a4c', w - 9, 1); if (water) { px(1, h - 1, '#1f4f5e', w - 2, 1); return; } for (let i = 0; i < 7; i++) { const x = q.int(3, w - 5), t = q.int(1, 2); px(x, h - 3 - t, i % 3 ? '#5d9a4c' : '#86b85c', 1, t); }
}
/* live 是場景裡的那隻動物：有給的話，頭像就跟著牠此刻的姿勢動 */
function portrait(cv, r, w, h, big = false, live = null) {
  const { sz, o } = looks(r), [s0, a, e, fx, up] = POSE[r.sp], s = o.antler ? 0.4 : s0, k = big ? BIG[r.sp] : 1, P = portrait.P && portrait.P.w === w && portrait.P.h === h ? portrait.P : (portrait.P = new Puppet(w, h)), th = CAM.th, S = CAM.s, C = CAM.c, act = live && live.po && !live.hid && r.d === null && r.sp !== 'koi'; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  CAM.th = lerp(TH0, TH1, e); CAM.s = Math.sin(CAM.th); CAM.c = Math.cos(CAM.th); P.ox = Math.round(w * fx); P.oy = r.sp === 'koi' ? Math.round(h * 0.56) + 2 : h - Math.round(big ? (r.sp === 'bird' ? 2.6 : up * 1.4) : up); P.bb = [0, 0, w - 1, h - 1]; const flip = act && Math.cos(live.a) < -0.12;
  { const q = o.antler ? 0.72 : a; P.view(flip ? PI - q : q); } DRAW[r.sp](P, { ph: 0, t: act ? live.t : r.id * 0.7, mv: 0, ear: 0, tail: 0, tailV: 0, ...(act ? { ...live.po, ph: live.ph, ear: live.ear, tail: live.tail, blink: live.sleep || live.bk > 0 ? 1 : 0 } : 0), ...o, ...(act ? live.fix : 0), sc: s * sz * k }); CAM.th = th; CAM.s = S; CAM.c = C;
  const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); habitat(g, w, h, r.sp, r.id); const im = g.getImageData(0, 0, w, h), d = im.data, A2 = P.A, B2 = P.B;
  for (let i = 0; i < w * h; i++) { const j = i * 4; if (!A2[j + 3]) continue; const nx = B2[j] / 127.5 - 1, ny = B2[j + 1] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), q = A2[j + 1] / 255 * 1.25, lv = clamp(Math.round((0.36 + 0.62 * Math.max(0, nx * -0.42 + ny * -0.62 + nz * 0.66)) * q * 7), 0, 7), c = hex3(RAMPS[A2[j]][lv]); d[j] = c[0] * 255; d[j + 1] = c[1] * 255; d[j + 2] = c[2] * 255; d[j + 3] = 255; } g.putImageData(im, 0, 0);
}

/* ── 小工具 ── */
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null && k !== undefined && k !== '')); return e; };
const tap = (cls, fn, ...kids) => { const b = el('button', cls, ...kids); b.type = 'button'; b.addEventListener('click', fn); return b; };
const TRAIT_NOTE = { shy: '膽小，離人遠一點才安心', curious: '好奇，不太怕人', greedy: '貪吃，老遠就聞到食物', sleepy: '愛睡，睡得特別久', lively: '活潑，跑得特別快', clingy: '黏人，很容易親近' };
const STAGE_ZH = { baby: '幼年', young: '還在長大', adult: '成年', old: '老年' };
const EXPECT = (r) => (['bird', 'owl', 'duck'].includes(r.sp) ? '孵蛋中' : ['frog', 'koi'].includes(r.sp) ? '快產卵了' : '懷孕中');
const PACES = [[0, '停'], [0.4, '慢'], [1, '一般'], [3, '快'], [10, '很快']];

/* 取名字的欄位：動物的頁面和點動物的小選單共用。改完會呼叫 done(名字有沒有變, 是不是還要留在欄位裡) */
function nick(r, done, bare) {
  const i = el('input'), b = el('button', 'go', r.n ? '改名字' : '取名字'), f = el('form', 'nick', bare ? i : el('label', '', el('span', '', '名字'), i), b); i.type = 'text'; i.value = r.n; i.placeholder = '還沒有名字'; i.maxLength = 16; i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; if (bare) i.setAttribute('aria-label', '名字');
  const set = () => { const ok = Life.rename(r, i.value), c = Life.body.get(r.id); i.value = r.n; b.textContent = r.n ? '改名字' : '取名字'; if (ok && r.n && c && !c.hid) { if (c.kind !== 'koi') Emote.pop(c, 'heart'); snd('chime', 0); } return ok; };
  b.addEventListener('mousedown', (e) => e.preventDefault()); // 按按鈕時游標留在欄位裡
  f.addEventListener('submit', (e) => { e.preventDefault(); if (!bare && document.activeElement !== i && i.value.trim() === r.n) { i.focus(); i.select(); return; } done(set()); });
  i.addEventListener('blur', () => { if (document.activeElement !== i && f.isConnected) done(set(), true); }); // 點別的地方也算數；只是切換視窗就先不動
  i.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.isComposing) return; e.stopPropagation(); i.value = r.n; done(false); });
  return f;
}

const Folk = {
  id: 0, t: 0, live: 0, wt: 2, wi: 0, more: false, armed: 0, top: 0, rows: new Map(), faces: new Map(), links: [], treeEl: null, big: null,
  init() {
    $('f-close').addEventListener('click', () => this.panel(false)); $('f-back').addEventListener('click', () => this.back());
    new ResizeObserver(() => this.lines()).observe($('f-body'));
  },
  /* 視窗佔掉左邊的畫面；帶鏡頭去看動物時，把牠放在剩下那塊的中央。單位是畫素格 */
  /* 視窗佔掉畫面左邊多寬（窄螢幕是整個蓋住，不算）；鏡頭跟著往右讓出一半 */
  edge() { return $('folk').hidden || innerWidth < 860 ? 0 : $('folk').getBoundingClientRect().right; },
  shift() { return this.edge() / 2 * VIEW.k / VIEW.S; },
  /* 窄螢幕上視窗會蓋住整個場景，要看動物時先收起來 */
  aside() { if (innerWidth < 860) this.panel(false); },

  /* ── 開關 ── */
  panel(open = $('folk').hidden) {
    const box = $('folk'); if (open === !box.hidden) return; box.hidden = !open; $('b-folk').setAttribute('aria-expanded', open); document.body.classList.toggle('folk', open);
    if (open) { Play.close(); if (innerWidth < 860 && !$('panel').hidden) UI.panel(false); this.build(); $(this.id ? 'f-back' : 'f-close').focus({ preventScroll: true }); }
    else { this.id = 0; this.armed = 0; if (box.contains(document.activeElement) || document.activeElement === document.body) $('b-folk').focus({ preventScroll: true }); }
  },
  show(id) { if (!Life.get(id)) return; if (!this.id) this.top = $('f-body').scrollTop; this.id = id; if ($('folk').hidden) this.panel(true); else this.build(); $('f-body').scrollTop = 0; $('f-title').focus({ preventScroll: true }); },
  back() { const id = this.id; this.id = 0; this.build(); $('f-body').scrollTop = this.top; (this.rows.get(id)?.b || $('f-close')).focus({ preventScroll: true }); },
  build() { const r = this.id && Life.get(this.id); if (r) this.page(r); else { this.id = 0; this.list(); } this.refresh(); },

  /* ── 文字 ── */
  date(t) { return t < 0 ? '你搬來以前' : `第 ${Math.floor(t) + 1} 年 ${Math.floor(mod(t, 1) * 12) + 1} 月`; },
  ago(t) { const m = Math.floor((Life.yr - t) * 12); return m < 1 ? '剛剛' : m < 12 ? `${m} 個月前` : `${Math.floor(m / 12)} 年前`; },
  sex(r) { const f = r.s === 'f', a = el('span', 'sx ' + r.s, f ? '\u2640\ufe0e' : '\u2642\ufe0e'); a.setAttribute('aria-hidden', 'true'); return el('span', '', ' ', a, el('span', 'vh', f ? '雌性' : '雄性')); },
  state(r) { const c = Life.body.get(r.id); return [r.sp === 'bird' ? Life.species(r) : '', r.due !== null ? EXPECT(r) : r.fed < 24 ? '肚子餓' : '', c ? doing(c) : ''].filter(Boolean).join('，'); },
  fed: (r) => (r.fed >= 80 ? '吃得很飽' : r.fed >= 50 ? '剛剛好' : r.fed >= 24 ? '有點餓' : '很餓'),
  bond: (r) => ['還不認識你', '記得你', '喜歡你', '信任你', '非常信任你', '把你當成家人'][Math.floor(clamp(r.bond, 0, 100) / 20)],
  span(y) { const m = Math.max(1, Math.round(y * 12)), s = Life.pace ? y * Life.YEAR / Life.pace : 0; return `大約 ${m} 個月後${s ? `（現實 ${s < 55 ? Math.max(5, Math.ceil(s / 5) * 5) + ' 秒' : Math.round(s / 60) + ' 分鐘'}）` : ''}`; },
  mug(r) { const key = `${Math.floor(clamp(Life.age(r) / KIN[r.sp].grown) * 6)}${r.look}`; let f = this.faces.get(r.id); if (!f || f.key !== key) { f = { key, cv: f ? f.cv : document.createElement('canvas') }; portrait(f.cv, r, 34, 28); this.faces.set(r.id, f); } return f; },
  face(cv, r) { const f = this.mug(r); cv.width = 34; cv.height = 28; cv.getContext('2d').drawImage(f.cv, 0, 0); return f.key; },
  /* 視窗關著的時候，一隻一隻先把頭像畫好，打開名單才不會頓一下 */
  warm(dt) { if ((this.wt -= dt) > 0) return; this.wt = 0.2; const L = Life.alive(); if (L.length) this.mug(L[this.wi++ % L.length]); },

  /* ── 名單 ── */
  list() {
    const B = $('f-body'), L = Life.alive(); B.textContent = ''; this.rows.clear(); this.treeEl = this.big = this.me = null; $('f-title').textContent = '動物狀態'; $('f-back').hidden = true;
    this.sum = el('p', 'sum'); const seg = el('fieldset', 'seg', el('legend', '', '時間流速'), el('div', '', ...PACES.map(([v, t]) => { const i = el('input'); i.type = 'radio'; i.name = 'pace'; i.value = v; i.checked = Life.pace === v; i.addEventListener('change', () => { Life.pace = v; Life.save(); this.note(); }); return el('label', '', i, t); }))); this.tip = el('p', 'tip'); B.append(this.sum, seg, this.tip); this.note();
    if (!L.some((r) => r.n)) B.append(el('p', 'tip', '牠們都還沒有名字，點一隻就能幫牠取。')); const E = Life.log.slice(0, this.more ? 14 : 3); if (E.length) { B.append(el('h3', '', '最近的事')); const U = el('ul', 'news'); for (const e of E) { const t = el('span', 'when', this.ago(e.t)); U.append(el('li', '', Life.get(e.id) ? tap('', () => this.show(e.id), Life.tell(e), t) : el('p', '', Life.tell(e), t))); } B.append(U); if (!this.more && Life.log.length > 3) B.append(tap('txt', () => { this.more = true; const y = B.scrollTop; this.build(); B.scrollTop = y; (B.querySelector('.news li:nth-child(n+4) button') || $('f-title')).focus({ preventScroll: true }); }, '看更多')); }
    for (const sp in KIN) { const G = L.filter((r) => r.sp === sp).sort((a, b) => (a.sub || '').localeCompare(b.sub || '') || a.b - b.b); if (!G.length) continue; B.append(el('h3', '', KIN[sp].zh, el('span', 'n', ` ${G.length} 隻`)), ...G.map((r) => this.row(r))); }
    this.kill = tap('txt', () => { if (!this.armed) { this.armed = 6; this.kill.textContent = '所有動物和族譜都會換新，再按一次確定'; return; } this.armed = 0; Life.restart(); this.faces.clear(); this.more = false; this.build(); B.scrollTop = 0; $('f-title').focus({ preventScroll: true }); UI.toast('一群新的動物住進了森林', 3); }, '讓森林重新開始'); B.append(this.kill);
  },
  note() { const p = Life.pace; this.tip.textContent = p ? `現實的 ${p === 0.4 ? 15 : p === 1 ? 6 : p === 3 ? 2 : '36 '}${p === 10 ? '秒' : ' 分鐘'}是森林裡的一年` : '時間停住了，動物不會長大，也不會變老'; },
  row(r) { const c = el('canvas', 'face'), a = el('span', 'age'), d = el('span', 'do'), v = el('canvas', 'hs'); v.setAttribute('role', 'img'); const b = tap('who', () => this.show(r.id), c, el('span', 'nm', el(r.n ? 'b' : 'span', '', Life.call(r)), this.sex(r)), a, d, v); this.rows.set(r.id, { r, b, a, d, v, c, key: this.face(c, r) }); return b; },

  /* ── 某一隻的頁面 ── */
  page(r) {
    const B = $('f-body'), K = KIN[r.sp], dead = r.d !== null, c = Life.body.get(r.id), G = (id) => Life.get(id); B.textContent = ''; this.rows.clear(); this.armed = 0; $('f-back').hidden = false;
    this.big = el('canvas', 'big' + (dead ? ' gone' : '')); portrait(this.big, r, 64, 52, true); this.now = el('p', 'do'); this.old = el('p', 'yrs'); this.big.setAttribute('role', 'img'); B.append(el('div', 'top', this.big, el('div', '', el('p', 'sp', `${Life.species(r)}，${r.s === 'f' ? '雌性' : '雄性'}`), this.old, this.now)), nick(r, (ok, stay) => { if (ok) this.title(r); if (!stay) $('f-title').focus({ preventScroll: true }); }));
    // 一生：幼年、成年、老年各佔多長，現在走到哪裡
    const end = Math.max(r.life, Life.age(r)), W = [K.grown, K.old - K.grown, Math.max(0.5, end - K.old)], sum = W[0] + W[1] + W[2]; this.mark = el('i'); this.span0 = sum; B.append(el('div', 'life', el('div', 'track', ...W.map((w, i) => { const q = el('span', 'p' + i, ['幼年', '成年', '老年'][i]); q.style.flexGrow = Math.max(w / sum, 0.13); return q; }), this.mark))); this.parts = W;
    const D = el('dl', 'facts'), row = (t, ...v) => { const d = el('dd', '', ...v); D.append(el('dt', '', t), d); return d; }, link = (q) => tap('txt', () => this.show(q.id), Life.call(q)); row('個性', TRAIT_NOTE[r.tr]); if (r.sp === 'rabbit') row('毛色', COAT_ZH[r.look]); if (r.sp === 'koi') row('花色', KOI_ZH[r.look[0]]);
    if (!dead) { this.fedEl = row('肚子'); const v = el('canvas', 'hs'); v.setAttribute('role', 'img'); this.heart = v; this.bondEl = el('span'); row('感情', v, ' ', this.bondEl); }
    const m = G(r.mate); row('伴侶', m ? link(m) : '還沒有', m && m.d !== null ? '（已經離開了）' : ''); this.dueEl = r.due !== null && !dead ? row(EXPECT(r).replace('中', '').replace('快產卵了', '產卵')) : null; row('來歷', r.from === 'far' ? '從遠方搬來' : r.b < 0 ? '在你搬來以前就住在這裡' : '在這片森林出生'); if (dead) row('離開', `${this.date(r.d)}，享年 ${Math.floor(Life.age(r))} 歲`); B.append(D);
    if (c) { this.acts = el('div', 'acts', tap('go', () => this.look(r.id), '帶鏡頭過去'), tap('go', () => this.meet(r.id), '走到牠身邊')); this.away = el('p', 'tip'); B.append(this.acts, this.away); } else { this.acts = null; if (r.at && Life.graves.some((p) => p.memory === r.id)) B.append(el('p', 'tip', '牠躺下的地方長出了一叢花。'), el('div', 'acts', tap('go', () => this.look(0, { x: r.at[0], z: r.at[1], p: 1 }), '去看那叢花'))); }
    B.append(el('h3', '', '族譜'), this.tree(r), el('h3', '', '經歷')); const S = el('ul', 'news'); for (const [t, s] of this.story(r)) S.append(el('li', '', el('p', '', s, el('span', 'when', this.date(t))))); B.append(S); this.title(r); this.lines();
  },
  /* 標題和族譜裡的「自己」：取完名字馬上換上 */
  title(r) { for (const e of [$('f-title'), this.me]) if (e) e.replaceChildren(Life.call(r), this.sex(r)); this.big.setAttribute('aria-label', Life.call(r) + '的樣子'); },
  /* 在別的地方改了名字：開著的那一頁重寫一次，捲到的位置不變 */
  again() { if ($('folk').hidden) return; const B = $('f-body'), y = B.scrollTop; this.build(); B.scrollTop = y; },
  story(r) {
    const K = KIN[r.sp], L = [], end = r.d ?? Life.yr, m = Life.get(r.mate); L.push([r.b, r.from === 'far' ? '在遠方的森林出生' : '出生']); if (r.in) L.push([r.in, '搬來這片森林']); if (r.b >= 0 && r.b + K.grown < end) L.push([r.b + K.grown, '長大成年']); if (r.wed && m) L.push([r.wed, `和${Life.who(m)}在一起`]); if (m && m.d !== null && m.d >= 0 && m.d < end) L.push([m.d, `伴侶${Life.who(m, '')}離開了`]);
    const kids = Life.kids(r.id); for (let i = 0; i < kids.length;) { let j = i; while (j < kids.length && kids[j].b - kids[i].b < 0.03) j++; const g = kids.slice(i, j); L.push([kids[i].b, `${r.s === 'f' ? (K.egg ? '孵出' : '生下') : '當了爸爸，有'}${Life.brood(r.sp, g.map((q) => q.id))}`]); i = j; } if (r.d !== null) L.push([r.d, `在 ${Math.floor(Life.age(r))} 歲時安詳地離開`]); return L.sort((a, b) => a[0] - b[0]);
  },

  /* ── 族譜：祖父母、父母、兄弟姊妹、自己與伴侶、孩子 ── */
  kin(r, rel, self) { const dead = r.d !== null, a = Life.age(r), c = el('canvas', 'face'), b = self ? el('div', 'kin self') : tap('kin' + (dead ? ' gone' : ''), () => this.show(r.id)); this.face(c, r); const nm = el('span', 'nm', Life.call(r), this.sex(r)); if (self) this.me = nm; b.append(c, nm, el('span', 'rel', rel), el('span', 'rel', dead ? `享年 ${Math.floor(a)} 歲` : a < 10 ? ageText(a) : `${Math.floor(a)} 歲`)); return b; },
  tree(r) {
    const T = this.treeEl = el('div', 'tree'), G = (id) => Life.get(id), ma = G(r.ma), pa = G(r.pa), gen = (cls, ...n) => { T.append(el('div', 'gen ' + cls, ...n)); return n; }, four = (L, cls = '') => { const o = []; for (let i = 0; i < L.length; i += 4) o.push(gen(cls, ...L.slice(i, i + 4))); return o; }; this.links = []; const join = (p, rows) => { p = p.filter(Boolean); if (rows.length) this.links.push({ p, rows }); };
    const up = [[ma, 'ma', '外婆', 1], [ma, 'pa', '外公', 2], [pa, 'ma', '奶奶', 3], [pa, 'pa', '爺爺', 4]].map(([p, k, t, col]) => { const q = p && G(p[k]); if (!q) return null; const n = this.kin(q, t); n.style.gridColumn = col; return n; }), old = up.some(Boolean); if (old) gen('wide', ...up);
    const M1 = ma && this.kin(ma, '媽媽'), P1 = pa && this.kin(pa, '爸爸'); if (M1 || P1) { if (old) { if (M1) M1.style.gridColumn = '1 / 3'; if (P1) P1.style.gridColumn = '3 / 5'; } gen(old ? 'wide' : 'two', M1, P1); if (M1) join([up[0], up[1]], up[0] || up[1] ? [[M1]] : []); if (P1) join([up[2], up[3]], up[2] || up[3] ? [[P1]] : []); }
    const kids = Life.kids(r.id), m = G(r.mate), sibs = Life.sibs(r), S = sibs.slice(m ? -12 : -11), near = (q) => Math.abs(q.b - r.b) < 0.03, rel = (q) => (near(q) ? (q.s === 'f' ? '同胎姊妹' : '同胎兄弟') : q.b < r.b ? (q.s === 'f' ? '姊姊' : '哥哥') : q.s === 'f' ? '妹妹' : '弟弟'), me = this.kin(r, '自己', true), mt = m && this.kin(m, '伴侶'), node = (q) => (q === r ? me : this.kin(q, rel(q))), more = () => { if (sibs.length > S.length) T.append(el('p', 'tip', `還有 ${sibs.length - S.length} 隻更早出生的兄弟姊妹`)); };
    // 還沒有伴：和兄弟姊妹照出生先後排在一起。有伴：自己和伴侶同一列，前面還放得下一隻兄弟姊妹
    let sr; if (!m) { sr = four((kids.length ? [...S, r] : [...S, r].sort((a, b) => a.b - b.b)).map(node)); more(); } else { const n = S.length % 4 === 1 ? 1 : 0, L = [...S.slice(S.length - n), r].map(node); sr = four(S.slice(0, S.length - n).map(node)); more(); if (n) mt.style.marginLeft = '44px'; gen(n ? '' : 'two', ...L, mt); sr.push(L); } if (M1 || P1) join([M1, P1], sr);
    const mine = kids.filter((q) => (q.ma === r.id ? q.pa : q.ma) === (m ? m.id : null)), rest = kids.filter((q) => !mine.includes(q)), kid = (q) => this.kin(q, q.s === 'f' ? '女兒' : '兒子'), put = (L, from) => { const V = L.slice(-12); join(from, four(V.map(kid))); if (L.length > V.length) T.append(el('p', 'tip', `還有 ${L.length - V.length} 隻更早出生的孩子`)); }; if (mine.length) put(mine, [me, mt]);
    for (const id of new Set(rest.map((q) => (q.ma === r.id ? q.pa : q.ma)))) { const o = G(id); T.append(el('p', 'sub', '和', o ? tap('txt', () => this.show(o.id), Life.call(o)) : '之前的伴侶', '的孩子')); put(rest.filter((q) => (q.ma === r.id ? q.pa : q.ma) === id), []); }
    if (!M1 && !P1 && !kids.length) T.append(el('p', 'tip', r.from === 'far' ? '牠是自己從遠方來的，家人不在這片森林。' : '牠是最早住在這裡的一代，再往前就沒有紀錄了。')); return T;
  },
  /* 連線照著排好的位置畫：夫妻之間一條橫線，往下分給每個孩子；孩子排成好幾列時，沿著左邊往下接 */
  lines() {
    const T = this.treeEl; if (!T || !T.isConnected) return; T.querySelector('svg')?.remove(); const o = T.getBoundingClientRect(); if (!o.width) return; const at = (e) => { const q = e.getBoundingClientRect(), f = e.firstChild.getBoundingClientRect(); return { x: Math.round((q.left + q.right) / 2 - o.left), t: Math.round(q.top - o.top), b: Math.round(q.bottom - o.top), l: Math.round(f.left - o.left), r: Math.round(f.right - o.left), m: Math.round((f.top + f.bottom) / 2 - o.top) + 6 }; }, X = 5; let d = '', h = '';
    for (const { p, rows } of this.links) {
      if (!p.length && rows.length === 1 && rows[0].length === 1) continue; // 沒有上一代可以接，又只有一隻：不用畫線
      const P = p.map(at); let x = null, y = 0; if (P.length > 1) { x = Math.round((P[0].x + P[1].x) / 2); y = P[0].m; d += `M${P[0].r} ${y}H${P[1].l}`; h += `M${x - 5} ${y - 4}h4v2h2v-2h4v4h-2v2h-2v2h-2v-2h-2v-2h-2z`; } else if (P.length) { x = P[0].x; y = P[0].b; } let last = 0;
      rows.forEach((row, i) => { const N = row.map(at), by = N[0].t - 9, xs = N.map((n) => n.x); if (i === 0) { if (x !== null) { d += `M${x} ${P.length > 1 ? y + 6 : y}V${by}`; xs.push(x); } } else d += `M${X} ${last}V${by}`; if (rows.length > 1) xs.push(X); last = by; d += `M${Math.min(...xs) - (xs.length > 1 ? 1 : 0)} ${by}H${Math.max(...xs) + 1}`; for (const n of N) d += `M${n.x} ${by}V${n.t}`; });
    }
    if (!d) return; const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), add = (v, c) => { const q = document.createElementNS(NS, 'path'); q.setAttribute('d', v); q.setAttribute('class', c); s.append(q); }; s.setAttribute('width', o.width); s.setAttribute('height', o.height); s.setAttribute('aria-hidden', 'true'); add(d, 'ln'); if (h) add(h, 'ht'); T.prepend(s);
  },

  /* ── 去找牠 ── */
  out(fn) { if (Me.inside) Room.swap(() => { Room.leave(); Home.doorTo = 0; fn(); }); else fn(); },
  look(id, spot) { const c = spot || Life.body.get(id); if (!c) return; this.aside(); this.out(() => Cam.go(c, true)); },
  meet(id) { const c = Life.body.get(id); if (!c || (c.hid && c.kind !== 'koi')) return; this.aside(); this.out(() => { Cam.go(Me.c, false); if (c.kind === 'koi' || c.kind === 'duck') { const a = Math.atan2((c.z - Pond.cz) / Pond.rz, (c.x - Pond.cx) / Pond.rx), [x, z] = Pond.shore(a, 16); Me.walkTo(...clear(x, z)); } else if (Play.still(c)) {
      const say = Me.act(0.3, {}, { face: c, end: () => Play.open(c) }), hold = () => { c.duty = { k: 'wait', o: Me.c, t: 0, max: 45 }; c.path = null; }, q = c.kind !== 'frog' && c.kind !== 'owl' && Home.hides(c.x, c.z) ? Home.open(c) : null; if (!q) { hold(); Me.run([Play.approach(c, 12), say], { x: c.x, z: c.z }); return; }
      // 牠在屋子後面：請牠走出來，在看得見的地方碰面
      if (c.duty) relax(c); const at = { x: q[0], z: q[1] }; comeTo(c, at, 3); c.calm = World.time + 30; Me.run([Me.go(...Me.beside(...q, 44), { run: false }), Me.act(14, {}, { face: c, tick() { if (c.duty) this.t = this.dur; }, end: hold }), Play.approach(c, 12), say], at);
      const come = () => { if (c.hid || c.dead || Me.mark !== at || c.duty) return; if (gap2(c, at) < 16 || !c.path) hold(); else later(0.2, come); }; later(0.5, come); // 先到就在那裡等
    } else Me.walkTo(...clear(c.x, c.z + 26)); }); },
  /* 回到自己身邊 */
  find() { if (Me.inside) { Room.cam.goal = 0.26; Room.held = 0; return; } Cam.go(Me.c, false); },

  /* ── 更新：人在看的時候才動 ── */
  refresh() {
    if (this.id) {
      const r = Life.get(this.id), c = Life.body.get(this.id); if (!r) return this.build(); const a = Life.age(r), dead = r.d !== null, K = KIN[r.sp]; this.old.textContent = dead ? `享年 ${Math.floor(a)} 歲` : `${ageText(a)}，${STAGE_ZH[Life.stage(r)]}`; this.now.textContent = dead ? '已經離開了' : c ? doing(c) : ''; if (!dead) { this.fedEl.textContent = this.fed(r); hearts(this.heart, r.bond); this.bondEl.textContent = this.bond(r); if (this.dueEl) this.dueEl.textContent = r.due === null ? '寶寶出生了' : this.span(Math.max(0, r.due - Life.yr)) + '出生'; }
      const W = this.parts, i = a < K.grown ? 0 : a < K.old ? 1 : 2, S = [0, K.grown, K.old], q = this.mark.parentNode.children[i], k = clamp((a - S[i]) / W[i]); if (q.offsetWidth) this.mark.style.left = Math.round(q.offsetLeft + q.offsetWidth * k) + 'px'; if (this.acts) { const off = c && c.hid && c.kind !== 'koi'; this.acts.hidden = !!off || !c; this.away.textContent = off ? `牠現在${doing(c)}，暫時看不到` : ''; this.away.hidden = !off; } return;
    }
    const L = Life.alive(); this.sum.textContent = `${this.date(Life.yr)}，森林裡有 ${L.length} 隻動物`; for (const q of this.rows.values()) { const a = ageText(Life.age(q.r)), d = this.state(q.r); if (q.at !== a) q.a.textContent = q.at = a; if (q.dt !== d) q.d.textContent = q.dt = d; hearts(q.v, q.r.bond); }
  },
  tick(dt) {
    if ($('folk').hidden) return this.warm(dt); if (this.armed > 0 && (this.armed -= dt) <= 0) { this.armed = 0; if (this.kill) this.kill.textContent = '讓森林重新開始'; }
    if (this.id && (this.live -= dt) < 0) { this.live = 1 / 12; const r = Life.get(this.id), c = Life.body.get(this.id); if (r && c && r.d === null && this.big) portrait(this.big, r, 64, 52, true, c); }
    if ((this.t -= dt) > 0) return; this.t = 0.6; if (Life.dirty && !document.activeElement?.closest?.('.nick')) { Life.dirty = false; const sig = this.id ? (() => { const r = Life.get(this.id); return r ? [r.d, r.mate, r.due !== null, Life.kids(r.id).length, Life.sibs(r).length].join() : ''; })() : [...Life.alive().map((r) => r.id), Life.log.length ? Life.log[0].t : 0].join(); if (sig !== this.sig) { this.sig = sig; const B = $('f-body'), y = B.scrollTop, f = B.contains(document.activeElement) && document.activeElement !== B; this.build(); B.scrollTop = y; if (f) $('f-title').focus({ preventScroll: true }); return; } } this.refresh();
  },
};
