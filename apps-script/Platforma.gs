/**
 * İŞƏ QƏBUL PLATFORMASI — Google Apps Script API (v2)
 * ----------------------------------------------------
 * Bu fayl Google Sheet-ə bağlı Apps Script layihəsinə əlavə olunur.
 * Web interfeys (GitHub Pages) bu API-yə POST sorğuları göndərir.
 *
 * Yeniləmə: kodu yapışdırın → Save → Deploy → Manage deployments → ✏️ → New version.
 * Baza strukturu ilk sorğuda avtomatik yenilənir, heç nə işə salmaq lazım deyil.
 */

var APP = {
  SCHEMA_VERSION: 4,
  BUILD: '2026-12-16.2',          // kod versiyası — API ünvanını brauzerdə açanda görünür
  SESSION_HOURS: 12,            // "Məni xatırla" seçilməyəndə
  REMEMBER_DAYS: 30,            // "Məni xatırla" seçiləndə
  LOCK_AFTER: 5,
  LOCK_MINUTES: 15,
  HASH_ROUNDS: 300,
  LINK_DAYS: 30,
  PREFIX: 'DB_'
};

var SCHEMA = {
  Users: ['id', 'username', 'fullName', 'role', 'salt', 'hash', 'active', 'mustChange', 'failedCount', 'lockedUntil', 'createdAt', 'tokensValidAfter'],
  Sessions: ['tokenHash', 'userId', 'expiresAt', 'createdAt', 'remember'],
  Vacancies: ['id', 'company', 'department', 'hiringManager', 'recruiterId', 'title', 'headcount', 'salaryMin', 'salaryMax', 'difficulty', 'priority', 'minScore', 'openedAt', 'deadline', 'status', 'pausedSince', 'pausedDays', 'closedAt', 'note', 'createdAt', 'createdBy', 'updatedAt', 'assistants', 'hasTask', 'applicantsTotal', 'historical'],
  Candidates: ['id', 'fullName', 'phone', 'email', 'cvUrl', 'source', 'sourceNote', 'salaryExpectation', 'note', 'createdAt', 'createdBy'],
  Applications: ['id', 'vacancyId', 'candidateId', 'recruiterId', 'stage', 'stageChangedAt', 'stageHistory', 'rejectBy', 'rejectReason', 'offerDate', 'offerSalary', 'offerResponse', 'offerResponseDate', 'offerDeclineReason', 'hireDate', 'probationEnd', 'probationResult', 'probationNote', 'createdAt', 'updatedAt', 'taskResult', 'stageNote'],
  Interviews: ['id', 'applicationId', 'vacancyId', 'candidateId', 'recruiterId', 'type', 'format', 'date', 'startTime', 'endTime', 'participantsHR', 'participantsManagers', 'taskType', 'taskResult', 'attendance', 'absenceReason', 'comment', 'result', 'createdAt', 'resultEnteredAt', 'createdBy'],
  Scorecards: ['id', 'interviewId', 'evaluatorName', 'evaluatorRole', 'userId', 'token', 'status', 'scores', 'average', 'recommendation', 'comment', 'submittedAt', 'createdAt'],
  Satisfaction: ['id', 'vacancyId', 'recruiterId', 'managerName', 'token', 'status', 'score', 'comment', 'submittedAt', 'createdAt'],
  Settings: ['key', 'value'],
  Audit: ['ts', 'userId', 'userName', 'action', 'entity', 'entityId', 'details']
};

var ID_PREFIX = { Vacancies: 'V', Candidates: 'N', Applications: 'A', Interviews: 'M', Scorecards: 'Q', Satisfaction: 'R', Users: 'U' };

var STAGES = ['Müraciət', 'İlkin söhbət', 'Tapşırıq', 'Müsahibə', 'Final', 'Təklif', 'İşə qəbul', 'İmtina'];
var CLOSED_STAGES = ['İşə qəbul', 'İmtina'];
var VACANCY_STATUSES = ['Açıq', 'Dayandırılıb', 'Bağlandı', 'Ləğv edildi'];
var SUBMITTED = 'Təhvil verildi';
var PENDING = 'Gözlənilir';
var RECOMMENDATIONS = ['Tövsiyə edirəm', 'Tərəddüd edirəm', 'Tövsiyə etmirəm'];

function defaultSettings_() {
  return {
    companies: ['NARDARAN INVEST MMC', 'SeaBreeze Construction MMC', 'BREEZE HOTEL MMC', 'CROCUS FITNESS MMC', 'SEA BREEZE DESIGN MMC', 'SEA BREEZE GLAMP MMC', 'SEA BREEZE NİNE SENSES MMC', 'SEA BREEZE OKİDS MMC', 'SEAYA MMC', 'T-Service MMC', 'AZCERT MMC', 'CROCUS TRADING MMC', 'DREAM GROUP İNT MMC', 'HALFMOON PROJECT MMC', 'NARDARAN BEACH RESORT MMC', 'SEA BREEZE DELİVERY MMC', 'SEA BREEZE HEALTH VALLEY MMC', 'Sea Breeze Marinas MMC', 'VINE STORE AND BAR MMC', 'SEA BREEZE UZBEKISTAN', 'NİKKİ BEACH', 'AGALAROV DEVELOPMENT'],
    departments: ['İT', 'Maliyyə', 'İnsan resursları', 'Satış', 'Marketinq', 'Əməliyyatlar', 'Hüquq', 'Satınalma', 'Müştəri xidmətləri', 'Digər'],
    interviewTypes: ['İR əməkdaşları ilə', 'Panel müsahibə (qarışıq)', 'Birbaşa struktur bölmə rəhbəri ilə'],
    formats: ['Oflayn', 'Onlayn'],
    taskTypes: ['Yoxdur', 'Texniki tapşırıq', 'Keys tipli tapşırıq', 'Test'],
    sources: ['Şəxsi müraciət', 'Tövsiyə', 'LinkedIn', 'Jobsearch', 'Daxili müraciət', 'HeadHunt', 'Digər'],
    interviewResults: ['Bəyənildi', 'Qənaətbəxş', 'Bəyənilmədi'],
    absenceReasons: ['Xəbərdarlıq etmədən gəlmədi', 'Başqa iş tapdı', 'Vaxt uyğun gəlmədi', 'Fikrini dəyişdi', 'Digər'],
    rejectReasonsUs: ['Peşəkar bilik kifayət deyil', 'Təcrübə kifayət deyil', 'Ə/H gözləntisi yüksəkdir', 'Ünsiyyət / motivasiya zəifdir', 'Müsahibədən keçmədi', 'Daha uyğun namizəd seçildi', 'Müsahibəyə gəlmədi', 'Digər'],
    rejectReasonsCandidate: ['Ə/H uyğun gəlmədi', 'Başqa təklifi qəbul etdi', 'İş qrafiki / şərait uyğun gəlmədi', 'Məkan uzaqdır', 'Əlaqə saxlamadı', 'Digər'],
    criteria: ['Peşəkar bilik', 'Təcrübə', 'Ünsiyyət bacarığı', 'Motivasiya', 'Komanda və mədəniyyət uyğunluğu'],
    scale: { '1': 'Tələbə cavab vermir', '2': 'Qismən cavab verir', '3': 'Tələbə cavab verir', '4': 'Tələbdən yüksəkdir', '5': 'Mükəmməldir' },
    defaultMinScore: 3,
    targetDays: { 'Asan': 20, 'Orta': 30, 'Çətin': 45 },
    probationMonths: 3,
    timelyEntryDays: 1,
    minInterviews: 3,
    assistantShare: 30,
    weights: { P1: 20, P2: 15, P3: 15, P4: 15, P5: 10, P6: 10, P7: 10, P8: 5 },
    targets: { P1: 90, P3: 75, P4: 90, P5: 4.5, P6: 10, P7: 95, P8: 90 }
  };
}

/* ======================= HTTP GİRİŞ NÖQTƏLƏRİ ======================= */

function doGet() {
  return json_({ ok: true, data: { service: 'recruitment-process', build: APP.BUILD, version: APP.SCHEMA_VERSION, time: nowIso_() } });
}

function doPost(e) {
  var res;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    ensureSchema_();
    res = { ok: true, data: route_(req) };
  } catch (err) {
    res = { ok: false, error: (err && err.message) ? err.message : String(err) };
  }
  return json_(res);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

var PUBLIC_ACTIONS = {
  ping: function () { return { time: nowIso_() }; },
  loginOptions: loginOptions_,
  login: login_,
  forgetDevice: forgetDevice_,
  publicForm: publicForm_,
  publicSubmit: publicSubmit_
};

var READ_ACTIONS = {
  loadAll: function (ctx) { return bundle_(ctx); },
  performance: performanceAction_,
  me: function (ctx) { return publicUser_(ctx.user); },
  auditLog: auditLog_
};

var WRITE_ACTIONS = {
  logout: logout_,
  changePassword: changePassword_,
  saveVacancy: saveVacancy_,
  setVacancyStatus: setVacancyStatus_,
  saveCandidate: saveCandidate_,
  addApplication: addApplication_,
  updateApplication: updateApplication_,
  bulkUpdateApplications: bulkUpdateApplications_,
  stageReview: stageReview_,
  bulkImportCandidates: bulkImportCandidates_,
  saveInterview: saveInterview_,
  deleteInterview: deleteInterview_,
  saveMyScorecard: saveMyScorecard_,
  createScorecardLink: createScorecardLink_,
  createSatisfactionLink: createSatisfactionLink_,
  cancelLink: cancelLink_,
  saveUser: saveUser_,
  resetPassword: resetPassword_,
  saveSettings: saveSettings_,
  deleteVacancy: deleteVacancy_,
  deleteCandidates: deleteCandidates_
};

function route_(req) {
  AUTO_REJ_ = 0;
  var action = String(req.action || '');
  var data = req.data || {};
  if (PUBLIC_ACTIONS[action]) {
    return withLockIf_(action === 'login' || action === 'publicSubmit' || action === 'forgetDevice', function () {
      return PUBLIC_ACTIONS[action](data);
    });
  }
  var ctx = auth_(req.token);
  ctx.token = req.token;
  if (READ_ACTIONS[action]) return READ_ACTIONS[action](ctx, data);
  if (WRITE_ACTIONS[action]) {
    if (ctx.user.mustChange === 'true' && action !== 'changePassword' && action !== 'logout') {
      throw new Error('Əvvəlcə parolunuzu dəyişməlisiniz.');
    }
    return withLockIf_(true, function () {
      resetCache_();
      ctx.user = T_('Users').get(ctx.user.id);
      var out = WRITE_ACTIONS[action](ctx, data);
      return out === undefined ? { bundle: bundle_(ctx) } : out;
    });
  }
  throw new Error('Naməlum əməliyyat: ' + action);
}

function withLockIf_(needLock, fn) {
  if (!needLock) return fn();
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ======================= CƏDVƏL QATI ======================= */

var _tables = {};
function resetCache_() { _tables = {}; }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(name, create) {
  var sh = ss_().getSheetByName(APP.PREFIX + name);
  if (!sh && create) sh = ss_().insertSheet(APP.PREFIX + name);
  if (!sh) throw new Error('Baza vərəqi tapılmadı: ' + APP.PREFIX + name + '. Əvvəlcə "platformaQur" funksiyasını işə salın.');
  var need = SCHEMA[name].length;
  if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
  return sh;
}

/**
 * Hücrəni mətnə çevirir. Google Sheet bəzi dəyərləri özü çevirir (3.6 → tarix, 11:39 → vaxt, true → TRUE),
 * ona görə tarix/vaxt tipli hücrələrdə ekranda göstərilən mətn götürülür.
 */
function normCell_(v, disp) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Object.prototype.toString.call(v) === '[object Date]') return String(disp === undefined ? v : disp);
  return String(v);
}

/** Yazılan hər dəyər apostrofla mətn kimi saxlanılır — Sheet onu çevirmir və formula kimi işlətmir. */
function textCell_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v);
  return s === '' ? '' : "'" + s;
}

function T_(name) {
  if (_tables[name]) return _tables[name];
  var cols = SCHEMA[name];
  var sh = sheet_(name);
  var last = sh.getLastRow();
  var rows = [];
  if (last > 1) {
    var rng = sh.getRange(2, 1, last - 1, cols.length);
    var values = rng.getValues();
    // ekran dəyərləri yalnız Sheet-in tarixə/vaxta çevirdiyi hücrə varsa oxunur (sürət üçün)
    var needDisp = false;
    for (var a = 0; a < values.length && !needDisp; a++) {
      for (var b = 0; b < values[a].length; b++) { if (Object.prototype.toString.call(values[a][b]) === '[object Date]') { needDisp = true; break; } }
    }
    var disp = needDisp ? rng.getDisplayValues() : null;
    for (var i = 0; i < values.length; i++) {
      var o = { _row: i + 2 };
      for (var j = 0; j < cols.length; j++) o[cols[j]] = normCell_(values[i][j], disp ? disp[i][j] : undefined);
      if (o[cols[0]] !== '') rows.push(o);
    }
  }
  var t = {
    name: name,
    rows: rows,
    all: function () { return rows; },
    get: function (id) {
      for (var k = 0; k < rows.length; k++) if (rows[k][cols[0]] === String(id)) return rows[k];
      return null;
    },
    find: function (fn) { for (var k = 0; k < rows.length; k++) if (fn(rows[k])) return rows[k]; return null; },
    filter: function (fn) { return rows.filter(fn); },
    nextId: function () {
      var p = ID_PREFIX[name] || 'X', max = 0;
      rows.forEach(function (r) {
        var m = String(r.id).match(/(\d+)$/);
        if (m) max = Math.max(max, parseInt(m[1], 10));
      });
      return p + '-' + ('0000' + (max + 1)).slice(-Math.max(4, String(max + 1).length));
    },
    insert: function (obj) {
      sh.appendRow(cols.map(function (c) { return textCell_(obj[c]); }));
      var o = { _row: sh.getLastRow() };
      cols.forEach(function (c) { o[c] = String(obj[c] === undefined || obj[c] === null ? '' : obj[c]); });
      rows.push(o);
      return o;
    },
    insertMany: function (list) {
      if (!list.length) return [];
      var start = sh.getLastRow() + 1;
      var need = start + list.length - 1 - sh.getMaxRows();
      if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need);
      sh.getRange(start, 1, list.length, cols.length).setValues(list.map(function (obj) { return cols.map(function (c) { return textCell_(obj[c]); }); }));
      return list.map(function (obj, i) {
        var o = { _row: start + i };
        cols.forEach(function (c) { o[c] = String(obj[c] === undefined || obj[c] === null ? '' : obj[c]); });
        rows.push(o);
        return o;
      });
    },
    update: function (id, patch) {
      var r = t.get(id);
      if (!r) throw new Error('Qeyd tapılmadı: ' + id);
      Object.keys(patch).forEach(function (k) {
        if (cols.indexOf(k) >= 0 && k !== cols[0]) r[k] = patch[k] === undefined || patch[k] === null ? '' : String(patch[k]);
      });
      sh.getRange(r._row, 1, 1, cols.length).setValues([cols.map(function (c) { return textCell_(r[c]); })]);
      return r;
    },
    remove: function (id) {
      var r = t.get(id);
      if (!r) return;
      sh.deleteRow(r._row);
      resetCache_();
    },
    rewrite: function (list) {
      // bütün cədvəli təmiz mətn kimi yenidən yazır
      sh.getRange(1, 1, 1, cols.length).setValues([cols]);
      var lastRow = sh.getLastRow();
      if (lastRow > 1) sh.getRange(2, 1, lastRow - 1, cols.length).clearContent();
      if (list.length) sh.getRange(2, 1, list.length, cols.length).setValues(list.map(function (r) { return cols.map(function (c) { return textCell_(r[c]); }); }));
      resetCache_();
    }
  };
  _tables[name] = t;
  return t;
}

function strip_(row) {
  if (!row) return row;
  var o = {};
  Object.keys(row).forEach(function (k) { if (k !== '_row') o[k] = row[k]; });
  return o;
}

/* ======================= AVTOMATİK YENİLƏMƏ ======================= */

function ensureSchema_() {
  var cache = CacheService.getScriptCache();
  if (cache.get('schema_v') === String(APP.SCHEMA_VERSION)) return;
  withLockIf_(true, function () {
    resetCache_();
    var cur = 0;
    var st = ss_().getSheetByName(APP.PREFIX + 'Settings');
    if (st) {
      var row = T_('Settings').get('_schema');
      cur = row ? parseInt(row.value, 10) || 0 : 0;
    }
    if (cur < APP.SCHEMA_VERSION) upgradeSchema_();
    cache.put('schema_v', String(APP.SCHEMA_VERSION), 21600);
  });
}

function upgradeSchema_() {
  Object.keys(SCHEMA).forEach(function (name) { sheet_(name, true); });
  resetCache_();
  Object.keys(SCHEMA).forEach(function (name) {
    var rows = T_(name).all().map(strip_);
    if (name === 'Scorecards') {
      rows.forEach(function (r) {
        try {
          var sc = JSON.parse(r.scores || '{}'), sum = 0, n = 0;
          Object.keys(sc).forEach(function (k) { sum += +sc[k]; n++; });
          if (n) r.average = Math.round(sum / n * 100) / 100;
        } catch (e) { /* */ }
      });
    }
    if (name === 'Interviews') {
      rows.forEach(function (r) {
        ['startTime', 'endTime'].forEach(function (k) {
          var m = String(r[k] || '').match(/(\d{1,2}):(\d{2})/);
          r[k] = m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
        });
      });
    }
    if (name === 'Vacancies') rows.forEach(function (r) { if (r.hasTask === '') r.hasTask = 'true'; if (r.assistants === '') r.assistants = '[]'; if (r.historical === '') r.historical = 'false'; });
    T_(name).rewrite(rows);
  });
  var s = T_('Settings');
  if (s.get('_schema')) s.update('_schema', { value: APP.SCHEMA_VERSION }); else s.insert({ key: '_schema', value: APP.SCHEMA_VERSION });
  resetCache_();
}

/* ======================= TƏNZİMLƏMƏLƏR ======================= */

function getSettings_() {
  var s = defaultSettings_();
  T_('Settings').all().forEach(function (r) {
    if (r.key.charAt(0) === '_') return;
    try { s[r.key] = JSON.parse(r.value); } catch (e) { /* default qalır */ }
  });
  return s;
}

function saveSettings_(ctx, data) {
  requireAdmin_(ctx);
  var allowed = Object.keys(defaultSettings_());
  var t = T_('Settings');
  Object.keys(data || {}).forEach(function (k) {
    if (allowed.indexOf(k) < 0) return;
    var val = JSON.stringify(data[k]);
    if (t.get(k)) t.update(k, { value: val }); else t.insert({ key: k, value: val });
  });
  audit_(ctx, 'Parametrlər dəyişdi', 'Settings', '', Object.keys(data || {}).join(', '));
}

/* ======================= TARİX KÖMƏKÇİLƏRİ ======================= */

function nowIso_() { return new Date().toISOString(); }
function tz_() { try { return Session.getScriptTimeZone() || 'Asia/Baku'; } catch (e) { return 'Asia/Baku'; } }
function todayStr_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function isDate_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
function toDay_(s) {
  if (!s) return '';
  s = String(s);
  if (isDate_(s)) return s;
  var d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
}
function daysBetween_(a, b) {
  if (!isDate_(a) || !isDate_(b)) return null;
  var da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  var db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((db - da) / 86400000);
}
function addDays_(a, n) {
  var d = new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) + n * 86400000);
  return d.toISOString().slice(0, 10);
}
function addMonths_(a, n) {
  var y = +a.slice(0, 4), m = +a.slice(5, 7) - 1 + n, d = +a.slice(8, 10);
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return y + '-' + ('0' + (m + 1)).slice(-2) + '-' + ('0' + Math.min(d, last)).slice(-2);
}
function inRange_(d, from, to) { return isDate_(d) && d >= from && d <= to; }
function minutesOf_(t) { var m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : null; }
function num_(v) { var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
function parseList_(s) { try { var a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }

/* ======================= AUTENTİFİKASİYA ======================= */

function bytesToHex_(bytes) {
  return bytes.map(function (b) { var v = b < 0 ? b + 256 : b; return ('0' + v.toString(16)).slice(-2); }).join('');
}
function sha256_(s) { return bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function hash_(password, salt) {
  var h = salt + '|' + password;
  for (var i = 0; i < APP.HASH_ROUNDS; i++) h = sha256_(h + salt);
  return h;
}
function newSalt_() { return Utilities.getUuid().replace(/-/g, ''); }
function randomPassword_() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  var raw = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var out = '';
  for (var i = 0; i < 10; i++) out += chars[parseInt(raw.substr(i * 2, 2), 16) % chars.length];
  return out;
}
function validatePassword_(pw) {
  pw = String(pw || '');
  if (pw.length < 8) throw new Error('Parol ən azı 8 simvol olmalıdır.');
  if (!/[0-9]/.test(pw) || !/[A-Za-zƏəÖöÜüĞğİıŞşÇç]/.test(pw)) throw new Error('Parolda həm hərf, həm rəqəm olmalıdır.');
}

function loginOptions_() {
  return {
    recruiters: T_('Users').all().filter(function (u) { return u.active === 'true' && u.role !== 'admin'; })
      .map(function (u) { return { username: u.username, fullName: u.fullName }; })
      .sort(function (a, b) { return a.fullName.localeCompare(b.fullName); })
  };
}

function login_(data) {
  resetCache_();
  var username = String(data.username || '').trim().toLowerCase();
  var password = String(data.password || '');
  var t = T_('Users');
  var u = t.find(function (r) { return r.username.toLowerCase() === username; });
  var generic = 'İstifadəçi adı və ya parol səhvdir.';
  if (!u || u.active !== 'true') throw new Error(generic);
  if (data.asAdmin === true && u.role !== 'admin') throw new Error('Bu hesab admin deyil. "Recruiter" bölməsindən daxil olun.');
  if (u.lockedUntil && new Date(u.lockedUntil) > new Date()) {
    throw new Error('Çox sayda səhv cəhd. Hesab ' + APP.LOCK_MINUTES + ' dəqiqəlik bloklanıb.');
  }
  // "Məni xatırla": bu cihaz üçün verilmiş açarla parolsuz giriş
  var deviceRow = null;
  if (data.deviceToken && !password) {
    var dth = sha256_(String(data.deviceToken));
    deviceRow = T_('Sessions').find(function (r) { return r.tokenHash === dth && r.remember === 'device'; });
    var validDevice = deviceRow && deviceRow.userId === u.id && new Date(deviceRow.expiresAt).getTime() > Date.now() &&
      !(u.tokensValidAfter && deviceRow.createdAt < u.tokensValidAfter);
    if (!validDevice) throw new Error('DEVICE: Yadda saxlanılmış giriş etibarsızdır. Parolu daxil edin.');
  } else if (hash_(password, u.salt) !== u.hash) {
    var fc = (parseInt(u.failedCount, 10) || 0) + 1;
    var patch = { failedCount: fc };
    if (fc >= APP.LOCK_AFTER) { patch.failedCount = 0; patch.lockedUntil = new Date(Date.now() + APP.LOCK_MINUTES * 60000).toISOString(); }
    t.update(u.id, patch);
    throw new Error(generic);
  }
  t.update(u.id, { failedCount: 0, lockedUntil: '' });
  var remember = data.remember === true;
  var ttlMs = remember ? APP.REMEMBER_DAYS * 86400000 : APP.SESSION_HOURS * 3600000;
  var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var created = nowIso_();
  var sess = T_('Sessions');
  // vaxtı keçmiş sessiyaları təmizlə
  var now = Date.now();
  var expired = sess.all().filter(function (r) { return new Date(r.expiresAt).getTime() < now; });
  if (expired.length > 20) sess.rewrite(sess.all().filter(function (r) { return new Date(r.expiresAt).getTime() >= now; }).map(strip_));
  T_('Sessions').insert({ tokenHash: sha256_(token), userId: u.id, expiresAt: new Date(now + ttlMs).toISOString(), createdAt: created, remember: remember ? 'true' : 'false' });
  // cihaz açarı: çıxışdan sonra da parolsuz girişə imkan verir (30 gün)
  var deviceToken = '';
  if (remember) {
    if (deviceRow) deviceToken = String(data.deviceToken);
    else {
      deviceToken = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
      T_('Sessions').insert({ tokenHash: sha256_(deviceToken), userId: u.id, expiresAt: new Date(now + APP.REMEMBER_DAYS * 86400000).toISOString(), createdAt: created, remember: 'device' });
    }
  } else if (deviceRow) {
    T_('Sessions').remove(deviceRow.tokenHash);
  }
  CacheService.getScriptCache().put('s_' + sha256_(token), JSON.stringify({ uid: u.id, created: created, exp: now + ttlMs }), Math.min(21600, Math.floor(ttlMs / 1000)));
  audit_({ user: u }, 'Sistemə giriş', 'Users', u.id, remember ? 'Məni xatırla' : '');
  // girişlə birlikdə bütün məlumat qaytarılır — əlavə sorğuya ehtiyac qalmır
  return { token: token, deviceToken: deviceToken, user: publicUser_(u), expiresAt: new Date(now + ttlMs).toISOString(), bundle: bundle_({ user: T_('Users').get(u.id) }) };
}

function forgetDevice_(data) {
  var dth = sha256_(String(data.deviceToken || ''));
  var row = T_('Sessions').find(function (r) { return r.tokenHash === dth && r.remember === 'device'; });
  if (row) T_('Sessions').remove(row.tokenHash);
  return { ok: true };
}

function auth_(token) {
  var fail = 'AUTH: Sessiya bitib, yenidən daxil olun.';
  if (!token) throw new Error(fail);
  var th = sha256_(String(token));
  var cache = CacheService.getScriptCache();
  var info = null;
  var raw = cache.get('s_' + th);
  if (raw) { try { info = JSON.parse(raw); } catch (e) { info = null; } }
  if (!info) {
    var s = T_('Sessions').find(function (r) { return r.tokenHash === th && r.remember !== 'device'; });
    if (!s) throw new Error(fail);
    info = { uid: s.userId, created: s.createdAt, exp: new Date(s.expiresAt).getTime() };
    var left = Math.floor((info.exp - Date.now()) / 1000);
    if (left > 0) cache.put('s_' + th, JSON.stringify(info), Math.min(21600, left));
  }
  if (!(info.exp > Date.now())) throw new Error(fail);
  var u = T_('Users').get(info.uid);
  if (!u || u.active !== 'true') throw new Error('AUTH: Hesab deaktivdir.');
  if (u.tokensValidAfter && info.created < u.tokensValidAfter) throw new Error(fail);
  return { user: u };
}

function logout_(ctx) {
  var th = sha256_(String(ctx.token));
  CacheService.getScriptCache().remove('s_' + th);
  var s = T_('Sessions').find(function (r) { return r.tokenHash === th; });
  if (s) T_('Sessions').remove(s.tokenHash);
  return { ok: true };
}

function publicUser_(u) {
  return { id: u.id, username: u.username, fullName: u.fullName, role: u.role, active: u.active === 'true', mustChange: u.mustChange === 'true' };
}
function isAdmin_(ctx) { return ctx.user && ctx.user.role === 'admin'; }
/** Administrator yalnız platformanı idarə edir — vakansiya aparmır, müsahibə etmir, performansda yoxdur. */
function isRecruiterUser_(u) { return !!u && u.active === 'true' && u.role !== 'admin'; }
function requireAdmin_(ctx) { if (!isAdmin_(ctx)) throw new Error('Bu əməliyyat yalnız admin üçündür.'); }

function setPassword_(userId, pw, mustChange) {
  var salt = newSalt_();
  T_('Users').update(userId, { salt: salt, hash: hash_(pw, salt), mustChange: mustChange ? 'true' : 'false', failedCount: 0, lockedUntil: '', tokensValidAfter: nowIso_() });
}

function changePassword_(ctx, data) {
  var u = ctx.user;
  if (hash_(String(data.oldPassword || ''), u.salt) !== u.hash) throw new Error('Cari parol səhvdir.');
  validatePassword_(data.newPassword);
  var salt = newSalt_();
  // cari sessiya qalır, digər cihazlardakı sessiyalar bağlanır
  var th = sha256_(String(ctx.token));
  var sess = T_('Sessions').find(function (r) { return r.tokenHash === th; });
  T_('Users').update(u.id, { salt: salt, hash: hash_(data.newPassword, salt), mustChange: 'false', tokensValidAfter: nowIso_() });
  if (sess) {
    var created = nowIso_();
    T_('Sessions').update(sess.tokenHash, { createdAt: created });
    CacheService.getScriptCache().put('s_' + th, JSON.stringify({ uid: u.id, created: created, exp: new Date(sess.expiresAt).getTime() }), 21600);
  }
  audit_(ctx, 'Parol dəyişdi', 'Users', u.id, '');
  ctx.user = T_('Users').get(u.id);
}

function saveUser_(ctx, data) {
  requireAdmin_(ctx);
  var t = T_('Users');
  var username = String(data.username || '').trim().toLowerCase();
  var fullName = String(data.fullName || '').trim();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('İstifadəçi adı 3–30 simvol, yalnız latın hərfi, rəqəm, nöqtə, tire ola bilər.');
  if (!fullName) throw new Error('Ad, soyad daxil edin.');
  var role = data.role === 'admin' ? 'admin' : 'recruiter';
  var dup = t.find(function (r) { return r.username.toLowerCase() === username && r.id !== data.id; });
  if (dup) throw new Error('Bu istifadəçi adı artıq mövcuddur.');
  if (data.id) {
    if (data.id === ctx.user.id && (role !== 'admin' || data.active === false)) throw new Error('Öz admin hüququnuzu və ya hesabınızı deaktiv edə bilməzsiniz.');
    var patch = { username: username, fullName: fullName, role: role, active: data.active === false ? 'false' : 'true' };
    if (data.active === false) patch.tokensValidAfter = nowIso_();
    t.update(data.id, patch);
    audit_(ctx, 'İstifadəçi dəyişdi', 'Users', data.id, fullName);
    return { bundle: bundle_(ctx) };
  }
  var pw = data.password ? String(data.password) : randomPassword_();
  if (data.password) validatePassword_(pw);
  var salt = newSalt_();
  var id = t.nextId();
  t.insert({ id: id, username: username, fullName: fullName, role: role, salt: salt, hash: hash_(pw, salt), active: 'true', mustChange: data.password ? 'false' : 'true', failedCount: 0, lockedUntil: '', createdAt: nowIso_(), tokensValidAfter: '' });
  audit_(ctx, 'İstifadəçi yaradıldı', 'Users', id, fullName);
  return { bundle: bundle_(ctx), tempPassword: pw, username: username };
}

function resetPassword_(ctx, data) {
  requireAdmin_(ctx);
  var u = T_('Users').get(data.id);
  if (!u) throw new Error('İstifadəçi tapılmadı.');
  var pw = data.password ? String(data.password) : randomPassword_();
  if (data.password) validatePassword_(pw);
  setPassword_(u.id, pw, !data.password);
  audit_(ctx, 'Parol sıfırlandı', 'Users', u.id, u.fullName);
  return { bundle: bundle_(ctx), tempPassword: pw, username: u.username };
}

/* ======================= AUDİT ======================= */

function audit_(ctx, action, entity, entityId, details) {
  try {
    T_('Audit').insert({
      ts: nowIso_(), userId: ctx.user ? ctx.user.id : '', userName: ctx.user ? ctx.user.fullName : (ctx.name || ''),
      action: action, entity: entity, entityId: entityId || '', details: String(details || '').slice(0, 500)
    });
  } catch (e) { /* audit xətası əsas əməliyyatı dayandırmır */ }
}

function auditLog_(ctx) {
  requireAdmin_(ctx);
  var rows = T_('Audit').all();
  return rows.slice(Math.max(0, rows.length - 500)).reverse().map(strip_);
}

/* ======================= KOMANDA VƏ İCAZƏLƏR ======================= */

function assistantsOf_(v) { return parseList_(v && v.assistants); }
function isMainOf_(uid, v) { return v && v.recruiterId === uid; }
function isAssistantOf_(uid, v) { return v && assistantsOf_(v).indexOf(uid) >= 0; }
function isMember_(ctx, v) { return !!v && (isAdmin_(ctx) || isMainOf_(ctx.user.id, v) || isAssistantOf_(ctx.user.id, v)); }
function canManageVacancy_(ctx, v) { return !!v && (isAdmin_(ctx) || isMainOf_(ctx.user.id, v)); }
function canEditInterview_(ctx, m) {
  if (!m) return false;
  if (isAdmin_(ctx)) return true;
  if (m.vacancyId) return isMember_(ctx, T_('Vacancies').get(m.vacancyId));
  return m.recruiterId === ctx.user.id || m.createdBy === ctx.user.id;
}
function isHistorical_(v) { return !!v && v.historical === 'true'; }
/** Keçmiş vakansiyalarda seçilmiş tarix (günün ortası, Bakı vaxtı) */
function histIso_(day) { return day + 'T08:00:00.000Z'; }
function dmy_(day) { return String(day || '').split('-').reverse().join('.'); }
/** Keçmiş vakansiya üçün tarix yoxlaması: açılışdan əvvəl və gələcəkdə ola bilməz. */
function checkHistDate_(v, day) {
  if (day > todayStr_()) throw new Error('Gələcək tarix seçilə bilməz.');
  if (isDate_(v.openedAt) && day < v.openedAt) throw new Error('Tarix (' + day.split('-').reverse().join('.') + ') vakansiyanın açılış tarixindən (' + v.openedAt.split('-').reverse().join('.') + ') əvvəl ola bilməz.');
}
function stagesFor_(v) { return STAGES.filter(function (s) { return s !== 'Tapşırıq' || !v || v.hasTask !== 'false'; }); }

/* ======================= MƏLUMAT PAKETİ ======================= */

function bundle_(ctx) {
  var admin = isAdmin_(ctx);
  var uid = ctx.user.id;
  var vacancies = T_('Vacancies').all().filter(function (v) { return isMember_(ctx, v); });
  var vIds = {}; vacancies.forEach(function (v) { vIds[v.id] = true; });
  var apps = T_('Applications').all().filter(function (a) { return vIds[a.vacancyId]; });
  var interviews = T_('Interviews').all().filter(function (m) {
    if (admin) return true;
    if (m.vacancyId) return vIds[m.vacancyId];
    return m.recruiterId === uid || m.createdBy === uid;
  });
  var mIds = {}; interviews.forEach(function (m) { mIds[m.id] = true; });
  var scorecards = T_('Scorecards').all().filter(function (s) { return mIds[s.interviewId]; });
  var pendingBy = {};
  scorecards.forEach(function (s) { if (s.status !== SUBMITTED) pendingBy[s.interviewId] = true; });
  var scOut = scorecards.map(function (s) {
    var o = strip_(s);
    delete o.token;
    o.linkToken = (s.status === PENDING && s.token) ? s.token : '';
    if (!admin && pendingBy[s.interviewId] && s.userId !== uid) {
      o.scores = ''; o.average = ''; o.comment = ''; o.recommendation = ''; o.hidden = true;
    }
    return o;
  });
  var sat = T_('Satisfaction').all().filter(function (r) { return vIds[r.vacancyId]; }).map(function (r) {
    var o = strip_(r); o.linkToken = r.status === PENDING ? r.token : ''; delete o.token; return o;
  });
  return {
    user: publicUser_(ctx.user),
    settings: getSettings_(),
    today: todayStr_(),
    users: T_('Users').all().map(function (u) { var p = publicUser_(u); if (!admin) delete p.username; return p; }),
    vacancies: vacancies.map(strip_),
    candidates: T_('Candidates').all().map(strip_),
    applications: apps.map(strip_),
    interviews: interviews.map(strip_),
    scorecards: scOut,
    satisfaction: sat
  };
}

/* ======================= VAKANSİYALAR ======================= */

function saveVacancy_(ctx, d) {
  var t = T_('Vacancies');
  var s = getSettings_();
  var users = T_('Users');
  if (d.id && !canManageVacancy_(ctx, t.get(d.id))) throw new Error('Vakansiyanı yalnız əsas recruiter və ya admin dəyişə bilər.');
  var title = String(d.title || '').trim();
  if (!title) throw new Error('Vakansiyanın adını daxil edin.');
  if (!d.company) throw new Error('Şirkəti seçin.');
  if (!isDate_(d.openedAt)) throw new Error('Açılma tarixini daxil edin.');
  if (d.deadline && !isDate_(d.deadline)) throw new Error('Son tarix düzgün deyil.');
  if (d.deadline && d.deadline < d.openedAt) throw new Error('Son tarix açılma tarixindən əvvəl ola bilməz.');
  var smin = d.salaryMin === '' || d.salaryMin == null ? '' : num_(d.salaryMin);
  var smax = d.salaryMax === '' || d.salaryMax == null ? '' : num_(d.salaryMax);
  if (smin !== '' && smax !== '' && smin > smax) throw new Error('Ə/H minimumu maksimumdan böyük ola bilməz.');
  var main = d.recruiterId || (isAdmin_(ctx) ? '' : ctx.user.id);
  if (!isRecruiterUser_(users.get(main))) throw new Error('Əsas recruiteri seçin (administrator vakansiyanı aparmır).');
  var assistants = (Array.isArray(d.assistants) ? d.assistants : []).filter(function (id, i, arr) {
    return isRecruiterUser_(users.get(id)) && id !== main && arr.indexOf(id) === i;
  });
  if (!isAdmin_(ctx) && main !== ctx.user.id && assistants.indexOf(ctx.user.id) < 0) {
    throw new Error('Siz bu vakansiyanın komandasında olmalısınız (əsas və ya köməkçi recruiter kimi).');
  }
  var difficulty = s.targetDays[d.difficulty] !== undefined ? d.difficulty : 'Orta';
  var minScore = num_(d.minScore);
  var rec = {
    company: d.company, department: d.department || '', hiringManager: String(d.hiringManager || '').trim(),
    recruiterId: main, assistants: JSON.stringify(assistants), title: title, headcount: Math.max(1, parseInt(d.headcount, 10) || 1),
    salaryMin: smin === null ? '' : smin, salaryMax: smax === null ? '' : smax,
    difficulty: difficulty, priority: d.priority || 'Normal', minScore: minScore === null ? '' : minScore,
    openedAt: d.openedAt, deadline: d.deadline || '', note: d.note || '', hasTask: d.hasTask === false ? 'false' : 'true', updatedAt: nowIso_(),
    applicantsTotal: d.applicantsTotal === '' || d.applicantsTotal == null ? '' : Math.max(0, parseInt(d.applicantsTotal, 10) || 0),
    historical: d.historical === true ? 'true' : 'false'
  };
  if (d.id) {
    var v = t.get(d.id);
    if (!canManageVacancy_(ctx, v)) throw new Error('Vakansiyanı yalnız əsas recruiter və ya admin dəyişə bilər.');
    if (rec.hasTask === 'false') {
      var inTask = T_('Applications').find(function (a) { return a.vacancyId === v.id && a.stage === 'Tapşırıq'; });
      if (inTask) throw new Error('"Tapşırıq" mərhələsində namizəd var. Əvvəlcə onu növbəti mərhələyə keçirin.');
    }
    t.update(d.id, rec);
    audit_(ctx, 'Vakansiya dəyişdi', 'Vacancies', d.id, title);
    return { bundle: bundle_(ctx), id: d.id };
  }
  rec.id = t.nextId();
  rec.status = 'Açıq'; rec.pausedDays = 0; rec.pausedSince = ''; rec.closedAt = '';
  rec.createdAt = nowIso_(); rec.createdBy = ctx.user.id;
  t.insert(rec);
  audit_(ctx, 'Vakansiya yaradıldı', 'Vacancies', rec.id, title);
  return { bundle: bundle_(ctx), id: rec.id };
}

function setVacancyStatus_(ctx, d) {
  var t = T_('Vacancies');
  var v = t.get(d.id);
  if (!canManageVacancy_(ctx, v)) throw new Error('Statusu yalnız əsas recruiter və ya admin dəyişə bilər.');
  var status = d.status;
  if (VACANCY_STATUSES.indexOf(status) < 0) throw new Error('Status düzgün deyil.');
  // tarix yalnız keçmiş vakansiyalarda seçilə bilər
  var today = isHistorical_(v) && isDate_(d.date) ? d.date : todayStr_();
  if (today > todayStr_()) throw new Error('Gələcək tarix seçilə bilməz.');
  if (isDate_(v.openedAt) && today < v.openedAt) throw new Error('Tarix vakansiyanın açılma tarixindən əvvəl ola bilməz.');
  var patch = { status: status, updatedAt: nowIso_() };
  if (v.status === 'Dayandırılıb' && status !== 'Dayandırılıb' && isDate_(v.pausedSince)) {
    patch.pausedDays = (parseInt(v.pausedDays, 10) || 0) + Math.max(0, daysBetween_(v.pausedSince, today));
    patch.pausedSince = '';
  }
  if (status === 'Dayandırılıb') patch.pausedSince = today;
  if (status === 'Bağlandı' || status === 'Ləğv edildi') patch.closedAt = today;
  if (status === 'Açıq') patch.closedAt = '';
  t.update(v.id, patch);
  audit_(ctx, 'Vakansiya statusu: ' + status, 'Vacancies', v.id, v.title);
}

/* ======================= NAMİZƏDLƏR ======================= */

function normPhone_(p) { return String(p || '').replace(/\D/g, '').slice(-9); }

function saveCandidate_(ctx, d) {
  var t = T_('Candidates');
  var name = String(d.fullName || '').trim();
  if (!name) throw new Error('Namizədin adını daxil edin.');
  var phone = String(d.phone || '').trim(), email = String(d.email || '').trim().toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Email düzgün deyil.');
  if (!d.forceDuplicate) {
    var np = normPhone_(phone);
    var dup = t.find(function (c) {
      if (c.id === d.id) return false;
      return (np.length >= 7 && normPhone_(c.phone) === np) || (email && c.email.toLowerCase() === email);
    });
    if (dup) throw new Error('DUPLICATE:' + dup.id + ':Bu telefon və ya email ilə namizəd artıq bazada var — ' + dup.fullName + ' (' + dup.id + ').');
  }
  var exp = num_(d.salaryExpectation);
  var rec = { fullName: name, phone: phone, email: email, cvUrl: String(d.cvUrl || '').trim(), source: d.source || '', sourceNote: d.sourceNote || '', salaryExpectation: exp === null ? '' : exp, note: d.note || '' };
  if (rec.cvUrl && !/^https?:\/\//i.test(rec.cvUrl)) throw new Error('CV linki http:// və ya https:// ilə başlamalıdır.');
  var id = d.id;
  if (id) {
    if (!t.get(id)) throw new Error('Namizəd tapılmadı.');
    t.update(id, rec);
    audit_(ctx, 'Namizəd dəyişdi', 'Candidates', id, name);
  } else {
    // namizəd vakansiyaya bağlanacaqsa, əvvəlcə icazəni yoxla
    if (d.vacancyId) {
      var v0 = T_('Vacancies').get(d.vacancyId);
      if (!isMember_(ctx, v0)) throw new Error('Bu vakansiyaya namizəd əlavə etməyə icazəniz yoxdur.');
      if (v0.status !== 'Açıq') throw new Error('Yalnız açıq vakansiyaya namizəd əlavə etmək olar.');
    }
    id = t.nextId();
    rec.id = id; rec.createdAt = nowIso_(); rec.createdBy = ctx.user.id;
    t.insert(rec);
    audit_(ctx, 'Namizəd yaradıldı', 'Candidates', id, name);
    if (d.vacancyId) addApplication_(ctx, { vacancyId: d.vacancyId, candidateId: id });
  }
  return { bundle: bundle_(ctx), id: id };
}

/* ======================= MƏRHƏLƏLƏR ======================= */

function addApplication_(ctx, d) {
  var v = T_('Vacancies').get(d.vacancyId);
  if (!v) throw new Error('Vakansiya tapılmadı.');
  if (!isMember_(ctx, v)) throw new Error('Bu vakansiyaya namizəd əlavə etməyə icazəniz yoxdur.');
  if (v.status !== 'Açıq' && !isHistorical_(v)) throw new Error('Yalnız açıq vakansiyaya namizəd əlavə etmək olar.');
  var c = T_('Candidates').get(d.candidateId);
  if (!c) throw new Error('Namizəd tapılmadı.');
  var t = T_('Applications');
  var exists = t.find(function (a) { return a.vacancyId === v.id && a.candidateId === c.id; });
  if (exists) throw new Error('Bu namizəd artıq bu vakansiyaya əlavə olunub (' + exists.id + ').');
  if (isHistorical_(v) && isDate_(d.date)) checkHistDate_(v, d.date);
  var now = isHistorical_(v) && isDate_(d.date) ? histIso_(d.date) : nowIso_();
  var rec = {
    id: t.nextId(), vacancyId: v.id, candidateId: c.id, recruiterId: v.recruiterId, stage: 'Müraciət', stageChangedAt: now,
    stageHistory: JSON.stringify([{ stage: 'Müraciət', at: now, by: ctx.user.id }]), createdAt: now, updatedAt: now
  };
  t.insert(rec);
  audit_(ctx, 'Namizəd vakansiyaya əlavə olundu', 'Applications', rec.id, c.fullName + ' → ' + v.title);
  return { bundle: bundle_(ctx), id: rec.id };
}

/** Mərhələ keçidinin qaydaları: irəli yalnız növbəti mərhələyə, geri — yalnız təsdiqlə. */
function checkStageMove_(a, v, newStage, d) {
  var flow = stagesFor_(v).filter(function (s) { return s !== 'İmtina'; });
  var cur = a.stage;
  if (CLOSED_STAGES.indexOf(cur) >= 0) {
    if (!d.reopen) throw new Error('Bu namizədin prosesi bitib ("' + cur + '"). Bərpa etmək üçün təsdiq lazımdır.');
    if (newStage === 'İmtina' || newStage === 'İşə qəbul') throw new Error('Prosesi aktiv mərhələlərdən birinə bərpa edin.');
    return 'reopen';
  }
  if (newStage === 'İmtina') return 'reject';
  var ci = flow.indexOf(cur), ni = flow.indexOf(newStage);
  if (ni < 0) throw new Error('Bu vakansiyada "' + newStage + '" mərhələsi yoxdur.');
  if (ci < 0) return 'forward';
  if (ni === ci + 1) return 'forward';
  if (ni > ci && (isHistorical_(v) || d.auto)) return 'forward'; // keçmiş vakansiyada və müsahibədən avtomatik keçiddə mərhələ atlamaq olar
  if (ni < ci) {
    if (!d.back) throw new Error('Namizədi geri qaytarmaq üçün təsdiq lazımdır.');
    return 'back';
  }
  throw new Error('Mərhələlər ardıcıl keçilməlidir. Növbəti mərhələ: "' + flow[ci + 1] + '".');
}

function updateApplication_(ctx, d) {
  var r = applyAppUpdate_(ctx, d, getSettings_());
  var v = r.v;
  var hired = T_('Applications').filter(function (x) { return x.vacancyId === v.id && x.stage === 'İşə qəbul'; }).length;
  var filled = r.newStage === 'İşə qəbul' && v.status === 'Açıq' && hired >= (parseInt(v.headcount, 10) || 1);
  return { bundle: bundle_(ctx), vacancyFilled: filled && canManageVacancy_(ctx, v), vacancyId: v.id, autoRejected: AUTO_REJ_ };
}

/**
 * Vakansiyanın planlaşdırılan sayı dolanda (işə qəbul = plan), müsahibə və Final mərhələsində qalan
 * digər namizədlər avtomatik imtina kimi qeyd olunur: "Daha uyğun namizəd seçildi".
 */
var AUTO_REJ_ = 0;
function autoRejectOthers_(ctx, v, hiredAppId, at) {
  var t = T_('Applications');
  var all = t.filter(function (x) { return x.vacancyId === v.id; });
  var hired = all.filter(function (x) { return x.stage === 'İşə qəbul' || x.id === hiredAppId; }).length;
  if (hired < (parseInt(v.headcount, 10) || 1)) return 0;
  var n = 0;
  all.forEach(function (x) {
    if (x.id === hiredAppId || ['Müsahibə', 'Final'].indexOf(x.stage) < 0) return;
    var hist = parseList_(x.stageHistory);
    hist.push({ stage: 'İmtina', at: at, by: ctx.user.id, kind: 'reject', auto: true });
    t.update(x.id, { stage: 'İmtina', stageChangedAt: at, stageHistory: JSON.stringify(hist), rejectBy: 'Biz', rejectReason: 'Daha uyğun namizəd seçildi', updatedAt: nowIso_() });
    n++;
  });
  if (n) audit_(ctx, 'Vakansiya doldu — ' + n + ' namizəd avtomatik imtina', 'Vacancies', v.id, v.title);
  AUTO_REJ_ += n;
  return n;
}

function applyAppUpdate_(ctx, d, s, quiet) {
  var t = T_('Applications');
  var a = t.get(d.id);
  if (!a) throw new Error('Qeyd tapılmadı.');
  var v = T_('Vacancies').get(a.vacancyId);
  if (!isMember_(ctx, v)) throw new Error('İcazəniz yoxdur.');
  var patch = { updatedAt: nowIso_() };
  var f = d.fields || {};
  var newStage = d.stage && d.stage !== a.stage ? d.stage : null;
  var moveKind = null;
  if (newStage) {
    if (STAGES.indexOf(newStage) < 0) throw new Error('Mərhələ düzgün deyil.');
    moveKind = checkStageMove_(a, v, newStage, d);
  }
  ['offerDate', 'offerSalary', 'offerResponse', 'offerResponseDate', 'offerDeclineReason', 'hireDate', 'probationEnd', 'probationResult', 'probationNote', 'rejectBy', 'rejectReason', 'taskResult', 'stageNote'].forEach(function (k) {
    if (f[k] !== undefined) patch[k] = f[k];
  });
  var target = newStage || a.stage;
  var merged = {}; Object.keys(a).forEach(function (k) { merged[k] = a[k]; }); Object.keys(patch).forEach(function (k) { merged[k] = patch[k]; });

  if (target === 'Təklif') {
    if (!isDate_(merged.offerDate)) throw new Error('Təklif tarixini daxil edin.');
    if (num_(merged.offerSalary) === null) throw new Error('Təklif olunan ə/h məbləğini daxil edin.');
  }
  if (merged.offerResponse === 'İmtina etdi' && !merged.offerDeclineReason) throw new Error('Təklifdən imtina səbəbini seçin.');
  if (target === 'İşə qəbul') {
    if (!isDate_(merged.hireDate)) throw new Error('İşə qəbul tarixini daxil edin.');
    if (!merged.offerResponse || merged.offerResponse === PENDING) { patch.offerResponse = 'Qəbul etdi'; merged.offerResponse = 'Qəbul etdi'; }
    if (merged.offerResponse !== 'Qəbul etdi') throw new Error('Təklifdən imtina edən namizəd işə qəbul edilə bilməz.');
    if (!isDate_(merged.offerResponseDate)) patch.offerResponseDate = merged.hireDate;
    if (!isDate_(merged.probationEnd)) patch.probationEnd = addMonths_(merged.hireDate, parseInt(s.probationMonths, 10) || 3);
  }
  if (target === 'İmtina') {
    if (['Biz', 'Namizəd'].indexOf(merged.rejectBy) < 0) throw new Error('İmtinanı kimin etdiyini seçin.');
    if (!merged.rejectReason) throw new Error('İmtina səbəbini seçin.');
    if (newStage && a.stage === 'Təklif' && merged.rejectBy === 'Namizəd') {
      patch.offerResponse = 'İmtina etdi';
      patch.offerDeclineReason = merged.rejectReason;
      if (!isDate_(merged.offerResponseDate)) patch.offerResponseDate = isHistorical_(v) && isDate_(d.date) ? d.date : todayStr_();
    }
  }
  if (isDate_(merged.offerDate) && isDate_(v.openedAt) && merged.offerDate < v.openedAt) throw new Error('Təklif tarixi vakansiyanın açılış tarixindən əvvəl ola bilməz.');
  if (isDate_(merged.offerDate) && isDate_(merged.hireDate) && merged.hireDate < merged.offerDate) throw new Error('İşə başlama tarixi (' + dmy_(merged.hireDate) + ') təklif tarixindən (' + dmy_(merged.offerDate) + ') əvvəl ola bilməz.');
  if (isDate_(merged.offerDate) && isDate_(merged.offerResponseDate) && merged.offerResponseDate < merged.offerDate) throw new Error('Təklifə cavab tarixi təklif tarixindən əvvəl ola bilməz.');
  if (merged.probationResult && ['Keçdi', 'Keçmədi', ''].indexOf(merged.probationResult) < 0) throw new Error('Sınaq nəticəsi düzgün deyil.');

  if (newStage) {
    var hist = parseList_(a.stageHistory);
    var now = nowIso_();
    if (isHistorical_(v) && isDate_(d.date)) {
      checkHistDate_(v, d.date);
      now = histIso_(d.date);
    }
    hist.push({ stage: newStage, at: now, by: ctx.user.id, kind: moveKind });
    patch.stage = newStage; patch.stageChangedAt = now; patch.stageHistory = JSON.stringify(hist);
    if (a.stage === 'İmtina') { patch.rejectBy = ''; patch.rejectReason = ''; }
  }
  t.update(a.id, patch);
  if (newStage === 'İşə qəbul') autoRejectOthers_(ctx, v, a.id, patch.stageChangedAt);
  var c = T_('Candidates').get(a.candidateId);
  var label = newStage ? ((moveKind === 'back' ? 'Geri qaytarıldı: ' : moveKind === 'reopen' ? 'Proses bərpa edildi: ' : 'Mərhələ: ') + a.stage + ' → ' + newStage) : 'Müraciət yeniləndi';
  if (!quiet) audit_(ctx, label, 'Applications', a.id, c ? c.fullName : '');
  return { v: v, newStage: newStage, moveKind: moveKind };
}

/** Toplu mərhələ dəyişmə: mode = 'next' | 'stage' | 'reject' */
function bulkUpdateApplications_(ctx, d) {
  var ids = Array.isArray(d.ids) ? d.ids.slice(0, 300) : [];
  if (!ids.length) throw new Error('Namizəd seçilməyib.');
  var s = getSettings_();
  var done = 0, skipped = [];
  ids.forEach(function (id) {
    var a = T_('Applications').get(id);
    if (!a) { skipped.push({ id: id, reason: 'tapılmadı' }); return; }
    var v = T_('Vacancies').get(a.vacancyId);
    var req = { id: id, date: d.date, back: d.back === true };
    if (d.mode === 'reject') {
      if (a.stage === 'İmtina') { skipped.push({ id: id, reason: 'artıq imtina' }); return; }
      if (a.stage === 'İşə qəbul') { skipped.push({ id: id, reason: 'işə qəbul olunub' }); return; }
      req.stage = 'İmtina'; req.fields = { rejectBy: d.rejectBy, rejectReason: d.rejectReason };
    } else if (d.mode === 'next') {
      var flow = stagesFor_(v).filter(function (x) { return x !== 'İmtina'; });
      var ci = flow.indexOf(a.stage);
      if (CLOSED_STAGES.indexOf(a.stage) >= 0 || ci < 0 || ci >= flow.length - 1) { skipped.push({ id: id, reason: 'proses bitib' }); return; }
      var nx = flow[ci + 1];
      var per = d.fieldsById && d.fieldsById[id];
      if ((nx === 'Təklif' || nx === 'İşə qəbul') && !per) { skipped.push({ id: id, reason: '"' + nx + '" üçün tarix və maaş daxil edilməyib' }); return; }
      req.stage = nx;
      if (per) req.fields = per;
      if (per && per._date) req.date = per._date;
    } else if (d.mode === 'stage') {
      if (['Təklif', 'İşə qəbul', 'İmtina'].indexOf(d.stage) >= 0) throw new Error('Bu mərhələyə toplu keçid mümkün deyil.');
      if (a.stage === d.stage) { skipped.push({ id: id, reason: 'artıq bu mərhələdədir' }); return; }
      req.stage = d.stage;
      if (CLOSED_STAGES.indexOf(a.stage) >= 0) req.reopen = d.reopen === true;
    } else throw new Error('Əməliyyat düzgün deyil.');
    try { applyAppUpdate_(ctx, req, s, true); done++; }
    catch (e) { skipped.push({ id: id, reason: e.message }); }
  });
  audit_(ctx, 'Toplu mərhələ dəyişmə (' + (d.mode === 'reject' ? 'İmtina' : d.mode === 'next' ? 'növbəti mərhələ' : d.stage) + ')', 'Applications', '', done + ' namizəd');
  return { bundle: bundle_(ctx), done: done, skipped: skipped, autoRejected: AUTO_REJ_ };
}

/**
 * Toplu mərhələ qərarı (Müraciət / İlkin söhbət / Tapşırıq): hər namizəd üçün "keçdi" və ya "keçmədi".
 * keçdi → növbəti mərhələ; keçmədi → İmtina (şirkət); qərarsız → yalnız qeyd/nəticə yadda saxlanır.
 */
var REVIEW_STAGES = ['Müraciət', 'İlkin söhbət', 'Tapşırıq', 'Final', 'Təklif'];
function stageReview_(ctx, d) {
  var v = T_('Vacancies').get(d.vacancyId);
  if (!v) throw new Error('Vakansiya tapılmadı.');
  if (!isMember_(ctx, v)) throw new Error('İcazəniz yoxdur.');
  if (REVIEW_STAGES.indexOf(d.stage) < 0) throw new Error('Bu mərhələ üçün toplu qərar mümkün deyil (müsahibə fərdi qiymətləndirilir).');
  var items = Array.isArray(d.items) ? d.items.slice(0, 300) : [];
  if (!items.some(function (it) { return it.decision === 'pass' || it.decision === 'fail' || it.decision === 'withdraw' || String(it.note || '').trim(); })) throw new Error('Heç bir namizəd üçün qərar seçilməyib.');
  if (items.some(function (it) { return (it.decision === 'fail' || it.decision === 'withdraw') && !it.reason; }) && !d.rejectReason) throw new Error('Keçməyənlər üçün imtina səbəbini seçin.');
  var flow = stagesFor_(v).filter(function (x) { return x !== 'İmtina'; });
  var nx = flow[flow.indexOf(d.stage) + 1];
  var s = getSettings_();
  var noteKey = d.stage === 'Tapşırıq' ? 'taskResult' : 'stageNote';
  var passed = 0, failed = 0, noted = 0, skipped = [];
  items.forEach(function (it) {
    var a = T_('Applications').get(it.id);
    if (!a || a.vacancyId !== v.id) { skipped.push({ id: it.id, reason: 'tapılmadı' }); return; }
    if (a.stage !== d.stage) { skipped.push({ id: it.id, reason: 'artıq "' + a.stage + '" mərhələsindədir' }); return; }
    var fields = {};
    var note = String(it.note || '').trim().slice(0, 500);
    if (note) fields[noteKey] = note;
    var req = { id: a.id, date: d.date, fields: fields };
    if (it.decision === 'pass') {
      req.stage = nx;
      if (nx === 'Təklif') {
        fields.offerDate = it.offerDate; fields.offerSalary = it.offerSalary; fields.offerResponse = PENDING;
        if (isDate_(it.offerDate)) req.date = it.offerDate;
      }
      if (nx === 'İşə qəbul') {
        fields.hireDate = it.hireDate; fields.offerResponse = 'Qəbul etdi';
        fields.offerResponseDate = isDate_(it.offerResponseDate) ? it.offerResponseDate : (isDate_(it.hireDate) && it.hireDate <= todayStr_() ? it.hireDate : todayStr_());
        req.date = fields.offerResponseDate;
      }
    }
    else if (it.decision === 'fail') { req.stage = 'İmtina'; fields.rejectBy = 'Biz'; fields.rejectReason = it.reason || d.rejectReason; }
    else if (it.decision === 'withdraw') { req.stage = 'İmtina'; fields.rejectBy = 'Namizəd'; fields.rejectReason = it.reason || d.rejectReason; }
    else if (!note) return;
    if (isDate_(it.date)) req.date = it.date;
    try {
      applyAppUpdate_(ctx, req, s, true);
      if (it.decision === 'pass') passed++; else if (it.decision === 'fail' || it.decision === 'withdraw') failed++; else noted++;
    } catch (e) { skipped.push({ id: it.id, reason: e.message }); }
  });
  audit_(ctx, 'Toplu mərhələ qərarı (' + d.stage + ')', 'Applications', '', 'keçdi: ' + passed + ', keçmədi: ' + failed);
  var hiredN = T_('Applications').filter(function (x) { return x.vacancyId === v.id && x.stage === 'İşə qəbul'; }).length;
  var filled = nx === 'İşə qəbul' && passed > 0 && v.status === 'Açıq' && hiredN >= (parseInt(v.headcount, 10) || 1) && canManageVacancy_(ctx, v);
  return { bundle: bundle_(ctx), passed: passed, failed: failed, noted: noted, next: nx, skipped: skipped, vacancyFilled: filled, autoRejected: AUTO_REJ_ };
}

/** CV-lərdən toplu namizəd yaratma: hər biri vakansiyaya "Müraciət" kimi əlavə olunur. */
function bulkImportCandidates_(ctx, d) {
  var v = T_('Vacancies').get(d.vacancyId);
  if (!v) throw new Error('Vakansiya tapılmadı.');
  if (!isMember_(ctx, v)) throw new Error('Bu vakansiyaya namizəd əlavə etməyə icazəniz yoxdur.');
  if (v.status !== 'Açıq' && !isHistorical_(v)) throw new Error('Yalnız açıq vakansiyaya namizəd əlavə etmək olar.');
  var items = Array.isArray(d.items) ? d.items.slice(0, 100) : [];
  var C = T_('Candidates'), A = T_('Applications');
  if (isHistorical_(v) && isDate_(d.date)) checkHistDate_(v, d.date);
  var when = isHistorical_(v) && isDate_(d.date) ? histIso_(d.date) : nowIso_();
  var created = 0, linked = 0, already = 0, errors = [];
  var newCands = [], newApps = [];
  var phoneIdx = {}, emailIdx = {};
  C.all().forEach(function (c) { var p = normPhone_(c.phone); if (p.length >= 7) phoneIdx[p] = c.id; if (c.email) emailIdx[c.email.toLowerCase()] = c.id; });
  var inVac = {}; A.all().forEach(function (a) { if (a.vacancyId === v.id) inVac[a.candidateId] = true; });
  var cNum = parseInt(String(C.nextId()).replace(/\D/g, ''), 10), aNum = parseInt(String(A.nextId()).replace(/\D/g, ''), 10);
  var pad = function (p, n) { return p + '-' + ('0000' + n).slice(-Math.max(4, String(n).length)); };
  items.forEach(function (it, idx) {
    var name = String(it.fullName || '').trim();
    var phone = String(it.phone || '').trim(), email = String(it.email || '').trim().toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) email = '';
    var cid = it.existingId && C.get(it.existingId) ? it.existingId : '';
    if (!cid) { var np = normPhone_(phone); cid = (np.length >= 7 && phoneIdx[np]) || (email && emailIdx[email]) || ''; }
    if (cid) { linked++; }
    else {
      if (!name) { errors.push({ index: idx, reason: 'Ad yoxdur' }); return; }
      cid = pad('N', cNum++);
      newCands.push({ id: cid, fullName: name, phone: phone, email: email, cvUrl: '', source: d.source || it.source || '', sourceNote: it.fileName ? ('CV: ' + String(it.fileName).slice(0, 120)) : '', salaryExpectation: '', note: '', createdAt: when, createdBy: ctx.user.id });
      var np2 = normPhone_(phone); if (np2.length >= 7) phoneIdx[np2] = cid; if (email) emailIdx[email] = cid;
      created++;
    }
    if (inVac[cid]) { already++; return; }
    inVac[cid] = true;
    newApps.push({ id: pad('A', aNum++), vacancyId: v.id, candidateId: cid, recruiterId: v.recruiterId, stage: 'Müraciət', stageChangedAt: when,
      stageHistory: JSON.stringify([{ stage: 'Müraciət', at: when, by: ctx.user.id }]), createdAt: when, updatedAt: nowIso_() });
  });
  C.insertMany(newCands);
  A.insertMany(newApps);
  audit_(ctx, 'CV-lərdən toplu idxal', 'Vacancies', v.id, created + ' yeni, ' + linked + ' mövcud namizəd, ' + newApps.length + ' müraciət');
  var out = { created: created, linked: linked, already: already, added: newApps.length, errors: errors };
  if (d.final !== false) out.bundle = bundle_(ctx);
  return out;
}

/* ======================= SİLMƏ (yalnız admin) ======================= */

/** Cədvəldən şərtə uyğun sətirləri silir (bütün cədvəli bir dəfəyə yenidən yazır). */
function purge_(name, shouldDelete) {
  var t = T_(name);
  var keep = t.all().filter(function (r) { return !shouldDelete(r); });
  var removed = t.all().length - keep.length;
  if (removed) t.rewrite(keep.map(strip_));
  return removed;
}

function deleteVacancy_(ctx, d) {
  requireAdmin_(ctx);
  var v = T_('Vacancies').get(d.id);
  if (!v) throw new Error('Vakansiya tapılmadı.');
  var mIds = {}; T_('Interviews').all().forEach(function (m) { if (m.vacancyId === v.id) mIds[m.id] = true; });
  var n = {
    scorecards: purge_('Scorecards', function (r) { return mIds[r.interviewId]; }),
    interviews: purge_('Interviews', function (r) { return r.vacancyId === v.id; }),
    applications: purge_('Applications', function (r) { return r.vacancyId === v.id; }),
    satisfaction: purge_('Satisfaction', function (r) { return r.vacancyId === v.id; })
  };
  purge_('Vacancies', function (r) { return r.id === v.id; });
  audit_(ctx, 'Vakansiya silindi', 'Vacancies', v.id, v.title + ' — ' + n.applications + ' müraciət, ' + n.interviews + ' müsahibə');
  return { bundle: bundle_(ctx), removed: n };
}

function deleteCandidates_(ctx, d) {
  requireAdmin_(ctx);
  var ids = {}; (Array.isArray(d.ids) ? d.ids : []).forEach(function (id) { ids[id] = true; });
  var list = T_('Candidates').all().filter(function (c) { return ids[c.id]; });
  if (!list.length) throw new Error('Namizəd seçilməyib.');
  var mIds = {}; T_('Interviews').all().forEach(function (m) { if (ids[m.candidateId]) mIds[m.id] = true; });
  var n = {
    scorecards: purge_('Scorecards', function (r) { return mIds[r.interviewId]; }),
    interviews: purge_('Interviews', function (r) { return ids[r.candidateId]; }),
    applications: purge_('Applications', function (r) { return ids[r.candidateId]; }),
    candidates: purge_('Candidates', function (r) { return ids[r.id]; })
  };
  audit_(ctx, 'Namizəd(lər) silindi', 'Candidates', '', list.map(function (c) { return c.fullName; }).join(', ').slice(0, 400));
  return { bundle: bundle_(ctx), removed: n };
}

/* ======================= MÜSAHİBƏLƏR ======================= */

function saveInterview_(ctx, d) {
  var t = T_('Interviews');
  var users = T_('Users');
  var old = d.id ? t.get(d.id) : null;
  if (d.id && !old) throw new Error('Müsahibə tapılmadı.');
  if (old && !canEditInterview_(ctx, old)) throw new Error('İcazəniz yoxdur.');
  var a = null, v = null, candidateId;
  if (d.applicationId) {
    a = T_('Applications').get(d.applicationId);
    if (!a) throw new Error('Namizəd və vakansiyanı seçin.');
    v = T_('Vacancies').get(a.vacancyId);
    if (!isMember_(ctx, v)) throw new Error('İcazəniz yoxdur.');
    candidateId = a.candidateId;
  } else {
    candidateId = d.candidateId;
    if (!T_('Candidates').get(candidateId)) throw new Error('Namizədi seçin.');
  }
  var conductor = d.recruiterId || (isAdmin_(ctx) ? '' : ctx.user.id);
  if (!isRecruiterUser_(users.get(conductor))) throw new Error('Müsahibəni aparan recruiteri seçin (administrator müsahibə aparmır).');
  if (v && !isAdmin_(ctx) && conductor !== v.recruiterId && assistantsOf_(v).indexOf(conductor) < 0) {
    throw new Error('Müsahibəni aparan şəxs vakansiyanın komandasında olmalıdır.');
  }
  if (!v && !isAdmin_(ctx) && conductor !== ctx.user.id) throw new Error('Vakansiyasız müsahibəni yalnız özünüz üçün qeyd edə bilərsiniz.');
  if (!isDate_(d.date)) throw new Error('Müsahibə tarixini daxil edin.');
  if (minutesOf_(d.startTime) === null) throw new Error('Başlama saatını daxil edin.');
  if (d.endTime && minutesOf_(d.endTime) === null) throw new Error('Bitmə saatı düzgün deyil.');
  if (d.endTime && minutesOf_(d.endTime) <= minutesOf_(d.startTime)) throw new Error('Bitmə saatı başlama saatından sonra olmalıdır.');
  var attended = d.attendance === 'İştirak edib';
  var absent = d.attendance === 'İştirak etməyib';
  if (absent && !d.absenceReason) throw new Error('İştirak etməmə səbəbini seçin.');
  if (attended && !d.endTime) throw new Error('Namizəd iştirak edibsə, bitmə saatını daxil edin.');
  if (attended && !d.result) throw new Error('Namizəd iştirak edibsə, nəticəni seçin.');
  if (d.date > todayStr_() && d.attendance) throw new Error('Gələcək tarixli müsahibə üçün iştirak statusu qeyd oluna bilməz.');
  if (v && isDate_(v.openedAt) && d.date < v.openedAt && (!old || old.date !== d.date)) throw new Error('Müsahibə tarixi (' + dmy_(d.date) + ') vakansiyanın açılış tarixindən (' + dmy_(v.openedAt) + ') əvvəl ola bilməz.');
  var nextStep = ['final', 'reject', 'stay'].indexOf(d.nextStep) >= 0 ? d.nextStep : '';
  if (a && nextStep === 'reject' && attended && !d.rejectReason) throw new Error('Namizədin niyə keçmədiyini (imtina səbəbini) seçin.');
  var rec = {
    applicationId: a ? a.id : '', vacancyId: v ? v.id : '', candidateId: candidateId, recruiterId: conductor,
    type: d.type || '', format: d.format || '', date: d.date, startTime: d.startTime, endTime: absent ? '' : (d.endTime || ''),
    participantsHR: d.participantsHR || '', participantsManagers: d.participantsManagers || '',
    taskType: d.taskType !== undefined ? (d.taskType || '') : (old ? old.taskType || '' : ''),
    taskResult: d.taskResult !== undefined ? (d.taskResult || '') : (old ? old.taskResult || '' : ''),
    attendance: d.attendance || '', absenceReason: absent ? d.absenceReason : '',
    comment: absent ? '' : (d.comment || ''), result: attended ? (d.result || '') : ''
  };
  var id = d.id;
  if (old) {
    if (!old.resultEnteredAt && rec.attendance) rec.resultEnteredAt = nowIso_();
    if (!rec.attendance) rec.resultEnteredAt = '';
    t.update(id, rec);
    audit_(ctx, 'Müsahibə dəyişdi', 'Interviews', id, rec.date + ' ' + rec.startTime);
  } else {
    id = t.nextId();
    rec.id = id; rec.createdAt = nowIso_(); rec.createdBy = ctx.user.id;
    rec.resultEnteredAt = rec.attendance ? nowIso_() : '';
    t.insert(rec);
    audit_(ctx, v ? 'Müsahibə yaradıldı' : 'Vakansiyasız müsahibə yaradıldı', 'Interviews', id, rec.date + ' ' + rec.startTime);
  }
  // Namizədin gəlmə mənbəyi və ə/h gözləntisi müsahibə formasından da dəyişdirilə bilər
  var cu = {};
  var cand = T_('Candidates').get(candidateId);
  if (cand && d.candidateSource !== undefined && String(d.candidateSource) !== String(cand.source || '')) cu.source = String(d.candidateSource || '');
  if (cand && d.candidateSalary !== undefined) {
    var sal = num_(d.candidateSalary);
    if (String(d.candidateSalary).trim() !== '' && (sal === null || sal < 0)) throw new Error('Ə/H gözləntisi düzgün deyil.');
    var nv = sal === null ? '' : sal;
    if (String(nv) !== String(cand.salaryExpectation === undefined ? '' : cand.salaryExpectation)) cu.salaryExpectation = nv;
  }
  if (cand && Object.keys(cu).length) {
    T_('Candidates').update(candidateId, cu);
    audit_(ctx, 'Namizəd məlumatı (müsahibədən)', 'Candidates', candidateId, Object.keys(cu).join(', '));
  }
  var moved = a ? interviewMoveApp_(ctx, a, v, rec, nextStep, d) : '';
  return { bundle: bundle_(ctx), id: id, moved: moved };
}

/**
 * Müsahibə namizədi mərhələ üzrə özü irəli aparır:
 *  - müsahibə yazılan kimi namizəd (əvvəlki mərhələdədirsə) "Müsahibə" mərhələsinə keçir;
 *  - qərar: final → "Final", reject → "İmtina", stay → müsahibə mərhələsində qalır (növbəti raund).
 * Namizəd artıq Final və ya sonrakı mərhələdədirsə, heç nə dəyişmir.
 */
function interviewMoveApp_(ctx, a, v, rec, nextStep, d) {
  var flow = stagesFor_(v).filter(function (x) { return x !== 'İmtina'; });
  var ci = flow.indexOf(a.stage), mi = flow.indexOf('Müsahibə');
  if (ci < 0 || mi < 0 || ci > mi) return '';
  var s = getSettings_();
  var day = rec.date <= todayStr_() ? rec.date : todayStr_();
  var moved = [];
  if (ci < mi) {
    applyAppUpdate_(ctx, { id: a.id, stage: 'Müsahibə', auto: true, date: day }, s, true);
    moved.push('Müsahibə');
  }
  if (!rec.attendance || !nextStep || nextStep === 'stay') return moved.join(' → ');
  if (nextStep === 'final') {
    applyAppUpdate_(ctx, { id: a.id, stage: 'Final', date: day }, s, true);
    moved.push('Final');
  } else if (nextStep === 'reject') {
    var by = 'Biz', reason = d.rejectReason;
    if (rec.attendance === 'İştirak etməyib') {
      var cand = rec.absenceReason !== 'Xəbərdarlıq etmədən gəlmədi';
      by = cand ? 'Namizəd' : 'Biz';
      reason = cand ? rec.absenceReason : 'Müsahibəyə gəlmədi';
    }
    applyAppUpdate_(ctx, { id: a.id, stage: 'İmtina', date: day, fields: { rejectBy: by, rejectReason: reason } }, s, true);
    moved.push('İmtina');
  }
  var c = T_('Candidates').get(a.candidateId);
  audit_(ctx, 'Müsahibədən mərhələ: ' + a.stage + ' → ' + moved.join(' → '), 'Applications', a.id, c ? c.fullName : '');
  return moved.join(' → ');
}

function deleteInterview_(ctx, d) {
  var m = T_('Interviews').get(d.id);
  if (!m) throw new Error('Müsahibə tapılmadı.');
  if (!canEditInterview_(ctx, m)) throw new Error('İcazəniz yoxdur.');
  var sc = T_('Scorecards').filter(function (s) { return s.interviewId === m.id; });
  if (sc.some(function (s) { return s.status === SUBMITTED; })) throw new Error('Qiymətləndirməsi olan müsahibə silinə bilməz.');
  sc.forEach(function (s) { T_('Scorecards').remove(s.id); });
  T_('Interviews').remove(m.id);
  audit_(ctx, 'Müsahibə silindi', 'Interviews', m.id, m.date);
}

/* ======================= QİYMƏTLƏNDİRMƏ ======================= */

function validateScores_(scores, settings) {
  var out = {}, sum = 0, n = 0;
  (settings.criteria || []).forEach(function (c) {
    var v = parseInt(scores && scores[c], 10);
    if (!(v >= 1 && v <= 5)) throw new Error('"' + c + '" meyarı üzrə 1–5 arası bal verin.');
    out[c] = v; sum += v; n++;
  });
  if (!n) throw new Error('Qiymətləndirmə meyarları təyin olunmayıb.');
  return { scores: out, average: Math.round(sum / n * 100) / 100 };
}

function saveMyScorecard_(ctx, d) {
  var m = T_('Interviews').get(d.interviewId);
  if (!m) throw new Error('Müsahibə tapılmadı.');
  if (!canEditInterview_(ctx, m)) throw new Error('İcazəniz yoxdur.');
  if (m.attendance !== 'İştirak edib') throw new Error('Yalnız keçirilmiş müsahibəni qiymətləndirmək olar.');
  var r = validateScores_(d.scores, getSettings_());
  if (RECOMMENDATIONS.indexOf(d.recommendation) < 0) throw new Error('Tövsiyənizi seçin.');
  var t = T_('Scorecards');
  var mine = t.find(function (s) { return s.interviewId === m.id && s.userId === ctx.user.id; });
  var rec = { scores: JSON.stringify(r.scores), average: r.average, recommendation: d.recommendation, comment: d.comment || '', status: SUBMITTED, submittedAt: nowIso_() };
  if (mine) t.update(mine.id, rec);
  else {
    rec.id = t.nextId(); rec.interviewId = m.id; rec.evaluatorName = ctx.user.fullName; rec.evaluatorRole = 'İR əməkdaşı';
    rec.userId = ctx.user.id; rec.token = ''; rec.createdAt = nowIso_();
    t.insert(rec);
  }
  audit_(ctx, 'Qiymətləndirmə kartı dolduruldu', 'Scorecards', m.id, r.average);
}

function newToken_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }

function createScorecardLink_(ctx, d) {
  var m = T_('Interviews').get(d.interviewId);
  if (!m) throw new Error('Müsahibə tapılmadı.');
  if (!canEditInterview_(ctx, m)) throw new Error('İcazəniz yoxdur.');
  var name = String(d.evaluatorName || '').trim();
  if (!name) throw new Error('Qiymətləndirəcək şəxsin adını daxil edin.');
  var t = T_('Scorecards');
  var token = newToken_();
  var id = t.nextId();
  t.insert({ id: id, interviewId: m.id, evaluatorName: name, evaluatorRole: d.evaluatorRole || 'Struktur bölmə rəhbəri', userId: '', token: token, status: PENDING, scores: '', average: '', recommendation: '', comment: '', submittedAt: '', createdAt: nowIso_() });
  audit_(ctx, 'Qiymətləndirmə linki yaradıldı', 'Scorecards', id, name);
  return { bundle: bundle_(ctx), token: token };
}

function createSatisfactionLink_(ctx, d) {
  var v = T_('Vacancies').get(d.vacancyId);
  if (!v) throw new Error('Vakansiya tapılmadı.');
  if (!isMember_(ctx, v)) throw new Error('İcazəniz yoxdur.');
  var name = String(d.managerName || v.hiringManager || '').trim();
  if (!name) throw new Error('Rəhbərin adını daxil edin.');
  var t = T_('Satisfaction');
  var existing = t.find(function (r) { return r.vacancyId === v.id && r.status === PENDING; });
  if (existing) return { bundle: bundle_(ctx), token: existing.token };
  var token = newToken_();
  var id = t.nextId();
  t.insert({ id: id, vacancyId: v.id, recruiterId: v.recruiterId, managerName: name, token: token, status: PENDING, score: '', comment: '', submittedAt: '', createdAt: nowIso_() });
  audit_(ctx, 'Məmnuniyyət linki yaradıldı', 'Satisfaction', id, name);
  return { bundle: bundle_(ctx), token: token };
}

function cancelLink_(ctx, d) {
  var tbl = d.kind === 'sat' ? 'Satisfaction' : 'Scorecards';
  var r = T_(tbl).get(d.id);
  if (!r) throw new Error('Link tapılmadı.');
  if (r.status !== PENDING) throw new Error('Doldurulmuş qiymətləndirmə ləğv edilə bilməz.');
  var ok = tbl === 'Satisfaction' ? isMember_(ctx, T_('Vacancies').get(r.vacancyId)) : canEditInterview_(ctx, T_('Interviews').get(r.interviewId));
  if (!ok) throw new Error('İcazəniz yoxdur.');
  T_(tbl).remove(r.id);
  audit_(ctx, 'Link ləğv edildi', tbl, r.id, '');
}

function findByToken_(token) {
  token = String(token || '');
  if (token.length < 32) return null;
  var s = T_('Scorecards').find(function (r) { return r.token === token; });
  if (s) return { kind: 'sc', row: s };
  var r = T_('Satisfaction').find(function (x) { return x.token === token; });
  if (r) return { kind: 'sat', row: r };
  return null;
}
function linkExpired_(row) {
  var created = new Date(row.createdAt);
  return !isNaN(created.getTime()) && (Date.now() - created.getTime()) > APP.LINK_DAYS * 86400000;
}

function publicForm_(d) {
  var f = findByToken_(d.token);
  if (!f) throw new Error('Link etibarsızdır və ya ləğv edilib.');
  if (f.row.status === SUBMITTED) return { submitted: true };
  if (linkExpired_(f.row)) throw new Error('Linkin müddəti bitib. Recruiterdən yeni link istəyin.');
  var s = getSettings_();
  if (f.kind === 'sc') {
    var m = T_('Interviews').get(f.row.interviewId) || {};
    var c = T_('Candidates').get(m.candidateId) || {};
    var v = m.vacancyId ? (T_('Vacancies').get(m.vacancyId) || {}) : null;
    return {
      kind: 'sc', evaluatorName: f.row.evaluatorName, candidate: c.fullName,
      vacancy: v ? v.title : 'Ümumi müsahibə (konkret vakansiya yoxdur)', company: v ? v.company : '',
      date: m.date, time: m.startTime, criteria: s.criteria, scale: s.scale, recommendations: RECOMMENDATIONS
    };
  }
  var vac = T_('Vacancies').get(f.row.vacancyId) || {};
  var rec = T_('Users').get(vac.recruiterId || f.row.recruiterId) || {};
  var team = [rec.fullName].concat(assistantsOf_(vac).map(function (id) { return (T_('Users').get(id) || {}).fullName; })).filter(Boolean);
  return { kind: 'sat', managerName: f.row.managerName, vacancy: vac.title, company: vac.company, recruiter: team.join(', ') };
}

function publicSubmit_(d) {
  resetCache_();
  var f = findByToken_(d.token);
  if (!f) throw new Error('Link etibarsızdır və ya ləğv edilib.');
  if (f.row.status === SUBMITTED) throw new Error('Bu qiymətləndirmə artıq təhvil verilib.');
  if (linkExpired_(f.row)) throw new Error('Linkin müddəti bitib.');
  if (f.kind === 'sc') {
    var r = validateScores_(d.scores, getSettings_());
    if (RECOMMENDATIONS.indexOf(d.recommendation) < 0) throw new Error('Tövsiyənizi seçin.');
    T_('Scorecards').update(f.row.id, { scores: JSON.stringify(r.scores), average: r.average, recommendation: d.recommendation, comment: String(d.comment || '').slice(0, 3000), status: SUBMITTED, submittedAt: nowIso_() });
    audit_({ name: f.row.evaluatorName + ' (link)' }, 'Qiymətləndirmə linklə təhvil verildi', 'Scorecards', f.row.id, r.average);
  } else {
    var score = parseInt(d.score, 10);
    if (!(score >= 1 && score <= 5)) throw new Error('1–5 arası qiymət seçin.');
    T_('Satisfaction').update(f.row.id, { score: score, comment: String(d.comment || '').slice(0, 3000), status: SUBMITTED, submittedAt: nowIso_() });
    audit_({ name: f.row.managerName + ' (link)' }, 'Rəhbər məmnuniyyəti təhvil verildi', 'Satisfaction', f.row.id, score);
  }
  return { ok: true };
}

/* ======================= PERFORMANS ======================= */

function performanceAction_(ctx, d) {
  var s = getSettings_();
  var from = isDate_(d.from) ? d.from : todayStr_().slice(0, 8) + '01';
  var to = isDate_(d.to) ? d.to : todayStr_();
  var users = T_('Users').all();
  var ids;
  if (isAdmin_(ctx)) ids = users.filter(function (u) { return u.role !== 'admin'; }).map(function (u) { return u.id; });
  else ids = [ctx.user.id];
  var data = {
    vacancies: T_('Vacancies').all(), applications: T_('Applications').all(), interviews: T_('Interviews').all(),
    candidates: T_('Candidates').all(), satisfaction: T_('Satisfaction').all(), users: users
  };
  return computePerformance_(data, s, { from: from, to: to, today: todayStr_(), recruiterIds: ids, company: d.company || '', includeTeam: true });
}

function clamp100_(x) { return Math.max(0, Math.min(100, x)); }
function round1_(x) { return x === null || x === undefined ? null : Math.round(x * 10) / 10; }
function avg_(arr) { if (!arr.length) return null; var s = 0; arr.forEach(function (x) { s += x; }); return s / arr.length; }

/**
 * Saf funksiya (testlərdə də istifadə olunur).
 * Vakansiya nəticələri komanda üzvləri arasında paylanır: əsas recruiter 100%, köməkçi — assistantShare%.
 * Müsahibə göstəriciləri (gəlməmə, vaxtında yazma, say) müsahibəni aparan recruiterə yazılır.
 */
function computePerformance_(data, s, opt) {
  var from = opt.from, to = opt.to, today = opt.today || to;
  var W = s.weights, TG = s.targets;
  var aw = Math.max(0, Math.min(100, +s.assistantShare || 0)) / 100;
  var usersById = {}; data.users.forEach(function (u) { usersById[u.id] = u; });
  var candById = {}; data.candidates.forEach(function (c) { candById[c.id] = c; });
  var vacById = {}; data.vacancies.forEach(function (v) { vacById[v.id] = v; });

  function shareOf(v, rid) {
    if (rid === 'TEAM') return 1;
    if (v.recruiterId === rid) return 1;
    return parseList_(v.assistants).indexOf(rid) >= 0 ? aw : 0;
  }
  function wavg(items) { // [{w, x}]
    var sw = 0, sx = 0;
    items.forEach(function (i) { sw += i.w; sx += i.w * i.x; });
    return sw > 0 ? sx / sw : null;
  }

  function forRecruiter(rid, rFrom, rTo) {
    var V = data.vacancies.filter(function (v) { return (!opt.company || v.company === opt.company) && shareOf(v, rid) > 0; });
    var sh = {}; V.forEach(function (v) { sh[v.id] = shareOf(v, rid); });
    var A = data.applications.filter(function (a) { return sh[a.vacancyId] > 0; });
    var M = data.interviews.filter(function (m) {
      if (rid !== 'TEAM' && m.recruiterId !== rid) return false;
      if (opt.company) { var vv = vacById[m.vacancyId]; return vv && vv.company === opt.company; }
      return true;
    });
    var SAT = data.satisfaction.filter(function (x) { return sh[x.vacancyId] > 0 && x.status === SUBMITTED; });

    function deadlineOf(v) {
      if (isDate_(v.deadline)) return v.deadline;
      var td = s.targetDays[v.difficulty] || s.targetDays['Orta'] || 30;
      return isDate_(v.openedAt) ? addDays_(v.openedAt, td) : '';
    }
    function fillDateOf(v) {
      var best = '';
      data.applications.forEach(function (a) {
        if (a.vacancyId === v.id && a.stage === 'İşə qəbul') {
          var dd = isDate_(a.offerResponseDate) ? a.offerResponseDate : a.hireDate;
          if (isDate_(dd) && dd > best) best = dd;
        }
      });
      return best || v.closedAt;
    }
    var metrics = {};
    function pct(items, target, lowerBetter, unit) {
      if (!items.length) return { n: 0 };
      var val = wavg(items);
      var score = lowerBetter ? (val <= target ? 100 : clamp100_(target / val * 100)) : clamp100_(val / target * 100);
      return { n: items.length, value: val, score: score, unit: unit || '%' };
    }

    var closed = V.filter(function (v) { return v.status === 'Bağlandı' && inRange_(v.closedAt, rFrom, rTo); });
    var p1 = [], p2s = [], p2d = [];
    closed.forEach(function (v) {
      var w = sh[v.id], fd = fillDateOf(v), dl = deadlineOf(v);
      p1.push({ w: w, x: (isDate_(fd) && isDate_(dl) && fd <= dl) ? 100 : 0 });
      var eff = daysBetween_(v.openedAt, fd);
      if (eff !== null) {
        eff = Math.max(0, eff - (parseInt(v.pausedDays, 10) || 0));
        var target = s.targetDays[v.difficulty] || s.targetDays['Orta'] || 30;
        p2d.push({ w: w, x: eff });
        p2s.push({ w: w, x: eff <= target ? 100 : clamp100_(target / eff * 100) });
      }
    });
    metrics.P1 = pct(p1, TG.P1);
    metrics.P2 = p2s.length ? { n: p2s.length, value: wavg(p2d), score: wavg(p2s), unit: 'gün' } : { n: 0 };

    var offers = A.filter(function (a) { return (a.offerResponse === 'Qəbul etdi' || a.offerResponse === 'İmtina etdi') && inRange_(a.offerResponseDate, rFrom, rTo); });
    metrics.P3 = pct(offers.map(function (a) { return { w: sh[a.vacancyId], x: a.offerResponse === 'Qəbul etdi' ? 100 : 0 }; }), TG.P3);

    var prob = A.filter(function (a) { return (a.probationResult === 'Keçdi' || a.probationResult === 'Keçmədi') && inRange_(a.probationEnd, rFrom, rTo); });
    metrics.P4 = pct(prob.map(function (a) { return { w: sh[a.vacancyId], x: a.probationResult === 'Keçdi' ? 100 : 0 }; }), TG.P4);

    var satIn = SAT.filter(function (x) { return inRange_(toDay_(x.submittedAt), rFrom, rTo); });
    metrics.P5 = pct(satIn.map(function (x) { return { w: sh[x.vacancyId], x: +x.score }; }), TG.P5, false, '/5');

    var Mp = M.filter(function (m) { return inRange_(m.date, rFrom, rTo); });
    var withAtt = Mp.filter(function (m) { return m.attendance === 'İştirak edib' || m.attendance === 'İştirak etməyib'; });
    var noShow = withAtt.filter(function (m) { return m.attendance === 'İştirak etməyib'; }).length;
    metrics.P6 = pct(withAtt.map(function (m) { return { w: 1, x: m.attendance === 'İştirak etməyib' ? 100 : 0 }; }), TG.P6, true);

    var lim = parseInt(s.timelyEntryDays, 10); if (isNaN(lim)) lim = 1;
    var p7 = [];
    Mp.filter(function (m) { return m.date <= today && !(m.vacancyId && isHistorical_(vacById[m.vacancyId])); }).forEach(function (m) {
      var entered = toDay_(m.resultEnteredAt);
      if (entered) p7.push({ w: 1, x: daysBetween_(m.date, entered) <= lim ? 100 : 0 });
      else if (daysBetween_(m.date, today) > lim) p7.push({ w: 1, x: 0 });
    });
    metrics.P7 = pct(p7, TG.P7);

    var assess = V.filter(function (v) {
      if (v.status === 'Ləğv edildi') return false;
      var dl = deadlineOf(v);
      return (inRange_(dl, rFrom, rTo) && dl <= today) || (v.status === 'Bağlandı' && inRange_(v.closedAt, rFrom, rTo));
    });
    metrics.P8 = pct(assess.map(function (v) { return { w: sh[v.id], x: v.status === 'Bağlandı' ? 100 : 0 }; }), TG.P8);

    var wSum = 0, sSum = 0, withData = 0;
    Object.keys(W).forEach(function (k) {
      var mt = metrics[k];
      if (mt && mt.n > 0 && mt.score !== undefined && mt.score !== null) { wSum += +W[k]; sSum += +W[k] * mt.score; withData++; }
      if (mt) { if (mt.value !== undefined) mt.value = round1_(mt.value); if (mt.score !== undefined) mt.score = round1_(mt.score); mt.weight = +W[k]; }
    });
    var minInt = parseInt(s.minInterviews, 10) || 0;
    var enough = (withAtt.length >= minInt || closed.length >= 1) && withData >= 2 && wSum > 0;
    var total = enough ? round1_(sSum / wSum) : null;

    var attended = Mp.filter(function (m) { return m.attendance === 'İştirak edib'; });
    var minutes = 0, timed = 0;
    attended.forEach(function (m) {
      var a1 = minutesOf_(m.startTime), b1 = minutesOf_(m.endTime);
      if (a1 !== null && b1 !== null && b1 > a1) { minutes += b1 - a1; timed++; }
    });
    var hires = A.filter(function (a) { return a.stage === 'İşə qəbul' && inRange_(a.hireDate, rFrom, rTo); });
    var Ap = A.filter(function (a) { return inRange_(toDay_(a.createdAt), rFrom, rTo); });
    var funnel = STAGES.slice(0, 7).map(function (st, idx) {
      var cnt = Ap.filter(function (a) {
        if (idx === 0) return true;
        return parseList_(a.stageHistory).some(function (x) { return STAGES.indexOf(x.stage) >= idx && x.stage !== 'İmtina'; });
      }).length;
      return { stage: st, count: cnt };
    });
    var sources = {};
    function srcRow(a) { var k = (candById[a.candidateId] || {}).source || 'Qeyd olunmayıb'; sources[k] = sources[k] || { source: k, applications: 0, hires: 0 }; return sources[k]; }
    Ap.forEach(function (a) { srcRow(a).applications++; });
    hires.forEach(function (a) { srcRow(a).hires++; });
    var rejectReasons = {};
    A.filter(function (a) { return a.stage === 'İmtina' && inRange_(toDay_(a.stageChangedAt), rFrom, rTo); }).forEach(function (a) {
      var key = (a.rejectBy === 'Biz' ? 'Şirkət' : 'Namizəd') + ': ' + (a.rejectReason || '?');
      rejectReasons[key] = (rejectReasons[key] || 0) + 1;
    });
    var active = V.filter(function (v) { return v.status === 'Açıq' || v.status === 'Dayandırılıb'; });
    return {
      metrics: metrics, total: total, enough: enough,
      info: {
        activeVacancies: active.length,
        activeMain: rid === 'TEAM' ? active.length : active.filter(function (v) { return v.recruiterId === rid; }).length,
        activeAssist: rid === 'TEAM' ? 0 : active.filter(function (v) { return v.recruiterId !== rid; }).length,
        newVacancies: V.filter(function (v) { return inRange_(v.openedAt, rFrom, rTo); }).length,
        applicantsTotal: V.filter(function (v) { return inRange_(v.openedAt, rFrom, rTo); }).reduce(function (sum, v) {
          var recs = data.applications.filter(function (a) { return a.vacancyId === v.id; }).length;
          return sum + Math.max(parseInt(v.applicantsTotal, 10) || 0, recs);
        }, 0),
        closedVacancies: closed.length,
        interviews: Mp.length, attended: attended.length, noShows: noShow,
        generalInterviews: Mp.filter(function (m) { return !m.vacancyId; }).length,
        totalMinutes: minutes, avgMinutes: timed ? Math.round(minutes / timed) : null,
        hires: hires.length, interviewsPerHire: hires.length ? round1_(attended.length / hires.length) : null,
        funnel: funnel,
        sources: Object.keys(sources).map(function (k) { return sources[k]; }).sort(function (a, b) { return b.hires - a.hires || b.applications - a.applications; }),
        rejectReasons: Object.keys(rejectReasons).map(function (k) { return { reason: k, count: rejectReasons[k] }; }).sort(function (a, b) { return b.count - a.count; })
      }
    };
  }

  var months = [];
  var base = to.slice(0, 7) + '-01';
  for (var i = 11; i >= 0; i--) {
    var start = addMonths_(base, -i);
    months.push({ label: start.slice(0, 7), from: start, to: addDays_(addMonths_(start, 1), -1) });
  }
  function build(rid, name) {
    var r = forRecruiter(rid, from, to);
    r.recruiterId = rid; r.name = name;
    r.trend = months.map(function (mo) { var x = forRecruiter(rid, mo.from, mo.to); return { month: mo.label, total: x.total, hires: x.info.hires, interviews: x.info.interviews, applicants: x.info.applicantsTotal, closed: x.info.closedVacancies }; });
    return r;
  }
  var rows = opt.recruiterIds.map(function (rid) {
    var u = usersById[rid] || { fullName: rid };
    var r = build(rid, u.fullName);
    r.active = u.active === 'true';
    r.role = u.role;
    return r;
  }).filter(function (r) {
    var hasData = r.info.activeVacancies || r.info.interviews || r.info.closedVacancies;
    if (r.role === 'admin') return false;
    return hasData || r.active || opt.recruiterIds.length === 1;
  });
  rows.sort(function (a, b) { return (b.total === null ? -1 : b.total) - (a.total === null ? -1 : a.total); });
  var team = opt.includeTeam ? build('TEAM', 'Komanda üzrə ümumi') : null;
  return { from: from, to: to, rows: rows, team: team, weights: W, targets: s.targets, assistantShare: s.assistantShare };
}

/* ======================= QURAŞDIRMA (redaktordan işə salın) ======================= */

/** Bir dəfə işə salın: baza vərəqlərini yaradır və admin istifadəçi açır. */
function platformaQur() {
  Object.keys(SCHEMA).forEach(function (name) { sheet_(name, true); });
  resetCache_();
  upgradeSchema_();
  var users = T_('Users');
  var out = 'Baza hazırdır.';
  if (!users.all().length) {
    var pw = randomPassword_();
    var salt = newSalt_();
    users.insert({ id: 'U-0001', username: 'admin', fullName: 'Administrator', role: 'admin', salt: salt, hash: hash_(pw, salt), active: 'true', mustChange: 'true', failedCount: 0, lockedUntil: '', createdAt: nowIso_(), tokensValidAfter: '' });
    out += '\nAdmin istifadəçi adı: admin\nMüvəqqəti parol: ' + pw + '\n(İlk girişdə parolu dəyişməyiniz istəniləcək.)';
  }
  try { CacheService.getScriptCache().remove('schema_v'); } catch (e) { /* */ }
  Logger.log(out);
  try { SpreadsheetApp.getUi().alert(out); } catch (e) { /* UI olmaya bilər */ }
  return out;
}

/** Admin parolunu unutduqda redaktordan işə salın. */
function adminParolunuSifirla() {
  resetCache_();
  var u = T_('Users').find(function (r) { return r.role === 'admin' && r.active === 'true'; });
  if (!u) throw new Error('Aktiv admin tapılmadı.');
  var pw = randomPassword_();
  setPassword_(u.id, pw, true);
  var msg = 'İstifadəçi: ' + u.username + '\nYeni müvəqqəti parol: ' + pw;
  Logger.log(msg);
  return msg;
}

/** Köhnə "Vakansiyalar bazası" və "Müsahibələr bazası" vərəqlərindən məlumatları köçürür. */
function kohneMelumatlariKocur() {
  resetCache_();
  var ss = ss_();
  var ctx = { user: T_('Users').find(function (r) { return r.role === 'admin'; }) };
  var log = [];
  function oldDate(v) {
    if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
    var m = String(v || '').trim().match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})$/);
    if (!m) return '';
    var y = m[3].length === 2 ? '20' + m[3] : m[3];
    return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  function oldTime(v) {
    if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz_(), 'HH:mm');
    var m = String(v || '').match(/(\d{1,2}):(\d{2})/);
    return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
  }
  function firstNum(v) { var m = String(v || '').replace(/\s/g, '').match(/\d+/g); return m ? +m[m.length - 1] : ''; }
  function userByName(name) {
    name = String(name || '').trim();
    if (!name) return ctx.user;
    var u = T_('Users').find(function (r) { return r.fullName.trim().toLowerCase() === name.toLowerCase(); });
    if (u) return u;
    var base = name.split(/\s+/).slice(0, 2).join('.').toLowerCase()
      .replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/[^a-z0-9.]/g, '');
    var uname = base || ('user' + Date.now());
    var i = 1; while (T_('Users').find(function (r) { return r.username === uname; })) uname = base + (++i);
    var salt = newSalt_();
    var id = T_('Users').nextId();
    T_('Users').insert({ id: id, username: uname, fullName: name, role: 'recruiter', salt: salt, hash: hash_(randomPassword_(), salt), active: 'true', mustChange: 'true', failedCount: 0, lockedUntil: '', createdAt: nowIso_(), tokensValidAfter: '' });
    log.push('Yeni istifadəçi: ' + name + ' (' + uname + ') — parolu Admin bölməsindən təyin edin.');
    return T_('Users').get(id);
  }
  var vsh = ss.getSheetByName('Vakansiyalar bazası');
  var vacByTitle = {};
  if (vsh && vsh.getLastRow() > 1) {
    vsh.getRange(2, 1, vsh.getLastRow() - 1, 10).getValues().forEach(function (r) {
      if (!r[5]) return;
      var rec = userByName(r[4]);
      var id = T_('Vacancies').nextId();
      var nums = (String(r[6] || '').replace(/\s/g, '').match(/\d+/g) || []).map(Number);
      T_('Vacancies').insert({
        id: id, company: r[1], department: r[2], hiringManager: r[3], recruiterId: rec.id, assistants: '[]', hasTask: 'true', title: String(r[5]).trim(), headcount: 1,
        salaryMin: nums.length ? nums[0] : '', salaryMax: nums.length ? nums[nums.length - 1] : '', difficulty: 'Orta', priority: 'Normal', minScore: '',
        openedAt: oldDate(r[9]) || todayStr_(), deadline: oldDate(r[7]), status: 'Açıq', pausedSince: '', pausedDays: 0, closedAt: '', note: r[8] || '',
        createdAt: nowIso_(), createdBy: ctx.user.id, updatedAt: nowIso_()
      });
      vacByTitle[String(r[5]).trim().toLowerCase() + '|' + String(r[1]).trim().toLowerCase()] = id;
      log.push('Vakansiya: ' + r[5] + ' → ' + id);
    });
  }
  var msh = ss.getSheetByName('Müsahibələr bazası');
  if (msh && msh.getLastRow() > 1) {
    msh.getRange(2, 1, msh.getLastRow() - 1, 24).getValues().forEach(function (r) {
      var candName = String(r[8] || '').trim();
      if (!candName || !r[5]) return;
      var key = String(r[5]).trim().toLowerCase() + '|' + String(r[1]).trim().toLowerCase();
      var vid = vacByTitle[key];
      var rec = userByName(String(r[3]).split(/[;,]/)[0]);
      if (!vid) {
        vid = T_('Vacancies').nextId();
        T_('Vacancies').insert({ id: vid, company: r[1], department: '', hiringManager: String(r[4] || '').split(/[;,]/)[0], recruiterId: rec.id, assistants: '[]', hasTask: 'true', title: String(r[5]).trim(), headcount: 1, salaryMin: '', salaryMax: firstNum(r[6]), difficulty: 'Orta', priority: 'Normal', minScore: '', openedAt: oldDate(r[11]) || todayStr_(), deadline: '', status: 'Açıq', pausedSince: '', pausedDays: 0, closedAt: '', note: 'Köhnə müsahibə bazasından yaradıldı', createdAt: nowIso_(), createdBy: ctx.user.id, updatedAt: nowIso_() });
        vacByTitle[key] = vid;
        log.push('Vakansiya (müsahibədən): ' + r[5] + ' → ' + vid);
      }
      var cand = T_('Candidates').find(function (c) { return c.fullName.trim().toLowerCase() === candName.toLowerCase(); });
      if (!cand) {
        cand = T_('Candidates').insert({ id: T_('Candidates').nextId(), fullName: candName, phone: '', email: '', cvUrl: '', source: r[13] || '', sourceNote: r[14] || '', salaryExpectation: firstNum(r[7]), note: '', createdAt: nowIso_(), createdBy: ctx.user.id });
      }
      var app = T_('Applications').find(function (a) { return a.vacancyId === vid && a.candidateId === cand.id; });
      var mDate = oldDate(r[11]);
      var now = nowIso_();
      if (!app) {
        var hiredStatus = String(r[22] || '');
        var stage = /qəbul edildi/i.test(hiredStatus) ? 'İşə qəbul' : (/uyğun görülmədi/i.test(hiredStatus) || r[20] === 'Bəyənilmədi' || r[15] === 'İştirak etməyib') ? 'İmtina' : 'Müsahibə';
        var hireDate = oldDate(r[23]);
        app = T_('Applications').insert({
          id: T_('Applications').nextId(), vacancyId: vid, candidateId: cand.id, recruiterId: rec.id, stage: stage, stageChangedAt: now,
          stageHistory: JSON.stringify([{ stage: 'Müsahibə', at: now, by: ctx.user.id }].concat(stage !== 'Müsahibə' ? [{ stage: stage, at: now, by: ctx.user.id }] : [])),
          rejectBy: stage === 'İmtina' ? (r[15] === 'İştirak etməyib' ? 'Namizəd' : 'Biz') : '',
          rejectReason: stage === 'İmtina' ? (r[15] === 'İştirak etməyib' ? 'Əlaqə saxlamadı' : 'Peşəkar bilik kifayət deyil') : '',
          offerDate: stage === 'İşə qəbul' ? (hireDate || mDate) : '', offerSalary: stage === 'İşə qəbul' ? firstNum(r[7]) : '',
          offerResponse: stage === 'İşə qəbul' ? 'Qəbul etdi' : '', offerResponseDate: stage === 'İşə qəbul' ? (hireDate || mDate) : '',
          offerDeclineReason: '', hireDate: stage === 'İşə qəbul' ? (hireDate || mDate) : '',
          probationEnd: stage === 'İşə qəbul' && (hireDate || mDate) ? addMonths_(hireDate || mDate, 3) : '', probationResult: '', probationNote: '',
          createdAt: now, updatedAt: now
        });
      }
      var mid = T_('Interviews').nextId();
      T_('Interviews').insert({
        id: mid, applicationId: app.id, vacancyId: vid, candidateId: cand.id, recruiterId: rec.id,
        type: r[2], format: r[17], date: mDate, startTime: oldTime(r[12]), endTime: oldTime(r[18]),
        participantsHR: r[3], participantsManagers: r[4], taskType: r[9], taskResult: r[10],
        attendance: r[15], absenceReason: r[16] || (r[15] === 'İştirak etməyib' ? 'Digər' : ''), comment: r[19], result: r[20],
        createdAt: now, resultEnteredAt: r[15] ? (oldDate(r[21]) || now) : '', createdBy: ctx.user.id
      });
      log.push('Müsahibə: ' + candName + ' → ' + mid);
    });
  }
  var msg = 'Köçürmə tamamlandı.\n' + log.join('\n');
  Logger.log(msg);
  return msg;
}
