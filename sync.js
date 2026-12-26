/* 가족 공유 동기화 (Firebase Realtime Database)
   - app.js 가 window.ChecklistApp 을 노출하고, 이 모듈은 window.ChecklistSync 를 노출한다.
   - 설정(window.FIREBASE_CONFIG)이 없으면 아무것도 하지 않는다.
   - 로컬 테스트: localhost 에서 ?sync=mock 을 붙이면 브라우저 저장소를 가짜 서버로 사용한다.
*/
(function () {
  'use strict';

  var app = window.ChecklistApp;
  if (!app) return;

  var ROOM_KEY = 'birth-bag-checklist:room';
  var MOCK_KEY = 'birth-bag-checklist:mock-remote';
  var SDK_VERSION = '12.2.1';
  var params = new URLSearchParams(window.location.search);
  var useMock = params.get('sync') === 'mock' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  var config = window.FIREBASE_CONFIG;
  var configured = useMock || !!(config && config.apiKey && config.databaseURL);
  var authRequired = !useMock && window.FAMILY_AUTH_REQUIRED === true;
  var signedIn = false;
  var requestedRoom = '';

  var sync = {
    roomId: null,
    status: configured ? 'off' : 'unconfigured', // unconfigured | off | connecting | online | offline | error
    detail: '',
    lastDoc: null,
    adapter: null,
    unsubscribe: null,
    listeners: [],
    lastSyncedAt: null,
    errorCode: ''
  };

  /* ---------- helpers ---------- */
  function randomId(len) {
    var chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    var out = '';
    var buf = new Uint8Array(len);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
    else for (var i = 0; i < len; i++) buf[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < len; j++) out += chars[buf[j] % chars.length];
    return out;
  }

  function validRoomId(id) { return typeof id === 'string' && /^[a-z0-9]{20,40}$/.test(id); }
  function asArr(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }); return []; }

  function emit() {
    sync.listeners.forEach(function (cb) { try { cb(publicState()); } catch (e) { /* ignore */ } });
  }

  function setStatus(status, detail, code) {
    sync.status = status;
    sync.detail = detail || '';
    sync.errorCode = status === 'error' ? (code || '') : '';
    emit();
  }

  // 사용자에게 보여줄 오류 문구(영문 원문 대신)
  function errText(err, prefix) {
    if (err && err.code === 'PERMISSION_DENIED') return '접근이 거부되었습니다. Firebase 보안 규칙을 확인하세요.';
    if (err && err.code === 'SDK_LOAD') return err.message;
    var m = err && err.message ? err.message : String(err);
    if (/fetch|network|import|load|offline|timeout/i.test(m)) return '네트워크 문제로 가족 공유 서버에 연결하지 못했습니다. 기록은 이 기기에 저장되며, 인터넷이 연결되면 다시 시도합니다.';
    return prefix + m;
  }
  function errCode(err) { return err && err.code ? String(err.code) : ''; }

  /* ---------- 서버에 아직 못 올린 변경(오프라인 대기) ---------- */
  var PENDING_KEY = 'birth-bag-checklist:pending';
  function readPending() {
    try { var p = JSON.parse(window.localStorage.getItem(PENDING_KEY) || 'null'); return p && p.roomId && p.updates ? p : null; } catch (e) { return null; }
  }
  function writePending(p) {
    try { if (p && Object.keys(p.updates).length) window.localStorage.setItem(PENDING_KEY, JSON.stringify(p)); else window.localStorage.removeItem(PENDING_KEY); } catch (e) { /* ignore */ }
  }
  var pending = readPending();
  function addPending(roomId, updates) {
    if (!pending || pending.roomId !== roomId) pending = { roomId: roomId, updates: {} };
    Object.keys(updates).forEach(function (key) {
      Object.keys(pending.updates).forEach(function (old) {
        if (old.indexOf(key + '/') === 0 || key.indexOf(old + '/') === 0) delete pending.updates[old];
      });
      pending.updates[key] = updates[key];
    });
    writePending(pending);
  }
  function clearPending(roomId, updates) {
    if (!pending || pending.roomId !== roomId) return;
    Object.keys(updates).forEach(function (k) {
      if (JSON.stringify(pending.updates[k]) === JSON.stringify(updates[k])) delete pending.updates[k];
    });
    if (!Object.keys(pending.updates).length) pending = null;
    writePending(pending);
  }
  function pendingFor(roomId) { return pending && pending.roomId === roomId && Object.keys(pending.updates).length ? pending.updates : null; }

  function publicState() {
    return { configured: configured, authRequired: authRequired, signedIn: signedIn, roomId: sync.roomId, status: sync.status, detail: sync.detail, link: link(), lastSyncedAt: sync.lastSyncedAt, mock: useMock };
  }

  function link() {
    if (!sync.roomId) return '';
    var url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('room', sync.roomId);
    if (useMock) url.searchParams.set('sync', 'mock');
    return url.toString();
  }

  function readStoredRoom() {
    try { var v = window.localStorage.getItem(ROOM_KEY); return validRoomId(v) ? v : null; } catch (e) { return null; }
  }
  function storeRoom(id) {
    try { if (id) window.localStorage.setItem(ROOM_KEY, id); else window.localStorage.removeItem(ROOM_KEY); } catch (e) { /* ignore */ }
  }

  function setUrlRoom(id) {
    try {
      var url = new URL(window.location.href);
      if (id) url.searchParams.set('room', id); else url.searchParams.delete('room');
      window.history.replaceState(null, '', url.toString());
    } catch (e) { /* ignore */ }
  }

  /* ---------- state <-> remote document ---------- */
  // Remote layout: { version, categories:{id:{name,icon,group,order}}, items:{id:{...,order}}, notes:{id:{...}}, ledger:{id:{...}}, highlights, dueDate, anniversary, budget }
  function docFromState(s) {
    var doc = { version: s.version || 1, categories: {}, items: {}, notes: {}, highlights: s.highlights || '', picks: { gpt: (s.picks && s.picks.gpt) || '', claude: (s.picks && s.picks.claude) || '' } };
    s.categories.forEach(function (c, i) { doc.categories[c.id] = { name: c.name, icon: c.icon || '', doneTabs: !!c.doneTabs, group: c.group || '', subs: (c.subs && c.subs.length) ? c.subs.map(function (sb) { return { id: sb.id, name: sb.name, icon: sb.icon || '' }; }) : null, order: i }; });
    s.items.forEach(function (it, i) {
      doc.items[it.id] = { categoryId: it.categoryId, name: it.name, role: it.role || '', price: typeof it.price === 'number' ? it.price : null, tags: Array.isArray(it.tags) && it.tags.length ? it.tags.slice() : null, sub: it.sub || '', memo: it.memo || '', done: !!it.done, excluded: !!it.excluded, order: i };
    });
    s.notes.forEach(function (n) { doc.notes[n.id] = { date: n.date || '', title: n.title || '', body: n.body || '', fav: !!n.fav, likes: (n.likes && n.likes.length) ? n.likes.slice() : null, comments: (n.comments && n.comments.length) ? n.comments.map(function (c) { return { id: c.id, who: c.who || '', text: c.text || '', t: c.t || 0 }; }) : null }; });
    doc.dates = {};
    (s.dates || []).forEach(function (d, i) { doc.dates[d.id] = { date: d.date || '', time: d.time || '', label: d.label || '', memo: d.memo || '', fav: !!d.fav, likes: (d.likes && d.likes.length) ? d.likes.slice() : null, comments: (d.comments && d.comments.length) ? d.comments.map(function (c) { return { id: c.id, who: c.who || '', text: c.text || '', t: c.t || 0 }; }) : null, order: i }; });
    doc.dueDate = s.dueDate || '';
    doc.weekBase = s.weekBase || '';
    doc.hospDoneAt = s.hospDoneAt || 0;
    var gl = s.goal || {};
    doc.goalBalances = monthMap(gl.balances);
    doc.supportTracking = s.supportTracking || {};
    doc.goal = { title: gl.title || '', target: gl.target || 0, current: gl.current || 0, due: gl.due || '', updated: gl.updated || 0,
      accounts: {}, accountOrder: [] };
    (gl.accounts || []).forEach(function (account) {
      var id = account.id;
      doc.goal.accountOrder.push(id);
      doc.goal.accounts['a-' + id] = { id: id, name: account.name || '', color: account.color || '', amount: account.amount || 0,
        saving: !!account.saving, monthly: account.monthly || 0, start: account.start || '', end: account.end || '' };
    });
    doc.birthDate = s.birthDate || '';
    doc.growth = {};
    (s.growth || []).forEach(function (g) { doc.growth[g.id] = { date: g.date || '', weight: typeof g.weight === 'number' ? g.weight : null, height: typeof g.height === 'number' ? g.height : null, head: typeof g.head === 'number' ? g.head : null, memo: g.memo || '' }; });
    doc.careTasks = {};
    (s.careTasks || []).forEach(function (t, i) { doc.careTasks[t.id] = { place: t.place, rel: typeof t.rel === 'number' ? t.rel : 0, all: !!t.all, text: t.text || '', why: t.why || '', link: t.link || '', done: !!t.done, order: i }; });
    doc.careDates = s.careDates && Object.keys(s.careDates).length ? JSON.parse(JSON.stringify(s.careDates)) : null;
    doc.vaccines = {};
    (s.vaccines || []).forEach(function (v) { doc.vaccines[v.id] = { date: v.date || '', place: v.place || '', who: v.who || '' }; });
    doc.babyLog = {};
    (s.babyLog || []).forEach(function (e) { doc.babyLog[e.id] = { kind: e.kind, t: e.t, who: e.who || '', detail: e.detail || '' }; });
    doc.supplies = {};
    (s.supplies || []).forEach(function (u) { var d = { name: u.name || '', open: u.open || '', pu: u.pu === 'd' ? 'd' : 'm', pn: u.pn || 1, by: u.by || '', at: u.at || 0 }; if (u.hist && u.hist.length) d.hist = u.hist.map(function (h) { return { o: h.o, r: h.r }; }); doc.supplies[u.id] = d; });
    doc.supplyWarn = typeof s.supplyWarn === 'number' ? s.supplyWarn : 7;
    // 윤식당: 메뉴(순서) · 식단(저녁은 기존 날짜 키, 나머지는 날짜_끼니) · 따로 적은 구매품목 · 분류 순서 · 살 곳
    doc.menus = {};
    (s.menus || []).forEach(function (m, i) { doc.menus[m.id] = { name: m.name || '', cat: m.cat || '', note: m.note || '', ing: (m.ing && m.ing.length) ? m.ing.map(function (x) { return { n: x.n, q: x.q || '' }; }) : null, order: i }; });
    doc.meals = {};
    (s.meals || []).forEach(function (m) { var key = m.slot && m.slot !== 'dinner' ? m.d + '_' + m.slot : m.d;
      doc.meals[key] = { menu: m.menu || '', name: m.name || '', ing: (m.ing && m.ing.length) ? m.ing.map(function (x) { return { n: x.n, q: x.q || '', st: x.st || 'have', shop: x.shop || '' }; }) : null, by: m.by || '', at: m.at || 0 }; });
    doc.shop = {};
    (s.shop || []).forEach(function (x) { doc.shop[x.id] = { n: x.n || '', q: x.q || '', shop: x.shop || '', done: !!x.done, by: x.by || '', at: x.at || 0 }; });
    doc.menuCats = (s.menuCats && s.menuCats.length) ? s.menuCats.slice() : null;
    doc.shopStores = (s.shopStores && s.shopStores.length) ? s.shopStores.slice() : null;
    doc.menuSeeded = !!s.menuSeeded;
    // 가계부 메모: 정산 카드(순서 유지)
    doc.ledgerMemos = {};
    (s.ledgerMemos || []).forEach(function (m, i) { doc.ledgerMemos[m.id] = { title: m.title || '', budget: m.budget || 0, items: (m.items && m.items.length) ? m.items.map(function (x) { return { a: x.a, t: x.t }; }) : null, by: m.by || '', at: m.at || 0, order: i }; });
    doc.ledgerMemoSeeded = !!s.ledgerMemoSeeded;
    doc.feedPlan = s.feedPlan && s.feedPlan.ml ? { ml: s.feedPlan.ml, note: s.feedPlan.note || '', at: s.feedPlan.at || 0, by: s.feedPlan.by || '' } : null;
    doc.anniversary = s.anniversary || '';
    doc.budget = typeof s.budget === 'number' ? s.budget : 0;
    doc.budgetFrom = s.budgetFrom && Object.keys(s.budgetFrom).length ? monthMap(s.budgetFrom) : null;
    doc.budgetOnly = s.budgetOnly && Object.keys(s.budgetOnly).length ? monthMap(s.budgetOnly) : null;
    doc.ledger = {};
    (s.ledger || []).forEach(function (e) { var d = { date: e.date, type: e.type, amount: e.amount, cat: e.cat || '', text: e.text || '', who: e.who || '', pay: e.pay || '', t: e.t || 0 }; if (e.src) d.src = e.src; if (e.rec) d.rec = e.rec; if (e.inst) d.inst = e.inst; doc.ledger[e.id] = d; });
    doc.ledgerRecs = {};
    (s.ledgerRecs || []).forEach(function (r, i) { doc.ledgerRecs[r.id] = { text: r.text || '', amount: r.amount, type: r.type, cat: r.cat || '', pay: r.pay || '', who: r.who || '', freq: r.freq, start: r.start, end: r.end || '', n: r.n || 0, gen: r.gen || 0, order: i }; });
    doc.ledgerInst = {};
    (s.ledgerInst || []).forEach(function (p, i) { doc.ledgerInst[p.id] = { text: p.text || '', total: p.total, months: p.months, cat: p.cat || '', pay: p.pay || '', who: p.who || '', start: p.start, n: p.n || 0, closed: !!p.closed, order: i }; });
    doc.ledgerCats = {};
    (s.ledgerCats || []).forEach(function (c, i) { var d = { name: c.name, type: c.type, icon: c.icon || '', color: c.color || '', excl: !!c.excl, budget: c.budget || 0, order: i }; if (c.bFrom && Object.keys(c.bFrom).length) d.bFrom = monthMap(c.bFrom); if (c.bOnly && Object.keys(c.bOnly).length) d.bOnly = monthMap(c.bOnly); doc.ledgerCats[c.id] = d; });
    doc.ledgerFavs = {};
    (s.ledgerFavs || []).forEach(function (f, i) { doc.ledgerFavs[f.id] = { text: f.text || '', amount: f.amount || 0, type: f.type || 'out', cat: f.cat || '', pay: f.pay || '', order: i }; });
    doc.ledgerPays = (s.ledgerPays && s.ledgerPays.length) ? s.ledgerPays.slice() : null;
    doc.ledgerWho = (s.ledgerWho && s.ledgerWho.length) ? s.ledgerWho.slice() : null;
    doc.events = {};
    (s.events || []).forEach(function (e) { var d = { title: e.title, date: e.date, start: e.start || '', end: e.end || '', rep: e.rep || '', who: e.who || '', memo: e.memo || '', place: e.place || '', by: e.by || '', at: e.at || 0, eby: e.eby || '', eat: e.eat || 0 }; if (e.morePlaces && e.morePlaces.length) d.morePlaces = e.morePlaces.slice(); if (e.lunar) d.lunar = { y: e.lunar.y, m: e.lunar.m, d: e.lunar.d, leap: !!e.lunar.leap }; doc.events[e.id] = d; });
    doc.memo = s.memo || '';
    doc.spendTags = (s.spendTags && s.spendTags.length) ? s.spendTags.slice() : null;
    doc.memos = {};
    (s.memos || []).forEach(function (m, i) { doc.memos[m.id] = { text: m.text || '', updated: m.updated || 0, who: m.who || '', fav: !!m.fav, likes: (m.likes && m.likes.length) ? m.likes.slice() : null, comments: (m.comments && m.comments.length) ? m.comments.map(function (c) { return { id: c.id, who: c.who || '', text: c.text || '', t: c.t || 0 }; }) : null, tables: (m.tables && m.tables.length) ? m.tables.map(function (t) { return { id: t.id, cols: t.cols.slice(), rowH: t.rowH.slice(), rows: t.rows.map(function (r) { return r.slice(); }) }; }) : null, order: i }; });
    doc.supports = {};
    (s.supports || []).forEach(function (x, i) { doc.supports[x.id] = { title: x.title || '', target: x.target || '', benefit: x.benefit || '', howto: x.howto || '', deadline: x.deadline || '', link: x.link || '', status: x.status || 'todo', memo: x.memo || '', stage: x.stage || 'birth', amount: x.amount || '', amountWon: typeof x.amountWon === 'number' ? x.amountWon : null, where: x.where || '', dueText: x.dueText || '', dueBase: x.dueBase || '', dueDays: typeof x.dueDays === 'number' ? x.dueDays : null, received: typeof x.received === 'number' ? x.received : null, useBy: x.useBy || '', spends: spendsDoc(x.spends), order: i }; });
    doc.birthTasks = {};
    (s.birthTasks || []).forEach(function (t, i) { doc.birthTasks[t.id] = { stage: t.stage || 'prep', text: t.text || '', note: t.note || '', done: !!t.done, link: t.link || '', csec: !!t.csec, order: i }; });
    doc.names = {};
    (s.names || []).forEach(function (n, i) { doc.names[n.id] = { name: n.name || '', favorite: !!n.favorite, memo: n.memo || '', hanja: (n.hanja || []).map(function (h) { return { id: h.id || '', chars: h.chars || '', meaning: h.meaning || '' }; }), dateIds: (n.dateIds || []).slice(), likes: (n.likes && n.likes.length) ? n.likes.slice() : null, comments: (n.comments && n.comments.length) ? n.comments.map(function (c) { return { id: c.id, who: c.who || '', text: c.text || '', t: c.t || 0 }; }) : null, order: i }; });
    return doc;
  }

  function spendsDoc(arr) {
    if (!arr || !arr.length) return null;
    var m = {}; arr.forEach(function (e) { m[e.id] = { date: e.date || '', tag: e.tag || '', text: e.text || '', amount: typeof e.amount === 'number' ? e.amount : 0, who: e.who || '' }; });
    return m;
  }
  function spendsState(m) {
    return Object.keys(m || {}).map(function (id) { var e = m[id] || {}; return { id: id, date: e.date || '', tag: e.tag || '', text: e.text || '', amount: typeof e.amount === 'number' ? e.amount : 0, who: e.who || '' }; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
  }
  function sortedEntries(map) {
    var arr = Object.keys(map || {}).map(function (id) { var v = map[id] || {}; v.id = id; return v; });
    arr.sort(function (a, b) {
      var ao = typeof a.order === 'number' ? a.order : 1e9, bo = typeof b.order === 'number' ? b.order : 1e9;
      if (ao !== bo) return ao - bo;
      return String(a.id) < String(b.id) ? -1 : 1;
    });
    return arr;
  }

  function goalAccounts(goal) {
    var accounts = asArr(goal.accounts), order = asArr(goal.accountOrder);
    if (!order.length) return accounts;
    var positions = new Map(order.map(function (id, i) { return [id, i]; }));
    function position(account) { return positions.has(account.id) ? positions.get(account.id) : order.length; }
    return accounts.filter(Boolean).sort(function (a, b) { return position(a) - position(b); });
  }

  function stateFromDoc(doc) {
    doc = doc || {};
    return {
      version: typeof doc.version === 'number' ? doc.version : 1,
      categories: sortedEntries(doc.categories).map(function (c) { return { id: c.id, name: c.name, icon: c.icon || '', doneTabs: c.doneTabs === true, subs: c.subs || [], group: c.group || undefined }; }),
      items: sortedEntries(doc.items).map(function (it) {
        return { id: it.id, categoryId: it.categoryId, name: it.name, role: typeof it.role === 'string' ? it.role : '', price: typeof it.price === 'number' ? it.price : null, tags: Array.isArray(it.tags) ? it.tags : (it.tags && typeof it.tags === 'object' ? Object.keys(it.tags).map(function (k) { return it.tags[k]; }) : []), sub: typeof it.sub === 'string' ? it.sub : '', memo: it.memo || '', done: it.done === true, excluded: it.excluded === true };
      }),
      notes: Object.keys(doc.notes || {}).map(function (id) { var n = doc.notes[id] || {}; return { id: id, date: n.date || '', title: n.title || '', body: n.body || '', fav: n.fav === true, likes: n.likes || [], comments: n.comments || [] }; }),
      dates: sortedEntries(doc.dates).map(function (d) { return { id: d.id, date: d.date || '', time: d.time || '', label: d.label || '', memo: d.memo || '', fav: d.fav === true, likes: d.likes || [], comments: d.comments || [] }; }),
      names: sortedEntries(doc.names).map(function (n) { return { id: n.id, name: n.name || '', favorite: n.favorite === true, likes: n.likes || [], comments: n.comments || [], memo: n.memo || '', hanja: asArr(n.hanja).map(function (h) { return { id: (h && h.id) || '', chars: (h && h.chars) || '', meaning: (h && h.meaning) || '' }; }), dateIds: asArr(n.dateIds).filter(function (x) { return typeof x === 'string'; }) }; }),
      highlights: typeof doc.highlights === 'string' ? doc.highlights : '',
      dueDate: typeof doc.dueDate === 'string' ? doc.dueDate : '',
      weekBase: typeof doc.weekBase === 'string' ? doc.weekBase : '',
      hospDoneAt: typeof doc.hospDoneAt === 'number' ? doc.hospDoneAt : 0,
      supportTracking: doc.supportTracking || {},
      goal: doc.goal && typeof doc.goal === 'object' ? Object.assign({}, doc.goal, { accounts: goalAccounts(doc.goal), balances: monthMap(doc.goalBalances) }) : null,
      birthDate: typeof doc.birthDate === 'string' ? doc.birthDate : '',
      growth: Object.keys(doc.growth || {}).map(function (id) { var g = doc.growth[id] || {}; return { id: id, date: g.date || '', weight: typeof g.weight === 'number' ? g.weight : null, height: typeof g.height === 'number' ? g.height : null, head: typeof g.head === 'number' ? g.head : null, memo: g.memo || '' }; }),
      careTasks: sortedEntries(doc.careTasks).map(function (t) { return { id: t.id, place: t.place || 'hosp', rel: typeof t.rel === 'number' ? t.rel : 0, all: t.all === true, text: t.text || '', why: t.why || '', link: t.link || '', done: t.done === true }; }),
      careDates: (doc.careDates && typeof doc.careDates === 'object') ? doc.careDates : {},
      vaccines: Object.keys(doc.vaccines || {}).map(function (id) { var v = doc.vaccines[id] || {}; return { id: id, date: v.date || '', place: v.place || '', who: v.who || '' }; }),
      babyLog: Object.keys(doc.babyLog || {}).map(function (id) { var e = doc.babyLog[id] || {}; return { id: id, kind: e.kind || '', t: typeof e.t === 'number' ? e.t : 0, who: e.who || '', detail: e.detail || '' }; }),
      supplies: Object.keys(doc.supplies || {}).map(function (id) { var u = doc.supplies[id] || {}; var h = u.hist ? (Array.isArray(u.hist) ? u.hist : Object.keys(u.hist).map(function (k) { return u.hist[k]; })) : []; return { id: id, name: u.name || '', open: u.open || '', pu: u.pu === 'd' ? 'd' : 'm', pn: typeof u.pn === 'number' ? u.pn : 1, by: u.by || '', at: typeof u.at === 'number' ? u.at : 0, hist: h.filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { o: x.o || '', r: x.r || '' }; }) }; }),
      supplyWarn: typeof doc.supplyWarn === 'number' ? doc.supplyWarn : 7,
      menus: sortedEntries(doc.menus).map(function (m) { return { id: m.id, name: m.name || '', cat: m.cat || '', note: m.note || '', ing: asArr(m.ing).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { n: x.n || '', q: x.q || '' }; }) }; }),
      menuCats: asArr(doc.menuCats).filter(function (t) { return typeof t === 'string'; }),
      menuSeeded: doc.menuSeeded === true,
      ledgerMemos: sortedEntries(doc.ledgerMemos).map(function (m) { return { id: m.id, title: m.title || '', budget: typeof m.budget === 'number' ? m.budget : 0, items: asArr(m.items).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { a: x.a, t: x.t || '' }; }), by: m.by || '', at: typeof m.at === 'number' ? m.at : 0 }; }),
      ledgerMemoSeeded: doc.ledgerMemoSeeded === true,
      feedPlan: doc.feedPlan && typeof doc.feedPlan === 'object' && typeof doc.feedPlan.ml === 'number' ? { ml: doc.feedPlan.ml, note: doc.feedPlan.note || '', at: typeof doc.feedPlan.at === 'number' ? doc.feedPlan.at : 0, by: doc.feedPlan.by || '' } : null,
      meals: Object.keys(doc.meals || {}).sort().map(function (d) { var m = doc.meals[d] || {}, parts = d.split('_'); return { d: parts[0], slot: parts[1] || 'dinner', menu: m.menu || '', name: m.name || '', ing: asArr(m.ing).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { n: x.n || '', q: x.q || '', st: x.st || 'have', shop: x.shop || '' }; }), by: m.by || '', at: typeof m.at === 'number' ? m.at : 0 }; }),
      shop: Object.keys(doc.shop || {}).map(function (id) { var x = doc.shop[id] || {}; return { id: id, n: x.n || '', q: x.q || '', shop: x.shop || '', done: x.done === true, by: x.by || '', at: typeof x.at === 'number' ? x.at : 0 }; }).sort(function (a, b) { return a.at - b.at || (a.id < b.id ? -1 : 1); }),
      shopStores: doc.shopStores ? asArr(doc.shopStores).filter(function (t) { return typeof t === 'string'; }) : undefined,
      anniversary: typeof doc.anniversary === 'string' ? doc.anniversary : '',
      budget: typeof doc.budget === 'number' ? doc.budget : 0,
      budgetFrom: monthMap(doc.budgetFrom),
      budgetOnly: monthMap(doc.budgetOnly),
      ledger: Object.keys(doc.ledger || {}).map(function (id) { var e = doc.ledger[id] || {}; return { id: id, date: e.date, type: e.type, amount: e.amount, cat: e.cat, text: e.text || '', who: e.who || '', pay: e.pay || '', t: typeof e.t === 'number' ? e.t : 0, src: e.src || '', rec: e.rec || '', inst: e.inst || '' }; }),
      ledgerRecs: sortedEntries(doc.ledgerRecs).map(function (r) { return { id: r.id, text: r.text || '', amount: r.amount, type: r.type, cat: r.cat || '', pay: r.pay || '', who: r.who || '', freq: r.freq, start: r.start, end: r.end || '', n: r.n || 0, gen: r.gen || 0 }; }),
      ledgerInst: sortedEntries(doc.ledgerInst).map(function (p) { return { id: p.id, text: p.text || '', total: p.total, months: p.months, cat: p.cat || '', pay: p.pay || '', who: p.who || '', start: p.start, n: p.n || 0, closed: p.closed === true }; }),
      ledgerCats: sortedEntries(doc.ledgerCats).map(function (c) { return { id: c.id, name: c.name, type: c.type, icon: c.icon || '', color: c.color || '', excl: c.excl === true, budget: typeof c.budget === 'number' ? c.budget : 0, bFrom: monthMap(c.bFrom), bOnly: monthMap(c.bOnly) }; }),
      ledgerFavs: sortedEntries(doc.ledgerFavs).map(function (f) { return { id: f.id, text: f.text || '', amount: typeof f.amount === 'number' ? f.amount : 0, type: f.type || 'out', cat: f.cat || '', pay: f.pay || '' }; }),
      ledgerPays: asArr(doc.ledgerPays).filter(function (t) { return typeof t === 'string'; }),
      ledgerWho: asArr(doc.ledgerWho).filter(function (t) { return typeof t === 'string'; }),
      events: Object.keys(doc.events || {}).map(function (id) { var e = doc.events[id] || {}; var out = { id: id, title: e.title || '', date: e.date, start: e.start || '', end: e.end || '', rep: e.rep || '', who: e.who || '', memo: e.memo || '', place: e.place || '', morePlaces: e.morePlaces || [], by: e.by || '', at: typeof e.at === 'number' ? e.at : 0, eby: e.eby || '', eat: typeof e.eat === 'number' ? e.eat : 0 }; if (e.lunar && typeof e.lunar === 'object') out.lunar = { y: e.lunar.y, m: e.lunar.m, d: e.lunar.d, leap: e.lunar.leap === true }; return out; }),
      memo: typeof doc.memo === 'string' ? doc.memo : '',
      spendTags: asArr(doc.spendTags).filter(function (t) { return typeof t === 'string'; }),
      memos: sortedEntries(doc.memos).map(function (m) { return { id: m.id, text: m.text || '', updated: typeof m.updated === 'number' ? m.updated : 0, who: m.who || '', fav: m.fav === true, likes: m.likes || [], comments: m.comments || [], tables: m.tables || [] }; }),
      supports: sortedEntries(doc.supports).map(function (x) { return { id: x.id, title: x.title || '', target: x.target || '', benefit: x.benefit || '', howto: x.howto || '', deadline: x.deadline || '', link: x.link || '', status: x.status || 'todo', memo: x.memo || '', stage: x.stage || 'birth', amount: x.amount || '', amountWon: typeof x.amountWon === 'number' ? x.amountWon : null, where: x.where || '', dueText: x.dueText || '', dueBase: x.dueBase || '', dueDays: typeof x.dueDays === 'number' ? x.dueDays : null, received: typeof x.received === 'number' ? x.received : null, useBy: x.useBy || '', spends: spendsState(x.spends) }; }),
      birthTasks: sortedEntries(doc.birthTasks).map(function (t) { return { id: t.id, stage: t.stage || 'prep', text: t.text || '', note: t.note || '', done: t.done === true, link: t.link || '', csec: t.csec === true }; }),
      picks: { gpt: (doc.picks && typeof doc.picks.gpt === 'string') ? doc.picks.gpt : '', claude: (doc.picks && typeof doc.picks.claude === 'string') ? doc.picks.claude : '' }
    };
  }

  // 달별 예산 { 'YYYY-MM': 원 } (0 = 그달 예산 없음). 키 순서를 정렬해 두어 비교가 흔들리지 않게 한다
  function monthMap(m) {
    var out = {};
    if (!m || typeof m !== 'object') return out;
    Object.keys(m).filter(function (k) { return /^\d{4}-\d{2}$/.test(k) && typeof m[k] === 'number' && isFinite(m[k]) && m[k] >= 0; }).sort().forEach(function (k) { out[k] = m[k]; });
    return out;
  }
  function isEmptyDoc(doc) {
    return !doc || (!Object.keys(doc.categories || {}).length && !Object.keys(doc.items || {}).length && !Object.keys(doc.notes || {}).length && !Object.keys(doc.dates || {}).length && !Object.keys(doc.names || {}).length && !Object.keys(doc.supports || {}).length && !Object.keys(doc.memos || {}).length && !Object.keys(doc.ledger || {}).length && !Object.keys(doc.birthTasks || {}).length && !Object.keys(doc.growth || {}).length && !Object.keys(doc.babyLog || {}).length && !Object.keys(doc.vaccines || {}).length && !Object.keys(doc.careTasks || {}).length && !Object.keys(doc.events || {}).length && !Object.keys(doc.supplies || {}).length && !Object.keys(doc.menus || {}).length && !Object.keys(doc.meals || {}).length && !Object.keys(doc.shop || {}).length && !Object.keys(doc.ledgerMemos || {}).length && !doc.birthDate && !doc.highlights && !doc.memo && !doc.dueDate && !doc.anniversary && !(doc.picks && (doc.picks.gpt || doc.picks.claude)));
  }

  // Multi-path update: only entities that changed, null for removed ones.
  function diff(prev, next) {
    var updates = {};
    prev = prev || { categories: {}, items: {}, notes: {}, highlights: '' };
    ['categories', 'items', 'notes', 'dates', 'names', 'supports', 'memos', 'ledger', 'ledgerCats', 'ledgerFavs', 'ledgerRecs', 'ledgerInst', 'birthTasks', 'growth', 'babyLog', 'vaccines', 'careTasks', 'events', 'supplies', 'menus', 'meals', 'shop', 'ledgerMemos'].forEach(function (group) {
      var a = prev[group] || {}, b = next[group] || {};
      Object.keys(b).forEach(function (id) {
        if (!a[id] || JSON.stringify(a[id]) !== JSON.stringify(b[id])) updates[group + '/' + id] = b[id];
      });
      Object.keys(a).forEach(function (id) { if (!b[id]) updates[group + '/' + id] = null; });
    });
    if ((prev.highlights || '') !== (next.highlights || '')) updates.highlights = next.highlights || '';
    if ((prev.dueDate || '') !== (next.dueDate || '')) updates.dueDate = next.dueDate || '';
    if ((prev.weekBase || '') !== (next.weekBase || '')) updates.weekBase = next.weekBase || '';
    if ((prev.hospDoneAt || 0) !== (next.hospDoneAt || 0)) updates.hospDoneAt = next.hospDoneAt || 0;
    // 월별 경로로 저장해 다른 기기의 과거 기록을 덮어쓰지 않는다. 0원도 유효하다.
    var balances = next.goalBalances || {}, oldBalances = prev.goalBalances || {};
    Object.keys(balances).forEach(function (m) {
      if (balances[m] !== oldBalances[m]) updates['goalBalances/' + m] = balances[m];
    });
    Object.keys(oldBalances).forEach(function (m) {
      if (balances[m] === undefined) updates['goalBalances/' + m] = null;
    });
    var oldTracking = prev.supportTracking || {}, tracking = next.supportTracking || {};
    Object.keys(tracking).forEach(function (key) {
      if (tracking[key] !== oldTracking[key]) updates['supportTracking/' + key] = tracking[key];
    });
    Object.keys(oldTracking).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(tracking, key)) updates['supportTracking/' + key] = null;
    });
    var oldGoal = prev.goal, newGoal = next.goal;
    if (!oldGoal || !newGoal) {
      if (oldGoal !== newGoal) updates.goal = newGoal || null;
    } else {
      ['title', 'target', 'current', 'due', 'updated'].forEach(function (key) {
        if (oldGoal[key] !== newGoal[key]) updates['goal/' + key] = newGoal[key];
      });
      if (JSON.stringify(asArr(oldGoal.accountOrder)) !== JSON.stringify(newGoal.accountOrder)) {
        updates['goal/accountOrder'] = newGoal.accountOrder;
      }
      var oldAccounts = oldGoal.accounts || {};
      // Convert legacy arrays once. Later changes address accounts by ID, regardless of display order.
      if (!oldGoal.accountOrder && Object.keys(oldAccounts).some(function (key) { return key.indexOf('a-') !== 0; })) {
        updates['goal/accounts'] = newGoal.accounts;
      } else {
        Object.keys(newGoal.accounts).forEach(function (key) {
          var oldAccount = oldAccounts[key], account = newGoal.accounts[key], path = 'goal/accounts/' + key;
          if (!oldAccount) updates[path] = account;
          else Object.keys(account).forEach(function (field) {
            if (account[field] !== oldAccount[field]) updates[path + '/' + field] = account[field];
          });
        });
        Object.keys(oldAccounts).forEach(function (key) {
          if (!newGoal.accounts[key]) updates['goal/accounts/' + key] = null;
        });
      }
    }
    if ((prev.birthDate || '') !== (next.birthDate || '')) updates.birthDate = next.birthDate || '';
    if (JSON.stringify(prev.careDates || null) !== JSON.stringify(next.careDates || null)) updates.careDates = next.careDates || null;
    if ((prev.anniversary || '') !== (next.anniversary || '')) updates.anniversary = next.anniversary || '';
    if ((prev.budget || 0) !== (next.budget || 0)) updates.budget = next.budget || 0;
    if (JSON.stringify(prev.budgetFrom || null) !== JSON.stringify(next.budgetFrom || null)) updates.budgetFrom = next.budgetFrom || null;
    if (JSON.stringify(prev.budgetOnly || null) !== JSON.stringify(next.budgetOnly || null)) updates.budgetOnly = next.budgetOnly || null;
    if ((prev.supplyWarn || 7) !== (next.supplyWarn || 7)) updates.supplyWarn = next.supplyWarn || 7;
    if (JSON.stringify(prev.menuCats || null) !== JSON.stringify(next.menuCats || null)) updates.menuCats = next.menuCats || null;
    if (JSON.stringify(prev.shopStores || null) !== JSON.stringify(next.shopStores || null)) updates.shopStores = next.shopStores || null;
    if (!!prev.menuSeeded !== !!next.menuSeeded) updates.menuSeeded = !!next.menuSeeded;
    if (!!prev.ledgerMemoSeeded !== !!next.ledgerMemoSeeded) updates.ledgerMemoSeeded = !!next.ledgerMemoSeeded;
    if (JSON.stringify(prev.feedPlan || null) !== JSON.stringify(next.feedPlan || null)) updates.feedPlan = next.feedPlan || null;
    if ((prev.memo || '') !== (next.memo || '')) updates.memo = next.memo || '';
    if (JSON.stringify(prev.spendTags || null) !== JSON.stringify(next.spendTags || null)) updates.spendTags = next.spendTags || null;
    if (JSON.stringify(prev.ledgerPays || null) !== JSON.stringify(next.ledgerPays || null)) updates.ledgerPays = next.ledgerPays || null;
    if (JSON.stringify(prev.ledgerWho || null) !== JSON.stringify(next.ledgerWho || null)) updates.ledgerWho = next.ledgerWho || null;
    if (JSON.stringify(prev.picks || {}) !== JSON.stringify(next.picks || {})) updates.picks = next.picks || { gpt: '', claude: '' };
    if (prev.version !== next.version) updates.version = next.version;
    return updates;
  }

  /* ---------- adapters ---------- */
  function mockAdapter() {
    var channel = ('BroadcastChannel' in window) ? new BroadcastChannel('birth-bag-checklist-mock') : null;
    function readAll() { try { return JSON.parse(window.localStorage.getItem(MOCK_KEY) || '{}'); } catch (e) { return {}; } }
    function writeAll(all) { window.localStorage.setItem(MOCK_KEY, JSON.stringify(all)); }
    function applyUpdates(doc, updates) {
      doc = doc || { version: 1, categories: {}, items: {}, notes: {}, highlights: '' };
      Object.keys(updates).forEach(function (path) {
        var parts = path.split('/');
        var last = parts.pop(), parent = doc;
        parts.forEach(function (part) { parent[part] = parent[part] || {}; parent = parent[part]; });
        if (updates[path] === null) delete parent[last];
        else parent[last] = updates[path];
      });
      return doc;
    }
    return {
      get: function (roomId) { return Promise.resolve(readAll()[roomId] || null); },
      update: function (roomId, updates) {
        var all = readAll();
        all[roomId] = applyUpdates(all[roomId], updates);
        writeAll(all);
        if (channel) channel.postMessage({ roomId: roomId });
        if (this._cb && this._room === roomId) this._cb(all[roomId]);
        return Promise.resolve();
      },
      subscribe: function (roomId, cb) {
        var self = this;
        self._cb = cb; self._room = roomId;
        var fire = function () { cb(readAll()[roomId] || null); };
        var bcHandler = function (e) { if (e.data && e.data.roomId === roomId) fire(); };
        var storageHandler = function (e) { if (e.key === MOCK_KEY) fire(); };
        if (channel) channel.addEventListener('message', bcHandler);
        window.addEventListener('storage', storageHandler); // fires in OTHER tabs on localStorage change
        fire();
        return function () {
          if (channel) channel.removeEventListener('message', bcHandler);
          window.removeEventListener('storage', storageHandler);
          self._cb = null;
        };
      },
      onConnection: function (cb) { cb(true); return function () {}; },
      pushActivity: function (roomId, entry) {
        var all = readAll();
        var doc = all[roomId] || (all[roomId] = { version: 1, categories: {}, items: {}, notes: {}, highlights: '' });
        doc.activity = doc.activity || {};
        doc.activity['a' + entry.t + Math.random().toString(36).slice(2, 6)] = entry;
        var keys = Object.keys(doc.activity).sort();
        while (keys.length > 120) delete doc.activity[keys.shift()];
        writeAll(all);
        if (channel) channel.postMessage({ roomId: roomId, activity: true });
        if (this._acb && this._aroom === roomId) this._acb(activityList(doc.activity));
        return Promise.resolve();
      },
      subscribeActivity: function (roomId, cb) {
        var self = this; self._acb = cb; self._aroom = roomId;
        var fire = function () { var d = readAll()[roomId]; cb(activityList(d && d.activity)); };
        var bc = function (e) { if (e.data && e.data.roomId === roomId) fire(); };
        var sh = function (e) { if (e.key === MOCK_KEY) fire(); };
        if (channel) channel.addEventListener('message', bc);
        window.addEventListener('storage', sh);
        fire();
        return function () { if (channel) channel.removeEventListener('message', bc); window.removeEventListener('storage', sh); self._acb = null; };
      }
    };
  }

  function activityList(map) {
    return Object.keys(map || {}).map(function (k) { return map[k]; }).filter(function (a) { return a && typeof a.t === 'number'; }).sort(function (a, b) { return a.t - b.t; }).slice(-100);
  }

  function firebaseAdapter() {
    var base = 'https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/';
    var loading;
    function ready() {
      if (loading) return loading;
      var modules = [import(base + 'firebase-app.js'), import(base + 'firebase-database.js')];
      if (authRequired) modules.push(import(base + 'firebase-auth.js'));
      loading = Promise.all(modules).then(function (mods) {
        var appMod = mods[0], dbMod = mods[1], authMod = mods[2];
        var fbApp = appMod.initializeApp(config), db = dbMod.getDatabase(fbApp);
        var bundle = { db: db, m: dbMod };
        if (!authMod) return bundle;
        bundle.auth = authMod.getAuth(fbApp);
        bundle.authModule = authMod;
        return bundle.auth.authStateReady().then(function () {
          signedIn = !!bundle.auth.currentUser;
          return bundle;
        });
      }).catch(function (err) {
        var error = new Error('가족 공유 서버에 연결하지 못했어요. 네트워크를 확인해 주세요.');
        error.code = 'SDK_LOAD'; error.cause = err;
        loading = null;
        throw error;
      });
      return loading;
    }
    function roomRef(fb, roomId) { return fb.m.ref(fb.db, 'rooms/' + roomId); }
    return {
      signIn: function (email, password) {
        return ready().then(function (fb) {
          return fb.authModule.signInWithEmailAndPassword(fb.auth, email, password);
        });
      },
      signOut: function () {
        return ready().then(function (fb) { return fb.authModule.signOut(fb.auth); });
      },
      sendPasswordReset: function (email) {
        return ready().then(function (fb) { return fb.authModule.sendPasswordResetEmail(fb.auth, email); });
      },
      requireAuth: function () {
        return ready().then(function (fb) {
          if (fb.auth.currentUser) return;
          var error = new Error('가족 공유에 로그인해 주세요.');
          error.code = 'AUTH_REQUIRED';
          throw error;
        });
      },
      get: function (roomId) {
        return ready().then(function (fb) { return fb.m.get(roomRef(fb, roomId)); }).then(function (snap) { return snap.exists() ? snap.val() : null; });
      },
      update: function (roomId, updates) {
        return ready().then(function (fb) { return fb.m.update(roomRef(fb, roomId), updates); });
      },
      subscribe: function (roomId, cb, onError) {
        var off = null, cancelled = false;
        ready().then(function (fb) {
          if (cancelled) return;
          off = fb.m.onValue(roomRef(fb, roomId), function (snap) { cb(snap.exists() ? snap.val() : null); }, function (err) { if (onError) onError(err); });
        }, function (err) { if (onError) onError(err); });
        return function () { cancelled = true; if (off) off(); };
      },
      onConnection: function (cb) {
        var off = null, cancelled = false;
        ready().then(function (fb) {
          if (cancelled) return;
          off = fb.m.onValue(fb.m.ref(fb.db, '.info/connected'), function (snap) { cb(snap.val() === true); });
        }, function () { cb(false); });
        return function () { cancelled = true; if (off) off(); };
      },
      pushActivity: function (roomId, entry) {
        return ready().then(function (fb) {
          var aref = fb.m.ref(fb.db, 'rooms/' + roomId + '/activity');
          return fb.m.push(aref, entry).then(function () {
            // keep the log bounded: drop oldest beyond 120
            return fb.m.get(fb.m.query(aref, fb.m.orderByKey())).then(function (snap) {
              var keys = []; snap.forEach(function (c) { keys.push(c.key); });
              if (keys.length <= 120) return;
              var upd = {}; keys.slice(0, keys.length - 100).forEach(function (k) { upd[k] = null; });
              return fb.m.update(aref, upd);
            });
          });
        });
      },
      subscribeActivity: function (roomId, cb) {
        var off = null, cancelled = false;
        ready().then(function (fb) {
          if (cancelled) return;
          var q = fb.m.query(fb.m.ref(fb.db, 'rooms/' + roomId + '/activity'), fb.m.limitToLast(100));
          off = fb.m.onValue(q, function (snap) { cb(activityList(snap.exists() ? snap.val() : {})); }, function () { cb([]); });
        }, function () { cb([]); });
        return function () { cancelled = true; if (off) off(); };
      }
    };
  }

  /* ---------- room lifecycle ---------- */
  var offConnection = null;
  var offActivity = null;
  var wasOnline = null;

  function attach(roomId) {
    detach();
    sync.roomId = roomId;
    storeRoom(roomId);
    setUrlRoom(roomId);
    setStatus('connecting');
    sync.unsubscribe = sync.adapter.subscribe(roomId, function (doc) {
      sync.lastDoc = doc ? JSON.parse(JSON.stringify(doc)) : null;
      sync.lastSyncedAt = new Date();
      if (doc && !isEmptyDoc(doc)) app.applyRemote(stateFromDoc(doc));
      if (sync.status !== 'offline') setStatus('online');
      else emit();
    }, function (err) {
      setStatus('error', errText(err, '연결 오류: '), errCode(err));
    });
    if (app.setActivity && sync.adapter.subscribeActivity) {
      offActivity = sync.adapter.subscribeActivity(roomId, function (list) { app.setActivity(list); });
    }
    clearOldActivityOnce(roomId);
    offConnection = sync.adapter.onConnection(function (online) {
      if (wasOnline === online) return;
      wasOnline = online;
      if (!online) setStatus('offline', '오프라인입니다. 변경은 기기에 저장되고 연결되면 자동으로 올라갑니다.');
      else if (sync.status === 'offline') setStatus('online');
    });
  }

  // 홈의 '최근 변경' 칸을 없애면서 그동안 쌓인 변경 기록을 방마다 한 번 비운다.
  // (새 변경은 계속 기록된다: 앱을 보는 중에 가족의 변경을 알림 문구로 띄우는 데 쓴다)
  var ACTIVITY_CLEARED_KEY = 'birth-bag-checklist:activity-cleared';
  function clearOldActivityOnce(roomId) {
    var done = {};
    try { done = JSON.parse(window.localStorage.getItem(ACTIVITY_CLEARED_KEY) || '{}') || {}; } catch (e) { done = {}; }
    if (done[roomId]) return;
    sync.adapter.update(roomId, { activity: null }).then(function () {
      done[roomId] = true;
      try { window.localStorage.setItem(ACTIVITY_CLEARED_KEY, JSON.stringify(done)); } catch (e) { /* ignore */ }
    }, function () { /* 다음에 연결될 때 다시 시도 */ });
  }

  function detach() {
    if (sync.unsubscribe) { sync.unsubscribe(); sync.unsubscribe = null; }
    if (offActivity) { offActivity(); offActivity = null; if (app.setActivity) app.setActivity([]); }
    if (offConnection) { offConnection(); offConnection = null; }
    wasOnline = null;
  }

  function pushFull(roomId) {
    var next = docFromState(app.getState());
    sync.lastDoc = next;
    return sync.adapter.update(roomId, diff(null, next));
  }

  function createRoom() {
    if (authRequired) return Promise.reject(new Error('관리자가 승인한 가족 방 코드를 입력해 주세요.'));
    if (!configured) return Promise.reject(new Error('unconfigured'));
    var id = randomId(24);
    setStatus('connecting');
    return pushFull(id).then(function () {
      attach(id);
      return id;
    }, function (err) {
      setStatus('error', errText(err, '공유 링크를 만들지 못했습니다: '), errCode(err));
      throw err;
    });
  }

  // Joins an existing room. Remote wins when it has data; an empty room receives this device's list.
  function joinRoom(id, opts) {
    opts = opts || {};
    var roomId = extractRoomId(id);
    if (!roomId) return Promise.reject(new Error('invalid'));
    if (!configured) return Promise.reject(new Error('unconfigured'));
    setStatus('connecting');
    // 지난번에 서버에 못 올린 변경(오프라인 중 종료 등)이 있으면 먼저 올린 뒤 받는다 → 서버 내용이 로컬 변경을 덮어쓰지 않는다.
    var queued = pendingFor(roomId);
    if (authRequired) requestedRoom = roomId;
    var pre = authRequired ? sync.adapter.requireAuth() : Promise.resolve();
    return pre.then(function () {
      if (queued) return sync.adapter.update(roomId, queued).then(function () { clearPending(roomId, queued); });
    }).then(function () { return sync.adapter.get(roomId); }).then(function (doc) {
      if (isEmptyDoc(doc)) {
        if (opts.silent && !app.isPristine()) {
          // 이 기기가 쓰던 방인데 서버에 내용이 없다 = 방이 지워졌을 가능성. 조용히 재생성하지 않고 묻는다.
          var go = window.confirm('공유 방에 저장된 목록이 없습니다. 방이 지워졌거나 비워졌을 수 있어요.\n이 기기의 현재 목록으로 이 방을 다시 시작할까요?\n(취소하면 공유를 끊고 이 기기 기록만 유지합니다.)');
          if (!go) { storeRoom(null); setUrlRoom(null); setStatus('off'); return null; }
        }
        return pushFull(roomId).then(function () { attach(roomId); return roomId; });
      }
      var remoteState = stateFromDoc(doc);
      var local = app.getState();
      var same = JSON.stringify(app.normalize(remoteState)) === JSON.stringify(local);
      if (!same && !opts.silent && !app.isPristine()) {
        var ok = window.confirm('이 공유 링크에는 이미 목록(분류 ' + remoteState.categories.length + '개, 준비물 ' + remoteState.items.length + '개, 진료 메모 ' + remoteState.notes.length + '개' + (remoteState.ledger && remoteState.ledger.length ? ', 가계부 ' + remoteState.ledger.length + '건' : '') + ')이 있습니다.\n이 기기의 현재 목록' + (local.ledger && local.ledger.length ? '(가계부 ' + local.ledger.length + '건 포함)' : '') + '을 그 목록으로 교체하고 함께 사용할까요?\n(취소하면 참여하지 않습니다. 현재 목록은 백업 메뉴에서 먼저 내보낼 수 있습니다.)');
        if (!ok) { setStatus('off'); return null; }
      }
      sync.lastDoc = JSON.parse(JSON.stringify(doc));
      app.applyRemote(remoteState);
      attach(roomId);
      return roomId;
    }, function (err) {
      setStatus('error', errText(err, '연결 오류: '), errCode(err));
      throw err;
    });
  }

  function leaveRoom() {
    requestedRoom = '';
    detach();
    sync.roomId = null;
    sync.lastDoc = null;
    storeRoom(null);
    setUrlRoom(null);
    setStatus('off');
  }

  function extractRoomId(input) {
    var s = String(input || '').trim();
    if (validRoomId(s)) return s;
    try { var u = new URL(s); var r = u.searchParams.get('room'); if (validRoomId(r)) return r; } catch (e) { /* not a url */ }
    var m = s.match(/room=([a-z0-9]{20,40})/);
    return m ? m[1] : null;
  }

  /* ---------- local change -> remote ---------- */
  app.onChange(function (state) {
    if (!sync.roomId || !sync.adapter) return;
    var next = docFromState(state);
    var updates = diff(sync.lastDoc, next);
    if (!Object.keys(updates).length) return;
    sync.lastDoc = next;
    var room = sync.roomId;
    var queued = pendingFor(room);
    if (queued && Object.keys(updates).some(function (key) {
      return key.indexOf('goal/') === 0 && Object.keys(queued).some(function (old) { return key.indexOf(old + '/') === 0; });
    })) {
      Object.keys(updates).forEach(function (key) { if (key.indexOf('goal/') === 0) delete updates[key]; });
      updates.goal = next.goal;
    }
    addPending(room, updates);
    sync.adapter.update(room, updates).then(function () {
      clearPending(room, updates);
      sync.lastSyncedAt = new Date();
      emit();
    }, function (err) {
      setStatus('error', errText(err, '저장을 서버에 올리지 못했습니다: '), errCode(err));
    });
  });

  /* ---------- public API ---------- */
  window.ChecklistSync = {
    getState: publicState,
    onStatus: function (cb) { sync.listeners.push(cb); },
    createRoom: createRoom,
    signIn: function (email, password) {
      if (!authRequired || !sync.adapter) return Promise.reject(new Error('가족 계정 설정을 확인해 주세요.'));
      return sync.adapter.signIn(email, password).then(function () {
        signedIn = true;
        var room = requestedRoom || readStoredRoom();
        if (room) return joinRoom(room, { silent: room === readStoredRoom() });
        setStatus('off');
        return null;
      });
    },
    sendPasswordReset: function (email) {
      if (!authRequired || !sync.adapter) return Promise.reject(new Error('가족 계정 설정을 확인해 주세요.'));
      return sync.adapter.sendPasswordReset(email);
    },
    signOut: function () {
      if (!authRequired || !sync.adapter) return Promise.resolve();
      return sync.adapter.signOut().then(function () {
        signedIn = false;
        leaveRoom();
      });
    },
    joinRoom: joinRoom,
    leaveRoom: leaveRoom,
    extractRoomId: extractRoomId,
    // 웹 푸시 구독: rooms/<방>/push/<기기> (GitHub Actions가 읽어서 알림을 보낸다)
    savePush: function (id, data) {
      if (!sync.roomId || !sync.adapter) return Promise.reject(new Error('NO_ROOM'));
      var u = {}; u['push/' + id] = data; return sync.adapter.update(sync.roomId, u);
    },
    removePush: function (id) {
      if (!sync.roomId || !sync.adapter) return Promise.resolve();
      var u = {}; u['push/' + id] = null; return sync.adapter.update(sync.roomId, u);
    },
    logActivity: function (entry) {
      if (!sync.roomId || !sync.adapter || !sync.adapter.pushActivity) return;
      var who = (app.getDeviceName ? app.getDeviceName() : '') || '나';
      var e = { t: Date.now(), who: String(who).slice(0, 12), kind: String(entry.kind || '').slice(0, 20), text: String(entry.text || '').slice(0, 120) };
      sync.adapter.pushActivity(sync.roomId, e).catch(function () { /* best-effort */ });
    }
  };

  /* ---------- init ---------- */
  if (configured) {
    sync.adapter = useMock ? mockAdapter() : firebaseAdapter();
    var fromUrl = extractRoomId(params.get('room') || '');
    var stored = readStoredRoom();
    var roomId = fromUrl || stored;
    if (roomId) {
      // A room this device already joined reconnects silently; a new link asks before replacing local data.
      // 앱 상태(app.js init)가 준비된 뒤에 참여한다(즉시 응답하는 어댑터에서도 안전).
      var startJoin = function () { joinRoom(roomId, { silent: roomId === stored }).catch(function (err) {
        // 상태가 아직 '연결 중'이면 처리 도중 예외가 난 것 → 사용자에게 오류로 보여준다
        if (sync.status === 'connecting') setStatus('error', errText(err, '연결 오류: '), errCode(err));
        window.__syncInitError = err;
      }); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startJoin); else startJoin();
    }
  } else if (params.get('room')) {
    setStatus('unconfigured', '공유 링크가 있지만 이 사이트에 Firebase 설정이 없습니다.');
  }
  // 오프라인으로 시작해 Firebase 스크립트를 못 받은 경우: 인터넷이 돌아오면 자동으로 다시 연결
  window.addEventListener('online', function () {
    if (!configured || useMock) return;
    if (sync.status === 'error' && sync.errorCode === 'SDK_LOAD') {
      sync.adapter = firebaseAdapter();
      var r = sync.roomId || readStoredRoom();
      if (r) joinRoom(r, { silent: true }).catch(function () { /* status already set */ });
    }
  });
  emit();
})();
