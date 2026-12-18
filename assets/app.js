/* Seabreeze — İşə qəbul platforması (web interfeys v2) */
(function () {
  'use strict';
  const { call, esc, toast, store } = window.RP;

  /* ======================= SABİTLƏR ======================= */
  const STAGES = ['Müraciət', 'İlkin söhbət', 'Tapşırıq', 'Müsahibə', 'Final', 'Təklif', 'İşə qəbul', 'İmtina'];
  const CLOSED = ['İşə qəbul', 'İmtina'];
  const V_STATUSES = ['Açıq', 'Dayandırılıb', 'Bağlandı', 'Ləğv edildi'];
  const DIFFICULTY = ['Asan', 'Orta', 'Çətin'];
  const PRIORITY = ['Aşağı', 'Normal', 'Yüksək', 'Təcili'];
  const ATTENDANCE = ['İştirak edib', 'İştirak etməyib'];
  const RECS = ['Tövsiyə edirəm', 'Tərəddüd edirəm', 'Tövsiyə etmirəm'];
  const METRICS = {
    P1: { name: 'Vakansiyaların vaxtında bağlanması', short: 'Vaxtında bağlanma', desc: 'Bağlanan vakansiyalardan neçə faizi son tarixə qədər doldurulub' },
    P2: { name: 'Vakansiyanın bağlanma müddəti', short: 'Bağlanma müddəti', desc: 'Açılışdan namizədin təklifi qəbul etməsinə qədər orta gün (dayandırılmış günlər çıxılır)' },
    P3: { name: 'Təklifi qəbul edən namizədlər', short: 'Təklif qəbulu', desc: 'Cavab verilmiş iş təkliflərindən neçə faizi qəbul olunub' },
    P4: { name: 'Sınaq müddətini keçənlər', short: 'Sınağı keçən', desc: 'Sınaq müddəti bitən işçilərdən neçə faizi sınağı keçib' },
    P5: { name: 'Rəhbərlərin razılığı', short: 'Rəhbər razılığı', desc: 'Vakansiya bağlananda struktur rəhbərinin verdiyi orta qiymət (1–5)' },
    P6: { name: 'Müsahibəyə gəlməyənlər', short: 'Gəlməyənlər', desc: 'Aparılan müsahibələrdən neçə faizinə namizəd gəlməyib — az olması yaxşıdır' },
    P7: { name: 'Nəticələrin vaxtında yazılması', short: 'Vaxtında yazma', desc: 'Müsahibə nəticəsinin sistemə vaxtında daxil edilməsi' },
    P8: { name: 'Bağlanan vakansiyalar', short: 'Bağlama faizi', desc: 'Son tarixi çatan vakansiyalardan neçə faizi bağlanıb' }
  };
  const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'];
  const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'];
  const WEEKDAYS = ['B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.', 'B.'];
  const AV_COLORS = ['#0e7c86', '#1a73c0', '#22a58e', '#7c6cec', '#d9822b', '#c0507a', '#3d8b5f', '#5a6fd6'];

  /* ======================= VƏZİYYƏT ======================= */
  const S = {
    data: null, ix: {}, perf: null, audit: null, ui: { dd: null, tip: 0, tipTimer: null }, sel: new Set(), selVac: null, candSel: new Set(),
    f: {
      dash: { period: '6' },
      vac: { q: '', status: 'Aktiv', company: '', rec: '', role: '' },
      cand: { q: '', source: '' },
      board: { vac: '' },
      vd: { stage: '' },
      int: { mode: 'list', status: 'all', kind: '', q: '', week: null, vac: '', rec: '', res: '', from: '', to: '' },
      perf: { preset: 'month', from: '', to: '', company: '', sel: '' },
      admin: { tab: 'users' }
    }
  };
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const isAdmin = () => S.data && S.data.user.role === 'admin';
  const today = () => (S.data ? S.data.today : new Date().toISOString().slice(0, 10));

  /* ======================= KÖMƏKÇİLƏR ======================= */
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  function toDay(s) {
    if (!s) return '';
    if (isDate(s)) return s;
    const d = new Date(s);
    if (isNaN(d)) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baku', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  }
  function fmtD(s) { const d = toDay(s); return d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '—'; }
  function fmtDT(s) {
    if (!s) return '—';
    const d = new Date(s);
    if (isNaN(d)) return esc(s);
    return fmtD(s) + ' ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baku', hour: '2-digit', minute: '2-digit' }).format(d);
  }
  function relTime(s) {
    const d = new Date(s);
    if (isNaN(d)) return fmtD(s);
    const m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 2) return 'indicə';
    if (m < 60) return m + ' dəq əvvəl';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' saat əvvəl';
    const dd = Math.round(h / 24);
    if (dd === 1) return 'dünən';
    if (dd < 30) return dd + ' gün əvvəl';
    return fmtD(s);
  }
  function days(a, b) {
    a = toDay(a); b = toDay(b);
    if (!a || !b) return null;
    return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
  }
  function addDays(a, n) { const d = new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) + n * 86400000); return d.toISOString().slice(0, 10); }
  function addMonths(a, n) {
    let y = +a.slice(0, 4), m = +a.slice(5, 7) - 1 + n; const dd = +a.slice(8, 10);
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(Math.min(dd, last)).padStart(2, '0')}`;
  }
  const monthEnd = (ym) => addDays(addMonths(ym + '-01', 1), -1);
  const mins = (t) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const money = (v) => (v === '' || v == null || isNaN(+v)) ? '—' : (+v).toLocaleString('en-US').replace(/,/g, ' ') + ' ₼';
  const salaryRange = (v) => (v.salaryMin || v.salaryMax) ? (v.salaryMin && v.salaryMax && v.salaryMin !== v.salaryMax ? `${money(v.salaryMin).replace(' ₼', '')}–${money(v.salaryMax)}` : money(v.salaryMax || v.salaryMin)) : '—';
  const opts = (list, sel, empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') + (list || []).map(o => {
    const val = typeof o === 'object' ? o.value : o, lab = typeof o === 'object' ? o.label : o;
    const sv = String(sel == null ? '' : sel), oth = val === 'Digər' && /^Digər:\s*/.test(sv);
    return `<option value="${esc(val)}" ${String(val) === sv || oth ? 'selected' : ''}${oth ? ` data-other="${esc(sv.replace(/^Digər:\s*/, ''))}"` : ''}>${esc(lab)}</option>`;
  }).join('');
  const REASON_EXTRA = ['Müsahibədən keçmədi', 'Daha uyğun namizəd seçildi'];
  function reasonsUs() {
    const l = ((S.data && S.data.settings.rejectReasonsUs) || []).filter(x => x !== 'Digər');
    REASON_EXTRA.forEach(x => { if (!l.includes(x)) l.splice(Math.max(0, l.indexOf('Müsahibəyə gəlmədi')), 0, x); });
    return l.concat('Digər');
  }
  const reasonsCand = () => (S.data && S.data.settings.rejectReasonsCandidate) || [];
  const userName = (id) => (S.ix.user[id] || {}).fullName || '—';
  const candName = (id) => (S.ix.cand[id] || {}).fullName || '—';
  const vacTitle = (id) => id ? ((S.ix.vac[id] || {}).title || '—') : 'Vakansiyasız (ümumi)';
  const sortBy = (arr, fn, desc) => arr.slice().sort((a, b) => { const x = fn(a), y = fn(b); return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1); });
  const lines = (s) => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  const scoreCls = (s) => s == null ? 's-na' : s >= 80 ? 's-hi' : s >= 60 ? 's-mid' : 's-lo';
  const n1 = (x) => (x == null || isNaN(x)) ? '—' : (Math.round(x * 10) / 10).toString().replace('.', ',');
  const parseList = (s) => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  function initials(name) {
    const w = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '?';
    if (w.length === 1) return w[0].slice(0, 2).toLocaleUpperCase('az');
    return (w[1][0] + w[0][0]).toLocaleUpperCase('az');
  }
  function shortName(name) { const w = String(name || '').trim().split(/\s+/); return w.length >= 2 ? `${w[1]} ${w[0]}` : (w[0] || ''); }
  function avColor(key) { let h = 0; String(key).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return AV_COLORS[h % AV_COLORS.length]; }
  const avatar = (name, key, cls) => `<span class="avatar ${cls || ''}" style="background:${avColor(key || name)}" title="${esc(name)}">${esc(initials(name))}</span>`;

  function statusBadge(s) { return `<span class="badge ${{ 'Açıq': 'b-accent', 'Dayandırılıb': 'b-warn', 'Bağlandı': 'b-good' }[s] || ''}">${esc(s)}</span>`; }
  function stageBadge(s) { return `<span class="badge ${s === 'İşə qəbul' ? 'b-good' : s === 'İmtina' ? 'b-bad' : s === 'Təklif' ? 'b-info' : 'b-accent'}">${esc(s)}</span>`; }
  function attBadge(m) {
    if (m.attendance === 'İştirak edib') return `<span class="badge b-good">Keçirilib</span>`;
    if (m.attendance === 'İştirak etməyib') return `<span class="badge b-bad">Gəlmədi</span>`;
    if (m.date < today()) return `<span class="badge b-warn">Nəticə yazılmayıb</span>`;
    return `<span class="badge b-info">Planlaşdırılıb</span>`;
  }
  function resultBadge(r) { if (!r) return '—'; return `<span class="badge ${r === 'Bəyənildi' ? 'b-good' : r === 'Bəyənilmədi' ? 'b-bad' : 'b-warn'}">${esc(r)}</span>`; }

  /* ======================= MƏLUMAT ======================= */
  // Son məlumat brauzerdə saxlanılır: sayt dərhal açılır, təzə məlumat arxa planda yüklənir
  const CACHE_KEY = 'rp_cache';
  function saveCache(b) { try { store.set(CACHE_KEY, JSON.stringify(b), store.get('rp_remember') === '1'); } catch (e) { /* yaddaş dolubsa keçirik */ } }
  function loadCache() { try { const raw = store.get(CACHE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function applyBundle(b, noSave) {
    if (!b) return;
    if (!noSave) saveCache(b);
    S.data = b;
    const map = (arr) => { const o = {}; arr.forEach(x => { o[x.id] = x; }); return o; };
    S.ix = { user: map(b.users), vac: map(b.vacancies), cand: map(b.candidates), app: map(b.applications), int: map(b.interviews) };
    S.perf = null;
  }
  const assistantsOf = (v) => parseList(v && v.assistants);
  const isMain = (v) => v && v.recruiterId === S.data.user.id;
  const isMember = (v) => !!v && (isAdmin() || isMain(v) || assistantsOf(v).includes(S.data.user.id));
  const canManage = (v) => !!v && (isAdmin() || isMain(v));
  const REVIEW_STAGES = ['Müraciət', 'İlkin söhbət', 'Tapşırıq', 'Final', 'Təklif'];
  const stagesFor = (v) => STAGES.filter(s => s !== 'Tapşırıq' || !v || v.hasTask !== 'false');
  const isHist = (v) => !!v && v.historical === 'true';
  // vakansiya üzrə ümumi müraciət: yazılmış say və ya sistemdəki qeydlər (hansı çoxdursa)
  const applicantsOf = (v) => Math.max(parseInt(v.applicantsTotal, 10) || 0, S.data.applications.filter(a => a.vacancyId === v.id).length);
  const flowFor = (v) => stagesFor(v).filter(s => s !== 'İmtina');
  const canEditInt = (m) => !!m && (isAdmin() || (m.vacancyId ? isMember(S.ix.vac[m.vacancyId]) : (m.recruiterId === S.data.user.id || m.createdBy === S.data.user.id)));
  const recruiters = () => S.data.users.filter(u => u.active && u.role !== 'admin');
  const isRec = (id) => { const u = S.ix.user[id]; return !!u && u.role !== 'admin'; };
  const teamIds = (v) => [v.recruiterId].concat(assistantsOf(v)).filter(isRec);
  const noRecruiter = (v) => !!v && !isRec(v.recruiterId);
  function teamAvatars(v) {
    if (noRecruiter(v)) return '<span class="badge b-warn">Recruiter təyin olunmayıb</span>';
    return `<span class="av-stack">${teamIds(v).map((id, i) => `<span class="avatar xs" style="background:${avColor(id)}" title="${esc(userName(id))}${i === 0 ? ' (əsas)' : ' (köməkçi)'}">${esc(initials(userName(id)))}</span>`).join('')}</span>`;
  }
  const appsOfVac = (vid) => S.data.applications.filter(a => a.vacancyId === vid);
  const appsOfCand = (cid) => S.data.applications.filter(a => a.candidateId === cid);
  const intsOfApp = (aid) => sortBy(S.data.interviews.filter(m => m.applicationId === aid), m => m.date + m.startTime);
  const scOfInt = (mid) => S.data.scorecards.filter(s => s.interviewId === mid);
  function intAvg(mid) {
    const vals = scOfInt(mid).filter(s => s.status === 'Təhvil verildi' && s.average !== '' && !isNaN(parseFloat(s.average))).map(s => parseFloat(s.average));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }
  function appAvg(aid) { const vals = intsOfApp(aid).map(m => intAvg(m.id)).filter(x => x != null); return vals.length ? vals[vals.length - 1] : null; }
  function minScoreOf(v) { const n = parseFloat(v && v.minScore); return isNaN(n) ? (+S.data.settings.defaultMinScore || 3) : n; }
  function scoreChip(avg, v) {
    if (avg == null) return '';
    const low = avg < minScoreOf(v);
    return `<span class="badge ${low ? 'b-bad' : 'b-good'}" title="${low ? 'Minimum həddən aşağı' : 'Orta qiymət'}">★ ${n1(avg)}</span>`;
  }

  async function act(action, data, okMsg) {
    try {
      const res = await call(action, data);
      if (res && res.bundle) applyBundle(res.bundle);
      else if (res && res.vacancies) applyBundle(res);
      if (okMsg) toast(okMsg);
      if (res && res.autoRejected) setTimeout(() => toast(`Vakansiyanın planı doldu: müsahibə/Final mərhələsində qalan ${res.autoRejected} namizəd avtomatik "imtina" kimi qeyd olundu (səbəb: daha uyğun namizəd seçildi).`), 200);
      render();
      return res;
    } catch (e) { if (e.auth) logout(true); throw e; }
  }

  /* ======================= İKONLAR ======================= */
  const P = {
    home: '<path d="M12 3 2 11h3v9h6v-6h2v6h6v-9h3z"/>',
    vac: '<path d="M10 2h4a2 2 0 0 1 2 2v2h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4V4a2 2 0 0 1 2-2zm4 4V4h-4v2h4zM2 12h20v1H2z"/>',
    cand: '<path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.3 0-7 1.2-7 3.5V19h7v-2.5c0-.9.4-1.8 1.1-2.5A10 10 0 0 0 8 13zm8 0c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z"/>',
    board: '<path d="M3 3h5v18H3zM10 3h5v12h-5zM17 3h4v8h-4z"/>',
    int: '<path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zM7 12h5v5H7z"/>',
    perf: '<path d="M4 20h16v2H4zM5 10h3v8H5zm5.5-6h3v14h-3zM16 13h3v5h-3z"/>',
    admin: '<path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7 7 0 0 0-1.7-1L15 3h-4l-.4 2.9a7 7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7 7 0 0 0 1.7 1L11 21h4l.4-2.9a7 7 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 3.5-3.5 3.5 3.5 0 0 1-3.5 3.5z"/>',
    out: '<path d="M10 17l1.4-1.4L8.8 13H20v-2H8.8l2.6-2.6L10 7l-5 5zM4 5h8V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8v-2H4z" />',
    bell: '<path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.9V4a1 1 0 0 0-2 0v1.1A6 6 0 0 0 6 11v5l-2 2v1h16v-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    cal: '<path d="M7 3v2M17 3v2M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    chev: '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    down: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    chart: '<path d="M4 20V10h3v10zm6.5 0V4h3v16zM17 20v-7h3v7z"/>',
    pie: '<path d="M11 2v10l8.7 5A10 10 0 1 1 11 2zm2 0a10 10 0 0 1 8.6 13.3L13 10.4z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    star: '<path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.3 5.5 22l1.7-7.4-5.7-5 7.5-.7z"/>',
    target: '<g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5.5"/><circle cx="11" cy="13" r="2"/><path d="M11 13 20 4M17 4h3v3" stroke-linecap="round"/></g>',
    plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    arrow: '<path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const ic = (k, extra) => `<svg viewBox="0 0 24 24" fill="currentColor" ${extra || ''}>${P[k]}</svg>`;
  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3fc4d0"/><stop offset="1" stop-color="#0d7a8c"/></linearGradient></defs>
    <circle cx="32" cy="32" r="30" fill="url(#lg1)" opacity=".18"/><path d="M6 34c7-9 15-9 22-3s15 6 22-1c2 0 6 1 8 3-6 8-15 10-23 5S17 31 6 34z" fill="#e8f7fa"/>
    <path d="M8 26c6-8 16-10 24-4 6 5 13 5 20 0-4 8-13 11-21 7S14 22 8 26z" fill="#7fd3dd"/><path d="M10 42c8-5 15-4 21 0s14 4 21-1c-5 7-13 10-21 7s-13-7-21-6z" fill="#2aa6b6"/></svg>`;
  const brand = (dark) => `<div class="brand">${LOGO}<div class="brand-name">Seabreeze<small>İşə Qəbul Platforması</small></div></div>`;

  /* ======================= TARİX (gün.ay.il) VƏ SAAT (24 saat) ======================= */
  // Brauzerin öz tarix/saat xanaları Windows dilinə görə ay/gün/il və AM/PM göstərir.
  // Ona görə bütün belə xanalar avtomatik olaraq öz xanalarımızla əvəz olunur.
  const isoToDmy = (iso) => isDate(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '';
  function dmyToIso(str) {
    const m = String(str || '').trim().match(/^(\d{1,2})[.\/\-\s](\d{1,2})[.\/\-\s](\d{2}|\d{4})$/);
    if (!m) return null;
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    const iso = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    const dt = new Date(iso + 'T00:00:00Z');
    return isNaN(dt) || dt.toISOString().slice(0, 10) !== iso ? null : iso;
  }
  function normTime(str) {
    const s = String(str || '').trim();
    if (!s) return '';
    let h, m;
    const mm = s.match(/^(\d{1,2})\s*[:.,\s]\s*(\d{1,2})$/);
    if (mm) { h = +mm[1]; m = +mm[2]; }
    else if (/^\d{1,4}$/.test(s)) { if (s.length <= 2) { h = +s; m = 0; } else { h = +s.slice(0, s.length - 2); m = +s.slice(-2); } }
    else return null;
    if (h > 23 || m > 59) return null;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }
  function enhanceTime(inp) {
    if (inp.dataset.t24) return;
    inp.dataset.t24 = '1';
    inp.type = 'text'; inp.inputMode = 'numeric'; inp.maxLength = 5; inp.placeholder = 'SS:DD'; inp.autocomplete = 'off';
    inp.classList.add('time24');
    if (!document.getElementById('timeList')) {
      const dl = document.createElement('datalist'); dl.id = 'timeList';
      const list = []; for (let h = 7; h <= 21; h++) ['00', '15', '30', '45'].forEach(m => list.push(String(h).padStart(2, '0') + ':' + m));
      dl.innerHTML = list.map(t => `<option value="${t}">`).join('');
      document.body.appendChild(dl);
    }
    inp.setAttribute('list', 'timeList');
    const fix = () => { const v = normTime(inp.value); inp.classList.toggle('bad', v === null); if (v !== null && v !== inp.value) inp.value = v; };
    inp.addEventListener('change', fix);
    inp.addEventListener('blur', fix);
  }
  function enhanceDate(hidden) {
    if (hidden.dataset.dp) return;
    hidden.dataset.dp = '1';
    const vis = document.createElement('input');
    vis.type = 'text'; vis.className = 'date-dmy'; vis.placeholder = 'gg.aa.iiii'; vis.autocomplete = 'off'; vis.maxLength = 10; vis.inputMode = 'numeric';
    if (hidden.name) vis.dataset.for = hidden.name;
    if (hidden.dataset.k) vis.dataset.kfor = hidden.dataset.k;
    if (hidden.dataset.filter) vis.dataset.ffor = hidden.dataset.filter;
    if (hidden.title) vis.title = hidden.title;
    vis.value = isoToDmy(hidden.value);
    vis.disabled = hidden.disabled;
    const wrap = document.createElement('span');
    wrap.className = 'dp-wrap';
    hidden.parentNode.insertBefore(wrap, hidden);
    hidden.type = 'hidden';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dp-btn'; btn.tabIndex = -1; btn.title = 'Təqvim'; btn.innerHTML = ic('cal');
    wrap.appendChild(vis); wrap.appendChild(btn); wrap.appendChild(hidden);
    // gizli xana dəyişəndə (məs. kod tərəfindən) görünən xananı yenilə
    new MutationObserver(() => { vis.disabled = hidden.disabled; }).observe(hidden, { attributes: true, attributeFilter: ['disabled'] });
    const setIso = (iso) => {
      vis.value = isoToDmy(iso);
      vis.classList.remove('bad');
      if (hidden.value !== iso) {
        hidden.value = iso;
        hidden.dispatchEvent(new Event('input', { bubbles: true }));
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    const sync = () => {
      const t = vis.value.trim();
      if (!t) return setIso('');
      const iso = dmyToIso(t);
      const min = hidden.getAttribute('min'), max = hidden.getAttribute('max');
      if (!iso || (min && iso < min) || (max && iso > max)) { vis.classList.add('bad'); vis.title = !iso ? 'Tarixi gün.ay.il şəklində yazın (məs. 25.11.2026)' : 'Bu tarix seçilə bilməz'; return; }
      setIso(iso);
    };
    vis.addEventListener('input', () => {
      // rəqəmləri yazdıqca nöqtələr avtomatik qoyulur: 25112026 → 25.11.2026
      const d = vis.value.replace(/\D/g, '');
      if (/^\d{2}(\.\d{2})?\.?\d*$|^\d+$/.test(vis.value) && d.length >= 3) vis.value = d.slice(0, 2) + '.' + d.slice(2, 4) + (d.length > 4 ? '.' + d.slice(4, 8) : '');
      if (/\d{4}$/.test(vis.value) && dmyToIso(vis.value)) sync();
    });
    vis.addEventListener('change', sync);
    vis.addEventListener('blur', sync);
    hidden._setIso = setIso;
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (!vis.disabled) openCal(vis, hidden, setIso); });
  }
  let calPop = null;
  function closeCal() { if (calPop) { calPop.remove(); calPop = null; } }
  function openCal(vis, hidden, setIso) {
    closeCal();
    const min = hidden.getAttribute('min'), max = hidden.getAttribute('max');
    const sel = hidden.value || '';
    let view = (sel || today()).slice(0, 7);
    const pop = document.createElement('div');
    pop.className = 'dp-pop';
    const draw = () => {
      const y = +view.slice(0, 4), m = +view.slice(5, 7);
      const first = new Date(Date.UTC(y, m - 1, 1)), lead = (first.getUTCDay() + 6) % 7, dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
      let cells = '';
      for (let i = 0; i < lead; i++) cells += '<span></span>';
      for (let dd = 1; dd <= dim; dd++) {
        const iso = `${view}-${String(dd).padStart(2, '0')}`;
        const off = (min && iso < min) || (max && iso > max);
        cells += `<button type="button" data-d="${iso}" class="${iso === sel ? 'sel' : ''} ${iso === today() ? 'tod' : ''}" ${off ? 'disabled' : ''}>${dd}</button>`;
      }
      pop.innerHTML = `<div class="dp-head"><button type="button" data-nav="-1">‹</button><b>${MONTHS[m - 1]} ${y}</b><button type="button" data-nav="1">›</button></div>
        <div class="dp-grid">${WEEKDAYS.map(w => `<i>${w}</i>`).join('')}${cells}</div>
        <div class="dp-foot"><button type="button" data-d="${today()}" ${(max && today() > max) || (min && today() < min) ? 'disabled' : ''}>Bu gün</button><button type="button" data-clear="1">Təmizlə</button></div>`;
    };
    draw();
    pop.addEventListener('mousedown', (e) => e.preventDefault());
    pop.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.nav) { view = addMonths(view + '-01', +b.dataset.nav).slice(0, 7); draw(); return; }
      if (b.dataset.clear) { setIso(''); closeCal(); return; }
      if (b.dataset.d) { setIso(b.dataset.d); closeCal(); }
    });
    document.body.appendChild(pop);
    const r = vis.getBoundingClientRect();
    const h = pop.offsetHeight;
    pop.style.left = Math.min(r.left, window.innerWidth - pop.offsetWidth - 8) + 'px';
    pop.style.top = (r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
    calPop = pop;
  }
  document.addEventListener('mousedown', (e) => { if (calPop && !calPop.contains(e.target) && !e.target.closest('.dp-btn')) closeCal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCal(); });
  window.addEventListener('resize', closeCal);
  document.addEventListener('scroll', closeCal, true);
  // "Digər" seçiləndə yanında yazmaq üçün xana çıxır; dəyər "Digər: ..." kimi saxlanır
  const otherVal = (sel) => sel.value === 'Digər' && sel._oth && sel._oth.value.trim() ? 'Digər: ' + sel._oth.value.trim() : sel.value;
  function enhanceOther(sel) {
    if (sel._oth || !sel.querySelector('option[value="Digər"]') || !/reason|Reason|absence/i.test(sel.name || sel.dataset.r || '')) return;
    const inp = document.createElement('input');
    inp.className = 'other-txt'; inp.placeholder = 'Səbəbi yazın…'; inp.maxLength = 300;
    const o = sel.querySelector('option[value="Digər"]');
    inp.value = o.dataset.other || '';
    sel.insertAdjacentElement('afterend', inp);
    sel._oth = inp;
    const upd = () => { inp.style.display = sel.value === 'Digər' && !sel.disabled ? '' : 'none'; };
    sel.addEventListener('change', () => { upd(); if (sel.value === 'Digər') inp.focus(); });
    new MutationObserver(upd).observe(sel, { attributes: true, attributeFilter: ['disabled'] });
    upd();
  }
  function enhanceInputs(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'SELECT') enhanceOther(root);
    $$('select', root).forEach(enhanceOther);
    if (root.matches && root.matches('input[type=date]')) enhanceDate(root);
    if (root.matches && root.matches('input[type=time]')) enhanceTime(root);
    $$('input[type=date]', root).forEach(enhanceDate);
    $$('input[type=time]', root).forEach(enhanceTime);
  }
  new MutationObserver((muts) => { muts.forEach(mu => mu.addedNodes.forEach(n => { if (n.nodeType === 1) enhanceInputs(n); })); })
    .observe(document.documentElement, { childList: true, subtree: true });

  /* ======================= MODAL ======================= */
  function formData(form) {
    const o = {};
    $$('input, select, textarea', form).forEach(el => {
      if (!el.name || el.disabled) return;
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; return; }
      if (el.type === 'checkbox') {
        if (el.dataset.multi) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); }
        else o[el.name] = el.checked;
        return;
      }
      if (el.tagName === 'SELECT' && el.value === 'Digər' && el._oth && el._oth.value.trim()) { o[el.name] = 'Digər: ' + el._oth.value.trim(); return; }
      o[el.name] = el.classList.contains('time24') ? (normTime(el.value) || el.value.trim()) : el.value.trim();
    });
    return o;
  }
  function modal({ title, body, size, foot, submitText, onSubmit, locked, onOpen, danger }) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    const footer = foot === false ? '' : `<div class="modal-foot">${foot || ((locked ? '' : '<button type="button" class="btn" data-close>İmtina</button>') + (onSubmit ? `<button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(submitText || 'Yadda saxla')}</button>` : ''))}</div>`;
    back.innerHTML = `<form class="modal ${size || ''}" novalidate autocomplete="off">
      <div class="modal-head"><h2>${title}</h2>${locked ? '' : '<button type="button" class="x" data-close aria-label="Bağla">×</button>'}</div>
      <div class="modal-body"><div class="err-slot"></div>${body}</div>${footer}</form>`;
    document.body.appendChild(back);
    const form = back.querySelector('form');
    const close = () => back.remove();
    back.addEventListener('mousedown', (e) => { back._down = e.target === back; });
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { e.preventDefault(); close(); }
      else if (e.target === back && back._down && !locked) close();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!onSubmit) return close();
      const btn = form.querySelector('[type=submit]');
      if (btn) btn.disabled = true;
      $('.err-slot', form).innerHTML = '';
      try {
        const r = await onSubmit(formData(form), form, close);
        if (r !== false) close();
      } catch (err) {
        $('.err-slot', form).innerHTML = `<div class="err-box" style="margin-bottom:12px">${esc(err.message)}</div>`;
        back.scrollTop = 0;
      } finally { if (btn) btn.disabled = false; }
    });
    wireConditional(form);
    if (onOpen) onOpen(form, close);
    const first = form.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea');
    if (first && !first.value && !first.disabled) first.focus();
    return { el: back, form, close };
  }
  function wireConditional(form) {
    const update = () => {
      const fd = formData(form);
      $$('[data-show],[data-hide]', form).forEach(el => {
        const spec = el.dataset.show || el.dataset.hide;
        const [name, vals] = spec.split('=');
        const match = vals.split('|').includes(String(fd[name] == null ? '' : fd[name]));
        const visible = el.dataset.show ? match : !match;
        el.classList.toggle('hidden', !visible);
        $$('input,select,textarea', el).forEach(i => { i.disabled = !visible; });
      });
    };
    form.addEventListener('change', update);
    form._updateCond = update;
    update();
  }
  function confirmBox(title, text, okText, danger) {
    return new Promise((resolve) => {
      let done = false;
      const m = modal({ title: esc(title), size: 'sm', body: `<div style="font-size:14.5px">${text}</div>`, submitText: okText || 'Təsdiq et', danger, onSubmit: () => { done = true; resolve(true); } });
      const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { obs.disconnect(); if (!done) resolve(false); } });
      obs.observe(document.body, { childList: true });
    });
  }
  const field = (label, inner, opt = {}) => `<label class="f ${opt.full ? 'full' : ''}" ${opt.attr || ''}><span>${esc(label)}${opt.req ? ' <span class="req">*</span>' : ''}</span>${inner}</label>`;

  /* ======================= GİRİŞ ======================= */
  let loginTab = 'rec';
  let loginRecruiters = null;
  // "Məni xatırla": hər istifadəçi üçün bu cihazda saxlanılan giriş açarı (parolun özü saxlanılmır)
  const devices = {
    all() { try { return JSON.parse(localStorage.getItem('rp_devices') || '{}'); } catch (e) { return {}; } },
    get(u) { return this.all()[String(u || '').toLowerCase()] || ''; },
    set(u, t) { const d = this.all(); if (t) d[String(u).toLowerCase()] = t; else delete d[String(u).toLowerCase()]; try { localStorage.setItem('rp_devices', JSON.stringify(d)); } catch (e) { /* */ } }
  };
  async function renderLogin(msg) {
    document.title = 'Giriş — Seabreeze İşə Qəbul';
    $('#root').innerHTML = `<div class="login-wrap">
      <div class="login-hero">${brand(true)}
        <div><h2>İşə qəbul prosesini bir yerdən idarə edin</h2><p>Vakansiyalar, namizədlər, müsahibələr və komandanın performansı — hamısı bir platformada.</p></div><div></div></div>
      <div class="login-side"><form class="card login-card" id="loginForm" autocomplete="on">
        <h2 style="font-size:24px;margin-bottom:6px">Xoş gəlmisiniz</h2>
        <p class="muted" style="margin:0 0 20px">Hesabınıza daxil olun</p>
        <div class="seg-tabs"><button type="button" data-tab="rec" class="${loginTab === 'rec' ? 'active' : ''}">Recruiter</button><button type="button" data-tab="adm" class="${loginTab === 'adm' ? 'active' : ''}">Admin</button></div>
        ${msg ? `<div class="err-box" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
        <div class="grid" style="gap:14px">
          ${loginTab === 'rec'
            ? field('Recruiter', `<select name="username" required><option value="">${loginRecruiters ? 'Adınızı seçin…' : 'Yüklənir…'}</option>${(loginRecruiters || []).map(r => `<option value="${esc(r.username)}" ${store.get('rp_last') === r.username ? 'selected' : ''}>${esc(r.fullName)}</option>`).join('')}</select>`)
            : field('İstifadəçi adı', `<input name="username" value="admin" autocomplete="username" autocapitalize="none">`)}
          ${field('Parol', '<input name="password" type="password" autocomplete="current-password">')}
          <div id="savedNote" class="info-box small hidden" style="margin-top:-6px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span>✓ Bu cihazda yadda saxlanılıb — parol yazmadan daxil ola bilərsiniz.</span><button type="button" class="btn-link small" id="forgetBtn">Unut</button></div>
          <label class="check"><input type="checkbox" name="remember" ${store.get('rp_remember') !== '0' ? 'checked' : ''}> Məni xatırla <span class="muted small">(30 gün)</span></label>
          <button class="btn btn-primary btn-lg" type="submit">Daxil ol</button>
        </div>
        <p class="muted small" style="margin:16px 0 0">${loginTab === 'rec' ? 'Parolu unutmusunuzsa, admin ilə əlaqə saxlayın.' : 'Admin parolunu unutmusunuzsa, Apps Script-də "adminParolunuSifirla" funksiyasını işə salın.'}</p>
      </form></div></div>`;
    const f = $('#loginForm');
    $$('.seg-tabs button', f).forEach(b => b.addEventListener('click', () => { loginTab = b.dataset.tab; renderLogin(); }));
    const syncSaved = () => {
      const has = !!devices.get(f.username.value);
      $('#savedNote', f).classList.toggle('hidden', !has);
      f.password.placeholder = has ? '••••••••  (yadda saxlanılıb)' : '';
      if (has) f.remember.checked = true;
    };
    f.username.addEventListener(loginTab === 'rec' ? 'change' : 'input', syncSaved);
    $('#forgetBtn', f).addEventListener('click', () => {
      const t = devices.get(f.username.value);
      if (t) call('forgetDevice', { deviceToken: t }).catch(() => {});
      devices.set(f.username.value, '');
      syncSaved(); f.password.focus();
    });
    syncSaved();
    if (f.password && (loginTab === 'adm' || f.username.value) && !devices.get(f.username.value)) f.password.focus();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!f.username.value) { renderLogin('Adınızı seçin.'); return; }
      const uname = f.username.value;
      const dev = devices.get(uname);
      if (!f.password.value && !dev) { renderLogin('Parolu daxil edin.'); return; }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      const remember = f.remember.checked;
      if (loginTab === 'rec') store.set('rp_last', uname, true);
      try {
        const d = await call('login', { username: uname, password: f.password.value, deviceToken: f.password.value ? '' : dev, remember, asAdmin: loginTab === 'adm' });
        if (remember && d.deviceToken) devices.set(uname, d.deviceToken);
        else if (!remember && dev) { devices.set(uname, ''); if (f.password.value) call('forgetDevice', { deviceToken: dev }).catch(() => {}); }
        store.set('rp_token', d.token, remember);
        store.set('rp_remember', remember ? '1' : '0', true);
        if (loginTab === 'rec') store.set('rp_last', f.username.value, true);
        if (d.bundle) { applyBundle(d.bundle); shell(); render(); if (S.data.user.mustChange) passwordModal(true); }
        else await boot();
      } catch (err) {
        if (err.device) devices.set(uname, '');
        btn.disabled = false; renderLogin(err.message);
      }
    });
    if (loginTab === 'rec' && !loginRecruiters) {
      try { loginRecruiters = (await call('loginOptions', {})).recruiters; renderLogin(msg); }
      catch (err) { loginRecruiters = []; renderLogin(err.message); }
    }
  }
  async function logout(expired) {
    try { if (!expired) await call('logout', {}); } catch (e) { /* */ }
    store.del('rp_token');
    store.del(CACHE_KEY);
    S.data = null;
    clearInterval(S.ui.tipTimer);
    renderLogin(expired ? 'Sessiya bitib, yenidən daxil olun.' : '');
  }
  function passwordModal(forced) {
    modal({
      title: forced ? 'Yeni parol təyin edin' : 'Parolu dəyiş', locked: forced, size: 'sm',
      body: `${forced ? '<div class="info-box" style="margin-bottom:12px">Təhlükəsizlik üçün müvəqqəti parolu dəyişməlisiniz.</div>' : ''}
        <div class="grid" style="gap:12px">
        ${field('Cari parol', '<input type="password" name="oldPassword" autocomplete="current-password">', { req: 1 })}
        ${field('Yeni parol', '<input type="password" name="newPassword" autocomplete="new-password">', { req: 1 })}
        ${field('Yeni parolun təkrarı', '<input type="password" name="newPassword2" autocomplete="new-password">', { req: 1 })}
        <div class="muted small">Ən azı 8 simvol; həm hərf, həm rəqəm olmalıdır.</div></div>`,
      submitText: 'Parolu dəyiş',
      onSubmit: async (d) => {
        if (d.newPassword !== d.newPassword2) throw new Error('Yeni parollar eyni deyil.');
        await act('changePassword', d, 'Parol dəyişdirildi.');
      }
    });
  }

  /* ======================= QABIQ VƏ MARŞRUT ======================= */
  function routeParts() { return (location.hash.replace(/^#\/?/, '') || 'panel').split('/'); }
  function shell() {
    const u = S.data.user;
    const nav = [['panel', 'Panel', 'home'], ['vacancies', 'Vakansiyalar', 'vac'], ['candidates', 'Namizədlər', 'cand'], ['board', 'Mərhələ lövhəsi', 'board'], ['interviews', 'Müsahibələr', 'int'], ['performance', 'Performans', 'perf']];
    if (isAdmin()) nav.push(['admin', 'Admin', 'admin']);
    $('#root').innerHTML = `<div class="app">
      <aside class="sidebar">${brand(true)}
        <nav class="nav">${nav.map(([r, l, i]) => `<a href="#/${r}" data-route="${r}">${ic(i)}<span>${l}</span>${r === 'admin' ? ic('chev', 'class="chev"') : ''}</a>`).join('')}</nav>
        <div class="sidebar-foot"><div class="me">${avatar(u.fullName, u.id)}<div><div class="who">${esc(shortName(u.fullName))}</div><div class="role">${u.role === 'admin' ? 'Administrator' : 'Recruiter'}</div></div></div>
          <button class="logout" data-act="logout">${ic('out')}<span>Çıxış</span></button></div>
      </aside>
      <main class="main" id="main"></main></div>`;
  }
  function notices() {
    const d = S.data, t = today(), out = [];
    d.interviews.filter(m => m.date < t && !m.attendance && canEditInt(m)).forEach(m => out.push({ c: '#d9822b', t: `Müsahibə nəticəsi yazılmayıb: ${candName(m.candidateId)}`, s: `${fmtD(m.date)} · ${vacTitle(m.vacancyId)}`, act: 'openInterview', id: m.id }));
    d.interviews.filter(m => (m.date === t) && !m.attendance).forEach(m => out.push({ c: '#1a73c0', t: `Bu gün müsahibə: ${candName(m.candidateId)}`, s: `${m.startTime} · ${vacTitle(m.vacancyId)}`, act: 'openInterview', id: m.id }));
    d.applications.filter(a => a.stage === 'Təklif' && (!a.offerResponse || a.offerResponse === 'Gözlənilir')).forEach(a => out.push({ c: '#7c6cec', t: `Təklif cavab gözləyir: ${candName(a.candidateId)}`, s: `${days(a.offerDate, t)} gündür · ${vacTitle(a.vacancyId)}`, act: 'openApp', id: a.id }));
    d.applications.filter(a => a.stage === 'İşə qəbul' && isDate(a.probationEnd) && a.probationEnd <= addDays(t, 14) && !a.probationResult).forEach(a => out.push({ c: '#22a58e', t: `Sınaq müddəti bitir: ${candName(a.candidateId)}`, s: `${fmtD(a.probationEnd)} · nəticəni qeyd edin`, act: 'openApp', id: a.id }));
    d.vacancies.filter(v => v.status === 'Açıq' && isDate(v.deadline) && v.deadline < t && isMember(v)).forEach(v => out.push({ c: '#c43d32', t: `Son tarixi keçib: ${v.title}`, s: `${fmtD(v.deadline)} · ${v.company}`, href: '#/vacancy/' + v.id }));
    return out;
  }
  function topbar(title, sub) {
    const u = S.data.user, t = today();
    const n = notices();
    const dd = S.ui.dd;
    return `<div class="topbar"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      <div class="top-right">
        <div class="date-chip">${ic('cal')}<div><b>${fmtD(t)}</b><span>Bütün komandamız üçün uğurlu gün!</span></div></div>
        <div class="rel"><button class="icon-btn" data-act="dd" data-dd="notif" aria-label="Bildirişlər">${ic('bell')}${n.length ? `<span class="dot">${n.length > 99 ? '99+' : n.length}</span>` : ''}</button>
          ${dd === 'notif' ? `<div class="dropdown notif"><div class="dd-head">Bildirişlər (${n.length})</div>${n.length ? n.map(x => `<div class="item" ${x.href ? `data-href="${esc(x.href)}" data-act="goHref"` : `data-act="${x.act}" data-id="${esc(x.id)}"`}><span class="ic" style="background:${x.c}"></span><div><div style="font-weight:600">${esc(x.t)}</div><div class="muted small">${esc(x.s)}</div></div></div>`).join('') : '<div class="empty small">Yeni bildiriş yoxdur.</div>'}</div>` : ''}</div>
        <div class="rel"><button class="profile-btn" data-act="dd" data-dd="profile">${avatar(u.fullName, u.id)}${ic('down')}</button>
          ${dd === 'profile' ? `<div class="dropdown"><div class="dd-head">${esc(u.fullName)}<div class="muted small" style="font-weight:500">${u.role === 'admin' ? 'Administrator' : 'Recruiter'}</div></div><button class="dd" data-act="pw">Parolu dəyiş</button><button class="dd" data-act="logout">Çıxış</button></div>` : ''}</div>
      </div></div>`;
  }
  function render() {
    if (!S.data) return;
    if (!$('#main')) shell();
    clearInterval(S.ui.tipTimer);
    const [r, id] = routeParts();
    const routeKey = r === 'vacancy' ? 'vacancies' : r;
    $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.route === routeKey));
    if (r === 'admin' && !isAdmin()) { location.hash = '#/panel'; return; }
    const views = { panel: viewPanel, vacancies: viewVacancies, vacancy: () => viewVacancy(id), candidates: viewCandidates, board: viewBoard, interviews: viewInterviews, performance: viewPerformance, admin: viewAdmin };
    const fn = views[r] || viewPanel;
    const keep = window.scrollY;
    $('#main').innerHTML = fn();
    window.scrollTo(0, keep);
    const titles = { panel: 'Panel', vacancies: 'Vakansiyalar', vacancy: 'Vakansiya', candidates: 'Namizədlər', board: 'Mərhələ lövhəsi', interviews: 'Müsahibələr', performance: 'Performans', admin: 'Admin' };
    document.title = (titles[r] || 'Panel') + ' — Seabreeze İşə Qəbul';
    if (r === 'board') wireBoard();
    if (r === 'performance') loadPerformance();
    if (r === 'admin' && S.f.admin.tab === 'audit' && !S.audit) loadAudit();
    if (r === 'admin' && S.f.admin.tab === 'params') wireWeights();
    if (r === 'panel' || !views[r]) startTips();
  }
  window.addEventListener('hashchange', () => { S.ui.dd = null; window.scrollTo(0, 0); render(); });

  /* ======================= QRAFİKLƏR ======================= */
  function smoothPath(pts) {
    if (pts.length < 2) return pts.length ? `M${pts[0].x},${pts[0].y}` : '';
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const lo = Math.min(p1.y, p2.y), hi = Math.max(p1.y, p2.y);
      const clampY = (y) => Math.max(lo, Math.min(hi, y)); // əyri nöqtələrdən kənara çıxmasın
      const c1x = p1.x + (p2.x - p0.x) / 6, c1y = clampY(p1.y + (p2.y - p0.y) / 6);
      const c2x = p2.x - (p3.x - p1.x) / 6, c2y = clampY(p2.y - (p3.y - p1.y) / 6);
      d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x},${p2.y}`;
    }
    return d;
  }
  function sparkSvg(vals, color, id) {
    const W = 200, H = 52, max = Math.max(1, ...vals), min = Math.min(0, ...vals);
    const pts = vals.map((v, i) => ({ x: Math.round(i * W / Math.max(1, vals.length - 1)), y: Math.round(H - 6 - (v - min) / (max - min || 1) * (H - 16)) }));
    const path = smoothPath(pts);
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="sg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      <path d="${path} L${W},${H} L0,${H} Z" fill="url(#sg${id})"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.2"/></svg>`;
  }
  function lineChart(labels, series, opt) {
    opt = opt || {};
    const W = 640, H = 240, L = 40, R = 30, T = 18, B = 34;
    const all = series.flatMap(s => s.values.filter(v => v != null));
    let max = Math.max(opt.minMax || 1, ...all);
    if (opt.percent) max = 100; else max = Math.ceil(max);
    const step = opt.percent ? 25 : Math.max(1, Math.ceil(max / 4));
    const top = opt.percent ? 100 : step * Math.ceil(max / step);
    const X = (i) => L + i * (W - L - R) / Math.max(1, labels.length - 1);
    const Y = (v) => T + (1 - v / top) * (H - T - B);
    const grid = []; for (let v = 0; v <= top; v += step) grid.push(v);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">
      <defs>${series.map((s, k) => `<linearGradient id="lc${k}${opt.id || ''}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".25"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`).join('')}</defs>
      ${grid.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e7edf2"/><text x="${L - 10}" y="${Y(v) + 4}" font-size="11" fill="#7d8f9d" text-anchor="end">${v}</text>`).join('')}
      ${labels.map((l, i) => `<line x1="${X(i)}" x2="${X(i)}" y1="${T}" y2="${H - B}" stroke="#f0f4f7"/><text x="${X(i)}" y="${H - 12}" font-size="12" fill="#44596a" text-anchor="middle">${esc(l)}</text>`).join('')}
      ${series.map((s, k) => {
        const pts = s.values.map((v, i) => v == null ? null : { x: X(i), y: Y(v), v });
        const segs = []; let cur = [];
        pts.forEach(p => { if (!p) { if (cur.length) segs.push(cur); cur = []; } else cur.push(p); });
        if (cur.length) segs.push(cur);
        return segs.map(sg => `${s.area !== false ? `<path d="${smoothPath(sg)} L${sg[sg.length - 1].x},${H - B} L${sg[0].x},${H - B} Z" fill="url(#lc${k}${opt.id || ''})"/>` : ''}
          <path d="${smoothPath(sg)}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.5}" ${s.dash ? 'stroke-dasharray="5 5"' : ''}/>
          ${sg.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${s.dash ? 3 : 5}" fill="${s.color}" stroke="#fff" stroke-width="2"><title>${esc(s.name || '')}: ${n1(p.v)}</title></circle>${opt.labels && !s.dash ? `<text x="${p.x}" y="${p.y - 10}" font-size="11.5" font-weight="700" text-anchor="middle" fill="#0f2533">${n1(p.v)}</text>` : ''}`).join('')}`).join('');
      }).join('')}
    </svg>`;
  }
  function donut(parts, total, label) {
    const R = 70, C = 2 * Math.PI * R;
    let off = 0;
    const sum = parts.reduce((a, p) => a + p.v, 0);
    return `<svg viewBox="0 0 200 200" width="190" height="190" role="img">
      <circle cx="100" cy="100" r="${R}" fill="none" stroke="#edf2f6" stroke-width="30"/>
      ${sum ? parts.filter(p => p.v).map(p => { const len = p.v / sum * C; const s = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${p.c}" stroke-width="30" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${esc(p.l)}: ${p.v}</title></circle>`; off += len; return s; }).join('') : ''}
      <text x="100" y="98" text-anchor="middle" font-size="30" font-weight="700" fill="#0f2533">${total}</text>
      <text x="100" y="122" text-anchor="middle" font-size="13" fill="#44596a">${esc(label)}</text></svg>`;
  }
  function ring(score, size) {
    size = size || 150;
    const R = 58, C = 2 * Math.PI * R, v = score == null ? 0 : score;
    const color = score == null ? '#c9d6df' : score >= 80 ? '#1b8a5a' : score >= 60 ? '#d9822b' : '#c43d32';
    return `<svg viewBox="0 0 140 140" width="${size}" height="${size}"><circle cx="70" cy="70" r="${R}" fill="none" stroke="#edf2f6" stroke-width="12"/>
      <circle cx="70" cy="70" r="${R}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${v / 100 * C} ${C}" transform="rotate(-90 70 70)"/>
      <text x="70" y="70" text-anchor="middle" font-size="32" font-weight="700" fill="#0f2533">${score == null ? '—' : Math.round(score)}</text>
      <text x="70" y="92" text-anchor="middle" font-size="12" fill="#7d8f9d">${score == null ? 'məlumat azdır' : '/ 100'}</text></svg>`;
  }

  /* ======================= PANEL ======================= */
  function monthsBack(n) { const ym = today().slice(0, 7); return Array.from({ length: n }, (_, i) => addMonths(ym + '-01', i - n + 1).slice(0, 7)); }
  function deltaBadge(cur, prev) {
    if (!prev && !cur) return '<span class="delta flat">0%</span>';
    if (!prev) return '<span class="delta">↑ yeni</span>';
    const p = Math.round((cur - prev) / prev * 100);
    return `<span class="delta ${p < 0 ? 'down' : p === 0 ? 'flat' : ''}">${p < 0 ? '↓' : '↑'} ${p > 0 ? '+' : ''}${p}%</span>`;
  }
  function activities(limit) {
    const d = S.data, ev = [];
    d.vacancies.forEach(v => ev.push({ at: v.createdAt, by: v.createdBy, text: `Yeni vakansiya əlavə etdi: “${v.title}”`, c: '#0e7c86' }));
    const myCands = new Set(d.applications.map(a => a.candidateId).concat(d.interviews.map(m => m.candidateId)));
    d.candidates.forEach(c => { if (c.createdBy && (isAdmin() || c.createdBy === d.user.id || myCands.has(c.id))) ev.push({ at: c.createdAt, by: c.createdBy, text: `Yeni namizəd əlavə etdi: ${c.fullName}`, c: '#1a73c0' }); });
    d.applications.forEach(a => parseList(a.stageHistory).slice(1).forEach(h => ev.push({ at: h.at, by: h.by, text: `${candName(a.candidateId)}: ${h.kind === 'back' ? 'geri qaytarıldı' : h.kind === 'reopen' ? 'proses bərpa edildi' : 'mərhələ dəyişdi'} → “${h.stage}”`, c: h.stage === 'İmtina' ? '#c43d32' : h.stage === 'İşə qəbul' ? '#1b8a5a' : '#7c6cec' })));
    d.interviews.forEach(m => ev.push({ at: m.createdAt, by: m.createdBy, text: `Müsahibə təyin edildi: ${candName(m.candidateId)}, ${fmtD(m.date)} ${m.startTime}`, c: '#22a58e' }));
    d.scorecards.filter(s => s.status === 'Təhvil verildi' && s.submittedAt).forEach(s => { const m = S.ix.int[s.interviewId] || {}; ev.push({ at: s.submittedAt, name: s.evaluatorName, key: s.userId || s.evaluatorName, text: `Qiymətləndirməni təhvil verdi: ${candName(m.candidateId)}`, c: '#d9822b' }); });
    return sortBy(ev.filter(e => e.at), e => e.at, true).slice(0, limit);
  }
  function activityList(list) {
    return `<ul class="activity">${list.map(e => { const name = e.name || userName(e.by); return `<li>${avatar(name, e.key || e.by, 'sm')}<div><b>${esc(e.by ? shortName(name) : name)}</b><span class="d">${esc(e.text)}</span></div><span class="t"><i style="background:${e.c}"></i>${esc(relTime(e.at))}</span></li>`; }).join('')}</ul>`;
  }
  function tipsList() {
    const d = S.data, t = today(), out = [];
    const missing = d.interviews.filter(m => m.date < t && !m.attendance && canEditInt(m)).length;
    if (missing) out.push({ h: 'Müsahibə nəticələrini daxil edin', p: `${missing} müsahibənin nəticəsi hələ yazılmayıb. Nəticəni 1 gün ərzində yazmaq performansınızda "Nəticələrin vaxtında yazılması" göstəricisinə təsir edir.`, b: 'Müsahibələrə bax', href: '#/interviews', set: () => { S.f.int.status = 'missing'; } });
    const overdue = d.vacancies.filter(v => v.status === 'Açıq' && isDate(v.deadline) && v.deadline < t && isMember(v)).length;
    if (overdue) out.push({ h: 'Son tarixi keçən vakansiyalar var', p: `${overdue} açıq vakansiyanın son tarixi keçib. Ya yeni tarix təyin edin, ya da vakansiyanı dayandırın — dayandırılmış günlər bağlanma müddətinə daxil edilmir.`, b: 'Vakansiyalara bax', href: '#/vacancies' });
    const offers = d.applications.filter(a => a.stage === 'Təklif' && (!a.offerResponse || a.offerResponse === 'Gözlənilir') && days(a.offerDate, t) >= 3).length;
    if (offers) out.push({ h: 'Təkliflərə cavab gözlənilir', p: `${offers} namizəd 3 gündən çoxdur ki, təklifə cavab verməyib. Namizədlə əlaqə saxlayın — gecikən cavab çox vaxt imtina ilə bitir.`, b: 'Lövhəyə bax', href: '#/board' });
    const pend = d.scorecards.filter(s => s.status === 'Gözlənilir' && days(s.createdAt, t) >= 2).length;
    if (pend) out.push({ h: 'Rəhbərlərə xatırladın', p: `${pend} qiymətləndirmə linki 2 gündən çoxdur doldurulmayıb. Linki yenidən göndərmək üçün müsahibəni açın.`, b: 'Müsahibələrə bax', href: '#/interviews' });
    out.push({ h: 'İşə qəbul prosesini optimallaşdırın', p: 'Mövcud vakansiyalarınız üzrə müraciət sayını artırmaq üçün ən çox işə qəbul gətirən mənbələrə (Performans → Mənbələr) diqqət yetirin.', b: 'Performansa bax', href: '#/performance' });
    out.push({ h: 'Müsahibəyə gəlməmə halını azaldın', p: 'Müsahibədən bir gün əvvəl namizədə xatırlatma mesajı göndərin. Bu, gəlməyən namizədlərin sayını nəzərəçarpacaq dərəcədə azaldır.', b: 'Müsahibələrə bax', href: '#/interviews' });
    out.push({ h: 'Qiymətləndirmə kartından istifadə edin', p: 'Hər müsahibədən sonra kartı doldurun və rəhbərə link göndərin. Eyni meyarlarla qiymətləndirmə namizədləri obyektiv müqayisə etməyə kömək edir.', b: 'Müsahibələrə bax', href: '#/interviews' });
    return out;
  }
  function tipHtml(list, i) {
    const x = list[i % list.length];
    return `<div class="tip" id="tipBox"><div class="dots">${list.map((_, k) => `<i class="${k === i % list.length ? 'on' : ''}" data-act="tipGo" data-i="${k}"></i>`).join('')}</div>
      ${ic('target', 'class="big"')}<div><h4>${esc(x.h)}</h4><p>${esc(x.p)}</p><button class="btn btn-pill btn-sm" data-act="tipOpen" data-i="${i % list.length}">${esc(x.b)} ${ic('arrow', 'style="width:14px;height:14px"')}</button></div></div>`;
  }
  function startTips() {
    clearInterval(S.ui.tipTimer);
    if (!$('#tipBox')) return;
    S.ui.tipTimer = setInterval(() => {
      const box = $('#tipBox'); if (!box) return clearInterval(S.ui.tipTimer);
      if (box.matches(':hover')) return;
      const list = tipsList(); S.ui.tip = (S.ui.tip + 1) % list.length;
      box.outerHTML = tipHtml(list, S.ui.tip);
    }, 7000);
  }
  function viewPanel() {
    const d = S.data, t = today(), ym = t.slice(0, 7);
    const months6 = monthsBack(6);
    const activeAt = (end) => d.vacancies.filter(v => v.status !== 'Ləğv edildi' && v.openedAt <= end && (!v.closedAt || v.closedAt > end)).length;
    const active = d.vacancies.filter(v => v.status === 'Açıq' || v.status === 'Dayandırılıb').length;
    const activeSeries = months6.map(m => m === ym ? active : activeAt(monthEnd(m)));
    // müraciətlər: sistemdəki qeydlər + vakansiyada yazılmış ümumi saydan artıq qalan hissə (açılış ayına)
    const extra = {}; d.vacancies.forEach(v => { const rest = (parseInt(v.applicantsTotal, 10) || 0) - appsOfVac(v.id).length; if (rest > 0) { const k = (v.openedAt || '').slice(0, 7); extra[k] = (extra[k] || 0) + rest; } });
    const appSeries = months6.map(m => d.applications.filter(a => toDay(a.createdAt).slice(0, 7) === m).length + (extra[m] || 0));
    const hireSeries = months6.map(m => d.applications.filter(a => a.stage === 'İşə qəbul' && (a.hireDate || '').slice(0, 7) === m).length);
    const intSeries = months6.map(m => d.interviews.filter(x => x.date.slice(0, 7) === m).length);
    const upcoming = d.interviews.filter(m => !m.attendance && m.date >= t).length;
    const stat = (cls, icon, val, lbl, series, color, k) => `<div class="card stat">${deltaBadge(series[5], series[4])}<div class="ic ${cls}">${ic(icon)}</div><div class="val">${val}</div><div class="lbl">${lbl}</div>${sparkSvg(series, color, k)}</div>`;
    // dövr: son 6/12 ay və ya konkret ay (həftələr üzrə)
    const per = String(S.f.dash.period || '6');
    const hiredOn = (from, to) => d.applications.filter(a => a.stage === 'İşə qəbul' && isDate(a.hireDate) && a.hireDate >= from && a.hireDate <= to).length;
    let chartLabels, hires;
    if (per.startsWith('m:')) {
      const ym = per.slice(2), last = +monthEnd(ym).slice(8);
      const weeks = [[1, 7], [8, 14], [15, 21], [22, 28]].concat(last > 28 ? [[29, last]] : []);
      chartLabels = weeks.map(([a, b]) => `${a}–${b} ${MONTHS_SHORT[+ym.slice(5) - 1]}`);
      hires = weeks.map(([a, b]) => hiredOn(`${ym}-${String(a).padStart(2, '0')}`, `${ym}-${String(b).padStart(2, '0')}`));
    } else {
      const ms = monthsBack(+per);
      chartLabels = ms.map(m => MONTHS_SHORT[+m.slice(5) - 1]);
      hires = ms.map(m => hiredOn(m + '-01', monthEnd(m)));
    }
    const periodOpts = [{ value: '6', label: 'Son 6 ay' }, { value: '12', label: 'Son 12 ay' }].concat(monthsBack(12).reverse().map(m => ({ value: 'm:' + m, label: `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}` })));
    const act = d.applications.filter(a => { const v = S.ix.vac[a.vacancyId]; return v && (v.status === 'Açıq' || v.status === 'Dayandırılıb' || (a.stage === 'İşə qəbul' && (a.hireDate || '').slice(0, 7) === ym)); });
    const parts = [
      { l: 'Müraciət', v: act.filter(a => a.stage === 'Müraciət').length, c: '#1676a8' },
      { l: 'Müsahibə mərhələsində', v: act.filter(a => ['İlkin söhbət', 'Müsahibə', 'Tapşırıq', 'Final'].includes(a.stage)).length, c: '#f0a43a' },
      { l: 'Təklif', v: act.filter(a => a.stage === 'Təklif').length, c: '#2ab3c0' },
      { l: 'İşə qəbul', v: act.filter(a => a.stage === 'İşə qəbul').length, c: '#9aa9b5' }
    ];
    const total = parts.reduce((a, p) => a + p.v, 0);
    const acts = activities(5);
    const tips = tipsList();
    const soon = sortBy(d.interviews.filter(m => !m.attendance && m.date >= t && m.date <= addDays(t, 2)), m => m.date + m.startTime);
    const name = S.data.user.role === 'admin' ? S.data.user.fullName : shortName(S.data.user.fullName).split(' ')[0];
    const scope = isAdmin() ? 'Göstəricilər bütün komanda üzrədir' : 'Göstəricilər sizin vakansiyalarınız üzrədir (əsas və köməkçi olduğunuz)';
    return topbar(`Salam, ${esc(name)}!`, `Seabreeze işə qəbul platformasına xoş gəlmisiniz<div class="muted small" style="margin-top:4px">${scope}</div>`) + `
      <div class="grid grid-4" style="margin-bottom:20px">
        ${stat('ic-navy', 'vac', active, 'Aktiv vakansiya', activeSeries, '#0e7c86', 1)}
        ${stat('ic-blue', 'cand', appSeries[5], 'Bu ay müraciət', appSeries, '#2a88d4', 2)}
        ${stat('ic-teal', 'check', hireSeries[5], 'Bu ay işə qəbul', hireSeries, '#22b6a6', 3)}
        ${stat('ic-purple', 'int', upcoming, 'Gözləyən müsahibə', intSeries, '#8577ee', 4)}
      </div>
      <div class="dash-row-2" style="margin-bottom:20px">
        <div class="card"><div class="card-head"><h3>${ic('chart')} İşə qəbul dinamikanız</h3><select data-filter="dash.period" style="width:auto;border-radius:999px">${opts(periodOpts, per)}</select></div>
          <div style="padding:0 18px 14px">${lineChart(chartLabels, [{ name: 'İşə qəbul', values: hires, color: '#0e7c86' }], { id: 'h', labels: true })}${per.startsWith('m:') ? `<div class="center muted small">Cəmi: <b>${hires.reduce((a, b) => a + b, 0)}</b> işə qəbul</div>` : ''}</div></div>
        <div class="card"><div class="card-head"><h3>${ic('pie')} Namizədlərin mərhələlər üzrə bölgüsü</h3></div>
          <div style="display:flex;align-items:center;gap:22px;padding:0 22px 20px;flex-wrap:wrap">${donut(parts, total, 'Ümumi')}
            <table style="flex:1;min-width:210px;border-collapse:collapse;font-size:13.5px">${parts.map(p => `<tr><td style="padding:7px 0"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${p.c};margin-right:8px"></span>${esc(p.l)}</td><td class="right num" style="padding:7px 10px;font-weight:650">${p.v}</td><td class="right num muted">${total ? Math.round(p.v / total * 100) : 0}%</td></tr>`).join('')}</table></div></div>
        <div class="card cta"><svg viewBox="0 0 120 100"><rect x="18" y="8" width="64" height="80" rx="8" fill="#fff" stroke="#0e7c86" stroke-width="3"/><circle cx="36" cy="30" r="7" fill="#2aa6b6"/><path d="M27 46c2-6 16-6 18 0" stroke="#2aa6b6" stroke-width="3" fill="none"/><path d="M52 26h20M52 34h16M30 58h40M30 68h32" stroke="#7fc8d1" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="64" r="16" fill="#e2f3f4" stroke="#0b4f63" stroke-width="4"/><path d="M92 76l14 14" stroke="#0b4f63" stroke-width="6" stroke-linecap="round"/></svg>
          <div><h3>Yeni vakansiya əlavə et</h3><p style="margin-top:6px">İşə qəbul prosesinə başlamaq üçün vakansiya yaradın.</p></div>
          <button class="btn btn-primary btn-lg" style="width:100%" data-act="newVacancy">${ic('plus', 'style="width:18px;height:18px"')} Vakansiya əlavə et</button></div>
      </div>
      <div class="dash-row-3" style="margin-bottom:20px">
        <div class="card"><div class="card-head"><h3>${ic('bolt')} Son fəaliyyətlər</h3><button class="btn-link" data-act="allActivity">Hamısına bax →</button></div>
          ${acts.length ? activityList(acts) : '<div class="empty">Hələ fəaliyyət yoxdur.</div>'}</div>
        <div class="card"><div class="card-head"><h3>${ic('star')} Tövsiyələr</h3></div>${tipHtml(tips, S.ui.tip)}</div>
      </div>
      <div class="dash-row-3">
        <div class="card"><div class="card-head"><h3>${ic('int')} Yaxın müsahibələr</h3><a class="btn-link" href="#/interviews">Hamısı →</a></div>
          ${soon.length ? `<ul class="list-plain">${soon.slice(0, 6).map(m => `<li style="cursor:pointer" data-act="openInterview" data-id="${m.id}"><div><b>${esc(candName(m.candidateId))}</b><div class="muted small">${esc(vacTitle(m.vacancyId))} · ${esc(userName(m.recruiterId))}</div></div><span class="badge b-info">${m.date === t ? 'Bu gün' : m.date === addDays(t, 1) ? 'Sabah' : fmtD(m.date)} · ${esc(m.startTime)}</span></li>`).join('')}</ul>` : '<div class="empty small">Yaxın 3 gündə müsahibə yoxdur.</div>'}</div>
        <div class="card"><div class="card-head"><h3>${ic('bell')} Diqqət tələb edir</h3></div>
          ${(() => { const n = notices().filter(x => !x.t.startsWith('Bu gün')); return n.length ? `<ul class="list-plain">${n.slice(0, 6).map(x => `<li style="cursor:pointer" ${x.href ? `data-act="goHref" data-href="${esc(x.href)}"` : `data-act="${x.act}" data-id="${esc(x.id)}"`}><div style="display:flex;gap:10px"><span style="width:8px;height:8px;border-radius:50%;background:${x.c};margin-top:7px;flex:none"></span><div><b>${esc(x.t)}</b><div class="muted small">${esc(x.s)}</div></div></div></li>`).join('')}</ul>` : '<div class="empty small">Hər şey qaydasındadır. 👍</div>'; })()}</div>
      </div>`;
  }

  /* ======================= VAKANSİYALAR ======================= */
  function filteredVacancies() {
    const f = S.f.vac, q = f.q.toLowerCase(), uid = S.data.user.id;
    return sortBy(S.data.vacancies.filter(v => {
      if (f.status === 'Aktiv' && !(v.status === 'Açıq' || v.status === 'Dayandırılıb')) return false;
      if (f.status !== 'Aktiv' && f.status !== 'Hamısı' && v.status !== f.status) return false;
      if (f.company && v.company !== f.company) return false;
      if (f.rec && !teamIds(v).includes(f.rec)) return false;
      if (f.rec && f.role === 'main' && v.recruiterId !== f.rec) return false;
      if (f.rec && f.role === 'assist' && !assistantsOf(v).includes(f.rec)) return false;
      if (!f.rec && f.role === 'main' && v.recruiterId !== uid) return false;
      if (!f.rec && f.role === 'assist' && !assistantsOf(v).includes(uid)) return false;
      if (q && !(`${v.id} ${v.title} ${v.company} ${v.department} ${v.hiringManager}`.toLowerCase().includes(q))) return false;
      return true;
    }), v => v.openedAt, true);
  }
  function viewVacancies() {
    const f = S.f.vac, s = S.data.settings, t = today();
    const list = filteredVacancies();
    return topbar('Vakansiyalar', `${list.length} vakansiya`) + `
      <div class="page-head"><div></div><div class="actions"><button class="btn" data-act="exportVacancies">Excel-ə ixrac</button><button class="btn btn-primary" data-act="newVacancy">+ Yeni vakansiya</button></div></div>
      ${isAdmin() ? `<div class="seg" style="margin-bottom:12px;flex-wrap:wrap"><button class="${!f.rec ? 'active' : ''}" data-act="vacRec" data-id="">Hamısı</button>${recruiters().map(u => `<button class="${f.rec === u.id ? 'active' : ''}" data-act="vacRec" data-id="${u.id}">${esc(shortName(u.fullName).split(' ')[0])} <span class="muted small">(${S.data.vacancies.filter(v => teamIds(v).includes(u.id) && (v.status === 'Açıq' || v.status === 'Dayandırılıb')).length})</span></button>`).join('')}</div>` : ''}
      <div class="card"><div class="filters">
        <input type="search" placeholder="Axtar: ad, şirkət, rəhbər…" value="${esc(f.q)}" data-filter="vac.q">
        <select data-filter="vac.status">${opts(['Aktiv', 'Hamısı'].concat(V_STATUSES), f.status)}</select>
        <select data-filter="vac.company">${opts(s.companies, f.company, 'Bütün şirkətlər')}</select>
        ${isAdmin() ? (f.rec ? `<select data-filter="vac.role">${opts([{ value: 'main', label: 'Əsas recruiter olduğu' }, { value: 'assist', label: 'Köməkçi olduğu' }], f.role, 'Əsas + köməkçi olduğu')}</select>` : '') : `<select data-filter="vac.role">${opts([{ value: 'main', label: 'Əsas recruiter olduğum' }, { value: 'assist', label: 'Köməkçi olduğum' }], f.role, 'Bütün vakansiyalarım (əsas + köməkçi)')}</select>`}
      </div>
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Vakansiya</th><th>Şirkət / bölmə</th><th>Komanda</th><th class="right">Müraciət</th><th class="right">Prosesdə</th><th class="right">Qəbul / plan</th><th>Açılıb</th><th>Son tarix</th><th class="right">Gün</th><th>Status</th></tr></thead><tbody>
      ${list.map(v => {
        const apps = appsOfVac(v.id);
        const hired = apps.filter(a => a.stage === 'İşə qəbul').length;
        const activeApps = apps.filter(a => !CLOSED.includes(a.stage)).length;
        const openDays = Math.max(0, (days(v.openedAt, v.closedAt || t) || 0) - (+v.pausedDays || 0));
        const late = v.status === 'Açıq' && isDate(v.deadline) && v.deadline < t;
        return `<tr class="click" data-act="goHref" data-href="#/vacancy/${esc(v.id)}">
          <td class="muted nowrap">${esc(v.id)}</td><td><b>${esc(v.title)}</b>${isHist(v) ? ' <span class="badge b-purple">Keçmiş</span>' : ''}${v.priority === 'Təcili' || v.priority === 'Yüksək' ? ` <span class="badge ${v.priority === 'Təcili' ? 'b-bad' : 'b-warn'}">${esc(v.priority)}</span>` : ''}${(() => { const who = isAdmin() ? f.rec : S.data.user.id; if (!who) return ''; return v.recruiterId === who ? ' <span class="badge b-good">Əsas</span>' : ' <span class="badge b-purple">Köməkçi</span>'; })()}</td>
          <td>${esc(v.company)}<div class="muted small">${esc(v.department)}</div></td><td>${teamAvatars(v)}<div class="muted small">${teamIds(v).map((id, i) => esc(shortName(userName(id)).split(' ')[0]) + (i ? '' : ' (əsas)')).join(', ')}</div></td>
          <td class="right num">${applicantsOf(v)}</td><td class="right num">${activeApps}</td><td class="right num">${hired} / ${esc(v.headcount)}</td>
          <td class="nowrap">${fmtD(v.openedAt)}</td><td class="nowrap" ${late ? 'style="color:var(--bad);font-weight:650"' : ''}>${fmtD(v.deadline)}</td><td class="right num">${openDays}</td><td>${statusBadge(v.status)}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<div class="empty">Vakansiya tapılmadı.</div>'}</div>`;
  }

  function viewVacancy(id) {
    const v = S.ix.vac[id];
    if (!v) return topbar('Vakansiya', '') + `<div class="card empty">Vakansiya tapılmadı və ya baxmağa icazəniz yoxdur. <a href="#/vacancies">Siyahıya qayıt</a></div>`;
    const t = today();
    const apps = sortBy(appsOfVac(v.id), a => STAGES.indexOf(a.stage));
    const ints = sortBy(S.data.interviews.filter(m => m.vacancyId === v.id), m => m.date + m.startTime, true);
    const hired = apps.filter(a => a.stage === 'İşə qəbul').length;
    const sat = S.data.satisfaction.filter(x => x.vacancyId === v.id);
    const openDays = Math.max(0, (days(v.openedAt, v.closedAt || t) || 0) - (+v.pausedDays || 0));
    const target = (S.data.settings.targetDays || {})[v.difficulty] || 30;
    const manage = canManage(v), member = isMember(v);
    const sb = (st, label, cls) => `<button class="btn ${cls || ''}" data-act="vacStatus" data-id="${v.id}" data-status="${st}">${label}</button>`;
    const statusBtns = !manage ? '' : {
      'Açıq': sb('Dayandırılıb', 'Dayandır') + sb('Bağlandı', 'Bağla') + sb('Ləğv edildi', 'Ləğv et', 'btn-danger'),
      'Dayandırılıb': sb('Açıq', 'Davam etdir') + sb('Ləğv edildi', 'Ləğv et', 'btn-danger'),
      'Bağlandı': sb('Açıq', 'Yenidən aç'), 'Ləğv edildi': sb('Açıq', 'Yenidən aç')
    }[v.status];
    const counts = stagesFor(v).map(st => ({ st, n: apps.filter(a => a.stage === st).length }));
    const canAdd = member && (v.status === 'Açıq' || isHist(v));
    const heroStat = (l, n) => `<div class="hero-stat"><div>${esc(l)}</div><b>${n}</b></div>`;
    return topbar('Vakansiya', `<a href="#/vacancies">Vakansiyalar</a> / ${esc(v.id)}`) + `
      <div class="vac-hero ${isHist(v) ? 'hist' : ''} st-${{ 'Açıq': 'open', 'Dayandırılıb': 'paused', 'Bağlandı': 'closed', 'Ləğv edildi': 'cancel' }[v.status] || 'open'}">
        <div class="vh-top"><div>
          <div class="vh-tags"><span class="vh-chip">${esc(v.status)}</span>${isHist(v) ? '<span class="vh-chip">Keçmiş vakansiya</span>' : ''}${v.priority === 'Təcili' || v.priority === 'Yüksək' ? `<span class="vh-chip warn">${esc(v.priority)}</span>` : ''}<span class="vh-chip ghost">${esc(v.id)}</span></div>
          <h2>${esc(v.title)}</h2>
          <div class="vh-sub">${esc(v.company)}${v.department ? ' · ' + esc(v.department) : ''}${v.hiringManager ? ' · Rəhbər: ' + esc(v.hiringManager) : ''}</div></div>
          <div class="actions vh-actions">${manage ? `<button class="btn" data-act="editVacancy" data-id="${v.id}">Redaktə et</button>` : ''}${statusBtns}
            ${canAdd ? `<button class="btn" data-act="addToVacancy" data-id="${v.id}">+ Namizəd</button><button class="btn btn-cta" data-act="cvUpload" data-id="${v.id}">⇪ CV-ləri yüklə</button>` : ''}
            ${isAdmin() ? `<button class="btn btn-danger" data-act="delVacancy" data-id="${v.id}" title="Vakansiyanı tam sil">🗑 Sil</button>` : ''}</div></div>
        <div class="vh-stats">${heroStat('Ümumi müraciət', applicantsOf(v))}${heroStat('Prosesdə', apps.filter(a => !CLOSED.includes(a.stage)).length)}${heroStat('İşə qəbul / plan', `${hired} / ${esc(v.headcount)}`)}${heroStat('Açıq qaldığı gün', `${openDays} <small>/ ${target}</small>`)}${heroStat('Son tarix', fmtD(v.deadline))}</div>
      </div>
      ${isHist(v) ? '<div class="info-box" style="margin-bottom:16px"><b>Keçmiş vakansiya:</b> məlumatı real tarixlərlə daxil edin — mərhələ dəyişəndə tarix soruşulur və mərhələ atlamaq olar. Bu vakansiyanın müsahibələri "Nəticələrin vaxtında yazılması" göstəricisinə təsir etmir.</div>' : ''}
      ${!manage && member ? '<div class="info-box" style="margin-bottom:16px">Bu vakansiyada köməkçi recruitersiniz: namizəd əlavə edə, müsahibə apara və mərhələləri dəyişə bilərsiniz. Vakansiyanın özünü yalnız əsas recruiter dəyişir.</div>' : ''}
      ${funnelStrip(v, apps)}
      <div class="grid grid-3" style="margin-bottom:20px">
        <div class="card card-pad"><h3 style="margin-bottom:12px">Komanda</h3>
          ${noRecruiter(v) ? `<div class="hint-box" style="margin-bottom:10px">Bu vakansiyaya recruiter təyin olunmayıb. ${manage ? '"Redaktə et" ilə əsas recruiter seçin.' : ''}</div>` : ''}
          <div style="display:flex;flex-direction:column;gap:10px">${teamIds(v).map((uid, i) => `<div style="display:flex;align-items:center;gap:10px">${avatar(userName(uid), uid, 'sm')}<div><b>${esc(userName(uid))}</b><div><span class="badge ${i === 0 ? 'b-accent' : 'b-purple'}">${i === 0 ? 'Əsas recruiter' : 'Köməkçi recruiter'}</span></div></div></div>`).join('')}</div>
          <dl class="kv" style="margin-top:16px"><dt>Vakansiyanı verən</dt><dd>${esc(v.hiringManager || '—')}</dd><dt>Ə/H aralığı</dt><dd>${salaryRange(v)}</dd><dt>Minimum bal</dt><dd>${n1(minScoreOf(v))} / 5</dd>${v.note ? `<dt>Qeyd</dt><dd>${esc(v.note)}</dd>` : ''}</dl></div>
        <div class="card card-pad"><h3 style="margin-bottom:12px">Müddət</h3><dl class="kv">
          <dt>Açılıb</dt><dd>${fmtD(v.openedAt)}</dd><dt>Son tarix</dt><dd>${fmtD(v.deadline)}</dd>
          ${v.closedAt ? `<dt>${v.status === 'Ləğv edildi' ? 'Ləğv edilib' : 'Bağlanıb'}</dt><dd>${fmtD(v.closedAt)}</dd>` : ''}
          <dt>Açıq qaldığı gün</dt><dd>${openDays} gün <span class="muted">(hədəf ${target})</span></dd>
          ${+v.pausedDays || v.pausedSince ? `<dt>Dayandırılıb</dt><dd>${esc(v.pausedDays || 0)} gün${v.pausedSince ? ` (${fmtD(v.pausedSince)}-dən bəri)` : ''}</dd>` : ''}
          <dt>Çətinlik / prioritet</dt><dd>${esc(v.difficulty)} · ${esc(v.priority)}</dd>
          <dt>Mərhələlər</dt><dd>${v.hasTask === 'false' ? 'Tapşırıq mərhələsi yoxdur' : 'Tapşırıq mərhələsi var'}</dd>
          <dt>İşə qəbul / plan</dt><dd>${hired} / ${esc(v.headcount)}</dd></dl></div>
        <div class="card card-pad"><h3 style="margin-bottom:12px">Rəhbər məmnuniyyəti</h3>
          ${sat.length ? sat.map(x => x.status === 'Təhvil verildi'
            ? `<div style="margin-bottom:8px"><span class="score ${x.score >= 4 ? 's-hi' : x.score >= 3 ? 's-mid' : 's-lo'}">${esc(x.score)} / 5</span> <b>${esc(x.managerName)}</b><div class="muted small">${fmtD(x.submittedAt)}${x.comment ? ' · ' + esc(x.comment) : ''}</div></div>`
            : `<div style="margin-bottom:8px"><span class="badge b-warn">Gözlənilir</span> <b>${esc(x.managerName)}</b><div><button type="button" class="btn-link small" data-act="showLink" data-token="${esc(x.linkToken)}" data-who="${esc(x.managerName)}" data-kind="sat">Linki göstər</button> · <button type="button" class="btn-link small" data-act="cancelLink" data-id="${esc(x.id)}" data-kind="sat">Ləğv et</button></div></div>`).join('')
            : `<p class="muted small" style="margin-top:0">Vakansiya bağlananda rəhbərə 1 sualdan ibarət link göndərilir.</p>`}
          ${member && v.status === 'Bağlandı' && !sat.length ? `<button class="btn btn-sm" data-act="satLink" data-id="${v.id}">Məmnuniyyət linki yarat</button>` : ''}</div></div>
      ${candidatesCard(v, apps, counts, member)}
      <div class="card"><div class="card-head bordered"><h3>Müsahibələr</h3></div>${ints.length ? interviewTable(ints, false) : '<div class="empty">Müsahibə yoxdur.</div>'}</div>`;
  }

  function vacancyForm(v) {
    v = v || {};
    const s = S.data.settings;
    const people = recruiters();
    const main = (v.recruiterId && isRec(v.recruiterId)) ? v.recruiterId : (isAdmin() ? '' : S.data.user.id);
    const assist = assistantsOf(v);
    modal({
      title: v.id ? 'Vakansiyanı redaktə et' : 'Yeni vakansiya', size: 'lg',
      body: `<div class="form-grid">
        ${field('Vakansiyanın adı', `<input name="title" value="${esc(v.title)}" placeholder="məs. Call-operatoru">`, { req: 1, full: 1 })}
        ${field('Şirkət', `<select name="company">${opts(s.companies, v.company, 'Seçin…')}</select>`, { req: 1 })}
        ${field('Struktur bölmə', `<select name="department">${opts(s.departments, v.department, 'Seçin…')}</select>`)}
        ${field('Vakansiyanı verən şəxs (rəhbər)', `<input name="hiringManager" value="${esc(v.hiringManager)}" placeholder="Ad, soyad">`)}
        ${field('Lazım olan say', `<input name="headcount" type="number" min="1" value="${esc(v.headcount || 1)}">`)}
        ${field('Ümumi müraciət sayı (gələn CV-lərin sayı)', `<input name="applicantsTotal" type="number" min="0" value="${esc(v.applicantsTotal)}" placeholder="məs. 170">`)}
        <div class="f" style="justify-content:flex-end"><label class="check"><input type="checkbox" name="historical" ${v.historical === 'true' ? 'checked' : ''}> Keçmiş (bitmiş) vakansiya — köhnə məlumatı daxil edirəm</label></div>
        <div class="full muted small" style="margin-top:-6px">Ümumi müraciət sayını yazın (məs. 170), sonra yalnız seçilən namizədlərin CV-lərini yükləyin — hər biri "Müraciət" kimi qeyd olunacaq. Keçmiş vakansiyada mərhələlər real tarixlərlə qeyd olunur.</div>
        <div class="form-section">Komanda</div>
        ${field('Əsas recruiter (vakansiyanı aparır)', `<select name="recruiterId" id="mainSel">${opts(people.map(u => ({ value: u.id, label: u.fullName })), main, 'Seçin…')}</select>`, { req: 1 })}
        <div class="f"><span style="font-size:12.5px;font-weight:650;color:var(--ink-2)">Köməkçi recruiter(lər) — müəyyən mərhələlərdə dəstək olur</span>
          <div class="chips" id="assistChips" style="margin-top:6px">${people.map(u => `<label class="chip" data-uid="${u.id}"><input type="checkbox" name="assistants" data-multi="1" value="${u.id}" ${assist.includes(u.id) ? 'checked' : ''}>${esc(shortName(u.fullName))}</label>`).join('')}</div></div>
        <div class="full muted small">Performansda əsas recruiter vakansiyanın nəticələrinə tam, köməkçi isə ${esc(s.assistantShare)}% pay ilə təsir edir. Müsahibə göstəriciləri müsahibəni aparan şəxsə yazılır.</div>
        <div class="form-section">Əmək haqqı (AZN, net)</div>
        ${field('Minimum', `<input name="salaryMin" type="number" min="0" step="10" value="${esc(v.salaryMin)}">`)}
        ${field('Maksimum', `<input name="salaryMax" type="number" min="0" step="10" value="${esc(v.salaryMax)}">`)}
        <div class="form-section">Müddət və mərhələlər</div>
        ${field('Açılma tarixi', `<input name="openedAt" type="date" value="${esc(v.openedAt || today())}">`, { req: 1 })}
        ${field('Bağlanması üçün son tarix', `<input name="deadline" type="date" value="${esc(v.deadline)}">`)}
        ${field('Çətinlik dərəcəsi', `<select name="difficulty">${opts(DIFFICULTY.map(x => ({ value: x, label: `${x} (hədəf ${(s.targetDays || {})[x] || '—'} gün)` })), v.difficulty || 'Orta')}</select>`)}
        ${field('Prioritet', `<select name="priority">${opts(PRIORITY, v.priority || 'Normal')}</select>`)}
        ${field('Minimum qiymət (1–5)', `<input name="minScore" type="number" min="1" max="5" step="0.1" value="${esc(v.minScore)}" placeholder="standart: ${esc(s.defaultMinScore)}">`)}
        <div class="f" style="justify-content:flex-end"><label class="check"><input type="checkbox" name="hasTask" ${v.hasTask !== 'false' ? 'checked' : ''}> Bu vakansiyada "Tapşırıq" mərhələsi var</label></div>
        ${field('Qeyd', `<textarea name="note" rows="2">${esc(v.note)}</textarea>`, { full: 1 })}
      </div>`,
      onOpen: (form) => {
        const sync = () => { const m = $('#mainSel', form).value; $$('#assistChips .chip', form).forEach(ch => { const me = ch.dataset.uid === m; ch.classList.toggle('hidden', me); if (me) ch.querySelector('input').checked = false; }); };
        $('#mainSel', form).addEventListener('change', sync); sync();
      },
      onSubmit: async (d) => {
        d.id = v.id; d.assistants = d.assistants || [];
        const res = await act('saveVacancy', d, v.id ? 'Vakansiya yeniləndi.' : 'Vakansiya yaradıldı.');
        if (!v.id) location.hash = '#/vacancy/' + res.id;
      }
    });
  }
  async function changeVacancyStatus(id, status) {
    const v = S.ix.vac[id];
    const texts = {
      'Dayandırılıb': 'Vakansiya dayandırılacaq. Dayandırılmış günlər bağlanma müddətinə daxil edilmir.',
      'Bağlandı': 'Vakansiya bağlanacaq. Bundan sonra rəhbərə məmnuniyyət linki göndərə biləcəksiniz.',
      'Ləğv edildi': 'Vakansiya ləğv ediləcək və performans hesablamasına daxil edilməyəcək.',
      'Açıq': 'Vakansiya yenidən aktiv olacaq.'
    };
    let text = texts[status];
    if (status === 'Bağlandı' && !appsOfVac(id).some(a => a.stage === 'İşə qəbul')) text = '<b>Diqqət:</b> bu vakansiyada işə qəbul edilmiş namizəd yoxdur. Vakansiya doldurulmayıbsa, "Ləğv et" daha düzgündür.<br><br>' + text;
    const ans = await askMove(`${v.title}: ${status}`, text, 'Təsdiq et', v, status === 'Ləğv edildi', status === 'Açıq' ? null : v.closedAt);
    if (!ans) return;
    await act('setVacancyStatus', { id, status, date: ans.date }, 'Status dəyişdi: ' + status).catch(e => toast(e.message, true));
    if (status === 'Bağlandı') satLinkFlow(id);
  }
  function satLinkFlow(vid) {
    const v = S.ix.vac[vid];
    modal({
      title: 'Rəhbər məmnuniyyəti sorğusu',
      body: `<p style="margin-top:0">Vakansiyanı verən rəhbərə 1 sualdan ibarət link göndərin: <i>"Recruiterin bu vakansiya üzrə işindən nə dərəcədə razısınız?"</i> Cavab performansda "Rəhbərlərin razılığı" göstəricisinə düşür.</p>
        ${field('Rəhbərin adı', `<input name="managerName" value="${esc(v.hiringManager)}">`, { req: 1 })}`,
      submitText: 'Link yarat',
      onSubmit: async (d) => { const res = await act('createSatisfactionLink', { vacancyId: vid, managerName: d.managerName }); setTimeout(() => showLink(res.token, d.managerName, 'sat'), 0); }
    });
  }

  /* ======================= TOPLU ƏMƏLİYYATLAR VƏ CV İDXALI ======================= */
  // Təsdiq pəncərəsi; keçmiş vakansiyada tarix də soruşulur
  function askMove(title, text, okText, v, danger, defDate) {
    return new Promise((resolve) => {
      let done = false;
      const hist = isHist(v);
      const m = modal({
        title: esc(title), size: 'sm', submitText: okText || 'Təsdiq et', danger,
        body: `<div style="font-size:14.5px">${text}</div>${hist ? `<div style="margin-top:14px">${field('Tarix (keçmiş vakansiya)', `<input type="date" name="date" value="${esc(defDate || today())}" max="${today()}">`, { req: 1 })}</div>` : ''}`,
        onSubmit: (d) => {
          if (hist && !isDate(d.date)) throw new Error('Tarixi seçin.');
          done = true; resolve({ date: hist ? d.date : undefined });
        }
      });
      const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { obs.disconnect(); if (!done) resolve(false); } });
      obs.observe(document.body, { childList: true });
    });
  }
  function reachedCount(apps, stage) {
    const idx = STAGES.indexOf(stage);
    return apps.filter(a => a.stage === stage || parseList(a.stageHistory).some(h => h.stage !== 'İmtina' && STAGES.indexOf(h.stage) >= idx) || (a.stage !== 'İmtina' && STAGES.indexOf(a.stage) >= idx)).length;
  }
  function funnelStrip(v, apps) {
    const total = parseInt(v.applicantsTotal, 10) || 0;
    const steps = [
      { l: 'Ümumi müraciət', n: total || null, hint: total ? '' : 'yazılmayıb' },
      { l: 'Seçilən (sistemdə)', n: apps.length },
      { l: 'İlkin söhbət', n: reachedCount(apps, 'İlkin söhbət') },
      ...(v.hasTask !== 'false' ? [{ l: 'Tapşırıq', n: reachedCount(apps, 'Tapşırıq') }] : []),
      { l: 'Müsahibə', n: reachedCount(apps, 'Müsahibə') },
      { l: 'Təklif', n: reachedCount(apps, 'Təklif') },
      { l: 'İşə qəbul', n: apps.filter(a => a.stage === 'İşə qəbul').length }
    ];
    return `<div class="card card-pad" style="margin-bottom:20px"><div style="display:flex;align-items:stretch;gap:8px;overflow-x:auto">${steps.map((st, i) => {
      const prev = i > 0 ? steps[i - 1].n : null;
      const conv = prev && st.n != null ? Math.round(st.n / prev * 100) : null;
      return `${i ? `<div style="display:flex;flex-direction:column;justify-content:center;align-items:center;color:var(--ink-3);min-width:34px;font-size:11px">${conv != null ? conv + '%' : ''}<span style="font-size:18px">→</span></div>` : ''}
        <div style="flex:1;min-width:110px;background:${i === 0 ? 'var(--accent-soft)' : '#f6f9fb'};border-radius:12px;padding:12px 14px"><div class="muted small">${esc(st.l)}</div><div style="font-size:24px;font-weight:700">${st.n == null ? '—' : st.n}</div>${st.hint ? `<div class="small muted">${esc(st.hint)}</div>` : ''}</div>`;
    }).join('')}</div></div>`;
  }
  function candidatesCard(v, apps, counts, member) {
    const t = today(), f = S.f.vd;
    if (S.selVac !== v.id) { S.sel = new Set(); S.selVac = v.id; f.stage = ''; }
    const list = f.stage ? apps.filter(a => a.stage === f.stage) : apps;
    const allSel = list.length && list.every(a => S.sel.has(a.id));
    const n = S.sel.size;
    const bar = member && n ? `<div class="move-bar" style="margin:0;border-radius:0;border-left:none;border-right:none;background:#eef7f8">
        <b>Seçilən: ${n}</b><span class="sep"></span>
        <button class="btn btn-primary btn-sm" data-act="bulkNext">Növbəti mərhələyə →</button>
        ${isHist(v) ? `<button class="btn btn-sm" data-act="bulkStage">Mərhələyə keçir…</button>` : ''}
        <button class="btn btn-danger btn-sm" data-act="bulkReject">İmtina</button>
        <button class="btn btn-sm" style="margin-left:auto" data-act="selClear">Seçimi təmizlə</button></div>` : '';
    return `<div class="card" style="margin-bottom:20px"><div class="card-head bordered"><h3>Namizədlər</h3><div class="actions small">
        <button class="btn btn-sm ${!f.stage ? 'btn-primary' : ''}" data-act="vdStage" data-stage="">Hamısı (${apps.length})</button>
        ${counts.filter(c => c.n).map(c => `<button class="btn btn-sm ${f.stage === c.st ? 'btn-primary' : ''}" data-act="vdStage" data-stage="${esc(c.st)}">${esc(c.st)}: ${c.n}</button>`).join('')}
        ${member && apps.some(a => REVIEW_STAGES.includes(a.stage)) ? `<button class="btn btn-sm btn-primary" data-act="stageReview" data-id="${v.id}">✓ Toplu qərar</button>` : ''}
        <a class="btn btn-sm" href="#/board" data-act="boardFor" data-id="${v.id}">Lövhədə aç</a></div></div>
      ${bar}
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr>${member ? `<th style="width:44px" data-act="selAll" data-on="${allSel ? '0' : '1'}"><input type="checkbox" ${allSel ? 'checked' : ''} aria-label="Hamısını seç"></th>` : ''}<th>Namizəd</th><th>Mərhələ</th><th class="right">${isHist(v) ? 'Mərhələ tarixi' : 'Mərhələdə'}</th><th>Son müsahibə</th><th>Qiymət</th><th>Mənbə</th></tr></thead><tbody>
      ${list.map(a => { const c = S.ix.cand[a.candidateId] || {}; const last = intsOfApp(a.id).slice(-1)[0]; return `<tr class="click" data-act="openApp" data-id="${a.id}" ${S.sel.has(a.id) ? 'style="background:#f0f9fa"' : ''}>${member ? `<td data-act="selApp" data-id="${a.id}"><input type="checkbox" ${S.sel.has(a.id) ? 'checked' : ''} aria-label="Seç"></td>` : ''}<td><b>${esc(c.fullName)}</b><div class="muted small">${esc(c.phone || '')}${c.email ? ' · ' + esc(c.email) : ''}</div></td><td>${stageBadge(a.stage)}</td><td class="right num">${a.stage === 'İşə qəbul' && isDate(a.hireDate) ? `${fmtD(a.hireDate)}<div class="muted small">işə başlama</div>` : a.stage === 'Təklif' && isDate(a.offerDate) && isHist(v) ? `${fmtD(a.offerDate)}<div class="muted small">təklif</div>` : isHist(v) ? fmtD(a.stageChangedAt) : days(a.stageChangedAt, t) + ' gün'}</td><td>${last ? fmtD(last.date) + ' ' + attBadge(last) : '—'}</td><td>${scoreChip(appAvg(a.id), v) || '—'}</td><td class="small">${esc(c.source || '—')}</td></tr>`; }).join('')}
      </tbody></table></div>` : `<div class="empty">${apps.length ? 'Bu mərhələdə namizəd yoxdur.' : 'Hələ namizəd əlavə olunmayıb. Seçilən namizədlərin CV-lərini "CV-ləri yüklə" ilə əlavə edin.'}</div>`}</div>`;
  }
  function bulkResult(res, okWord) {
    const sk = res.skipped || [];
    const reasons = {};
    sk.forEach(x => { reasons[x.reason] = (reasons[x.reason] || 0) + 1; });
    toast(`${res.done} namizəd ${okWord}.` + (sk.length ? ` ${sk.length} namizəd dəyişmədi: ${Object.entries(reasons).map(([r, c]) => `${r} (${c})`).join('; ')}` : ''), !res.done && sk.length > 0);
  }
  async function runBulk(payload, okWord) {
    const ids = Array.from(S.sel);
    let total = { done: 0, skipped: [] };
    for (let i = 0; i < ids.length; i += 100) {
      const res = await act('bulkUpdateApplications', Object.assign({}, payload, { ids: ids.slice(i, i + 100) }));
      total.done += res.done; total.skipped = total.skipped.concat(res.skipped || []);
    }
    S.sel = new Set(); render();
    bulkResult(total, okWord);
  }
  const selVacancy = () => S.ix.vac[S.selVac];

  /* ---- Toplu mərhələ qərarı: Müraciət / İlkin söhbət / Tapşırıq — hər namizədə ✓ keçdi və ya ✗ keçmədi ---- */
  function stageReviewModal(v, stage) {
    if (!v) return;
    const flow = flowFor(v), t = today();
    const stages = REVIEW_STAGES.filter(st => flow.includes(st));
    const countOf = (st) => appsOfVac(v.id).filter(a => a.stage === st).length;
    stage = stage || (S.f.vd.stage && stages.includes(S.f.vd.stage) ? S.f.vd.stage : stages.find(st => countOf(st)) || stages[0]);
    const next = flow[flow.indexOf(stage) + 1];
    const list = sortBy(appsOfVac(v.id).filter(a => a.stage === stage), a => candName(a.candidateId));
    const late = stage === 'Final' || stage === 'Təklif';   // hər namizəd üçün ayrıca səbəb/tarix
    const noteLbl = stage === 'Tapşırıq' ? 'Tapşırıq nəticəsi (istəyə bağlı)' : stage === 'İlkin söhbət' ? 'Qeyd (istəyə bağlı)' : '';
    const noteVal = (a) => stage === 'Tapşırıq' ? a.taskResult : a.stageNote;
    const title = { 'Müraciət': 'Müraciətlər: kim ilkin söhbətə keçir?', 'İlkin söhbət': 'İlkin söhbət nəticəsi', 'Tapşırıq': 'Tapşırıq nəticəsi', 'Final': 'Final qərar: kim seçildi?', 'Təklif': 'Təklifə cavab' }[stage];
    const choices = stage === 'Final' ? [['pass', '✓ Seçildi', 'rv-pass'], ['fail', '✗ Seçilmədi', 'rv-fail'], ['withdraw', '↩ İmtina etdi', 'rv-wd']]
      : stage === 'Təklif' ? [['pass', '✓ Qəbul etdi', 'rv-pass'], ['withdraw', '↩ İmtina etdi', 'rv-wd']]
      : [['pass', '✓ Keçdi', 'rv-pass'], ['fail', '✗ Keçmədi', 'rv-fail'], ['withdraw', '↩ İmtina etdi', 'rv-wd']];
    const help = stage === 'Final' ? '<b>✓ Seçildi</b> → təklif tarixi və maaşı yazın, namizəd "Təklif" mərhələsinə keçir; <b>✗ Seçilmədi</b> → şirkət imtina edir; <b>↩ İmtina etdi</b> → namizəd özü geri çəkildi.'
      : stage === 'Təklif' ? '<b>✓ Qəbul etdi</b> → işə başlama tarixini yazın, namizəd "İşə qəbul" olur; <b>↩ İmtina etdi</b> → təklifdən imtina səbəbini seçin.'
      : `<b>✓ Keçdi</b> → "${esc(next)}" mərhələsinə keçəcək; <b>✗ Keçmədi</b> → şirkət imtina edir; <b>↩ İmtina etdi</b> → namizəd özü geri çəkildi.${noteLbl ? ' Nəticə/qeyd yazmaq məcburi deyil.' : ''}`;
    const lastInt = (a) => sortBy(intsOfApp(a.id).filter(m => m.attendance === 'İştirak edib'), m => m.date, true)[0];
    const extraCell = (a) => {
      const c = S.ix.cand[a.candidateId] || {};
      if (stage === 'Final') return `<td class="rv-extra">
          <div data-for-d="pass" class="rv-inline">${field('Təklif tarixi', `<input type="date" data-x="offerDate" value="${isHist(v) ? '' : t}" min="${esc(v.openedAt || '')}">`)}${field('Təklif ə/h (AZN)', `<input type="number" min="0" step="10" data-x="offerSalary" value="${esc(c.salaryExpectation || '')}">`)}</div>
          <div data-for-d="fail">${field('Səbəb', `<select data-x="reason" data-r="reason">${opts(reasonsUs(), 'Daha uyğun namizəd seçildi', 'Seçin…')}</select>`)}</div>
          <div data-for-d="withdraw">${field('Səbəb', `<select data-x="reason" data-r="reason">${opts(reasonsCand(), '', 'Seçin…')}</select>`)}</div></td>`;
      if (stage === 'Təklif') return `<td class="rv-extra">
          <div data-for-d="pass" class="rv-inline">${field('İşə başlama tarixi', `<input type="date" data-x="hireDate" value="" min="${esc(a.offerDate || '')}">`)}</div>
          <div data-for-d="withdraw">${field('Təklifdən imtina səbəbi', `<select data-x="reason" data-r="reason">${opts(reasonsCand(), '', 'Seçin…')}</select>`)}</div></td>`;
      return `<td class="rv-extra"><div data-for-d="withdraw">${field('Səbəb', `<select data-x="reason" data-r="reason">${opts(reasonsCand(), '', 'Seçin…')}</select>`)}</div>
        ${noteLbl ? `<input data-note value="${esc(noteVal(a) || '')}" placeholder="${stage === 'Tapşırıq' ? noteLbl + ' — məs. 8/10' : noteLbl}">` : ''}</td>`;
    };
    const info = (a) => {
      if (stage === 'Təklif') return `<div class="muted small">Təklif: ${fmtD(a.offerDate)} · ${a.offerSalary ? esc(a.offerSalary) + ' ₼' : '—'}</div>`;
      if (stage === 'Final') { const m = lastInt(a); return m ? `<div class="small">Müsahibə: ${fmtD(m.date)} · <b>${esc(m.result || '')}</b></div>` : ''; }
      return '';
    };
    const md = modal({
      title: `${esc(title)} — ${esc(v.title)}`, size: 'xl',
      body: `<div class="seg" style="margin-bottom:14px;flex-wrap:wrap">${stages.map(st => `<button type="button" data-rstage="${esc(st)}" class="${st === stage ? 'active' : ''}">${esc(st)} (${countOf(st)})</button>`).join('')}</div>
        ${list.length ? `<div class="info-box small" style="margin-bottom:12px">${help} Seçilməyənlər olduğu yerdə qalır.</div>
        ${late ? '' : `<div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn btn-sm" data-all="pass">✓ Hamısı keçdi</button><button type="button" class="btn btn-sm" data-all="fail">✗ Hamısı keçmədi</button><button type="button" class="btn btn-sm" data-all="">Seçimi təmizlə</button></div>`}
        <div id="rvSum" class="small muted" style="margin-bottom:6px;text-align:right"></div>
        <div class="tbl-wrap" style="max-height:56vh;overflow:auto;border:1px solid var(--line);border-radius:12px"><table class="tbl rv-tbl"><thead><tr><th>Namizəd</th><th style="width:${choices.length * 118}px">Qərar</th><th>${late ? 'Məlumat' : (noteLbl ? esc(noteLbl) : '')}</th></tr></thead><tbody>
        ${list.map(a => { const c = S.ix.cand[a.candidateId] || {}; return `<tr data-id="${a.id}"><td><b>${esc(c.fullName)}</b><div class="muted small">${esc(c.phone || '')}${c.source ? ' · ' + esc(c.source) : ''}</div>${info(a)}</td>
          <td><div class="rv-pick">${choices.map(([val, lab, cls]) => `<label class="${cls}"><input type="radio" name="rv_${a.id}" value="${val}"> ${lab}</label>`).join('')}</div></td>
          ${extraCell(a)}</tr>`; }).join('')}
        </tbody></table></div>
        <div class="form-grid" style="margin-top:14px">
          ${late ? '' : field('Keçməyənlər üçün imtina səbəbi (şirkət)', `<select name="rejectReason">${opts(reasonsUs(), '', 'Seçin…')}</select>`, { attr: 'id="rvReason"' })}
          ${isHist(v) ? field(late ? 'İmtina tarixi (keçmiş vakansiya)' : 'Qərar tarixi (keçmiş vakansiya)', `<input type="date" name="date" value="${t}" min="${esc(v.openedAt || '')}" max="${t}">`, { req: 1 }) : ''}
        </div>` : `<div class="empty">Bu mərhələdə namizəd yoxdur.</div>`}`,
      submitText: 'Təsdiq et',
      onOpen: (form) => {
        const pick = (r) => (r.querySelector('input[type=radio]:checked') || {}).value || '';
        const upd = () => {
          const rows = $$('tr[data-id]', form);
          const cnt = (k) => rows.filter(r => pick(r) === k).length;
          const sum = $('#rvSum', form); if (sum) sum.innerHTML = `${choices.map(([k, lab]) => `${lab}: <b>${cnt(k)}</b>`).join(' · ')} · Qərarsız: ${rows.filter(r => !pick(r)).length}`;
          const rr = $('#rvReason', form); if (rr) rr.style.display = cnt('fail') ? '' : 'none';
          rows.forEach(r => {
            const vv = pick(r);
            r.style.background = vv === 'pass' ? '#eef8f1' : vv === 'fail' ? '#fdf0ee' : vv === 'withdraw' ? '#fff6e8' : '';
            $$('[data-for-d]', r).forEach(x => { const on = x.dataset.forD === vv; x.style.display = on ? '' : 'none'; $$('input,select', x).forEach(i => { i.disabled = !on; }); });
          });
        };
        form.addEventListener('change', upd);
        $$('[data-all]', form).forEach(b => b.addEventListener('click', () => {
          $$('tr[data-id]', form).forEach(r => { r.querySelectorAll('input[type=radio]').forEach(i => { i.checked = i.value === b.dataset.all; }); });
          upd();
        }));
        $$('[data-rstage]', form).forEach(b => b.addEventListener('click', () => { md.el.remove(); stageReviewModal(v, b.dataset.rstage); }));
        upd();
      },
      onSubmit: async (d, form) => {
        const items = [];
        for (const r of $$('tr[data-id]', form)) {
          const dec = (r.querySelector('input[type=radio]:checked') || {}).value || '';
          const it = { id: r.dataset.id, decision: dec };
          const nm = candName((S.ix.app[it.id] || {}).candidateId);
          const x = (k) => { const el = $$(`[data-x="${k}"]`, r).find(e => !e.disabled); return el ? (el.tagName === 'SELECT' ? otherVal(el) : el.value.trim()) : ''; };
          const noteEl = r.querySelector('[data-note]');
          it.note = noteEl ? noteEl.value.trim() : '';
          if (dec === 'withdraw' || (dec === 'fail' && late)) { it.reason = x('reason'); if (!it.reason) throw new Error(`${nm}: səbəbi seçin.`); }
          if (dec === 'pass' && stage === 'Final') {
            it.offerDate = x('offerDate'); it.offerSalary = x('offerSalary');
            if (!isDate(it.offerDate)) throw new Error(`${nm}: təklif tarixini yazın.`);
            if (!it.offerSalary) throw new Error(`${nm}: təklif olunan ə/h məbləğini yazın.`);
          }
          if (dec === 'pass' && stage === 'Təklif') { it.hireDate = x('hireDate'); if (!isDate(it.hireDate)) throw new Error(`${nm}: işə başlama tarixini yazın.`); }
          const a0 = S.ix.app[it.id];
          if (dec || (noteEl && it.note !== ((stage === 'Tapşırıq' ? a0.taskResult : a0.stageNote) || ''))) items.push(it);
        }
        if (!items.length) throw new Error('Heç bir namizəd üçün qərar seçilməyib.');
        if (!late && items.some(it => it.decision === 'fail') && !d.rejectReason) throw new Error('Keçməyənlər üçün imtina səbəbini seçin.');
        if (isHist(v) && !isDate(d.date)) throw new Error('Tarixi daxil edin.');
        const res = await act('stageReview', { vacancyId: v.id, stage, date: d.date, rejectReason: d.rejectReason, items });
        S.sel = new Set(); render();
        const parts = [];
        if (res.passed) parts.push(`${res.passed} namizəd "${res.next}" mərhələsinə keçdi`);
        if (res.failed) parts.push(`${res.failed} namizəd imtina kimi qeyd olundu`);
        if (res.noted) parts.push(`${res.noted} qeyd yadda saxlandı`);
        toast((parts.join(', ') || 'Yadda saxlandı') + '.' + (res.skipped && res.skipped.length ? ` ${res.skipped.length} keçid alınmadı: ${res.skipped.map(x => candName((S.ix.app[x.id] || {}).candidateId) + ' — ' + x.reason).join('; ')}` : ''), res.skipped && res.skipped.length);
        if (res.vacancyFilled) setTimeout(async () => {
          if (await confirmBox('Vakansiya dolduruldu', `"${esc(v.title)}" üçün planlaşdırılan say (${esc(v.headcount)}) tamamlandı. Vakansiyanı bağlayaq?`, 'Bəli, bağla')) {
            await act('setVacancyStatus', { id: v.id, status: 'Bağlandı' }, 'Vakansiya bağlandı.').catch(e => toast(e.message, true));
            satLinkFlow(v.id);
          }
        }, 300);
      }
    });
  }

  /* ---- CV oxuma (brauzerdə; fayl heç yerə göndərilmir) ---- */
  const loadedScripts = {};
  function loadScript(urls) {
    const key = urls.join('|');
    if (loadedScripts[key]) return loadedScripts[key];
    loadedScripts[key] = (async () => {
      for (const u of urls) {
        const ok = await new Promise((res) => { const sc = document.createElement('script'); sc.src = u; sc.onload = () => res(true); sc.onerror = () => { sc.remove(); res(false); }; document.head.appendChild(sc); setTimeout(() => res(false), 15000); });
        if (ok) return true;
      }
      return false;
    })();
    return loadedScripts[key];
  }
  async function pdfText(buf) {
    const ok = await loadScript(['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js']);
    if (!ok || !window.pdfjsLib) throw new Error('PDF oxuyucu yüklənmədi (internet bağlantısını yoxlayın)');
    if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    const out = [], sizes = [];
    for (let p = 1; p <= Math.min(2, doc.numPages); p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      let line = '', lastY = null, size = 0;
      const push = () => { if (line.trim()) { out.push(line); sizes.push(p === 1 ? size : 0); } line = ''; size = 0; };
      tc.items.forEach(it => {
        const y = it.transform ? Math.round(it.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) push();
        line += (line && !/\s$/.test(line) && it.str && !/^\s/.test(it.str) ? ' ' : '') + it.str;
        if (it.str && it.str.trim()) size = Math.max(size, Math.abs(it.transform ? it.transform[3] : 0) || it.height || 0);
        lastY = y;
        if (it.hasEOL) { push(); lastY = null; }
      });
      push();
    }
    return { text: out.join('\n'), sizes };
  }
  async function zipEntry(buf, wanted) {
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return null;
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let k = 0; k < count; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loff = dv.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(buf, p + 46, nlen));
      if (name === wanted) {
        const start = loff + 30 + dv.getUint16(loff + 26, true) + dv.getUint16(loff + 28, true);
        const data = new Uint8Array(buf, start, csize);
        if (method === 0) return dec.decode(data);
        if (typeof DecompressionStream === 'undefined') throw new Error('Brauzer Word faylını aça bilmir (Chrome/Edge istifadə edin)');
        const outBuf = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
        return dec.decode(outBuf);
      }
      p += 46 + nlen + xlen + clen;
    }
    return null;
  }
  function xmlToText(xml) {
    const ta = document.createElement('textarea');
    return String(xml || '').replace(/<w:tab\/>/g, ' ').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
      .split('\n').map(l => { ta.innerHTML = l; return ta.value; }).join('\n');
  }
  async function docxText(buf) {
    const parts = [];
    for (const n of ['word/header1.xml', 'word/header2.xml', 'word/document.xml']) { const x = await zipEntry(buf, n); if (x) parts.push(xmlToText(x)); }
    if (!parts.length) throw new Error('Word faylı oxunmadı');
    return parts.join('\n');
  }
  const NAME_STOP = /(curriculum|vitae|resume|rezyume|\bcv\b|tərcümeyi|haqqında|about|profile|profil|e-?mail|telefon|phone|\btel\b|mobil|ünvan|address|adres|linkedin|doğum|birth|təhsil|education|experience|təcrübə|skills|bacarıq|objective|məqsəd|summary|contact|əlaqə|www|http|şəxsi|personal|information|məlumat|vakansiya|position|mənim|my\b)/i;
  const NAME_WORD = /^[A-Za-zƏəÖöÜüĞğİıIŞşÇçЁёА-Яа-я'’.\-]+$/;
  function titleCase(s) { return s.split(' ').map(w => /^(qızı|qizi|oğlu|oglu|QIZI|OĞLU|QİZİ|OGLU)$/i.test(w) ? w.toLocaleLowerCase('az') : w ? (w === w.toLocaleUpperCase('az') || w === w.toLocaleLowerCase('az') ? w.charAt(0).toLocaleUpperCase('az') + w.slice(1).toLocaleLowerCase('az') : w) : w).join(' '); }
  // vəzifə, bacarıq, şirkət sözləri — bu sözlər olan sətir ad sayılmır
  const JOB_WORDS = /\b(manager|menecer|meneceri|director|direktor|direktoru|engineer|mühəndis|mühəndisi|developer|proqramçı|specialist|mütəxəssis|mütəxəssisi|assistant|assistent|köməkçi|analyst|analitik|accountant|mühasib|mühasibi|operator|operatoru|coordinator|koordinator|officer|consultant|məsləhətçi|marketing|marketinq|sales|satış|satis|business|biznes|tourism|turizm|hotel|otel|hospitality|management|idarəetmə|contract|negotiation|customer|müştəri|service|xidmət|xidməti|human|resources|recruit\w*|administrator|admin|executive|head|lead|senior|junior|intern|təcrübəçi|team|komanda|project|layihə|finance|maliyyə|bank|banking|logistics|logistika|teacher|müəllim|doctor|həkim|nurse|designer|dizayner|graphic|office|ofis|reception|resepsiyon\w*|kassir|cashier|waiter|ofisiant|driver|sürücü|security|mühafizə|chef|aşpaz|cook|technician|texnik|support|dəstək|university|universitet|universiteti|institute|institut|college|kollec|school|məktəb|faculty|fakültə|bachelor|bakalavr|master|magistr|degree|diplom|azerbaijan|azərbaycan|baku|bakı|republic|respublika|llc|mmc|ltd|company|şirkət|group|qrup|holding|limited|inc|corporation|language|languages|dillər|english|ingilis|russian|rus|turkish|türk|microsoft|excel|word|powerpoint|references|istinad|hobbies|interests|maraqlar|certificates|sertifikat\w*|achievements|nailiyyət\w*|responsibilities|vəzifələr|duties|career|karyera|work|iş|job|position|vəzifə|department|şöbə|bölmə)\b/i;
  const TRANSLIT = { 'ə': 'e', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ü': 'u', 'ş': 's', 'ç': 'c', 'ğ': 'g', 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'x', 'ц': 's', 'ч': 'c', 'ш': 's', 'щ': 's', 'ы': 'i', 'э': 'e', 'ю': 'yu', 'я': 'ya' };
  const latin = (w) => String(w).toLocaleLowerCase('az').split('').map(ch => TRANSLIT[ch] !== undefined ? TRANSLIT[ch] : ch).join('').replace(/[^a-z]/g, '').replace(/kh/g, 'x').replace(/sh/g, 's').replace(/ch/g, 'c');
  function emailMatch(words, email) {
    const local = latin(String(email || '').split('@')[0].replace(/[._\-\d]+/g, ''));
    if (local.length < 3) return 0;
    let hits = 0;
    words.forEach(w => { const l = latin(w); if (l.length >= 3 && (local.includes(l.slice(0, Math.min(5, l.length))) || l.includes(local.slice(0, 5)))) hits++; });
    return hits;
  }
  function cleanNameLine(l) { return l.replace(/^(mr|mrs|ms|miss|dr|prof|cənab|xanım)\.?\s+/i, '').replace(/\s+/g, ' ').trim(); }
  // sizes: hər sətir üçün şrift ölçüsü (PDF-dən), yoxdursa boş
  function guessName(text, fileName, email, sizes) {
    const segs = [];
    String(text || '').split('\n').slice(0, 45).forEach((raw, li) => raw.split(/\s*[·|•,–—]\s*|\s{3,}/).forEach(seg => { const l = cleanNameLine(seg); if (l) segs.push({ l, li, size: sizes ? (sizes[li] || 0) : 0 }); }));
    const maxSize = Math.max(0, ...segs.map(x => x.size));
    let best = null;
    segs.forEach((x, order) => {
      const l = x.l;
      if (l.length < 5 || l.length > 45 || NAME_STOP.test(l) || /[\d@:/()]/.test(l)) return;
      const w = l.split(' ');
      if (w.length < 2 || w.length > 4 || !w.every(y => NAME_WORD.test(y) && y.length > 1)) return;
      let score = 10 - Math.min(order, 10) * 0.6;                      // yuxarıda olan sətir
      if (JOB_WORDS.test(l)) score -= 12;                               // vəzifə / sahə sözləri
      score += emailMatch(w, email) * 8;                                // email ilə üst-üstə düşür
      if (maxSize && x.size >= maxSize * 0.95) score += 6;              // ən böyük şrift
      if (/(qızı|oğlu|qizi|oglu|ович|овна|евич|евна)$/i.test(l)) score += 4;
      if (w.length === 4 && !/(qızı|oğlu|qizi|oglu)$/i.test(l)) score -= 3;
      if (!best || score > best.score) best = { score, l };
    });
    if (best && best.score > 0) return titleCase(best.l);
    // emaildən: ad.soyad@...
    const loc = String(email || '').split('@')[0];
    const parts = loc.split(/[._\-]+/).map(x => x.replace(/\d+/g, '')).filter(x => x.length > 2);
    if (parts.length === 2 && parts.every(x => /^[a-z]+$/i.test(x))) return titleCase(parts.join(' '));
    const n = String(fileName || '').replace(/\.[^.]+$/, '').replace(/[_\-.()]+/g, ' ').replace(/\b(cv|resume|rezyume|curriculum|vitae|new|final|copy|son|yeni)\b/gi, ' ').replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
    const fw = n.split(' ').filter(x => x.length > 1);
    if (fw.length >= 2 && fw.length <= 4 && fw.every(x => NAME_WORD.test(x)) && !JOB_WORDS.test(n)) return titleCase(fw.join(' '));
    return '';
  }
  function findEmail(text) { const m = String(text).match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/); return m ? m[0].toLowerCase() : ''; }
  function findPhone(text) {
    const t = String(text);
    const m = t.match(/(?:\+\s?994|\b994|\(?\b0)[\s\-().]*\(?(\d{2})\)?[\s\-().]*(\d{3})[\s\-().]*(\d{2})[\s\-().]*(\d{2})\b/);
    if (m) return `+994 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
    const g = t.match(/\+\d[\d\s\-()]{8,16}\d/);
    return g ? g[0].replace(/\s+/g, ' ').trim() : '';
  }
  async function parseCv(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    let text = '', note = '', sizes = null;
    try {
      if (ext === 'pdf') { const r = await pdfText(await file.arrayBuffer()); text = r.text; sizes = r.sizes; }
      else if (ext === 'docx') text = await docxText(await file.arrayBuffer());
      else if (ext === 'txt') text = await file.text();
      else note = 'Bu fayl növündən mətn oxunmur — adı yoxlayın';
    } catch (e) { note = e.message; }
    if (!note && text.replace(/\s/g, '').length < 20) note = 'Faylda mətn tapılmadı (skan edilmiş ola bilər)';
    const email = findEmail(text);
    return { fileName: file.name, fullName: guessName(text, file.name, email, sizes), phone: findPhone(text), email, note };
  }

  function cvUploadModal(vid) {
    const v = S.ix.vac[vid];
    const s = S.data.settings;
    let rows = [];
    const m = modal({
      title: 'CV-ləri yüklə — ' + esc(v.title), size: 'xl',
      foot: `<span class="muted small" id="cvSummary" style="margin-right:auto"></span><button type="button" class="btn" data-close>İmtina</button><button type="submit" class="btn btn-primary" id="cvSubmit" disabled>Əlavə et</button>`,
      body: `<div class="info-box small" style="margin-bottom:14px">Seçilən namizədlərin CV fayllarını (PDF, Word .docx) bura atın. Ad, telefon və email avtomatik oxunur — yoxlayın, lazım olsa düzəldin. Fayllar heç yerə yüklənmir, yalnız məlumatlar yadda saxlanılır. Hər namizəd bu vakansiyaya "Müraciət" kimi əlavə olunacaq.</div>
        <label id="cvDrop" style="display:block;border:2px dashed #b4d3d8;border-radius:14px;padding:26px;text-align:center;cursor:pointer;background:#f6fbfc">
          <input type="file" id="cvFiles" multiple accept=".pdf,.docx,.txt,.doc,.rtf,.jpg,.jpeg,.png" style="display:none">
          <div style="font-size:30px;color:var(--accent)">⇪</div><b>CV fayllarını bura sürükləyin və ya seçmək üçün basın</b><div class="muted small">Birdən çox fayl seçmək olar (məs. 20–50 CV)</div></label>
        <div class="form-grid" style="margin-top:14px">
          ${field('Mənbə (hamısı üçün)', `<select name="source">${opts(s.sources, '', 'Seçin…')}</select>`)}
          ${isHist(v) ? field('Müraciət tarixi (keçmiş vakansiya)', `<input type="date" name="date" value="${esc(v.openedAt || today())}" max="${today()}">`) : '<div></div>'}
        </div>
        <div id="cvProgress" class="small muted" style="margin:12px 0 0"></div>
        <div id="cvTable" style="margin-top:12px"></div>`,
      onSubmit: async (d, form) => {
        syncRows(form);
        const valid = rows.filter(r => !r.removed && (r.fullName.trim() || r.existingId));
        if (!valid.length) throw new Error('Əlavə ediləcək namizəd yoxdur. Adı olmayan sətirləri doldurun və ya silin.');
        const missing = rows.filter(r => !r.removed && !r.fullName.trim() && !r.existingId).length;
        if (missing && !form._missingOk) { form._missingOk = true; throw new Error(`${missing} sətirdə ad yoxdur — onlar əlavə olunmayacaq. Davam etmək üçün yenidən basın.`); }
        const btn = $('#cvSubmit', form);
        let sum = { created: 0, linked: 0, already: 0, added: 0 };
        for (let i = 0; i < valid.length; i += 40) {
          $('#cvProgress', form).textContent = `Yadda saxlanılır… ${Math.min(i + 40, valid.length)} / ${valid.length}`;
          const chunk = valid.slice(i, i + 40).map(r => ({ fullName: r.fullName.trim(), phone: r.phone.trim(), email: r.email.trim(), fileName: r.fileName, existingId: r.existingId || '' }));
          const last = i + 40 >= valid.length;
          const res = await call('bulkImportCandidates', { vacancyId: vid, items: chunk, source: d.source, date: d.date, final: last });
          ['created', 'linked', 'already', 'added'].forEach(k => { sum[k] += res[k] || 0; });
          if (res.bundle) applyBundle(res.bundle);
          btn.disabled = true;
        }
        render();
        toast(`${sum.added} namizəd "Müraciət" kimi əlavə olundu: ${sum.created} yeni, ${sum.linked} bazada olan.${sum.already ? ` ${sum.already} artıq bu vakansiyada idi.` : ''}`);
      }
    });
    const form = m.form;
    const input = $('#cvFiles', form), drop = $('#cvDrop', form);
    function dupOf(r, idx) {
      const p = String(r.phone).replace(/\D/g, '').slice(-9), e = String(r.email).trim().toLowerCase();
      const ex = S.data.candidates.find(c => (p.length >= 7 && String(c.phone).replace(/\D/g, '').slice(-9) === p) || (e && c.email.toLowerCase() === e));
      const twin = rows.findIndex((o, j) => j < idx && !o.removed && ((p.length >= 7 && String(o.phone).replace(/\D/g, '').slice(-9) === p) || (e && o.email.trim().toLowerCase() === e)));
      return { ex, twin };
    }
    function syncRows(f) {
      $$('#cvTable tr[data-i]', f).forEach(tr => { const r = rows[+tr.dataset.i]; ['fullName', 'phone', 'email'].forEach(k => { const inp = tr.querySelector(`[data-k=${k}]`); if (inp) r[k] = inp.value; }); });
    }
    function drawTable() {
      const live = rows.filter(r => !r.removed);
      let ok = 0, warn = 0;
      const body = rows.map((r, i) => {
        if (r.removed) return '';
        const { ex, twin } = dupOf(r, i);
        r.existingId = ex ? ex.id : '';
        const inVac = ex && appsOfVac(vid).some(a => a.candidateId === ex.id);
        let st;
        if (twin >= 0) { st = `<span class="badge b-warn">Siyahıda təkrar (#${twin + 1})</span>`; warn++; }
        else if (inVac) { st = `<span class="badge">Artıq bu vakansiyadadır</span>`; }
        else if (ex) { st = `<span class="badge b-info" title="${esc(ex.fullName)}">Bazada var: ${esc(ex.fullName)}</span>`; ok++; }
        else if (!r.fullName.trim()) { st = '<span class="badge b-bad">Ad yoxdur</span>'; warn++; }
        else { st = '<span class="badge b-good">Hazır</span>'; ok++; }
        return `<tr data-i="${i}"><td class="muted small">${i + 1}</td><td class="small" style="max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(r.fileName)}">${esc(r.fileName)}${r.note ? `<div style="color:var(--warn);white-space:normal">${esc(r.note)}</div>` : ''}</td>
          <td><input data-k="fullName" value="${esc(r.fullName)}" placeholder="Ad, soyad" style="min-width:230px"></td><td><input data-k="phone" value="${esc(r.phone)}" placeholder="Telefon" style="min-width:150px"></td><td><input data-k="email" value="${esc(r.email)}" placeholder="Email" style="min-width:210px"></td><td>${st}</td>
          <td><button type="button" class="x" data-rm="${i}" title="Sil">×</button></td></tr>`;
      }).join('');
      $('#cvTable', form).innerHTML = live.length ? `<div class="tbl-wrap" style="border:1px solid var(--line);border-radius:12px;max-height:420px;overflow:auto"><table class="tbl"><thead><tr><th>#</th><th>Fayl</th><th>Ad, soyad</th><th>Telefon</th><th>Email</th><th>Vəziyyət</th><th></th></tr></thead><tbody>${body}</tbody></table></div>` : '';
      $('#cvSummary', form).textContent = live.length ? `${live.length} CV · ${ok} hazır${warn ? ` · ${warn} yoxlanmalı` : ''}` : '';
      $('#cvSubmit', form).disabled = !live.length;
      $('#cvSubmit', form).textContent = `Əlavə et (${live.length})`;
    }
    $('#cvTable', form).addEventListener('change', () => { syncRows(form); drawTable(); });
    $('#cvTable', form).addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { syncRows(form); rows[+b.dataset.rm].removed = true; drawTable(); } });
    async function handle(files) {
      files = Array.from(files || []);
      if (!files.length) return;
      syncRows(form);
      let i = 0;
      for (const f of files) {
        i++;
        $('#cvProgress', form).textContent = `Oxunur: ${i} / ${files.length} — ${f.name}`;
        rows.push(await parseCv(f));
        if (i % 5 === 0 || i === files.length) drawTable();
      }
      $('#cvProgress', form).textContent = `${files.length} fayl oxundu. Məlumatları yoxlayın.`;
      drawTable();
    }
    input.addEventListener('change', () => { handle(input.files); input.value = ''; });
    ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.style.background = 'var(--accent-soft)'; }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.style.background = '#f6fbfc'; }));
    drop.addEventListener('drop', (e) => handle(e.dataTransfer.files));
    m.el._handleFiles = handle; // testlər üçün
  }

  /* ======================= NAMİZƏDLƏR ======================= */
  function viewCandidates() {
    const f = S.f.cand, q = f.q.toLowerCase(), s = S.data.settings;
    const qd = q.replace(/\D/g, '');
    const list = sortBy(S.data.candidates.filter(c => {
      if (f.source && c.source !== f.source) return false;
      if (q && !(`${c.id} ${c.fullName} ${c.email}`.toLowerCase().includes(q) || (qd.length >= 3 && String(c.phone).replace(/\D/g, '').includes(qd)))) return false;
      return true;
    }), c => c.createdAt, true);
    return topbar('Namizədlər bazası', `${list.length} namizəd · baza bütün komanda üçün ortaqdır`) + `
      <div class="page-head"><div></div><div class="actions"><button class="btn" data-act="exportCandidates">Excel-ə ixrac</button><button class="btn btn-primary" data-act="newCandidate">+ Yeni namizəd</button></div></div>
      <div class="card"><div class="filters">
        <input type="search" placeholder="Axtar: ad, telefon, email…" value="${esc(f.q)}" data-filter="cand.q" style="min-width:260px">
        <select data-filter="cand.source">${opts(s.sources, f.source, 'Bütün mənbələr')}</select></div>
      ${isAdmin() && S.candSel.size ? `<div class="move-bar" style="margin:0;border-radius:0;border-left:none;border-right:none;background:#fdf0ee"><b>Seçilən: ${S.candSel.size}</b><span class="sep"></span><button class="btn btn-danger btn-sm" data-act="delSelCandidates">🗑 Seçilənləri sil</button><button class="btn btn-sm" style="margin-left:auto" data-act="candSelClear">Seçimi təmizlə</button></div>` : ''}
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr>${isAdmin() ? `<th style="width:44px" data-act="candSelAll" data-on="${list.slice(0, 500).every(c => S.candSel.has(c.id)) ? '0' : '1'}"><input type="checkbox" ${list.length && list.slice(0, 500).every(c => S.candSel.has(c.id)) ? 'checked' : ''}></th>` : ''}<th>ID</th><th>Ad, soyad</th><th>Əlaqə</th><th>Mənbə</th><th class="right">Ə/H gözləntisi</th><th>Vakansiya</th><th>Mərhələ (status)</th><th>Əlavə olunub</th></tr></thead><tbody>
      ${list.slice(0, 500).map(c => {
        const apps = appsOfCand(c.id);
        const gen = S.data.interviews.filter(m => m.candidateId === c.id && !m.vacancyId).length;
        return `<tr class="click" data-act="openCandidate" data-id="${c.id}" ${S.candSel.has(c.id) ? 'style="background:#fdf4f2"' : ''}>${isAdmin() ? `<td data-act="candSel" data-id="${c.id}"><input type="checkbox" ${S.candSel.has(c.id) ? 'checked' : ''}></td>` : ''}<td class="muted">${esc(c.id)}</td><td><b>${esc(c.fullName)}</b>${c.cvUrl ? ' <span class="badge">CV</span>' : ''}</td>
          <td class="small">${esc(c.phone || '')}<div class="muted">${esc(c.email || '')}</div></td><td class="small">${esc(c.source || '—')}</td><td class="right num">${money(c.salaryExpectation)}</td>
          <td>${apps.map(a => `<div class="small" style="height:26px;display:flex;align-items:center">${esc(vacTitle(a.vacancyId))}</div>`).join('')}${gen ? `<div class="small" style="height:26px;display:flex;align-items:center">Vakansiyasız müsahibə</div>` : ''}${!apps.length && !gen ? `<span class="muted small">${isAdmin() ? 'Ümumi baza' : 'Ümumi baza / digər vakansiya'}</span>` : ''}</td>
          <td>${apps.map(a => `<div style="height:26px;display:flex;align-items:center">${stageBadge(a.stage)}</div>`).join('')}${gen ? `<div style="height:26px;display:flex;align-items:center"><span class="badge b-purple">${gen} müsahibə</span></div>` : ''}${!apps.length && !gen ? '<span class="muted small">—</span>' : ''}</td><td class="small nowrap">${fmtD(c.createdAt)}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<div class="empty">Namizəd tapılmadı.</div>'}</div>`;
  }
  function findDuplicates(d, selfId) {
    const p = String(d.phone || '').replace(/\D/g, '').slice(-9);
    const e = String(d.email || '').trim().toLowerCase();
    const n = String(d.fullName || '').trim().toLowerCase();
    return S.data.candidates.filter(c => c.id !== selfId && ((p.length >= 7 && String(c.phone).replace(/\D/g, '').slice(-9) === p) || (e && c.email.toLowerCase() === e) || (n.length > 5 && c.fullName.trim().toLowerCase() === n)));
  }
  const openMemberVacancies = () => S.data.vacancies.filter(v => v.status === 'Açıq' && isMember(v));
  function candidateForm(c, opt) {
    c = c || {}; opt = opt || {};
    const s = S.data.settings;
    const myOpen = openMemberVacancies();
    let force = false;
    modal({
      title: c.id ? 'Namizədi redaktə et' : 'Yeni namizəd', size: 'lg',
      body: `<div class="form-grid">
        ${!c.id ? `${field('Hansı vakansiyaya?', `<select name="vacancyId">${opts(myOpen.map(v => ({ value: v.id, label: `${v.title} — ${v.company}` })), opt.vacancyId !== undefined ? opt.vacancyId : (myOpen.length === 1 ? myOpen[0].id : ''), 'Vakansiyasız — ümumi baza')}</select>`, { full: 1 })}
          <div class="full muted small" style="margin-top:-6px">Namizəd seçilən vakansiyanın "Müraciət" mərhələsinə əlavə olunacaq. Konkret vakansiyaya müraciət etməyibsə, "Vakansiyasız" seçin — sonra vakansiyasız müsahibə təyin edə bilərsiniz.</div>
          <div class="form-section">Namizəd</div>` : ''}
        ${field('Soyad, ad, ata adı', `<input name="fullName" value="${esc(c.fullName)}">`, { req: 1, full: 1 })}
        ${field('Telefon', `<input name="phone" value="${esc(c.phone)}" placeholder="+994 50 000 00 00">`)}
        ${field('Email', `<input name="email" type="email" value="${esc(c.email)}">`)}
        <div class="full" id="dupSlot"></div>
        ${field('CV linki (Google Drive və s.)', `<input name="cvUrl" value="${esc(c.cvUrl)}" placeholder="https://…">`, { full: 1 })}
        ${field('Tapılma mənbəyi', `<select name="source">${opts(s.sources, c.source, 'Seçin…')}</select>`)}
        ${field('Tövsiyə edən / digər', `<input name="sourceNote" value="${esc(c.sourceNote)}">`, { attr: 'data-show="source=Tövsiyə|Digər|Daxili müraciət"' })}
        ${field('Ə/H gözləntisi (AZN)', `<input name="salaryExpectation" type="number" min="0" step="10" value="${esc(c.salaryExpectation)}">`)}
        ${field('Qeyd', `<textarea name="note" rows="2">${esc(c.note)}</textarea>`, { full: 1 })}
      </div>`,
      onOpen: (form) => {
        const check = () => {
          const fd = formData(form);
          const dups = findDuplicates(fd, c.id);
          $('#dupSlot', form).innerHTML = dups.length ? `<div class="hint-box"><b>Bazada oxşar namizəd var:</b> ${dups.map(x => `<a href="#" data-act="useCandidate" data-id="${x.id}">${esc(x.fullName)} (${esc(x.id)}${x.phone ? ', ' + esc(x.phone) : ''})</a>`).join(', ')}. ${fd.vacancyId ? 'Mövcud namizədi seçilən vakansiyaya əlavə etmək' : 'Mövcud namizədi açmaq'} üçün adın üzərinə basın.</div>` : '';
        };
        ['fullName', 'phone', 'email'].forEach(n => form[n].addEventListener('input', check));
        check();
        if (!c.id) form.fullName.focus();
      },
      onSubmit: async (d) => {
        d.id = c.id; d.forceDuplicate = force;
        let res;
        try { res = await act('saveCandidate', d, c.id ? 'Namizəd yeniləndi.' : d.vacancyId ? 'Namizəd yaradıldı və vakansiyaya əlavə olundu.' : 'Namizəd ümumi bazaya əlavə olundu.'); }
        catch (e) {
          if (e.duplicateId) { force = true; throw new Error(e.message + ' Yenə də yeni namizəd yaratmaq istəyirsinizsə, "Yadda saxla" düyməsini yenidən basın.'); }
          throw e;
        }
        if (opt.after) opt.after(res.id);
      }
    });
  }
  function openCandidate(id) {
    const c = S.ix.cand[id];
    if (!c) return;
    const apps = appsOfCand(c.id);
    const gen = sortBy(S.data.interviews.filter(m => m.candidateId === c.id && !m.vacancyId), m => m.date, true);
    const myOpen = openMemberVacancies().filter(v => !apps.some(a => a.vacancyId === v.id));
    const m = modal({
      title: esc(c.fullName) + ` <span class="muted small">${esc(c.id)}</span>`, size: 'lg', foot: `<button type="button" class="btn" data-close>Bağla</button>`,
      body: `<div class="grid grid-2"><dl class="kv">
          <dt>Telefon</dt><dd>${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : '—'}</dd>
          <dt>Email</dt><dd>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '—'}</dd>
          <dt>CV</dt><dd>${c.cvUrl ? `<a href="${esc(c.cvUrl)}" target="_blank" rel="noopener">CV-ni aç ↗</a>` : '—'}</dd>
          <dt>Mənbə</dt><dd>${esc(c.source || '—')}${c.sourceNote ? ' · ' + esc(c.sourceNote) : ''}</dd>
          <dt>Ə/H gözləntisi</dt><dd>${money(c.salaryExpectation)}</dd>
          <dt>Əlavə edib</dt><dd>${esc(userName(c.createdBy))}, ${fmtD(c.createdAt)}</dd>
          ${c.note ? `<dt>Qeyd</dt><dd>${esc(c.note)}</dd>` : ''}</dl>
        <div><h3 style="margin-bottom:8px">Vakansiyalar</h3>
          ${apps.length ? `<ul class="list-plain" style="border:1px solid var(--line);border-radius:12px">${apps.map(a => `<li class="click" data-act="openApp" data-id="${a.id}" style="cursor:pointer;border-top:none"><div><b>${esc(vacTitle(a.vacancyId))}</b><div class="muted small">${esc((S.ix.vac[a.vacancyId] || {}).company || '')}</div></div>${stageBadge(a.stage)}</li>`).join('')}</ul>` : '<p class="muted small">Heç bir vakansiyaya əlavə olunmayıb (ümumi baza).</p>'}
          ${myOpen.length ? `<div style="margin-top:12px;display:flex;gap:6px"><select id="addVacSel">${opts(myOpen.map(v => ({ value: v.id, label: v.title + ' — ' + v.company })))}</select><button type="button" class="btn" data-act="addCandToVac" data-id="${c.id}">Vakansiyaya əlavə et</button></div>` : ''}
          ${gen.length ? `<h3 style="margin:18px 0 8px">Vakansiyasız müsahibələr</h3><ul class="list-plain" style="border:1px solid var(--line);border-radius:12px">${gen.map(x => `<li style="cursor:pointer;border-top:none" data-act="openInterview" data-id="${x.id}"><div><b>${fmtD(x.date)} ${esc(x.startTime)}</b><div class="muted small">${esc(userName(x.recruiterId))}</div></div>${attBadge(x)}</li>`).join('')}</ul>` : ''}
        </div></div>
        <div style="margin-top:16px;display:flex;gap:8px"><button type="button" class="btn btn-sm" data-act="editCandidate" data-id="${c.id}">Məlumatları redaktə et</button>${isAdmin() ? `<button type="button" class="btn btn-sm btn-danger" style="margin-left:auto" data-act="delCandidate" data-id="${c.id}">🗑 Namizədi sil</button>` : ''}</div>`
    });
    m.el.dataset.cand = id;
  }
  function addToVacancyModal(vid) {
    const v = S.ix.vac[vid];
    const inVac = new Set(appsOfVac(vid).map(a => a.candidateId));
    const pool = sortBy(S.data.candidates.filter(c => !inVac.has(c.id)), c => c.fullName);
    modal({
      title: 'Namizəd əlavə et — ' + esc(v.title),
      body: `<div class="seg" style="margin-bottom:16px"><button type="button" class="active">Bazadan seç</button><button type="button" data-act="newCandForVac" data-id="${vid}">+ Yeni namizəd yarat</button></div>
        ${field('Namizəd', `<input list="candList" name="pick" placeholder="Ad və ya telefonla axtarın…"><datalist id="candList">${pool.map(c => `<option value="${esc(c.fullName)} · ${esc(c.id)}">${esc(c.phone || '')}</option>`).join('')}</datalist>`, { req: 1 })}
        <p class="muted small">Namizəd "Müraciət" mərhələsindən başlayacaq.</p>`,
      submitText: 'Əlavə et',
      onSubmit: async (d) => {
        const m = d.pick.match(/(N-\d+)\s*$/);
        if (!m) throw new Error('Siyahıdan namizəd seçin və ya yeni namizəd yaradın.');
        await act('addApplication', { vacancyId: vid, candidateId: m[1] }, 'Namizəd vakansiyaya əlavə olundu.');
      }
    });
  }

  /* ======================= MƏRHƏLƏ LÖVHƏSİ ======================= */
  function viewBoard() {
    const f = S.f.board, t = today();
    const activeV = S.data.vacancies.filter(v => v.status === 'Açıq' || v.status === 'Dayandırılıb');
    if (!S.ix.vac[f.vac]) {
      const mineV = sortBy(activeV.filter(x => isMember(x) && appsOfVac(x.id).some(a => !CLOSED.includes(a.stage))), x => -appsOfVac(x.id).length);
      f.vac = (mineV[0] || activeV[0] || {}).id || '';
    }
    const v = S.ix.vac[f.vac];
    let apps;
    if (v) apps = appsOfVac(v.id);
    else { const ids = new Set(activeV.map(x => x.id)); apps = S.data.applications.filter(a => ids.has(a.vacancyId) || (CLOSED.includes(a.stage) && days(a.stageChangedAt, t) <= 30)); }
    const cols = v ? stagesFor(v) : STAGES;
    const vacOpts = sortBy(S.data.vacancies.filter(x => x.status !== 'Ləğv edildi'), x => x.status + x.title).map(x => ({ value: x.id, label: `${x.title} — ${x.company}${x.status !== 'Açıq' ? ' (' + x.status + ')' : ''}` }));
    if (!v) return topbar('Mərhələ lövhəsi', '') + '<div class="card"><div class="empty">Aktiv vakansiya yoxdur.</div></div>';
    return topbar('Mərhələ lövhəsi', 'Hər kartda: ✓ — növbəti mərhələyə, ✗ — imtina. Kartı sürüşdürmək də olar.') + `
      <div class="page-head"><div class="actions"><select data-filter="board.vac" style="min-width:340px">${opts(vacOpts, f.vac)}</select></div>
      <div class="actions">${isMember(v) && REVIEW_STAGES.some(st => appsOfVac(v.id).some(a => a.stage === st)) ? `<button class="btn" data-act="stageReview" data-id="${v.id}">✓ Toplu qərar</button>` : ''}
      ${isMember(v) && v.status === 'Açıq' ? `<button class="btn btn-primary" data-act="addToVacancy" data-id="${v.id}">+ Namizəd</button>` : ''}</div></div>
      <div class="board-top" id="boardTop"><div></div></div>
      <div class="board" id="boardMain">${cols.map(st => {
        const items = sortBy(apps.filter(a => a.stage === st), a => a.stageChangedAt, true);
        return `<div class="col ${st === 'İşə qəbul' ? 'st-hire' : st === 'İmtina' ? 'st-reject' : ''}" data-stage="${esc(st)}">
          <div class="col-head"><span>${esc(st)}</span><span class="cnt">${items.length}</span></div>
          ${items.map(a => {
            const vv = S.ix.vac[a.vacancyId] || {};
            const next = intsOfApp(a.id).find(m => !m.attendance && m.date >= t);
            const d = days(a.stageChangedAt, t);
            return `<div class="kcard" draggable="${isMember(vv)}" data-app="${a.id}" data-act="openApp" data-id="${a.id}">
              <div class="name">${esc(candName(a.candidateId))}</div>${v ? '' : `<div class="meta">${esc(vv.title)}</div>`}
              <div class="meta"><span class="${d > 7 && !CLOSED.includes(st) ? 'badge b-warn' : ''}">${d} gün</span>${scoreChip(appAvg(a.id), vv)}${next ? `<span class="badge b-info">${fmtD(next.date).slice(0, 5)} ${esc(next.startTime)}</span>` : ''}${st === 'İmtina' && a.rejectBy ? `<span>${a.rejectBy === 'Biz' ? 'Şirkət' : 'Namizəd'}${a.rejectReason ? ': ' + esc(a.rejectReason) : ''}</span>` : ''}</div>
              ${isMember(vv) && !CLOSED.includes(st) ? `<div class="kc-act"><button type="button" class="kc-ok" data-act="kNext" data-id="${a.id}" title="Növbəti mərhələyə">✓ ${esc(flowFor(vv)[flowFor(vv).indexOf(st) + 1] || '')}</button><button type="button" class="kc-no" data-act="kReject" data-id="${a.id}" title="İmtina">✗</button></div>` : ''}</div>`;
          }).join('')}</div>`;
      }).join('')}</div>`;
  }
  function wireBoard() {
    const top = $('#boardTop'), main = $('#boardMain');
    if (top && main) {
      const sync = () => { top.firstElementChild.style.width = main.scrollWidth + 'px'; top.style.display = main.scrollWidth > main.clientWidth + 2 ? '' : 'none'; };
      sync(); window.addEventListener('resize', sync);
      top.addEventListener('scroll', () => { if (main.scrollLeft !== top.scrollLeft) main.scrollLeft = top.scrollLeft; });
      main.addEventListener('scroll', () => { if (top.scrollLeft !== main.scrollLeft) top.scrollLeft = main.scrollLeft; });
    }
    $$('.kcard[draggable=true]').forEach(card => {
      card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', card.dataset.app); card.classList.add('dragging'); });
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
    });
    $$('.col').forEach(col => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); if (id) changeStage(id, col.dataset.stage); });
    });
  }

  /* ======================= MƏRHƏLƏ DƏYİŞMƏ ======================= */
  function moveKind(a, v, target) {
    if (a.stage === target) return { k: 'same' };
    if (CLOSED.includes(a.stage)) return CLOSED.includes(target) ? { k: 'err', msg: 'Prosesi bitmiş namizədi aktiv mərhələyə bərpa edin.' } : { k: 'reopen' };
    if (target === 'İmtina') return { k: 'reject' };
    const flow = flowFor(v), ci = flow.indexOf(a.stage), ni = flow.indexOf(target);
    if (ni < 0) return { k: 'err', msg: `Bu vakansiyada "${target}" mərhələsi yoxdur.` };
    if (ci < 0 || ni === ci + 1 || (ni > ci && isHist(v))) return { k: 'forward' };
    if (ni < ci) return { k: 'back' };
    return { k: 'err', msg: `Mərhələlər ardıcıl keçilməlidir. Növbəti mərhələ: "${flow[ci + 1]}".` };
  }
  async function changeStage(aid, stage, after) {
    const a = S.ix.app[aid];
    if (!a) return;
    const v = S.ix.vac[a.vacancyId];
    const mk = moveKind(a, v, stage);
    if (mk.k === 'same') return;
    if (mk.k === 'err') { toast(mk.msg, true); return; }
    const name = esc(candName(a.candidateId));
    const done = async (fields, flags) => {
      flags = flags || {};
      if (isHist(v) && fields && fields._date) flags.date = fields._date;
      if (fields) delete fields._date;
      const res = await act('updateApplication', Object.assign({ id: aid, stage, fields: fields || {} }, flags), `${candName(a.candidateId)}: ${stage}`);
      setTimeout(async () => {
        if (after) after();
        if (res && res.vacancyFilled) {
          if (await confirmBox('Vakansiya dolduruldu', `"${esc(v.title)}" üçün planlaşdırılan say (${esc(v.headcount)}) tamamlandı. Vakansiyanı bağlayaq?`, 'Bəli, bağla')) {
            await act('setVacancyStatus', { id: v.id, status: 'Bağlandı' }, 'Vakansiya bağlandı.').catch(e => toast(e.message, true));
            satLinkFlow(v.id);
          }
        }
      }, 0);
    };
    if (mk.k === 'reopen') {
      const r = await askMove('Prosesi bərpa et', `<b>${name}</b> üçün proses "${esc(a.stage)}" ilə bitib. Namizədi yenidən "<b>${esc(stage)}</b>" mərhələsinə qaytarmaq istəyirsiniz?`, 'Bəli, bərpa et', v);
      if (r) await done({ _date: r.date }, { reopen: true }).catch(e => toast(e.message, true));
      return;
    }
    if (mk.k === 'back') {
      const r = await askMove('Geri qaytarmaq', `<b>${name}</b> "${esc(a.stage)}" mərhələsindən geri — "<b>${esc(stage)}</b>" mərhələsinə qaytarılsın? Bu, tarixçədə "geri qaytarıldı" kimi qeyd olunacaq.`, 'Bəli, geri qaytar', v);
      if (r) await done({ _date: r.date }, { back: true }).catch(e => toast(e.message, true));
      return;
    }
    if (mk.k === 'reject') return rejectModal(a, done);
    if (stage === 'Təklif') return offerModal(a, done);
    if (stage === 'İşə qəbul') return hireModal(a, done);
    const r = await askMove('Növbəti mərhələ', `<b>${name}</b> "${esc(a.stage)}" → "<b>${esc(stage)}</b>" mərhələsinə keçirilsin?`, 'Bəli, keçir', v);
    if (r) await done({ _date: r.date }).catch(e => toast(e.message, true));
  }
  function offerModal(a, done, editOnly) {
    const v = S.ix.vac[a.vacancyId] || {}, c = S.ix.cand[a.candidateId] || {};
    const s = S.data.settings;
    modal({
      title: (editOnly ? 'Təklif məlumatı — ' : 'İş təklifi — ') + esc(c.fullName),
      body: `<div class="form-grid">
        ${field('Təklif tarixi', `<input type="date" name="offerDate" value="${esc(a.offerDate || today())}">`, { req: 1 })}
        ${field('Təklif olunan ə/h (AZN)', `<input type="number" name="offerSalary" min="0" step="10" value="${esc(a.offerSalary || v.salaryMax || c.salaryExpectation || '')}">`, { req: 1 })}
        ${field('Namizədin cavabı', `<select name="offerResponse">${opts(['Gözlənilir', 'Qəbul etdi', 'İmtina etdi'], a.offerResponse || 'Gözlənilir')}</select>`)}
        ${field('Cavab tarixi', `<input type="date" name="offerResponseDate" value="${esc(a.offerResponseDate || '')}">`, { attr: 'data-show="offerResponse=Qəbul etdi|İmtina etdi"' })}
        ${field('İmtina səbəbi', `<select name="offerDeclineReason">${opts(reasonsCand(), a.offerDeclineReason, 'Seçin…')}</select>`, { full: 1, attr: 'data-show="offerResponse=İmtina etdi"' })}
        <div class="full muted small">Ə/H aralığı: ${salaryRange(v)} · Namizədin gözləntisi: ${money(c.salaryExpectation)}</div></div>`,
      submitText: editOnly ? 'Yadda saxla' : 'Təklif mərhələsinə keçir',
      onSubmit: async (d) => {
        if (d.offerResponse !== 'Gözlənilir' && !d.offerResponseDate) d.offerResponseDate = today();
        if (editOnly) { await act('updateApplication', { id: a.id, fields: d }, 'Təklif məlumatı yeniləndi.'); if (done) setTimeout(done, 0); return; }
        d._date = d.offerDate;
        return done(d);
      }
    });
  }
  function hireModal(a, done) {
    const c = S.ix.cand[a.candidateId] || {};
    const pm = +S.data.settings.probationMonths || 3;
    modal({
      title: 'İşə qəbul — ' + esc(c.fullName),
      body: `<div class="form-grid">
        ${field('Namizədin təklifi qəbul etdiyi tarix', `<input type="date" name="offerResponseDate" value="${esc(a.offerResponseDate || today())}">`, { req: 1 })}
        ${field('İşə başlama tarixi', `<input type="date" name="hireDate" value="${esc(a.hireDate || today())}">`, { req: 1 })}
        ${field(`Sınaq müddətinin sonu (standart ${pm} ay)`, `<input type="date" name="probationEnd" value="">`)}
        <div class="full muted small">Boş saxlasanız, sınaq müddəti işə başlama tarixindən ${pm} ay sonra avtomatik təyin olunur.</div></div>`,
      submitText: 'İşə qəbul et',
      onSubmit: async (d) => { d.offerResponse = 'Qəbul etdi'; if (!d.probationEnd && isDate(d.hireDate)) d.probationEnd = addMonths(d.hireDate, pm); d._date = d.offerResponseDate; return done(d); }
    });
  }
  function rejectModal(a, done) {
    const s = S.data.settings, c = S.ix.cand[a.candidateId] || {};
    modal({
      title: 'İmtina — ' + esc(c.fullName),
      body: `<div class="form-grid">
        <div class="full"><div style="font-size:12.5px;font-weight:650;color:var(--ink-2);margin-bottom:10px">İmtinanı kim etdi? <span class="req">*</span></div>
          <div class="radio-list"><label><input type="radio" name="rejectBy" value="Biz" ${a.rejectBy !== 'Namizəd' ? 'checked' : ''}> Şirkət (biz namizədi uyğun görmədik)</label>
          <label><input type="radio" name="rejectBy" value="Namizəd" ${a.rejectBy === 'Namizəd' ? 'checked' : ''}> Namizəd (namizəd özü imtina etdi)</label></div></div>
        ${field('Səbəb', `<select name="rejectReason">${opts(reasonsUs(), a.rejectReason, 'Seçin…')}</select>`, { full: 1, req: 1, attr: 'data-show="rejectBy=Biz"' })}
        ${field('Səbəb', `<select name="rejectReason">${opts(reasonsCand(), a.rejectReason, 'Seçin…')}</select>`, { full: 1, req: 1, attr: 'data-show="rejectBy=Namizəd"' })}
        ${a.stage === 'Təklif' ? '<div class="full info-box">Namizəd təklif mərhələsində imtina edirsə, bu "təklifdən imtina" kimi qeyd olunur.</div>' : ''}
        ${isHist(S.ix.vac[a.vacancyId]) ? field('İmtina tarixi', `<input type="date" name="_date" value="${today()}" max="${today()}">`) : ''}</div>`,
      submitText: 'İmtina kimi qeyd et', danger: true,
      onSubmit: async (d) => done(d)
    });
  }
  function stepperHtml(a, v) {
    const flow = flowFor(v);
    const hist = parseList(a.stageHistory);
    const rejected = a.stage === 'İmtina';
    const lastActive = rejected ? ((hist.slice().reverse().find(h => h.stage !== 'İmtina') || {}).stage || flow[0]) : a.stage;
    const ci = flow.indexOf(lastActive);
    return `<div class="stepper">${flow.map((st, i) => {
      let cls = i < ci ? 'done' : i === ci ? (rejected ? 'bad' : a.stage === 'İşə qəbul' ? 'good done' : 'cur') : '';
      return `<div class="st ${cls}">${esc(st)}${i === ci && rejected ? '<br>(imtina)' : ''}</div>`;
    }).join('')}</div>`;
  }
  function openApp(aid) {
    const a = S.ix.app[aid];
    if (!a) return;
    const c = S.ix.cand[a.candidateId] || {}, v = S.ix.vac[a.vacancyId] || {};
    const t = today(), edit = isMember(v);
    const hist = parseList(a.stageHistory);
    const ints = intsOfApp(a.id);
    const closed = CLOSED.includes(a.stage);
    const flow = flowFor(v), ci = flow.indexOf(a.stage);
    const next = !closed && ci >= 0 && ci < flow.length - 1 ? flow[ci + 1] : null;
    const back = !closed && ci > 0 ? flow.slice(0, ci) : [];
    const reopenTo = closed ? flow.filter(s => s !== 'İşə qəbul') : [];
    const m = modal({
      title: esc(c.fullName) + ' — ' + esc(v.title), size: 'lg', foot: `<button type="button" class="btn" data-close>Bağla</button>`,
      body: `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${stageBadge(a.stage)}
          <span class="muted small">${days(a.stageChangedAt, t)} gündür bu mərhələdə</span>${scoreChip(appAvg(a.id), v)}
          <span style="margin-left:auto" class="actions"><a class="btn btn-sm" href="#" data-act="openCandidate" data-id="${c.id}">Namizəd kartı</a><a class="btn btn-sm" href="#/vacancy/${esc(v.id)}" data-close>Vakansiya</a></span></div>
        ${stepperHtml(a, v)}
        ${a.stageNote || a.taskResult ? `<dl class="kv" style="margin:0 0 12px">${a.stageNote ? `<dt>İlkin söhbət qeydi</dt><dd>${esc(a.stageNote)}</dd>` : ''}${a.taskResult ? `<dt>Tapşırıq nəticəsi</dt><dd>${esc(a.taskResult)}</dd>` : ''}</dl>` : ''}
        ${edit ? `<div class="move-bar">
          ${next ? `<button type="button" class="btn btn-primary" data-act="stageTo" data-id="${a.id}" data-stage="${esc(next)}">Növbəti mərhələ: ${esc(next)} →</button>` : ''}
          ${back.length ? `<span class="sep"></span><select id="backSel">${opts(back.slice().reverse())}</select><button type="button" class="btn" data-act="stageBack" data-id="${a.id}">← Geri qaytar</button>` : ''}
          ${!closed ? `<span class="sep"></span><button type="button" class="btn btn-danger" data-act="stageTo" data-id="${a.id}" data-stage="İmtina">İmtina</button>` : ''}
          ${closed ? `<span class="small" style="font-weight:600">Proses bitib.</span><select id="reopenSel">${opts(reopenTo.slice().reverse())}</select><button type="button" class="btn" data-act="stageReopen" data-id="${a.id}">Prosesi bərpa et</button>` : ''}
        </div>` : ''}
        <div class="grid grid-2">
          <div><h3 style="margin-bottom:8px">Mərhələ tarixçəsi</h3><ul class="timeline">${hist.map((h, i) => {
            const nx = hist[i + 1];
            const dur = days(h.at, nx ? nx.at : t);
            const when = /T08:00:00\.000Z$/.test(h.at || '') ? fmtD(h.at) : fmtDT(h.at);   // keçmiş tarixlərdə saat göstərilmir
            const lastHire = h.stage === 'İşə qəbul' && a.stage === 'İşə qəbul' && i === hist.map(x => x.stage).lastIndexOf('İşə qəbul') && isDate(a.hireDate);
            const head = lastHire
              ? ` <span class="small">işə başlama: <b>${fmtD(a.hireDate)}</b></span><div class="muted small">təklifi qəbul etdi: ${isDate(a.offerResponseDate) ? fmtD(a.offerResponseDate) : when} · ${esc(userName(h.by))}</div>`
              : ` <span class="muted small">${when} · ${esc(userName(h.by))}</span>`;
            return `<li><span class="dot" style="${h.stage === 'İmtina' ? 'background:var(--bad)' : h.stage === 'İşə qəbul' ? 'background:var(--good)' : h.kind === 'back' ? 'background:var(--warn)' : ''}"></span><div><b>${esc(h.stage)}</b>${h.kind === 'back' ? ' <span class="badge b-warn">geri qaytarıldı</span>' : h.kind === 'reopen' ? ' <span class="badge b-info">bərpa edildi</span>' : ''}${head}<div class="muted small">${(nx || !CLOSED.includes(h.stage)) && dur >= 0 ? `${dur} gün` : ''}</div></div></li>`;
          }).join('')}</ul></div>
          <div>
            ${a.offerDate || a.stage === 'Təklif' ? `<h3 style="margin-bottom:8px">Təklif</h3><dl class="kv" style="margin-bottom:14px">
              <dt>Tarix</dt><dd>${fmtD(a.offerDate)}</dd><dt>Ə/H</dt><dd>${money(a.offerSalary)}</dd>
              <dt>Cavab</dt><dd>${esc(a.offerResponse || 'Gözlənilir')}${a.offerResponseDate ? ' · ' + fmtD(a.offerResponseDate) : ''}</dd>
              ${a.offerDeclineReason ? `<dt>İmtina səbəbi</dt><dd>${esc(a.offerDeclineReason)}</dd>` : ''}</dl>
              ${edit && !closed ? `<div class="actions" style="margin-bottom:14px"><button type="button" class="btn btn-sm" data-act="editOffer" data-id="${a.id}">Təklifi redaktə et</button></div>` : ''}` : ''}
            ${a.stage === 'İşə qəbul' ? `<h3 style="margin-bottom:8px">İşə qəbul və sınaq müddəti</h3><dl class="kv">${isDate(a.offerResponseDate) ? `<dt>Təklifi qəbul edib</dt><dd>${fmtD(a.offerResponseDate)}</dd>` : ''}<dt>İşə başlayıb</dt><dd>${fmtD(a.hireDate)}</dd><dt>Sınaq sonu</dt><dd>${fmtD(a.probationEnd)}</dd></dl>
              ${edit ? `<div class="form-grid" style="margin-top:10px" id="probBox">
                ${field('Sınaq nəticəsi', `<select name="probationResult">${opts(['Keçdi', 'Keçmədi'], a.probationResult, 'Hələ bilinmir')}</select>`)}
                ${field('Sınaq sonu', `<input type="date" name="probationEnd" value="${esc(a.probationEnd)}">`)}
                ${field('Qeyd', `<input name="probationNote" value="${esc(a.probationNote)}">`, { full: 1 })}
                <div class="full"><button type="button" class="btn btn-sm btn-primary" data-act="saveProbation" data-id="${a.id}">Yadda saxla</button></div></div>` : `<p>${esc(a.probationResult || 'Nəticə hələ bilinmir')}</p>`}` : ''}
            ${a.stage === 'İmtina' ? `<h3 style="margin-bottom:8px">İmtina</h3><dl class="kv"><dt>Kim</dt><dd>${a.rejectBy === 'Biz' ? 'Şirkət' : 'Namizəd'}</dd><dt>Səbəb</dt><dd>${esc(a.rejectReason)}</dd></dl>` : ''}
            ${!a.offerDate && a.stage !== 'Təklif' && a.stage !== 'İşə qəbul' && a.stage !== 'İmtina' ? `<h3 style="margin-bottom:8px">Komanda</h3><div class="av-stack">${teamAvatars(v)}</div><div class="muted small" style="margin-top:6px">${teamIds(v).map((u, i) => esc(userName(u)) + (i === 0 ? ' (əsas)' : ' (köməkçi)')).join(', ')}</div>` : ''}
          </div></div>
        <div style="margin-top:20px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3>Müsahibələr</h3>${edit && !closed ? `<button type="button" class="btn btn-sm btn-primary" data-act="newInterviewFor" data-id="${a.id}">+ Müsahibə</button>` : ''}</div>
          ${ints.length ? interviewTable(ints, true) : '<div class="muted small">Müsahibə yoxdur.</div>'}</div>`
    });
    m.el.dataset.app = aid;
  }
  function reopenAppModal(aid) { $$('.modal-back').forEach(b => { if (b.dataset.app === aid) b.remove(); }); openApp(aid); }

  /* ======================= MÜSAHİBƏLƏR ======================= */
  function interviewTable(ints, compact) {
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tarix</th><th>Saat</th>${compact ? '' : '<th>Namizəd</th><th>Vakansiya</th><th>Mənbə</th>'}<th>Aparan</th><th>Növ</th><th>Status</th><th>Nəticə</th><th>Qiymət</th></tr></thead><tbody>
      ${ints.map(m => {
        const sc = scOfInt(m.id), pend = sc.filter(s => s.status === 'Gözlənilir').length;
        return `<tr class="click" data-act="openInterview" data-id="${m.id}"><td class="nowrap">${fmtD(m.date)}</td><td class="nowrap">${esc(m.startTime)}${m.endTime ? '–' + esc(m.endTime) : ''}</td>
        ${compact ? '' : `<td><b>${esc(candName(m.candidateId))}</b></td><td class="small">${m.vacancyId ? esc(vacTitle(m.vacancyId)) : '<span class="badge b-purple">Vakansiyasız</span>'}</td><td class="small">${esc((S.ix.cand[m.candidateId] || {}).source || '—')}</td>`}
        <td class="small">${esc(shortName(userName(m.recruiterId)))}</td><td class="small">${esc(m.type || '—')}<div class="muted">${esc(m.format || '')}</div></td><td>${attBadge(m)}</td><td>${resultBadge(m.result)}</td>
        <td>${scoreChip(intAvg(m.id), S.ix.vac[m.vacancyId]) || ''}${pend ? ` <span class="badge b-warn" title="Gözləyən link">${pend} link</span>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }
  function weekStart(d) { const dt = new Date(d + 'T00:00:00Z'); return addDays(d, -((dt.getUTCDay() + 6) % 7)); }
  function viewInterviews() {
    const f = S.f.int, t = today();
    if (!f.week) f.week = weekStart(t);
    const q = f.q.toLowerCase();
    let list = S.data.interviews.filter(m => {
      if (f.status === 'planned' && (m.attendance || m.date < t)) return false;
      if (f.status === 'missing' && (m.attendance || m.date >= t)) return false;
      if (f.status === 'done' && m.attendance !== 'İştirak edib') return false;
      if (f.status === 'noshow' && m.attendance !== 'İştirak etməyib') return false;
      if (f.kind === 'vac' && !m.vacancyId) return false;
      if (f.kind === 'gen' && m.vacancyId) return false;
      if (f.vac && m.vacancyId !== f.vac) return false;
      if (f.rec && m.recruiterId !== f.rec) return false;
      if (f.res && (f.res === 'noshow' ? m.attendance !== 'İştirak etməyib' : m.result !== f.res)) return false;
      if (f.from && m.date < f.from) return false;
      if (f.to && m.date > f.to) return false;
      if (q && !(`${candName(m.candidateId)} ${vacTitle(m.vacancyId)} ${(S.ix.cand[m.candidateId] || {}).phone || ''} ${m.participantsManagers || ''}`.toLowerCase().includes(q))) return false;
      return true;
    });
    const vIds = [...new Set(S.data.interviews.map(m => m.vacancyId).filter(Boolean))];
    const ivVacOpts = sortBy(vIds.map(id => S.ix.vac[id]).filter(Boolean), x => x.title).map(x => ({ value: x.id, label: `${x.title} — ${x.company}` }));
    const anyF = f.vac || f.rec || f.res || f.from || f.to || f.q || f.status !== 'all' || f.kind;
    list = sortBy(list, m => m.date + m.startTime, true);
    const head = topbar('Müsahibələr', `${S.data.interviews.length} müsahibə`) + `<div class="page-head"><div class="seg"><button class="${f.mode === 'list' ? 'active' : ''}" data-act="intMode" data-mode="list">Siyahı</button><button class="${f.mode === 'week' ? 'active' : ''}" data-act="intMode" data-mode="week">Həftəlik təqvim</button></div>
      <div class="actions"><button class="btn" data-act="exportInterviews">Excel-ə ixrac</button><button class="btn btn-primary" data-act="newInterview">+ Yeni müsahibə</button></div></div>`;
    if (f.mode === 'week') {
      const ws = f.week, daysArr = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
      return head + `<div class="card"><div class="card-head bordered"><div class="actions"><button class="btn btn-sm" data-act="weekNav" data-n="-7">‹ Əvvəlki</button><button class="btn btn-sm" data-act="weekNav" data-n="0">Bu həftə</button><button class="btn btn-sm" data-act="weekNav" data-n="7">Növbəti ›</button></div><b>${fmtD(ws)} – ${fmtD(addDays(ws, 6))}</b></div>
        <div class="week">${daysArr.map((d, i) => {
          const evs = sortBy(S.data.interviews.filter(m => m.date === d), m => m.startTime);
          return `<div class="day ${d === t ? 'today' : ''}"><div class="day-head">${WEEKDAYS[i]}<b>${d.slice(8)}</b></div>
            ${evs.map(m => `<div class="ev ${m.attendance === 'İştirak edib' ? 'done' : m.attendance === 'İştirak etməyib' || (!m.attendance && m.date < t) ? 'miss' : !m.vacancyId ? 'gen' : ''}" data-act="openInterview" data-id="${m.id}">${esc(m.startTime)}${m.endTime ? '–' + esc(m.endTime) : ''}<b>${esc(candName(m.candidateId))}</b>${esc(vacTitle(m.vacancyId))}<div class="muted">${esc(shortName(userName(m.recruiterId)))}</div></div>`).join('')}</div>`;
        }).join('')}</div></div>`;
    }
    return head + `<div class="card"><div class="filters">
        <input type="search" placeholder="Axtar: namizəd, vakansiya…" value="${esc(f.q)}" data-filter="int.q">
        <select data-filter="int.status">${opts([{ value: 'all', label: 'Bütün statuslar' }, { value: 'planned', label: 'Planlaşdırılıb' }, { value: 'missing', label: 'Nəticə yazılmayıb' }, { value: 'done', label: 'Keçirilib' }, { value: 'noshow', label: 'Namizəd gəlmədi' }], f.status)}</select>
        <select data-filter="int.vac" style="max-width:260px">${opts(ivVacOpts, f.vac, 'Bütün vakansiyalar')}</select>
        <select data-filter="int.rec">${opts(recruiters().map(u => ({ value: u.id, label: shortName(u.fullName) })), f.rec, 'Bütün recruiterlər')}</select>
        <select data-filter="int.res">${opts([...S.data.settings.interviewResults.map(x => ({ value: x, label: x })), { value: 'noshow', label: 'Gəlmədi' }], f.res, 'Bütün nəticələr')}</select>
        <select data-filter="int.kind">${opts([{ value: 'vac', label: 'Vakansiya üzrə' }, { value: 'gen', label: 'Vakansiyasız (ümumi)' }], f.kind, 'Bütün növlər')}</select>
        <span class="small muted">Tarix:</span><input type="date" data-filter="int.from" value="${esc(f.from)}" title="Başlanğıc"><span class="muted">–</span><input type="date" data-filter="int.to" value="${esc(f.to)}" title="Son">
        ${anyF ? '<button class="btn btn-sm" data-act="intReset">Filtrləri sıfırla</button>' : ''}</div>
      <div class="small muted" style="padding:0 20px 8px">${list.length} müsahibə göstərilir</div>
      ${list.length ? interviewTable(list, false) : '<div class="empty">Müsahibə tapılmadı.</div>'}</div>`;
  }

  function conductorOptions(appId, generalMode, selected) {
    const me = S.data.user.id;
    let ids;
    if (generalMode || !appId) ids = isAdmin() ? recruiters().map(u => u.id) : [me];
    else { const a = S.ix.app[appId]; const v = a && S.ix.vac[a.vacancyId]; ids = v ? teamIds(v) : (isAdmin() ? [] : [me]); }
    if (!ids.length) return '<option value="">Əvvəlcə vakansiyaya recruiter təyin edin</option>';
    const sel = selected && ids.includes(selected) ? selected : (ids.includes(me) ? me : (isAdmin() ? '' : ids[0]));
    if (isAdmin() && !sel) return '<option value="">Seçin…</option>' + opts(ids.map(id => ({ value: id, label: userName(id) })), '');
    return opts(ids.map(id => ({ value: id, label: userName(id) + (appId && !generalMode && S.ix.app[appId] && S.ix.vac[S.ix.app[appId].vacancyId] && S.ix.vac[S.ix.app[appId].vacancyId].recruiterId === id ? ' (əsas)' : '') })), sel);
  }
  function interviewForm(m, preset) {
    m = m || {}; preset = preset || {};
    const s = S.data.settings, t = today();
    const editableApps = S.data.applications.filter(a => { const v = S.ix.vac[a.vacancyId]; return isMember(v) && (!CLOSED.includes(a.stage) || a.id === m.applicationId); });
    const isNew = !m.id;
    const startMode = isNew ? (preset.candidateId ? 'gen' : (preset.appId || editableApps.length ? 'vac' : 'gen')) : (m.vacancyId ? 'vac' : 'gen');
    const appId = m.applicationId || preset.appId || '';
    const a = S.ix.app[appId];
    const v = a ? S.ix.vac[a.vacancyId] : null;
    const vacIds = [...new Set(editableApps.map(x => x.vacancyId))];
    const vacOpts = sortBy(vacIds.map(id => S.ix.vac[id]).filter(Boolean), x => (x.status === 'Açıq' ? '0' : '1') + x.title).map(x => ({ value: x.id, label: `${x.title} — ${x.company}${isHist(x) ? ' (keçmiş)' : ''}${x.status !== 'Açıq' ? ' · ' + x.status : ''}` }));
    const appOptsFor = (vid) => sortBy(editableApps.filter(x => x.vacancyId === vid), x => candName(x.candidateId)).map(x => ({ value: x.id, label: `${candName(x.candidateId)} — ${x.stage}` }));
    const appOpts = v ? appOptsFor(v.id) : [];
    const sc = m.id ? scOfInt(m.id) : [];
    const edit = isNew || canEditInt(m);
    const hiddenCount = sc.filter(x => x.hidden).length;
    const mine = sc.find(x => x.userId === S.data.user.id);
    const avg = m.id ? intAvg(m.id) : null;
    const cand0 = S.ix.cand[m.candidateId || (a && a.candidateId) || preset.candidateId] || {};
    const candOpts = sortBy(S.data.candidates, c => c.fullName).map(c => `<option value="${esc(c.fullName)} · ${esc(c.id)}">${esc(c.phone || '')}</option>`).join('');
    const scoresHtml = !m.id ? '' : `<div class="form-section">Qiymətləndirmə kartları</div><div class="full">
        ${sc.length ? `<table class="tbl" style="margin-bottom:10px;border:1px solid var(--line);border-radius:12px"><thead><tr><th>Qiymətləndirən</th><th>Status</th><th>Orta bal</th><th>Tövsiyə</th><th></th></tr></thead><tbody>
          ${sc.map(x => {
            let scores = {}; try { scores = JSON.parse(x.scores || '{}'); } catch (e) { scores = {}; }
            const detail = Object.keys(scores).map(k => `${esc(k)}: ${scores[k]}`).join(' · ');
            const avgN = parseFloat(x.average);
            return `<tr><td><b>${esc(x.evaluatorName)}</b><div class="muted small">${esc(x.evaluatorRole)}</div></td>
            <td>${x.status === 'Təhvil verildi' ? '<span class="badge b-good">Təhvil verildi</span>' : '<span class="badge b-warn">Gözlənilir</span>'}</td>
            <td>${x.hidden ? '<span class="muted small" title="Hamı təhvil verəndən sonra görünəcək">🔒 gizli</span>' : (!isNaN(avgN) ? `<b>${n1(avgN)}</b>` : '—')}</td>
            <td class="small">${x.hidden ? '' : esc(x.recommendation || '')}</td>
            <td class="right nowrap">${x.status === 'Gözlənilir' && x.linkToken && edit ? `<button type="button" class="btn-link small" data-act="showLink" data-token="${esc(x.linkToken)}" data-who="${esc(x.evaluatorName)}" data-kind="sc">Link</button> · <button type="button" class="btn-link small" data-act="cancelLink" data-id="${esc(x.id)}" data-kind="sc" data-mid="${esc(m.id)}">Ləğv et</button>` : ''}</td></tr>
            ${!x.hidden && (detail || x.comment) ? `<tr><td colspan="5" class="small muted" style="padding-top:0">${detail}${x.comment ? `<div style="color:var(--ink-2);margin-top:3px">“${esc(x.comment)}”</div>` : ''}</td></tr>` : ''}`;
          }).join('')}</tbody></table>` : '<p class="muted small" style="margin-top:0">Hələ qiymətləndirmə yoxdur.</p>'}
        ${hiddenCount ? '<div class="info-box small" style="margin-bottom:10px">🔒 Obyektivlik üçün digər qiymətləndirmələr hamı təhvil verənə qədər gizlidir.</div>' : ''}
        ${avg != null ? `<p class="small">Orta qiymət: ${scoreChip(avg, S.ix.vac[m.vacancyId])} <span class="muted">(minimum hədd ${n1(minScoreOf(S.ix.vac[m.vacancyId]))})</span></p>` : ''}
        ${edit && m.attendance === 'İştirak edib' ? `<div class="actions"><button type="button" class="btn btn-sm" data-act="myScorecard" data-id="${m.id}">${mine ? 'Mənim qiymətləndirməmi dəyiş' : 'Mənim qiymətləndirməm'}</button>
          <button type="button" class="btn btn-sm btn-primary" data-act="scLink" data-id="${m.id}">Rəhbər üçün link yarat</button></div>` : (m.attendance !== 'İştirak edib' ? '<p class="muted small">Qiymətləndirmə müsahibə keçirildikdən sonra mümkündür.</p>' : '')}</div>`;
    const ctxHtml = isNew ? `
        <div class="full"><div class="seg" id="modeSeg"><button type="button" data-mode="vac" class="${startMode === 'vac' ? 'active' : ''}">Vakansiya üzrə</button><button type="button" data-mode="gen" class="${startMode === 'gen' ? 'active' : ''}">Vakansiyasız (ümumi)</button></div><input type="hidden" name="mode" value="${startMode}"></div>
        ${field('Vakansiya', `<select id="vacSel">${opts(vacOpts, v ? v.id : '', vacOpts.length ? 'Əvvəlcə vakansiyanı seçin…' : 'Sizin aktiv vakansiyanız yoxdur')}</select>`, { req: 1, attr: 'data-show="mode=vac"' })}
        ${field('Namizəd', `<select name="applicationId" id="appSel">${opts(appOpts, appId, v ? (appOpts.length ? 'Seçin…' : 'Bu vakansiyada namizəd yoxdur') : '—')}</select>`, { req: 1, attr: 'data-show="mode=vac"' })}
        ${field('Namizəd (bazadan)', `<input list="genCandList" name="candPick" value="${preset.candidateId ? esc(candName(preset.candidateId) + ' · ' + preset.candidateId) : ''}" placeholder="Ad və ya telefonla axtarın…"><datalist id="genCandList">${candOpts}</datalist>`, { req: 1, full: 1, attr: 'data-show="mode=gen"' })}
        <div class="full info-box small" data-show="mode=gen">Konkret vakansiyaya müraciət etməyən namizədlə müsahibə. Müsahibə sizin performansınızda (müsahibə sayı, gəlməmə, vaxtında yazma) nəzərə alınır.</div>`
      : `<div class="full"><dl class="kv"><dt>Namizəd</dt><dd>${esc(candName(m.candidateId))}</dd><dt>Vakansiya</dt><dd>${m.vacancyId ? esc(vacTitle(m.vacancyId)) : '<span class="badge b-purple">Vakansiyasız (ümumi)</span>'}</dd></dl>
         <input type="hidden" name="applicationId" value="${esc(m.applicationId)}"><input type="hidden" name="candidateId" value="${esc(m.candidateId)}"></div>`;
    const md = modal({
      title: m.id ? `Müsahibə — ${esc(candName(m.candidateId))}` : 'Yeni müsahibə', size: 'lg',
      foot: edit ? `${m.id ? `<button type="button" class="btn btn-danger" data-act="deleteInterview" data-id="${m.id}" style="margin-right:auto">Sil</button>` : ''}<button type="button" class="btn" data-close>İmtina</button><button type="submit" class="btn btn-primary">Yadda saxla</button>` : `<button type="button" class="btn" data-close>Bağla</button>`,
      body: `<fieldset style="border:none;padding:0;margin:0" ${edit ? '' : 'disabled'}><div class="form-grid">
        ${ctxHtml}
        <div class="form-section">Namizəd məlumatı</div>
        ${field('Namizədin gəlmə mənbəyi', `<select name="candidateSource" id="cSrc">${opts(s.sources, cand0.source || (isNew && startMode === 'gen' && !cand0.id ? 'Şəxsi müraciət' : ''), 'Seçin…')}</select>`)}
        ${field('Ə/H gözləntisi (AZN)', `<input name="candidateSalary" id="cSal" type="number" min="0" step="10" value="${esc(cand0.salaryExpectation)}" placeholder="məs. 1200">`)}
        <div class="form-section">Müsahibə</div>
        ${field('Müsahibəni aparan recruiter', `<select name="recruiterId" id="condSel">${conductorOptions(appId, startMode === 'gen', m.recruiterId)}</select>`, { req: 1 })}
        ${field('Müsahibə növü', `<select name="type">${opts(s.interviewTypes, m.type || 'Panel müsahibə (qarışıq)')}</select>`)}
        ${field('Format', `<select name="format">${opts(s.formats, m.format || 'Oflayn')}</select>`)}
        ${field('Tarix', `<input type="date" name="date" id="intDate" value="${esc(m.date || (v && isHist(v) ? '' : t))}" min="${esc(v && v.openedAt || '')}">`, { req: 1 })}
        <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:10px">${field('Başlama', `<input type="time" name="startTime" value="${esc(m.startTime || '')}">`, { req: 1 })}${field('Bitmə', `<input type="time" name="endTime" value="${esc(m.endTime || '')}">`, { attr: 'data-hide="attendance=İştirak etməyib"' })}</div>
        ${field('İştirak edən İR əməkdaşı(ları)', `<input name="participantsHR" value="${esc(m.participantsHR || (isAdmin() ? '' : S.data.user.fullName))}">`)}
        ${field('İştirak edən struktur rəhbəri(ləri)', `<input name="participantsManagers" id="mgrInp" value="${esc(m.participantsManagers || (v ? v.hiringManager : ''))}">`)}
        ${m.taskType && m.taskType !== 'Yoxdur' ? `<div class="full small muted">Köhnə qeyd — tapşırıq: <b>${esc(m.taskType)}</b>${m.taskResult ? ', nəticə: <b>' + esc(m.taskResult) + '</b>' : ''} (tapşırıq indi ayrıca "Tapşırıq" mərhələsində qeyd olunur)</div>` : ''}
        <div class="form-section">Nəticə ${!m.attendance ? '<span class="muted" style="text-transform:none;letter-spacing:0;font-weight:500">— müsahibədən sonra doldurun</span>' : ''}</div>
        ${field('İştirak statusu', `<select name="attendance">${opts(ATTENDANCE, m.attendance, 'Hələ keçirilməyib')}</select>`)}
        ${field('İştirak etməmə səbəbi', `<select name="absenceReason">${opts(s.absenceReasons, m.absenceReason, 'Seçin…')}</select>`, { req: 1, attr: 'data-show="attendance=İştirak etməyib"' })}
        ${field('Nəticə', `<select name="result">${opts(s.interviewResults, m.result, 'Seçin…')}</select>`, { req: 1, attr: 'data-show="attendance=İştirak edib"' })}
        ${field('Rəy', `<textarea name="comment" rows="3">${esc(m.comment)}</textarea>`, { full: 1, attr: 'data-show="attendance=İştirak edib"' })}
        <div class="full" id="decBox"></div>
        ${scoresHtml}
      </div></fieldset>`,
      onOpen: (form) => {
        // ---- Qərar: müsahibənin nəticəsinə görə namizəd özü növbəti mərhələyə keçir ----
        let manual = false;
        const decBox = $('#decBox', form);
        const curApp = () => { const el = form.querySelector('[name=applicationId]'); return el && !el.disabled ? S.ix.app[el.value] : null; };
        const refreshDec = () => {
          const aa = curApp(); const vv = aa && S.ix.vac[aa.vacancyId];
          const att = (form.querySelector('[name=attendance]') || {}).value, res = (form.querySelector('[name=result]') || {}).value;
          if (!aa || !vv || !edit) { decBox.innerHTML = ''; return; }
          const flow = flowFor(vv), ci = flow.indexOf(aa.stage), mi = flow.indexOf('Müsahibə');
          if (ci < 0 || ci > mi) { decBox.innerHTML = `<div class="info-box small">Namizəd artıq "<b>${esc(aa.stage)}</b>" mərhələsindədir — sonrakı qərar vakansiya səhifəsində ("✓ Toplu qərar") verilir.</div>`; return; }
          if (!att) { decBox.innerHTML = ci < mi ? `<div class="info-box small">Yadda saxlayanda namizəd avtomatik "<b>Müsahibə</b>" mərhələsinə keçəcək (indi: ${esc(aa.stage)}).</div>` : ''; return; }
          const auto = att === 'İştirak etməyib' ? 'reject' : res === 'Bəyənilmədi' ? 'reject' : res ? 'final' : '';
          const prev = $('[name=nextStep]', decBox), prevR = $('[name=rejectReason]', decBox);
          const val = manual && prev ? prev.value : auto;
          const rr = prevR ? otherVal(prevR) : (res === 'Bəyənilmədi' ? 'Müsahibədən keçmədi' : '');
          decBox.innerHTML = `<div class="form-section" style="margin-top:4px">Qərar — namizəd hara keçir?</div>
            <div class="form-grid">${field('Növbəti addım', `<select name="nextStep">${opts([{ value: 'final', label: '✓ Keçdi → Final mərhələsinə' }, { value: 'reject', label: att === 'İştirak etməyib' ? '✗ Gəlmədi → imtina kimi qeyd et' : '✗ Keçmədi → imtina' }, { value: 'stay', label: '↻ Müsahibədə qalsın (növbəti raund / qərar sonra)' }].filter(o => att !== 'İştirak etməyib' || o.value !== 'final'), val, 'Seçin…')}</select>`, { req: 1 })}
            ${val === 'reject' && att === 'İştirak edib' ? field('Niyə keçmədi?', `<select name="rejectReason">${opts(reasonsUs(), rr, 'Seçin…')}</select>`, { req: 1 }) : ''}
            ${val === 'reject' && att === 'İştirak etməyib' ? `<div class="small muted" style="align-self:end;padding-bottom:10px">İmtina səbəbi: gəlməmə səbəbi yazılacaq.</div>` : ''}</div>`;
          $('[name=nextStep]', decBox).addEventListener('change', () => { manual = true; refreshDec(); });
        };
        form.addEventListener('change', (e) => { if (['attendance', 'result', 'applicationId'].includes(e.target.name)) refreshDec(); });
        refreshDec();
        if (!isNew) return;
        const modeInp = form.querySelector('[name=mode]');
        const dateInp = $('#intDate', form);
        $('#vacSel', form).addEventListener('change', (e) => {
          const vv = S.ix.vac[e.target.value], list = vv ? appOptsFor(vv.id) : [];
          $('#appSel', form).innerHTML = opts(list, '', vv ? (list.length ? 'Seçin…' : 'Bu vakansiyada namizəd yoxdur') : '—');
          dateInp.setAttribute('min', vv && vv.openedAt || '');
          if (vv && isHist(vv) && dateInp.value === t && dateInp._setIso) dateInp._setIso('');
          if (vv && !isHist(vv) && !dateInp.value && dateInp._setIso) dateInp._setIso(t);
          $('#appSel', form).dispatchEvent(new Event('change', { bubbles: true }));
        });
        const refreshCond = () => {
          const mode = modeInp.value;
          const ap = mode === 'vac' ? (form.querySelector('#appSel') || {}).value : '';
          $('#condSel', form).innerHTML = conductorOptions(ap, mode === 'gen', $('#condSel', form).value);
          const aa = S.ix.app[ap]; const vv = aa && S.ix.vac[aa.vacancyId];
          if (vv && !$('#mgrInp', form).value) $('#mgrInp', form).value = vv.hiringManager || '';
        };
        $$('#modeSeg button', form).forEach(b => b.addEventListener('click', () => {
          modeInp.value = b.dataset.mode;
          $$('#modeSeg button', form).forEach(x => x.classList.toggle('active', x === b));
          form._updateCond(); refreshCond(); refreshDec();
        }));
        $('#appSel', form).addEventListener('change', refreshCond);
        const fillCand = (cid) => {
          const c = S.ix.cand[cid]; if (!c) return;
          $('#cSrc', form).value = c.source || ($('#cSrc', form).value || '');
          $('#cSal', form).value = c.salaryExpectation || '';
        };
        $('#appSel', form).addEventListener('change', () => { const aa = S.ix.app[$('#appSel', form).value]; if (aa) fillCand(aa.candidateId); });
        form.querySelector('[name=candPick]').addEventListener('change', (e) => { const mm = String(e.target.value).match(/(N-\d+)\s*$/); if (mm) fillCand(mm[1]); });
      },
      onSubmit: async (d) => {
        if (!edit) return;
        d.id = m.id;
        if (isNew) {
          if (d.mode === 'gen') {
            const mm = String(d.candPick || '').match(/(N-\d+)\s*$/);
            if (!mm) throw new Error('Siyahıdan namizəd seçin.');
            d.candidateId = mm[1]; d.applicationId = '';
          } else if (!d.applicationId) throw new Error('Namizəd və vakansiyanı seçin.');
          delete d.mode; delete d.candPick;
        }
        if (d.date && d.startTime) {
          const st = mins(d.startTime), en = mins(d.endTime) || st + 30;
          const clash = S.data.interviews.find(x => x.id !== m.id && x.date === d.date && x.recruiterId === d.recruiterId && x.attendance !== 'İştirak etməyib' && (() => { const a1 = mins(x.startTime), b1 = mins(x.endTime) || a1 + 30; return st < b1 && a1 < en; })());
          if (clash && !md.form._clashOk) { md.form._clashOk = true; throw new Error(`Diqqət: ${userName(d.recruiterId)} üçün həmin vaxtda başqa müsahibə var — ${candName(clash.candidateId)}, ${clash.startTime}. Yenə də saxlamaq üçün "Yadda saxla" düyməsini yenidən basın.`); }
        }
        if (d.nextStep === 'reject' && d.attendance === 'İştirak edib' && !d.rejectReason) throw new Error('Namizədin niyə keçmədiyini seçin.');
        const wasHeld = m.attendance === 'İştirak edib';
        const res = await act('saveInterview', d, isNew ? 'Müsahibə yaradıldı.' : 'Müsahibə yeniləndi.');
        if (res && res.moved) setTimeout(() => toast(`${candName(d.candidateId || (S.ix.app[d.applicationId] || {}).candidateId)}: mərhələ → ${res.moved}`), 300);
        const appModal = $$('.modal-back').find(b => b.dataset.app && b.dataset.app === d.applicationId);
        if (appModal) setTimeout(() => reopenAppModal(d.applicationId), 0);
        const candModal = $$('.modal-back').find(b => b.dataset.cand && b.dataset.cand === d.candidateId);
        if (candModal) setTimeout(() => { candModal.remove(); openCandidate(d.candidateId); }, 0);
        if (d.attendance === 'İştirak edib' && !wasHeld) setTimeout(() => { toast('Müsahibə qeyd olundu. İndi qiymətləndirmə kartını doldura və rəhbərə link göndərə bilərsiniz.'); interviewForm(S.ix.int[res.id]); }, 0);
      }
    });
    md.el.dataset.int = m.id || '';
  }
  function reopenInterview(mid) { $$('.modal-back').forEach(b => { if (b.dataset.int === mid) b.remove(); }); interviewForm(S.ix.int[mid]); }
  function scorecardForm(mid) {
    const m = S.ix.int[mid], s = S.data.settings;
    const mine = scOfInt(mid).find(x => x.userId === S.data.user.id);
    let prev = {}; try { prev = JSON.parse((mine && mine.scores) || '{}'); } catch (e) { prev = {}; }
    modal({
      title: 'Qiymətləndirmə kartı — ' + esc(candName(m.candidateId)), size: 'lg',
      body: scaleFormHtml(s.criteria, s.scale, prev, mine ? mine.recommendation : '', mine ? mine.comment : ''),
      submitText: 'Təhvil ver',
      onSubmit: async (d) => {
        const scores = {}; s.criteria.forEach((c, i) => { scores[c] = d['c' + i]; });
        await act('saveMyScorecard', { interviewId: mid, scores, recommendation: d.recommendation, comment: d.comment }, 'Qiymətləndirmə yadda saxlanıldı.');
        setTimeout(() => reopenInterview(mid), 0);
      }
    });
  }
  function scaleFormHtml(criteria, scale, prev, rec, comment) {
    return `<p class="muted small" style="margin-top:0">Hər meyar üzrə 1–5 arası bal verin. Bal vakansiyanın tələblərinə görə verilir, digər namizədlərlə müqayisəyə görə yox.</p>
      ${criteria.map((c, i) => `<div class="scale-row"><b>${esc(c)}</b><div class="scale-opts">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="c${i}" value="${n}" ${String(prev[c]) === String(n) ? 'checked' : ''}><b>${n}</b>${esc((scale || {})[n] || '')}</label>`).join('')}</div></div>`).join('')}
      <div class="form-grid" style="margin-top:14px">${field('Ümumi tövsiyə', `<select name="recommendation">${opts(RECS, rec, 'Seçin…')}</select>`, { req: 1 })}${field('Rəy', `<textarea name="comment" rows="3">${esc(comment || '')}</textarea>`, { full: 1 })}</div>`;
  }
  function linkUrl(token) {
    const base = location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
    const api = new URLSearchParams(location.search).get('api');
    return `${base}evaluate.html?t=${token}${api ? '&api=' + encodeURIComponent(api) : ''}`;
  }
  function showLink(token, who, kind) {
    const url = linkUrl(token);
    const msg = kind === 'sat' ? `Salam${who ? ', ' + who : ''}! Vakansiya üzrə recruiterin işini qiymətləndirməyinizi xahiş edirik (1 sual): ${url}` : `Salam${who ? ', ' + who : ''}! Keçirdiyimiz müsahibə üzrə namizədi qiymətləndirməyinizi xahiş edirik: ${url}`;
    modal({
      title: 'Qiymətləndirmə linki', foot: `<button type="button" class="btn btn-primary" data-close>Hazırdır</button>`,
      body: `<p style="margin-top:0"><b>${esc(who)}</b> üçün link hazırdır. Linki açan şəxs sistemə daxil olmadan qiymətləndirmə edəcək və nəticə avtomatik qeyd olunacaq. Link 30 gün etibarlıdır.</p>
        <div class="link-box"><input readonly value="${esc(url)}" id="linkInp"><button type="button" class="btn btn-sm" data-act="copy" data-text="${esc(url)}">Kopyala</button></div>
        <div class="actions" style="margin-top:12px"><a class="btn btn-sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp ilə göndər</a>
          <a class="btn btn-sm" href="mailto:?subject=${encodeURIComponent('Qiymətləndirmə')}&body=${encodeURIComponent(msg)}">Email ilə göndər</a>
          <button type="button" class="btn btn-sm" data-act="copy" data-text="${esc(msg)}">Mesajla birlikdə kopyala</button></div>`
    });
  }

  /* ======================= PERFORMANS ======================= */
  function perfRange() {
    const f = S.f.perf, t = today(), ym = t.slice(0, 7);
    switch (f.preset) {
      case 'prev': return [addMonths(ym + '-01', -1), addDays(ym + '-01', -1)];
      case 'q': return [addMonths(ym + '-01', -2), t];
      case 'year': return [t.slice(0, 4) + '-01-01', t];
      case 'custom': return [f.from || ym + '-01', f.to || t];
      default: return [ym + '-01', t];
    }
  }
  async function loadPerformance() {
    if (S.perf) return;
    const [from, to] = perfRange();
    const key = from + to + S.f.perf.company;
    if (S._perfLoading === key) return;
    S._perfLoading = key;
    try {
      S.perf = await call('performance', { from, to, company: S.f.perf.company });
      S._perfLoading = null;
      if (routeParts()[0] === 'performance') { const y = window.scrollY; $('#main').innerHTML = viewPerformance(); window.scrollTo(0, y); }
    } catch (e) { S._perfLoading = null; if (e.auth) return logout(true); toast(e.message, true); }
  }
  const fmtVal = (mt, k) => !mt || !mt.n ? '—' : k === 'P2' ? `${n1(mt.value)} gün` : k === 'P5' ? `${n1(mt.value)} / 5` : `${n1(mt.value)}%`;
  function targetTxt(k, P, s) {
    const t = P.targets;
    return { P1: `≥ ${t.P1}%`, P2: Object.entries(s.targetDays || {}).map(([a, b]) => `${a}: ${b} gün`).join(', '), P3: `≥ ${t.P3}%`, P4: `≥ ${t.P4}%`, P5: `≥ ${t.P5}`, P6: `≤ ${t.P6}%`, P7: `≥ ${t.P7}%`, P8: `≥ ${t.P8}%` }[k];
  }
  function barChart(labels, series, id) {
    const W = 1300, H = 250, L = 34, R = 10, T = 18, B = 34;
    const max = Math.max(1, ...series.flatMap(s => s.values));
    const step = Math.max(1, Math.ceil(max / 4)), top = step * Math.ceil(max / step);
    const gw = (W - L - R) / labels.length, bw = Math.min(16, (gw - 10) / series.length);
    const Y = (v) => T + (1 - v / top) * (H - T - B);
    const grid = []; for (let v = 0; v <= top; v += step) grid.push(v);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">
      ${grid.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e7edf2"/><text x="${L - 8}" y="${Y(v) + 4}" font-size="11" fill="#7d8f9d" text-anchor="end">${v}</text>`).join('')}
      ${labels.map((l, i) => { const x0 = L + i * gw + (gw - bw * series.length) / 2; return series.map((s, k) => { const v = s.values[i] || 0, x = x0 + k * bw, y = Y(v); return `<rect x="${x}" y="${y}" width="${bw - 3}" height="${Math.max(0, H - B - y)}" rx="3" fill="${s.color}"><title>${esc(s.name)} · ${esc(l)}: ${v}</title></rect>${v ? `<text x="${x + (bw - 3) / 2}" y="${y - 4}" font-size="10" text-anchor="middle" fill="#44596a">${v}</text>` : ''}`; }).join('') + `<text x="${L + i * gw + gw / 2}" y="${H - 12}" font-size="11.5" fill="#44596a" text-anchor="middle">${esc(l)}</text>`; }).join('')}
    </svg><div style="display:flex;gap:16px;justify-content:center;font-size:12.5px;color:var(--ink-2)">${series.map(s => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${s.color};margin-right:6px"></i>${esc(s.name)}</span>`).join('')}</div>`;
  }
  function monthlyCard(sel, team) {
    const tr = sel.trend || [];
    const lab = tr.map(x => MONTHS_SHORT[+x.month.slice(5) - 1] + (x.month.slice(5) === '01' ? ' ' + x.month.slice(2, 4) : ''));
    return `<div class="card" style="margin-bottom:20px"><div class="card-head bordered"><h3>${ic('chart')} Aylar üzrə işə qəbul dinamikası</h3><span class="muted small">Son 12 ay · ${esc(sel.name)}</span></div>
      <div style="padding:14px 18px 6px">${barChart(lab, [{ name: 'Müsahibə', values: tr.map(x => x.interviews || 0), color: '#9fd3da' }, { name: 'İşə qəbul', values: tr.map(x => x.hires || 0), color: '#0e7c86' }], 'm')}</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ay</th>${tr.map(x => `<th class="right">${esc(MONTHS_SHORT[+x.month.slice(5) - 1])}</th>`).join('')}<th class="right">Cəmi</th></tr></thead><tbody>
        ${[['Müraciət', 'applicants'], ['Müsahibə', 'interviews'], ['İşə qəbul', 'hires'], ['Bağlanan vakansiya', 'closed']].map(([l, k]) => `<tr><td><b>${l}</b></td>${tr.map(x => `<td class="right num">${x[k] || 0}</td>`).join('')}<td class="right num"><b>${tr.reduce((a, x) => a + (+x[k] || 0), 0)}</b></td></tr>`).join('')}
        ${team && team !== sel ? `<tr class="team"><td>Komanda — işə qəbul</td>${team.trend.map(x => `<td class="right num">${x.hires || 0}</td>`).join('')}<td class="right num">${team.trend.reduce((a, x) => a + (+x.hires || 0), 0)}</td></tr>` : ''}
      </tbody></table></div></div>`;
  }
  function scoreBar(sc) { return sc == null ? '<span class="score s-na">—</span>' : `<div style="display:flex;align-items:center;gap:8px;min-width:150px"><span class="score ${scoreCls(sc)}">${Math.round(sc)}</span><div class="bar" style="flex:1"><i style="width:${sc}%"></i></div></div>`; }
  function viewPerformance() {
    const f = S.f.perf, s = S.data.settings;
    const [from, to] = perfRange();
    const head = topbar('Performans', `${fmtD(from)} – ${fmtD(to)} · ${isAdmin() ? 'bütün recruiterlər' : 'sizin nəticələriniz və komanda üzrə ümumi göstəricilər'}`) + `
      <div class="page-head"><div class="actions">
        <select data-filter="perf.preset">${opts([{ value: 'month', label: 'Bu ay' }, { value: 'prev', label: 'Keçən ay' }, { value: 'q', label: 'Son 3 ay' }, { value: 'year', label: 'Bu il' }, { value: 'custom', label: 'Xüsusi dövr' }], f.preset)}</select>
        ${f.preset === 'custom' ? `<input type="date" value="${esc(from)}" data-filter="perf.from"><input type="date" value="${esc(to)}" data-filter="perf.to">` : ''}
        <select data-filter="perf.company">${opts(s.companies, f.company, 'Bütün şirkətlər')}</select></div>
        <button class="btn" data-act="exportPerf" ${S.perf ? '' : 'disabled'}>Excel-ə ixrac</button></div>`;
    if (!S.perf) return head + '<div class="card empty">Hesablanır…</div>';
    const Pf = S.perf, team = Pf.team;
    const rows = Pf.rows;
    let sel = rows.find(r => r.recruiterId === f.sel) || (isAdmin() ? null : rows[0]);
    if (isAdmin() && !sel) sel = rows[0];
    const keys = Object.keys(METRICS);
    let table = '';
    if (isAdmin()) {
      const tk = ['P1', 'P2', 'P3', 'P6', 'P7'];
      table = `<div class="card" style="margin-bottom:20px"><div class="card-head bordered"><h3>${ic('perf')} Recruiterlər üzrə nəticələr</h3><span class="muted small">Ətraflı baxmaq üçün sətrə basın</span></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Recruiter</th><th>Ümumi bal</th>${tk.map(k => `<th class="right">${esc(METRICS[k].short)}</th>`).join('')}<th class="right">Müsahibə</th><th class="right">İşə qəbul</th><th class="right">Aktiv vakansiya</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="click" data-act="perfSel" data-id="${r.recruiterId}" ${sel && r.recruiterId === sel.recruiterId ? 'style="background:#f2fafb"' : ''}><td><div style="display:flex;align-items:center;gap:10px">${avatar(r.name, r.recruiterId, 'sm')}<b>${esc(r.name)}</b></div></td>
          <td>${r.total == null ? '<span class="muted small">Məlumat azdır</span>' : scoreBar(r.total)}</td>
          ${tk.map(k => `<td class="right num">${fmtVal(r.metrics[k], k)}</td>`).join('')}
          <td class="right num">${r.info.interviews}</td><td class="right num">${r.info.hires}</td><td class="right num">${r.info.activeMain}${r.info.activeAssist ? ` <span class="muted">+${r.info.activeAssist}</span>` : ''}</td></tr>`).join('')}
        ${team ? `<tr class="team"><td><div style="display:flex;align-items:center;gap:10px"><span class="avatar sm" style="background:#44596a">∑</span>${esc(team.name)}</div></td><td>${team.total == null ? '<span class="muted small">Məlumat azdır</span>' : scoreBar(team.total)}</td>${tk.map(k => `<td class="right num">${fmtVal(team.metrics[k], k)}</td>`).join('')}<td class="right num">${team.info.interviews}</td><td class="right num">${team.info.hires}</td><td class="right num">${team.info.activeVacancies}</td></tr>` : ''}
      </tbody></table></div><div class="card-pad small muted" style="padding-top:12px">Aktiv vakansiya: əsas recruiter olduğu <span class="muted">+ köməkçi olduğu</span>.</div></div>`;
    }
    if (!sel) return head + table + '<div class="card empty">Bu dövr üçün məlumat yoxdur.</div>';
    const info = sel.info;
    const maxF = Math.max(1, ...info.funnel.map(x => x.count));
    const you = !isAdmin() || sel.recruiterId === S.data.user.id;
    const detail = `
      <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);margin-bottom:20px">
        <div class="card card-pad ring-card">${ring(sel.total)}
          <div><div class="muted small" style="text-transform:uppercase;letter-spacing:.04em;font-weight:650">${you ? 'Sizin ümumi balınız' : 'Ümumi bal'}</div><h2 style="font-size:22px;margin:4px 0 10px">${esc(sel.name)}</h2>
            ${team ? `<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><span class="muted">Komanda üzrə:</span><span class="score ${scoreCls(team.total)}">${team.total == null ? '—' : Math.round(team.total)}</span></div>` : ''}
            <div class="small muted">${sel.total == null ? `Bal hesablanması üçün dövrdə ən azı ${esc(s.minInterviews)} müsahibə və ya 1 bağlanmış vakansiya olmalıdır.` : 'Bal aşağıdakı göstəricilərin hədəflə müqayisəsindən hesablanır.'}</div>
            <div class="small" style="margin-top:10px">Aktiv vakansiyalar: <b>${info.activeMain}</b> əsas, <b>${info.activeAssist}</b> köməkçi</div></div></div>
        <div class="card"><div class="card-head"><h3>${ic('chart')} Ümumi bal — son 12 ay</h3><span class="muted small">— ${you ? 'siz' : 'recruiter'}${team ? ' · ··· komanda' : ''}</span></div>
          <div style="padding:0 18px 12px">${lineChart(sel.trend.map(x => MONTHS_SHORT[+x.month.slice(5) - 1]), [{ name: sel.name, values: sel.trend.map(x => x.total), color: '#0e7c86' }].concat(team && sel !== team ? [{ name: 'Komanda', values: team.trend.map(x => x.total), color: '#8577ee', dash: true, area: false, width: 2 }] : []), { percent: true, id: 'p' })}</div></div>
      </div>
      ${monthlyCard(sel, team)}
      <div class="card" style="margin-bottom:20px"><div class="card-head bordered"><h3>${ic('target', 'style="width:22px;height:22px"')} Göstəricilər</h3><span class="muted small">Bal: hədəfə çatdıqda 100</span></div>
        <div class="tbl-wrap"><table class="metric-list"><thead><tr><th>Göstərici</th><th class="right">${you ? 'Sizin nəticə' : 'Nəticə'}</th>${team ? '<th class="right">Komanda</th>' : ''}<th>Hədəf</th><th>Bal</th><th class="right">Çəki</th></tr></thead><tbody>
        ${keys.map(k => { const mt = sel.metrics[k], tm = team && team.metrics[k]; return `<tr><td><div class="mname">${esc(METRICS[k].name)}</div><div class="mdesc">${esc(METRICS[k].desc)}${mt.n ? ` · ${mt.n} hal` : ''}</div></td>
          <td class="right num" style="font-weight:700;font-size:15px">${fmtVal(mt, k)}</td>${team ? `<td class="right num muted">${fmtVal(tm, k)}</td>` : ''}<td class="small">${esc(targetTxt(k, Pf, s))}</td><td>${scoreBar(mt.n ? mt.score : null)}</td><td class="right muted">${mt.weight}%</td></tr>`; }).join('')}
        </tbody></table></div></div>
      <div class="grid grid-3" style="margin-bottom:20px">
        <div class="card card-pad"><h3 style="margin-bottom:12px">İş həcmi</h3><dl class="kv" style="grid-template-columns:1fr auto">
          <dt>Dövrdə açılan vakansiya</dt><dd class="num">${info.newVacancies}</dd><dt>Ümumi müraciət (CV)</dt><dd class="num">${info.applicantsTotal == null ? '—' : info.applicantsTotal}</dd><dt>Dövrdə bağlanan</dt><dd class="num">${info.closedVacancies}</dd>
          <dt>Aparılan müsahibə</dt><dd class="num">${info.interviews}</dd><dt>— o cümlədən vakansiyasız</dt><dd class="num">${info.generalInterviews}</dd>
          <dt>Keçirilən / gəlməyən</dt><dd class="num">${info.attended} / ${info.noShows}</dd>
          <dt>Ümumi müsahibə vaxtı</dt><dd class="num">${Math.floor(info.totalMinutes / 60)} saat ${info.totalMinutes % 60} dəq</dd><dt>Orta müsahibə</dt><dd class="num">${info.avgMinutes == null ? '—' : info.avgMinutes + ' dəq'}</dd>
          <dt>İşə qəbul</dt><dd class="num">${info.hires}</dd><dt>Bir işə qəbula müsahibə</dt><dd class="num">${n1(info.interviewsPerHire)}</dd></dl></div>
        <div class="card card-pad"><h3 style="margin-bottom:6px">Namizəd axını</h3><div class="muted small" style="margin-bottom:12px">Dövrdə əlavə olunan namizədlərdən hansı mərhələyə çatanlar</div>
          ${info.funnel.map(x => `<div class="funnel-row"><span class="small">${esc(x.stage)}</span><div class="bar"><i style="width:${x.count / maxF * 100}%"></i></div><span class="num small right">${x.count}</span></div>`).join('')}</div>
        <div class="card"><div class="card-head bordered"><h3>Mənbələr</h3></div>${info.sources.length ? `<table class="tbl"><thead><tr><th>Mənbə</th><th class="right">Namizəd</th><th class="right">İşə qəbul</th></tr></thead><tbody>${info.sources.map(x => `<tr><td>${esc(x.source)}</td><td class="right num">${x.applications}</td><td class="right num">${x.hires}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Məlumat yoxdur.</div>'}</div></div>
      <div class="grid grid-2">
        <div class="card"><div class="card-head bordered"><h3>İmtina səbəbləri</h3></div>${info.rejectReasons.length ? `<table class="tbl"><tbody>${info.rejectReasons.map(x => `<tr><td>${esc(x.reason)}</td><td class="right num">${x.count}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Məlumat yoxdur.</div>'}</div>
        <div class="card card-pad"><h3 style="margin-bottom:10px">Bal necə hesablanır?</h3><div class="small" style="color:var(--ink-2)">
          <p style="margin-top:0">Hər göstərici hədəflə müqayisə olunur: hədəfə çatanda 100 bal, aşağı olanda nisbətən az bal. Sonra göstəricilər çəkilərinə görə toplanır.</p>
          <p><b>Komanda işi:</b> vakansiyanın nəticələri (vaxtında bağlanma, təkliflər, sınaq müddəti, rəhbər razılığı) əsas recruiterə tam, köməkçi recruiterə <b>${esc(Pf.assistantShare)}%</b> pay ilə yazılır. Müsahibə göstəriciləri (say, gəlməmə, vaxtında yazma) müsahibəni aparan şəxsə yazılır.</p>
          <p style="margin-bottom:0">Dövrdə məlumatı olmayan göstərici nəzərə alınmır və onun çəkisi digərlərinə bölünür.</p></div></div></div>`;
    return head + table + (isAdmin() ? `<h2 style="margin:4px 0 14px">${esc(sel.name)} — ətraflı</h2>` : '') + detail;
  }

  /* ======================= ADMİN ======================= */
  async function loadAudit() {
    try { S.audit = await call('auditLog', {}); if (routeParts()[0] === 'admin') $('#main').innerHTML = viewAdmin(); }
    catch (e) { toast(e.message, true); }
  }
  function viewAdmin() {
    const tab = S.f.admin.tab;
    const tabs = [['users', 'İstifadəçilər'], ['lists', 'Siyahılar'], ['params', 'Performans parametrləri'], ['audit', 'Dəyişiklik tarixçəsi']];
    const head = topbar('Admin', 'İstifadəçilər, siyahılar və performans parametrləri') + `<div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'active' : ''}" data-act="adminTab" data-tab="${k}">${l}</button>`).join('')}</div>`;
    const s = S.data.settings;
    if (tab === 'users') {
      return head + `<div class="card"><div class="card-head bordered"><h3>İstifadəçilər</h3><button class="btn btn-primary" data-act="newUser">+ Yeni istifadəçi</button></div>
        <table class="tbl"><thead><tr><th>Ad, soyad</th><th>İstifadəçi adı</th><th>Rol</th><th>Status</th><th></th></tr></thead><tbody>
        ${S.data.users.map(u => `<tr><td><div style="display:flex;align-items:center;gap:10px">${avatar(u.fullName, u.id, 'sm')}<b>${esc(u.fullName)}</b></div></td><td>${esc(u.username)}</td><td>${u.role === 'admin' ? 'Admin' : 'Recruiter'}</td>
          <td>${u.active ? (u.mustChange ? '<span class="badge b-warn">Parolu dəyişməlidir</span>' : '<span class="badge b-good">Aktiv</span>') : '<span class="badge">Deaktiv</span>'}</td>
          <td class="right nowrap"><button class="btn btn-sm" data-act="editUser" data-id="${u.id}">Redaktə</button> <button class="btn btn-sm" data-act="resetPw" data-id="${u.id}">Parol təyin et</button></td></tr>`).join('')}
        </tbody></table></div>`;
    }
    if (tab === 'lists') {
      const L = [['companies', 'Şirkətlər'], ['departments', 'Struktur bölmələr'], ['sources', 'Namizədin tapılma mənbələri'], ['interviewTypes', 'Müsahibə növləri'], ['formats', 'Müsahibə formatları'], ['taskTypes', 'Tapşırıq növləri'], ['interviewResults', 'Müsahibə nəticələri'], ['absenceReasons', 'İştirak etməmə səbəbləri'], ['rejectReasonsUs', 'İmtina səbəbləri (şirkət)'], ['rejectReasonsCandidate', 'İmtina səbəbləri (namizəd)'], ['criteria', 'Qiymətləndirmə meyarları']];
      return head + `<form class="card card-pad" id="listsForm"><p class="muted small" style="margin-top:0">Hər sətirdə bir dəyər yazın. Dəyişiklik köhnə qeydlərə təsir etmir.</p>
        <div class="grid grid-3">${L.map(([k, l]) => field(l, `<textarea name="${k}" rows="6">${esc((s[k] || []).join('\n'))}</textarea>`)).join('')}</div>
        <h3 style="margin:18px 0 8px">Qiymətləndirmə şkalası (1–5)</h3>
        <div class="grid grid-3">${[1, 2, 3, 4, 5].map(n => field(String(n), `<input name="scale${n}" value="${esc((s.scale || {})[n] || '')}">`)).join('')}</div>
        <div style="margin-top:16px"><button class="btn btn-primary" type="button" data-act="saveLists">Yadda saxla</button></div></form>`;
    }
    if (tab === 'params') {
      const w = s.weights, t = s.targets;
      return head + `<form class="card card-pad" id="paramsForm">
        <h3 style="margin-bottom:6px">Göstəricilərin çəkisi</h3><p class="muted small" style="margin-top:0">Cəmi 100 olmalıdır. Hazırda: <b id="wsum"></b></p>
        <div class="grid grid-4">${Object.keys(METRICS).map(k => field(METRICS[k].name, `<input type="number" min="0" max="100" name="w_${k}" value="${esc(w[k])}" class="wInp">`)).join('')}</div>
        <h3 style="margin:20px 0 6px">Hədəflər</h3>
        <div class="grid grid-4">
          ${field('Vaxtında bağlanma (%)', `<input type="number" name="t_P1" value="${esc(t.P1)}">`)}${field('Təklifi qəbul edənlər (%)', `<input type="number" name="t_P3" value="${esc(t.P3)}">`)}
          ${field('Sınaq müddətini keçənlər (%)', `<input type="number" name="t_P4" value="${esc(t.P4)}">`)}${field('Rəhbər razılığı (1–5)', `<input type="number" step="0.1" name="t_P5" value="${esc(t.P5)}">`)}
          ${field('Gəlməyənlər (maks. %)', `<input type="number" name="t_P6" value="${esc(t.P6)}">`)}${field('Vaxtında yazma (%)', `<input type="number" name="t_P7" value="${esc(t.P7)}">`)}
          ${field('Bağlama faizi (%)', `<input type="number" name="t_P8" value="${esc(t.P8)}">`)}</div>
        <h3 style="margin:20px 0 6px">Bağlanma müddətinin hədəfi (gün)</h3>
        <div class="grid grid-4">${DIFFICULTY.map(d => field(d, `<input type="number" name="d_${d}" value="${esc((s.targetDays || {})[d])}">`)).join('')}</div>
        <h3 style="margin:20px 0 6px">Digər</h3>
        <div class="grid grid-4">
          ${field('Köməkçi recruiterin payı (%)', `<input type="number" min="0" max="100" name="assistantShare" value="${esc(s.assistantShare)}">`)}
          ${field('Sınaq müddəti (ay)', `<input type="number" name="probationMonths" value="${esc(s.probationMonths)}">`)}
          ${field('Nəticəni yazma limiti (gün)', `<input type="number" name="timelyEntryDays" value="${esc(s.timelyEntryDays)}">`)}
          ${field('Bal üçün minimum müsahibə', `<input type="number" name="minInterviews" value="${esc(s.minInterviews)}">`)}
          ${field('Standart minimum qiymət (1–5)', `<input type="number" step="0.1" name="defaultMinScore" value="${esc(s.defaultMinScore)}">`)}</div>
        <div style="margin-top:18px"><button class="btn btn-primary" type="button" data-act="saveParams">Yadda saxla</button></div></form>`;
    }
    const log = S.audit;
    return head + `<div class="card">${!log ? '<div class="empty">Yüklənir…</div>' : `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Vaxt</th><th>İstifadəçi</th><th>Əməliyyat</th><th>Obyekt</th><th>Detallar</th></tr></thead><tbody>
      ${log.map(l => `<tr><td class="nowrap small">${fmtDT(l.ts)}</td><td class="small">${esc(l.userName)}</td><td>${esc(l.action)}</td><td class="small muted">${esc(l.entityId)}</td><td class="small">${esc(l.details)}</td></tr>`).join('')}</tbody></table></div>`}</div>`;
  }
  function wireWeights() {
    const upd = () => { const sum = $$('.wInp').reduce((a, i) => a + (+i.value || 0), 0); const el = $('#wsum'); if (el) { el.textContent = sum; el.style.color = sum === 100 ? 'var(--good)' : 'var(--bad)'; } };
    $$('.wInp').forEach(i => i.addEventListener('input', upd)); upd();
  }
  function userForm(u) {
    u = u || {};
    modal({
      title: u.id ? 'İstifadəçini redaktə et' : 'Yeni istifadəçi',
      body: `<div class="form-grid">
        ${field('Ad, soyad, ata adı', `<input name="fullName" value="${esc(u.fullName)}">`, { req: 1, full: 1 })}
        ${field('İstifadəçi adı (latın hərfləri)', `<input name="username" value="${esc(u.username)}" placeholder="məs. sebnem" autocapitalize="none">`, { req: 1 })}
        ${field('Rol', `<select name="role">${opts([{ value: 'recruiter', label: 'Recruiter' }, { value: 'admin', label: 'Admin' }], u.role || 'recruiter')}</select>`)}
        ${u.id ? field('Status', `<select name="activeSel">${opts([{ value: '1', label: 'Aktiv' }, { value: '0', label: 'Deaktiv' }], u.active === false ? '0' : '1')}</select>`)
          : field('Parol (boş saxlasanız, müvəqqəti parol yaradılır)', '<input name="password" autocomplete="new-password" placeholder="ən azı 8 simvol, hərf və rəqəm">', { full: 1 })}
      </div>`,
      onSubmit: async (d) => {
        d.id = u.id; d.active = d.activeSel !== '0';
        const res = await act('saveUser', d, u.id ? 'İstifadəçi yeniləndi.' : '');
        if (res.tempPassword) setTimeout(() => showTempPw(res.username, res.tempPassword, !!d.password), 0);
      }
    });
  }
  function showTempPw(username, pw, permanent) {
    const text = `Platforma: ${location.href.split('#')[0]}\nİstifadəçi adı: ${username}\nParol: ${pw}`;
    modal({
      title: 'Giriş məlumatları', size: 'sm', foot: `<button type="button" class="btn btn-primary" data-close>Hazırdır</button>`,
      body: `<p style="margin-top:0">Bu məlumatları istifadəçiyə ötürün.${permanent ? '' : ' Bu müvəqqəti paroldur — ilk girişdə dəyişdirilməsi istəniləcək.'} Parol yalnız indi göstərilir.</p>
        <dl class="kv" style="font-size:15px"><dt>İstifadəçi adı</dt><dd><code>${esc(username)}</code></dd><dt>Parol</dt><dd><code style="font-size:17px">${esc(pw)}</code></dd></dl>
        <button type="button" class="btn" style="margin-top:14px" data-act="copy" data-text="${esc(text)}">Hamısını kopyala</button>`
    });
  }

  /* ======================= İXRAC ======================= */
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(true);
    return new Promise((resolve) => {
      const sc = document.createElement('script');
      sc.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js';
      const t = setTimeout(() => resolve(false), 6000);
      sc.onload = () => { clearTimeout(t); resolve(!!window.XLSX); };
      sc.onerror = () => { clearTimeout(t); resolve(false); };
      document.head.appendChild(sc);
    });
  }
  async function exportRows(name, headers, rows) {
    const file = `${name}_${isoToDmy(today())}`;
    rows = rows.map(r => r.map(c => (typeof c === 'string' && isDate(c)) ? isoToDmy(c) : c));
    await loadXlsx();
    if (window.XLSX) {
      const ws = window.XLSX.utils.aoa_to_sheet([headers].concat(rows));
      ws['!cols'] = headers.map((h, i) => ({ wch: Math.min(50, Math.max(String(h).length, ...rows.map(r => String(r[i] == null ? '' : r[i]).length)) + 2) }));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 30));
      window.XLSX.writeFile(wb, file + '.xlsx');
      return;
    }
    const csv = '﻿' + [headers].concat(rows).map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = file + '.csv'; a.click();
  }
  const EXPORTS = {
    exportVacancies() {
      exportRows('Vakansiyalar', ['ID', 'Vakansiya', 'Şirkət', 'Bölmə', 'Rəhbər', 'Əsas recruiter', 'Köməkçilər', 'Ümumi müraciət', 'Keçmiş', 'Say', 'Ə/H min', 'Ə/H max', 'Çətinlik', 'Prioritet', 'Açılıb', 'Son tarix', 'Status', 'Bağlanıb', 'Dayandırılmış gün', 'Namizəd sayı', 'İşə qəbul'],
        filteredVacancies().map(v => [v.id, v.title, v.company, v.department, v.hiringManager, userName(v.recruiterId), assistantsOf(v).map(userName).join(', '), applicantsOf(v), isHist(v) ? 'Bəli' : '', +v.headcount, v.salaryMin, v.salaryMax, v.difficulty, v.priority, v.openedAt, v.deadline, v.status, v.closedAt, +v.pausedDays || 0, appsOfVac(v.id).length, appsOfVac(v.id).filter(a => a.stage === 'İşə qəbul').length]));
    },
    exportCandidates() {
      exportRows('Namizədlər', ['ID', 'Ad, soyad', 'Telefon', 'Email', 'CV', 'Mənbə', 'Mənbə qeydi', 'Ə/H gözləntisi', 'Vakansiyalar', 'Əlavə olunub'],
        S.data.candidates.map(c => [c.id, c.fullName, c.phone, c.email, c.cvUrl, c.source, c.sourceNote, c.salaryExpectation, appsOfCand(c.id).map(a => `${vacTitle(a.vacancyId)} (${a.stage})`).join('; '), toDay(c.createdAt)]));
    },
    exportInterviews() {
      exportRows('Müsahibələr', ['ID', 'Tarix', 'Başlama', 'Bitmə', 'Namizəd', 'Mənbə', 'Ə/H gözləntisi', 'Vakansiya', 'Şirkət', 'Aparan', 'Növ', 'Format', 'İR iştirakçılar', 'Rəhbərlər', 'Tapşırıq', 'Tapşırıq nəticəsi', 'İştirak', 'Gəlməmə səbəbi', 'Nəticə', 'Orta qiymət', 'Rəy', 'Nəticə daxil edilib'],
        sortBy(S.data.interviews, m => m.date + m.startTime).map(m => { const v = S.ix.vac[m.vacancyId] || {}; const avg = intAvg(m.id); return [m.id, m.date, m.startTime, m.endTime, candName(m.candidateId), (S.ix.cand[m.candidateId] || {}).source || '', (S.ix.cand[m.candidateId] || {}).salaryExpectation || '', vacTitle(m.vacancyId), v.company || '', userName(m.recruiterId), m.type, m.format, m.participantsHR, m.participantsManagers, m.taskType, m.taskResult, m.attendance, m.absenceReason, m.result, avg == null ? '' : Math.round(avg * 100) / 100, m.comment, toDay(m.resultEnteredAt)]; }));
    },
    exportPerf() {
      if (!S.perf) return;
      const keys = Object.keys(METRICS);
      const rows = S.perf.rows.concat(S.perf.team ? [S.perf.team] : []);
      exportRows('Performans', ['Recruiter', 'Ümumi bal'].concat(keys.map(k => METRICS[k].name), keys.map(k => METRICS[k].short + ' — bal'), ['Müsahibə', 'Keçirilən', 'Gəlməyən', 'Vakansiyasız müsahibə', 'İşə qəbul', 'Aktiv vakansiya (əsas)', 'Aktiv vakansiya (köməkçi)', 'Bağlanan vakansiya']),
        rows.map(r => [r.name, r.total == null ? 'Məlumat azdır' : r.total].concat(keys.map(k => r.metrics[k].n ? r.metrics[k].value : ''), keys.map(k => r.metrics[k].n ? r.metrics[k].score : ''), [r.info.interviews, r.info.attended, r.info.noShows, r.info.generalInterviews, r.info.hires, r.info.activeMain, r.info.activeAssist, r.info.closedVacancies])));
    }
  };

  /* ======================= HADİSƏLƏR ======================= */
  const ACTIONS = Object.assign({
    dd: (el) => { S.ui.dd = S.ui.dd === el.dataset.dd ? null : el.dataset.dd; render(); },
    goHref: (el) => { S.ui.dd = null; $$('.modal-back').forEach(b => b.remove()); location.hash = el.dataset.href; render(); },
    pw: () => { S.ui.dd = null; render(); passwordModal(false); },
    logout: () => logout(false),
    tipGo: (el) => { S.ui.tip = +el.dataset.i; const b = $('#tipBox'); if (b) b.outerHTML = tipHtml(tipsList(), S.ui.tip); },
    tipOpen: (el) => { const x = tipsList()[+el.dataset.i]; if (!x) return; if (x.set) x.set(); location.hash = x.href; render(); },
    allActivity: () => modal({ title: 'Son fəaliyyətlər', size: 'lg', foot: '<button type="button" class="btn" data-close>Bağla</button>', body: `<div style="margin:-20px -22px">${activityList(activities(100))}</div>` }),
    newVacancy: () => vacancyForm(),
    editVacancy: (el) => vacancyForm(S.ix.vac[el.dataset.id]),
    vacStatus: (el) => changeVacancyStatus(el.dataset.id, el.dataset.status),
    satLink: (el) => satLinkFlow(el.dataset.id),
    addToVacancy: (el) => addToVacancyModal(el.dataset.id),
    cvUpload: (el) => cvUploadModal(el.dataset.id),
    delVacancy: async (el) => {
      const v = S.ix.vac[el.dataset.id];
      const apps = appsOfVac(v.id).length, ints = S.data.interviews.filter(m => m.vacancyId === v.id).length;
      if (!(await confirmBox('Vakansiyanı sil', `<b>${esc(v.title)}</b> tam silinəcək: ${apps} namizəd müraciəti, ${ints} müsahibə, qiymətləndirmələr və rəhbər sorğusu ilə birlikdə. Namizədlərin özləri bazada qalır.<br><br><b>Bu əməliyyat geri qaytarılmır.</b>`, 'Bəli, sil', true))) return;
      try { await act('deleteVacancy', { id: v.id }, 'Vakansiya silindi.'); location.hash = '#/vacancies'; } catch (e) { toast(e.message, true); }
    },
    delCandidate: async (el) => {
      const c = S.ix.cand[el.dataset.id];
      if (!(await confirmBox('Namizədi sil', `<b>${esc(c.fullName)}</b> bütün vakansiyalardakı müraciətləri, müsahibələri və qiymətləndirmələri ilə birlikdə silinəcək.<br><br><b>Bu əməliyyat geri qaytarılmır.</b>`, 'Bəli, sil', true))) return;
      try { await act('deleteCandidates', { ids: [c.id] }, 'Namizəd silindi.'); $$('.modal-back').forEach(b => b.remove()); } catch (e) { toast(e.message, true); }
    },
    candSel: (el) => { const id = el.dataset.id; if (S.candSel.has(id)) S.candSel.delete(id); else S.candSel.add(id); render(); },
    candSelAll: (el) => { const q = S.f.cand.q.toLowerCase(); $$('td[data-act=candSel]').forEach(td => { if (el.dataset.on === '1') S.candSel.add(td.dataset.id); else S.candSel.delete(td.dataset.id); }); render(); },
    candSelClear: () => { S.candSel = new Set(); render(); },
    delSelCandidates: async () => {
      const n = S.candSel.size;
      if (!(await confirmBox('Namizədləri sil', `Seçilən <b>${n}</b> namizəd bütün müraciətləri, müsahibələri və qiymətləndirmələri ilə birlikdə silinəcək.<br><br><b>Bu əməliyyat geri qaytarılmır.</b>`, `Bəli, ${n} namizədi sil`, true))) return;
      try { const ids = Array.from(S.candSel); for (let i = 0; i < ids.length; i += 200) await act('deleteCandidates', { ids: ids.slice(i, i + 200) }); S.candSel = new Set(); render(); toast(`${n} namizəd silindi.`); } catch (e) { toast(e.message, true); }
    },
    vdStage: (el) => { S.f.vd.stage = el.dataset.stage; render(); },
    selApp: (el) => { const id = el.dataset.id; if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id); render(); },
    selAll: (el) => { const v = selVacancy(); const list = appsOfVac(v.id).filter(a => !S.f.vd.stage || a.stage === S.f.vd.stage); list.forEach(a => { if (el.dataset.on === '1') S.sel.add(a.id); else S.sel.delete(a.id); }); render(); },
    selClear: () => { S.sel = new Set(); render(); },
    bulkNext: async () => {
      const v = selVacancy();
      const flow = flowFor(v);
      const sel = Array.from(S.sel).map(id => S.ix.app[id]).filter(Boolean);
      const nextOf = (a) => { const i = flow.indexOf(a.stage); return CLOSED.includes(a.stage) || i < 0 || i >= flow.length - 1 ? null : flow[i + 1]; };
      const needOffer = sel.filter(a => nextOf(a) === 'Təklif'), needHire = sel.filter(a => nextOf(a) === 'İşə qəbul');
      if (!needOffer.length && !needHire.length) {
        const r = await askMove('Növbəti mərhələ', `Seçilən <b>${S.sel.size}</b> namizədin hər biri öz növbəti mərhələsinə keçiriləcək (məs. Müraciət → İlkin söhbət).`, 'Bəli, keçir', v);
        if (r) await runBulk({ mode: 'next', date: r.date }, 'növbəti mərhələyə keçdi');
        return;
      }
      const t = today(), defSal = v.salaryMax || v.salaryMin || '';
      const row = (a, kind) => { const c = S.ix.cand[a.candidateId] || {}; return kind === 'offer'
        ? `<tr data-id="${a.id}" data-kind="offer"><td><b>${esc(c.fullName)}</b><div class="muted small">Final → Təklif</div></td><td><input type="date" data-k="offerDate" value="${t}" max="${t}"></td><td><input type="number" min="0" step="10" data-k="offerSalary" value="${esc(c.salaryExpectation || defSal)}" placeholder="AZN"></td></tr>`
        : `<tr data-id="${a.id}" data-kind="hire"><td><b>${esc(c.fullName)}</b><div class="muted small">Təklif → İşə qəbul</div></td><td><input type="date" data-k="offerResponseDate" value="${esc(a.offerResponseDate || t)}" max="${t}" title="Təklifi qəbul etdiyi tarix"></td><td><input type="date" data-k="hireDate" value="${t}" title="İşə başlama tarixi"></td></tr>`; };
      const others = sel.length - needOffer.length - needHire.length;
      modal({
        title: `Növbəti mərhələ — ${sel.length} namizəd`, size: 'lg',
        body: `<p style="margin-top:0">${others ? `<b>${others}</b> namizəd sadəcə növbəti mərhələyə keçəcək. ` : ''}Aşağıdakılar üçün "Təklif" və "İşə qəbul" məlumatlarını doldurun — hər namizəd ayrıca sətirdədir.</p>
          ${needOffer.length ? `<h3 style="margin:10px 0 8px">Təklif (${needOffer.length})</h3><table class="tbl" style="border:1px solid var(--line);border-radius:12px"><thead><tr><th>Namizəd</th><th>Təklif tarixi</th><th>Təklif olunan ə/h (AZN)</th></tr></thead><tbody>${needOffer.map(a => row(a, 'offer')).join('')}</tbody></table>` : ''}
          ${needHire.length ? `<h3 style="margin:16px 0 8px">İşə qəbul (${needHire.length})</h3><table class="tbl" style="border:1px solid var(--line);border-radius:12px"><thead><tr><th>Namizəd</th><th>Təklifi qəbul tarixi</th><th>İşə başlama tarixi</th></tr></thead><tbody>${needHire.map(a => row(a, 'hire')).join('')}</tbody></table>` : ''}
          ${isHist(v) ? `<div style="margin-top:14px;max-width:260px">${field('Digər namizədlər üçün keçid tarixi', `<input type="date" name="date" value="${t}" max="${t}">`)}</div>` : ''}`,
        submitText: 'Keçir',
        onSubmit: async (d, form) => {
          const fieldsById = {};
          $$('tr[data-id]', form).forEach(tr => {
            const f = {}; $$('[data-k]', tr).forEach(i => { f[i.dataset.k] = i.value; });
            if (tr.dataset.kind === 'offer') { if (!isDate(f.offerDate) || !(+f.offerSalary > 0)) throw new Error('Hər namizəd üçün təklif tarixini və maaşı daxil edin.'); f._date = f.offerDate; }
            else { if (!isDate(f.hireDate) || !isDate(f.offerResponseDate)) throw new Error('Hər namizəd üçün tarixləri daxil edin.'); f.offerResponse = 'Qəbul etdi'; f._date = f.offerResponseDate; }
            fieldsById[tr.dataset.id] = f;
          });
          setTimeout(() => runBulk({ mode: 'next', date: d.date, fieldsById }, 'növbəti mərhələyə keçdi').catch(e => toast(e.message, true)), 0);
        }
      });
    },
    kNext: (el) => { const a = S.ix.app[el.dataset.id]; if (!a) return; const fl = flowFor(S.ix.vac[a.vacancyId]); const nx = fl[fl.indexOf(a.stage) + 1]; if (nx === 'Müsahibə') return interviewForm(null, { appId: a.id }); if (nx) changeStage(a.id, nx, () => render()); },
    kReject: (el) => changeStage(el.dataset.id, 'İmtina', () => render()),
    vacRec: (el) => { S.f.vac.rec = el.dataset.id; S.f.vac.role = ''; render(); },
    intReset: () => { Object.assign(S.f.int, { status: 'all', kind: '', q: '', vac: '', rec: '', res: '', from: '', to: '' }); render(); },
    stageReview: (el) => stageReviewModal(S.ix.vac[el.dataset.id]),
    bulkStage: () => {
      const v = selVacancy();
      const flow = flowFor(v).filter(x => x !== 'Təklif' && x !== 'İşə qəbul');
      modal({
        title: `Mərhələyə keçir — ${S.sel.size} namizəd`, size: 'sm',
        body: `<div class="grid" style="gap:12px">${field('Mərhələ', `<select name="stage">${opts(flow)}</select>`, { req: 1 })}${field('Tarix', `<input type="date" name="date" value="${today()}" max="${today()}">`, { req: 1 })}
          <label class="check"><input type="checkbox" name="back"> Geri qaytarmağa da icazə ver</label><div class="muted small">Keçmiş vakansiyada mərhələ atlamaq olar.</div></div>`,
        submitText: 'Keçir',
        onSubmit: async (d) => { setTimeout(() => runBulk({ mode: 'stage', stage: d.stage, date: d.date, back: d.back, reopen: true }, `"${d.stage}" mərhələsinə keçdi`).catch(e => toast(e.message, true)), 0); }
      });
    },
    bulkReject: () => {
      const v = selVacancy(), s = S.data.settings;
      modal({
        title: `İmtina — ${S.sel.size} namizəd`,
        body: `<div class="form-grid">
          <div class="full"><div style="font-size:12.5px;font-weight:650;color:var(--ink-2);margin-bottom:10px">İmtinanı kim etdi? <span class="req">*</span></div>
            <div class="radio-list"><label><input type="radio" name="rejectBy" value="Biz" checked> Şirkət (biz uyğun görmədik)</label><label><input type="radio" name="rejectBy" value="Namizəd"> Namizəd (özü imtina etdi)</label></div></div>
          ${field('Səbəb', `<select name="rejectReason">${opts(reasonsUs(), '', 'Seçin…')}</select>`, { full: 1, req: 1, attr: 'data-show="rejectBy=Biz"' })}
          ${field('Səbəb', `<select name="rejectReason">${opts(reasonsCand(), '', 'Seçin…')}</select>`, { full: 1, req: 1, attr: 'data-show="rejectBy=Namizəd"' })}
          ${isHist(v) ? field('Tarix', `<input type="date" name="date" value="${today()}" max="${today()}">`) : ''}</div>`,
        submitText: 'İmtina kimi qeyd et', danger: true,
        onSubmit: async (d) => {
          if (!d.rejectReason) throw new Error('İmtina səbəbini seçin.');
          setTimeout(() => runBulk({ mode: 'reject', rejectBy: d.rejectBy, rejectReason: d.rejectReason, date: d.date }, 'imtina kimi qeyd olundu').catch(e => toast(e.message, true)), 0);
        }
      });
    },
    newCandForVac: (el) => { el.closest('.modal-back').remove(); candidateForm(null, { vacancyId: el.dataset.id }); },
    boardFor: (el) => { S.f.board.vac = el.dataset.id; },
    newCandidate: () => candidateForm(),
    editCandidate: (el) => { el.closest('.modal-back').remove(); candidateForm(S.ix.cand[el.dataset.id]); },
    openCandidate: (el) => openCandidate(el.dataset.id),
    genInterview: (el) => interviewForm(null, { candidateId: el.dataset.id }),
    useCandidate: async (el) => {
      const back = el.closest('.modal-back');
      const vac = (back.querySelector('[name=vacancyId]') || {}).value;
      back.remove();
      if (vac) await act('addApplication', { vacancyId: vac, candidateId: el.dataset.id }, 'Mövcud namizəd vakansiyaya əlavə olundu.').catch(e => toast(e.message, true));
      else openCandidate(el.dataset.id);
    },
    addCandToVac: async (el) => {
      const vid = $('#addVacSel').value, back = el.closest('.modal-back');
      try { await act('addApplication', { vacancyId: vid, candidateId: el.dataset.id }, 'Namizəd vakansiyaya əlavə olundu.'); back.remove(); openCandidate(el.dataset.id); }
      catch (e) { toast(e.message, true); }
    },
    openApp: (el) => openApp(el.dataset.id),
    stageTo: (el) => { const id = el.dataset.id; changeStage(id, el.dataset.stage, () => reopenAppModal(id)); },
    stageBack: (el) => { const id = el.dataset.id; changeStage(id, $('#backSel').value, () => reopenAppModal(id)); },
    stageReopen: (el) => { const id = el.dataset.id; changeStage(id, $('#reopenSel').value, () => reopenAppModal(id)); },
    editOffer: (el) => { const id = el.dataset.id; offerModal(S.ix.app[id], () => reopenAppModal(id), true); },
    saveProbation: async (el) => {
      const d = formData($('#probBox'));
      try { await act('updateApplication', { id: el.dataset.id, fields: d }, 'Sınaq məlumatı yadda saxlanıldı.'); reopenAppModal(el.dataset.id); }
      catch (e) { toast(e.message, true); }
    },
    newInterview: () => interviewForm(),
    newInterviewFor: (el) => interviewForm(null, { appId: el.dataset.id }),
    openInterview: (el) => { S.ui.dd = null; const m = S.ix.int[el.dataset.id]; if (m) interviewForm(m); },
    deleteInterview: async (el) => {
      if (!(await confirmBox('Müsahibəni sil', 'Bu müsahibə silinəcək. Davam edilsin?', 'Sil', true))) return;
      try { await act('deleteInterview', { id: el.dataset.id }, 'Müsahibə silindi.'); $$('.modal-back').forEach(b => { if (b.dataset.int === el.dataset.id) b.remove(); }); }
      catch (e) { toast(e.message, true); }
    },
    myScorecard: (el) => scorecardForm(el.dataset.id),
    scLink: (el) => {
      const mid = el.dataset.id, m = S.ix.int[mid];
      const names = String(m.participantsManagers || '').split(/[;,]/).map(x => x.trim()).filter(Boolean);
      const done = new Set(scOfInt(mid).map(s => s.evaluatorName));
      modal({
        title: 'Rəhbər üçün qiymətləndirmə linki',
        body: `<p class="muted small" style="margin-top:0">Hər qiymətləndirən üçün ayrıca link yaradılır. Rəhbər linki açıb namizədi meyarlar üzrə qiymətləndirəcək — hesab və parol lazım deyil.</p>
          ${field('Qiymətləndirən şəxs', `<input name="evaluatorName" list="mgrList" value="${esc(names.find(n => !done.has(n)) || '')}"><datalist id="mgrList">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`, { req: 1 })}
          <div style="margin-top:12px">${field('Vəzifəsi', `<select name="evaluatorRole">${opts(['Struktur bölmə rəhbəri', 'İR əməkdaşı', 'Digər'], 'Struktur bölmə rəhbəri')}</select>`)}</div>`,
        submitText: 'Link yarat',
        onSubmit: async (d) => {
          const res = await act('createScorecardLink', { interviewId: mid, evaluatorName: d.evaluatorName, evaluatorRole: d.evaluatorRole });
          setTimeout(() => { reopenInterview(mid); showLink(res.token, d.evaluatorName, 'sc'); }, 0);
        }
      });
    },
    showLink: (el) => showLink(el.dataset.token, el.dataset.who, el.dataset.kind),
    cancelLink: async (el) => {
      if (!(await confirmBox('Linki ləğv et', 'Link etibarsız olacaq. Davam edilsin?', 'Ləğv et', true))) return;
      try { await act('cancelLink', { id: el.dataset.id, kind: el.dataset.kind }, 'Link ləğv edildi.'); if (el.dataset.mid) reopenInterview(el.dataset.mid); }
      catch (e) { toast(e.message, true); }
    },
    copy: async (el) => {
      try { await navigator.clipboard.writeText(el.dataset.text); toast('Kopyalandı.'); }
      catch (e) { const i = document.createElement('textarea'); i.value = el.dataset.text; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); toast('Kopyalandı.'); }
    },
    intMode: (el) => { S.f.int.mode = el.dataset.mode; render(); },
    weekNav: (el) => { const n = +el.dataset.n; S.f.int.week = n === 0 ? weekStart(today()) : addDays(S.f.int.week, n); render(); },
    perfSel: (el) => { S.f.perf.sel = el.dataset.id; const y = window.scrollY; $('#main').innerHTML = viewPerformance(); window.scrollTo(0, y); },
    adminTab: (el) => { S.f.admin.tab = el.dataset.tab; if (el.dataset.tab === 'audit') S.audit = null; render(); },
    newUser: () => userForm(),
    editUser: (el) => userForm(S.data.users.find(u => u.id === el.dataset.id)),
    resetPw: (el) => {
      const u = S.data.users.find(x => x.id === el.dataset.id);
      modal({
        title: 'Parol təyin et — ' + esc(u.fullName), size: 'sm',
        body: `${field('Yeni parol', '<input name="password" autocomplete="new-password" placeholder="boş saxlasanız, müvəqqəti parol yaradılır">')}<p class="muted small">Ən azı 8 simvol, həm hərf, həm rəqəm. İstifadəçinin bütün açıq sessiyaları bağlanacaq.</p>`,
        submitText: 'Təyin et',
        onSubmit: async (d) => { const res = await act('resetPassword', { id: u.id, password: d.password || undefined }); setTimeout(() => showTempPw(res.username, res.tempPassword, !!d.password), 0); }
      });
    },
    saveLists: async () => {
      const d = formData($('#listsForm')), payload = {};
      ['companies', 'departments', 'sources', 'interviewTypes', 'formats', 'taskTypes', 'interviewResults', 'absenceReasons', 'rejectReasonsUs', 'rejectReasonsCandidate', 'criteria'].forEach(k => { payload[k] = lines(d[k]); });
      if (payload.criteria.length < 1) return toast('Ən azı bir qiymətləndirmə meyarı olmalıdır.', true);
      payload.scale = {}; [1, 2, 3, 4, 5].forEach(n => { payload.scale[n] = d['scale' + n]; });
      try { await act('saveSettings', payload, 'Siyahılar yadda saxlanıldı.'); } catch (e) { toast(e.message, true); }
    },
    saveParams: async () => {
      const d = formData($('#paramsForm')), weights = {}, targets = {}, targetDays = {};
      Object.keys(METRICS).forEach(k => { weights[k] = +d['w_' + k] || 0; });
      const sum = Object.values(weights).reduce((a, b) => a + b, 0);
      if (sum !== 100) return toast(`Çəkilərin cəmi 100 olmalıdır (hazırda ${sum}).`, true);
      ['P1', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'].forEach(k => { targets[k] = +d['t_' + k]; });
      if (Object.values(targets).some(x => !(x > 0))) return toast('Hədəflər müsbət ədəd olmalıdır.', true);
      DIFFICULTY.forEach(x => { targetDays[x] = +d['d_' + x] || 30; });
      const share = Math.max(0, Math.min(100, +d.assistantShare || 0));
      try { await act('saveSettings', { weights, targets, targetDays, assistantShare: share, probationMonths: +d.probationMonths || 3, timelyEntryDays: +d.timelyEntryDays || 1, minInterviews: +d.minInterviews || 0, defaultMinScore: +d.defaultMinScore || 3 }, 'Parametrlər yadda saxlanıldı.'); }
      catch (e) { toast(e.message, true); }
    }
  }, EXPORTS);

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (S.ui.dd && !e.target.closest('.rel')) { S.ui.dd = null; if (S.data) render(); }
    if (!el || !ACTIONS[el.dataset.act]) return;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    if (el.dataset.act === 'boardFor') { ACTIONS.boardFor(el); return; }
    if (S.ui.dd && el.closest('.dropdown')) { S.ui.dd = null; render(); }
    e.stopPropagation();
    Promise.resolve(ACTIONS[el.dataset.act](el, e)).catch(err => toast(err.message, true));
  });
  let filterTimer;
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-filter]');
    if (!el) return;
    const [grp, key] = el.dataset.filter.split('.');
    S.f[grp][key] = el.value;
    if (grp === 'perf') S.perf = null;
    clearTimeout(filterTimer);
    const isText = el.type === 'search';
    filterTimer = setTimeout(() => {
      const pos = isText ? el.selectionStart : null;
      render();
      if (isText) { const n = $(`[data-filter="${el.dataset.filter}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) { /* */ } } }
    }, isText ? 200 : 0);
  });

  /* ======================= BAŞLANĞIC ======================= */
  async function boot() {
    if (!store.get('rp_token')) return renderLogin();
    const cached = loadCache();
    if (cached && cached.user) { applyBundle(cached, true); shell(); render(); }
    else $('#root').innerHTML = '<div style="min-height:100vh;display:grid;place-items:center" class="muted">Yüklənir…</div>';
    try {
      const fresh = await call('loadAll', {});
      applyBundle(fresh);
      if (!$('#main') || (cached && cached.user && cached.user.id !== fresh.user.id)) shell();
      render();
      if (S.data.user.mustChange && !$('.modal-back')) passwordModal(true);
    } catch (e) {
      if (e.auth) return logout(true);
      if (cached) toast('Təzə məlumat yüklənmədi: ' + e.message, true);
      else renderLogin(e.message);
    }
  }
  boot();
})();
