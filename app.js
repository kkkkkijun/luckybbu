/* 출산가방 체크리스트 - vanilla JS, localStorage only */
(function () {
  'use strict';

  var STORAGE_KEY = 'birth-bag-checklist';
  var UI_KEY = 'birth-bag-checklist:ui';
  var DATA_VERSION = 1;
  var UNDO_MS = 8000;
  var ICON_PRESETS = ['🧳', '🛏️', '👶🏻', '🤱🏻', '🍼', '🧸', '🏥', '🎒', '🧴', '👕', '📄', '✨'];
  var ICON_MAX = 16; // UTF-16 code units; enough for one multi-codepoint emoji
  var NOTE_MAX = 5000;
  var HIGHLIGHT_MAX = 2000;
  var PICK_MAX = 8000;
  var PICK_KEYS = ['gpt', 'claude'];
  var DATE_LABEL_MAX = 30, DATE_MEMO_MAX = 500, DATE_TIME_MAX = 30;
  var NAME_MAX = 30, NAME_MEMO_MAX = 500, HANJA_CHARS_MAX = 20, HANJA_MEANING_MAX = 120;
  var MEMO_MAX = 5000;
  var SUPPORT_STATUS = ['todo', 'applied', 'received', 'na'];
  var SUPPORT_STATUS_LABEL = { todo: '확인 전', applied: '신청함', received: '받음', na: '해당 없음' };
  var SUPPORT_STAGES = ['now', 'birth', 'monthly', 'local'];
  var SUPPORT_STAGE_LABEL = { now: '지금 · 임신 중', birth: '출산 직후 · 60일 안', monthly: '매달 받는 것', local: '우리 지역 (서울 마포구)' };
  var SUPPORT_DUE_BASE = ['', 'due', 'birth'];
  // 화면: portal(luckybbu 첫 화면) · ledger(가계부) · 나머지는 이도로그 공간
  // 화면에서 숨긴 공간(데이터는 그대로 보관·동기화): 출산 당일 · 택일 · 작명
  var HIDDEN_VIEWS = ['birthday', 'picks', 'names'];
  function shownView(v) { return HIDDEN_VIEWS.indexOf(v) !== -1 ? 'home' : v; }
  var VIEWS = ['portal', 'ledger', 'calendar', 'home', 'checklist', 'notes', 'picks', 'names', 'settings', 'supports', 'memos', 'birthday', 'growth', 'babylog', 'feeding', 'vaccine', 'pediatric-er', 'supplies', 'yun'];
  // 이도로그 분류는 '출산'·'육아' 묶음으로 나뉜다. 예전 데이터는 이름으로 한 번 정한다.
  var GROUPS = ['birth', 'baby'];
  function defaultGroupFor(name) { var n = String(name || ''); if (/맞이|의류|출산|병원|조리원/.test(n)) return 'birth'; return /육아|이유식|예방접종|성장/i.test(n) ? 'baby' : 'birth'; }
  // 가계부
  var LEDGER_PAYS = { card: '카드', cash: '현금', bank: '계좌' }; // 예전 결제 값 → 이름
  var LEDGER_TEXT_MAX = 60, LEDGER_MAX = 30000, LC_NAME_MAX = 12, LP_NAME_MAX = 20;
  // 분류 아이콘(선 아이콘, 24px 기준)
  var LC_ICONS = {
    utensils: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7',
    cake: 'M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3',
    cart: 'M8 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM19 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM2 2h2l2.7 12.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 1.9-1.6L22 7H5.1',
    coffee: 'M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1',
    music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    heart: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z',
    bus: 'M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2s-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3M7 18h7M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM18 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12',
    home: 'M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM9 22V12h6v10',
    gift: 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z',
    mail: 'M3 6h18v12H3zM3 6l9 7 9-7',
    med: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 7h18v13H3zM12 10.5v6M9 13.5h6',
    brief: 'M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18',
    phone: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM11 18h2',
    plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
    book: 'M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z',
    laptop: 'M4 5h16v10H4zM2 19h20',
    card: 'M2 6h20v12H2zM2 10h20M6 14.5h4',
    piggy: 'M19 9.5c-.6-2.5-3.3-4.5-7-4.5-4.4 0-7 2.7-7 5.5 0 1.7.8 3 2 4V18h3v-2h4v2h3v-3.2c.9-.6 1.6-1.4 1.9-2.3H21v-3zM15.5 9.5h.01M2 9a2 2 0 0 0 3 1.5',
    receipt: 'M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2ZM8 9h8M8 13h6',
    user: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    apple: 'M12 6.5C10 5 6 5.5 5 9c-1 3.5 1 9 3.5 11 1.5 1 2.5 0 3.5 0s2 1 3.5 0c2.5-2 4.5-7.5 3.5-11-1-3.5-5-4-7-2.5ZM12 6.5c0-2 1-3.5 3-4',
    wallet: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4',
    coin: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM15 9h-4.5a1.5 1.5 0 0 0 0 3h3a1.5 1.5 0 0 1 0 3H9M12 7v10',
    car: 'M3 13l2-6h14l2 6v4H3zM6 17v2M18 17v2M7 13.5h.01M17 13.5h.01',
    smile: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01',
    baby: 'M9 12h.01M15 12h.01M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1',
    paw: 'M11 5.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM17 5.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM21 10.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7 10.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8.5 14.5c1-2 2-3 3.5-3s2.5 1 3.5 3c1 2 1.5 3 0 4.5s-2.5 0-3.5 0-2 1.5-3.5 0 -1-2.5 0-4.5Z',
    shirt: 'M20.4 3.5 16 2a4 4 0 0 1-8 0L3.6 3.5a2 2 0 0 0-1.3 2.2l.6 3.5a1 1 0 0 0 1 .8H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.2a1 1 0 0 0 1-.8l.6-3.5a2 2 0 0 0-1.4-2.2Z',
    beer: 'M17 11h1a3 3 0 0 1 0 6h-1M9 12v6M13 12v6M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8M5 8a2.5 2.5 0 0 1 0-5c1 0 1.5.5 2.5.5S9.5 2 11 2s2 1.5 3 1.5 1.5-.5 2.5-.5a2.5 2.5 0 0 1 0 5Z',
    church: 'M12 2v4M10 4h4M6 22V12l6-5 6 5v10M10 22v-5h4v5M3 22h18',
    tag: 'M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4ZM7.5 7.5h.01'
  };
  var LC_COLORS = ['#86CF98', '#A3DA6C', '#5DC6A2', '#7DBB8C', '#58C3D3', '#5B9BD3', '#4F86AE', '#7AA0AB', '#78ABB1', '#A2A2E8', '#977E9C', '#C287C1', '#D9798F', '#EE979C', '#E06B6B', '#CF605D', '#C25F78', '#E1925F', '#C08876', '#E3CC72', '#E3D477', '#BDBDBD'];
  // 기본 분류: 위플 가계부와 같은 이름·순서·색 [이름, 아이콘, 색, 종류, 지출 합계에서 빼기]
  var LC_DEFAULTS = [
    ['식비', 'utensils', '#86CF98'], ['간식비', 'cake', '#4F86AE'], ['생필품', 'cart', '#E1925F'], ['카페', 'coffee', '#7AA0AB'], ['문화생활', 'music', '#D9798F'],
    ['가족', 'heart', '#A3DA6C'], ['교통비', 'bus', '#E06B6B'], ['미용', 'scissors', '#5DC6A2'], ['주거비', 'home', '#C08876'], ['품위유지', 'gift', '#A2A2E8'],
    ['경조사', 'mail', '#5DC6A2'], ['의료/건강', 'med', '#7DBB8C'], ['회사', 'brief', '#E3D477'], ['통신비', 'phone', '#E3D477'], ['여행', 'plane', '#5B9BD3'],
    ['자기계발', 'book', '#977E9C'], ['구독료', 'laptop', '#C287C1'], ['기타', 'card', '#E1925F'], ['저축', 'piggy', '#E3CC72', 'out', true], ['잔액조정', 'receipt', '#CF605D', 'out', true],
    ['카드대금', 'card', '#C25F78', 'out', true], ['오빠', 'user', '#78ABB1'], ['축복이', 'heart', '#58C3D3'], ['윤서', 'apple', '#EE979C'],
    ['월급', 'wallet', '#5B9BD3', 'in'], ['용돈', 'coin', '#E3CC72', 'in']
  ];
  var LC_DEFAULT_LIST = (function () {
    var n = { out: 0, 'in': 0 };
    return LC_DEFAULTS.map(function (d) {
      var type = d[3] || 'out'; n[type] += 1;
      return { id: (type === 'in' ? 'i' : 'o') + (n[type] < 10 ? '0' : '') + n[type], name: d[0], type: type, icon: d[1], color: d[2], excl: !!d[4] };
    });
  })();
  var LP_DEFAULTS = ['현대카드', '현금', '계좌'];
  function normalizeLedger(raw) {
    var out = [], seen = {};
    listOf(raw).forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      var id = typeof e.id === 'string' ? e.id.trim().replace(/[.#$\[\]\/]/g, '_') : ''; // Firebase 키에 못 쓰는 글자
      var amount = typeof e.amount === 'number' && isFinite(e.amount) ? Math.round(e.amount) : NaN;
      var date = typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : '';
      if (!id || seen[id] || !date || !(amount > 0) || amount > PRICE_MAX) return; // broken entries are dropped
      seen[id] = true;
      var type = e.type === 'in' ? 'in' : 'out';
      var cat = typeof e.cat === 'string' ? e.cat.trim().slice(0, LC_NAME_MAX) : '';
      var pay = typeof e.pay === 'string' ? (LEDGER_PAYS[e.pay] || e.pay.trim().slice(0, LP_NAME_MAX)) : '';
      out.push({ id: id, date: date, type: type, amount: amount, cat: cat || '기타',
        text: typeof e.text === 'string' ? e.text.trim().slice(0, LEDGER_TEXT_MAX) : '',
        who: typeof e.who === 'string' ? e.who.trim().slice(0, 12) : '',
        pay: pay, t: typeof e.t === 'number' ? e.t : 0, src: typeof e.src === 'string' ? e.src.slice(0, 24) : '',
        rec: typeof e.rec === 'string' ? e.rec.slice(0, 40) : '', inst: typeof e.inst === 'string' ? e.inst.slice(0, 40) : '' });
    });
    // 기기·서버가 같은 순서를 갖도록 적은 시각 → id 순으로 둔다
    out.sort(function (a, b) { return (a.t - b.t) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return out.slice(0, LEDGER_MAX);
  }
  function normalizeLedgerCats(raw) {
    var out = [], seen = {}, names = {};
    listOf(raw).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var id = typeof c.id === 'string' ? c.id.trim().replace(/[.#$\[\]\/]/g, '_') : '';
      var type = c.type === 'in' ? 'in' : 'out';
      var name = typeof c.name === 'string' ? c.name.trim().slice(0, LC_NAME_MAX) : '';
      if (!id || seen[id] || !name || names[type + ':' + name]) return;
      seen[id] = true; names[type + ':' + name] = true;
      out.push({ id: id, name: name, type: type, icon: LC_ICONS[c.icon] ? c.icon : 'tag',
        color: typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#BDBDBD', excl: type === 'out' && c.excl === true,
        budget: typeof c.budget === 'number' && c.budget > 0 && isFinite(c.budget) ? Math.min(Math.round(c.budget), PRICE_MAX) : 0,
        bFrom: foldOnly(typeof c.budget === 'number' && c.budget > 0 && isFinite(c.budget) ? Math.min(Math.round(c.budget), PRICE_MAX) : 0, c.bFrom, c.bOnly), bOnly: {} });
    });
    return out.slice(0, 80);
  }
  function normalizeLedgerRecs(raw) {
    var out = [], seen = {};
    listOf(raw).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      var id = typeof r.id === 'string' ? r.id.trim().replace(/[.#$\[\]\/]/g, '_') : '';
      var amount = typeof r.amount === 'number' && isFinite(r.amount) ? Math.round(r.amount) : 0;
      var start = typeof r.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.start) ? r.start : '';
      if (!id || seen[id] || !(amount > 0) || amount > PRICE_MAX || !start) return;
      seen[id] = true;
      out.push({ id: id, text: typeof r.text === 'string' ? r.text.trim().slice(0, LEDGER_TEXT_MAX) : '', amount: amount, type: r.type === 'in' ? 'in' : 'out',
        cat: typeof r.cat === 'string' ? r.cat.trim().slice(0, LC_NAME_MAX) : '기타', pay: typeof r.pay === 'string' ? r.pay.slice(0, LP_NAME_MAX) : '', who: typeof r.who === 'string' ? r.who.slice(0, 12) : '',
        freq: r.freq === 'w' || r.freq === 'y' ? r.freq : 'm', start: start, end: typeof r.end === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.end) ? r.end : '',
        n: typeof r.n === 'number' && r.n >= 0 ? Math.floor(r.n) : 0, gen: typeof r.gen === 'number' && r.gen >= 0 ? Math.floor(r.gen) : 0 });
    });
    return out.slice(0, 60);
  }
  function normalizeLedgerInst(raw) {
    var out = [], seen = {};
    listOf(raw).forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      var id = typeof p.id === 'string' ? p.id.trim().replace(/[.#$\[\]\/]/g, '_') : '';
      var total = typeof p.total === 'number' && isFinite(p.total) ? Math.round(p.total) : 0, months = typeof p.months === 'number' ? Math.floor(p.months) : 0;
      var start = typeof p.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.start) ? p.start : '';
      if (!id || seen[id] || !(total > 0) || total > PRICE_MAX || months < 2 || months > 36 || !start) return;
      seen[id] = true;
      out.push({ id: id, text: typeof p.text === 'string' ? p.text.trim().slice(0, LEDGER_TEXT_MAX) : '', total: total, months: months,
        cat: typeof p.cat === 'string' ? p.cat.trim().slice(0, LC_NAME_MAX) : '기타', pay: typeof p.pay === 'string' ? p.pay.slice(0, LP_NAME_MAX) : '', who: typeof p.who === 'string' ? p.who.slice(0, 12) : '',
        start: start, n: typeof p.n === 'number' && p.n >= 0 ? Math.min(Math.floor(p.n), months) : 0, closed: p.closed === true });
    });
    return out.slice(0, 60);
  }
  function normalizeLedgerFavs(raw) {
    var out = [], seen = {};
    listOf(raw).forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      var id = typeof f.id === 'string' ? f.id.trim().replace(/[.#$\[\]\/]/g, '_') : '';
      var amount = typeof f.amount === 'number' && isFinite(f.amount) && f.amount > 0 ? Math.min(Math.round(f.amount), PRICE_MAX) : 0;
      var text = typeof f.text === 'string' ? f.text.trim().slice(0, LEDGER_TEXT_MAX) : '';
      if (!id || seen[id] || (!text && !amount)) return;
      seen[id] = true;
      out.push({ id: id, text: text, amount: amount, type: f.type === 'in' ? 'in' : 'out',
        cat: typeof f.cat === 'string' ? f.cat.trim().slice(0, LC_NAME_MAX) : '', pay: typeof f.pay === 'string' ? f.pay.trim().slice(0, LP_NAME_MAX) : '' });
    });
    return out.slice(0, 20);
  }
  function asArray(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; });
    return [];
  }
  function pickLabel(key) { return key === 'gpt' ? 'GPT' : 'Claude'; }
  function cleanPickText(text) {
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, PICK_MAX);
  }
  function emptyPicks() { return { gpt: '', claude: '' }; }
  function normalizePicks(raw) {
    var picks = emptyPicks();
    if (raw && typeof raw === 'object') {
      PICK_KEYS.forEach(function (k) { if (typeof raw[k] === 'string') picks[k] = cleanPickText(raw[k]); });
    }
    return picks;
  }

  // One line per point; leading bullet characters are stripped so pasted lists render cleanly.
  function cleanHighlights(text) {
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n')
      .map(function (l) { return l.trim().replace(/^[-*\u2022\u00b7]\s*/, ''); })
      .filter(function (l) { return l; })
      .join('\n').slice(0, HIGHLIGHT_MAX);
  }

  function defaultIconFor(name) {
    for (var i = 0; i < DEFAULT_TEMPLATE.length; i++) {
      if (DEFAULT_TEMPLATE[i].name === name) return DEFAULT_TEMPLATE[i].icon;
    }
    return '';
  }

  // Emoji saved before skin tones were applied -> same emoji with the light skin tone
  var ICON_TONE_UPGRADES = { '👶': '👶🏻', '🤱': '🤱🏻' };

  function cleanIcon(value) {
    return String(value == null ? '' : value).replace(/\s+/g, '').slice(0, ICON_MAX);
  }

  var DEFAULT_TEMPLATE = [
    { name: '출산가방', icon: '🧳', items: ['산모 수첩', '신분증', '손목 보호대', '가디건', '수유 브라 또는 나시', '수유 패드', '산모 패드', '산모 팬티', '입는 생리대', '생리대 오버나이트 또는 대형', '슬리퍼', '굽은 빨대', '텀블러 또는 종이컵', '비데 물티슈', '충전기', '수건', '물티슈', '세면도구', '양치도구', '머리끈 또는 머리띠', '보호자 의류'] },
    { name: '조리원가방', icon: '🛏️', items: ['발목 보호대', '돌돌이 양말', '임산부 레깅스', '압박 스타킹', '유축기', '유축기 깔때기', '초유 저장팩', '유두 보호 크림', '튼살 크림', '철분제 및 기타 영양제', '노트북', '태블릿', '무형광 세탁망', '각티슈', '기초 화장품', '네임펜', '메모지', '가위', '여분 지퍼백', '손톱깎이', '멀티탭', '보호자 침구'] },
    { name: '아기 용품', icon: '👶🏻', items: ['젖병', '젖꼭지', '젖병 세정 도구', '아기 손수건', '아기 배냇저고리', '속싸개', '겉싸개', '손싸개', '발싸개', '아기 모자', '아기 양말', '기저귀 발진 크림', '체온계', '바구니 카시트', '아기 세탁세제', '아기 물티슈', '아기 면봉', '아기 보습 제품', '아기 기저귀'] }
  ];

  /* ---------- utilities ---------- */
  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function $(sel, root) { return (root || document).querySelector(sel); }

  function parseQty(value) {
    // returns { ok, value } - value is null (empty) or integer >= 1
    var s = String(value == null ? '' : value).trim();
    if (s === '') return { ok: true, value: null };
    if (!/^\d+$/.test(s)) return { ok: false, value: null };
    var n = parseInt(s, 10);
    if (!isFinite(n) || n < 1) return { ok: false, value: null };
    return { ok: true, value: n };
  }

  // 금액: 숫자만 남겨 정수(원)로. 빈 값은 null. '5,000', '5000원', '5천원', '1.5만원' 허용
  var PRICE_MAX = 999999999;
  function parsePrice(value) {
    var t = String(value == null ? '' : value).trim().replace(/원$/, '').trim();
    if (t === '') return { ok: true, value: null };
    var k = t.match(/^(\d+(?:\.\d+)?)\s*(만|천)$/);
    var n;
    if (k) n = Math.round(parseFloat(k[1]) * (k[2] === '만' ? 10000 : 1000));
    else {
      var digits = t.replace(/[,\s]/g, '');
      if (!/^\d+$/.test(digits)) return { ok: false, value: null };
      n = parseInt(digits, 10);
    }
    if (!isFinite(n) || n < 0 || n > PRICE_MAX) return { ok: false, value: null };
    return { ok: true, value: n };
  }
  function formatNumber(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function formatWon(n) { return n === null || n === undefined ? '' : formatNumber(n) + '원'; }
  // 입력 중 쉼표 자동 삽입. 값이 바뀔 때만 다시 쓰고, 커서는 같은 숫자 개수 뒤에 둔다
  // (매번 값을 덮어쓰고 커서를 끝으로 보내면 모바일 키보드가 입력 위치를 잃어 숫자가 사라지거나 0만 남는다)
  function formatPriceInput(el) {
    var before = el.value;
    var caret = typeof el.selectionStart === 'number' ? el.selectionStart : before.length;
    var digitsLeft = before.slice(0, caret).replace(/[^\d]/g, '').length;
    var all = before.replace(/[^\d]/g, '');
    var trimmed = all.replace(/^0+(?=\d)/, '');
    digitsLeft = Math.max(0, digitsLeft - (all.length - trimmed.length));
    var digits = trimmed.slice(0, 9);
    var next = digits ? formatNumber(digits) : '';
    if (next === before) return;
    el.value = next;
    if (document.activeElement !== el || !el.setSelectionRange) return;
    var pos = 0, seen = 0;
    while (pos < next.length && seen < digitsLeft) { if (/\d/.test(next.charAt(pos))) seen++; pos++; }
    try { el.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
  }

  /* ---------- 금액 계산기 ---------- */
  // 금액 칸 옆 계산기 버튼 → 아래에서 올라오는 키패드. 결과를 '넣기'로 그 칸에 넣는다.
  // 아이폰 숫자 키보드엔 + × 가 없어서 앱 안의 키패드로 계산한다. 식은 + - * / ( ) 와 숫자만 쓴다
  var CALC_MAX_LEN = 60, CALC_NUM_MAX = 10;
  var calcSt = { el: null, input: null, inputId: '', btn: null, s: '', fresh: false };
  function calcBtnHtml() { return '<button type="button" class="calc-btn" data-calc aria-label="계산기로 금액 계산">' + svgIcon('calc', 20) + '</button>'; }
  function calcWrap(inputHtml) { return '<span class="calc-wrap">' + inputHtml + calcBtnHtml() + '</span>'; }
  // 식 계산: 끝에 남은 연산자·여는 괄호는 무시하고, 닫히지 않은 괄호는 닫아서 계산. 못 하면 null
  function calcEval(src) {
    var s = String(src).replace(/[+\-*/(]+$/, '');
    var open = (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
    for (var o = 0; o < open; o++) s += ')';
    if (!s) return 0;
    var pos = 0;
    function num() { var m = /^\d+/.exec(s.slice(pos)); if (!m) throw 0; pos += m[0].length; return parseInt(m[0], 10); }
    function factor() {
      var c = s.charAt(pos);
      if (c === '(') { pos++; var v = expr(); if (s.charAt(pos) !== ')') throw 0; pos++; return v; }
      if (c === '-') { pos++; return -factor(); }
      return num();
    }
    function term() {
      var v = factor();
      while (s.charAt(pos) === '*' || s.charAt(pos) === '/') { var op = s.charAt(pos++), r = factor(); if (op === '/' && r === 0) throw 0; v = op === '*' ? v * r : v / r; }
      return v;
    }
    function expr() {
      var v = term();
      while (s.charAt(pos) === '+' || s.charAt(pos) === '-') { var op = s.charAt(pos++), r = term(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    try { var v = expr(); if (pos !== s.length || !isFinite(v)) return null; return Math.round(v); } catch (e) { return null; }
  }
  function calcPretty(s) {
    return String(s).replace(/\d+/g, function (m) { return formatNumber(m); })
      .replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/-/g, ' − ').replace(/\s+/g, ' ').trim();
  }
  function calcKey(k) {
    var s = calcSt.s, last = s.slice(-1), isOp = function (c) { return '+-*/'.indexOf(c) !== -1 && c !== ''; };
    var open = (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
    var wasFresh = calcSt.fresh;
    calcSt.fresh = false;
    if (/^\d$/.test(k) || k === '00') {
      if (wasFresh) { s = ''; last = ''; }
      if (last === ')') return calcRender();
      var cur = (/\d+$/.exec(s) || [''])[0];
      if (k === '00') { if (!cur || cur === '0' || cur.length + 2 > CALC_NUM_MAX) return calcRender(); s += '00'; }
      else if (cur === '0') s = s.slice(0, -1) + k;
      else if (cur.length >= CALC_NUM_MAX) return calcRender();
      else s += k;
    } else if (isOp(k)) {
      if (!s || last === '(') return calcRender();
      s = isOp(last) ? s.slice(0, -1) + k : s + k;
    } else if (k === '(') {
      if (wasFresh) s = '';
      s += (!s || isOp(s.slice(-1)) || s.slice(-1) === '(') ? '(' : '*(';
    } else if (k === ')') {
      if (open > 0 && (/\d/.test(last) || last === ')')) s += ')';
    } else if (k === '=') {
      var v = calcEval(s);
      if (v !== null) { s = String(Math.max(0, v)); calcSt.fresh = true; }
    } else if (k === 'C') s = '';
    else if (k === 'back') s = s.slice(0, -1);
    if (s.length > CALC_MAX_LEN) return calcRender();
    calcSt.s = s;
    calcRender();
  }
  function calcRender() {
    var el = calcSt.el; if (!el) return;
    var v = calcEval(calcSt.s), shown = v === null ? null : Math.max(0, v);
    el.querySelector('#calc-expr').textContent = calcPretty(calcSt.s) || '0';
    var res = el.querySelector('#calc-res'), ok = el.querySelector('#calc-ok');
    if (v === null) { res.textContent = '계산할 수 없어요'; ok.textContent = '넣기'; }
    else if (shown > PRICE_MAX) { res.textContent = '너무 큰 금액이에요'; ok.textContent = '넣기'; }
    else { res.textContent = formatNumber(shown) + '원'; ok.textContent = formatNumber(shown) + '원 넣기'; }
    el.querySelector('.calc__result').classList.toggle('is-bad', v === null || shown > PRICE_MAX);
  }
  function calcBuild() {
    var keys = [['C', 'C', '모두 지우기', 'op'], ['(', '(', '여는 괄호'], [')', ')', '닫는 괄호'], ['/', '÷', '나누기', 'op'],
      ['7', '7'], ['8', '8'], ['9', '9'], ['*', '×', '곱하기', 'op'],
      ['4', '4'], ['5', '5'], ['6', '6'], ['-', '−', '빼기', 'op'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', '더하기', 'op'],
      ['00', '00'], ['0', '0'], ['back', '⌫', '한 칸 지우기'], ['=', '=', '계산', 'op']];
    var el = document.createElement('div');
    el.className = 'calc'; el.id = 'calc-pad'; el.hidden = true;
    el.innerHTML = '<div class="calc__backdrop" data-calc-act="close"></div>' +
      '<div class="calc__panel" role="dialog" aria-modal="true" aria-labelledby="calc-title" tabindex="-1">' +
      '<div class="calc__head"><h2 id="calc-title">금액 계산</h2><button type="button" class="icon-btn" data-calc-act="close" aria-label="닫기">' + svgIcon('close', 20) + '</button></div>' +
      '<div class="calc__screen"><div class="calc__expr" id="calc-expr"></div><div class="calc__result" aria-live="polite"><span id="calc-res">0원</span></div></div>' +
      '<div class="calc__keys">' + keys.map(function (k) {
        return '<button type="button" class="calc__key' + (k[3] ? ' calc__key--op' : '') + '" data-calc-key="' + k[0] + '"' + (k[2] ? ' aria-label="' + k[2] + '"' : '') + '>' + k[1] + '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="calc__ok" id="calc-ok" data-calc-act="ok">넣기</button></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var kb = e.target.closest('[data-calc-key]'); if (kb) { calcKey(kb.getAttribute('data-calc-key')); return; }
      var ab = e.target.closest('[data-calc-act]'); if (!ab) return;
      if (ab.getAttribute('data-calc-act') === 'ok') calcApply(); else calcClose();
    });
    calcSt.el = el;
  }
  function calcOpen(btn) {
    var wrap = btn.closest('.calc-wrap, .lg-amt'), input = wrap && wrap.querySelector('input');
    if (!input) return;
    if (!calcSt.el) calcBuild();
    var p = parsePrice(input.value);
    calcSt.input = input; calcSt.inputId = input.id || ''; calcSt.btn = btn;
    calcSt.s = p.ok && p.value ? String(p.value) : ''; calcSt.fresh = !!calcSt.s;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // 폰 키보드 내리기
    calcSt.el.hidden = false;
    document.body.classList.add('has-calc');
    calcRender();
    calcSt.el.querySelector('.calc__panel').focus();
  }
  function calcClose(keepFocus) {
    if (!calcSt.el || calcSt.el.hidden) return;
    calcSt.el.hidden = true;
    document.body.classList.remove('has-calc');
    var b = calcSt.btn;
    if (!keepFocus && b && document.body.contains(b)) b.focus();
    calcSt.input = calcSt.btn = null;
  }
  function calcApply() {
    var v = calcEval(calcSt.s);
    if (v === null) { showToast('식을 확인해 주세요.'); return; }
    v = Math.max(0, v);
    if (v > PRICE_MAX) { showToast('너무 큰 금액이에요.'); return; }
    var input = calcSt.input;
    // 계산하는 사이 화면이 다시 그려졌으면 같은 id의 새 칸에 넣는다
    if (!input || !document.body.contains(input)) input = calcSt.inputId ? document.getElementById(calcSt.inputId) : null;
    if (!input) { calcClose(true); showToast('금액 칸이 닫혀서 넣지 못했어요.'); return; }
    input.value = v ? formatNumber(v) : '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    calcClose();
  }
  function calcIsOpen() { return !!(calcSt.el && !calcSt.el.hidden); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-calc]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    calcOpen(b);
  }, true);
  window.addEventListener('keydown', function (e) {
    if (!calcIsOpen()) return;
    var k = e.key, map = { 'x': '*', 'X': '*', '*': '*', '/': '/', '+': '+', '-': '-', '(': '(', ')': ')', '=': '=', 'Backspace': 'back', 'Delete': 'C', 'c': 'C', 'C': 'C' };
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === 'Escape') calcClose();
    else if (k === 'Enter') { if (/[+\-*/]/.test(calcSt.s.replace(/^-/, ''))) calcKey('='); else calcApply(); }
    else if (/^\d$/.test(k)) calcKey(k);
    else if (map[k]) calcKey(map[k]);
    else if (k === 'Tab') {
      var f = Array.prototype.slice.call(calcSt.el.querySelectorAll('button')), i = f.indexOf(document.activeElement);
      var n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === -1 || i === f.length - 1 ? 0 : i + 1);
      f[n].focus();
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  window.addEventListener('popstate', function () { calcClose(true); });

  /* ---------- 메모의 표 ---------- */
  var TABLES_PER_MEMO = 5, TABLE_ROWS_MAX = 30, TABLE_COLS_MAX = 8, CELL_MAX = 300;
  var COL_W_MIN = 60, COL_W_MAX = 600, COL_W_DEFAULT = 130, ROW_H_MIN = 36, ROW_H_MAX = 300;
  function clampNum(v, lo, hi, dflt) { var n = typeof v === 'number' && isFinite(v) ? Math.round(v) : dflt; return Math.max(lo, Math.min(hi, n)); }
  function normalizeTables(raw) {
    var out = [], seen = {};
    listOf(raw).forEach(function (t) {
      if (!t || typeof t !== 'object' || out.length >= TABLES_PER_MEMO) return;
      var id = typeof t.id === 'string' ? t.id.trim().slice(0, 60) : '';
      if (!id || seen[id]) return;
      var rows = listOf(t.rows).slice(0, TABLE_ROWS_MAX).map(function (r) {
        return listOf(r).slice(0, TABLE_COLS_MAX).map(function (c) { return typeof c === 'string' ? c.replace(/\r\n?/g, '\n').slice(0, CELL_MAX) : ''; });
      });
      if (!rows.length) return;
      var nCols = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat([1]));
      nCols = Math.min(TABLE_COLS_MAX, nCols);
      rows.forEach(function (r) { while (r.length < nCols) r.push(''); });
      var colsRaw = listOf(t.cols), rowHRaw = listOf(t.rowH);
      var cols = [], rowH = [];
      for (var i = 0; i < nCols; i++) cols.push(clampNum(colsRaw[i], COL_W_MIN, COL_W_MAX, COL_W_DEFAULT));
      for (var j = 0; j < rows.length; j++) rowH.push(clampNum(rowHRaw[j], ROW_H_MIN, ROW_H_MAX, ROW_H_MIN));
      seen[id] = true;
      out.push({ id: id, cols: cols, rowH: rowH, rows: rows });
    });
    return out;
  }

  /* ---------- 메모의 좋아요·댓글 정리 ---------- */
  var COMMENT_MAX = 300, COMMENTS_PER_MEMO = 50;
  function listOf(raw) { return Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.keys(raw).map(function (k) { return raw[k]; }) : []); }
  function normalizeLikes(raw) {
    var out = [];
    listOf(raw).forEach(function (n) { if (typeof n !== 'string') return; var v = n.trim().slice(0, 12); if (v && out.indexOf(v) === -1 && out.length < 20) out.push(v); });
    return out;
  }
  function normalizeComments(raw) {
    var out = [], seen = {};
    listOf(raw).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var id = typeof c.id === 'string' ? c.id.trim().slice(0, 60) : '';
      var text = typeof c.text === 'string' ? c.text.replace(/\r\n?/g, '\n').trim().slice(0, COMMENT_MAX) : '';
      if (!id || !text || seen[id]) return;
      seen[id] = true;
      out.push({ id: id, who: typeof c.who === 'string' ? c.who.trim().slice(0, 12) : '', text: text, t: typeof c.t === 'number' ? c.t : 0 });
    });
    out.sort(function (a, b) { return a.t - b.t; });
    return out.slice(-COMMENTS_PER_MEMO);
  }

  /* ---------- 상세 분류 (분류 안의 하위 탭) ---------- */
  var SUB_MAX = 12, SUB_NAME_MAX = 20;
  function normalizeSubs(raw) {
    var list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.keys(raw).map(function (k) { return raw[k]; }) : []);
    var out = [], seen = {};
    list.forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      var id = typeof x.id === 'string' ? x.id.trim().slice(0, 60) : '';
      var name = typeof x.name === 'string' ? x.name.trim().slice(0, SUB_NAME_MAX) : '';
      if (!id || !name || seen[id] || out.length >= SUB_MAX) return;
      seen[id] = true;
      out.push({ id: id, name: name, icon: typeof x.icon === 'string' ? cleanIcon(x.icon) : '' });
    });
    return out;
  }
  function subsOf(cat) { return (cat && cat.subs) || []; }
  function findSub(cat, id) { var l = subsOf(cat); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function subTabOf(cat) {
    var v = ui.subTab[cat.id];
    if (v === '__none') return v;
    return v && findSub(cat, v) ? v : '';
  }
  function hasSub(cat, it) { return !!(it.sub && findSub(cat, it.sub)); }
  function inSubScope(cat, it) {
    if (ui.editMode || !subsOf(cat).length) return true;
    var st = subTabOf(cat);
    if (!st) return true;
    if (st === '__none') return !hasSub(cat, it);
    return it.sub === st;
  }
  function subLabel(sub) { return (sub.icon ? sub.icon + ' ' : '') + sub.name; }

  /* ---------- 이름 태그 (기준·윤서·축복) ---------- */
  var TAG_NAMES = ['기준', '윤서', '축복'];
  var TAG_MAX = 6, TAGS_PER_ITEM = 5;
  function normalizeTags(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (t) {
      if (typeof t !== 'string') return;
      var v = t.trim().slice(0, TAG_MAX);
      if (v && out.indexOf(v) === -1 && out.length < TAGS_PER_ITEM) out.push(v);
    });
    return out;
  }
  // "윤서, 기준 세면도구" → { tags: ['윤서','기준'], rest: '세면도구' } / "축복이 모자" → 축복
  var TAG_PREFIX_RE = new RegExp('^((?:' + TAG_NAMES.map(function (n) { return n + '이?'; }).join('|') + ')(?:\\s*[,·/+]\\s*(?:' + TAG_NAMES.map(function (n) { return n + '이?'; }).join('|') + '))*)\\s+(.+)$');
  function parseTagPrefix(text) {
    var m = String(text || '').match(TAG_PREFIX_RE);
    if (!m) return { tags: [], rest: String(text || '') };
    var tags = normalizeTags(m[1].split(/\s*[,·/+]\s*/).map(function (t) { return t.replace(/이$/, ''); }));
    return { tags: tags, rest: m[2].trim() };
  }
  function tagClass(tag) { var i = TAG_NAMES.indexOf(tag); return 'tag tag--' + (i === -1 ? 'x' : (i + 1)); }
  function tagsHtml(it) {
    if (!it.tags || !it.tags.length) return '';
    return it.tags.map(function (t) { return '<span class="' + tagClass(t) + '">' + escapeHtml(t) + '</span>'; }).join('');
  }
  function tagLabel(it) { return it.tags && it.tags.length ? it.tags.join('+') : '공용'; }

  function todayStamp() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function timeStamp() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- data model ---------- */
  // 기본 상태는 분류 3개만 만들고 준비물은 비워 둔다(직접 하나씩 추가). DEFAULT_TEMPLATE의 이름 목록은
  // 예전 버전이 채워 둔 '손대지 않은 예시 준비물'을 알아보고 한 번 비우는 데만 쓴다.
  var TEMPLATE_NAMES = {};
  DEFAULT_TEMPLATE.forEach(function (cat) { cat.items.forEach(function (n) { TEMPLATE_NAMES[n] = true; }); });
  /* ---------- 출산 당일 할 일: 단계 ---------- */
  var BT_STAGES = [
    { key: 'prep', label: '미리 준비' }, { key: 'depart', label: '병원 출발 전' }, { key: 'arrive', label: '병원 도착 후' },
    { key: 'after', label: '출산 직후' }, { key: 'room', label: '병실 이동 후' }, { key: 'stay', label: '입원 중' }, { key: 'discharge', label: '퇴원하는 날' }
  ];
  var BT_STAGE_KEYS = BT_STAGES.map(function (s) { return s.key; });
  var BT_LINKS = ['', 'bag', 'memo', 'supports'];
  var BT_TEXT_MAX = 60, BT_NOTE_MAX = 200;
  var BT_NUM = ['①', '②', '③', '④', '⑤', '⑥', '⑦'];
  /* ---------- 육아 일지 종류 ---------- */
  // 버튼 순서 = BL_BUTTONS. feed·diaper는 예전 기록(수유·기저귀)과 이미 만든 단축어를 위해 남겨 둔다(버튼에는 안 보임)
  var BL_KINDS = {
    breast: { label: '모유수유', icon: 'breast', chip: 'rose', grp: 'feed', ph: '왼쪽 10분 · 오른쪽 10분', quick: ['왼쪽', '오른쪽', '양쪽'] },
    formula: { label: '분유', icon: 'bottle', chip: 'peach', grp: 'feed', ph: '120ml', quick: ['60ml', '80ml', '100ml', '120ml', '140ml', '160ml'] },
    solid: { label: '이유식', icon: 'bowl', chip: 'mint', grp: 'feed', ph: '쌀미음 50g', quick: [] },
    pee: { label: '소변', icon: 'drop', chip: 'yel', grp: 'diaper', ph: '', quick: [], plain: true },
    poop: { label: '대변', icon: 'poop', chip: 'tan', grp: 'diaper', ph: '', quick: [], plain: true },
    sleep: { label: '수면', icon: 'moon', chip: 'lav', grp: 'sleep', ph: '', quick: [] },
    wake: { label: '깸', icon: 'sun', chip: 'lav', grp: 'sleep', ph: '', quick: [] },
    bath: { label: '목욕', icon: 'bath', chip: 'sky', grp: 'bath', ph: '', quick: [], plain: true },
    memo: { label: '메모', icon: 'pen', chip: 'gray', grp: 'memo', ph: '메모', quick: [] },
    feed: { label: '수유', icon: 'bottle', chip: 'peach', grp: 'feed', ph: '분유 120ml · 모유 15분', quick: ['분유', '모유', '분유+모유'], old: true },
    diaper: { label: '기저귀', icon: 'drop', chip: 'yel', grp: 'diaper', ph: '소변 · 대변', quick: ['소변', '대변', '소변+대변'], old: true }
  };
  var BL_BUTTONS = ['breast', 'formula', 'solid', 'pee', 'poop', 'sleep', 'bath', 'memo'];
  // 바꿀 수 있는 종류(수면·깸은 짝이 있어 제외)
  var BL_SWITCH = ['breast', 'formula', 'solid', 'pee', 'poop', 'bath', 'memo'];
  var BL_KIND_KEYS = Object.keys(BL_KINDS);
  /* ---------- 예방접종 일정 (질병관리청 국가예방접종 표준 일정, 만 6세까지) ---------- */
  var VX_NAMES = { hepb: ['B형간염', ''], bcg: ['BCG', '결핵 · 생후 4주 안'], dtap: ['DTaP', '디프테리아·파상풍·백일해'], ipv: ['폴리오', '소아마비'], hib: ['Hib', 'b형 헤모필루스'], pcv: ['폐렴구균', ''], rota: ['로타', '먹는 백신'], mmr: ['MMR', '홍역·볼거리·풍진'], vari: ['수두', ''], hepa: ['A형간염', ''], je: ['일본뇌염', ''] };
  var VX_INFO = {
    hepb: { full: 'B형간염', what: 'B형간염 바이러스가 일으키는 간염을 막아요. 엄마에게서 아기에게 옮을 수 있어서 태어나자마자 첫 접종을 해요.', how: '주사 · 3회', notes: ['엄마가 B형간염 보유자면 출생 직후 면역글로불린도 함께 맞아요.', '3차까지 맞으면 대부분 평생 면역이 생겨요.'] },
    bcg: { full: 'BCG (결핵)', what: '아기에게 특히 위험한 결핵(결핵성 뇌수막염, 좁쌀결핵)을 막아요.', how: '주사 · 1회 · 생후 4주 안', notes: ['국가 지원은 피내용(주사 한 번)이 기본이고, 도장처럼 찍는 경피용은 보통 유료예요.', '몇 주 뒤 접종 부위에 작은 고름이나 딱지가 생겼다가 저절로 낫는 건 정상 반응이에요.'] },
    dtap: { full: 'DTaP (디프테리아·파상풍·백일해)', what: '세 가지 병을 한 번에 막아요. 디프테리아는 목과 심장, 파상풍은 상처로 들어온 균, 백일해는 아기에게 위험한 심한 기침병이에요.', how: '주사 · 5회 (만 11~12세에 Tdap 또는 Td 추가접종)', notes: ['폴리오·Hib과 합친 혼합백신(4가·5가·6가)으로 맞으면 주사 횟수가 줄어요.', '맞은 자리가 붓거나 하루 이틀 열이 날 수 있어요.'] },
    ipv: { full: '폴리오 (소아마비)', what: '팔다리 마비를 일으킬 수 있는 폴리오바이러스를 막아요.', how: '주사 · 4회', notes: ['DTaP와 합친 혼합백신으로 맞는 경우가 많아요.'] },
    hib: { full: 'Hib (b형 헤모필루스 인플루엔자)', what: '이름과 달리 독감과는 상관없어요. 어린아이의 뇌수막염, 폐렴, 후두개염을 일으키는 세균을 막아요.', how: '주사 · 4회', notes: ['5가·6가 혼합백신에 들어 있으면 따로 맞지 않아도 돼요.'] },
    pcv: { full: '폐렴구균', what: '폐렴구균이 일으키는 폐렴, 중이염, 뇌수막염, 패혈증을 막아요.', how: '주사 · 4회', notes: ['백신 종류(몇 가)는 소아과에서 안내해 줘요. 처음 맞은 종류로 끝까지 맞는 게 좋아요.'] },
    rota: { full: '로타바이러스', what: '영유아에게 심한 설사와 구토(장염)를 일으키는 로타바이러스를 막아요.', how: '먹는 백신 · 로타릭스 2회 또는 로타텍 3회', notes: ['첫 번째는 생후 15주가 되기 전에 시작하고, 마지막은 생후 8개월 전에 끝내요.', '처음 먹은 제품으로 끝까지 맞아요. 로타텍만 6개월에 3차가 있어요.'] },
    mmr: { full: 'MMR (홍역·유행성이하선염·풍진)', what: '홍역, 볼거리(유행성이하선염), 풍진 세 가지를 한 번에 막아요.', how: '주사 · 2회 · 생백신', notes: ['수두 백신과 같은 날 맞거나, 4주 이상 간격을 두고 맞아요.', '1~2주 뒤 열이나 가벼운 발진이 생길 수 있어요.'] },
    vari: { full: '수두', what: '온몸에 물집이 생기는 수두를 막아요.', how: '주사 · 1회 · 생백신', notes: ['맞은 뒤에도 가볍게 걸릴 수 있지만 훨씬 약하게 지나가요.', 'MMR과 같은 날 맞거나 4주 이상 간격을 둬요.'] },
    hepa: { full: 'A형간염', what: '음식이나 물로 옮는 A형간염을 막아요.', how: '주사 · 2회 (1차 후 6~12개월에 2차)', notes: [] },
    je: { full: '일본뇌염', what: '모기가 옮기는 일본뇌염 바이러스를 막아요.', how: '주사 · 사백신 5회 또는 생백신 2회', notes: ['두 종류 중 하나를 골라 그 종류로 끝까지 맞아요. 첫 접종은 12~23개월이에요.', '사백신: 1·2차(7~30일 간격) → 2차 12개월 뒤 3차 → 만 6세·12세. 생백신: 1차 → 12개월 뒤 2차.'] }
  };
  var VX_ROWS = ['hepb', 'bcg', 'dtap', 'ipv', 'hib', 'pcv', 'rota', 'mmr', 'vari', 'hepa', 'je'];
  // [백신, 차수, 시작 개월, 묶음, 시기 설명, 선택(로타텍만)]
  var VX_DOSES = [
    ['hepb', 1, 0, 0, '출생 직후'], ['bcg', 1, 0, 0, '생후 4주 안'],
    ['hepb', 2, 1, 1, '1개월'],
    ['dtap', 1, 2, 2, '2개월'], ['ipv', 1, 2, 2, '2개월'], ['hib', 1, 2, 2, '2개월'], ['pcv', 1, 2, 2, '2개월'], ['rota', 1, 2, 2, '2개월'],
    ['dtap', 2, 4, 4, '4개월'], ['ipv', 2, 4, 4, '4개월'], ['hib', 2, 4, 4, '4개월'], ['pcv', 2, 4, 4, '4개월'], ['rota', 2, 4, 4, '4개월'],
    ['hepb', 3, 6, 6, '6개월'], ['dtap', 3, 6, 6, '6개월'], ['ipv', 3, 6, 6, '6~18개월'], ['hib', 3, 6, 6, '6개월'], ['pcv', 3, 6, 6, '6개월'], ['rota', 3, 6, 6, '6개월 · 로타텍만', true],
    ['hib', 4, 12, 12, '12~15개월'], ['pcv', 4, 12, 12, '12~15개월'], ['mmr', 1, 12, 12, '12~15개월'], ['vari', 1, 12, 12, '12~15개월'], ['hepa', 1, 12, 12, '12~23개월'], ['je', 1, 12, 12, '12~23개월 · 백신 종류별로 이후 일정 다름'],
    ['dtap', 4, 15, 15, '15~18개월'],
    ['hepa', 2, 18, 18, '1차 후 6~12개월'],
    ['dtap', 5, 48, 48, '만 4~6세'], ['ipv', 4, 48, 48, '만 4~6세'], ['mmr', 2, 48, 48, '만 4~6세']
  ].map(function (d) { return { id: d[0] + '-' + d[1], vac: d[0], n: d[1], m: d[2], g: d[3], when: d[4], opt: d[5] === true, col: d[3] >= 12 ? (d[3] >= 48 ? null : 12) : d[3] }; });
  var VX_DOSE_MAP = {}; VX_DOSES.forEach(function (d) { VX_DOSE_MAP[d.id] = d; });
  var VX_GROUPS = [[0, '0개월'], [1, '1개월'], [2, '2개월'], [4, '4개월'], [6, '6개월'], [12, '12개월~'], [15, '15~18개월'], [18, '18개월~'], [48, '만 4~6세']];
  var VX_COLS = [[0, '0'], [1, '1'], [2, '2'], [4, '4'], [6, '6'], [12, '12~']];
  function createDefaultState() {
    var categories = [];
    var items = [];
    DEFAULT_TEMPLATE.forEach(function (cat) {
      categories.push({ id: uid(), name: cat.name, icon: cat.icon, doneTabs: false, subs: [], group: defaultGroupFor(cat.name) });
    });
    return { version: DATA_VERSION, categories: categories, items: items, notes: [], highlights: '', picks: emptyPicks(), dates: [], names: [], dueDate: '', anniversary: '', weekBase: '', goal: emptyGoal(), hospDoneAt: 0, memo: '', memos: [], supports: [], supportTracking: {}, ledger: [], ledgerCats: [], ledgerPays: [], ledgerWho: [], ledgerFavs: [], ledgerRecs: [], ledgerInst: [], budget: 0, budgetFrom: {}, budgetOnly: {}, birthTasks: [], birthDate: '', growth: [], babyLog: [], vaccines: [], spendTags: [], careTasks: [], careDates: {}, events: [], supplies: [], supplyWarn: 7, menus: [], menuCats: [], menuSeeded: false, meals: [], shop: [], shopStores: ['마트', '쿠팡', '컬리'], ledgerMemos: [], ledgerMemoSeeded: false, feedPlan: null };
  }

  // Validates and normalises an unknown object into app state. Returns { ok, data, error }.
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: '파일 형식이 올바르지 않습니다.' };
    if (typeof raw.version !== 'number' || raw.version < 1) return { ok: false, error: '버전 정보가 없거나 올바르지 않습니다.' };
    if (raw.version > DATA_VERSION) return { ok: false, error: '이 앱보다 새로운 버전(' + raw.version + ')의 파일입니다.' };
    if (!Array.isArray(raw.categories) || !Array.isArray(raw.items)) return { ok: false, error: '분류 또는 준비물 목록이 없습니다.' };

    var seen = {};
    var categories = [];
    var migrated = false;
    for (var i = 0; i < raw.categories.length; i++) {
      var c = raw.categories[i];
      if (!c || typeof c !== 'object') return { ok: false, error: (i + 1) + '번째 분류가 올바르지 않습니다.' };
      var cid = typeof c.id === 'string' ? c.id.trim() : '';
      var cname = typeof c.name === 'string' ? c.name.trim() : '';
      if (!cid) return { ok: false, error: (i + 1) + '번째 분류에 ID가 없습니다.' };
      if (!cname) return { ok: false, error: (i + 1) + '번째 분류 이름이 비어 있습니다.' };
      if (seen[cid]) return { ok: false, error: '분류 ID가 중복되었습니다: ' + cid };
      seen[cid] = true;
      // icon is optional; data saved before icons existed gets the template icon for default names
      var icon = '';
      if (c.icon === undefined) { icon = defaultIconFor(cname); if (icon) migrated = true; }
      else if (typeof c.icon === 'string') {
        icon = cleanIcon(c.icon);
        if (ICON_TONE_UPGRADES[icon]) { icon = ICON_TONE_UPGRADES[icon]; migrated = true; }
      }
      var group = GROUPS.indexOf(c.group) !== -1 ? c.group : defaultGroupFor(cname);
      if (c.group === undefined) migrated = true;
      categories.push({ id: cid, name: cname.slice(0, 40), icon: icon, doneTabs: c.doneTabs === true, subs: normalizeSubs(c.subs), group: group });
    }

    var items = [];
    var seenItem = {};
    for (var j = 0; j < raw.items.length; j++) {
      var it = raw.items[j];
      if (!it || typeof it !== 'object') return { ok: false, error: (j + 1) + '번째 준비물이 올바르지 않습니다.' };
      var iid = typeof it.id === 'string' ? it.id.trim() : '';
      var iname = typeof it.name === 'string' ? it.name.trim() : '';
      if (!iid) return { ok: false, error: (j + 1) + '번째 준비물에 ID가 없습니다.' };
      if (!iname) return { ok: false, error: (j + 1) + '번째 준비물 이름이 비어 있습니다.' };
      if (seenItem[iid]) return { ok: false, error: '준비물 ID가 중복되었습니다: ' + iid };
      if (typeof it.categoryId !== 'string' || !seen[it.categoryId]) return { ok: false, error: '"' + iname + '" 항목이 존재하지 않는 분류를 가리킵니다.' };
      seenItem[iid] = true;
      var price = null;
      if (it.price !== null && it.price !== undefined && it.price !== '') {
        var pp = parsePrice(it.price);
        if (!pp.ok) return { ok: false, error: '"' + iname + '" 항목의 금액이 올바르지 않습니다.' };
        price = pp.value;
      }
      // (구버전 백업의 qty/unit는 무시한다: 수량 칸이 금액 칸으로 바뀜)
      items.push({
        id: iid,
        categoryId: it.categoryId,
        name: iname.slice(0, 60),
        price: price,
        tags: normalizeTags(it.tags),
        sub: typeof it.sub === 'string' ? it.sub.trim().slice(0, 60) : '',
        memo: typeof it.memo === 'string' ? it.memo.trim().slice(0, 200) : '',
        role: typeof it.role === 'string' ? it.role.trim().slice(0, 40) : '',
        done: it.done === true,
        excluded: it.excluded === true
      });
    }
    // 준비물의 상세 분류는 자기 분류에 실제로 있는 것만 유지
    var subIndex = {};
    categories.forEach(function (c) { subIndex[c.id] = {}; c.subs.forEach(function (sb) { subIndex[c.id][sb.id] = true; }); });
    items.forEach(function (it) { if (it.sub && !(subIndex[it.categoryId] || {})[it.sub]) it.sub = ''; });
    // notes are optional (added after v1 launch); missing or malformed list => empty
    var notes = [];
    if (raw.notes !== undefined) {
      if (!Array.isArray(raw.notes)) return { ok: false, error: '진료 메모 목록이 올바르지 않습니다.' };
      var seenNote = {};
      for (var k = 0; k < raw.notes.length; k++) {
        var nt = raw.notes[k];
        if (!nt || typeof nt !== 'object') return { ok: false, error: (k + 1) + '번째 진료 메모가 올바르지 않습니다.' };
        var nid = typeof nt.id === 'string' ? nt.id.trim() : '';
        if (!nid) return { ok: false, error: (k + 1) + '번째 진료 메모에 ID가 없습니다.' };
        if (seenNote[nid]) return { ok: false, error: '진료 메모 ID가 중복되었습니다: ' + nid };
        seenNote[nid] = true;
        var ndate = typeof nt.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(nt.date) ? nt.date : '';
        var ntitle = typeof nt.title === 'string' ? nt.title.trim().slice(0, 60) : '';
        var nbody = typeof nt.body === 'string' ? nt.body.replace(/\r\n?/g, '\n').trim().slice(0, NOTE_MAX) : '';
        if (!ntitle && !nbody) return { ok: false, error: (k + 1) + '번째 진료 메모가 비어 있습니다.' };
        notes.push({ id: nid, date: ndate, title: ntitle, body: nbody, fav: nt.fav === true, likes: normalizeLikes(nt.likes), comments: normalizeComments(nt.comments) });
      }
    }
    var highlights = typeof raw.highlights === 'string' ? cleanHighlights(raw.highlights) : '';
    var picks = normalizePicks(raw.picks);

    // 택일 후보 (structured)
    var dates = [];
    var seenDate = {};
    if (raw.dates !== undefined) {
      if (!Array.isArray(raw.dates)) return { ok: false, error: '택일 후보 목록이 올바르지 않습니다.' };
      for (var di = 0; di < raw.dates.length; di++) {
        var dc = raw.dates[di];
        if (!dc || typeof dc !== 'object') return { ok: false, error: (di + 1) + '번째 택일 후보가 올바르지 않습니다.' };
        var did = typeof dc.id === 'string' ? dc.id.trim() : '';
        if (!did) return { ok: false, error: (di + 1) + '번째 택일 후보에 ID가 없습니다.' };
        if (seenDate[did]) return { ok: false, error: '택일 후보 ID가 중복되었습니다: ' + did };
        var ddate = typeof dc.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dc.date) ? dc.date : '';
        var dtime = typeof dc.time === 'string' ? dc.time.trim().slice(0, DATE_TIME_MAX) : '';
        var dlabel = typeof dc.label === 'string' ? dc.label.trim().slice(0, DATE_LABEL_MAX) : '';
        var dmemo = typeof dc.memo === 'string' ? dc.memo.replace(/\r\n?/g, '\n').trim().slice(0, DATE_MEMO_MAX) : '';
        if (!ddate && !dlabel && !dmemo && !dtime) return { ok: false, error: (di + 1) + '번째 택일 후보가 비어 있습니다.' };
        seenDate[did] = true;
        dates.push({ id: did, date: ddate, time: dtime, label: dlabel, memo: dmemo, fav: dc.fav === true, likes: normalizeLikes(dc.likes), comments: normalizeComments(dc.comments) });
      }
    }

    // 이름 후보 (한자 풀이 + 택일 연결)
    var names = [];
    var seenName = {};
    if (raw.names !== undefined) {
      if (!Array.isArray(raw.names)) return { ok: false, error: '이름 후보 목록이 올바르지 않습니다.' };
      for (var ni = 0; ni < raw.names.length; ni++) {
        var nc = raw.names[ni];
        if (!nc || typeof nc !== 'object') return { ok: false, error: (ni + 1) + '번째 이름 후보가 올바르지 않습니다.' };
        var nid2 = typeof nc.id === 'string' ? nc.id.trim() : '';
        var nname = typeof nc.name === 'string' ? nc.name.trim().slice(0, NAME_MAX) : '';
        if (!nid2) return { ok: false, error: (ni + 1) + '번째 이름 후보에 ID가 없습니다.' };
        if (!nname) return { ok: false, error: (ni + 1) + '번째 이름 후보의 이름이 비어 있습니다.' };
        if (seenName[nid2]) return { ok: false, error: '이름 후보 ID가 중복되었습니다: ' + nid2 };
        seenName[nid2] = true;
        var hanja = [];
        asArray(nc.hanja).forEach(function (h) {
          if (!h || typeof h !== 'object') return;
          var chars = typeof h.chars === 'string' ? h.chars.trim().slice(0, HANJA_CHARS_MAX) : '';
          var meaning = typeof h.meaning === 'string' ? h.meaning.trim().slice(0, HANJA_MEANING_MAX) : '';
          if (!chars && !meaning) return;
          hanja.push({ id: (typeof h.id === 'string' && h.id) ? h.id : uid(), chars: chars, meaning: meaning });
        });
        var dateIds = asArray(nc.dateIds).filter(function (x) { return typeof x === 'string' && seenDate[x]; });
        names.push({
          id: nid2, name: nname, favorite: nc.favorite === true,
          memo: typeof nc.memo === 'string' ? nc.memo.replace(/\r\n?/g, '\n').trim().slice(0, NAME_MEMO_MAX) : '',
          hanja: hanja, dateIds: dateIds, likes: normalizeLikes(nc.likes), comments: normalizeComments(nc.comments)
        });
      }
    }

    var dueDate = typeof raw.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate) ? raw.dueDate : '';
    var anniversary = typeof raw.anniversary === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.anniversary) ? raw.anniversary : '';
    var weekBase = typeof raw.weekBase === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.weekBase) ? raw.weekBase : '';
    var goal = normalizeGoal(raw.goal);
    var hospDoneAt = typeof raw.hospDoneAt === 'number' && raw.hospDoneAt > 0 ? raw.hospDoneAt : 0;
    var ledger = normalizeLedger(raw.ledger);
    var ledgerCats = normalizeLedgerCats(raw.ledgerCats);
    var ledgerFavs = normalizeLedgerFavs(raw.ledgerFavs);
    var ledgerRecs = normalizeLedgerRecs(raw.ledgerRecs);
    var ledgerInst = normalizeLedgerInst(raw.ledgerInst);
    var ledgerWho = Array.isArray(raw.ledgerWho) ? raw.ledgerWho.filter(function (t) { return typeof t === 'string' && t.trim(); }).map(function (t) { return t.trim().slice(0, 12); }).filter(function (t, i, a) { return a.indexOf(t) === i && t !== '함께'; }).slice(0, 10) : [];
    var ledgerPays = Array.isArray(raw.ledgerPays) ? raw.ledgerPays.filter(function (t) { return typeof t === 'string' && t.trim(); }).map(function (t) { return t.trim().slice(0, LP_NAME_MAX); }).filter(function (t, i, a) { return a.indexOf(t) === i; }).slice(0, 20) : [];
    var budget = typeof raw.budget === 'number' && isFinite(raw.budget) && raw.budget > 0 ? Math.min(Math.round(raw.budget), PRICE_MAX) : 0;
    var budgetFrom = foldOnly(budget, raw.budgetFrom, raw.budgetOnly), budgetOnly = {};
    var memo = typeof raw.memo === 'string' ? raw.memo.replace(/\r\n?/g, '\n').slice(0, MEMO_MAX) : '';
    var memos = [];
    var seenMemo = {};
    if (raw.memos !== undefined) {
      if (!Array.isArray(raw.memos)) return { ok: false, error: '메모 목록이 올바르지 않습니다.' };
      for (var mi = 0; mi < raw.memos.length; mi++) {
        var mm = raw.memos[mi];
        if (!mm || typeof mm !== 'object') return { ok: false, error: (mi + 1) + '번째 메모가 올바르지 않습니다.' };
        var mid = typeof mm.id === 'string' ? mm.id.trim() : '';
        var mtext = typeof mm.text === 'string' ? mm.text.replace(/\r\n?/g, '\n').slice(0, MEMO_MAX) : '';
        var mtables = normalizeTables(mm.tables);
        if (!mid || (!mtext.trim() && !mtables.length) || seenMemo[mid]) continue; // empty or duplicate memos are dropped
        seenMemo[mid] = true;
        memos.push({ id: mid, text: mtext, updated: typeof mm.updated === 'number' ? mm.updated : 0, who: typeof mm.who === 'string' ? mm.who.trim().slice(0, 12) : '', fav: mm.fav === true, likes: normalizeLikes(mm.likes), comments: normalizeComments(mm.comments), tables: mtables });
      }
    }
    if (memo.trim() && !seenMemo['legacy-memo']) { memos.push({ id: 'legacy-memo', text: memo, updated: 0, who: '', fav: false, likes: [], comments: [], tables: [] }); }
    memo = '';

    // 정부 지원 체크리스트
    var supports = [];
    var seenSup = {};
    if (raw.supports !== undefined) {
      if (!Array.isArray(raw.supports)) return { ok: false, error: '정부 지원 목록이 올바르지 않습니다.' };
      for (var si = 0; si < raw.supports.length; si++) {
        var sp = raw.supports[si];
        if (!sp || typeof sp !== 'object') return { ok: false, error: (si + 1) + '번째 지원 항목이 올바르지 않습니다.' };
        var spid = typeof sp.id === 'string' ? sp.id.trim() : '';
        var sptitle = typeof sp.title === 'string' ? sp.title.trim().slice(0, 60) : '';
        if (!spid) return { ok: false, error: (si + 1) + '번째 지원 항목에 ID가 없습니다.' };
        if (!sptitle) return { ok: false, error: (si + 1) + '번째 지원 항목의 제목이 비어 있습니다.' };
        if (seenSup[spid]) return { ok: false, error: '지원 항목 ID가 중복되었습니다: ' + spid };
        seenSup[spid] = true;
        var str = function (v, n) { return typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, n) : ''; };
        var spstatus = SUPPORT_STATUS.indexOf(sp.status) !== -1 ? sp.status : 'todo';
        supports.push({ id: spid, title: sptitle, target: str(sp.target, 300), benefit: str(sp.benefit, 500), howto: str(sp.howto, 500),
          deadline: (typeof sp.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sp.deadline)) ? sp.deadline : '',
          link: str(sp.link, 300), status: spstatus, memo: str(sp.memo, 500),
          stage: SUPPORT_STAGES.indexOf(sp.stage) !== -1 ? sp.stage : 'birth',
          amount: str(sp.amount, 40), amountWon: (typeof sp.amountWon === 'number' && isFinite(sp.amountWon) && sp.amountWon >= 0) ? Math.round(sp.amountWon) : null,
          where: str(sp.where, 120), dueText: str(sp.dueText, 60),
          dueBase: SUPPORT_DUE_BASE.indexOf(sp.dueBase) !== -1 ? sp.dueBase : '',
          dueDays: (typeof sp.dueDays === 'number' && isFinite(sp.dueDays)) ? Math.round(sp.dueDays) : null,
          received: (typeof sp.received === 'number' && isFinite(sp.received) && sp.received >= 0) ? Math.round(sp.received) : null,
          useBy: (typeof sp.useBy === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sp.useBy)) ? sp.useBy : '',
          spends: (Array.isArray(sp.spends) ? sp.spends : []).filter(function (e) { return e && typeof e.id === 'string' && e.id && typeof e.amount === 'number' && isFinite(e.amount) && e.amount > 0 && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date); })
            .map(function (e) { return { id: e.id, date: e.date, tag: typeof e.tag === 'string' ? e.tag.trim().slice(0, 12) : '', text: typeof e.text === 'string' ? e.text.trim().slice(0, 40) : '', amount: Math.round(e.amount), who: typeof e.who === 'string' ? e.who.trim().slice(0, 12) : '' }; }) });
      }
    }
    // 출산 당일 할 일 (올바르지 않은 항목은 건너뛴다)
    var birthTasks = [];
    var seenBt = {};
    if (Array.isArray(raw.birthTasks)) {
      raw.birthTasks.forEach(function (t) {
        if (!t || typeof t !== 'object') return;
        var tid = typeof t.id === 'string' ? t.id.trim() : '';
        var ttext = typeof t.text === 'string' ? t.text.replace(/\s+/g, ' ').trim().slice(0, BT_TEXT_MAX) : '';
        if (!tid || !ttext || seenBt[tid]) return;
        seenBt[tid] = true;
        birthTasks.push({ id: tid, stage: BT_STAGE_KEYS.indexOf(t.stage) !== -1 ? t.stage : 'prep', text: ttext,
          note: typeof t.note === 'string' ? t.note.replace(/\r\n?/g, '\n').trim().slice(0, BT_NOTE_MAX) : '',
          done: t.done === true, link: BT_LINKS.indexOf(t.link) !== -1 ? t.link : '', csec: t.csec === true });
      });
    }
    // 아기: 태어난 날 · 성장 기록 · 육아 일지 (올바르지 않은 항목은 건너뛴다)
    var spendTags = Array.isArray(raw.spendTags) ? raw.spendTags.filter(function (t) { return typeof t === 'string' && t.trim(); }).map(function (t) { return t.trim().slice(0, 12); }).filter(function (t, i, a) { return a.indexOf(t) === i; }).slice(0, 30) : [];
    var birthDate = typeof raw.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.birthDate) ? raw.birthDate : '';
    var numIn = function (v, lo, hi) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? Math.round(v * 100) / 100 : null; };
    var growth = [], seenGr = {};
    (Array.isArray(raw.growth) ? raw.growth : []).forEach(function (g) {
      if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !g.id || seenGr[g.id]) return;
      if (typeof g.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(g.date)) return;
      var w = numIn(g.weight, 0.3, 60), ht = numIn(g.height, 20, 160), hd = numIn(g.head, 15, 70);
      if (w === null && ht === null && hd === null) return;
      seenGr[g.id] = true;
      growth.push({ id: g.id, date: g.date, weight: w, height: ht, head: hd, memo: typeof g.memo === 'string' ? g.memo.trim().slice(0, 100) : '' });
    });
    var babyLog = [], seenBl = {};
    (Array.isArray(raw.babyLog) ? raw.babyLog : []).forEach(function (e) {
      if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !e.id || seenBl[e.id]) return;
      if (BL_KIND_KEYS.indexOf(e.kind) === -1 || typeof e.t !== 'number' || !isFinite(e.t) || e.t <= 0) return;
      seenBl[e.id] = true;
      babyLog.push({ id: e.id, kind: e.kind, t: Math.round(e.t), who: typeof e.who === 'string' ? e.who.trim().slice(0, 12) : '', detail: typeof e.detail === 'string' ? e.detail.trim().slice(0, 100) : '' });
    });
    var careTasks = [], seenCt = {};
    (Array.isArray(raw.careTasks) ? raw.careTasks : []).forEach(function (t) {
      if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !t.id || seenCt[t.id]) return;
      var ctext = typeof t.text === 'string' ? t.text.trim().slice(0, 60) : '';
      if (!ctext || (t.place !== 'hosp' && t.place !== 'cc')) return;
      seenCt[t.id] = true;
      careTasks.push({ id: t.id, place: t.place, rel: (typeof t.rel === 'number' && isFinite(t.rel)) ? Math.max(-30, Math.min(60, Math.round(t.rel))) : 0, all: t.all === true, text: ctext,
        why: typeof t.why === 'string' ? t.why.trim().slice(0, 80) : '', link: (t.link === 'supports' || t.link === 'vaccine' || (typeof t.link === 'string' && /^tel:\d{4,12}$/.test(t.link))) ? t.link : '', done: t.done === true });
    });
    var careDates = {};
    if (raw.careDates && typeof raw.careDates === 'object') ['hospIn', 'surgery', 'hospOut', 'ccIn', 'ccOut'].forEach(function (k) { if (typeof raw.careDates[k] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.careDates[k])) careDates[k] = raw.careDates[k]; });
    var vaccines = [], seenVx = {};
    (Array.isArray(raw.vaccines) ? raw.vaccines : []).forEach(function (v) {
      if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !VX_DOSE_MAP[v.id] || seenVx[v.id]) return;
      if (typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return;
      seenVx[v.id] = true;
      vaccines.push({ id: v.id, date: v.date, place: typeof v.place === 'string' ? v.place.trim().slice(0, 40) : '', who: typeof v.who === 'string' ? v.who.trim().slice(0, 12) : '' });
    });
    var menus = normalizeMenus(raw.menus);
    return { ok: true, migrated: migrated, data: { version: DATA_VERSION, categories: categories, items: items, notes: notes, highlights: highlights, picks: picks, dates: dates, names: names, dueDate: dueDate, anniversary: anniversary, weekBase: weekBase, goal: goal, hospDoneAt: hospDoneAt, memo: memo, memos: memos, supports: supports, supportTracking: normalizeSupportTracking(raw.supportTracking), ledger: ledger, ledgerCats: ledgerCats, ledgerPays: ledgerPays, ledgerWho: ledgerWho, ledgerFavs: ledgerFavs, ledgerRecs: ledgerRecs, ledgerInst: ledgerInst, budget: budget, budgetFrom: budgetFrom, budgetOnly: budgetOnly, birthTasks: birthTasks, birthDate: birthDate, growth: growth, babyLog: babyLog, vaccines: vaccines, spendTags: spendTags, careTasks: careTasks, careDates: careDates, events: normalizeEvents(raw.events), supplies: normalizeSupplies(raw.supplies), supplyWarn: normalizeSupplyWarn(raw.supplyWarn), menus: menus, menuCats: normalizeMenuCats(raw.menuCats, menus), menuSeeded: raw.menuSeeded === true, meals: normalizeMeals(raw.meals), shop: normalizeShop(raw.shop), shopStores: normalizeStores(raw.shopStores), ledgerMemos: normalizeLedgerMemos(raw.ledgerMemos), ledgerMemoSeeded: raw.ledgerMemoSeeded === true, feedPlan: normalizeFeedPlan(raw.feedPlan) } };
  }

  /* ---------- storage ---------- */
  var storageOk = true;
  var warningKind = null; // 'save' | 'load'

  function loadState() {
    var raw = null;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      storageOk = false;
      showStorageWarning('브라우저 저장소에 접근할 수 없습니다. 변경 사항이 저장되지 않으니 JSON 내보내기로 백업하세요.', 'save');
      return { state: createDefaultState(), fresh: true };
    }
    if (raw === null) return { state: createDefaultState(), fresh: true };
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      backupCorrupt(raw);
      showStorageWarning('저장된 기록을 읽을 수 없어 기본 목록으로 시작합니다. 손상된 기록은 브라우저 저장소에 별도 보관했습니다.', 'load');
      return { state: createDefaultState(), fresh: true };
    }
    var result = normalizeState(parsed);
    if (!result.ok) {
      backupCorrupt(raw);
      showStorageWarning('저장된 기록이 손상되어 기본 목록으로 시작합니다. (' + result.error + ')', 'load');
      return { state: createDefaultState(), fresh: true };
    }
    if (result.migrated) {
      // persist filled-in defaults quietly; a failure here is reported on the next normal save
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result.data)); } catch (e) { /* ignore */ }
    }
    return { state: result.data, fresh: false };
  }

  function backupCorrupt(raw) {
    try { window.localStorage.setItem(STORAGE_KEY + ':corrupt-' + Date.now(), raw); } catch (e) { /* ignore */ }
  }

  var changeListeners = [];
  var applyingRemote = false;
  var touched = false; // true once the user changed anything on this device

  function saveState(opts) {
    opts = opts || {};
    var statusEl = $('#save-status');
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageOk = true;
      statusEl.textContent = (opts.remote ? '동기화됨 ' : '자동 저장됨 ') + timeStamp();
      statusEl.classList.remove('is-error');
      hideStorageWarning();
      if (!opts.silent && !applyingRemote) {
        if (!opts.initial) touched = true;
        changeListeners.forEach(function (cb) { try { cb(state); } catch (e) { /* listener errors must not break saving */ } });
      }
      return true;
    } catch (e) {
      storageOk = false;
      statusEl.textContent = '저장 실패';
      statusEl.classList.add('is-error');
      showStorageWarning('변경 사항을 저장하지 못했습니다. 저장 공간이 부족하거나 브라우저가 저장을 막고 있을 수 있습니다. JSON 내보내기로 백업하세요.', 'save');
      return false;
    }
  }

  function showStorageWarning(msg, kind) {
    var el = $('#storage-warning');
    warningKind = kind;
    el.textContent = msg;
    el.hidden = false;
  }
  function hideStorageWarning() {
    var el = $('#storage-warning');
    if (!el.hidden && warningKind === 'save') { el.hidden = true; el.textContent = ''; warningKind = null; }
  }

  /* ---------- state ---------- */
  var state;
  var ui = { filter: 'all', editMode: false, pendingUndo: null, undoTimer: null, collapsed: {}, noteForm: null, qtyEdit: null, highlightEdit: false, activeCategory: null, highlightsCollapsed: false, itemEdit: null, view: 'checklist', picksEdit: null, picksActive: 'gpt', dateEdit: null, nameEdit: null, search: '', searchOpen: false, stripOpen: false, onboardingDismissed: false, deviceName: '', autoName: '', toastRemote: true, activity: [], supportEdit: null, memoFocus: null, templateCleared: false, bulkOpen: null, doneTab: {}, tagFilter: {}, tagsMigrated: false, subTab: {}, subsMigrated: false, showSubLabel: false, recordTab: 'notes', planTab: 'picks', addSub: {}, addSubPick: {}, memoOpen: null, memoEdit: false, memoDraft: '', commentDraft: '', tableSel: null, noteComments: {}, noteCommentDraft: {}, noteOpen: null, noteDraft: null, pendingDraft: null, detailFrom: null, archiveTab: 'fav', rxOpen: {}, rxDraft: {}, ledgerMonth: '', ledgerForm: null, ledgerType: 'out', budgetEdit: false, settingsFrom: 'mamibag', portalSeeded: false, weekSeeded: false, hospSeeded: false, supportModal: null, supportFilter: 'all', supportsSeeded: false, birthSeeded: false, birthEdit: false, birthFilter: 'all', birthHideCsec: false, birthExpand: {}, birthForm: null, grForm: null, blEdit: null, logDay: '', blTab: 'log', blRange: 'day', blMetric: 'feed', blSelect: false, blSel: {}, blMonth: '', vxSheet: null, vxInfo: null, vxPastOpen: false, spSpendOpen: {}, spSpendTag: '', spSpendMore: {}, spTagEdit: false, spDraft: {}, careSeeded: false, bdTab: 'todo', careExpand: {}, careAdd: null, careDateEdit: false, showRoles: true, yunTab: 'menu', yunDay: '', yunPick: '', yunIngEdit: null, yunItemEdit: null, yunStore: '', yunShopBy: 'menu', yunOpen: {}, yunStoresEdit: false, yunMenuForm: null, yunDraft: null, faRange: 7, faPlanEdit: false };

  // Active tab (narrow screens): falls back to the first category when the saved one is gone.
  function activeCategoryId() {
    if (!state.categories.length) return null;
    for (var i = 0; i < state.categories.length; i++) if (state.categories[i].id === ui.activeCategory) return ui.activeCategory;
    return state.categories[0].id;
  }

  function setActiveCategory(id) {
    ui.activeCategory = id;
    ui.qtyEdit = null;
    ui.itemEdit = null;
    saveUiPrefs();
    render();
  }

  function toggleHighlightsCollapsed() {
    ui.highlightsCollapsed = !ui.highlightsCollapsed;
    saveUiPrefs();
    renderHighlights();
  }

  var uiPrefsFound = false;
  function loadUiPrefs() {
    try {
      var raw = window.localStorage.getItem(UI_KEY);
      if (!raw) return;
      uiPrefsFound = true;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.collapsed && typeof parsed.collapsed === 'object') ui.collapsed = parsed.collapsed;
        if (typeof parsed.activeCategory === 'string') ui.activeCategory = parsed.activeCategory;
        ui.highlightsCollapsed = parsed.highlightsCollapsed === true;
        if (VIEWS.indexOf(parsed.view) !== -1) ui.view = shownView(parsed.view);
        ui.portalSeeded = parsed.portalSeeded === true;
        ui.weekSeeded = parsed.weekSeeded === true;
        ui.hospSeeded = parsed.hospSeeded === true;
        ui.onboardingDismissed = parsed.onboardingDismissed === true;
        if (typeof parsed.deviceName === 'string') ui.deviceName = parsed.deviceName.slice(0, 12);
        if (typeof parsed.autoName === 'string') ui.autoName = parsed.autoName.slice(0, 12);
        ui.templateCleared = parsed.templateCleared === true;
        ui.tagsMigrated = parsed.tagsMigrated === true;
        ui.subsMigrated = parsed.subsMigrated === true;
        ui.supportsSeeded = parsed.supportsSeeded === true;
        ui.birthSeeded = parsed.birthSeeded === true;
        ui.careSeeded = parsed.careSeeded === true;
        if (parsed.bdTab === 'todo' || parsed.bdTab === 'hosp' || parsed.bdTab === 'cc') ui.bdTab = parsed.bdTab;
        if (parsed.showRoles === false) ui.showRoles = false;
        if (parsed.yunTab === 'plan' || parsed.yunTab === 'shop') ui.yunTab = parsed.yunTab;
        if (typeof parsed.yunStore === 'string') ui.yunStore = parsed.yunStore.slice(0, 8);
        if (parsed.yunShopBy === 'store') ui.yunShopBy = 'store';
        if (parsed.birthFilter === 'all' || parsed.birthFilter === 'remain') ui.birthFilter = parsed.birthFilter;
        ui.birthHideCsec = parsed.birthHideCsec === true;
        if (parsed.draft && typeof parsed.draft === 'object') ui.pendingDraft = parsed.draft;
        if (parsed.addSub && typeof parsed.addSub === 'object') ui.addSub = parsed.addSub;
        if (parsed.archiveTab === 'fav' || parsed.archiveTab === 'like') ui.archiveTab = parsed.archiveTab;
        if (parsed.recordTab === 'notes' || parsed.recordTab === 'memos') ui.recordTab = parsed.recordTab;
        if (parsed.planTab === 'picks' || parsed.planTab === 'names') ui.planTab = parsed.planTab;
        if (parsed.subTab && typeof parsed.subTab === 'object') ui.subTab = parsed.subTab;
        if (parsed.doneTab && typeof parsed.doneTab === 'object') ui.doneTab = parsed.doneTab;
        if (parsed.tagFilter && typeof parsed.tagFilter === 'object') ui.tagFilter = parsed.tagFilter;
        if (parsed.toastRemote === false) ui.toastRemote = false;
        if (parsed.picksActive === 'gpt' || parsed.picksActive === 'claude') ui.picksActive = parsed.picksActive;
      }
    } catch (e) { /* UI preferences are optional */ }
  }

  // 작성 중인 메모/일지: 앱을 잠깐 벗어나거나 홈 화면 웹앱이 다시 켜져도 그대로 이어서 쓸 수 있게 남겨 둔다
  function draftSnapshot() {
    var d = {};
    if (ui.memoEdit && ui.memoOpen) d.memo = { open: ui.memoOpen, text: String(ui.memoDraft || '') };
    if (ui.noteForm && ui.noteDraft && ui.noteDraft.form === ui.noteForm) d.note = { form: ui.noteForm, open: ui.noteOpen || null, date: ui.noteDraft.date || '', title: ui.noteDraft.title || '', body: ui.noteDraft.body || '' };
    return d;
  }
  var draftSaveTimer = null;
  function persistDraftSoon() { clearTimeout(draftSaveTimer); draftSaveTimer = setTimeout(saveUiPrefs, 400); }
  function syncNoteDraftFromDom() {
    var nf = document.querySelector('#view-notes form[data-note-form]');
    if (nf) ui.noteDraft = { form: nf.dataset.noteForm, date: nf.elements.date.value, title: nf.elements.title.value, body: nf.elements.body.value };
  }
  function restoreDrafts() {
    var d = ui.pendingDraft; ui.pendingDraft = null;
    if (!d) return false;
    var restored = false;
    if (d.memo && d.memo.open && (d.memo.open === 'new' || findMemo(d.memo.open))) {
      if (d.memo.open === 'new' && !String(d.memo.text || '').trim()) { /* 빈 새 메모는 복원하지 않음 */ }
      else { ui.view = 'memos'; ui.recordTab = 'memos'; ui.memoOpen = d.memo.open; ui.memoEdit = true; ui.memoDraft = String(d.memo.text || ''); restored = true; }
    } else if (d.note && d.note.form && (d.note.form === 'new' || findNote(d.note.form))) {
      if (d.note.form === 'new' && !String(d.note.title || '').trim() && !String(d.note.body || '').trim()) { /* 빈 새 일지는 복원하지 않음 */ }
      else { ui.view = 'notes'; ui.recordTab = 'notes'; ui.noteForm = d.note.form; ui.noteOpen = d.note.form !== 'new' ? d.note.form : null; ui.noteDraft = { form: d.note.form, date: d.note.date || '', title: d.note.title || '', body: d.note.body || '' }; restored = true; }
    }
    if (restored) { try { window.sessionStorage.setItem(SESSION_VIEW_KEY, ui.view); } catch (e) { /* ignore */ } }
    return restored;
  }
  function saveUiPrefs() {
    try {
      var keep = {};
      state.categories.forEach(function (c) { if (ui.collapsed[c.id]) keep[c.id] = true; });
      ui.collapsed = keep;
      window.localStorage.setItem(UI_KEY, JSON.stringify({
        collapsed: ui.collapsed,
        activeCategory: ui.activeCategory,
        picksActive: ui.picksActive,
        view: ui.view,
        onboardingDismissed: ui.onboardingDismissed,
        deviceName: ui.deviceName,
        autoName: ui.autoName,
        templateCleared: ui.templateCleared,
        tagsMigrated: ui.tagsMigrated,
        subsMigrated: ui.subsMigrated,
        supportsSeeded: ui.supportsSeeded,
        birthSeeded: ui.birthSeeded,
        careSeeded: ui.careSeeded,
        bdTab: ui.bdTab,
        showRoles: ui.showRoles,
        yunTab: ui.yunTab,
        yunStore: ui.yunStore,
        yunShopBy: ui.yunShopBy,
        birthFilter: ui.birthFilter,
        birthHideCsec: ui.birthHideCsec,
        draft: draftSnapshot(),
        recordTab: ui.recordTab,
        archiveTab: ui.archiveTab,
        addSub: ui.addSub,
        planTab: ui.planTab,
        subTab: ui.subTab,
        doneTab: ui.doneTab,
        tagFilter: ui.tagFilter,
        toastRemote: ui.toastRemote,
        portalSeeded: ui.portalSeeded,
        weekSeeded: ui.weekSeeded,
        hospSeeded: ui.hospSeeded,
        highlightsCollapsed: ui.highlightsCollapsed
      }));
    } catch (e) { /* ignore */ }
  }

  function toggleCollapsed(categoryId) {
    if (ui.collapsed[categoryId]) delete ui.collapsed[categoryId];
    else ui.collapsed[categoryId] = true;
    saveUiPrefs();
    render();
  }

  function itemsOf(categoryId) {
    return state.items.filter(function (it) { return it.categoryId === categoryId; });
  }

  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }

  function findCategory(id) {
    for (var i = 0; i < state.categories.length; i++) if (state.categories[i].id === id) return state.categories[i];
    return null;
  }

  function computeProgress(items) {
    var total = 0, done = 0, excluded = 0, sum = 0, priced = 0;
    items.forEach(function (it) {
      if (it.excluded) { excluded++; return; }
      total++;
      if (it.done) done++;
      if (typeof it.price === 'number') { sum += it.price; priced++; }
    });
    var percent = 0;
    var result_sum = sum;
    if (total > 0) {
      percent = done === total ? 100 : Math.min(99, Math.floor((done / total) * 100));
    }
    return { total: total, done: done, excluded: excluded, percent: percent, sum: result_sum, priced: priced };
  }

  // 화면용: '합계 12,000원' 부분만 굵게
  function progressHtml(p) {
    var base = escapeHtml(progressText(p, true));
    if (p.total > 0 && p.sum > 0) base += ' · <b class="sum">합계 ' + escapeHtml(formatWon(p.sum)) + '</b>';
    return base;
  }
  function progressText(p, noSum) {
    if (p.total === 0) {
      return p.excluded > 0 ? '준비 항목 없음 · 제외 ' + p.excluded + '개' : '준비 항목 없음';
    }
    var t = p.done + '/' + p.total + '개 완료 · ' + p.percent + '%';
    if (p.excluded > 0) t += ' · 제외 ' + p.excluded + '개';
    if (p.sum > 0 && !noSum) t += ' · 합계 ' + formatWon(p.sum);
    return t;
  }

  // 금액 정렬: 금액 없는 항목은 항상 맨 아래, 같은 금액은 원래 순서 유지
  function sortItems(list, mode) {
    if (mode !== 'price-desc' && mode !== 'price-asc') return list;
    var dir = mode === 'price-desc' ? -1 : 1;
    return list.map(function (it, i) { return { it: it, i: i }; }).sort(function (a, b) {
      var pa = a.it.price, pb = b.it.price;
      if (pa === null && pb === null) return a.i - b.i;
      if (pa === null) return 1;
      if (pb === null) return -1;
      if (pa !== pb) return (pa - pb) * dir;
      return a.i - b.i;
    }).map(function (x) { return x.it; });
  }

  function doneTabOf(catId) { var v = ui.doneTab[catId]; return v === 'todo' || v === 'done' ? v : 'all'; }
  function tagFilterOf(catId) { return typeof ui.tagFilter[catId] === 'string' ? ui.tagFilter[catId] : ''; }
  function matchesCategoryView(cat, it) {
    if (ui.editMode) return true;
    if (cat.doneTabs) {
      var dt = doneTabOf(cat.id);
      if (dt === 'todo' && (it.done || it.excluded)) return false;
      if (dt === 'done' && (!it.done || it.excluded)) return false;
    }
    var tf = tagFilterOf(cat.id);
    if (tf && (!it.tags || it.tags.indexOf(tf) === -1)) return false;
    return true;
  }
  function tagCounts(items) {
    var counts = {}; var order = [];
    items.forEach(function (it) { (it.tags || []).forEach(function (t) { if (!counts[t]) { counts[t] = 0; order.push(t); } counts[t]++; }); });
    order.sort(function (a, b) { var ia = TAG_NAMES.indexOf(a), ib = TAG_NAMES.indexOf(b); if (ia === -1) ia = 99; if (ib === -1) ib = 99; return ia - ib || a.localeCompare(b); });
    return { counts: counts, order: order };
  }

  function matchesFilter(it) {
    switch (ui.filter) {
      case 'todo': return !it.excluded && !it.done;
      case 'done': return !it.excluded && it.done;
      case 'excluded': return it.excluded;
      default: return true;
    }
  }

  function emptyMessage(catItems) {
    if (catItems.length === 0) return '아직 준비물이 없습니다. 위 칸에 이름을 적고 추가를 누르세요. 한 번에 여러 개를 넣으려면 ‘여러 개’를 누르세요.';
    if (!ui.editMode) { var c0 = findCategory(catItems[0].categoryId); if (c0 && (tagFilterOf(c0.id) || (c0.doneTabs && doneTabOf(c0.id) !== 'all'))) return '이 조건에 맞는 준비물이 없습니다. 위의 탭이나 이름 칩을 ‘전체’로 바꿔 보세요.'; }
    switch (ui.filter) {
      case 'todo': return '미완료 항목이 없습니다. 이 분류는 준비를 마쳤어요.';
      case 'done': return '아직 완료한 항목이 없습니다.';
      case 'excluded': return '제외한 항목이 없습니다.';
      default: return '표시할 항목이 없습니다.';
    }
  }

  /* ---------- rendering ---------- */
  function focusKeyOf(el) {
    while (el && el !== document.body) {
      if (el.dataset && el.dataset.focusKey) return el.dataset.focusKey;
      el = el.parentElement;
    }
    return null;
  }

  // 지금 화면이 속한 공간: portal · ledger · mamibag (포털에서 연 설정은 'settings')
  function spaceOf(view) {
    if (view === 'portal' || view === 'ledger' || view === 'calendar' || view === 'yun') return view;
    if (view === 'settings' && ui.settingsFrom !== 'mamibag') return 'settings';
    return 'mamibag';
  }
  function setView(view, from, fromHistory) {
    view = shownView(view);
    if (VIEWS.indexOf(view) === -1) return;
    if (!fromHistory && view !== ui.view) { try { window.history.pushState({ view: view }, ''); } catch (e) { /* ignore */ } }
    if (view === 'settings') ui.settingsFrom = from || (spaceOf(ui.view) === 'mamibag' ? 'mamibag' : spaceOf(ui.view));
    if (ui.view === view) { render(); return; }
    if (view !== 'ledger') ui.ledgerForm = null;
    if (calOpenState && view !== 'calendar') calClose(true);
    if (ui.view === 'memos' && ui.memoOpen) closeMemo();
    if (ui.view === 'notes' && ui.noteOpen && view !== 'notes') closeNote();
    if (view !== 'notes' && view !== 'memos') ui.detailFrom = null;
    if (ui.view === 'supports' && ui.supportModal) { ui.supportModal = null; document.body.classList.remove('has-modal'); }
    if (ui.view === 'birthday') { ui.birthEdit = false; ui.birthForm = null; }
    if (ui.view === 'growth') ui.grForm = null;
    if (ui.view === 'feeding') ui.faPlanEdit = false;
    if (ui.view === 'babylog') { ui.blEdit = null; ui.blSelect = false; ui.blSel = {}; closeBlGuide(); }
    if (ui.view === 'vaccine') closeVxSheet(true);
    if (suOpenState && view !== 'supplies') suClose(true);
    if (yunModalState && view !== 'yun') yunClose(true);
    if (view !== 'yun') { ui.yunIngEdit = null; ui.yunItemEdit = null; ui.yunStoresEdit = false; }
    ui.view = view;
    if (view === 'notes' || view === 'memos') ui.recordTab = view;
    if (view === 'picks' || view === 'names') ui.planTab = view;
    ui.qtyEdit = null;
    ui.itemEdit = null;
    ui.dateEdit = null;
    ui.nameEdit = null;
    ui.supportEdit = null;
    saveUiPrefs();
    try { window.sessionStorage.setItem(SESSION_VIEW_KEY, view); } catch (e) { /* ignore */ }
    render();
    window.scrollTo(0, 0);
  }
  var SESSION_VIEW_KEY = 'luckybbu:view';

  function renderPrimaryTabs() {
    var p = computeProgress(state.items);
    document.body.classList.toggle('is-checklist-view', ui.view === 'checklist');
    var cCount = $('#ptab-checklist-count');
    if (cCount) cCount.textContent = p.total ? p.done + '/' + p.total : '';
    var nCount = $('#ptab-notes-count');
    if (nCount) nCount.textContent = state.notes.length ? String(state.notes.length) : '';
    var pkFilled = PICK_KEYS.filter(function (k) { return state.picks && state.picks[k]; }).length;
    var pkCount = $('#ptab-picks-count');
    if (pkCount) pkCount.textContent = pkFilled ? String(pkFilled) : '';
    var nmCount = $('#ptab-names-count');
    if (nmCount) nmCount.textContent = state.names.length ? String(state.names.length) : '';
    var group = (ui.view === 'notes' || ui.view === 'memos') ? 'record' : (ui.view === 'picks' || ui.view === 'names') ? 'plan' : '';
    var counts = { notes: state.notes.length, memos: state.memos.length, picks: state.dates.length + pkFilled, names: state.names.length };
    Array.prototype.forEach.call(document.querySelectorAll('.view-switch__btn'), function (b) {
      var on = b.dataset.target === ui.view;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      var c = b.querySelector('[data-count]'); if (c) c.textContent = counts[c.dataset.count] ? String(counts[c.dataset.count]) : '';
    });
    var mc = $('#memos-count'); if (mc) mc.textContent = counts.memos ? counts.memos + '개' : '';
    Array.prototype.forEach.call(document.querySelectorAll('.primary-tab'), function (btn) {
      var active = btn.dataset.group ? btn.dataset.group === group : btn.dataset.view === ui.view;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });
    var space = spaceOf(ui.view);
    document.body.dataset.space = space;
    var vpo = $('#view-portal'); if (vpo) vpo.hidden = ui.view !== 'portal';
    var vle = $('#view-ledger'); if (vle) vle.hidden = ui.view !== 'ledger';
    var vca = $('#view-calendar'); if (vca) vca.hidden = ui.view !== 'calendar';
    var vyu = $('#view-yun'); if (vyu) vyu.hidden = ui.view !== 'yun';
    var ptabsNav = $('#primary-tabs'); if (ptabsNav) ptabsNav.hidden = space !== 'mamibag';
    var back = $('#space-back'); if (back) back.hidden = space === 'portal';
    var titleText = $('#app-title-text');
    if (titleText) titleText.textContent = space === 'ledger' ? '가계부' : space === 'calendar' ? '캘린더' : space === 'yun' ? '윤식당' : space === 'settings' ? '설정' : '이도로그';
    var titleBtn = $('#app-title-btn');
    if (titleBtn) { titleBtn.dataset.action = space === 'mamibag' ? 'go-home' : (space === 'ledger' ? 'go-ledger' : space === 'calendar' ? 'go-calendar' : space === 'yun' ? 'go-yun' : 'go-portal'); titleBtn.setAttribute('aria-label', space === 'mamibag' ? '이도로그 홈으로' : titleText ? titleText.textContent : ''); }
    var vh = $('#view-home');
    if (vh) vh.hidden = ui.view !== 'home';
    var vs = $('#view-settings'); if (vs) vs.hidden = ui.view !== 'settings';
    var vsp = $('#view-supports'); if (vsp) vsp.hidden = ui.view !== 'supports';
    var vbd = $('#view-birthday'); if (vbd) vbd.hidden = ui.view !== 'birthday';
    var vgr = $('#view-growth'); if (vgr) vgr.hidden = ui.view !== 'growth';
    var vbl = $('#view-babylog'); if (vbl) vbl.hidden = ui.view !== 'babylog';
    var vfe = $('#view-feeding'); if (vfe) vfe.hidden = ui.view !== 'feeding';
    var vvx = $('#view-vaccine'); if (vvx) vvx.hidden = ui.view !== 'vaccine';
    $('#view-pediatric-er').hidden = ui.view !== 'pediatric-er';
    var vsu = $('#view-supplies'); if (vsu) vsu.hidden = ui.view !== 'supplies';
    var vmm = $('#view-memos'); if (vmm) vmm.hidden = ui.view !== 'memos';
    var vc = $('#view-checklist'), vn = $('#view-notes'), vp = $('#view-picks'), vm = $('#view-names');
    if (vc) vc.hidden = ui.view !== 'checklist';
    if (vn) vn.hidden = ui.view !== 'notes';
    if (vp) vp.hidden = ui.view !== 'picks';
    if (vm) vm.hidden = ui.view !== 'names';
  }

  function updateTabScroll(bar) {
    if (!bar) return;
    var scrollable = bar.scrollWidth > bar.clientWidth + 2;
    bar.classList.toggle('is-scrollable', scrollable);
    if (!scrollable) return;
    var active = bar.querySelector('.is-active');
    if (!active) return;
    var al = active.offsetLeft, ar = al + active.offsetWidth;
    if (al < bar.scrollLeft) bar.scrollLeft = Math.max(0, al - 8);
    else if (ar > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = ar - bar.clientWidth + 8;
  }

  // 상세 분류 탭 줄: 다시 그린 뒤 선택된 탭이 보이도록 가로 위치를 맞춘다
  var renderCategoriesBase = renderCategories;
  renderCategories = function () {
    renderCategoriesBase.apply(this, arguments);
    Array.prototype.forEach.call(document.querySelectorAll('.sub-tabs'), function (bar) {
      var on = bar.querySelector('.is-active'); if (!on) return;
      var l = on.offsetLeft - bar.offsetLeft, r = l + on.offsetWidth;
      if (l < bar.scrollLeft) bar.scrollLeft = Math.max(0, l - 16);
      else if (r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = r - bar.clientWidth + 16;
    });
  };

  function render() {
    var activeKey = focusKeyOf(document.activeElement);
    renderPrimaryTabs();
    renderOverall();
    renderTabs();
    renderCategories();
    renderNotes();
    renderPicks();
    renderDates();
    renderNames();
    renderHighlights();
    updateTabScroll($('#primary-tabs'));
    updateTabScroll($('#category-tabs'));
    updateTabScroll($('#pick-tabs'));
    renderHome();
    renderPortal();
    renderLedger();
    renderCalendar();
    renderHighlightsStrip();
    renderDday();
    renderMemo();
    renderSettings();
    renderSupports();
    renderBirthday();
    renderGrowth();
    renderBabyLog();
    renderFeeding();
    renderVaccine();
    renderSupplies();
    renderYun();
    var searchBox = $('#search-wrap');
    if (searchBox) searchBox.hidden = !ui.searchOpen || ui.editMode || ui.view !== 'checklist';
    var rtg = $('#role-toggle'); if (rtg) { rtg.setAttribute('aria-pressed', ui.showRoles ? 'true' : 'false'); rtg.classList.toggle('is-active', ui.showRoles); }
    var st = $('#search-toggle');
    if (st) { st.setAttribute('aria-pressed', ui.searchOpen ? 'true' : 'false'); st.classList.toggle('is-active', ui.searchOpen || !!ui.search); }
    var fs = $('#filter-select');
    if (fs && fs.value !== ui.filter) fs.value = ui.filter;
    Array.prototype.forEach.call(document.querySelectorAll('[data-edit-toggle]'), function (b) {
      b.setAttribute('aria-pressed', ui.editMode ? 'true' : 'false');
      b.textContent = ui.editMode ? '편집 완료' : (b.dataset.editToggle === 'short' ? '편집' : '편집 모드');
    });
    if (activeKey) {
      var target = document.querySelector('[data-focus-key="' + activeKey + '"]');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function renderOverall() {
    var p = computeProgress(state.items);
    $('#overall-progress-text').innerHTML = progressHtml(p);
    $('#overall-progress-fill').style.width = p.percent + '%';
    $('#overall-progress-bar').setAttribute('aria-valuenow', String(p.percent));
    $('#overall-progress-bar').setAttribute('aria-valuetext', progressText(p));
  }

  function refreshProgress() {
    renderOverall();
    renderTabs();
    state.categories.forEach(function (cat) {
      var card = document.querySelector('.category[data-category-id="' + cat.id + '"]');
      if (!card) return;
      var p = computeProgress(itemsOf(cat.id));
      $('.progress-text', card).textContent = progressText(p, true);
      $('.progress-bar__fill', card).style.width = p.percent + '%';
      $('.progress-bar', card).setAttribute('aria-valuenow', String(p.percent));
      $('.progress-bar', card).setAttribute('aria-valuetext', progressText(p, true));
      var tl = $('.cat-total__label', card), ts = $('.cat-total__sum', card);
      if (tl) tl.textContent = '총 합계 · 금액 입력 ' + p.priced + '/' + p.total + '개' + (p.excluded ? ' (제외 ' + p.excluded + '개 미포함)' : '');
      if (ts) ts.textContent = formatWon(p.sum);
    });
  }

  function searching() { return !ui.editMode && ui.view === 'checklist' && ui.search.trim() !== ''; }

  function renderSearchResults(root, q) {
    var needle = q.trim().toLowerCase();
    var matches = [];
    state.categories.forEach(function (cat) {
      itemsOf(cat.id).forEach(function (it) {
        if ((it.name.toLowerCase().indexOf(needle) !== -1 || (it.tags || []).some(function (t) { return t.toLowerCase().indexOf(needle) !== -1; })) && matchesFilter(it)) matches.push({ it: it, cat: cat });
      });
    });
    var html = '<div class="search-results">';
    html += '<p class="search-results__count">‘' + escapeHtml(q.trim()) + '’ 검색 결과 ' + matches.length + '개</p>';
    if (!matches.length) {
      html += '<p class="items-empty">일치하는 준비물이 없습니다.</p>';
    } else {
      html += '<ul class="items">' + matches.map(function (m) {
        var it = m.it;
        var cls = 'item search-item' + (it.done ? ' is-done' : '') + (it.excluded ? ' is-excluded' : '');
        var meta = [];
        if (it.price !== null) meta.push('금액 ' + formatWon(it.price));
        var h = '<li class="' + cls + '" data-item-id="' + escapeHtml(it.id) + '"><div class="item__row"><label class="item__check">';
        h += '<input type="checkbox" data-action="toggle-done"' + (it.done ? ' checked' : '') + (it.excluded ? ' disabled' : '') + ' aria-label="' + escapeHtml(it.name) + ' 가방에 담기 완료">';
        h += '<span class="item__body"><span class="item__name">' + tagsHtml(it) + escapeHtml(it.name) + '</span>';
        h += '<span class="badge badge--cat">' + (m.cat.icon ? escapeHtml(m.cat.icon) + ' ' : '') + escapeHtml(m.cat.name) + '</span>';
        if (it.excluded) h += '<span class="badge badge--excluded">제외</span>';
        else if (it.done) h += '<span class="badge badge--done">완료</span>';
        if (meta.length) h += '<span class="item__meta">' + escapeHtml(meta.join(' · ')) + '</span>';
        h += roleHtml(it);
        if (it.memo) h += '<span class="item__memo">' + escapeHtml(it.memo) + '</span>';
        h += '</span></label></div></li>';
        return h;
      }).join('') + '</ul>';
    }
    html += '</div>';
    root.innerHTML = html;
  }

  function renderCategories() {
    var editBar = $('#edit-bar');
    if (editBar) {
      editBar.hidden = !ui.editMode || !state.categories.length;
      var ccb = $('#clear-category-btn'); var ac = state.categories.length ? findCategory(activeCategoryId()) : null;
      if (ccb) { ccb.textContent = '🗑 ' + (ac ? '‘' + ac.name + '’ 비우기' : '이 분류 비우기'); ccb.disabled = !ac || itemsOf(ac.id).length === 0; }
      var cab = $('#clear-items-btn-2'); if (cab) cab.disabled = state.items.length === 0;
    }
    var root = $('#categories');
    var catTabs = $('#category-tabs');
    if (searching()) {
      if (catTabs) catTabs.hidden = true;
      renderSearchResults(root, ui.search);
      return;
    }
    if (catTabs) catTabs.hidden = false;
    if (state.categories.length === 0) {
      root.innerHTML = '<div class="empty-state"><p>분류가 없습니다.</p><p>분류 탭의 <strong>+</strong> 버튼으로 다시 시작할 수 있어요.</p></div>';
      return;
    }
    root.innerHTML = state.categories.map(renderCategory).join('');
  }

  function renderTabs() {
    var bar = $('#category-tabs');
    if (state.categories.length === 0) { bar.innerHTML = ''; bar.hidden = true; return; }
    bar.hidden = false;
    var active = activeCategoryId();
    bar.innerHTML = state.categories.map(function (cat) {
      var p = computeProgress(itemsOf(cat.id));
      var isActive = cat.id === active;
      var count = p.total ? p.done + '/' + p.total : '0';
      return '<button type="button" role="tab" class="category-tab' + (isActive ? ' is-active' : '') + '" data-action="select-tab" data-category-id="' + escapeHtml(cat.id) + '" data-focus-key="tab:' + escapeHtml(cat.id) + '" aria-selected="' + (isActive ? 'true' : 'false') + '" aria-controls="cat-' + escapeHtml(cat.id) + '" tabindex="' + (isActive ? '0' : '-1') + '">' +
        (cat.icon ? '<span class="category-tab__icon" aria-hidden="true">' + escapeHtml(cat.icon) + '</span>' : '') +
        '<span class="category-tab__name">' + escapeHtml(cat.name) + '</span>' +
        '<span class="category-tab__count">' + escapeHtml(count) + '</span></button>';
    }).join('') + '<button type="button" class="category-tab category-tab--add" data-action="add-category-tab" aria-label="분류 추가">+</button>';
  }

  function renderCategory(cat) {
    var catItems = itemsOf(cat.id);
    var p = computeProgress(catItems);
    // 보기 모드는 항상 금액 높은순(미입력은 맨 아래), 편집 모드는 ▲▼로 정한 기본 순서
    var scope = catItems.filter(function (it) { return inSubScope(cat, it); });
    var visible = sortItems(scope.filter(matchesFilter).filter(function (it) { return matchesCategoryView(cat, it); }), ui.editMode ? 'default' : 'price-desc');
    var subs = subsOf(cat);
    var subTab = ui.editMode ? '' : subTabOf(cat);
    var titleId = 'cat-title-' + cat.id;
    var collapsed = !ui.editMode && !!ui.collapsed[cat.id];
    var bodyId = 'cat-body-' + cat.id;
    var isActive = cat.id === activeCategoryId();
    var html = '<section class="category' + (collapsed ? ' is-collapsed' : '') + (isActive ? ' is-active' : '') + '" id="cat-' + escapeHtml(cat.id) + '" data-category-id="' + escapeHtml(cat.id) + '" aria-labelledby="' + titleId + '">';
    html += '<div class="category__head">';
    if (ui.editMode) {
      html += '<label class="visually-hidden" for="cat-icon-' + escapeHtml(cat.id) + '">분류 아이콘</label>';
      html += '<input type="text" class="category__icon-input" id="cat-icon-' + escapeHtml(cat.id) + '" data-action="set-icon" data-focus-key="cat-icon:' + escapeHtml(cat.id) + '" value="' + escapeHtml(cat.icon || '') + '" maxlength="' + ICON_MAX + '" placeholder="아이콘" autocomplete="off">';
      html += '<label class="visually-hidden" for="cat-name-' + escapeHtml(cat.id) + '">분류 이름</label>';
      html += '<input type="text" class="category__title-input" id="cat-name-' + escapeHtml(cat.id) + '" data-action="rename-category" data-focus-key="cat-name:' + escapeHtml(cat.id) + '" value="' + escapeHtml(cat.name) + '" maxlength="40" aria-labelledby="' + titleId + '">';
      html += '<h2 id="' + titleId + '" class="visually-hidden">' + escapeHtml(cat.name) + '</h2>';
      var cidx = state.categories.indexOf(cat);
      html += '<span class="reorder">';
      html += '<button type="button" class="btn btn--small reorder__btn" data-action="cat-up"' + (cidx <= 0 ? ' disabled' : '') + ' aria-label="분류 위로">▲</button>';
      html += '<button type="button" class="btn btn--small reorder__btn" data-action="cat-down"' + (cidx >= state.categories.length - 1 ? ' disabled' : '') + ' aria-label="분류 아래로">▼</button></span>';
      html += '<button type="button" class="btn btn--small btn--danger" data-action="delete-category" data-focus-key="cat-del:' + escapeHtml(cat.id) + '" aria-label="분류 ' + escapeHtml(cat.name) + ' 삭제">삭제</button>';
      html += '</div><div class="icon-presets" role="group" aria-label="' + escapeHtml(cat.name) + ' 아이콘 선택">';
      ICON_PRESETS.forEach(function (ic) {
        html += '<button type="button" class="icon-presets__btn' + (cat.icon === ic ? ' is-active' : '') + '" data-action="pick-icon" data-icon="' + escapeHtml(ic) + '" aria-label="아이콘 ' + escapeHtml(ic) + '" aria-pressed="' + (cat.icon === ic ? 'true' : 'false') + '">' + escapeHtml(ic) + '</button>';
      });
      html += '<button type="button" class="icon-presets__btn icon-presets__btn--none' + (!cat.icon ? ' is-active' : '') + '" data-action="pick-icon" data-icon="" aria-pressed="' + (!cat.icon ? 'true' : 'false') + '">없음</button>';
      html += '<label class="cat-opt"><input type="checkbox" data-action="toggle-done-tabs" data-focus-key="cat-dt:' + escapeHtml(cat.id) + '"' + (cat.doneTabs ? ' checked' : '') + '> 완료/미완료 탭 표시</label>';
      html += '<label class="cat-opt">이도로그 홈 묶음 <select data-action="set-group" data-focus-key="cat-group:' + escapeHtml(cat.id) + '"><option value="birth"' + (cat.group === 'birth' ? ' selected' : '') + '>출산</option><option value="baby"' + (cat.group === 'baby' ? ' selected' : '') + '>육아</option></select></label>';
    } else {
      html += '<h2 id="' + titleId + '" class="category__title">';
      html += '<button type="button" class="category__toggle" data-action="toggle-collapse" data-focus-key="cat-toggle:' + escapeHtml(cat.id) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '" aria-controls="' + bodyId + '">';
      if (cat.icon) html += '<span class="category__icon" aria-hidden="true">' + escapeHtml(cat.icon) + '</span>';
      html += '<span class="category__name">' + escapeHtml(cat.name) + '</span>';
      html += '<span class="category__chevron" aria-hidden="true"></span>';
      html += '<span class="visually-hidden">' + (collapsed ? ' 펼치기' : ' 접기') + '</span>';
      html += '</button></h2>';
    }
    html += '</div>';

    html += '<div class="category__progress"><p class="progress-text">' + escapeHtml(progressText(p, true)) + '</p>';
    html += '<div class="progress-bar" role="progressbar" aria-label="' + escapeHtml(cat.name) + ' 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p.percent + '" aria-valuetext="' + escapeHtml(progressText(p, true)) + '"><div class="progress-bar__fill" style="width:' + p.percent + '%"></div></div></div>';
    // 총 합계(목록 위) + 금액 정렬 칩
    if (catItems.length && !collapsed) {
      html += '<div class="cat-total" aria-live="polite"><span class="cat-total__label">총 합계 · 금액 입력 ' + p.priced + '/' + p.total + '개' + (p.excluded ? ' (제외 ' + p.excluded + '개 미포함)' : '') + '</span><strong class="cat-total__sum">' + escapeHtml(formatWon(p.sum)) + '</strong></div>';
    }

    html += '<div class="category__body" id="' + bodyId + '"' + (collapsed ? ' hidden' : '') + '>';
    if (ui.editMode) html += renderSubsManager(cat);
    if (!ui.editMode && catItems.length) {
      // 필터 줄: 상세 분류(밑줄 탭) + 담당(작은 점 칩). 넓은 화면에서는 한 줄, 좁은 화면에서는 두 줄.
      var cidE = escapeHtml(cat.id);
      var filters = '';
      if (subs.length) {
        var nNone = catItems.filter(function (it) { return !hasSub(cat, it); }).length;
        var subBtn = function (key, label, n, on) {
          return '<button type="button" role="tab" class="sub-tab' + (on ? ' is-active' : '') + '" data-action="sub-tab" data-sub="' + escapeHtml(key) + '" data-focus-key="st:' + cidE + ':' + escapeHtml(key) + '" aria-selected="' + (on ? 'true' : 'false') + '">' + escapeHtml(label) + '<b>' + n + '</b></button>';
        };
        filters += '<div class="sub-tabs" role="tablist" aria-label="' + escapeHtml(cat.name) + ' 상세 분류">';
        filters += subBtn('', '전체', catItems.length, !subTab);
        subs.forEach(function (sb) {
          filters += subBtn(sb.id, sb.name, catItems.filter(function (it) { return it.sub === sb.id; }).length, subTab === sb.id);
        });
        if (nNone) filters += subBtn('__none', '미분류', nNone, subTab === '__none');
        filters += '</div>';
      }
      var tc = tagCounts(scope);
      if (tc.order.length) {
        var tf = tagFilterOf(cat.id);
        filters += '<div class="tag-chips" role="group" aria-label="' + escapeHtml(cat.name) + ' 담당별 보기"><span class="tag-chips__label" aria-hidden="true">담당</span>';
        filters += '<button type="button" class="tag-chip tag-chip--all' + (!tf ? ' is-active' : '') + '" data-action="tag-filter" data-tag="" data-focus-key="tf:' + cidE + ':" aria-pressed="' + (!tf ? 'true' : 'false') + '">모두</button>';
        tc.order.forEach(function (t) {
          var on = tf === t;
          filters += '<button type="button" class="tag-chip ' + tagClass(t) + (on ? ' is-active' : '') + '" data-action="tag-filter" data-tag="' + escapeHtml(t) + '" data-focus-key="tf:' + cidE + ':' + escapeHtml(t) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + escapeHtml(t) + '<b>' + tc.counts[t] + '</b></button>';
        });
        filters += '</div>';
      }
      if (filters) html += '<div class="cat-filters' + (subs.length ? ' cat-filters--tabs' : '') + '">' + filters + '</div>';
      if (cat.doneTabs) {
        var dt = doneTabOf(cat.id);
        var nAll = scope.filter(function (it) { return !it.excluded; }).length;
        var nDone = scope.filter(function (it) { return !it.excluded && it.done; }).length;
        html += '<div class="done-tabs" role="tablist" aria-label="' + escapeHtml(cat.name) + ' 완료 여부">';
        var dtn = doneTabNames(cat);
        [['all', '전체', nAll], ['todo', dtn[0], nAll - nDone], ['done', dtn[1], nDone]].forEach(function (o) {
          var on = dt === o[0];
          html += '<button type="button" role="tab" class="done-tab' + (on ? ' is-active' : '') + '" data-action="done-tab" data-tab="' + o[0] + '" data-focus-key="dt:' + cidE + ':' + o[0] + '" aria-selected="' + (on ? 'true' : 'false') + '">' + o[1] + '<b>' + o[2] + '</b></button>';
        });
        html += '</div>';
      }
    }
    var bulkOpen = ui.bulkOpen === cat.id;
    // 추가할 상세 분류: 상세 탭을 골랐으면 그 탭, 아니면 이 분류에서 마지막으로 고른 것
    var addSubId = '';
    if (subs.length) {
      if (ui.addSubPick[cat.id] && findSub(cat, ui.addSubPick[cat.id])) addSubId = ui.addSubPick[cat.id];
      else if (subTab && subTab !== '__none') addSubId = subTab;
      else if (!subTab && ui.addSub[cat.id] && findSub(cat, ui.addSub[cat.id])) addSubId = ui.addSub[cat.id];
    }
    html += '<form class="inline-form quick-add quick-add--sub" data-action="add-item">';
    if (true) {
      html += '<label class="visually-hidden" for="add-sub-' + escapeHtml(cat.id) + '">추가할 상세 분류</label>';
      html += '<select class="quick-add__sub" id="add-sub-' + escapeHtml(cat.id) + '" data-role="add-sub" data-focus-key="add-sub:' + escapeHtml(cat.id) + '">';
      html += '<option value=""' + (!addSubId ? ' selected' : '') + '>상세 분류 선택 (미분류)</option>';
      subs.forEach(function (sb) { html += '<option value="' + escapeHtml(sb.id) + '"' + (addSubId === sb.id ? ' selected' : '') + '>' + escapeHtml(subLabel(sb)) + '</option>'; });
      if (subs.length < SUB_MAX) html += '<option value="__new">＋ 새 상세 분류 만들기…</option>';
      html += '</select>';
    }
    html += '<label class="visually-hidden" for="new-item-' + escapeHtml(cat.id) + '">' + escapeHtml(cat.name) + '에 추가할 준비물</label>';
    html += '<input type="text" id="new-item-' + escapeHtml(cat.id) + '" data-focus-key="new-item:' + escapeHtml(cat.id) + '" placeholder="준비물 (예: 윤서 수유 패드 5,000원)" maxlength="80" autocomplete="off" enterkeyhint="done">';
    html += '<button type="submit" class="btn btn--primary">추가</button>';
    html += '<button type="button" class="btn quick-add__bulk' + (bulkOpen ? ' is-active' : '') + '" data-action="bulk-toggle" data-focus-key="bulk-toggle:' + escapeHtml(cat.id) + '" aria-expanded="' + (bulkOpen ? 'true' : 'false') + '" aria-controls="bulk-' + escapeHtml(cat.id) + '">여러 개</button>';
    html += '</form>';
    html += '<form class="bulk-add" id="bulk-' + escapeHtml(cat.id) + '" data-action="bulk-add"' + (bulkOpen ? '' : ' hidden') + '>';
    html += '<label class="visually-hidden" for="bulk-text-' + escapeHtml(cat.id) + '">한 줄에 하나씩 준비물 입력</label>';
    html += '<textarea id="bulk-text-' + escapeHtml(cat.id) + '" data-focus-key="bulk-text:' + escapeHtml(cat.id) + '" rows="6" placeholder="한 줄에 하나씩 적으세요&#10;수유 패드 5,000원&#10;산모 수첩&#10;물티슈 12000"></textarea>';
    html += '<div class="bulk-add__actions"><span class="bulk-add__hint">앞에 이름(기준·윤서·축복)을 붙이면 태그로, 뒤에 금액을 적으면 금액으로 저장됩니다(예: 윤서 물티슈 12000, 축복 젖병 1.5만원). 메모장·카톡에서 복사한 목록을 그대로 붙여넣어도 됩니다.</span>';
    html += '<button type="submit" class="btn btn--primary btn--small">모두 추가</button></div>';
    html += '</form>';
    if (visible.length === 0) {
      html += '<p class="items-empty">' + escapeHtml(emptyMessage(catItems)) + '</p>';
    } else {
      if (!ui.editMode) html += '<div class="items-colhead" aria-hidden="true"><span>준비물</span><span>금액</span></div>';
      if (!ui.editMode && subs.length && !subTab) {
        // '전체': 상세 분류별로 묶어서(묶음 안은 금액 높은순), 묶음마다 개수·소계
        var groups = subs.map(function (sb) { return { sub: sb, list: visible.filter(function (it) { return it.sub === sb.id; }) }; });
        groups.push({ sub: null, list: visible.filter(function (it) { return !hasSub(cat, it); }) });
        groups.forEach(function (g) {
          if (!g.list.length) return;
          var gp = computeProgress(g.list);
          html += '<div class="sub-group"><span class="sub-group__name">' + escapeHtml(g.sub ? subLabel(g.sub) : '미분류') + '</span><span class="sub-group__meta">' + g.list.length + '개' + (gp.sum > 0 ? ' · ' + escapeHtml(formatWon(gp.sum)) : '') + '</span></div>';
          html += '<ul class="items">' + g.list.map(renderItemView).join('') + '</ul>';
        });
      } else {
        ui.showSubLabel = !ui.editMode && !!subTab && subTab !== '__none';
        html += '<ul class="items">' + visible.map(ui.editMode ? renderItemEdit : renderItemView).join('') + '</ul>';
        ui.showSubLabel = false;
      }
    }

    html += '</div>';
    html += '</section>';
    return html;
  }

  function renderSubsManager(cat) {
    var cid = escapeHtml(cat.id);
    var h = '<div class="subs-manager"><p class="subs-manager__title">상세 분류 <small>(분류 안에서 한 번 더 나누기 · 최대 ' + SUB_MAX + '개)</small></p>';
    subsOf(cat).forEach(function (sb) {
      var n = itemsOf(cat.id).filter(function (it) { return it.sub === sb.id; }).length;
      h += '<div class="subs-row" data-sub-id="' + escapeHtml(sb.id) + '">';
      h += '<input type="text" class="subs-row__icon" data-action="set-sub-icon" data-focus-key="sbi:' + escapeHtml(sb.id) + '" value="' + escapeHtml(sb.icon || '') + '" maxlength="' + ICON_MAX + '" placeholder="🙂" aria-label="' + escapeHtml(sb.name) + ' 아이콘">';
      h += '<input type="text" class="subs-row__name" data-action="rename-sub" data-focus-key="sbn:' + escapeHtml(sb.id) + '" value="' + escapeHtml(sb.name) + '" maxlength="' + SUB_NAME_MAX + '" aria-label="상세 분류 이름">';
      h += '<span class="subs-row__count">' + n + '개</span>';
      h += '<button type="button" class="btn btn--small btn--danger" data-action="delete-sub" data-focus-key="sbd:' + escapeHtml(sb.id) + '" aria-label="' + escapeHtml(sb.name) + ' 상세 분류 삭제">삭제</button></div>';
    });
    if (subsOf(cat).length < SUB_MAX) {
      h += '<form class="inline-form subs-add" data-action="add-sub"><label class="visually-hidden" for="new-sub-' + cid + '">새 상세 분류 이름</label>';
      h += '<input type="text" id="new-sub-' + cid + '" data-focus-key="new-sub:' + cid + '" placeholder="새 상세 분류 (예: 🍼 수유)" maxlength="' + (SUB_NAME_MAX + 4) + '" autocomplete="off"><button type="submit" class="btn btn--small">추가</button></form>';
    }
    h += '</div>';
    return h;
  }
  function addSub(catId, text) {
    var cat = findCategory(catId); if (!cat) return false;
    var t = String(text || '').trim();
    if (!t) { showToast('상세 분류 이름을 입력하세요.'); return false; }
    if (subsOf(cat).length >= SUB_MAX) { showToast('상세 분류는 분류마다 ' + SUB_MAX + '개까지 만들 수 있습니다.'); return false; }
    // 맨 앞이 이모지면 아이콘으로
    var icon = '', name = t;
    var m = t.match(/^(\S+)\s+(.+)$/);
    if (m && !/[0-9A-Za-z가-힣]/.test(m[1])) { icon = cleanIcon(m[1]); name = m[2]; }
    name = name.slice(0, SUB_NAME_MAX);
    if (subsOf(cat).some(function (x) { return x.name === name; })) { showToast('같은 이름의 상세 분류가 이미 있습니다.'); return false; }
    if (!cat.subs) cat.subs = [];
    var newId = uid();
    cat.subs.push({ id: newId, name: name, icon: icon });
    commit(); act('category', '‘' + cat.name + '’에 상세 분류 ‘' + name + '’ 추가');
    return newId;
  }
  function deleteSub(catId, subId) {
    var cat = findCategory(catId); var sb = cat && findSub(cat, subId); if (!sb) return;
    var idx = cat.subs.indexOf(sb);
    var moved = state.items.filter(function (it) { return it.categoryId === catId && it.sub === subId; });
    if (moved.length && !window.confirm('‘' + sb.name + '’ 상세 분류를 삭제할까요? 안에 있는 준비물 ' + moved.length + '개는 지워지지 않고 ‘미분류’로 옮겨집니다.')) return;
    cat.subs.splice(idx, 1); moved.forEach(function (it) { it.sub = ''; });
    commit(); act('category', '‘' + cat.name + '’의 상세 분류 ‘' + sb.name + '’ 삭제');
    showToast('상세 분류 ‘' + sb.name + '’을 삭제했습니다.', function () {
      cat.subs.splice(Math.min(idx, cat.subs.length), 0, sb); moved.forEach(function (it) { it.sub = subId; });
      commit(); showToast('삭제를 취소했습니다.');
    });
  }
  // 상세 분류 해제(되돌리기용): catId가 없으면 모든 분류. 준비물은 지우지 않는다.
  function clearSubs(catId) {
    var cats = state.categories.filter(function (c) { return (!catId || c.id === catId) && subsOf(c).length; });
    if (!cats.length) { showToast('해제할 상세 분류가 없습니다.'); return false; }
    if (!window.confirm((catId ? '‘' + cats[0].name + '’의' : '모든 분류의') + ' 상세 분류를 해제할까요? 준비물은 그대로 남고 상세 탭만 사라집니다.')) return false;
    var snap = cats.map(function (c) { return { cat: c, subs: c.subs.slice(), items: state.items.filter(function (it) { return it.categoryId === c.id && it.sub; }).map(function (it) { return { it: it, sub: it.sub }; }) }; });
    snap.forEach(function (x) { x.cat.subs = []; x.items.forEach(function (y) { y.it.sub = ''; }); });
    commit(); act('category', (catId ? '‘' + cats[0].name + '’ ' : '전체 ') + '상세 분류 해제');
    showToast('상세 분류를 해제했습니다.', function () {
      snap.forEach(function (x) { x.cat.subs = x.subs; x.items.forEach(function (y) { y.it.sub = y.sub; }); });
      commit(); showToast('상세 분류를 되돌렸습니다.');
    });
    return true;
  }

  function qtyLabel(it) { return formatWon(it.price); }
  function priceFieldHtml(it, id, focusKey) {
    return '<div class="price-field"><input type="text" id="' + focusKey.replace(':', '-') + '" data-field="price" data-focus-key="' + focusKey + '" value="' + (it.price === null ? '' : formatNumber(it.price)) + '" inputmode="numeric" autocomplete="off" maxlength="11" placeholder="예: 5,000"><span class="price-field__suffix" aria-hidden="true">원</span></div>';
  }

  function renderItemView(it) {
    var id = escapeHtml(it.id);
    var editing = ui.qtyEdit === it.id && !it.excluded;
    var cls = 'item' + (it.done ? ' is-done' : '') + (it.excluded ? ' is-excluded' : '') + (editing ? ' is-qty-editing' : '');
    var html = '<li class="' + cls + '" data-item-id="' + id + '">';
    html += '<div class="item__row">';
    html += '<label class="item__check">';
    html += '<input type="checkbox" data-action="toggle-done" data-focus-key="check:' + id + '"' + (it.done ? ' checked' : '') + (it.excluded ? ' disabled' : '') + ' aria-label="' + escapeHtml(it.name) + ' 가방에 담기 완료">';
    html += '<span class="item__body">';
    if (ui.showSubLabel && it.sub) { var sCat = findCategory(it.categoryId), sSub = sCat && findSub(sCat, it.sub); if (sSub) html += '<span class="item__sub">' + escapeHtml(sSub.name) + '</span>'; }
    html += '<span class="item__name">' + tagsHtml(it) + escapeHtml(it.name) + '</span>';
    if (it.excluded) html += '<span class="badge badge--excluded">제외</span>';
    else if (it.done) html += '<span class="badge badge--done">완료</span>';
    html += roleHtml(it);
    if (it.memo) html += '<span class="item__memo">' + escapeHtml(it.memo) + '</span>';
    html += '</span></label>';
    html += '<div class="item__side">';
    if (it.excluded) {
      html += '<button type="button" class="btn btn--small" data-action="toggle-excluded" data-focus-key="excl:' + id + '" aria-label="' + escapeHtml(it.name) + ' 다시 포함">다시 포함</button>';
    } else {
      var label = qtyLabel(it);
      html += '<button type="button" class="item__qty' + (label ? '' : ' item__qty--empty') + '" data-action="edit-qty" data-focus-key="qty-btn:' + id + '" aria-expanded="' + (editing ? 'true' : 'false') + '" aria-label="' + escapeHtml(it.name) + ' 금액 ' + (label ? escapeHtml(label) : '미입력') + ', 누르면 수정">' + (label ? escapeHtml(label) : '<span aria-hidden="true">＋</span>') + '</button>';
    }
    html += '</div></div>';
    if (editing) {
      html += '<div class="item__qty-edit">';
      html += '<div class="item__qty-edit__row">';
      html += '<div class="field"><label for="q-qty-' + id + '">금액</label>' + priceFieldHtml(it, id, 'q-qty:' + id) + '</div>';
      html += '<button type="button" class="btn btn--primary btn--small item__qty-done" data-action="close-qty" data-focus-key="q-done:' + id + '">완료</button>';
      html += '</div>';
      html += '<p class="field-error" data-error hidden></p>';
      html += '</div>';
    }
    html += '</li>';
    return html;
  }

  function renderItemEdit(it) {
    var id = escapeHtml(it.id);
    var badges = (it.excluded ? ' <span class="badge badge--excluded">제외됨</span>' : '') + (it.done && !it.excluded ? ' <span class="badge badge--done">완료</span>' : '');
    if (ui.itemEdit !== it.id) {
      // Compact row: keeps edit mode short on phones; one item expands at a time.
      var c = 'item item--edit-compact' + (it.done ? ' is-done' : '') + (it.excluded ? ' is-excluded' : '');
      var h = '<li class="' + c + '" data-item-id="' + id + '"><div class="item__edit-row">';
      h += '<span class="item__body"><span class="item__name">' + tagsHtml(it) + escapeHtml(it.name) + '</span>' + badges;
      h += roleHtml(it);
      if (it.memo) h += '<span class="item__memo">' + escapeHtml(it.memo) + '</span>';
      h += '</span>';
      var siblings = itemsOf(it.categoryId);
      var pos = siblings.map(function (x) { return x.id; }).indexOf(it.id);
      h += '<span class="item__edit-btns">';
      h += '<span class="reorder"><button type="button" class="btn btn--small reorder__btn" data-action="item-up" data-focus-key="iup:' + id + '"' + (pos <= 0 ? ' disabled' : '') + ' aria-label="' + escapeHtml(it.name) + ' 위로">▲</button>';
      h += '<button type="button" class="btn btn--small reorder__btn" data-action="item-down" data-focus-key="idown:' + id + '"' + (pos >= siblings.length - 1 ? ' disabled' : '') + ' aria-label="' + escapeHtml(it.name) + ' 아래로">▼</button></span>';
      h += '<button type="button" class="btn btn--small" data-action="open-item-edit" data-focus-key="iedit:' + id + '" aria-label="' + escapeHtml(it.name) + ' 수정">수정</button>';
      h += '<button type="button" class="btn btn--small btn--danger" data-action="delete-item" data-focus-key="del:' + id + '" aria-label="' + escapeHtml(it.name) + ' 삭제">삭제</button>';
      h += '</span></div></li>';
      return h;
    }
    var cls = 'item item--edit' + (it.done ? ' is-done' : '') + (it.excluded ? ' is-excluded' : '');
    var html = '<li class="' + cls + '" data-item-id="' + id + '">';
    html += '<div class="item__edit-grid">';

    html += '<div class="field"><label for="name-' + id + '">이름' + badges + '</label>';
    html += '<input type="text" id="name-' + id + '" data-field="name" data-focus-key="name:' + id + '" value="' + escapeHtml(it.name) + '" maxlength="60" required></div>';

    html += '<div class="field"><label for="qty-' + id + '">금액</label>' + priceFieldHtml(it, id, 'qty:' + id) + '</div>';
    var eCat = findCategory(it.categoryId);
    if (eCat && subsOf(eCat).length) {
      html += '<div class="field"><label for="sub-' + id + '">상세 분류</label><select id="sub-' + id + '" data-field="sub" data-focus-key="sub:' + id + '">';
      html += '<option value=""' + (!hasSub(eCat, it) ? ' selected' : '') + '>미분류</option>';
      subsOf(eCat).forEach(function (sb) { html += '<option value="' + escapeHtml(sb.id) + '"' + (it.sub === sb.id ? ' selected' : '') + '>' + escapeHtml(subLabel(sb)) + '</option>'; });
      html += '</select></div>';
    }

    var tagOptions = TAG_NAMES.slice(); (it.tags || []).forEach(function (t) { if (tagOptions.indexOf(t) === -1) tagOptions.push(t); });
    html += '<div class="field"><span class="field__label">누구 것 (여러 명 선택 가능)</span><div class="tag-picks">';
    tagOptions.forEach(function (t) {
      var on = (it.tags || []).indexOf(t) !== -1;
      html += '<label class="tag-pick ' + tagClass(t) + (on ? ' is-active' : '') + '"><input type="checkbox" data-field="tag" data-tag="' + escapeHtml(t) + '" data-focus-key="tag:' + id + ':' + escapeHtml(t) + '"' + (on ? ' checked' : '') + '> ' + escapeHtml(t) + '</label>';
    });
    html += '</div></div>';
    html += '<div class="field"><label for="role-' + id + '">💡 역할 (선택)</label>';
    html += '<input type="text" id="role-' + id + '" data-field="role" data-focus-key="role:' + id + '" value="' + escapeHtml(it.role || '') + '" maxlength="40" placeholder="예: 수술 부위 지지·통증 줄이기"></div>';
    html += '<div class="field"><label for="memo-' + id + '">메모 (선택)</label>';
    html += '<input type="text" id="memo-' + id + '" data-field="memo" data-focus-key="memo:' + id + '" value="' + escapeHtml(it.memo) + '" maxlength="200" placeholder="예: 출발 직전에 챙기기, 병원 제공, 보호자 담당"></div>';

    html += '<p class="field-error" data-error hidden></p>';

    html += '<div class="item__actions">';
    html += '<div class="field"><label class="visually-hidden" for="move-' + id + '">분류 이동</label>';
    html += '<select id="move-' + id + '" data-action="move-item" data-focus-key="move:' + id + '" aria-label="' + escapeHtml(it.name) + ' 분류 이동">';
    state.categories.forEach(function (c) {
      html += '<option value="' + escapeHtml(c.id) + '"' + (c.id === it.categoryId ? ' selected' : '') + '>' + escapeHtml(c.name) + (c.id === it.categoryId ? ' (현재)' : '') + '</option>';
    });
    html += '</select></div>';
    html += '<button type="button" class="btn btn--small" data-action="toggle-excluded" data-focus-key="excl:' + id + '">' + (it.excluded ? '다시 포함' : '준비 대상에서 제외') + '</button>';
    html += '<button type="button" class="btn btn--small btn--danger" data-action="delete-item" data-focus-key="del:' + id + '" aria-label="' + escapeHtml(it.name) + ' 삭제">삭제</button>';
    html += '<button type="button" class="btn btn--small btn--primary" data-action="close-item-edit" data-focus-key="iclose:' + id + '">완료</button>';
    html += '</div>';

    html += '</div></li>';
    return html;
  }

  /* ---------- 진료 메모 ---------- */
  function sortedNotes() {
    return state.notes.slice().sort(function (a, b) {
      if (!!a.fav !== !!b.fav) return a.fav ? -1 : 1; // 즐겨찾기 먼저
      if (a.date !== b.date) return a.date < b.date ? 1 : -1; // newest first; '' (no date) last
      return 0;
    });
  }

  function formatNoteDate(d) {
    if (!d) return '날짜 없음';
    var parts = d.split('-');
    return parts[0] + '년 ' + parseInt(parts[1], 10) + '월 ' + parseInt(parts[2], 10) + '일';
  }

  function noteFormHtml(note) {
    var isNew = !note;
    var id = isNew ? 'new' : escapeHtml(note.id);
    var html = '<form class="note-form" data-note-form="' + id + '">';
    html += '<div class="field-row"><div class="field"><label for="note-date-' + id + '">진료 날짜</label>';
    var dr = ui.noteDraft && ui.noteDraft.form === id ? ui.noteDraft : null;
    html += '<input type="date" id="note-date-' + id + '" name="date" data-focus-key="note-date:' + id + '" value="' + escapeHtml(dr ? dr.date : (isNew ? todayStamp() : note.date)) + '"></div>';
    html += '<div class="field"><label for="note-title-' + id + '">제목 (선택)</label>';
    html += '<input type="text" id="note-title-' + id + '" name="title" data-focus-key="note-title:' + id + '" value="' + escapeHtml(dr ? dr.title : (isNew ? '' : note.title)) + '" maxlength="60" placeholder="예: 32주 정기검진"></div></div>';
    html += '<div class="field"><label for="note-body-' + id + '">내용</label>';
    html += '<textarea id="note-body-' + id + '" name="body" data-focus-key="note-body:' + id + '" rows="6" maxlength="' + NOTE_MAX + '" placeholder="선생님 말씀, 검사 결과, 다음 진료 일정 등을 한 줄씩 적어 두세요.">' + escapeHtml(dr ? dr.body : (isNew ? '' : note.body)) + '</textarea></div>';
    html += '<p class="field-error" data-error hidden></p>';
    html += '<div class="note-form__actions"><button type="submit" class="btn btn--primary">' + (isNew ? '메모 저장' : '수정 저장') + '</button>';
    html += '<button type="button" class="btn" data-action="cancel-note">취소</button></div>';
    html += '</form>';
    return html;
  }

  function backLabel() { return ui.detailFrom === 'archive' ? '← 보관함' : '← 목록'; }
  function noteCountsHtml(n) {
    return (n.likes.length ? '<span class="memo-count memo-count--like">♥ ' + n.likes.length + '</span>' : '') + (n.comments.length ? '<span class="memo-count">💬 ' + n.comments.length + '</span>' : '');
  }
  function renderNotes() {
    var view = $('#view-notes'), wrap = $('#notes-list-wrap'), detail = $('#note-detail'), list = $('#notes-list');
    if (!view || !wrap || !detail || !list) return;
    if (ui.noteOpen && !findNote(ui.noteOpen)) { ui.noteOpen = null; if (ui.noteForm !== 'new') ui.noteForm = null; } // 다른 기기에서 삭제됨
    var open = ui.noteOpen ? findNote(ui.noteOpen) : null;
    view.classList.toggle('is-detail', !!open);
    wrap.hidden = !!open; detail.hidden = !open;
    $('#notes-count').textContent = state.notes.length ? state.notes.length + '개' : '';
    if (open) {
      detail.dataset.noteId = open.id;
      detail.innerHTML = noteDetailHtml(open);
      return;
    }
    detail.removeAttribute('data-note-id'); detail.innerHTML = '';
    var notes = sortedNotes();
    var html = '';
    if (ui.noteForm === 'new') html += '<li class="note note--editing">' + noteFormHtml(null) + '</li>';
    if (notes.length === 0 && ui.noteForm !== 'new') {
      html += '<li class="notes-empty">아직 진료 메모가 없습니다. ‘일지 쓰기’를 눌러 첫 기록을 남겨 보세요.</li>';
    }
    notes.forEach(function (n) {
      var id = escapeHtml(n.id);
      var lines = n.body.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      html += '<li class="memo-card note-card' + (n.fav ? ' is-fav' : '') + '" data-note-id="' + id + '">';
      html += '<button type="button" class="memo-card__open" data-action="note-open" data-focus-key="note-open:' + id + '">';
      html += '<span class="memo-card__title"><span class="note-card__date">' + escapeHtml(formatNoteDate(n.date)) + '</span>' + (n.title ? ' · ' + escapeHtml(n.title) : '') + '</span>';
      if (lines.length) html += '<span class="memo-card__preview">' + escapeHtml(lines.slice(0, 4).join(' ').slice(0, 160)) + '</span>';
      html += '<span class="memo-card__meta"><span class="memo-card__by"></span><span class="memo-card__counts">' + noteCountsHtml(n) + '</span></span></button>';
      html += '<button type="button" class="memo-card__fav' + (n.fav ? ' is-on' : '') + '" data-action="note-fav" data-focus-key="note-fav:' + id + '" aria-pressed="' + (n.fav ? 'true' : 'false') + '" aria-label="즐겨찾기' + (n.fav ? ' 해제' : '') + '">' + (n.fav ? '★' : '☆') + '</button></li>';
    });
    list.innerHTML = html;
    $('#add-note-btn').hidden = ui.noteForm === 'new';
  }
  // 일지 상세: 읽기(좋아요·댓글) 또는 수정 폼
  function noteDetailHtml(n) {
    var id = escapeHtml(n.id);
    var editing = ui.noteForm === n.id;
    var h = '<div class="memo-detail__bar"><button type="button" class="btn btn--small" data-action="note-back" data-focus-key="note-back">' + backLabel() + '</button><span class="memo-detail__actions">';
    h += '<button type="button" class="btn btn--small memo-favbtn' + (n.fav ? ' is-on' : '') + '" data-action="note-fav" data-focus-key="note-favd" aria-pressed="' + (n.fav ? 'true' : 'false') + '">' + (n.fav ? '★ 즐겨찾기' : '☆ 즐겨찾기') + '</button>';
    if (!editing) {
      h += '<button type="button" class="btn btn--small" data-action="edit-note" data-focus-key="note-edit:' + id + '">수정</button>';
      h += '<button type="button" class="btn btn--small btn--danger" data-action="delete-note" data-focus-key="note-del:' + id + '">삭제</button>';
    }
    h += '</span></div>';
    if (editing) return h + '<div class="note note--editing">' + noteFormHtml(n) + '</div>';
    var me = myName();
    var liked = n.likes.indexOf(me) !== -1;
    h += '<article class="memo-detail__body"><p class="memo-detail__meta">🏥 ' + escapeHtml(formatNoteDate(n.date)) + '</p>';
    if (n.title) h += '<h3 class="note-detail__title">' + escapeHtml(n.title) + '</h3>';
    if (n.body) h += '<div class="memo-detail__text">' + escapeHtml(n.body) + '</div>';
    h += '</article>';
    h += '<div class="memo-detail__react"><button type="button" class="memo-like' + (liked ? ' is-on' : '') + '" data-action="note-like" data-focus-key="note-like:' + id + '" aria-pressed="' + (liked ? 'true' : 'false') + '">' + (liked ? '♥' : '♡') + ' 좋아요' + (n.likes.length ? ' <b>' + n.likes.length + '</b>' : '') + '</button>';
    if (n.likes.length) h += '<span class="memo-like__who">' + escapeHtml(n.likes.join(', ')) + '</span>';
    h += '</div>';
    h += '<section class="memo-comments note__comments" aria-label="댓글"><h3 class="memo-comments__title">💬 댓글 ' + (n.comments.length || '') + '</h3>';
    if (n.comments.length) {
      h += '<ul class="memo-comments__list">' + n.comments.map(function (c) {
        return '<li class="memo-comment" data-comment-id="' + escapeHtml(c.id) + '"><div class="memo-comment__head"><span class="memo-comment__who">' + escapeHtml(c.who || '가족') + '</span><span class="memo-comment__time">' + escapeHtml(memoStamp(c.t)) + '</span>' +
          '<button type="button" class="memo-comment__del" data-action="note-comment-del" aria-label="이 댓글 삭제">×</button></div><p class="memo-comment__text">' + escapeHtml(c.text) + '</p></li>';
      }).join('') + '</ul>';
    } else h += '<p class="memo-comments__empty">첫 댓글을 남겨 보세요.</p>';
    h += '<form class="memo-comments__form" data-action="note-comment"><label class="visually-hidden" for="note-comment-' + id + '">댓글 입력</label>';
    h += '<input type="text" id="note-comment-' + id + '" data-role="note-comment-input" data-focus-key="note-comment:' + id + '" maxlength="' + COMMENT_MAX + '" placeholder="댓글 달기" autocomplete="off" enterkeyhint="send" value="' + escapeHtml(ui.noteCommentDraft[n.id] || '') + '"><button type="submit" class="btn btn--primary btn--small">등록</button></form></section>';
    return h;
  }
  function openNote(id, from) {
    if (!findNote(id)) return;
    ui.noteOpen = id; ui.noteForm = null; ui.detailFrom = from || null;
    if (ui.view !== 'notes') setView('notes'); else renderNotes();
    window.scrollTo(0, 0);
  }
  function closeNote() { ui.noteOpen = null; if (ui.noteForm !== 'new') ui.noteForm = null; ui.detailFrom = null; }

  /* ---------- 보관함 (설정 탭): 즐겨찾기 / 내가 좋아요 한 글 ---------- */
  function archiveEntries(tab) {
    var me = myName();
    var pick = function (x) { return tab === 'fav' ? !!x.fav : x.likes.indexOf(me) !== -1; };
    var out = [];
    state.notes.forEach(function (n) {
      if (!pick(n)) return;
      var lines = n.body.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      out.push({ kind: 'note', id: n.id, title: n.title || lines[0] || formatNoteDate(n.date), sub: formatNoteDate(n.date), t: n.date ? Date.parse(n.date + 'T00:00:00') || 0 : 0, likes: n.likes.length, comments: n.comments.length });
    });
    state.memos.forEach(function (m) {
      if (!pick(m)) return;
      out.push({ kind: 'memo', id: m.id, title: (memoLines(m)[0] || '').slice(0, 80), sub: [m.who, memoStamp(m.updated)].filter(Boolean).join(' · '), t: m.updated || 0, likes: m.likes.length, comments: m.comments.length });
    });
    if (HIDDEN_VIEWS.indexOf('picks') === -1) state.dates.forEach(function (d) {
      if (!(tab === 'fav' ? !!d.fav : d.likes.indexOf(me) !== -1)) return;
      out.push({ kind: 'date', id: d.id, title: dateHeadline(d) + (d.label ? ' · ' + d.label : ''), sub: d.memo ? d.memo.split('\n')[0].slice(0, 40) : '택일 후보', t: d.date ? Date.parse(d.date + 'T00:00:00') || 0 : 0, likes: d.likes.length, comments: d.comments.length });
    });
    if (HIDDEN_VIEWS.indexOf('names') === -1) state.names.forEach(function (n) {
      if (!(tab === 'fav' ? !!n.favorite : n.likes.indexOf(me) !== -1)) return;
      out.push({ kind: 'name', id: n.id, title: n.name, sub: n.hanja.length ? n.hanja.map(function (x) { return x.chars; }).filter(Boolean).join(' / ') || '이름 후보' : '이름 후보', t: 0, likes: n.likes.length, comments: n.comments.length });
    });
    var rank = { note: 0, memo: 0, date: 1, name: 2 };
    out.sort(function (a, b) { return rank[a.kind] - rank[b.kind] || b.t - a.t; });
    return out;
  }
  function renderArchive() {
    var box = $('#archive-list'); if (!box) return;
    var favs = archiveEntries('fav'), likes = archiveEntries('like');
    var fc = $('#archive-fav-count'), lc = $('#archive-like-count');
    if (fc) fc.textContent = favs.length ? String(favs.length) : '';
    if (lc) lc.textContent = likes.length ? String(likes.length) : '';
    Array.prototype.forEach.call(document.querySelectorAll('.archive-tab'), function (b) {
      var on = b.dataset.tab === ui.archiveTab;
      b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var list = ui.archiveTab === 'like' ? likes : favs;
    if (!list.length) {
      box.innerHTML = '<li class="archive-empty">' + (ui.archiveTab === 'like' ? '아직 좋아요를 누른 글이 없습니다. 일지·메모에서 ♡ 좋아요를 눌러 보세요.' : '아직 즐겨찾기한 글이 없습니다. 일지·메모에서 ☆를 눌러 보세요.') + '</li>';
      return;
    }
    box.innerHTML = list.map(function (e) {
      return '<li><button type="button" class="archive-item" data-action="archive-open" data-kind="' + e.kind + '" data-id="' + escapeHtml(e.id) + '" data-focus-key="arch:' + e.kind + ':' + escapeHtml(e.id) + '">' +
        '<span class="archive-item__kind archive-item__kind--' + e.kind + '">' + ({ note: '일지', memo: '메모', date: '택일', name: '작명' })[e.kind] + '</span>' +
        '<span class="archive-item__main"><span class="archive-item__title">' + escapeHtml(e.title) + '</span><span class="archive-item__sub">' + escapeHtml(e.sub) + (e.likes ? ' · ♥ ' + e.likes : '') + (e.comments ? ' · 💬 ' + e.comments : '') + '</span></span>' +
        '<span class="archive-item__chev" aria-hidden="true">›</span></button></li>';
    }).join('');
  }

  function findNote(id) { for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) return state.notes[i]; return null; }
  function noteLabel(n) { return n.title || formatNoteDate(n.date); }
  function toggleNoteFav(id) {
    var n = findNote(id); if (!n) return;
    n.fav = !n.fav; commit();
    showToast(n.fav ? '즐겨찾기에 추가했습니다. 목록 맨 위에 고정됩니다.' : '즐겨찾기를 해제했습니다.');
  }
  function toggleNoteLike(id) {
    var n = findNote(id); if (!n) return;
    var me = myName(); var i = n.likes.indexOf(me);
    if (i === -1) n.likes.push(me); else n.likes.splice(i, 1);
    commit();
    if (i === -1) act('note', '일지 ‘' + noteLabel(n) + '’에 좋아요');
  }
  function addNoteComment(id, text) {
    var n = findNote(id); if (!n) return false;
    var t = String(text || '').replace(/\r\n?/g, '\n').trim().slice(0, COMMENT_MAX);
    if (!t) { showToast('댓글 내용을 입력하세요.'); return false; }
    if (n.comments.length >= COMMENTS_PER_MEMO) { showToast('댓글은 일지마다 ' + COMMENTS_PER_MEMO + '개까지 남길 수 있습니다.'); return false; }
    n.comments.push({ id: uid(), who: myName(), text: t, t: Date.now() });
    delete ui.noteCommentDraft[id];
    commit(); act('note', '일지 ‘' + noteLabel(n) + '’에 댓글: ' + t.slice(0, 30));
    return true;
  }
  function deleteNoteComment(id, cid) {
    var n = findNote(id); if (!n) return;
    var idx = -1; n.comments.forEach(function (c, i) { if (c.id === cid) idx = i; });
    if (idx < 0) return;
    var c = n.comments[idx];
    n.comments.splice(idx, 1); commit();
    showToast('댓글을 삭제했습니다.', function () { var nn = findNote(id); if (!nn) return; nn.comments.splice(Math.min(idx, nn.comments.length), 0, c); commit(); showToast('삭제를 취소했습니다.'); });
  }

  function readNoteForm(form) {
    var date = form.elements.date.value;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) date = '';
    var title = form.elements.title.value.trim().slice(0, 60);
    var body = form.elements.body.value.replace(/\r\n?/g, '\n').trim().slice(0, NOTE_MAX);
    return { date: date, title: title, body: body };
  }

  function submitNoteForm(form) {
    var v = readNoteForm(form);
    var err = $('[data-error]', form);
    if (!v.title && !v.body) {
      err.textContent = '내용이나 제목 중 하나는 입력해야 합니다.';
      err.hidden = false;
      form.elements.body.focus();
      return;
    }
    var key = form.dataset.noteForm;
    if (key === 'new') {
      state.notes.push({ id: uid(), date: v.date, title: v.title, body: v.body, fav: false, likes: [], comments: [] });
      ui.noteForm = null; ui.noteDraft = null; saveUiPrefs();
      commit();
      act('note', '일지 ‘' + (v.title || formatNoteDate(v.date)) + '’ 작성');
      showToast('일지를 저장했습니다.');
      var addBtn = $('#add-note-btn');
      if (addBtn) addBtn.focus();
    } else {
      var note = null;
      for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === key) note = state.notes[i];
      if (!note) { ui.noteForm = null; render(); return; }
      note.date = v.date; note.title = v.title; note.body = v.body;
      ui.noteForm = null; ui.noteDraft = null; saveUiPrefs();
      commit();
      act('note', '일지 ‘' + (v.title || formatNoteDate(v.date)) + '’ 수정');
      showToast('일지를 수정했습니다.');
      var editBtn = document.querySelector('[data-focus-key="note-edit:' + key + '"]');
      if (editBtn) editBtn.focus();
    }
  }

  function deleteNote(id) {
    var idx = -1;
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) idx = i;
    if (idx < 0) return;
    var note = state.notes[idx];
    if (!window.confirm('‘' + formatNoteDate(note.date) + (note.title ? ' · ' + note.title : '') + '’ 메모를 삭제할까요?')) return;
    state.notes.splice(idx, 1);
    if (ui.noteForm === id) ui.noteForm = null;
    if (ui.noteOpen === id) { ui.noteOpen = null; ui.detailFrom = null; }
    commit();
    act('note', '일지 ‘' + (note.title || formatNoteDate(note.date)) + '’ 삭제');
    showToast('일지를 삭제했습니다.', function () {
      state.notes.splice(Math.min(idx, state.notes.length), 0, note);
      commit();
      showToast('삭제를 취소했습니다.');
    });
  }

  /* ---------- 택일 정보 (GPT / Claude) ---------- */
  function activePickKey() {
    return ui.picksActive === 'claude' ? 'claude' : 'gpt';
  }

  function renderPickTabs() {
    var bar = $('#pick-tabs');
    if (!bar) return;
    var active = activePickKey();
    bar.innerHTML = PICK_KEYS.map(function (key) {
      var filled = !!(state.picks && state.picks[key]);
      var on = key === active;
      return '<button type="button" role="tab" class="category-tab' + (on ? ' is-active' : '') + '" data-action="pick-subtab" data-pick-key="' + key + '" data-focus-key="picktab:' + key + '" aria-selected="' + (on ? 'true' : 'false') + '" aria-controls="pick-' + key + '" tabindex="' + (on ? '0' : '-1') + '">' +
        '<span class="category-tab__name">' + pickLabel(key) + '</span>' +
        (filled ? '<span class="category-tab__count">작성됨</span>' : '') + '</button>';
    }).join('');
  }

  function renderPicks() {
    renderPickTabs();
    var active = activePickKey();
    PICK_KEYS.forEach(function (key) {
      var card = document.querySelector('[data-pick="' + key + '"]');
      if (!card) return;
      card.hidden = key !== active; // only the active pick block is shown
      var body = $('.pick__body', card);
      var editBtn = $('[data-action="edit-pick"]', card);
      var text = (state.picks && state.picks[key]) || '';
      if (ui.picksEdit === key) {
        editBtn.hidden = true;
        body.innerHTML = '<form class="pick-form" data-pick-form="' + key + '">' +
          '<label class="visually-hidden" for="pick-input-' + key + '">' + pickLabel(key) + '이(가) 알려준 택일 정보</label>' +
          '<textarea id="pick-input-' + key + '" rows="12" maxlength="' + PICK_MAX + '" data-focus-key="pick-input:' + key + '" placeholder="' + pickLabel(key) + '에게 받은 택일 정보를 붙여넣으세요.">' + escapeHtml(text) + '</textarea>' +
          '<div class="note-form__actions"><button type="submit" class="btn btn--primary btn--small">저장</button>' +
          '<button type="button" class="btn btn--small" data-action="cancel-pick">취소</button></div></form>';
        return;
      }
      editBtn.hidden = false;
      editBtn.textContent = text ? '수정' : '붙여넣기';
      body.innerHTML = text
        ? '<div class="pick__text">' + escapeHtml(text) + '</div>'
        : '<p class="pick__empty">' + pickLabel(key) + '에게 받은 택일 정보를 여기에 붙여넣으세요.</p>';
    });
  }

  function setActivePick(key) {
    if (PICK_KEYS.indexOf(key) === -1 || key === activePickKey()) return;
    ui.picksActive = key;
    ui.picksEdit = null;
    saveUiPrefs();
    renderPicks();
  }

  function savePick(key, text) {
    if (PICK_KEYS.indexOf(key) === -1) return;
    if (!state.picks) state.picks = emptyPicks();
    state.picks[key] = cleanPickText(text);
    ui.picksEdit = null;
    commit();
    act('pick', pickLabel(key) + ' 택일 메모 ' + (state.picks[key] ? '수정' : '비움'));
    showToast(state.picks[key] ? (pickLabel(key) + ' 택일 정보를 저장했습니다.') : (pickLabel(key) + ' 택일 정보를 비웠습니다.'));
    var eb = document.querySelector('[data-pick="' + key + '"] [data-action="edit-pick"]');
    if (eb) eb.focus();
  }

  /* ---------- 택일 후보 + 작명 노트 (연계) ---------- */
  function findDate(id) { for (var i = 0; i < state.dates.length; i++) if (state.dates[i].id === id) return state.dates[i]; return null; }
  function findName(id) { for (var i = 0; i < state.names.length; i++) if (state.names[i].id === id) return state.names[i]; return null; }

  function dateHeadline(d) {
    var parts = [];
    if (d.date) parts.push(formatNoteDate(d.date));
    if (d.time) parts.push(d.time);
    return parts.join(' ') || '날짜 미정';
  }
  function namesForDate(dateId) { return state.names.filter(function (n) { return n.dateIds.indexOf(dateId) !== -1; }); }

  function dateFormHtml(d) {
    var isNew = !d;
    var id = isNew ? 'new' : escapeHtml(d.id);
    var h = '<form class="date-form" data-date-form="' + id + '">';
    h += '<div class="field-row"><div class="field"><label for="date-d-' + id + '">날짜</label>';
    h += '<input type="date" id="date-d-' + id + '" name="date" data-focus-key="date-d:' + id + '" value="' + escapeHtml(isNew ? '' : d.date) + '"></div>';
    h += '<div class="field"><label for="date-t-' + id + '">시간 (선택)</label>';
    h += '<input type="text" id="date-t-' + id + '" name="time" data-focus-key="date-t:' + id + '" value="' + escapeHtml(isNew ? '' : d.time) + '" maxlength="' + DATE_TIME_MAX + '" placeholder="예: 오전 10시"></div></div>';
    h += '<div class="field"><label for="date-l-' + id + '">라벨 (선택)</label>';
    h += '<input type="text" id="date-l-' + id + '" name="label" data-focus-key="date-l:' + id + '" value="' + escapeHtml(isNew ? '' : d.label) + '" maxlength="' + DATE_LABEL_MAX + '" placeholder="예: 1순위, 철학관 추천"></div>';
    h += '<div class="field"><label for="date-m-' + id + '">메모 (선택)</label>';
    h += '<textarea id="date-m-' + id + '" name="memo" rows="3" maxlength="' + DATE_MEMO_MAX + '" data-focus-key="date-m:' + id + '" placeholder="사주 풀이, 병원 가능 여부 등">' + escapeHtml(isNew ? '' : d.memo) + '</textarea></div>';
    h += '<p class="field-error" data-error hidden></p>';
    h += '<div class="note-form__actions"><button type="submit" class="btn btn--primary btn--small">' + (isNew ? '택일 후보 저장' : '수정 저장') + '</button>';
    h += '<button type="button" class="btn btn--small" data-action="cancel-date">취소</button></div></form>';
    return h;
  }

  function datesSorted() {
    return state.dates.slice().sort(function (a, b) {
      if (!!a.fav !== !!b.fav) return a.fav ? -1 : 1; // 즐겨찾기 먼저
      var ad = a.date || '9999-99-99', bd = b.date || '9999-99-99';
      if (ad !== bd) return ad < bd ? -1 : 1;
      return state.dates.indexOf(a) - state.dates.indexOf(b);
    });
  }

  /* ---------- 택일·작명 공용: 좋아요 · 댓글(펼침) ---------- */
  function rxTarget(kind, id) { return kind === 'date' ? findDate(id) : findName(id); }
  function rxLabel(kind, x) { return kind === 'date' ? '택일 후보 ‘' + (x.label || dateHeadline(x)) + '’' : '이름 후보 ‘' + x.name + '’'; }
  function rxRender(kind) { if (kind === 'date') renderDates(); else renderNames(); }
  function rxHtml(kind, x) {
    var key = kind + ':' + x.id, id = escapeHtml(x.id);
    var me = myName();
    var liked = x.likes.indexOf(me) !== -1;
    var open = !!ui.rxOpen[key];
    var h = '<div class="note__react">';
    h += '<button type="button" class="memo-like memo-like--small' + (liked ? ' is-on' : '') + '" data-action="rx-like" data-focus-key="rx-like:' + kind + ':' + id + '" aria-pressed="' + (liked ? 'true' : 'false') + '">' + (liked ? '♥' : '♡') + ' 좋아요' + (x.likes.length ? ' <b>' + x.likes.length + '</b>' : '') + '</button>';
    h += '<button type="button" class="memo-like memo-like--small note__cbtn' + (open ? ' is-open' : '') + '" data-action="rx-comments" data-focus-key="rx-cbtn:' + kind + ':' + id + '" aria-expanded="' + (open ? 'true' : 'false') + '">💬 댓글' + (x.comments.length ? ' <b>' + x.comments.length + '</b>' : '') + '</button>';
    if (x.likes.length) h += '<span class="memo-like__who">' + escapeHtml(x.likes.join(', ')) + '</span>';
    h += '</div>';
    if (!open) return h;
    h += '<section class="memo-comments note__comments rx-comments" aria-label="댓글">';
    if (x.comments.length) {
      h += '<ul class="memo-comments__list">' + x.comments.map(function (c) {
        return '<li class="memo-comment" data-comment-id="' + escapeHtml(c.id) + '"><div class="memo-comment__head"><span class="memo-comment__who">' + escapeHtml(c.who || '가족') + '</span><span class="memo-comment__time">' + escapeHtml(memoStamp(c.t)) + '</span>' +
          '<button type="button" class="memo-comment__del" data-action="rx-comment-del" aria-label="이 댓글 삭제">×</button></div><p class="memo-comment__text">' + escapeHtml(c.text) + '</p></li>';
      }).join('') + '</ul>';
    } else h += '<p class="memo-comments__empty">첫 댓글을 남겨 보세요.</p>';
    h += '<form class="memo-comments__form" data-action="rx-comment"><label class="visually-hidden" for="rx-input-' + kind + '-' + id + '">댓글 입력</label>';
    h += '<input type="text" id="rx-input-' + kind + '-' + id + '" data-role="rx-input" data-focus-key="rx-input:' + kind + ':' + id + '" maxlength="' + COMMENT_MAX + '" placeholder="댓글 달기" autocomplete="off" enterkeyhint="send" value="' + escapeHtml(ui.rxDraft[key] || '') + '"><button type="submit" class="btn btn--primary btn--small">등록</button></form></section>';
    return h;
  }
  function rxToggleLike(kind, id) {
    var x = rxTarget(kind, id); if (!x) return;
    var me = myName(); var i = x.likes.indexOf(me);
    if (i === -1) x.likes.push(me); else x.likes.splice(i, 1);
    commit();
    if (i === -1) act(kind, rxLabel(kind, x) + '에 좋아요');
  }
  function rxAddComment(kind, id, text) {
    var x = rxTarget(kind, id); if (!x) return false;
    var t = String(text || '').replace(/\r\n?/g, '\n').trim().slice(0, COMMENT_MAX);
    if (!t) { showToast('댓글 내용을 입력하세요.'); return false; }
    if (x.comments.length >= COMMENTS_PER_MEMO) { showToast('댓글은 항목마다 ' + COMMENTS_PER_MEMO + '개까지 남길 수 있습니다.'); return false; }
    x.comments.push({ id: uid(), who: myName(), text: t, t: Date.now() });
    delete ui.rxDraft[kind + ':' + id];
    commit(); act(kind, rxLabel(kind, x) + '에 댓글: ' + t.slice(0, 30));
    return true;
  }
  function rxDeleteComment(kind, id, cid) {
    var x = rxTarget(kind, id); if (!x) return;
    var idx = -1; x.comments.forEach(function (c, i) { if (c.id === cid) idx = i; });
    if (idx < 0) return;
    var c = x.comments[idx];
    x.comments.splice(idx, 1); commit();
    showToast('댓글을 삭제했습니다.', function () { var y = rxTarget(kind, id); if (!y) return; y.comments.splice(Math.min(idx, y.comments.length), 0, c); commit(); showToast('삭제를 취소했습니다.'); });
  }
  function toggleDateFav(id) {
    var d = findDate(id); if (!d) return;
    d.fav = !d.fav; commit();
    act('date', rxLabel('date', d) + ' ' + (d.fav ? '★ 즐겨찾기' : '즐겨찾기 해제'));
    showToast(d.fav ? '즐겨찾기에 추가했습니다. 목록 맨 위에 고정됩니다.' : '즐겨찾기를 해제했습니다.');
  }
  // 보관함 등에서 특정 카드로 이동: 화면 전환 → 댓글 펼침 → 스크롤·강조
  function jumpToCard(kind, id) {
    if (!rxTarget(kind, id)) return;
    ui.rxOpen[kind + ':' + id] = true;
    var view = kind === 'date' ? 'picks' : 'names';
    if (ui.view !== view) setView(view); else rxRender(kind);
    var el = document.querySelector('[data-' + kind + '-id="' + id + '"]');
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('is-flash');
    setTimeout(function () { el.classList.remove('is-flash'); }, 1600);
    var fb = el.querySelector('[data-action="rx-like"]'); if (fb) fb.focus({ preventScroll: true });
  }
  // 택일·작명 화면의 좋아요/댓글 이벤트
  function bindRx(viewEl, kind) {
    var idOf = function (el) { var li = el.closest('[data-' + kind + '-id]'); return li ? li.dataset[kind + 'Id'] : null; };
    viewEl.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action^="rx-"]'); if (!btn) return;
      var id = idOf(btn); if (!id) return;
      switch (btn.dataset.action) {
        case 'rx-like': rxToggleLike(kind, id); break;
        case 'rx-comments': {
          var key = kind + ':' + id;
          if (ui.rxOpen[key]) delete ui.rxOpen[key]; else ui.rxOpen[key] = true;
          rxRender(kind);
          var f = document.querySelector('[data-focus-key="' + (ui.rxOpen[key] ? 'rx-input:' : 'rx-cbtn:') + kind + ':' + id + '"]'); if (f) f.focus();
          break;
        }
        case 'rx-comment-del': rxDeleteComment(kind, id, btn.closest('[data-comment-id]').dataset.commentId); break;
      }
    });
    viewEl.addEventListener('submit', function (e) {
      var form = e.target.closest('form[data-action="rx-comment"]'); if (!form) return;
      e.preventDefault(); e.stopPropagation();
      var id = idOf(form); if (!id) return;
      if (rxAddComment(kind, id, $('input', form).value)) { var again = document.querySelector('[data-focus-key="rx-input:' + kind + ':' + id + '"]'); if (again) again.focus(); }
    }, true);
    viewEl.addEventListener('input', function (e) {
      if (e.target.dataset.role !== 'rx-input') return;
      var id = idOf(e.target); if (id) ui.rxDraft[kind + ':' + id] = e.target.value;
    });
  }

  function renderDates() {
    var list = $('#date-list');
    if (!list) return;
    var html = '';
    if (ui.dateEdit === 'new') html += '<li class="datecard datecard--editing">' + dateFormHtml(null) + '</li>';
    if (!state.dates.length && ui.dateEdit !== 'new') {
      html += '<li class="datecard-empty">아직 택일 후보가 없습니다. ‘후보 추가’로 날짜를 등록하면 작명 노트의 이름과 연결할 수 있어요.</li>';
    }
datesSorted().forEach(function (d) {
      if (ui.dateEdit === d.id) { html += '<li class="datecard datecard--editing" data-date-id="' + escapeHtml(d.id) + '">' + dateFormHtml(d) + '</li>'; return; }
      var linked = namesForDate(d.id);
      html += '<li class="datecard' + (d.fav ? ' is-fav' : '') + '" data-date-id="' + escapeHtml(d.id) + '">';
      html += '<div class="datecard__head"><div class="datecard__meta"><button type="button" class="star" data-action="date-fav" data-focus-key="date-fav:' + escapeHtml(d.id) + '" aria-pressed="' + (d.fav ? 'true' : 'false') + '" aria-label="' + escapeHtml(dateHeadline(d)) + ' 즐겨찾기">' + (d.fav ? '★' : '☆') + '</button><span class="datecard__date">' + escapeHtml(dateHeadline(d)) + '</span>';
      if (d.label) html += '<span class="badge badge--label">' + escapeHtml(d.label) + '</span>';
      html += '</div><div class="datecard__actions">';
      html += '<button type="button" class="btn btn--small" data-action="edit-date" data-focus-key="date-edit:' + escapeHtml(d.id) + '">수정</button>';
      html += '<button type="button" class="btn btn--small btn--danger" data-action="delete-date">삭제</button></div></div>';
      if (d.memo) html += '<p class="datecard__memo">' + escapeHtml(d.memo) + '</p>';
      html += '<div class="linkrow"><span class="linkrow__label">연결된 이름</span>';
      if (linked.length) html += linked.map(function (n) { return '<span class="chip">' + escapeHtml(n.name) + (n.favorite ? ' ★' : '') + '</span>'; }).join('');
      else html += '<span class="linkrow__empty">없음 — 작명 노트에서 이름을 이 택일에 연결하세요</span>';
      html += '</div>' + rxHtml('date', d) + '</li>';
    });
    list.innerHTML = html;
    var addBtn = $('#add-date-btn');
    if (addBtn) addBtn.hidden = ui.dateEdit === 'new';
  }

  function readDateForm(form) {
    var date = form.elements.date.value;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) date = '';
    return {
      date: date,
      time: form.elements.time.value.trim().slice(0, DATE_TIME_MAX),
      label: form.elements.label.value.trim().slice(0, DATE_LABEL_MAX),
      memo: form.elements.memo.value.replace(/\r\n?/g, '\n').trim().slice(0, DATE_MEMO_MAX)
    };
  }

  function submitDateForm(form) {
    var v = readDateForm(form);
    var err = $('[data-error]', form);
    if (!v.date) { err.textContent = '날짜를 선택하세요.'; err.hidden = false; var di = $('input[name="date"]', form); if (di) di.focus(); return; }
    var key = form.dataset.dateForm;
    if (key === 'new') {
      state.dates.push({ id: uid(), date: v.date, time: v.time, label: v.label, memo: v.memo, fav: false, likes: [], comments: [] });
      ui.dateEdit = null; commit(); act('date', '택일 후보 ‘' + (v.label || formatNoteDate(v.date)) + '’ 추가'); showToast('택일 후보를 저장했습니다.');
      var ab = $('#add-date-btn'); if (ab) ab.focus();
    } else {
      var d = findDate(key);
      if (!d) { ui.dateEdit = null; render(); return; }
      d.date = v.date; d.time = v.time; d.label = v.label; d.memo = v.memo;
      ui.dateEdit = null; commit(); act('date', '택일 후보 ‘' + (v.label || formatNoteDate(v.date)) + '’ 수정'); showToast('택일 후보를 수정했습니다.');
    }
  }

  function deleteDate(id) {
    var idx = -1; for (var i = 0; i < state.dates.length; i++) if (state.dates[i].id === id) idx = i;
    if (idx < 0) return;
    var d = state.dates[idx];
    var linked = namesForDate(id);
    var msg = '‘' + dateHeadline(d) + (d.label ? ' · ' + d.label : '') + '’ 택일 후보를 삭제할까요?' + (linked.length ? '\n연결된 이름 ' + linked.length + '개에서 이 택일 연결이 해제됩니다.' : '');
    if (!window.confirm(msg)) return;
    var affected = linked.map(function (n) { return n.id; });
    state.dates.splice(idx, 1);
    state.names.forEach(function (n) { n.dateIds = n.dateIds.filter(function (x) { return x !== id; }); });
    if (ui.dateEdit === id) ui.dateEdit = null;
    commit();
    act('date', '택일 후보 ‘' + (d.label || dateHeadline(d)) + '’ 삭제');
    showToast('택일 후보를 삭제했습니다.', function () {
      state.dates.splice(Math.min(idx, state.dates.length), 0, d);
      affected.forEach(function (nid) { var n = findName(nid); if (n && n.dateIds.indexOf(id) === -1) n.dateIds.push(id); });
      commit(); showToast('삭제를 취소했습니다.');
    });
  }

  /* ---- 작명 노트 ---- */
  function namesSorted() {
    return state.names.slice().sort(function (a, b) {
      if (!!a.favorite !== !!b.favorite) return a.favorite ? -1 : 1;
      return state.names.indexOf(a) - state.names.indexOf(b);
    });
  }

  function hanjaRowHtml(h) {
    h = h || { chars: '', meaning: '' };
    return '<div class="hanja-row">' +
      '<input type="text" class="hanja-row__chars" value="' + escapeHtml(h.chars) + '" maxlength="' + HANJA_CHARS_MAX + '" placeholder="한자 (예: 舒俊)" aria-label="한자">' +
      '<input type="text" class="hanja-row__meaning" value="' + escapeHtml(h.meaning) + '" maxlength="' + HANJA_MEANING_MAX + '" placeholder="풀이 (예: 舒 펼 서 · 俊 준걸 준)" aria-label="한자 풀이">' +
      '<button type="button" class="hanja-row__del" data-action="remove-hanja" aria-label="이 한자 후보 삭제">×</button></div>';
  }

  function nameFormHtml(n) {
    var isNew = !n;
    var id = isNew ? 'new' : escapeHtml(n.id);
    var hanja = isNew ? [{ chars: '', meaning: '' }] : (n.hanja.length ? n.hanja : [{ chars: '', meaning: '' }]);
    var h = '<form class="name-form" data-name-form="' + id + '">';
    h += '<div class="field"><label for="name-n-' + id + '">이름 (한글)</label>';
    h += '<input type="text" id="name-n-' + id + '" name="name" data-focus-key="name-n:' + id + '" value="' + escapeHtml(isNew ? '' : n.name) + '" maxlength="' + NAME_MAX + '" placeholder="예: 서준" required></div>';
    h += '<label class="chk"><input type="checkbox" name="favorite"' + (!isNew && n.favorite ? ' checked' : '') + '> 즐겨찾기 (★로 위에 고정)</label>';
    h += '<fieldset class="subfield"><legend>한자 풀이 후보</legend><div class="hanja-rows" data-hanja-rows>';
    h += hanja.map(hanjaRowHtml).join('');
    h += '</div><button type="button" class="btn btn--small" data-action="add-hanja">+ 한자 후보 추가</button></fieldset>';
    h += '<div class="field"><label for="name-m-' + id + '">메모 (선택)</label>';
    h += '<textarea id="name-m-' + id + '" name="memo" rows="3" maxlength="' + NAME_MEMO_MAX + '" placeholder="뜻·느낌·유래 등">' + escapeHtml(isNew ? '' : n.memo) + '</textarea></div>';
    h += '<fieldset class="subfield"><legend>연결할 택일 후보</legend>';
    if (state.dates.length) {
      h += '<div class="date-links">' + state.dates.map(function (d) {
        var checked = !isNew && n.dateIds.indexOf(d.id) !== -1;
        return '<label class="chk chk--chip"><input type="checkbox" name="dateId" value="' + escapeHtml(d.id) + '"' + (checked ? ' checked' : '') + '> ' + escapeHtml(dateHeadline(d) + (d.label ? ' · ' + d.label : '')) + '</label>';
      }).join('') + '</div>';
    } else {
      h += '<p class="subfield__hint">택일 탭에서 택일 후보를 먼저 추가하면 여기에서 연결할 수 있습니다.</p>';
    }
    h += '</fieldset>';
    h += '<p class="field-error" data-error hidden></p>';
    h += '<div class="note-form__actions"><button type="submit" class="btn btn--primary btn--small">' + (isNew ? '이름 저장' : '수정 저장') + '</button>';
    h += '<button type="button" class="btn btn--small" data-action="cancel-name">취소</button></div></form>';
    return h;
  }

  function renderNames() {
    var list = $('#name-list');
    if (!list) return;
    var html = '';
    if (ui.nameEdit === 'new') html += '<li class="namecard namecard--editing">' + nameFormHtml(null) + '</li>';
    if (!state.names.length && ui.nameEdit !== 'new') {
      html += '<li class="datecard-empty">아직 이름 후보가 없습니다. ‘이름 추가’로 한글 이름과 한자 풀이 후보를 적어 보세요.</li>';
    }
    namesSorted().forEach(function (n) {
      if (ui.nameEdit === n.id) { html += '<li class="namecard namecard--editing" data-name-id="' + escapeHtml(n.id) + '">' + nameFormHtml(n) + '</li>'; return; }
      html += '<li class="namecard' + (n.favorite ? ' is-fav' : '') + '" data-name-id="' + escapeHtml(n.id) + '">';
      html += '<div class="namecard__head">';
      html += '<button type="button" class="star" data-action="toggle-fav" aria-pressed="' + (n.favorite ? 'true' : 'false') + '" aria-label="' + escapeHtml(n.name) + ' 즐겨찾기">' + (n.favorite ? '★' : '☆') + '</button>';
      html += '<span class="namecard__name">' + escapeHtml(n.name) + '</span>';
      html += '<div class="namecard__actions"><button type="button" class="btn btn--small" data-action="edit-name" data-focus-key="name-edit:' + escapeHtml(n.id) + '">수정</button>';
      html += '<button type="button" class="btn btn--small btn--danger" data-action="delete-name">삭제</button></div></div>';
      if (n.hanja.length) {
        html += '<ul class="hanja-list">' + n.hanja.map(function (h) {
          return '<li class="hanja">' + (h.chars ? '<span class="hanja__chars">' + escapeHtml(h.chars) + '</span>' : '') + (h.meaning ? '<span class="hanja__meaning">' + escapeHtml(h.meaning) + '</span>' : '') + '</li>';
        }).join('') + '</ul>';
      }
      if (n.memo) html += '<p class="namecard__memo">' + escapeHtml(n.memo) + '</p>';
      html += '<div class="linkrow"><span class="linkrow__label">연결된 택일</span>';
      var linked = n.dateIds.map(findDate).filter(Boolean);
      if (linked.length) html += linked.map(function (d) { return '<span class="chip">' + escapeHtml(dateHeadline(d) + (d.label ? ' · ' + d.label : '')) + '</span>'; }).join('');
      else html += '<span class="linkrow__empty">없음</span>';
      html += '</div>' + rxHtml('name', n) + '</li>';
    });
    list.innerHTML = html;
    var addBtn = $('#add-name-btn');
    if (addBtn) addBtn.hidden = ui.nameEdit === 'new';
  }

  function readNameForm(form) {
    var hanja = [];
    Array.prototype.forEach.call(form.querySelectorAll('.hanja-row'), function (row) {
      var chars = row.querySelector('.hanja-row__chars').value.trim().slice(0, HANJA_CHARS_MAX);
      var meaning = row.querySelector('.hanja-row__meaning').value.trim().slice(0, HANJA_MEANING_MAX);
      if (chars || meaning) hanja.push({ id: uid(), chars: chars, meaning: meaning });
    });
    var dateIds = [];
    Array.prototype.forEach.call(form.querySelectorAll('input[name="dateId"]:checked'), function (cb) {
      if (findDate(cb.value)) dateIds.push(cb.value);
    });
    return { name: form.elements.name.value.trim().slice(0, NAME_MAX), favorite: form.elements.favorite.checked, memo: form.elements.memo.value.replace(/\r\n?/g, '\n').trim().slice(0, NAME_MEMO_MAX), hanja: hanja, dateIds: dateIds };
  }

  function submitNameForm(form) {
    var v = readNameForm(form);
    var err = $('[data-error]', form);
    if (!v.name) { err.textContent = '한글 이름을 입력하세요.'; err.hidden = false; form.elements.name.focus(); return; }
    var key = form.dataset.nameForm;
    if (key === 'new') {
      state.names.push({ id: uid(), name: v.name, favorite: v.favorite, memo: v.memo, hanja: v.hanja, dateIds: v.dateIds, likes: [], comments: [] });
      ui.nameEdit = null; commit(); act('name', '이름 후보 ‘' + v.name + '’ 추가'); showToast('이름 후보를 저장했습니다.');
      var ab = $('#add-name-btn'); if (ab) ab.focus();
    } else {
      var n = findName(key);
      if (!n) { ui.nameEdit = null; render(); return; }
      n.name = v.name; n.favorite = v.favorite; n.memo = v.memo; n.hanja = v.hanja; n.dateIds = v.dateIds;
      ui.nameEdit = null; commit(); act('name', '이름 후보 ‘' + v.name + '’ 수정'); showToast('이름 후보를 수정했습니다.');
    }
  }

  function toggleNameFav(id) {
    var n = findName(id); if (!n) return;
    n.favorite = !n.favorite; commit();
    act('name', '이름 후보 ‘' + n.name + '’ ' + (n.favorite ? '★ 즐겨찾기' : '즐겨찾기 해제'));
  }

  function deleteName(id) {
    var idx = -1; for (var i = 0; i < state.names.length; i++) if (state.names[i].id === id) idx = i;
    if (idx < 0) return;
    var n = state.names[idx];
    if (!window.confirm('‘' + n.name + '’ 이름 후보를 삭제할까요?')) return;
    state.names.splice(idx, 1);
    if (ui.nameEdit === id) ui.nameEdit = null;
    commit();
    act('name', '이름 후보 ‘' + n.name + '’ 삭제');
    showToast('이름 후보를 삭제했습니다.', function () {
      state.names.splice(Math.min(idx, state.names.length), 0, n);
      commit(); showToast('삭제를 취소했습니다.');
    });
  }

  /* ---------- 홈 (개요) ---------- */
  /* ---------- 선 아이콘 ---------- */
  var SVG_PATHS = {
    bag: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7"/><path d="M9 13.5l2 2 4-4"/>',
    wallet: '<path d="M17 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M21 11h-4a2 2 0 0 0 0 4h4"/>',
    clinic: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M12 9v6M9 12h6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    gov: '<path d="M3 21h18M5 21V10M19 21V10M9.5 21V10M14.5 21V10M2.5 10L12 4l9.5 6z"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    syringe: '<path d="M17 3l4 4M19 5l-9.5 9.5M14 4l6 6M11 8l5 5M7.5 12.5l4 4L8 20H4v-4z"/>',
    growth: '<path d="M3 20h18M5 16l4-5 4 3 6-8"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    checklist: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 2.5v3M15 2.5v3M8.5 12.5l2.5 2.5 4.5-4.5"/>',
    suitcase: '<rect x="5" y="7" width="14" height="12" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M9 11v4M15 11v4M8 19v1.5M16 19v1.5"/>',
    bed: '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    bottle: '<path d="M10 3h4v3h-4z"/><path d="M8.5 9a2.5 2.5 0 0 1 2-3h3a2.5 2.5 0 0 1 2 3v10a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z"/><path d="M8.5 13h3M8.5 16h3"/>',
    box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    shirt: '<path d="M8 3L3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
    baby: '<circle cx="12" cy="13" r="8"/><path d="M11 5c1-1.5 3-1.3 3.3.2M9.5 12.5h.01M14.5 12.5h.01M10 16c1.2.8 2.8.8 4 0"/>',
    toy: '<circle cx="12" cy="13" r="6"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="7" r="2.5"/><path d="M10 12.5h.01M14 12.5h.01M11 15.5h2"/>',
    doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    shelf: '<path d="M4 3v18M20 3v18M4 9h16M4 15h16M4 21h16"/><rect x="6.5" y="5" width="3" height="4" rx="1"/><path d="M12 9V6.5a1.5 1.5 0 0 1 3 0V9"/><circle cx="8.5" cy="13" r="2"/><rect x="13" y="11.5" width="4.5" height="3.5" rx="1"/><path d="M7 21v-3.5h3V21M14 21v-4h3v4"/>',
    pacifier: '<path d="M12 3.5a3 3 0 0 1 3 3V9H9V6.5a3 3 0 0 1 3-3z"/><path d="M5.5 9h13a2 2 0 0 1 0 4h-13a2 2 0 0 1 0-4z"/><path d="M12 13v2.5"/><circle cx="12" cy="18.3" r="2.8"/>',
    can: '<path d="M6.5 7h11v12a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/><path d="M5.5 3.5h13V7h-13z"/><path d="M9.5 11.5h5M9.5 15h5"/>',
    wipes: '<rect x="3" y="8" width="18" height="11.5" rx="2.5"/><path d="M9 8c0-2.3 1.3-4.5 3-4.5S15 5.7 15 8"/><path d="M8 13.5h8"/>',
    diaper: '<path d="M3 6.5h18V10a9 9 0 0 1-18 0z"/><path d="M8 13c1.1 1.6 2.5 2.4 4 2.4s2.9-.8 4-2.4"/>',
    brush: '<path d="M11 21V11.5h2V21z"/><path d="M8.5 3h7v8.5h-7z"/><path d="M11 3v8.5M13 3v8.5"/>',
    pill: '<path d="M4.9 13.4l8.5-8.5a3.5 3.5 0 0 1 5 5l-8.5 8.5a3.5 3.5 0 0 1-5-5z"/><path d="M9.2 9.2l5.6 5.6"/>',
    lotion: '<path d="M10 2.5h5M12.5 2.5v4"/><path d="M10.5 6.5h4"/><path d="M8 10a2.5 2.5 0 0 1 2.5-2.5h4A2.5 2.5 0 0 1 17 10v10a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 8 20z"/><path d="M8 13.5h9"/>',
    detergent: '<path d="M8 2.5h5v3H8z"/><path d="M6 8a2.5 2.5 0 0 1 2.5-2.5H13l3.5 3.5h1A2.5 2.5 0 0 1 20 11.5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 6 19.5z"/><path d="M10 14.5h6"/>',
    calc: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/>',
    settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    breast: '<path d="M12 20.5s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.4-7.5 10.4z"/><path d="M12 10.8c-1.1 1.4-1.7 2.3-1.7 3a1.7 1.7 0 0 0 3.4 0c0-.7-.6-1.6-1.7-3z"/>',
    bowl: '<path d="M3 11.5h18a9 7.5 0 0 1-18 0z"/><path d="M8.5 20.5h7M14 11.5l4.5-8"/>',
    drop: '<path d="M12 3c-3.6 4.6-6 7.9-6 11a6 6 0 0 0 12 0c0-3.1-2.4-6.4-6-11z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.3 2.6"/>',
    poop: '<path d="M6 20.5h12a2.6 2.6 0 0 0 .6-5.1 2.6 2.6 0 0 0-1.9-4.4h-.4a2.7 2.7 0 0 0-2.2-4.2c0-1.3.5-2.2 1.4-3.3-2.9 0-4.6 1.4-5.2 3.4A2.7 2.7 0 0 0 7.6 11h-.3a2.6 2.6 0 0 0-1.9 4.4A2.6 2.6 0 0 0 6 20.5z"/>',
    moon: '<path d="M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    bath: '<path d="M3 12h18v1.5a5.5 5.5 0 0 1-5.5 5.5h-7A5.5 5.5 0 0 1 3 13.5z"/><path d="M6 12V6.2A2.2 2.2 0 0 1 10 5M7 19l-1 2M17 19l1 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/>',
    chart: '<path d="M4 20h16M7 16.5v-5M12 16.5V6M17 16.5V9.5"/>',
    heartPulse: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/><path d="M3.2 12h6.3l.5-1 2 4.5 2-7 1.5 3.5h5.3"/>',
    babyFace: '<path d="M9 12h.01M15 12h.01"/><path d="M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5"/><path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1"/>',
    clipList: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    landmark: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7"/><path d="M11.1 2.2a2 2 0 0 1 1.8 0l7.9 3.8c.5.2.3 1-.2 1H3.5c-.5 0-.7-.8-.2-1z"/>',
    bookOpen: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    chartUp: '<path d="M12 16v5M16 14v7M20 10v11M4 18v3M8 14v7"/><path d="M22 3l-8.6 8.6a.5.5 0 0 1-.7 0L9.4 8.4a.5.5 0 0 0-.7 0L2 15"/>',
    syringe2: '<path d="M18 2l4 4M17 7l3-3M14 4l6 6M9 11l4 4M5 19l-3 3"/><path d="M19 9L8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5"/>',
    cube: '<path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>'
  };
  var STATUS_CLOCK_PATH = '<circle cx="17.5" cy="16.5" r="5"/><path d="M17.5 13.8v2.7l1.7 1"/>';
  SVG_PATHS.bottleTime = '<g transform="translate(-1 0) scale(.78)">' + SVG_PATHS.bottle + '</g>' + STATUS_CLOCK_PATH;
  SVG_PATHS.diaperTime = '<g transform="translate(0 1) scale(.65)">' + SVG_PATHS.diaper + '</g>' + STATUS_CLOCK_PATH;
  function svgIcon(name, size) {
    var s = size || 24;
    return '<svg class="ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG_PATHS[name] + '</svg>';
  }

  /* ---------- 이도로그 홈: 출산 · 육아 아이콘 묶음 ---------- */
  // 분류 타일은 이모지 대신 선 아이콘: 이름 → 이모지 → 기본(가방) 순으로 고른다
  var CAT_ICON_RULES = [
    [/병원|캐리어|출산\s*가방|입원/, 'suitcase'], [/조리원|산후/, 'bed'], [/수유|젖병|분유/, 'bottle'],
    [/옷|의류|내의|배냇/, 'shirt'], [/장난감|놀이|인형/, 'toy'], [/서류|문서|증명/, 'doc'],
    [/아기|축복|육아|신생아|베이비|맞이/, 'baby'], [/기타|그\s*외|잡화/, 'box']
  ];
  var EMOJI_ICON = { '🧳': 'suitcase', '🛏️': 'bed', '🛏': 'bed', '👶🏻': 'baby', '👶': 'baby', '🤱🏻': 'bottle', '🤱': 'bottle', '🍼': 'bottle', '🧸': 'toy', '🏥': 'clinic', '🎒': 'bag', '🧴': 'bottle', '👕': 'shirt', '📄': 'doc', '✨': 'sparkle' };
  function categoryIcon(cat) {
    for (var i = 0; i < CAT_ICON_RULES.length; i++) if (CAT_ICON_RULES[i][0].test(cat.name)) return CAT_ICON_RULES[i][1];
    return EMOJI_ICON[cat.icon] || 'bag';
  }
  // 홈 타일 아래 한 줄은 그 기능이 무엇인지 알려 주는 고정 설명
  var MB_FIXED = {
    birth: [
      { label: '진료 기록', icon: 'clipList', view: 'notes', desc: '병원 진료 및 검사' },
      { label: '소아응급실', icon: 'heartPulse', view: 'pediatric-er', desc: '응급실·야간·주말 진료' },
      { label: '출산·육아 지원', icon: 'landmark', view: 'supports', desc: '지원금 및 혜택' }
    ],
    baby: [
      { label: '육아일지', icon: 'bookOpen', view: 'babylog', desc: '수유·수면·기저귀' },
      { label: '성장기록', icon: 'chartUp', view: 'growth', desc: '키·몸무게' },
      { label: '예방접종', icon: 'syringe2', view: 'vaccine', desc: '접종 일정 관리' },
      { label: '용품관리', icon: 'cube', view: 'supplies', desc: '구매·보유 관리' }
    ]
  };
  function fixedTileMeta(view) {
    if (view === 'notes') return state.notes.length ? state.notes.length + '개' : '';
    if (view === 'picks') return state.dates.length ? '후보 ' + state.dates.length : '';
    if (view === 'plan') { var parts = []; if (state.dates.length) parts.push('택일 ' + state.dates.length); if (state.names.length) parts.push('이름 ' + state.names.length); return parts.join(' · '); }
    if (view === 'supports') return state.supports.length ? state.supports.filter(function (x) { return x.status === 'applied' || x.status === 'received'; }).length + '/' + state.supports.length : '';
    if (view === 'names') return state.names.length ? '후보 ' + state.names.length : '';
    if (view === 'growth') { var lg = latestGrowth('weight'); return lg ? formatKg(lg.weight) : (state.growth.length ? state.growth.length + '번' : '시작하기'); }
    if (view === 'vaccine') { var nx = vxCurrent(); if (!nx) return vxDoneCount() ? '모두 완료' : ''; if (!state.birthDate) return vxDoneCount() + '회'; var dd = daysFromToday(vxGroupDate(nx.g)); return dd > 0 ? '다음 D-' + dd : '지금 차례'; }
    if (view === 'supplies') return suTileMeta();
    if (view === 'babylog') { var lf = lastFeed(); return lf ? '수유 ' + agoText(lf.t) : '시작하기'; }
    return '';
  }
  function renderHome() {
    GROUPS.forEach(function (g) {
      var grid = $('#mb-' + g);
      if (!grid) return;
      var cats = state.categories.filter(function (c) { return c.group === g; });
      var ids = {}; cats.forEach(function (c) { ids[c.id] = true; });
      var p = computeProgress(state.items.filter(function (it) { return ids[it.categoryId]; }));
      var sum = $('#mb-' + g + '-sum');
      if (sum) sum.textContent = g !== 'birth' && p.total ? '준비물 ' + p.done + '/' + p.total : '';
      // 출산 그룹의 분류들은 타일 하나 '출산 준비물'로 묶는다 (안에서는 분류 탭이 그대로 보인다)
      // 출산 준비물 타일은 화면에서 숨김(준비물은 아래 '준비물' 탭에서 그대로 볼 수 있음)
      if (g === 'birth') cats = [];
      var bundle = g === 'birth' && cats.length > 0;
      if (bundle) {
        var last = cats.filter(function (c) { return c.id === ui.activeCategory; })[0] || cats[0];
        cats = [{ id: last.id, name: '출산 준비물', icon: '', bundle: true, count: cats.length }];
      }
      var html = cats.map(function (cat) {
        if (cat.bundle) {
          return '<button type="button" class="mb-tile mb-tile--bundle" data-action="go-category" data-category-id="' + escapeHtml(cat.id) + '" aria-label="출산 준비물, 분류 ' + cat.count + '개, ' + p.done + '/' + p.total + ' 완료">' +
            '<span class="mb-tile__icon mb-tile__icon--solid">' + svgIcon('suitcase', 28) + '</span>' +
            '<span class="mb-tile__label">출산 준비물</span>' +
            '<span class="mb-tile__meta">' + (p.total ? p.done + '/' + p.total : '비어 있음') + '</span></button>';
        }
        var cp = computeProgress(itemsOf(cat.id));
        return '<button type="button" class="mb-tile" data-action="go-category" data-category-id="' + escapeHtml(cat.id) + '">' +
          '<span class="mb-tile__icon mb-tile__icon--solid">' + svgIcon(categoryIcon(cat), 28) + '</span>' +
          '<span class="mb-tile__label">' + escapeHtml(cat.name) + '</span>' +
          '<span class="mb-tile__meta">' + (cp.total ? cp.done + '/' + cp.total : '비어 있음') + '</span></button>';
      }).join('');
      html += MB_FIXED[g].map(function (f) {
        var meta = f.desc || '', live = f.view ? fixedTileMeta(f.view) : '준비 중';
        return '<button type="button" class="mb-tile' + (f.view ? '' : ' is-soon') + '" data-action="' + (f.view ? 'mb-open' : 'mb-soon') + '"' + (f.view ? ' data-target="' + f.view + '"' : '') + ' data-label="' + escapeHtml(f.label) + '">' +
          '<span class="mb-tile__icon">' + svgIcon(f.icon, 28) + '</span>' +
          '<span class="mb-tile__label">' + escapeHtml(f.label) + '</span>' +
          '<span class="mb-tile__meta">' + escapeHtml(meta) + '</span>' +
          (live ? '<span class="mb-tile__live">' + escapeHtml(live) + '</span>' : '') + '</button>';
      }).join('');
      // 육아 묶음 맨 위: 수유 분석(한 줄 전체). 오늘 분유량과 상태를 바로 보여 준다
      if (g === 'baby') {
        var fb = faBrief(), fl = fb ? FA_LV[fb.A.level] : null;
        html = '<button type="button" class="mb-tile mb-tile--wide" data-action="mb-open" data-target="feeding" data-label="수유분석">' +
          '<span class="mb-tile__icon">' + svgIcon('bottle', 28) + '</span><span class="mb-tile__txt"><span class="mb-tile__label">수유분석</span>' +
          '<span class="mb-tile__meta">' + (fb && fb.A.td.formulaN ? '오늘 분유 ' + faMl(fb.today) + (fb.A.ref ? ' · 참고 ' + faRefText(fb.A.ref) : '') : '체중 기반 참고량 · 수유·배변 패턴') + '</span></span>' +
          (fl ? '<span class="fa-chip fa-chip--' + fl.c + '">' + fl.t + '</span>' : '') + '</button>' + html;
      }
      grid.innerHTML = html;
    });
  }

  /* ---------- luckybbu 포털: 디데이 두 개 ---------- */
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function dateOf(iso) { var p = iso.split('-'); return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)); }
  function todayDate() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function daysFromToday(iso) { return Math.round((dateOf(iso) - todayDate()) / 86400000); }
  function shortDate(iso) { var d = dateOf(iso); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAYS[d.getDay()] + ')'; }
  // 결혼한 날을 1일로 센다
  function marriedDays() { return state.anniversary ? 1 - daysFromToday(state.anniversary) : 0; }
  function nextMilestone(a) {
    var w = dateOf(state.anniversary), today = todayDate();
    // 그해의 결혼기념일 (2월 29일은 평년에 2월 28일로)
    var inYear = function (y) { var d = new Date(y, w.getMonth(), w.getDate()); return d.getMonth() !== w.getMonth() ? new Date(y, w.getMonth() + 1, 0) : d; };
    var years = today.getFullYear() - w.getFullYear();
    if (years > 0 && inYear(today.getFullYear()).getTime() === today.getTime()) return '오늘 ' + years + '주년이에요';
    if (a % 100 === 0) return '오늘 ' + formatNumber(a) + '일이에요';
    var next = inYear(today.getFullYear());
    if (next <= today) next = inYear(today.getFullYear() + 1);
    var toYear = Math.round((next - today) / 86400000);
    var hundred = (Math.floor(a / 100) + 1) * 100, toHundred = hundred - a;
    if (toYear < toHundred) return (next.getFullYear() - w.getFullYear()) + '주년까지 ' + toYear + '일';
    return formatNumber(hundred) + '일까지 ' + toHundred + '일';
  }
  var HEART_SVG = '<svg class="dday__heart" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.2 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.6 0 5.7 3.8 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg>';
  // 디데이 카드: 글자 + 그림, 아래에 타임라인 (시안 ①)
  var BABY_ART = '<svg class="dcard__art" width="84" height="84" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="50" r="34" fill="#FFE3D6"/><path d="M44 17c4-4 10-3 11 2" fill="none" stroke="#C9A58F" stroke-width="3" stroke-linecap="round"/><path d="M36 50c2 3 6 3 8 0M52 50c2 3 6 3 8 0" fill="none" stroke="#6B5A55" stroke-width="2.6" stroke-linecap="round"/><circle cx="33" cy="60" r="5" fill="#FFB8C6" opacity="0.8"/><circle cx="63" cy="60" r="5" fill="#FFB8C6" opacity="0.8"/><path d="M44 64c2.5 2 5.5 2 8 0" fill="none" stroke="#6B5A55" stroke-width="2.4" stroke-linecap="round"/><circle cx="78" cy="22" r="4" fill="#C9B8FF"/><circle cx="16" cy="30" r="3" fill="#C9B8FF"/></svg>';
  var RINGS_ART = '<svg class="dcard__art" width="84" height="84" viewBox="0 0 96 96" aria-hidden="true"><circle cx="38" cy="56" r="20" fill="none" stroke="#F4B7C9" stroke-width="7"/><circle cx="58" cy="56" r="20" fill="none" stroke="#FFD27F" stroke-width="7"/><path d="M48 31c-5-6-15-3-12 5 2 5 12 10 12 10s10-5 12-10c3-8-7-11-12-5z" fill="#FF7FA6"/></svg>';
  function md(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  // 오늘부터 그날까지 주 단위 점 (너무 멀면 몇 주씩 건너뛴다)
  function weekTrackHtml(daysLeft) {
    var today = todayDate(), weeks = Math.ceil(daysLeft / 7), step = weeks > 6 ? Math.ceil(weeks / 5) : 1;
    var pts = [{ label: '오늘', edge: true }];
    for (var k = step; k * 7 < daysLeft; k += step) pts.push({ label: md(addDays(today, k * 7)) });
    pts.push({ label: md(addDays(today, daysLeft)), edge: true });
    return '<div class="dtrack dtrack--weeks" role="img" aria-label="오늘부터 ' + escapeHtml(pts[pts.length - 1].label) + '까지 ' + (step === 1 ? '한 주' : step + '주') + '씩">' +
      pts.map(function (p, i) { return '<span class="dtrack__pt' + (i === 0 ? ' is-now' : p.edge ? ' is-end' : '') + '"><i></i>' + (p.edge ? '<b>' + p.label + '</b>' : p.label) + '</span>'; }).join('') + '</div>';
  }
  // 기념일 점: start일째 ~ end일째 구간에 이정표를 놓고 오늘(now일째) 위치를 표시
  function mileTrackHtml(start, end, now, miles, nowLabel, posFn, cls) {
    var pos = posFn || function (n) { return Math.max(0, Math.min(100, (n - start) / (end - start) * 100)); };
    return '<div class="dtrack dtrack--miles' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + escapeHtml(miles.map(function (m) { return m.label + (m.n <= now ? ' 지남' : ''); }).join(', ')) + '">' +
      '<span class="dtrack__line"></span><span class="dtrack__fill" style="width:' + pos(now).toFixed(1) + '%"></span>' +
      miles.map(function (m) { return '<span class="dtrack__mile' + (m.n <= now ? ' is-done' : '') + '" style="left:' + pos(m.n).toFixed(1) + '%"><i></i><b>' + escapeHtml(m.label) + '</b><small>' + escapeHtml(m.date) + '</small></span>'; }).join('') +
      '<span class="dtrack__now" style="left:' + pos(now).toFixed(1) + '%">' + escapeHtml(nowLabel || '오늘') + '</span></div>';
  }
  // 함께한 날(첫날 = 1일)의 이정표: 지난 기념일(또는 첫날) ~ 다음 기념일 사이, 100일 단위 포함
  function dayMilestones(startIso, n, firstLabel, yearLabel) {
    var w = dateOf(startIso);
    var inYear = function (y) { var d = new Date(y, w.getMonth(), w.getDate()); return d.getMonth() !== w.getMonth() ? new Date(y, w.getMonth() + 1, 0) : d; };
    var dayOf = function (d) { return Math.round((d - w) / 86400000) + 1; };
    var years = 0; while (dayOf(inYear(w.getFullYear() + years + 1)) <= n) years++;
    var from = years ? dayOf(inYear(w.getFullYear() + years)) : 1, to = dayOf(inYear(w.getFullYear() + years + 1));
    var miles = [{ n: from, label: years ? yearLabel(years) : firstLabel, date: md(addDays(w, from - 1)) }];
    for (var h = Math.ceil((from + 1) / 100) * 100; h < to; h += 100) if (h - from >= 30 && to - h >= 30) miles.push({ n: h, label: formatNumber(h) + '일', date: md(addDays(w, h - 1)) });
    miles.push({ n: to, label: yearLabel(years + 1), date: md(addDays(w, to - 1)) });
    return { start: from, end: to, miles: miles, firstBirthday: dayOf(inYear(w.getFullYear() + 1)) };
  }
  // 축복이 만나기까지: 30주부터 한 주씩(30주 31주 … ) 점을 찍고 끝은 만나는 날(출산 예정). 점은 같은 간격으로 놓고,
  // '오늘'은 그 주 안에서 지난 날만큼 다음 점 쪽으로 간다. 주수는 '40주 0일이 되는 날'(weekBase, 없으면 출산 예정일) 기준이라
  // 0주 0일과 같은 요일(우리 집은 금요일)에 주가 바뀐다.
  function pregnancyTrackHtml() {
    var start0 = addDays(dateOf(state.weekBase || state.dueDate), -280); // 0주 0일
    var dayN = function (d) { return Math.round((d - start0) / 86400000); };
    var now = dayN(todayDate()), end = dayN(dateOf(state.dueDate));
    var wk = function (n) { return Math.floor(n / 7) + '주' + (n % 7 ? ' ' + (n % 7) + '일' : ''); };
    var miles = [];
    for (var w = Math.min(30, Math.floor(end / 7)); w * 7 < end; w++) miles.push({ n: w * 7, label: w + '주', date: md(addDays(start0, w * 7)) });
    miles.push({ n: end, label: '출산 예정', date: md(addDays(start0, end)) });
    var last = miles.length - 1;
    // 마지막 칸('출산 예정')은 글자가 길어 한 칸 반 너비로 둔다
    var slots = last ? last + 0.5 : 1, slotAt = function (i) { return i === last ? slots : i; };
    var pos = function (n) {
      if (!last || n <= miles[0].n) return 0;
      if (n >= end) return 100;
      for (var i = 0; i < last; i++) if (n < miles[i + 1].n) return (slotAt(i) + (slotAt(i + 1) - slotAt(i)) * (n - miles[i].n) / (miles[i + 1].n - miles[i].n)) / slots * 100;
      return 100;
    };
    var nowLabel = now < miles[0].n ? '오늘' : '오늘 ' + wk(now);
    return mileTrackHtml(miles[0].n, end, Math.min(end, Math.max(miles[0].n, now)), miles, nowLabel, pos, 'dtrack--weekly');
  }
  function weeksLeftText(d) {
    var wk = Math.floor(d / 7), dd = d % 7;
    if (!wk) return d + '일 남았어요';
    return dd ? wk + '주 ' + dd + '일 남았어요' : '딱 ' + wk + '주 남았어요';
  }
  function dcardHtml(kind, label, num, sub, art, track) {
    return '<section class="dcard dcard--' + kind + '"><div class="dcard__top"><div class="dcard__text"><p class="dcard__label">' + label + '</p><p class="dcard__num">' + num + '</p><p class="dcard__sub">' + escapeHtml(sub) + '</p></div>' + art + '</div>' +
      (track ? '<div class="dcard__track">' + track + '</div>' : '') + '</section>';
  }
  function babyTimeline(count, steps) {
    var next = steps.find(function (step) { return step.n >= count; });
    return '<ol class="baby-steps" aria-label="이도 기념일">' + steps.map(function (step) {
      var done = count >= step.n, active = step === next;
      return '<li class="' + (done ? 'is-done' : '') + (active ? ' is-current' : '') + '"' +
        (active ? ' aria-current="step"' : '') + '>' +
        '<span aria-hidden="true">' + (done ? '✓' : '') + '</span>' + step.label +
        '<span class="visually-hidden">' + (count === step.n ? ' 오늘' : done ? ' 지남' : ' 예정') + '</span></li>';
    }).join('') + '</ol>';
  }
  function anniversaryRing(kind, title, art, count, target, start, timeline) {
    var pct = 100 * (count - 1) / (target.n - 1);
    var remaining = target.n - count;
    return '<section class="ann-ring dcard--' + kind + '">' +
      '<h3>' + title + '</h3><div class="ann-ring__face">' +
      '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="55" stroke="white"/>' +
      '<circle cx="60" cy="60" r="55" stroke="currentColor" pathLength="100" stroke-dasharray="' + pct + ' 100" stroke-linecap="round" transform="rotate(-90 60 60)"/></svg>' +
      art + '<b>+' + formatNumber(count) + '<small>일</small></b></div>' +
      '<div class="ann-ring__next">' + escapeHtml(target.label) + ' · ' + (remaining ? 'D-' + remaining : '오늘') + '</div>' +
      (timeline || '<time>' + escapeHtml(formatNoteDate(start)) + '부터</time>') + '</section>';
  }
  function renderPortal() {
    var box = $('#portal-ddays');
    if (!box) return;
    var html = '';
    if (state.dueDate) {
      var d = daysFromToday(state.dueDate);
      if (d > 0) html += dcardHtml('baby', '축복이 만나기까지', escapeHtml(ddayText(state.dueDate)), shortDate(state.dueDate) + ' · ' + weeksLeftText(d), BABY_ART, pregnancyTrackHtml());
      else if (d === 0) html += dcardHtml('baby', '오늘 축복이를 만나요', 'D-Day', shortDate(state.dueDate), BABY_ART, '');
      else {
        var born = 1 - d, bm = dayMilestones(state.dueDate, born, '탄생', function (y) { return y === 1 ? '돌' : y + '번째 생일'; });
        // 첫돌까지는 원과 타임라인이 같은 세 기념일을 가리킨다.
        var steps = born <= bm.firstBirthday
          ? [{ n: 50, label: '50일' }, { n: 100, label: '100일' }, { n: bm.firstBirthday, label: '돌' }]
          : null;
        var target = (steps || bm.miles).find(function (m) { return m.n >= born; });
        html += anniversaryRing('baby', '이도와 만난 지', BABY_ART, born, target, state.dueDate, steps && babyTimeline(born, steps));
      }
    } else {
      html += '<button type="button" class="dday-empty" data-action="open-settings">출산 예정일을 넣으면 축복이 D-day가 보여요</button>';
    }
    if (state.anniversary) {
      var a = marriedDays();
      if (a >= 1) {
        // 결혼일을 1일로 세고 365일, 730일 등 고정 일수로 기념한다.
        var year = Math.ceil(a / 365);
        var am = { n: year * 365, label: year + '주년' };
        html += anniversaryRing('love', '우리 결혼한 지', RINGS_ART, a, am, state.anniversary);
      } else {
        html += dcardHtml('love', HEART_SVG + '결혼식까지', 'D-' + (1 - a), shortDate(state.anniversary), RINGS_ART, weekTrackHtml(1 - a));
      }
    } else {
      html += '<button type="button" class="dday-empty" data-action="open-settings">결혼기념일을 넣으면 함께한 날이 보여요</button>';
    }
    $('#portal-feeding').innerHTML = faPortalCardHtml();
    box.innerHTML = html;
    var up = $('#portal-up'); if (up) up.innerHTML = portalUpcomingHtml();
    renderGoal();
  }
  // 포털 맨 위: 오늘부터 7일 안의 캘린더 일정(반복 · 음력 포함)을 가로 칩으로. 누르면 그 날짜의 캘린더로
  var UP_DAYS = 7, UP_MAX = 12;
  function portalUpcomingHtml() {
    if (!(state.events || []).length) return '';
    var today = todayStamp(), last = addDaysIso(today, UP_DAYS - 1), occ = {}, list = [];
    [today.slice(0, 7), last.slice(0, 7)].forEach(function (ym) { if (occ[ym]) return; occ[ym] = calOccurrences(ym); });
    Object.keys(occ).forEach(function (ym) { Object.keys(occ[ym]).forEach(function (iso) { if (iso < today || iso > last) return; occ[ym][iso].forEach(function (ev) { list.push({ iso: iso, ev: ev }); }); }); });
    list.sort(function (a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : (a.ev.start || '') < (b.ev.start || '') ? -1 : (a.ev.start || '') > (b.ev.start || '') ? 1 : 0; });
    var more = list.length - UP_MAX;
    list = list.slice(0, UP_MAX);
    var head = '<div class="up__head"><h2 class="up__t">다가오는 일정</h2><button type="button" class="up__all" data-action="go-calendar">전체 ›</button></div>';
    if (!list.length) return head + '<button type="button" class="up__empty" data-action="go-calendar">앞으로 ' + UP_DAYS + '일 동안 일정이 없어요</button>';
    return head + '<div class="up__row" role="list">' + list.map(function (x) {
      var ev = x.ev, i = calWhoIdx(ev.who), d = dateOf(x.iso), n = Math.round((d - dateOf(today)) / 86400000);
      var dd = n === 0 ? '오늘' : n === 1 ? '내일' : 'D-' + n, md = (d.getMonth() + 1) + '/' + d.getDate() + '(' + WEEKDAYS[d.getDay()] + ')';
      return '<button type="button" class="up__chip" role="listitem" data-action="go-calendar" data-date="' + x.iso + '" aria-label="' + escapeHtml(md + ' ' + (ev.start || '종일') + ' ' + ev.title + ', ' + (ev.who || '함께') + ', ' + dd) + '">' +
        '<span class="up__top"><span class="up__who" style="color:' + CAL_COLORS[i] + '"><i style="background:' + CAL_COLORS[i] + '"></i>' + escapeHtml(ev.who || '함께') + '</span><span class="up__dd' + (n <= 1 ? ' is-soon' : '') + '">' + dd + '</span></span>' +
        '<b class="up__title">' + escapeHtml(ev.title) + '</b><small class="up__when">' + md + ' ' + (ev.start || '종일') + '</small></button>';
    }).join('') + (more > 0 ? '<button type="button" class="up__chip up__chip--more" data-action="go-calendar">+' + more + '개</button>' : '') + '</div>';
  }

  /* ---------- 포털: 모으는 돈 목표 (원형 + 표, 아래 통장별 막대 · 시안 ②) ---------- */
  // 모은 돈 = 통장별 금액의 합. 기본 통장: 공동 통장 · 기준 적금 · 윤서 적금(적금은 매달 넣는 돈·가입일·만기일을 적을 수 있음)
  var GOAL_TITLE = '축복이 맞이 자금', GOAL_TITLE_MAX = 30, ACC_NAME_MAX = 20, ACC_MAX = 8;
  var ACC_DEFAULTS = [
    { id: 'joint', name: '공동 통장', saving: false },
    { id: 'p1', name: TAG_NAMES[0] + ' 적금', saving: true },
    { id: 'p2', name: TAG_NAMES[1] + ' 적금', saving: true }
  ];
  var ACC_COLORS = { joint: '#F5C24B', p1: '#6FA8E8', p2: '#EE8FB0' };
  var ACC_EXTRA_COLORS = ['#7FD6AE', '#B9A7FF', '#FFA48C', '#8DB9FF', '#FFD966'];
  function accountHex(value) { return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : ''; }
  function accColor(a, i) {
    return accountHex(a.color) || accountHex(ACC_COLORS[a.id]) || ACC_EXTRA_COLORS[i % ACC_EXTRA_COLORS.length];
  }
  function emptyAccount(base) { return { id: base.id, name: base.name, amount: 0, saving: !!base.saving, monthly: 0, start: '', end: '' }; }
  function emptyGoal() { return { title: GOAL_TITLE, target: 0, current: 0, due: '', updated: 0, balances: {}, accounts: ACC_DEFAULTS.map(emptyAccount) }; }
  function isIsoDate(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  function normalizeGoal(raw) {
    var g = emptyGoal();
    if (!raw || typeof raw !== 'object') return g;
    var num = function (v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(Math.round(v), PRICE_MAX) : 0; };
    if (typeof raw.title === 'string' && raw.title.trim()) g.title = raw.title.trim().slice(0, GOAL_TITLE_MAX);
    g.target = num(raw.target);
    g.due = isIsoDate(raw.due) ? raw.due : '';
    g.updated = typeof raw.updated === 'number' ? raw.updated : 0;
    var list = listOf(raw.accounts), seen = {}, accs = [];
    list.forEach(function (a) {
      if (!a || typeof a !== 'object') return;
      var id = typeof a.id === 'string' ? a.id.trim().replace(/[.#$\[\]\/]/g, '_').slice(0, 40) : '';
      if (!id || seen[id] || accs.length >= ACC_MAX) return;
      seen[id] = true;
      var def = null; ACC_DEFAULTS.forEach(function (d) { if (d.id === id) def = d; });
      var name = typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, ACC_NAME_MAX) : (def ? def.name : '통장');
      accs.push({ id: id, name: name, color: accountHex(a.color), amount: num(a.amount), saving: def ? def.saving : a.saving === true, monthly: num(a.monthly), start: isIsoDate(a.start) ? a.start : '', end: isIsoDate(a.end) ? a.end : '' });
    });
    if (!accs.length) {
      // 통장별로 나누기 전 데이터: 지금까지 모은 돈은 공동 통장에 넣어 둔다(합계는 그대로)
      accs = ACC_DEFAULTS.map(emptyAccount);
      accs[0].amount = num(raw.current);
    } else {
      // 기본 통장 세 개는 늘 있게 한다
      ACC_DEFAULTS.forEach(function (d, i) { if (!seen[d.id]) accs.splice(Math.min(i, accs.length), 0, emptyAccount(d)); });
    }
    Object.keys(raw.balances || {}).forEach(function (m) {
      var v = raw.balances[m];
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(m) && typeof v === 'number' && isFinite(v) && v >= 0) g.balances[m] = num(v);
    });
    g.accounts = accs;
    g.current = Math.min(accs.reduce(function (s, a) { return s + a.amount; }, 0), PRICE_MAX);
    return g;
  }
  var COIN_SVG = '<svg class="goal__coin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>';
  var PEN_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  function manWon(n) { return n >= 10000 ? '약 ' + formatNumber(Math.round(n / 10000)) + '만원' : formatNumber(n) + '원'; }
  function manShort(n) { return n >= 10000 && n % 10000 === 0 ? formatNumber(n / 10000) + '만' : formatNumber(n) + '원'; }
  function goalPct(g) { return g.target ? Math.floor(g.current / g.target * 100) : 0; }
  // 목표일까지 한 달에 모아야 할 돈
  function goalPaceText(g) {
    if (!g.due) return '';
    var days = daysFromToday(g.due), left = g.target - g.current;
    if (left <= 0) return [ymdDot(g.due), '달성했어요'];
    if (days < 0) return [ymdDot(g.due), '목표일이 지났어요'];
    var months = Math.max(1, days / 30.44);
    return [ymdDot(g.due), '한 달 ' + manWon(Math.ceil(left / months))];
  }
  // 목표일 표시: 2027.1.1
  function ymdDot(iso) { var d = dateOf(iso); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(); }
  function ymDot(iso) { var d = dateOf(iso); return d.getFullYear() + '.' + (d.getMonth() + 1); }
  // 적금 회차: 가입한 달부터 만기 전 달까지를 전체 회차로, 이번 달까지를 넣은 회차로 본다
  function monthIndex(d) { return d.getFullYear() * 12 + d.getMonth(); }
  function savingRounds(a) {
    if (!a.start || !a.end) return null;
    var total = monthIndex(dateOf(a.end)) - monthIndex(dateOf(a.start));
    if (total <= 0) return null;
    var done = Math.max(0, Math.min(total, monthIndex(todayDate()) - monthIndex(dateOf(a.start)) + 1));
    return { done: done, total: total };
  }
  function accInfo(a) {
    if (!a.saving) return '';
    var parts = [];
    if (a.monthly) parts.push('매달 ' + manShort(a.monthly));
    var r = savingRounds(a); if (r) parts.push(r.done + '/' + r.total + '회');
    if (a.end) parts.push(ymDot(a.end) + ' 만기');
    return parts.join(' · ');
  }
  function renderGoal() {
    var box = $('#portal-goal');
    if (!box) return;
    var g = state.goal;
    var head = '<div class="goal__head"><button type="button" class="goal__title" data-action="goal-edit" data-focus="title" aria-label="목표 이름 바꾸기: ' + escapeHtml(g.title) + '">' + COIN_SVG + '<span>' + escapeHtml(g.title) + '</span>' + PEN_SVG + '</button>' +
      '<button type="button" class="goal__add" data-action="goal-edit" data-focus="amount">＋ ' + (g.target ? '금액 입력' : '목표 정하기') + '</button></div>';
    if (!g.target) {
      box.innerHTML = '<section class="goal" aria-label="모으는 돈">' + head + '<p class="goal__empty">모을 금액 목표를 정하면 지금까지 얼마나 모았는지 한눈에 보여 드려요.</p></section>';
      return;
    }
    var pct = goalPct(g), left = g.target - g.current, r = 46, c = 2 * Math.PI * r;
    var pace = goalPaceText(g);
    var accHtml = '<div class="goal-accs"><div class="goal-accs__head"><span>통장별</span><span>합계 ' + formatNumber(g.current) + '원</span></div>';
    if (g.current > 0) accHtml += '<div class="goal-accs__bar" role="img" aria-label="' + escapeHtml(g.accounts.filter(function (a) { return a.amount; }).map(function (a) { return a.name + ' ' + Math.round(a.amount / g.current * 100) + '%'; }).join(', ')) + '">' +
      g.accounts.map(function (a, i) { return a.amount ? '<span style="width:' + (a.amount / g.current * 100).toFixed(2) + '%;background:' + accColor(a, i) + '"></span>' : ''; }).join('') + '</div>';
    accHtml += '<ul class="goal-accs__list">' + g.accounts.map(function (a, i) {
      var info = accInfo(a);
      return '<li><button type="button" class="goal-acc" data-action="goal-edit" data-focus="acc:' + escapeHtml(a.id) + '" aria-label="' + escapeHtml(a.name) + ' 금액 고치기">' +
        '<span class="goal-acc__dot" style="background:' + accColor(a, i) + '"></span>' +
        '<span class="goal-acc__name"><b>' + escapeHtml(a.name) + '</b>' + (info ? '<small>' + escapeHtml(info) + '</small>' : '') + '</span>' +
        '<span class="goal-acc__amt">' + formatNumber(a.amount) + '원</span>' + PEN_SVG + '</button></li>';
    }).join('') + '</ul></div>';
    box.innerHTML = '<section class="goal" aria-label="모으는 돈">' + head +
      '<div class="goal__body"><span class="goal__ring" role="img" aria-label="' + pct + '% 모았어요"><svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="' + r + '" class="goal__track"/><circle cx="56" cy="56" r="' + r + '" class="goal__arc" stroke-dasharray="' + (c * Math.min(1, pct / 100)).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>' +
      '<span class="goal__pct"><b>' + pct + '%</b><small>' + (left <= 0 ? '달성!' : '모았어요') + '</small></span></span>' +
      '<dl class="goal__rows"><dt>모은 돈</dt><dd class="is-big">' + formatNumber(g.current) + '원</dd>' +
      '<dt>목표</dt><dd>' + formatNumber(g.target) + '원</dd>' +
      '<dt>' + (left > 0 ? '남은 돈' : '넘은 돈') + '</dt><dd>' + formatNumber(Math.abs(left)) + '원</dd>' +
      (pace ? '<dt>목표일</dt><dd class="is-pace">' + escapeHtml(pace[0]) + '<small>' + escapeHtml(pace[1]) + '</small></dd>' : '') + '</dl></div>' +
      accHtml +
      '<button type="button" class="savings-open" data-action="goal-detail">모은 돈 상세 보기　›</button>' +
      (g.updated ? '<p class="goal__updated">' + escapeHtml(shortDate(isoOfDate(new Date(g.updated)))) + ' 업데이트</p>' : '') + '</section>';
  }
  function isoOfDate(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  // 통장별 금액 입력 창: 창이 열린 동안 통장 목록을 초안(goalDraft)으로 들고 있다가 저장할 때 반영한다
  var goalDraft = null, goalBaseline = null, goalOpen = false;
  function accRowHtml(a, i) {
    var id = escapeHtml(a.id), isDefault = ACC_DEFAULTS.some(function (d) { return d.id === a.id; });
    var info = accInfo(a);
    return '<div class="goal-acc-row" data-acc="' + id + '">' +
      '<div class="acc-order"><button type="button" class="acc-order__grip" aria-keyshortcuts="ArrowUp ArrowDown">⠿</button><span class="goal-acc__dot"></span><b class="acc-order__name"></b></div>' +
      '<div class="goal-acc-row__head"><label class="goal-color"><input type="color" data-acc-field="color" value="' + accColor(a, i) + '" aria-label="' + escapeHtml(a.name || '새 통장') + ' 색상">색상</label>' +
      // 이름은 모든 통장에서 고칠 수 있다(예: '기준 적금' → '기준 청년도약계좌'). 기본 통장 세 개만 지울 수 없다
      '<label class="visually-hidden" for="acc-name-' + id + '">통장 이름</label><input type="text" id="acc-name-' + id + '" class="goal-acc-row__name-input" data-acc-field="name" maxlength="' + ACC_NAME_MAX + '" value="' + escapeHtml(a.name) + '" placeholder="통장 이름">' +
      (info ? '<span class="goal-acc-row__info">' + escapeHtml(info) + '</span>' : '') +
      (isDefault ? '' : '<button type="button" class="goal-acc-row__del" data-action="goal-acc-del" aria-label="' + escapeHtml(a.name) + ' 지우기">×</button>') + '</div>' +
      calcWrap('<input type="text" id="acc-amt-' + id + '" data-acc-field="amount" inputmode="numeric" autocomplete="off" data-price-input value="' + (a.amount ? formatNumber(a.amount) : '') + '" placeholder="0" aria-label="' + escapeHtml(a.name) + ' 금액">') +
      (a.saving ? '<details class="goal-acc-row__more"' + (a.monthly || a.start || a.end ? '' : ' open') + '><summary>적금 정보 (매달 넣는 돈 · 가입일 · 만기일)</summary><div class="goal-acc-row__three">' +
        '<div class="field"><label for="acc-mon-' + id + '">매달 넣는 돈</label>' + calcWrap('<input type="text" id="acc-mon-' + id + '" data-acc-field="monthly" inputmode="numeric" autocomplete="off" data-price-input value="' + (a.monthly ? formatNumber(a.monthly) : '') + '" placeholder="예: 400,000">') + '</div>' +
        '<div class="field"><label for="acc-start-' + id + '">가입일</label><input type="date" id="acc-start-' + id + '" data-acc-field="start" value="' + a.start + '"></div>' +
        '<div class="field"><label for="acc-end-' + id + '">만기일</label><input type="date" id="acc-end-' + id + '" data-acc-field="end" value="' + a.end + '"></div></div></details>' : '') +
      '</div>';
  }
  // 최근 여섯 달 중 기록이 없는 달은 빈칸으로 두고, 선도 연결하지 않는다.
  function savingsChart(months, balances, selected) {
    var values = months.map(function (m) { return balances[m]; }).filter(function (v) { return v !== undefined; });
    if (values.length < 2) {
      return '<div class="savings-empty"><b>' + (values.length ? '첫 기록을 저장했어요' : '최근 6개월 기록이 없어요') +
        '</b><p>두 달 이상 금액을 저장하면 추이가 보여요.</p></div>';
    }
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var pad = Math.max(1, (max - min) * 0.15, max * 0.01);
    var lo = Math.max(0, Math.floor(min - pad)), hi = Math.ceil(max + pad);
    var unit = hi - lo >= 100000 ? 10000 : 1;
    var labels = '', paths = '', dots = '', buttons = '', segment = [];
    function endLine() {
      if (segment.length > 1) {
        var line = segment.join(' ');
        paths += '<polygon fill="url(#savings-fill)" points="' + segment[0].split(',')[0] + ',110 ' + line + ' ' +
          segment[segment.length - 1].split(',')[0] + ',110"/><polyline points="' + line + '" fill="none" stroke="#d99912" stroke-width="2.5"/>';
      }
      segment = [];
    }
    [hi, (hi + lo) / 2, lo].forEach(function (value) {
      labels += '<span>' + formatNumber(Math.round(value / unit)) + '</span>';
    });
    months.forEach(function (m, i) {
      var value = balances[m], x = 20 + i * 40, active = m === selected;
      var description = monthLabel(m) + (value === undefined ? ' 기록 없음' : ' ' + formatNumber(value) + '원');
      buttons += '<button type="button" data-action="goal-point" data-month="' + m + '" aria-label="' + description +
        '" aria-pressed="' + active + '"' + (value === undefined ? ' disabled' : '') + '>' + bMonth(m) + '</button>';
      if (value === undefined) { endLine(); return; }
      var y = 10 + 100 * (hi - value) / (hi - lo);
      segment.push(x + ',' + y);
      if (active) paths += '<path d="M' + x + ' ' + y + 'V110" stroke="#b37915" stroke-dasharray="3 3"/>';
      dots += '<i class="savings-dot' + (active ? ' is-active' : '') + '" style="left:' + (x / 2.4) + '%;top:' + y + 'px"></i>';
    });
    endLine();
    return '<div class="savings-unit">단위 ' + (unit === 1 ? '원' : '만원') + '</div><div class="savings-chart"><div class="savings-axis">' + labels +
      '</div><div class="savings-plot"><svg viewBox="0 0 240 120" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="savings-fill" x2="0" y2="1"><stop stop-color="#f5c24b" stop-opacity=".4"/><stop offset="1" stop-color="#f5c24b" stop-opacity=".02"/></linearGradient></defs>' +
      '<path d="M0 10H240 M0 60H240 M0 110H240" stroke="#e9e5de" stroke-dasharray="3 3"/>' + paths + '</svg>' + dots + buttons + '</div></div>';
  }

  function renderSavings(selected) {
    var panel = $('#goal-detail'), balances = state.goal.balances, now = currentMonth();
    var months = [-5, -4, -3, -2, -1, 0].map(function (n) { return shiftMonth(now, n); });
    var saved = months.filter(function (m) { return balances[m] !== undefined; });
    var m = saved.indexOf(selected) >= 0 ? selected : saved[saved.length - 1] || now;
    var prev = shiftMonth(m, -1), value = balances[m], before = balances[prev];
    var valid = value !== undefined && before !== undefined;
    var delta = valid ? value - before : 0;
    var sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
    var amount = valid ? (delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '') + sign + formatNumber(Math.abs(delta)) + '원' : '비교 불가';
    var rate = valid && before ? sign + (Math.abs(delta) / before * 100).toFixed(1) + '%' : '—';
    var note = value === undefined ? '금액 입력 탭에서 이번 달 잔액을 저장해 주세요.' :
      !valid ? bMonth(prev) + ' 기록이 없어 전월과 비교할 수 없어요.' :
      before === 0 ? '전월 잔액이 0원이어서 증감률을 계산할 수 없어요.' : '';
    panel.innerHTML = '<div class="savings-summary" aria-live="polite"><b>' + monthLabel(m) + ' 모은 돈</b><strong>' +
      (value === undefined ? '기록 없음' : formatNumber(value) + '원') + '</strong><div class="savings-changes ' +
      (delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : '') + '"><div>전월 대비 증감액<b>' + amount + '</b></div><div>증감률<b>' + rate +
      '</b></div></div></div><b>최근 6개월 추이</b>' + savingsChart(months, balances, m) +
      '<div class="savings-prev">전월 잔액 · ' + bMonth(prev) + '<b>' + (before === undefined ? '기록 없음' : formatNumber(before) + '원') + '</b></div>' +
      (note ? '<p>' + note + '</p>' : '') + (saved.length >= 2 ? '<p>그래프의 점을 누르면 해당 월의 잔액과 전월 대비 변화를 볼 수 있어요.</p>' : '') +
      '<p>매월 마지막으로 저장한 통장 합계 기준이에요.</p>';
  }

  function switchGoalTab(detail) {
    $('#goal-form .goal-form').hidden = detail;
    $('#goal-detail').hidden = !detail;
    $('#goal-modal-title').textContent = detail ? state.goal.title : '통장별 금액 업데이트';
    $('#goal-edit-tab').setAttribute('aria-pressed', String(!detail));
    $('#goal-detail-tab').setAttribute('aria-pressed', String(detail));
    if (detail) renderSavings();
    $('#goal-modal .modal__box').scrollTop = 0;
  }

  function goalFormHtml() {
    var g = state.goal, first = !g.target;
    return '<form id="goal-form" novalidate><div class="modal__head"><h3 class="modal__title" id="goal-modal-title">' + (first ? '모을 돈 목표 정하기' : '통장별 금액 업데이트') + '</h3>' +
      '<button type="button" class="modal__close" data-action="goal-close" aria-label="닫기">×</button></div>' +
      (first ? '' : '<div class="savings-tabs"><button type="button" id="goal-edit-tab" data-action="goal-tab" aria-pressed="true">금액 입력</button>' +
        '<button type="button" id="goal-detail-tab" data-action="goal-tab" aria-pressed="false">모은 돈 상세</button></div><div id="goal-detail" hidden></div>') +
      '<div class="goal-form">' +
      '<div class="field"><label for="goal-title-input">목표 이름</label><input type="text" id="goal-title-input" maxlength="' + GOAL_TITLE_MAX + '" value="' + escapeHtml(g.title) + '" autocomplete="off"></div>' +
      '<div class="goal-order-head"><b>통장 목록</b><button type="button" id="goal-order-toggle" data-action="goal-order" aria-expanded="false" aria-controls="goal-acc-rows">통장 순서 변경</button></div>' +
      '<p class="goal-order-help">왼쪽 손잡이를 끌어 순서를 바꾼 뒤 저장해 주세요.</p><span class="visually-hidden" id="goal-order-status" role="status"></span>' +
      '<div class="goal-acc-rows" id="goal-acc-rows">' + goalDraft.map(accRowHtml).join('') + '</div>' +
      '<div class="goal-form__tools"><button type="button" class="goal-tool goal-tool--month" data-action="goal-month" id="goal-month-btn"></button>' +
      '<button type="button" class="goal-tool goal-tool--add" data-action="goal-acc-add">＋ 통장 추가</button></div>' +
      '<p class="goal-form__preview" id="goal-preview" aria-live="polite"></p>' +
      '<div class="goal-form__two"><div class="field"><label for="goal-target">목표 금액</label>' + calcWrap('<input type="text" id="goal-target" inputmode="numeric" autocomplete="off" data-price-input value="' + (g.target ? formatNumber(g.target) : '') + '" placeholder="예: 20,000,000">') + '</div>' +
      '<div class="field"><label for="goal-due">목표일 (선택)</label><input type="date" id="goal-due" value="' + g.due + '"></div></div>' +
      '<div class="modal__actions"><button type="button" class="btn" data-action="goal-close">취소</button><button type="submit" class="btn btn--primary goal-form__save">저장</button></div></div></form>';
  }
  // 입력 칸의 값을 초안에 옮긴다. 잘못된 금액이 있으면 그 칸을 돌려준다
  function readGoalDraft() {
    var bad = null;
    Array.prototype.forEach.call(document.querySelectorAll('#goal-acc-rows [data-acc]'), function (row) {
      var a = null; goalDraft.forEach(function (x) { if (x.id === row.dataset.acc) a = x; });
      if (!a) return;
      Array.prototype.forEach.call(row.querySelectorAll('[data-acc-field]'), function (el) {
        var f = el.dataset.accField;
        if (f === 'name') { var def = null; ACC_DEFAULTS.forEach(function (d) { if (d.id === a.id) def = d; }); a.name = el.value.trim().slice(0, ACC_NAME_MAX) || (def ? def.name : '통장'); }
        else if (f === 'color') a.color = accountHex(el.value);
        else if (f === 'amount' || f === 'monthly') { var p = parsePrice(el.value); if (!p.ok) { bad = bad || el; return; } a[f] = p.value || 0; }
        else a[f] = isIsoDate(el.value) ? el.value : '';
      });
    });
    return bad;
  }
  function draftTotal() { return goalDraft.reduce(function (s, a) { return s + a.amount; }, 0); }
  function updateGoalPreview() {
    var p = $('#goal-preview'), btn = $('#goal-month-btn');
    if (!p) return;
    var bad = readGoalDraft();
    var monthSum = goalDraft.reduce(function (s, a) { return s + (a.saving ? a.monthly : 0); }, 0);
    if (btn) { btn.hidden = !monthSum; btn.textContent = '이번 달 적금 넣기 (+' + manShort(monthSum) + ')'; }
    if (bad) { p.textContent = '금액은 숫자로 적어 주세요.'; return; }
    var tgt = parsePrice($('#goal-target').value), total = draftTotal(), g = state.goal;
    var tail = tgt.ok && tgt.value ? ' (' + Math.floor(total / tgt.value * 100) + '%)' : '';
    p.innerHTML = '합계 ' + (total !== g.current ? formatNumber(g.current) + '원 → ' : '') + '<b>' + formatNumber(total) + '원</b>' + tail;
  }
  // 부르는 쪽에서 먼저 readGoalDraft()로 입력값을 초안에 옮긴 뒤 초안을 고치고 이 함수로 다시 그린다
  function rerenderAccRows(focusId) {
    $('#goal-acc-rows').innerHTML = goalDraft.map(accRowHtml).join('');
    updateGoalPreview();
    var f = focusId && document.getElementById(focusId); if (f) f.focus();
  }
  function openGoal(focus) {
    var m = $('#goal-modal');
    if (!m) return;
    goalDraft = JSON.parse(JSON.stringify(state.goal.accounts));
    m.querySelector('.modal__box').innerHTML = goalFormHtml();
    m.hidden = false; goalOpen = true;
    document.body.classList.add('has-modal');
    try { window.history.pushState({ view: 'portal', sheet: true }, ''); } catch (e) { /* ignore */ }
    updateGoalPreview();
    goalBaseline = { title: state.goal.title, target: state.goal.target, due: state.goal.due, accounts: JSON.parse(JSON.stringify(goalDraft)) };
    var f;
    if (focus === 'detail') { switchGoalTab(true); f = $('#goal-detail-tab'); }
    else if (focus === 'title') f = $('#goal-title-input');
    else if (focus && focus.indexOf('acc:') === 0) f = document.getElementById('acc-amt-' + focus.slice(4));
    else f = state.goal.target ? $('#goal-acc-rows input[data-acc-field="amount"]') : $('#goal-target');
    if (f) { f.focus({ preventScroll: false }); if (focus === 'title') f.select(); }
  }
  function closeGoal(fromHistory) {
    var m = $('#goal-modal');
    if (!m || m.hidden) { goalOpen = false; return; }
    m.hidden = true; goalOpen = false; goalDraft = null; goalBaseline = null;
    document.body.classList.remove('has-modal');
    if (!fromHistory) dropSheetHistory();
    var back = document.querySelector($('#goal-detail') && !$('#goal-detail').hidden ? '#portal-goal .savings-open' : '#portal-goal .goal__add'); if (back) back.focus({ preventScroll: true });
  }
  function goalMonthAdd() {
    readGoalDraft();
    var added = 0;
    goalDraft.forEach(function (a) { if (a.saving && a.monthly) { a.amount = Math.min(a.amount + a.monthly, PRICE_MAX); added += a.monthly; } });
    rerenderAccRows();
    if (added) showToast('이번 달 적금 ' + formatWon(added) + '을 더했어요. 저장을 눌러야 반영돼요.');
  }
  // 금액 입력 칸은 그대로 옮겨 작성 중인 값과 적금 정보의 펼침 상태를 유지한다.
  function showAccountOrder(open) {
    var form = $('#goal-form'), toggle = $('#goal-order-toggle');
    form.classList.toggle('is-ordering', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '순서 변경 완료' : '통장 순서 변경';
    if (!open) return;
    readGoalDraft();
    goalDraft.forEach(function (a, i) {
      var row = $('#goal-acc-rows').children[i], name = a.name || '새 통장';
      row.querySelector('.acc-order__name').textContent = name;
      row.querySelector('.goal-acc__dot').style.background = accColor(a, i);
      row.querySelector('.acc-order__grip').setAttribute('aria-label', name + ' 순서 변경, 위아래 방향키로 이동');
    });
  }
  function moveAccount(row, to, grip) {
    var box = row.parentNode, from = Array.prototype.indexOf.call(box.children, row);
    if (to < 0 || to >= goalDraft.length || to === from) return;
    goalDraft.splice(to, 0, goalDraft.splice(from, 1)[0]);
    box.insertBefore(row, box.children[to + (to > from ? 1 : 0)] || null);
    if (grip) grip.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
    $('#goal-order-status').textContent = (goalDraft[to].name || '새 통장') + ' ' + (to + 1) + '번째';
  }
  function startAccountDrag(e) {
    var grip = e.target.closest('.acc-order__grip');
    if (!grip || !e.isPrimary || e.button !== 0) return;
    var row = grip.closest('[data-acc]'), box = row.parentNode, modal = grip.closest('.modal__box');
    var start = e.clientY, scroll = modal.scrollTop, to = Array.prototype.indexOf.call(box.children, row);
    grip.setPointerCapture(e.pointerId);
    row.classList.add('is-dragging');
    grip.onpointermove = function (ev) {
      if (ev.pointerId !== e.pointerId) return;
      var bounds = modal.getBoundingClientRect();
      if (ev.clientY < bounds.top + 40) modal.scrollTop -= 12;
      if (ev.clientY > bounds.bottom - 40) modal.scrollTop += 12;
      row.style.transform = 'translateY(' + (ev.clientY - start + modal.scrollTop - scroll) + 'px)';
      to = 0;
      Array.prototype.forEach.call(box.children, function (other) {
        other.classList.remove('drop-before', 'drop-after');
        if (other === row) return;
        var rect = other.getBoundingClientRect();
        if (ev.clientY > rect.top + rect.height / 2) to++;
      });
      var from = Array.prototype.indexOf.call(box.children, row);
      if (to !== from) box.children[to].classList.add(to < from ? 'drop-before' : 'drop-after');
    };
    grip.onpointerup = grip.onlostpointercapture = grip.onpointercancel = function (ev) {
      if (ev.pointerId !== e.pointerId) return;
      grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = grip.onpointercancel = null;
      row.classList.remove('is-dragging');
      row.style.transform = '';
      Array.prototype.forEach.call(box.children, function (item) { item.classList.remove('drop-before', 'drop-after'); });
      if (ev.type === 'pointerup' && goalOpen && box.isConnected) moveAccount(row, to);
    };
  }
  function goalAccAdd() {
    readGoalDraft();
    if (goalDraft.length >= ACC_MAX) { showToast('통장은 ' + ACC_MAX + '개까지 둘 수 있어요.'); return; }
    var id = 'a' + uid().replace(/[^a-z0-9]/gi, '').slice(0, 10);
    goalDraft.push({ id: id, name: '', amount: 0, saving: false, monthly: 0, start: '', end: '' });
    rerenderAccRows('acc-name-' + id);
  }
  function goalAccDel(id) {
    readGoalDraft();
    goalDraft = goalDraft.filter(function (a) { return a.id !== id || ACC_DEFAULTS.some(function (d) { return d.id === id; }); });
    rerenderAccRows();
  }
  function mergeGoalAccounts(base, draft, latest) {
    var baseById = new Map(base.map(function (a) { return [a.id, a]; }));
    var draftById = new Map(draft.map(function (a) { return [a.id, a]; }));
    var latestById = new Map(latest.map(function (a) { return [a.id, a]; }));
    var keptDraftOrder = draft.filter(function (a) { return baseById.has(a.id); }).map(function (a) { return a.id; }).join(',');
    var keptBaseOrder = base.filter(function (a) { return draftById.has(a.id); }).map(function (a) { return a.id; }).join(',');
    var reordered = keptDraftOrder !== keptBaseOrder;
    var order = reordered ? draft.map(function (a) { return a.id; }) : latest.map(function (a) { return a.id; });
    (reordered ? latest : draft).forEach(function (a) { if (order.indexOf(a.id) === -1) order.push(a.id); });
    return order.map(function (id) {
      var original = baseById.get(id), edited = draftById.get(id), remote = latestById.get(id);
      if (!original) return edited || remote;
      if (!edited || !remote) return null;
      var merged = Object.assign({}, remote);
      Object.keys(edited).forEach(function (key) {
        if (edited[key] !== original[key]) merged[key] = edited[key];
      });
      return merged;
    }).filter(Boolean);
  }
  function saveGoal() {
    if ($('#goal-form').classList.contains('is-ordering')) showAccountOrder(false);
    var bad = readGoalDraft();
    if (bad) { showToast('금액은 숫자로 적어 주세요.'); bad.focus(); return; }
    var tgt = parsePrice($('#goal-target').value);
    if (!tgt.ok || !tgt.value) { showToast('목표 금액을 적어 주세요.'); $('#goal-target').focus(); return; }
    var bad2 = null;
    goalDraft.forEach(function (a) { if (a.start && a.end && a.end <= a.start) bad2 = bad2 || a; });
    if (bad2) { showToast('‘' + bad2.name + '’ 만기일은 가입일보다 뒤여야 해요.'); var e = document.getElementById('acc-end-' + bad2.id); if (e) e.focus(); return; }
    var due = $('#goal-due').value;
    if (!isIsoDate(due)) due = '';
    var title = $('#goal-title-input').value.trim().slice(0, GOAL_TITLE_MAX) || GOAL_TITLE;
    var draft = goalDraft, baseline = goalBaseline;
    if (pendingRemote) applyRemote(pendingRemote, true);
    var g = state.goal, before = g.current, firstTime = !g.target;
    if (title !== baseline.title) g.title = title;
    if (tgt.value !== baseline.target) g.target = tgt.value;
    if (due !== baseline.due) g.due = due;
    g.updated = Date.now();
    g.accounts = mergeGoalAccounts(baseline.accounts, draft, g.accounts);
    g.current = Math.min(g.accounts.reduce(function (total, account) { return total + account.amount; }, 0), PRICE_MAX);
    g.balances[currentMonth()] = g.current;
    closeGoal();
    commit();
    var diff = g.current - before;
    act('goal', '‘' + title + '’ ' + (diff ? (diff > 0 ? '+' : '−') + formatWon(Math.abs(diff)) + ' → ' : '') + formatWon(g.current) + ' / ' + formatWon(g.target));
    showToast(firstTime ? '목표를 정했어요. 지금 ' + goalPct(g) + '%' : diff > 0 ? '+' + formatWon(diff) + ' 모았어요. 지금 ' + goalPct(g) + '%' : '저장했어요. 지금 ' + goalPct(g) + '%');
  }

  /* ---------- 캘린더 (가족 공유 일정) ---------- */
  // 공휴일 이름: 한국천문연구원 특일 정보(공공데이터포털) 기준 표. 날짜 목록은 위 KR_HOLIDAYS와 같고, 해마다 발표가 나오면 둘 다 더한다
  var KR_HOLIDAY_NAMES = {
    '2025-01-01': '신정', '2025-01-27': '임시공휴일', '2025-01-28': '설날 연휴', '2025-01-29': '설날', '2025-01-30': '설날 연휴', '2025-03-01': '삼일절', '2025-03-03': '대체공휴일', '2025-05-05': '어린이날·부처님오신날', '2025-05-06': '대체공휴일', '2025-06-03': '대통령선거일', '2025-06-06': '현충일',
    '2025-08-15': '광복절', '2025-10-03': '개천절', '2025-10-05': '추석 연휴', '2025-10-06': '추석', '2025-10-07': '추석 연휴', '2025-10-08': '대체공휴일', '2025-10-09': '한글날', '2025-12-25': '성탄절',
    '2026-01-01': '신정', '2026-02-16': '설날 연휴', '2026-02-17': '설날', '2026-02-18': '설날 연휴', '2026-03-01': '삼일절', '2026-03-02': '대체공휴일', '2026-05-05': '어린이날', '2026-05-24': '부처님오신날', '2026-05-25': '대체공휴일', '2026-06-03': '지방선거일', '2026-06-06': '현충일',
    '2026-08-15': '광복절', '2026-08-17': '대체공휴일', '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴', '2026-10-03': '개천절', '2026-10-05': '대체공휴일', '2026-10-09': '한글날', '2026-12-25': '성탄절',
    '2027-01-01': '신정', '2027-02-06': '설날 연휴', '2027-02-07': '설날', '2027-02-08': '설날 연휴', '2027-02-09': '대체공휴일', '2027-03-01': '삼일절', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날', '2027-06-06': '현충일', '2027-08-15': '광복절', '2027-08-16': '대체공휴일',
    '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴', '2027-10-03': '개천절', '2027-10-04': '대체공휴일', '2027-10-09': '한글날', '2027-10-11': '대체공휴일', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일'
  };
  function holidayName(iso) { return KR_HOLIDAYS[iso] ? (KR_HOLIDAY_NAMES[iso] || '공휴일') : ''; }

  // 음력 ↔ 양력: 한국천문연구원 데이터를 담은 korean-lunar-calendar(MIT, usingsky)의 2000~2050년 표만 옮겨 와 직접 계산한다
  // 한 해 값: 0~11비트 1~12월 큰달(30일) 여부, 12~15 윤달 월, 16 윤달 큰달, 17~25 그해 날수. 기준점: 2025년 음력 1월 1일 = 양력 2025-01-29
  var LUNAR_DATA = [3267628182, 2197835413, 2193886538, 2194017701, 3271567189, 2193884524, 2197977787, 2193883741, 3267627309, 2197839019, 2193885845, 2193886026, 3271637834, 2194017109, 2197853533, 2193884346, 3267758683, 2197837143, 2193884459, 2193885845, 3271576469, 2193884842, 2194016981, 2197825205, 3267626166, 2197842542, 2194016855, 2193884455, 3271448230, 2194017683, 2193884586, 2197830506, 3267758445, 2197861551, 2193884334, 2193885773, 3271650573, 2193886501, 2193886546, 2197839316, 3267758954, 2194016621, 2197824859, 2193884315, 3271588439, 2193885771, 2193885989, 2197904165, 3267626708, 2194016986, 2197895350];
  var LUNAR_MIN = 2000, LUNAR_MAX = 2049;
  function lunarLeapMonth(y) { return LUNAR_DATA[y - 2000] >> 12 & 15; }
  function lunarYearDays(y) { return LUNAR_DATA[y - 2000] >> 17 & 511; }
  function lunarMonthDays(y, m, leap) { var d = LUNAR_DATA[y - 2000]; return (leap && (d >> 12 & 15) === m ? (d >> 16 & 1) : (d >> (12 - m) & 1)) ? 30 : 29; }
  var LUNAR_EPOCH = Date.UTC(2025, 0, 29);
  function lunarToSolar(y, m, d, leap) {
    if (!(y >= LUNAR_MIN && y <= LUNAR_MAX) || !(m >= 1 && m <= 12) || !(d >= 1)) return '';
    var L = lunarLeapMonth(y); leap = !!leap && L === m;
    if (d > lunarMonthDays(y, m, leap)) return '';
    var off = 0, i;
    if (y >= 2025) for (i = 2025; i < y; i++) off += lunarYearDays(i); else for (i = y; i < 2025; i++) off -= lunarYearDays(i);
    for (i = 1; i < m; i++) off += lunarMonthDays(y, i, false);
    if (L && L < m) off += lunarMonthDays(y, L, true);
    if (leap) off += lunarMonthDays(y, m, false);
    var t = new Date(LUNAR_EPOCH + (off + d - 1) * 86400000);
    return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
  }
  function solarToLunar(iso) {
    var off = Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - LUNAR_EPOCH) / 86400000), y = 2025;
    if (off >= 0) { while (y <= LUNAR_MAX && off >= lunarYearDays(y)) { off -= lunarYearDays(y); y++; } }
    else { while (off < 0 && y > LUNAR_MIN) { y--; off += lunarYearDays(y); } }
    if (y < LUNAR_MIN || y > LUNAR_MAX || off < 0) return null;
    var L = lunarLeapMonth(y);
    for (var m = 1; m <= 12; m++) {
      var md = lunarMonthDays(y, m, false); if (off < md) return { y: y, m: m, d: off + 1, leap: false }; off -= md;
      if (L === m) { md = lunarMonthDays(y, m, true); if (off < md) return { y: y, m: m, d: off + 1, leap: true }; off -= md; }
    }
    return null;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  // 음력 날짜가 그해에 없으면(윤달이 없는 해 · 작은달의 30일) 가까운 날로
  function lunarOccur(ly, L) { return lunarToSolar(ly, L.m, L.d, L.leap) || (L.leap ? lunarToSolar(ly, L.m, L.d, false) : '') || (L.d === 30 ? lunarToSolar(ly, L.m, 29, L.leap) || lunarToSolar(ly, L.m, 29, false) : ''); }
  function lunarText(L) { return '음력 ' + (L.leap ? '윤' : '') + L.m + '월 ' + L.d + '일'; }

  var CAL_COLORS = ['#6FA8E8', '#EE8FB0', '#5CC79A', '#F5C24B'];
  var CAL_REP = { w: '매주', m: '매달', y: '매년' };
  var CAL_TITLE_MAX = 40, CAL_MEMO_MAX = 100, CAL_PLACE_MAX = 40;
  function calWhoList() { return [TAG_NAMES[0], TAG_NAMES[1], '이도', '함께']; }
  function calWhoIdx(w) { var i = calWhoList().indexOf(w); return i === -1 ? calWhoList().length - 1 : i; }
  function calDefaultWho() { var me = myName(); return calWhoList().indexOf(me) !== -1 ? me : '함께'; }
  function calMonth() { return /^\d{4}-\d{2}$/.test(ui.calMonth || '') ? ui.calMonth : todayStamp().slice(0, 7); }
  function calSel() { var s = ui.calSel || '', ym = calMonth(); if (/^\d{4}-\d{2}-\d{2}$/.test(s) && s.slice(0, 7) === ym) return s; return ym === todayStamp().slice(0, 7) ? todayStamp() : ym + '-01'; }
  function calMonthDays(ym) { return new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate(); }
  // 이 달에 일정이 놓이는 날짜 → 일정 목록 (반복 · 음력 매년 포함)
  function calOccurrences(ym) {
    var y = +ym.slice(0, 4), m0 = +ym.slice(5, 7) - 1, n = calMonthDays(ym), first = ym + '-01', last = ym + '-' + pad2(n), map = {};
    var add = function (iso, ev) { if (!iso || iso < first || iso > last || iso < ev.date) return; (map[iso] = map[iso] || []).push(ev); };
    (state.events || []).forEach(function (ev) {
      if (!ev.rep) { add(ev.date, ev); return; }
      if (ev.date > last) return;
      if (ev.rep === 'w') {
        var s = dateOf(ev.date), gap = Math.round((dateOf(first) - s) / 86400000), k = gap <= 0 ? 0 : Math.ceil(gap / 7);
        for (var d = new Date(s.getFullYear(), s.getMonth(), s.getDate() + k * 7); isoOf(d) <= last; d.setDate(d.getDate() + 7)) add(isoOf(d), ev);
        return;
      }
      if (ev.rep === 'm') { add(ym + '-' + pad2(Math.min(+ev.date.slice(8, 10), n)), ev); return; }
      if (ev.lunar) { [y - 1, y].forEach(function (ly) { add(lunarOccur(ly, ev.lunar), ev); }); return; }
      if (+ev.date.slice(5, 7) - 1 === m0) add(ym + '-' + pad2(Math.min(+ev.date.slice(8, 10), n)), ev);
    });
    Object.keys(map).forEach(function (k) { map[k].sort(function (a, b) { return (a.start || '') < (b.start || '') ? -1 : (a.start || '') > (b.start || '') ? 1 : a.title < b.title ? -1 : 1; }); });
    return map;
  }
  function calDotsHtml(list) {
    if (!list || !list.length) return '';
    var seen = {}, html = '';
    list.forEach(function (ev) { var i = calWhoIdx(ev.who); if (seen[i]) return; seen[i] = true; html += '<i style="background:' + CAL_COLORS[i] + '"></i>'; });
    return html + (list.length > 3 ? '<b>+</b>' : '');
  }
  var CAL_ICON_REP = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>';
  var CAL_ICON_PIN = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  var CAL_ICON_MOON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z"/></svg>';
  // 첫 장소는 기존 place 필드를 사용해 이전 일정과 호환한다.
  function calPlaces(ev) {
    return [ev && ev.place || ''].concat(ev && ev.morePlaces || []);
  }
  function calRouteHtml(ev) {
    if (!ev.morePlaces || !ev.morePlaces.length) return '';
    return '<span class="cal-route" role="list" aria-label="방문 순서">' + calPlaces(ev).map(function (place, i) {
      return '<span class="cal-stop" role="listitem"><span class="cal-stop__num">' + (i + 1) +
        '</span><span>' + escapeHtml(place) + '</span></span>';
    }).join('') + '</span>';
  }
  function calPlaceRows(places) {
    return places.map(function (place, i) {
      var num = i + 1, multi = places.length > 1;
      return '<div class="cal-stop">' +
        (multi ? '<span class="cal-stop__num">' + num + '</span>' : '') +
        '<input type="text" name="place" id="cal-place' + (i || '') + '" aria-label="' + num + '번째 장소" maxlength="' + CAL_PLACE_MAX +
        '" value="' + escapeHtml(place) + '" placeholder="' + (i ? '다음 방문지' : '예: 마포 소아과') + '" autocomplete="off">' +
        (i ? '<button type="button" data-action="cal-place-up" aria-label="' + num + '번째 장소 위로 이동">↑</button>' : '') +
        (multi ? '<button type="button" data-action="cal-place-del" aria-label="' + num + '번째 장소 삭제">×</button>' : '') + '</div>';
    }).join('');
  }
  function calChangePlace(button) {
    calReadForm();
    var places = ui.calDraft.places, box = $('#cal-places');
    var i = Array.prototype.indexOf.call(box.children, button.closest('.cal-stop'));
    if (button.dataset.action === 'cal-place-add') {
      i = places.length;
      places.push('');
    } else if (button.dataset.action === 'cal-place-del') {
      places.splice(i, 1);
      i = Math.min(i, places.length - 1);
    } else if (i > 0) {
      places.splice(i - 1, 0, places.splice(i, 1)[0]);
      i--;
    }
    box.innerHTML = calPlaceRows(places);
    box.children[i].querySelector('input').focus();
  }
  function renderCalendar() {
    var root = $('#cal-root'); if (!root || ui.view !== 'calendar') return;
    var ym = calMonth(), y = +ym.slice(0, 4), mo = +ym.slice(5, 7), n = calMonthDays(ym), lead = new Date(y, mo - 1, 1).getDay();
    var today = todayStamp(), sel = calSel(), occ = calOccurrences(ym);
    var html = '<div class="cal-nav"><button type="button" class="cal-nav__btn" data-action="cal-month" data-d="-1" aria-label="이전 달">' + svgIcon('back', 20) + '</button>' +
      '<h2 class="cal-nav__t" aria-live="polite"><button type="button" data-action="cal-jump" aria-haspopup="dialog" aria-controls="cal-jump" aria-label="' + monthLabel(ym) + ' 연월 선택">' + monthLabel(ym) + '</button></h2>' +
      '<button type="button" class="cal-nav__btn" data-action="cal-month" data-d="1" aria-label="다음 달">' + svgIcon('next', 20) + '</button>' +
      '<button type="button" class="cal-nav__today" data-action="cal-today"' + (ym === today.slice(0, 7) && sel === today ? ' disabled' : '') + '>오늘</button></div>';
    html += '<section class="cal-grid" aria-label="' + mo + '월 달력"><div class="cal-dow" aria-hidden="true">' + WEEKDAYS.map(function (d, i) { return '<span' + (i === 0 ? ' class="is-red"' : i === 6 ? ' class="is-sat"' : '') + '>' + d + '</span>'; }).join('') + '</div><div class="cal-days">';
    for (var b = 0; b < lead; b++) html += '<span class="cal-c is-empty" aria-hidden="true"></span>';
    for (var d = 1; d <= n; d++) {
      var iso = ym + '-' + pad2(d), dow = (lead + d - 1) % 7, hol = holidayName(iso), list = occ[iso] || [];
      var cls = 'cal-c' + (dow === 0 || hol ? ' is-red' : dow === 6 ? ' is-sat' : '') + (iso === today ? ' is-today' : '') + (iso === sel ? ' is-sel' : '');
      var label = mo + '월 ' + d + '일 ' + WEEKDAYS[dow] + '요일' + (iso === today ? ', 오늘' : '') + (hol ? ', ' + hol : '') + (list.length ? ', 일정 ' + list.length + '개' : '');
      html += '<button type="button" class="' + cls + '" data-action="cal-pick" data-date="' + iso + '" data-focus-key="cal:' + iso + '" aria-label="' + label + '" aria-pressed="' + (iso === sel) + '"' + (iso === today ? ' aria-current="date"' : '') + '><span class="cal-c__n">' + d + '</span><span class="cal-c__dots">' + calDotsHtml(list) + '</span></button>';
    }
    html += '</div></section>';
    var selHol = holidayName(sel), selD = dateOf(sel), lun = solarToLunar(sel);
    html += '<div class="cal-day"><div class="cal-day__t"><b>' + (selD.getMonth() + 1) + '월 ' + selD.getDate() + '일 (' + WEEKDAYS[selD.getDay()] + ')' + (sel === today ? ' · 오늘' : '') + '</b>' +
      (selHol ? '<span class="cal-hol">' + selHol + '</span>' : '') + (lun ? '<small>' + lunarText(lun) + '</small>' : '') + '</div>' +
      '<div class="cal-legend" aria-hidden="true">' + calWhoList().map(function (w, i) { return '<span><i style="background:' + CAL_COLORS[i] + '"></i>' + escapeHtml(w) + '</span>'; }).join('') + '</div></div>';
    var items = occ[sel] || [];
    html += items.length ? '<ul class="cal-list">' + items.map(function (ev) {
      var i = calWhoIdx(ev.who), sub = [];
      var route = calRouteHtml(ev);
      if (ev.place && !route) sub.push(CAL_ICON_PIN + escapeHtml(ev.place));
      if (ev.start && ev.end) sub.push(ev.start + ' ~ ' + ev.end);
      if (ev.rep) sub.push(CAL_ICON_REP + CAL_REP[ev.rep]);
      if (ev.lunar) sub.push(CAL_ICON_MOON + lunarText(ev.lunar));
      if (ev.memo) sub.push(escapeHtml(ev.memo));
      if (ev.by && ev.by !== ev.who) sub.push(escapeHtml(ev.by) + ' 작성');
      return '<li><button type="button" class="cal-ev" data-action="cal-edit" data-id="' + escapeHtml(ev.id) + '" data-focus-key="cal-ev:' + escapeHtml(ev.id) + '">' +
        '<span class="cal-ev__bar" style="background:' + CAL_COLORS[i] + '"></span><span class="cal-ev__t">' + (ev.start || '종일') + '</span>' +
        '<span class="cal-ev__main"><b>' + escapeHtml(ev.title) + '</b>' + route + (sub.length ? '<small>' + sub.join('<span aria-hidden="true"> · </span>') + '</small>' : '') + '</span>' +
        '<span class="cal-who cal-who--' + i + '">' + escapeHtml(ev.who || '함께') + '</span></button></li>';
    }).join('') + '</ul>' : '<div class="cal-empty">일정이 없어요. 아래 <b>＋ 일정</b>으로 추가하세요.</div>';
    root.innerHTML = html;
  }

  /* 일정 추가 · 고치기 창 */
  var calOpenState = false;
  function calFind(id) { var list = state.events || []; for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function calOpen(id) {
    var ev = id ? calFind(id) : null; if (id && !ev) return;
    var date = ev ? ev.date : calSel(), L = ev && ev.lunar ? ev.lunar : solarToLunar(date);
    ui.calForm = ev ? ev.id : 'new';
    ui.calDraft = { title: ev ? ev.title : '', date: date, lunarOn: !!(ev && ev.lunar), ly: L ? (ev && ev.lunar ? +date.slice(0, 4) : L.y) : +date.slice(0, 4), lm: L ? L.m : 1, ld: L ? L.d : 1, leap: !!(L && L.leap), start: ev ? ev.start : '', end: ev ? ev.end : '', rep: ev ? ev.rep : '', who: ev ? (ev.who || '함께') : calDefaultWho(), memo: ev ? ev.memo : '', places: calPlaces(ev) };
    if (ev && ev.lunar) { var l2 = solarToLunar(ev.date); if (l2) ui.calDraft.ly = l2.y; }
    var m = $('#cal-modal'); if (!m) return;
    calRenderForm();
    m.hidden = false; calOpenState = true; document.body.classList.add('has-modal');
    try { window.history.pushState({ view: 'calendar', sheet: true }, ''); } catch (e) { /* ignore */ }
    var t = $('#cal-title'); if (t) t.focus();
  }
  function calClose(fromHistory) {
    var m = $('#cal-modal'); var was = ui.calForm;
    if (!m || m.hidden) { calOpenState = false; return; }
    m.hidden = true; calOpenState = false; ui.calForm = null; ui.calDraft = null;
    document.body.classList.remove('has-modal');
    if (!fromHistory) dropSheetHistory();
    var back = was && was !== 'new' ? document.querySelector('[data-focus-key="cal-ev:' + was + '"]') : $('#cal-fab'); if (back) back.focus({ preventScroll: true });
  }
  function calSeg(name, opts, cur) {
    return '<div class="done-tabs cal-seg" role="group">' + opts.map(function (o) { var on = cur === o[0]; return '<button type="button" class="done-tab' + (on ? ' is-active' : '') + '" data-action="cal-set" data-k="' + name + '" data-v="' + o[0] + '" aria-pressed="' + on + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function calConvText(d) {
    var s = lunarToSolar(d.ly, d.lm, d.ld, d.leap);
    if (d.leap && lunarLeapMonth(d.ly) !== d.lm) return { ok: false, text: d.ly + '년에는 윤' + d.lm + '월이 없어요.' + (lunarLeapMonth(d.ly) ? ' (그해 윤달: ' + lunarLeapMonth(d.ly) + '월)' : '') };
    if (!s) return { ok: false, text: d.ly + '년 음력 ' + d.lm + '월은 ' + lunarMonthDays(d.ly, d.lm, d.leap) + '일까지 있어요.' };
    var sd = dateOf(s), txt = '양력 ' + sd.getFullYear() + '년 ' + (sd.getMonth() + 1) + '월 ' + sd.getDate() + '일 (' + WEEKDAYS[sd.getDay()] + ')';
    if (d.rep === 'y') { var nx = lunarOccur(d.ly + 1, { m: d.lm, d: d.ld, leap: d.leap }); if (nx) { var nd = dateOf(nx); txt += ' · 다음 해 ' + (nd.getMonth() + 1) + '월 ' + nd.getDate() + '일 (' + WEEKDAYS[nd.getDay()] + ')'; } }
    return { ok: true, text: txt, date: s };
  }
  function calRenderForm() {
    var m = $('#cal-modal'), d = ui.calDraft; if (!m || !d) return;
    var ev = ui.calForm !== 'new' ? calFind(ui.calForm) : null, yNow = new Date().getFullYear();
    var years = []; for (var yy = Math.max(LUNAR_MIN, Math.min(d.ly, yNow - 1)); yy <= Math.min(LUNAR_MAX, Math.max(d.ly, yNow + 3)); yy++) years.push(yy);
    var opt = function (v, label, cur) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + label + '</option>'; };
    var conv = d.lunarOn ? calConvText(d) : null;
    var whoBtns = calWhoList().map(function (w, i) { var on = d.who === w; return '<button type="button" class="cal-whob cal-whob--' + i + (on ? ' is-on' : '') + '" data-action="cal-set" data-k="who" data-v="' + escapeHtml(w) + '" aria-pressed="' + on + '"><i style="background:' + CAL_COLORS[i] + '"></i>' + escapeHtml(w) + '</button>'; }).join('');
    var stamp = function (t) { var x = new Date(t); return (x.getMonth() + 1) + '/' + x.getDate() + ' ' + pad2(x.getHours()) + ':' + pad2(x.getMinutes()); };
    m.querySelector('.modal__box').innerHTML = '<form id="cal-form" novalidate><div class="modal__head"><h3 class="modal__title" id="cal-modal-title">' + (ev ? '일정 고치기' : '일정 추가') + '</h3><button type="button" class="modal__close" data-action="cal-close" aria-label="닫기">×</button></div>' +
      '<div class="cal-form">' +
      '<label class="cal-f"><span>제목</span><input type="text" id="cal-title" name="title" maxlength="' + CAL_TITLE_MAX + '" value="' + escapeHtml(d.title) + '" placeholder="예: 소아과 검진" autocomplete="off" enterkeyhint="next"></label>' +
      '<div class="cal-f"><span>장소</span><div id="cal-places">' + calPlaceRows(d.places) + '</div>' +
      '<button type="button" class="cal-place-add" data-action="cal-place-add">＋ 장소 추가</button></div>' +
      '<div class="cal-f"><span>날짜</span>' + calSeg('cal', [['sol', '양력'], ['lun', '음력']], d.lunarOn ? 'lun' : 'sol') +
        (d.lunarOn
          ? '<div class="cal-lunar"><label class="visually-hidden" for="cal-ly">음력 연도</label><select id="cal-ly" name="ly">' + years.map(function (v) { return opt(v, v + '년', d.ly); }).join('') + '</select>' +
            '<label class="visually-hidden" for="cal-lm">음력 월</label><select id="cal-lm" name="lm">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (v) { return opt(v, v + '월', d.lm); }).join('') + '</select>' +
            '<label class="visually-hidden" for="cal-ld">음력 일</label><select id="cal-ld" name="ld">' + Array.apply(null, { length: 30 }).map(function (_, i) { return opt(i + 1, (i + 1) + '일', d.ld); }).join('') + '</select>' +
            '<label class="cal-leap"><input type="checkbox" name="leap"' + (d.leap ? ' checked' : '') + '>윤달</label></div>' +
            '<p class="cal-conv' + (conv.ok ? '' : ' is-bad') + '" id="cal-conv" aria-live="polite">' + CAL_ICON_MOON + escapeHtml(conv.text) + '</p>'
          : '<label class="visually-hidden" for="cal-date">날짜</label><input type="date" id="cal-date" name="date" value="' + d.date + '">') + '</div>' +
      '<div class="cal-f"><span>시간 <small>비워 두면 종일</small></span><div class="cal-time"><label class="visually-hidden" for="cal-start">시작 시간</label><input type="time" id="cal-start" name="start" value="' + d.start + '"><span aria-hidden="true">~</span><label class="visually-hidden" for="cal-end">끝 시간</label><input type="time" id="cal-end" name="end" value="' + d.end + '">' +
        '<button type="button" class="btn btn--small" data-action="cal-allday"' + (d.start || d.end ? '' : ' disabled') + '>시간 지우기</button></div></div>' +
      '<div class="cal-f"><span>반복</span>' + calSeg('rep', d.lunarOn ? [['', '안 함'], ['y', '매년']] : [['', '안 함'], ['w', '매주'], ['m', '매달'], ['y', '매년']], d.rep) + '</div>' +
      '<div class="cal-f"><span>누구 일정</span><div class="cal-whos">' + whoBtns + '</div></div>' +
      '<label class="cal-f"><span>메모</span><input type="text" name="memo" maxlength="' + CAL_MEMO_MAX + '" value="' + escapeHtml(d.memo) + '" placeholder="준비물 · 전할 말 등" autocomplete="off" enterkeyhint="done"></label>' +
      (ev ? '<p class="cal-by">' + escapeHtml(ev.by || '알 수 없음') + ' 작성' + (ev.at ? ' · ' + stamp(ev.at) : '') + (ev.eby ? ' · ' + escapeHtml(ev.eby) + ' 고침' + (ev.eat ? ' ' + stamp(ev.eat) : '') : '') + '</p>' : '<p class="cal-by">' + escapeHtml(myName()) + ' 작성으로 저장돼요</p>') +
      '<div class="modal__actions">' + (ev ? '<button type="button" class="btn bt-tool--danger" data-action="cal-del">' + (ev.rep ? '반복 일정 삭제' : '삭제') + '</button>' : '') +
      '<button type="submit" class="btn btn--primary modal__done">저장</button></div></div></form>';
  }
  function calReadForm() {
    var f = $('#cal-form'), d = ui.calDraft; if (!f || !d) return;
    var el = f.elements;
    d.places = Array.prototype.map.call(f.querySelectorAll('#cal-places input'), function (input) { return input.value; });
    d.title = el.title.value; d.memo = el.memo.value; d.start = el.start.value; d.end = el.end.value;
    if (el.date) d.date = el.date.value;
    if (el.ly) { d.ly = +el.ly.value; d.lm = +el.lm.value; d.ld = +el.ld.value; d.leap = el.leap.checked; }
  }
  function calRefresh(focusSel) { calReadForm(); calRenderForm(); var f = focusSel && document.querySelector(focusSel); if (f) f.focus(); }
  function calSet(k, v) {
    var d = ui.calDraft; if (!d) return;
    calReadForm();
    if (k === 'cal') {
      var lun = v === 'lun';
      if (lun && !d.lunarOn) { var L = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? solarToLunar(d.date) : null; if (L) { d.ly = L.y; d.lm = L.m; d.ld = L.d; d.leap = L.leap; } if (d.rep && d.rep !== 'y') d.rep = 'y'; }
      if (!lun && d.lunarOn) { var c = calConvText(d); if (c.ok) d.date = c.date; }
      d.lunarOn = lun;
    } else if (k === 'rep') d.rep = v;
    else if (k === 'who') d.who = v;
    calRenderForm();
    var b = document.querySelector('#cal-form [data-action="cal-set"][data-k="' + k + '"][data-v="' + v + '"]'); if (b) b.focus();
  }
  function calSave() {
    calReadForm();
    var d = ui.calDraft; if (!d) return;
    var title = String(d.title || '').trim().slice(0, CAL_TITLE_MAX);
    if (!title) { showToast('제목을 적어 주세요.'); var t = $('#cal-title'); if (t) t.focus(); return; }
    var date = d.date, lunar = null;
    if (d.lunarOn) { var c = calConvText(d); if (!c.ok) { showToast(c.text); return; } date = c.date; lunar = { y: d.ly, m: d.lm, d: d.ld, leap: !!d.leap }; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { showToast('날짜를 골라 주세요.'); return; }
    var start = /^\d{2}:\d{2}$/.test(d.start) ? d.start : '', end = start && /^\d{2}:\d{2}$/.test(d.end) ? d.end : '';
    if (!start && d.end) { showToast('끝 시간만 있으면 안 돼요. 시작 시간을 적어 주세요.'); return; }
    if (end && end < start) { showToast('끝 시간이 시작보다 빨라요.'); return; }
    var rep = lunar ? (d.rep === 'y' ? 'y' : '') : (['w', 'm', 'y'].indexOf(d.rep) !== -1 ? d.rep : '');
    var places = d.places.map(function (v) { return v.trim().slice(0, CAL_PLACE_MAX); }).filter(Boolean);
    var fields = { title: title, date: date, start: start, end: end, rep: rep, who: calWhoList().indexOf(d.who) !== -1 ? d.who : '함께', memo: String(d.memo || '').trim().slice(0, CAL_MEMO_MAX), place: places[0] || '', morePlaces: places.slice(1) };
    var ev = ui.calForm !== 'new' ? calFind(ui.calForm) : null;
    if (ev) { Object.keys(fields).forEach(function (k) { ev[k] = fields[k]; }); if (lunar) ev.lunar = lunar; else delete ev.lunar; ev.eby = myName(); ev.eat = Date.now(); }
    else { ev = fields; ev.id = uid(); ev.by = myName(); ev.at = Date.now(); ev.eby = ''; ev.eat = 0; if (lunar) ev.lunar = lunar; state.events = (state.events || []).concat([ev]); }
    var isNew = ui.calForm === 'new';
    ui.calMonth = date.slice(0, 7); ui.calSel = date;
    calClose();
    commit(); act('calendar', '일정 ' + (isNew ? '추가' : '수정') + ': ' + title);
    showToast(isNew ? '일정을 추가했어요.' : '일정을 고쳤어요.');
    var back = document.querySelector('[data-focus-key="cal-ev:' + ev.id + '"]'); if (back) back.focus({ preventScroll: true });
  }
  function calDelete() {
    var ev = ui.calForm && ui.calForm !== 'new' ? calFind(ui.calForm) : null; if (!ev) return;
    var before = (state.events || []).slice();
    state.events = before.filter(function (x) { return x.id !== ev.id; });
    calClose(); commit(); act('calendar', '일정 삭제: ' + ev.title);
    showToast('‘' + ev.title + '’ 일정을 삭제했어요.', function () { state.events = before; commit(); showToast('삭제를 취소했어요.'); });
  }
  function normalizeEvents(raw) {
    var out = [], seen = {}, str = function (v, n) { return typeof v === 'string' ? v.trim().slice(0, n) : ''; }, tm = function (v) { return typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : ''; };
    (Array.isArray(raw) ? raw : []).forEach(function (e) {
      if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !e.id || seen[e.id] || /[.#$\[\]\/]/.test(e.id)) return;
      if (typeof e.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return;
      var title = str(e.title, CAL_TITLE_MAX); if (!title) return;
      seen[e.id] = true;
      var ev = { id: e.id, title: title, date: e.date, start: tm(e.start), end: '', rep: ['w', 'm', 'y'].indexOf(e.rep) !== -1 ? e.rep : '', who: str(e.who, 12), memo: str(e.memo, CAL_MEMO_MAX), place: str(e.place, CAL_PLACE_MAX), by: str(e.by, 12), at: typeof e.at === 'number' ? e.at : 0, eby: str(e.eby, 12), eat: typeof e.eat === 'number' ? e.eat : 0 };
      ev.morePlaces = listOf(e.morePlaces).map(function (v) { return str(v, CAL_PLACE_MAX); }).filter(Boolean);
      if (!ev.place && ev.morePlaces.length) ev.place = ev.morePlaces.shift();
      if (ev.start) ev.end = tm(e.end);
      var L = e.lunar;
      if (L && typeof L === 'object' && +L.m >= 1 && +L.m <= 12 && +L.d >= 1 && +L.d <= 30) ev.lunar = { y: +L.y || +e.date.slice(0, 4), m: +L.m, d: +L.d, leap: L.leap === true };
      if (ev.lunar && ev.rep !== 'y') ev.rep = '';
      out.push(ev);
    });
    return out;
  }

  /* ---------- 가계부 ---------- */
  var LEDGER_WHO_DEFAULTS = TAG_NAMES.slice(0, 2).concat(['이도']);
  function ledgerWho() { return state.ledgerWho && state.ledgerWho.length ? state.ledgerWho : LEDGER_WHO_DEFAULTS; }
  // 달력 빨간 날(공휴일·대체공휴일)
  var KR_HOLIDAYS = {
    '2025-01-01': 1, '2025-01-27': 1, '2025-01-28': 1, '2025-01-29': 1, '2025-01-30': 1, '2025-03-01': 1, '2025-03-03': 1, '2025-05-05': 1, '2025-05-06': 1, '2025-06-03': 1, '2025-06-06': 1,
    '2025-08-15': 1, '2025-10-03': 1, '2025-10-05': 1, '2025-10-06': 1, '2025-10-07': 1, '2025-10-08': 1, '2025-10-09': 1, '2025-12-25': 1,
    '2026-01-01': 1, '2026-02-16': 1, '2026-02-17': 1, '2026-02-18': 1, '2026-03-01': 1, '2026-03-02': 1, '2026-05-05': 1, '2026-05-24': 1, '2026-05-25': 1, '2026-06-03': 1, '2026-06-06': 1,
    '2026-08-15': 1, '2026-08-17': 1, '2026-09-24': 1, '2026-09-25': 1, '2026-09-26': 1, '2026-10-03': 1, '2026-10-05': 1, '2026-10-09': 1, '2026-12-25': 1,
    '2027-01-01': 1, '2027-02-06': 1, '2027-02-07': 1, '2027-02-08': 1, '2027-02-09': 1, '2027-03-01': 1, '2027-05-05': 1, '2027-05-13': 1, '2027-06-06': 1, '2027-08-15': 1, '2027-08-16': 1,
    '2027-09-14': 1, '2027-09-15': 1, '2027-09-16': 1, '2027-10-03': 1, '2027-10-04': 1, '2027-10-09': 1, '2027-10-11': 1, '2027-12-25': 1, '2027-12-27': 1
  };
  function currentMonth() { return todayStamp().slice(0, 7); }
  function ledgerMonth() { return /^\d{4}-\d{2}$/.test(ui.ledgerMonth) ? ui.ledgerMonth : currentMonth(); }
  function shiftMonth(m, by) {
    var d = new Date(parseInt(m.slice(0, 4), 10), parseInt(m.slice(5, 7), 10) - 1 + by, 1);
    return d.getFullYear() + '-' + (d.getMonth() < 9 ? '0' : '') + (d.getMonth() + 1);
  }
  function monthLabel(m) { return m.slice(0, 4) + '년 ' + parseInt(m.slice(5, 7), 10) + '월'; }
  function findEntry(id) { for (var i = 0; i < state.ledger.length; i++) if (state.ledger[i].id === id) return state.ledger[i]; return null; }
  function signedWon(e) { return (e.type === 'in' ? '+' : '−') + formatNumber(e.amount); }
  function sortEntries(list) {
    return list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.t || 0) - (a.t || 0); });
  }
  function entriesOfMonth(m) { return sortEntries(state.ledger.filter(function (e) { return e.date.slice(0, 7) === m; })); }

  /* ---------- 가계부 분류 · 결제수단 · 자주 쓰는 내역 ---------- */
  // 분류를 한 번도 고치지 않았으면 기본(위플과 같은) 분류를 쓴다. 고칠 때 처음으로 가족 데이터에 저장한다.
  function ledgerCats() { return state.ledgerCats && state.ledgerCats.length ? state.ledgerCats : LC_DEFAULT_LIST; }
  function ownCats() {
    if (!state.ledgerCats || !state.ledgerCats.length) state.ledgerCats = LC_DEFAULT_LIST.map(function (c) { return { id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, excl: c.excl, budget: 0 }; });
    return state.ledgerCats;
  }
  function catsOf(type) { return ledgerCats().filter(function (c) { return c.type === type; }); }
  function catOf(name, type) { var l = ledgerCats(); for (var i = 0; i < l.length; i++) if (l[i].name === name && l[i].type === type) return l[i]; return null; }
  function catColor(e) { var c = catOf(e.cat, e.type); return c ? c.color : '#D9DEDB'; }
  // 저축·잔액조정·카드대금처럼 '지출 합계에서 빼기'인 분류의 기록
  function isMove(e) { if (e.type !== 'out') return false; var c = catOf(e.cat, 'out'); return !!(c && c.excl); }
  function ledgerPays() { return state.ledgerPays && state.ledgerPays.length ? state.ledgerPays : LP_DEFAULTS; }
  // 수입은 신용카드로 받을 일이 없어 결제 칩에서 뺀다(체크카드·현금·계좌는 그대로)
  function isCreditCard(p) { return /카드$/.test(p) && !/체크/.test(p); }
  function paysFor(type) { var all = ledgerPays().slice(); return type === 'in' ? all.filter(function (p) { return !isCreditCard(p); }) : all; }
  function ledgerPayChipsHtml(pays, pay) { return ledgerChips('pay', pays, pay) + '<button type="button" class="choice-add" data-action="lp-add" aria-label="결제수단 추가">＋</button>'; }
  function lcIcon(c, size) {
    var color = c ? c.color : '#D9DEDB', path = LC_ICONS[c && c.icon] || LC_ICONS.tag;
    return '<span class="lc-ic" style="background:' + color + (size ? ';width:' + size + 'px;height:' + size + 'px' : '') + '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + path + '"/></svg></span>';
  }
  function entryIcon(e) { return lcIcon(catOf(e.cat, e.type) || { color: '#D9DEDB', icon: 'tag' }); }
  function shortWon(n) { return n >= 1000000 ? formatNumber(Math.round(n / 10000)) + '만' : formatNumber(n); }
  function ledgerRowHtml(e) {
    var meta = [e.cat, e.who, e.pay, e.rec ? '반복' : ''].filter(Boolean).join(' · ');
    return '<li><button type="button" class="ledger-row" data-action="ledger-edit" data-id="' + escapeHtml(e.id) + '" data-focus-key="ledger:' + escapeHtml(e.id) + '">' + entryIcon(e) +
      '<span class="ledger-row__body"><span class="ledger-row__text">' + escapeHtml(e.text || e.cat) + '</span>' + (meta ? '<span class="ledger-row__meta">' + escapeHtml(meta) + '</span>' : '') + '</span>' +
      '<span class="ledger-row__amt' + (e.type === 'in' ? ' is-in' : isMove(e) ? ' is-move' : '') + '">' + signedWon(e) + '</span></button></li>';
  }
  function ledgerListHtml(list) {
    var html = '', day = '', dailyTotals = Object.create(null);
    list.forEach(function (entry) {
      if (entry.type === 'out' && !isMove(entry)) dailyTotals[entry.date] = (dailyTotals[entry.date] || 0) + entry.amount;
    });
    list.forEach(function (e) {
      if (e.date !== day) {
        if (day) html += '</ul>';
        day = e.date;
        var dayOut = dailyTotals[day] || 0;
        html += '<p class="ledger-day">' + escapeHtml(shortDate(day)) + (dayOut ? '<span>−' + formatNumber(dayOut) + '원</span>' : '') + '</p><ul class="ledger-list">';
      }
      html += ledgerRowHtml(e);
    });
    return html + (day ? '</ul>' : '');
  }
  function ledgerCalHtml(m, list) {
    var y = parseInt(m.slice(0, 4), 10), mo = parseInt(m.slice(5, 7), 10);
    var start = new Date(y, mo - 1, 1).getDay(), days = new Date(y, mo, 0).getDate(), today = todayStamp();
    var out = {}, inn = {};
    list.forEach(function (e) { if (e.type === 'in') inn[e.date] = (inn[e.date] || 0) + e.amount; else if (!isMove(e)) out[e.date] = (out[e.date] || 0) + e.amount; });
    var sel = ledgerDay(m);
    var html = '<div class="lg-cal" role="group" aria-label="' + monthLabel(m) + ' 달력">' + WEEKDAYS.map(function (w, i) { return '<span class="lg-cal__h' + (i === 0 ? ' is-sun' : i === 6 ? ' is-sat' : '') + '">' + w + '</span>'; }).join('');
    for (var b = 0; b < start; b++) html += '<span class="lg-cal__blank"></span>';
    for (var d = 1; d <= days; d++) {
      var iso = m + '-' + (d < 10 ? '0' : '') + d, dow = (start + d - 1) % 7;
      var cls = 'lg-cal__c' + (dow === 0 || KR_HOLIDAYS[iso] ? ' is-red' : dow === 6 ? ' is-sat' : '') + (iso === today ? ' is-today' : '') + (iso === sel ? ' is-sel' : '') + (iso > today ? ' is-future' : '');
      var label = (mo + '월 ' + d + '일') + (out[iso] ? ' 지출 ' + formatNumber(out[iso]) + '원' : '') + (inn[iso] ? ' 수입 ' + formatNumber(inn[iso]) + '원' : '');
      html += '<button type="button" class="' + cls + '" data-action="ledger-day" data-date="' + iso + '" aria-label="' + label + '" aria-pressed="' + (iso === sel) + '"><b>' + d + '</b>' +
        (out[iso] ? '<small class="is-out">−' + shortWon(out[iso]) + '</small>' : '') + (inn[iso] ? '<small class="is-in">+' + shortWon(inn[iso]) + '</small>' : '') + '</button>';
    }
    return html + '</div>';
  }
  function ledgerDay(m) {
    if (ui.ledgerDay && ui.ledgerDay.slice(0, 7) === m) return ui.ledgerDay;
    return todayStamp().slice(0, 7) === m ? todayStamp() : '';
  }
  function renderLedger() {
    var root = $('#ledger-root');
    if (!root) return;
    var m = ledgerMonth(), mo = parseInt(m.slice(5, 7), 10);
    var list = entriesOfMonth(m);
    var out = 0, inn = 0, moved = 0, byCat = {};
    list.forEach(function (e) {
      if (e.type === 'in') inn += e.amount;
      else if (isMove(e)) moved += e.amount;
      else { out += e.amount; byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; }
    });
    var tab = ['list', 'plan', 'report', 'memo'].indexOf(ui.ledgerTab) !== -1 ? ui.ledgerTab : 'cal';
    var html = '<div class="ledger-month">' +
      '<button type="button" class="icon-btn" data-action="ledger-month" data-by="-1" aria-label="이전 달">' + svgIcon('back', 18) + '</button>' +
      '<h2 class="ledger-month__label" aria-live="polite">' + monthLabel(m) + '</h2>' +
      '<button type="button" class="icon-btn" data-action="ledger-month" data-by="1" aria-label="다음 달">' + svgIcon('next', 18) + '</button>' +
      (m !== currentMonth() ? '<button type="button" class="btn btn--small ledger-month__today" data-action="ledger-month" data-by="0">이번 달</button>' : '') +
      '<button type="button" class="icon-btn lg-find" data-action="ledger-find" aria-label="가계부 검색">' + svgIcon('search', 20) + '</button></div>';
    html += '<div class="lg-tabs" role="tablist">' + [['cal', '달력'], ['list', '내역'], ['plan', '반복·할부'], ['report', '리포트'], ['memo', '메모']].map(function (t) {
      return '<button type="button" role="tab" class="lg-tab' + (tab === t[0] ? ' is-active' : '') + '" data-action="ledger-tab" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + '</button>';
    }).join('') + '</div>';

    var sumStart = html.length;
    html += '<section class="ledger-sum" aria-labelledby="ledger-sum-title">' +
      '<h3 class="ledger-sum__label" id="ledger-sum-title">' + mo + '월 지출</h3>' +
      '<p class="ledger-sum__num">' + formatNumber(out) + '원</p>';
    var bv = monthBudget(m);
    if (ui.budgetEdit) {
      html += '<form class="ledger-budget-form" data-action="ledger-budget"><label for="ledger-budget-input">' + mo + '월 예산</label>' +
        calcWrap('<input type="text" id="ledger-budget-input" inputmode="numeric" autocomplete="off" data-price-input value="' + (bv ? formatNumber(bv) : '') + '" placeholder="예: 2,000,000">') +
        '<button type="submit" class="btn btn--primary btn--small">저장</button>' +
        (bv ? '<button type="button" class="btn btn--small" data-action="ledger-budget-clear">예산 없애기</button>' : '') +
        '<button type="button" class="btn btn--small" data-action="ledger-budget-cancel">취소</button>' +
        '<p class="bscope__hint">적은 금액이 ' + mo + '월 예산이에요. 다른 달에 적어 둔 예산은 바뀌지 않고, 아직 안 적은 달은 앞달 예산을 이어서 써요.</p></form>';
    } else if (bv) {
      var pct = Math.round(out / bv * 100), left = bv - out;
      var daysLeft = m === currentMonth() ? new Date(parseInt(m.slice(0, 4), 10), mo, 0).getDate() - new Date().getDate() + 1 : 0;
      html += '<div class="ledger-bar" role="progressbar" aria-label="예산 사용" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, pct) + '"><span style="width:' + Math.min(100, pct) + '%"' + (left < 0 ? ' class="is-over"' : '') + '></span></div>' +
        '<p class="ledger-sum__budget">예산 ' + formatNumber(bv) + '원 중 ' + pct + '% · ' + (left >= 0 ? '남은 예산 <strong>' + formatNumber(left) + '원</strong>' : '<strong>' + formatNumber(-left) + '원</strong> 넘었어요') +
        (left > 0 && daysLeft > 0 ? ' · 남은 ' + daysLeft + '일 하루 <strong>' + formatNumber(Math.floor(left / daysLeft)) + '원</strong>' : '') +
        ' <button type="button" class="link-btn" data-action="ledger-budget-edit">예산 수정</button></p>';
    } else {
      html += '<p class="ledger-sum__budget"><button type="button" class="link-btn" data-action="ledger-budget-edit">' + mo + '월 예산 정하기</button></p>';
    }
    var net = inn - out;
    html += '<div class="ledger-sum__row"><div><span>수입</span><strong>' + formatNumber(inn) + '원</strong></div>' +
      '<div><span>수입 − 지출</span><strong>' + (net > 0 ? '+' : net < 0 ? '−' : '') + formatNumber(Math.abs(net)) + '원</strong></div></div>' +
      (moved ? '<p class="ledger-sum__budget">저축·카드대금 등 ' + formatNumber(moved) + '원은 지출에서 뺐어요</p>' : '') + '</section>';

    if (tab === 'report') { html = html.slice(0, sumStart) + ledgerReportHtml(m); }
    else if (tab === 'memo') { html = html.slice(0, sumStart) + ledgerMemoHtml(); }
    else if (tab === 'plan') { html += ledgerPlanHtml(m); }
    else if (tab === 'cal') {
      html += ledgerCalHtml(m, list);
      var sel = ledgerDay(m);
      if (sel) {
        var dl = list.filter(function (e) { return e.date === sel; });
        var dOut = 0; dl.forEach(function (e) { if (e.type === 'out' && !isMove(e)) dOut += e.amount; });
        html += '<section class="ledger-card lg-dayc" aria-label="' + shortDate(sel) + ' 내역"><h3 class="ledger-card__title lg-dayc__t"><span>' + shortDate(sel) + (sel === todayStamp() ? ' · 오늘' : '') + '</span>' + (dOut ? '<span>−' + formatNumber(dOut) + '원</span>' : '') + '</h3>' +
          (dl.length ? '<ul class="ledger-list">' + dl.map(ledgerRowHtml).join('') + '</ul>' : '<p class="ledger-empty">이날은 기록이 없어요.</p>') +
          '<button type="button" class="link-btn lg-dayc__add" data-action="ledger-new" data-date="' + sel + '">＋ 이날 기록</button></section>';
      }
    } else {
      var q = String(ui.ledgerQuery || '').trim();
      html += '<div class="lg-tools"><label class="visually-hidden" for="ledger-search">내역 검색</label><input type="search" id="ledger-search" class="lg-search" placeholder="검색: 내용·분류·카드·금액 (전체 기간)" value="' + escapeHtml(q) + '" autocomplete="off" data-focus-key="ledger-search" enterkeyhint="search">' +
        '<button type="button" class="btn btn--small" data-action="lc-open">분류·결제·누가 편집</button><button type="button" class="btn btn--small" data-action="ledger-import">CSV·SQLite 가져오기</button></div>' +
        '<div id="lg-results">' + ledgerResultsHtml(m) + '</div>';
    }
    root.innerHTML = html;
    renderLedgerSheet();
  }
  // 내역 탭의 검색 결과·분류별 지출·목록(검색 칸은 다시 그리지 않아 한글 입력이 끊기지 않는다)
  function ledgerResultsHtml(m) {
    var mo = parseInt(m.slice(5, 7), 10), list = entriesOfMonth(m), out = 0, byCat = Object.create(null), html = '';
    var expenses = list.filter(function (e) { return e.type === 'out' && !isMove(e); });
    expenses.forEach(function (e) { out += e.amount; byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; });
    var selected = ui.ledgerCatDetail && ui.ledgerCatDetail.month === m ? ui.ledgerCatDetail.cat : null;
    var q = String(ui.ledgerQuery || '').trim();
      if (q) {
        var ql = q.toLowerCase(), qn = q.replace(/[,원\s]/g, '');
        var found = sortEntries(state.ledger.filter(function (e) {
          return (e.text + ' ' + e.cat + ' ' + e.pay + ' ' + e.who).toLowerCase().indexOf(ql) !== -1 || (/^\d+$/.test(qn) && String(e.amount).indexOf(qn) !== -1);
        }));
        var fOut = 0; found.forEach(function (e) { if (e.type === 'out' && !isMove(e)) fOut += e.amount; });
        html += '<section class="ledger-card"><h3 class="ledger-card__title">‘' + escapeHtml(q) + '’ 검색 <span class="notes__count">' + found.length + '건' + (fOut ? ' · 지출 ' + formatNumber(fOut) + '원' : '') + '</span></h3>' +
          (found.length ? ledgerListHtml(found.slice(0, 300)) + (found.length > 300 ? '<p class="ledger-empty">앞의 300건만 보여요. 검색어를 더 자세히 적어 보세요.</p>' : '') : '<p class="ledger-empty">찾는 기록이 없어요.</p>') + '</section>';
      } else {
        // 분류별 지출: 분류마다 '쓴 돈 / 그달 예산'과 연필(그 줄에서 바로 예산 고치기). 쓴 비율 60%↑ 주황, 90%↑ 빨강, 그 아래 초록
        var bud = Object.create(null); catsOf('out').forEach(function (c) { if (!c.excl) { var bv = catBudget(c, m); if (bv > 0) bud[c.name] = bv; } });
        var shown = Object.keys(byCat);
        Object.keys(bud).forEach(function (n) { if (shown.indexOf(n) === -1) shown.push(n); }); // 예산만 있고 아직 안 쓴 분류도 보이게
        if (shown.length) {
          var cats = shown.sort(function (a, b) { return (byCat[b] || 0) - (byCat[a] || 0) || (bud[b] || 0) - (bud[a] || 0); });
          var colorOf = function (c) { var x = catOf(c, 'out'); return x ? x.color : '#D9DEDB'; };
          html += '<section class="ledger-card" aria-labelledby="ledger-cat-title"><h3 class="ledger-card__title" id="ledger-cat-title">분류별 지출</h3>' +
            (out > 0 ? '<div class="ledger-stack" role="group" aria-label="분류별 지출 막대">' +
            cats.filter(function (c) { return byCat[c]; }).map(function (c) {
              return '<button type="button" data-action="ledger-cat-detail" data-cat="' + escapeHtml(c) +
                '" aria-controls="ledger-list-title" aria-pressed="' + (selected === c) + '" aria-label="' +
                escapeHtml(c + ' 지출 ' + formatNumber(byCat[c]) + '원, ' + Math.round(byCat[c] / out * 100) + '% · 상세 내역') +
                '" style="flex-grow:' + byCat[c] / out + ';background:' + colorOf(c) + '"></button>';
            }).join('') + '</div>' : '') +
            '<ul class="ledger-legend ledger-legend--budget">' + cats.map(function (c) {
              var cat = catOf(c, 'out'), used = byCat[c] || 0, bv = bud[c] || 0, nm = escapeHtml(c);
              var dot = '<span class="ledger-legend__dot" style="background:' + colorOf(c) + '"></span>';
              if (cat && ui.cbEdit === cat.id) {
                return '<li class="is-editing">' + dot + '<span class="ledger-legend__name">' + nm + '</span><form class="cb-form cb-inline" data-cb-form="' + escapeHtml(cat.id) + '">' +
                  '<label class="visually-hidden" for="cb-in">' + nm + ' ' + mo + '월 예산</label>' + calcWrap('<input type="text" id="cb-in" name="amount" inputmode="numeric" data-price-input value="' + (bv ? formatNumber(bv) : '') + '" placeholder="예산 없음" autocomplete="off">') +
                  '<button type="submit" class="btn btn--primary btn--small">저장</button><button type="button" class="btn btn--small" data-action="cb-cancel">취소</button></form></li>';
              }
              var r = bv ? used / bv : 0, tone = !bv ? '' : r >= 0.9 ? ' is-red' : r >= 0.6 ? ' is-orange' : ' is-green';
              var label = c + ' ' + formatNumber(used) + '원' + (bv ? ', ' + mo + '월 예산 ' + formatNumber(bv) + '원 중 ' + Math.round(r * 100) + '%' : '');
              return '<li><button type="button" class="ledger-legend__detail" data-action="ledger-cat-detail" data-cat="' + nm +
                '" aria-controls="ledger-list-title" aria-pressed="' + (selected === c) + '">' + dot + '<span class="ledger-legend__name">' + nm + '</span>' +
                '<strong class="ledger-legend__amt' + tone + '" aria-label="' + escapeHtml(label) + '">' + formatNumber(used) + (bv ? '<span class="ledger-legend__bud"> / ' + formatNumber(bv) + '</span>' : '') + '</strong></button>' +
                (cat ? '<button type="button" class="ledger-legend__pen" data-action="cb-edit" data-id="' + escapeHtml(cat.id) + '" aria-label="' + nm + ' ' + mo + '월 예산 ' + (bv ? '고치기' : '정하기') + '">' + svgIcon('pen', 15) + '</button>' : '<span class="ledger-legend__pen" aria-hidden="true"></span>') + '</li>';
            }).join('') + '</ul></section>';
        }
        if (selected !== null) {
          var detail = expenses.filter(function (e) { return e.cat === selected; });
          html += '<section class="ledger-card" aria-labelledby="ledger-list-title"><div class="ledger-detail-head">' +
            '<h3 class="ledger-card__title" id="ledger-list-title" tabindex="-1">' + escapeHtml(selected) + ' 지출 내역 <span class="notes__count">' +
            mo + '월 · ' + detail.length + '건 · ' + formatNumber(byCat[selected] || 0) + '원</span></h3>' +
            '<button type="button" class="btn btn--small" data-action="ledger-cat-reset">전체 내역</button></div>' +
            (detail.length ? ledgerListHtml(detail) : '<p class="ledger-empty">이 분류의 지출 내역이 없어요.</p>') + '</section>';
        } else {
          html += '<section class="ledger-card" aria-labelledby="ledger-list-title"><h3 class="ledger-card__title" id="ledger-list-title">내역 <span class="notes__count">' + (list.length ? list.length + '건' : '') + '</span></h3>' +
            (list.length ? ledgerListHtml(list) : '<p class="ledger-empty">' + (state.ledger.length ? mo + '월에는 기록이 없어요.' : '아직 기록이 없어요. 아래 ‘기록’을 누르거나 ‘CSV·SQLite 가져오기’로 예전 기록을 넣어 보세요.') + '</p>') + '</section>';
        }
      }
    return html;
  }

  /* ---------- 가계부 메모 (받은 돈 대비 쓴 돈 정산 카드) ---------- */
  var LM_TITLE_MAX = 30, LM_TEXT_MAX = 40, LM_ITEM_MAX = 200, LM_MAX = 50;
  function lmStr(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function lmAmt(v) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= PRICE_MAX ? Math.round(v) : null; }
  function normalizeLedgerMemos(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (m) {
      if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || seen[m.id] || out.length >= LM_MAX) return;
      var title = lmStr(m.title, LM_TITLE_MAX); if (!title) return;
      seen[m.id] = true;
      var items = [];
      (Array.isArray(m.items) ? m.items : []).forEach(function (x) {
        if (!x || typeof x !== 'object' || items.length >= LM_ITEM_MAX) return;
        var a = lmAmt(x.a), t = lmStr(x.t, LM_TEXT_MAX);
        if (a === null || !t) return;
        items.push({ a: a, t: t });
      });
      out.push({ id: m.id, title: title, budget: lmAmt(m.budget) || 0, items: items, by: lmStr(m.by, 12), at: lmAmt(m.at) || 0 });
    });
    return out;
  }
  function lmFind(id) { for (var i = 0; i < state.ledgerMemos.length; i++) if (state.ledgerMemos[i].id === id) return state.ledgerMemos[i]; return null; }
  function lmSum(m) { var s = 0; m.items.forEach(function (x) { s += x.a; }); return s; }
  function lmItemForm(m, i) {
    var x = i === 'new' ? { a: '', t: '' } : m.items[i];
    return '<li class="lm-edit"><form class="lm-iform" data-lm-item="' + escapeHtml(m.id) + '|' + i + '">' +
      '<div class="lm-iform__row"><label class="visually-hidden" for="lm-ia">금액</label>' + calcWrap('<input type="text" id="lm-ia" name="a" inputmode="numeric" autocomplete="off" data-price-input value="' + (x.a === '' ? '' : formatNumber(x.a)) + '" placeholder="금액">') +
      '<label class="visually-hidden" for="lm-it">내용</label><input type="text" id="lm-it" name="t" maxlength="' + LM_TEXT_MAX + '" autocomplete="off" value="' + escapeHtml(x.t) + '" placeholder="내용 (예: 가습기)"></div>' +
      '<div class="lm-iform__btns"><button type="submit" class="btn btn--primary btn--small">' + (i === 'new' ? '추가' : '저장') + '</button>' +
      (i === 'new' ? '' : '<button type="button" class="btn btn--small btn--danger" data-action="lm-item-del" data-id="' + escapeHtml(m.id) + '" data-i="' + i + '">삭제</button>') +
      '<button type="button" class="btn btn--small" data-action="lm-cancel">취소</button></div></form></li>';
  }
  function lmMemoForm(m) {
    var isNew = !m;
    return '<form class="lm-form" data-lm-memo="' + (isNew ? 'new' : escapeHtml(m.id)) + '">' +
      '<div class="field"><label for="lm-title">제목</label><input type="text" id="lm-title" name="title" maxlength="' + LM_TITLE_MAX + '" autocomplete="off" value="' + escapeHtml(m ? m.title : '') + '" placeholder="예: 어머님·아버님 지원금"></div>' +
      '<div class="field"><label for="lm-budget">받은 돈 <small class="mut">(없으면 비워 두세요 · 합계만 보여요)</small></label>' + calcWrap('<input type="text" id="lm-budget" name="budget" inputmode="numeric" autocomplete="off" data-price-input value="' + (m && m.budget ? formatNumber(m.budget) : '') + '" placeholder="예: 4,500,000">') + '</div>' +
      '<div class="lm-iform__btns"><button type="submit" class="btn btn--primary btn--small">' + (isNew ? '만들기' : '저장') + '</button>' +
      (isNew ? '' : '<button type="button" class="btn btn--small btn--danger" data-action="lm-del" data-id="' + escapeHtml(m.id) + '">메모 삭제</button>') +
      '<button type="button" class="btn btn--small" data-action="lm-cancel">취소</button></div></form>';
  }
  function lmMan(n) { return n >= 10000 && n % 10000 === 0 ? formatNumber(n / 10000) + '만' : formatNumber(n) + '원'; }
  // 2열 요약 타일: 제목 · 쓴 돈 · 받은 돈 중/합계 · 막대 · 남음/넘음. 누르면 그 줄 아래에 전체 카드가 펼쳐진다
  function lmTileHtml(m) {
    var sum = lmSum(m), n = m.items.length, on = ui.lmSel === m.id, sub, foot, bar = '';
    if (m.budget) {
      var left = m.budget - sum, r = sum / m.budget, tone = left < 0 ? 'is-over' : r >= 0.9 ? 'is-warn' : '';
      sub = lmMan(m.budget) + ' 중 · ' + n + '건';
      bar = '<span class="lm-bar ' + tone + '" aria-hidden="true"><span style="width:' + Math.min(100, r * 100) + '%"></span></span>';
      foot = '<span class="lm-pill ' + (left < 0 ? 'is-over' : 'is-left') + '">' + (left < 0 ? formatNumber(-left) + '원 넘음' : formatNumber(left) + '원 남음') + '</span>';
    } else {
      sub = '합계 · ' + n + '건';
      var top = m.items.slice().sort(function (x, y) { return y.a - x.a; })[0];
      foot = '<span class="lm-tile__top">' + (top ? escapeHtml(top.t) + (n > 1 ? ' 외 ' + (n - 1) : '') : '항목 없음') + '</span>';
    }
    return '<button type="button" class="lm-tile' + (on ? ' is-on' : '') + '" data-action="lm-sel" data-id="' + escapeHtml(m.id) + '" aria-expanded="' + on + '">' +
      '<span class="lm-tile__t">' + escapeHtml(m.title) + '</span>' +
      '<span class="lm-tile__sum">' + formatNumber(sum) + '</span>' +
      '<span class="lm-tile__sub">' + sub + '</span>' + (bar || '<span class="lm-bar is-blank" aria-hidden="true"></span>') + foot + '</button>';
  }
  function lmCardHtml(m) {
    var sum = lmSum(m), n = m.items.length, id = escapeHtml(m.id);
    var html = '<section class="ledger-card lm-card lm-open" aria-label="' + escapeHtml(m.title) + '">';
    if (ui.lmEdit === m.id) html += lmMemoForm(m);
    else html += '<div class="lm-head"><h3 class="lm-title">' + escapeHtml(m.title) + '</h3><button type="button" class="icon-btn lm-pen" data-action="lm-edit" data-id="' + id + '" aria-label="' + escapeHtml(m.title) + ' 제목·받은 돈 고치기">' + svgIcon('pen', 16) + '</button>' +
      '<button type="button" class="lm-fold" data-action="lm-sel" data-id="' + id + '" aria-label="' + escapeHtml(m.title) + ' 접기">접기 ⌃</button></div>';
    if (m.budget) {
      var left = m.budget - sum, r = sum / m.budget, tone = left < 0 ? 'is-over' : r >= 0.9 ? 'is-warn' : '';
      html += '<div class="lm-row"><span>받은 돈</span><strong>' + formatNumber(m.budget) + '원</strong></div>' +
        '<div class="lm-row"><span>쓴 돈 · ' + n + '건</span><strong>' + formatNumber(sum) + '원</strong></div>' +
        '<div class="lm-bar ' + tone + '" role="progressbar" aria-label="받은 돈 중 쓴 비율" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, Math.round(r * 100)) + '"><span style="width:' + Math.min(100, r * 100) + '%"></span></div>' +
        '<p class="lm-pill ' + (left < 0 ? 'is-over' : 'is-left') + '">' + (left < 0 ? formatNumber(-left) + '원 넘었어요' : '남은 돈 ' + formatNumber(left) + '원') + '</p>';
    }
    // 금액 큰 순. 원래 자리(i)를 들고 다녀야 고칠 때 맞는 항목을 찾는다
    var rows = m.items.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return b.x.a - a.x.a || a.i - b.i; });
    if (n || ui.lmItem === m.id + '|new') {
      html += '<ul class="lm-items">' + rows.map(function (r) {
        if (ui.lmItem === m.id + '|' + r.i) return lmItemForm(m, r.i);
        return '<li><button type="button" class="lm-item" data-action="lm-item" data-id="' + id + '" data-i="' + r.i + '"><span>' + escapeHtml(r.x.t) + '</span><strong>' + formatNumber(r.x.a) + '</strong></button></li>';
      }).join('') + (ui.lmItem === m.id + '|new' ? lmItemForm(m, 'new') : '') + '</ul>';
    }
    if (!m.budget && n) html += '<div class="lm-row lm-total"><span>합계 · ' + n + '건</span><strong>' + formatNumber(sum) + '원</strong></div>';
    if (ui.lmItem !== m.id + '|new') html += '<button type="button" class="link-btn lm-add" data-action="lm-item-add" data-id="' + id + '">＋ 항목 추가</button>';
    return html + '</section>';
  }
  function ledgerMemoHtml() {
    var memos = state.ledgerMemos;
    if (ui.lmSel && !lmFind(ui.lmSel)) ui.lmSel = null;
    var html = '<div class="lm">';
    if (ui.lmEdit === 'new') html += '<section class="ledger-card lm-card">' + lmMemoForm(null) + '</section>';
    if (!memos.length && ui.lmEdit !== 'new') html += '<p class="ledger-empty lm-empty">지원금 정산, 선물 목록처럼 따로 적어 둘 것을 메모해 보세요.</p>';
    var cells = memos.map(lmTileHtml);
    if (ui.lmEdit !== 'new') cells.push('<button type="button" class="lm-tile lm-tile--new" data-action="lm-new">＋ 새 메모</button>');
    // 고른 메모는 그 타일이 있는 줄 바로 아래에 한 줄 전체로
    var si = -1; memos.forEach(function (m, i) { if (m.id === ui.lmSel) si = i; });
    if (si !== -1) cells.splice(Math.min(cells.length, Math.floor(si / 2) * 2 + 2), 0, lmCardHtml(memos[si]));
    if (cells.length) html += '<div class="lm-grid">' + cells.join('') + '</div>';
    return html + '</div>';
  }
  function lmRender(focusSel) {
    renderLedger();
    var f = focusSel ? $(focusSel) : null;
    if (f) { f.focus({ preventScroll: true }); var card = f.closest('.lm-card'); if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  function lmSnapshot() { return JSON.stringify(state.ledgerMemos); }
  function lmRestore(snap) { return function () { state.ledgerMemos = JSON.parse(snap); commit(); }; }
  function lmSaveMemo(form) {
    var key = form.dataset.lmMemo, title = lmStr(form.elements.title.value, LM_TITLE_MAX), bp = parsePrice(form.elements.budget.value);
    if (!title) { showToast('제목을 적어 주세요.'); form.elements.title.focus(); return; }
    if (!bp.ok) { showToast('받은 돈은 숫자로 적어 주세요.'); form.elements.budget.focus(); return; }
    if (key === 'new') {
      if (state.ledgerMemos.length >= LM_MAX) { showToast('메모는 ' + LM_MAX + '개까지 만들 수 있어요.'); return; }
      var nm = { id: uid(), title: title, budget: bp.value || 0, items: [], by: myName(), at: Date.now() };
      state.ledgerMemos.unshift(nm);
      ui.lmEdit = null; ui.lmSel = nm.id; ui.lmItem = nm.id + '|new';
      saveState(); lmRender('#lm-ia');
      return;
    }
    var m = lmFind(key); if (!m) return;
    m.title = title; m.budget = bp.value || 0; m.at = Date.now();
    ui.lmEdit = null; commit();
  }
  function lmSaveItem(form) {
    var parts = form.dataset.lmItem.split('|'), m = lmFind(parts[0]); if (!m) return;
    var ap = parsePrice(form.elements.a.value), t = lmStr(form.elements.t.value, LM_TEXT_MAX);
    if (!ap.ok || ap.value === null) { showToast('금액을 숫자로 적어 주세요.'); form.elements.a.focus(); return; }
    if (!t) { showToast('무엇에 썼는지 적어 주세요.'); form.elements.t.focus(); return; }
    if (parts[1] === 'new') {
      if (m.items.length >= LM_ITEM_MAX) { showToast('항목은 ' + LM_ITEM_MAX + '개까지 적을 수 있어요.'); return; }
      m.items.push({ a: ap.value, t: t });
      m.at = Date.now(); saveState(); lmRender('#lm-ia'); // 이어서 다음 항목을 적을 수 있게 칸을 그대로 둔다
      return;
    }
    var x = m.items[parseInt(parts[1], 10)]; if (!x) return;
    x.a = ap.value; x.t = t; m.at = Date.now();
    ui.lmItem = null; commit();
  }
  function lmDelItem(id, i) {
    var m = lmFind(id); if (!m || !m.items[i]) return;
    var snap = lmSnapshot(), t = m.items[i].t;
    m.items.splice(i, 1); m.at = Date.now();
    ui.lmItem = null; commit();
    showToast('‘' + t + '’ 항목을 지웠어요.', lmRestore(snap));
  }
  function lmDelMemo(id) {
    var m = lmFind(id); if (!m) return;
    var snap = lmSnapshot();
    state.ledgerMemos = state.ledgerMemos.filter(function (x) { return x.id !== id; });
    ui.lmEdit = null; ui.lmItem = null; commit();
    showToast('‘' + m.title + '’ 메모를 지웠어요.', lmRestore(snap));
  }
  function lmClick(b) {
    var a = b.dataset.action, id = b.dataset.id;
    if (a === 'lm-new') { ui.lmEdit = 'new'; ui.lmItem = null; lmRender('#lm-title'); return true; }
    if (a === 'lm-edit') { ui.lmSel = id; ui.lmEdit = id; ui.lmItem = null; lmRender('#lm-title'); return true; }
    if (a === 'lm-cancel') { ui.lmEdit = null; ui.lmItem = null; renderLedger(); return true; }
    if (a === 'lm-del') { lmDelMemo(id); return true; }
    if (a === 'lm-item') { ui.lmItem = id + '|' + b.dataset.i; ui.lmEdit = null; lmRender('#lm-ia'); return true; }
    if (a === 'lm-item-add') { ui.lmItem = id + '|new'; ui.lmEdit = null; lmRender('#lm-ia'); return true; }
    if (a === 'lm-item-del') { lmDelItem(id, parseInt(b.dataset.i, 10)); return true; }
    if (a === 'lm-sel') { var was = ui.lmSel === id; ui.lmSel = was ? null : id; ui.lmEdit = null; ui.lmItem = null; renderLedger();
      var t = was ? document.querySelector('.lm-tile[data-id="' + cssEsc(id) + '"]') : document.querySelector('.lm-open');
      if (t) { if (was) t.focus({ preventScroll: true }); else t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      return true; }
    return false;
  }

  /* ---------- 가계부 월별 리포트 (기록에서 바로 계산) ---------- */
  function ledgerAgg(list, upto) {
    var a = { out: 0, inn: 0, moved: 0, n: 0, byCat: {}, byPay: {}, byWho: {}, byText: {}, byDay: {} };
    list.forEach(function (e) {
      if (upto && parseInt(e.date.slice(8, 10), 10) > upto) return;
      if (e.type === 'in') { a.inn += e.amount; return; }
      if (isMove(e)) { a.moved += e.amount; return; }
      a.out += e.amount; a.n++;
      a.byCat[e.cat] = (a.byCat[e.cat] || 0) + e.amount;
      var p = e.pay || '결제수단 없음'; a.byPay[p] = (a.byPay[p] || 0) + e.amount;
      var w = e.who || '함께'; a.byWho[w] = (a.byWho[w] || 0) + e.amount;
      var t = String(e.text || '').replace(/\s*\(.*\)\s*$/, '').trim() || e.cat;
      var x = a.byText[t] || (a.byText[t] = { n: 0, sum: 0 }); x.n++; x.sum += e.amount;
      a.byDay[e.date] = (a.byDay[e.date] || 0) + e.amount;
    });
    return a;
  }
  function wonDiff(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + formatNumber(Math.abs(n)) + '원'; }
  function ledgerReportHtml(m) {
    var y = parseInt(m.slice(0, 4), 10), mo = parseInt(m.slice(5, 7), 10), days = new Date(y, mo, 0).getDate();
    var isCur = m === currentMonth(), future = m > currentMonth(), upto = isCur ? new Date().getDate() : days;
    var list = entriesOfMonth(m), pm = shiftMonth(m, -1), pmo = parseInt(pm.slice(5, 7), 10);
    var cur = ledgerAgg(list), prev = ledgerAgg(entriesOfMonth(pm), isCur ? upto : 0);
    if (!list.length) return '<section class="ledger-card rp"><p class="ledger-empty">' + (future ? '아직 오지 않은 달이에요.' : mo + '월에는 기록이 없어서 리포트를 만들 수 없어요.') + '</p></section>' + rpAlarmHtml();
    var html = '';
    // 머리: 지출 · 지난달 비교 · 수입 · 저축
    var d = cur.out - prev.out, pct = prev.out ? Math.round(Math.abs(d) / prev.out * 100) : 0;
    var cmpLabel = isCur ? '지난달 같은 기간(1~' + upto + '일)보다' : pmo + '월보다';
    html += '<section class="rp-head" aria-label="' + mo + '월 리포트 요약"><p class="rp-head__t">' + mo + '월 리포트' + (isCur ? ' <span>' + upto + '일까지 · 말일에 완성</span>' : '') + '</p>' +
      '<p class="rp-head__lbl">지출</p><p class="rp-head__num">' + formatNumber(cur.out) + '원</p>' +
      (prev.out ? '<p class="rp-head__cmp ' + (d > 0 ? 'is-up' : 'is-down') + '">' + cmpLabel + ' ' + wonDiff(d) + (pct ? ' (' + pct + '% ' + (d > 0 ? '늘었어요' : '줄었어요') + ')' : '') + '</p>' : '<p class="rp-head__cmp">' + pmo + '월 기록이 없어 비교하지 않아요</p>') +
      '<div class="rp-head__row"><div><span>수입</span><b>' + formatNumber(cur.inn) + '원</b></div><div><span>수입 − 지출</span><b>' + wonDiff(cur.inn - cur.out) + '</b></div>' + (cur.moved ? '<div><span>저축·이체</span><b>' + formatNumber(cur.moved) + '원</b></div>' : '') + '</div>' +
      (function () { var bv = monthBudget(m); return bv ? '<p class="rp-head__budget">예산 ' + formatNumber(bv) + '원 중 ' + Math.round(cur.out / bv * 100) + '% ' + (cur.out > bv ? '· ' + formatNumber(cur.out - bv) + '원 넘었어요' : '썼어요') + '</p>' : ''; })() + '</section>';
    // 한 줄 요약
    var tips = [], cats = Object.keys(cur.byCat).concat(Object.keys(prev.byCat)).filter(function (c, i, arr) { return arr.indexOf(c) === i; });
    var diffs = cats.map(function (c) { return { c: c, d: (cur.byCat[c] || 0) - (prev.byCat[c] || 0) }; });
    if (prev.out) {
      var up = diffs.slice().sort(function (a, b) { return b.d - a.d; })[0], dn = diffs.slice().sort(function (a, b) { return a.d - b.d; })[0];
      if (up && up.d > 0) tips.push('‘' + escapeHtml(up.c) + '’ 지출이 가장 많이 늘었어요 <b class="is-up">' + wonDiff(up.d) + '</b>');
      if (dn && dn.d < 0) tips.push('‘' + escapeHtml(dn.c) + '’ 지출은 줄었어요 <b class="is-down">' + wonDiff(dn.d) + '</b>');
    }
    var dayKeys = Object.keys(cur.byDay), topDay = dayKeys.sort(function (a, b) { return cur.byDay[b] - cur.byDay[a]; })[0];
    if (topDay) {
      var big = list.filter(function (e) { return e.date === topDay && e.type === 'out' && !isMove(e); }).sort(function (a, b) { return b.amount - a.amount; })[0];
      tips.push('하루 평균 <b>' + formatNumber(Math.round(cur.out / upto)) + '원</b> · 가장 많이 쓴 날은 ' + mdText(topDay) + ' <b>' + formatNumber(cur.byDay[topDay]) + '원</b>' + (big ? ' (' + escapeHtml(big.text || big.cat) + ')' : ''));
    }
    var we = 0, wd = 0, nwe = 0, nwd = 0;
    for (var i = 1; i <= upto; i++) {
      var iso = m + '-' + (i < 10 ? '0' : '') + i, dow = new Date(y, mo - 1, i).getDay(), v = cur.byDay[iso] || 0;
      if (dow === 0 || dow === 6 || KR_HOLIDAYS[iso]) { we += v; nwe++; } else { wd += v; nwd++; }
    }
    if (nwe && nwd && wd && we) { var ratio = (we / nwe) / (wd / nwd); if (ratio >= 1.2 || ratio <= 0.8) tips.push('주말·공휴일 하루 지출이 평일의 <b>' + ratio.toFixed(1) + '배</b>예요'); }
    var zero = upto - dayKeys.length;
    if (zero > 0) tips.push('돈을 안 쓴 날 <b>' + zero + '일</b>');
    if (tips.length) html += '<section class="ledger-card rp"><h3 class="ledger-card__title">한눈에</h3><ul class="rp-tips">' + tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></section>';
    // 분류별 (지난달 대비)
    var catList = Object.keys(cur.byCat).sort(function (a, b) { return cur.byCat[b] - cur.byCat[a]; });
    if (catList.length) {
      var maxC = cur.byCat[catList[0]], shown = ui.rpAllCats ? catList : catList.slice(0, 5);
      html += '<section class="ledger-card rp"><h3 class="ledger-card__title">분류별 지출 <span class="notes__count">' + (prev.out ? (isCur ? '지난달 같은 기간 대비' : pmo + '월 대비') : '') + '</span></h3><ul class="rp-bars">' + shown.map(function (c) {
        var v = cur.byCat[c], dc = v - (prev.byCat[c] || 0), cat = catOf(c, 'out') || { color: '#D9DEDB', icon: 'tag' };
        return '<li>' + lcIcon(cat, 30) + '<div class="rp-bars__b"><div class="rp-bars__top"><span>' + escapeHtml(c) + ' <small>' + Math.round(v / cur.out * 100) + '%</small></span><b>' + formatNumber(v) + '</b></div>' +
          '<div class="rp-bar"><span style="width:' + Math.max(2, Math.round(v / maxC * 100)) + '%;background:' + cat.color + '"></span></div></div>' +
          (prev.out ? '<small class="rp-bars__d ' + (dc > 0 ? 'is-up' : dc < 0 ? 'is-down' : '') + '">' + (dc ? wonDiff(dc).replace('원', '') : '0') + '</small>' : '') + '</li>';
      }).join('') + '</ul>' + (catList.length > 5 ? '<button type="button" class="link-btn" data-action="rp-allcats">' + (ui.rpAllCats ? '접기' : catList.length + '개 모두 보기') + '</button>' : '') + '</section>';
    }
    // 결제수단 · 많이 쓴 곳 · 누가
    var pays = Object.keys(cur.byPay).sort(function (a, b) { return cur.byPay[b] - cur.byPay[a]; });
    var places = Object.keys(cur.byText).sort(function (a, b) { return cur.byText[b].sum - cur.byText[a].sum; }).slice(0, 5);
    var whos = Object.keys(cur.byWho);
    html += '<section class="ledger-card rp"><h3 class="ledger-card__title">결제수단별</h3><ul class="rp-kv">' + pays.map(function (p) { return '<li><span>' + escapeHtml(p) + '</span><b>' + formatNumber(cur.byPay[p]) + '원</b></li>'; }).join('') + '</ul>' +
      '<h3 class="ledger-card__title rp-sub">많이 쓴 곳 TOP 5</h3><ol class="rp-kv rp-kv--ol">' + places.map(function (t) { return '<li><span>' + escapeHtml(t) + ' <small>' + cur.byText[t].n + '번</small></span><b>' + formatNumber(cur.byText[t].sum) + '원</b></li>'; }).join('') + '</ol>' +
      (whos.length > 1 ? '<h3 class="ledger-card__title rp-sub">누가</h3><ul class="rp-kv">' + whos.sort(function (a, b) { return cur.byWho[b] - cur.byWho[a]; }).map(function (w) { return '<li><span>' + escapeHtml(w) + '</span><b>' + formatNumber(cur.byWho[w]) + '원</b></li>'; }).join('') + '</ul>' : '') + '</section>';
    // 최근 6달 지출
    var months = []; for (var k = 5; k >= 0; k--) months.push(shiftMonth(m, -k));
    var totals = months.map(function (mm) { return ledgerAgg(entriesOfMonth(mm)).out; }), maxT = Math.max.apply(null, totals) || 1;
    html += '<section class="ledger-card rp"><h3 class="ledger-card__title">최근 6달 지출</h3><div class="rp-trend" role="list">' + months.map(function (mm, i) {
      var t = totals[i];
      return '<button type="button" role="listitem" class="rp-trend__c' + (mm === m ? ' is-on' : '') + '" data-action="ledger-goto" data-month="' + mm + '" aria-label="' + monthLabel(mm) + ' 지출 ' + formatNumber(t) + '원"><small>' + (t ? shortWon(t) : '') + '</small><span style="height:' + Math.max(t ? 4 : 0, Math.round(t / maxT * 100)) + '%"></span><b>' + parseInt(mm.slice(5, 7), 10) + '월</b></button>';
    }).join('') + '</div></section>';
    html += rpAlarmHtml();
    return html;
  }

  /* ---------- 가계부 리포트 알림: 웹 푸시 (cron-job.org → GitHub Actions → 이 앱으로 바로) ---------- */
  // VAPID 공개 키. 짝이 되는 비밀 키는 GitHub Secrets(VAPID_PRIVATE_KEY)에만 둔다
  var PUSH_PUBLIC_KEY = 'BPoLTXgsyQ-vlQ7n34BoQMB0UULKk0dGL-NfZmYq-B3c0oB3NuErxRROeECnWXhSC-Ma3ZZv-BandmSOvOof3rs';
  var PUSH_REPO = 'kkkkkijun/luckybbu';
  var pushInfo = { checked: false, on: false, busy: false };
  function pushRoom() { var S = window.ChecklistSync; return (S && S.getState && S.getState().roomId) || ''; }
  function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function pushIdOf(endpoint) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < endpoint.length; i++) { h1 = Math.imul(h1 ^ endpoint.charCodeAt(i), 16777619) >>> 0; h2 = Math.imul(h2 ^ endpoint.charCodeAt(i), 2246822519) >>> 0; }
    return 'd' + h1.toString(36) + h2.toString(36);
  }
  function b64uToBytes(s) {
    var b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }
  function pushCheck() {
    if (!pushSupported()) { pushInfo.checked = true; return; }
    navigator.serviceWorker.getRegistration().then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).then(function (sub) {
      var on = !!sub && Notification.permission === 'granted', changed = on !== pushInfo.on || !pushInfo.checked;
      pushInfo.on = on; pushInfo.checked = true;
      if (changed && ui.view === 'ledger') renderLedger();
    }, function () { pushInfo.checked = true; });
  }
  function pushEnable() {
    if (pushInfo.busy) return;
    if (!PUSH_PUBLIC_KEY) { showToast('아직 알림 키가 설정되지 않았어요.'); return; }
    if (!pushRoom()) { showToast('가족 공유를 먼저 켜 주세요.'); return; }
    if (!pushSupported()) { showToast(isIOS() ? '아이폰은 홈 화면에 추가한 luckybbu 앱에서 켤 수 있어요(iOS 16.4 이상).' : '이 브라우저는 알림을 지원하지 않아요.'); return; }
    pushInfo.busy = true;
    // 아이폰은 누른 그 순간에 권한을 물어야 해서 다른 일보다 먼저 부른다
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error(perm === 'denied' ? 'DENIED' : 'DISMISSED');
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (old) { return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(PUSH_PUBLIC_KEY) }); });
    }).then(function (sub) {
      var j = sub.toJSON();
      return window.ChecklistSync.savePush(pushIdOf(j.endpoint), { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth }, who: String(myName()).slice(0, 12), at: Date.now() });
    }).then(function () {
      pushInfo.on = true; showToast('이 폰에서 알림을 켰어요. 매달 1일 오전 9시에 알려 드려요.');
    }, function (err) {
      var m = err && err.message;
      showToast(m === 'DENIED' ? '알림이 막혀 있어요. 폰 설정 › 알림에서 luckybbu를 허용해 주세요.' : m === 'DISMISSED' ? '알림 허용을 누르지 않았어요.' : '알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요.');
    }).then(function () { pushInfo.busy = false; renderLedger(); });
    renderLedger();
  }
  function pushDisable() {
    if (pushInfo.busy || !pushSupported()) return;
    pushInfo.busy = true; renderLedger();
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      if (!sub) return null;
      var id = pushIdOf(sub.endpoint);
      return sub.unsubscribe().then(function () { return window.ChecklistSync.removePush(id); });
    }).then(function () { pushInfo.on = false; showToast('이 폰의 알림을 껐어요.'); }, function () { showToast('알림을 끄지 못했어요. 잠시 뒤 다시 해 주세요.'); })
      .then(function () { pushInfo.busy = false; renderLedger(); });
  }
  function rpAlarmHtml() {
    pushCheck();
    var room = pushRoom(), status, btn = '';
    var copy = function (text, label) { return '<button type="button" class="btn btn--small" data-action="rp-copy" data-text="' + escapeHtml(text) + '" data-label="' + escapeHtml(label) + '">복사</button>'; };
    var row = function (label, text, copyLabel) { return '<div class="rp-cron__row">' + (label ? '<span>' + label + '</span>' : '') + '<code>' + escapeHtml(text) + '</code>' + copy(text, copyLabel) + '</div>'; };
    if (!PUSH_PUBLIC_KEY) status = '알림 키를 준비하는 중이에요. 아래 ‘처음 한 번 설정’을 마치면 켤 수 있어요.';
    else if (!room) status = '가족 공유를 켜야 알림을 받을 수 있어요.';
    else if (isIOS() && !isStandalone()) status = '아이폰은 Safari의 공유 › <b>홈 화면에 추가</b>로 설치한 luckybbu 앱에서 켤 수 있어요(iOS 16.4 이상).';
    else if (!pushSupported()) status = '이 브라우저는 알림을 지원하지 않아요.';
    else if (pushInfo.on) { status = '<b>이 폰: 알림 켜짐</b> · 매달 1일 오전 9시에 지난달 리포트 알림이 와요.'; btn = '<button type="button" class="btn btn--small" data-action="rp-push-off"' + (pushInfo.busy ? ' disabled' : '') + '>이 폰 알림 끄기</button>'; }
    else { status = '이 폰은 아직 꺼져 있어요. 알림을 받을 폰마다 한 번씩 켜 주세요.'; btn = '<button type="button" class="btn btn--small btn--primary" data-action="rp-push-on"' + (pushInfo.busy ? ' disabled' : '') + '>이 폰에서 알림 켜기</button>'; }
    var dispatch = 'https://api.github.com/repos/' + PUSH_REPO + '/dispatches';
    return '<details class="ledger-card rp-alarm"><summary>매달 1일 오전 9시 ‘리포트 완성’ 알림</summary>' +
      '<div class="rp-push"><p>' + status + '</p>' + btn + '</div>' +
      '<details class="rp-setup"><summary>처음 한 번 설정 (PC에서 한 번만)</summary>' +
      '<p class="rp-cron__lead">서버 없이 무료 서비스로 보내요. <b>cron-job.org</b>가 매달 1일 9시에 GitHub에 실행을 요청하면, <b>GitHub Actions</b>가 가족 방에 저장된 폰들로 알림을 보내요. 알림을 누르면 지난달 리포트가 열려요.</p><ol>' +
      '<li><b>GitHub Secrets</b>: 저장소 <b>Settings › Secrets and variables › Actions › New repository secret</b>에서 두 개를 넣으세요.<ul>' +
        '<li><code>VAPID_PRIVATE_KEY</code>: 알림 키 파일(.pem) 내용 전체</li>' +
        '<li><code>PUSH_ROOM_ID</code>: 가족 방 ID' + (room ? row('', room, '방 ID') : ' (가족 공유를 켜면 여기에 보여요)') + '</li></ul></li>' +
      '<li><b>GitHub 토큰</b>: GitHub › Settings › Developer settings › <b>Fine-grained tokens</b> › Generate. 저장소는 <code>luckybbu</code>만, 권한은 <b>Contents: Read and write</b>. 만든 토큰은 다음 단계에만 쓰고 어디에도 올리지 마세요.</li>' +
      '<li><b>cron-job.org</b> › CREATE CRONJOB<ul>' +
        '<li>URL' + row('', dispatch, '주소') + '</li>' +
        '<li>Execution schedule: <b>Custom</b>' + row('', '0 9 1 * *', '일정') + '</li>' +
        '<li><b>ADVANCED</b>: Time zone <code>Asia/Seoul</code>, Request method <code>POST</code></li>' +
        '<li>Headers 세 줄: <code>Accept: application/vnd.github+json</code>, <code>X-GitHub-Api-Version: 2022-11-28</code>, <code>Authorization: Bearer (위 토큰)</code></li>' +
        '<li>Request body' + row('', '{"event_type":"report-push"}', '보낼 내용') + '</li></ul></li>' +
      '<li><b>테스트</b>: 위에서 이 폰 알림을 켠 뒤, GitHub 저장소 <b>Actions › 리포트 알림 › Run workflow</b>를 누르면 바로 테스트 알림이 와요. cron-job.org의 TEST RUN으로도 확인할 수 있어요(테스트 실행도 실제 알림으로 기록되니 1일이 아닐 땐 Actions 쪽을 쓰세요).</li>' +
      '</ol><p class="rp-cron__note">방 ID와 토큰은 비밀번호처럼 다뤄 주세요. 알림 내용에는 금액이 들어가지 않아요. cron-job.org가 멈춰도 GitHub 자체 예약이 9시 30분쯤 한 번 더 확인해요(이미 보낸 달은 건너뜀).</p></details></details>';
  }

  /* ---------- 반복·구독 · 할부: 날짜가 되면 기록을 자동으로 만든다 ---------- */
  // 기록 id는 규칙 id + 회차로 정해져서, 두 기기가 동시에 만들어도 같은 기록 하나가 된다
  var REC_FREQ = { m: '매달', w: '매주', y: '매년' };
  function addDaysIso(iso, n) { var d = dateOf(iso); d.setDate(d.getDate() + n); return isoOf(d); }
  function recOcc(r, k) { return r.freq === 'w' ? addDaysIso(r.start, 7 * k) : addMonthsIso(r.start, (r.freq === 'y' ? 12 : 1) * k); }
  function instPart(p, k) { var base = Math.floor(p.total / p.months); return k === 0 ? p.total - base * (p.months - 1) : base; }
  function noonOf(iso) { var d = dateOf(iso); d.setHours(12, 0, 0, 0); return d.getTime(); }
  function runLedgerAuto() {
    var today = todayStamp(), have = {}, added = 0, changed = false;
    state.ledger.forEach(function (e) { have[e.id] = true; });
    (state.ledgerRecs || []).forEach(function (r) {
      var guard = 0;
      while (guard++ < 400) {
        var d = recOcc(r, r.n);
        if (d > today || (r.end && d > r.end)) break;
        var id = 'r' + r.id + '_' + (r.gen || 0) + '_' + r.n; // gen: 날짜를 고친 횟수(고친 뒤 회차가 0부터 다시 시작)
        if (!have[id]) { state.ledger.push({ id: id, date: d, type: r.type, amount: r.amount, cat: r.cat, text: r.text, who: r.who, pay: r.pay, t: noonOf(d), src: '', rec: r.id, inst: '' }); have[id] = true; added++; }
        r.n++; changed = true;
      }
    });
    (state.ledgerInst || []).forEach(function (p) {
      while (!p.closed && p.n < p.months) {
        var d = addMonthsIso(p.start, p.n);
        if (d > today) break;
        var id = 'i' + p.id + '_' + p.n;
        if (!have[id]) { state.ledger.push({ id: id, date: d, type: 'out', amount: instPart(p, p.n), cat: p.cat, text: (p.text + ' (' + (p.n + 1) + '/' + p.months + ')').slice(0, LEDGER_TEXT_MAX), who: p.who, pay: p.pay, t: noonOf(d), src: '', rec: '', inst: p.id }); have[id] = true; added++; }
        p.n++; changed = true;
      }
    });
    if (changed) commit();
    return added;
  }
  var ledgerAutoQueued = false;
  function scheduleLedgerAuto() {
    if (ledgerAutoQueued || !(state.ledgerRecs || []).length && !(state.ledgerInst || []).length) return;
    ledgerAutoQueued = true;
    setTimeout(function () { ledgerAutoQueued = false; if (isTyping()) return; runLedgerAuto(); }, 0);
  }
  function recDesc(r) {
    var d = dateOf(r.start);
    return REC_FREQ[r.freq] + ' ' + (r.freq === 'w' ? WEEKDAYS[d.getDay()] + '요일' : r.freq === 'y' ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : d.getDate() + '일');
  }
  function recMonthly(r) { return r.freq === 'w' ? r.amount * 52 / 12 : r.freq === 'y' ? r.amount / 12 : r.amount; }
  function catSelect(name, type, sel, withMove) {
    var cats = type === 'in' ? catsOf('in') : catsOf('out').filter(function (c) { return withMove || !c.excl; });
    if (sel && !cats.some(function (c) { return c.name === sel; })) cats = cats.concat([{ name: sel }]);
    return '<select name="' + name + '">' + cats.map(function (c) { return '<option value="' + escapeHtml(c.name) + '"' + (c.name === sel ? ' selected' : '') + '>' + escapeHtml(c.name) + '</option>'; }).join('') + '</select>';
  }
  function paySelect(sel) {
    var pays = ledgerPays().slice(); if (sel && pays.indexOf(sel) === -1) pays.push(sel);
    return '<select name="pay"><option value="">없음</option>' + pays.map(function (p) { return '<option value="' + escapeHtml(p) + '"' + (p === sel ? ' selected' : '') + '>' + escapeHtml(p) + '</option>'; }).join('') + '</select>';
  }
  function recFormHtml(r) {
    var id = escapeHtml(r.id);
    return '<form class="rec-form" data-rec-form="' + id + '">' +
      '<div class="rec-form__g"><label>내용<input type="text" name="text" maxlength="' + LEDGER_TEXT_MAX + '" value="' + escapeHtml(r.text) + '" autocomplete="off"></label>' +
      '<label>금액' + calcWrap('<input type="text" name="amount" inputmode="numeric" data-price-input value="' + formatNumber(r.amount) + '" autocomplete="off">') + '</label>' +
      '<label>분류' + catSelect('cat', r.type, r.cat, true) + '</label><label>결제' + paySelect(r.pay) + '</label>' +
      '<label>주기<select name="freq">' + Object.keys(REC_FREQ).map(function (k) { return '<option value="' + k + '"' + (k === r.freq ? ' selected' : '') + '>' + REC_FREQ[k] + '</option>'; }).join('') + '</select></label>' +
      '<label>다음 날짜<input type="date" name="next" value="' + recOcc(r, r.n) + '"></label></div>' +
      '<div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="rec-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
  }
  function ledgerPlanHtml(m) {
    var html = '', today = todayStamp();
    // 반복·구독
    var recs = state.ledgerRecs || [], outM = 0;
    recs.forEach(function (r) { if (r.type === 'out') outM += recMonthly(r); });
    html += '<section class="ledger-card pl"><h3 class="ledger-card__title pl-h"><span>반복·구독</span>' + (outM ? '<span class="notes__count">나가는 돈 매달 약 ' + formatNumber(Math.round(outM)) + '원 · 1년 ' + formatNumber(Math.round(outM * 12)) + '원</span>' : '') + '</h3>';
    if (recs.length) {
      html += '<ul class="pl-list">' + recs.map(function (r) {
        if (ui.recEdit === r.id) return '<li class="pl-row is-editing">' + recFormHtml(r) + '</li>';
        var c = catOf(r.cat, r.type) || { color: '#D9DEDB', icon: 'tag' };
        return '<li class="pl-row">' + lcIcon(c, 34) + '<div class="pl-row__b"><b>' + escapeHtml(r.text || r.cat) + '</b><small>' + recDesc(r) + ' · 다음 ' + mdText(recOcc(r, r.n)) + ' · ' + escapeHtml(r.cat) + (r.pay ? ' · ' + escapeHtml(r.pay) : '') + '</small></div>' +
          '<b class="pl-row__amt' + (r.type === 'in' ? ' is-in' : '') + '">' + (r.type === 'in' ? '+' : '') + formatNumber(r.amount) + '</b>' +
          '<button type="button" class="lc-btn" data-action="rec-edit" data-id="' + escapeHtml(r.id) + '" aria-label="' + escapeHtml(r.text) + ' 고치기">✎</button>' +
          '<button type="button" class="lc-btn" data-action="rec-del" data-id="' + escapeHtml(r.id) + '" aria-label="' + escapeHtml(r.text) + ' 반복 그만하기">🗑</button></li>';
      }).join('') + '</ul>';
    } else html += '<p class="ledger-empty">관리비·통신비·넷플릭스·적금처럼 정해진 날 나가는 돈을 등록하면 그날 자동으로 기록돼요.</p>';
    html += '<button type="button" class="lc-add" data-action="rec-add">＋ 반복 추가</button></section>';
    // 할부
    var plans = state.ledgerInst || [];
    var monthInst = 0; state.ledger.forEach(function (e) { if (e.inst && e.date.slice(0, 7) === m) monthInst += e.amount; });
    html += '<section class="ledger-card pl"><h3 class="ledger-card__title pl-h"><span>할부</span>' + (monthInst ? '<span class="notes__count">' + parseInt(m.slice(5, 7), 10) + '월 ' + formatNumber(monthInst) + '원</span>' : '') + '</h3>';
    if (plans.length) {
      html += '<ul class="pl-list">' + plans.slice().sort(function (a, b) { return (a.closed || a.n >= a.months) - (b.closed || b.n >= b.months); }).map(function (p) {
        var done = p.closed || p.n >= p.months, c = catOf(p.cat, 'out') || { color: '#D9DEDB', icon: 'tag' };
        var paid = 0; state.ledger.forEach(function (e) { if (e.inst === p.id) paid += e.amount; });
        var endM = addMonthsIso(p.start, p.months - 1);
        return '<li class="pl-row' + (done ? ' is-done' : '') + '">' + lcIcon(c, 34) + '<div class="pl-row__b"><b>' + escapeHtml(p.text) + ' <small>' + formatNumber(p.total) + '원</small></b>' +
          '<small>' + p.months + '개월 · ' + Math.min(p.n, p.months) + '/' + p.months + '회 · ' + (done ? (p.closed ? '한 번에 갚고 끝' : '끝') : endM.slice(0, 4) + '년 ' + parseInt(endM.slice(5, 7), 10) + '월 끝 · 남은 ' + formatNumber(Math.max(0, p.total - paid)) + '원') + '</small>' +
          '<div class="rp-bar"><span style="width:' + Math.min(100, Math.round(paid / p.total * 100)) + '%;background:' + c.color + '"></span></div></div>' +
          '<b class="pl-row__amt">' + formatNumber(instPart(p, 1)) + '</b>' +
          (done ? '' : '<button type="button" class="lc-btn" data-action="inst-payoff" data-id="' + escapeHtml(p.id) + '" aria-label="' + escapeHtml(p.text) + ' 남은 금액 한 번에">완납</button>') +
          '<button type="button" class="lc-btn" data-action="inst-del" data-id="' + escapeHtml(p.id) + '" aria-label="' + escapeHtml(p.text) + ' 할부 지우기">🗑</button></li>';
      }).join('') + '</ul>';
    } else html += '<p class="ledger-empty">기록할 때 ‘할부’에서 개월 수를 고르면 매달 나눠서 자동으로 기록돼요.</p>';
    html += '</section>';
    return html;
  }
  function submitRecForm(form) {
    var r = (state.ledgerRecs || []).filter(function (x) { return x.id === form.dataset.recForm; })[0]; if (!r) return;
    var pp = parsePrice(form.elements.amount.value);
    if (!pp.ok || !pp.value) { showToast('금액을 숫자로 적어 주세요.'); form.elements.amount.focus(); return; }
    var next = form.elements.next.value, freq = REC_FREQ[form.elements.freq.value] ? form.elements.freq.value : 'm';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) { showToast('다음 날짜를 골라 주세요.'); return; }
    r.text = String(form.elements.text.value || '').trim().slice(0, LEDGER_TEXT_MAX); r.amount = pp.value;
    r.cat = form.elements.cat.value; r.pay = form.elements.pay.value;
    // 다음 날짜를 새 기준으로: 이미 만든 회차는 그대로 두고, 앞으로의 날짜만 바뀐다
    if (freq !== r.freq || next !== recOcc(r, r.n)) { r.freq = freq; r.start = next; r.n = 0; r.gen = (r.gen || 0) + 1; }
    ui.recEdit = null; commit(); runLedgerAuto();
    act('ledger', '반복 수정: ' + r.text); showToast('반복을 고쳤어요. 앞으로의 기록부터 바뀌어요.');
  }
  function addRecFromForm(f, amount, text, cat, who, pay, freq) {
    var type = f.tab === 'in' ? 'in' : 'out';
    state.ledgerRecs = (state.ledgerRecs || []).concat([{ id: uid(), text: text || cat, amount: amount, type: type, cat: cat, pay: pay, who: who, freq: freq, start: f.date, end: '', n: 0, gen: 0 }]);
  }
  function addInstFromForm(f, amount, text, cat, who, pay, months) {
    state.ledgerInst = (state.ledgerInst || []).concat([{ id: uid(), text: text || cat, total: amount, months: months, cat: cat, pay: pay, who: who, start: f.date, n: 0, closed: false }]);
  }

  /* ---------- 가계부 입력 시트 ---------- */
  function ledgerChips(name, options, selected) {
    return options.map(function (o) {
      var val = typeof o === 'string' ? o : o.value, label = typeof o === 'string' ? o : o.label;
      return '<label class="choice"><input type="radio" name="' + name + '" value="' + escapeHtml(val) + '"' + (val === selected ? ' checked' : '') + '><span>' + escapeHtml(label) + '</span></label>';
    }).join('');
  }
  // 입력 탭: out(지출) · in(수입) · move(이체: 저축·카드대금 등 지출 합계에서 빼는 분류). 저장은 out/in 두 가지.
  function catsForTab(tab) { return tab === 'in' ? catsOf('in') : catsOf('out').filter(function (c) { return tab === 'move' ? c.excl : !c.excl; }); }
  function ledgerCatGrid(tab, selected) {
    var cats = catsForTab(tab);
    if (!cats.some(function (c) { return c.name === selected; })) selected = cats.length ? cats[0].name : '';
    return cats.map(function (c) {
      return '<label class="lc-opt" data-cat-id="' + escapeHtml(c.id) + '"><input type="radio" name="cat" value="' + escapeHtml(c.name) + '"' + (c.name === selected ? ' checked' : '') + '>' + lcIcon(c) + '<span>' + escapeHtml(c.name) + '</span></label>';
    }).join('') +
      '<button type="button" class="lc-opt lc-opt--tool" data-action="lc-open" data-new="1">' + lcIcon({ color: '#fff', icon: 'tag' }).replace('<path d="' + LC_ICONS.tag + '"/>', '<path d="M12 5v14M5 12h14"/>') + '<span>추가</span></button>' +
      '<button type="button" class="lc-opt lc-opt--tool" data-action="lc-open">' + lcIcon({ color: '#fff', icon: 'tag' }).replace('<path d="' + LC_ICONS.tag + '"/>', '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>') + '<span>편집</span></button>';
  }
  function ledgerFavRow() {
    var favs = state.ledgerFavs || [];
    return '<div class="lf-head"><span>⭐ 자주 쓰는 내역</span>' + (favs.length ? '<button type="button" class="link-btn" data-action="lf-edit">' + (ui.lfEdit ? '완료' : '편집') + '</button>' : '') + '</div>' +
      '<div class="lf-row">' + favs.map(function (f) {
        return '<button type="button" class="lf-chip" data-action="' + (ui.lfEdit ? 'lf-del' : 'lf-use') + '" data-id="' + escapeHtml(f.id) + '">' + (ui.lfEdit ? '✕ ' : '') + escapeHtml(f.text || f.cat) + (f.amount ? ' ' + formatNumber(f.amount) : '') + '</button>';
      }).join('') + (ui.lfEdit ? '' : '<button type="button" class="lf-chip lf-chip--add" data-action="lf-save">＋ 지금 입력 저장</button>') + '</div>';
  }
  function readLedgerForm(form) {
    var val = function (name) { var c = form.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ''; };
    return { tab: val('type') || 'out', text: $('#ledger-text').value, amount: $('#ledger-amount').value, cat: val('cat'), who: val('who'), pay: val('pay'), date: $('#ledger-date').value };
  }
  function renderLedgerSheet(force) {
    var sheet = $('#ledger-sheet');
    if (!sheet) return;
    var open = ui.view === 'ledger' && !!ui.ledgerForm;
    document.body.classList.toggle('has-sheet', open);
    // 시트가 열린 동안 뒤 화면은 탭·스크린리더가 닿지 않게 한다
    ['.app-header', '#ledger-root', '#ledger-fab'].forEach(function (sel) { var n = $(sel); if (n) { if (open) n.setAttribute('inert', ''); else n.removeAttribute('inert'); } });
    if (!open) { sheet.hidden = true; sheet.innerHTML = ''; return; }
    if (!force && !sheet.hidden && sheet.dataset.form === ui.ledgerForm) return; // 이미 열린 폼은 입력 중인 값을 지키려고 다시 그리지 않는다
    sheet.dataset.form = ui.ledgerForm;
    if (ui.ledgerForm === 'cats') { sheet.innerHTML = '<div class="sheet__backdrop" data-action="ledger-close"></div>' + lcEditorHtml(); sheet.hidden = false; return; }
    if (ui.ledgerForm === 'import') { sheet.innerHTML = '<div class="sheet__backdrop" data-action="ledger-close"></div>' + importPanelHtml(); sheet.hidden = false; return; }
    var e = ui.ledgerForm === 'new' ? null : findEntry(ui.ledgerForm);
    var d = ui.ledgerDraft && ui.ledgerDraft.form === ui.ledgerForm ? ui.ledgerDraft : null;
    var tab = d ? d.tab : e ? (e.type === 'in' ? 'in' : isMove(e) ? 'move' : 'out') : (ui.ledgerType || 'out');
    var me = myName();
    var whos = ledgerWho().slice();
    var who = d ? d.who : e ? e.who : (whos.indexOf(me) !== -1 ? me : '');
    if (who && whos.indexOf(who) === -1) whos.push(who);
    var m = ledgerMonth();
    var date = d ? d.date : e ? e.date : (ui.ledgerNewDate || (m === currentMonth() ? todayStamp() : m + '-01'));
    var pays = paysFor(tab);
    var pay = d ? d.pay : e ? e.pay : pays[0];
    if (pay && pays.indexOf(pay) === -1) pays.push(pay);
    ui.ledgerDraft = null;
    sheet.innerHTML = '<div class="sheet__backdrop" data-action="ledger-close"></div>' +
      '<form class="sheet__panel" id="ledger-form" role="dialog" aria-modal="true" aria-labelledby="ledger-form-title" novalidate>' +
      '<span class="sheet__handle" aria-hidden="true"></span>' +
      '<div class="sheet__head"><h2 id="ledger-form-title" tabindex="-1">' + (e ? '기록 수정' : '기록 추가') + '</h2>' +
      '<button type="button" class="icon-btn" data-action="ledger-close" aria-label="닫기">' + svgIcon('close', 20) + '</button></div>' +
      '<div class="seg seg--3" role="radiogroup" aria-label="종류">' + ledgerChips('type', [{ value: 'out', label: '지출' }, { value: 'in', label: '수입' }, { value: 'move', label: '이체·저축' }], tab) + '</div>' +
      '<div class="field lg-amt"><label for="ledger-amount">금액</label><input type="text" id="ledger-amount" inputmode="numeric" autocomplete="off" data-price-input value="' + (d ? escapeHtml(d.amount) : e ? formatNumber(e.amount) : '') + '" placeholder="0"><span aria-hidden="true">원</span>' + calcBtnHtml() + '</div>' +
      '<div class="field"><label for="ledger-text">내용</label><input type="text" id="ledger-text" maxlength="' + LEDGER_TEXT_MAX + '" autocomplete="off" value="' + escapeHtml(d ? d.text : e ? e.text : '') + '" placeholder="예: 스타벅스 · 점심 국밥 9천원"></div>' +
      '<div id="lf-box">' + ledgerFavRow() + '</div>' +
      '<fieldset class="chips-field"><legend>분류 <small class="mut">길게 누르면 고치기</small></legend><div class="lc-grid" id="ledger-cat-grid">' + ledgerCatGrid(tab, d ? d.cat : e ? e.cat : '') + '</div></fieldset>' +
      '<div class="sheet__two"><fieldset class="chips-field"><legend>결제</legend><div class="choices" id="ledger-pay-chips">' + ledgerPayChipsHtml(pays, pay) + '</div></fieldset>' +
      '<fieldset class="chips-field"><legend>누가</legend><div class="choices" id="ledger-who-chips">' + ledgerChips('who', whos.concat([{ value: '', label: '함께' }]), who) +
        '<button type="button" class="choice-add" data-action="lp-add" data-kind="who" aria-label="사람 추가">＋</button></div></fieldset></div>' +
      '<div class="field"><label for="ledger-date">날짜</label><input type="date" id="ledger-date" value="' + date + '" required></div>' +
      (e ? (e.rec ? '<p class="lc-note mut">반복으로 만든 기록이에요. 앞으로의 금액·날짜는 ‘반복·할부’ 탭에서 고쳐요.</p>' : e.inst ? '<p class="lc-note mut">할부로 나눠 만든 기록이에요. ‘반복·할부’ 탭에서 모아 볼 수 있어요.</p>' : '') :
        '<div class="sheet__two lg-plan"><div class="field"><label for="ledger-inst">할부</label><select id="ledger-inst"' + (tab === 'out' ? '' : ' disabled') + '><option value="1">일시불</option>' + [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map(function (k) { return '<option value="' + k + '">' + k + '개월</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="ledger-rep">반복</label><select id="ledger-rep"><option value="">안 함</option>' + Object.keys(REC_FREQ).map(function (k) { return '<option value="' + k + '"' + (ui.ledgerPresetRep === k ? ' selected' : '') + '>' + REC_FREQ[k] + '</option>'; }).join('') + '</select></div></div>') +
      '<div class="sheet__actions"><button type="submit" class="btn btn--primary">저장</button>' +
      (e ? '<button type="button" class="btn btn--danger" data-action="ledger-delete">삭제</button>' : '') + '</div></form>';
    sheet.hidden = false;
    // 새 기록은 바로 금액부터, 수정은 키보드가 먼저 뜨지 않게 제목에 초점을 둔다
    var first = e || d ? $('#ledger-form-title') : $('#ledger-amount');
    if (first) first.focus({ preventScroll: true });
  }
  function openLedgerForm(id, date) {
    ui.ledgerForm = id || 'new';
    ui.ledgerNewDate = !id && date ? date : '';
    ui.lfEdit = false;
    if (!id) ui.ledgerType = ui.ledgerPresetRep ? ui.ledgerType || 'out' : 'out';
    // 뒤로 가기(안드로이드 버튼·스와이프)로 입력 창만 닫히도록 기록을 하나 쌓는다
    try { window.history.pushState({ view: 'ledger', sheet: true }, ''); } catch (e) { /* ignore */ }
    renderLedgerSheet();
  }
  // 저장·삭제·닫기 뒤에 시트용 기록을 걷어낸다 → 다음 뒤로 가기가 바로 이전 화면으로 간다
  function dropSheetHistory() {
    if (window.history.state && window.history.state.sheet) { sheetPopSilently = true; window.history.back(); }
  }
  var sheetPopSilently = false;
  function closeLedgerForm(fromHistory) {
    // 입력 중에 분류 편집을 열었다면 닫기는 입력 화면으로 돌아간다
    if (ui.ledgerForm === 'cats' && ui.ledgerReturn) { lcBack(); return; }
    var back = ui.ledgerForm && ['new', 'cats', 'import'].indexOf(ui.ledgerForm) === -1 ? ui.ledgerForm : null;
    ui.ledgerForm = null; ui.ledgerReturn = null; ui.ledgerDraft = null; ui.lcEdit = null; ui.lcDel = null; ui.imp = null; ui.ledgerPresetRep = '';
    if (!fromHistory) dropSheetHistory();
    renderLedgerSheet();
    var target = back ? document.querySelector('[data-focus-key="ledger:' + back + '"]') : $('#ledger-fab');
    if (target) target.focus({ preventScroll: true });
  }
  function submitLedgerForm(form) {
    var f = readLedgerForm(form);
    var text = f.text.trim();
    var amountEl = $('#ledger-amount');
    var pp = parsePrice(f.amount);
    if (!pp.ok) { showToast('금액은 숫자로 적어 주세요. 예: 9000, 9천원'); amountEl.focus(); return; }
    var amount = pp.value;
    if (amount === null && text) {
      var line = parseItemLine(text);
      if (line && line.price) { amount = line.price; text = line.name; }
    }
    if (!amount) { showToast('금액을 입력하세요.'); amountEl.focus(); return; }
    var date = f.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { showToast('날짜를 골라 주세요.'); $('#ledger-date').focus(); return; }
    var type = f.tab === 'in' ? 'in' : 'out';
    var cats = catsForTab(f.tab);
    var cat = cats.some(function (c) { return c.name === f.cat; }) ? f.cat : (cats.length ? cats[0].name : '기타');
    var who = String(f.who || '').slice(0, 12);
    var pay = String(f.pay || '').slice(0, LP_NAME_MAX);
    var e = ui.ledgerForm === 'new' ? null : findEntry(ui.ledgerForm);
    var repEl = $('#ledger-rep'), instEl = $('#ledger-inst');
    var repF = !e && repEl ? repEl.value : '', months = !e && instEl && !instEl.disabled ? parseInt(instEl.value, 10) || 1 : 1;
    if (repF || months > 1) {
      f.date = date;
      if (repF) addRecFromForm(f, amount, text, cat, who, pay, repF); else addInstFromForm(f, amount, text, cat, who, pay, months);
      ui.ledgerForm = null; ui.ledgerPresetRep = '';
      dropSheetHistory(); commit(); runLedgerAuto();
      act('ledger', '가계부 ' + (repF ? REC_FREQ[repF] + ' 반복' : months + '개월 할부') + ': ' + (text || cat) + ' ' + formatWon(amount));
      showToast(repF ? REC_FREQ[repF] + ' 반복으로 등록했어요. 날짜가 되면 자동으로 기록돼요.' : months + '개월 할부로 등록했어요. 매달 ' + formatWon(Math.floor(amount / months)) + '씩 기록돼요.');
      return;
    }
    var data = { id: e ? e.id : uid(), date: date, type: type, amount: amount, cat: cat, text: text.slice(0, LEDGER_TEXT_MAX), who: who, pay: pay, t: e ? e.t : Date.now(), src: e ? e.src || '' : '', rec: e ? e.rec || '' : '', inst: e ? e.inst || '' : '' };
    if (e) Object.keys(data).forEach(function (k) { e[k] = data[k]; });
    else state.ledger.push(data);
    ui.ledgerForm = null;
    ui.ledgerMonth = date.slice(0, 7);
    ui.ledgerDay = date;
    dropSheetHistory();
    commit();
    var label = (text || cat) + ' ' + formatWon(amount);
    act('ledger', '가계부 ' + (e ? '수정: ' : (type === 'in' ? '수입: ' : '지출: ')) + label);
    showToast((e ? '수정했어요: ' : '기록했어요: ') + label);
    var back = e ? document.querySelector('[data-focus-key="ledger:' + e.id + '"]') : $('#ledger-fab');
    if (back) back.focus({ preventScroll: true });
  }
  function deleteLedgerEntry(id) {
    var idx = -1;
    for (var i = 0; i < state.ledger.length; i++) if (state.ledger[i].id === id) idx = i;
    if (idx === -1) return;
    var removed = state.ledger.splice(idx, 1)[0];
    ui.ledgerForm = null;
    dropSheetHistory();
    commit();
    act('ledger', '가계부 삭제: ' + (removed.text || removed.cat) + ' ' + formatWon(removed.amount));
    showToast('기록을 지웠어요.', function () {
      if (findEntry(removed.id)) return;
      state.ledger.splice(Math.min(idx, state.ledger.length), 0, removed);
      commit();
      showToast('되돌렸어요.');
    });
  }
  /* ---------- 달별 예산 ----------
     그달에 적은 금액이 그달 예산이다(months: { 'YYYY-MM': 원 }, 0 = 그달 예산 없음).
     적지 않은 달은 그 전에 가장 최근에 적은 달의 금액을 이어서 쓰고, 그것도 없으면 예전 방식의 기본 금액(budget)을 쓴다.
     어느 달을 고쳐도 다른 달에 적어 둔 금액은 그대로다. 한 달 예산(budgetFrom)과 분류별 예산(bFrom)이 같은 규칙.
     (잠깐 있었던 '이 달만'(budgetOnly · bOnly)은 읽을 때 같은 결과가 나오도록 달별 금액으로 옮긴다) */
  function normalizeMonthMap(m) {
    var out = {};
    if (!m || typeof m !== 'object' || Array.isArray(m)) return out;
    Object.keys(m).filter(function (k) { return /^\d{4}-\d{2}$/.test(k) && typeof m[k] === 'number' && isFinite(m[k]) && m[k] >= 0; })
      .sort().slice(-240).forEach(function (k) { out[k] = Math.min(Math.round(m[k]), PRICE_MAX); });
    return out;
  }
  function planned(base, from, m) {
    var v = base || 0;
    Object.keys(from || {}).sort().forEach(function (k) { if (k <= m) v = from[k]; });
    return v;
  }
  function nextMonthOf(m) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) + 1; if (mo > 12) { mo = 1; y++; } return y + '-' + (mo < 10 ? '0' : '') + mo; }
  // '이 달만' 값을 달별 금액으로: 그달은 그 금액, 다음 달(따로 적은 게 없으면)은 원래 이어지던 금액
  function foldOnly(base, from, only) {
    var f = normalizeMonthMap(from), o = normalizeMonthMap(only);
    Object.keys(o).sort().forEach(function (m) {
      var n = nextMonthOf(m), restore = planned(base, f, n);
      f[m] = o[m];
      if (!Object.prototype.hasOwnProperty.call(f, n) && !Object.prototype.hasOwnProperty.call(o, n)) f[n] = restore;
    });
    return normalizeMonthMap(f);
  }
  function monthBudget(m) { return planned(state.budget, state.budgetFrom, m); }
  function catBudget(c, m) { return planned(c.budget, c.bFrom, m); }
  function setMonthBudget(obj, key, m, v) { var f = obj[key] = normalizeMonthMap(obj[key]); f[m] = v; }
  function bMonth(m) { return parseInt(m.slice(5, 7), 10) + '월'; }
  function saveBudget(clear) {
    var input = $('#ledger-budget-input'), m = ledgerMonth();
    var pp = parsePrice(clear ? '' : input.value);
    if (!pp.ok) { showToast('예산은 숫자로 적어 주세요.'); input.focus(); return; }
    var v = pp.value || 0;
    setMonthBudget(state, 'budgetFrom', m, v);
    ui.budgetEdit = false;
    commit();
    var msg = v ? bMonth(m) + ' 예산을 ' + formatWon(v) + '으로 정했어요.' : bMonth(m) + ' 예산을 없앴어요.';
    act('ledger', '가계부 ' + msg);
    showToast(msg);
  }
  function saveCatBudget(fm, clear) {
    var m = ledgerMonth(), cid = fm.dataset.cbForm || (fm.elements.cat && fm.elements.cat.value);
    var cb = ownCats().filter(function (x) { return x.id === cid; })[0]; if (!cb) return;
    if (!clear && !String(fm.elements.amount.value).trim()) clear = true; // 비우고 저장 = 예산 없음
    var pb = clear ? { ok: true, value: 0 } : parsePrice(fm.elements.amount.value);
    if (!clear && (!pb.ok || !pb.value)) { showToast('예산을 숫자로 적어 주세요.'); fm.elements.amount.focus(); return; }
    setMonthBudget(cb, 'bFrom', m, pb.value || 0);
    ui.cbEdit = null; commit();
    var msg = '‘' + cb.name + '’ ' + bMonth(m) + (clear ? ' 예산을 없앴어요.' : ' 예산 ' + formatWon(pb.value));
    act('ledger', '분류 예산: ' + msg);
    showToast(msg);
  }

  // 자주 쓰는 내역
  function lfUse(id) {
    var f = null; (state.ledgerFavs || []).forEach(function (x) { if (x.id === id) f = x; });
    var form = $('#ledger-form'); if (!f || !form) return;
    var tab = f.type === 'in' ? 'in' : (catOf(f.cat, 'out') || {}).excl ? 'move' : 'out';
    var t = form.querySelector('input[name="type"][value="' + tab + '"]'); if (t) t.checked = true;
    $('#ledger-cat-grid').innerHTML = ledgerCatGrid(tab, f.cat);
    if (f.amount) $('#ledger-amount').value = formatNumber(f.amount);
    if (f.text) $('#ledger-text').value = f.text;
    if (f.pay) {
      var p = form.querySelector('input[name="pay"][value="' + cssEsc(f.pay) + '"]');
      if (!p) { $('#ledger-pay-chips').insertAdjacentHTML('afterbegin', ledgerChips('pay', [f.pay], f.pay)); } else p.checked = true;
    }
    var save = form.querySelector('[type="submit"]'); if (save) save.focus();
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function lfSave() {
    var form = $('#ledger-form'); if (!form) return;
    var f = readLedgerForm(form), pp = parsePrice(f.amount);
    var text = f.text.trim();
    if (!text && !(pp.ok && pp.value)) { showToast('내용이나 금액을 먼저 적어 주세요.'); return; }
    state.ledgerFavs = (state.ledgerFavs || []).slice();
    if (state.ledgerFavs.length >= 20) { showToast('자주 쓰는 내역은 20개까지예요. 편집에서 하나 지워 주세요.'); return; }
    state.ledgerFavs.push({ id: uid(), text: text.slice(0, LEDGER_TEXT_MAX), amount: pp.ok && pp.value ? pp.value : 0, type: f.tab === 'in' ? 'in' : 'out', cat: f.cat, pay: f.pay });
    commit(); $('#lf-box').innerHTML = ledgerFavRow();
    showToast('⭐ 자주 쓰는 내역에 저장했어요.');
  }

  /* ---------- 분류 · 결제수단 편집 ---------- */
  function lcCount(c) { var n = 0; state.ledger.forEach(function (e) { if (e.cat === c.name && e.type === c.type) n++; }); return n; }
  function lcFormHtml(c) {
    var isNew = !c, cur = c || { name: '', icon: 'tag', color: LC_COLORS[(ledgerCats().length * 5) % LC_COLORS.length], excl: false, type: ui.lcTab === 'in' ? 'in' : 'out' };
    var id = isNew ? 'new' : c.id;
    return '<form class="lc-form" data-lc-form="' + escapeHtml(id) + '">' +
      '<div class="field"><label for="lc-name-' + escapeHtml(id) + '">이름</label><input type="text" id="lc-name-' + escapeHtml(id) + '" name="name" maxlength="' + LC_NAME_MAX + '" value="' + escapeHtml(cur.name) + '" autocomplete="off" placeholder="예: 반려동물" required></div>' +
      '<fieldset class="chips-field"><legend>색</legend><div class="lc-colors">' + LC_COLORS.map(function (col) {
        return '<label class="lc-color"><input type="radio" name="color" value="' + col + '"' + (col.toLowerCase() === cur.color.toLowerCase() ? ' checked' : '') + '><span style="background:' + col + '" aria-label="' + col + '"></span></label>';
      }).join('') + '</div></fieldset>' +
      '<fieldset class="chips-field"><legend>아이콘</legend><div class="lc-icons">' + Object.keys(LC_ICONS).map(function (k) {
        return '<label class="lc-iconpick"><input type="radio" name="icon" value="' + k + '"' + (k === cur.icon ? ' checked' : '') + '><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + LC_ICONS[k] + '"/></svg></span></label>';
      }).join('') + '</div></fieldset>' +
      (cur.type === 'out' ? '<label class="lc-excl"><input type="checkbox" name="excl"' + (cur.excl ? ' checked' : '') + '> 지출 합계에서 빼기 <small class="mut">(저축·카드대금처럼 돈이 옮겨 가는 것, 입력의 ‘이체·저축’ 탭에 보여요)</small></label>' : '') +
      '<div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="lc-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">' + (isNew ? '추가' : '저장') + '</button></div></form>';
  }
  function lcEditorHtml() {
    var tab = ['in', 'pay', 'who'].indexOf(ui.lcTab) !== -1 ? ui.lcTab : 'out';
    var head = '<div class="sheet__panel lc-editor" role="dialog" aria-modal="true" aria-labelledby="lc-title"><span class="sheet__handle" aria-hidden="true"></span>' +
      '<div class="sheet__head">' + (ui.ledgerReturn ? '<button type="button" class="icon-btn" data-action="lc-back" aria-label="입력으로 돌아가기">' + svgIcon('back', 20) + '</button>' : '') +
      '<h2 id="lc-title" tabindex="-1">분류·결제·누가 편집</h2><button type="button" class="icon-btn" data-action="ledger-close" aria-label="닫기">' + svgIcon('close', 20) + '</button></div>' +
      '<div class="seg seg--4">' + [['out', '지출 ' + catsOf('out').length], ['in', '수입 ' + catsOf('in').length], ['pay', '결제 ' + ledgerPays().length], ['who', '누가 ' + ledgerWho().length]].map(function (t) {
        return '<button type="button" class="seg__btn' + (tab === t[0] ? ' is-on' : '') + '" data-action="lc-tab" data-tab="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</div>';
    var body = '';
    if (tab === 'pay' || tab === 'who') {
      var pays = tab === 'who' ? ledgerWho() : ledgerPays(), kd = ' data-kind="' + tab + '"';
      body = '<p class="lc-note mut">' + (tab === 'who' ? '기록할 때 고르는 사람이에요. ‘함께’는 항상 있어요. 이름을 바꾸면 이미 적힌 기록도 같이 바뀌어요.' : '카드 이름을 넣으면 카드별로 모아 볼 수 있어요. 이름을 바꾸면 이미 적힌 기록도 같이 바뀌어요.') + '</p><ul class="lc-list">' + pays.map(function (p, i) {
        return '<li class="lc-row"><span class="lc-row__name">' + escapeHtml(p) + '</span>' +
          '<button type="button" class="lc-btn" data-action="lp-move"' + kd + ' data-i="' + i + '" data-by="-1" aria-label="' + escapeHtml(p) + ' 위로"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button type="button" class="lc-btn" data-action="lp-move"' + kd + ' data-i="' + i + '" data-by="1" aria-label="' + escapeHtml(p) + ' 아래로"' + (i === pays.length - 1 ? ' disabled' : '') + '>▼</button>' +
          '<button type="button" class="lc-btn" data-action="lp-rename"' + kd + ' data-i="' + i + '" aria-label="' + escapeHtml(p) + ' 이름 바꾸기">✎</button>' +
          '<button type="button" class="lc-btn lc-btn--del" data-action="lp-del"' + kd + ' data-i="' + i + '" aria-label="' + escapeHtml(p) + ' 삭제"' + (tab === 'pay' && pays.length < 2 ? ' disabled' : '') + '>🗑</button></li>';
      }).join('') + '</ul><button type="button" class="lc-add" data-action="lp-add"' + kd + '>＋ ' + (tab === 'who' ? '사람' : '결제수단') + ' 추가</button>';
    } else {
      var cats = catsOf(tab);
      body = '<p class="lc-note mut">이름을 바꾸면 이미 적힌 기록도 같이 바뀌어요. ▲▼로 순서를 바꿔요.</p><ul class="lc-list">' + cats.map(function (c, i) {
        if (ui.lcEdit === c.id) return '<li class="lc-row is-editing">' + lcFormHtml(c) + '</li>';
        var del = ui.lcDel === c.id ? lcDelHtml(c) : '';
        return '<li class="lc-row">' + lcIcon(c, 32) + '<span class="lc-row__name">' + escapeHtml(c.name) + (c.excl ? '<span class="lc-badge">합계 제외</span>' : '') + '</span>' +
          '<button type="button" class="lc-btn" data-action="lc-move" data-id="' + escapeHtml(c.id) + '" data-by="-1" aria-label="' + escapeHtml(c.name) + ' 위로"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button type="button" class="lc-btn" data-action="lc-move" data-id="' + escapeHtml(c.id) + '" data-by="1" aria-label="' + escapeHtml(c.name) + ' 아래로"' + (i === cats.length - 1 ? ' disabled' : '') + '>▼</button>' +
          '<button type="button" class="lc-btn" data-action="lc-edit" data-id="' + escapeHtml(c.id) + '" aria-label="' + escapeHtml(c.name) + ' 고치기">✎</button>' +
          '<button type="button" class="lc-btn lc-btn--del" data-action="lc-del" data-id="' + escapeHtml(c.id) + '" aria-label="' + escapeHtml(c.name) + ' 삭제"' + (cats.length < 2 ? ' disabled' : '') + '>🗑</button>' + del + '</li>';
      }).join('') + '</ul>' + (ui.lcEdit === 'new' ? '<div class="lc-row is-editing">' + lcFormHtml(null) + '</div>' : '<button type="button" class="lc-add" data-action="lc-edit" data-id="new">＋ 분류 추가</button>');
    }
    return head + body + '</div>';
  }
  function lcDelHtml(c) {
    var others = catsOf(c.type).filter(function (x) { return x.id !== c.id; });
    var n = lcCount(c), def = others.filter(function (x) { return x.name === '기타'; })[0] || others[0];
    return '<div class="lc-del" role="alertdialog" aria-label="' + escapeHtml(c.name) + ' 삭제"><p>‘' + escapeHtml(c.name) + '’ 분류로 적힌 기록이 <b>' + n + '건</b> 있어요. 어디로 옮길까요?</p>' +
      '<label class="visually-hidden" for="lc-del-to">옮길 분류</label><select id="lc-del-to">' + others.map(function (x) { return '<option value="' + escapeHtml(x.name) + '"' + (x === def ? ' selected' : '') + '>' + escapeHtml(x.name) + '</option>'; }).join('') + '</select>' +
      '<div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="lc-del-cancel">취소</button><button type="button" class="btn btn--small btn--danger" data-action="lc-del-go" data-id="' + escapeHtml(c.id) + '">옮기고 삭제</button></div></div>';
  }
  function openLcEditor(fromForm, editId) {
    var form = $('#ledger-form');
    if (fromForm && form) {
      var f = readLedgerForm(form); f.form = ui.ledgerForm; ui.ledgerDraft = f; ui.ledgerReturn = ui.ledgerForm;
      ui.lcTab = f.tab === 'in' ? 'in' : 'out';
    } else if (!ui.ledgerForm) {
      try { window.history.pushState({ view: 'ledger', sheet: true }, ''); } catch (e) { /* ignore */ }
    }
    ui.ledgerForm = 'cats'; ui.lcEdit = editId || null; ui.lcDel = null;
    if (editId && editId !== 'new') { var c = ledgerCats().filter(function (x) { return x.id === editId; })[0]; if (c) ui.lcTab = c.type; }
    renderLedgerSheet(true);
    var t = editId ? document.querySelector('.lc-form input[name="name"]') : $('#lc-title');
    if (t) t.focus({ preventScroll: true });
  }
  function lcBack() {
    ui.ledgerForm = ui.ledgerReturn; ui.ledgerReturn = null; ui.lcEdit = null; ui.lcDel = null;
    if (ui.ledgerForm !== 'new' && !findEntry(ui.ledgerForm)) ui.ledgerForm = 'new';
    if (ui.ledgerDraft) ui.ledgerDraft.form = ui.ledgerForm;
    renderLedgerSheet(true);
  }
  function lcRerender(focusSel) {
    renderLedgerSheet(true);
    var t = focusSel ? document.querySelector(focusSel) : null; if (t) t.focus({ preventScroll: true });
  }
  function renameInEntries(type, from, to) {
    state.ledger.forEach(function (e) { if (e.type === type && e.cat === from) e.cat = to; });
    (state.ledgerFavs || []).forEach(function (f) { if (f.type === type && f.cat === from) f.cat = to; });
  }
  function submitLcForm(form) {
    var id = form.dataset.lcForm, name = String(form.elements.name.value || '').trim().slice(0, LC_NAME_MAX);
    var color = (form.querySelector('input[name="color"]:checked') || {}).value || '#BDBDBD';
    var icon = (form.querySelector('input[name="icon"]:checked') || {}).value || 'tag';
    var exclEl = form.querySelector('input[name="excl"]');
    if (!name) { showToast('분류 이름을 적어 주세요.'); form.elements.name.focus(); return; }
    var cats = ownCats();
    var c = id === 'new' ? null : cats.filter(function (x) { return x.id === id; })[0];
    var type = c ? c.type : (ui.lcTab === 'in' ? 'in' : 'out');
    if (cats.some(function (x) { return x.type === type && x.name === name && x !== c; })) { showToast('‘' + name + '’ 분류가 이미 있어요.'); form.elements.name.focus(); return; }
    if (c) {
      var old = c.name;
      if (old !== name) renameInEntries(type, old, name);
      c.name = name; c.color = color; c.icon = icon; c.excl = type === 'out' && !!(exclEl && exclEl.checked);
      act('ledger', '가계부 분류 수정: ' + (old !== name ? old + ' → ' : '') + name);
    } else {
      cats.push({ id: uid(), name: name, type: type, icon: icon, color: color, excl: type === 'out' && !!(exclEl && exclEl.checked) });
      act('ledger', '가계부 분류 추가: ' + name);
    }
    ui.lcEdit = null; commit(); lcRerender('#lc-title');
    showToast(c ? '분류를 고쳤어요.' : '‘' + name + '’ 분류를 추가했어요.');
  }
  function lcMove(id, by) {
    var cats = ownCats(), c = cats.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var same = cats.filter(function (x) { return x.type === c.type; }), i = same.indexOf(c), j = i + by;
    if (j < 0 || j >= same.length) return;
    var a = cats.indexOf(c), b = cats.indexOf(same[j]);
    cats[a] = same[j]; cats[b] = c;
    commit(); lcRerender('[data-action="lc-move"][data-id="' + cssEsc(id) + '"][data-by="' + by + '"]');
  }
  function lcDelete(id, to) {
    var before = JSON.parse(JSON.stringify(ownCats())), cats = ownCats(), c = cats.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var moved = [];
    state.ledger.forEach(function (e) { if (e.type === c.type && e.cat === c.name) { moved.push(e.id); e.cat = to; } });
    (state.ledgerFavs || []).forEach(function (f) { if (f.type === c.type && f.cat === c.name) f.cat = to; });
    state.ledgerCats = cats.filter(function (x) { return x !== c; });
    ui.lcDel = null; commit(); lcRerender('#lc-title');
    act('ledger', '가계부 분류 삭제: ' + c.name + (moved.length ? ' (' + moved.length + '건 → ' + to + ')' : ''));
    showToast('‘' + c.name + '’ 분류를 지웠어요.' + (moved.length ? ' ' + moved.length + '건은 ‘' + to + '’로 옮겼어요.' : ''), function () {
      state.ledgerCats = before;
      state.ledger.forEach(function (e) { if (moved.indexOf(e.id) !== -1) e.cat = c.name; });
      commit(); if (ui.ledgerForm === 'cats') lcRerender(); showToast('되돌렸어요.');
    });
  }
  // 결제수단(pay)과 누가(who) 목록은 같은 방식으로 고친다
  function lpList(kind) { return (kind === 'who' ? ledgerWho() : ledgerPays()).slice(); }
  function lpSet(kind, arr) { if (kind === 'who') state.ledgerWho = arr; else state.ledgerPays = arr; }
  function lpAdd(kind) {
    var isWho = kind === 'who', max = isWho ? 12 : LP_NAME_MAX;
    var name = String(window.prompt(isWho ? '사람 이름 (예: 이도, 할머니)' : '결제수단 이름 (예: 현대카드 M, 신한체크)', '') || '').trim().slice(0, max);
    if (!name || (isWho && name === '함께')) return null;
    var list = lpList(kind);
    if (isWho && list.length >= 10) { showToast('누가는 10명까지예요.'); return null; }
    if (list.indexOf(name) === -1) { list.push(name); lpSet(kind, list); commit(); act('ledger', (isWho ? '누가 추가: ' : '결제수단 추가: ') + name); }
    return name;
  }
  function lpRename(kind, i) {
    var list = lpList(kind), old = list[i], field = kind === 'who' ? 'who' : 'pay'; if (!old) return;
    var name = String(window.prompt(kind === 'who' ? '사람 이름' : '결제수단 이름', old) || '').trim().slice(0, kind === 'who' ? 12 : LP_NAME_MAX);
    if (!name || name === old || name === '함께') return;
    if (list.indexOf(name) !== -1) { showToast('같은 이름이 이미 있어요.'); return; }
    list[i] = name; lpSet(kind, list);
    [state.ledger, state.ledgerFavs || [], state.ledgerRecs || [], state.ledgerInst || []].forEach(function (arr) { arr.forEach(function (x) { if (x[field] === old) x[field] = name; }); });
    commit(); lcRerender('#lc-title');
  }
  function lpDel(kind, i) {
    var before = lpList(kind), list = before.slice(), p = list.splice(i, 1)[0]; if (!p) return;
    lpSet(kind, list); commit(); lcRerender('#lc-title');
    showToast('‘' + p + '’를 목록에서 뺐어요. 이미 적힌 기록은 그대로예요.', function () { lpSet(kind, before); commit(); if (ui.ledgerForm === 'cats') lcRerender(); });
  }
  function lpMove(kind, i, by) {
    var list = lpList(kind), j = i + by; if (j < 0 || j >= list.length) return;
    var t = list[i]; list[i] = list[j]; list[j] = t; lpSet(kind, list); commit(); lcRerender('[data-action="lp-move"][data-kind="' + kind + '"][data-i="' + j + '"][data-by="' + by + '"]');
  }

  /* ---------- CSV 가져오기 (위플 등 다른 가계부의 내보내기 파일) ---------- */
  function parseCsv(text) {
    var first = text.split(/\r?\n/, 1)[0] || '';
    var delim = [',', '\t', ';'].sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
    var rows = [], row = [], field = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = ''; rows.push(row); row = [];
      } else field += ch;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }
  var CSV_COLS = {
    date: /^(날짜|일자|일시|거래일|거래일자|거래일시|사용일|사용일자|사용일시|이용일|이용일자|이용일시|승인일|승인일자|date|datetime)$/i,
    time: /^(시간|시각|거래시간|이용시간|time)$/i,
    type: /^(구분|타입|유형|종류|수입지출|수입\/지출|입출금|거래구분|type)$/i,
    cat: /^(분류|카테고리|대분류|항목|category)$/i,
    sub: /^(소분류|하위분류|세부분류|subcategory)$/i,
    text: /^(내용|내역|사용처|가맹점|가맹점명|이용가맹점|적요|거래처|상호|title|description)$/i,
    memo: /^(메모|비고|note|notes|memo)$/i,
    amount: /^(금액|원화금액|사용금액|거래금액|이용금액|결제금액|amount|krw)$/i,
    inAmt: /^(수입|입금|입금액|수입금액)$/i,
    outAmt: /^(지출|출금|출금액|지출금액)$/i,
    pay: /^(결제수단|자산|결제|계좌|카드|수단|출금계좌|결제방법|payment|account)$/i
  };
  function csvHeaderMap(row) {
    var map = {};
    row.forEach(function (h, i) {
      var k = String(h || '').replace(/^\uFEFF/, '').replace(/\(.*?\)|\[.*?\]/g, '').replace(/\s+/g, '').trim();
      Object.keys(CSV_COLS).forEach(function (key) { if (map[key] === undefined && CSV_COLS[key].test(k)) map[key] = i; });
    });
    return map;
  }
  function csvDate(s) {
    s = String(s || '').trim(); if (!s) return null;
    var m = /^(\d{4})[.\-\/년\s]+(\d{1,2})[.\-\/월\s]+(\d{1,2})/.exec(s) || /^(\d{4})(\d{2})(\d{2})/.exec(s);
    var y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})/.exec(s))) { y = +m[3]; mo = +m[1]; d = +m[2]; if (y < 100) y += 2000; }
    else return null;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
    var tm = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s.slice(8));
    return { iso: y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d, h: tm ? +tm[1] : null, mi: tm ? +tm[2] : null };
  }
  function csvNum(s) {
    var t = String(s || '').replace(/[,\s원₩]/g, '');
    if (/^\(.*\)$/.test(t)) t = '-' + t.slice(1, -1);
    var n = parseFloat(t); return isFinite(n) ? n : null;
  }
  function analyzeCsv(text, fileName) {
    var rows = parseCsv(text.replace(/^\uFEFF/, ''));
    var hi = -1, map = null;
    for (var i = 0; i < Math.min(rows.length, 15); i++) {
      var mm = csvHeaderMap(rows[i]);
      if (mm.date !== undefined && (mm.amount !== undefined || mm.inAmt !== undefined || mm.outAmt !== undefined)) { hi = i; map = mm; break; }
    }
    if (hi === -1) return { error: '날짜·금액 줄(머리글)을 찾지 못했어요. 첫 줄에 ‘날짜’, ‘금액’ 같은 이름이 있는 CSV인지 확인해 주세요.', fileName: fileName };
    var get = function (r, k) { return map[k] === undefined ? '' : String(r[map[k]] === undefined ? '' : r[map[k]]).trim(); };
    var inNames = {}; catsOf('in').forEach(function (c) { inNames[c.name] = true; });
    var out = [], bad = 0;
    rows.slice(hi + 1).forEach(function (r, n) {
      var dt = csvDate(get(r, 'date'));
      if (!dt) { bad++; return; }
      if (dt.h === null && map.time !== undefined) { var tm = /(\d{1,2}):(\d{2})/.exec(get(r, 'time')); if (tm) { dt.h = +tm[1]; dt.mi = +tm[2]; } }
      var amt = map.amount !== undefined ? csvNum(get(r, 'amount')) : null;
      var kind = '', typ = get(r, 'type');
      if (amt === null || amt === 0) {
        var a1 = csvNum(get(r, 'inAmt')), a2 = csvNum(get(r, 'outAmt'));
        if (a1) { amt = a1; kind = 'in'; } else if (a2) { amt = a2; kind = 'out'; }
      }
      if (!amt) { bad++; return; }
      if (/수입|입금|income/i.test(typ)) kind = 'in';
      else if (/이체|저축|transfer/i.test(typ)) kind = 'move';
      else if (/지출|출금|사용|expense/i.test(typ)) kind = 'out';
      var cat = get(r, 'cat') || get(r, 'sub');
      if (!kind) kind = amt > 0 && inNames[cat] ? 'in' : 'out';
      var text = get(r, 'text'), memo = get(r, 'memo');
      if (!text) text = memo || get(r, 'sub'); else if (memo && memo !== text) text += ' · ' + memo;
      var base = dateOf(dt.iso); if (dt.h !== null) base.setHours(dt.h, dt.mi || 0, 0, 0); else base.setHours(12, 0, 0, 0);
      out.push({ date: dt.iso, kind: kind, amount: Math.min(Math.round(Math.abs(amt)), PRICE_MAX), cat: cat.slice(0, LC_NAME_MAX), text: text.slice(0, LEDGER_TEXT_MAX), pay: get(r, 'pay').slice(0, LP_NAME_MAX), t: base.getTime() + n });
    });
    return withRaw(finishAnalyze(out, bad, fileName), out, bad);
  }
  function withRaw(res, out, bad) {
    var ds = out.map(function (x) { return x.date; }).sort();
    res.raw = out; res.rawBad = bad; res.allFrom = ds[0] || ''; res.allTo = ds[ds.length - 1] || ''; res.rangeFrom = res.allFrom; res.rangeTo = res.allTo;
    res.catMode = 'etc'; res.who = '';
    return res;
  }
  function impRange(from, to) {
    var imp = ui.imp; if (!imp || !imp.raw) return;
    var rows = imp.raw.filter(function (x) { return (!from || x.date >= from) && (!to || x.date <= to); });
    var res = finishAnalyze(rows, imp.rawBad, imp.fileName);
    ['raw', 'rawBad', 'allFrom', 'allTo', 'sq', 'catMode', 'who'].forEach(function (k) { res[k] = imp[k]; });
    res.rangeFrom = from; res.rangeTo = to; ui.imp = res;
  }
  function importBatches() {
    var b = {};
    state.ledger.forEach(function (e) { if (e.src) { var x = b[e.src] || (b[e.src] = { id: e.src, n: 0, from: e.date, to: e.date }); x.n++; if (e.date < x.from) x.from = e.date; if (e.date > x.to) x.to = e.date; } });
    return Object.keys(b).map(function (k) { return b[k]; }).sort(function (a, c) { return a.id < c.id ? 1 : -1; });
  }
  function importPanelHtml() {
    var imp = ui.imp;
    var html = '<div class="sheet__panel lg-imp" role="dialog" aria-modal="true" aria-labelledby="imp-title"><span class="sheet__handle" aria-hidden="true"></span>' +
      '<div class="sheet__head"><h2 id="imp-title" tabindex="-1">기록 가져오기</h2><button type="button" class="icon-btn" data-action="ledger-close" aria-label="닫기">' + svgIcon('close', 20) + '</button></div>';
    if (imp && imp.loading) return html + '<p class="lc-note">‘' + escapeHtml(imp.fileName) + '’ 여는 중…</p></div>';
    if (imp && imp.sq && !imp.rows) return html + sqMapHtml() + '</div>';
    if (!imp || imp.error) {
      html += '<p class="lc-note">위플 가계부 등에서 내보낸 <b>CSV 파일</b>이나 백업 <b>SQLite 파일</b>(.sqlite · .db)을 고르면, 넣기 전에 몇 건이 들어갈지 먼저 보여 드려요. 날짜·금액·분류·내용·결제수단 칸을 알아서 찾아요.</p>' +
        (imp && imp.error ? '<p class="lg-imp__err">' + escapeHtml(imp.fileName || '') + ': ' + escapeHtml(imp.error) + '</p>' : '') +
        '<label class="btn btn--primary lg-imp__pick">CSV · SQLite 파일 고르기<input type="file" id="ledger-csv" hidden></label>';
      var bs = importBatches();
      if (bs.length) html += '<div class="lg-imp__past"><p class="mut">가져온 기록</p>' + bs.map(function (b) {
        return '<div class="lg-imp__batch"><span>' + b.n + '건 · ' + b.from.replace(/-/g, '.') + ' ~ ' + b.to.replace(/-/g, '.') + '</span><button type="button" class="btn btn--small btn--danger" data-action="imp-undo" data-src="' + escapeHtml(b.id) + '">모두 지우기</button></div>';
      }).join('') + '</div>';
      return html + '</div>';
    }
    var nIn = 0, nOut = 0, nMove = 0, sIn = 0, sOut = 0;
    imp.rows.forEach(function (x) { if (x.kind === 'in') { nIn++; sIn += x.amount; } else if (x.kind === 'move') nMove++; else { nOut++; sOut += x.amount; } });
    var newOut = imp.newCats.filter(function (c) { return true; });
    html += '<p class="lc-note"><b>' + escapeHtml(imp.fileName) + '</b><br>' + (imp.from ? imp.from.replace(/-/g, '.') + ' ~ ' + imp.to.replace(/-/g, '.') : '') + '</p>' +
      (imp.raw ? '<div class="lg-imp__range"><span>기간</span><label class="visually-hidden" for="imp-from">시작</label><input type="date" id="imp-from" data-imp-range="from" value="' + (imp.rangeFrom || '') + '" min="' + imp.allFrom + '" max="' + imp.allTo + '"> ~ <label class="visually-hidden" for="imp-to">끝</label><input type="date" id="imp-to" data-imp-range="to" value="' + (imp.rangeTo || '') + '" min="' + imp.allFrom + '" max="' + imp.allTo + '"></div>' : '') +
      '<div class="lg-imp__sum"><div><b>' + formatNumber(imp.rows.length) + '건</b><span>넣을 기록</span></div><div><b>' + formatNumber(nOut) + '</b><span>지출 ' + formatWonShort(sOut) + '</span></div><div><b>' + formatNumber(nIn) + '</b><span>수입 ' + formatWonShort(sIn) + '</span></div>' + (nMove ? '<div><b>' + nMove + '</b><span>이체</span></div>' : '') + '</div>' +
      (imp.dup ? '<p class="lc-note mut">이미 있는 기록과 같은 ' + formatNumber(imp.dup) + '건은 빼요.</p>' : '') +
      (imp.bad ? '<p class="lc-note mut">날짜나 금액을 읽지 못한 ' + formatNumber(imp.bad) + '줄은 건너뛰어요.</p>' : '');
    if (newOut.length) {
      html += '<fieldset class="chips-field"><legend>없는 분류 ' + newOut.length + '개: ' + newOut.map(function (c) { return escapeHtml(c.name) + '(' + c.n + ')'; }).join(', ') + '</legend><div class="choices">' +
        ledgerChips('impcat', [{ value: 'etc', label: '기타로 넣기 (원래 분류는 내용에)' }, { value: 'new', label: '새 분류로 만들기' }], imp.catMode || 'etc') + '</div></fieldset>';
    }
    html += '<fieldset class="chips-field"><legend>누가 쓴 기록인가요?</legend><div class="choices">' + ledgerChips('impwho', ledgerWho().concat([{ value: '', label: '함께' }]), imp.who || '') + '</div></fieldset>';
    html += '<div class="lg-imp__prev"><p class="mut">미리 보기 (앞의 5건)</p><ul class="ledger-list">' + imp.rows.slice(0, 5).map(function (x) {
      return '<li class="lg-imp__row"><span>' + x.date.slice(2).replace(/-/g, '.') + '</span><span>' + escapeHtml(x.cat || '기타') + '</span><span class="lg-imp__tx">' + escapeHtml(x.text) + '</span><b>' + (x.kind === 'in' ? '+' : '−') + formatNumber(x.amount) + '</b></li>';
    }).join('') + '</ul></div>';
    html += '<div class="sheet__actions"><button type="button" class="btn btn--primary" data-action="imp-go"' + (imp.rows.length ? '' : ' disabled') + '>' + formatNumber(imp.rows.length) + '건 넣기</button>' + (imp.sq ? '<button type="button" class="btn" data-action="sq-back">칸 다시 고르기</button>' : '<button type="button" class="btn" data-action="imp-reset">다른 파일</button>') + '</div>';
    return html + '</div>';
  }
  function openImport() {
    if (!ui.ledgerForm) { try { window.history.pushState({ view: 'ledger', sheet: true }, ''); } catch (e) { /* ignore */ } }
    ui.ledgerForm = 'import'; ui.imp = null;
    renderLedgerSheet(true);
    var t = $('#imp-title'); if (t) t.focus({ preventScroll: true });
  }
  // 가져올 행 목록 → 이미 있는 기록과 같은 것(날짜·수입/지출·금액·내용)은 그만큼 빼고, 없는 분류를 모은다
  function finishAnalyze(out, bad, fileName) {
    var have = {};
    state.ledger.forEach(function (e) { var k = e.date + '|' + e.type + '|' + e.amount + '|' + e.text; have[k] = (have[k] || 0) + 1; });
    var fresh = [], dup = 0;
    out.forEach(function (x) {
      var k = x.date + '|' + (x.kind === 'in' ? 'in' : 'out') + '|' + x.amount + '|' + x.text;
      if (have[k]) { have[k]--; dup++; } else fresh.push(x);
    });
    var newCats = {};
    fresh.forEach(function (x) {
      var type = x.kind === 'in' ? 'in' : 'out';
      if (!x.cat) return;
      if (!catOf(x.cat, type)) newCats[type + ':' + x.cat] = { name: x.cat, type: type, excl: x.kind === 'move', n: (newCats[type + ':' + x.cat] || { n: 0 }).n + 1 };
    });
    var dates = fresh.map(function (x) { return x.date; }).sort();
    return { fileName: fileName, rows: fresh, dup: dup, bad: bad, total: out.length, newCats: Object.keys(newCats).map(function (k) { return newCats[k]; }), from: dates[0] || '', to: dates[dates.length - 1] || '' };
  }

  /* ---------- SQLite 백업 파일 가져오기 (sql.js를 고를 때만 불러온다) ---------- */
  var SQLJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
  var sqlJsPromise = null, impDb = null;
  function loadSqlJs() {
    if (sqlJsPromise) return sqlJsPromise;
    sqlJsPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = SQLJS_BASE + 'sql-wasm.js';
      s.onload = function () { window.initSqlJs({ locateFile: function (f) { return SQLJS_BASE + f; } }).then(resolve, reject); };
      s.onerror = function () { reject(new Error('load')); };
      document.head.appendChild(s);
    }).catch(function (e) { sqlJsPromise = null; throw e; });
    return sqlJsPromise;
  }
  var SQ_FIELDS = [['date', '날짜', true], ['amount', '금액', true], ['type', '수입/지출 구분'], ['cat', '분류'], ['text', '내용'], ['memo', '메모'], ['pay', '결제수단']];
  var SQ_GUESS = {
    date: /^((deal|trade|trans|tx|use|pay|reg)?(date|datetime|datestring|time|timestamp|ymd|day|dt)|createdat|createdate|날짜|일자|일시|거래일|사용일)/,
    amount: /^(amount|amt|money|price|cost|value|sum|krw|금액|사용금액)/,
    type: /^(deposit|isdeposit|income|isincome|type|kind|inout|iotype|division|direction|구분|유형|종류|수입지출)/,
    cat: /^(category|cat|categoryid|catid|class|분류|카테고리|대분류)/,
    text: /^(title|text|content|contents|desc|description|merchant|store|place|item|subject|내용|내역|사용처|가맹점)/,
    memo: /^(memo|note|notes|comment|메모|비고)/,
    pay: /^(payment|pay|method|asset|account|card|wallet|assetid|accountid|결제|자산|카드|계좌)/
  };
  function sqQ(name) { return '"' + String(name).replace(/"/g, '""') + '"'; }
  // Core Data(아이폰 앱)는 표·칸 이름 앞에 Z가 붙는다: ZTRANSACTION.ZAMOUNT
  function sqNorm(col) { var s = String(col); if (/^Z[A-Z_]/.test(s)) s = s.slice(1); return s.toLowerCase().replace(/[^a-z0-9가-힣]/g, ''); }
  var sqCache = {};
  function sqRows(table) {
    if (sqCache[table]) return sqCache[table];
    var r = impDb.exec('SELECT * FROM ' + sqQ(table));
    return (sqCache[table] = r.length ? r[0] : { columns: [], values: [] });
  }
  // data가 있으면 값이 모두 비어 있는 칸은 건너뛰고, 날짜 칸은 실제로 날짜로 읽히는지 본다
  function sqGuessMap(cols, data) {
    var map = {};
    var usable = function (col, k) {
      if (!data) return true;
      var ci = data.columns.indexOf(col), seen = 0, ok = 0;
      for (var i = 0; i < data.values.length && seen < 40; i++) {
        var v = data.values[i][ci]; if (v === null || v === '') continue;
        seen++; if (k !== 'date' || sqDate(v)) ok++;
      }
      return seen > 0 && ok >= seen * 0.6;
    };
    Object.keys(SQ_GUESS).forEach(function (k) {
      for (var i = 0; i < cols.length; i++) {
        var n = sqNorm(cols[i]);
        if (/^(pk|ent|opt|id|rowid)$/.test(n)) continue;
        if (SQ_GUESS[k].test(n) && !Object.keys(map).some(function (x) { return map[x] === cols[i]; }) && usable(cols[i], k)) { map[k] = cols[i]; break; }
      }
    });
    return map;
  }
  function sqTables() {
    var r = impDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    return (r.length ? r[0].values : []).map(function (v) {
      var name = v[0], cols = [], n = 0;
      try { var ti = impDb.exec('PRAGMA table_info(' + sqQ(name) + ')'); cols = ti.length ? ti[0].values.map(function (c) { return c[1]; }) : []; } catch (e) { /* ignore */ }
      try { n = impDb.exec('SELECT COUNT(*) FROM ' + sqQ(name))[0].values[0][0]; } catch (e) { /* ignore */ }
      var g = sqGuessMap(cols);
      return { name: name, cols: cols, n: n, score: (g.date ? 2 : 0) + (g.amount ? 2 : 0) + (g.cat ? 1 : 0) + (g.text ? 1 : 0) + (n ? 1 : 0) };
    });
  }
  // 숫자 날짜: YYYYMMDD · 엑셀 일련번호 · 애플(2001년 기준 초) · 유닉스 초 · 밀리초
  function sqDate(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(String(v).trim())) {
      var n = Number(v), d;
      if (n >= 19000101 && n <= 21001231 && Math.floor(n) === n) return csvDate(String(n));
      if (n >= 30000 && n < 80000) d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
      else if (n >= 1e8 && n < 1.2e9) d = new Date((978307200 + n) * 1000);
      else if (n >= 1.2e9 && n < 1e11) d = new Date(n * 1000);
      else if (n >= 1e11) d = new Date(n);
      else return null;
      if (isNaN(d)) return null;
      return { iso: isoOf(d), h: d.getHours(), mi: d.getMinutes() };
    }
    return csvDate(String(v));
  }
  // 분류·결제 칸이 번호면 다른 표에서 이름을 찾는다(Core Data: ZCATEGORY.Z_PK → ZNAME)
  function sqResolveRef(table, col, hint) {
    var data = sqRows(table), ci = data.columns.indexOf(col);
    var vals = {}, total = 0, nums = 0;
    data.values.forEach(function (r) { var v = r[ci]; if (v !== null && v !== '') { total++; if (/^\d+$/.test(String(v))) { nums++; vals[String(v)] = true; } } });
    var keys = Object.keys(vals);
    if (!total || !keys.length || nums < total * 0.8) return null; // 글자로 된 칸이면 그대로 쓴다
    if (keys.length > 1) keys = keys.filter(function (k) { return k !== '0'; }); // 0은 보통 '없음'
    var best = null, srcKey = /key$/.test(sqNorm(col));
    ui.imp.sq.tables.forEach(function (t) {
      if (t.name === table || !t.n) return;
      var data2 = sqRows(t.name), cols = data2.columns, vs = data2.values;
      var nameCol = cols.filter(function (c) { return /^(name|title|label|이름|명칭|분류명)/.test(sqNorm(c)); })[0];
      if (!nameCol) nameCol = cols.filter(function (c, i) { return vs.some(function (r) { return typeof r[i] === 'string' && r[i].trim() && !/^\d+$/.test(r[i]); }); })[0];
      if (!nameCol) return;
      var ni = cols.indexOf(nameCol);
      cols.filter(function (c) { return /^(pk|key|id|idx|seq|code|no)$/.test(sqNorm(c)) || c === 'Z_PK'; }).forEach(function (key) {
        var ki = cols.indexOf(key), m = {};
        vs.forEach(function (r) { if (r[ki] !== null && typeof r[ni] === 'string') m[String(r[ki])] = r[ni].trim(); });
        var hit = keys.filter(function (k) { return m[k]; }).length / keys.length;
        var score = hit + (hint.test(t.name.toLowerCase()) ? 0.5 : 0) + (srcKey && sqNorm(key) === 'key' ? 0.3 : 0);
        if (hit >= 0.6 && (!best || score > best.score)) best = { table: t.name, name: nameCol, key: key, map: m, score: score };
      });
    });
    return best;
  }
  function sqSetTable(name) {
    var sq = ui.imp.sq, t = sq.tables.filter(function (x) { return x.name === name; })[0]; if (!t) return;
    sq.table = name; sq.map = sqGuessMap(t.cols, sqRows(name)); sq.typeVals = {}; sq.refs = {};
    sqRefresh();
  }
  function sqRefresh() {
    var sq = ui.imp.sq;
    sq.refs = {};
    if (sq.map.cat) sq.refs.cat = sqResolveRef(sq.table, sq.map.cat, /categ|class|분류/);
    if (sq.map.pay) sq.refs.pay = sqResolveRef(sq.table, sq.map.pay, /asset|account|card|pay|wallet|자산|카드|계좌/);
    sq.typeList = [];
    if (sq.map.type) {
      // 값이 숫자(0·1·2)여도 그 값 기록들의 분류 이름(월급·저축 등)으로 수입·이체를 짐작한다
      var data = sqRows(sq.table), ci = data.columns.indexOf(sq.map.type), ki = data.columns.indexOf(sq.map.cat || ''), cref = sq.refs.cat, cnt = {}, kin = {}, kmove = {};
      data.values.forEach(function (r) {
        var v = String(r[ci] === null ? '' : r[ci]); cnt[v] = (cnt[v] || 0) + 1;
        if (ki === -1) return;
        var cv = r[ki], name = cref && cref.map[String(cv)] ? cref.map[String(cv)] : String(cv === null ? '' : cv);
        if (catOf(name, 'in')) kin[v] = (kin[v] || 0) + 1;
        else { var oc = catOf(name, 'out'); if (oc && oc.excl) kmove[v] = (kmove[v] || 0) + 1; }
      });
      sq.typeList = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 12).map(function (v) {
        if (!sq.typeVals[v]) sq.typeVals[v] = /수입|입금|income|in$/i.test(v) ? 'in' : /이체|저축|transfer|move/i.test(v) ? 'move' : /지출|출금|expense|out$/i.test(v) ? 'out' :
          (kin[v] || 0) > cnt[v] / 2 ? 'in' : (kmove[v] || 0) > cnt[v] / 2 ? 'move' : 'out';
        return { v: v, n: cnt[v] };
      });
    }
  }
  function sqSample(col, field) {
    if (!col) return '';
    var data = sqRows(ui.imp.sq.table), ci = data.columns.indexOf(col), seen = [], ref = ui.imp.sq.refs[field];
    for (var i = 0; i < data.values.length && seen.length < 3; i++) {
      var v = data.values[i][ci]; if (v === null || v === '') continue;
      var s = field === 'date' ? (function () { var d = sqDate(v); return d ? d.iso.replace(/-/g, '.') + ' ← ' + v : '? ' + v; })() : ref && ref.map[String(v)] ? ref.map[String(v)] + ' ← ' + v : String(v);
      if (seen.indexOf(s) === -1) seen.push(s);
    }
    return seen.map(function (s) { return escapeHtml(String(s).slice(0, 40)); }).join(' · ');
  }
  function sqMapHtml() {
    var sq = ui.imp.sq, t = sq.tables.filter(function (x) { return x.name === sq.table; })[0];
    var html = '<p class="lc-note"><b>' + escapeHtml(ui.imp.fileName) + '</b> (SQLite)<br>기록이 들어 있는 표와 칸을 골라 주세요. 알아서 고른 것이 맞는지 예시를 보고 확인하면 돼요.</p>' +
      '<div class="sq-f"><label for="sq-table">표</label><select id="sq-table" data-sq="table">' + sq.tables.map(function (x) {
        return '<option value="' + escapeHtml(x.name) + '"' + (x.name === sq.table ? ' selected' : '') + '>' + escapeHtml(x.name) + ' · ' + formatNumber(x.n) + '줄</option>';
      }).join('') + '</select></div>';
    SQ_FIELDS.forEach(function (f) {
      var cur = sq.map[f[0]] || '', ref = sq.refs[f[0]];
      html += '<div class="sq-f"><label for="sq-' + f[0] + '">' + f[1] + (f[2] ? ' *' : '') + '</label><select id="sq-' + f[0] + '" data-sq="' + f[0] + '"><option value="">' + (f[2] ? '골라 주세요' : '없음') + '</option>' +
        t.cols.map(function (c) { return '<option value="' + escapeHtml(c) + '"' + (c === cur ? ' selected' : '') + '>' + escapeHtml(c) + '</option>'; }).join('') + '</select>' +
        (cur ? '<small>' + (ref ? '이름은 ' + escapeHtml(ref.table + '.' + ref.name) + '(' + escapeHtml(ref.key) + ')에서 · ' : '') + '예: ' + sqSample(cur, f[0]) + '</small>' : '') + '</div>';
    });
    if (sq.typeList && sq.typeList.length) {
      html += '<fieldset class="chips-field"><legend>‘' + escapeHtml(sq.map.type) + '’ 값마다 종류를 골라 주세요</legend>' + sq.typeList.map(function (x, i) {
        return '<div class="sq-f sq-f--row"><label for="sqt-' + i + '">' + escapeHtml(x.v || '(빈 값)') + ' <small>' + formatNumber(x.n) + '건</small></label><select id="sqt-' + i + '" data-sqt="' + escapeHtml(x.v) + '">' +
          [['out', '지출'], ['in', '수입'], ['move', '이체·저축'], ['skip', '넣지 않기']].map(function (o) { return '<option value="' + o[0] + '"' + (sq.typeVals[x.v] === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
      }).join('') + '</fieldset>';
    } else html += '<p class="lc-note mut">구분 칸이 없으면 금액이 마이너스이거나 지출 분류면 지출, 수입 분류(월급·용돈)면 수입으로 봐요.</p>';
    var ok = sq.map.date && sq.map.amount;
    return html + '<div class="sheet__actions"><button type="button" class="btn btn--primary" data-action="sq-preview"' + (ok ? '' : ' disabled') + '>미리 보기</button><button type="button" class="btn" data-action="imp-reset">다른 파일</button></div>';
  }
  function sqBuild() {
    var sq = ui.imp.sq, data = sqRows(sq.table), idx = {};
    Object.keys(sq.map).forEach(function (k) { if (sq.map[k]) idx[k] = data.columns.indexOf(sq.map[k]); });
    var get = function (r, k) {
      if (idx[k] === undefined || idx[k] === -1) return '';
      var v = r[idx[k]]; if (v === null || v === undefined) return '';
      var ref = sq.refs[k]; if (ref) return ref.map[String(v)] || (/^\d+$/.test(String(v)) ? '' : v);
      return v;
    };
    var delIdx = data.columns.filter(function (c) { return /^(deleted|deletedmark|isdeleted|deletedat|removed|isremoved)$/.test(sqNorm(c)); }).map(function (c) { return data.columns.indexOf(c); });
    var inNames = {}; catsOf('in').forEach(function (c) { inNames[c.name] = true; });
    var out = [], bad = 0;
    data.values.forEach(function (r, n) {
      if (delIdx.some(function (i) { return r[i] !== null && r[i] !== 0 && r[i] !== '' && r[i] !== '0'; })) return;
      var dt = sqDate(get(r, 'date')), amt = csvNum(get(r, 'amount'));
      if (!dt || !amt) { bad++; return; }
      var kind = sq.map.type ? sq.typeVals[String(r[idx.type] === null ? '' : r[idx.type])] || 'out' : '';
      if (kind === 'skip') return;
      var cat = String(get(r, 'cat')).trim();
      if (!kind) kind = amt > 0 && inNames[cat] ? 'in' : 'out';
      var text = String(get(r, 'text')).trim(), memo = String(get(r, 'memo')).trim();
      if (!text) text = memo; else if (memo && memo !== text) text += ' · ' + memo;
      var base = dateOf(dt.iso); if (dt.h !== null && dt.h !== undefined) base.setHours(dt.h, dt.mi || 0, 0, 0); else base.setHours(12, 0, 0, 0);
      out.push({ date: dt.iso, kind: kind, amount: Math.min(Math.round(Math.abs(amt)), PRICE_MAX), cat: cat.slice(0, LC_NAME_MAX), text: text.slice(0, LEDGER_TEXT_MAX), pay: String(get(r, 'pay')).trim().slice(0, LP_NAME_MAX), t: base.getTime() + n });
    });
    ui.imp = withRaw(finishAnalyze(out, bad, ui.imp.fileName), out, bad);
    ui.imp.sq = sq;
  }
  function openSqlite(buf, fileName) {
    ui.imp = { loading: true, fileName: fileName };
    renderLedgerSheet(true);
    loadSqlJs().then(function (SQL) {
      try { if (impDb) impDb.close(); } catch (e) { /* ignore */ }
      impDb = new SQL.Database(new Uint8Array(buf)); sqCache = {};
      var tables = sqTables().filter(function (t) { return t.cols.length; });
      if (!tables.length) { ui.imp = { error: '파일 안에 표가 없어요.', fileName: fileName }; renderLedgerSheet(true); return; }
      var best = tables.slice().sort(function (a, b) { return (b.score - a.score) || (b.n - a.n); })[0];
      ui.imp = { fileName: fileName, sq: { tables: tables, table: '', map: {}, typeVals: {}, refs: {} } };
      sqSetTable(best.name);
      renderLedgerSheet(true);
      var tt = $('#imp-title'); if (tt) tt.focus({ preventScroll: true });
    }, function () {
      ui.imp = { error: 'SQLite를 여는 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.', fileName: fileName };
      renderLedgerSheet(true);
    }).catch(function () {
      ui.imp = { error: 'SQLite 파일을 열지 못했어요. 파일이 깨졌거나 암호가 걸려 있을 수 있어요.', fileName: fileName };
      renderLedgerSheet(true);
    });
  }
  function readImportFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var buf = reader.result, head = new Uint8Array(buf.slice(0, 16)), magic = String.fromCharCode.apply(null, head);
      if (magic.indexOf('SQLite format 3') === 0) { openSqlite(buf, file.name); return; }
      if (head[0] === 0x50 && head[1] === 0x4B) { ui.imp = { error: '압축(zip) 파일이에요. 압축을 푼 뒤 안에 있는 .sqlite·.db 또는 .csv 파일을 골라 주세요.', fileName: file.name }; renderLedgerSheet(true); return; }
      var text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch (e) { try { text = new TextDecoder('euc-kr').decode(buf); } catch (e2) { text = ''; } }
      ui.imp = text ? analyzeCsv(text, file.name) : { error: '파일을 읽지 못했어요.', fileName: file.name };
      renderLedgerSheet(true);
      var t = $('#imp-title'); if (t) t.focus({ preventScroll: true });
    };
    reader.onerror = function () { ui.imp = { error: '파일을 읽지 못했어요.', fileName: file.name }; renderLedgerSheet(true); };
    reader.readAsArrayBuffer(file);
  }
  function runImport() {
    var imp = ui.imp; if (!imp || !imp.rows || !imp.rows.length) return;
    var panel = $('#ledger-sheet');
    var mode = ((panel.querySelector('input[name="impcat"]:checked') || {}).value) || 'new';
    var who = ((panel.querySelector('input[name="impwho"]:checked') || {}).value) || '';
    if (ledgerWho().indexOf(who) === -1) who = '';
    if (state.ledger.length + imp.rows.length > LEDGER_MAX) { showToast('가계부에는 ' + formatNumber(LEDGER_MAX) + '건까지 넣을 수 있어요.'); return; }
    var src = 'csv' + Date.now().toString(36);
    var catsBefore = state.ledgerCats && state.ledgerCats.length ? JSON.parse(JSON.stringify(state.ledgerCats)) : [];
    if (mode === 'new' && imp.newCats.length) {
      var cats = ownCats(), k = cats.length;
      imp.newCats.forEach(function (c) { if (!catOf(c.name, c.type)) { cats.push({ id: uid(), name: c.name, type: c.type, icon: 'tag', color: LC_COLORS[(k++ * 5) % LC_COLORS.length], excl: !!c.excl }); } });
    }
    var moveCat = (catsOf('out').filter(function (c) { return c.excl; })[0] || {}).name || '기타';
    var inEtc = (catOf('기타', 'in') || catsOf('in')[0] || {}).name || '기타';
    var cards = ledgerPays().filter(function (p) { return /카드$/.test(p) && !/체크/.test(p); });
    imp.rows.forEach(function (x) {
      var type = x.kind === 'in' ? 'in' : 'out';
      var cat = x.cat, text = x.text;
      if (!cat || !catOf(cat, type)) {
        if (cat && text.indexOf(cat) === -1) text = (text ? text + ' (' + cat + ')' : cat).slice(0, LEDGER_TEXT_MAX);
        cat = x.kind === 'move' ? moveCat : type === 'in' ? inEtc : '기타';
      }
      var pay = x.pay === '카드' && cards.length === 1 ? cards[0] : x.pay;
      state.ledger.push({ id: uid(), date: x.date, type: type, amount: x.amount, cat: cat, text: text, who: who, pay: pay, t: x.t, src: src });
    });
    var n = imp.rows.length, last = imp.to;
    ui.imp = null; ui.ledgerForm = null; dropSheetHistory();
    if (last) { ui.ledgerMonth = last.slice(0, 7); ui.ledgerDay = ''; }
    commit();
    act('ledger', '가계부 기록 가져오기 ' + n + '건');
    showToast(formatNumber(n) + '건을 넣었어요.', function () {
      state.ledger = state.ledger.filter(function (e) { return e.src !== src; });
      state.ledgerCats = catsBefore; commit(); showToast('가져온 기록을 뺐어요.');
    });
  }
  function undoImport(src) {
    var n = state.ledger.filter(function (e) { return e.src === src; }).length;
    if (!n || !window.confirm('가져온 기록 ' + n + '건을 모두 지울까요?')) return;
    var removed = state.ledger.filter(function (e) { return e.src === src; });
    state.ledger = state.ledger.filter(function (e) { return e.src !== src; });
    commit(); renderLedgerSheet(true);
    act('ledger', '가계부 가져온 기록 ' + n + '건 지움');
    showToast(n + '건을 지웠어요.', function () { state.ledger = state.ledger.concat(removed); commit(); if (ui.ledgerForm === 'import') renderLedgerSheet(true); });
  }

  /* ---------- D-day ---------- */
  function ddayText(due) {
    if (!due) return '';
    var parts = due.split('-');
    var target = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    var now = new Date(); var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((target - today) / 86400000);
    if (diff === 0) return 'D-Day';
    // 지난 뒤에는 그날을 1일로 센다(11/9 → 11/18 = D+10, 포털 '만난 지 +10일'과 같게)
    return diff > 0 ? 'D-' + diff : 'D+' + (Math.abs(diff) + 1);
  }
  function renderDday() {
    var pill = $('#dday-pill');
    if (!pill) return;
    var t = spaceOf(ui.view) === 'mamibag' ? ddayText(state.dueDate) : '';
    pill.hidden = !t;
    if (t) {
      pill.textContent = '👶🏻 ' + t;
      pill.title = '출산 예정일 ' + formatNoteDate(state.dueDate);
    }
  }

  /* ---------- 메모 (목록 → 상세: 댓글·좋아요·즐겨찾기) ---------- */
  function findMemo(id) { for (var i = 0; i < state.memos.length; i++) if (state.memos[i].id === id) return state.memos[i]; return null; }
  // 즐겨찾기 먼저, 그 안에서는 최근 수정 순
  function memosSorted() { return state.memos.slice().sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (b.updated || 0) - (a.updated || 0); }); }
  function memoStamp(t) { return t ? relTime(t) : ''; }
  function memoLines(m) {
    var lines = m.text.trim().split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (lines.length || !m.tables || !m.tables.length) return lines;
    var cells = [];
    m.tables[0].rows.forEach(function (r) { r.forEach(function (c) { if (c.trim()) cells.push(c.trim().split('\n')[0]); }); });
    return ['▦ 표' + (cells.length ? ' · ' + cells.slice(0, 3).join(', ') : '')];
  }
  function memoHasTableContent(m) { return m.tables.some(function (t) { return t.rows.some(function (r) { return r.some(function (c) { return c.trim(); }); }); }); }
  function memoMetaHtml(m) {
    var parts = [];
    if (m.who) parts.push(escapeHtml(m.who));
    if (m.updated) parts.push(escapeHtml(memoStamp(m.updated)));
    var h = '<span class="memo-card__by">' + parts.join(' · ') + '</span>';
    h += '<span class="memo-card__counts">' + (m.likes.length ? '<span class="memo-count memo-count--like">♥ ' + m.likes.length + '</span>' : '') + (m.comments.length ? '<span class="memo-count">💬 ' + m.comments.length + '</span>' : '') + (m.tables.length ? '<span class="memo-count">▦ ' + m.tables.length + '</span>' : '') + '</span>';
    return h;
  }
  function renderMemo() {
    // 홈 카드: 즐겨찾기·최신 메모 미리보기
    var prev = $('#memo-preview'); var cnt = $('#memo-count');
    if (prev) {
      var list = memosSorted();
      if (!list.length) prev.innerHTML = '<p class="memo-empty">아직 메모가 없습니다. ‘새 메모’로 적어 두면 여기서 바로 보입니다.</p>';
      else prev.innerHTML = list.slice(0, 3).map(function (m) {
        var lines = memoLines(m); var first = lines[0] || '';
        return '<button type="button" class="memo-preview__item" data-action="open-memo" data-memo-id="' + escapeHtml(m.id) + '"><span class="memo-preview__text">' + (m.fav ? '★ ' : '') + escapeHtml(first.slice(0, 80)) + (lines.length > 1 || first.length > 80 ? '…' : '') + '</span><span class="memo-preview__time">' + escapeHtml(memoStamp(m.updated)) + '</span></button>';
      }).join('');
      if (cnt) cnt.textContent = list.length ? list.length + '개' : '';
    }
    var view = $('#view-memos'), wrap = $('#memo-list-wrap'), detail = $('#memo-detail'), box = $('#memo-list');
    if (!view || !wrap || !detail || !box) return;
    if (ui.memoOpen && ui.memoOpen !== 'new' && !findMemo(ui.memoOpen)) { ui.memoOpen = null; ui.memoEdit = false; } // 다른 기기에서 삭제됨
    var open = ui.memoOpen;
    view.classList.toggle('is-detail', !!open);
    wrap.hidden = !!open; detail.hidden = !open;
    if (open) { detail.innerHTML = memoDetailHtml(open === 'new' ? null : findMemo(open)); return; }
    detail.innerHTML = '';
    var items = memosSorted();
    if (!items.length) { box.innerHTML = '<li class="datecard-empty">메모가 없습니다. ‘새 메모’를 눌러 적어 보세요. 가족 공유 중이면 함께 보입니다.</li>'; return; }
    box.innerHTML = items.map(function (m) {
      var lines = memoLines(m); var id = escapeHtml(m.id);
      return '<li class="memo-card' + (m.fav ? ' is-fav' : '') + '" data-memo-id="' + id + '">' +
        '<button type="button" class="memo-card__open" data-action="memo-open" data-focus-key="memo-open:' + id + '">' +
        '<span class="memo-card__title">' + escapeHtml((lines[0] || '').slice(0, 80)) + '</span>' +
        (lines.length > 1 ? '<span class="memo-card__preview">' + escapeHtml(lines.slice(1, 4).join(' ').slice(0, 160)) + '</span>' : '') +
        '<span class="memo-card__meta">' + memoMetaHtml(m) + '</span></button>' +
        '<button type="button" class="memo-card__fav' + (m.fav ? ' is-on' : '') + '" data-action="memo-fav" data-focus-key="memo-fav:' + id + '" aria-pressed="' + (m.fav ? 'true' : 'false') + '" aria-label="즐겨찾기' + (m.fav ? ' 해제' : '') + '">' + (m.fav ? '★' : '☆') + '</button></li>';
    }).join('');
  }
  function memoDetailHtml(m) {
    var isNew = !m;
    var h = '<div class="memo-detail__bar"><button type="button" class="btn btn--small" data-action="memo-back" data-focus-key="memo-back">' + backLabel() + '</button><span class="memo-detail__actions">';
    if (!isNew) h += '<button type="button" class="btn btn--small memo-favbtn' + (m.fav ? ' is-on' : '') + '" data-action="memo-fav" data-focus-key="memo-favd" aria-pressed="' + (m.fav ? 'true' : 'false') + '">' + (m.fav ? '★ 즐겨찾기' : '☆ 즐겨찾기') + '</button>';
    if (!isNew && !ui.memoEdit) {
      h += '<button type="button" class="btn btn--small" data-action="memo-edit" data-focus-key="memo-editbtn">수정</button>';
      h += '<button type="button" class="btn btn--small btn--danger" data-action="memo-delete" data-focus-key="memo-del">삭제</button>';
    }
    h += '</span></div>';
    if (isNew || ui.memoEdit) {
      h += '<label class="visually-hidden" for="memo-edit-input">메모 내용</label>';
      h += '<textarea class="memo-detail__input" id="memo-edit-input" data-focus-key="memo-edit" maxlength="' + MEMO_MAX + '" placeholder="내용을 입력하세요. 첫 줄이 제목처럼 보입니다.">' + escapeHtml(ui.memoDraft) + '</textarea>';
      h += '<div class="memo-detail__editbar"><button type="button" class="btn btn--primary" data-action="memo-save" data-focus-key="memo-save">저장</button><button type="button" class="btn" data-action="memo-cancel" data-focus-key="memo-cancel">취소</button></div>';
      if (!isNew) h += memoTablesHtml(m); else h += '<section class="mtables" aria-label="표"><button type="button" class="btn btn--small mtables__add" data-action="table-add" data-focus-key="table-add">▦ 표 추가</button></section>';
      return h;
    }
    var me = myName();
    var liked = m.likes.indexOf(me) !== -1;
    h += '<article class="memo-detail__body"><p class="memo-detail__meta">' + [m.who ? escapeHtml(m.who) : '', m.updated ? '수정 ' + escapeHtml(memoStamp(m.updated)) : ''].filter(Boolean).join(' · ') + '</p>';
    h += '<div class="memo-detail__text">' + escapeHtml(m.text) + '</div></article>';
    h += memoTablesHtml(m);
    h += '<div class="memo-detail__react"><button type="button" class="memo-like' + (liked ? ' is-on' : '') + '" data-action="memo-like" data-focus-key="memo-like" aria-pressed="' + (liked ? 'true' : 'false') + '">' + (liked ? '♥' : '♡') + ' 좋아요' + (m.likes.length ? ' <b>' + m.likes.length + '</b>' : '') + '</button>';
    if (m.likes.length) h += '<span class="memo-like__who">' + escapeHtml(m.likes.join(', ')) + '</span>';
    h += '</div>';
    h += '<section class="memo-comments" aria-label="댓글"><h3 class="memo-comments__title">💬 댓글 ' + (m.comments.length || '') + '</h3>';
    if (m.comments.length) {
      h += '<ul class="memo-comments__list">' + m.comments.map(function (c) {
        return '<li class="memo-comment" data-comment-id="' + escapeHtml(c.id) + '"><div class="memo-comment__head"><span class="memo-comment__who">' + escapeHtml(c.who || '가족') + '</span><span class="memo-comment__time">' + escapeHtml(memoStamp(c.t)) + '</span>' +
          '<button type="button" class="memo-comment__del" data-action="memo-comment-del" aria-label="이 댓글 삭제">×</button></div><p class="memo-comment__text">' + escapeHtml(c.text) + '</p></li>';
      }).join('') + '</ul>';
    } else h += '<p class="memo-comments__empty">첫 댓글을 남겨 보세요.</p>';
    h += '<form class="memo-comments__form" data-action="memo-comment"><label class="visually-hidden" for="memo-comment-input">댓글 입력</label>';
    h += '<input type="text" id="memo-comment-input" data-focus-key="memo-comment" maxlength="' + COMMENT_MAX + '" placeholder="댓글 달기" autocomplete="off" enterkeyhint="send" value="' + escapeHtml(ui.commentDraft) + '"><button type="submit" class="btn btn--primary btn--small">등록</button></form></section>';
    return h;
  }
  // 표: 셀은 그 자리에서 고치고, 선(손잡이)을 끌어 열 너비·행 높이를 조절한다
  function memoTablesHtml(m) {
    var h = '<section class="mtables" aria-label="표">';
    m.tables.forEach(function (t, ti) {
      var tid = escapeHtml(t.id);
      var total = t.cols.reduce(function (a, b) { return a + b; }, 0);
      var sel = ui.tableSel && ui.tableSel.t === t.id ? ui.tableSel : null;
      h += '<div class="mtable" data-table-id="' + tid + '"><div class="mtable__scroll"><table style="width:' + total + 'px" aria-label="표 ' + (ti + 1) + '"><colgroup>' + t.cols.map(function (w) { return '<col style="width:' + w + 'px">'; }).join('') + '</colgroup><tbody>';
      t.rows.forEach(function (row, r) {
        h += '<tr>' + row.map(function (cell, c) {
          var on = sel && sel.r === r && sel.c === c;
          return '<td class="' + (on ? 'is-sel' : '') + '"><div class="mtable__cell" contenteditable="true" role="textbox" aria-multiline="true" aria-label="' + (r + 1) + '행 ' + (c + 1) + '열" data-r="' + r + '" data-c="' + c + '" data-focus-key="cell:' + tid + ':' + r + ':' + c + '" style="min-height:' + t.rowH[r] + 'px">' + escapeHtml(cell) + '</div>' +
            '<span class="mtable__colgrip" data-grip="col" data-i="' + c + '" aria-hidden="true"></span><span class="mtable__rowgrip" data-grip="row" data-i="' + r + '" aria-hidden="true"></span></td>';
        }).join('') + '</tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="mtable__tools"><button type="button" class="btn btn--small" data-action="table-row-add"' + (t.rows.length >= TABLE_ROWS_MAX ? ' disabled' : '') + '>＋ 행</button>';
      h += '<button type="button" class="btn btn--small" data-action="table-col-add"' + (t.cols.length >= TABLE_COLS_MAX ? ' disabled' : '') + '>＋ 열</button>';
      h += '<button type="button" class="btn btn--small" data-action="table-row-del"' + (t.rows.length <= 1 ? ' disabled' : '') + '>행 삭제</button>';
      h += '<button type="button" class="btn btn--small" data-action="table-col-del"' + (t.cols.length <= 1 ? ' disabled' : '') + '>열 삭제</button>';
      h += '<button type="button" class="btn btn--small btn--danger" data-action="table-del">표 삭제</button></div>';
      h += '<p class="mtable__hint">칸을 눌러 바로 입력합니다. 칸 사이의 선을 끌면 열 너비·행 높이가 바뀌고, 행·열 삭제는 마지막으로 누른 칸 기준입니다.</p></div>';
    });
    if (m.tables.length < TABLES_PER_MEMO) h += '<button type="button" class="btn btn--small mtables__add" data-action="table-add" data-focus-key="table-add">▦ 표 추가</button>';
    h += '</section>';
    return h;
  }
  function findTable(m, tid) { for (var i = 0; i < m.tables.length; i++) if (m.tables[i].id === tid) return m.tables[i]; return null; }
  function touchMemo(m) { m.updated = Date.now(); }
  function addMemoTable(id) {
    if (id === 'new') {
      var created = { id: uid(), text: String(ui.memoDraft).replace(/\r\n?/g, '\n').slice(0, MEMO_MAX), updated: Date.now(), who: myName(), fav: false, likes: [], comments: [], tables: [] };
      state.memos.unshift(created);
      ui.memoOpen = created.id; // 편집 상태(ui.memoEdit)와 적던 글(ui.memoDraft)은 그대로 둔다
      id = created.id;
    }
    var m = findMemo(id); if (!m) return;
    if (m.tables.length >= TABLES_PER_MEMO) { showToast('표는 메모마다 ' + TABLES_PER_MEMO + '개까지 넣을 수 있습니다.'); return; }
    var t = { id: uid(), cols: [COL_W_DEFAULT, COL_W_DEFAULT, COL_W_DEFAULT], rowH: [ROW_H_MIN, ROW_H_MIN, ROW_H_MIN], rows: [['', '', ''], ['', '', ''], ['', '', '']] };
    m.tables.push(t); touchMemo(m);
    ui.tableSel = { t: t.id, r: 0, c: 0 };
    commit(); act('memo', '메모에 표 추가: ' + (memoLines(m)[0] || '').slice(0, 30));
    var first = document.querySelector('[data-focus-key="cell:' + t.id + ':0:0"]'); if (first) first.focus();
  }
  function selIn(t) { return ui.tableSel && ui.tableSel.t === t.id ? ui.tableSel : null; }
  function tableAction(id, tid, action) {
    var m = findMemo(id); var t = m && findTable(m, tid); if (!t) return;
    var sel = selIn(t);
    var r = sel ? Math.min(sel.r, t.rows.length - 1) : t.rows.length - 1;
    var c = sel ? Math.min(sel.c, t.cols.length - 1) : t.cols.length - 1;
    var focusKey = null;
    switch (action) {
      case 'table-row-add':
        if (t.rows.length >= TABLE_ROWS_MAX) return;
        t.rows.splice(r + 1, 0, t.cols.map(function () { return ''; })); t.rowH.splice(r + 1, 0, ROW_H_MIN);
        ui.tableSel = { t: t.id, r: r + 1, c: c }; focusKey = 'cell:' + t.id + ':' + (r + 1) + ':' + c; break;
      case 'table-col-add':
        if (t.cols.length >= TABLE_COLS_MAX) return;
        t.rows.forEach(function (row) { row.splice(c + 1, 0, ''); }); t.cols.splice(c + 1, 0, COL_W_DEFAULT);
        ui.tableSel = { t: t.id, r: r, c: c + 1 }; focusKey = 'cell:' + t.id + ':' + r + ':' + (c + 1); break;
      case 'table-row-del': {
        if (t.rows.length <= 1) return;
        if (t.rows[r].some(function (x) { return x.trim(); }) && !window.confirm((r + 1) + '번째 행에 내용이 있습니다. 삭제할까요?')) return;
        t.rows.splice(r, 1); t.rowH.splice(r, 1);
        ui.tableSel = { t: t.id, r: Math.min(r, t.rows.length - 1), c: c }; break;
      }
      case 'table-col-del': {
        if (t.cols.length <= 1) return;
        if (t.rows.some(function (row) { return row[c].trim(); }) && !window.confirm((c + 1) + '번째 열에 내용이 있습니다. 삭제할까요?')) return;
        t.rows.forEach(function (row) { row.splice(c, 1); }); t.cols.splice(c, 1);
        ui.tableSel = { t: t.id, r: r, c: Math.min(c, t.cols.length - 1) }; break;
      }
      case 'table-del': {
        var filled = t.rows.some(function (row) { return row.some(function (x) { return x.trim(); }); });
        if (filled && !window.confirm('이 표를 삭제할까요?')) return;
        var idx = m.tables.indexOf(t);
        m.tables.splice(idx, 1); ui.tableSel = null; touchMemo(m); commit();
        showToast('표를 삭제했습니다.', function () { var mm = findMemo(id); if (!mm) return; mm.tables.splice(Math.min(idx, mm.tables.length), 0, t); commit(); showToast('삭제를 취소했습니다.'); });
        return;
      }
      default: return;
    }
    touchMemo(m); commit();
    if (focusKey) { var f = document.querySelector('[data-focus-key="' + focusKey + '"]'); if (f) f.focus(); }
  }
  // 셀 내용 저장(다시 그리지 않는다: 다른 칸을 누르는 도중 화면이 바뀌면 포커스를 잃는다)
  function saveTableCell(id, tid, r, c, text) {
    var m = findMemo(id); var t = m && findTable(m, tid); if (!t || !t.rows[r] || t.rows[r][c] === undefined) return;
    var v = String(text || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '').slice(0, CELL_MAX);
    if (v === t.rows[r][c]) return;
    t.rows[r][c] = v; touchMemo(m);
    saveState();
  }

  function openMemo(id, from) {
    if (!findMemo(id)) return;
    ui.memoOpen = id; ui.memoEdit = false; ui.memoDraft = ''; ui.commentDraft = ''; ui.detailFrom = from || null;
    if (ui.view !== 'memos') setView('memos'); else renderMemo();
    window.scrollTo(0, 0);
  }
  function newMemo() {
    ui.memoOpen = 'new'; ui.memoEdit = true; ui.memoDraft = ''; ui.commentDraft = ''; ui.detailFrom = null;
    if (ui.view !== 'memos') setView('memos'); else renderMemo();
    window.scrollTo(0, 0);
    var ta = $('#memo-edit-input'); if (ta) ta.focus();
  }
  // 편집 중인 내용을 저장한다. 바뀐 게 없으면 아무 일도 하지 않는다. (quiet: 안내 없이)
  // keep: 내용은 저장하되 편집 화면은 그대로 둔다(앱 전환·화면 끔 등 자동 저장용)
  function saveMemoEdit(quiet, keep) {
    if (!ui.memoOpen || !ui.memoEdit) return false;
    var v = String(ui.memoDraft).replace(/\r\n?/g, '\n').slice(0, MEMO_MAX);
    if (ui.memoOpen === 'new') {
      if (!v.trim()) return false;
      var m = { id: uid(), text: v, updated: Date.now(), who: myName(), fav: false, likes: [], comments: [], tables: [] };
      state.memos.unshift(m);
      ui.memoOpen = m.id;
      if (keep) { saveState(); saveUiPrefs(); } else { ui.memoEdit = false; ui.memoDraft = ''; commit(); }
      act('memo', '메모 추가: ' + (memoLines(m)[0] || '').slice(0, 30));
      if (!quiet) showToast('메모를 저장했습니다.');
      return true;
    }
    var cur = findMemo(ui.memoOpen); if (!cur) return false;
    if (keep) {
      if (v === cur.text || (!v.trim() && !cur.tables.length)) { saveUiPrefs(); return false; }
      cur.text = v; cur.updated = Date.now();
      saveState(); saveUiPrefs(); return true;
    }
    ui.memoEdit = false;
    if (v === cur.text || (!v.trim() && !cur.tables.length)) { ui.memoDraft = ''; renderMemo(); saveUiPrefs(); return false; }
    cur.text = v; cur.updated = Date.now(); ui.memoDraft = '';
    commit(); act('memo', '메모 수정: ' + (memoLines(cur)[0] || '').slice(0, 30));
    if (!quiet) showToast('메모를 저장했습니다.');
    saveUiPrefs();
    return true;
  }
  function closeMemo() {
    var ae = document.activeElement; // 표 칸에 커서가 있으면 그 내용부터 저장
    if (ae && ae.classList && ae.classList.contains('mtable__cell') && ui.memoOpen && ui.memoOpen !== 'new') {
      var tEl = ae.closest('[data-table-id]');
      if (tEl) saveTableCell(ui.memoOpen, tEl.dataset.tableId, Number(ae.dataset.r), Number(ae.dataset.c), ae.innerText);
    }
    if (ui.memoEdit) saveMemoEdit(true); // 목록으로 나가면 적던 내용은 저장
    var leaving = ui.memoOpen && ui.memoOpen !== 'new' ? findMemo(ui.memoOpen) : null;
    ui.memoOpen = null; ui.memoEdit = false; ui.memoDraft = ''; ui.commentDraft = '';
    saveUiPrefs();
    if (leaving && !leaving.text.trim() && !memoHasTableContent(leaving) && !leaving.comments.length) {
      state.memos = state.memos.filter(function (x) { return x !== leaving; });
      saveState();
    }
  }
  function deleteMemo(id) {
    var idx = -1; for (var i = 0; i < state.memos.length; i++) if (state.memos[i].id === id) idx = i;
    if (idx < 0) return;
    var m = state.memos[idx];
    if (!window.confirm('이 메모를 삭제할까요?' + (m.comments.length ? ' 댓글 ' + m.comments.length + '개도 함께 지워집니다.' : ''))) return;
    state.memos.splice(idx, 1);
    if (ui.memoOpen === id) { ui.memoOpen = null; ui.memoEdit = false; }
    commit(); act('memo', '메모 삭제');
    showToast('메모를 삭제했습니다.', function () { state.memos.splice(Math.min(idx, state.memos.length), 0, m); commit(); showToast('삭제를 취소했습니다.'); });
  }
  function toggleMemoFav(id) {
    var m = findMemo(id); if (!m) return;
    m.fav = !m.fav; commit();
    showToast(m.fav ? '즐겨찾기에 추가했습니다. 목록 맨 위에 고정됩니다.' : '즐겨찾기를 해제했습니다.');
  }
  function toggleMemoLike(id) {
    var m = findMemo(id); if (!m) return;
    var me = myName(); var i = m.likes.indexOf(me);
    if (i === -1) m.likes.push(me); else m.likes.splice(i, 1);
    commit();
    if (i === -1) act('memo', '메모에 좋아요: ' + (memoLines(m)[0] || '').slice(0, 30));
  }
  function addMemoComment(id, text) {
    var m = findMemo(id); if (!m) return false;
    var t = String(text || '').replace(/\r\n?/g, '\n').trim().slice(0, COMMENT_MAX);
    if (!t) { showToast('댓글 내용을 입력하세요.'); return false; }
    if (m.comments.length >= COMMENTS_PER_MEMO) { showToast('댓글은 메모마다 ' + COMMENTS_PER_MEMO + '개까지 남길 수 있습니다.'); return false; }
    m.comments.push({ id: uid(), who: myName(), text: t, t: Date.now() });
    ui.commentDraft = '';
    commit(); act('memo', '메모에 댓글: ' + t.slice(0, 30));
    return true;
  }
  function deleteMemoComment(id, cid) {
    var m = findMemo(id); if (!m) return;
    var idx = -1; m.comments.forEach(function (c, i) { if (c.id === cid) idx = i; });
    if (idx < 0) return;
    var c = m.comments[idx];
    m.comments.splice(idx, 1); commit();
    showToast('댓글을 삭제했습니다.', function () { var mm = findMemo(id); if (!mm) return; mm.comments.splice(Math.min(idx, mm.comments.length), 0, c); commit(); showToast('삭제를 취소했습니다.'); });
  }

  /* ---------- 변경 기록(알림) ---------- */
  // 이름을 정하지 않은 기기는 기기마다 다른 자동 이름을 쓴다(둘 다 '나'면 서로의 변경을 구분할 수 없다).
  function autoName() {
    if (!ui.autoName) { ui.autoName = '가족' + Math.random().toString(36).slice(2, 5).toUpperCase(); saveUiPrefs(); }
    return ui.autoName;
  }
  function myName() { return ui.deviceName || autoName(); }
  function ensureDeviceName() {
    if (ui.deviceName) return;
    var n = window.prompt('변경 기록에 표시할 내 이름을 입력하세요 (예: 남편, 아내)', '');
    if (n && n.trim()) { ui.deviceName = n.trim().slice(0, 12); saveUiPrefs(); renderSettings(); }
    else showToast('이름을 정하지 않아 ‘' + autoName() + '’으로 표시됩니다. 설정에서 바꿀 수 있습니다.');
  }
  function act(kind, text) {
    var S = window.ChecklistSync;
    if (!S || !S.getState().roomId) return;
    try { S.logActivity({ kind: kind, text: text }); } catch (e) { /* activity is best-effort */ }
  }
  function relTime(t) {
    var d = Date.now() - t;
    if (d < 60000) return '방금';
    if (d < 3600000) return Math.floor(d / 60000) + '분 전';
    if (d < 86400000) return Math.floor(d / 3600000) + '시간 전';
    var dt = new Date(t); return (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + timeStampOf(dt);
  }
  // 가족의 변경 기록은 화면에 목록으로 보여주지 않고, 앱을 보는 중에 새로 들어온 변경만 알림 문구로 띄운다.
  var activityInitialized = false;
  function setActivity(list) {
    var prevMax = 0;
    ui.activity.forEach(function (a) { if (a.t > prevMax) prevMax = a.t; });
    ui.activity = (list || []).filter(function (a) { return a && typeof a.t === 'number'; });
    if (activityInitialized && ui.toastRemote) {
      var me = myName();
      var fresh = ui.activity.filter(function (a) { return a.t > prevMax && a.who !== me; });
      if (fresh.length && document.visibilityState === 'visible') {
        var last = fresh.sort(function (a, b) { return b.t - a.t; })[0];
        showToast((last.who || '가족') + ' · ' + last.text + (fresh.length > 1 ? ' 외 ' + (fresh.length - 1) + '건' : ''));
      }
    }
    activityInitialized = true;
  }

  /* ---------- 설정 ---------- */
  function renderSettings() {
    var dn = $('#device-name'); if (dn && document.activeElement !== dn) { dn.value = ui.deviceName; dn.placeholder = ui.deviceName ? '예: 남편, 아내' : '예: 남편, 아내 (지금은 ' + autoName() + ')'; }
    var dd = $('#due-date'); if (dd && document.activeElement !== dd) dd.value = state.dueDate || '';
    var an = $('#anniversary'); if (an && document.activeElement !== an) an.value = state.anniversary || '';
    var swi = $('#supply-warn'); if (swi && document.activeElement !== swi) swi.value = suWarn();
    var wb = $('#week-base'); if (wb && document.activeElement !== wb) wb.value = state.weekBase || '';
    var tr = $('#toast-remote'); if (tr) tr.checked = ui.toastRemote;
    renderArchive();
  }

  /* ---------- 정부 지원 체크리스트 ---------- */
  function findSupport(id) { for (var i = 0; i < state.supports.length; i++) if (state.supports[i].id === id) return state.supports[i]; return null; }
  function supportFormHtml(sp) {
    var isNew = !sp; var id = isNew ? 'new' : escapeHtml(sp.id);
    var v = function (k) { return isNew ? '' : escapeHtml(sp[k] === null || sp[k] === undefined ? '' : sp[k]); };
    var h = '<form class="support-form" data-support-form="' + id + '">';
    h += '<div class="field"><label for="sp-title-' + id + '">지원 이름</label><input type="text" id="sp-title-' + id + '" name="title" data-focus-key="sp-title:' + id + '" value="' + v('title') + '" maxlength="60" placeholder="예: 첫만남이용권" required></div>';
    h += '<div class="field-row"><div class="field"><label for="sp-stage-' + id + '">단계</label><select id="sp-stage-' + id + '" name="stage">' + SUPPORT_STAGES.map(function (k) { return '<option value="' + k + '"' + ((isNew ? 'birth' : sp.stage) === k ? ' selected' : '') + '>' + SUPPORT_STAGE_LABEL[k] + '</option>'; }).join('') + '</select></div>';
    h += '<div class="field"><label for="sp-status-' + id + '">상태</label><select id="sp-status-' + id + '" name="status">' + SUPPORT_STATUS.map(function (k) { return '<option value="' + k + '"' + (!isNew && sp.status === k ? ' selected' : '') + '>' + SUPPORT_STATUS_LABEL[k] + '</option>'; }).join('') + '</select></div></div>';
    h += '<div class="field-row"><div class="field"><label for="sp-amount-' + id + '">금액 (표시용)</label><input type="text" id="sp-amount-' + id + '" name="amount" value="' + v('amount') + '" maxlength="40" placeholder="예: 200만원, 월 100만원"></div>';
    h += '<div class="field"><label for="sp-amountwon-' + id + '">합계 계산용 금액(원)</label><input type="text" id="sp-amountwon-' + id + '" name="amountWon" inputmode="numeric" value="' + (isNew || sp.amountWon === null ? '' : formatNumber(sp.amountWon)) + '" placeholder="예: 2,000,000"></div></div>';
    h += '<div class="field"><label for="sp-target-' + id + '">대상·조건</label><input type="text" id="sp-target-' + id + '" name="target" value="' + v('target') + '" maxlength="300" placeholder="누가 받을 수 있는지"></div>';
    h += '<div class="field"><label for="sp-benefit-' + id + '">지원 내용</label><textarea id="sp-benefit-' + id + '" name="benefit" rows="2" maxlength="500" placeholder="금액·바우처·기간 등">' + v('benefit') + '</textarea></div>';
    h += '<div class="field"><label for="sp-howto-' + id + '">신청 방법·유의사항</label><textarea id="sp-howto-' + id + '" name="howto" rows="2" maxlength="500" placeholder="어디서, 무엇을 준비해서, 주의할 점">' + v('howto') + '</textarea></div>';
    h += '<div class="field"><label for="sp-where-' + id + '">신청처 (쉼표로 구분)</label><input type="text" id="sp-where-' + id + '" name="where" value="' + v('where') + '" maxlength="120" placeholder="예: 복지로, 정부24, 주민센터"></div>';
    h += '<div class="field-row"><div class="field"><label for="sp-duebase-' + id + '">기한 기준</label><select id="sp-duebase-' + id + '" name="dueBase"><option value=""' + (isNew || !sp.dueBase ? ' selected' : '') + '>없음</option><option value="birth"' + (!isNew && sp.dueBase === 'birth' ? ' selected' : '') + '>출생일부터</option><option value="due"' + (!isNew && sp.dueBase === 'due' ? ' selected' : '') + '>예정일부터</option></select></div>';
    h += '<div class="field"><label for="sp-duedays-' + id + '">며칠 안 (음수는 전)</label><input type="text" id="sp-duedays-' + id + '" name="dueDays" inputmode="numeric" value="' + (isNew || sp.dueDays === null ? '' : sp.dueDays) + '" placeholder="예: 30"></div></div>';
    h += '<div class="field-row"><div class="field"><label for="sp-duetext-' + id + '">기한 설명</label><input type="text" id="sp-duetext-' + id + '" name="dueText" value="' + v('dueText') + '" maxlength="60" placeholder="예: 출생 후 1개월 안"></div>';
    h += '<div class="field"><label for="sp-deadline-' + id + '">기한 날짜 직접 지정</label><input type="date" id="sp-deadline-' + id + '" name="deadline" value="' + v('deadline') + '"></div></div>';
    h += '<div class="field"><label for="sp-link-' + id + '">공식 링크</label><input type="url" id="sp-link-' + id + '" name="link" value="' + v('link') + '" maxlength="300" placeholder="https://www.bokjiro.go.kr/ 등" inputmode="url"></div>';
    h += '<div class="field"><label for="sp-memo-' + id + '">메모</label><textarea id="sp-memo-' + id + '" name="memo" rows="2" maxlength="500">' + v('memo') + '</textarea></div>';
    h += '<p class="field-error" data-error hidden></p>';
    h += '<div class="note-form__actions"><button type="submit" class="btn btn--primary btn--small">' + (isNew ? '항목 저장' : '수정 저장') + '</button><button type="button" class="btn btn--small" data-action="cancel-support">취소</button></div></form>';
    return h;
  }
  function safeHref(u) {
    return /^https?:\/\//i.test(u) ? u : '';
  }
  // 기한: 직접 지정한 날짜 > (출생일/예정일 + n일). 아직 태어나기 전에는 예정일을 출생일로 본다.
  function supportDueDate(sp) {
    if (sp.deadline) return sp.deadline;
    if (!sp.dueBase || sp.dueDays === null || !state.dueDate) return '';
    var d = addDays(dateOf(state.dueDate), sp.dueDays);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function supportDueHtml(sp) {
    var iso = supportDueDate(sp);
    if (!iso && !sp.dueText) return '';
    var h = '<p class="support__due">';
    if (sp.dueText) h += '<span>' + escapeHtml(sp.dueText) + '</span>';
    if (iso) {
      var left = daysFromToday(iso);
      var cls = sp.status === 'received' || sp.status === 'na' ? '' : (left < 0 ? ' is-over' : left <= 30 ? ' is-soon' : '');
      h += '<b class="support__date' + cls + '">' + escapeHtml(shortDate(iso)) + (sp.status === 'received' || sp.status === 'na' ? '' : (left < 0 ? ' · 지남' : left === 0 ? ' · 오늘까지' : ' · D-' + left)) + '</b>';
      if (!sp.deadline && sp.dueBase) h += '<small>' + (daysFromToday(state.dueDate) > 0 ? '예정일 기준' : '출생일 기준') + '</small>';
    }
    return h + '</p>';
  }
  function supportCardHtml(sp) {
    var id = escapeHtml(sp.id), href = safeHref(sp.link);
    var h = '<li class="support support--' + sp.status + '" data-support-id="' + id + '">';
    h += '<button type="button" class="support__head" data-action="open-support" data-focus-key="sp-head:' + id + '" aria-haspopup="dialog">';
    h += '<span class="support__title">' + escapeHtml(sp.title) + '</span><span class="support__more" aria-hidden="true">자세히 ›</span><span class="sp-stat sp-stat--' + sp.status + '">' + SUPPORT_STATUS_LABEL[sp.status] + '</span></button>';
    if (sp.amount) h += '<p class="support__amount">' + escapeHtml(sp.amount) + '</p>';
    h += supportCardBalanceHtml(sp);
    h += supportDueHtml(sp);
    if (sp.where) h += '<div class="support__where">' + sp.where.split(/\s*,\s*/).filter(Boolean).map(function (w) { return '<span>' + escapeHtml(w) + '</span>'; }).join('') + (href ? '<a class="support__where-link" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">공식 안내 ↗</a>' : '') + '</div>';
    else if (href) h += '<div class="support__where"><a class="support__where-link" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">공식 안내 ↗</a></div>';
    h += '<div class="support__steps" role="group" aria-label="상태">' + ['todo', 'applied', 'received'].map(function (k) {
      var idx = ['todo', 'applied', 'received'].indexOf(sp.status), ki = ['todo', 'applied', 'received'].indexOf(k);
      return '<button type="button" class="support__step' + (sp.status === k ? ' is-on' : (idx > ki ? ' is-past' : '')) + '" data-action="sp-status" data-status="' + k + '" aria-pressed="' + (sp.status === k ? 'true' : 'false') + '">' + SUPPORT_STATUS_LABEL[k] + '</button>';
    }).join('') + '<button type="button" class="support__step support__step--na' + (sp.status === 'na' ? ' is-on' : '') + '" data-action="sp-status" data-status="na" aria-pressed="' + (sp.status === 'na' ? 'true' : 'false') + '">해당 없음</button></div>';
    return h + '</li>';
  }
  function supportStepsHtml(sp) {
    return '<div class="support__steps" role="group" aria-label="상태">' + ['todo', 'applied', 'received'].map(function (k) {
      var idx = ['todo', 'applied', 'received'].indexOf(sp.status), ki = ['todo', 'applied', 'received'].indexOf(k);
      return '<button type="button" class="support__step' + (sp.status === k ? ' is-on' : (idx > ki ? ' is-past' : '')) + '" data-action="sp-status" data-status="' + k + '" aria-pressed="' + (sp.status === k ? 'true' : 'false') + '">' + SUPPORT_STATUS_LABEL[k] + '</button>';
    }).join('') + '<button type="button" class="support__step support__step--na' + (sp.status === 'na' ? ' is-on' : '') + '" data-action="sp-status" data-status="na" aria-pressed="' + (sp.status === 'na' ? 'true' : 'false') + '">해당 없음</button></div>';
  }
  /* ---------- 받은 지원금 잔액 ---------- */
  var SPEND_TAGS_DEFAULT = ['정기검진', '초음파', '약국', '분만'];
  function spendTags() { return state.spendTags && state.spendTags.length ? state.spendTags : SPEND_TAGS_DEFAULT; }
  // 바우처·포인트처럼 ‘받으면 쓰는’ 지원은 받음이 되면 바로 잔액 관리, 현금 지원은 사용 내역을 적으면 보인다
  function isVoucher(sp) { return /바우처|이용권|교통비|산후조리경비|택시|포인트/.test(sp.title + ' ' + (sp.amount || '')); }
  // 받은 돈: 직접 적은 값 → (바우처·포인트만) 안내 금액 → 0. 현금 지원은 매달 나눠 받으니 안내 금액으로 채우지 않는다
  function spReceived(sp) { return typeof sp.received === 'number' ? sp.received : (isVoucher(sp) && typeof sp.amountWon === 'number' ? sp.amountWon : 0); }
  function spSpent(sp) { return (sp.spends || []).reduce(function (s, e) { return s + (e.amount || 0); }, 0); }
  function spTracked(sp) {
    if (sp.status === 'na') return false;
    if ((sp.spends || []).length || typeof sp.received === 'number') return true;
    return sp.status === 'received' && isVoucher(sp) && spReceived(sp) > 0;
  }
  function balanceSummary() {
    var items = state.supports.filter(spTracked), rec = 0, spent = 0;
    items.forEach(function (sp) { rec += spReceived(sp); spent += spSpent(sp); });
    return { items: items, rec: rec, spent: spent, left: rec - spent };
  }
  function pctLeft(sp) { var r = spReceived(sp); return r > 0 ? Math.max(0, Math.min(100, Math.round((r - spSpent(sp)) / r * 100))) : 0; }
  function spendSectionHtml(sp) {
    var id = escapeHtml(sp.id), tracked = spTracked(sp);
    if (!tracked && !ui.spSpendOpen[sp.id]) {
      if (sp.status === 'na') return '';
      return '<button type="button" class="sp-spend-open" data-action="sp-spend-open">💳 받은 돈 사용 내역 기록하기</button>';
    }
    var rec = spReceived(sp), spent = spSpent(sp), left = rec - spent;
    var h = '<section class="sp-spend" aria-label="사용 내역">';
    h += '<div class="sp-spend__head"><b>💳 사용 내역</b><span>가족과 공유</span></div>';
    h += '<div class="sp-spend__three"><label class="sp-spend__rec"><small>받은 돈 ✎</small><input type="text" inputmode="numeric" name="spReceived" data-price-input data-focus-key="sp-rec:' + id + '" value="' + (rec ? formatNumber(rec) : '') + '" placeholder="0" aria-label="받은 돈"></label>' +
      '<div><small>쓴 돈</small><b>' + formatNumber(spent) + '</b></div><div class="' + (left < 0 ? 'is-minus' : 'is-left') + '"><small>남은 돈</small><b>' + formatNumber(left) + '</b></div></div>';
    h += '<div class="sp-bar"><i style="width:' + pctLeft(sp) + '%"></i></div>';
    if (!rec) h += '<p class="sp-spend__hint">받은 돈 칸에 지금까지 실제로 받은 금액을 적어 주세요.</p>';
    var list = sp.spends || [], more = ui.spSpendMore[sp.id], shown = more ? list : list.slice(0, 4);
    if (list.length) {
      h += '<ul class="sp-spend__list">' + shown.map(function (e) {
        return '<li><span class="sp-spend__d">' + mdText(e.date) + '</span><span class="sp-spend__t">' + (e.tag ? '<em>' + escapeHtml(e.tag) + '</em>' : '') + escapeHtml(e.text || '') + (e.who ? '<small>' + escapeHtml(e.who) + '</small>' : '') + '</span><span class="sp-spend__m">−' + formatNumber(e.amount) + '</span>' +
          '<button type="button" class="sp-spend__x" data-action="sp-spend-del" data-sid="' + escapeHtml(e.id) + '" aria-label="이 사용 내역 지우기">×</button></li>';
      }).join('') + (list.length > 4 && !more ? '<li class="sp-spend__more"><button type="button" data-action="sp-spend-more">이전 ' + (list.length - 4) + '건 더 보기 ▾</button></li>' : '') + '</ul>';
    } else h += '<p class="sp-spend__empty">아직 쓴 기록이 없어요. 아래에 쓴 곳과 금액을 적어 주세요.</p>';
    var tags = spendTags(), dr = ui.spDraft[sp.id] || {};
    h += '<form class="sp-spend__form" data-spend-form>' +
      '<div class="sp-spend__row"><input type="date" name="date" value="' + escapeHtml(dr.date || todayStamp()) + '" max="' + todayStamp() + '" aria-label="쓴 날">' +
      '<input type="text" name="text" maxlength="40" placeholder="어디에 썼나요" data-focus-key="sp-text:' + id + '" value="' + escapeHtml(dr.text || '') + '" autocomplete="off" aria-label="쓴 곳">' +
      '<input type="text" name="amount" inputmode="numeric" data-price-input placeholder="금액(원)" data-focus-key="sp-amt:' + id + '" value="' + escapeHtml(dr.amount || '') + '" autocomplete="off" aria-label="금액"></div>' +
      '<div class="sp-tags" role="group" aria-label="사용처 태그">' + tags.map(function (t) {
        var on = ui.spSpendTag === t;
        return '<span class="sp-tag' + (on ? ' is-on' : '') + '"><button type="button" data-action="sp-tag" data-tag="' + escapeHtml(t) + '" aria-pressed="' + on + '">' + escapeHtml(t) + '</button>' + (ui.spTagEdit ? '<button type="button" class="sp-tag__x" data-action="sp-tag-del" data-tag="' + escapeHtml(t) + '" aria-label="' + escapeHtml(t) + ' 태그 지우기">×</button>' : '') + '</span>';
      }).join('') +
      '<button type="button" class="sp-tag sp-tag--add" data-action="sp-tag-add">＋ 태그</button>' +
      '<button type="button" class="sp-tag sp-tag--edit" data-action="sp-tag-edit" aria-pressed="' + ui.spTagEdit + '">' + (ui.spTagEdit ? '완료' : '편집') + '</button></div>' +
      '<button type="submit" class="btn btn--primary sp-spend__add">− 사용 추가</button></form>';
    h += '<label class="sp-useby">⏰ 사용 기한 <input type="date" name="spUseBy" value="' + escapeHtml(sp.useBy || '') + '" aria-label="사용 기한">' + (sp.useBy ? '<span>' + (daysFromToday(sp.useBy) >= 0 ? 'D-' + daysFromToday(sp.useBy) : '지남') + '</span>' : '<span class="mut">있으면 적어 두세요</span>') + '</label>';
    return h + '</section>';
  }
  function addSpend(sp, form) {
    var amt = parseInt(String(form.elements.amount.value || '').replace(/[^\d]/g, ''), 10);
    if (!(amt > 0)) { showToast('쓴 금액을 적어 주세요.'); form.elements.amount.focus(); return; }
    var date = form.elements.date.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = todayStamp();
    var text = String(form.elements.text.value || '').trim().slice(0, 40), tag = ui.spSpendTag || '';
    if (!text && !tag) { showToast('어디에 썼는지 적거나 태그를 골라 주세요.'); form.elements.text.focus(); return; }
    sp.spends = (sp.spends || []).concat([{ id: uid(), date: date, tag: tag, text: text, amount: amt, who: myName() }])
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    ui.spSpendTag = ''; delete ui.spSpendOpen[sp.id]; delete ui.spDraft[sp.id];
    commit(); act('support', '‘' + sp.title + '’ 사용 ' + formatNumber(amt) + '원' + (tag ? ' · ' + tag : '') + (text ? ' · ' + text : ''));
    var left = spReceived(sp) - spSpent(sp);
    showToast('사용 ' + formatNumber(amt) + '원 기록 · 남은 돈 ' + formatNumber(left) + '원');
    var f = document.querySelector('[data-focus-key="sp-text:' + sp.id + '"]'); if (f) f.focus();
  }
  function balanceCardHtml(b) {
    if (!b.items.length) return '';
    var pct = b.rec > 0 ? Math.max(0, Math.min(100, Math.round(b.left / b.rec * 100))) : 0;
    return '<button type="button" class="sp-balance" data-action="sp-filter" data-filter="balance"><span class="sp-balance__row"><span>받은 지원금 남은 돈</span><span>' + b.items.length + '개 항목</span></span>' +
      '<b class="sp-balance__big' + (b.left < 0 ? ' is-minus' : '') + '">' + formatNumber(b.left) + '원</b><span class="sp-bar"><i style="width:' + pct + '%"></i></span>' +
      '<span class="sp-balance__sub">받은 ' + formatNumber(b.rec) + '원 중 ' + formatNumber(b.spent) + '원 사용</span></button>';
  }
  function balanceListHtml(b) {
    var rows = b.items.slice().sort(function (x, y) { return (spReceived(y) - spSpent(y)) - (spReceived(x) - spSpent(x)); });
    var h = '<li class="sp-bal-list">' + (rows.length ? rows.map(function (sp) {
      var left = spReceived(sp) - spSpent(sp);
      return '<button type="button" class="sp-bal-row" data-action="open-support" data-support-id="' + escapeHtml(sp.id) + '"><span><b>' + escapeHtml(sp.title) + '</b><small>' + (sp.useBy ? '기한 ' + escapeHtml(sp.useBy.replace(/-/g, '.')) : (sp.spends || []).length + '건 사용') + '</small></span>' +
        '<span class="sp-bal-row__r"><b class="' + (left < 0 ? 'is-minus' : '') + '">' + formatNumber(left) + '원</b><small>' + escapeHtml(formatWonShort(spReceived(sp))) + ' 중</small></span></button>';
    }).join('') : '<p class="sp-spend__empty">아직 받은 지원금이 없어요.</p>') + '</li>';
    var waiting = state.supports.filter(function (sp) { return !spTracked(sp) && sp.status !== 'na' && isVoucher(sp) && spReceived(sp) > 0; });
    if (waiting.length) h += '<li class="sp-bal-wait"><b>받으면 여기에 추가돼요</b><p>' + waiting.map(function (sp) { return escapeHtml(sp.title) + (sp.amountWon ? ' ' + escapeHtml(formatWonShort(sp.amountWon)) : ''); }).join(' · ') + '</p><p class="mut">상태를 ‘받음’으로 바꾸면 자동으로 잔액 관리가 시작돼요. 현금 지원은 팝업에서 ‘사용 내역 기록하기’를 누르면 돼요.</p></li>';
    return h;
  }
  function supportCardBalanceHtml(sp) {
    if (!spTracked(sp)) return '';
    var rec = spReceived(sp), spent = spSpent(sp), left = rec - spent;
    return '<div class="sp-card-bal"><span class="sp-bar"><i style="width:' + pctLeft(sp) + '%"></i></span><span class="sp-card-bal__row"><span>' + formatNumber(spent) + '원 사용</span><span>남은 돈 <b class="' + (left < 0 ? 'is-minus' : '') + '">' + formatNumber(left) + '원</b></span></span></div>';
  }

  // 팝업: 카드 하나의 자세한 내용(또는 수정 폼)
  function supportModalHtml(sp) {
    var id = escapeHtml(sp.id), href = safeHref(sp.link), editing = ui.supportEdit === sp.id;
    var h = '<div class="modal__head"><h3 class="modal__title" id="support-modal-title">' + escapeHtml(sp.title) + '</h3><button type="button" class="modal__close" data-action="modal-close" aria-label="닫기" data-focus-key="sp-modal-close">×</button></div>';
    if (editing) return h + supportFormHtml(sp);
    h += '<div class="modal__body">';
    h += '<p class="modal__meta"><span class="sp-stat sp-stat--' + sp.status + '">' + SUPPORT_STATUS_LABEL[sp.status] + '</span><span class="modal__stage">' + SUPPORT_STAGE_LABEL[sp.stage] + '</span></p>';
    if (sp.amount) h += '<p class="support__amount support__amount--big">' + escapeHtml(sp.amount) + '</p>';
    h += supportDueHtml(sp);
    if (sp.where || href) h += '<div class="support__where">' + (sp.where ? sp.where.split(/\s*,\s*/).filter(Boolean).map(function (w) { return '<span>' + escapeHtml(w) + '</span>'; }).join('') : '') + (href ? '<a class="support__where-link" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">공식 안내 열기 ↗</a>' : '') + '</div>';
    h += supportStepsHtml(sp);
    h += spendSectionHtml(sp);
    h += '<div class="modal__rows">';
    if (sp.target) h += '<p class="support__row"><b>대상</b>' + escapeHtml(sp.target) + '</p>';
    if (sp.benefit) h += '<p class="support__row"><b>내용</b>' + escapeHtml(sp.benefit) + '</p>';
    if (sp.howto) h += '<p class="support__row"><b>신청</b>' + escapeHtml(sp.howto) + '</p>';
    if (sp.memo) h += '<p class="support__row"><b>메모</b>' + escapeHtml(sp.memo) + '</p>';
    if (!sp.target && !sp.benefit && !sp.howto && !sp.memo) h += '<p class="support__row support__row--empty">자세한 내용이 없습니다. ‘수정’으로 대상·내용·신청 방법을 적어 두세요.</p>';
    h += '</div>';
    h += '<div class="modal__actions"><button type="button" class="btn btn--small" data-action="edit-support" data-focus-key="sp-edit:' + id + '">수정</button><button type="button" class="btn btn--small btn--danger" data-action="delete-support">삭제</button><button type="button" class="btn btn--primary btn--small modal__done" data-action="modal-close">닫기</button></div>';
    return h + '</div>';
  }
  function renderSupportModal() {
    var modal = $('#support-modal'); if (!modal) return;
    var sp = ui.supportModal ? findSupport(ui.supportModal) : null;
    if (!sp) { ui.supportModal = null; modal.hidden = true; modal.innerHTML = ''; document.body.classList.remove('has-modal'); return; }
    var box = modal.querySelector('.modal__box');
    modal.innerHTML = '<div class="modal__box" role="dialog" aria-modal="true" aria-labelledby="support-modal-title" data-support-id="' + escapeHtml(sp.id) + '">' + supportModalHtml(sp) + '</div>';
    modal.hidden = false; document.body.classList.add('has-modal');
  }
  function openSupportModal(id) {
    if (!findSupport(id)) return;
    ui.supportModal = id; ui.supportEdit = null; ui.spSpendTag = ''; ui.spTagEdit = false;
    renderSupports();
    var c = document.querySelector('[data-focus-key="sp-modal-close"]'); if (c) c.focus();
  }
  function closeSupportModal() {
    var was = ui.supportModal;
    ui.supportModal = null; ui.spSpendTag = ''; ui.spTagEdit = false; if (ui.supportEdit && ui.supportEdit !== 'new') ui.supportEdit = null;
    renderSupports();
    var back = was ? document.querySelector('[data-focus-key="sp-head:' + was + '"]') : null; if (back) back.focus();
  }
  function normalizeSupportTracking(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach(function (key) {
      if (key === 'leaveStart') {
        var date = raw[key];
        if (typeof date === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) && isoOf(dateOf(date)) === date) out[key] = date;
      } else if (raw[key] === true && /^(?:general-[1-8]|dental-[1-4]|leave-[1-9]\d{3}-\d{2}-\d{2}-(?:applied|paid)|(?:parent|child)-[1-9]\d{3}-(?:0[1-9]|1[0-2]))$/.test(key)) {
        out[key] = true;
      }
    });
    return out;
  }

  function supportCheck(key, label) {
    return '<input type="checkbox" data-support-check="' + key + '" aria-label="' + escapeHtml(label) + '"' +
      (state.supportTracking[key] ? ' checked' : '') + '>';
  }

  function renderSupportTracking() {
    var tracking = state.supportTracking;
    ['general', 'dental'].forEach(function (kind) {
      var inputs = document.querySelectorAll('#mapo-checkups [data-support-check^="' + kind + '-"]'), count = 0;
      Array.prototype.forEach.call(inputs, function (input) {
        input.checked = tracking[input.dataset.supportCheck] === true;
        if (input.checked) count++;
      });
      $('#checkup-count-' + kind).textContent = count + ' / ' + inputs.length + ' 완료';
    });

    var start = tracking.leaveStart || '', startInput = $('#support-leave-start');
    if (startInput !== document.activeElement) startInput.value = start;
    var labels = ['신청', '입금'], rows = '';
    if (start) {
      for (var i = 0; i < 6; i++) {
        var from = addMonthsIso(start, i);
        var through = addDaysIso(addMonthsIso(start, i + 1), -1);
        var cycle = (i + 1) + '개월차';
        rows += '<tr><th scope="row">' + cycle + '</th><td><time>' + from.replace(/-/g, '.') + '</time><time>~ ' +
          through.replace(/-/g, '.') + '</time></td>' + ['applied', 'paid'].map(function (status, j) {
          return '<td class="support-check-cell">' + supportCheck('leave-' + from + '-' + status, cycle + ' ' + labels[j] + ' 확인') + '</td>';
        }).join('') + '</tr>';
      }
    }
    $('#support-leave-table').hidden = !start;
    $('#support-leave-rows').innerHTML = rows;
    $('#support-leave-empty').hidden = !!start;

    var month = ui.supportBenefitMonth || currentMonth();
    $('#support-benefit-month').textContent = monthLabel(month);
    var birth = state.birthDate || '';
    var age = birth ? (+month.slice(0, 4) - +birth.slice(0, 4)) * 12 + +month.slice(5, 7) - +birth.slice(5, 7) : -1;
    var parent = age >= 0 && age < 24, child = age >= 0 && age < 108;
    var missing = birth ? '지급 기간 아님' : '생년월일을 먼저 등록하세요';
    var benefits = [
      ['부모급여', 'parent', parent, parent ? '생후 ' + age + '개월 · 월 ' + (age < 12 ? '100만' : '50만') + ' 원 기준' : missing],
      ['아동수당', 'child', child, child ? '만 9세 생일이 속한 달의 전달까지' : missing]
    ];
    $('#support-benefit-checks').innerHTML = benefits.map(function (b) {
      return '<div class="support-benefit-row"><div><b>' + b[0] + '</b><small>' + b[3] + '</small></div>' +
        (b[2] || tracking[b[1] + '-' + month] ? '<label>' + supportCheck(b[1] + '-' + month, b[0] + ' ' + monthLabel(month) + ' 입금 확인') + ' 입금 확인</label>' : '') + '</div>';
    }).join('');
  }

  function saveSupportCheck(input) {
    var key = input.dataset.supportCheck;
    if (input.checked) state.supportTracking[key] = true;
    else delete state.supportTracking[key];
    commit();
    var current = document.querySelector('[data-support-check="' + key + '"]');
    if (current) current.focus({ preventScroll: true });
  }

  function renderSupports() {
    renderSupportTracking();
    renderSupportModal();
    var list = $('#support-list'); if (!list) return;
    var stats = $('#supports-stats');
    var all = state.supports;
    var counts = { todo: 0, applied: 0, received: 0, na: 0 };
    var won = 0, soon = 0;
    all.forEach(function (x) {
      counts[x.status] = (counts[x.status] || 0) + 1;
      if (x.status !== 'na' && typeof x.amountWon === 'number') won += x.amountWon;
      var iso = supportDueDate(x);
      if (iso && (x.status === 'todo' || x.status === 'applied') && daysFromToday(iso) <= 30) soon++;
    });
    var done = counts.applied + counts.received, total = all.length - counts.na;
    if (stats) {
      if (!all.length) stats.innerHTML = '';
      else stats.innerHTML = '<div class="sp-sum"><div><b>' + (won ? '약 ' + escapeHtml(formatWonShort(won)) : '–') + '</b><small>받을 수 있는 금액</small></div><div class="sp-sum__mid"><b>' + done + ' / ' + total + '</b><small>신청·수령</small></div><div><b class="' + (soon ? 'is-soon' : '') + '">' + soon + '건</b><small>기한 30일 안</small></div></div>' +
        balanceCardHtml(balanceSummary()) +
        '<div class="sp-filter" role="group" aria-label="상태로 보기">' + [['all', '전체', all.length], ['todo', '할 일', counts.todo], ['applied', '신청함', counts.applied], ['received', '받음', counts.received], ['balance', '남은 돈', '']].map(function (o) {
          return '<button type="button" class="sp-filter__btn' + (ui.supportFilter === o[0] ? ' is-active' : '') + '" data-action="sp-filter" data-filter="' + o[0] + '" aria-pressed="' + (ui.supportFilter === o[0] ? 'true' : 'false') + '">' + o[1] + '<b>' + o[2] + '</b></button>';
        }).join('') + '</div>';
    }
    var cnt = $('#supports-count'); if (cnt) cnt.textContent = all.length ? all.length + '개' : '';
    var html = '';
    if (ui.supportEdit === 'new') html += '<li class="support support--editing">' + supportFormHtml(null) + '</li>';
    if (!all.length && ui.supportEdit !== 'new') {
      html += '<li class="datecard-empty">아직 항목이 없습니다. ‘항목 추가’로 첫만남이용권, 부모급여, 산후조리경비 같은 지원을 하나씩 정리해 보세요.</li>';
    }
    if (ui.supportFilter === 'balance') { list.innerHTML = html + balanceListHtml(balanceSummary()); var ab = $('#add-support-btn'); if (ab) ab.hidden = ui.supportEdit === 'new'; return; }
    var byStatus = function (x) { return ui.supportFilter === 'all' || x.status === ui.supportFilter; };
    SUPPORT_STAGES.forEach(function (st) {
      var items = all.filter(function (x) { return x.stage === st && byStatus(x); });
      if (!items.length) return;
      items.sort(function (a, b) {
        var da = supportDueDate(a), db = supportDueDate(b);
        var oa = a.status === 'na' ? 1 : 0, ob = b.status === 'na' ? 1 : 0;
        if (oa !== ob) return oa - ob;
        if (da && db && da !== db) return da < db ? -1 : 1;
        if (!!da !== !!db) return da ? -1 : 1;
        return all.indexOf(a) - all.indexOf(b);
      });
      var stageSoon = items.filter(function (x) { var iso = supportDueDate(x); return iso && (x.status === 'todo' || x.status === 'applied') && daysFromToday(iso) <= 30; }).length;
      html += '<li class="sp-stage" id="sp-stage-' + st + '"><span class="sp-stage__name">' + SUPPORT_STAGE_LABEL[st] + '</span><span class="sp-stage__meta">' + items.length + '건' + (stageSoon ? ' · 기한 주의 ' + stageSoon : '') + '</span></li>';
      items.forEach(function (sp) {
        if (ui.supportEdit === sp.id && ui.supportModal !== sp.id) html += '<li class="support support--editing" data-support-id="' + escapeHtml(sp.id) + '">' + supportFormHtml(sp) + '</li>';
        else html += supportCardHtml(sp);
      });
    });
    if (all.length && !html.replace(/<li class="support support--editing">[\s\S]*?<\/li>/, '')) html += '<li class="datecard-empty">이 상태에 해당하는 항목이 없습니다.</li>';
    list.innerHTML = html;
    var addBtn = $('#add-support-btn'); if (addBtn) addBtn.hidden = ui.supportEdit === 'new';
  }
  function formatWonShort(n) {
    if (n >= 100000000) return (n / 100000000).toFixed(n % 100000000 ? 1 : 0) + '억원';
    if (n >= 10000) return formatNumber(Math.round(n / 10000)) + '만원';
    return formatNumber(n) + '원';
  }
  function readSupportForm(form) {
    var g = function (n, max) { return (form.elements[n] && form.elements[n].value || '').replace(/\r\n?/g, '\n').trim().slice(0, max); };
    var dl = form.elements.deadline.value; if (dl && !/^\d{4}-\d{2}-\d{2}$/.test(dl)) dl = '';
    var st = form.elements.status.value; if (SUPPORT_STATUS.indexOf(st) === -1) st = 'todo';
    var stage = form.elements.stage.value; if (SUPPORT_STAGES.indexOf(stage) === -1) stage = 'birth';
    var wonRaw = g('amountWon', 20).replace(/[^\d]/g, ''); var won = wonRaw ? parseInt(wonRaw, 10) : null;
    var base = form.elements.dueBase.value; if (SUPPORT_DUE_BASE.indexOf(base) === -1) base = '';
    var daysRaw = g('dueDays', 8).replace(/[^\d-]/g, ''); var days = daysRaw && /^-?\d+$/.test(daysRaw) ? parseInt(daysRaw, 10) : null;
    return { title: g('title', 60), stage: stage, amount: g('amount', 40), amountWon: won, target: g('target', 300), benefit: g('benefit', 500), howto: g('howto', 500), where: g('where', 120), dueBase: base, dueDays: days, dueText: g('dueText', 60), deadline: dl, link: g('link', 300), status: st, memo: g('memo', 500) };
  }
  function submitSupportForm(form) {
    var v = readSupportForm(form);
    var err = $('[data-error]', form);
    if (!v.title) { err.textContent = '지원 이름을 입력하세요.'; err.hidden = false; form.elements.title.focus(); return; }
    var key = form.dataset.supportForm;
    if (key === 'new') {
      var created = { id: uid() }; Object.keys(v).forEach(function (k) { created[k] = v[k]; });
      state.supports.push(created);
      ui.supportEdit = null; ui.supportModal = created.id; commit(); act('support', '지원 항목 ‘' + v.title + '’ 추가'); showToast('지원 항목을 저장했습니다.');
    } else {
      var sp = findSupport(key); if (!sp) { ui.supportEdit = null; render(); return; }
      Object.keys(v).forEach(function (k) { sp[k] = v[k]; });
      ui.supportEdit = null; commit(); act('support', '지원 항목 ‘' + v.title + '’ 수정'); showToast('지원 항목을 수정했습니다.');
    }
  }
  function setSupportStatus(id, status) {
    var sp = findSupport(id); if (!sp || SUPPORT_STATUS.indexOf(status) === -1 || sp.status === status) return;
    sp.status = status; commit(); act('support', '지원 항목 ‘' + sp.title + '’ 상태 → ' + SUPPORT_STATUS_LABEL[status]);
  }
  function deleteSupport(id) {
    var idx = -1; for (var i = 0; i < state.supports.length; i++) if (state.supports[i].id === id) idx = i;
    if (idx < 0) return;
    var sp = state.supports[idx];
    if (!window.confirm('‘' + sp.title + '’ 항목을 삭제할까요?')) return;
    state.supports.splice(idx, 1); if (ui.supportEdit === id) ui.supportEdit = null; if (ui.supportModal === id) ui.supportModal = null;
    commit(); act('support', '지원 항목 ‘' + sp.title + '’ 삭제');
    showToast('지원 항목을 삭제했습니다.', function () { state.supports.splice(Math.min(idx, state.supports.length), 0, sp); commit(); showToast('삭제를 취소했습니다.'); });
  }
  // 처음 한 번: 2026년 기준 국가·서울시·마포구 지원 항목을 채운다(이미 항목이 있으면 건드리지 않음). 되돌리기 가능.
  var SUPPORT_SEED = [
    { stage: 'now', title: '임신·출산 진료비 바우처', amount: '100만원', amountWon: 1000000, where: '국민건강보험공단, 산부인과', dueText: '임신 중 발급 · 출산 후 2년까지 사용', target: '임신 확인된 산모', benefit: '국민행복카드로 진료비 지원(금액은 공단 안내로 확인). 분만 예정일 이후 2년까지 사용.', howto: '산부인과에서 임신확인서(건강보험 임신·출산 진료비 지급 신청서) 발급 → 카드사·공단 홈페이지·공단 지사에서 신청', link: 'https://www.nhis.or.kr' },
    { stage: 'now', title: '서울시 임산부 교통비', amount: '70만원', amountWon: 700000, where: '몽땅정보통, 주민센터', dueBase: 'birth', dueDays: 90, dueText: '출산 후 3개월까지 신청', target: '신청일 기준 서울 6개월 이상 거주한 임산부 (첫째 70만원 · 둘째 80만원 · 셋째 이상 100만원)', benefit: '교통비 70만원 포인트. 버스·지하철·택시·기차·유류비 등 교통 가맹점에서 사용.', howto: '임신 12주부터 출산 후 3개월까지 몽땅정보통(umppa.seoul.go.kr) 또는 주민센터에서 신청. 국민행복카드(신한·삼성·KB·우리·롯데·BC) 필요.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'now', title: '마포구 보건소 산전 검사 · 엽산·철분제', amount: '무료', amountWon: 0, where: '마포구 보건소', dueText: '임신 중 (철분제는 16주부터)', target: '마포구 거주 임산부', benefit: '엽산제(임신 전~12주)·철분제(16주~분만) 지급, 산전 기본검사, 임산부 등록 관리.', howto: '보건소 모자보건실 방문. 신분증·임신확인서(또는 산모수첩) 지참. 운영 시간과 제공 항목은 보건소에 확인.', link: 'https://www.mapo.go.kr/site/health/home' },
    { stage: 'now', title: '맘편한 코레일 (임산부 기차 할인)', amount: '일반실 40% · KTX 특실은 일반실 값', amountWon: null, where: '정부24, 코레일 역 창구, 주민센터, 보건소', dueBase: 'due', dueDays: 365, dueText: '출산예정일부터 1년까지 할인', target: '코레일 회원으로 가입한 임산부 본인. 동반 1인까지 함께 할인(임산부 없이 동반자만은 불가).', benefit: 'KTX·ITX·무궁화 등 코레일 모든 열차의 일반실 운임 40% 할인. KTX 특실은 일반실 가격으로 이용(무료 업그레이드). 할인 기간은 임신확인서의 출산예정일부터 1년이라 출산 후 조리원·병원·친정 갈 때도 쓸 수 있어요. 다른 할인과 중복은 안 돼요.', howto: '정부24 ‘맘편한임신 원스톱서비스’에서 함께 신청하거나, 신분증과 임신확인서(산모수첩 가능)를 들고 역 창구·주민센터·보건소에서 등록 → 코레일톡에서 할인 승차권 예매. 출산 후 1년 안이면 역 창구에서 출생일을 기준으로도 등록할 수 있어요. 문의 1544-7788.', link: 'https://www.letskorail.com' },
    { stage: 'birth', title: '출생신고', amount: '', amountWon: null, where: '주민센터, 정부24', dueBase: 'birth', dueDays: 30, dueText: '출생 후 1개월 안', target: '모든 출생아', benefit: '출생신고를 하면서 ‘행복출산 원스톱 서비스’로 첫만남이용권·부모급여·아동수당·전기요금 감면 등을 한 번에 신청할 수 있음.', howto: '주민센터 방문(출생증명서·신분증) 또는 병원이 출생증명서를 전산 제출한 경우 정부24 온라인 신고. 1개월이 지나면 과태료.', link: 'https://www.gov.kr' },
    { stage: 'birth', title: '첫만남이용권', amount: '200만원', amountWon: 2000000, where: '복지로, 정부24, 주민센터', dueBase: 'birth', dueDays: 30, dueText: '출생신고와 함께 신청 · 출생일부터 1년 사용', target: '출생아 (첫째 200만원, 둘째부터 300만원)', benefit: '국민행복카드 바우처 200만원. 출생일로부터 1년 안에 사용(유흥·사행 업종 제외).', howto: '출생신고 시 행복출산 원스톱으로 함께 신청하거나 복지로·정부24에서 신청.', link: 'https://www.bokjiro.go.kr' },
    { stage: 'birth', title: '서울형 산후조리경비', amount: '100만원', amountWon: 1000000, where: '몽땅정보통, 주민센터', dueBase: 'birth', dueDays: 60, dueText: '출산 후 60일 안 신청', target: '신청일 기준 서울 6개월 이상 거주 산모 (첫째 100만원 · 둘째 120만원 · 셋째 이상 150만원)', benefit: '산모·신생아 건강관리 서비스, 의약품·건강식품, 한약, 산후 운동·심리상담 등에 사용하는 바우처.', howto: '출산 후 60일 안에 몽땅정보통(umppa.seoul.go.kr) 또는 주민센터에서 신청. 사용 기한은 안내 확인.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'birth', title: '산모·신생아 건강관리사(산후도우미) 지원', amount: '첫째 표준 10일 · 본인부담 약 46만원', amountWon: 1002000, where: '마포구 보건소, 복지로, 서울시 임신출산정보센터', dueBase: 'birth', dueDays: 60, dueText: '예정일 40일 전 ~ 출산 후 60일 신청', target: '서울 거주 출산가정. 기준중위소득 150% 이하는 기본지원, 150% 초과도 서울은 예외지원으로 이용 가능(지원금이 적음).', benefit: '건강관리사가 집으로 와서 산모 회복과 신생아 돌봄(목욕·수유 도움 등)을 해 줘요. 첫째 단태아는 단축 5일·표준 10일·연장 15일(둘째부터 10·15·20일). 표준 10일 본인부담: 중위 150% 이하 약 46.2만원, 150% 초과 약 70만원, 기초·차상위 약 29.9만원(정부지원 약 76~117만원). 바우처는 출산일부터 90일 안에 사용.', howto: '국민행복카드를 먼저 만들고 → 복지로·서울시 임신출산정보센터 온라인 또는 마포구 보건소 방문 신청 → 보건소가 소득유형 판정 → 제공기관(업체)을 골라 계약하고 본인부담금 결제 → 출산 후 서비스 시작. 좋은 관리사는 빨리 마감되니 출산 전에 신청·예약해 두세요.', link: 'https://seoul-agi.seoul.go.kr/health-support' },
    { stage: 'birth', title: '출산가구 전기요금 감면', amount: '월 최대 1만6천원', amountWon: null, where: '한전 123, 한전ON', dueBase: 'birth', dueDays: 30, dueText: '출생 후 바로 (신청월부터 적용)', target: '출생 후 3년 미만 영아가 있는 가구', benefit: '전기요금 30% 감면(월 최대 16,000원), 출생일부터 3년.', howto: '한전 고객센터 123 또는 한전ON에서 신청. 주민등록등본. 신청 전 기간은 소급되지 않으니 출생신고 직후 신청.', link: 'https://online.kepco.co.kr' },
    { stage: 'monthly', title: '부모급여', amount: '월 100만원 (0세) · 월 50만원 (1세)', amountWon: 18000000, where: '복지로, 주민센터', dueBase: 'birth', dueDays: 60, dueText: '출생 후 60일 안 신청하면 출생월부터 소급', target: '만 0~1세 아동', benefit: '0세(0~11개월) 월 100만원, 1세(12~23개월) 월 50만원 현금 지급(어린이집 이용 시 보육료 차감).', howto: '출생신고 시 행복출산 원스톱으로 신청 또는 복지로. 60일이 지나면 신청한 달부터 지급.', link: 'https://www.bokjiro.go.kr' },
    { stage: 'monthly', title: '아동수당', amount: '월 10만원', amountWon: 10800000, where: '복지로, 주민센터', dueBase: 'birth', dueDays: 60, dueText: '부모급여와 함께 신청', target: '만 9세 미만 아동 (2026년부터 확대)', benefit: '매월 10만원, 만 9세 생일 전달까지.', howto: '출생신고 시 행복출산 원스톱 또는 복지로에서 부모급여와 함께 신청.', link: 'https://www.bokjiro.go.kr' },
    { stage: 'monthly', title: '아이돌봄서비스 (정부 아이돌보미)', amount: '시간당 12,790원 · 최대 85% 지원', amountWon: null, where: '복지로, 주민센터, 아이돌봄 누리집', dueText: '생후 3개월부터 · 필요할 때 신청', target: '생후 3개월~만 12세 아동 가정. 정부지원은 기준중위소득 250% 이하(가~라형), 넘으면 전액 본인부담으로 이용.', benefit: '아이돌보미가 집으로 와서 아이를 돌봐 줘요. 시간제 기본형 시간당 12,790원(아이 관련 가사 포함 종합형 16,620원), 36개월 이하는 영아종일제도 있어요. 미취학 아동 정부지원: 가형 85%·나형 60%·다형 30%·라형 15%. 시간제 지원은 연 960시간, 1회 최소 2시간(종일제 3시간). 밤 10시~아침 6시·일요일·공휴일은 50% 할증.', howto: '복지로 또는 주민센터에서 아이돌봄서비스 신청 → 소득유형 판정(1주 정도) → 아이돌봄 누리집·앱에 회원가입 후 날짜·시간 예약. 원하는 시간대는 연계가 늦을 수 있어 미리 판정받아 두세요. 서울형 손주돌봄수당도 이 판정 결과가 필요해요. 문의 1577-8136.', link: 'https://www.idolbom.go.kr' },
    { stage: 'local', title: '마포구 출산축하금', amount: '10만원 (첫째)', amountWon: 100000, where: '주민센터, 정부24', dueBase: 'birth', dueDays: 30, dueText: '출생신고 때 함께 신청 (출생일부터 1년 안)', target: '출생신고를 마포구에 하고, 신청일까지 6개월 이상 마포구에 주민등록을 둔 보호자(신생아와 같은 세대)', benefit: '첫째 10만원 · 둘째 50만원 · 셋째 100만원 · 넷째 300만원 · 다섯째 이상 500만원. 장애인 부모 가정은 최대 150만원 추가. (마포구 출산 및 양육 지원 조례)', howto: '출생신고 때 주민센터에서 ‘행복출산 원스톱 서비스’로 함께 신청(양육수당·아동수당·첫만남이용권과 한 번에). 정부24에서도 가능. 지급 계좌 준비.', link: 'https://www.mapo.go.kr/site/main/content/mapo05010703' },
    { stage: 'local', title: '서울 엄마아빠택시 (영아 택시 포인트)', amount: '연 10만원 포인트', amountWon: 100000, where: '몽땅정보통, 주민센터', dueText: '출생 후 24개월까지', target: '서울 거주 24개월 이하 영아 가정 (운영 조건은 해마다 바뀜 → 신청 전 확인)', benefit: '병원 방문 등 외출 시 택시 이용료 포인트 지원.', howto: '몽땅정보통(umppa.seoul.go.kr) 또는 주민센터에서 신청. 지원 금액·조건은 2026년 공고로 확인.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'local', title: '서울형 손주돌봄수당 (조부모·친인척 돌봄)', amount: '월 30만원 (영아 1명)', amountWon: 3900000, where: '탄생육아 몽땅정보통, 자치구', dueText: '생후 23개월부터 신청 · 매월 1~15일', target: '서울 거주 24~36개월 영아 가정, 기준중위소득 150% 이하(맞벌이는 합산소득 25% 경감, 3인 이하 월 803.9만원·4인 974.3만원). 돌봄은 조부모 등 4촌 이내 19세 이상 친인척(다른 시도 거주도 가능).', benefit: '친인척이 월 40시간 이상 돌보면 영아 1명 월 30만원(2명 45만원·3명 60만원)을 24~36개월 동안 매달 받아요(최대 약 390만원). 돌봄 다음 달 20일 입금. 친인척 대신 협약 민간 돌봄업체 이용권(1명 월 15~30만원)을 고를 수도 있어요. 그 달에 정부 아이돌봄서비스를 쓰면 지원되지 않아요.', howto: '먼저 복지로에서 아이돌봄서비스 판정을 받아 두고 → 탄생육아 몽땅정보통 회원가입, 돌봄 조력자 사전교육 이수(돌봄 전월 말까지) → 매월 1~15일 온라인 신청(가족관계증명서, 조력자 통장사본) → 자치구가 25일까지 선정 안내.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'now', title: '서울아기 건강 첫걸음 (간호사 가정 방문)', amount: '무료 · 간호사 가정 방문', amountWon: null, where: '마포구 보건소 모자보건센터, e보건소, 아이마중 앱', dueBase: 'birth', dueDays: 42, dueText: '임신 20주 ~ 출산 후 6주 안 신청', target: '마포구에 주민등록된 임신 20주 이상 임산부와 2세 미만 영유아 가정(모든 출산가정).', benefit: '출산 후 8주 안에 간호사가 집으로 1~4회(회당 60~90분) 와서 산모·신생아 건강 확인, 모유수유·신생아 돌보기·수면 교육, 산후우울 평가, 예방접종·검진 안내를 해 줘요. 도움이 더 필요한 가정은 2세까지 이어서 방문해요. 부모모임도 있어요.', howto: '보건소 방문 또는 e보건소(e-health.go.kr)·아이마중 앱에서 신청. 문의: 마포구 모자보건센터 02-3153-9067~9070.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'now', title: '서울 35세 이상 임산부 의료비', amount: '최대 50만원', amountWon: null, where: '탄생육아 몽땅정보통, 마포구 보건소', dueBase: 'birth', dueDays: 180, dueText: '출산 후 6개월 안 신청 (구별로 확인)', target: '서울 거주, 출산 예정 연도 기준 만 35세 이상 임산부(2026년 출산은 1991년생 이전 출생).', benefit: '임신 확인일부터 분만 전까지 외래 진료·검사 본인부담금을 임신 1회당 최대 50만원까지 지원해요. 입원비·약국 영수증·제증명료는 빠져요.', howto: '몽땅정보통 온라인 또는 보건소 방문 신청. 진료비 영수증과 세부내역서 준비.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'now', title: '고위험 임산부 의료비', amount: '입원 치료비 최대 300만원', amountWon: null, where: '마포구 보건소, e보건소', dueBase: 'birth', dueDays: 180, dueText: '분만 후 6개월 안 신청', target: '조기진통, 분만 관련 출혈, 중증 임신중독증 등 고위험 임신질환으로 입원 치료를 받은 임산부. 서울은 소득과 관계없이 지원해요.', benefit: '고위험 임신질환 입원 치료비 중 본인이 낸 금액(전액 본인부담·비급여 등)을 1인당 최대 300만원까지 돌려받아요. 외래 진료나 일반 산전 검사는 대상이 아니에요.', howto: '분만 후 6개월 안에 보건소 방문 또는 온라인 신청. 진단서, 입원 진료비 영수증·세부내역서 준비. 대상 질환은 보건소에서 확인.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'now', title: '임산부 자동차 표지 (마포구)', amount: '무료 · 주차 편의', amountWon: null, where: '마포구 보건소', dueText: '임신 중 신청', target: '마포구 거주 임산부.', benefit: '임산부가 탄 차량임을 알리는 표지를 받아 임산부 배려 주차구역을 이용하기 쉬워져요.', howto: '보건소 방문 신청(산모수첩·신분증·차량 정보). 사용 기간은 보건소 안내를 확인하세요.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'now', title: '모자건강교실 (마포구 보건소)', amount: '무료 교육', amountWon: null, where: '마포구 보건소', dueText: '보건소 일정 확인', target: '마포구 임산부와 가족.', benefit: '출산 준비, 모유수유, 신생아 돌보기 같은 임신·출산·육아 교육을 보건소에서 운영해요.', howto: '마포구 보건소 누리집 공지에서 일정 확인 후 신청.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'now', title: '영양플러스', amount: '보충식품 꾸러미 + 영양 교육', amountWon: null, where: '마포구 보건소', dueText: '임신 중 ~ 영유아 만 6세 전', target: '임산부·출산 수유부·만 6세 미만 영유아 중 기준중위소득 80% 이하이면서 빈혈·저체중 등 영양 위험 요인이 있는 가정.', benefit: '보건소가 영양 상태를 평가하고 우유·달걀·쌀 같은 맞춤 보충식품을 보내 주며 영양 교육을 해 줘요.', howto: '보건소 방문 신청 후 영양 평가.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'birth', title: '배우자 출산휴가 (남편)', amount: '20일 유급 · 여러 번 나눠 사용', amountWon: null, where: '회사 인사팀, 고용24', dueBase: 'birth', dueDays: 120, dueText: '출산일부터 120일 안 사용', target: '근로자의 배우자가 출산했을 때.', benefit: '20일 유급휴가를 쓸 수 있고 여러 번(최대 4회) 나눠 쓸 수 있어요. 우선지원대상기업(중소기업) 근로자는 20일분 급여를 정부가 지원해요(상한 있음).', howto: '회사에 사용 신청 → 중소기업이면 휴가 뒤 고용24에서 배우자 출산휴가급여 신청. 회사 규정 먼저 확인.', link: 'https://www.work24.go.kr' },
    { stage: 'birth', title: '출산전후휴가급여 (아내)', amount: '90일 · 월 최대 220만원', amountWon: null, where: '회사, 고용24', dueText: '출산 후 1년 안 신청', target: '출산일 기준 고용보험에 가입해 일하고 있는 근로자(가입 기간 180일 이상).', benefit: '출산 전후 90일(다태아 120일) 휴가 동안 통상임금 기준 급여를 받아요. 우선지원대상기업은 90일 전부, 대기업은 마지막 30일분을 고용보험에서 지급(월 상한 있음).', howto: '회사에서 휴가 확인서 발급 → 고용24 신청.', link: 'https://www.work24.go.kr' },
    { stage: 'birth', title: '고용보험 미적용자 출산급여 (+서울 추가)', amount: '150만원 + 서울 90만원', amountWon: null, where: '고용24, 고용센터, 몽땅정보통', dueText: '출산 후 1년 안 신청', target: '1인 사업자·프리랜서·특고 등 고용보험을 적용받지 못하는 출산 여성. 출산 전 18개월 중 3개월 이상 소득활동, 출산일 기준으로 판단해요.', benefit: '정부가 150만원(월 50만원×3개월)을 주고, 서울시가 90만원을 더해 총 240만원이에요. 같은 출산으로 고용보험 출산휴가급여를 받으면 중복 불가.', howto: '출산 후 1년 안에 고용24 또는 고용센터 신청(소득활동 증빙). 서울 추가분은 몽땅정보통 신청.', link: 'https://www.work24.go.kr' },
    { stage: 'birth', title: '1인 자영업자 아빠 출산휴가 지원 (서울)', amount: '하루 8만원 · 최대 15일', amountWon: null, where: '몽땅정보통, 마포구 보건소', dueText: '자녀 출생 후 120일 안 휴가', target: '임산부 배우자를 둔 1인 자영업자·프리랜서(고용보험 미적용) 아빠.', benefit: '자녀 출생 후 120일 안에 출산휴가를 쓰면 하루 8만원씩 최대 15일(120만원)을 지원해요.', howto: '휴가 사용 후 몽땅정보통에서 신청.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'birth', title: '신생아 선천성 대사이상·난청 검사비', amount: '검사 본인부담 지원', amountWon: null, where: '마포구 보건소, e보건소', dueBase: 'birth', dueDays: 365, dueText: '출생 28일 안 검사 · 1년 안 신청', target: '기준중위소득 180% 이하 가구(다자녀는 소득 무관)의 신생아.', benefit: '출생 후 28일 안에 받은 선천성 대사이상 선별검사 본인부담금과 확진검사비 일부, 신생아 청각 선별·확진검사 본인부담금을 지원해요.', howto: '출산 병원·조리원에서 검사(대부분 자동 진행) → 영수증·결과지로 보건소나 e보건소에서 신청.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'birth', title: '미숙아·선천성이상아 의료비', amount: '서울 미숙아 최대 2,000만원', amountWon: null, where: '마포구 보건소', dueText: '최종 퇴원 후 6개월 안 신청', target: '일찍 또는 작게 태어나 신생아집중치료를 받은 미숙아, 선천성 이상으로 수술·치료가 필요한 아기.', benefit: '입원·수술 치료비 본인부담금을 지원해요. 서울시는 2026년부터 미숙아 지원 한도를 최대 2,000만원으로 늘렸어요.', howto: '퇴원 후 6개월 안에 보건소 신청. 진단서, 진료비 영수증·세부내역서 준비.', link: 'https://mapo.go.kr/site/health/content/health040205' },
    { stage: 'birth', title: '기저귀·조제분유 바우처', amount: '기저귀 월 9만원 · 분유 월 11만원', amountWon: null, where: '복지로, 주민센터, 보건소', dueBase: 'birth', dueDays: 60, dueText: '출생 후 60일 안 신청해야 소급', target: '만 2세 미만 영아 가정 중 기초생활수급·차상위·한부모, 또는 기준중위소득 100% 이하 다자녀·장애인 가구. 분유는 모유수유가 어려운 사유가 필요해요.', benefit: '국민행복카드 바우처로 기저귀 월 9만원, 조제분유 월 11만원을 최대 24개월 지원해요.', howto: '복지로 또는 주민센터·보건소 신청.', link: 'https://www.bokjiro.go.kr' },
    { stage: 'birth', title: '연말정산 출산 혜택 (남편)', amount: '출산공제 30만원 · 조리원 200만원 한도', amountWon: null, where: '회사(연말정산), 홈택스', dueText: '2027년 1~2월 연말정산 (2026년분)', target: '근로소득자(남편)의 2026년 출생 자녀.', benefit: '① 출산 세액공제: 첫째 30만원. ② 산후조리원 비용: 출산 1회 200만원까지 의료비로 공제(실손보험으로 돌려받은 금액 제외). ③ 6세 이하 자녀 의료비는 공제 한도가 없어요. ④ 회사 출산지원금은 출생 후 2년 안 최대 2회까지 전액 비과세.', howto: '산후조리원·병원 영수증을 모아 두고, 연말정산 간소화 자료에 안 잡히면 회사에 직접 제출. 출산지원금 비과세는 회사가 처리해요.', link: 'https://www.hometax.go.kr' },
    { stage: 'birth', title: '신생아 특례 대출', amount: '저금리 주택 구입·전세 대출 · 대환', amountWon: null, where: '주택도시기금(기금e든든), 취급 은행', dueText: '출산 후 2년 안 신청', target: '대출 신청일 기준 2년 안에 출산한 가구, 부부 합산 소득·순자산 기준 이하. 구입(디딤돌)·전세(버팀목)는 무주택이 원칙이에요.', benefit: '디딤돌(구입)·버팀목(전세) 대출을 특례 저금리로 쓸 수 있어요. 1주택자도 기존 기금 대출을 신생아 특례로 갈아타는 대환은 가능하다는 안내가 있어요(조건 확인 필요). 무주택이면 신생아 청약 우선공급도 있어요.', howto: '기금e든든 또는 취급 은행 상담. 소득·자산 기준은 신청 시점 공고로 확인.', link: 'https://enhuf.molit.go.kr' },
    { stage: 'monthly', title: '육아휴직급여 (남편)', amount: '1~3개월 월 최대 250만원', amountWon: null, where: '회사, 고용24', dueText: '자녀 만 8세 이하 · 휴직 1개월 뒤부터 신청', target: '고용보험 가입 기간 180일 이상인 근로자가 만 8세(초2) 이하 자녀를 위해 육아휴직할 때.', benefit: '통상임금 기준 1~3개월은 100%(월 최대 250만원), 4~6개월은 월 최대 200만원, 7개월부터 80%(월 최대 160만원). 하한 월 70만원. 1인 최대 1년(부모 모두 3개월 이상 쓰면 1년 6개월).', howto: '회사에 육아휴직 신청 → 휴직 시작 1개월 뒤부터 고용24에서 급여 신청.', link: 'https://www.work24.go.kr' },
    { stage: 'monthly', title: '6+6 부모육아휴직제', amount: '첫 6개월 상한 인상 (최대 월 450만원)', amountWon: null, where: '회사, 고용24', dueText: '생후 18개월 안', target: '생후 18개월 이내 자녀를 둔 부모가 둘 다 육아휴직을 쓰는 경우.', benefit: '부모가 모두 육아휴직하면 첫 6개월 동안 각자 통상임금 100%를 받고, 월 상한이 단계적으로 올라 6개월째 450만원까지 돼요.', howto: '부모 각각 회사에 육아휴직 신청 → 고용24 신청.', link: 'https://www.work24.go.kr' },
    { stage: 'monthly', title: '육아기 근로시간 단축 급여 (남편)', amount: '줄인 시간만큼 급여 지원', amountWon: null, where: '회사, 고용24', dueText: '자녀 만 12세 이하', target: '만 12세(초6) 이하 자녀를 둔 근로자가 주 15~35시간으로 근무시간을 줄일 때.', benefit: '줄어든 근로시간 중 주 10시간까지는 통상임금 100%(상한 있음), 나머지는 80%를 정부가 지원해요. 육아휴직을 안 쓴 기간만큼 단축 기간을 늘릴 수 있어요.', howto: '회사에 단축 신청 → 고용24에서 급여 신청.', link: 'https://www.work24.go.kr' },
    { stage: 'monthly', title: '가정양육수당', amount: '월 10만원 (24개월부터)', amountWon: null, where: '복지로, 주민센터', dueText: '부모급여 끝나는 24개월에 전환 신청', target: '어린이집·유치원·종일제 아이돌봄을 이용하지 않는 24개월 이상 86개월 미만 미취학 아동.', benefit: '부모급여(0~23개월)가 끝난 뒤 집에서 돌보면 매월 25일 10만원을 현금으로 받아요. 어린이집을 다니는 달은 보육료 바우처로 바뀌어요.', howto: '복지로 또는 주민센터에서 신청(24개월 되기 전 달에 미리).', link: 'https://www.bokjiro.go.kr' },
    { stage: 'local', title: '서울 자녀출산 무주택가구 주거비', amount: '월 30만원 · 2년 (최대 720만원)', amountWon: null, where: '탄생육아 몽땅정보통', dueText: '출산 후 1년 안 · 상·하반기 모집', target: '출산 후 1년 안의 서울 무주택 가구(부부 모두 무주택), 기준중위소득 180% 이하, 전세보증금 5억원·월세 229만원 이하.', benefit: '전세 대출이자나 월세를 증빙하면 월 최대 30만원씩 2년, 최대 720만원을 받아요. 아이를 더 낳으면 기간이 늘어나요.', howto: '몽땅정보통 모집 공고(상·하반기)에 신청 → 선정 후 주거비 납부 내역 제출.', link: 'https://umppa.seoul.go.kr' },
    { stage: 'local', title: '마포구 임산부 친환경농산물', amount: '24만원어치 · 본인 20%', amountWon: null, where: '마포구청 공고', dueText: '매년 7월 추첨 신청 (2026년은 마감)', target: '마포구 거주 임신부 또는 출산 산모(2026년은 2025.1.1. 이후 출산까지). 영양플러스·농식품바우처 참여자는 중복 불가.', benefit: '친환경 농산물 꾸러미를 연 24만원어치 살 수 있고 본인은 20%(4만8천원)만 내요. 추첨으로 뽑아요.', howto: '마포구 공고(보통 7월)에 맞춰 온라인 신청 → 추첨 → 전용몰에서 구매.', link: 'https://www.mapo.go.kr' },
    { stage: 'local', title: '마포구 새 생명 축하꾸러미 · 아이맘택시', amount: '운영 여부 확인 필요', amountWon: null, where: '마포구청, 주민센터', dueText: '출생신고 때 문의', target: '마포구 출산가정, 임산부·영유아 가정.', benefit: '마포구 홍보 자료에 출산가정 ‘새 생명 축하꾸러미’와 임산부·영유아 이동을 돕는 ‘아이맘택시’가 나와요. 2026년 운영 여부와 조건은 확인하지 못했어요.', howto: '출생신고하러 주민센터에 갈 때 함께 물어보세요.', link: 'https://www.mapo.go.kr' },
    { stage: 'local', title: '영유아 발달 정밀검사비 (마포구)', amount: '정밀검사비 지원 (해당 시)', amountWon: null, where: '마포구 보건소', dueText: '영유아 검진 결과에 따라', target: '영유아 건강검진에서 발달 ‘심화평가 권고’를 받은 아이.', benefit: '발달 정밀검사 비용을 지원해요(소득 기준 등은 보건소 확인).', howto: '검진 결과지를 들고 보건소 문의.', link: 'https://mapo.go.kr/site/health/content/health040205' }
  ];
  function seedSupportsOnce() {
    if (ui.supportsSeeded) return;
    ui.supportsSeeded = true; saveUiPrefs();
    if (state.supports.length) return;
    var added = SUPPORT_SEED.map(function (d) {
      return { id: uid(), title: d.title, stage: d.stage, amount: d.amount || '', amountWon: typeof d.amountWon === 'number' ? d.amountWon : null, target: d.target || '', benefit: d.benefit || '', howto: d.howto || '', where: d.where || '', dueBase: d.dueBase || '', dueDays: typeof d.dueDays === 'number' ? d.dueDays : null, dueText: d.dueText || '', deadline: '', link: d.link || '', status: 'todo', memo: '' };
    });
    state.supports = added;
    commit(); act('support', '정부 지원 기본 항목 ' + added.length + '개 채움');
    showToast('2026년 기준 정부·서울시·마포구 지원 ' + added.length + '개를 채웠습니다. 금액·조건은 공식 안내로 한 번 더 확인하세요.', function () {
      state.supports = state.supports.filter(function (x) { return !added.some(function (a) { return a.id === x.id; }); });
      commit(); showToast('기본 항목을 되돌렸습니다.');
    });
  }

  /* ---------- 출산 당일 할 일 ---------- */
  var BT_SEED = [
    ['prep', '제대혈 보관 여부 결정', '당일엔 설명이 머리에 잘 안 들어와요. 미리 상의해서 정해 두기.'],
    ['prep', '카시트 설치 · 세차', '설치 위치, 안전벨트 고정, 신생아 각도까지 미리 숙지. 차 안 청소까지.'],
    ['prep', '출산가방 최종 확인', '만삭·출산 후엔 산모가 움직이기 힘드니 남편이 챙기기.', 'bag'],
    ['prep', '배우자 출산휴가 조율', '회사에 예정일 공유하고 신청 방법 확인.'],
    ['depart', '산모수첩 · 신분증 · 국민행복카드 챙기기', '병원 접수할 때 바로 필요해요.'],
    ['depart', '출산가방 챙기기', '바로 안 가져가도 어디 있는지는 꼭 알고 있기.', 'bag'],
    ['depart', '호흡법 같이 확인', '유튜브로 기본 호흡법을 미리 봐 두면 도움돼요.'],
    ['arrive', '원무과 접수 · 입원 수속', '산모는 진통 중이라 남편이 진행.'],
    ['arrive', '비급여 항목 신청', '무통주사, 페인버스터, 흉터연고, 유착방지제.'],
    ['arrive', '수술 전 압박스타킹 신겨 주기', '', '', true],
    ['after', '아기 사진 · 영상 많이 남기기', '산모는 바로 아기를 못 봐요. 아빠가 최대한 많이.'],
    ['after', '의료진 설명 메모하기', '아기 상태 · 주의사항. 정신없으면 바로 잊어요.', 'memo'],
    ['room', '양가 부모님께 연락', ''],
    ['room', '출산가방 가져오기', '', 'bag'],
    ['room', '조리원 · 산후도우미 업체 연락', '출장 마사지는 제왕절개면 3주 후부터 권장.'],
    ['room', '입술 적셔 주기', '금식 중이면 거즈 손수건에 물만 묻혀서. 물 · 음식은 간호사 확인 후.', '', true],
    ['stay', '출생증명서 발급', '신고 전엔 1장, 이름 정한 뒤 3~4장 더.'],
    ['stay', '출생신고 + 출산 지원 한 번에 신청', '출생 후 1개월 안. 주민센터에 가면 주민번호가 당일 나와요. 준비물은 센터에 먼저 전화로 확인.', 'supports'],
    ['stay', '건강보험 피부양자 등록', '가족관계증명서 필요. 건강보험 앱 · 홈페이지 · 지사.'],
    ['stay', '보험사 태아 등재 · 자동차보험 자녀할인', '할인율은 보험사마다 달라요.'],
    ['stay', '1차 영유아검진 · BCG 예약', '검진은 생후 14~35일, BCG는 4주 안. 1차 검진을 안 하는 병원도 있어요.'],
    ['discharge', '집 정리 · 아기용품 설치', '아기침대, 기저귀갈이대, 홈캠, 젖병 소독.'],
    ['discharge', '분유물 · 옷 · 손수건 준비', '옷 · 손수건은 미리 세탁. 분유 타는 법도 익혀 두기.'],
    ['discharge', '조리원 연말정산 서류 받기', '출산 1회 200만원 한도 공제. 퇴소 전에 영수증 · 증빙.'],
    ['discharge', '천천히 안전운전', '신생아 첫 탑승. 급정거 · 급출발 없이.']
  ];
  function seedBirthTasksOnce() {
    if (ui.birthSeeded) return;
    ui.birthSeeded = true; saveUiPrefs();
    if (state.birthTasks.length) return;
    var added = BT_SEED.map(function (d) { return { id: uid(), stage: d[0], text: d[1], note: d[2] || '', done: false, link: d[3] || '', csec: d[4] === true }; });
    state.birthTasks = added;
    commit(); act('birth', '출산 당일 할 일 기본 항목 ' + added.length + '개 채움');
  }
  function findBirthTask(id) { for (var i = 0; i < state.birthTasks.length; i++) if (state.birthTasks[i].id === id) return state.birthTasks[i]; return null; }
  function btVisible(t) { return !(ui.birthHideCsec && t.csec); }
  function btStats() {
    var per = {}, done = 0, total = 0, current = null;
    BT_STAGES.forEach(function (s) { per[s.key] = { done: 0, total: 0, items: [] }; });
    state.birthTasks.forEach(function (t) {
      if (!btVisible(t) || !per[t.stage]) return;
      per[t.stage].items.push(t); per[t.stage].total++; total++;
      if (t.done) { per[t.stage].done++; done++; }
    });
    for (var i = 0; i < BT_STAGES.length; i++) { var p = per[BT_STAGES[i].key]; if (p.done < p.total) { current = BT_STAGES[i].key; break; } }
    return { per: per, done: done, total: total, current: current };
  }
  function btStageLabel(key) { for (var i = 0; i < BT_STAGES.length; i++) if (BT_STAGES[i].key === key) return BT_STAGES[i].label; return ''; }
  function bagCategory() {
    var cats = state.categories.filter(function (c) { return /병원|캐리어|출산\s*가방/.test(c.name); });
    return cats[0] || null;
  }
  function dueBadgeText(d) { return d > 0 ? 'D-' + d : d === 0 ? 'D-day' : 'D+' + (-d); }
  function birthTileHtml() {
    var s = btStats();
    var meta = s.total ? s.done + '/' + s.total : '비어 있음';
    var badge = '', hot = false;
    if (s.total && s.done === s.total) badge = '<span class="mb-tile__badge is-done" aria-hidden="true">✓</span>';
    else if (state.dueDate) {
      var d = daysFromToday(state.dueDate);
      if (d <= 14 && d >= -7) { hot = true; badge = '<span class="mb-tile__badge">' + dueBadgeText(d) + '</span>'; }
    }
    return '<button type="button" class="mb-tile mb-tile--birthday' + (hot ? ' is-hot' : '') + '" data-action="mb-open" data-target="birthday" data-label="출산 당일">' + badge +
      '<span class="mb-tile__icon">' + svgIcon('checklist', 28) + '</span>' +
      '<span class="mb-tile__label">출산 당일</span>' +
      '<span class="mb-tile__meta">' + meta + '</span></button>';
  }
  function btLinkHtml(t) {
    if (t.link === 'bag') {
      var c = bagCategory(); if (!c) return '';
      var p = computeProgress(itemsOf(c.id));
      return '<button type="button" class="bt-link bt-link--sky" data-action="bt-go" data-go="bag">→ ' + escapeHtml(c.name) + (p.total ? ' ' + p.done + '/' + p.total : '') + '</button>';
    }
    if (t.link === 'supports') {
      var m = fixedTileMeta('supports');
      return '<button type="button" class="bt-link bt-link--sky" data-action="bt-go" data-go="supports">→ 정부 지원' + (m ? ' ' + m : '') + '</button>';
    }
    if (t.link === 'memo') return '<button type="button" class="bt-link bt-link--mint" data-action="bt-go" data-go="memo">→ 메모에 바로 적기</button>';
    return '';
  }
  function btFormHtml(key, stage, t) {
    var isNew = !t;
    var fk = escapeHtml(key);
    var h = '<form class="bt-form" data-bt-form="' + fk + '" data-stage="' + stage + '">';
    h += '<label class="visually-hidden" for="bt-text-' + fk + '">할 일</label>';
    h += '<input type="text" id="bt-text-' + fk + '" name="text" maxlength="' + BT_TEXT_MAX + '" placeholder="할 일 (예: 산후조리원에 입실 날짜 알리기)" data-focus-key="bt-text:' + fk + '" value="' + escapeHtml(isNew ? '' : t.text) + '" autocomplete="off">';
    h += '<label class="visually-hidden" for="bt-note-' + fk + '">설명</label>';
    h += '<input type="text" id="bt-note-' + fk + '" name="note" maxlength="' + BT_NOTE_MAX + '" placeholder="설명 (선택)" data-focus-key="bt-note:' + fk + '" value="' + escapeHtml(isNew ? '' : t.note) + '" autocomplete="off">';
    h += '<div class="bt-form__row">';
    if (!isNew) {
      h += '<label class="visually-hidden" for="bt-stage-' + fk + '">단계</label><select id="bt-stage-' + fk + '" name="stage">' + BT_STAGES.map(function (s, i) { return '<option value="' + s.key + '"' + (s.key === t.stage ? ' selected' : '') + '>' + BT_NUM[i] + ' ' + s.label + '</option>'; }).join('') + '</select>';
    }
    h += '<label class="bt-form__check"><input type="checkbox" name="csec"' + (!isNew && t.csec ? ' checked' : '') + '> 제왕절개일 때만</label></div>';
    h += '<div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="bt-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">' + (isNew ? '추가' : '저장') + '</button></div>';
    return h + '</form>';
  }
  function btItemHtml(t, first, last) {
    if (ui.birthForm === t.id) return '<li class="bt-item is-editing" data-bt-id="' + escapeHtml(t.id) + '">' + btFormHtml(t.id, t.stage, t) + '</li>';
    var id = escapeHtml(t.id);
    var h = '<li class="bt-item' + (t.done ? ' is-done' : '') + '" data-bt-id="' + id + '">';
    h += '<button type="button" class="bt-toggle" role="checkbox" aria-checked="' + (t.done ? 'true' : 'false') + '" data-action="bt-toggle" data-focus-key="bt-check:' + id + '">' +
      '<span class="bt-box" aria-hidden="true"></span><span class="bt-item__main"><span class="bt-item__text">' + escapeHtml(t.text) + '</span>' +
      (t.note && !t.done ? '<span class="bt-item__note">' + escapeHtml(t.note) + '</span>' : '') + '</span></button>';
    var extra = (t.csec ? '<span class="bt-tag">제왕절개</span>' : '') + (t.done ? '' : btLinkHtml(t));
    if (extra) h += '<div class="bt-item__extra">' + extra + '</div>';
    if (ui.birthEdit) {
      h += '<div class="bt-item__tools">' +
        '<button type="button" class="bt-tool" data-action="bt-up"' + (first ? ' disabled' : '') + ' aria-label="위로">↑</button>' +
        '<button type="button" class="bt-tool" data-action="bt-down"' + (last ? ' disabled' : '') + ' aria-label="아래로">↓</button>' +
        '<button type="button" class="bt-tool" data-action="bt-edit-item" data-focus-key="bt-edit:' + id + '">수정</button>' +
        '<button type="button" class="bt-tool bt-tool--danger" data-action="bt-del">삭제</button></div>';
    }
    return h + '</li>';
  }
  function roleHtml(it) { return ui.showRoles && it.role ? '<span class="item__role">💡 ' + escapeHtml(it.role) + '</span>' : ''; }

  /* ---------- 출산 당일: 제왕절개 아내 서포트 (병원 · 조리원, 날짜별) ---------- */
  // rel: 병원은 수술일 기준 며칠 뒤(-1 = 입원날), 조리원은 입소일 기준 며칠 뒤. all = 머무는 내내
  var CARE_SEED = [
    ['hosp', -1, '입원 수속·비급여(무통·페인버스터) 신청', '산모는 금식·긴장 상태라 서류는 남편이'],
    ['hosp', -1, '수술·마취 설명 함께 듣기', '궁금한 건 이때 물어보기'],
    ['hosp', -1, '금식 시작 시각 확인', '병원이 알려 준 시간부터는 물도 금지'],
    ['hosp', -1, '짐·충전기 세팅, 보호자 침대·주차 확인', ''],
    ['hosp', 0, '압박스타킹 신기기 · 휴대폰·귀중품 맡기', '수술 중 혈전 예방, 분실 방지'],
    ['hosp', 0, '수술실 앞까지 함께, 손 잡고 응원', '긴장 풀어 주기'],
    ['hosp', 0, '아기 첫 사진·영상, 키·몸무게 기록', '산모는 바로 아기를 못 봐요'],
    ['hosp', 0, '의료진 설명 메모 · 가족에게 연락', '정신없으면 바로 잊어요'],
    ['hosp', 0, '마취 깰 때 곁에, 떨리면 담요', '수술 후 오한·떨림이 흔해요'],
    ['hosp', 0, '금식 중엔 거즈로 입술만 적셔 주기', '물·음식은 간호사 허락 후'],
    ['hosp', 0, '수액·소변줄 정리, 침대 각도 조절', '혼자 움직이기 어려운 시기'],
    ['hosp', 0, '다리 주물러 주기 · 압박스타킹 확인', '누워만 있을 때 혈전 예방'],
    ['hosp', 0, '아프면 참지 말고 간호사 부르기', '진통제·무통 조절은 의료진이 해요'],
    ['hosp', 1, '첫 걷기 부축, 링거대 밀어 주기', '일찍 걸을수록 회복·가스 배출에 좋아요'],
    ['hosp', 1, '소변줄 뺀 뒤 첫 화장실 동행', '어지러워 넘어질 수 있어요'],
    ['hosp', 1, '가스 나오면 간호사에게 알리기', '물·미음 시작 시점이 정해져요'],
    ['hosp', 1, '기침·웃을 때 배에 베개 대 주기', '상처 당기는 통증 줄이기'],
    ['hosp', 1, '수유·유축 돕기: 아기 안아 대 주기, 유축기 세척', '배에 힘을 주기 어려운 시기'],
    ['hosp', 1, '신생아실 면회 시간 확인, 아기 사진 보여 주기', ''],
    ['hosp', 2, '머리 감기기 (샤워 가능 여부 먼저 확인)', '상처 방수가 필요한지 물어보기'],
    ['hosp', 2, '출생증명서 발급 신청', '이름 정했으면 3~4장 넉넉히'],
    ['hosp', 2, '식사·물 챙기고 병동 걷기 함께', ''],
    ['hosp', 2, '차에 카시트 설치 · 조리원 입소 시간 확인', ''],
    ['hosp', 2, '실비 서류 목록 미리 확인', '진단서·입퇴원확인서·진료비 세부내역서'],
    ['hosp', 3, '퇴원 정산 · 실비 서류 받기', '퇴원 후엔 다시 가기 번거로워요'],
    ['hosp', 3, '퇴원약 · 첫 외래(상처 확인) 날짜 확인', ''],
    ['hosp', 3, '짐 챙기기, 아기 퇴원복·겉싸개 입히기', ''],
    ['hosp', 3, '카시트로 천천히 조리원 이동', '신생아 첫 차 이동, 급출발·급정거 없이'],
    ['hosp', 'all', '방문객 조절, 낮잠 시간 지켜 주기', '잠이 회복의 핵심이에요'],
    ['hosp', 'all', '물·간식·충전기 손 닿는 곳에', ''],
    ['hosp', 'all', '기분 살피고 칭찬·공감하기', '산후 우울은 초기에 알아채야 해요'],
    ['cc', 0, '짐 정리, 자주 쓰는 물건 손 닿는 곳에', '수술 부위 때문에 숙이기 힘들어요'],
    ['cc', 0, '조리원 시간표·보호자 수칙 사진 찍기', ''],
    ['cc', 0, '아내 바로 쉬게 하기', '이동만으로도 많이 지쳐요'],
    ['cc', 1, '주민센터: 출생신고 + 행복출산 원스톱', '첫만남이용권·부모급여·아동수당·출산축하금 한 번에', 'supports'],
    ['cc', 1, '현대해상 어린이보험 아기 등록 전화', '주민번호 나오면 전용콜센터 1688-0055 → 내선 2번 → 1번, 아기 이름·주민번호만 말하면 서류 없이 등록', 'tel:16880055'],
    ['cc', 1, '산후도우미·서울아기 건강 첫걸음 신청 확인', '산후도우미는 출산 후 60일, 방문 건강관리는 6주 안', 'supports'],
    ['cc', 2, '수유콜 함께: 트림·기저귀·재우기', '아빠 손에 익혀 두면 집에서 편해요'],
    ['cc', 2, '복대 착용 돕기', '상처 지지·자세 유지'],
    ['cc', 3, '신생아 목욕·배꼽 교육 같이 듣기', ''],
    ['cc', 3, '아내 혼자 쉬는 시간 만들기', ''],
    ['cc', 4, '실비 보험 청구', '진단서·입퇴원확인서·진료비 세부내역서'],
    ['cc', 4, '서울형 산후조리경비 신청', '출산 후 60일 안', 'supports'],
    ['cc', 5, '첫 외래(상처 확인) 동행', '병원이 정해 준 날짜에 맞춰서'],
    ['cc', 6, '산후 우울 신호 한 번 살피기', '눈물·불면이 2주 넘게 이어지면 상담'],
    ['cc', 7, '아기방 세팅: 침대·기저귀갈이대·가습기', ''],
    ['cc', 8, '젖병소독기·분유포트 세팅, 아기 빨래', '손수건·옷은 미리 한 번 세탁'],
    ['cc', 9, '산후도우미 시작일 확정', ''],
    ['cc', 10, '장보기 · 집 청소', ''],
    ['cc', 11, '1차 영유아검진·BCG 예약', '검진은 생후 14~35일, BCG는 4주 안', 'vaccine'],
    ['cc', 12, '조리원 영수증(연말정산용) · 잔금 정산', ''],
    ['cc', 12, '퇴소 날 시간·짐 정리', ''],
    ['cc', 13, '짐·아기 퇴소복 챙기고 천천히 운전', ''],
    ['cc', 13, '집에 오면 아내부터 눕히고 쉬게 하기', ''],
    ['cc', 'all', '수술 부위·열·출혈 매일 살피기', '38도 넘는 열, 상처 붉어짐·진물은 바로 병원에'],
    ['cc', 'all', '수유콜 때 아빠도 함께하기', '']
  ];
  function seedCareOnce() {
    if (ui.careSeeded) return;
    ui.careSeeded = true; saveUiPrefs();
    if (state.careTasks.length) return;
    state.careTasks = CARE_SEED.map(function (d) { return { id: uid(), place: d[0], rel: d[1] === 'all' ? 0 : d[1], all: d[1] === 'all', text: d[2], why: d[3] || '', link: d[4] || '', done: false }; });
    commit(); act('birth', '제왕절개 서포트(병원·조리원) ' + state.careTasks.length + '개 채움');
  }
  function plusDays(iso, n) { return isoOf(addDays(dateOf(iso), n)); }
  function wdText(iso) { var d = dateOf(iso); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WEEKDAYS[d.getDay()] + ')'; }
  // 날짜: 직접 정한 값 → 없으면 출산 예정일(D-day)을 수술일로 보고 입원 하루 전 · 퇴원 3일 뒤 · 조리원 2주
  function careDates() {
    var c = state.careDates || {}, base = state.dueDate || todayStamp();
    var surgery = c.surgery || base;
    var hospIn = c.hospIn || plusDays(surgery, -1);
    var hospOut = c.hospOut || plusDays(surgery, 3);
    var ccIn = c.ccIn || hospOut;
    var ccOut = c.ccOut || plusDays(ccIn, 13);
    if (hospOut < hospIn) hospOut = hospIn;
    if (ccOut < ccIn) ccOut = ccIn;
    return { hospIn: hospIn, surgery: surgery, hospOut: hospOut, ccIn: ccIn, ccOut: ccOut };
  }
  function careDays(place) {
    var d = careDates(), from = place === 'hosp' ? d.hospIn : d.ccIn, to = place === 'hosp' ? d.hospOut : d.ccOut, out = [];
    for (var iso = from, n = 0; iso <= to && n < 40; iso = plusDays(iso, 1), n++) out.push(iso);
    return out;
  }
  function careTaskDate(t) {
    var d = careDates();
    var iso = t.place === 'hosp' ? plusDays(d.surgery, t.rel) : plusDays(d.ccIn, t.rel);
    var from = t.place === 'hosp' ? d.hospIn : d.ccIn, to = t.place === 'hosp' ? d.hospOut : d.ccOut;
    return iso < from ? from : iso > to ? to : iso;
  }
  function careDayTags(place, iso) {
    var d = careDates(), tags = [];
    if (place === 'hosp') {
      if (iso === d.hospIn && iso !== d.surgery) tags.push(['in', '입원']);
      if (iso === d.surgery) tags.push(['op', '수술']);
      if (iso === plusDays(d.surgery, 1) && iso !== d.hospOut) tags.push(['in', '수술 다음날']);
      if (iso === d.hospOut) tags.push(['in', d.ccIn === d.hospOut ? '퇴원 → 조리원' : '퇴원']);
    } else {
      if (iso === d.ccIn) tags.push(['in', '입소']);
      if (iso === d.ccOut) tags.push(['in', '퇴소']);
    }
    if (iso === todayStamp()) tags.push(['now', '오늘']);
    return tags;
  }
  function careItemHtml(t) {
    var id = escapeHtml(t.id);
    var tel = /^tel:(\d+)$/.exec(t.link || '');
    var link = tel ? '<a class="care-link" href="tel:' + tel[1] + '">📞 ' + (tel[1].length === 8 ? tel[1].slice(0, 4) + '-' + tel[1].slice(4) : tel[1]) + ' 전화 걸기</a>' : t.link === 'supports' ? '<button type="button" class="care-link" data-action="care-go" data-go="supports">→ 정부 지원</button>' : t.link === 'vaccine' ? '<button type="button" class="care-link" data-action="care-go" data-go="vaccine">→ 예방접종</button>' : '';
    return '<li class="care-it' + (t.done ? ' is-done' : '') + '" data-care-id="' + id + '"><button type="button" class="care-toggle" role="checkbox" aria-checked="' + (t.done ? 'true' : 'false') + '" data-action="care-toggle" data-focus-key="care:' + id + '">' +
      '<span class="bt-box" aria-hidden="true"></span><span class="care-tx"><b>' + escapeHtml(t.text) + '</b>' + (t.why && !t.done ? '<small>' + escapeHtml(t.why) + '</small>' : '') + '</span></button>' +
      (link && !t.done ? '<div class="care-extra">' + link + '</div>' : '') +
      (ui.birthEdit ? '<button type="button" class="care-del" data-action="care-del" aria-label="' + escapeHtml(t.text) + ' 지우기">×</button>' : '') + '</li>';
  }
  function careAddHtml(key) {
    if (ui.careAdd === key) return '<form class="care-form" data-care-form="' + escapeHtml(key) + '"><input type="text" name="text" maxlength="60" placeholder="할 일" data-focus-key="care-add:' + escapeHtml(key) + '" autocomplete="off" aria-label="할 일"><input type="text" name="why" maxlength="80" placeholder="이유·메모 (선택)" autocomplete="off" aria-label="이유"><div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="care-add-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">추가</button></div></form>';
    return '<button type="button" class="bt-add" data-action="care-add" data-key="' + escapeHtml(key) + '">＋ 이 날 할 일 추가</button>';
  }
  function renderCare(place) {
    var box = $('#bt-care'); if (!box) return;
    var d = careDates(), days = careDays(place), today = todayStamp();
    var tasks = state.careTasks.filter(function (t) { return t.place === place; });
    var done = tasks.filter(function (t) { return t.done; }).length;
    var nights = days.length - 1;
    var html = '<div class="care-hero"><div class="care-hero__row"><b>' + (place === 'hosp' ? '병원 ' : '조리원 ') + nights + '박 ' + days.length + '일</b><span>' + done + ' / ' + tasks.length + '</span></div>' +
      '<div class="bt-bar"><i style="width:' + (tasks.length ? Math.round(done / tasks.length * 100) : 0) + '%"></i></div>';
    if (ui.careDateEdit) {
      var f = function (k, label) { return '<label><span>' + label + '</span><input type="date" name="' + k + '" value="' + d[k] + '"></label>'; };
      html += '<form class="care-dates-form" data-care-dates>' + (place === 'hosp' ? f('hospIn', '입원') + f('surgery', '수술') + f('hospOut', '퇴원') : f('ccIn', '입소') + f('ccOut', '퇴소')) +
        '<div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="care-dates-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
    } else {
      html += '<div class="care-hero__dates"><span>' + (place === 'hosp' ? mdText(d.hospIn) + ' 입원 · <b>' + mdText(d.surgery) + ' 수술</b> · ' + mdText(d.hospOut) + ' 퇴원' : mdText(d.ccIn) + ' 입소 · ' + mdText(d.ccOut) + ' 퇴소') + '</span><button type="button" class="linkish" data-action="care-dates-edit">날짜 ✎</button></div>';
    }
    html += '</div>';
    // 날짜 띠
    html += '<div class="care-strip" role="group" aria-label="날짜로 이동">' + days.map(function (iso, i) {
      var dt = tasks.filter(function (t) { return !t.all && careTaskDate(t) === iso; });
      var allDone = dt.length && dt.every(function (t) { return t.done; });
      var dd = dateOf(iso);
      return '<button type="button" class="care-chip' + (iso === today ? ' is-now' : allDone ? ' is-ok' : '') + '" data-action="care-jump" data-day="' + iso + '"><b>' + (i + 1) + '</b>' + (days.length > 7 ? WEEKDAYS[dd.getDay()] : mdText(iso)) + '</button>';
    }).join('') + '</div>';
    // 날짜별
    days.forEach(function (iso, i) {
      var dt = tasks.filter(function (t) { return !t.all && careTaskDate(t) === iso; });
      var dn = dt.filter(function (t) { return t.done; }).length;
      var key = place + ':' + iso, isToday = iso === today;
      var collapsed = dt.length && dn === dt.length && !isToday && !ui.careExpand[key] && !ui.birthEdit;
      html += '<section class="care-day' + (isToday ? ' is-now' : '') + '" id="care-day-' + iso + '">';
      html += '<div class="care-day__head"><b>' + (i + 1) + '일차<small>' + wdText(iso) + '</small>' + careDayTags(place, iso).map(function (tg) { return '<em class="care-tag care-tag--' + tg[0] + '">' + tg[1] + '</em>'; }).join('') + '</b><span>' + (dt.length ? dn + '/' + dt.length + (dn === dt.length ? ' ✓' : '') : '') + '</span></div>';
      if (collapsed) html += '<button type="button" class="bt-collapsed" data-action="care-expand" data-key="' + key + '"><span>' + escapeHtml(dt.map(function (t) { return t.text; }).join(' · ')) + '</span><b>펼치기 ▾</b></button>';
      else {
        html += '<div class="bt-card">' + (dt.length ? '<ul class="care-list">' + dt.map(careItemHtml).join('') + '</ul>' : '') + (ui.birthEdit || !dt.length ? careAddHtml(key) : '') + '</div>';
        if (dt.length && dn === dt.length && ui.careExpand[key] && !isToday) html += '<button type="button" class="bt-fold" data-action="care-collapse" data-key="' + key + '">접기 ▴</button>';
      }
      html += '</section>';
    });
    var all = tasks.filter(function (t) { return t.all; });
    html += '<section class="care-day"><div class="care-day__head"><b>' + (place === 'hosp' ? '입원 내내' : '조리원 내내') + '</b><span>' + all.filter(function (t) { return t.done; }).length + '/' + all.length + '</span></div>' +
      '<div class="bt-card">' + (all.length ? '<ul class="care-list">' + all.map(careItemHtml).join('') + '</ul>' : '') + (ui.birthEdit || !all.length ? careAddHtml(place + ':all') : '') + '</div></section>';
    html += '<p class="care-warn">⚠️ 일반적인 안내예요. 상처·약·운동은 병원과 조리원 안내가 우선이에요. 날짜를 바꾸면 일차가 자동으로 맞춰져요.</p>';
    box.innerHTML = html;
  }

  function renderBirthday() {
    var view = $('#view-birthday'); if (!view || ui.view !== 'birthday') return;
    var s = btStats();
    var cnt = $('#birthday-count'); if (cnt) cnt.textContent = s.total ? s.total + '개' : '';
    var eb = $('#bt-edit-btn'); if (eb) { eb.textContent = ui.birthEdit ? '편집 완료' : '편집'; eb.setAttribute('aria-pressed', ui.birthEdit ? 'true' : 'false'); eb.classList.toggle('btn--primary', ui.birthEdit); }
    var tabs = $('#bt-tabs');
    if (tabs) tabs.innerHTML = [['todo', '할 일'], ['hosp', '🏥 병원'], ['cc', '🛏️ 조리원']].map(function (o) { return '<button type="button" class="bt-tab' + (ui.bdTab === o[0] ? ' is-active' : '') + '" data-action="bd-tab" data-tab="' + o[0] + '" aria-pressed="' + (ui.bdTab === o[0]) + '">' + o[1] + '</button>'; }).join('');
    var layout = view.querySelector('.bt-layout'), care = $('#bt-care');
    if (ui.bdTab !== 'todo') { if (layout) layout.hidden = true; if (care) care.hidden = false; renderCare(ui.bdTab); return; }
    if (layout) layout.hidden = false; if (care) care.hidden = true;
    // 왼쪽(모바일은 위): 진행 · 단계 목록 · 필터
    var pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    var due = state.dueDate ? '예정일 ' + shortDate(state.dueDate).replace(/ \(.\)$/, '') + ' · ' + dueBadgeText(daysFromToday(state.dueDate)) : '<button type="button" class="bt-duelink" data-action="open-settings">예정일 입력하기</button>';
    var side = '<div class="bt-hero"><div class="bt-hero__row"><b>' + s.done + ' / ' + s.total + ' 완료</b><span>' + due + '</span></div>' +
      '<div class="bt-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="진행률"><i style="width:' + pct + '%"></i></div>' +
      '<div class="bt-hero__now">' + (s.total === 0 ? '아래에서 할 일을 추가해 보세요.' : s.current ? '지금 단계 <b>' + BT_NUM[BT_STAGE_KEYS.indexOf(s.current)] + ' ' + btStageLabel(s.current) + '</b> · 남은 ' + (s.per[s.current].total - s.per[s.current].done) + '개' : '<b>모두 마쳤어요!</b> 수고 많으셨어요.') + '</div></div>';
    side += '<nav class="bt-nav" aria-label="단계로 이동">' + BT_STAGES.map(function (st, i) {
      var p = s.per[st.key], isDone = p.total && p.done === p.total, isCur = st.key === s.current;
      return '<button type="button" class="bt-nav__btn' + (isDone ? ' is-done' : '') + (isCur ? ' is-cur' : '') + '" data-action="bt-jump" data-stage="' + st.key + '"><span class="bt-nav__n">' + (isDone ? '✓' : (i + 1)) + '</span>' + st.label + '<small>' + p.done + '/' + p.total + '</small></button>';
    }).join('') + '</nav>';
    side += '<div class="bt-chips" role="group" aria-label="보기">' +
      '<button type="button" class="bt-chip' + (ui.birthFilter === 'all' ? ' is-active' : '') + '" data-action="bt-filter" data-filter="all" aria-pressed="' + (ui.birthFilter === 'all') + '">전체</button>' +
      '<button type="button" class="bt-chip' + (ui.birthFilter === 'remain' ? ' is-active' : '') + '" data-action="bt-filter" data-filter="remain" aria-pressed="' + (ui.birthFilter === 'remain') + '">남은 것만</button>' +
      '<button type="button" class="bt-chip' + (ui.birthHideCsec ? ' is-active' : '') + '" data-action="bt-csec" aria-pressed="' + ui.birthHideCsec + '">제왕절개 항목 숨기기</button></div>';
    $('#bt-side').innerHTML = side;
    // 단계별 카드
    var html = '';
    BT_STAGES.forEach(function (st, i) {
      var p = s.per[st.key];
      var isDone = p.total > 0 && p.done === p.total, isCur = st.key === s.current;
      var items = ui.birthFilter === 'remain' ? p.items.filter(function (t) { return !t.done || ui.birthForm === t.id; }) : p.items;
      var formHere = ui.birthForm === 'new:' + st.key;
      if (ui.birthFilter === 'remain' && !items.length && !formHere && !ui.birthEdit) return;
      var collapsed = isDone && ui.birthFilter === 'all' && !ui.birthEdit && !ui.birthExpand[st.key] && !formHere;
      html += '<section class="bt-stage' + (isDone ? ' is-done' : '') + (isCur ? ' is-cur' : '') + '" id="bt-stage-' + st.key + '" data-stage="' + st.key + '">';
      html += '<span class="bt-dot" aria-hidden="true">' + (isDone ? '✓' : (i + 1)) + '</span>';
      html += '<div class="bt-stage__head"><h3 class="bt-stage__title"><span class="bt-stage__no">' + BT_NUM[i] + ' </span>' + st.label + (isCur ? ' <em class="bt-now">지금</em>' : '') + '</h3>' +
        '<span class="bt-stage__count">' + (isDone ? p.done + '/' + p.total + ' 완료' : p.done + '/' + p.total) +
        (isDone && !collapsed && ui.birthFilter === 'all' && !ui.birthEdit ? ' <button type="button" class="bt-fold" data-action="bt-collapse" data-stage="' + st.key + '">접기 ▴</button>' : '') + '</span></div>';
      if (collapsed) {
        html += '<button type="button" class="bt-collapsed" data-action="bt-expand" data-stage="' + st.key + '"><span>' + escapeHtml(p.items.map(function (t) { return t.text; }).join(' · ')) + '</span><b>펼치기 ▾</b></button>';
      } else {
        html += '<div class="bt-card">';
        if (items.length) html += '<ul class="bt-list">' + items.map(function (t, k) { return btItemHtml(t, k === 0, k === items.length - 1); }).join('') + '</ul>';
        html += formHere ? btFormHtml('new', st.key, null) : '<button type="button" class="bt-add" data-action="bt-add" data-stage="' + st.key + '" data-focus-key="bt-add:' + st.key + '">＋ 이 단계에 할 일 추가</button>';
        html += '</div>';
      }
      html += '</section>';
    });
    if (!html) html = '<p class="bt-empty">남은 할 일이 없어요. ‘전체’를 누르면 다시 볼 수 있어요.</p>';
    $('#bt-stages').innerHTML = html;
  }
  function btToggle(id) {
    var t = findBirthTask(id); if (!t) return;
    t.done = !t.done;
    commit(); act('birth', (t.done ? '완료: ' : '완료 취소: ') + t.text);
    var s = btStats();
    if (t.done && s.total && s.done === s.total) showToast('출산 당일 할 일을 모두 마쳤어요! 수고 많으셨어요.');
  }
  function btMove(id, dir) {
    var t = findBirthTask(id); if (!t) return;
    var idx = state.birthTasks.indexOf(t), j = idx + dir;
    while (j >= 0 && j < state.birthTasks.length && state.birthTasks[j].stage !== t.stage) j += dir;
    if (j < 0 || j >= state.birthTasks.length) return;
    state.birthTasks[idx] = state.birthTasks[j]; state.birthTasks[j] = t;
    commit();
    var b = document.querySelector('[data-bt-id="' + id + '"] [data-action="' + (dir < 0 ? 'bt-up' : 'bt-down') + '"]');
    if (b && !b.disabled) b.focus(); else { var e = document.querySelector('[data-focus-key="bt-edit:' + id + '"]'); if (e) e.focus(); }
  }
  function btDelete(id) {
    var idx = -1; for (var i = 0; i < state.birthTasks.length; i++) if (state.birthTasks[i].id === id) idx = i;
    if (idx === -1) return;
    var t = state.birthTasks[idx];
    state.birthTasks.splice(idx, 1);
    if (ui.birthForm === id) ui.birthForm = null;
    commit(); act('birth', '할 일 삭제: ' + t.text);
    showToast('‘' + t.text + '’을(를) 삭제했습니다.', function () { state.birthTasks.splice(Math.min(idx, state.birthTasks.length), 0, t); commit(); showToast('삭제를 취소했습니다.'); });
  }
  function btSubmit(form) {
    var text = form.elements.text.value.replace(/\s+/g, ' ').trim().slice(0, BT_TEXT_MAX);
    if (!text) { showToast('할 일을 입력해 주세요.'); form.elements.text.focus(); return; }
    var note = form.elements.note.value.trim().slice(0, BT_NOTE_MAX);
    var csec = form.elements.csec.checked;
    var key = form.dataset.btForm, stage = form.dataset.stage;
    if (key === 'new') {
      var created = { id: uid(), stage: stage, text: text, note: note, done: false, link: '', csec: csec };
      // 같은 단계의 마지막 항목 뒤에 넣는다
      var at = -1; for (var i = 0; i < state.birthTasks.length; i++) if (state.birthTasks[i].stage === stage) at = i;
      if (at === -1) state.birthTasks.push(created); else state.birthTasks.splice(at + 1, 0, created);
      commit(); act('birth', '할 일 추가: ' + text);
      // 이어서 하나 더 적을 수 있게 폼을 열어 둔다
      var nf = document.querySelector('[data-focus-key="bt-text:new"]'); if (nf) nf.focus();
      return;
    }
    var t = findBirthTask(key); if (!t) { ui.birthForm = null; render(); return; }
    var ns = form.elements.stage ? form.elements.stage.value : t.stage;
    t.text = text; t.note = note; t.csec = csec;
    if (ns !== t.stage && BT_STAGE_KEYS.indexOf(ns) !== -1) {
      // 단계를 바꾸면 새 단계의 맨 뒤로
      state.birthTasks.splice(state.birthTasks.indexOf(t), 1);
      t.stage = ns;
      var last = -1; for (var k = 0; k < state.birthTasks.length; k++) if (state.birthTasks[k].stage === ns) last = k;
      if (last === -1) state.birthTasks.push(t); else state.birthTasks.splice(last + 1, 0, t);
    }
    ui.birthForm = null;
    commit(); act('birth', '할 일 수정: ' + text);
    var back = document.querySelector('[data-focus-key="bt-edit:' + key + '"]'); if (back) back.focus();
  }


  /* ---------- 아기 공통 ---------- */
  function isoOf(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function addMonthsIso(iso, m) { var d = dateOf(iso), t = new Date(d.getFullYear(), d.getMonth() + m, d.getDate()); if (t.getDate() !== d.getDate()) t = new Date(d.getFullYear(), d.getMonth() + m + 1, 0); return isoOf(t); }
  // ageDays는 태어난 날을 0일로 센다(검진·접종 시기 계산용)
  function ageDays(iso) { return state.birthDate ? Math.round((dateOf(iso) - dateOf(state.birthDate)) / 86400000) : null; }
  // 화면의 '생후 N일'은 태어난 날을 1일로 센다(디데이 D+N과 같게)
  function ageText(iso) { var n = ageDays(iso); if (n === null || n < 0) return ''; return '생후 ' + (n + 1) + '일'; }
  function mdText(iso) { var d = dateOf(iso); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function birthDateCardHtml(cls) {
    return '<form class="bl-birth ' + (cls || '') + '" data-birth-form><div><b>축복이가 태어난 날</b><p class="mut">넣으면 생후 일수와 검진 시기를 알려 드려요. 가족과 공유돼요.</p></div>' +
      '<div class="bl-birth__row"><label class="visually-hidden" for="birth-date-' + (cls || 'x') + '">태어난 날</label><input type="date" id="birth-date-' + (cls || 'x') + '" name="birth" value="' + escapeHtml(state.birthDate || '') + '" max="' + todayStamp() + '"><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
  }
  function saveBirthDate(form) {
    var v = form.elements.birth.value;
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    if (v === (state.birthDate || '')) return;
    state.birthDate = v; commit(); act('baby', v ? '태어난 날을 ' + formatNoteDate(v) + '로 입력' : '태어난 날 지움');
    showToast(v ? '태어난 날을 저장했어요.' : '태어난 날을 지웠어요.');
  }

  /* ---------- 예방접종 ---------- */
  function vxRec(id) { for (var i = 0; i < state.vaccines.length; i++) if (state.vaccines[i].id === id) return state.vaccines[i]; return null; }
  function vxDoneCount() { return state.vaccines.filter(function (v) { return VX_DOSE_MAP[v.id] && !VX_DOSE_MAP[v.id].opt; }).length; }
  function vxGroupDate(g) { return state.birthDate ? addMonthsIso(state.birthDate, g) : ''; }
  function vxGroupLabel(g) { for (var i = 0; i < VX_GROUPS.length; i++) if (VX_GROUPS[i][0] === g) return VX_GROUPS[i][1]; return ''; }
  function vxDosesIn(g, includeOpt) { return VX_DOSES.filter(function (d) { return d.g === g && (includeOpt || !d.opt); }); }
  // 이번 차례 = 아직 다 안 맞은 가장 이른 묶음
  function vxCurrent() {
    for (var i = 0; i < VX_GROUPS.length; i++) {
      var g = VX_GROUPS[i][0], left = vxDosesIn(g).filter(function (d) { return !vxRec(d.id); });
      if (left.length) return { g: g, label: VX_GROUPS[i][1], left: left };
    }
    return null;
  }
  function vxName(d) { var many = VX_DOSES.filter(function (x) { return x.vac === d.vac; }).length > 1 || d.vac === 'je'; return VX_NAMES[d.vac][0] + (many ? ' ' + d.n + '차' : ''); }
  function vxCellHtml(vac, col, cur) {
    var ds = VX_DOSES.filter(function (d) { return d.vac === vac && d.col === col; });
    if (!ds.length) return '<td' + (cur ? ' class="is-cur"' : '') + '></td>';
    var core = ds.filter(function (d) { return !d.opt; });
    var allDone = core.length ? core.every(function (d) { return vxRec(d.id); }) : ds.every(function (d) { return vxRec(d.id); });
    var isNow = cur && core.some(function (d) { return !vxRec(d.id); });
    var cls = allDone ? 'is-ok' : isNow ? 'is-now' : (core.length ? 'is-plan' : 'is-opt');
    var label = allDone ? '✓' : isNow ? String(core.filter(function (d) { return !vxRec(d.id); })[0].n) : '';
    var names = ds.map(vxName).join(', ');
    return '<td' + (cur ? ' class="is-cur"' : '') + '><button type="button" class="vx-c ' + cls + '" data-action="vx-cell" data-ids="' + ds.map(function (d) { return d.id; }).join(',') + '" aria-label="' + escapeHtml(names + (allDone ? ' 맞음' : isNow ? ' 이번 차례' : ' 예정')) + '">' + label + '</button></td>';
  }
  function vxSheetHtml() {
    var ids = ui.vxSheet || [];
    var ds = ids.map(function (id) { return VX_DOSE_MAP[id]; }).filter(Boolean);
    if (!ds.length) return '';
    var single = ds.length === 1, rec = single ? vxRec(ds[0].id) : null;
    var title = single ? vxName(ds[0]) : vxGroupLabel(ds[0].g) + ' 접종 기록';
    var h = '<div class="modal__head"><h3 class="modal__title" id="vx-sheet-title">' + escapeHtml(title) + '</h3><button type="button" class="modal__close" data-action="vx-close" aria-label="닫기" data-focus-key="vx-close">×</button></div>';
    h += '<form class="vx-form" data-vx-form>';
    if (single) h += '<p class="vx-sub">' + escapeHtml(ds[0].when) + (VX_NAMES[ds[0].vac][1] ? ' · ' + escapeHtml(VX_NAMES[ds[0].vac][1]) : '') + '</p>';
    else h += '<p class="vx-sub">맞힌 백신을 고르세요. 다음에 맞힐 것은 체크를 빼면 돼요.</p>';
    h += '<ul class="vx-pick">' + ds.map(function (d) {
      var r = vxRec(d.id);
      return '<li><label><input type="checkbox" name="dose" value="' + d.id + '"' + (single || !d.opt ? ' checked' : '') + '><span>' + escapeHtml(vxName(d)) + (d.opt ? ' <small>로타텍만</small>' : '') + (r ? ' <small class="vx-had">' + mdText(r.date) + ' 맞음</small>' : '') + '</span></label></li>';
    }).join('') + '</ul>';
    h += '<label class="vx-field"><span>맞힌 날</span><input type="date" name="date" value="' + escapeHtml(rec ? rec.date : todayStamp()) + '" max="' + todayStamp() + '"></label>';
    h += '<label class="vx-field"><span>병원 (선택)</span><input type="text" name="place" maxlength="40" placeholder="예: 우리소아과" value="' + escapeHtml(rec ? rec.place : (vxLastPlace() || '')) + '" autocomplete="off"></label>';
    h += '<div class="bt-form__actions">' + (rec ? '<button type="button" class="btn btn--small bt-tool--danger" data-action="vx-clear" style="margin-right:auto">기록 지우기</button>' : '') +
      '<button type="button" class="btn btn--small" data-action="vx-close">취소</button><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
    return h;
  }
  function vxInfoHtml(vac) {
    var info = VX_INFO[vac]; if (!info) return '';
    var ds = VX_DOSES.filter(function (d) { return d.vac === vac; });
    var h = '<div class="modal__head"><h3 class="modal__title" id="vx-sheet-title">' + escapeHtml(info.full) + '</h3><button type="button" class="modal__close" data-action="vx-close" aria-label="닫기" data-focus-key="vx-close">×</button></div>';
    h += '<div class="vx-info"><p class="vx-info__what">' + escapeHtml(info.what) + '</p><p class="vx-info__how">' + escapeHtml(info.how) + '</p>';
    h += '<p class="vx-info__h">언제 맞나요</p><ul class="vx-info__doses">' + ds.map(function (d) {
      var r = vxRec(d.id), when = state.birthDate && d.g < 48 ? mdText(vxGroupDate(d.g)) + '~' : '';
      return '<li class="' + (r ? 'is-done' : '') + '"><b>' + escapeHtml(vxName(d)) + '</b><span>' + escapeHtml(d.when) + '</span><em>' + (r ? '✓ ' + mdText(r.date) : escapeHtml(when)) + '</em></li>';
    }).join('') + '</ul>';
    if (info.notes.length) h += '<p class="vx-info__h">알아 두면 좋아요</p><ul class="vx-info__notes">' + info.notes.map(function (n) { return '<li>' + escapeHtml(n) + '</li>'; }).join('') + '</ul>';
    var next = ds.filter(function (d) { return !d.opt && !vxRec(d.id); })[0];
    h += '<div class="bt-form__actions">' + (next ? '<button type="button" class="btn btn--primary btn--small" data-action="vx-cell" data-ids="' + next.id + '">' + escapeHtml(vxName(next)) + ' 기록하기</button>' : '') + '<button type="button" class="btn btn--small" data-action="vx-close">닫기</button></div>';
    h += '<p class="vx-info__src">질병관리청 예방접종도우미 내용을 쉽게 줄였어요. 자세한 건 <a href="https://nip.kdca.go.kr" target="_blank" rel="noopener">nip.kdca.go.kr</a> 또는 소아과에서 확인하세요.</p></div>';
    return h;
  }
  function openVxInfo(vac) {
    ui.vxSheet = null; ui.vxInfo = vac;
    var m = $('#vx-modal'); m.querySelector('.modal__box').innerHTML = vxInfoHtml(vac); m.hidden = false; document.body.classList.add('has-modal');
    var c = m.querySelector('[data-focus-key="vx-close"]'); if (c) c.focus();
  }
  function vxLastPlace() { var best = null; state.vaccines.forEach(function (v) { if (v.place && (!best || v.date > best.date)) best = v; }); return best ? best.place : ''; }
  function openVxSheet(ids) {
    ui.vxInfo = null; ui.vxSheet = ids.slice();
    var m = $('#vx-modal'); m.querySelector('.modal__box').innerHTML = vxSheetHtml(); m.hidden = false; document.body.classList.add('has-modal');
    var c = m.querySelector('[data-focus-key="vx-close"]'); if (c) c.focus();
  }
  function closeVxSheet(silent) {
    var m = $('#vx-modal'); if (!m || m.hidden) { ui.vxSheet = null; return; }
    m.hidden = true; ui.vxSheet = null; ui.vxInfo = null; document.body.classList.remove('has-modal');
  }
  function saveVxSheet(form) {
    var date = form.elements.date.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { showToast('맞힌 날을 골라 주세요.'); return; }
    var place = String(form.elements.place.value || '').trim().slice(0, 40);
    var picked = Array.prototype.filter.call(form.querySelectorAll('input[name="dose"]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    if (!picked.length) { showToast('맞힌 백신을 하나 이상 골라 주세요.'); return; }
    picked.forEach(function (id) {
      var r = vxRec(id);
      if (r) { r.date = date; r.place = place; }
      else state.vaccines.push({ id: id, date: date, place: place, who: myName() });
    });
    closeVxSheet(); commit();
    act('vaccine', '예방접종 기록: ' + picked.map(function (id) { return vxName(VX_DOSE_MAP[id]); }).join(', '));
    showToast('💉 ' + picked.length + '개 접종을 기록했어요.');
  }
  function renderVaccine() {
    var view = $('#view-vaccine'); if (!view || ui.view !== 'vaccine') return;
    var cur = vxCurrent(), html = '';
    var age = state.birthDate ? ageText(todayStamp()) : '';
    var ageEl = $('#vx-age'); if (ageEl) ageEl.textContent = age;
    // A: 다음 접종
    if (!state.birthDate) html += birthDateCardHtml('vx');
    if (cur) {
      var gd = vxGroupDate(cur.g), dd = gd ? daysFromToday(gd) : null;
      var badge = dd === null ? '' : dd > 0 ? '<span class="vx-dd">D-' + dd + '</span>' : '<span class="vx-dd is-now">지금 차례</span>';
      html += '<div class="vx-hero"><div class="vx-hero__row"><span class="mut">' + (dd !== null && dd <= 0 ? '이번 접종' : '다음 접종') + '</span>' + badge + '</div>' +
        '<div class="vx-hero__big">' + (gd ? shortDate(gd) + ' · ' : '') + cur.label + '</div>' +
        '<div class="vx-hero__chips">' + cur.left.map(function (d) { return '<span class="bchip c-sky">' + escapeHtml(VX_NAMES[d.vac][0]) + '</span>'; }).join('') + '</div>' +
        '<button type="button" class="vx-hero__btn" data-action="vx-group" data-g="' + cur.g + '">✓ 맞혔어요 기록</button></div>';
    } else {
      html += '<div class="vx-hero"><div class="vx-hero__big">만 6세까지 예정된 접종을 모두 맞혔어요 🎉</div><p class="mut">인플루엔자는 매년 가을에 맞혀요.</p></div>';
    }
    // C: 한눈에 표
    var curCol = cur ? (cur.g >= 12 ? (cur.g >= 48 ? null : 12) : cur.g) : null;
    html += '<div class="vx-sec"><b>한눈에 보기</b><span class="mut">이름은 설명 · 칸은 기록</span></div>';
    html += '<div class="card vx-table-wrap"><table class="vx-table"><thead><tr><th scope="col">백신</th>' + VX_COLS.map(function (c) { return '<th scope="col"' + (c[0] === curCol ? ' class="is-cur"' : '') + '>' + c[1] + (c[0] === curCol ? '<small>개월</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      VX_ROWS.map(function (v) { return '<tr><th scope="row"><button type="button" class="vx-name" data-action="vx-info" data-vac="' + v + '" aria-label="' + VX_NAMES[v][0] + ' 설명 보기">' + VX_NAMES[v][0] + '<i aria-hidden="true">ⓘ</i></button></th>' + VX_COLS.map(function (c) { return vxCellHtml(v, c[0], c[0] === curCol); }).join('') + '</tr>'; }).join('') +
      '</tbody></table><div class="vx-leg"><span><i class="vx-c is-ok"></i>맞음</span><span><i class="vx-c is-now"></i>이번 차례</span><span><i class="vx-c is-plan"></i>예정</span></div></div>';
    // A: 월령별 목록
    if (cur) {
      html += '<div class="vx-sec"><b>' + cur.label + ' · 이번 차례</b>' + (state.birthDate ? '<span class="mut">' + mdText(vxGroupDate(cur.g)) + '부터</span>' : '') + '</div>';
      html += '<ul class="card vx-list">' + vxDosesIn(cur.g, true).map(function (d) {
        var r = vxRec(d.id);
        return '<li class="vx-li' + (r ? ' is-done' : '') + '"><button type="button" class="vx-ck" role="checkbox" aria-checked="' + (r ? 'true' : 'false') + '" data-action="vx-toggle" data-id="' + d.id + '" aria-label="' + escapeHtml(vxName(d)) + ' 오늘 맞힘"></button>' +
          '<button type="button" class="vx-li__main" data-action="vx-cell" data-ids="' + d.id + '"><span>' + escapeHtml(vxName(d)) + (d.opt ? ' <small>로타텍만</small>' : '') + '</span><small>' + (r ? mdText(r.date) + (r.place ? ' · ' + escapeHtml(r.place) : '') : escapeHtml(VX_NAMES[d.vac][1] || '')) + '</small></button></li>';
      }).join('') + '</ul>';
    }
    var past = VX_GROUPS.filter(function (g) { return (!cur || g[0] < cur.g) && vxDosesIn(g[0]).length; });
    if (past.length) {
      var pd = []; past.forEach(function (g) { vxDosesIn(g[0], true).forEach(function (d) { if (vxRec(d.id)) pd.push(d); }); });
      html += '<div class="vx-sec"><b>지난 접종</b></div>';
      html += '<button type="button" class="vx-fold" data-action="vx-past" aria-expanded="' + ui.vxPastOpen + '"><span>' + past[0][1] + (past.length > 1 ? '~' + past[past.length - 1][1] : '') + ' · ' + pd.length + '회</span><b>✓ ' + (ui.vxPastOpen ? '▴' : '▾') + '</b></button>';
      if (ui.vxPastOpen) html += '<ul class="card vx-list">' + pd.map(function (d) { var r = vxRec(d.id); return '<li class="vx-li is-done"><button type="button" class="vx-li__main" data-action="vx-cell" data-ids="' + d.id + '"><span>' + escapeHtml(vxName(d)) + '</span><small>' + mdText(r.date) + (r.place ? ' · ' + escapeHtml(r.place) : '') + '</small></button></li>'; }).join('') + '</ul>';
    }
    var upcoming = VX_GROUPS.filter(function (g) { return cur && g[0] > cur.g; });
    if (upcoming.length) {
      html += '<div class="vx-sec"><b>다가오는 접종</b></div><ul class="card vx-list">' + upcoming.map(function (g) {
        var names = vxDosesIn(g[0]).map(function (d) { return VX_NAMES[d.vac][0]; });
        return '<li class="vx-li"><div class="vx-up"><span><b>' + g[1] + '</b> · ' + escapeHtml(names.join('·')) + '</span>' + (state.birthDate ? '<small>' + mdText(vxGroupDate(g[0])) + '~</small>' : '') + '</div></li>';
      }).join('') + '<li class="vx-li"><div class="vx-up"><span><b>6개월~</b> · 인플루엔자 (매년, 첫해는 4주 간격 2회)</span><small>가을</small></div></li></ul>';
    }
    html += '<p class="gr-foot">질병관리청 국가예방접종 표준 일정으로 자동 계산했어요. 실제 접종 시기와 백신 종류는 소아과와 상의하세요.</p>';
    $('#vaccine-body').innerHTML = html;
    var m = $('#vx-modal'); if (m && !m.hidden && !isTyping()) { if (ui.vxSheet) m.querySelector('.modal__box').innerHTML = vxSheetHtml(); else if (ui.vxInfo) m.querySelector('.modal__box').innerHTML = vxInfoHtml(ui.vxInfo); }
  }

  /* ---------- 용품 관리 (진열장) ---------- */
  // 물건마다 개봉한 날 + 사용 기한(일·개월) → 버리는 날. 개봉한 날도 쓴 날로 센다(5/1 + 3개월 → 7/31)
  // 버리는 날이 가까운 것부터 진열장 위 칸 왼쪽에 놓는다. '곧 교체' 기준(기본 7일)은 설정에서 바꾸고 가족과 공유한다
  var SU_NAME_MAX = 20, SU_MAX = 60, SU_HIST_MAX = 12, SU_WARN_DEFAULT = 7, SU_PER_ROW = 4;
  var SU_PRESETS = [['d', 14, '2주'], ['d', 21, '3주'], ['m', 1, '1개월'], ['m', 2, '2개월'], ['m', 3, '3개월'], ['m', 6, '6개월'], ['m', 12, '1년']];
  var SU_ICON_RULES = [
    [/젖꼭지|노리개|쪽쪽이|공갈/, 'pacifier'], [/젖병|빨대컵|보틀|컵/, 'bottle'], [/분유|이유식|퓨레|떡뻥|과자/, 'can'],
    [/물티슈|티슈|손수건|가제/, 'wipes'], [/기저귀/, 'diaper'], [/칫솔|치약|구강/, 'brush'],
    [/약|시럽|해열|영양제|유산균|비타민|연고/, 'pill'], [/로션|크림|오일|선크림|파우더|보습/, 'lotion'],
    [/세제|섬유|유연|세정|샴푸|워시|비누|클렌저|소독/, 'detergent'], [/장난감|딸랑이|인형|치발기/, 'toy'], [/옷|턱받이|양말|모자|우주복/, 'shirt']
  ];
  function normalizeSupplies(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (u) {
      if (!u || typeof u !== 'object' || typeof u.id !== 'string' || !u.id || seen[u.id] || out.length >= 60) return;
      var name = typeof u.name === 'string' ? u.name.trim().slice(0, 20) : '';
      if (!name || !isIsoDate(u.open)) return;
      var pu = u.pu === 'd' ? 'd' : 'm', pn = typeof u.pn === 'number' && isFinite(u.pn) ? Math.round(u.pn) : 1;
      pn = Math.max(1, Math.min(pu === 'd' ? 999 : 60, pn));
      var hist = (Array.isArray(u.hist) ? u.hist : []).filter(function (h) { return h && isIsoDate(h.o) && isIsoDate(h.r); }).slice(0, 12).map(function (h) { return { o: h.o, r: h.r }; });
      seen[u.id] = true;
      out.push({ id: u.id, name: name, open: u.open, pu: pu, pn: pn, by: typeof u.by === 'string' ? u.by.trim().slice(0, 12) : '', at: typeof u.at === 'number' && isFinite(u.at) ? u.at : 0, hist: hist });
    });
    return out;
  }
  function normalizeSupplyWarn(v) { return typeof v === 'number' && isFinite(v) ? Math.max(1, Math.min(60, Math.round(v))) : 7; }
  function suWarn() { return normalizeSupplyWarn(state.supplyWarn); }
  function suIcon(name) { for (var i = 0; i < SU_ICON_RULES.length; i++) if (SU_ICON_RULES[i][0].test(name || '')) return SU_ICON_RULES[i][1]; return 'box'; }
  function suFind(id) { for (var i = 0; i < state.supplies.length; i++) if (state.supplies[i].id === id) return state.supplies[i]; return null; }
  // 버리는 날(ISO): 일 단위는 개봉일 + n - 1일, 개월 단위는 n개월 뒤 같은 날(없으면 그달 말일)의 전날
  function suEndOf(open, pu, pn) {
    var d = dateOf(open), e;
    if (pu === 'd') e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + pn - 1);
    else {
      var last = new Date(d.getFullYear(), d.getMonth() + pn + 1, 0).getDate();
      e = new Date(d.getFullYear(), d.getMonth() + pn, Math.min(d.getDate(), last) - 1);
    }
    return isoOf(e);
  }
  function suEnd(u) { return suEndOf(u.open, u.pu, u.pn); }
  function suStatus(left) { return left < 0 ? 'over' : left <= suWarn() ? 'soon' : 'ok'; }
  function suDdText(n) { return n < 0 ? (-n) + '일 지남' : n === 0 ? '오늘까지' : 'D-' + n; }
  function suPerLabel(pu, pn) { return pu === 'd' ? (pn % 7 === 0 && pn <= 70 ? pn / 7 + '주' : pn + '일') : (pn % 12 === 0 ? pn / 12 + '년' : pn + '개월'); }
  function suDateText(iso) { var d = dateOf(iso); return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + ' (' + WEEKDAYS[d.getDay()] + ')'; }
  function suShort(iso) { var d = dateOf(iso); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function suSorted() {
    return state.supplies.map(function (u) { return { u: u, end: suEnd(u) }; })
      .sort(function (a, b) { return a.end < b.end ? -1 : a.end > b.end ? 1 : a.u.name.localeCompare(b.u.name, 'ko'); });
  }
  function suCounts() {
    var c = { over: 0, soon: 0, ok: 0 };
    state.supplies.forEach(function (u) { c[suStatus(daysFromToday(suEnd(u)))]++; });
    return c;
  }
  function suTileMeta() {
    if (!state.supplies.length) return '시작하기';
    var c = suCounts(), n = c.over + c.soon;
    return n ? '교체 ' + n + '개' : state.supplies.length + '개';
  }
  function renderSupplies() {
    var view = $('#view-supplies'); if (!view || ui.view !== 'supplies') return;
    var list = suSorted(), c = suCounts(), warn = suWarn();
    var html = '<div class="su-sum">' + (list.length ? '<span class="su-pill su--over">지남 ' + c.over + '</span><span class="su-pill su--soon">' + warn + '일 안에 ' + c.soon + '</span><span class="su-pill su--ok">여유 ' + c.ok + '</span>' : '') +
      '<button type="button" class="su-warn-link" data-action="su-settings">곧 교체 기준 ' + warn + '일 ›</button></div>';
    var cells = list.map(function (x) {
      var u = x.u, n = daysFromToday(x.end), s = suStatus(n), id = escapeHtml(u.id), nm = escapeHtml(u.name);
      return '<button type="button" class="su-it" data-action="su-edit" data-id="' + id + '" data-focus-key="su:' + id + '" aria-label="' + nm + ', 버리는 날 ' + escapeHtml(suDateText(x.end)) + ', ' + suDdText(n) + '">' +
        '<span class="su-dd su--' + s + '" aria-hidden="true">' + suDdText(n) + '</span>' +
        '<span class="su-jar su-jar--' + s + '" aria-hidden="true">' + svgIcon(suIcon(u.name), 26) + '</span>' +
        '<span class="su-nm" aria-hidden="true">' + nm + '</span></button>';
    });
    if (list.length < SU_MAX) cells.push('<button type="button" class="su-it su-it--add" data-action="su-new" data-focus-key="su:add" aria-label="용품 추가"><span class="su-dd" aria-hidden="true">&nbsp;</span><span class="su-jar su-jar--add" aria-hidden="true">＋</span><span class="su-nm" aria-hidden="true">추가</span></button>');
    var rows = [];
    for (var i = 0; i < cells.length; i += SU_PER_ROW) rows.push(cells.slice(i, i + SU_PER_ROW));
    while (rows.length < 2) rows.push([]);
    html += '<div class="su-cab" role="list" aria-label="용품 진열장">' + rows.map(function (r) {
      return '<div class="su-shelf">' + r.map(function (cell) { return '<div class="su-slot" role="listitem">' + cell + '</div>'; }).join('') + '</div><div class="su-plank" aria-hidden="true"></div>';
    }).join('') + '</div>';
    html += list.length ? '<p class="su-note">버리는 날이 가까운 것부터 위 칸 왼쪽에 놓여요. 용품을 누르면 고치거나 새 걸로 교체할 수 있어요.</p>'
      : '<p class="su-note">젖병 · 분유 · 물티슈처럼 열고 나서 쓸 수 있는 기한이 있는 용품을 올려 두세요. 개봉한 날과 사용 기한을 적으면 버리는 날을 알아서 계산해요.</p>';
    $('#supplies-body').innerHTML = html;
  }

  // 등록 · 수정 창
  var suOpenState = false;
  function suOpen(id) {
    var u = id ? suFind(id) : null; if (id && !u) return;
    ui.suForm = u ? u.id : 'new';
    ui.suDraft = { name: u ? u.name : '', open: u ? u.open : todayStamp(), pu: u ? u.pu : 'm', pn: u ? u.pn : 1 };
    ui.suDraft.custom = !SU_PRESETS.some(function (p) { return p[0] === ui.suDraft.pu && p[1] === ui.suDraft.pn; });
    var m = $('#su-modal'); if (!m) return;
    suRenderForm();
    m.hidden = false; suOpenState = true; document.body.classList.add('has-modal');
    try { window.history.pushState({ view: 'supplies', sheet: true }, ''); } catch (e) { /* ignore */ }
    var f = u ? $('#su-modal-title') : $('#su-name'); if (f) f.focus();
  }
  function suClose(fromHistory) {
    var m = $('#su-modal'), was = ui.suForm;
    if (!m || m.hidden) { suOpenState = false; return; }
    m.hidden = true; suOpenState = false; ui.suForm = null; ui.suDraft = null;
    document.body.classList.remove('has-modal');
    if (!fromHistory) dropSheetHistory();
    var back = document.querySelector('[data-focus-key="su:' + (was && was !== 'new' && suFind(was) ? was : 'add') + '"]'); if (back) back.focus({ preventScroll: true });
  }
  function suResHtml(d) {
    if (!isIsoDate(d.open)) return '<span class="su-res__l">버리는 날</span><b>개봉한 날을 골라 주세요</b>';
    if (!(d.pn >= 1)) return '<span class="su-res__l">버리는 날</span><b>사용 기한을 적어 주세요</b>';
    var end = suEndOf(d.open, d.pu, d.pn), n = daysFromToday(end);
    return '<span class="su-res__l">버리는 날 (자동 계산 · ' + suPerLabel(d.pu, d.pn) + ')</span><b>' + suDateText(end) + '</b><span class="su-dd su--' + suStatus(n) + '">' + suDdText(n) + '</span>';
  }
  function suRenderForm() {
    var m = $('#su-modal'), d = ui.suDraft; if (!m || !d) return;
    var u = ui.suForm !== 'new' ? suFind(ui.suForm) : null;
    var chips = SU_PRESETS.map(function (p) { var on = !d.custom && d.pu === p[0] && d.pn === p[1]; return '<button type="button" class="su-chip' + (on ? ' is-on' : '') + '" data-action="su-per" data-u="' + p[0] + '" data-n="' + p[1] + '" aria-pressed="' + on + '">' + p[2] + '</button>'; }).join('') +
      '<button type="button" class="su-chip' + (d.custom ? ' is-on' : '') + '" data-action="su-per-custom" aria-pressed="' + d.custom + '">직접 입력</button>';
    var custom = d.custom ? '<div class="su-custom"><label class="visually-hidden" for="su-pn">사용 기한 숫자</label><input type="number" id="su-pn" inputmode="numeric" min="1" max="' + (d.pu === 'd' ? 999 : 60) + '" value="' + d.pn + '">' +
      '<label class="visually-hidden" for="su-pu">단위</label><select id="su-pu"><option value="d"' + (d.pu === 'd' ? ' selected' : '') + '>일</option><option value="m"' + (d.pu === 'm' ? ' selected' : '') + '>개월</option></select></div>' : '';
    var hist = u && u.hist.length ? '<details class="su-hist"><summary>지난 교체 ' + u.hist.length + '번</summary><ul>' + u.hist.map(function (h) { return '<li>' + suShort(h.o) + ' 개봉 → ' + suShort(h.r) + ' 교체 (' + (1 + Math.round((dateOf(h.r) - dateOf(h.o)) / 86400000)) + '일)</li>'; }).join('') + '</ul></details>' : '';
    var who = u && u.by ? '<p class="su-by">' + escapeHtml(u.by) + ' 등록</p>' : '';
    m.querySelector('.modal__box').innerHTML = '<form id="su-form" class="cal-form su-form" novalidate><div class="modal__head"><h3 class="modal__title" id="su-modal-title" tabindex="-1">' + (u ? '용품 고치기' : '용품 추가') + '</h3><button type="button" class="modal__close" data-action="su-close" aria-label="닫기">×</button></div>' +
      '<label class="cal-f"><span>물건 이름</span><span class="su-name"><span class="su-name__ico" id="su-ico" aria-hidden="true">' + svgIcon(suIcon(d.name), 24) + '</span><input type="text" id="su-name" name="name" maxlength="' + SU_NAME_MAX + '" value="' + escapeHtml(d.name) + '" placeholder="예: 젖병, 분유, 물티슈" autocomplete="off"></span></label>' +
      '<label class="cal-f"><span>개봉한 날</span><input type="date" id="su-open" name="open" value="' + escapeHtml(d.open) + '" required></label>' +
      '<div class="cal-f" role="group" aria-labelledby="su-per-l"><span id="su-per-l">사용 기한 <small>한 번 정하면 교체할 때도 그대로</small></span><div class="su-chips">' + chips + '</div>' + custom + '</div>' +
      '<p class="su-res" id="su-res" aria-live="polite">' + suResHtml(d) + '</p>' + hist + who +
      '<div class="su-acts">' + (u ? '<button type="button" class="btn btn--danger" data-action="su-del">삭제</button><button type="button" class="btn" data-action="su-replace">새 걸로 교체</button>' : '') +
      '<button type="submit" class="btn btn--primary">저장</button></div></form>';
  }
  function suReadForm() {
    var d = ui.suDraft; if (!d) return null;
    var n = $('#su-name'), o = $('#su-open'), pn = $('#su-pn'), pu = $('#su-pu');
    if (n) d.name = n.value;
    if (o) d.open = o.value;
    if (d.custom && pn) { var v = parseInt(pn.value, 10); d.pn = isFinite(v) ? v : 0; }
    if (d.custom && pu) d.pu = pu.value === 'd' ? 'd' : 'm';
    return d;
  }
  function suRefresh() {
    var d = suReadForm(); if (!d) return;
    var r = $('#su-res'); if (r) r.innerHTML = suResHtml(d);
    var ic = $('#su-ico'); if (ic) ic.innerHTML = svgIcon(suIcon(d.name), 24);
  }
  function suRerender(focusSel) { suReadForm(); suRenderForm(); var f = focusSel && $(focusSel); if (f) f.focus(); }
  function suValid(d) {
    var name = String(d.name || '').trim().slice(0, SU_NAME_MAX);
    if (!name) { showToast('물건 이름을 적어 주세요.'); var n = $('#su-name'); if (n) n.focus(); return null; }
    if (!isIsoDate(d.open)) { showToast('개봉한 날을 골라 주세요.'); var o = $('#su-open'); if (o) o.focus(); return null; }
    var max = d.pu === 'd' ? 999 : 60;
    if (!(d.pn >= 1 && d.pn <= max)) { showToast('사용 기한은 1~' + max + (d.pu === 'd' ? '일' : '개월') + ' 사이로 적어 주세요.'); var p = $('#su-pn'); if (p) p.focus(); return null; }
    return { name: name, open: d.open, pu: d.pu, pn: Math.round(d.pn) };
  }
  function suSave(replace) {
    var d = suReadForm(); if (!d) return;
    var f = suValid(d); if (!f) return;
    var u = ui.suForm !== 'new' ? suFind(ui.suForm) : null;
    if (!u && state.supplies.length >= SU_MAX) { showToast('용품은 ' + SU_MAX + '개까지 올릴 수 있어요.'); return; }
    if (u) {
      var before = JSON.parse(JSON.stringify(u));
      u.name = f.name; u.pu = f.pu; u.pn = f.pn; u.open = f.open;
      if (replace) {
        var today = todayStamp();
        u.hist.unshift({ o: before.open, r: today < before.open ? before.open : today });
        u.hist = u.hist.slice(0, SU_HIST_MAX);
        u.open = today;
      }
      suClose(); commit();
      act('supplies', (replace ? '용품 교체: ' : '용품 수정: ') + u.name);
      showToast(replace ? '‘' + u.name + '’ 새 걸로 바꿨어요. 버리는 날 ' + suShort(suEnd(u)) : '‘' + u.name + '’을(를) 저장했어요.', replace ? function () {
        var cur = suFind(before.id); if (!cur) return;
        Object.keys(before).forEach(function (k) { cur[k] = before[k]; }); commit(); showToast('교체를 취소했어요.');
      } : null);
    } else {
      var nu = { id: uid(), name: f.name, open: f.open, pu: f.pu, pn: f.pn, by: myName(), at: Date.now(), hist: [] };
      state.supplies.push(nu);
      suClose(); commit();
      act('supplies', '용품 추가: ' + nu.name);
      showToast('‘' + nu.name + '’ 올렸어요. 버리는 날 ' + suShort(suEnd(nu)));
    }
  }
  function suDelete() {
    var u = ui.suForm !== 'new' ? suFind(ui.suForm) : null; if (!u) return;
    var idx = state.supplies.indexOf(u);
    state.supplies.splice(idx, 1);
    suClose(); commit(); act('supplies', '용품 삭제: ' + u.name);
    showToast('‘' + u.name + '’을(를) 내렸어요.', function () { state.supplies.splice(Math.min(idx, state.supplies.length), 0, u); commit(); showToast('삭제를 취소했어요.'); });
  }

  /* ---------- 윤식당 (메뉴판 · 식단표 · 구매품목) ---------- */
  // 메뉴판: 분류별 메뉴 + 마지막으로 먹은 날(식단표에서 계산). 메뉴마다 재료(이름·양)를 적어 두면 식단에 넣을 때 그대로 채운다
  // 식단표: 날짜와 끼니별 메뉴 하나. 재료마다 집에 있음(have) · 살 것(buy) · 샀어요(got)
  // 구매품목: 식단의 '살 것' 재료(메뉴별) + 메뉴와 상관없는 품목(state.shop). 살 곳(마트·쿠팡·컬리)은 가족과 공유
  var YUN_NAME_MAX = 20, YUN_NOTE_MAX = 30, YUN_CAT_MAX = 10, YUN_Q_MAX = 12, YUN_MENU_MAX = 200, YUN_ING_MAX = 30, YUN_SHOP_MAX = 200, YUN_STORE_MAX = 8, YUN_STORE_LEN = 8;
  var YUN_UNITS = ['개', 'g', 'kg', '팩', '모', '봉', '병', '단'];
  var YUN_SEED = [
    ['국물류', ['김치찌개', '된장찌개', '부대찌개', '떡만둣국', '우동']],
    ['덮밥류', [['카레라이스', '돈까스카레라이스'], ['사천짜장밥', '돼지고기? 햄?'], '김치볶음밥', '스팸마요덮밥', '양파참치볶음밥', '가츠동']],
    ['기타', ['파스타', '김밥', '유부초밥', '떡볶이', '닭볶음탕', '수육', '제육볶음', '순대볶음']]
  ];
  var YUN_ICON_RULES = [
    [/외식|배달|사 먹/, '🍽️'], [/만두|만둣국|떡국/, '🥟'], [/부대|우동|라면|국수|짬뽕|칼국수|쌀국수|냉면/, '🍜'], [/된장|청국장/, '🥘'],
    [/닭|치킨/, '🍗'], [/카레|짜장|하이라이스/, '🍛'], [/볶음밥|오므라이스|계란|달걀/, '🍳'], [/초밥|스시/, '🍣'], [/김밥|주먹밥|삼각/, '🍙'],
    [/덮밥|동$|비빔밥|솥밥|밥$/, '🍚'], [/파스타|스파게티|리조또/, '🍝'], [/떡볶이|매운/, '🌶️'], [/수육|보쌈|족발|삼겹|고기|제육|불고기|갈비|스테이크/, '🥩'],
    [/생선|고등어|연어|갈치|조기|오징어|새우/, '🐟'], [/샐러드|나물|채소/, '🥗'], [/피자/, '🍕'], [/버거|햄버거|샌드위치|토스트/, '🍔'],
    [/찌개|국$|탕$|전골|스튜/, '🍲'], [/볶음|조림|찜/, '🥘']
  ];
  function yunIcon(name) { for (var i = 0; i < YUN_ICON_RULES.length; i++) if (YUN_ICON_RULES[i][0].test(name || '')) return YUN_ICON_RULES[i][1]; return '🍽️'; }
  function yunStr(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
  function yunIngList(raw, withState) {
    var out = [];
    (Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.keys(raw).map(function (k) { return raw[k]; }) : []).forEach(function (x) {
      if (!x || typeof x !== 'object' || out.length >= YUN_ING_MAX) return;
      var n = yunStr(x.n, YUN_NAME_MAX); if (!n) return;
      var o = { n: n, q: yunStr(x.q, YUN_Q_MAX) };
      if (withState) { o.st = x.st === 'buy' || x.st === 'got' ? x.st : 'have'; o.shop = yunStr(x.shop, YUN_STORE_LEN); }
      out.push(o);
    });
    return out;
  }
  function normalizeMenus(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (m) {
      if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || seen[m.id] || out.length >= YUN_MENU_MAX) return;
      var name = yunStr(m.name, YUN_NAME_MAX); if (!name) return;
      seen[m.id] = true;
      out.push({ id: m.id, name: name, cat: yunStr(m.cat, YUN_CAT_MAX) || '기타', note: yunStr(m.note, YUN_NOTE_MAX), ing: yunIngList(m.ing, false) });
    });
    return out;
  }
  function normalizeMenuCats(raw, menus) {
    var out = [];
    (Array.isArray(raw) ? raw : []).forEach(function (c) { c = yunStr(c, YUN_CAT_MAX); if (c && out.indexOf(c) === -1 && out.length < 30) out.push(c); });
    (menus || []).forEach(function (m) { if (out.indexOf(m.cat) === -1) out.push(m.cat); });
    return out;
  }
  var YUN_SLOTS = ['breakfast', 'lunch', 'dinner', 'night'];
  var YUN_LABELS = { breakfast: '아침', lunch: '점심', dinner: '저녁', night: '야식' };
  function yunSlot() { return ui.yunSlot || 'dinner'; }
  function yunMealOrder(a, b) {
    return a.d === b.d ? YUN_SLOTS.indexOf(a.slot) - YUN_SLOTS.indexOf(b.slot) : a.d < b.d ? -1 : 1;
  }
  function yunSlotSelect(id, slot) {
    return '<select class="yun-slot-select" id="' + id + '" aria-label="끼니 선택">' + YUN_SLOTS.map(function (s) {
      return '<option value="' + s + '"' + (slot === s ? ' selected' : '') + '>' + YUN_LABELS[s] + '</option>';
    }).join('') + '</select>';
  }
  function yunSlotsHtml(day) {
    return '<div class="yun-slots" role="group" aria-label="' + shortDate(day) + ' 끼니 선택">' + YUN_SLOTS.map(function (s) {
      var meal = yunMeal(day, s);
      return '<button type="button" data-action="yun-slot" data-slot="' + s + '" aria-pressed="' + (s === yunSlot()) + '"><b>' +
        YUN_LABELS[s] + '</b><span>' + (meal ? escapeHtml(meal.name) : '＋ 추가') + '</span></button>';
    }).join('') + '</div>';
  }
  function yunMoveMeal(slot) {
    var d = yunDay(), meal = yunMeal(d);
    if (!meal || YUN_SLOTS.indexOf(slot) < 0 || yunMeal(d, slot)) return;
    var snap = yunSnapshot();
    meal.slot = ui.yunSlot = slot;
    ui.yunIngEdit = null;
    yunSortMeals();
    commit();
    showToast(YUN_LABELS[slot] + '으로 옮겼어요.', function () { yunRestore(snap, '식단을 되돌렸어요.'); });
  }
  function normalizeMeals(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (m) {
      if (!m || typeof m !== 'object' || !isIsoDate(m.d)) return;
      var slot = YUN_SLOTS.indexOf(m.slot) >= 0 ? m.slot : 'dinner';
      var key = m.d + '_' + slot;
      if (seen[key]) return;
      var name = yunStr(m.name, YUN_NAME_MAX); if (!name) return;
      seen[key] = true;
      out.push({ d: m.d, slot: slot, menu: typeof m.menu === 'string' ? m.menu.slice(0, 40) : '', name: name, ing: yunIngList(m.ing, true), by: yunStr(m.by, 12), at: typeof m.at === 'number' && isFinite(m.at) ? m.at : 0 });
    });
    return out.sort(yunMealOrder);
  }
  function normalizeShop(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (x) {
      if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || seen[x.id] || out.length >= YUN_SHOP_MAX) return;
      var n = yunStr(x.n, YUN_NAME_MAX); if (!n) return;
      seen[x.id] = true;
      out.push({ id: x.id, n: n, q: yunStr(x.q, YUN_Q_MAX), shop: yunStr(x.shop, YUN_STORE_LEN), done: x.done === true, by: yunStr(x.by, 12), at: typeof x.at === 'number' && isFinite(x.at) ? x.at : 0 });
    });
    return out;
  }
  function normalizeStores(raw) {
    if (!Array.isArray(raw)) return ['마트', '쿠팡', '컬리'];
    var out = [];
    raw.forEach(function (s) { s = yunStr(s, YUN_STORE_LEN); if (s && out.indexOf(s) === -1 && out.length < YUN_STORE_MAX) out.push(s); });
    return out.length ? out : ['마트', '쿠팡', '컬리'];
  }
  // 처음 한 번 메모에 적어 둔 메뉴를 채운다. 기기마다 같은 id를 써서 동시에 채워도 겹치지 않는다
  function seedMenusOnce() {
    if (state.menuSeeded) return;
    state.menuSeeded = true;
    if (!state.menus.length) {
      var n = 0;
      state.menus = [];
      YUN_SEED.forEach(function (g) { g[1].forEach(function (m) { n++; state.menus.push({ id: 'yun-seed-' + n, name: Array.isArray(m) ? m[0] : m, cat: g[0], note: Array.isArray(m) ? m[1] : '', ing: [] }); }); });
      state.menuCats = YUN_SEED.map(function (g) { return g[0]; });
    }
    commit();
  }

  function yunMenu(id) { for (var i = 0; i < state.menus.length; i++) if (state.menus[i].id === id) return state.menus[i]; return null; }
  function yunMeal(d, slot) { slot = slot || yunSlot(); for (var i = 0; i < state.meals.length; i++) if (state.meals[i].d === d && state.meals[i].slot === slot) return state.meals[i]; return null; }
  function yunStores() { return state.shopStores && state.shopStores.length ? state.shopStores : ['마트', '쿠팡', '컬리']; }
  function yunMd(iso) { var d = dateOf(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' (' + WEEKDAYS[d.getDay()] + ')'; }
  function yunMealMatches(meal, m) { return meal.menu ? meal.menu === m.id : meal.name === m.name; }
  // 마지막으로 먹은 날(오늘 포함, 지난날 중 가장 최근)과 다음 예정일
  function yunHistory(m) {
    var today = todayStamp(), last = '', next = '', count = 0;
    state.meals.forEach(function (meal) {
      if (!yunMealMatches(meal, m)) return;
      if (meal.d <= today) { count++; if (meal.d > last) last = meal.d; } else if (!next || meal.d < next) next = meal.d;
    });
    return { last: last, next: next, count: count, ago: last ? -daysFromToday(last) : -1 };
  }
  function yunAgo(h) {
    if (h.ago < 0) return h.next ? { t: daysFromToday(h.next) === 1 ? '내일 예정' : daysFromToday(h.next) + '일 뒤 예정', c: 'plan' } : { t: '아직 안 먹음', c: 'old' };
    return { t: h.ago === 0 ? '오늘' : h.ago === 1 ? '어제' : h.ago + '일 전', c: h.ago <= 3 ? 'hot' : h.ago >= 14 ? 'old' : '' };
  }
  function yunPickSub(h) {
    if (h.ago < 0) return '아직 안 먹어 봤어요';
    if (h.ago === 0) return '오늘 먹었어요';
    if (h.ago === 1) return '어제 먹었어요';
    if (h.ago >= 14) return '2주 넘게 안 먹었어요';
    return h.ago + '일 전에 먹었어요';
  }
  // 오래 안 먹은 메뉴 위쪽 1/3 중에서 무작위로(바로 전에 뽑은 건 빼고)
  function yunRandom(exclude) {
    var list = state.menus.map(function (m) { var h = yunHistory(m); return { m: m, s: h.ago < 0 ? (h.next ? -1 : 9999) : h.ago }; })
      .filter(function (x) { return x.m.id !== exclude; });
    if (!list.length) return state.menus.length ? state.menus[0] : null;
    list.sort(function (a, b) { return b.s - a.s; });
    var top = list.slice(0, Math.max(3, Math.ceil(list.length / 3)));
    return top[Math.floor(Math.random() * top.length)].m;
  }
  function yunCats() { return normalizeMenuCats(state.menuCats, state.menus); }

  // 주(일~토)
  function yunWeekStart(iso) { var d = dateOf(iso); return isoOf(addDays(d, -d.getDay())); }
  function yunWeekLabel(sun) {
    var wed = addDays(dateOf(sun), 3), sat = addDays(dateOf(sun), 6), s = dateOf(sun);
    return { title: (wed.getMonth() + 1) + '월 ' + Math.ceil(wed.getDate() / 7) + '주차',
      sub: (s.getMonth() + 1) + '월 ' + s.getDate() + '일 (일) – ' + (sat.getMonth() + 1) + '월 ' + sat.getDate() + '일 (토)' };
  }
  function yunDay() { return ui.yunDay && isIsoDate(ui.yunDay) ? ui.yunDay : todayStamp(); }
  function yunWeek() { return yunWeekStart(yunDay()); }
  function yunCounts(meal) {
    var c = { all: meal.ing.length, buy: 0, got: 0 };
    meal.ing.forEach(function (x) { if (x.st === 'buy') c.buy++; else if (x.st === 'got') c.got++; });
    return c;
  }

  // 양(자유 입력): 앞 숫자만 − + 로 바꾸고, 단위 칩은 뒤 단위를 바꾼다
  function yunQtyParse(q) { var m = /^\s*(\d+(?:\.\d+)?)\s*(.*)$/.exec(q || ''); return m ? { n: parseFloat(m[1]), u: m[2].trim() } : null; }
  function yunQtyStep(u) { return /^(g|ml|그램)$/i.test(u) ? 100 : /^(kg|l)$/i.test(u) ? 0.5 : 1; }
  function yunQtyNum(n) { return String(Math.round(n * 10) / 10); }
  function yunQtyBump(q, dir) {
    var p = yunQtyParse(q);
    if (!p) return String(q || '').trim() ? q : (dir > 0 ? '1개' : '');
    var step = yunQtyStep(p.u), n = Math.round((p.n + dir * step) * 10) / 10;
    if (n <= 0) n = step;
    return yunQtyNum(n) + p.u;
  }
  function yunQtyUnit(q, u) { var p = yunQtyParse(q); return yunQtyNum(p ? p.n : 1) + u; }
  function yunQtyField(id, value) {
    return '<div class="yun-qty" data-yun-qty><button type="button" class="yun-qty__b" data-action="yun-q" data-d="-1" aria-label="양 줄이기">−</button>' +
      '<label class="visually-hidden" for="' + id + '">양</label><input type="text" id="' + id + '" name="q" maxlength="' + YUN_Q_MAX + '" value="' + escapeHtml(value || '') + '" placeholder="양 (예: 600g)" autocomplete="off">' +
      '<button type="button" class="yun-qty__b" data-action="yun-q" data-d="1" aria-label="양 늘리기">＋</button></div>' +
      '<div class="yun-units">' + YUN_UNITS.map(function (u) { return '<button type="button" class="yun-unit" data-action="yun-unit" data-u="' + u + '">' + u + '</button>'; }).join('') + '</div>';
  }
  function yunStoreSelect(id, value) {
    var stores = yunStores().slice(); if (value && stores.indexOf(value) === -1) stores.push(value);
    return '<label class="visually-hidden" for="' + id + '">살 곳</label><select id="' + id + '" name="shop">' +
      '<option value=""' + (!value ? ' selected' : '') + '>살 곳 미정</option>' +
      stores.map(function (s) { return '<option value="' + escapeHtml(s) + '"' + (s === value ? ' selected' : '') + '>' + escapeHtml(s) + '</option>'; }).join('') + '</select>';
  }
  function yunStoreTag(s) {
    var i = yunStores().indexOf(s);
    return '<span class="yun-stag yun-stag--' + (s ? (i === -1 ? 9 : i % 6) : 'none') + '">' + escapeHtml(s || '살 곳 미정') + '</span>';
  }

  function yunTileMeta() {
    var today = todayStamp(), meals = state.meals.filter(function (m) { return m.d === today; });
    return meals.length ? '오늘 ' + meals.length + '끼' : state.menus.length ? '메뉴 ' + state.menus.length : '시작하기';
  }

  /* 화면 */
  function renderYun() {
    var root = $('#yun-root'); if (!root || ui.view !== 'yun') return;
    var tab = ui.yunTab === 'plan' || ui.yunTab === 'shop' ? ui.yunTab : 'menu';
    var nBuy = yunShopRows().filter(function (r) { return !r.done; }).length;
    var tabs = [['menu', '메뉴 리스트', ''], ['plan', '식단표', ''], ['shop', '구매품목', nBuy ? String(nBuy) : '']];
    var html = '<div class="seg seg--3 yun-tabs" role="tablist" aria-label="윤식당">' + tabs.map(function (t) {
      var on = t[0] === tab;
      return '<button type="button" class="seg__btn' + (on ? ' is-on' : '') + '" role="tab" aria-selected="' + on + '" data-action="yun-tab" data-tab="' + t[0] + '" data-focus-key="yun-tab:' + t[0] + '">' + t[1] + (t[2] ? ' <span class="yun-tabs__n">' + t[2] + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    html += tab === 'menu' ? yunMenuHtml() : tab === 'plan' ? yunPlanHtml() : yunShopHtml();
    // 같은 주를 다시 그릴 때는 카드 줄의 가로 위치를 그대로 두고, 주가 바뀌면 고른 날 카드가 왼쪽에 오게 한다
    var oldRail = root.querySelector('.yun-rail'), oldLeft = oldRail ? oldRail.scrollLeft : null, oldWeek = root.getAttribute('data-week');
    root.innerHTML = html;
    var rail = tab === 'plan' && root.querySelector('.yun-rail'), wk = tab === 'plan' ? yunWeek() : '';
    if (rail) {
      if (oldLeft !== null && oldWeek === wk) rail.scrollLeft = oldLeft;
      else { var sel = rail.querySelector('.is-sel'); if (sel) rail.scrollLeft = Math.max(0, rail.scrollLeft + sel.getBoundingClientRect().left - rail.getBoundingClientRect().left - 16); }
    }
    root.setAttribute('data-week', wk);
  }

  // 메뉴 리스트: 오늘 뭐 먹지 + 메뉴판
  function yunMenuHtml() {
    if (!state.menus.length) return '<div class="yun-empty"><p>메뉴판이 비어 있어요. 자주 해 먹는 메뉴를 올려 두면 식단표와 장보기에 바로 쓸 수 있어요.</p><button type="button" class="btn btn--primary" data-action="yun-menu-new">+ 메뉴 올리기</button></div>';
    var pick = ui.yunPick && yunMenu(ui.yunPick);
    if (!pick) { pick = yunRandom(''); ui.yunPick = pick ? pick.id : ''; }
    var html = '';
    if (pick) {
      var ph = yunHistory(pick);
      html += '<section class="yun-pick" aria-labelledby="yun-pick-t"><p class="yun-pick__t" id="yun-pick-t">오늘 뭐 먹지?</p>' +
        '<p class="yun-pick__m"><span aria-hidden="true">' + yunIcon(pick.name) + '</span> ' + escapeHtml(pick.name) + '</p>' +
        '<p class="yun-pick__s">' + yunPickSub(ph) + '</p>' +
        '<div class="yun-pick__acts">' + yunSlotSelect('yun-pick-slot', yunSlot()) + '<button type="button" class="btn btn--small yun-btn-dark" data-action="yun-pick-use">오늘 식단에 넣기</button>' +
        '<button type="button" class="btn btn--small" data-action="yun-pick-again" data-focus-key="yun-pick-again">🎲 다시 뽑기</button></div></section>';
    }
    var cats = yunCats();
    html += '<section class="yun-board" aria-label="윤식당 메뉴판"><div class="yun-board__head"><p class="yun-board__brand">— 윤 식 당 —</p><p class="yun-board__cnt">MENU · ' + state.menus.length + '</p>' +
      '<button type="button" class="yun-board__add" data-action="yun-menu-new" data-focus-key="yun-menu-new">+ 메뉴</button></div>';
    cats.forEach(function (c) {
      var list = state.menus.filter(function (m) { return m.cat === c; });
      if (!list.length) return;
      html += '<h3 class="yun-sec"><span>' + escapeHtml(c) + '</span></h3><ul class="yun-list">' + list.map(function (m) {
        var a = yunAgo(yunHistory(m)), id = escapeHtml(m.id);
        return '<li><button type="button" class="yun-it" data-action="yun-menu" data-id="' + id + '" data-focus-key="yun-m:' + id + '">' +
          '<span class="yun-ic" aria-hidden="true">' + yunIcon(m.name) + '</span><span class="yun-it__nm">' + escapeHtml(m.name) + (m.note ? ' <small>' + escapeHtml(m.note) + '</small>' : '') + '</span>' +
          '<span class="yun-ld" aria-hidden="true"></span><span class="yun-ago' + (a.c ? ' is-' + a.c : '') + '">' + a.t + '</span></button></li>';
      }).join('') + '</ul>';
    });
    html += '</section><p class="yun-legend"><span><i class="is-hot"></i>3일 이내</span><span><i></i>보통</span><span><i class="is-old"></i>2주 넘음 · 추천 후보</span></p>';
    return html;
  }

  // 식단표: 주차별 요일 카드 + 고른 날 상세
  function yunPlanHtml() {
    var sun = yunWeek(), lab = yunWeekLabel(sun), today = todayStamp(), day = yunDay();
    var html = '<div class="yun-wk"><button type="button" class="yun-wk__b" data-action="yun-week" data-d="-1" aria-label="이전 주">‹</button>' +
      '<div class="yun-wk__t"><b>' + lab.title + '</b><small>' + lab.sub + '</small>' + (yunWeekStart(today) !== sun ? '<button type="button" class="link-btn" data-action="yun-thisweek">이번 주로</button>' : '') + '</div>' +
      '<button type="button" class="yun-wk__b" data-action="yun-week" data-d="1" aria-label="다음 주">›</button></div>';
    html += '<div class="yun-rail" role="list" aria-label="' + lab.title + ' 식단">';
    for (var i = 0; i < 7; i++) {
      var d = addDaysIso(sun, i), dt = dateOf(d), meals = state.meals.filter(function (m) { return m.d === d; }), meal = meals[0], sel = d === day, isT = d === today;
      var cls = 'yun-dc' + (sel ? ' is-sel' : '') + (isT ? ' is-today' : '') + (meal ? '' : ' is-empty') + (d < today ? ' is-past' : '');
      var lbl = shortDate(d) + (isT ? ' 오늘' : '') + ', ';
      var inner = '<span class="yun-dc__d"><b>' + dt.getDate() + '</b>' + WEEKDAYS[dt.getDay()] + (isT ? ' · 오늘' : '') + '</span>';
      if (meal) {
        var c = yunCounts(meal);
        meals.slice(1).forEach(function (m) { var other = yunCounts(m); c.all += other.all; c.buy += other.buy; });
        inner += '<span class="yun-dc__e" aria-hidden="true">' + yunIcon(meal.name) + '</span><span class="yun-dc__n">' + (meals.length > 1 ? meals.length + '끼 등록' : escapeHtml(meal.name)) + '</span><span class="yun-dc__c">' +
          (c.all ? '<span class="yun-pl">재료 ' + c.all + '</span>' : '') + (c.buy ? '<span class="yun-pl is-buy">살 것 ' + c.buy + '</span>' : c.all ? '<span class="yun-pl is-ok">준비 끝</span>' : '') + '</span>';
        lbl += meals.map(function (m) { return YUN_LABELS[m.slot] + ' ' + m.name; }).join(', ') + (c.all ? ', 재료 ' + c.all + '개' : '') + (c.buy ? ', 살 것 ' + c.buy + '개' : '');
      } else { inner += '<span class="yun-dc__e" aria-hidden="true">＋</span><span class="yun-dc__n">메뉴 넣기</span>'; lbl += '메뉴 없음'; }
      html += '<div role="listitem"><button type="button" class="' + cls + '" data-action="yun-day" data-d="' + d + '" data-focus-key="yun-d:' + d + '" aria-pressed="' + sel + '" aria-label="' + escapeHtml(lbl) + '">' + inner + '</button></div>';
    }
    html += '</div>' + yunSlotsHtml(day) + yunDetailHtml(day);
    return html;
  }
  function yunDetailHtml(d) {
    var meal = yunMeal(d), label = shortDate(d) + ' · ' + YUN_LABELS[yunSlot()];
    if (!meal) {
      return '<section class="yun-det" aria-label="' + shortDate(d) + ' 식단"><p class="yun-det__day">' + label + '</p><p class="yun-det__empty">아직 메뉴가 없어요</p>' +
        '<div class="yun-det__acts"><button type="button" class="btn btn--small yun-btn-dark" data-action="yun-choose" data-focus-key="yun-choose">메뉴판에서 고르기</button><button type="button" class="btn btn--small" data-action="yun-rand-day">🎲 뽑기</button></div>' +
        '<form class="yun-free" data-yun-free><label class="visually-hidden" for="yun-free-in">직접 쓰기</label><input type="text" id="yun-free-in" name="name" maxlength="' + YUN_NAME_MAX + '" placeholder="직접 쓰기 (예: 외식, 배달)" autocomplete="off"><button type="submit" class="btn btn--small">넣기</button></form></section>';
    }
    var c = yunCounts(meal), key = d;
    var html = '<section class="yun-det" aria-label="' + shortDate(d) + ' ' + escapeHtml(meal.name) + '"><div class="yun-det__head"><span class="yun-det__e" aria-hidden="true">' + yunIcon(meal.name) + '</span>' +
      '<div><p class="yun-det__nm">' + escapeHtml(meal.name) + '</p><p class="yun-det__sub">' + label + ' · 재료 ' + c.all + ' · 살 것 ' + c.buy + '</p></div>' +
      '<div class="yun-det__tools"><button type="button" class="link-btn" data-action="yun-choose" data-focus-key="yun-choose">바꾸기</button><button type="button" class="link-btn yun-link-muted" data-action="yun-clear-day">비우기</button></div></div>';
    var emptySlots = YUN_SLOTS.filter(function (s) { return !yunMeal(d, s); });
    if (emptySlots.length) html += '<select class="yun-slot-select" id="yun-move" aria-label="다른 끼니로 이동"><option value="">끼니 이동</option>' +
      emptySlots.map(function (s) { return '<option value="' + s + '">' + YUN_LABELS[s] + '</option>'; }).join('') + '</select>';
    html += '<ul class="yun-ings">' + meal.ing.map(function (x, i) {
      if (ui.yunIngEdit === key + '|' + i) return '<li>' + yunIngFormHtml(x, i) + '</li>';
      var st = x.st === 'buy' ? ['buy', '살 것'] : x.st === 'got' ? ['got', '샀어요'] : ['have', '집에 있음'];
      return '<li class="yun-ir"><button type="button" class="yun-ir__nm" data-action="yun-ing-edit" data-i="' + i + '" data-focus-key="yun-ing:' + i + '" aria-label="' + escapeHtml(x.n) + ' 고치기">' + escapeHtml(x.n) + (x.q ? ' <small>' + escapeHtml(x.q) + '</small>' : '') + '</button>' +
        (x.st !== 'have' ? yunStoreTag(x.shop) : '') +
        '<button type="button" class="yun-st is-' + st[0] + '" data-action="yun-ing-st" data-i="' + i + '" aria-label="' + escapeHtml(x.n) + ': ' + st[1] + ' (누르면 바뀜)">' + st[1] + '</button></li>';
    }).join('') + '</ul>';
    html += '<form class="yun-ing-add" data-yun-ing-add><label class="visually-hidden" for="yun-ing-n">재료</label><input type="text" id="yun-ing-n" name="n" maxlength="' + YUN_NAME_MAX + '" placeholder="재료 (예: 두부)" autocomplete="off">' +
      '<label class="visually-hidden" for="yun-ing-q">양</label><input type="text" id="yun-ing-q" name="q" maxlength="' + YUN_Q_MAX + '" placeholder="양" autocomplete="off"><button type="submit" class="btn btn--small">+ 재료</button></form>';
    html += '<p class="yun-det__note">' + (meal.menu && yunMenu(meal.menu) ? '재료와 양은 메뉴판의 ‘' + escapeHtml(meal.name) + '’에도 저장돼 다음에 그대로 채워져요. ' : '') + '‘살 것’으로 바꾼 재료는 구매품목에 이 메뉴 이름으로 담겨요.</p></section>';
    return html;
  }
  function yunIngFormHtml(x, i) {
    return '<form class="yun-edit" data-yun-ing-form data-i="' + i + '"><div class="yun-edit__row"><label class="visually-hidden" for="yun-ie-n">재료 이름</label><input type="text" id="yun-ie-n" name="n" maxlength="' + YUN_NAME_MAX + '" value="' + escapeHtml(x.n) + '" autocomplete="off"></div>' +
      yunQtyField('yun-ie-q', x.q) +
      (x.st !== 'have' ? '<div class="yun-edit__row">' + yunStoreSelect('yun-ie-s', x.shop) + '</div>' : '') +
      '<div class="yun-edit__acts"><button type="button" class="btn btn--small btn--danger" data-action="yun-ing-del" data-i="' + i + '">재료 빼기</button><span></span><button type="button" class="btn btn--small" data-action="yun-ing-cancel">취소</button><button type="submit" class="btn btn--small btn--primary">저장</button></div></form>';
  }

  // 구매품목: 식단의 살 것/샀어요 재료 + 따로 적은 품목
  function yunShopRows() {
    var rows = [];
    state.meals.forEach(function (meal) {
      meal.ing.forEach(function (x, i) { if (x.st === 'buy' || x.st === 'got') rows.push({ key: 'm|' + meal.d + '|' + meal.slot + '|' + i, n: x.n, q: x.q, shop: x.shop, done: x.st === 'got', meal: meal }); });
    });
    state.shop.forEach(function (x) { rows.push({ key: 's|' + x.id, n: x.n, q: x.q, shop: x.shop, done: x.done, meal: null }); });
    return rows;
  }
  function yunShopFind(key) {
    var p = String(key || '').split('|');
    if (p[0] === 'm') { var meal = yunMeal(p[1], p[2]), i = parseInt(p[3], 10); return meal && meal.ing[i] ? { meal: meal, i: i, x: meal.ing[i] } : null; }
    if (p[0] === 's') { for (var k = 0; k < state.shop.length; k++) if (state.shop[k].id === p[1]) return { meal: null, x: state.shop[k] }; }
    return null;
  }
  function yunStoreOrder(rows) {
    var stores = yunStores().slice();
    rows.forEach(function (r) { if (r.shop && stores.indexOf(r.shop) === -1) stores.push(r.shop); });
    stores.push('');
    return stores;
  }
  function yunRowHtml(r, tagMeal) {
    if (ui.yunItemEdit === r.key) return '<li>' + yunItemFormHtml(r) + '</li>';
    var k = escapeHtml(r.key);
    return '<li class="yun-ck' + (r.done ? ' is-done' : '') + '"><button type="button" class="yun-bx" data-action="yun-check" data-k="' + k + '" data-focus-key="yun-ck:' + k + '" role="checkbox" aria-checked="' + r.done + '" aria-label="' + escapeHtml(r.n + (r.q ? ' ' + r.q : '')) + ' 샀어요"><span aria-hidden="true">' + (r.done ? '✓' : '') + '</span></button>' +
      '<button type="button" class="yun-ck__nm" data-action="yun-item-edit" data-k="' + k + '" aria-label="' + escapeHtml(r.n) + ' 고치기">' + escapeHtml(r.n) + '</button>' +
      (tagMeal && r.meal ? '<span class="yun-ck__m">' + YUN_LABELS[r.meal.slot] + ' · ' + escapeHtml(r.meal.name) + '</span>' : '') +
      '<span class="yun-ck__q">' + escapeHtml(r.q || '') + '</span></li>';
  }
  function yunItemFormHtml(r) {
    return '<form class="yun-edit" data-yun-item-form data-k="' + escapeHtml(r.key) + '"><div class="yun-edit__row"><label class="visually-hidden" for="yun-it-n">품목 이름</label><input type="text" id="yun-it-n" name="n" maxlength="' + YUN_NAME_MAX + '" value="' + escapeHtml(r.n) + '" autocomplete="off"></div>' +
      yunQtyField('yun-it-q', r.q) + '<div class="yun-edit__row">' + yunStoreSelect('yun-it-s', r.shop) + '</div>' +
      '<div class="yun-edit__acts"><button type="button" class="btn btn--small btn--danger" data-action="yun-item-del" data-k="' + escapeHtml(r.key) + '">' + (r.meal ? '목록에서 빼기' : '삭제') + '</button><span></span><button type="button" class="btn btn--small" data-action="yun-item-cancel">취소</button><button type="submit" class="btn btn--small btn--primary">저장</button></div></form>';
  }
  function yunGroupBody(rows, tagMeal) {
    var by = {};
    rows.forEach(function (r) { (by[r.shop] = by[r.shop] || []).push(r); });
    return yunStoreOrder(rows).filter(function (s) { return by[s]; }).map(function (s) {
      return '<div class="yun-sg">' + yunStoreTag(s) + '<span class="yun-sg__n">' + by[s].length + '</span></div><ul class="yun-cks">' + by[s].map(function (r) { return yunRowHtml(r, tagMeal); }).join('') + '</ul>';
    }).join('');
  }
  function yunShopHtml() {
    var stores = yunStores(), cur = stores.indexOf(ui.yunStore) !== -1 ? ui.yunStore : stores[0];
    var html = '<form class="yun-shop-add" id="yun-shop-form"><div class="yun-shop-add__row"><label class="visually-hidden" for="yun-sa-n">살 것</label><input type="text" id="yun-sa-n" name="n" maxlength="' + YUN_NAME_MAX + '" placeholder="살 것 적기" autocomplete="off">' +
      '<label class="visually-hidden" for="yun-sa-q">양</label><input type="text" id="yun-sa-q" name="q" maxlength="' + YUN_Q_MAX + '" placeholder="양" autocomplete="off"></div>' +
      '<div class="yun-shop-add__row"><div class="yun-stores" role="radiogroup" aria-label="살 곳">' + stores.map(function (s) {
        var on = s === cur; return '<button type="button" class="yun-chip' + (on ? ' is-on' : '') + '" role="radio" aria-checked="' + on + '" data-action="yun-store" data-s="' + escapeHtml(s) + '">' + escapeHtml(s) + '</button>';
      }).join('') + '</div><button type="submit" class="btn btn--small yun-btn-dark">추가</button></div></form>';
    var rows = yunShopRows(), byStore = ui.yunShopBy === 'store';
    html += '<div class="yun-vw" role="group" aria-label="보기"><button type="button" class="yun-chip' + (!byStore ? ' is-on' : '') + '" aria-pressed="' + !byStore + '" data-action="yun-shop-by" data-by="menu">메뉴별</button>' +
      '<button type="button" class="yun-chip' + (byStore ? ' is-on' : '') + '" aria-pressed="' + byStore + '" data-action="yun-shop-by" data-by="store">살 곳별로 모아 보기</button></div>';
    if (!rows.length) {
      html += '<p class="yun-empty">살 게 없어요. 식단표에서 재료를 ‘살 것’으로 바꾸거나 위에 적어서 추가하세요.</p>';
    } else if (byStore) {
      var order = yunStoreOrder(rows);
      order.forEach(function (s) {
        var list = rows.filter(function (r) { return r.shop === s; }); if (!list.length) return;
        list.sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0); });
        var done = list.filter(function (r) { return r.done; }).length;
        html += '<section class="yun-mc"><div class="yun-mc__h">' + yunStoreTag(s) + '<span class="yun-mc__p">' + done + ' / ' + list.length + '</span></div>' + yunBar(done, list.length) + '<ul class="yun-cks">' + list.map(function (r) { return yunRowHtml(r, true); }).join('') + '</ul></section>';
      });
    } else {
      var groups = [];
      state.meals.forEach(function (meal) {
        var list = rows.filter(function (r) { return r.meal === meal; });
        if (list.length) groups.push({ key: 'm' + meal.d + meal.slot, icon: yunIcon(meal.name), name: meal.name, sub: yunMd(meal.d) + ' · ' + YUN_LABELS[meal.slot] + (meal.d === todayStamp() ? ' · 오늘' : ''), rows: list });
      });
      var extra = rows.filter(function (r) { return !r.meal; });
      if (extra.length) groups.push({ key: 'x', icon: '🧺', name: '그 밖에', sub: '메뉴와 상관없이', rows: extra });
      var open = groups.filter(function (g) { return g.rows.some(function (r) { return !r.done; }); }), closed = groups.filter(function (g) { return open.indexOf(g) === -1; });
      open.concat(closed).forEach(function (g) {
        var done = g.rows.filter(function (r) { return r.done; }).length, all = done === g.rows.length, exp = !all || ui.yunOpen[g.key];
        html += '<section class="yun-mc' + (all ? ' is-all' : '') + '"><div class="yun-mc__h"><span class="yun-mc__e" aria-hidden="true">' + g.icon + '</span><div><p class="yun-mc__n">' + escapeHtml(g.name) + '</p><p class="yun-mc__s">' + g.sub + '</p></div>' +
          (all ? '<button type="button" class="yun-mc__tg" data-action="yun-group" data-g="' + g.key + '" aria-expanded="' + !!exp + '">✓ 다 샀어요 ' + (exp ? '▴' : '▾') + '</button>' : '<span class="yun-mc__p">' + done + ' / ' + g.rows.length + '</span>') + '</div>' +
          (exp ? yunBar(done, g.rows.length) + yunGroupBody(g.rows, false) : '') + '</section>';
      });
    }
    var nDone = rows.filter(function (r) { return r.done; }).length;
    html += '<div class="yun-shop-foot">' + (nDone ? '<button type="button" class="btn btn--small" data-action="yun-shop-clear">산 것 ' + nDone + '개 비우기</button>' : '') +
      '<button type="button" class="link-btn yun-link-muted" data-action="yun-stores-edit" aria-expanded="' + !!ui.yunStoresEdit + '">살 곳 편집</button></div>';
    if (ui.yunStoresEdit) html += '<form class="yun-stores-form" id="yun-stores-form"><label for="yun-stores-in">살 곳 (쉼표로 나눠 적기, ' + YUN_STORE_MAX + '곳까지 · 가족과 공유)</label><div class="yun-shop-add__row"><input type="text" id="yun-stores-in" name="stores" value="' + escapeHtml(stores.join(', ')) + '" autocomplete="off"><button type="submit" class="btn btn--small btn--primary">저장</button></div></form>';
    html += '<p class="yun-det__note">다 산 메뉴는 접혀서 아래로 가요. ‘산 것 비우기’를 누르면 식단 재료는 ‘집에 있음’으로 바뀌고, 따로 적은 품목은 목록에서 지워져요.</p>';
    return html;
  }
  function yunBar(done, all) { return '<div class="yun-bar" aria-hidden="true"><i style="width:' + (all ? Math.round(done / all * 100) : 0) + '%"></i></div>'; }

  /* 동작 */
  function yunSnapshot() { return JSON.stringify({ menus: state.menus, menuCats: state.menuCats, meals: state.meals, shop: state.shop, shopStores: state.shopStores }); }
  function yunRestore(snap, msg) { var s = JSON.parse(snap); state.menus = s.menus; state.menuCats = s.menuCats; state.meals = s.meals; state.shop = s.shop; state.shopStores = s.shopStores; commit(); showToast(msg || '되돌렸어요.'); }
  function yunSortMeals() { state.meals.sort(yunMealOrder); }
  // 날짜에 메뉴(또는 직접 쓴 이름) 넣기. 메뉴판의 재료를 '집에 있음'으로 채운다
  function yunSetMeal(d, menu, name) {
    var snap = yunSnapshot(), prev = yunMeal(d);
    var nm = menu ? menu.name : String(name || '').trim().slice(0, YUN_NAME_MAX);
    if (!nm) return;
    if (prev && (menu ? prev.menu === menu.id : !prev.menu && prev.name === nm)) { showToast((shortDate(d) + ' ' + YUN_LABELS[yunSlot()]) + '은(는) 이미 ‘' + nm + '’이에요.'); return; }
    var meal = { d: d, slot: yunSlot(), menu: menu ? menu.id : '', name: nm, ing: menu ? menu.ing.map(function (x) { return { n: x.n, q: x.q, st: 'have', shop: '' }; }) : [], by: myName(), at: Date.now() };
    if (prev) state.meals.splice(state.meals.indexOf(prev), 1);
    state.meals.push(meal); yunSortMeals();
    ui.yunDay = d; ui.yunIngEdit = null;
    commit(); act('yun', '식단 ' + yunMd(d) + ' ' + YUN_LABELS[yunSlot()] + ': ' + nm);
    showToast(prev ? (shortDate(d) + ' ' + YUN_LABELS[yunSlot()]) + ' 식단을 ‘' + nm + '’(으)로 바꿨어요.' : (shortDate(d) + ' ' + YUN_LABELS[yunSlot()]) + '에 ‘' + nm + '’ 넣었어요.', function () { yunRestore(snap, '식단을 되돌렸어요.'); });
  }
  function yunClearDay(d) {
    var meal = yunMeal(d); if (!meal) return;
    var snap = yunSnapshot();
    state.meals.splice(state.meals.indexOf(meal), 1); ui.yunIngEdit = null;
    commit(); act('yun', '식단 비움 ' + yunMd(d) + ' ' + YUN_LABELS[yunSlot()]);
    showToast((shortDate(d) + ' ' + YUN_LABELS[yunSlot()]) + ' 식단을 비웠어요.', function () { yunRestore(snap, '식단을 되돌렸어요.'); });
  }
  // 식단에서 재료를 넣거나 고치면 메뉴판의 그 메뉴 재료에도 반영(빼기는 이번 식단만)
  function yunToTemplate(meal, oldName, x) {
    var m = meal.menu && yunMenu(meal.menu); if (!m) return;
    var t = null;
    for (var i = 0; i < m.ing.length; i++) if (m.ing[i].n === (oldName || x.n)) { t = m.ing[i]; break; }
    if (t) { t.n = x.n; t.q = x.q; } else if (m.ing.length < YUN_ING_MAX) m.ing.push({ n: x.n, q: x.q });
  }
  function yunIngAdd(form) {
    var meal = yunMeal(yunDay()); if (!meal) return;
    var n = String(form.elements.n.value || '').trim().slice(0, YUN_NAME_MAX), q = String(form.elements.q.value || '').trim().slice(0, YUN_Q_MAX);
    if (!n) { showToast('재료 이름을 적어 주세요.'); form.elements.n.focus(); return; }
    if (meal.ing.length >= YUN_ING_MAX) { showToast('재료는 ' + YUN_ING_MAX + '개까지 적을 수 있어요.'); return; }
    var x = { n: n, q: q, st: 'have', shop: '' };
    meal.ing.push(x); yunToTemplate(meal, '', x);
    commit(); act('yun', meal.name + ' 재료 추가: ' + n);
    var f = $('#yun-ing-n'); if (f) f.focus();
  }
  function yunIngSave(form) {
    var meal = yunMeal(yunDay()), i = parseInt(form.dataset.i, 10), x = meal && meal.ing[i]; if (!x) return;
    var n = String(form.elements.n.value || '').trim().slice(0, YUN_NAME_MAX);
    if (!n) { showToast('재료 이름을 적어 주세요.'); form.elements.n.focus(); return; }
    var old = x.n;
    x.n = n; x.q = String(form.elements.q.value || '').trim().slice(0, YUN_Q_MAX);
    if (form.elements.shop) x.shop = form.elements.shop.value.slice(0, YUN_STORE_LEN);
    yunToTemplate(meal, old, x);
    ui.yunIngEdit = null; commit(); act('yun', meal.name + ' 재료 수정: ' + n);
    var b = document.querySelector('[data-focus-key="yun-ing:' + i + '"]'); if (b) b.focus();
  }
  function yunIngDel(i) {
    var meal = yunMeal(yunDay()); if (!meal || !meal.ing[i]) return;
    var snap = yunSnapshot(), x = meal.ing.splice(i, 1)[0];
    ui.yunIngEdit = null; commit(); act('yun', meal.name + ' 재료 빼기: ' + x.n);
    showToast('‘' + x.n + '’을(를) 이번 식단에서 뺐어요.', function () { yunRestore(snap, '재료를 되돌렸어요.'); });
  }
  function yunIngToggle(i) {
    var meal = yunMeal(yunDay()), x = meal && meal.ing[i]; if (!x) return;
    if (x.st === 'have') { x.st = 'buy'; if (!x.shop) x.shop = yunLastStore(x.n); } else x.st = 'have';
    commit(); act('yun', meal.name + ' ' + x.n + ': ' + (x.st === 'buy' ? '살 것' : '집에 있음'));
    var b = document.querySelector('[data-action="yun-ing-st"][data-i="' + i + '"]'); if (b) b.focus();
  }
  // 같은 재료를 예전에 어디서 샀는지 기억해 기본 살 곳으로 쓴다
  function yunLastStore(n) {
    var best = '', at = -1;
    state.meals.forEach(function (m) { m.ing.forEach(function (x) { if (x.n === n && x.shop && m.at > at) { best = x.shop; at = m.at; } }); });
    state.shop.forEach(function (x) { if (x.n === n && x.shop && x.at > at) { best = x.shop; at = x.at; } });
    return best || yunStores()[0] || '';
  }
  function yunShopAdd(form) {
    var n = String(form.elements.n.value || '').trim().slice(0, YUN_NAME_MAX), q = String(form.elements.q.value || '').trim().slice(0, YUN_Q_MAX);
    if (!n) { showToast('살 것을 적어 주세요.'); form.elements.n.focus(); return; }
    if (state.shop.length >= YUN_SHOP_MAX) { showToast('품목은 ' + YUN_SHOP_MAX + '개까지 적을 수 있어요. 산 것을 비워 주세요.'); return; }
    var stores = yunStores(), s = stores.indexOf(ui.yunStore) !== -1 ? ui.yunStore : stores[0];
    state.shop.push({ id: uid(), n: n, q: q, shop: s || '', done: false, by: myName(), at: Date.now() });
    commit(); act('yun', '살 것 추가: ' + n + (s ? ' (' + s + ')' : ''));
    var f = $('#yun-sa-n'); if (f) f.focus();
  }
  function yunCheck(key) {
    var f = yunShopFind(key); if (!f) return;
    var on;
    if (f.meal) { f.x.st = f.x.st === 'got' ? 'buy' : 'got'; on = f.x.st === 'got'; } else { f.x.done = !f.x.done; on = f.x.done; }
    commit(); act('yun', (on ? '샀어요: ' : '다시 살 것: ') + f.x.n);
    var b = document.querySelector('[data-action="yun-check"][data-k="' + key.replace(/"/g, '') + '"]'); if (b) b.focus();
  }
  function yunItemSave(form) {
    var f = yunShopFind(form.dataset.k); if (!f) return;
    var n = String(form.elements.n.value || '').trim().slice(0, YUN_NAME_MAX);
    if (!n) { showToast('품목 이름을 적어 주세요.'); form.elements.n.focus(); return; }
    var old = f.x.n;
    f.x.n = n; f.x.q = String(form.elements.q.value || '').trim().slice(0, YUN_Q_MAX); f.x.shop = form.elements.shop.value.slice(0, YUN_STORE_LEN);
    if (f.meal) yunToTemplate(f.meal, old, f.x);
    ui.yunItemEdit = null; commit(); act('yun', '살 것 수정: ' + n);
  }
  function yunItemDel(key) {
    var f = yunShopFind(key); if (!f) return;
    var snap = yunSnapshot();
    if (f.meal) f.x.st = 'have'; else state.shop.splice(state.shop.indexOf(f.x), 1);
    ui.yunItemEdit = null; commit(); act('yun', '살 것 빼기: ' + f.x.n);
    showToast(f.meal ? '‘' + f.x.n + '’을(를) 집에 있음으로 바꿨어요.' : '‘' + f.x.n + '’을(를) 지웠어요.', function () { yunRestore(snap, '되돌렸어요.'); });
  }
  function yunShopClear() {
    var snap = yunSnapshot(), n = 0;
    state.meals.forEach(function (m) { m.ing.forEach(function (x) { if (x.st === 'got') { x.st = 'have'; n++; } }); });
    var keep = state.shop.filter(function (x) { return !x.done; }); n += state.shop.length - keep.length; state.shop = keep;
    if (!n) return;
    ui.yunOpen = {}; commit(); act('yun', '산 것 ' + n + '개 비움');
    showToast('산 것 ' + n + '개를 비웠어요.', function () { yunRestore(snap, '비우기를 취소했어요.'); });
  }
  function yunStoresSave(form) {
    var list = normalizeStores(String(form.elements.stores.value || '').split(/[,，、\n]/));
    if (!String(form.elements.stores.value || '').trim()) { showToast('살 곳을 하나 이상 적어 주세요.'); return; }
    state.shopStores = list; ui.yunStoresEdit = false;
    if (list.indexOf(ui.yunStore) === -1) ui.yunStore = list[0];
    commit(); act('yun', '살 곳: ' + list.join(', '));
    showToast('살 곳을 저장했어요: ' + list.join(', '));
  }
  function yunQtyKey(btn) {
    var box = btn.closest('form'), inp = box && box.querySelector('input[name="q"]'); if (!inp) return;
    inp.value = btn.dataset.action === 'yun-q' ? yunQtyBump(inp.value, Number(btn.dataset.d)) : yunQtyUnit(inp.value, btn.dataset.u);
  }

  /* 메뉴 창(올리기 · 고치기 · 식단에 넣기)과 메뉴 고르기 창 */
  var yunModalState = null; // 'menu' | 'choose'
  function yunModalOpen(kind) {
    var m = $('#yun-modal'); if (!m) return;
    m.hidden = false; yunModalState = kind; document.body.classList.add('has-modal');
    try { window.history.pushState({ view: 'yun', sheet: true }, ''); } catch (e) { /* ignore */ }
  }
  function yunClose(fromHistory) {
    var m = $('#yun-modal'), was = ui.yunMenuForm, kind = yunModalState;
    if (!m || m.hidden) { yunModalState = null; return; }
    m.hidden = true; yunModalState = null; ui.yunMenuForm = null; ui.yunDraft = null;
    document.body.classList.remove('has-modal');
    if (!fromHistory) dropSheetHistory();
    var back = kind === 'choose' ? document.querySelector('[data-focus-key="yun-choose"]') : document.querySelector('[data-focus-key="yun-m:' + (was && was !== 'new' ? was : '') + '"]') || document.querySelector('[data-focus-key="yun-menu-new"]');
    if (back) back.focus({ preventScroll: true });
  }
  function yunMenuOpen(id) {
    var mm = id ? yunMenu(id) : null; if (id && !mm) return;
    ui.yunMenuForm = mm ? mm.id : 'new';
    ui.yunDraft = { name: mm ? mm.name : '', cat: mm ? mm.cat : (yunCats()[0] || '기타'), newCat: false, note: mm ? mm.note : '', ing: mm ? mm.ing.map(function (x) { return { n: x.n, q: x.q }; }) : [], slot: yunSlot(), date: ui.view === 'yun' && ui.yunTab === 'plan' ? yunDay() : todayStamp() };
    yunMenuRender();
    yunModalOpen('menu');
    var f = mm ? $('#yun-modal-title') : $('#yun-mf-name'); if (f) f.focus();
  }
  function yunMenuRender() {
    var box = $('#yun-modal .modal__box'), d = ui.yunDraft; if (!box || !d) return;
    var mm = ui.yunMenuForm !== 'new' ? yunMenu(ui.yunMenuForm) : null, cats = yunCats();
    if (cats.indexOf(d.cat) === -1 && !d.newCat) cats.push(d.cat);
    var h = mm ? yunHistory(mm) : null;
    var stat = h ? '<p class="yun-mf__stat">' + (h.count ? '지금까지 ' + h.count + '번 먹었어요 · 마지막 ' + yunMd(h.last) : '아직 식단에 넣은 적 없어요') + (h.next ? ' · 다음 ' + yunMd(h.next) : '') + '</p>' : '';
    box.innerHTML = '<form id="yun-menu-form" class="cal-form yun-mf" novalidate><div class="modal__head"><h3 class="modal__title" id="yun-modal-title" tabindex="-1">' + (mm ? '메뉴 고치기' : '메뉴 올리기') + '</h3><button type="button" class="modal__close" data-action="yun-close" aria-label="닫기">×</button></div>' + stat +
      '<label class="cal-f"><span>메뉴 이름</span><span class="su-name"><span class="yun-mf__ic" id="yun-mf-ic" aria-hidden="true">' + yunIcon(d.name) + '</span><input type="text" id="yun-mf-name" name="name" maxlength="' + YUN_NAME_MAX + '" value="' + escapeHtml(d.name) + '" placeholder="예: 김치찌개" autocomplete="off"></span></label>' +
      '<div class="cal-f"><label for="yun-mf-cat">분류</label><select id="yun-mf-cat" name="cat">' + cats.map(function (c) { return '<option value="' + escapeHtml(c) + '"' + (!d.newCat && c === d.cat ? ' selected' : '') + '>' + escapeHtml(c) + '</option>'; }).join('') + '<option value="__new"' + (d.newCat ? ' selected' : '') + '>+ 새 분류 만들기</option></select>' +
      (d.newCat ? '<label class="visually-hidden" for="yun-mf-newcat">새 분류 이름</label><input type="text" id="yun-mf-newcat" name="newcat" maxlength="' + YUN_CAT_MAX + '" value="' + escapeHtml(d.newCatName || '') + '" placeholder="새 분류 이름 (예: 면류)" autocomplete="off">' : '') + '</div>' +
      '<label class="cal-f"><span>메모 <small>메뉴판에 이름 옆 작게</small></span><input type="text" id="yun-mf-note" name="note" maxlength="' + YUN_NOTE_MAX + '" value="' + escapeHtml(d.note) + '" placeholder="예: 돼지고기? 햄?" autocomplete="off"></label>' +
      '<div class="cal-f" role="group" aria-labelledby="yun-mf-ing-l"><span id="yun-mf-ing-l">재료 <small>식단에 넣으면 그대로 채워져요</small></span><ul class="yun-mf__ings">' + d.ing.map(function (x, i) {
        return '<li><label class="visually-hidden" for="yun-mf-in-' + i + '">재료 ' + (i + 1) + '</label><input type="text" id="yun-mf-in-' + i + '" data-ing-n="' + i + '" maxlength="' + YUN_NAME_MAX + '" value="' + escapeHtml(x.n) + '" placeholder="재료" autocomplete="off">' +
          '<label class="visually-hidden" for="yun-mf-iq-' + i + '">양</label><input type="text" id="yun-mf-iq-' + i + '" data-ing-q="' + i + '" maxlength="' + YUN_Q_MAX + '" value="' + escapeHtml(x.q) + '" placeholder="양" autocomplete="off">' +
          '<button type="button" class="yun-mf__x" data-action="yun-mf-ing-del" data-i="' + i + '" aria-label="' + escapeHtml(x.n || '빈 재료') + ' 지우기">×</button></li>';
      }).join('') + '</ul><button type="button" class="btn btn--small" data-action="yun-mf-ing-add">+ 재료</button></div>' +
      '<div class="cal-f yun-mf__plan"><label for="yun-mf-date">식단에 넣기</label><div class="yun-shop-add__row">' + yunSlotSelect('yun-mf-slot', d.slot) + '<input type="date" id="yun-mf-date" name="date" value="' + escapeHtml(d.date) + '"></div><button type="button" class="btn btn--small yun-btn-dark" data-action="yun-mf-plan">이 날 식단에 넣기</button></div>' +
      '<div class="su-acts">' + (mm ? '<button type="button" class="btn btn--danger" data-action="yun-mf-del">삭제</button>' : '') + '<button type="submit" class="btn btn--primary">저장</button></div></form>';
  }
  function yunMenuRead() {
    var d = ui.yunDraft, f = $('#yun-menu-form'); if (!d || !f) return d;
    d.name = f.elements.name.value; d.note = f.elements.note.value; d.date = f.elements.date.value; d.slot = $('#yun-mf-slot').value;
    var c = f.elements.cat.value; d.newCat = c === '__new'; if (!d.newCat) d.cat = c;
    if (f.elements.newcat) d.newCatName = f.elements.newcat.value;
    d.ing = d.ing.map(function (x, i) { var n = f.querySelector('[data-ing-n="' + i + '"]'), q = f.querySelector('[data-ing-q="' + i + '"]'); return { n: n ? n.value : x.n, q: q ? q.value : x.q }; });
    return d;
  }
  function yunMenuRerender(focusSel) { yunMenuRead(); yunMenuRender(); var f = focusSel && $(focusSel); if (f) f.focus(); }
  // 저장한 메뉴를 돌려준다(실패하면 null)
  function yunMenuSave(silent) {
    var d = yunMenuRead(); if (!d) return null;
    var name = String(d.name || '').trim().slice(0, YUN_NAME_MAX);
    if (!name) { showToast('메뉴 이름을 적어 주세요.'); var n = $('#yun-mf-name'); if (n) n.focus(); return null; }
    var cat = d.newCat ? String(d.newCatName || '').trim().slice(0, YUN_CAT_MAX) : d.cat;
    if (!cat) { showToast('새 분류 이름을 적어 주세요.'); var c = $('#yun-mf-newcat'); if (c) c.focus(); return null; }
    var ing = yunIngList(d.ing.map(function (x) { return { n: x.n, q: x.q }; }), false);
    var mm = ui.yunMenuForm !== 'new' ? yunMenu(ui.yunMenuForm) : null;
    if (!mm && state.menus.length >= YUN_MENU_MAX) { showToast('메뉴는 ' + YUN_MENU_MAX + '개까지 올릴 수 있어요.'); return null; }
    if (state.menuCats.indexOf(cat) === -1) state.menuCats = yunCats().concat([cat]);
    if (mm) {
      var oldName = mm.name;
      mm.name = name; mm.cat = cat; mm.note = String(d.note || '').trim().slice(0, YUN_NOTE_MAX); mm.ing = ing;
      if (oldName !== name) state.meals.forEach(function (meal) { if (meal.menu === mm.id) meal.name = name; });
      act('yun', '메뉴 수정: ' + name);
    } else {
      mm = { id: uid(), name: name, cat: cat, note: String(d.note || '').trim().slice(0, YUN_NOTE_MAX), ing: ing };
      state.menus.push(mm); ui.yunMenuForm = mm.id;
      act('yun', '메뉴 추가: ' + name);
    }
    state.menuCats = yunCats().filter(function (c2) { return state.menus.some(function (m2) { return m2.cat === c2; }); });
    if (!silent) { yunClose(); commit(); showToast('‘' + name + '’ 메뉴판에 ' + (d.newCat ? '새 분류 ‘' + cat + '’로 ' : '') + '저장했어요.'); }
    return mm;
  }
  function yunMenuPlan() {
    var d = yunMenuRead(); if (!d) return;
    if (!isIsoDate(d.date)) { showToast('날짜를 골라 주세요.'); var f = $('#yun-mf-date'); if (f) f.focus(); return; }
    var date = d.date, mm = yunMenuSave(true); if (!mm) return;
    yunClose(); ui.yunTab = 'plan';
    ui.yunSlot = d.slot;
    yunSetMeal(date, mm);
  }
  function yunMenuDelete() {
    var mm = ui.yunMenuForm !== 'new' ? yunMenu(ui.yunMenuForm) : null; if (!mm) return;
    var snap = yunSnapshot();
    state.menus.splice(state.menus.indexOf(mm), 1);
    state.meals.forEach(function (meal) { if (meal.menu === mm.id) meal.menu = ''; }); // 지난 식단 이름은 그대로 남긴다
    if (ui.yunPick === mm.id) ui.yunPick = '';
    yunClose(); commit(); act('yun', '메뉴 삭제: ' + mm.name);
    showToast('‘' + mm.name + '’을(를) 메뉴판에서 내렸어요.', function () { yunRestore(snap, '삭제를 취소했어요.'); });
  }
  function yunChooseOpen() {
    var box = $('#yun-modal .modal__box'); if (!box) return;
    var d = yunDay(), cats = yunCats();
    box.innerHTML = '<div class="modal__head"><h3 class="modal__title" id="yun-modal-title" tabindex="-1">' + shortDate(d) + ' ' + YUN_LABELS[yunSlot()] + ' 메뉴 고르기</h3><button type="button" class="modal__close" data-action="yun-close" aria-label="닫기">×</button></div>' +
      '<form class="yun-free" data-yun-free><label class="visually-hidden" for="yun-free-in2">직접 쓰기</label><input type="text" id="yun-free-in2" name="name" maxlength="' + YUN_NAME_MAX + '" placeholder="직접 쓰기 (예: 외식, 배달)" autocomplete="off"><button type="submit" class="btn btn--small">넣기</button></form>' +
      cats.map(function (c) {
        var list = state.menus.filter(function (m) { return m.cat === c; }); if (!list.length) return '';
        return '<h4 class="yun-sec"><span>' + escapeHtml(c) + '</span></h4><ul class="yun-list">' + list.map(function (m) {
          var a = yunAgo(yunHistory(m));
          return '<li><button type="button" class="yun-it" data-action="yun-choose-menu" data-id="' + escapeHtml(m.id) + '"><span class="yun-ic" aria-hidden="true">' + yunIcon(m.name) + '</span><span class="yun-it__nm">' + escapeHtml(m.name) + '</span><span class="yun-ld" aria-hidden="true"></span><span class="yun-ago' + (a.c ? ' is-' + a.c : '') + '">' + a.t + '</span></button></li>';
        }).join('') + '</ul>';
      }).join('') + (state.menus.length ? '' : '<p class="yun-empty">메뉴판이 비어 있어요. 위에 직접 쓰거나 메뉴 리스트에서 메뉴를 올려 주세요.</p>');
    yunModalOpen('choose');
    var t = $('#yun-modal-title'); if (t) t.focus();
  }

  function bindYun() {
    var view = $('#view-yun'); if (!view) return;
    view.addEventListener('click', function (e) {
      var b = e.target.closest('[data-action]'); if (!b || !view.contains(b)) return;
      var a = b.dataset.action;
      switch (a) {
        case 'yun-tab': ui.yunTab = b.dataset.tab; ui.yunIngEdit = null; ui.yunItemEdit = null; saveUiPrefs(); renderYun(); { var tb = view.querySelector('[data-focus-key="yun-tab:' + b.dataset.tab + '"]'); if (tb) tb.focus(); } break;
        case 'yun-pick-again': { var p = yunRandom(ui.yunPick); ui.yunPick = p ? p.id : ''; renderYun(); var pb = view.querySelector('[data-focus-key="yun-pick-again"]'); if (pb) pb.focus(); break; }
        case 'yun-pick-use': { var pm = yunMenu(ui.yunPick); if (pm) { ui.yunSlot = $('#yun-pick-slot').value; yunSetMeal(todayStamp(), pm); } break; }
        case 'yun-menu': yunMenuOpen(b.dataset.id); break;
        case 'yun-menu-new': yunMenuOpen(''); break;
        case 'yun-week': { var w = addDaysIso(yunWeek(), 7 * Number(b.dataset.d)); var t = todayStamp(); ui.yunDay = yunWeekStart(t) === w ? t : w; ui.yunIngEdit = null; renderYun(); var wb = view.querySelector('[data-action="yun-week"][data-d="' + b.dataset.d + '"]'); if (wb) wb.focus(); break; }
        case 'yun-thisweek': ui.yunDay = ''; ui.yunIngEdit = null; renderYun(); break;
        case 'yun-day': ui.yunDay = b.dataset.d; ui.yunIngEdit = null; renderYun(); { var db = view.querySelector('[data-focus-key="yun-d:' + b.dataset.d + '"]'); if (db) db.focus({ preventScroll: true }); } break;
        case 'yun-slot':
          ui.yunSlot = b.dataset.slot; ui.yunIngEdit = null; renderYun();
          view.querySelector('.yun-slots [aria-pressed="true"]').focus({ preventScroll: true });
          break;
        case 'yun-choose': yunChooseOpen(); break;
        case 'yun-rand-day': { var r = yunRandom(''); if (r) yunSetMeal(yunDay(), r); else showToast('메뉴판에 메뉴를 먼저 올려 주세요.'); break; }
        case 'yun-clear-day': yunClearDay(yunDay()); break;
        case 'yun-ing-edit': ui.yunIngEdit = yunDay() + '|' + b.dataset.i; renderYun(); { var ie = $('#yun-ie-n'); if (ie) ie.focus(); } break;
        case 'yun-ing-cancel': { var ci = ui.yunIngEdit; ui.yunIngEdit = null; renderYun(); var cb = ci && view.querySelector('[data-focus-key="yun-ing:' + ci.split('|')[1] + '"]'); if (cb) cb.focus(); break; }
        case 'yun-ing-st': yunIngToggle(parseInt(b.dataset.i, 10)); break;
        case 'yun-ing-del': yunIngDel(parseInt(b.dataset.i, 10)); break;
        case 'yun-q': case 'yun-unit': yunQtyKey(b); break;
        case 'yun-store': ui.yunStore = b.dataset.s; saveUiPrefs(); renderYun(); { var sb = view.querySelector('[data-action="yun-store"][data-s="' + b.dataset.s.replace(/"/g, '') + '"]'); if (sb) sb.focus(); } break;
        case 'yun-shop-by': ui.yunShopBy = b.dataset.by === 'store' ? 'store' : 'menu'; ui.yunItemEdit = null; saveUiPrefs(); renderYun(); break;
        case 'yun-check': yunCheck(b.dataset.k); break;
        case 'yun-item-edit': ui.yunItemEdit = b.dataset.k; renderYun(); { var it = $('#yun-it-n'); if (it) it.focus(); } break;
        case 'yun-item-cancel': ui.yunItemEdit = null; renderYun(); break;
        case 'yun-item-del': yunItemDel(b.dataset.k); break;
        case 'yun-group': ui.yunOpen[b.dataset.g] = !ui.yunOpen[b.dataset.g]; renderYun(); { var gb = view.querySelector('[data-action="yun-group"][data-g="' + b.dataset.g + '"]'); if (gb) gb.focus(); } break;
        case 'yun-shop-clear': yunShopClear(); break;
        case 'yun-stores-edit': ui.yunStoresEdit = !ui.yunStoresEdit; renderYun(); { var si = $('#yun-stores-in'); if (si) si.focus(); } break;
        // 창 안
        case 'yun-close': yunClose(); break;
        case 'yun-mf-ing-add': { var dd = yunMenuRead(); if (dd.ing.length >= YUN_ING_MAX) { showToast('재료는 ' + YUN_ING_MAX + '개까지 적을 수 있어요.'); break; } dd.ing.push({ n: '', q: '' }); yunMenuRender(); var ni = $('#yun-mf-in-' + (dd.ing.length - 1)); if (ni) ni.focus(); break; }
        case 'yun-mf-ing-del': { var d2 = yunMenuRead(); d2.ing.splice(parseInt(b.dataset.i, 10), 1); yunMenuRender(); var ab = view.querySelector('[data-action="yun-mf-ing-add"]'); if (ab) ab.focus(); break; }
        case 'yun-mf-plan': yunMenuPlan(); break;
        case 'yun-mf-del': yunMenuDelete(); break;
        case 'yun-choose-menu': { var cm = yunMenu(b.dataset.id); if (!cm) break; var day = yunDay(); yunClose(); yunSetMeal(day, cm); break; }
      }
    });
    view.addEventListener('submit', function (e) {
      var f = e.target; e.preventDefault();
      if (f.id === 'yun-menu-form') yunMenuSave(false);
      else if (f.hasAttribute('data-yun-free')) { var v = String(f.elements.name.value || '').trim(); if (!v) { showToast('메뉴를 적어 주세요.'); f.elements.name.focus(); return; } var day = yunDay(); if (yunModalState) yunClose(); yunSetMeal(day, null, v); }
      else if (f.hasAttribute('data-yun-ing-add')) yunIngAdd(f);
      else if (f.hasAttribute('data-yun-ing-form')) yunIngSave(f);
      else if (f.hasAttribute('data-yun-item-form')) yunItemSave(f);
      else if (f.id === 'yun-shop-form') yunShopAdd(f);
      else if (f.id === 'yun-stores-form') yunStoresSave(f);
    });
    view.addEventListener('input', function (e) { if (e.target.id === 'yun-mf-name') { var ic = $('#yun-mf-ic'); if (ic) ic.textContent = yunIcon(e.target.value); } });
    view.addEventListener('change', function (e) {
      if (e.target.id === 'yun-move') yunMoveMeal(e.target.value);
      if (e.target.id === 'yun-pick-slot') ui.yunSlot = e.target.value;
      if (e.target.id === 'yun-mf-cat') yunMenuRerender(e.target.value === '__new' ? '#yun-mf-newcat' : '#yun-mf-cat'); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || ui.view !== 'yun') return;
      if (yunModalState) { e.preventDefault(); yunClose(); }
      else if (ui.yunIngEdit || ui.yunItemEdit) { e.preventDefault(); ui.yunIngEdit = null; ui.yunItemEdit = null; renderYun(); }
    });
  }

  /* ---------- 성장 기록 ---------- */
  function formatKg(v) { return (Math.round(v * 100) / 100).toString() + 'kg'; }
  function fmtNum(v) { return (Math.round(v * 10) / 10).toString(); }
  function growthSorted() { return state.growth.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  function latestGrowth(field) { var s = growthSorted(); for (var i = 0; i < s.length; i++) if (typeof s[i][field] === 'number') return s[i]; return null; }
  function prevGrowth(field, before) { var s = growthSorted(); for (var i = 0; i < s.length; i++) if (s[i].date < before.date && typeof s[i][field] === 'number') return s[i]; return null; }
  // 영유아 건강검진 (국민건강보험): 회차·시기. 끝은 대략값이라 '무렵'으로 안내
  var CHECKUPS = [['1차', 0, 14, 0, 35, '생후 14~35일'], ['2차', 4, 0, 6, 0, '생후 4~6개월'], ['3차', 9, 0, 12, 0, '생후 9~12개월'], ['4차', 18, 0, 24, 0, '생후 18~24개월'],
    ['5차', 30, 0, 36, 0, '생후 30~36개월'], ['6차', 42, 0, 48, 0, '생후 42~48개월'], ['7차', 54, 0, 60, 0, '생후 54~60개월'], ['8차', 66, 0, 71, 0, '생후 66~71개월']];
  function checkupAt(c) {
    var b = state.birthDate;
    var start = c[1] ? addMonthsIso(b, c[1]) : isoOf(addDays(dateOf(b), c[2]));
    var end = c[3] ? addMonthsIso(b, c[3]) : isoOf(addDays(dateOf(b), c[4]));
    return { label: c[0], range: c[5], start: start, end: end };
  }
  function nextCheckup() {
    if (!state.birthDate) return null;
    var today = todayStamp();
    for (var i = 0; i < CHECKUPS.length; i++) { var c = checkupAt(CHECKUPS[i]); if (c.end >= today) return c; }
    return null;
  }
  function growthFormHtml(key, g) {
    var isNew = !g, fk = escapeHtml(key);
    var num = function (name, label, unit, v, ph) {
      return '<label class="gr-field"><span>' + label + '</span><span class="gr-field__box"><input type="text" inputmode="decimal" name="' + name + '" data-focus-key="gr-' + name + ':' + fk + '" value="' + (typeof v === 'number' ? fmtNum(v) : '') + '" placeholder="' + ph + '" autocomplete="off"><em>' + unit + '</em></span></label>';
    };
    return '<form class="gr-form card" data-gr-form="' + fk + '">' +
      '<label class="gr-date"><span>잰 날</span><input type="date" name="date" value="' + escapeHtml(isNew ? todayStamp() : g.date) + '" max="' + todayStamp() + '"></label>' +
      '<div class="gr-fields">' + num('weight', '몸무게', 'kg', isNew ? null : g.weight, '5.4') + num('height', '키', 'cm', isNew ? null : g.height, '58') + num('head', '머리둘레', 'cm', isNew ? null : g.head, '39') + '</div>' +
      '<input type="text" name="memo" class="gr-memo" maxlength="100" placeholder="메모 (선택) · 예: 소아과에서 잼" value="' + escapeHtml(isNew ? '' : (g.memo || '')) + '" autocomplete="off">' +
      '<div class="bt-form__actions">' + (isNew ? '' : '<button type="button" class="btn btn--small bt-tool--danger" data-action="gr-del" style="margin-right:auto">삭제</button>') +
      '<button type="button" class="btn btn--small" data-action="gr-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
  }
  function renderGrowth() {
    var view = $('#view-growth'); if (!view || ui.view !== 'growth') return;
    var html = '';
    if (ui.grForm === 'new') html += growthFormHtml('new', null);
    var lw = latestGrowth('weight'), lh = latestGrowth('height'), lc = latestGrowth('head');
    var latest = growthSorted()[0];
    if (latest) {
      html += '<p class="gr-when">' + shortDate(latest.date) + (ageText(latest.date) ? ' · ' + ageText(latest.date) : '') + '</p>';
      var stat = function (label, g, field, unit) {
        if (!g) return '<div class="gr-stat"><small>' + label + '</small><b class="is-empty">—</b></div>';
        var p = prevGrowth(field, g), dv = p ? g[field] - p[field] : null;
        return '<div class="gr-stat"><small>' + label + '</small><b>' + fmtNum(g[field]) + '<small>' + unit + '</small></b>' +
          (dv !== null ? '<em class="' + (dv < 0 ? 'is-down' : '') + '">' + (dv >= 0 ? '+' : '') + (field === 'weight' ? (Math.round(dv * 100) / 100) : fmtNum(dv)) + unit + '</em>' : '<em class="is-first">첫 기록</em>') + '</div>';
      };
      html += '<div class="gr-stats">' + stat('몸무게', lw, 'weight', 'kg') + stat('키', lh, 'height', 'cm') + stat('머리둘레', lc, 'head', 'cm') + '</div>';
    } else if (ui.grForm !== 'new') {
      html += '<div class="card gr-empty"><b>아직 기록이 없어요</b><p class="mut">키·몸무게·머리둘레를 재면 ‘+ 기록’으로 남겨 주세요. 지난번보다 얼마나 컸는지 보여 드려요.</p></div>';
    }
    if (!state.birthDate) html += birthDateCardHtml('gr');
    else {
      var nc = nextCheckup();
      if (nc) {
        var t = todayStamp(), inNow = nc.start <= t;
        html += '<div class="card gr-checkup"><b>🩺 ' + nc.label + ' 영유아검진</b><p class="mut">' + nc.range + ' · ' + (inNow ? '<strong>지금 받을 시기예요</strong> (' + mdText(nc.end) + ' 무렵까지)' : shortDate(nc.start) + '부터 예약') + '</p></div>';
      }
    }
    var list = growthSorted();
    if (list.length) {
      html += '<p class="gr-sec">기록</p><ul class="gr-list card">' + list.map(function (g) {
        if (ui.grForm === g.id) return '<li class="gr-li is-editing">' + growthFormHtml(g.id, g) + '</li>';
        var parts = [];
        if (typeof g.weight === 'number') parts.push(fmtNum(g.weight) + 'kg');
        if (typeof g.height === 'number') parts.push(fmtNum(g.height) + 'cm');
        if (typeof g.head === 'number') parts.push('머리 ' + fmtNum(g.head));
        return '<li class="gr-li"><button type="button" class="gr-row" data-action="gr-edit" data-id="' + escapeHtml(g.id) + '" data-focus-key="gr-row:' + escapeHtml(g.id) + '">' +
          '<span class="gr-row__when"><b>' + mdText(g.date) + '</b>' + (ageText(g.date) ? '<small>' + ageText(g.date) + '</small>' : '') + '</span>' +
          '<span class="gr-row__vals">' + parts.join(' · ') + (g.memo ? '<small>' + escapeHtml(g.memo) + '</small>' : '') + '</span></button></li>';
      }).join('') + '</ul>';
    }
    if (state.birthDate) html += '<p class="gr-foot">태어난 날 ' + shortDate(state.birthDate) + ' · <button type="button" class="linkish" data-action="gr-birth-edit">바꾸기</button> · 검진 시기는 국민건강보험 안내 기준(대략)</p>';
    $('#growth-body').innerHTML = html;
    var addBtn = $('#gr-add-btn'); if (addBtn) addBtn.hidden = ui.grForm === 'new';
  }
  function submitGrowth(form) {
    var key = form.dataset.grForm;
    var date = form.elements.date.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { showToast('잰 날을 골라 주세요.'); return; }
    var parse = function (name, lo, hi, label) {
      var raw = String(form.elements[name].value || '').replace(/,/g, '.').replace(/[^\d.]/g, '');
      if (!raw) return { v: null };
      var v = parseFloat(raw);
      if (!isFinite(v) || v < lo || v > hi) return { err: label + ' 값을 확인해 주세요.' };
      return { v: Math.round(v * 100) / 100 };
    };
    var w = parse('weight', 0.3, 60, '몸무게'), ht = parse('height', 20, 160, '키'), hd = parse('head', 15, 70, '머리둘레');
    var bad = [w, ht, hd].filter(function (x) { return x.err; })[0];
    if (bad) { showToast(bad.err); return; }
    if (w.v === null && ht.v === null && hd.v === null) { showToast('몸무게·키·머리둘레 중 하나는 적어 주세요.'); return; }
    var memo = String(form.elements.memo.value || '').trim().slice(0, 100);
    if (key === 'new') {
      state.growth.push({ id: uid(), date: date, weight: w.v, height: ht.v, head: hd.v, memo: memo });
      act('growth', '성장 기록: ' + date + (w.v !== null ? ' ' + w.v + 'kg' : '') + (ht.v !== null ? ' ' + ht.v + 'cm' : ''));
    } else {
      var g = null; for (var i = 0; i < state.growth.length; i++) if (state.growth[i].id === key) g = state.growth[i];
      if (!g) { ui.grForm = null; render(); return; }
      g.date = date; g.weight = w.v; g.height = ht.v; g.head = hd.v; g.memo = memo;
      act('growth', '성장 기록 수정: ' + date);
    }
    ui.grForm = null; commit(); showToast('성장 기록을 저장했어요.');
  }

  /* ---------- 수유 분석 (육아 일지 · 성장 기록 · 태어난 날을 엮은 참고용 분석) ----------
     - 계산·상태 분류는 모두 이 아래의 규칙 코드(LLM 없음). 기록에 없는 값은 만들지 않는다.
     - 날짜·시간은 앱의 다른 화면과 같이 기기 시간대(한국에서는 KST)로 하루를 나눈다.
     - 기준과 출처는 FA_GUIDE 한곳에서 관리한다. 서로 다른 기관의 수치를 섞어 계산하지 않는다. */
  var FA_GUIDE = {
    version: '2026-12-13',
    refLo: 170, refHi: 180, // 하루 참고 범위 = 몸무게(kg) × 170~180ml — luckybbu 기본 참고식(건강한 만삭아·분유 수유 전제)
    appMax: 1000,       // 서비스 상단 참고치(수유 금지 기준 아님)
    aapMax: 960,        // AAP: 24시간 평균 약 32oz(960ml)를 넘지 않게
    band: 0.2,          // '참고 범위 내' 표시 폭 ±20% (서비스 표시 기준, 의학 기준 아님)
    newbornDays: 7,     // 생후 첫 주: 체중식 대신 AAP 1회량 안내
    solidDays: 183,     // 약 6개월~ 또는 이유식 기록이 있으면 체중식을 그대로 쓰지 않음
    staleWeightDays: 14,// 몸무게를 잰 지 이만큼 지나면 참고량 신뢰도 낮음
    wakeGapH: 5,        // AAP: 생후 첫 몇 주 4~5시간 넘게 자며 수유를 거르면 깨워서 먹이기
    wakeGapDays: 28,
    wetPerDay: 6,       // NHS: 생후 며칠 뒤부터 하루 6번 정도 젖은 기저귀
    wetFromDays: 6,
    nightFrom: 22, nightTo: 6, // 야간 22시~6시 (표시 기준)
    gapMaxH: 12,        // 이보다 긴 간격은 기록이 빠진 것으로 보고 간격 통계에서 뺀다
    sources: [
      { org: '미국소아과학회(AAP) · HealthyChildren.org', title: 'Amount and Schedule of Baby Formula Feedings', date: '2022-05-16 업데이트', url: 'https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/amount-and-schedule-of-formula-feedings.aspx',
        used: '하루 상단 참고치(평균 약 960ml), 월령별 1회량(첫 주 30~60ml · 첫 달 90~120ml · 6개월 180~240ml), 첫 달 3~4시간 간격, 첫 몇 주 4~5시간 넘게 자면 깨워 먹이기, 배부름 신호를 보면 멈추기' },
      { org: '영국 NHS', title: 'Formula milk: common questions', date: '2023-09-08 검토 (다음 검토 예정일 2026-09-08 지남)', url: 'https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/bottle-feeding/formula-milk-questions/',
        used: '생후 며칠 뒤부터 하루 6번 정도 젖은 기저귀, 아기가 원할 때 먹이고 다 먹이려 하지 않기' },
      { org: 'luckybbu 기본값', title: '체중 기반 하루 참고 범위 = 몸무게(kg) × 170~180ml', date: '서비스 기준',
        used: '건강한 만삭아 분유 수유 전제. 참고로 AAP 평균치(파운드당 약 75ml)는 kg당 약 165ml — 계산에 섞지 않음. 몸무게가 약 5.6kg를 넘으면 범위 위쪽이 하루 상단 참고치(1,000ml)보다 커져요' }
    ]
  };
  var FA_LV = { consult: { t: '상담 권장', c: 'consult', r: 4 }, watch: { t: '관찰 필요', c: 'watch', r: 3 }, ok: { t: '참고 범위 내', c: 'ok', r: 2 }, progress: { t: '기록 진행 중', c: 'progress', r: 1 }, limited: { t: '분석 제한', c: 'limited', r: 0 } };
  function faWorse(a, b) { return (FA_LV[a] ? FA_LV[a].r : -1) >= (FA_LV[b] ? FA_LV[b].r : -1) ? a : b; }
  function faMd(iso) { return mdText(iso); }
  function faRangeText(a, b) { return a === b ? faMd(a) : faMd(a) + '~' + faMd(b); }
  function faMl(n) { return formatNumber(Math.round(n)) + 'ml'; }
  function faGapText(ms) { return durText(ms); }
  // 의료진이 따로 정해 준 하루 양(있으면 체중식보다 먼저 쓴다)
  function normalizeFeedPlan(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var ml = typeof raw.ml === 'number' && isFinite(raw.ml) ? Math.round(raw.ml) : 0;
    if (ml < 30 || ml > 3000) return null;
    return { ml: ml, note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 40) : '', at: typeof raw.at === 'number' ? raw.at : 0, by: typeof raw.by === 'string' ? raw.by.slice(0, 12) : '' };
  }
  function faWeightAt(iso) {
    var best = null;
    state.growth.forEach(function (g) { if (typeof g.weight === 'number' && g.weight > 0 && g.date <= iso && (!best || g.date > best.date)) best = g; });
    return best;
  }
  // 하루치 집계. any=그날 기록이 하나라도 있음 · feedN>0이면 수유 기록한 날 · diaperN>0이면 기저귀 기록한 날
  function faEmptyDay(iso) { return { iso: iso, any: 0, feedN: 0, formulaN: 0, mlN: 0, ml: 0, breastN: 0, solidN: 0, pee: 0, poop: 0, diaperN: 0, nightFeed: 0, nightMl: 0 }; }
  function faIndex(now) {
    var days = {}, feeds = [], notes = [], diapers = [];
    state.babyLog.forEach(function (e) {
      if (typeof e.t !== 'number' || e.t > now + 60000) return;
      var k = blKind(e), dk = dayKey(e.t), d = days[dk] || (days[dk] = faEmptyDay(dk));
      d.any++;
      var hr = new Date(e.t).getHours(), night = hr >= FA_GUIDE.nightFrom || hr < FA_GUIDE.nightTo;
      if (k.grp === 'feed') {
        var ml = blMl(e), det = String(e.detail || '');
        d.feedN++;
        if (isFormulaEntry(e)) { d.formulaN++; if (ml) { d.mlN++; d.ml += ml; } }
        if (e.kind === 'breast' || (e.kind === 'feed' && /모유/.test(det))) d.breastN++;
        if (e.kind === 'solid') d.solidN++;
        if (night && e.kind !== 'solid') { d.nightFeed++; d.nightMl += ml; }
        if (e.kind !== 'solid') feeds.push({ t: e.t, ml: ml, kind: e.kind });
      } else if (e.kind === 'pee') { d.pee++; d.diaperN++; diapers.push({ t: e.t, pee: 1, poop: 0 }); }
      else if (e.kind === 'poop') { d.poop++; d.diaperN++; diapers.push({ t: e.t, pee: 0, poop: 1 }); }
      else if (e.kind === 'diaper') {
        var dt = e.detail || '', po = /대변/.test(dt) ? 1 : 0, pe = /소변/.test(dt) || !po ? 1 : 0;
        d.diaperN++; d.poop += po; d.pee += pe; diapers.push({ t: e.t, pee: pe, poop: po });
      }
      if (e.detail && (e.kind === 'memo' || k.grp === 'feed' || k.grp === 'diaper')) notes.push(e);
    });
    feeds.sort(function (a, b) { return a.t - b.t; });
    diapers.sort(function (a, b) { return a.t - b.t; });
    return { days: days, feeds: feeds, notes: notes, diapers: diapers };
  }
  function faFeedGaps(feeds) {
    var gaps = [];
    for (var i = 1; i < feeds.length; i++) {
      var at = feeds[i].t, gap = at - feeds[i - 1].t;
      if (gap > 0 && gap <= FA_GUIDE.gapMaxH * 3600000) gaps.push({ ms: gap, at: at });
    }
    return gaps;
  }
  function faDayOf(ix, iso) { return ix.days[iso] || faEmptyDay(iso); }
  // 끝난 날들(오늘 제외) 중 조건에 맞는 날의 평균
  function faAvg(list, pick, ok) {
    var s = 0, n = 0, from = '', to = '';
    list.forEach(function (d) { if (!ok(d)) return; s += pick(d); n++; if (!to || d.iso > to) to = d.iso; if (!from || d.iso < from) from = d.iso; });
    return { v: n ? s / n : null, n: n, from: from, to: to };
  }
  // 하루 참고량과 그 근거. 과거 날짜는 그날 기준으로 가장 최근 몸무게를 쓴다
  function faRefFor(iso, ctx) {
    if (state.feedPlan && state.feedPlan.ml) return { ml: state.feedPlan.ml, lo: state.feedPlan.ml, hi: state.feedPlan.ml, src: 'plan' };
    var w = faWeightAt(iso);
    if (!w) return null;
    var lo = Math.round(w.weight * FA_GUIDE.refLo), hi = Math.round(w.weight * FA_GUIDE.refHi);
    return { ml: lo, lo: lo, hi: hi, src: 'weight', w: w };
  }
  // 범위와 견준 비율: 범위 안이면 1, 아래면 양/아래쪽, 위면 양/위쪽
  function faRel(ml, r) { return ml < r.lo ? ml / r.lo : ml > r.hi ? ml / r.hi : 1; }
  function faRefText(r) { return r.lo === r.hi ? faMl(r.lo) : formatNumber(r.lo) + '~' + faMl(r.hi); }
  function faRelText(x) { var p = Math.round((x - 1) * 100); return p === 0 ? '참고 범위 안이에요' : '참고 범위보다 ' + Math.abs(p) + '% ' + (p < 0 ? '적어요' : '많아요'); }
  // AAP 월령별 1회량 안내(체중식과 섞지 않고 따로 보여 준다)
  function faPerFeedGuide(ageD) {
    if (ageD === null) return null;
    if (ageD < 7) return '생후 첫 주: 1회 30~60ml를 넘지 않는 정도';
    if (ageD < 31) return '첫 달: 점차 늘어 1회 90~120ml 정도 · 보통 3~4시간 간격';
    if (ageD < 183) return '첫 달 이후 조금씩 늘어 6개월 무렵 1회 180~240ml · 하루 4~5회';
    return '6개월 이후: 이유식과 함께 조절(1회량 수치는 AAP 페이지에 없음)';
  }
  function faAnalyze(now) {
    now = now || Date.now();
    var ix = faIndex(now), today = isoOf(new Date(now));
    var ageD = state.birthDate ? Math.round((dateOf(today) - dateOf(state.birthDate)) / 86400000) : null;
    var A = { now: now, today: today, ageD: ageD, ix: ix, sections: {}, insights: [], needs: [], alerts: [] };
    var past = []; for (var i = 1; i <= 40; i++) past.push(faDayOf(ix, isoOf(addDays(dateOf(today), -i))));
    var td = faDayOf(ix, today);
    A.td = td; A.past = past;
    // 수유 유형: 최근 7일(오늘 포함)의 분유·모유 기록으로 정한다
    var f7 = 0, b7 = 0, s14 = 0;
    [td].concat(past.slice(0, 6)).forEach(function (d) { f7 += d.formulaN; b7 += d.breastN; });
    [td].concat(past.slice(0, 13)).forEach(function (d) { s14 += d.solidN; });
    A.type = f7 && b7 ? 'mixed' : f7 ? 'formula' : b7 ? 'breast' : 'none';
    A.typeText = { mixed: '혼합 수유 (분유 + 모유)', formula: '분유 수유', breast: '직접 모유 수유', none: '최근 7일 수유 기록 없음' }[A.type];
    A.solid = s14 > 0 || (ageD !== null && ageD >= FA_GUIDE.solidDays);
    // 몸무게
    var w = faWeightAt(today);
    A.weight = w; A.weightAge = w ? Math.round((dateOf(today) - dateOf(w.date)) / 86400000) : null;
    A.calc = w ? Math.round(w.weight * FA_GUIDE.refLo) : null;
    A.calcHi = w ? Math.round(w.weight * FA_GUIDE.refHi) : null;
    // 체중식을 쓰지 않는 이유(있으면 '분석 제한')
    var why = [];
    if (state.feedPlan && state.feedPlan.ml) { /* 의료진 지침 우선 */ }
    else {
      if (!w) why.push('몸무게 기록이 없어요');
      if (ageD === null) why.push('태어난 날이 없어 생후 일수를 알 수 없어요');
      else if (ageD < FA_GUIDE.newbornDays) why.push('생후 첫 주는 체중식 대신 1회량 안내를 봐요');
      if (A.solid) why.push(ageD !== null && ageD >= FA_GUIDE.solidDays ? '생후 6개월 무렵부터는 이유식과 함께 봐야 해요' : '이유식 기록이 있어 분유량만으로 보기 어려워요');
      if (A.type === 'breast') why.push('직접 모유 수유량은 ml로 알 수 없어요');
      if (A.type === 'mixed') why.push('혼합 수유라 직접 모유량을 알 수 없어요');
    }
    A.refWhy = why;
    A.ref = why.length ? null : faRefFor(today);
    A.refSrc = A.ref ? A.ref.src : '';
    // ---- A. 오늘 · 24시간 · 평균 ----
    var last24 = { ml: 0, n: 0, mlN: 0 };
    ix.feeds.forEach(function (f) { if (f.t > now - 86400000 && f.t <= now) { last24.n++; if (f.ml) { last24.ml += f.ml; last24.mlN++; } } });
    A.last24 = last24;
    var mlDay = function (d) { return d.formulaN > 0 && d.mlN === d.formulaN; };
    A.avg3 = faAvg(past.slice(0, 3), function (d) { return d.ml; }, mlDay);
    A.avg7 = faAvg(past.slice(0, 7), function (d) { return d.ml; }, mlDay);
    A.avg14 = faAvg(past.slice(0, 14), function (d) { return d.ml; }, mlDay);
    A.base7 = faAvg(past.slice(3, 10), function (d) { return d.ml; }, mlDay);
    A.cnt7 = faAvg(past.slice(0, 7), function (d) { return d.feedN; }, function (d) { return d.feedN > 0; });
    A.mlMissing = past.slice(0, 7).filter(function (d) { return d.formulaN > d.mlN; }).length + (td.formulaN > td.mlN ? 1 : 0);
    var sA = 'limited', msgA = '';
    if (A.ref) {
      // 끝난 날(최근 3일)만으로 판단. 오늘은 '기록 진행 중'
      var rs = [];
      past.slice(0, 3).forEach(function (d) { if (!mlDay(d)) return; var r = faRefFor(d.iso); if (r) rs.push(faRel(d.ml, r)); });
      A.ratio3 = rs.length ? rs.reduce(function (a, b) { return a + b; }, 0) / rs.length : null;
      if (A.ratio3 === null) { sA = td.feedN ? 'progress' : 'limited'; msgA = '끝난 날의 분유량 기록이 아직 없어요'; }
      else if (Math.abs(A.ratio3 - 1) <= FA_GUIDE.band) { sA = 'ok'; msgA = '최근 ' + A.avg3.n + '일 평균이 ' + faRelText(A.ratio3); }
      else { sA = 'watch'; msgA = '최근 ' + A.avg3.n + '일 평균이 ' + faRelText(A.ratio3); }
    } else { msgA = why.join(' · ') || '분석할 기록이 부족해요'; }
    // 상단 참고치: 끝난 날 기준(최근 7일)
    A.overMax = past.slice(0, 7).filter(function (d) { return d.ml > FA_GUIDE.appMax; });
    if (A.overMax.length >= 2) { sA = 'consult'; msgA = '최근 7일 중 ' + A.overMax.length + '일 하루 ' + faMl(FA_GUIDE.appMax) + '를 넘었어요'; }
    else if (A.overMax.length === 1) { sA = faWorse(sA, 'watch'); }
    A.sections.intake = { lv: sA, msg: msgA };
    // 추세: 최근 3일 평균 vs 그 전 7일 평균
    A.trend = null;
    if (A.avg3.n >= 2 && A.base7.n >= 3 && A.base7.v > 0) A.trend = (A.avg3.v - A.base7.v) / A.base7.v;
    // ---- B. 수유 패턴 ----
    var range = ui.faRange === 14 || ui.faRange === 30 ? ui.faRange : 7;
    A.range = range;
    var from = dateOf(isoOf(addDays(dateOf(today), -(range - 1)))).getTime();
    var allGaps = faFeedGaps(ix.feeds);
    var gaps = allGaps.filter(function (g) { return g.at >= from; });
    A.gaps = gaps;
    var avgGap = function (list) { return list.length ? list.reduce(function (s, g) { return s + g.ms; }, 0) / list.length : null; };
    A.gapAvg = avgGap(gaps);
    A.gapMax = gaps.length ? gaps.reduce(function (m, g) { return g.ms > m.ms ? g : m; }) : null;
    A.gapMin = gaps.length ? gaps.reduce(function (m, g) { return g.ms < m.ms ? g : m; }) : null;
    var lastFeedT = ix.feeds.length ? ix.feeds[ix.feeds.length - 1].t : null;
    A.lastFeedT = lastFeedT;
    A.lastDiaperT = ix.diapers.length ? ix.diapers[ix.diapers.length - 1].t : null;
    var g3from = dateOf(isoOf(addDays(dateOf(today), -3))).getTime(), g10from = dateOf(isoOf(addDays(dateOf(today), -10))).getTime(), todayStart = dateOf(today).getTime();
    A.gapRecent = avgGap(allGaps.filter(function (g) { return g.at >= g3from && g.at < todayStart; }));
    A.gapBase = avgGap(allGaps.filter(function (g) { return g.at >= g10from && g.at < g3from; }));
    var hours = []; for (var h = 0; h < 24; h++) hours.push(0);
    var nightN = 0, dayN = 0, feedDays = {};
    ix.feeds.forEach(function (f) { if (f.t < from) return; var hh = new Date(f.t).getHours(); hours[hh]++; if (hh >= FA_GUIDE.nightFrom || hh < FA_GUIDE.nightTo) nightN++; else dayN++; feedDays[dayKey(f.t)] = 1; });
    A.hours = hours; A.nightN = nightN; A.dayN = dayN; A.feedDayN = Object.keys(feedDays).length;
    var sB = ix.feeds.length ? 'info' : 'limited', msgB = '';
    // AAP: 첫 몇 주 4~5시간 넘게 수유를 거르면 깨워서 먹이기 → 최근 24시간에 그런 간격이 있었는지
    A.longGap24 = null;
    // 분유 수유 안내(AAP 분유 페이지)이므로 분유·혼합 수유일 때만 쓴다
    if (ageD !== null && ageD < FA_GUIDE.wakeGapDays && (A.type === 'formula' || A.type === 'mixed')) {
      var lg = allGaps.filter(function (g) { return g.at > now - 86400000 && g.ms > FA_GUIDE.wakeGapH * 3600000; });
      var openGap = lastFeedT && now - lastFeedT > FA_GUIDE.wakeGapH * 3600000 && now - lastFeedT <= FA_GUIDE.gapMaxH * 3600000 ? now - lastFeedT : 0;
      if (lg.length || openGap) { A.longGap24 = openGap || lg[lg.length - 1].ms; sB = 'watch'; msgB = '최근 24시간에 ' + faGapText(A.longGap24) + ' 넘게 수유 기록이 없었어요'; }
    }
    A.sections.pattern = { lv: sB, msg: msgB };
    // ---- C. 배변 ----
    var dDay = function (d) { return d.diaperN > 0; };
    A.pee7 = faAvg(past.slice(0, 7), function (d) { return d.pee; }, dDay);
    A.poop7 = faAvg(past.slice(0, 7), function (d) { return d.poop; }, dDay);
    A.peeBase = faAvg(past.slice(2, 9), function (d) { return d.pee; }, dDay);
    A.poop3 = faAvg(past.slice(0, 3), function (d) { return d.poop; }, dDay);
    A.poopBase = faAvg(past.slice(3, 10), function (d) { return d.poop; }, dDay);
    var lastPee = null, lastPoop = null; ix.diapers.forEach(function (x) { if (x.pee) lastPee = x.t; if (x.poop) lastPoop = x.t; });
    A.lastPee = lastPee; A.lastPoop = lastPoop;
    var recentD = past.slice(0, 2).filter(dDay);
    // 기준(NHS 하루 6번 정도)과 견줄 수 있을 때만 '참고 범위 내', 아니면 판단 없이 보여 주기만
    var canWet = ageD !== null && ageD >= FA_GUIDE.wetFromDays && recentD.length === 2;
    var sC = canWet ? 'ok' : A.pee7.n ? 'info' : (td.diaperN ? 'progress' : 'limited'), msgC = '';
    // NHS: 생후 며칠 뒤부터 하루 6번 정도 젖은 기저귀 — 끝난 두 날 모두 기록된 소변이 그보다 적으면 관찰
    if (ageD !== null && ageD >= FA_GUIDE.wetFromDays && recentD.length === 2 && recentD.every(function (d) { return d.pee < FA_GUIDE.wetPerDay; })) {
      sC = 'watch'; msgC = faRangeText(recentD[1].iso, recentD[0].iso) + ' 기록된 소변이 하루 ' + recentD[1].pee + '회·' + recentD[0].pee + '회예요';
    }
    // 소변 급감: 끝난 두 날 모두 그 전 7일 평균의 절반 이하이고, 그날도 수유는 기록했을 때(기록을 쉬었던 날과 구분)
    if (recentD.length === 2 && A.peeBase.n >= 3 && A.peeBase.v >= 4 && recentD.every(function (d) { return d.pee <= A.peeBase.v / 2 && d.feedN > 0; })) {
      sC = 'consult'; msgC = '최근 이틀 기록된 소변이 평소(하루 ' + blNum(A.peeBase.v) + '회)의 절반 이하예요';
      A.alerts.push({ lv: 'consult', text: '소변 횟수가 평소보다 크게 줄었어요(' + recentD[1].pee + '회 · ' + recentD[0].pee + '회, 평소 ' + blNum(A.peeBase.v) + '회). 기저귀가 덜 젖는다면 소아청소년과에 문의하세요.' });
    }
    A.sections.diaper = { lv: sC, msg: msgC };
    // ---- D. 성장 ----
    var ws = state.growth.filter(function (g) { return typeof g.weight === 'number' && g.weight > 0 && g.date <= today; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    A.weights = ws;
    A.birthW = state.birthDate ? (ws.filter(function (g) { return g.date === state.birthDate; })[0] || null) : null;
    A.prevW = ws.length >= 2 ? ws[ws.length - 2] : null;
    // 최근 7·14·30일 창 안에서 가장 이른 측정 → 마지막 측정. 같은 측정끼리 겹치는 줄은 한 번만
    var seenBase = {};
    A.spans = [7, 14, 30].map(function (n) {
      if (!w) return { n: n };
      var cut = isoOf(addDays(dateOf(today), -n)), base = null;
      ws.forEach(function (g) { if (!base && g.date >= cut && g.date < w.date) base = g; });
      if (!base) return { n: n };
      var days = Math.round((dateOf(w.date) - dateOf(base.date)) / 86400000);
      var dup = seenBase[base.id]; seenBase[base.id] = true;
      return { n: n, base: base, days: days, kg: w.weight - base.weight, dup: dup };
    });
    var sD = ws.length >= 2 ? 'info' : 'limited', msgD = '';
    if (A.prevW && w) {
      var pd = Math.round((dateOf(w.date) - dateOf(A.prevW.date)) / 86400000);
      A.prevDays = pd;
      if (w.weight < A.prevW.weight && pd >= 7 && ageD !== null && ageD > 14) { sD = 'watch'; msgD = '지난 측정(' + faMd(A.prevW.date) + ')보다 ' + (Math.round((A.prevW.weight - w.weight) * 1000)) + 'g 줄었어요'; }
    }
    A.sections.growth = { lv: sD, msg: msgD };
    // ---- 메모 속 위험 신호(기록된 글에서만 찾는다) ----
    var vomitRe = /구토|토했|토함|분수토/, feverRe = /발열|고열|열이\s*(나|있|났)|열\s*나|3[89](\.\d)?\s*(도|℃)|4[0-2](\.\d)?\s*(도|℃)/, refuseRe = /수유\s*거부|안\s*먹으|안\s*먹어|안\s*먹음|먹기\s*싫|거부/, limpRe = /처짐|축\s*처|늘어져|기운\s*없/;
    var recentNotes = ix.notes.filter(function (e) { return e.t > now - 72 * 3600000; });
    var hit = function (re, hrs) { return recentNotes.filter(function (e) { return e.t > now - hrs * 3600000 && re.test(e.detail || ''); }); };
    var vom24 = hit(vomitRe, 24), vom72 = hit(vomitRe, 72), fev = hit(feverRe, 72), ref = hit(refuseRe, 48), limp = hit(limpRe, 48);
    var quote = function (e) { return timeStampOf(new Date(e.t)) + ' ‘' + String(e.detail).slice(0, 30) + '’'; };
    if (fev.length) A.alerts.push({ lv: ageD !== null && ageD < 90 ? 'consult' : 'watch', text: (ageD !== null && ageD < 90 ? '생후 3개월 미만 아기의 발열 기록이 있어요(' + quote(fev[fev.length - 1]) + '). 수유 분석보다 의료기관 문의가 먼저예요.' : '발열 기록이 있어요(' + quote(fev[fev.length - 1]) + '). 아기 상태를 잘 살펴 주세요.') });
    if (vom24.length >= 2) A.alerts.push({ lv: 'consult', text: '24시간 안에 구토 기록이 ' + vom24.length + '번 있어요(' + quote(vom24[vom24.length - 1]) + '). 반복되는 구토는 소아청소년과에 문의하세요.' });
    else if (vom72.length) A.alerts.push({ lv: 'watch', text: '최근 구토 기록이 있어요(' + quote(vom72[vom72.length - 1]) + '). 반복되는지 지켜봐 주세요.' });
    if (ref.length) A.alerts.push({ lv: 'watch', text: '수유를 거부했다는 기록이 있어요(' + quote(ref[ref.length - 1]) + '). 계속되면 소아청소년과에 문의하세요.' });
    if (limp.length) A.alerts.push({ lv: 'consult', text: '아기가 처진다는 기록이 있어요(' + quote(limp[limp.length - 1]) + '). 심하게 처지면 바로 의료기관에 문의하세요.' });
    // ---- 종합 상태 ----
    var lv = 'limited', hasWarn = false;
    ['intake', 'pattern', 'diaper', 'growth'].forEach(function (k) { var s = A.sections[k].lv; if (s === 'consult' || s === 'watch') { lv = hasWarn ? faWorse(lv, s) : s; hasWarn = true; } });
    A.alerts.forEach(function (x) { lv = hasWarn ? faWorse(lv, x.lv) : x.lv; hasWarn = true; });
    if (!hasWarn) {
      // 경고가 없으면: 수유량이 참고 범위면 '참고 범위 내', 수유량을 못 보는 경우(모유 등)는 기저귀 기록이 기준과 맞으면 '참고 범위 내'
      if (A.sections.intake.lv === 'ok') lv = 'ok';
      else if (A.sections.intake.lv === 'limited' && A.sections.diaper.lv === 'ok' && A.ageD !== null && A.ageD >= FA_GUIDE.wetFromDays && A.past.slice(0, 2).filter(function (d) { return d.diaperN > 0; }).length === 2) lv = 'ok';
      else if (td.any && !A.avg3.n && !A.pee7.n) lv = 'progress';
      else if (A.sections.intake.lv === 'progress') lv = 'progress';
      else lv = 'limited';
    }
    A.level = lv;
    faInsights(A);
    return A;
  }
  // 템플릿 인사이트: 모든 문장에 근거(값·기간)를 붙인다
  function faInsights(A) {
    var out = A.insights, today = A.today, td = A.td;
    var add = function (lv, title, text, basis) { out.push({ lv: lv, title: title, text: text, basis: basis || '' }); };
    A.alerts.forEach(function (x) { add(x.lv, x.lv === 'consult' ? '먼저 확인해 주세요' : '지켜볼 기록', x.text, '육아 일지 메모·기록'); });
    // 1. 수유 요약
    if (A.avg3.n) {
      var cnt = faAvg(A.past.slice(0, 3), function (d) { return d.feedN; }, function (d) { return d.formulaN > 0 && d.mlN === d.formulaN; });
      var per = cnt.v ? A.avg3.v / faAvg(A.past.slice(0, 3), function (d) { return d.mlN; }, function (d) { return d.formulaN > 0 && d.mlN === d.formulaN; }).v : null;
      add(['ok', 'watch', 'consult'].indexOf(A.sections.intake.lv) !== -1 ? A.sections.intake.lv : 'info', '최근 수유',
        '분유는 하루 평균 ' + faMl(A.avg3.v) + ', 수유 ' + blNum(cnt.v) + '회' + (per ? ', 1회 평균 ' + faMl(per) : '') + '였어요.' +
        (A.ref && A.ratio3 !== null && A.ratio3 !== undefined ? (A.refSrc === 'plan' ? ' 의료진 지침 ' : ' 참고 범위 ') + faRefText(A.ref) + ' 기준으로 ' + faRelText(A.ratio3) + '.' : ''),
        faRangeText(A.avg3.from, A.avg3.to) + ' · 끝난 ' + A.avg3.n + '일');
    } else if (A.type === 'breast') {
      add('info', '최근 수유', '직접 모유 수유는 ml로 알 수 없어 횟수와 간격, 기저귀로 살펴봐요.' + (A.cnt7.n ? ' 최근 7일 하루 평균 ' + blNum(A.cnt7.v) + '회 수유했어요.' : ''), A.cnt7.n ? faRangeText(A.cnt7.from, A.cnt7.to) : '');
    }
    if (A.type === 'mixed' && A.avg3.n) add('info', '혼합 수유', '분유량만 셀 수 있어요. 직접 모유로 먹은 양은 빠져 있어 전체 섭취량은 판단하지 않아요.', '최근 7일 분유 · 모유 기록');
    // 2. 추세
    if (A.trend !== null) {
      var pct = Math.round(A.trend * 100);
      if (Math.abs(A.trend) >= FA_GUIDE.band) add('watch', '수유량 변화', '최근 평균 ' + faMl(A.avg3.v) + '로, 그 전 평균 ' + faMl(A.base7.v) + '보다 ' + Math.abs(pct) + '% ' + (pct < 0 ? '줄었어요' : '늘었어요') + '. 며칠 더 이어지는지 지켜봐 주세요.', faRangeText(A.avg3.from, A.avg3.to) + ' vs ' + faRangeText(A.base7.from, A.base7.to));
      else add('ok', '수유량 변화', '최근 평균이 그 전과 비슷해요(' + (pct >= 0 ? '+' : '') + pct + '%).', faRangeText(A.avg3.from, A.avg3.to) + ' vs ' + faRangeText(A.base7.from, A.base7.to));
    }
    if (A.overMax.length) add(A.overMax.length >= 2 ? 'consult' : 'watch', '상단 참고량', A.overMax.map(function (d) { return faMd(d.iso) + ' ' + faMl(d.ml); }).join(', ') + '로 하루 ' + faMl(FA_GUIDE.appMax) + '를 넘었어요.' + (A.overMax.length >= 2 ? ' 반복되면 소아청소년과와 수유량을 상의해 보세요.' : ' 기록은 그대로 두고 며칠 지켜봐 주세요.'), '최근 7일 · AAP 하루 평균 약 960ml 이하 권고');
    // 3. 간격
    if (A.gapRecent && A.gapBase) {
      var diffMin = Math.round((A.gapRecent - A.gapBase) / 60000);
      add('info', '수유 간격', '최근 평균 간격 ' + faGapText(A.gapRecent) + ' (그 전 ' + faGapText(A.gapBase) + ', ' + (diffMin >= 0 ? '+' : '−') + faGapText(Math.abs(diffMin) * 60000) + ').', '최근 3일 vs 그 전 7일');
    }
    if (A.longGap24) add('watch', '긴 수유 간격', '최근 24시간에 ' + faGapText(A.longGap24) + ' 동안 수유 기록이 없었어요. 생후 첫 몇 주에는 4~5시간 넘게 자며 수유를 거르면 깨워서 먹이도록 안내해요(AAP).', '최근 24시간');
    // 4. 배변
    if (A.pee7.n) {
      var t = '최근 하루 평균 소변 ' + blNum(A.pee7.v) + '회, 대변 ' + blNum(A.poop7.v) + '회예요.';
      if (A.poop3.n >= 2 && A.poopBase.n >= 3 && A.poopBase.v >= 1 && A.poop3.v <= A.poopBase.v / 2) t += ' 최근 대변이 평소(' + blNum(A.poopBase.v) + '회)보다 적어요. 대변 횟수는 아기마다 차이가 커서 횟수만으로 판단하지 않아요.';
      add(['ok', 'watch', 'consult'].indexOf(A.sections.diaper.lv) !== -1 ? A.sections.diaper.lv : 'info', '대변·소변', t + (A.sections.diaper.msg ? ' ' + A.sections.diaper.msg + '. 기저귀를 갈 때마다 기록했는지도 확인해 주세요(NHS: 하루 6번 정도 젖은 기저귀).' : ''), faRangeText(A.pee7.from, A.pee7.to) + ' · 기저귀 기록한 ' + A.pee7.n + '일');
    }
    // 5. 성장 + 수유
    if (A.weight && A.prevW) {
      var d = A.prevDays, g = Math.round((A.weight.weight - A.prevW.weight) * 1000);
      var span = faAvg(A.past.concat([A.td]).filter(function (x) { return x.iso > A.prevW.date && x.iso <= A.weight.date; }), function (x) { return x.ml; }, function (x) { return x.formulaN > 0 && x.mlN === x.formulaN; });
      add(A.sections.growth.lv === 'watch' ? 'watch' : 'info', '성장과 수유', faMd(A.prevW.date) + ' → ' + faMd(A.weight.date) + ' ' + d + '일 동안 ' + (g >= 0 ? '+' : '−') + formatNumber(Math.abs(g)) + 'g' + (d > 0 ? '(하루 약 ' + Math.round(g / d) + 'g)' : '') + ' 변했어요.' +
        (span.n ? ' 같은 기간 분유는 하루 평균 ' + faMl(span.v) + '였어요.' : '') + (d < 7 ? ' 측정 간격이 짧으면 오차가 커요.' : '') + (A.sections.growth.lv === 'watch' ? ' 같은 조건(같은 저울·옷)에서 다시 재 보고, 계속 줄면 소아청소년과와 상의하세요.' : ''), '성장 기록 ' + faMd(A.prevW.date) + ', ' + faMd(A.weight.date));
    }
    // 6. 더 적으면 좋은 것
    if (!state.birthDate) A.needs.push('태어난 날 (성장 기록에서 입력) — 생후 일수에 맞는 안내를 고르는 데 써요');
    if (!A.weight) A.needs.push('몸무게 (성장 기록) — 하루 참고량을 계산해요');
    else if (A.weightAge > FA_GUIDE.staleWeightDays) A.needs.push('새 몸무게 — 마지막 측정이 ' + A.weightAge + '일 전이라 참고량이 실제보다 적게 나올 수 있어요');
    if (A.mlMissing) A.needs.push('분유 양 — 최근 양을 안 적은 분유 기록이 있는 날이 ' + A.mlMissing + '일 있어 그날은 평균에서 뺐어요');
    if (!A.pee7.n && A.cnt7.n) A.needs.push('소변·대변 — 기저귀 기록이 있어야 배변 패턴을 볼 수 있어요');
    if (A.type === 'breast' || A.type === 'mixed') A.needs.push('직접 모유는 시간·쪽(왼쪽/오른쪽)을 적어 두면 간격 분석에 쓰여요(양 환산은 하지 않아요)');
    // 7. 늘 함께 보는 안내
    add('info', '먹이는 방법', '계산된 참고량을 채우려고 억지로 먹이지 마세요. 먹다가 몸을 비틀거나 산만해지면 다 먹었다는 신호일 수 있어요(AAP). 아기가 원할 때 먹이고, 젖병을 꼭 다 비우게 하지 않아도 돼요(NHS).', '일반 안내');
  }

  /* ---- 수유 분석 화면 ---- */
  function faChip(lv) { if (!FA_LV[lv]) return ''; return '<span class="fa-chip fa-chip--' + FA_LV[lv].c + '">' + FA_LV[lv].t + '</span>'; }
  function faBarsHtml(A) {
    var n = A.range, days = [], max = 0;
    for (var i = n - 1; i >= 0; i--) { var iso = isoOf(addDays(dateOf(A.today), -i)); var d = faDayOf(A.ix, iso), r = faRefFor(iso), ok = r && !A.refWhy.length; days.push({ d: d, ref: ok ? r.lo : 0, refHi: ok ? r.hi : 0 }); max = Math.max(max, d.ml, ok ? r.hi : 0); }
    if (!max) return '<p class="fa-empty">이 기간에는 분유량 기록이 없어요.</p>';
    max = Math.ceil(max / 100) * 100;
    var step = n <= 7 ? 1 : n <= 14 ? 2 : 5;
    return '<div class="fa-bars" role="img" aria-label="날짜별 분유량' + (A.ref ? '과 참고량' : '') + '">' + days.map(function (x, i) {
      var today = x.d.iso === A.today, h = x.d.ml / max * 100, rh = x.ref / max * 100, rhh = Math.max(0.8, (x.refHi - x.ref) / max * 100), miss = x.d.formulaN > x.d.mlN;
      var lab = (i % step === 0 || today) ? (today ? '오늘' : String(dateOf(x.d.iso).getDate())) : '';
      return '<div class="fa-bar' + (today ? ' is-today' : '') + (miss ? ' is-miss' : '') + '" title="' + faMd(x.d.iso) + ' ' + faMl(x.d.ml) + (x.ref ? ' / 참고 ' + faRefText({ lo: x.ref, hi: x.refHi }) : '') + (miss ? ' · 양 안 적은 분유 있음' : '') + '">' +
        '<span class="fa-bar__col"><i style="height:' + h.toFixed(1) + '%"></i>' + (x.ref ? '<b style="bottom:' + rh.toFixed(1) + '%;height:' + rhh.toFixed(1) + '%"></b>' : '') + '</span><small>' + lab + '</small></div>';
    }).join('') + '</div><p class="fa-legend"><span class="fa-key fa-key--ml"></span>분유량' + (A.ref ? ' <span class="fa-key fa-key--ref"></span>그날 참고 범위' : '') + ' <span class="fa-key fa-key--today"></span>오늘(진행 중) · 최대 ' + faMl(max) + '</p>';
  }
  function faCountBarsHtml(A, pick, cls, label) {
    var n = A.range, days = [], max = 0;
    for (var i = n - 1; i >= 0; i--) { var d = faDayOf(A.ix, isoOf(addDays(dateOf(A.today), -i))); days.push(d); max = Math.max(max, pick(d)); }
    if (!max) return '';
    var step = n <= 7 ? 1 : n <= 14 ? 2 : 5;
    return '<div class="fa-bars fa-bars--small ' + cls + '" role="img" aria-label="' + label + '">' + days.map(function (d, i) {
      var today = d.iso === A.today, v = pick(d);
      return '<div class="fa-bar' + (today ? ' is-today' : '') + '" title="' + faMd(d.iso) + ' ' + v + '회"><span class="fa-bar__col"><i style="height:' + (v / max * 100).toFixed(1) + '%"></i>' + (v && n <= 14 ? '<em>' + v + '</em>' : '') + '</span><small>' + ((i % step === 0 || today) ? (today ? '오늘' : dateOf(d.iso).getDate()) : '') + '</small></div>';
    }).join('') + '</div>';
  }
  function faDiaperBarsHtml(A) {
    var n = A.range, days = [], max = 0;
    for (var i = n - 1; i >= 0; i--) { var d = faDayOf(A.ix, isoOf(addDays(dateOf(A.today), -i))); days.push(d); max = Math.max(max, d.pee, d.poop); }
    if (!max) return '<p class="fa-empty">이 기간에는 기저귀 기록이 없어요.</p>';
    var step = n <= 7 ? 1 : n <= 14 ? 2 : 5;
    return '<div class="fa-bars fa-bars--pair" role="img" aria-label="날짜별 소변·대변 횟수">' + days.map(function (d, i) {
      var today = d.iso === A.today;
      return '<div class="fa-bar' + (today ? ' is-today' : '') + (d.diaperN ? '' : ' is-none') + '" title="' + faMd(d.iso) + (d.diaperN ? ' 소변 ' + d.pee + ' · 대변 ' + d.poop : ' 기록 없음') + '"><span class="fa-bar__col"><i class="k-pee" style="height:' + (d.pee / max * 100).toFixed(1) + '%"></i><i class="k-poop" style="height:' + (d.poop / max * 100).toFixed(1) + '%"></i></span><small>' + ((i % step === 0 || today) ? (today ? '오늘' : dateOf(d.iso).getDate()) : '') + '</small></div>';
    }).join('') + '</div><p class="fa-legend"><span class="fa-key fa-key--pee"></span>소변 <span class="fa-key fa-key--poop"></span>대변 · 빈 칸은 기록 없는 날</p>';
  }
  function faHoursHtml(A) {
    var max = Math.max.apply(null, A.hours);
    if (!max) return '';
    return '<div class="fa-hours" role="img" aria-label="시간대별 수유 횟수 (최근 ' + A.range + '일)">' + A.hours.map(function (v, h) {
      var night = h >= FA_GUIDE.nightFrom || h < FA_GUIDE.nightTo;
      return '<span class="fa-hour' + (night ? ' is-night' : '') + '" title="' + h + '시 ' + v + '회"><i style="height:' + (v / max * 100).toFixed(1) + '%"></i></span>';
    }).join('') + '</div><div class="fa-hours__ax"><span>0시</span><span>6</span><span>12</span><span>18</span><span>24</span></div>';
  }
  // 몸무게(선)와 하루 분유량(막대)을 한 그림에
  function faGrowthChartHtml(A) {
    var ws = A.weights;
    if (ws.length < 2) return '';
    var span = Math.max(A.range, Math.round((dateOf(A.today) - dateOf(ws[0].date)) / 86400000) + 1);
    span = Math.min(span, 120);
    var start = addDays(dateOf(A.today), -(span - 1)), W = 320, H = 120, padL = 4, padR = 4, padT = 10, padB = 18;
    var pts = ws.filter(function (g) { return dateOf(g.date) >= start; });
    var before = ws.filter(function (g) { return dateOf(g.date) < start; }); if (before.length) pts.unshift(before[before.length - 1]);
    if (pts.length < 2) return '';
    var x = function (iso) { var d = Math.round((dateOf(iso) - start) / 86400000); return padL + Math.max(0, Math.min(span - 1, d)) / Math.max(1, span - 1) * (W - padL - padR); };
    var wmin = Math.min.apply(null, pts.map(function (g) { return g.weight; })), wmax = Math.max.apply(null, pts.map(function (g) { return g.weight; }));
    if (wmax - wmin < 0.2) { wmax += 0.1; wmin -= 0.1; }
    var y = function (v) { return padT + (1 - (v - wmin) / (wmax - wmin)) * (H - padT - padB); };
    var mlMax = 0, bars = '';
    for (var i = 0; i < span; i++) { var d = faDayOf(A.ix, isoOf(addDays(start, i))); mlMax = Math.max(mlMax, d.ml); }
    if (mlMax) for (var j = 0; j < span; j++) { var dd = faDayOf(A.ix, isoOf(addDays(start, j))); if (!dd.ml) continue; var bh = dd.ml / mlMax * (H - padT - padB) * 0.9, bx = padL + j / Math.max(1, span - 1) * (W - padL - padR); bars += '<rect x="' + (bx - 1.2).toFixed(1) + '" y="' + (H - padB - bh).toFixed(1) + '" width="2.4" height="' + bh.toFixed(1) + '" class="fa-g-ml"/>'; }
    var line = pts.map(function (g, i) { return (i ? 'L' : 'M') + x(g.date).toFixed(1) + ' ' + y(g.weight).toFixed(1); }).join(' ');
    var dots = pts.map(function (g) { return '<circle cx="' + x(g.date).toFixed(1) + '" cy="' + y(g.weight).toFixed(1) + '" r="3" class="fa-g-dot"><title>' + faMd(g.date) + ' ' + formatKg(g.weight) + '</title></circle>'; }).join('');
    var lastP = pts[pts.length - 1], firstP = pts[0];
    return '<svg class="fa-gchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="몸무게 ' + formatKg(firstP.weight) + '에서 ' + formatKg(lastP.weight) + ', 막대는 하루 분유량">' + bars +
      '<path d="' + line + '" class="fa-g-line"/>' + dots +
      '<text x="' + padL + '" y="' + (H - 4) + '" class="fa-g-ax">' + faMd(isoOf(start)) + '</text><text x="' + (W - padR) + '" y="' + (H - 4) + '" class="fa-g-ax" text-anchor="end">오늘</text></svg>' +
      '<p class="fa-legend"><span class="fa-key fa-key--w"></span>몸무게 <span class="fa-key fa-key--ml"></span>하루 분유량' + (mlMax ? '(최대 ' + faMl(mlMax) + ')' : '') + '</p>';
  }
  function faStat(label, value, sub) { return '<div class="fa-stat"><small>' + label + '</small><b>' + value + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; }
  function faSec(title, lv, body, note) {
    return '<section class="card fa-sec"><div class="fa-sec__head"><h3>' + title + '</h3>' + (lv ? faChip(lv) : '') + '</div>' + (note ? '<p class="fa-sec__note">' + note + '</p>' : '') + body + '</section>';
  }
  function renderFeeding() {
    var view = $('#view-feeding'); if (!view || ui.view !== 'feeding') return;
    var A = faAnalyze(Date.now()), td = A.td, html = '';
    // 상단 요약
    var ageTxt = A.ageD === null ? '태어난 날 미입력' : '생후 ' + (A.ageD + 1) + '일';
    var wTxt = A.weight ? formatKg(A.weight.weight) : '—', wSub = A.weight ? faMd(A.weight.date) + ' 측정 · ' + (A.weightAge === 0 ? '오늘' : A.weightAge + '일 전') : '성장 기록에 입력';
    var refTxt = A.ref ? faRefText(A.ref) : '—';
    var lead = A.insights.filter(function (x) { return x.lv !== 'info'; })[0];
    html += '<section class="card fa-hero fa-hero--' + FA_LV[A.level].c + '"><div class="fa-hero__top">' + faChip(A.level) + '<span class="mut">' + ageTxt + ' · ' + A.typeText + '</span></div>' +
      '<p class="fa-hero__line">' + (A.level === 'progress' ? '오늘 기록이 쌓이는 중이에요. 하루가 끝나면 비교해 드려요.' : lead ? escapeHtml(lead.text) : '기록이 더 쌓이면 분석해 드려요.') + '</p>' +
      '<div class="fa-stats">' + faStat('오늘 분유', td.formulaN ? faMl(td.ml) : '—', td.feedN ? '수유 ' + td.feedN + '회 · 진행 중' + (td.formulaN ? '' : ' · 분유 없음') : '아직 기록 없음') + faStat(A.refSrc === 'plan' ? '하루 참고량' : '하루 참고 범위', refTxt, A.refSrc === 'plan' ? '의료진 지침' : A.ref ? '몸무게 × ' + FA_GUIDE.refLo + '~' + FA_GUIDE.refHi : '계산 안 함') + faStat('몸무게', wTxt, wSub) + '</div></section>';
    var range = '<div class="fa-range" role="group" aria-label="기간">' + [7, 14, 30].map(function (n) { return '<button type="button" class="fa-range__btn' + (A.range === n ? ' is-on' : '') + '" data-action="fa-range" data-n="' + n + '" aria-pressed="' + (A.range === n) + '">' + n + '일</button>'; }).join('') + '</div>';
    // 1. 오늘
    var pct = A.ref && td.ml ? Math.round(td.ml / A.ref.lo * 100) : null;
    var body1 = '<div class="fa-stats fa-stats--4">' + faStat('오늘 누적', td.formulaN ? faMl(td.ml) : '—', td.mlN < td.formulaN ? '양 안 적은 분유 ' + (td.formulaN - td.mlN) + '회' : '') + faStat('수유', td.feedN + '회', (td.breastN ? '모유 ' + td.breastN + ' · ' : '') + '분유 ' + td.formulaN) +
      faStat('1회 평균', td.mlN ? faMl(td.ml / td.mlN) : '—', '분유 기준') + faStat('최근 24시간', A.last24.mlN ? faMl(A.last24.ml) : '—', A.last24.n + '회') + '</div>' +
      (A.ref ? '<div class="fa-prog"><div class="fa-prog__bar"><i style="width:' + Math.min(100, pct || 0) + '%"></i></div><p>' + (A.ref.lo === A.ref.hi ? '참고량 ' + faMl(A.ref.lo) + ' 중 ' : '참고 범위 ' + faRefText(A.ref) + ' · 아래쪽 기준 ') + (pct || 0) + '% · <b>기록 진행 중</b> — 하루가 끝나기 전에는 부족하다고 보지 않아요</p></div>' : '') +
      '<p class="fa-line">마지막 수유 ' + (A.lastFeedT ? agoText(A.lastFeedT) + ' (' + timeStampOf(new Date(A.lastFeedT)) + ')' : '기록 없음') + '</p>';
    html += faSec('① 오늘의 수유', td.any ? 'progress' : null, body1);
    // 2. 체중 기반 참고량
    var plan = state.feedPlan, body2 = '';
    if (plan) body2 += '<p class="fa-plan"><b>의료진 지침 ' + faMl(plan.ml) + '</b>를 하루 참고량으로 쓰고 있어요' + (plan.note ? ' · ' + escapeHtml(plan.note) : '') + '. <button type="button" class="link-btn" data-action="fa-plan-clear">지우기</button></p>';
    body2 += '<div class="fa-calc">' + (A.weight ? '<p><b>' + formatKg(A.weight.weight) + ' × ' + FA_GUIDE.refLo + '~' + FA_GUIDE.refHi + 'ml = ' + formatNumber(A.calc) + '~' + faMl(A.calcHi) + '</b> <span class="mut">(몸무게 ' + faMd(A.weight.date) + ' 측정)</span></p>' : '<p class="mut">몸무게를 성장 기록에 넣으면 하루 참고량을 계산해요.</p>') +
      (A.weight && A.weightAge > FA_GUIDE.staleWeightDays ? '<p class="fa-warn-txt">몸무게를 잰 지 ' + A.weightAge + '일 지났어요. 그사이 자랐다면 참고량이 실제보다 적게 나와요.</p>' : '') +
      (A.refWhy.length && !plan ? '<p class="fa-limit">지금은 이 값을 기준으로 쓰지 않아요: ' + A.refWhy.join(' · ') + '.</p>' : '') +
      (A.calcHi && A.calcHi > FA_GUIDE.aapMax ? '<p class="fa-warn-txt">계산 범위가 하루 상단 참고치(AAP 평균 약 960ml · 서비스 ' + faMl(FA_GUIDE.appMax) + ')보다 커요. 계산값을 목표로 삼지 말고 아기 신호에 맞춰 주세요. 계속 더 먹으려 하면 소아청소년과와 상의하세요.</p>' : '') + '</div>' +
      '<ul class="fa-ref">' + (faPerFeedGuide(A.ageD) ? '<li><span>1회량(AAP)</span><b>' + faPerFeedGuide(A.ageD) + '</b></li>' : '') +
      '<li><span>하루 상단</span><b>AAP 평균 약 960ml 이하 · 서비스 상단 ' + faMl(FA_GUIDE.appMax) + '</b></li>' +
      (A.avg7.n ? '<li><span>최근 평균</span><b>3일 ' + (A.avg3.n ? faMl(A.avg3.v) : '—') + ' · 7일 ' + faMl(A.avg7.v) + ' · 14일 ' + (A.avg14.n ? faMl(A.avg14.v) : '—') + '</b></li>' : '') +
      (A.avg7.n && A.weight ? '<li><span>몸무게당</span><b>최근 7일 ' + Math.round(A.avg7.v / A.weight.weight) + 'ml/kg</b></li>' : '') + '</ul>';
    if (ui.faPlanEdit) body2 += '<form class="fa-plan-form" data-fa-plan><label for="fa-plan-ml">병원에서 정해 준 하루 양</label><div class="fa-plan-form__row"><input type="text" id="fa-plan-ml" name="ml" inputmode="numeric" placeholder="예: 720" value="' + (plan ? plan.ml : '') + '" autocomplete="off"><span>ml</span></div>' +
      '<input type="text" name="note" maxlength="40" placeholder="메모 (예: 12/5 소아과)" value="' + escapeHtml(plan ? plan.note : '') + '" autocomplete="off"><div class="bt-form__actions"><button type="button" class="btn btn--small" data-action="fa-plan-cancel">취소</button><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
    else body2 += '<button type="button" class="link-btn fa-plan-btn" data-action="fa-plan-edit">' + (plan ? '의료진 지침 고치기' : '병원에서 하루 양을 따로 정해 줬나요? 입력하면 그 값을 먼저 써요') + '</button>';
    html += faSec('② 체중 기반 참고량', A.sections.intake.lv, body2, A.sections.intake.msg);
    // 3. 추이
    var body3 = range + faBarsHtml(A) +
      '<h4 class="fa-h4">하루 수유 횟수</h4>' + (faCountBarsHtml(A, function (d) { return d.feedN; }, 'fa-bars--cnt', '날짜별 수유 횟수') || '<p class="fa-empty">수유 기록이 없어요.</p>') +
      '<ul class="fa-ref"><li><span>평균 간격</span><b>' + (A.gapAvg ? faGapText(A.gapAvg) : '—') + '</b></li><li><span>가장 길었던</span><b>' + (A.gapMax ? faGapText(A.gapMax.ms) + ' · ' + faMd(dayKey(A.gapMax.at)) + ' ' + timeStampOf(new Date(A.gapMax.at)) + '까지' : '—') + '</b></li><li><span>가장 짧았던</span><b>' + (A.gapMin ? faGapText(A.gapMin.ms) : '—') + '</b></li>' +
      '<li><span>낮 · 밤</span><b>낮 ' + A.dayN + '회 · 밤(22~6시) ' + A.nightN + '회' + (A.feedDayN ? ' · 하루 밤수유 ' + blNum(A.nightN / A.feedDayN) + '회' : '') + '</b></li></ul>' +
      '<h4 class="fa-h4">시간대별 수유 (최근 ' + A.range + '일)</h4>' + (faHoursHtml(A) || '<p class="fa-empty">수유 기록이 없어요.</p>') +
      '<p class="fa-foot">' + FA_GUIDE.gapMaxH + '시간이 넘는 간격은 기록이 빠진 것으로 보고 간격 계산에서 뺐어요.</p>';
    html += faSec('③ 수유량 · 간격 추이', A.sections.pattern.lv === 'watch' ? 'watch' : null, body3, A.sections.pattern.msg);
    // 4. 배변
    var body4 = '<div class="fa-stats fa-stats--4">' + faStat('오늘 소변', td.pee + '회', A.lastPee ? agoText(A.lastPee) : '기록 없음') + faStat('오늘 대변', td.poop + '회', A.lastPoop ? agoText(A.lastPoop) : '기록 없음') +
      faStat('7일 평균 소변', A.pee7.n ? blNum(A.pee7.v) + '회' : '—', A.pee7.n ? A.pee7.n + '일 기준' : '') + faStat('7일 평균 대변', A.poop7.n ? blNum(A.poop7.v) + '회' : '—', '') + '</div>' + faDiaperBarsHtml(A) +
      '<p class="fa-foot">소변·대변은 따로 세요(기저귀 교체 횟수가 아니에요). 대변 횟수는 아기마다 차이가 커서 횟수만으로 판단하지 않아요.</p>';
    html += faSec('④ 대변 · 소변', ['ok', 'watch', 'consult', 'progress'].indexOf(A.sections.diaper.lv) !== -1 ? A.sections.diaper.lv : null, body4, A.sections.diaper.msg);
    // 5. 성장
    var body5 = '';
    if (A.weight) {
      body5 += '<div class="fa-stats fa-stats--4">' + faStat('지금', formatKg(A.weight.weight), faMd(A.weight.date)) + faStat('출생', A.birthW ? formatKg(A.birthW.weight) : '—', A.birthW ? '' : '태어난 날 기록 없음') +
        faStat('지난 측정 대비', A.prevW ? (A.weight.weight - A.prevW.weight >= 0 ? '+' : '−') + formatNumber(Math.abs(Math.round((A.weight.weight - A.prevW.weight) * 1000))) + 'g' : '—', A.prevW ? A.prevDays + '일 · 하루 ' + (A.prevDays ? Math.round((A.weight.weight - A.prevW.weight) * 1000 / A.prevDays) + 'g' : '—') : '') +
        faStat('최근 키', (function () { var h = latestGrowth('height'); return h ? fmtNum(h.height) + 'cm' : '—'; })(), '') + '</div>';
      body5 += '<ul class="fa-ref">' + A.spans.filter(function (s) { return !s.dup; }).map(function (s) { return '<li><span>최근 ' + s.n + '일 안</span><b>' + (s.base ? faMd(s.base.date) + ' → ' + faMd(A.weight.date) + ' (' + s.days + '일) ' + (s.kg >= 0 ? '+' : '−') + formatNumber(Math.abs(Math.round(s.kg * 1000))) + 'g · 하루 ' + Math.round(s.kg * 1000 / s.days) + 'g' : '이 기간에 비교할 측정이 없어요') + '</b></li>'; }).join('') + '</ul>';
      body5 += faGrowthChartHtml(A);
    } else body5 += '<p class="fa-empty">성장 기록에 몸무게를 넣으면 체중 변화와 수유량을 함께 보여 드려요.</p>';
    body5 += '<p class="fa-foot">몸무게는 저울·옷·수유 전후에 따라 며칠 사이 오차가 있어요. 긴 흐름으로 봐 주세요.</p>';
    html += faSec('⑤ 성장 추이', A.sections.growth.lv === 'watch' ? 'watch' : null, body5, A.sections.growth.msg);
    // 6. 인사이트
    var body6 = '<ul class="fa-ins">' + A.insights.map(function (x) {
      return '<li class="fa-ins__li fa-ins--' + (x.lv === 'info' ? 'info' : FA_LV[x.lv].c) + '"><div class="fa-ins__head"><b>' + x.title + '</b>' + (x.lv !== 'info' ? faChip(x.lv) : '') + '</div><p>' + escapeHtml(x.text) + '</p>' + (x.basis ? '<small>근거 · ' + escapeHtml(x.basis) + '</small>' : '') + '</li>';
    }).join('') + '</ul>';
    if (A.needs.length) body6 += '<h4 class="fa-h4">더 적어 주면 좋은 것</h4><ul class="fa-needs">' + A.needs.map(function (t) { return '<li>' + escapeHtml(t) + '</li>'; }).join('') + '</ul>';
    body6 += '<div class="fa-safety"><b>이럴 때는 수유 분석보다 진료가 먼저예요</b><p>수유를 계속 거부할 때 · 기저귀가 평소보다 눈에 띄게 덜 젖을 때 · 구토를 반복할 때 · 심하게 처지거나 잘 깨지 않을 때 · 생후 3개월 미만 아기에게 열이 날 때</p></div>';
    html += faSec('⑥ 맞춤 인사이트', null, body6);
    // 출처
    html += '<details class="card fa-src"><summary>기준과 출처 · 참고용 안내</summary><p>이 화면은 가족이 적은 기록으로 계산한 <b>참고용</b> 정보예요. 진단이나 처방이 아니며, 의료진이 따로 정해 준 수유 지침이 있으면 그것을 따르세요. 상태 표시(참고 범위 내 ±' + Math.round(FA_GUIDE.band * 100) + '% 등)는 서비스 표시 기준이에요.</p><ul>' +
      FA_GUIDE.sources.map(function (s) { return '<li><b>' + escapeHtml(s.org) + '</b> — ' + (s.url ? '<a href="' + s.url + '" target="_blank" rel="noopener">' + escapeHtml(s.title) + '</a>' : escapeHtml(s.title)) + ' <small>(' + escapeHtml(s.date) + ')</small><br><span class="mut">' + escapeHtml(s.used) + '</span></li>'; }).join('') +
      '</ul><p class="mut">기준 버전 ' + FA_GUIDE.version + ' · 하루는 이 기기의 시간대(한국 KST) 0시~24시 · 유축 모유는 아직 따로 기록하지 않아요.</p></details>';
    $('#feeding-body').innerHTML = html;
  }
  // 포털·이도로그 홈 요약에 쓰는 한 줄
  function faBrief() {
    if (!state.babyLog.length && !state.growth.length) return null;
    var A = faAnalyze(Date.now());
    return { A: A, today: A.td.ml, ref: A.ref ? A.ref.lo : 0, pct: A.ref && A.td.ml ? Math.round(A.td.ml / A.ref.lo * 100) : null };
  }
  function faPortalLabelHtml(label, icon) {
    return '<small>' + svgIcon(icon, 16) + ' ' + label + '</small>';
  }
  function faPortalTimeHtml(label, timestamp, icon) {
    var date = timestamp === null ? null : new Date(timestamp);
    return '<span>' + faPortalLabelHtml(label, icon) + '<span class="fa-pcard__time"><b>' + (date ? timeStampOf(date) : '—') + '</b>' +
      (date ? '<em data-portal-elapsed="' + timestamp + '">' + agoText(timestamp) + '</em>' : '') + '</span>' +
      (date && dayKey(timestamp) !== todayStamp() ? '<em>' + md(date) + '</em>' : '') + '</span>';
  }
  function faPortalCardHtml() {
    if (!state.birthDate) return '';
    var b = faBrief();
    if (!b) return '';
    var A = b.A;
    return '<button type="button" class="fa-pcard" data-action="open-feeding" aria-label="수유 분석 열기" aria-describedby="portal-feeding-summary">' +
      '<span class="fa-pcard__head"><b><span aria-hidden="true">👶🏻</span> 이도의 현황</b>' + faChip(A.level) + '</span>' +
      '<span class="fa-pcard__grid" id="portal-feeding-summary">' +
      '<span>' + faPortalLabelHtml('현 수유량', 'bottle') + '<b>' + (A.td.formulaN ? faMl(A.td.ml) : '—') + '</b></span>' +
      faPortalTimeHtml('마지막 수유시간', A.lastFeedT, 'bottleTime') +
      faPortalTimeHtml('마지막 대소변 시간', A.lastDiaperT, 'diaperTime') +
      '</span></button>';
  }
  function saveFeedPlan(form) {
    var raw = String(form.elements.ml.value || '').replace(/[^\d]/g, ''), ml = parseInt(raw, 10);
    if (!raw) { state.feedPlan = null; ui.faPlanEdit = false; commit(); return; }
    if (!(ml >= 30 && ml <= 3000)) { showToast('하루 양을 ml로 적어 주세요 (30~3000).'); return; }
    var before = state.feedPlan;
    state.feedPlan = { ml: ml, note: String(form.elements.note.value || '').trim().slice(0, 40), at: Date.now(), by: myName() };
    ui.faPlanEdit = false; commit(); act('baby', '수유 지침 ' + ml + 'ml');
    showToast('의료진 지침 ' + ml + 'ml를 하루 참고량으로 써요.', function () { state.feedPlan = before; commit(); });
  }

  /* ---------- 육아 일지 ---------- */
  function blKind(e) { return BL_KINDS[e.kind] || BL_KINDS.memo; }
  function lastOf(kind) { var best = null; state.babyLog.forEach(function (e) { if (e.kind === kind && e.t <= Date.now() + 60000 && (!best || e.t > best.t)) best = e; }); return best; }
  function lastFeed() { var best = null; state.babyLog.forEach(function (e) { if (blKind(e).grp === 'feed' && e.t <= Date.now() + 60000 && (!best || e.t > best.t)) best = e; }); return best; }
  // 분유 양(ml): '120', '120ml', '분유 120ml' 모두 읽는다
  function blMl(e) {
    if (e.kind !== 'formula' && e.kind !== 'feed') return 0;
    var d = String(e.detail || '').trim();
    if (e.kind === 'formula' && /^\d{1,4}$/.test(d)) return parseInt(d, 10);
    var m = d.match(/(\d{1,4})\s*(ml|mL|ML|㎖|cc|미리)/);
    return m && (e.kind === 'formula' || /분유/.test(d)) ? parseInt(m[1], 10) : 0;
  }
  function blDetail(e) { var d = String(e.detail || ''); return e.kind === 'formula' && /^\d{1,4}$/.test(d.trim()) ? d.trim() + 'ml' : d; }
  function blChip(k) { return '<span class="bchip bl-chip c-' + k.chip + '">' + svgIcon(k.icon, 14) + k.label + '</span>'; }
  function agoText(t) {
    var m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    if (m < 1) return '방금';
    if (m < 60) return m + '분 전';
    var hh = Math.floor(m / 60), mm = m % 60;
    if (hh < 24) return hh + '시간' + (mm ? ' ' + mm + '분' : '') + ' 전';
    return Math.floor(hh / 24) + '일 전';
  }
  function durText(ms) { var m = Math.max(0, Math.round(ms / 60000)); var hh = Math.floor(m / 60), mm = m % 60; return hh ? hh + '시간' + (mm ? ' ' + mm + '분' : '') : mm + '분'; }
  // 잠/깸 짝 맞추기: 각 '잠' 다음에 오는 첫 '깸'(다음 '잠'보다 앞)을 끝으로 본다
  function sleepPairs() {
    var evs = state.babyLog.filter(function (e) { return e.kind === 'sleep' || e.kind === 'wake'; }).sort(function (a, b) { return a.t - b.t; });
    var endOf = {}, pairedWake = {}, open = null;
    evs.forEach(function (e) {
      if (e.kind === 'sleep') open = e;
      else if (open) { endOf[open.id] = e; pairedWake[e.id] = true; open = null; }
    });
    return { endOf: endOf, pairedWake: pairedWake, sleeping: open };
  }
  function dayKey(t) { return isoOf(new Date(t)); }
  function logDay() { return ui.logDay || todayStamp(); }
  function blEditFormHtml(e) {
    var k = blKind(e), d = new Date(e.t), id = escapeHtml(e.id);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    var canSwitch = BL_SWITCH.indexOf(e.kind) !== -1 || k.old;
    var kindSel = canSwitch ? '<label class="visually-hidden" for="bl-kind-' + id + '">종류</label><select id="bl-kind-' + id + '" name="kind" class="bl-form__kind">' +
      (k.old ? '<option value="' + e.kind + '" selected>' + k.label + ' (예전)</option>' : '') +
      BL_SWITCH.map(function (key) { return '<option value="' + key + '"' + (key === e.kind ? ' selected' : '') + '>' + BL_KINDS[key].label + '</option>'; }).join('') + '</select>' : blChip(k);
    return '<form class="bl-form" data-bl-form="' + id + '" data-kind="' + e.kind + '">' +
      '<div class="bl-form__row">' + kindSel +
      '<label class="visually-hidden" for="bl-date-' + id + '">날짜</label><input type="date" id="bl-date-' + id + '" name="date" value="' + isoOf(d) + '" max="' + todayStamp() + '">' +
      '<label class="visually-hidden" for="bl-time-' + id + '">시각</label><input type="time" id="bl-time-' + id + '" name="time" value="' + p(d.getHours()) + ':' + p(d.getMinutes()) + '"></div>' +
      (k.quick.length ? '<div class="bl-quick">' + k.quick.map(function (q) { return '<button type="button" class="bt-chip" data-action="bl-quick" data-val="' + q + '">' + q + '</button>'; }).join('') + '</div>' : '') +
      (e.kind === 'sleep' || e.kind === 'wake' || k.plain ? '' : '<label class="visually-hidden" for="bl-detail-' + id + '">내용</label><input type="text" id="bl-detail-' + id + '" name="detail" maxlength="100" placeholder="' + escapeHtml(k.ph) + '" value="' + escapeHtml(blDetail(e)) + '" data-focus-key="bl-detail:' + id + '" autocomplete="off" enterkeyhint="done">') +
      '<div class="bt-form__actions"><button type="button" class="btn btn--small bt-tool--danger" data-action="bl-del" style="margin-right:auto">삭제</button><button type="button" class="btn btn--small" data-action="bl-cancel">닫기</button><button type="submit" class="btn btn--primary btn--small">저장</button></div></form>';
  }
  function blRangeDays() { return ui.blRange === 'week' ? 7 : 1; }
  function isFormulaEntry(e) {
    return e.kind === 'formula' || (e.kind === 'feed' && /분유/.test(e.detail || ''));
  }
  // 화면에 보이는 시각과 일치하도록 분 단위로 계산한다. 전날의 마지막 분유도 포함한다.
  function formulaGaps(day, items) {
    var start = dateOf(day).getTime(), previous = null, gaps = new Map();
    state.babyLog.forEach(function (e) {
      if (e.t < start && isFormulaEntry(e) && (previous === null || e.t > previous)) previous = e.t;
    });
    for (var i = items.length - 1; i >= 0; i--) {
      var e = items[i];
      if (!isFormulaEntry(e)) continue;
      if (previous !== null) gaps.set(e, durText((Math.floor(e.t / 60000) - Math.floor(previous / 60000)) * 60000));
      previous = e.t;
    }
    return gaps;
  }
  function renderBabyLog() {
    var view = $('#view-babylog'); if (!view || ui.view !== 'babylog') return;
    var sp = sleepPairs();
    var lf = lastFeed();
    var hero = '<div class="bl-hero"><div><p class="mut">마지막 수유 <button type="button" class="linkish bl-fa-link" data-action="open-feeding">수유 분석 ›</button></p><b>' + (lf ? agoText(lf.t) : '아직 기록이 없어요') + '</b>' +
      (sp.sleeping ? '<p class="bl-sleeping">' + svgIcon('moon', 15) + ' ' + durText(Date.now() - sp.sleeping.t) + '째 자는 중</p>' : '') + '</div>' +
      (lf ? '<span class="bchip bl-chip c-' + blKind(lf).chip + '">' + svgIcon(blKind(lf).icon, 14) + blKind(lf).label + ' ' + timeStampOf(new Date(lf.t)) + (lf.detail ? ' · ' + escapeHtml(blDetail(lf)) : '') + '</span>' : '') + '</div>';
    var tab = ui.blTab === 'pattern' ? 'pattern' : 'log';
    var tabs = '<div class="done-tabs bl-tabs" role="tablist" aria-label="육아 일지 보기">' +
      [['log', '기록', 'pen'], ['pattern', '패턴 그래프', 'chart']].map(function (o) { var on = tab === o[0]; return '<button type="button" role="tab" class="done-tab' + (on ? ' is-active' : '') + '" data-action="bl-tab" data-tab="' + o[0] + '" data-focus-key="bl-tab:' + o[0] + '" aria-selected="' + on + '">' + svgIcon(o[2], 16) + o[1] + '</button>'; }).join('') + '</div>';
    var btn = function (kind, extra, label) { var k = BL_KINDS[kind]; return '<button type="button" class="bl-btn bl-btn--' + k.chip + (extra || '') + '" data-action="bl-log" data-kind="' + kind + '"><i aria-hidden="true">' + svgIcon(k.icon, 26) + '</i>' + (label || k.label) + '</button>'; };
    var day = logDay(), today = todayStamp(), isToday = day === today;
    // 지난 날을 보고 있으면 버튼이 그날로 기록한다. 수면 버튼은 그날 아직 안 깬 수면이 있으면 '깼어요'
    var openSleep = isToday ? sp.sleeping : null;
    if (!isToday) state.babyLog.forEach(function (e) { if (e.kind === 'sleep' && dayKey(e.t) === day && !sp.endOf[e.id] && (!openSleep || e.t > openSleep.t)) openSleep = e; });
    var buttons = '<div class="bl-btns">' + BL_BUTTONS.map(function (kind) { return kind === 'sleep' && openSleep ? btn('wake', ' is-on', '깼어요') : btn(kind); }).join('') + '</div>';
    var past = isToday ? '' : '<div class="bl-past">' + svgIcon('calendar', 16) + '<span><b>' + shortDate(day) + '</b>에 기록해요 · 버튼을 누르면 시각을 바로 정해요</span><button type="button" class="link-btn" data-action="bl-today">오늘로</button></div>';
    var guide = '<button type="button" class="bl-guide-btn" data-action="bl-guide-open"><b>📲 앱 안 열고 기록하기</b><span>아이폰 홈 화면·잠금 화면 위젯 설정</span></button>';
    if (tab === 'pattern') { $('#babylog-body').innerHTML = hero + tabs + blPatternHtml(sp); return; }
    var nav = '<div class="bl-day"><button type="button" class="bl-day__nav" data-action="bl-day" data-d="-1" aria-label="이전 날">‹</button>' +
      '<label class="bl-day__pick"><b>' + svgIcon('calendar', 15) + ' ' + shortDate(day) + (isToday ? ' · 오늘' : '') + (ageText(day) ? ' <small>' + ageText(day) + '</small>' : '') + '</b>' +
      '<input type="date" data-bl-pick value="' + day + '" max="' + today + '" aria-label="기록할 날짜 고르기 (지금 ' + shortDate(day) + ')"></label>' +
      '<button type="button" class="bl-day__nav" data-action="bl-day" data-d="1" aria-label="다음 날"' + (isToday ? ' disabled' : '') + '>›</button></div>';
    var items = state.babyLog.filter(function (e) { return dayKey(e.t) === day && !(e.kind === 'wake' && sp.pairedWake[e.id] && ui.blEdit !== e.id); }).sort(function (a, b) { return b.t - a.t; });
    var selecting = !!ui.blSelect && items.length > 0;
    if (!items.length) ui.blSelect = false;
    var selN = 0; items.forEach(function (e) { if (ui.blSel[e.id]) selN++; });
    var selbar = !items.length ? '' : selecting
      ? '<div class="bl-selbar is-on"><label class="bl-selall"><input type="checkbox" data-bl-sel-all' + (selN === items.length ? ' checked' : '') + '> 전체 선택</label><span class="bl-selbar__n">' + selN + '개 선택</span>' +
        '<button type="button" class="btn btn--small bt-tool--danger" data-action="bl-sel-del"' + (selN ? '' : ' disabled') + '>삭제</button><button type="button" class="btn btn--small" data-action="bl-sel-off" data-focus-key="bl-sel-off">취소</button></div>'
      : '<div class="bl-selbar"><button type="button" class="bl-selbar__on" data-action="bl-sel-on" data-focus-key="bl-sel-on">선택 삭제</button></div>';
    var gaps = formulaGaps(day, items);
    var list = items.length ? '<ul class="bl-list card' + (selecting ? ' is-selecting' : '') + '">' + items.map(function (e) {
      var k = blKind(e);
      var detail = e.detail ? escapeHtml(blDetail(e)) : '';
      if (e.kind === 'sleep') { var end = sp.endOf[e.id]; detail = end ? '~ ' + timeStampOf(new Date(end.t)) + ' · ' + durText(end.t - e.t) : (sp.sleeping && sp.sleeping.id === e.id ? '자는 중' : ''); }
      var inner = '<span class="bl-row__t">' + timeStampOf(new Date(e.t)) + '</span>' + blChip(k) +
        '<span class="bl-row__d">' + (detail || (k.plain || e.kind === 'sleep' || e.kind === 'wake' ? '' : '<span class="mut">눌러서 내용 추가</span>')) + '</span><span class="bl-row__who">' + escapeHtml(e.who || '') +
        (gaps.has(e) ? '<span class="bl-row__gap">' + gaps.get(e) + ' 간격</span>' : '') + '</span>';
      if (selecting) return '<li class="bl-li"><label class="bl-row bl-row--sel' + (ui.blSel[e.id] ? ' is-checked' : '') + '"><input type="checkbox" data-bl-sel="' + escapeHtml(e.id) + '"' + (ui.blSel[e.id] ? ' checked' : '') + ' aria-label="' + escapeHtml(k.label + ' ' + timeStampOf(new Date(e.t))) + ' 선택">' + inner + '</label></li>';
      if (ui.blEdit === e.id) return '<li class="bl-li is-editing">' + blEditFormHtml(e) + '</li>';
      return '<li class="bl-li"><button type="button" class="bl-row" data-action="bl-edit" data-id="' + escapeHtml(e.id) + '" data-focus-key="bl-row:' + escapeHtml(e.id) + '">' + inner + '</button></li>';
    }).join('') + '</ul>' : '<div class="card bl-empty mut">' + (isToday ? '위 버튼을 누르면 지금 시각으로 바로 기록돼요.' : '이날은 기록이 없어요. 위 버튼으로 이날 기록을 넣을 수 있어요.') + '</div>';
    $('#babylog-body').innerHTML = hero + tabs + nav + past + buttons + selbar + list + guide;
  }

  /* ---------- 육아 일지: 패턴 그래프 (일간 · 주간 · 월간) ---------- */
  var BL_DAY_MS = 86400000;
  var BL_METRICS = [['feed', '수유'], ['interval', '수유 간격'], ['ml', '분유량'], ['sleep', '수면'], ['diaper', '기저귀']];
  // 하루치 통계와 그 날 위에 그릴 표시(점·막대)
  function blDayData(iso, sp) {
    var start = dateOf(iso).getTime(), end = start + BL_DAY_MS, now = Date.now();
    var st = { feed: 0, breast: 0, formula: 0, solid: 0, ml: 0, pee: 0, poop: 0, diaper: 0, sleepMs: 0, bath: 0, any: false };
    var marks = [], sleeps = [];
    state.babyLog.forEach(function (e) {
      var k = blKind(e);
      if (e.kind === 'sleep') {
        var en = sp.endOf[e.id], stop = en ? en.t : (sp.sleeping && sp.sleeping.id === e.id ? now : 0);
        if (!stop) { if (e.t >= start && e.t < end) { st.any = true; marks.push({ t: e.t, kind: 'sleep', grp: 'sleep' }); } return; }
        var a = Math.max(e.t, start), b = Math.min(stop, end);
        if (b > a) { st.sleepMs += b - a; st.any = true; sleeps.push({ a: a, b: b, open: !en }); }
        return;
      }
      if (e.t < start || e.t >= end || e.kind === 'wake') return;
      st.any = true;
      if (k.grp === 'feed') { st.feed++; if (st[e.kind] !== undefined) st[e.kind]++; st.ml += blMl(e); }
      else if (e.kind === 'pee') { st.pee++; st.diaper++; }
      else if (e.kind === 'poop') { st.poop++; st.diaper++; }
      else if (e.kind === 'diaper') { st.diaper++; if (/대변/.test(e.detail || '')) st.poop++; if (/소변/.test(e.detail || '') || !/대변/.test(e.detail || '')) st.pee++; }
      else if (e.kind === 'bath') st.bath++;
      marks.push({ t: e.t, kind: e.kind === 'feed' ? 'formula' : e.kind === 'diaper' ? (/대변/.test(e.detail || '') ? 'poop' : 'pee') : e.kind, grp: k.grp });
    });
    return { iso: iso, start: start, st: st, marks: marks, sleeps: sleeps };
  }
  function blPct(t, start) { return Math.max(0, Math.min(100, (t - start) / BL_DAY_MS * 100)); }
  function blMarksHtml(d, lane) {
    var html = '';
    d.sleeps.forEach(function (s) { if (!lane || lane === 'sleep') html += '<span class="blp-sleep' + (s.open ? ' is-open' : '') + '" style="left:' + blPct(s.a, d.start).toFixed(2) + '%;width:' + Math.max(0.6, blPct(s.b, d.start) - blPct(s.a, d.start)).toFixed(2) + '%"></span>'; });
    d.marks.forEach(function (m) {
      if (lane && lane !== m.grp) return;
      var cls = m.grp === 'diaper' ? 'blp-dot' : m.grp === 'sleep' ? 'blp-dot blp-dot--sleep' : 'blp-tick';
      html += '<span class="' + cls + ' k-' + m.kind + '" style="left:' + blPct(m.t, d.start).toFixed(2) + '%" title="' + escapeHtml(BL_KINDS[m.kind] ? BL_KINDS[m.kind].label : '') + ' ' + timeStampOf(new Date(m.t)) + '"></span>';
    });
    return html;
  }
  function blNowLine(d) { var now = Date.now(); return now >= d.start && now < d.start + BL_DAY_MS ? '<span class="blp-now" style="left:' + blPct(now, d.start).toFixed(2) + '%"></span>' : ''; }
  function blHours(ms) { var h = ms / 3600000; return h >= 10 ? Math.round(h) + '시간' : (Math.round(h * 10) / 10) + '시간'; }
  function blNum(n) { return Math.round(n * 10) / 10; }
  // 고를 수 있는 달: 첫 기록이 있는 달 ~ 이번 달 (최근 달이 먼저)
  function blMonths() {
    var now = new Date(), first = now.getTime();
    state.babyLog.forEach(function (e) { if (e.t < first) first = e.t; });
    var f = new Date(first), y = now.getFullYear(), m = now.getMonth(), out = [];
    while (y > f.getFullYear() || (y === f.getFullYear() && m >= f.getMonth())) {
      out.push(y + '-' + (m < 9 ? '0' : '') + (m + 1));
      if (--m < 0) { m = 11; y--; }
      if (out.length > 120) break;
    }
    return out;
  }
  function blPatternHtml(sp) {
    var range = ui.blRange === 'week' || ui.blRange === 'month' ? ui.blRange : 'day', n = blRangeDays();
    var endIso = logDay(), today = todayStamp(), endD = dateOf(endIso), days = [], nav;
    // 주간은 그 날이 들어 있는 주의 월요일 ~ 일요일, 월간은 고른 달의 1일 ~ 말일 (아직 안 온 날은 빈 줄)
    if (range === 'week') { var back = (endD.getDay() + 6) % 7; endD = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate() - back + 6); endIso = isoOf(endD); }
    if (range === 'month') {
      var months = blMonths(), ym = months.indexOf(ui.blMonth) !== -1 ? ui.blMonth : months[0];
      var y = parseInt(ym.slice(0, 4), 10), mo = parseInt(ym.slice(5, 7), 10) - 1;
      n = new Date(y, mo + 1, 0).getDate(); endD = new Date(y, mo, n); endIso = isoOf(endD);
      var mi = months.indexOf(ym);
      nav = '<div class="bl-day"><button type="button" class="bl-day__nav" data-action="bl-month" data-ym="' + (months[mi + 1] || '') + '" aria-label="이전 달"' + (months[mi + 1] ? '' : ' disabled') + '>‹</button>' +
        '<label class="visually-hidden" for="bl-month">달 고르기</label><select id="bl-month" class="blp-month" data-bl-month>' +
        months.map(function (m) { return '<option value="' + m + '"' + (m === ym ? ' selected' : '') + '>' + m.slice(0, 4) + '년 ' + parseInt(m.slice(5, 7), 10) + '월</option>'; }).join('') + '</select>' +
        '<button type="button" class="bl-day__nav" data-action="bl-month" data-ym="' + (months[mi - 1] || '') + '" aria-label="다음 달"' + (mi > 0 ? '' : ' disabled') + '>›</button></div>';
    }
    for (var i = n - 1; i >= 0; i--) { var dd = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate() - i); days.push(blDayData(isoOf(dd), sp)); }
    var intervals = Object.create(null);
    faFeedGaps(faIndex(Date.now()).feeds).forEach(function (gap) {
      // 자정을 넘긴 간격은 두 번째 수유가 기록된 날에 포함한다.
      var date = dayKey(gap.at);
      var day = intervals[date] || (intervals[date] = { sum: 0, count: 0 });
      day.sum += gap.ms;
      day.count++;
    });
    var intervalDays = 0, dailyIntervalSum = 0;
    days.forEach(function (d) {
      var day = intervals[d.iso];
      d.avgFeedGap = day ? day.sum / day.count : 0;
      if (day) { intervalDays++; dailyIntervalSum += d.avgFeedGap; }
    });
    var seg = '<div class="done-tabs blp-range" role="tablist" aria-label="기간">' + [['day', '일간'], ['week', '주간'], ['month', '월간']].map(function (o) { var on = range === o[0]; return '<button type="button" role="tab" class="done-tab' + (on ? ' is-active' : '') + '" data-action="bl-range" data-range="' + o[0] + '" data-focus-key="bl-range:' + o[0] + '" aria-selected="' + on + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (!nav) {
      var title = n === 1 ? shortDate(endIso) + (endIso === today ? ' · 오늘' : '') : shortDate(days[0].iso).replace(/ \(.\)$/, '') + ' ~ ' + shortDate(endIso).replace(/ \(.\)$/, '');
      nav = '<div class="bl-day"><button type="button" class="bl-day__nav" data-action="bl-day" data-d="-' + n + '" aria-label="이전 기간">‹</button><b>' + title + '</b>' +
        '<button type="button" class="bl-day__nav" data-action="bl-day" data-d="' + n + '" aria-label="다음 기간"' + (endIso >= today ? ' disabled' : '') + '>›</button></div>';
    }
    // 합계(일간) 또는 기록한 날 기준 하루 평균(주간·월간)
    var tot = { feed: 0, breast: 0, formula: 0, solid: 0, ml: 0, pee: 0, poop: 0, diaper: 0, sleepMs: 0, bath: 0 }, used = 0;
    days.forEach(function (d) { if (!d.st.any) return; used++; Object.keys(tot).forEach(function (k) { tot[k] += d.st[k]; }); });
    var div = n === 1 ? 1 : Math.max(1, used), avg = function (k) { return blNum(tot[k] / div); };
    var stat = function (cls, icon, label, val, sub) { return '<div class="blp-stat blp-stat--' + cls + '"><i aria-hidden="true">' + svgIcon(icon, 18) + '</i><span>' + label + '</span><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; };
    var feedSub = [['breast', '모유'], ['formula', '분유'], ['solid', '이유식']].filter(function (o) { return tot[o[0]]; }).map(function (o) { return o[1] + ' ' + avg(o[0]); }).join(' · ');
    var stats = '<p class="blp-cap">' + (n === 1 ? '이날 합계' : '하루 평균' + (used ? ' <span class="mut">(기록한 ' + used + '일 기준)</span>' : '')) + '</p><div class="blp-stats">' +
      stat('rose', 'breast', '수유', avg('feed') + '회', feedSub) +
      stat('rose', 'bottle', '일 평균 수유 간격', intervalDays ? durText(dailyIntervalSum / intervalDays) : '—',
        intervalDays ? (n === 1 ? '모유·분유 기준' : '간격을 확인한 ' + intervalDays + '일 기준') : '비교할 수유 기록 없음') +
      stat('peach', 'bottle', '분유량', avg('ml') ? Math.round(tot.ml / div) + 'ml' : '-', '') +
      stat('lav', 'moon', '수면', tot.sleepMs ? blHours(tot.sleepMs / div) : '-', '') +
      stat('yel', 'drop', '기저귀', avg('diaper') + '회', tot.diaper ? '소변 ' + avg('pee') + ' · 대변 ' + avg('poop') : '') +
      (n === 1 ? stat('sky', 'bath', '목욕', tot.bath ? tot.bath + '번' : '-', '') : stat('sky', 'bath', '목욕', tot.bath ? tot.bath + '번' : '-', '기간 합계')) + '</div>';
    var axis = '<div class="blp-axis" aria-hidden="true"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>';
    var legend = '<div class="blp-legend" aria-hidden="true">' + [['breast', '모유'], ['formula', '분유'], ['solid', '이유식'], ['pee', '소변'], ['poop', '대변'], ['sleep', '수면'], ['bath', '목욕']].map(function (o) { return '<span><i class="k-' + o[0] + '"></i>' + o[1] + '</span>'; }).join('') + '</div>';
    var chart;
    if (n === 1) {
      var d0 = days[0];
      chart = '<div class="card blp-card"><p class="blp-cap">하루 패턴</p><div class="blp-lanes">' +
        [['feed', '수유'], ['diaper', '기저귀'], ['sleep', '수면'], ['bath', '목욕']].map(function (l) { return '<div class="blp-lane"><span class="blp-lane__l">' + l[1] + '</span><div class="blp-track blp-track--lane">' + blMarksHtml(d0, l[0]) + blNowLine(d0) + '</div></div>'; }).join('') +
        '<div class="blp-lane"><span class="blp-lane__l"></span>' + axis + '</div></div>' + legend + '</div>';
    } else {
      chart = '<div class="card blp-card"><p class="blp-cap">하루 패턴 <span class="mut">· 한 줄이 하루예요</span></p><div class="blp-rows' + (n > 7 ? ' blp-rows--month' : '') + '">' +
        days.map(function (d) { var dt = dateOf(d.iso); var lab = n > 7 ? (dt.getDate() === 1 || d === days[0] ? (dt.getMonth() + 1) + '/' + dt.getDate() : String(dt.getDate())) : (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + WEEKDAYS[dt.getDay()]; return '<div class="blp-lane"><span class="blp-lane__l' + (dt.getDay() === 0 ? ' is-sun' : '') + '">' + lab + '</span><div class="blp-track">' + blMarksHtml(d) + blNowLine(d) + '</div></div>'; }).join('') +
        '<div class="blp-lane"><span class="blp-lane__l"></span>' + axis + '</div></div>' + legend + '</div>';
      var metric = BL_METRICS.some(function (m) { return m[0] === ui.blMetric; }) ? ui.blMetric : 'feed';
      var valOf = function (d) { return metric === 'interval' ? d.avgFeedGap / 60000 : metric === 'ml' ? d.st.ml : metric === 'sleep' ? d.st.sleepMs / 3600000 : metric === 'diaper' ? d.st.diaper : d.st.feed; };
      var fmt = function (v) { return metric === 'interval' || metric === 'ml' ? Math.round(v) + '' : metric === 'sleep' ? blNum(v) + '' : v + ''; };
      var unit = metric === 'interval' ? '분' : metric === 'ml' ? 'ml' : metric === 'sleep' ? '시간' : '회';
      var max = 0; days.forEach(function (d) { max = Math.max(max, valOf(d)); });
      var bars = days.map(function (d) {
        var v = valOf(d), h = max ? Math.max(v ? 4 : 0, v / max * 100) : 0, dt = dateOf(d.iso);
        var lab = n > 7 ? ((days.length - 1 - days.indexOf(d)) % 5 === 0 ? (dt.getMonth() + 1) + '/' + dt.getDate() : '') : WEEKDAYS[dt.getDay()];
        var valueLabel = metric === 'interval' ? (v ? durText(d.avgFeedGap) : '간격 기록 없음') : fmt(v) + unit;
        return '<div class="blp-bar" title="' + (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + valueLabel + '"><div class="blp-bar__col">' + (n <= 7 && v ? '<em>' + fmt(v) + '</em>' : '') + '<span class="m-' + metric + '" style="height:' + h.toFixed(1) + '%"></span></div><small>' + lab + '</small></div>';
      }).join('');
      chart += '<div class="card blp-card"><div class="blp-card__head"><p class="blp-cap">날짜별 <span class="mut">(' + unit + ')</span></p><div class="blp-metrics">' +
        BL_METRICS.map(function (m) { return '<button type="button" class="bt-chip' + (metric === m[0] ? ' is-active' : '') + '" data-action="bl-metric" data-metric="' + m[0] + '" aria-pressed="' + (metric === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="blp-bars' + (n > 7 ? ' blp-bars--month' : '') + '">' + bars + '</div>' +
        (metric === 'interval' ? '<p class="blp-cap mut">모유·분유 기준 · ' + FA_GUIDE.gapMaxH + '시간을 넘긴 간격 제외</p>' : '') + '</div>';
    }
    var empty = used ? '' : '<div class="card bl-empty mut">' + (n === 1 ? '이날은 기록이 없어요.' : '이 기간에는 기록이 없어요.') + ' ‘기록’ 탭에서 버튼을 누르면 그래프가 채워져요.</div>';
    return seg + nav + (used ? stats + chart : empty);
  }
  function blDeleteSelected() {
    var sp = sleepPairs(), ids = {};
    Object.keys(ui.blSel).forEach(function (id) { if (!ui.blSel[id]) return; ids[id] = true; var w = sp.endOf[id]; if (w) ids[w.id] = true; });
    var gone = state.babyLog.filter(function (x) { return ids[x.id]; });
    if (!gone.length) return;
    var shown = Object.keys(ui.blSel).filter(function (id) { return ui.blSel[id]; }).length;
    state.babyLog = state.babyLog.filter(function (x) { return !ids[x.id]; });
    ui.blSel = {}; ui.blSelect = false; ui.blEdit = null;
    commit(); act('babylog', '기록 ' + shown + '개 삭제');
    showToast('기록 ' + shown + '개를 삭제했어요.', function () { gone.forEach(function (x) { state.babyLog.push(x); }); commit(); showToast('삭제를 취소했어요.'); });
  }
  function blLog(kind) {
    var k = BL_KINDS[kind];
    // 지난 날을 보고 있으면 그날의 지금 시각으로 넣고, 바로 시각을 고칠 수 있게 편집을 연다
    if (ui.logDay && ui.logDay < todayStamp()) {
      var day = ui.logDay, now = new Date(), d = dateOf(day);
      d.setHours(now.getHours(), now.getMinutes(), 0, 0);
      var t = d.getTime();
      if (kind === 'wake') { var sp = sleepPairs(), lastSleep = null; state.babyLog.forEach(function (x) { if (x.kind === 'sleep' && dayKey(x.t) === day && !sp.endOf[x.id] && (!lastSleep || x.t > lastSleep.t)) lastSleep = x; }); if (lastSleep && t <= lastSleep.t) t = lastSleep.t + 60 * 60000; }
      var pe = { id: uid(), kind: kind, t: t, who: myName(), detail: '' };
      state.babyLog.push(pe);
      ui.blEdit = pe.id;
      commit(); act('babylog', k.label + ' ' + shortDate(day) + ' ' + timeStampOf(new Date(pe.t)));
      var tf = document.getElementById('bl-time-' + pe.id); if (tf) tf.focus();
      showToast(shortDate(day) + ' ' + (kind === 'wake' ? '깼어요' : k.label) + ' 기록 · 시각을 맞추고 저장하세요', function () {
        state.babyLog = state.babyLog.filter(function (x) { return x.id !== pe.id; }); if (ui.blEdit === pe.id) ui.blEdit = null; commit(); showToast('기록을 취소했어요.');
      });
      return;
    }
    var e = { id: uid(), kind: kind, t: Date.now(), who: myName(), detail: '' };
    state.babyLog.push(e);
    if (ui.logDay && ui.logDay !== todayStamp()) ui.logDay = '';
    if (kind === 'memo') ui.blEdit = e.id;
    commit(); act('babylog', k.label + ' ' + timeStampOf(new Date(e.t)));
    if (kind === 'memo') { var f = document.querySelector('[data-focus-key="bl-detail:' + e.id + '"]'); if (f) f.focus(); return; }
    var hint = kind === 'formula' ? ' · 양은 목록에서 눌러 추가' : kind === 'breast' || kind === 'solid' ? ' · 내용은 목록에서 눌러 추가' : '';
    showToast((kind === 'wake' ? '깼어요' : k.label) + ' ' + timeStampOf(new Date(e.t)) + ' 기록' + hint, function () {
      state.babyLog = state.babyLog.filter(function (x) { return x.id !== e.id; }); commit(); showToast('기록을 취소했어요.');
    });
  }
  function submitBlForm(form) {
    var id = form.dataset.blForm, e = null;
    for (var i = 0; i < state.babyLog.length; i++) if (state.babyLog[i].id === id) e = state.babyLog[i];
    if (!e) { ui.blEdit = null; render(); return; }
    var tm = form.elements.time.value, dt = form.elements.date ? form.elements.date.value : '';
    var d = /^\d{4}-\d{2}-\d{2}$/.test(dt) ? dateOf(dt) : new Date(e.t);
    if (/^\d{2}:\d{2}$/.test(tm)) d.setHours(parseInt(tm.slice(0, 2), 10), parseInt(tm.slice(3), 10), 0, 0);
    else { var o = new Date(e.t); d.setHours(o.getHours(), o.getMinutes(), 0, 0); }
    if (d.getTime() > Date.now() + 60000) { showToast('아직 오지 않은 시각은 기록할 수 없어요.'); var tf = form.elements.time; if (tf) tf.focus(); return; }
    var moved = dayKey(d.getTime()) !== dayKey(e.t);
    // 수면을 다른 날로 옮기면 짝인 '깸'도 같은 만큼 옮긴다(수면 시간이 그대로 유지되게)
    if (moved && e.kind === 'sleep') { var pw = sleepPairs().endOf[e.id]; if (pw) { var nt = pw.t + (d.getTime() - e.t); if (nt <= Date.now() + 60000) pw.t = nt; } }
    e.t = d.getTime();
    if (form.elements.kind && BL_KINDS[form.elements.kind.value]) e.kind = form.elements.kind.value;
    if (form.elements.detail) e.detail = String(form.elements.detail.value || '').trim().slice(0, 100);
    ui.blEdit = null;
    if (moved) { var nd = dayKey(e.t); ui.logDay = nd === todayStamp() ? '' : nd; } // 다른 날로 옮겼으면 그날을 보여 준다
    commit();
    if (moved) showToast(shortDate(dayKey(e.t)) + ' 기록으로 옮겼어요.');
    var back = document.querySelector('[data-focus-key="bl-row:' + id + '"]'); if (back) back.focus();
  }
  // 단축어 위젯 안내
  function blShortcutUrl() {
    var S = window.ChecklistSync, room = S && S.getState().roomId, cfg = window.FIREBASE_CONFIG;
    if (!room || !cfg || !cfg.databaseURL) return '';
    return cfg.databaseURL.replace(/\/$/, '') + '/rooms/' + room + '/babyLog.json';
  }
  function copyText(text, label) {
    var done = function () { showToast((label || '내용') + '을(를) 복사했어요. 단축어에 붙여 넣으세요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { window.prompt('길게 눌러 복사하세요', text); });
    else window.prompt('길게 눌러 복사하세요', text);
  }
  function blProtectedShortcutGuide(url, kinds) {
    var cfg = window.FIREBASE_CONFIG;
    var loginUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(cfg.apiKey);
    var copy = function (value, title) {
      return '<div class="bl-copy"><code>' + escapeHtml(value) + '</code><button type="button" class="btn btn--small btn--primary" data-action="bl-copy" data-text="' +
        escapeHtml(value) + '" data-label="' + title + '">' + title + ' 복사</button></div>';
    };
    return '<p class="bl-note">기존 단축어의 위젯은 그대로 연결해 두고, 단축어 편집 화면에서 아래 동작을 설정하세요. 가족 로그인 비밀번호 대신 관리자가 이 휴대폰에 발급한 단축어 전용 계정을 사용하세요.</p>' +
      '<ol class="bl-steps"><li>기존 기록 동작 위에 <b>URL 콘텐츠 가져오기</b>를 추가하세요. 방법은 <b>POST</b>, 본문은 <b>JSON</b>입니다.' + copy(loginUrl, '인증 주소') +
      '본문에 <code>email</code>, <code>password</code>를 텍스트로 넣고, <code>returnSecureToken</code>은 불리언 <code>true</code>로 지정하세요.</li>' +
      '<li>인증 결과에서 <b>사전 값 가져오기</b>로 <code>idToken</code>을 꺼내세요. 토큰이 비어 있거나 오류가 있으면 기록 동작을 멈추도록 설정하세요.</li>' +
      '<li>기존 기록 주소 뒤에 <code>?auth=</code>를 붙이고, 바로 뒤에 위에서 꺼낸 <code>idToken</code> 변수를 넣으세요.' + copy(url + '?auth=', '기록 주소') +
      '방법은 <b>POST</b>, 본문은 <b>JSON</b>입니다. <code>kind</code>는 기록 종류, <code>who</code>는 관리자가 등록한 기록자 이름, <code>t</code>는 <code>.sv</code> 값이 <code>timestamp</code>인 사전입니다. 양·메모는 텍스트 <code>detail</code>에 넣을 수 있어요.</li>' +
      '<li>한 번 시험 실행한 뒤 육아일지에서 기록을 확인하세요. 기존 위젯, 동작 버튼, 뒷면 탭은 같은 단축어를 계속 사용할 수 있어요.<div class="bl-copy-row">' +
      kinds.map(function (kind) {
        return '<button type="button" class="bt-chip" data-action="bl-copy" data-text="' + kind[0] + '" data-label="' + kind[1] + ' 값">' + kind[1] + ' <code>' + kind[0] + '</code></button>';
      }).join('') + '</div></li></ol><p class="bl-note">전용 계정 정보가 들어 있는 단축어를 공유하지 마세요. 휴대폰을 잃어버리면 관리자에게 이 계정의 차단을 요청하세요.</p>';
  }
  function openBlGuide() {
    var g = $('#bl-guide'); if (!g) return;
    var url = blShortcutUrl(), me = myName();
    var kinds = [['breast', '모유수유'], ['formula', '분유'], ['solid', '이유식'], ['pee', '소변'], ['poop', '대변'], ['sleep', '수면'], ['wake', '깼어요'], ['bath', '목욕']];
    var body = url ? (
      '<ol class="bl-steps">' +
      '<li><b>단축어 앱</b>을 열고 오른쪽 위 <b>＋</b> → <b>동작 추가</b> → 검색에 ‘URL’ → <b>URL 콘텐츠 가져오기</b>를 고르세요.</li>' +
      '<li>파란 ‘URL’ 자리에 아래 주소를 붙여 넣으세요.<div class="bl-copy"><code>' + escapeHtml(url) + '</code><button type="button" class="btn btn--small btn--primary" data-action="bl-copy" data-text="' + escapeHtml(url) + '" data-label="주소">주소 복사</button></div></li>' +
      '<li>동작의 <b>›</b>를 눌러 펼치고 <b>방법: POST</b>, <b>요청 본문: JSON</b>으로 바꾸세요.</li>' +
      '<li><b>새로운 필드 추가</b>로 3개를 넣으세요. <code>kind</code> 값은 아래 영어 한 단어만 정확히 적어야 해요.<table class="bl-table"><tr><th>종류</th><th>키</th><th>값</th></tr>' +
      '<tr><td>텍스트</td><td><code>kind</code></td><td><code>formula</code></td></tr>' +
      '<tr><td>텍스트</td><td><code>who</code></td><td><code>' + escapeHtml(me) + '</code></td></tr>' +
      '<tr><td>사전</td><td><code>t</code></td><td>안에 텍스트 <code>.sv</code> = <code>timestamp</code></td></tr></table>' +
      '<div class="bl-copy-row"><button type="button" class="bt-chip" data-action="bl-copy" data-text="kind" data-label="kind">kind</button><button type="button" class="bt-chip" data-action="bl-copy" data-text="who" data-label="who">who</button><button type="button" class="bt-chip" data-action="bl-copy" data-text=".sv" data-label=".sv">.sv</button><button type="button" class="bt-chip" data-action="bl-copy" data-text="timestamp" data-label="timestamp">timestamp</button><button type="button" class="bt-chip" data-action="bl-copy" data-text="' + escapeHtml(me) + '" data-label="내 이름">' + escapeHtml(me) + '</button></div></li>' +
      '<li>(선택) 누를 때 양·메모도 적고 싶다면: <b>입력 요청</b> 동작을 추가해 URL 동작 <b>위로</b> 옮기고, 본문에 <b>텍스트</b> <code>detail</code> = <b>제공된 입력</b>(변수)을 하나 더 넣으세요. 분유는 입력 유형을 숫자로 두면 <code>120</code>만 적어도 120ml로 보여요.</li>' +
      '<li>(선택) <b>알림 보기</b> 동작을 추가해 ‘분유 기록했어요’라고 적어 두면 눌렀을 때 확인돼요.</li>' +
      '<li>맨 위 이름을 <b>분유</b>로 바꾸고 완료. 이 단축어를 길게 눌러 <b>복제</b>한 뒤 <code>kind</code> 값만 바꿔 나머지를 만드세요.<div class="bl-copy-row">' +
        kinds.map(function (k) { return '<button type="button" class="bt-chip" data-action="bl-copy" data-text="' + k[0] + '" data-label="' + k[1] + ' 값">' + k[1] + ' <code>' + k[0] + '</code></button>'; }).join('') + '</div><p class="mut" style="margin:6px 0 0;font-size:0.8rem">예전에 만든 <code>feed</code>(수유)·<code>diaper</code>(기저귀) 단축어도 그대로 기록돼요.</p></li>' +
      '<li><b>홈 화면</b> 빈 곳을 길게 누르기 → 왼쪽 위 <b>편집 → 위젯 추가</b> → <b>단축어</b> → 4칸 크기 추가 → 위젯을 길게 눌러 <b>위젯 편집</b>에서 만든 단축어를 고르세요. 잠금 화면 위젯, 동작 버튼(아이폰 15 Pro 이상), 뒷면 탭(설정 › 손쉬운 사용 › 터치 › 뒷면 탭)에도 연결할 수 있어요.</li>' +
      '</ol><p class="bl-note">위젯으로 남긴 기록은 앱을 열면 바로 보이고 가족과 공유돼요. 분유 ml 같은 내용은 나중에 목록에서 눌러 추가해도 돼요.<br>이 주소는 우리 가족 방 주소라 다른 사람에게 보내지 마세요.</p>'
    ) : '<p class="bl-note">가족 공유를 켜야 위젯을 쓸 수 있어요. 이도로그 위쪽의 ‘가족 공유’를 먼저 켜 주세요.</p>';
    if (url && window.ChecklistSync.getState().authRequired) body = blProtectedShortcutGuide(url, kinds);
    hideToast();
    g.querySelector('.bl-guide__body').innerHTML = body;
    g.hidden = false; document.body.classList.add('has-sheet');
    var c = g.querySelector('[data-action="bl-guide-close"]'); if (c) c.focus();
  }
  function closeBlGuide() {
    var g = $('#bl-guide'); if (!g || g.hidden) return;
    g.hidden = true; document.body.classList.remove('has-sheet');
  }

  function renderHighlightsStrip() {
    var strip = $('#highlights-strip'), body = $('#highlights-strip-body');
    if (!strip) return;
    var lines = state.highlights ? state.highlights.split('\n') : [];
    var show = ui.view !== 'home' && spaceOf(ui.view) === 'mamibag' && lines.length > 0;
    strip.hidden = !show;
    if (!show) { body.hidden = true; return; }
    $('#highlights-strip-text').textContent = lines[0];
    $('#highlights-strip-more').textContent = lines.length > 1 ? '외 ' + (lines.length - 1) + '개' : '';
    strip.setAttribute('aria-expanded', ui.stripOpen ? 'true' : 'false');
    strip.classList.toggle('is-open', ui.stripOpen);
    body.hidden = !ui.stripOpen;
    body.innerHTML = '<ul class="highlights-list">' + lines.map(function (l) { return '<li>' + escapeHtml(l) + '</li>'; }).join('') + '</ul>';
  }

  /* ---------- 꼭 기억하기 (상단 고정) ---------- */
  function renderHighlights() {
    var box = $('#highlights-body');
    var lines = state.highlights ? state.highlights.split('\n') : [];
    var editBtn = $('#highlights-edit-btn');
    var collapsed = ui.highlightsCollapsed && !ui.highlightEdit;
    var toggle = $('#highlights-toggle');
    toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    $('#highlights-count').textContent = lines.length ? lines.length + '개' : '';
    $('#highlights-toggle-label').textContent = collapsed ? '펼치기' : '접기';
    box.hidden = collapsed;
    $('#highlights').classList.toggle('is-collapsed', collapsed);
    if (ui.highlightEdit) {
      editBtn.hidden = true;
      box.innerHTML = '<form class="highlights-form" id="highlights-form">' +
        '<label for="highlights-input" class="visually-hidden">꼭 기억할 내용 (한 줄에 하나)</label>' +
        '<textarea id="highlights-input" rows="5" maxlength="' + HIGHLIGHT_MAX + '" data-focus-key="highlights-input" placeholder="한 줄에 하나씩 적으세요.\n예: 마스크 꼭 착용\n예: 다음 진료 태동검사">' + escapeHtml(state.highlights) + '</textarea>' +
        '<div class="note-form__actions"><button type="submit" class="btn btn--primary btn--small">저장</button>' +
        '<button type="button" class="btn btn--small" data-action="cancel-highlights">취소</button></div></form>';
      return;
    }
    editBtn.hidden = false;
    editBtn.textContent = lines.length ? '수정' : '추가';
    if (!lines.length) {
      box.innerHTML = '<p class="highlights-empty">진료 메모 중 꼭 기억할 내용을 여기에 적어 두면 항상 맨 위에 보입니다.</p>';
      return;
    }
    box.innerHTML = '<ul class="highlights-list">' + lines.map(function (l) {
      return '<li>' + escapeHtml(l) + '</li>';
    }).join('') + '</ul>';
  }

  function saveHighlights(text) {
    state.highlights = cleanHighlights(text);
    ui.highlightEdit = false;
    commit();
    act('highlight', '꼭 기억하기 ' + (state.highlights ? '수정' : '비움'));
    showToast(state.highlights ? '꼭 기억하기를 저장했습니다.' : '꼭 기억하기를 비웠습니다.');
    $('#highlights-edit-btn').focus();
  }

  /* ---------- toast / undo ---------- */
  function showToast(text, undoFn) {
    var toast = $('#toast');
    var undoBtn = $('#toast-undo');
    clearTimeout(ui.undoTimer);
    ui.pendingUndo = undoFn || null;
    $('#toast-text').textContent = text;
    undoBtn.hidden = !undoFn;
    toast.hidden = false;
    ui.undoTimer = setTimeout(hideToast, undoFn ? UNDO_MS : 3500);
  }

  function hideToast() {
    clearTimeout(ui.undoTimer);
    $('#toast').hidden = true;
    ui.pendingUndo = null;
  }

  /* ---------- actions ---------- */
  function commit() {
    saveState();
    render();
  }

  function addCategory(name) {
    var n = String(name || '').trim();
    if (!n) { showToast('분류 이름을 입력하세요.'); return false; }
    var newId = uid();
    state.categories.push({ id: newId, name: n.slice(0, 40), icon: '', doneTabs: false, subs: [], group: defaultGroupFor(n) });
    ui.activeCategory = newId;
    saveUiPrefs();
    commit();
    act('category', '분류 ‘' + n.slice(0, 40) + '’ 추가');
    return true;
  }

  function renameCategory(id, name, inputEl) {
    var cat = findCategory(id);
    if (!cat) return;
    var n = String(name || '').trim();
    if (!n) {
      inputEl.value = cat.name;
      showToast('분류 이름은 비워둘 수 없습니다. 이전 이름을 유지합니다.');
      return;
    }
    if (n === cat.name) return;
    var oldName = cat.name;
    cat.name = n.slice(0, 40);
    saveState();
    act('category', '분류 ‘' + oldName + '’ → ‘' + cat.name + '’ 이름 변경');
    // Targeted DOM update so focus and tab order are preserved.
    var card = inputEl.closest('[data-category-id]');
    if (card) {
      var h2 = $('h2', card);
      if (h2) h2.textContent = cat.name;
      var del = $('[data-action="delete-category"]', card);
      if (del) del.setAttribute('aria-label', '분류 ' + cat.name + ' 삭제');
      var bar = $('.progress-bar', card);
      if (bar) bar.setAttribute('aria-label', cat.name + ' 진행률');
    }
    var opts = document.querySelectorAll('select[data-action="move-item"] option[value="' + id + '"]');
    Array.prototype.forEach.call(opts, function (opt) {
      opt.textContent = cat.name + (opt.selected ? ' (현재)' : '');
    });
    showToast('분류 이름을 ‘' + cat.name + '’(으)로 변경했습니다.');
  }

  function setCategoryIcon(id, value) {
    var cat = findCategory(id);
    if (!cat) return;
    var icon = cleanIcon(value);
    if (icon === (cat.icon || '')) return;
    cat.icon = icon;
    saveState();
    // Keep the input and preset buttons in sync without a full re-render (focus stays put).
    var card = document.querySelector('.category[data-category-id="' + id + '"]');
    if (!card) return;
    var input = $('[data-action="set-icon"]', card);
    if (input && input.value !== icon) input.value = icon;
    Array.prototype.forEach.call(card.querySelectorAll('[data-action="pick-icon"]'), function (b) {
      var active = (b.dataset.icon || '') === icon;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function deleteCategory(id) {
    var cat = findCategory(id);
    if (!cat) return;
    var catItems = itemsOf(id);
    var msg = catItems.length > 0
      ? '‘' + cat.name + '’ 분류를 삭제하면 안에 있는 준비물 ' + catItems.length + '개도 함께 삭제됩니다. 삭제할까요?'
      : '‘' + cat.name + '’ 분류를 삭제할까요?';
    if (!window.confirm(msg)) return;
    var index = state.categories.indexOf(cat);
    state.categories.splice(index, 1);
    state.items = state.items.filter(function (it) { return it.categoryId !== id; });
    commit();
    act('category', '분류 ‘' + cat.name + '’ 삭제' + (catItems.length ? ' (준비물 ' + catItems.length + '개 포함)' : ''));
    showToast('‘' + cat.name + '’ 분류를 삭제했습니다.' + (catItems.length ? ' (준비물 ' + catItems.length + '개 포함)' : ''), function () {
      state.categories.splice(Math.min(index, state.categories.length), 0, cat);
      state.items = state.items.concat(catItems);
      commit();
      showToast('삭제를 취소했습니다.');
    });
  }

  // "수유 패드 2팩", "물티슈 x3", "젖병 3" → { name, qty, unit }
  function parseItemLine(line) {
    var t = String(line || '').replace(/^[\s\-•·*\d]*[.)]?\s*(?=\S)/, '').trim();
    t = t.replace(/^[-•·*]\s*/, '').trim();
    if (!t) return null;
    var tp = parseTagPrefix(t); t = tp.rest; if (!t) return null;
    // 끝에 붙은 금액: "5,000", "5000원", "5천원", "1.5만원"
    var m = t.match(/^(.+?)[\s:]+((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(?:만|천)?\s*원?)$/);
    if (m && m[1].trim()) {
      var pp = parsePrice(m[2]);
      if (pp.ok) return { name: m[1].trim().slice(0, 60), price: pp.value, tags: tp.tags };
    }
    return { name: t.slice(0, 60), price: null, tags: tp.tags };
  }
  function chosenAddSub(card) {
    var c = findCategory(card.dataset.categoryId); if (!c) return '';
    var sel = card.querySelector('select[data-role="add-sub"]');
    var v = sel ? sel.value : '';
    return v && v !== '__new' && findSub(c, v) ? v : '';
  }
  function subNameOf(categoryId, subId) { var c = findCategory(categoryId), sb = c && subId && findSub(c, subId); return sb ? sb.name : ''; }
  function addItem(categoryId, text, subId) {
    var p = parseItemLine(text);
    if (!p) { showToast('준비물 이름을 입력하세요.'); return false; }
    if (!findCategory(categoryId)) return false;
    state.items.push({ id: uid(), categoryId: categoryId, name: p.name, price: p.price, tags: p.tags || [], sub: subId || '', memo: '', done: false, excluded: false });
    commit();
    act('add', '‘' + p.name + '’ 추가' + (p.tags && p.tags.length ? ' (' + p.tags.join('+') + ')' : ''));
    showToast('‘' + p.name + '’ 추가' + (subNameOf(categoryId, subId) ? ' · ' + subNameOf(categoryId, subId) : '') + (p.tags && p.tags.length ? ' · ' + p.tags.join('+') : '') + (p.price !== null ? ' · ' + formatWon(p.price) : ''));
    return true;
  }
  function addItems(categoryId, text, subId) {
    if (!findCategory(categoryId)) return 0;
    var added = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var p = parseItemLine(line); if (!p) return;
      state.items.push({ id: uid(), categoryId: categoryId, name: p.name, price: p.price, tags: p.tags || [], sub: subId || '', memo: '', done: false, excluded: false });
      added.push(p.name);
    });
    if (!added.length) { showToast('추가할 준비물이 없습니다. 한 줄에 하나씩 적어 주세요.'); return 0; }
    commit();
    act('add', '준비물 ' + added.length + '개 추가 (' + added.slice(0, 3).join(', ') + (added.length > 3 ? ' 외' : '') + ')');
    return added.length;
  }
  // 한 분류의 준비물만 비우기(분류는 남김). 되돌리기 가능.
  function clearCategoryItems(id) {
    var cat = findCategory(id); if (!cat) return false;
    var removed = itemsOf(id);
    if (!removed.length) { showToast('‘' + cat.name + '’에는 삭제할 준비물이 없습니다.'); return false; }
    if (!window.confirm('‘' + cat.name + '’의 준비물 ' + removed.length + '개를 모두 삭제할까요? 분류는 남습니다.' + (window.ChecklistSync && window.ChecklistSync.getState().roomId ? '\n가족 공유 중이라 다른 기기에서도 함께 삭제됩니다.' : ''))) return false;
    state.items = state.items.filter(function (it) { return it.categoryId !== id; });
    ui.itemEdit = null; ui.qtyEdit = null;
    commit();
    act('delete', '‘' + cat.name + '’ 준비물 ' + removed.length + '개 삭제');
    showToast('‘' + cat.name + '’ 준비물 ' + removed.length + '개를 삭제했습니다.', function () {
      state.items = state.items.concat(removed); commit(); showToast('삭제를 취소했습니다.');
    });
    return true;
  }
  // 준비물 전체 비우기(분류·일지·택일·이름은 유지). 되돌리기 가능.
  function clearAllItems(auto) {
    var removed = state.items.slice();
    if (!removed.length) { if (!auto) showToast('비울 준비물이 없습니다.'); return false; }
    if (!auto) {
      var shared = !!(window.ChecklistSync && window.ChecklistSync.getState().roomId);
      var msg = '준비물 ' + removed.length + '개를 모두 삭제합니다. 분류·일지·택일·이름·메모는 그대로 둡니다.';
      if (shared) msg += '\n가족 공유 중이라 연결된 다른 기기에서도 함께 삭제됩니다.';
      msg += '\n계속하기 전에 JSON 백업 파일이 자동으로 저장됩니다. 삭제할까요?';
      if (!window.confirm(msg)) return false;
      try { exportJson(); } catch (e) { /* backup best-effort */ }
    }
    state.items = [];
    ui.itemEdit = null; ui.qtyEdit = null;
    commit();
    act('delete', (auto ? '기본 예시 준비물 ' : '준비물 ') + removed.length + '개 비움');
    showToast((auto ? '기본 예시 준비물 ' : '준비물 ') + removed.length + '개를 비웠습니다. 이제 직접 추가하세요.', function () {
      state.items = removed.concat(state.items); commit(); showToast('준비물을 되돌렸습니다.');
    });
    return true;
  }
  // 예전 버전이 채워 둔 예시 준비물을 한 번도 손대지 않았으면(체크·수량·메모·제외 없음) 자동으로 비운다.
  function isPristineTemplate(items) {
    if (items.length < 20) return false;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!TEMPLATE_NAMES[it.name] || it.done || it.excluded || it.price !== null || it.memo) return false;
    }
    return true;
  }
  // 예전 방식("윤서 슬리퍼", "윤서, 기준 마스크")으로 적힌 준비물을 한 번 태그로 분류하고,
  // '축복이 맞이 물품' 분류에 완료/미완료 탭을 켠다. 되돌리기 가능.
  function migrateTagsOnce() {
    if (ui.tagsMigrated) return;
    ui.tagsMigrated = true; saveUiPrefs();
    var changed = [];
    state.items.forEach(function (it) {
      if (it.tags && it.tags.length) return;
      var tp = parseTagPrefix(it.name);
      if (!tp.tags.length || !tp.rest) return;
      changed.push({ it: it, name: it.name, tags: it.tags.slice() });
      it.name = tp.rest.slice(0, 60); it.tags = tp.tags;
    });
    var catChanged = [];
    if (!state.categories.some(function (c) { return c.doneTabs; })) {
      state.categories.forEach(function (c) { if (/맞이\s*물품/.test(c.name)) { catChanged.push(c); c.doneTabs = true; } });
    }
    if (!changed.length && !catChanged.length) return;
    commit();
    if (changed.length) act('edit', '이름 태그 자동 분류 ' + changed.length + '개');
    var msg = (changed.length ? '준비물 ' + changed.length + '개의 이름을 태그(기준·윤서·축복)로 분류했습니다.' : '') + (catChanged.length ? ' ‘' + catChanged[0].name + '’에 완료/미완료 탭을 켰습니다.' : '');
    showToast(msg.trim(), function () {
      changed.forEach(function (c) { c.it.name = c.name; c.it.tags = c.tags; });
      catChanged.forEach(function (c) { c.doneTabs = false; });
      commit(); showToast('자동 분류를 되돌렸습니다.');
    });
  }
  // 상세 분류 자동 구성(한 번): 분류 이름으로 규칙을 고르고, 준비물 이름·태그로 상세 분류를 정한다. 되돌리기 가능.
  // 병원캐리어 확정 리스트(2026-11): 처음 한 번 이 목록으로 정리한다. 이름이 같은 기존 항목은 체크·금액을 살리고,
  // 목록에 없는 기존 항목은 지우지 않고 '정리할 항목' 상세 분류로 옮긴다. 병원캐리어에는 준비 전/후 탭을 켠다.
  var HOSP_SUBS = [['👕', '의류/보온'], ['🩹', '위생/회복'], ['🤱🏻', '수유'], ['👶🏻', '아기'], ['🔌', '편의/기타'], ['🗂️', '정리할 항목']];
  var HOSP_LIST = [
    ['의류/보온', ['가디건', '압박스타킹', '손목보호대']],
    ['위생/회복', ['안심깔개매트 1개(10입)', '안심팬티 1개(8입)', '살균소독티슈 1개', '바디샤워티슈', '비데티슈', '베라수 3개', '여분수건', '샴푸', '마스크', '겔시트', '연고', '방수테이프', '기름종이']],
    ['수유', ['디판테놀']],
    ['아기', ['축복이옷']],
    ['편의/기타', ['텀블러', '빨대', '커피', '핸드폰거치대', '가위', '네임펜']]
  ];
  // 비교용 이름: 공백·수량 표기((10입), 1개, 3개)를 빼고 비교한다
  function hospKey(name) { return String(name || '').replace(/\([^)]*\)/g, '').replace(/\d+\s*(개|입|장|매)/g, '').replace(/\s+/g, ''); }
  function isHospCat(cat) { return /병원/.test(cat.name); }
  function seedHospitalBagOnce() {
    if (ui.hospSeeded) return;
    ui.hospSeeded = true;
    saveUiPrefs();
    var cat = null;
    for (var i = 0; i < state.categories.length; i++) if (isHospCat(state.categories[i])) { cat = state.categories[i]; break; }
    if (!cat) { cat = { id: uid(), name: '병원캐리어', icon: '🧳', doneTabs: true, subs: [], group: 'birth' }; state.categories.unshift(cat); }
    cat.subs = cat.subs || [];
    var snapshot = function () { return JSON.stringify([cat, state.items.filter(function (it) { return it.categoryId === cat.id; })]); };
    var before = snapshot();
    var subId = {};
    HOSP_SUBS.forEach(function (s) {
      var found = null;
      cat.subs.forEach(function (x) { if (x.name === s[1]) found = x; });
      if (!found && s[1] !== '정리할 항목' && cat.subs.length < SUB_MAX) { found = { id: uid(), name: s[1], icon: s[0] }; cat.subs.push(found); }
      if (found) subId[s[1]] = found.id;
    });
    var mine = state.items.filter(function (it) { return it.categoryId === cat.id; });
    var used = {}, added = 0;
    HOSP_LIST.forEach(function (grp) {
      grp[1].forEach(function (name) {
        var k = hospKey(name), hit = null;
        mine.forEach(function (it) { if (!hit && !used[it.id] && hospKey(it.name) === k) hit = it; });
        if (hit) { used[hit.id] = true; hit.name = name; hit.sub = subId[grp[0]] || ''; if (name === '축복이옷' && hit.tags.indexOf('축복') === -1) hit.tags.push('축복'); }
        else { state.items.push({ id: uid(), categoryId: cat.id, name: name, price: null, tags: name === '축복이옷' ? ['축복'] : [], sub: subId[grp[0]] || '', memo: '', done: false, excluded: false }); added++; }
      });
    });
    var rest = mine.filter(function (it) { return !used[it.id]; });
    if (rest.length) {
      if (!subId['정리할 항목'] && cat.subs.length < SUB_MAX) { var s = { id: uid(), name: '정리할 항목', icon: '🗂️' }; cat.subs.push(s); subId['정리할 항목'] = s.id; }
      rest.forEach(function (it) { it.sub = subId['정리할 항목'] || ''; });
    }
    cat.doneTabs = true;
    if (snapshot() === before) return; // 다른 기기에서 이미 정리됨
    commit();
    act('category', '병원캐리어를 확정 리스트 24개로 정리' + (rest.length ? ' · 정리할 항목 ' + rest.length + '개' : ''));
    showToast('병원캐리어를 확정 리스트 24개로 정리했어요' + (rest.length ? '. 목록에 없던 ' + rest.length + '개는 ‘정리할 항목’ 탭에 있어요.' : '.'));
  }
  // 확정 리스트 24개는 이미 가방에 담은 것(준비 후), 그 외 병원캐리어 항목은 준비 전으로 한 번 표시한다.
  // 가족 중 한 기기에서만 적용되도록 공유 데이터에 적용 시각(hospDoneAt)을 남긴다.
  function markHospPackedOnce() {
    if (state.hospDoneAt) return;
    var cat = null;
    for (var i = 0; i < state.categories.length; i++) if (isHospCat(state.categories[i])) { cat = state.categories[i]; break; }
    if (!cat) return;
    var names = {};
    HOSP_LIST.forEach(function (g) { g[1].forEach(function (n) { names[n] = true; }); });
    var packed = 0, todo = 0;
    state.items.forEach(function (it) {
      if (it.categoryId !== cat.id) return;
      it.done = !!names[it.name];
      if (it.done) packed++; else todo++;
    });
    state.hospDoneAt = Date.now();
    commit();
    act('category', '병원캐리어: 리스트 ' + packed + '개 준비 후, 나머지 ' + todo + '개 준비 전');
    showToast('병원캐리어: 리스트 ' + packed + '개는 준비 후, 나머지 ' + todo + '개는 준비 전으로 표시했어요.');
  }
  // 준비 상태 탭 이름: 병원캐리어는 '준비 전/준비 후', 나머지는 '미완료/완료'
  function doneTabNames(cat) { return isHospCat(cat) ? ['준비 전', '준비 후'] : ['미완료', '완료']; }

  var SUB_RULES = [
    { cat: /병원/, subs: [
      ['👶🏻', '아기', function (it) { return it.tags.indexOf('축복') !== -1 && it.tags.indexOf('윤서') === -1; }],
      ['🤱🏻', '수유', /수유패드|모유|양배추|얼음팩|유두|별티/],
      ['🩹', '위생/회복', /안심|오버나이트|수건|세면|스킨케어|티슈|비데|마스크|소독|튼살|수세미|베라수/],
      ['👕', '의류/보온', /슬리퍼|양말|스타킹|복대|보호대|브래지어|팬티|가디건|퇴원복|여벌|침구|머리끈/],
      ['🔌', '편의/기타', null]
    ], order: ['의류/보온', '위생/회복', '수유', '아기', '편의/기타'] },
    { cat: /조리원/, subs: [
      ['👶🏻', '아기', function (it) { return it.tags.indexOf('축복') !== -1 && it.tags.indexOf('윤서') === -1; }],
      ['🧴', '위생/케어', /마스크팩|손톱깎이|빗|흉터|세정제/],
      ['👕', '의류', /여벌|옷/],
      ['🎒', '편의/기타', null]
    ], order: ['아기', '위생/케어', '의류', '편의/기타'] },
    { cat: /맞이/, subs: [
      ['🍼', '수유', /젖병|분유/],
      ['🧺', '세탁', /옷걸이|건조대|세제|세탁/],
      ['🛏️', '가구/수면', /옷장|수납장|침대|갈이대|베개|정리함/],
      ['🌡️', '가전/환경', /가습기|온습도계|베이비캠/],
      ['🛁', '위생/목욕', null]
    ], order: ['수유', '위생/목욕', '세탁', '가구/수면', '가전/환경'] },
    { cat: /동대문/, subs: [
      ['👕', '의류', /배냇|바디수트|양말|우주복|내복|조끼|스와들/],
      ['🧷', '기저귀/손수건', /기저귀|손수건/],
      ['🛏️', '침구/패드', null]
    ], order: ['의류', '침구/패드', '기저귀/손수건'] },
    { cat: /^기타$/, subs: [
      ['🚗', '외출', /카시트|아기띠|유모차|블랭킷/],
      ['🍼', '수유/건강', /분유|콧물/],
      ['🧸', '놀이/육아템', null]
    ], order: ['외출', '놀이/육아템', '수유/건강'] }
  ];
  function migrateSubsOnce() {
    if (ui.subsMigrated) return;
    ui.subsMigrated = true; saveUiPrefs();
    if (state.categories.some(function (c) { return subsOf(c).length; })) return; // 이미 누군가 구성함
    var done = [], count = 0;
    state.categories.forEach(function (cat) {
      var rule = null;
      SUB_RULES.forEach(function (r) { if (!rule && r.cat.test(cat.name)) rule = r; });
      var catItems = itemsOf(cat.id);
      if (!rule || !catItems.length) return;
      var byName = {};
      rule.subs.forEach(function (d) { byName[d[1]] = { id: uid(), name: d[1], icon: d[0] }; });
      var assigned = [];
      catItems.forEach(function (it) {
        var pick = null;
        rule.subs.forEach(function (d) {
          if (pick) return;
          var test = d[2];
          if (test === null || (typeof test === 'function' ? test(it) : test.test(it.name))) pick = byName[d[1]];
        });
        if (pick) { assigned.push({ it: it, prev: it.sub || '' }); it.sub = pick.id; count++; }
      });
      cat.subs = rule.order.map(function (n) { return byName[n]; }).filter(function (sb) { return catItems.some(function (it) { return it.sub === sb.id; }); });
      done.push({ cat: cat, assigned: assigned });
    });
    if (!done.length) return;
    commit();
    act('category', '상세 분류 자동 구성 (분류 ' + done.length + '개, 준비물 ' + count + '개)');
    showToast('준비물 ' + count + '개를 상세 분류로 나눴습니다. 편집에서 이름을 바꾸거나 옮길 수 있어요.', function () {
      done.forEach(function (x) { x.cat.subs = []; x.assigned.forEach(function (y) { y.it.sub = y.prev; }); });
      commit(); showToast('상세 분류 자동 구성을 되돌렸습니다.');
    });
  }
  function clearTemplateItemsOnce() {
    if (ui.templateCleared) return;
    ui.templateCleared = true; saveUiPrefs();
    if (isPristineTemplate(state.items)) clearAllItems(true);
  }

  function deleteItem(id) {
    var it = findItem(id);
    if (!it) return;
    var index = state.items.indexOf(it);
    state.items.splice(index, 1);
    commit();
    act('delete', '‘' + it.name + '’ 삭제');
    showToast('‘' + it.name + '’ 항목을 삭제했습니다.', function () {
      if (!findCategory(it.categoryId)) {
        showToast('원래 분류가 없어 복구할 수 없습니다.');
        return;
      }
      state.items.splice(Math.min(index, state.items.length), 0, it);
      commit();
      act('add', '‘' + it.name + '’ 삭제 취소');
      showToast('삭제를 취소했습니다.');
    });
  }

  function toggleDone(id, checked) {
    var it = findItem(id);
    if (!it || it.excluded) return;
    it.done = !!checked;
    commit();
    act(it.done ? 'check' : 'uncheck', '‘' + it.name + '’ ' + (it.done ? '체크' : '체크 해제'));
  }

  function toggleExcluded(id) {
    var it = findItem(id);
    if (!it) return;
    it.excluded = !it.excluded;
    commit();
    act('edit', '‘' + it.name + '’ ' + (it.excluded ? '준비 대상에서 제외' : '다시 포함'));
    showToast(it.excluded ? '‘' + it.name + '’ 항목을 준비 대상에서 제외했습니다.' : '‘' + it.name + '’ 항목을 다시 포함했습니다.');
  }

  function moveCategoryDir(id, dir) {
    var i = -1; for (var k = 0; k < state.categories.length; k++) if (state.categories[k].id === id) i = k;
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.categories.length) return;
    var tmp = state.categories[i]; state.categories[i] = state.categories[j]; state.categories[j] = tmp;
    commit();
  }

  function moveItemDir(id, dir) {
    var it = findItem(id);
    if (!it) return;
    var sib = itemsOf(it.categoryId);
    var pos = sib.map(function (x) { return x.id; }).indexOf(id);
    var target = sib[pos + dir];
    if (!target) return;
    var gi = state.items.indexOf(it), gj = state.items.indexOf(target);
    var tmp = state.items[gi]; state.items[gi] = state.items[gj]; state.items[gj] = tmp;
    commit();
  }

  var RESET_RECOVERY_KEY = STORAGE_KEY + ':before-reset';
  var resetInProgress = false;
  async function resetToDefault() {
    if (resetInProgress) return;
    var shared = !!(window.ChecklistSync && window.ChecklistSync.getState().roomId);
    var msg = '가계부·육아 기록을 포함한 모든 기록을 초기화합니다.';
    if (shared) msg += '\n가족 공유 중이라 연결된 다른 기기에도 초기화가 반영됩니다.';
    msg += '\n먼저 JSON을 내보냅니다. 내보내기를 취소하면 초기화도 취소됩니다.';
    if (!window.confirm(msg)) return;
    resetInProgress = true;
    try {
      var payload = backupPayload(true), snapshot = JSON.stringify(state);
      if (!await exportJson(payload)) return;
      if (JSON.stringify(state) !== snapshot) { showToast('백업 중에 기록이 바뀌었어요. 다시 시도해 주세요.'); return; }
      window.localStorage.setItem(RESET_RECOVERY_KEY, payload);
      if (window.localStorage.getItem(RESET_RECOVERY_KEY) !== payload) throw new Error('Recovery snapshot was not saved');
      if (!window.confirm('초기화 직전 기록을 이 기기에 저장했습니다. 지금 초기화할까요?')) return;
      var previous = state;
      state = createDefaultState();
      if (!saveState()) { state = previous; return; }
      ui.activeCategory = null; ui.search = ''; ui.view = 'checklist';
      ui.editMode = false; ui.itemEdit = null; ui.qtyEdit = null;
      var sb = $('#item-search'); if (sb) sb.value = '';
      var sc = $('#search-clear'); if (sc) sc.hidden = true;
      saveUiPrefs();
      render();
      act('reset', '기본 목록으로 초기화함');
      showToast('초기화했습니다. 설정에서 초기화 직전 백업을 받을 수 있어요.');
    } catch (error) {
      showToast('백업을 저장하지 못해 초기화를 중단했어요.');
    } finally { resetInProgress = false; }
  }

  function moveItem(id, categoryId) {
    var it = findItem(id);
    if (!it || !findCategory(categoryId) || it.categoryId === categoryId) return;
    it.categoryId = categoryId;
    it.sub = '';
    ui.itemEdit = null;
    commit();
    act('edit', '‘' + it.name + '’ → ‘' + findCategory(categoryId).name + '’ 분류로 이동');
    showToast('‘' + it.name + '’ 항목을 ‘' + findCategory(categoryId).name + '’ 분류로 이동했습니다.');
  }

  // Field edits in edit mode: update state without a full re-render so focus/tab order is preserved.
  function updateItemField(id, field, inputEl, rowEl) {
    var it = findItem(id);
    if (!it) return;
    var errEl = $('[data-error]', rowEl);
    var setError = function (msg) {
      if (msg) { errEl.textContent = msg; errEl.hidden = false; }
      else { errEl.textContent = ''; errEl.hidden = true; }
    };
    switch (field) {
      case 'name': {
        var n = inputEl.value.trim();
        if (!n) { inputEl.value = it.name; setError('이름은 비워둘 수 없습니다. 이전 이름을 유지합니다.'); return; }
        it.name = n.slice(0, 60);
        setError('');
        break;
      }
      case 'price': {
        var pp = parsePrice(inputEl.value);
        if (!pp.ok) { inputEl.value = it.price === null ? '' : formatNumber(it.price); setError('금액은 비워두거나 숫자만 입력할 수 있습니다 (예: 5,000).'); return; }
        if (pp.value === it.price) { inputEl.value = pp.value === null ? '' : formatNumber(pp.value); setError(''); return; }
        it.price = pp.value;
        inputEl.value = pp.value === null ? '' : formatNumber(pp.value);
        setError('');
        break;
      }
      case 'memo':
        it.memo = inputEl.value.trim().slice(0, 200);
        break;
      case 'role':
        it.role = inputEl.value.trim().slice(0, 40);
        break;
      case 'sub': {
        var fCat = findCategory(it.categoryId);
        it.sub = inputEl.value && fCat && findSub(fCat, inputEl.value) ? inputEl.value : '';
        setError('');
        break;
      }
      case 'tag': {
        var tg = inputEl.dataset.tag;
        var cur = (it.tags || []).slice();
        if (inputEl.checked && cur.indexOf(tg) === -1) cur.push(tg);
        if (!inputEl.checked) cur = cur.filter(function (x) { return x !== tg; });
        it.tags = normalizeTags(cur);
        var lab = inputEl.closest('.tag-pick'); if (lab) lab.classList.toggle('is-active', inputEl.checked);
        setError('');
        break;
      }
      default:
        return;
    }
    saveState();
    refreshProgress();
    if (field === 'name') act('edit', '‘' + it.name + '’ 이름 수정');
    else if (field === 'price') act('edit', '‘' + it.name + '’ 금액 ' + (qtyLabel(it) || '미입력') + '로 변경');
    else if (field === 'memo') act('edit', '‘' + it.name + '’ 메모 수정');
    else if (field === 'sub') { var aCat = findCategory(it.categoryId), aSub = aCat && findSub(aCat, it.sub); act('edit', '‘' + it.name + '’ 상세 분류 ' + (aSub ? aSub.name : '미분류') + '(으)로 변경'); }
    else if (field === 'tag') act('edit', '‘' + it.name + '’ 태그 ' + tagLabel(it) + '(으)로 변경');
    var qtyBtn = $('.item__qty', rowEl);
    if (qtyBtn) {
      var label = qtyLabel(it);
      if (label) qtyBtn.textContent = label; else qtyBtn.innerHTML = '<span aria-hidden="true">＋</span>';
      qtyBtn.classList.toggle('item__qty--empty', !label);
      qtyBtn.setAttribute('aria-label', it.name + ' 금액 ' + (label || '미입력') + ', 누르면 수정');
    }
  }

  // 금액 칸에 커서가 있는 채로 '완료' 등을 누르면 change 이벤트보다 render()가 먼저 칸을 지워
  // 입력한 금액이 사라진다(아이폰은 버튼을 눌러도 칸에서 포커스가 빠지지 않음). 다시 그리기 전에 먼저 반영한다.
  function flushPriceInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('#categories input[data-field="price"]'), function (inp) {
      var r = inp.closest('[data-item-id]');
      if (r) updateItemField(r.dataset.itemId, 'price', inp, r);
    });
  }

  /* ---------- backup ---------- */
  function backupPayload(pretty) {
    return JSON.stringify({
      version: DATA_VERSION,
      exportedAt: new Date().toISOString(),
      categories: state.categories,
      items: state.items,
      notes: state.notes,
      highlights: state.highlights,
      picks: state.picks,
      dates: state.dates,
      names: state.names,
      dueDate: state.dueDate,
      anniversary: state.anniversary,
      weekBase: state.weekBase,
      goal: state.goal,
      hospDoneAt: state.hospDoneAt,
      memo: state.memo,
      memos: state.memos,
      supports: state.supports,
      birthTasks: state.birthTasks,
      birthDate: state.birthDate,
      growth: state.growth,
      babyLog: state.babyLog,
      vaccines: state.vaccines,
      supportTracking: state.supportTracking,
      spendTags: state.spendTags,
      careTasks: state.careTasks,
      careDates: state.careDates,
      events: state.events,
      supplies: state.supplies,
      supplyWarn: state.supplyWarn,
      menus: state.menus,
      menuCats: state.menuCats,
      menuSeeded: state.menuSeeded,
      meals: state.meals,
      shop: state.shop,
      shopStores: state.shopStores,
      ledgerMemos: state.ledgerMemos,
      ledgerMemoSeeded: state.ledgerMemoSeeded,
      feedPlan: state.feedPlan,
      ledger: state.ledger,
      ledgerCats: state.ledgerCats,
      ledgerPays: state.ledgerPays,
      ledgerWho: state.ledgerWho,
      ledgerFavs: state.ledgerFavs,
      ledgerRecs: state.ledgerRecs,
      ledgerInst: state.ledgerInst,
      budget: state.budget,
      budgetFrom: state.budgetFrom,
      budgetOnly: state.budgetOnly
    }, null, pretty ? 2 : 0);
  }

  function copyBackupText() {
    var text = backupPayload(false);
    var done = function () { showToast('백업 텍스트를 복사했습니다. 메신저 등으로 다른 기기에 보낸 뒤 ‘텍스트 붙여넣어 불러오기’에 붙여넣으세요.'); };
    var fail = function () {
      // Fallback: show the text so it can be selected and copied by hand.
      var panel = $('#paste-import');
      panel.hidden = false;
      var ta = $('#paste-import-text');
      ta.value = text;
      ta.focus();
      ta.select();
      showToast('자동 복사가 막혀 있어 텍스트를 표시했습니다. 전체 선택 후 복사하세요.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fail);
    } else {
      fail();
    }
  }

  function importJsonText(text, sourceLabel) {
    var parsed;
    try {
      parsed = JSON.parse(String(text || '').trim());
    } catch (e) {
      showToast('JSON 형식이 아닙니다. 기존 기록은 그대로 유지됩니다.');
      return false;
    }
    var result = normalizeState(parsed);
    if (!result.ok) {
      showToast('불러올 수 없는 ' + sourceLabel + '입니다: ' + result.error + ' 기존 기록은 그대로 유지됩니다.');
      return false;
    }
    var msg = '현재 목록(분류 ' + state.categories.length + '개, 준비물 ' + state.items.length + '개, 진료 메모 ' + state.notes.length + '개)을 ' + sourceLabel + ' 내용(분류 ' + result.data.categories.length + '개, 준비물 ' + result.data.items.length + '개, 진료 메모 ' + result.data.notes.length + '개)으로 교체합니다. 기존 기록은 사라집니다. 계속할까요?';
    if (!window.confirm(msg)) { showToast('불러오기를 취소했습니다.'); return false; }
    state = result.data;
    ui.itemEdit = null; ui.qtyEdit = null; ui.noteForm = null; ui.highlightEdit = false;
    hideToast();
    commit();
    act('import', sourceLabel + '을 불러와 목록을 교체함');
    showToast(sourceLabel + '을 불러왔습니다.');
    return true;
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function exportJson(payload) {
    if (typeof payload !== 'string') payload = backupPayload(true);
    var name = '출산가방-체크리스트-' + todayStamp() + '.json';
    var download = function () {
      var blob = new Blob([payload], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('JSON 다운로드를 요청했어요.');
      return true;
    };
    // 홈 화면 웹앱(특히 아이폰)은 파일 다운로드가 막히는 경우가 있어 공유 시트('파일에 저장')를 먼저 시도한다.
    if (isStandalone() && navigator.share && navigator.canShare && typeof File === 'function') {
      try {
        var file = new File([payload], name, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], title: name }).then(function () { showToast('백업 공유를 마쳤어요.'); return true; }, function (e) {
            if (e && e.name === 'AbortError') { showToast('백업을 취소했어요.'); return false; }
            return download();
          });
        }
      } catch (e) { /* fall back to download */ }
    }
    return download();
  }

  function importJsonFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { showToast('파일을 읽지 못했습니다. 기존 기록은 그대로 유지됩니다.'); };
    reader.onload = function () { importJsonText(String(reader.result), '백업 파일'); };
    reader.readAsText(file);
  }

  /* ---------- 가족 공유 (sync.js 연동) ---------- */
  var pendingRemote = null;

  function isTyping() {
    var el = document.activeElement;
    if (!el) return false;
    var tag = el.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') return false;
    if (el.readOnly || el.disabled) return false; // readonly share-link etc. must not block sync
    if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'file' || el.type === 'button') return false;
    // Only editable fields inside an item/note/highlights editor should defer a remote update.
    return !!el.closest('.item--edit, .subs-manager, .is-qty-editing, .note-form, #highlights-form, #add-category-form, .pick-form, .date-form, .name-form, .support-form, .bt-form, .gr-form, .bl-form, .bl-birth, .vx-form, .sp-spend, .care-form, .memo-detail, .note__comments, .rx-comments, #view-settings, #ledger-form, .ledger-budget-form, .lc-editor, .lg-imp, .lg-search, .rec-form, .cb-form, .cb-add-form, #goal-form, .yun-edit, .yun-ing-add, .yun-shop-add, .yun-free, .yun-stores-form, #yun-menu-form, .lm-form, .lm-iform, .fa-plan-form');
  }

  var migrationsQueued = false;
  function scheduleOneTimeMigrations() {
    if (migrationsQueued || (ui.templateCleared && ui.tagsMigrated && ui.subsMigrated && ui.portalSeeded && ui.weekSeeded && ui.hospSeeded && state.hospDoneAt && ui.supportsSeeded && ui.birthSeeded && ui.careSeeded && state.menuSeeded && state.ledgerMemoSeeded)) return;
    migrationsQueued = true;
    // 방 참여 직후에는 구독(attach)이 applyRemote 뒤에 붙으므로 한 틱 뒤에 실행한다.
    setTimeout(function () { migrationsQueued = false; if (isTyping()) return; clearTemplateItemsOnce(); migrateTagsOnce(); migrateSubsOnce(); seedHospitalBagOnce(); markHospPackedOnce(); seedSupportsOnce(); seedBirthTasksOnce(); seedCareOnce(); seedMenusOnce(); }, 0);
  }
  function applyRemote(remoteState, afterDraftCaptured) {
    var result = normalizeState(remoteState);
    if (!result.ok) return false;
    // 서버와 내용이 같아도(이미 동기화된 기기) 한 번짜리 자동 정리는 실행되어야 한다
    if (JSON.stringify(result.data) === JSON.stringify(state)) { pendingRemote = null; scheduleOneTimeMigrations(); scheduleLedgerAuto(); return false; }
    if (!afterDraftCaptured && isTyping()) { pendingRemote = remoteState; return false; } // apply after the field is left
    pendingRemote = null;
    applyingRemote = true;
    try {
      state = result.data;
      // keep UI editors pointing at things that still exist
      if (ui.itemEdit && !findItem(ui.itemEdit)) ui.itemEdit = null;
      if (ui.qtyEdit && !findItem(ui.qtyEdit)) ui.qtyEdit = null;
      if (ui.ledgerForm && ['new', 'cats', 'import'].indexOf(ui.ledgerForm) === -1 && !findEntry(ui.ledgerForm)) ui.ledgerForm = null;
      if (ui.noteForm && ui.noteForm !== 'new') {
        var still = state.notes.some(function (n) { return n.id === ui.noteForm; });
        if (!still) ui.noteForm = null;
      }
      saveState({ remote: true });
      render();
    } finally {
      applyingRemote = false;
    }
    // 방 참여 직후에는 구독(attach)이 applyRemote 뒤에 붙으므로, 비우기(=변경 전파)는 한 틱 뒤에 실행한다.
    scheduleOneTimeMigrations();
    scheduleLedgerAuto();
    return true;
  }

  document.addEventListener('focusout', function () {
    if (!pendingRemote) return;
    setTimeout(function () { if (pendingRemote && !isTyping()) applyRemote(pendingRemote); }, 0);
  });

  window.ChecklistApp = {
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    normalize: function (raw) { var r = normalizeState(raw); return r.ok ? r.data : null; },
    isPristine: function () { return !touched; },
    applyRemote: applyRemote,
    onChange: function (cb) { changeListeners.push(cb); },
    getDeviceName: myName,
    setActivity: setActivity,
    analyzeFeeding: function (now) { var A = faAnalyze(now); delete A.ix; return A; }
  };

  function syncStatusText(st) {
    switch (st.status) {
      case 'unconfigured': return '';
      case 'off': return '';
      case 'connecting': return '연결 중…';
      case 'online': return '가족 공유 중';
      case 'offline': return '오프라인 (연결되면 동기화)';
      case 'error': return '동기화 오류';
      default: return '';
    }
  }

  function renderSharePanel() {
    var panel = $('#share-panel');
    var body = $('#share-body');
    var badge = $('#sync-status');
    var S = window.ChecklistSync;
    var st = S ? S.getState() : { configured: false, status: 'unconfigured', roomId: null, link: '' };
    var pillText = syncStatusText(st);
    if (!pillText) pillText = st.configured ? '공유 연결하기' : '기기 저장';
    badge.textContent = pillText;
    badge.className = 'sync-pill' + (st.status === 'online' ? ' is-online' : st.status === 'error' ? ' is-error' : st.status === 'offline' ? ' is-offline' : st.configured ? ' is-off' : ' is-local');
    badge.hidden = false;
    var pbadge = $('#portal-sync');
    if (pbadge) { pbadge.textContent = pillText; pbadge.className = badge.className + ' portal__sync'; }
    renderHome();
    var html = '';
    if (!st.configured) {
      html += '<p class="share__text">가족 공유를 쓰려면 사이트에 Firebase 설정이 필요합니다. 아직 설정되어 있지 않아 기록은 이 기기에만 저장됩니다.</p>';
      html += '<p class="share__text">설정 방법은 README의 ‘가족 공유(동기화) 설정’을 참고하세요.</p>';
    } else if (st.authRequired && !st.signedIn) {
      html += '<p class="share__text">관리자가 등록한 가족 계정으로 로그인해 주세요.</p>' +
        '<form class="share-auth" data-action="family-sign-in"><label>이메일 <input type="email" name="email" autocomplete="username" required></label>' +
        '<label>비밀번호 <input type="password" name="password" autocomplete="current-password" required></label>' +
        '<div class="note-form__actions"><button type="button" class="btn btn--small" data-action="family-reset-password">비밀번호 재설정</button>' +
        '<button type="submit" class="btn btn--small btn--primary">로그인</button></div></form>';
      if (st.detail && st.status === 'error') html += '<p class="field-error">' + escapeHtml(st.detail) + '</p>';
    } else if (st.roomId) {
      html += '<p class="share__text">이 기기는 아래 링크와 연결되어 있습니다. 같은 링크를 연 기기끼리 체크리스트·진료 메모·꼭 기억하기가 실시간으로 함께 바뀝니다.</p>';
      html += '<div class="share__linkrow"><label class="visually-hidden" for="share-link">공유 링크</label><input type="text" id="share-link" readonly value="' + escapeHtml(st.link) + '"><button type="button" class="btn btn--small" data-action="copy-link">링크 복사</button></div>';
      html += '<div class="share__linkrow"><label class="visually-hidden" for="share-code">공유 코드</label><input type="text" id="share-code" readonly value="' + escapeHtml(st.roomId) + '"><button type="button" class="btn btn--small" data-action="copy-code">코드 복사</button></div>';
      html += '<p class="share__text share__text--muted">📱 홈 화면에 추가한 웹앱은 카톡 링크를 눌러도 연결되지 않습니다(아이폰은 링크를 사파리에서 엽니다). 웹앱을 연 뒤 설정 → 가족 공유에 위 코드를 붙여넣고 ‘참여’를 누르세요.</p>';
      html += '<p class="share__status">상태: ' + escapeHtml(syncStatusText(st) || '대기') + (st.detail ? ' · ' + escapeHtml(st.detail) : '') + (st.lastSyncedAt ? ' · 마지막 동기화 ' + escapeHtml(timeStampOf(st.lastSyncedAt)) : '') + '</p>';
      if (!st.authRequired) html += '<p class="share__text share__text--muted">링크를 아는 사람은 누구나 볼 수 있으니 가족에게만 보내세요. 카카오톡 등으로 보내고 받은 기기에서 링크를 열면 바로 연결됩니다.</p>';
      html += '<div class="note-form__actions"><button type="button" class="btn btn--small btn--danger" data-action="leave-room">이 기기에서 공유 끊기</button></div>';
    } else {
      if (!st.authRequired) html += '<p class="share__text">공유 링크를 만들면 지금 이 기기의 목록이 서버에 올라가고, 그 링크를 연 다른 기기와 실시간으로 함께 바뀝니다. 로그인은 필요 없습니다.</p>';
      if (!st.authRequired) html += '<div class="note-form__actions"><button type="button" class="btn btn--primary btn--small" data-action="create-room">공유 링크 만들기</button></div>';
      html += '<p class="share__text" style="margin-top:10px">이미 받은 링크나 코드가 있다면 여기에 붙여넣으세요.</p>';
      html += '<form class="share__linkrow" data-action="join-room"><label class="visually-hidden" for="join-link">받은 공유 링크 또는 코드</label><input type="text" id="join-link" placeholder="공유 링크 또는 코드 붙여넣기" autocomplete="off" autocapitalize="off" autocorrect="off"><button type="submit" class="btn btn--small">참여</button></form>';
      html += '<p class="share__text share__text--muted">홈 화면 웹앱에서는 카톡 링크를 눌러도 연결되지 않으니, 링크(또는 코드)를 복사해 여기에 붙여넣고 참여하세요.</p>';
      if (st.status === 'error' && st.detail) html += '<p class="field-error">' + escapeHtml(st.detail) + '</p>';
      if (st.status === 'connecting') html += '<p class="share__status">연결 중…</p>';
    }
    if (st.authRequired && st.signedIn) html += '<button type="button" class="btn btn--small" data-action="family-sign-out">가족 계정 로그아웃</button>';
    body.innerHTML = html;
  }

  function timeStampOf(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function openSharePanel() {
    setView('settings');
    renderSharePanel();
    var panel = $('#share-panel');
    if (panel) {
      panel.scrollIntoView({ block: 'start' });
      var first = panel.querySelector('button[data-action], input');
      if (first) first.focus({ preventScroll: true });
    }
  }
  function closeMenu() { var m = $('#backup-menu'); if (m) m.open = false; }

  function bindShareEvents() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-action="open-share"], [data-action="open-settings"], [data-action="open-supports"], [data-action="go-home"], [data-action="go-portal"], [data-action="go-ledger"], [data-action="go-calendar"], [data-action="go-yun"], [data-action="space-back"], [data-action="open-feeding"]');
      if (!t) return;
      closeMenu();
      var a = t.dataset.action;
      if (a === 'open-share') openSharePanel();
      else if (a === 'open-settings') setView('settings');
      else if (a === 'open-supports') setView('supports');
      else if (a === 'go-home') setView('home');
      else if (a === 'go-portal') setView('portal');
      else if (a === 'go-ledger') setView('ledger');
      else if (a === 'go-calendar') { var gd = /^\d{4}-\d{2}-\d{2}$/.test(t.dataset.date || '') ? t.dataset.date : ''; ui.calMonth = gd ? gd.slice(0, 7) : ''; ui.calSel = gd; setView('calendar'); }
      else if (a === 'go-yun') { ui.yunDay = ''; setView('yun'); }
      else if (a === 'open-feeding') setView('feeding');
      else if (a === 'space-back') setView(ui.view === 'settings' && (ui.settingsFrom === 'ledger' || ui.settingsFrom === 'calendar') ? ui.settingsFrom : 'portal');
    });
    $('#share-panel').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn || btn.tagName !== 'BUTTON') return;
      var S = window.ChecklistSync;
      switch (btn.dataset.action) {
        case 'family-reset-password': {
          var emailField = btn.form.elements.email;
          if (!emailField.reportValidity()) break;
          btn.disabled = true;
          S.sendPasswordReset(emailField.value.trim()).then(function () {
            showToast('등록된 이메일이라면 비밀번호 재설정 안내가 도착해요.');
          }, function (error) {
            if (error.code === 'auth/user-not-found') showToast('등록된 이메일이라면 비밀번호 재설정 안내가 도착해요.');
            else showToast('지금은 재설정 안내를 보낼 수 없어요. 잠시 후 다시 시도해 주세요.');
          }).finally(function () { btn.disabled = false; });
          break;
        }
        case 'family-sign-out':
          S.signOut().catch(function () { showToast('로그아웃할 수 없어요. 다시 시도해 주세요.'); });
          break;
        case 'create-room':
          ensureDeviceName();
          S.createRoom().then(function () { showToast('공유 링크를 만들었습니다. 링크를 복사해 가족에게 보내세요.'); }, function () { /* status shows the error */ });
          break;
        case 'copy-link':
        case 'copy-code': {
          var isCode = btn.dataset.action === 'copy-code';
          var linkEl = $(isCode ? '#share-code' : '#share-link');
          var text = linkEl.value;
          var done = function () { showToast(isCode ? '공유 코드를 복사했습니다. 웹앱의 설정 → 가족 공유에 붙여넣으세요.' : '공유 링크를 복사했습니다.'); };
          var fail = function () { linkEl.focus(); linkEl.select(); showToast('자동 복사가 막혀 있습니다. 직접 선택해 복사하세요.'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail); else fail();
          break;
        }
        case 'leave-room':
          if (window.confirm('이 기기에서 공유를 끊을까요? 서버의 목록은 그대로 남고, 이 기기는 지금 내용을 따로 저장합니다.')) {
            S.leaveRoom();
            showToast('공유를 끊었습니다. 이 기기 기록은 그대로 유지됩니다.');
          }
          break;
      }
    });
    $('#share-panel').addEventListener('submit', function (e) {
      if (e.target.matches('[data-action="family-sign-in"]')) {
        e.preventDefault();
        var fields = e.target.elements, submit = e.target.querySelector('button');
        submit.disabled = true;
        window.ChecklistSync.signIn(fields.email.value.trim(), fields.password.value).catch(function () {
          showToast('로그인 또는 방 연결에 실패했어요. 계정과 등록된 방을 확인해 주세요.');
        }).finally(function () { submit.disabled = false; fields.password.value = ''; });
        return;
      }
      var form = e.target.closest('form[data-action="join-room"]');
      if (!form) return;
      e.preventDefault();
      var S = window.ChecklistSync;
      var id = S.extractRoomId($('#join-link').value);
      if (!id) { showToast('올바른 공유 링크나 코드가 아닙니다.'); return; }
      ensureDeviceName();
      S.joinRoom(id).then(function (joined) {
        if (joined) showToast('공유 링크에 참여했습니다.');
      }, function () { /* status shows the error */ });
    });
    if (window.ChecklistSync) window.ChecklistSync.onStatus(function () { renderSharePanel(); });
    renderSharePanel();

    document.addEventListener('click', function (e) {
      var at = e.target.closest('[data-action="archive-tab"]');
      if (at) { ui.archiveTab = at.dataset.tab === 'like' ? 'like' : 'fav'; saveUiPrefs(); renderArchive(); return; }
      var ao = e.target.closest('[data-action="archive-open"]');
      if (ao) {
        var k = ao.dataset.kind;
        if (k === 'note') openNote(ao.dataset.id, 'archive'); else if (k === 'memo') openMemo(ao.dataset.id, 'archive'); else jumpToCard(k, ao.dataset.id);
      }
    });
    document.addEventListener('click', function (e) {
      var sw = e.target.closest('[data-action="switch-view"]');
      if (!sw) return;
      setView(sw.dataset.target);
      var again = document.querySelector('#view-' + sw.dataset.target + ' .view-switch__btn.is-active'); if (again) again.focus();
    });
    var ptabs = $('#primary-tabs');
    if (ptabs) {
      ptabs.addEventListener('click', function (e) {
        var btn = e.target.closest('.primary-tab');
        if (!btn) return;
        if (btn.dataset.group === 'record') {
          if (ui.view === 'memos' && ui.memoOpen) { closeMemo(); ui.detailFrom = null; renderMemo(); window.scrollTo(0, 0); }
          else if (ui.view === 'notes' && ui.noteOpen) { closeNote(); renderNotes(); window.scrollTo(0, 0); }
          else setView(ui.recordTab);
        }
        else if (btn.dataset.group === 'plan') setView(ui.planTab);
        else setView(btn.dataset.view);
      });
      ptabs.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        setView(ui.view === 'checklist' ? 'notes' : 'checklist');
        var active = ptabs.querySelector('.primary-tab.is-active');
        if (active) active.focus();
      });
    }
  }

  /* ---------- event wiring ---------- */
  function goHome() {
    ui.view = 'checklist';
    if (state.categories.length) ui.activeCategory = state.categories[0].id;
    ui.filter = 'all';
    ui.editMode = false;
    ui.qtyEdit = null;
    ui.itemEdit = null;
    ui.picksEdit = null;
    ui.search = '';
    var homeSearch = $('#item-search'); if (homeSearch) homeSearch.value = '';
    var homeClear = $('#search-clear'); if (homeClear) homeClear.hidden = true;
    ui.noteForm = null;
    ui.highlightEdit = false;
    var fsel = $('#filter-select'); if (fsel) fsel.value = 'all';
    var addForm = $('#add-category-form'); if (addForm) addForm.hidden = true;
    var paste = $('#paste-import'); if (paste) paste.hidden = true;
    closeMenu();
    saveUiPrefs();
    render();
    window.scrollTo(0, 0);
  }

  function bindEvents() {
    $('#filter-group').addEventListener('change', function (e) {
      if (e.target.name === 'filter') { ui.filter = e.target.value; render(); }
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-edit-toggle]'), function (b) {
      b.addEventListener('click', function () {
        ui.editMode = !ui.editMode;
        ui.qtyEdit = null;
        ui.itemEdit = null;
        if (ui.editMode) { ui.search = ''; var si = $('#item-search'); if (si) si.value = ''; var sc = $('#search-clear'); if (sc) sc.hidden = true; }
        render();
      });
    });

    function openAddCategory(toggle) {
      var form = $('#add-category-form');
      form.hidden = toggle ? !form.hidden : false;
      if (!form.hidden) {
        $('#paste-import').hidden = true;
        $('#new-category-name').focus();
        form.scrollIntoView({ block: 'nearest' });
      }
    }
    var addCatBtn = $('#add-category-btn');
    if (addCatBtn) addCatBtn.addEventListener('click', function () { openAddCategory(true); });
    $('#category-tabs').addEventListener('click', function (e) {
      if (e.target.closest('[data-action="add-category-tab"]')) openAddCategory(false);
    });
    $('#add-category-cancel').addEventListener('click', function () {
      $('#add-category-form').hidden = true;
      $('#new-category-name').value = '';
      var back = $('#add-category-btn') || $('.category-tab--add'); if (back) back.focus();
    });
    $('#add-category-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#new-category-name');
      if (addCategory(input.value)) {
        input.value = '';
        $('#add-category-form').hidden = true;
        var back2 = $('#add-category-btn') || $('.category-tab--add'); if (back2) back2.focus();
      }
    });

    $('#export-btn').addEventListener('click', function () { closeMenu(); exportJson(); });
    $('#import-btn').addEventListener('click', function () { closeMenu(); $('#import-file').click(); });
    var searchToggle = $('#search-toggle');
    if (searchToggle) {
      searchToggle.addEventListener('click', function () {
        ui.searchOpen = !ui.searchOpen;
        if (!ui.searchOpen) { ui.search = ''; var si0 = $('#item-search'); if (si0) si0.value = ''; var sc0 = $('#search-clear'); if (sc0) sc0.hidden = true; }
        render();
        if (ui.searchOpen) { var si1 = $('#item-search'); if (si1) si1.focus(); }
      });
    }
    var homeView = $('#view-home');
    if (homeView) {
      homeView.addEventListener('click', function (e) {
        var b = e.target.closest('[data-action]');
        if (!b) return;
        switch (b.dataset.action) {
          case 'go-checklist': setView('checklist'); break;
          case 'go-category': ui.activeCategory = b.dataset.categoryId; ui.collapsed[b.dataset.categoryId] = false; delete ui.collapsed[b.dataset.categoryId]; setView('checklist'); break;
          case 'mb-open': setView(b.dataset.target === 'plan' ? ui.planTab : b.dataset.target); break;
          case 'mb-soon': showToast('‘' + b.dataset.label + '’은(는) 준비 중이에요. 곧 열어 드릴게요.'); break;
        }
      });
    }
    var strip = $('#highlights-strip');
    if (strip) strip.addEventListener('click', function () { ui.stripOpen = !ui.stripOpen; renderHighlightsStrip(); });

    // 포털: 공간 열기
    var portalView = $('#view-portal');
    if (portalView) {
      portalView.addEventListener('click', function (e) {
        var b = e.target.closest('[data-action]');
        if (!b) return;
        if (b.dataset.action === 'open-space') setView(b.dataset.space === 'ledger' || b.dataset.space === 'calendar' || b.dataset.space === 'yun' ? b.dataset.space : 'home');
        else if (b.dataset.action === 'goal-edit') openGoal(b.dataset.focus);
        else if (b.dataset.action === 'goal-detail') openGoal('detail');
        else if (b.dataset.action === 'goal-tab') switchGoalTab(b.id === 'goal-detail-tab');
        else if (b.dataset.action === 'goal-point') {
          var month = b.dataset.month;
          renderSavings(month);
          var point = $('#goal-detail [aria-pressed="true"]');
          if (point) point.focus({ preventScroll: true });
        }
        else if (b.dataset.action === 'goal-close') closeGoal();
        else if (b.dataset.action === 'goal-month') goalMonthAdd();
        else if (b.dataset.action === 'goal-order') showAccountOrder(b.getAttribute('aria-expanded') !== 'true');
        else if (b.dataset.action === 'goal-acc-add') goalAccAdd();
        else if (b.dataset.action === 'goal-acc-del') goalAccDel(b.closest('[data-acc]').dataset.acc);
      });
      portalView.addEventListener('pointerdown', startAccountDrag);
      portalView.addEventListener('keydown', function (e) {
        if (!e.target.matches('.acc-order__grip') || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        var row = e.target.closest('[data-acc]');
        moveAccount(row, Array.prototype.indexOf.call(row.parentNode.children, row) + (e.key === 'ArrowUp' ? -1 : 1), e.target);
      });
      portalView.addEventListener('submit', function (e) { if (e.target.id === 'goal-form') { e.preventDefault(); saveGoal(); } });
      portalView.addEventListener('input', function (e) {
        if (!e.target.closest('#goal-form')) return;
        if (e.target.hasAttribute('data-price-input') && !e.isComposing) formatPriceInput(e.target);
        updateGoalPreview();
      });
      var gm = $('#goal-modal');
      if (gm) gm.addEventListener('click', function (e) { if (e.target === gm) closeGoal(); }); // 바깥(어두운 곳) 누르면 닫기
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && goalOpen) { e.preventDefault(); closeGoal(); } });
    }

    // 캘린더
    var calView = $('#view-calendar');
    if (calView) {
      var jump = $('#cal-jump'), yearField = $('#cal-year');
      var months = jump.querySelector('.cal-jump-months');
      for (var monthNo = 1; monthNo <= 12; monthNo++) {
        var monthBtn = document.createElement('button');
        monthBtn.type = 'button';
        monthBtn.dataset.action = 'cal-choose';
        monthBtn.dataset.month = pad2(monthNo);
        monthBtn.textContent = monthNo + '월';
        months.appendChild(monthBtn);
      }
      function markCalendarMonth() {
        Array.prototype.forEach.call(months.children, function (btn) {
          btn.setAttribute('aria-pressed', String(yearField.value + '-' + btn.dataset.month === calMonth()));
        });
      }
      yearField.addEventListener('input', markCalendarMonth);
      yearField.addEventListener('focus', function () { yearField.select(); });
      jump.addEventListener('click', function (e) {
        if (e.target !== jump) return;
        var rect = jump.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) jump.close();
      });
      calView.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-action]'); if (!b) return;
        switch (b.dataset.action) {
          case 'cal-jump':
            yearField.value = calMonth().slice(0, 4);
            markCalendarMonth();
            jump.showModal();
            months.querySelector('[aria-pressed="true"]').focus();
            break;
          case 'cal-dismiss': jump.close(); break;
          case 'cal-year':
            yearField.value = Math.max(1000, Math.min(9999, (yearField.validity.valid ? Number(yearField.value) : Number(calMonth().slice(0, 4))) + Number(b.dataset.d)));
            markCalendarMonth();
            break;
          case 'cal-choose': {
            if (!yearField.reportValidity()) break;
            var chosen = yearField.value + '-' + b.dataset.month;
            jump.close();
            if (chosen !== calMonth()) {
              ui.calMonth = chosen;
              ui.calSel = '';
              renderCalendar();
            }
            calView.querySelector('[data-action="cal-jump"]').focus();
            break;
          }
          case 'cal-month': { var cm = calMonth(), dm = new Date(+cm.slice(0, 4), +cm.slice(5, 7) - 1 + Number(b.dataset.d), 1); if (dm.getFullYear() < 1000 || dm.getFullYear() > 9999) break; ui.calMonth = isoOf(dm).slice(0, 7); ui.calSel = ''; renderCalendar(); var nb = calView.querySelector('[data-action="cal-month"][data-d="' + b.dataset.d + '"]'); if (nb) nb.focus(); break; }
          case 'cal-today': ui.calMonth = ''; ui.calSel = ''; renderCalendar(); { var tb = calView.querySelector('.cal-c.is-today'); if (tb) tb.focus(); } break;
          case 'cal-pick': ui.calSel = b.dataset.date; ui.calMonth = b.dataset.date.slice(0, 7); renderCalendar(); { var pb = calView.querySelector('[data-focus-key="cal:' + b.dataset.date + '"]'); if (pb) pb.focus(); } break;
          case 'cal-place-add':
          case 'cal-place-up':
          case 'cal-place-del': calChangePlace(b); break;
          case 'cal-new': calOpen(null); break;
          case 'cal-edit': calOpen(b.dataset.id); break;
          case 'cal-close': calClose(); break;
          case 'cal-set': calSet(b.dataset.k, b.dataset.v); break;
          case 'cal-allday': { var fs = $('#cal-start'), fe = $('#cal-end'); if (fs) fs.value = ''; if (fe) fe.value = ''; calRefresh('#cal-start'); break; }
          case 'cal-del': calDelete(); break;
        }
      });
      calView.addEventListener('submit', function (e) { if (e.target.id !== 'cal-form') return; e.preventDefault(); calSave(); });
      calView.addEventListener('change', function (e) {
        var t = e.target; if (!t.closest('#cal-form')) return;
        if (t.name === 'ly' || t.name === 'lm' || t.name === 'ld' || t.name === 'leap') calRefresh('#cal-form [name="' + t.name + '"]');
        else if (t.name === 'start' || t.name === 'end') { var ad = calView.querySelector('[data-action="cal-allday"]'); if (ad) ad.disabled = !($('#cal-start').value || $('#cal-end').value); }
      });
      var cmod = $('#cal-modal');
      if (cmod) cmod.addEventListener('click', function (e) { if (e.target === cmod) calClose(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && calOpenState) { e.preventDefault(); calClose(); } });
    }

    bindYun();
    // 용품 관리 (진열장)
    var suView = $('#view-supplies');
    if (suView) {
      suView.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-action]'); if (!b) return;
        switch (b.dataset.action) {
          case 'su-new': suOpen(null); break;
          case 'su-edit': suOpen(b.dataset.id); break;
          case 'su-close': suClose(); break;
          case 'su-per': { var d = suReadForm(); if (!d) break; d.custom = false; d.pu = b.dataset.u; d.pn = parseInt(b.dataset.n, 10); suRerender('[data-action="su-per"][data-u="' + d.pu + '"][data-n="' + d.pn + '"]'); break; }
          case 'su-per-custom': { var dc = suReadForm(); if (!dc) break; dc.custom = true; suRerender('#su-pn'); break; }
          case 'su-replace': suSave(true); break;
          case 'su-del': suDelete(); break;
          case 'su-settings': setView('settings', 'mamibag'); { var sw = $('#supply-warn'); if (sw) { sw.scrollIntoView({ block: 'center' }); sw.focus({ preventScroll: true }); } } break;
        }
      });
      suView.addEventListener('submit', function (e) { if (e.target.id !== 'su-form') return; e.preventDefault(); suSave(false); });
      suView.addEventListener('input', function (e) { if (e.target.closest('#su-form')) suRefresh(); });
      suView.addEventListener('change', function (e) {
        if (e.target.id === 'su-pu') { var d = suReadForm(); if (d && d.pu === 'm' && d.pn > 60) d.pn = 60; suRerender('#su-pu'); return; }
        if (e.target.closest('#su-form')) suRefresh();
      });
      var smod = $('#su-modal');
      if (smod) smod.addEventListener('click', function (e) { if (e.target === smod) suClose(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && suOpenState) { e.preventDefault(); suClose(); } });
    }

    // 가계부
    var ledgerView = $('#view-ledger');
    if (ledgerView) {
      ledgerView.addEventListener('click', function (e) {
        // 길게 눌러 편집을 연 직후 손을 떼며 생기는 클릭은 버린다(그 자리에 새로 그려진 버튼이 눌리지 않게)
        if (ui.lcLongAt && Date.now() - ui.lcLongAt < 900) { ui.lcLongAt = 0; e.preventDefault(); return; }
        var b = e.target.closest('[data-action]');
        if (!b) return;
        if (/^lm-/.test(b.dataset.action || '') && lmClick(b)) return;
        switch (b.dataset.action) {
          case 'ledger-month': {
            var by = parseInt(b.dataset.by, 10);
            ui.ledgerCatDetail = null;
            ui.ledgerMonth = by ? shiftMonth(ledgerMonth(), by) : currentMonth();
            renderLedger();
            var again = ledgerView.querySelector('[data-action="ledger-month"][data-by="' + b.dataset.by + '"]');
            if (again) again.focus({ preventScroll: true });
            break;
          }
          case 'rp-copy': copyText(b.dataset.text, b.dataset.label); break;
          case 'rp-push-on': pushEnable(); break;
          case 'rp-push-off': pushDisable(); break;
          case 'ledger-find': // 어느 탭에서든 돋보기 → 내역 탭의 검색 칸으로 바로
            ui.ledgerTab = 'list'; renderLedger();
            var sf = $('#ledger-search'); if (sf) { sf.scrollIntoView({ block: 'center', behavior: 'smooth' }); sf.focus({ preventScroll: true }); }
            break;
          case 'ledger-tab': ui.ledgerTab = b.dataset.tab; renderLedger(); var tb = ledgerView.querySelector('[data-action="ledger-tab"][data-tab="' + b.dataset.tab + '"]'); if (tb) tb.focus({ preventScroll: true }); break;
          case 'rec-add': ui.ledgerPresetRep = 'm'; openLedgerForm(null); break;
          case 'rec-edit': ui.recEdit = b.dataset.id; renderLedger(); var rf = ledgerView.querySelector('.rec-form input[name="text"]'); if (rf) rf.focus(); break;
          case 'rec-cancel': ui.recEdit = null; renderLedger(); break;
          case 'rec-del': {
            var rid = b.dataset.id, beforeR = (state.ledgerRecs || []).slice(), rr = beforeR.filter(function (x) { return x.id === rid; })[0];
            if (!rr || !window.confirm('‘' + (rr.text || rr.cat) + '’ 반복을 그만할까요? 이미 기록된 것은 그대로 남아요.')) break;
            state.ledgerRecs = beforeR.filter(function (x) { return x.id !== rid; }); commit();
            act('ledger', '반복 그만: ' + (rr.text || rr.cat));
            showToast('반복을 그만했어요.', function () { state.ledgerRecs = beforeR; commit(); });
            break;
          }
          case 'inst-payoff': {
            var ip = (state.ledgerInst || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!ip) break;
            var paidI = 0; state.ledger.forEach(function (x) { if (x.inst === ip.id) paidI += x.amount; });
            var restI = ip.total - paidI;
            if (restI <= 0 || !window.confirm('남은 ' + formatWon(restI) + '을 오늘 한 번에 갚은 것으로 기록할까요?')) break;
            state.ledger.push({ id: 'i' + ip.id + '_end', date: todayStamp(), type: 'out', amount: restI, cat: ip.cat, text: (ip.text + ' (남은 할부 한 번에)').slice(0, LEDGER_TEXT_MAX), who: ip.who, pay: ip.pay, t: Date.now(), src: '', rec: '', inst: ip.id });
            ip.closed = true; commit(); act('ledger', '할부 완납: ' + ip.text); showToast('남은 할부를 기록하고 끝냈어요.');
            break;
          }
          case 'inst-del': {
            var dp = (state.ledgerInst || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!dp) break;
            var nI = state.ledger.filter(function (x) { return x.inst === dp.id; }).length;
            if (!window.confirm('‘' + dp.text + '’ 할부를 지울까요?' + (nI ? ' 이미 기록된 ' + nI + '건도 같이 지워요.' : ''))) break;
            var beforeI = state.ledgerInst.slice(), removedI = state.ledger.filter(function (x) { return x.inst === dp.id; });
            state.ledgerInst = beforeI.filter(function (x) { return x !== dp; }); state.ledger = state.ledger.filter(function (x) { return x.inst !== dp.id; });
            commit(); act('ledger', '할부 삭제: ' + dp.text);
            showToast('할부를 지웠어요.', function () { state.ledgerInst = beforeI; state.ledger = state.ledger.concat(removedI); commit(); });
            break;
          }
          case 'ledger-cat-detail':
            ui.ledgerCatDetail = { month: ledgerMonth(), cat: b.dataset.cat };
            $('#lg-results').innerHTML = ledgerResultsHtml(ledgerMonth());
            $('#ledger-list-title').focus();
            break;
          case 'ledger-cat-reset': {
            var category = ui.ledgerCatDetail && ui.ledgerCatDetail.cat;
            ui.ledgerCatDetail = null;
            $('#lg-results').innerHTML = ledgerResultsHtml(ledgerMonth());
            var trigger = Array.prototype.find.call(ledgerView.querySelectorAll('.ledger-legend__detail'), function (btn) {
              return btn.dataset.cat === category;
            });
            if (trigger) trigger.focus();
            else $('#ledger-search').focus();
            break;
          }
          case 'cb-edit': ui.cbEdit = b.dataset.id; renderLedger(); var ci = $('#cb-in'); if (ci) ci.focus(); break;
          case 'cb-cancel': ui.cbEdit = null; renderLedger(); break;
          case 'cb-clear': { var cf = b.closest('form'); if (cf) saveCatBudget(cf, true); break; }
          case 'rp-allcats': ui.rpAllCats = !ui.rpAllCats; renderLedger(); break;
          case 'ledger-goto': ui.ledgerMonth = b.dataset.month; renderLedger(); var gb = ledgerView.querySelector('[data-action="ledger-goto"][data-month="' + b.dataset.month + '"]'); if (gb) gb.focus({ preventScroll: true }); break;
          case 'ledger-day': ui.ledgerDay = b.dataset.date; renderLedger(); var db = ledgerView.querySelector('[data-action="ledger-day"][data-date="' + b.dataset.date + '"]'); if (db) db.focus({ preventScroll: true }); break;
          case 'ledger-new': { // 아래 '기록' 버튼도 달력에서 골라 둔 날짜를 기본값으로
            var nd = b.dataset.date || '';
            if (!nd && ['list', 'plan', 'report', 'memo'].indexOf(ui.ledgerTab) === -1) nd = ledgerDay(ledgerMonth());
            openLedgerForm(null, nd); break;
          }
          case 'ledger-edit': openLedgerForm(b.dataset.id); break;
          case 'ledger-close': closeLedgerForm(); break;
          case 'ledger-delete': {
            var de = findEntry(ui.ledgerForm);
            if (de && window.confirm('‘' + (de.text || de.cat) + ' ' + formatWon(de.amount) + '’ 기록을 지울까요?')) deleteLedgerEntry(de.id);
            break;
          }
          case 'ledger-budget-edit': ui.budgetEdit = true; renderLedger(); var bi = $('#ledger-budget-input'); if (bi) bi.focus(); break;
          case 'ledger-budget-cancel': ui.budgetEdit = false; renderLedger(); break;
          case 'ledger-budget-clear': saveBudget(true); break;
          // 자주 쓰는 내역
          case 'lf-use': lfUse(b.dataset.id); break;
          case 'lf-save': lfSave(); break;
          case 'lf-edit': ui.lfEdit = !ui.lfEdit; $('#lf-box').innerHTML = ledgerFavRow(); break;
          case 'lf-del': {
            var fid = b.dataset.id, beforeF = (state.ledgerFavs || []).slice();
            state.ledgerFavs = beforeF.filter(function (x) { return x.id !== fid; });
            if (!state.ledgerFavs.length) ui.lfEdit = false;
            commit(); $('#lf-box').innerHTML = ledgerFavRow();
            showToast('자주 쓰는 내역에서 뺐어요.', function () { state.ledgerFavs = beforeF; commit(); var bx = $('#lf-box'); if (bx) bx.innerHTML = ledgerFavRow(); });
            break;
          }
          // 분류·결제 편집
          case 'lc-open': openLcEditor(!!$('#ledger-form'), b.dataset.new ? 'new' : null); break;
          case 'lc-back': lcBack(); break;
          case 'lc-tab': ui.lcTab = b.dataset.tab; ui.lcEdit = null; ui.lcDel = null; lcRerender('[data-action="lc-tab"][data-tab="' + b.dataset.tab + '"]'); break;
          case 'lc-edit': ui.lcEdit = b.dataset.id; ui.lcDel = null; lcRerender('.lc-form input[name="name"]'); break;
          case 'lc-cancel': ui.lcEdit = null; lcRerender('#lc-title'); break;
          case 'lc-move': lcMove(b.dataset.id, parseInt(b.dataset.by, 10)); break;
          case 'lc-del': {
            var dc = ledgerCats().filter(function (x) { return x.id === b.dataset.id; })[0];
            if (!dc) break;
            if (!lcCount(dc)) lcDelete(dc.id, '');
            else { ui.lcDel = dc.id; ui.lcEdit = null; lcRerender('#lc-del-to'); }
            break;
          }
          case 'lc-del-cancel': ui.lcDel = null; lcRerender('#lc-title'); break;
          case 'lc-del-go': lcDelete(b.dataset.id, $('#lc-del-to').value); break;
          case 'lp-add': {
            var kind = b.dataset.kind === 'who' ? 'who' : 'pay', pn = lpAdd(kind);
            if (pn && $('#ledger-form')) {
              var chips = $(kind === 'who' ? '#ledger-who-chips' : '#ledger-pay-chips'), ex = chips.querySelector('input[name="' + kind + '"][value="' + cssEsc(pn) + '"]');
              if (ex) ex.checked = true;
              else if (kind === 'who') { var together = chips.querySelector('input[name="who"][value=""]'); (together ? together.closest('label') : b).insertAdjacentHTML('beforebegin', ledgerChips('who', [pn], pn)); }
              else b.insertAdjacentHTML('beforebegin', ledgerChips('pay', [pn], pn));
            } else if (ui.ledgerForm === 'cats') lcRerender('#lc-title');
            break;
          }
          case 'lp-rename': lpRename(b.dataset.kind, parseInt(b.dataset.i, 10)); break;
          case 'lp-del': lpDel(b.dataset.kind, parseInt(b.dataset.i, 10)); break;
          case 'lp-move': lpMove(b.dataset.kind, parseInt(b.dataset.i, 10), parseInt(b.dataset.by, 10)); break;
          // CSV 가져오기
          case 'ledger-import': openImport(); break;
          case 'imp-go': runImport(); break;
          case 'imp-reset': ui.imp = null; renderLedgerSheet(true); break;
          case 'sq-preview': sqBuild(); renderLedgerSheet(true); var it = $('#imp-title'); if (it) it.focus({ preventScroll: true }); break;
          case 'sq-back': if (ui.imp && ui.imp.sq) { ui.imp = { fileName: ui.imp.fileName, sq: ui.imp.sq }; renderLedgerSheet(true); } break;
          case 'imp-undo': undoImport(b.dataset.src); break;
        }
      });
      ledgerView.addEventListener('submit', function (e) {
        if (e.target.id === 'ledger-form') { e.preventDefault(); submitLedgerForm(e.target); }
        else if (e.target.matches('.lc-form')) { e.preventDefault(); submitLcForm(e.target); }
        else if (e.target.matches('.rec-form')) { e.preventDefault(); submitRecForm(e.target); }
        else if (e.target.matches('.cb-form, .cb-add-form')) {
          e.preventDefault();
          saveCatBudget(e.target);
        }
        else if (e.target.dataset.action === 'ledger-budget') { e.preventDefault(); saveBudget(); }
        else if (e.target.matches('.lm-form')) { e.preventDefault(); lmSaveMemo(e.target); }
        else if (e.target.matches('.lm-iform')) { e.preventDefault(); lmSaveItem(e.target); }
      });
      ledgerView.addEventListener('change', function (e) {
        if (e.target.id === 'ledger-csv') { var file = e.target.files && e.target.files[0]; if (file) readImportFile(file); e.target.value = ''; return; }
        if (ui.imp && ui.imp.sq && e.target.dataset.sq) {
          var fld = e.target.dataset.sq;
          if (fld === 'table') sqSetTable(e.target.value); else { ui.imp.sq.map[fld] = e.target.value; if (fld === 'type') ui.imp.sq.typeVals = {}; sqRefresh(); }
          renderLedgerSheet(true); var again = $('#sq-' + fld); if (again) again.focus({ preventScroll: true }); return;
        }
        if (ui.imp && ui.imp.sq && e.target.hasAttribute('data-sqt')) { ui.imp.sq.typeVals[e.target.getAttribute('data-sqt')] = e.target.value; return; }
        if (ui.imp && e.target.dataset.impRange) {
          var f2 = $('#imp-from').value, t2 = $('#imp-to').value;
          impRange(f2, t2); renderLedgerSheet(true); var rf = $('#imp-' + e.target.dataset.impRange); if (rf) rf.focus({ preventScroll: true }); return;
        }
        if (ui.imp && e.target.name === 'impcat') { ui.imp.catMode = e.target.value; return; }
        if (ui.imp && e.target.name === 'impwho') { ui.imp.who = e.target.value; return; }
        if (e.target.id === 'ledger-rep' && e.target.value) { var ie = $('#ledger-inst'); if (ie) ie.value = '1'; return; }
        if (e.target.id === 'ledger-inst' && e.target.value !== '1') { var re2 = $('#ledger-rep'); if (re2) re2.value = ''; return; }
        if (e.target.name !== 'type' || !e.target.closest('#ledger-form')) return;
        ui.ledgerType = e.target.value;
        var ie2 = $('#ledger-inst'); if (ie2) { ie2.disabled = ui.ledgerType !== 'out'; if (ie2.disabled) ie2.value = '1'; }
        var grid = $('#ledger-cat-grid');
        if (grid) grid.innerHTML = ledgerCatGrid(ui.ledgerType, '');
        var pc = $('#ledger-pay-chips');
        if (pc) {
          var cur = pc.querySelector('input[name="pay"]:checked'), pv = cur ? cur.value : '', ps = paysFor(ui.ledgerType);
          if (pv && ps.indexOf(pv) === -1) { if (ui.ledgerType === 'in' && isCreditCard(pv)) pv = ps[0] || ''; else ps.push(pv); }
          pc.innerHTML = ledgerPayChipsHtml(ps, pv);
        }
      });
      ledgerView.addEventListener('input', function (e) {
        if (e.target.hasAttribute('data-price-input') && !e.isComposing) formatPriceInput(e.target);
        if (e.target.id === 'ledger-search') {
          ui.ledgerCatDetail = null;
          ui.ledgerQuery = e.target.value;
          var res = $('#lg-results'); if (res) res.innerHTML = ledgerResultsHtml(ledgerMonth());
        }
      });
      // 분류를 길게 누르면 그 분류 고치기
      var lcTimer = null, lcStart = null;
      ledgerView.addEventListener('pointerdown', function (e) {
        var opt = e.target.closest('.lc-opt[data-cat-id]'); if (!opt) return;
        lcStart = { x: e.clientX, y: e.clientY };
        clearTimeout(lcTimer);
        lcTimer = setTimeout(function () { ui.lcLongAt = Date.now(); openLcEditor(true, opt.dataset.catId); }, 550);
      });
      ledgerView.addEventListener('pointermove', function (e) { if (lcStart && Math.abs(e.clientX - lcStart.x) + Math.abs(e.clientY - lcStart.y) > 10) { clearTimeout(lcTimer); lcStart = null; } });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { ledgerView.addEventListener(t, function () { clearTimeout(lcTimer); lcStart = null; }); });
      ledgerView.addEventListener('contextmenu', function (e) { if (e.target.closest('.lc-opt')) e.preventDefault(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && ui.ledgerForm && ui.view === 'ledger') { e.preventDefault(); closeLedgerForm(); }
      });
      // 화면 키보드가 올라오면 그 높이만큼 시트를 올린다(iOS는 화면 크기가 줄지 않음)
      if (window.visualViewport) {
        var lastKb = -1, lastZoomed = false, lastShift = -1, lastKbOpen = false;
        var isEditable = function (el) { return !!el && !el.readOnly && !el.disabled && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|file|color)$/.test(el.type))); };
        var setKb = function () {
          var vv = window.visualViewport;
          var zoomed = vv.scale > 1.05;
          if (zoomed !== lastZoomed) { lastZoomed = zoomed; document.body.classList.toggle('is-zoomed', zoomed); }
          var kb = zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
          if (kb !== lastKb) { lastKb = kb; document.documentElement.style.setProperty('--kb', kb + 'px'); }
          // 화면 키보드가 떠 있는 동안엔 하단 탭바를 숨긴다(iOS는 탭바를 키보드 위 화면 중간에 띄움)
          var kbOpen = !zoomed && isEditable(document.activeElement) && window.innerHeight - vv.height > 120;
          if (kbOpen !== lastKbOpen) { lastKbOpen = kbOpen; document.body.classList.toggle('kb-open', kbOpen); }
          // 키보드가 닫혔는데 보이는 화면이 아래로 밀려 있으면(iOS 버그) 그만큼 고정 요소를 내린다
          // 안전장치: 보정은 밀린 양(offsetTop)을 넘지 않고, 화면 높이의 절반을 넘지 않는다 → 값이 이상해도 탭바가 화면 밖으로 사라지지 않음
          var shift = (zoomed || kbOpen) ? 0 : Math.round(vv.offsetTop + Math.min(vv.height, window.innerHeight) - window.innerHeight);
          shift = Math.min(shift, Math.round(vv.offsetTop), Math.round(window.innerHeight * 0.5));
          if (!(shift >= 2)) shift = 0;
          if (shift !== lastShift) { lastShift = shift; document.documentElement.style.setProperty('--vv-shift', shift + 'px'); }
        };
        window.visualViewport.addEventListener('resize', setKb);
        window.visualViewport.addEventListener('scroll', setKb);
        var kbRaf = 0;
        window.addEventListener('scroll', function () { if (!kbRaf) kbRaf = requestAnimationFrame(function () { kbRaf = 0; setKb(); }); }, { passive: true });
        document.addEventListener('focusin', function () { setTimeout(setKb, 0); });
        document.addEventListener('focusout', function () {
          setTimeout(setKb, 0);
          // 키보드가 내려간 뒤 한 번 더 확인하고, 밀려 있으면 제자리 스크롤로 iOS에 위치를 다시 계산하게 한다
          setTimeout(function () { setKb(); if (lastShift > 0) { window.scrollTo(window.scrollX, window.scrollY); setKb(); } }, 450);
        });
        setKb();
      }
    }

    // 메모: 목록 → 상세(읽기/수정), 댓글·좋아요·즐겨찾기
    var memosView = $('#view-memos');
    if (memosView) {
      memosView.addEventListener('input', function (e) {
        if (e.target.id === 'memo-edit-input') { ui.memoDraft = e.target.value; persistDraftSoon(); }
        else if (e.target.id === 'memo-comment-input') ui.commentDraft = e.target.value;
      });
      memosView.addEventListener('submit', function (e) {
        var f = e.target.closest('form[data-action="memo-comment"]'); if (!f) return;
        e.preventDefault();
        if (addMemoComment(ui.memoOpen, $('#memo-comment-input').value)) { var ci = $('#memo-comment-input'); if (ci) ci.focus(); }
      });
      memosView.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-action]'); if (!b) return;
        var card = b.closest('[data-memo-id]');
        var id = card ? card.dataset.memoId : ui.memoOpen;
        switch (b.dataset.action) {
          case 'new-memo': newMemo(); break;
          case 'memo-open': openMemo(id); break;
          case 'memo-back': {
            var was = ui.memoOpen, fromArchive = ui.detailFrom === 'archive';
            closeMemo(); ui.detailFrom = null;
            if (fromArchive) { setView('settings'); var ab = document.querySelector('[data-focus-key="arch:memo:' + was + '"]'); if (ab) { ab.focus(); ab.scrollIntoView({ block: 'center' }); } break; }
            renderMemo(); window.scrollTo(0, 0); var back = document.querySelector('[data-focus-key="memo-open:' + was + '"]'); if (back) back.focus(); break;
          }
          case 'memo-fav': if (id && id !== 'new') toggleMemoFav(id); break;
          case 'memo-edit': { var m = findMemo(id); if (!m) break; ui.memoEdit = true; ui.memoDraft = m.text; renderMemo(); var ta = $('#memo-edit-input'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } break; }
          case 'memo-save': {
            var sm = ui.memoOpen !== 'new' ? findMemo(ui.memoOpen) : null;
            if (!String(ui.memoDraft).trim() && !(sm && sm.tables.length)) { showToast('내용을 입력하세요.'); var t2 = $('#memo-edit-input'); if (t2) t2.focus(); break; }
            if (!saveMemoEdit(false)) renderMemo();
            break;
          }
          case 'memo-cancel': {
            if (ui.memoOpen === 'new') { ui.memoOpen = null; }
            ui.memoEdit = false; ui.memoDraft = ''; renderMemo(); saveUiPrefs();
            break;
          }
          case 'memo-delete': deleteMemo(id); break;
          case 'memo-like': toggleMemoLike(id); break;
          case 'memo-comment-del': deleteMemoComment(ui.memoOpen, b.closest('[data-comment-id]').dataset.commentId); break;
          case 'table-add': addMemoTable(ui.memoOpen); break;
          case 'table-row-add': case 'table-col-add': case 'table-row-del': case 'table-col-del': case 'table-del':
            tableAction(ui.memoOpen, b.closest('[data-table-id]').dataset.tableId, b.dataset.action); break;
        }
      });
      // 표: 칸 선택 표시, 칸에서 나갈 때 저장, 붙여넣기는 글자만
      var cellInfo = function (el) { var t = el.closest('[data-table-id]'); return { tid: t.dataset.tableId, r: Number(el.dataset.r), c: Number(el.dataset.c) }; };
      memosView.addEventListener('focusin', function (e) {
        var cell = e.target.closest ? e.target.closest('.mtable__cell') : null; if (!cell) return;
        var ci = cellInfo(cell);
        ui.tableSel = { t: ci.tid, r: ci.r, c: ci.c };
        Array.prototype.forEach.call(memosView.querySelectorAll('.mtable td.is-sel'), function (td) { td.classList.remove('is-sel'); });
        cell.parentNode.classList.add('is-sel');
      });
      memosView.addEventListener('focusout', function (e) {
        var cell = e.target.closest ? e.target.closest('.mtable__cell') : null; if (!cell || !ui.memoOpen) return;
        var ci = cellInfo(cell);
        saveTableCell(ui.memoOpen, ci.tid, ci.r, ci.c, cell.innerText);
      });
      memosView.addEventListener('paste', function (e) {
        var cell = e.target.closest ? e.target.closest('.mtable__cell') : null; if (!cell) return;
        e.preventDefault();
        var txt = (e.clipboardData || window.clipboardData).getData('text').replace(/\r\n?/g, '\n');
        if (document.queryCommandSupported && document.queryCommandSupported('insertText')) document.execCommand('insertText', false, txt);
        else cell.textContent += txt;
      });
      // 표: 선을 끌어 열 너비 / 행 높이 조절 (마우스·터치 공통)
      var gripDrag = null;
      memosView.addEventListener('pointerdown', function (e) {
        var g = e.target.closest ? e.target.closest('[data-grip]') : null; if (!g || !ui.memoOpen) return;
        var tEl = g.closest('[data-table-id]'); var m = findMemo(ui.memoOpen); var t = m && findTable(m, tEl.dataset.tableId); if (!t) return;
        e.preventDefault();
        if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('mtable__cell')) document.activeElement.blur();
        var isCol = g.dataset.grip === 'col', i = Number(g.dataset.i);
        gripDrag = { isCol: isCol, i: i, t: t, m: m, el: tEl, start: isCol ? e.clientX : e.clientY, size: isCol ? t.cols[i] : t.rowH[i], now: isCol ? t.cols[i] : t.rowH[i], pointerId: e.pointerId, grip: g };
        tEl.classList.add(isCol ? 'is-col-resizing' : 'is-row-resizing');
        try { g.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      memosView.addEventListener('pointermove', function (e) {
        if (!gripDrag || e.pointerId !== gripDrag.pointerId) return;
        e.preventDefault();
        var d = (gripDrag.isCol ? e.clientX : e.clientY) - gripDrag.start;
        if (gripDrag.isCol) {
          var w = Math.max(COL_W_MIN, Math.min(COL_W_MAX, Math.round(gripDrag.size + d)));
          gripDrag.now = w;
          var cols = gripDrag.el.querySelectorAll('col'); if (cols[gripDrag.i]) cols[gripDrag.i].style.width = w + 'px';
          var total = gripDrag.t.cols.reduce(function (a, b, k) { return a + (k === gripDrag.i ? w : b); }, 0);
          gripDrag.el.querySelector('table').style.width = total + 'px';
        } else {
          var hgt = Math.max(ROW_H_MIN, Math.min(ROW_H_MAX, Math.round(gripDrag.size + d)));
          gripDrag.now = hgt;
          var tr = gripDrag.el.querySelectorAll('tr')[gripDrag.i];
          if (tr) Array.prototype.forEach.call(tr.querySelectorAll('.mtable__cell'), function (c) { c.style.minHeight = hgt + 'px'; });
        }
      });
      var endGrip = function (e) {
        if (!gripDrag || (e && e.pointerId !== gripDrag.pointerId)) return;
        var g = gripDrag; gripDrag = null;
        g.el.classList.remove('is-col-resizing', 'is-row-resizing');
        try { g.grip.releasePointerCapture(g.pointerId); } catch (err) { /* ignore */ }
        if (g.now === g.size) return;
        if (g.isCol) g.t.cols[g.i] = g.now; else g.t.rowH[g.i] = g.now;
        touchMemo(g.m); saveState();
      };
      memosView.addEventListener('pointerup', endGrip);
      memosView.addEventListener('pointercancel', endGrip);
      memosView.addEventListener('touchmove', function (e) { if (gripDrag) e.preventDefault(); }, { passive: false });
      // 앱 전환·화면 끔·탭 닫기: 적던 메모를 잃지 않도록 저장
      var flushMemoDraft = function () {
        var ae = document.activeElement;
        if (ae && ae.classList && ae.classList.contains('mtable__cell') && ui.memoOpen) { var fi = cellInfo(ae); saveTableCell(ui.memoOpen, fi.tid, fi.r, fi.c, ae.innerText); }
        if (ui.memoEdit && String(ui.memoDraft).trim()) saveMemoEdit(true, true); // 저장은 하되 편집 화면은 유지
        saveUiPrefs();
      };
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { flushMemoDraft(); syncNoteDraftFromDom(); saveUiPrefs(); } });
      window.addEventListener('pagehide', function () { flushMemoDraft(); syncNoteDraftFromDom(); saveUiPrefs(); });
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-action="open-memos"], [data-action="new-memo-home"], [data-action="open-memo"]');
      if (!t) return;
      if (t.dataset.action === 'new-memo-home') { newMemo(); return; }
      if (t.dataset.action === 'open-memo') { openMemo(t.dataset.memoId); return; }
      closeMemo(); setView('memos'); renderMemo();
    });

    // 설정
    var dnInput = $('#device-name');
    if (dnInput) dnInput.addEventListener('change', function () { ui.deviceName = dnInput.value.trim().slice(0, 12); saveUiPrefs(); renderArchive(); showToast('이름을 저장했습니다.'); });
    var ddInput = $('#due-date');
    if (ddInput) ddInput.addEventListener('change', function () {
      var v = ddInput.value; if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = '';
      if (v === (state.dueDate || '')) return;
      state.dueDate = v; commit(); act('due', v ? '출산 예정일을 ' + formatNoteDate(v) + '로 설정' : '출산 예정일 지움');
      showToast(v ? '출산 예정일을 저장했습니다. ' + ddayText(v) : '출산 예정일을 지웠습니다.');
    });
    var wbInput = $('#week-base');
    if (wbInput) wbInput.addEventListener('change', function () {
      var v = wbInput.value; if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = '';
      if (v === (state.weekBase || '')) return;
      state.weekBase = v; commit(); act('due', v ? '임신 주수 기준일(40주)을 ' + formatNoteDate(v) + '로 설정' : '임신 주수 기준일 지움');
      showToast(v ? '임신 주수 기준일을 저장했습니다.' : '주수는 출산 예정일 기준으로 계산합니다.');
    });
    var anInput = $('#anniversary');
    if (anInput) anInput.addEventListener('change', function () {
      var v = anInput.value; if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = '';
      if (v === (state.anniversary || '')) return;
      state.anniversary = v; commit(); act('due', v ? '결혼기념일을 ' + formatNoteDate(v) + '로 설정' : '결혼기념일 지움');
      showToast(v ? '결혼기념일을 저장했습니다.' : '결혼기념일을 지웠습니다.');
    });
    var swInput = $('#supply-warn');
    if (swInput) swInput.addEventListener('change', function () {
      var raw = parseInt(swInput.value, 10);
      if (!isFinite(raw)) { swInput.value = suWarn(); return; }
      var v = normalizeSupplyWarn(raw); swInput.value = v;
      if (v === suWarn()) return;
      state.supplyWarn = v; commit(); act('supplies', '용품 곧 교체 기준: ' + v + '일 전');
      showToast('버리는 날 ' + v + '일 전부터 ‘곧 교체’로 표시해요.');
    });
    var trInput = $('#toast-remote');
    if (trInput) trInput.addEventListener('change', function () { ui.toastRemote = trInput.checked; saveUiPrefs(); });

    // 태어난 날 (성장 기록·육아 일지 공통)
    document.addEventListener('submit', function (e) {
      var bf = e.target.closest && e.target.closest('form[data-birth-form]'); if (!bf) return;
      e.preventDefault(); saveBirthDate(bf);
    });
    // 예방접종
    var vxView = $('#view-vaccine');
    if (vxView) {
      vxView.addEventListener('click', function (e) {
        var mm = $('#vx-modal');
        if (e.target === mm) { closeVxSheet(); return; }
        var b = e.target.closest('button[data-action]'); if (!b) return;
        switch (b.dataset.action) {
          case 'vx-cell': openVxSheet(b.dataset.ids.split(',')); break;
          case 'vx-info': openVxInfo(b.dataset.vac); break;
          case 'vx-group': openVxSheet(vxDosesIn(Number(b.dataset.g), true).filter(function (d) { return !vxRec(d.id); }).map(function (d) { return d.id; })); break;
          case 'vx-close': closeVxSheet(); break;
          case 'vx-past': ui.vxPastOpen = !ui.vxPastOpen; renderVaccine(); break;
          case 'vx-toggle': {
            var id = b.dataset.id, r = vxRec(id);
            if (r) { openVxSheet([id]); break; }
            state.vaccines.push({ id: id, date: todayStamp(), place: vxLastPlace(), who: myName() }); commit();
            act('vaccine', '예방접종 기록: ' + vxName(VX_DOSE_MAP[id]));
            showToast('💉 ' + vxName(VX_DOSE_MAP[id]) + ' 오늘 맞힘으로 기록 · 날짜는 눌러서 바꿀 수 있어요', function () { state.vaccines = state.vaccines.filter(function (x) { return x.id !== id; }); commit(); showToast('기록을 취소했어요.'); });
            break;
          }
          case 'vx-clear': {
            var ids = (ui.vxSheet || []).slice();
            var removed = state.vaccines.filter(function (x) { return ids.indexOf(x.id) !== -1; });
            state.vaccines = state.vaccines.filter(function (x) { return ids.indexOf(x.id) === -1; });
            closeVxSheet(); commit();
            showToast('접종 기록을 지웠어요.', function () { state.vaccines = state.vaccines.concat(removed); commit(); showToast('되돌렸어요.'); });
            break;
          }
        }
      });
      vxView.addEventListener('submit', function (e) { var f = e.target.closest('form[data-vx-form]'); if (!f) return; e.preventDefault(); saveVxSheet(f); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (ui.vxSheet || ui.vxInfo)) { e.preventDefault(); closeVxSheet(); } });
    }
    // 수유 분석
    var faView = $('#view-feeding');
    if (faView) {
      faView.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-action]'); if (!b) return;
        switch (b.dataset.action) {
          case 'fa-range': ui.faRange = parseInt(b.dataset.n, 10) || 7; renderFeeding(); var rb = faView.querySelector('[data-action="fa-range"][data-n="' + ui.faRange + '"]'); if (rb) rb.focus({ preventScroll: true }); break;
          case 'fa-plan-edit': ui.faPlanEdit = true; renderFeeding(); var pi = $('#fa-plan-ml'); if (pi) pi.focus(); break;
          case 'fa-plan-cancel': ui.faPlanEdit = false; renderFeeding(); break;
          case 'fa-plan-clear': { var was = state.feedPlan; state.feedPlan = null; commit(); showToast('의료진 지침을 지웠어요. 다시 몸무게로 계산해요.', function () { state.feedPlan = was; commit(); }); break; }
        }
      });
      faView.addEventListener('submit', function (e) { var f = e.target.closest('form[data-fa-plan]'); if (!f) return; e.preventDefault(); saveFeedPlan(f); });
      setInterval(function () { if (ui.view === 'feeding' && !isTyping() && document.visibilityState === 'visible') renderFeeding(); }, 60000);
    }
    // 성장 기록
    var grView = $('#view-growth');
    if (grView) {
      grView.addEventListener('click', function (e) {
        if (e.target.closest('#gr-add-btn')) { ui.grForm = 'new'; renderGrowth(); var f = document.querySelector('[data-focus-key="gr-weight:new"]'); if (f) f.focus(); return; }
        var b = e.target.closest('button[data-action]'); if (!b) return;
        switch (b.dataset.action) {
          case 'gr-edit': ui.grForm = b.dataset.id; renderGrowth(); var ef = document.querySelector('[data-focus-key="gr-weight:' + b.dataset.id + '"]'); if (ef) ef.focus(); break;
          case 'gr-cancel': ui.grForm = null; renderGrowth(); break;
          case 'gr-del': {
            var id = ui.grForm, idx = -1; for (var i = 0; i < state.growth.length; i++) if (state.growth[i].id === id) idx = i;
            if (idx === -1) break;
            var g = state.growth.splice(idx, 1)[0]; ui.grForm = null; commit(); act('growth', '성장 기록 삭제: ' + g.date);
            showToast('기록을 삭제했어요.', function () { state.growth.push(g); commit(); showToast('삭제를 취소했어요.'); });
            break;
          }
          case 'gr-birth-edit': { var old = state.birthDate; var v = window.prompt('태어난 날 (예: 2026-11-20)', old || ''); if (v === null) break; v = v.trim(); if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { showToast('2026-11-20처럼 적어 주세요.'); break; } state.birthDate = v; commit(); break; }
        }
      });
      grView.addEventListener('submit', function (e) { var f = e.target.closest('form[data-gr-form]'); if (!f) return; e.preventDefault(); submitGrowth(f); });
    }
    // 육아 일지
    var blView = $('#view-babylog');
    if (blView) {
      blView.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-action]'); if (!b) return;
        switch (b.dataset.action) {
          case 'bl-log': blLog(b.dataset.kind); break;
          case 'bl-today': ui.logDay = ''; ui.blEdit = null; ui.blSel = {}; ui.blSelect = false; renderBabyLog(); break;
          case 'bl-edit': ui.blEdit = b.dataset.id; renderBabyLog(); var df = document.querySelector('[data-focus-key="bl-detail:' + b.dataset.id + '"]'); if (df) df.focus(); break;
          case 'bl-cancel': { var was = ui.blEdit; ui.blEdit = null; renderBabyLog(); var bk = document.querySelector('[data-focus-key="bl-row:' + was + '"]'); if (bk) bk.focus(); break; }
          case 'bl-quick': {
            var qf = b.closest('form'), inp = qf.elements.detail, qk = BL_KINDS[qf.dataset.kind];
            if (inp) {
              var qs = (qk ? qk.quick : []).slice().sort(function (x, y) { return y.length - x.length; }).map(function (q) { return q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
              var cur = qs.length ? inp.value.replace(new RegExp('^(' + qs.join('|') + ')\\s*'), '') : inp.value;
              if (qf.dataset.kind === 'formula') cur = cur.replace(/^\d{1,4}\s*/, '');
              inp.value = b.dataset.val + (cur ? ' ' + cur : ' '); inp.focus();
            }
            break;
          }
          case 'bl-sel-on': ui.blSelect = true; ui.blSel = {}; ui.blEdit = null; renderBabyLog(); { var so = document.querySelector('[data-focus-key="bl-sel-off"]'); if (so) so.focus(); } break;
          case 'bl-sel-off': ui.blSelect = false; ui.blSel = {}; renderBabyLog(); { var sn = document.querySelector('[data-focus-key="bl-sel-on"]'); if (sn) sn.focus(); } break;
          case 'bl-sel-del': blDeleteSelected(); break;
          case 'bl-month': if (b.dataset.ym) { ui.blMonth = b.dataset.ym; renderBabyLog(); var mb = document.querySelector('[data-action="bl-month"][aria-label="' + b.getAttribute('aria-label') + '"]'); if (mb && !mb.disabled) mb.focus(); else { var ms = $('#bl-month'); if (ms) ms.focus(); } } break;
          case 'bl-tab': ui.blSelect = false; ui.blSel = {}; ui.blTab = b.dataset.tab === 'pattern' ? 'pattern' : 'log'; ui.blEdit = null; renderBabyLog(); { var tb = document.querySelector('[data-focus-key="bl-tab:' + ui.blTab + '"]'); if (tb) tb.focus(); } break;
          case 'bl-range': ui.blRange = b.dataset.range; renderBabyLog(); { var rb = document.querySelector('[data-focus-key="bl-range:' + ui.blRange + '"]'); if (rb) rb.focus(); } break;
          case 'bl-metric': ui.blMetric = b.dataset.metric; renderBabyLog(); break;
          case 'bl-del': {
            var id = ui.blEdit, ev = null; state.babyLog = state.babyLog.filter(function (x) { if (x.id === id) { ev = x; return false; } return true; });
            if (!ev) break; ui.blEdit = null; commit();
            showToast('기록을 삭제했어요.', function () { state.babyLog.push(ev); commit(); showToast('삭제를 취소했어요.'); });
            break;
          }
          case 'bl-day': { var d = dateOf(logDay()); d.setDate(d.getDate() + Number(b.dataset.d)); var iso = isoOf(d); ui.logDay = iso >= todayStamp() ? '' : iso; ui.blEdit = null; ui.blSel = {}; renderBabyLog(); break; }
          case 'bl-guide-open': openBlGuide(); break;
          case 'bl-guide-close': closeBlGuide(); break;
          case 'bl-copy': copyText(b.dataset.text, b.dataset.label); break;
        }
      });
      blView.addEventListener('change', function (e) {
        var t = e.target;
        if (t.hasAttribute('data-bl-month')) { ui.blMonth = t.value; renderBabyLog(); var ms2 = $('#bl-month'); if (ms2) ms2.focus(); return; }
        if (t.hasAttribute('data-bl-pick')) { var pv = t.value; if (/^\d{4}-\d{2}-\d{2}$/.test(pv)) { if (pv > todayStamp()) pv = todayStamp(); ui.logDay = pv === todayStamp() ? '' : pv; ui.blEdit = null; ui.blSel = {}; ui.blSelect = false; renderBabyLog(); } return; }
        if (t.hasAttribute('data-bl-sel')) { ui.blSel[t.dataset.blSel] = t.checked; renderBabyLog(); var again = document.querySelector('[data-bl-sel="' + t.dataset.blSel + '"]'); if (again) again.focus(); }
        else if (t.hasAttribute('data-bl-sel-all')) {
          var day = logDay(), sp = sleepPairs(), on = t.checked; ui.blSel = {};
          if (on) state.babyLog.forEach(function (x) { if (dayKey(x.t) === day && !(x.kind === 'wake' && sp.pairedWake[x.id])) ui.blSel[x.id] = true; });
          renderBabyLog(); var all = document.querySelector('[data-bl-sel-all]'); if (all) all.focus();
        }
      });
      blView.addEventListener('submit', function (e) { var f = e.target.closest('form[data-bl-form]'); if (!f) return; e.preventDefault(); submitBlForm(f); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#bl-guide').hidden) { e.preventDefault(); closeBlGuide(); } });
      // '마지막 수유 n분 전'·'자는 중' 시간을 30초마다 갱신
      setInterval(function () { if (ui.view === 'babylog' && !ui.blEdit && !isTyping() && document.visibilityState === 'visible') renderBabyLog(); }, 30000);
    }
    // 출산 당일 할 일
    var bdView = $('#view-birthday');
    if (bdView) {
      bdView.addEventListener('click', function (e) {
        if (e.target.closest('#bt-edit-btn')) { ui.birthEdit = !ui.birthEdit; ui.birthForm = null; ui.careAdd = null; renderBirthday(); return; }
        var cb = e.target.closest('button[data-action]');
        if (cb && /^(bd-tab|care-)/.test(cb.dataset.action)) {
          var cli = cb.closest('[data-care-id]'), cid = cli ? cli.dataset.careId : null;
          var ct = cid ? state.careTasks.filter(function (x) { return x.id === cid; })[0] : null;
          switch (cb.dataset.action) {
            case 'bd-tab': ui.bdTab = cb.dataset.tab; ui.careAdd = null; ui.careDateEdit = false; saveUiPrefs(); renderBirthday(); window.scrollTo(0, 0);
              if (ui.bdTab !== 'todo') { var nowSec = document.getElementById('care-day-' + todayStamp()); if (nowSec) nowSec.scrollIntoView({ block: 'start' }); }
              break;
            case 'care-toggle': if (ct) { ct.done = !ct.done; commit(); act('birth', (ct.done ? '완료: ' : '완료 취소: ') + ct.text); } break;
            case 'care-del': if (ct) { var ci = state.careTasks.indexOf(ct); state.careTasks.splice(ci, 1); commit(); showToast('‘' + ct.text + '’을(를) 지웠어요.', function () { state.careTasks.splice(Math.min(ci, state.careTasks.length), 0, ct); commit(); }); } break;
            case 'care-expand': ui.careExpand[cb.dataset.key] = true; renderBirthday(); break;
            case 'care-collapse': ui.careExpand[cb.dataset.key] = false; renderBirthday(); break;
            case 'care-jump': { var sec = document.getElementById('care-day-' + cb.dataset.day); if (sec) { ui.careExpand[ui.bdTab + ':' + cb.dataset.day] = true; renderBirthday(); sec = document.getElementById('care-day-' + cb.dataset.day); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } break; }
            case 'care-add': ui.careAdd = cb.dataset.key; renderBirthday(); { var af = document.querySelector('[data-focus-key="care-add:' + cb.dataset.key + '"]'); if (af) af.focus(); } break;
            case 'care-add-cancel': ui.careAdd = null; renderBirthday(); break;
            case 'care-dates-edit': ui.careDateEdit = true; renderBirthday(); break;
            case 'care-dates-cancel': ui.careDateEdit = false; renderBirthday(); break;
            case 'care-go': setView(cb.dataset.go); break;
          }
          return;
        }
        var btn = e.target.closest('button[data-action]'); if (!btn) return;
        var li = btn.closest('[data-bt-id]'), id = li ? li.dataset.btId : null, st = btn.dataset.stage;
        switch (btn.dataset.action) {
          case 'bt-toggle': btToggle(id); break;
          case 'bt-filter': ui.birthFilter = btn.dataset.filter; saveUiPrefs(); renderBirthday(); break;
          case 'bt-csec': ui.birthHideCsec = !ui.birthHideCsec; saveUiPrefs(); render(); break;
          case 'bt-expand': ui.birthExpand[st] = true; renderBirthday(); break;
          case 'bt-collapse': ui.birthExpand[st] = false; renderBirthday(); break;
          case 'bt-jump': {
            ui.birthExpand[st] = true;
            if (ui.birthFilter === 'remain' && !btStats().per[st].items.some(function (t) { return !t.done; })) ui.birthFilter = 'all';
            renderBirthday();
            var sec = document.getElementById('bt-stage-' + st); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
            break;
          }
          case 'bt-add': ui.birthForm = 'new:' + st; renderBirthday(); var f = document.querySelector('[data-focus-key="bt-text:new"]'); if (f) f.focus(); break;
          case 'bt-edit-item': ui.birthForm = id; renderBirthday(); var ef = document.querySelector('[data-focus-key="bt-text:' + id + '"]'); if (ef) ef.focus(); break;
          case 'bt-cancel': {
            var wasNew = String(ui.birthForm || '').indexOf('new:') === 0 ? ui.birthForm.slice(4) : null;
            var prevId = ui.birthForm;
            ui.birthForm = null; renderBirthday();
            var bk = document.querySelector(wasNew ? '[data-focus-key="bt-add:' + wasNew + '"]' : '[data-focus-key="bt-edit:' + prevId + '"]'); if (bk) bk.focus();
            break;
          }
          case 'bt-up': btMove(id, -1); break;
          case 'bt-down': btMove(id, 1); break;
          case 'bt-del': btDelete(id); break;
          case 'bt-go': {
            var go = btn.dataset.go;
            if (go === 'supports') setView('supports');
            else if (go === 'bag') { var c = bagCategory(); if (c) { ui.activeCategory = c.id; delete ui.collapsed[c.id]; setView('checklist'); } }
            else if (go === 'memo') {
              newMemo();
              var now = new Date();
              ui.memoDraft = '의료진 설명 (' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' + timeStampOf(now) + ')\n';
              renderMemo();
              var ta = $('#memo-edit-input'); if (ta) { ta.focus(); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (er) { /* ignore */ } }
            }
            break;
          }
        }
      });
      bdView.addEventListener('submit', function (e) {
        var cf = e.target.closest('form[data-care-form]');
        if (cf) {
          e.preventDefault();
          var text = cf.elements.text.value.trim().slice(0, 60); if (!text) { cf.elements.text.focus(); return; }
          var parts = cf.dataset.careForm.split(':'), place = parts[0], when = parts[1], dd = careDates();
          var isAll = when === 'all';
          var rel = isAll ? 0 : Math.round((dateOf(when) - dateOf(place === 'hosp' ? dd.surgery : dd.ccIn)) / 86400000);
          state.careTasks.push({ id: uid(), place: place, rel: rel, all: isAll, text: text, why: cf.elements.why.value.trim().slice(0, 80), link: '', done: false });
          commit(); act('birth', '서포트 할 일 추가: ' + text);
          var again = document.querySelector('[data-focus-key="care-add:' + cf.dataset.careForm + '"]'); if (again) again.focus();
          return;
        }
        var dfm = e.target.closest('form[data-care-dates]');
        if (dfm) {
          e.preventDefault();
          var nd = JSON.parse(JSON.stringify(state.careDates || {}));
          Array.prototype.forEach.call(dfm.querySelectorAll('input[type="date"]'), function (inp) { if (/^\d{4}-\d{2}-\d{2}$/.test(inp.value)) nd[inp.name] = inp.value; });
          if (nd.hospIn && nd.hospOut && nd.hospOut < nd.hospIn) { showToast('퇴원일이 입원일보다 빨라요.'); return; }
          if (nd.ccIn && nd.ccOut && nd.ccOut < nd.ccIn) { showToast('퇴소일이 입소일보다 빨라요.'); return; }
          state.careDates = nd; ui.careDateEdit = false; commit(); act('birth', '병원·조리원 날짜 수정');
          showToast('날짜를 저장했어요. 일차가 새 날짜에 맞춰졌어요.');
          return;
        }
        var form = e.target.closest('form[data-bt-form]'); if (!form) return;
        e.preventDefault(); btSubmit(form);
      });
      bdView.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && e.target.closest('.bt-form')) { e.preventDefault(); var c = e.target.closest('.bt-form').querySelector('[data-action="bt-cancel"]'); if (c) c.click(); }
      });
    }
    // 정부 지원
    var supView = $('#view-supports');
    if (supView) {
      supView.addEventListener('change', function (e) {
        if (e.target.matches('input[data-support-check]')) saveSupportCheck(e.target);
      });
      supView.addEventListener('submit', function (e) {
        if (e.target.id !== 'support-leave-form') return;
        e.preventDefault();
        var start = normalizeSupportTracking({ leaveStart: $('#support-leave-start').value }).leaveStart;
        if (!start) return;
        state.supportTracking.leaveStart = start;
        commit();
        showToast('육아휴직 시작일을 저장했어요.');
      });
      supView.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-benefit-month]');
        if (!btn) return;
        ui.supportBenefitMonth = shiftMonth(ui.supportBenefitMonth || currentMonth(), Number(btn.dataset.benefitMonth));
        renderSupportTracking();
      });
      supView.addEventListener('click', function (e) {
        var add = e.target.closest('#add-support-btn');
        if (add) { ui.supportEdit = 'new'; renderSupports(); var f = document.querySelector('[data-focus-key="sp-title:new"]'); if (f) f.focus(); return; }
        var btn = e.target.closest('button[data-action]'); if (!btn) return;
        var li = btn.closest('[data-support-id]');
        var sid = li ? li.dataset.supportId : null;
        switch (btn.dataset.action) {
          case 'sp-filter': ui.supportFilter = btn.dataset.filter; renderSupports(); break;
          case 'open-support': openSupportModal(sid); break;
          case 'modal-close': closeSupportModal(); break;
          case 'sp-status': setSupportStatus(sid, btn.dataset.status); break;
          case 'edit-support': ui.supportEdit = sid; renderSupports(); var ff = document.querySelector('[data-focus-key="sp-title:' + sid + '"]'); if (ff) ff.focus(); break;
          case 'cancel-support': ui.supportEdit = null; renderSupports(); var back = ui.supportModal ? document.querySelector('[data-focus-key="sp-modal-close"]') : (li ? document.querySelector('[data-focus-key="sp-head:' + sid + '"]') : $('#add-support-btn')); if (back) back.focus(); break;
          case 'delete-support': deleteSupport(sid); break;
          case 'sp-spend-open': ui.spSpendOpen[sid] = true; renderSupports(); { var t0 = document.querySelector('[data-focus-key="sp-text:' + sid + '"]'); if (t0) t0.focus(); } break;
          case 'sp-spend-more': ui.spSpendMore[sid] = true; renderSupports(); break;
          case 'sp-tag': ui.spSpendTag = ui.spSpendTag === btn.dataset.tag ? '' : btn.dataset.tag; renderSupports(); break;
          case 'sp-tag-edit': ui.spTagEdit = !ui.spTagEdit; renderSupports(); break;
          case 'sp-tag-add': {
            var nt = window.prompt('추가할 사용처 태그 (예: 산후조리원, 유모차, 기저귀)', ''); if (nt === null) break;
            nt = nt.trim().slice(0, 12); if (!nt) break;
            var cur = spendTags().slice(); if (cur.indexOf(nt) !== -1) { ui.spSpendTag = nt; renderSupports(); break; }
            state.spendTags = cur.concat([nt]); ui.spSpendTag = nt; commit(); act('support', '사용처 태그 추가: ' + nt); break;
          }
          case 'sp-tag-del': {
            var dt = btn.dataset.tag, before = spendTags().slice();
            state.spendTags = before.filter(function (x) { return x !== dt; }); if (!state.spendTags.length) state.spendTags = [];
            if (ui.spSpendTag === dt) ui.spSpendTag = '';
            commit(); showToast('‘' + dt + '’ 태그를 지웠어요. 이미 적은 내역의 태그는 그대로예요.', function () { state.spendTags = before; commit(); });
            break;
          }
          case 'sp-spend-del': {
            var spx = findSupport(sid); if (!spx) break;
            var eid = btn.dataset.sid, gone = null;
            spx.spends = (spx.spends || []).filter(function (e) { if (e.id === eid) { gone = e; return false; } return true; });
            if (!gone) break;
            commit(); showToast('사용 ' + formatNumber(gone.amount) + '원 기록을 지웠어요.', function () { spx.spends = (spx.spends || []).concat([gone]).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); commit(); showToast('되돌렸어요.'); });
            break;
          }
        }
      });
      supView.addEventListener('submit', function (e) {
        var sf = e.target.closest('form[data-spend-form]');
        if (sf) { e.preventDefault(); var ssp = findSupport(sf.closest('[data-support-id]').dataset.supportId); if (ssp) addSpend(ssp, sf); return; }
        var form = e.target.closest('form[data-support-form]'); if (!form) return;
        e.preventDefault(); submitSupportForm(form);
      });
      // 팝업: 바깥을 누르거나 Esc로 닫기
      var sModal = $('#support-modal');
      if (sModal) sModal.addEventListener('click', function (e) { if (e.target === sModal) closeSupportModal(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ui.supportModal) { e.preventDefault(); closeSupportModal(); } });
      supView.addEventListener('change', function (e) {
        var host = e.target.closest('[data-support-id]'); var hsp = host ? findSupport(host.dataset.supportId) : null; if (!hsp) return;
        if (e.target.name === 'spReceived') {
          var rv = parseInt(String(e.target.value || '').replace(/[^\d]/g, ''), 10);
          hsp.received = rv >= 0 ? rv : null; commit(); act('support', '‘' + hsp.title + '’ 받은 돈 ' + formatNumber(hsp.received || 0) + '원');
        } else if (e.target.name === 'spUseBy') {
          var ub = e.target.value; hsp.useBy = /^\d{4}-\d{2}-\d{2}$/.test(ub) ? ub : ''; commit();
        }
      });
      supView.addEventListener('input', function (e) {
        if (e.target.hasAttribute('data-price-input') && !e.isComposing) formatPriceInput(e.target);
        var dfm = e.target.closest('form[data-spend-form]');
        if (dfm) { var dsid = dfm.closest('[data-support-id]').dataset.supportId; ui.spDraft[dsid] = { date: dfm.elements.date.value, text: dfm.elements.text.value, amount: dfm.elements.amount.value }; return; }
        if (e.target.hasAttribute('data-price-input')) return;
        if (e.target.name === 'amountWon') { var d = e.target.value.replace(/[^\d]/g, '').slice(0, 11); e.target.value = d ? formatNumber(d) : ''; }
      });
    }
    var roleBtn = $('#role-toggle');
    if (roleBtn) roleBtn.addEventListener('click', function () { ui.showRoles = !ui.showRoles; saveUiPrefs(); renderCategories(); roleBtn.setAttribute('aria-pressed', ui.showRoles ? 'true' : 'false'); showToast(ui.showRoles ? '💡 역할을 보여 드려요.' : '역할 표시를 껐어요.'); });
    var searchInput = $('#item-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () { ui.search = searchInput.value; renderCategories(); $('#search-clear').hidden = !ui.search; });
      var clearBtn = $('#search-clear');
      if (clearBtn) clearBtn.addEventListener('click', function () { ui.search = ''; searchInput.value = ''; clearBtn.hidden = true; searchInput.focus(); renderCategories(); });
    }
    var clearItemsBtn = $('#clear-items-btn');
    if (clearItemsBtn) clearItemsBtn.addEventListener('click', function () { clearAllItems(false); });
    var clearItemsBtn2 = $('#clear-items-btn-2');
    if (clearItemsBtn2) clearItemsBtn2.addEventListener('click', function () { clearAllItems(false); });
    var clearSubsBtn = $('#clear-subs-btn');
    if (clearSubsBtn) clearSubsBtn.addEventListener('click', function () { clearSubs(null); });
    var clearCatBtn = $('#clear-category-btn');
    if (clearCatBtn) clearCatBtn.addEventListener('click', function () { var cid = activeCategoryId(); if (cid) clearCategoryItems(cid); });
    var resetBtn = $('#reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function () { closeMenu(); resetToDefault(); });
    $('#previous-reset-backup').addEventListener('click', function () {
      try {
        var saved = window.localStorage.getItem(RESET_RECOVERY_KEY);
        if (saved) exportJson(saved);
        else showToast('이 기기에 초기화 직전 백업이 없어요.');
      } catch (e) { showToast('백업을 읽지 못했어요.'); }
    });
    $('#copy-text-btn').addEventListener('click', function () { closeMenu(); copyBackupText(); });
    $('#paste-text-btn').addEventListener('click', function () {
      closeMenu();
      $('#add-category-form').hidden = true;
      var panel = $('#paste-import');
      panel.hidden = false;
      $('#paste-import-text').value = '';
      $('#paste-import-text').focus();
      panel.scrollIntoView({ block: 'nearest' });
    });
    $('#paste-import-cancel').addEventListener('click', function () {
      $('#paste-import').hidden = true;
      $('#paste-import-text').value = '';
      var pb = $('#paste-text-btn'); if (pb) pb.focus();
    });
    $('#paste-import').addEventListener('submit', function (e) {
      e.preventDefault();
      var text = $('#paste-import-text').value;
      if (!text.trim()) { showToast('붙여넣은 내용이 없습니다.'); return; }
      if (importJsonText(text, '백업 텍스트')) {
        $('#paste-import').hidden = true;
        $('#paste-import-text').value = '';
      }
    });
    $('#import-file').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      importJsonFile(file);
      e.target.value = '';
    });
    document.addEventListener('click', function (e) {
      var menu = $('#backup-menu');
      if (menu && menu.open && !menu.contains(e.target)) menu.open = false;
    });

    $('#toast-undo').addEventListener('click', function () {
      var fn = ui.pendingUndo;
      hideToast();
      if (fn) fn();
    });
    $('#toast-close').addEventListener('click', hideToast);

    $('#category-tabs').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-action="select-tab"]');
      if (!tab) return;
      setActiveCategory(tab.dataset.categoryId);
      var again = document.querySelector('[data-focus-key="tab:' + tab.dataset.categoryId + '"]');
      if (again) again.focus();
    });
    $('#category-tabs').addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var tabs = Array.prototype.slice.call(document.querySelectorAll('#category-tabs [role="tab"]'));
      var idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      var next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      setActiveCategory(next.dataset.categoryId);
      var again = document.querySelector('[data-focus-key="tab:' + next.dataset.categoryId + '"]');
      if (again) again.focus();
    });

    $('#highlights-toggle').addEventListener('click', toggleHighlightsCollapsed);

    $('#highlights-edit-btn').addEventListener('click', function () {
      if (ui.highlightsCollapsed) { ui.highlightsCollapsed = false; saveUiPrefs(); }
      ui.highlightEdit = true;
      renderHighlights();
      var ta = $('#highlights-input');
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    });
    $('#highlights').addEventListener('submit', function (e) {
      if (e.target.id !== 'highlights-form') return;
      e.preventDefault();
      saveHighlights($('#highlights-input').value);
    });
    $('#highlights').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action="cancel-highlights"]');
      if (!btn) return;
      ui.highlightEdit = false;
      renderHighlights();
      $('#highlights-edit-btn').focus();
    });
    $('#highlights').addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && e.target.id === 'highlights-input') {
        ui.highlightEdit = false;
        renderHighlights();
        $('#highlights-edit-btn').focus();
      }
    });

    var notesRoot = $('#view-notes');
    $('#add-note-btn').addEventListener('click', function () {
      ui.noteForm = 'new'; ui.noteDraft = null;
      renderNotes();
      var ta = document.querySelector('[data-focus-key="note-body:new"]');
      if (ta) ta.focus();
    });
    notesRoot.addEventListener('submit', function (e) {
      var cform = e.target.closest('form[data-action="note-comment"]');
      if (cform) {
        e.preventDefault();
        var cid = cform.closest('[data-note-id]').dataset.noteId;
        if (addNoteComment(cid, $('input', cform).value)) { var again = document.querySelector('[data-focus-key="note-comment:' + cid + '"]'); if (again) again.focus(); }
        return;
      }
      var form = e.target.closest('form[data-note-form]');
      if (!form) return;
      e.preventDefault();
      submitNoteForm(form);
    });
    notesRoot.addEventListener('input', function (e) {
      var nf = e.target.closest('form[data-note-form]');
      if (nf) {
        ui.noteDraft = { form: nf.dataset.noteForm, date: nf.elements.date.value, title: nf.elements.title.value, body: nf.elements.body.value };
        persistDraftSoon();
        return;
      }
      if (e.target.dataset.role !== 'note-comment-input') return;
      ui.noteCommentDraft[e.target.closest('[data-note-id]').dataset.noteId] = e.target.value;
    });
    notesRoot.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action]');
      if (!btn) return;
      var li = btn.closest('[data-note-id]');
      switch (btn.dataset.action) {
        case 'cancel-note':
          ui.noteForm = null; ui.noteDraft = null; saveUiPrefs();
          renderNotes();
          var back = li ? document.querySelector('[data-focus-key="note-edit:' + li.dataset.noteId + '"]') : $('#add-note-btn');
          if (back) back.focus();
          break;
        case 'edit-note': ui.noteForm = li.dataset.noteId; ui.noteDraft = null; renderNotes(); var ta = document.querySelector('[data-focus-key="note-body:' + li.dataset.noteId + '"]'); if (ta) ta.focus(); break;
        case 'delete-note': deleteNote(li.dataset.noteId); break;
        case 'note-open': openNote(li.dataset.noteId); break;
        case 'note-back': {
          var nwas = ui.noteOpen, nFromArchive = ui.detailFrom === 'archive';
          closeNote();
          if (nFromArchive) { setView('settings'); var nab = document.querySelector('[data-focus-key="arch:note:' + nwas + '"]'); if (nab) { nab.focus(); nab.scrollIntoView({ block: 'center' }); } break; }
          renderNotes(); window.scrollTo(0, 0);
          var nback = document.querySelector('[data-focus-key="note-open:' + nwas + '"]'); if (nback) nback.focus();
          break;
        }
        case 'note-fav': toggleNoteFav(li.dataset.noteId); break;
        case 'note-like': toggleNoteLike(li.dataset.noteId); break;
        case 'note-comments': {
          var nid = li.dataset.noteId;
          if (ui.noteComments[nid]) delete ui.noteComments[nid]; else ui.noteComments[nid] = true;
          renderNotes();
          var f = document.querySelector('[data-focus-key="' + (ui.noteComments[nid] ? 'note-comment:' : 'note-cbtn:') + nid + '"]'); if (f) f.focus();
          break;
        }
        case 'note-comment-del': deleteNoteComment(li.dataset.noteId, btn.closest('[data-comment-id]').dataset.commentId); break;
      }
    });

    var picksRoot = $('#view-picks');
    if (picksRoot) {
      picksRoot.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        if (!e.target.closest('[data-action="pick-subtab"]')) return;
        e.preventDefault();
        setActivePick(activePickKey() === 'gpt' ? 'claude' : 'gpt');
        var again = document.querySelector('[data-focus-key="picktab:' + activePickKey() + '"]');
        if (again) again.focus();
      });
      picksRoot.addEventListener('click', function (e) {
        var subtab = e.target.closest('[data-action="pick-subtab"]');
        if (subtab) {
          setActivePick(subtab.dataset.pickKey);
          var again = document.querySelector('[data-focus-key="picktab:' + subtab.dataset.pickKey + '"]');
          if (again) again.focus();
          return;
        }
        var btn = e.target.closest('button[data-action]');
        if (!btn) return;
        var card = btn.closest('[data-pick]');
        var key = card && card.dataset.pick;
        if (btn.dataset.action === 'edit-pick') {
          ui.picksActive = key;
          ui.picksEdit = key;
          renderPicks();
          var ta = document.querySelector('[data-focus-key="pick-input:' + key + '"]');
          if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
        } else if (btn.dataset.action === 'cancel-pick') {
          ui.picksEdit = null;
          renderPicks();
          var eb = document.querySelector('[data-pick="' + key + '"] [data-action="edit-pick"]');
          if (eb) eb.focus();
        }
      });
      picksRoot.addEventListener('submit', function (e) {
        var form = e.target.closest('form[data-pick-form]');
        if (!form) return;
        e.preventDefault();
        savePick(form.dataset.pickForm, form.querySelector('textarea').value);
      });
    }

    // 택일 후보 (view-picks) events
    var picksView = $('#view-picks');
    if (picksView) {
      bindRx(picksView, 'date');
      picksView.addEventListener('click', function (e) {
        var add = e.target.closest('#add-date-btn');
        if (add) { ui.dateEdit = 'new'; renderDates(); var f = document.querySelector('[data-focus-key="date-d:new"]'); if (f) f.focus(); return; }
        var btn = e.target.closest('button[data-action]');
        if (!btn) return;
        var li = btn.closest('[data-date-id]');
        switch (btn.dataset.action) {
          case 'edit-date': ui.dateEdit = li.dataset.dateId; renderDates(); var ff = document.querySelector('[data-focus-key="date-d:' + li.dataset.dateId + '"]'); if (ff) ff.focus(); break;
          case 'cancel-date': var wasNew = !li; ui.dateEdit = null; renderDates(); var back = wasNew ? $('#add-date-btn') : document.querySelector('[data-focus-key="date-edit:' + li.dataset.dateId + '"]'); if (back) back.focus(); break;
          case 'delete-date': deleteDate(li.dataset.dateId); break;
          case 'date-fav': toggleDateFav(li.dataset.dateId); break;
        }
      });
      picksView.addEventListener('submit', function (e) {
        var form = e.target.closest('form[data-date-form]');
        if (!form) return;
        e.preventDefault();
        submitDateForm(form);
      });
    }

    // 작명 노트 (view-names) events
    var namesView = $('#view-names');
    if (namesView) {
      bindRx(namesView, 'name');
      namesView.addEventListener('click', function (e) {
        var add = e.target.closest('#add-name-btn');
        if (add) { ui.nameEdit = 'new'; renderNames(); var f = document.querySelector('[data-focus-key="name-n:new"]'); if (f) f.focus(); return; }
        var addHanja = e.target.closest('[data-action="add-hanja"]');
        if (addHanja) {
          var rows = addHanja.closest('.name-form').querySelector('[data-hanja-rows]');
          var div = document.createElement('div');
          div.innerHTML = hanjaRowHtml(null);
          rows.appendChild(div.firstChild);
          var last = rows.querySelector('.hanja-row:last-child .hanja-row__chars');
          if (last) last.focus();
          return;
        }
        var rm = e.target.closest('[data-action="remove-hanja"]');
        if (rm) {
          var row = rm.closest('.hanja-row');
          var cont = row.parentNode;
          if (cont.querySelectorAll('.hanja-row').length > 1) row.remove();
          else { row.querySelector('.hanja-row__chars').value = ''; row.querySelector('.hanja-row__meaning').value = ''; }
          return;
        }
        var btn = e.target.closest('button[data-action]');
        if (!btn) return;
        var li = btn.closest('[data-name-id]');
        switch (btn.dataset.action) {
          case 'toggle-fav': toggleNameFav(li.dataset.nameId); break;
          case 'edit-name': ui.nameEdit = li.dataset.nameId; renderNames(); var nf = document.querySelector('[data-focus-key="name-n:' + li.dataset.nameId + '"]'); if (nf) nf.focus(); break;
          case 'cancel-name': var wasNew2 = !li; ui.nameEdit = null; renderNames(); var back2 = wasNew2 ? $('#add-name-btn') : document.querySelector('[data-focus-key="name-edit:' + li.dataset.nameId + '"]'); if (back2) back2.focus(); break;
          case 'delete-name': deleteName(li.dataset.nameId); break;
        }
      });
      namesView.addEventListener('submit', function (e) {
        var form = e.target.closest('form[data-name-form]');
        if (!form) return;
        e.preventDefault();
        submitNameForm(form);
      });
    }

    var root = $('#categories');

    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn || btn.tagName !== 'BUTTON') return;
      var card = btn.closest('[data-category-id]');
      var row = btn.closest('[data-item-id]');
      flushPriceInputs();
      switch (btn.dataset.action) {
        case 'delete-category': deleteCategory(card.dataset.categoryId); break;
        case 'sub-tab': {
          var scid2 = card.dataset.categoryId;
          ui.subTab[scid2] = btn.dataset.sub || ''; ui.tagFilter[scid2] = ''; delete ui.addSubPick[scid2]; saveUiPrefs();
          renderCategories();
          var sbtn = document.querySelector('[data-focus-key="st:' + scid2 + ':' + (btn.dataset.sub || '') + '"]'); if (sbtn) { sbtn.focus(); if (sbtn.scrollIntoView) sbtn.scrollIntoView({ block: 'nearest', inline: 'center' }); }
          break;
        }
        case 'delete-sub': deleteSub(card.dataset.categoryId, btn.closest('[data-sub-id]').dataset.subId); break;
        case 'done-tab': {
          var dcid = card.dataset.categoryId;
          ui.doneTab[dcid] = btn.dataset.tab; saveUiPrefs();
          renderCategories();
          var db = document.querySelector('[data-focus-key="dt:' + dcid + ':' + btn.dataset.tab + '"]'); if (db) db.focus();
          break;
        }
        case 'tag-filter': {
          var tcid = card.dataset.categoryId;
          ui.tagFilter[tcid] = btn.dataset.tag || ''; saveUiPrefs();
          renderCategories();
          var tb = document.querySelector('[data-focus-key="tf:' + tcid + ':' + (btn.dataset.tag || '') + '"]'); if (tb) tb.focus();
          break;
        }
        case 'bulk-toggle': {
          var bcid = card.dataset.categoryId;
          ui.bulkOpen = ui.bulkOpen === bcid ? null : bcid;
          render();
          var bt = document.querySelector('[data-focus-key="' + (ui.bulkOpen ? 'bulk-text:' : 'bulk-toggle:') + bcid + '"]');
          if (bt) bt.focus();
          break;
        }
        case 'cat-up': moveCategoryDir(card.dataset.categoryId, -1); break;
        case 'cat-down': moveCategoryDir(card.dataset.categoryId, 1); break;
        case 'toggle-collapse': toggleCollapsed(card.dataset.categoryId); break;
        case 'pick-icon': setCategoryIcon(card.dataset.categoryId, btn.dataset.icon || ''); break;
        case 'delete-item': deleteItem(row.dataset.itemId); break;
        case 'item-up': { var uid_ = row.dataset.itemId; moveItemDir(uid_, -1); var fu = document.querySelector('[data-focus-key="iup:' + uid_ + '"]'); if (fu && !fu.disabled) fu.focus(); else { var du = document.querySelector('[data-focus-key="idown:' + uid_ + '"]'); if (du) du.focus(); } break; }
        case 'item-down': { var did_ = row.dataset.itemId; moveItemDir(did_, 1); var fd = document.querySelector('[data-focus-key="idown:' + did_ + '"]'); if (fd && !fd.disabled) fd.focus(); else { var uu = document.querySelector('[data-focus-key="iup:' + did_ + '"]'); if (uu) uu.focus(); } break; }
        case 'toggle-excluded': toggleExcluded(row.dataset.itemId); break;
        case 'open-item-edit': {
          var oid = row.dataset.itemId;
          ui.itemEdit = oid;
          render();
          var nameInput = document.querySelector('[data-focus-key="name:' + oid + '"]');
          if (nameInput) nameInput.focus();
          break;
        }
        case 'close-item-edit': {
          var ccid = row.dataset.itemId;
          ui.itemEdit = null;
          render();
          var editBtn = document.querySelector('[data-focus-key="iedit:' + ccid + '"]');
          if (editBtn) editBtn.focus();
          break;
        }
        case 'edit-qty': {
          var iid = row.dataset.itemId;
          ui.qtyEdit = ui.qtyEdit === iid ? null : iid;
          render();
          var target = document.querySelector('[data-focus-key="' + (ui.qtyEdit ? 'q-qty:' : 'qty-btn:') + iid + '"]');
          if (target) { target.focus(); if (ui.qtyEdit && target.select) target.select(); }
          break;
        }
        case 'close-qty': {
          var cid2 = row.dataset.itemId;
          ui.qtyEdit = null;
          render();
          var back = document.querySelector('[data-focus-key="qty-btn:' + cid2 + '"]');
          if (back) back.focus();
          break;
        }
      }
    });

    root.addEventListener('submit', function (e) {
      var subForm = e.target.closest('form[data-action="add-sub"]');
      if (subForm) {
        e.preventDefault();
        var scard = subForm.closest('[data-category-id]');
        if (addSub(scard.dataset.categoryId, $('input[type="text"]', subForm).value)) {
          var ns = document.querySelector('[data-focus-key="new-sub:' + scard.dataset.categoryId + '"]'); if (ns) ns.focus();
        }
        return;
      }
      var bulk = e.target.closest('form[data-action="bulk-add"]');
      if (bulk) {
        e.preventDefault();
        var bcard = bulk.closest('[data-category-id]');
        var bsub = chosenAddSub(bcard);
        var n = addItems(bcard.dataset.categoryId, $('textarea', bulk).value, bsub);
        if (n) {
          ui.bulkOpen = null; render();
          showToast('준비물 ' + n + '개를 추가했습니다.' + (subNameOf(bcard.dataset.categoryId, bsub) ? ' (' + subNameOf(bcard.dataset.categoryId, bsub) + ')' : ''));
          var qi = document.querySelector('[data-focus-key="new-item:' + bcard.dataset.categoryId + '"]');
          if (qi) qi.focus();
        }
        return;
      }
      var form = e.target.closest('form[data-action="add-item"]');
      if (!form) return;
      e.preventDefault();
      var card = form.closest('[data-category-id]');
      var input = $('input[type="text"]', form);
      if (addItem(card.dataset.categoryId, input.value, chosenAddSub(card))) {
        var again = document.querySelector('[data-focus-key="new-item:' + card.dataset.categoryId + '"]');
        if (again) { again.value = ''; again.focus(); }
      }
    });
    // 여러 개 입력칸: Ctrl/⌘+Enter 로 바로 추가
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.closest('form[data-action="bulk-add"]')) {
        e.preventDefault();
        e.target.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    });

    root.addEventListener('change', function (e) {
      var el = e.target;
      var row = el.closest('[data-item-id]');
      var card = el.closest('[data-category-id]');
      if (el.dataset.action === 'toggle-done') { toggleDone(row.dataset.itemId, el.checked); return; }
      if (el.dataset.action === 'move-item') { moveItem(row.dataset.itemId, el.value); return; }
      if (el.dataset.action === 'rename-category') { renameCategory(card.dataset.categoryId, el.value, el); return; }
      if (el.dataset.action === 'set-icon') { setCategoryIcon(card.dataset.categoryId, el.value); return; }
      if (el.dataset.action === 'rename-sub' || el.dataset.action === 'set-sub-icon') {
        var rCat = findCategory(card.dataset.categoryId), rSub = rCat && findSub(rCat, el.closest('[data-sub-id]').dataset.subId);
        if (!rSub) return;
        if (el.dataset.action === 'rename-sub') {
          var nn = el.value.trim().slice(0, SUB_NAME_MAX);
          if (!nn) { el.value = rSub.name; showToast('상세 분류 이름은 비워둘 수 없습니다.'); return; }
          if (nn === rSub.name) return;
          act('category', '상세 분류 ‘' + rSub.name + '’ → ‘' + nn + '’'); rSub.name = nn;
        } else {
          var ni = cleanIcon(el.value); if (ni === (rSub.icon || '')) return; rSub.icon = ni; el.value = ni;
        }
        saveState(); return;
      }
      if (el.dataset.role === 'add-sub') {
        var acid = card.dataset.categoryId;
        if (el.value === '__new') {
          // 목록에 없는 상세 분류를 그 자리에서 만든다
          var typed = $('input[type="text"]', el.closest('form')).value;
          var nm = window.prompt('새 상세 분류 이름을 입력하세요.\n앞에 이모지를 붙이면 아이콘이 됩니다 (예: 🍼 수유)', '');
          var made = nm && nm.trim() ? addSub(acid, nm) : '';
          if (made) { ui.addSub[acid] = made; ui.addSubPick[acid] = made; saveUiPrefs(); showToast('상세 분류를 만들었습니다: ' + subNameOf(acid, made) + '. 이어서 준비물을 추가하세요.'); }
          renderCategories();
          var ni2 = document.querySelector('[data-focus-key="new-item:' + acid + '"]');
          if (ni2) { ni2.value = typed; ni2.focus(); }
          return;
        }
        ui.addSub[acid] = el.value || ''; ui.addSubPick[acid] = el.value || ''; saveUiPrefs();
        var ni = $('input[type="text"]', el.closest('form')); if (ni) ni.focus();
        return;
      }
      if (el.dataset.action === 'set-group') { var gcat = findCategory(card.dataset.categoryId); if (gcat && GROUPS.indexOf(el.value) !== -1) { gcat.group = el.value; saveState(); act('category', '분류 ‘' + gcat.name + '’을 ' + (gcat.group === 'baby' ? '육아' : '출산') + ' 묶음으로'); } return; }
      if (el.dataset.action === 'toggle-done-tabs') { var dcat = findCategory(card.dataset.categoryId); if (dcat) { dcat.doneTabs = !!el.checked; saveState(); act('category', '분류 ‘' + dcat.name + '’ 완료 탭 ' + (dcat.doneTabs ? '켬' : '끔')); } return; }
      if (el.dataset.field && row) { updateItemField(row.dataset.itemId, el.dataset.field, el, row); }
    });

    // 금액 칸: 입력하는 대로 쉼표를 넣는다 (5000 → 5,000)
    // 키보드가 글자를 조합 중일 때(삼성 키보드 등) 값을 바꾸면 입력이 꼬이므로 조합이 끝난 뒤에 넣는다.
    root.addEventListener('input', function (e) {
      if (e.isComposing) return;
      if (e.target.matches('input[data-field="price"]')) formatPriceInput(e.target);
    });
    root.addEventListener('compositionend', function (e) {
      if (e.target.matches('input[data-field="price"]')) formatPriceInput(e.target);
    });

    // Enter in an edit field should commit and not submit anything.
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('input[data-field], input[data-action="rename-category"], input[data-action="set-icon"], input[data-action="rename-sub"], input[data-action="set-sub-icon"]')) {
        e.preventDefault();
        e.target.blur();
        var qrow = e.target.closest('.is-qty-editing');
        if (qrow) {
          var doneBtn = $('[data-action="close-qty"]', qrow);
          if (doneBtn) doneBtn.click();
        }
      }
      if (e.key === 'Escape' && e.target.closest('.is-qty-editing')) {
        var esc = $('[data-action="close-qty"]', e.target.closest('.is-qty-editing'));
        if (esc) esc.click();
      }
    });
  }

  /* ---------- init ---------- */
  function init() {
    var loaded = loadState();
    state = loaded.state;
    loadUiPrefs();
    // 앱을 새로 열면 포털에서 시작하고, 같은 탭에서 새로고침하면 보던 화면을 이어서 보여준다
    var sessionView = null;
    try { sessionView = window.sessionStorage.getItem(SESSION_VIEW_KEY); } catch (e) { /* ignore */ }
    ui.view = VIEWS.indexOf(sessionView) !== -1 ? shownView(sessionView) : 'portal';
    if (ui.view === 'settings') ui.settingsFrom = 'portal';
    // 알림에서 연 주소(?open=report): 가계부 › 리포트 › 지난달
    if (/[?&]open=report(&|$)/.test(window.location.search)) {
      var pm = new Date(); pm = new Date(pm.getFullYear(), pm.getMonth() - 1, 1);
      ui.view = 'ledger'; ui.ledgerTab = 'report'; ui.ledgerMonth = pm.getFullYear() + '-' + (pm.getMonth() < 9 ? '0' : '') + (pm.getMonth() + 1);
      try { window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search.replace(/([?&])open=report(&|$)/, function (m0, a1, a2) { return a2 ? a1 : ''; }).replace(/[?&]$/, '') + window.location.hash); } catch (e) { /* ignore */ }
    }
    var restoredDraft = restoreDrafts();
    bindEvents();
    if (loaded.fresh && storageOk) {
      saveState({ initial: true });
    } else if (!loaded.fresh) {
      touched = true;
      $('#save-status').textContent = '저장된 기록을 불러왔습니다';
    }
    render();
    if (restoredDraft) {
      showToast('작성 중이던 글을 이어서 보여 드립니다.');
      var rf = document.querySelector('#memo-edit-input, #view-notes form[data-note-form] textarea'); if (rf) { rf.focus(); try { rf.setSelectionRange(rf.value.length, rf.value.length); } catch (e) { /* ignore */ } }
    }
    var storedRoom = null;
    try { storedRoom = window.localStorage.getItem('birth-bag-checklist:room'); } catch (e) { /* ignore */ }
    if (!storedRoom && !/[?&]room=/.test(window.location.search)) { clearTemplateItemsOnce(); migrateTagsOnce(); migrateSubsOnce(); if (!loaded.fresh) { seedHospitalBagOnce(); markHospPackedOnce(); } seedSupportsOnce(); seedBirthTasksOnce(); seedCareOnce(); seedMenusOnce(); }
    try { window.history.replaceState({ view: ui.view }, ''); } catch (e) { /* ignore */ }
    window.addEventListener('popstate', function (e) {
      if (sheetPopSilently) { sheetPopSilently = false; return; }
      if (ui.ledgerForm) { closeLedgerForm(true); return; }
      if (goalOpen) { closeGoal(true); return; }
      if (calOpenState) { calClose(true); return; }
      if (suOpenState) { suClose(true); return; }
      if (yunModalState) { yunClose(true); return; }
      var v = e.state && VIEWS.indexOf(e.state.view) !== -1 ? e.state.view : 'portal';
      setView(v, v === 'settings' ? ui.settingsFrom : undefined, true);
    });
    // 앱을 켜 둔 채 날짜가 바뀌면(밤새 백그라운드) 다시 열 때 디데이를 새로 계산한다
    var shownDay = todayStamp();
    var refreshDay = function () { if (document.visibilityState === 'visible' && todayStamp() !== shownDay) { shownDay = todayStamp(); render(); scheduleLedgerAuto(); } };
    // 가족 공유 중이면 서버 기록을 받은 뒤(applyRemote)에 만든다: 오래된 기기 기록으로 지운 회차를 되살리지 않게
    if (!storedRoom && !/[?&]room=/.test(window.location.search)) scheduleLedgerAuto();
    document.addEventListener('visibilitychange', refreshDay);
    window.addEventListener('pageshow', refreshDay);
    // sync.js is loaded after app.js; bind once it has had a chance to run.
    window.addEventListener('load', bindShareEvents);
  }

  /* ---------- 분류 탭 드래그로 순서 변경 (PC: 바로 끌기, 터치: 길게 누른 뒤 끌기) ---------- */
  function setupCategoryDrag() {
    var bar = $('#category-tabs');
    if (!bar) return;
    var LONG = 350, THRESH = 8;
    var drag = null, suppressClick = false;
    function tabs() { return Array.prototype.filter.call(bar.querySelectorAll('.category-tab'), function (t) { return !t.classList.contains('category-tab--add'); }); }
    function setTx(tx) { drag.tx = tx; drag.el.style.transform = tx ? 'translateX(' + tx + 'px)' : ''; }
    function naturalLeft() { return drag.el.getBoundingClientRect().left - drag.tx; }
    function activate(e) {
      drag.active = true;
      drag.grabOffset = e.clientX - drag.el.getBoundingClientRect().left;
      drag.el.classList.add('is-dragging');
      bar.classList.add('is-reordering');
      try { drag.el.setPointerCapture(drag.pointerId); } catch (err) { /* ignore */ }
    }
    function cleanup() {
      if (!drag) return;
      clearTimeout(drag.timer);
      drag.el.classList.remove('is-dragging');
      drag.el.style.transform = '';
      bar.classList.remove('is-reordering');
      try { drag.el.releasePointerCapture(drag.pointerId); } catch (err) { /* ignore */ }
      drag = null;
    }
    function commitOrder() {
      var ids = tabs().map(function (t) { return t.dataset.categoryId; });
      var before = state.categories.map(function (c) { return c.id; }).join('|');
      if (ids.join('|') === before) return false;
      var byId = {}; state.categories.forEach(function (c) { byId[c.id] = c; });
      var next = []; ids.forEach(function (id) { if (byId[id]) next.push(byId[id]); });
      state.categories.forEach(function (c) { if (next.indexOf(c) === -1) next.push(c); });
      state.categories = next;
      commit();
      act('category', '분류 순서 변경 (' + next.map(function (c) { return c.name; }).join(' › ') + ')');
      showToast('분류 순서를 바꿨습니다.');
      return true;
    }
    bar.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('.category-tab');
      if (!el || el.classList.contains('category-tab--add') || !bar.contains(el)) return;
      if (typeof e.button === 'number' && e.button !== 0) return;
      if (tabs().length < 2) return;
      cleanup();
      drag = { el: el, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, active: false, tx: 0, grabOffset: 0, touch: e.pointerType !== 'mouse', timer: null };
      if (drag.touch) drag.timer = setTimeout(function () { if (drag && !drag.active) activate(e); }, LONG);
    });
    bar.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if (!drag.active) {
        if (Math.abs(dx) <= THRESH && Math.abs(dy) <= THRESH) return;
        if (drag.touch) { cleanup(); return; } // 길게 누르기 전에 움직이면 스크롤로 취급
        activate(e);
      }
      e.preventDefault();
      var desiredLeft = e.clientX - drag.grabOffset;
      setTx(desiredLeft - naturalLeft());
      var center = desiredLeft + drag.el.offsetWidth / 2;
      var others = tabs().filter(function (t) { return t !== drag.el; });
      var target = 0;
      others.forEach(function (t) { var r = t.getBoundingClientRect(); if (center > r.left + r.width / 2) target++; });
      var current = tabs().indexOf(drag.el);
      if (target !== current) {
        var ref = others[target] || bar.querySelector('.category-tab--add');
        bar.insertBefore(drag.el, ref || null);
        setTx(desiredLeft - naturalLeft());
      }
    });
    function finish(e, cancelled) {
      if (!drag || (e && e.pointerId !== drag.pointerId)) return;
      var wasActive = drag.active;
      cleanup();
      if (!wasActive) return;
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 80);
      if (cancelled) { renderTabs(); return; }
      if (!commitOrder()) renderTabs();
    }
    bar.addEventListener('pointerup', function (e) { finish(e, false); });
    bar.addEventListener('pointercancel', function (e) { finish(e, true); });
    bar.addEventListener('lostpointercapture', function (e) { if (drag && drag.active && e.pointerId === drag.pointerId) finish(e, false); });
    // 드래그 중에는 탭 줄 가로 스크롤·페이지 스크롤을 막는다 (터치)
    bar.addEventListener('touchmove', function (e) { if (drag && drag.active) e.preventDefault(); }, { passive: false });
    bar.addEventListener('contextmenu', function (e) { if (drag) e.preventDefault(); });
    bar.addEventListener('click', function (e) { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- 당겨서 새로고침 (홈 화면 웹앱 전용) ---------- */
  function setupPullToRefresh() {
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    var forced = /[?&]ptr=1/.test(window.location.search);
    if (!standalone && !forced) return;
    var el = document.createElement('div');
    el.id = 'ptr'; el.className = 'ptr'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="ptr__icon">↓</span><span class="ptr__text">당겨서 새로고침</span>';
    document.body.appendChild(el);
    var startY = null, dist = 0, active = false, THRESH = 72;
    function reset() { active = false; dist = 0; startY = null; el.classList.remove('is-ready', 'is-visible', 'is-loading'); el.style.transform = ''; }
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || window.scrollY > 0 || isTyping()) return;
      if (document.body.classList.contains('has-sheet') || document.body.classList.contains('has-modal') || (e.target.closest && e.target.closest('.sheet, .modal, textarea'))) return;
      startY = e.touches[0].clientY; active = true; dist = 0;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!active) return;
      dist = e.touches[0].clientY - startY;
      if (dist <= 0 || window.scrollY > 0) { el.classList.remove('is-visible', 'is-ready'); return; }
      var d = Math.min(dist, 120);
      el.classList.add('is-visible');
      el.classList.toggle('is-ready', dist > THRESH);
      el.querySelector('.ptr__text').textContent = dist > THRESH ? '놓으면 새로고침' : '당겨서 새로고침';
      el.style.transform = 'translate(-50%, ' + (d * 0.5) + 'px)';
    }, { passive: true });
    document.addEventListener('touchend', function () {
      if (!active) return;
      if (dist > THRESH) {
        el.classList.add('is-loading'); el.querySelector('.ptr__text').textContent = '새로고침 중…';
        window.__ptrTriggered = true;
        if (!window.__ptrTest) setTimeout(function () { window.location.reload(); }, 150);
        else setTimeout(reset, 300);
        return;
      }
      reset();
    }, { passive: true });
    document.addEventListener('touchcancel', reset, { passive: true });
  }

  function watchDayChange() {
    var day = todayStamp();
    var check = function () {
      var t = todayStamp();
      if (t !== day) { day = t; render(); return; }
      if (ui.view !== 'portal') return;
      document.querySelectorAll('[data-portal-elapsed]').forEach(function (node) {
        var text = agoText(Number(node.dataset.portalElapsed));
        if (node.textContent !== text) node.textContent = text;
      });
    };
    setInterval(check, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); setupCategoryDrag(); setupPullToRefresh(); watchDayChange(); });
  else { init(); setupCategoryDrag(); setupPullToRefresh(); watchDayChange(); }
})();
