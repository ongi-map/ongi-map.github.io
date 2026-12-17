/* 온기 지도 — 대구 한파쉼터 안내 웹앱 */
'use strict';

const PAGE = 20;
const WALK_M_PER_MIN = 66.7; // 시속 4km (천천히 걷는 속도)
const TYPES = ['공공시설', '경로당', '은행·편의점 등'];
const DEFAULT_GU = '달성군';
const TECHNO = '__techno'; // 현풍읍 + 유가읍 (테크노폴리스 일대)
const TECHNO_DONGS = ['현풍읍', '유가읍'];
const TYPE_ORDER = { 공공시설: 0, '은행·편의점 등': 1, 경로당: 2 };

const $ = (s) => document.querySelector(s);
const state = {
  all: [], verify: {}, meta: {},
  gu: DEFAULT_GU, dong: '', q: '', types: new Set(TYPES), openNow: false,
  pos: null, shown: PAGE, view: 'map', focusId: null, selId: null, lang: 'ko',
};

/* ---------- 언어 ---------- */
function t(key, ...args) {
  const v = (I18N[state.lang] && I18N[state.lang][key]) ?? I18N.ko[key];
  return typeof v === 'function' ? v(...args) : (v ?? '');
}
const foreign = () => state.lang !== 'ko';
const langInfo = () => LANGS.find((l) => l.code === state.lang) || LANGS[0];
const typeLabel = (ty) => t('type_' + ty) || ty;
function guLabel(g) {
  if (!foreign()) return g;
  const n = (GU_NAME[state.lang] || {})[g];
  return n ? `${g} ${n}` : g;
}
function dongLabel(d) {
  if (d === TECHNO) return t('techno');
  if (!foreign()) return d;
  return `${d} ${romanizePlace(d)}`;
}
function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && I18N[q]) return q;
  const saved = store.get('lang', '');
  if (saved && I18N[saved]) return saved;
  const nav = (navigator.language || 'ko').slice(0, 2).toLowerCase();
  return I18N[nav] ? nav : (nav === 'ko' ? 'ko' : 'en');
}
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

function daysText(days, lang = state.lang) {
  if (!days) return '';
  const L = I18N[lang], D = DAYS[lang];
  const s = days.join(',');
  if (s === '월,화,수,목,금') return L.days_weekday;
  if (s === '월,화,수,목,금,토,일') return L.days_every;
  return days.map((d) => D[d] || d).join(L.days_join) + L.days_suffix;
}

function statusOf(s, now) {
  if (!s.days || !s.open || !s.close) {
    return { k: 'unknown', t: t('st_unknown'), hours: t('st_unknown_hours') };
  }
  const hours = `${daysText(s.days)} ${s.open}~${s.close}`;
  if (!s.days.includes(now.day)) return { k: 'closed', t: t('st_closed_today'), hours };
  if (now.hm >= s.open && now.hm < s.close) return { k: 'open', t: t('st_open'), hours };
  return { k: 'closed', t: t('st_closed_now'), hours };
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
  if (m <= 2500) return t('dist_walk', d, Math.max(1, Math.round(m / WALK_M_PER_MIN)));
  return t('dist', d);
}

/* ---------- 걸러내기 ---------- */
function filtered() {
  const now = seoulNow();
  const q = state.q.trim().replace(/\s+/g, '');
  let list = state.all.filter((s) => {
    if (!state.pos) {
      if (state.gu && s.gu !== state.gu) return false;
      if (state.dong === TECHNO) { if (!TECHNO_DONGS.includes(s.dong)) return false; }
      else if (state.dong && s.dong !== state.dong) return false;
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
    // 외국어 화면: 누구나 들어가기 쉬운 공공시설·은행을 먼저 보여 준다
    if (foreign()) list.sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.name.localeCompare(b.name, 'ko'));
  }
  return list;
}

/* ---------- 화면 그리기 ---------- */
const ICON = {
  call: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  route: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/></svg>',
  speak: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  show: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 7h6M9 11h6M9 15h3"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const canSpeak = 'speechSynthesis' in window;
function voiceFor(lang) {
  if (!canSpeak) return null;
  const pre = lang === 'zh' ? 'zh' : lang;
  const vs = window.speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith(pre));
  if (lang === 'zh') return vs.find((v) => /CN|Hans/i.test(v.lang)) || vs[0] || null;
  return vs[0] || null;
}
// 한국어는 음성 목록을 못 받아도 lang 지정으로 대개 읽힌다. 외국어는 해당 음성이 있을 때만 버튼을 보인다.
const speakable = () => canSpeak && (state.lang === 'ko' || !!voiceFor(state.lang));

function kakaoTo(s) { return `https://map.kakao.com/link/to/${encodeURIComponent(s.name)},${s.lat},${s.lng}`; }
function googleTo(s) { return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}&travelmode=walking&hl=${state.lang === 'zh' ? 'zh-CN' : state.lang}`; }

function cardHTML(s, now) {
  const st = statusOf(s, now);
  const v = state.verify[s.id];
  const extra = [];
  if (s.weekend === 'Y') extra.push(t('ex_weekend_y'));
  if (s.weekend === 'N') extra.push(t('ex_weekend_n'));
  if (s.night === 'Y') extra.push(t('ex_night_y'));
  const fx = foreign();
  const btns = [];
  btns.push(`<a class="btn" href="${fx ? googleTo(s) : kakaoTo(s)}" target="_blank" rel="noopener">${ICON.route}<span>${esc(t('btn_route'))}</span></a>`);
  if (speakable()) btns.push(`<button type="button" class="btn" data-speak="${s.id}">${ICON.speak}<span>${esc(t('btn_speak'))}</span></button>`);
  btns.push(`<button type="button" class="btn" data-onmap="${s.id}">${ICON.pin}<span>${esc(t('btn_map'))}</span></button>`);
  if (fx) btns.push(`<button type="button" class="btn" data-show="${s.id}">${ICON.show}<span>${esc(t('btn_show'))}</span></button>`);
  return `
  <article class="card${state.focusId === s.id ? ' is-focus' : ''}" id="c-${s.id}" aria-labelledby="n-${s.id}">
    <div class="card-top">
      <span class="tag">${esc(typeLabel(s.type))}</span>
      <span class="status ${st.k}">${esc(st.t)}</span>
      ${v ? `<span class="verify">${esc(t('verify_badge', v.date || ''))}</span>` : ''}
    </div>
    <h3 id="n-${s.id}" lang="ko">${esc(s.name)}</h3>
    ${fx ? `<p class="reads"><span>${esc(t('reads_as'))}:</span> <span lang="ko-Latn">${esc(romanizeName(s.name))}</span></p>` : ''}
    ${s._d != null ? `<p class="dist">${esc(distText(s._d))}</p>` : ''}
    <dl class="info">
      <dt>${esc(t('lbl_addr'))}</dt><dd lang="ko">${esc(s.addr)}</dd>
      <dt>${esc(t('lbl_hours'))}</dt><dd>${esc(st.hours)}${extra.length ? `<br>${esc(extra.join(', '))}` : ''}</dd>
      ${s.phone ? `<dt>${esc(t('lbl_contact'))}</dt><dd>${fx ? '' : esc(s.dept || '') + ' '}<span class="nw">${esc(s.phone)}</span></dd>` : ''}
      ${s.cap ? `<dt>${esc(t('lbl_cap'))}</dt><dd>${esc(t('cap', s.cap))}</dd>` : ''}
    </dl>
    ${fx && s.type === '경로당' ? `<p class="senior-note">${esc(t('senior_note'))}</p>` : ''}
    ${v && v.note ? `<p class="verify-note">${esc(t('verify_note'))}<span lang="ko">${esc(v.note)}</span></p>` : ''}
    ${s.phone ? `<a class="btn call" href="tel:${esc(s.phone.replace(/-/g, ''))}">${ICON.call}<span>${esc(t('btn_call'))} <span class="nw">${esc(s.phone)}</span></span></a>` : ''}
    <div class="actions n${btns.length}">${btns.join('')}</div>
  </article>`;
}

function render() {
  const list = filtered();
  const now = seoulNow();
  const where = state.pos ? t('where_near') : [state.gu ? guLabel(state.gu) : t('where_all'), state.dong ? dongLabel(state.dong) : ''].filter(Boolean).join(' ');
  $('#count').textContent = t('count', where, list.length);
  if (!list.length) {
    $('#list').innerHTML = `<div class="empty"><strong>${esc(t('empty_title'))}</strong><p>${esc(t('empty_body'))}</p></div>`;
  } else {
    $('#list').innerHTML = list.slice(0, state.shown).map((s) => cardHTML(s, now)).join('');
  }
  const left = list.length - state.shown;
  const more = $('#more-btn');
  more.hidden = left <= 0;
  more.textContent = t('more', left);
  if (state.view === 'map') drawMap(list);
  renderMapCard();
  renderPrintSheet(list);
}

/* ---------- 선택 상자 ---------- */
function fillGu() {
  const gus = [...new Set(state.all.map((s) => s.gu))].sort((a, b) => a.localeCompare(b, 'ko'));
  $('#gu-select').innerHTML = `<option value="">${esc(t('gu_all'))}</option>` + gus.map((g) => `<option value="${esc(g)}"${g === state.gu ? ' selected' : ''}>${esc(guLabel(g))}</option>`).join('');
}
function fillDong() {
  const dongs = [...new Set(state.all.filter((s) => !state.gu || s.gu === state.gu).map((s) => s.dong).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const opts = (state.gu === '달성군' ? [TECHNO] : []).concat(dongs);
  if (state.dong && !opts.includes(state.dong)) state.dong = '';
  $('#dong-select').innerHTML = `<option value="">${esc(t('dong_all'))}</option>` + opts.map((d) => `<option value="${esc(d)}"${d === state.dong ? ' selected' : ''}>${esc(dongLabel(d))}</option>`).join('');
  $('#dong-select').disabled = !state.gu;
}
function fillChips() {
  $('#type-chips').innerHTML = TYPES.map((ty) => `<button type="button" aria-pressed="${state.types.has(ty)}" data-type="${esc(ty)}">${esc(typeLabel(ty))}</button>`).join('');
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
const TYPE_COLOR = { 공공시설: '#15514F', 경로당: '#B5651D', '은행·편의점 등': '#4A58B0' };
function markerStyle(s, st, sel) {
  const base = { radius: sel ? 17 : 12, weight: 3, color: '#ffffff', fillColor: TYPE_COLOR[s.type] || '#444', fillOpacity: 1, dashArray: null };
  if (st.k === 'open') { base.color = '#1E9E4A'; base.weight = 5; }
  else if (st.k === 'closed') { base.fillOpacity = 0.4; }
  else { base.color = '#333333'; base.weight = 3; base.dashArray = '4 4'; }
  if (sel) { base.weight += 2; base.color = st.k === 'open' ? '#1E9E4A' : '#111111'; }
  return base;
}
let lastPts = [];
function drawMap(list) {
  if (!ensureMap()) return;
  markerLayer.clearLayers();
  const now = seoulNow();
  const pts = [];
  // 선택된 점이 맨 위에 오도록 마지막에 그린다
  const ordered = list.slice().sort((a, b) => (a.id === state.selId) - (b.id === state.selId));
  ordered.forEach((s) => {
    const st = statusOf(s, now);
    const m = L.circleMarker([s.lat, s.lng], markerStyle(s, st, s.id === state.selId));
    m.bindTooltip(s.name, { direction: 'top', offset: [0, -10] });
    m.on('click', () => selectShelter(s.id, false));
    m.addTo(markerLayer);
    m._sid = s.id;
    pts.push([s.lat, s.lng]);
  });
  lastPts = pts;
  if (state.pos) {
    L.circleMarker([state.pos.lat, state.pos.lng], { radius: 11, weight: 4, color: '#ffffff', fillColor: '#D93025', fillOpacity: 1 })
      .bindTooltip(t('my_loc'), { permanent: true, direction: 'top', offset: [0, -10] }).addTo(markerLayer);
  }
  setTimeout(() => map.invalidateSize(), 50);
  if (state.focusId) {
    const s = state.all.find((x) => x.id === state.focusId);
    state.focusId = null;
    if (s) { map.setView([s.lat, s.lng], 17); return; }
  }
  fitMap();
}
function fitMap() {
  if (!map) return;
  if (state.pos) map.setView([state.pos.lat, state.pos.lng], 15);
  else if (lastPts.length) map.fitBounds(lastPts, { padding: [30, 30], maxZoom: 16 });
  else map.setView([35.8714, 128.6014], 11);
}
function selectShelter(id, pan) {
  state.selId = id;
  const s = state.all.find((x) => x.id === id);
  if (!s) return;
  if (pan && map) map.setView([s.lat, s.lng], 17);
  drawMapKeep();
  renderMapCard();
}
// 시점을 바꾸지 않고 점만 다시 그린다
function drawMapKeep() {
  if (!map) return;
  const c = map.getCenter(), z = map.getZoom();
  drawMap(filtered());
  map.setView(c, z, { animate: false });
}
function renderMapCard() {
  const box = $('#map-card');
  if (!box) return;
  const s = state.selId && filtered().find((x) => x.id === state.selId);
  if (!s) { state.selId = null; box.innerHTML = `<p class="hint">${esc(t('map_pick'))}</p>`; return; }
  box.innerHTML = cardHTML(s, seoulNow())
    .replace(/<button type="button" class="btn" data-onmap="[^"]*">[\s\S]*?<\/button>/, '')
    .replace(/actions n(\d)/, (m, n) => `actions n${n - 1}`)
    .replace(/id="c-/, 'id="mc-').replace(/id="n-/, 'id="mn-').replace(/aria-labelledby="n-/, 'aria-labelledby="mn-')
    .replace(' is-focus', '');
}
function fillLegend() {
  const el = $('#lg-types');
  if (el) el.innerHTML = TYPES.map((ty) => `<li><span class="dot" style="background:${TYPE_COLOR[ty]}" aria-hidden="true"></span>${esc(typeLabel(ty))}</li>`).join('');
}

function setView(v) {
  state.view = v;
  $('#tab-list').setAttribute('aria-selected', v === 'list');
  $('#tab-map').setAttribute('aria-selected', v === 'map');
  $('#list-panel').hidden = v !== 'list';
  $('#map-panel').hidden = v !== 'map';
  if (v === 'map') drawMap(filtered());
  else if (state.shown < PAGE) state.shown = PAGE;
}

/* ---------- 음성 안내 ---------- */
function telForSpeech(tel) { return tel.replace(/-/g, ', ').split('').join(' ').replace(/ , /g, ', '); }
function speak(s) {
  if (!speakable()) return;
  const st = statusOf(s, seoulNow());
  const ko = !foreign();
  const parts = ko ? [s.name, st.t] : [t('sp_intro'), st.t];
  if (s._d != null) parts.push(distText(s._d).replace('·', ','));
  if (ko) parts.push(t('sp_addr') + s.addr.replace(/^대구광역시\s*/, '대구 '));
  if (st.k !== 'unknown') parts.push(t('sp_hours', st.hours));
  else parts.push(t('sp_unknown'));
  if (s.phone) parts.push(t('sp_phone') + telForSpeech(s.phone));
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(parts.join('. '));
  u.lang = langInfo().bcp; u.rate = 0.85;
  const v = voiceFor(state.lang);
  if (v) u.voice = v;
  window.speechSynthesis.speak(u);
}

/* ---------- 내 위치 ---------- */
function locate() {
  const msg = $('#locate-msg');
  if (!('geolocation' in navigator)) { msg.textContent = t('loc_none'); return; }
  msg.textContent = t('loc_wait');
  navigator.geolocation.getCurrentPosition((p) => {
    state.pos = { lat: p.coords.latitude, lng: p.coords.longitude };
    state.shown = PAGE; state.focusId = null;
    msg.innerHTML = `${esc(t('loc_ok'))} <button type="button" class="btn ghost" id="clear-pos">${esc(t('loc_clear'))}</button>`;
    render();
    $('#results-title').focus();
  }, () => {
    msg.textContent = t('loc_fail');
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}

/* ---------- 인쇄용 안내문 ---------- */
// 한국어 화면: 한국어만. 외국어 화면: 한국어 + 선택한 언어 병기 (쉼터 이름·주소는 한국어 원문)
function renderPrintSheet(list) {
  const now = seoulNow();
  const fx = foreign();
  const K = I18N.ko, L = I18N[state.lang];
  const both = (k, ...a) => {
    const ko = typeof K[k] === 'function' ? K[k](...a) : K[k];
    if (!fx) return esc(ko);
    const tr = typeof L[k] === 'function' ? L[k](...a) : L[k];
    return `${esc(ko)}<span class="ps-tr" lang="${state.lang}">${esc(tr)}</span>`;
  };
  const areaKo = state.pos ? K.near_area : [state.gu || '대구', state.dong === TECHNO ? '현풍·유가' : state.dong].filter(Boolean).join(' ');
  const areaTr = state.pos ? L.near_area : [state.gu ? guLabel(state.gu).replace(state.gu + ' ', '') : 'Daegu', state.dong ? (state.dong === TECHNO ? 'Hyeonpung·Yuga' : romanizePlace(state.dong)) : ''].filter(Boolean).join(' ');
  const limit = state.pos ? 30 : (fx ? 40 : 60);
  const sheet = state.pos ? list.slice(0, limit) : list.slice()
    .sort((a, b) => (TYPE_ORDER[a.type] ?? 3) - (TYPE_ORDER[b.type] ?? 3) || a.name.localeCompare(b.name, 'ko')).slice(0, limit);
  const rows = sheet.map((s) => {
    const st = statusOf(s, now);
    let hours;
    if (st.k === 'unknown') hours = both('print_call');
    else {
      hours = `${esc(daysText(s.days, 'ko'))}<br>${esc(s.open)}~${esc(s.close)}`;
      if (fx) hours += `<span class="ps-tr" lang="${state.lang}">${esc(daysText(s.days))}</span>`;
    }
    const addr = s.addr.replace(/^대구광역시\s*/, '').replace(new RegExp('^' + s.gu + '\\s*'), '');
    const name = fx ? `${esc(s.name)}<span class="ps-tr">${esc(typeLabel(s.type))}</span>` : esc(s.name);
    return `<tr><td class="name">${name}</td><td>${esc(addr)}</td><td>${hours}</td><td class="tel">${esc(s.phone || '')}</td></tr>`;
  }).join('');
  const heading = fx ? `${esc(K.print_heading(areaKo))}<span class="ps-tr" lang="${state.lang}">${esc(L.print_heading(areaTr))}</span>` : esc(K.print_heading(areaKo));
  $('#print-sheet').innerHTML = `
    <h1>${heading}</h1>
    <p class="ps-sub">${both('print_sub')}</p>
    <table><colgroup><col class="c-name"><col class="c-addr"><col class="c-hours"><col class="c-tel"></colgroup><thead><tr><th>${both('th_name')}</th><th>${both('th_addr')}</th><th>${both('th_hours')}</th><th>${both('th_tel')}</th></tr></thead><tbody>${rows}</tbody></table>
    ${list.length > limit ? `<p>${both('print_more', list.length - limit)}</p>` : ''}
    <div class="ps-end">
    <p class="ps-119">${both('print_119')}</p>
    <p class="ps-foot">${esc(K.print_mobile)}${fx ? ' / ' + esc(L.print_mobile) : ''}: ongi-map.github.io${fx ? '/?lang=' + state.lang : ''} · 출처: ${esc(state.meta.source || '')}, ${esc(state.meta.snapshot || '')} 기준 · 포산고등학교 지식나래포럼 학생 제작${fx ? ' · ' + esc(L.mt_notice.split('.')[0]) + '.' : ''}</p>
    </div>`;
}

/* ---------- 한국어로 보여주기 ---------- */
function showKorean(s) {
  const dlg = $('#show-dialog');
  $('#show-title').textContent = t('show_title');
  $('#show-name').textContent = s.name;
  $('#show-addr').textContent = s.addr;
  $('#show-tel').textContent = s.phone ? `☎ ${s.phone}` : '';
  $('#show-close').textContent = t('show_close');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  $('#show-close').focus();
}

/* ---------- 언어 적용 ---------- */
function applyLang() {
  const L = langInfo();
  document.documentElement.lang = L.code === 'zh' ? 'zh-Hans' : L.code;
  document.title = t('title');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  $('#alert-1345').hidden = !foreign();
  $('#mt-notice').hidden = !foreign() || (REVIEW[state.lang] && REVIEW[state.lang].reviewed);
  $('#lang-buttons').innerHTML = LANGS.map((l) => `<button type="button" lang="${l.code === 'zh' ? 'zh-Hans' : l.code}" data-lang="${l.code}" aria-pressed="${l.code === state.lang}">${esc(l.native)}</button>`).join('');
  if (state.meta.source) {
    const src = `${state.meta.source}, ${t('src_basis', state.meta.snapshot, state.meta.count)}`;
    $('#source-text').innerHTML = `<span lang="ko">${esc(state.meta.source)}</span>, ${esc(t('src_basis', state.meta.snapshot, state.meta.count))} <a href="${esc(state.meta.sourceUrl)}" target="_blank" rel="noopener">${esc(t('src_link'))}</a>`;
    $('#foot-source').textContent = t('src_prefix') + src;
  }
  if (!state.pos) $('#locate-msg').textContent = t('locate_hint');
  fillLegend();
  if (state.all.length) { fillGu(); fillDong(); fillChips(); render(); }
}
function setLang(code) {
  if (!I18N[code] || code === state.lang) return;
  state.lang = code; store.set('lang', code);
  const u = new URL(location.href);
  if (code === 'ko') u.searchParams.delete('lang'); else u.searchParams.set('lang', code);
  history.replaceState(null, '', u);
  applyLang();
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

  $('#lang-buttons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang);
  });
  $('#show-close').addEventListener('click', () => { const d = $('#show-dialog'); if (d.close) d.close(); else d.removeAttribute('open'); });
  if (canSpeak) window.speechSynthesis.addEventListener('voiceschanged', () => { if (state.all.length) render(); });
  $('#locate-btn').addEventListener('click', locate);
  $('#locate-msg').addEventListener('click', (e) => {
    if (e.target.closest('#clear-pos')) {
      state.pos = null; state.shown = PAGE;
      $('#locate-msg').textContent = t('locate_hint');
      render();
    }
  });
  $('#gu-select').addEventListener('change', (e) => {
    state.gu = e.target.value; state.dong = ''; state.pos = null; state.shown = PAGE; state.focusId = null;
    store.set('gu', state.gu); store.set('dong', ''); fillDong(); render();
  });
  $('#dong-select').addEventListener('change', (e) => { state.dong = e.target.value; store.set('dong', state.dong); state.pos = null; state.shown = PAGE; render(); });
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
  $('#map-fit').addEventListener('click', () => { state.selId = null; fitMap(); drawMapKeep(); renderMapCard(); });
  $('#map-locate').addEventListener('click', () => { state.selId = null; locate(); });
  $('#map-card').addEventListener('click', (e) => {
    const sp = e.target.closest('[data-speak]');
    if (sp) { const s = state.all.find((x) => x.id === sp.dataset.speak); if (s) speak(s); return; }
    const sh = e.target.closest('[data-show]');
    if (sh) { const s = state.all.find((x) => x.id === sh.dataset.show); if (s) showKorean(s); }
  });
  $('#list').addEventListener('click', (e) => {
    const sp = e.target.closest('[data-speak]');
    if (sp) { const s = state.all.find((x) => x.id === sp.dataset.speak); if (s) speak(s); return; }
    const sh = e.target.closest('[data-show]');
    if (sh) { const s = state.all.find((x) => x.id === sh.dataset.show); if (s) showKorean(s); return; }
    const om = e.target.closest('[data-onmap]');
    if (om) { state.selId = om.dataset.onmap; state.focusId = om.dataset.onmap; setView('map'); renderMapCard(); $('#map-panel').scrollIntoView({ behavior: 'smooth' }); }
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
  state.lang = pickLang();
  applySettings();
  bind();
  const firstVisit = store.get('gu', null) === null;
  state.gu = store.get('gu', DEFAULT_GU);
  state.dong = store.get('dong', '');
  // 외국어로 처음 연 사람은 테크노폴리스(현풍·유가) 묶음부터 보여 준다
  if (firstVisit && foreign()) { state.gu = DEFAULT_GU; state.dong = TECHNO; }
  applyLang();
  try {
    const [d, v] = await Promise.all([
      fetch('data/shelters.json').then((r) => r.json()),
      fetch('data/verify.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ]);
    state.all = d.shelters; state.meta = d; state.verify = v.records || {};
    if (state.gu && !state.all.some((s) => s.gu === state.gu)) state.gu = '';
    applyLang();
  } catch (e) {
    $('#list').innerHTML = `<div class="empty"><strong>${esc(t('load_fail_t'))}</strong><p>${esc(t('load_fail_b'))}</p></div>`;
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
init();
