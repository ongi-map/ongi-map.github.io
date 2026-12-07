/* 온기 지도 — 대구 한파쉼터 안내 웹앱 */
'use strict';

const PAGE = 20;
const WALK_M_PER_MIN = 66.7; // 시속 4km (천천히 걷는 속도)
const TYPES = ['공공시설', '경로당', '은행·편의점 등'];
const DEFAULT_GU = '달성군';

const $ = (s) => document.querySelector(s);
const state = {
  all: [], verify: {}, meta: {},
  gu: DEFAULT_GU, dong: '', q: '', types: new Set(TYPES), openNow: false,
  pos: null, shown: PAGE, view: 'list', focusId: null,
};
let map = null, markerLayer = null;

/* ---------- 저장된 설정 ---------- */
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경 */ } },
};

/* ---------- 시간 계산 (항상 한국 시간 기준) ---------- */
function seoulNow() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  const wd = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' }[get('weekday')];
  const hh = get('hour') === '24' ? '00' : get('hour');
  return { day: wd, hm: `${hh}:${get('minute')}` };
}

function daysText(days) {
  if (!days) return '';
  const s = days.join(',');
  if (s === '월,화,수,목,금') return '평일(월~금)';
  if (s === '월,화,수,목,금,토,일') return '매일';
  return days.join('·') + '요일';
}

function statusOf(s, now) {
  if (!s.days || !s.open || !s.close) {
    return { k: 'unknown', t: '운영시간 정보 없음', hours: '등록된 운영시간이 없어요. 가기 전에 전화로 물어보세요.' };
  }
  const hours = `${daysText(s.days)} ${s.open}~${s.close}`;
  if (!s.days.includes(now.day)) return { k: 'closed', t: '오늘은 쉬는 날', hours };
  if (now.hm >= s.open && now.hm < s.close) return { k: 'open', t: '지금 운영 중', hours };
  return { k: 'closed', t: '지금은 운영시간이 아니에요', hours };
}

/* ---------- 거리 ---------- */
function distM(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function distText(m) {
  const d = m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`;
  if (m <= 2500) return `여기서 ${d} · 걸어서 약 ${Math.max(1, Math.round(m / WALK_M_PER_MIN))}분`;
  return `여기서 ${d}`;
}

/* ---------- 걸러내기 ---------- */
function filtered() {
  const now = seoulNow();
  const q = state.q.trim().replace(/\s+/g, '');
  let list = state.all.filter((s) => {
    if (!state.pos) {
      if (state.gu && s.gu !== state.gu) return false;
      if (state.dong && s.dong !== state.dong) return false;
    }
    if (!state.types.has(s.type)) return false;
    if (q && !(s.name + s.addr + (s.dong || '')).replace(/\s+/g, '').includes(q)) return false;
    if (state.openNow && statusOf(s, now).k !== 'open') return false;
    return true;
  });
  if (state.pos) {
    list = list.map((s) => ({ s, d: distM(state.pos, s) })).sort((a, b) => a.d - b.d).map((x) => ((x.s._d = x.d), x.s));
  } else {
    list.forEach((s) => delete s._d);
  }
  return list;
}

/* ---------- 화면 그리기 ---------- */
const ICON = {
  call: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  route: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/></svg>',
  speak: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const canSpeak = 'speechSynthesis' in window;

function kakaoTo(s) { return `https://map.kakao.com/link/to/${encodeURIComponent(s.name)},${s.lat},${s.lng}`; }

function cardHTML(s, now) {
  const st = statusOf(s, now);
  const v = state.verify[s.id];
  const extra = [];
  if (s.weekend === 'Y') extra.push('주말·공휴일에도 연다고 등록됨');
  if (s.weekend === 'N') extra.push('주말·공휴일은 쉰다고 등록됨');
  if (s.night === 'Y') extra.push('야간에도 연다고 등록됨');
  return `
  <article class="card${state.focusId === s.id ? ' is-focus' : ''}" id="c-${s.id}" aria-labelledby="n-${s.id}">
    <div class="card-top">
      <span class="tag">${esc(s.type)}</span>
      <span class="status ${st.k}">${esc(st.t)}</span>
      ${v ? `<span class="verify">학생 현장 확인 ${esc(v.date || '')}</span>` : ''}
    </div>
    <h3 id="n-${s.id}">${esc(s.name)}</h3>
    ${s._d != null ? `<p class="dist">${esc(distText(s._d))}</p>` : ''}
    <dl class="info">
      <dt>주소</dt><dd>${esc(s.addr)}</dd>
      <dt>운영</dt><dd>${esc(st.hours)}${extra.length ? `<br>${esc(extra.join(', '))}` : ''}</dd>
      ${s.phone ? `<dt>문의</dt><dd>${esc(s.dept || '')} <span class="nw">${esc(s.phone)}</span></dd>` : ''}
      ${s.cap ? `<dt>정원</dt><dd>${esc(s.cap)}명</dd>` : ''}
    </dl>
    ${v && v.note ? `<p class="verify-note">현장 확인 메모: ${esc(v.note)}</p>` : ''}
    <div class="actions">
      ${s.phone ? `<a class="btn call" href="tel:${esc(s.phone.replace(/-/g, ''))}">${ICON.call}<span>전화하기 <span class="nw">${esc(s.phone)}</span></span></a>` : ''}
      <a class="btn" href="${kakaoTo(s)}" target="_blank" rel="noopener">${ICON.route}<span>길찾기</span></a>
      ${canSpeak ? `<button type="button" class="btn" data-speak="${s.id}">${ICON.speak}<span>소리로 듣기</span></button>` : ''}
      <button type="button" class="btn" data-onmap="${s.id}">${ICON.pin}<span>지도 보기</span></button>
    </div>
  </article>`;
}

function render() {
  const list = filtered();
  const now = seoulNow();
  const where = state.pos ? '내 위치에서 가까운 순' : [state.gu || '대구 전체', state.dong].filter(Boolean).join(' ');
  $('#count').textContent = `${where} · ${list.length}곳`;
  if (!list.length) {
    $('#list').innerHTML = `<div class="empty"><strong>조건에 맞는 쉼터가 없어요.</strong><p>쉼터 종류를 더 고르거나, '지금 문 연 곳만 보기'를 꺼 보세요.</p></div>`;
  } else {
    $('#list').innerHTML = list.slice(0, state.shown).map((s) => cardHTML(s, now)).join('');
  }
  const left = list.length - state.shown;
  const more = $('#more-btn');
  more.hidden = left <= 0;
  more.textContent = `더 보기 (남은 쉼터 ${left}곳)`;
  if (state.view === 'map') drawMap(list);
  renderPrintSheet(list);
}

/* ---------- 선택 상자 ---------- */
function fillGu() {
  const gus = [...new Set(state.all.map((s) => s.gu))].sort((a, b) => a.localeCompare(b, 'ko'));
  $('#gu-select').innerHTML = `<option value="">대구 전체</option>` + gus.map((g) => `<option${g === state.gu ? ' selected' : ''}>${esc(g)}</option>`).join('');
}
function fillDong() {
  const dongs = [...new Set(state.all.filter((s) => !state.gu || s.gu === state.gu).map((s) => s.dong).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  $('#dong-select').innerHTML = `<option value="">전체</option>` + dongs.map((d) => `<option${d === state.dong ? ' selected' : ''}>${esc(d)}</option>`).join('');
  $('#dong-select').disabled = !state.gu;
}
function fillChips() {
  $('#type-chips').innerHTML = TYPES.map((t) => `<button type="button" aria-pressed="${state.types.has(t)}" data-type="${esc(t)}">${esc(t)}</button>`).join('');
}

/* ---------- 지도 ---------- */
function ensureMap() {
  if (map || !window.L) return !!map;
  map = L.map('map', { zoomControl: true, preferCanvas: true });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap',
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  return true;
}
function drawMap(list) {
  if (!ensureMap()) return;
  markerLayer.clearLayers();
  const now = seoulNow();
  const color = { 공공시설: '#15514F', 경로당: '#C8781E', '은행·편의점 등': '#5B6BBF' };
  const pts = [];
  list.forEach((s) => {
    const st = statusOf(s, now);
    const m = L.circleMarker([s.lat, s.lng], { radius: 12, weight: 3, color: '#fff', fillColor: color[s.type] || '#444', fillOpacity: 1 });
    m.bindPopup(`<strong>${esc(s.name)}</strong><br>${esc(st.t)}<br>${esc(s.addr)}${s.phone ? `<br><a class="pop-call" href="tel:${esc(s.phone.replace(/-/g, ''))}">전화 ${esc(s.phone)}</a>` : ''}`);
    m.addTo(markerLayer);
    m._sid = s.id;
    pts.push([s.lat, s.lng]);
  });
  if (state.pos) {
    L.circleMarker([state.pos.lat, state.pos.lng], { radius: 12, weight: 4, color: '#C8781E', fillColor: '#fff', fillOpacity: 1 })
      .bindTooltip('내 위치', { permanent: true, direction: 'top' }).addTo(markerLayer);
  }
  setTimeout(() => map.invalidateSize(), 50);
  if (state.focusId) {
    const s = state.all.find((x) => x.id === state.focusId);
    if (s) {
      map.setView([s.lat, s.lng], 17);
      markerLayer.eachLayer((l) => { if (l._sid === s.id) l.openPopup(); });
      return;
    }
  }
  if (state.pos) map.setView([state.pos.lat, state.pos.lng], 15);
  else if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 16 });
  else map.setView([35.8714, 128.6014], 11);
}

function setView(v) {
  state.view = v;
  $('#tab-list').setAttribute('aria-selected', v === 'list');
  $('#tab-map').setAttribute('aria-selected', v === 'map');
  $('#list-panel').hidden = v !== 'list';
  $('#map-panel').hidden = v !== 'map';
  if (v === 'map') drawMap(filtered());
}

/* ---------- 음성 안내 ---------- */
function telForSpeech(t) { return t.replace(/-/g, ', ').split('').join(' ').replace(/ , /g, ', '); }
function speak(s) {
  if (!canSpeak) return;
  const st = statusOf(s, seoulNow());
  const parts = [s.name, st.t];
  if (s._d != null) parts.push(distText(s._d).replace('·', ','));
  parts.push('주소, ' + s.addr.replace(/^대구광역시\s*/, '대구 '));
  if (st.k !== 'unknown') parts.push('운영시간, ' + st.hours.replace('~', '부터 ') + '까지');
  else parts.push('운영시간이 등록되어 있지 않아요. 가기 전에 전화로 물어보세요');
  if (s.phone) parts.push('문의 전화, ' + telForSpeech(s.phone));
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(parts.join('. '));
  u.lang = 'ko-KR'; u.rate = 0.85;
  const ko = window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith('ko'));
  if (ko) u.voice = ko;
  window.speechSynthesis.speak(u);
}

/* ---------- 내 위치 ---------- */
function locate() {
  const msg = $('#locate-msg');
  if (!('geolocation' in navigator)) { msg.textContent = '이 기기에서는 위치를 쓸 수 없어요. 아래에서 동네를 골라 주세요.'; return; }
  msg.textContent = '위치를 찾고 있어요. 위치 사용을 묻는 창이 뜨면 "허용"을 눌러 주세요.';
  navigator.geolocation.getCurrentPosition((p) => {
    state.pos = { lat: p.coords.latitude, lng: p.coords.longitude };
    state.shown = PAGE; state.focusId = null;
    msg.innerHTML = '지금 있는 곳에서 가까운 순서로 보여드려요. <button type="button" class="btn ghost" id="clear-pos">위치 지우기</button>';
    render();
    $('#results-title').focus();
  }, () => {
    msg.textContent = '위치를 찾지 못했어요. 아래에서 구·군과 동네를 골라 주세요.';
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}

/* ---------- 인쇄용 안내문 ---------- */
function renderPrintSheet(list) {
  const now = seoulNow();
  const area = state.pos ? '내 주변' : [state.gu || '대구', state.dong].filter(Boolean).join(' ');
  const limit = state.pos ? 30 : 60;
  const typeOrder = { 공공시설: 0, '은행·편의점 등': 1, 경로당: 2 };
  const sheet = state.pos ? list.slice(0, limit) : list.slice()
    .sort((a, b) => (typeOrder[a.type] ?? 3) - (typeOrder[b.type] ?? 3) || a.name.localeCompare(b.name, 'ko')).slice(0, limit);
  const rows = sheet.map((s) => {
    const st = statusOf(s, now);
    const hours = st.k === 'unknown' ? '전화로 확인' : `${esc(daysText(s.days))}<br>${esc(s.open)}~${esc(s.close)}`;
    const addr = s.addr.replace(/^대구광역시\s*/, '').replace(new RegExp('^' + s.gu + '\\s*'), '');
    return `<tr><td class="name">${esc(s.name)}</td><td>${esc(addr)}</td><td>${hours}</td><td class="tel">${esc(s.phone || '')}</td></tr>`;
  }).join('');
  $('#print-sheet').innerHTML = `
    <h1>${esc(area)} 한파쉼터 안내</h1>
    <p class="ps-sub">추운 날에는 가까운 한파쉼터에서 몸을 녹이세요. 가기 전에 전화로 문이 열려 있는지 물어보면 좋습니다.</p>
    <table><colgroup><col class="c-name"><col class="c-addr"><col class="c-hours"><col class="c-tel"></colgroup><thead><tr><th>쉼터 이름</th><th>주소</th><th>운영시간</th><th>문의 전화</th></tr></thead><tbody>${rows}</tbody></table>
    ${list.length > limit ? `<p>이 밖에도 ${list.length - limit}곳이 더 있습니다. 읍·면·동을 골라 다시 인쇄하세요.</p>` : ''}
    <div class="ps-end">
    <p class="ps-119">몸이 많이 차갑고 정신이 흐리거나 말이 어눌하면 바로 119에 전화하세요.</p>
    <p class="ps-foot">휴대폰으로 보기: ongi-map.github.io (온기 지도) · 출처: ${esc(state.meta.source || '')}, ${esc(state.meta.snapshot || '')} 기준 · 포산고등학교 지식나래포럼 학생 제작</p>
    </div>`;
}

/* ---------- 설정 ---------- */
function applySettings() {
  const d = document.documentElement;
  document.querySelectorAll('button[data-size]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === d.dataset.size));
  document.querySelectorAll('[data-theme]').forEach((b) => {
    if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.theme === d.dataset.theme);
  });
  const dark = d.dataset.theme === 'dark' || d.dataset.theme === 'contrast' ||
    (d.dataset.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = d.dataset.theme === 'contrast' ? '#000000' : dark ? '#0F1718' : '#15514F';
}

/* ---------- 이벤트 ---------- */
function bind() {
  $('.settings-toggle').addEventListener('click', (e) => {
    const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
    e.currentTarget.setAttribute('aria-expanded', open);
    $('#settings').hidden = !open;
  });
  $('#settings').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = document.documentElement;
    if (b.dataset.size) { d.dataset.size = b.dataset.size; store.set('size', b.dataset.size); }
    if (b.dataset.theme) { d.dataset.theme = b.dataset.theme; store.set('theme', b.dataset.theme); }
    applySettings();
    if (map) setTimeout(() => map.invalidateSize(), 50);
  });

  $('#locate-btn').addEventListener('click', locate);
  $('#locate-msg').addEventListener('click', (e) => {
    if (e.target.closest('#clear-pos')) {
      state.pos = null; state.shown = PAGE;
      $('#locate-msg').textContent = '버튼을 누르면 지금 있는 곳에서 가까운 순서로 보여드려요.';
      render();
    }
  });
  $('#gu-select').addEventListener('change', (e) => {
    state.gu = e.target.value; state.dong = ''; state.pos = null; state.shown = PAGE; state.focusId = null;
    store.set('gu', state.gu); fillDong(); render();
  });
  $('#dong-select').addEventListener('change', (e) => { state.dong = e.target.value; state.pos = null; state.shown = PAGE; render(); });
  let t;
  $('#q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; state.shown = PAGE; render(); }, 250); });
  $('#type-chips').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const ty = b.dataset.type;
    if (state.types.has(ty) && state.types.size > 1) state.types.delete(ty); else state.types.add(ty);
    fillChips(); state.shown = PAGE; render();
  });
  $('#open-now').addEventListener('change', (e) => { state.openNow = e.target.checked; state.shown = PAGE; render(); });
  $('#more-btn').addEventListener('click', () => { state.shown += PAGE; render(); });
  $('#tab-list').addEventListener('click', () => setView('list'));
  $('#tab-map').addEventListener('click', () => { state.focusId = null; setView('map'); });
  $('#list').addEventListener('click', (e) => {
    const sp = e.target.closest('[data-speak]');
    if (sp) { const s = state.all.find((x) => x.id === sp.dataset.speak); if (s) speak(s); return; }
    const om = e.target.closest('[data-onmap]');
    if (om) { state.focusId = om.dataset.onmap; setView('map'); $('#map-panel').scrollIntoView({ behavior: 'smooth' }); }
  });
  $('#print-btn').addEventListener('click', () => window.print());

  // 설치 버튼 (지원하는 브라우저에서만)
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('#install-box').hidden = false; });
  $('#install-btn').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#install-box').hidden = true; });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);
}

/* ---------- 시작 ---------- */
async function init() {
  applySettings();
  bind();
  state.gu = store.get('gu', DEFAULT_GU);
  try {
    const [d, v] = await Promise.all([
      fetch('data/shelters.json').then((r) => r.json()),
      fetch('data/verify.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ]);
    state.all = d.shelters; state.meta = d; state.verify = v.records || {};
    if (state.gu && !state.all.some((s) => s.gu === state.gu)) state.gu = '';
    const src = `${d.source}, ${d.snapshot} 기준, ${d.count}곳.`;
    $('#source-text').innerHTML = `${esc(src)} <a href="${esc(d.sourceUrl)}" target="_blank" rel="noopener">원래 자료 보기</a>`;
    $('#foot-source').textContent = `자료: ${src}`;
    fillGu(); fillDong(); fillChips(); render();
  } catch (e) {
    $('#list').innerHTML = '<div class="empty"><strong>쉼터 정보를 불러오지 못했어요.</strong><p>인터넷 연결을 확인하고 다시 열어 주세요.</p></div>';
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
init();
