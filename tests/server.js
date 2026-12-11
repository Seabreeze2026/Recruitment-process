// Lokal sınaq serveri: statik faylları və Apps Script API simulyasiyasını işlədir.
// İstifadə: node tests/server.js  →  http://localhost:8080/?api=/api
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createEnv } = require('./gas-mock');

const ROOT = path.join(__dirname, '..');
const env = createEnv();
const { call, sandbox } = env;

// Nümunə məlumatlar
const out = sandbox.platformaQur();
const tmp = out.match(/Müvəqqəti parol: (\S+)/)[1];
const must = (r) => { if (!r.ok) throw new Error(r.error); return r.data; };
let tok = must(call('login', { username: 'admin', password: tmp })).token;
must(call('changePassword', { oldPassword: tmp, newPassword: 'Admin2026' }, tok));
const users = [['sebnem', 'Rzayeva Şəbnəm Məhərrəm qızı'], ['nesibe', 'Məmmədova Nəsibə Elxan qızı'], ['emiliya', 'Abdulayeva Emiliya Abdulovna']];
const ids = {};
users.forEach(([u, n]) => {
  const r = must(call('saveUser', { username: u, fullName: n, role: 'recruiter', password: 'Test2026' }, tok));
  ids[u] = r.bundle.users.find(x => x.username === u).id;
});
if (process.env.SEED !== '0') {
  const t = sandbox.todayStr_();
  const ago = n => sandbox.addDays_(t, -n);
  const asUser = (u) => must(call('login', { username: u, password: 'Test2026' })).token;
  const s = asUser('sebnem'), n = asUser('nesibe'), e = asUser('emiliya');
  const path_ = (id, stages, tk, last) => { stages.forEach(st => must(call('updateApplication', { id, stage: st }, tk))); if (last) must(call('updateApplication', Object.assign({ id }, last), tk)); };
  const FLOW = ['İlkin söhbət', 'Müsahibə', 'Tapşırıq', 'Final'];
  const v1 = must(call('saveVacancy', { title: 'Call-operatoru', company: 'NARDARAN INVEST MMC', department: 'Müştəri xidmətləri', hiringManager: 'Rüstəm Alışov', openedAt: ago(35), deadline: ago(5), salaryMin: 900, salaryMax: 1000, headcount: 2, difficulty: 'Asan', recruiterId: ids.sebnem, assistants: [ids.nesibe] }, s)).id;
  const v2 = must(call('saveVacancy', { title: 'Backend developer', company: 'SeaBreeze Construction MMC', department: 'İT', hiringManager: 'Camal Babayev', openedAt: ago(20), deadline: sandbox.addDays_(t, 25), salaryMin: 2500, salaryMax: 3500, difficulty: 'Çətin', priority: 'Yüksək', recruiterId: ids.sebnem }, s)).id;
  const cands = [['Sadıqzadə Yasəmən', '0501112233', 'LinkedIn', 1000, v1], ['Əhmədova Zümrüd', '0702223344', 'Tövsiyə', 1000, v1], ['Mollayeva Lamiyə', '0553334455', 'LinkedIn', 950, v1], ['Axmerova Zarina', '0514445566', 'Jobsearch', 900, v1], ['Həsənov Orxan', '0505556677', 'HeadHunt', 3200, v2], ['Quliyev Tural', '0556667788', 'LinkedIn', 3000, v2]];
  const a = cands.map(([nm, p, src, sal, v]) => { const r = must(call('saveCandidate', { fullName: nm, phone: p, source: src, salaryExpectation: sal, vacancyId: v }, s)); return r.bundle.applications.find(x => x.candidateId === r.id).id; });
  const iv = (app, d, st, en, att, res, extra, tk) => must(call('saveInterview', Object.assign({ applicationId: app, type: 'Panel müsahibə (qarışıq)', format: 'Oflayn', date: d, startTime: st, endTime: en, attendance: att, result: res, participantsManagers: 'Rüstəm Alışov' }, extra || {}), tk || s)).id;
  [a[0], a[1], a[2], a[3]].forEach(x => path_(x, ['İlkin söhbət', 'Tapşırıq', 'Müsahibə'], s));
  const m1 = iv(a[0], ago(25), '14:00', '14:30', 'İştirak edib', 'Bəyənildi', { comment: 'Texniki sualları uğurla cavablandırdı.' });
  iv(a[1], ago(25), '14:30', '', 'İştirak etməyib', '', { absenceReason: 'Başqa iş tapdı', recruiterId: ids.nesibe }, n);
  const m3 = iv(a[2], ago(24), '15:00', '15:20', 'İştirak edib', 'Bəyənilmədi', { comment: 'Təcrübəsi kifayət deyil.', recruiterId: ids.nesibe }, n);
  iv(a[3], ago(2), '11:00', '');
  path_(a[4], ['İlkin söhbət', 'Tapşırıq', 'Müsahibə'], s); path_(a[5], ['İlkin söhbət'], s);
  ['Babayev Kamran', 'Əliyeva Nərmin', 'Hüseynov Fuad', 'Məmmədli Səbinə'].forEach((nm, i) => must(call('saveCandidate', { fullName: nm, phone: '05011100' + (20 + i), source: 'Jobsearch', vacancyId: v2 }, s)));
  iv(a[4], sandbox.addDays_(t, 1), '10:00', '', '', '', { participantsManagers: 'Camal Babayev' });
  iv(a[5], t, '16:00', '', '', '', { participantsManagers: 'Camal Babayev' });
  const sc = { 'Peşəkar bilik': 4, 'Təcrübə': 4, 'Ünsiyyət bacarığı': 5, 'Motivasiya': 5, 'Komanda və mədəniyyət uyğunluğu': 4 };
  must(call('saveMyScorecard', { interviewId: m1, scores: sc, recommendation: 'Tövsiyə edirəm' }, s));
  const tk = must(call('createScorecardLink', { interviewId: m1, evaluatorName: 'Rüstəm Alışov' }, s)).token;
  must(call('publicSubmit', { token: tk, scores: sc, recommendation: 'Tövsiyə edirəm', comment: 'Uyğundur' }));
  must(call('saveMyScorecard', { interviewId: m3, scores: { 'Peşəkar bilik': 2, 'Təcrübə': 2, 'Ünsiyyət bacarığı': 3, 'Motivasiya': 3, 'Komanda və mədəniyyət uyğunluğu': 3 }, recommendation: 'Tövsiyə etmirəm' }, n));
  must(call('updateApplication', { id: a[2], stage: 'İmtina', fields: { rejectBy: 'Biz', rejectReason: 'Təcrübə kifayət deyil' } }, n));
  must(call('updateApplication', { id: a[1], stage: 'İmtina', fields: { rejectBy: 'Namizəd', rejectReason: 'Başqa təklifi qəbul etdi' } }, s));
  path_(a[0], ['Final'], s, { stage: 'Təklif', fields: { offerDate: ago(22), offerSalary: 1000 } });
  must(call('updateApplication', { id: a[0], stage: 'İşə qəbul', fields: { offerResponseDate: ago(20), hireDate: ago(15) } }, s));
  // Nəsibənin bağlanmış vakansiyası (Emiliya köməkçi)
  const v3 = must(call('saveVacancy', { title: 'Resepsiyonist', company: 'BREEZE HOTEL MMC', department: 'Əməliyyatlar', hiringManager: 'Leyla Məmmədova', openedAt: ago(28), deadline: ago(3), salaryMin: 800, salaryMax: 900, difficulty: 'Orta', recruiterId: ids.nesibe, assistants: [ids.emiliya], hasTask: false }, n)).id;
  const r7 = must(call('saveCandidate', { fullName: 'Kərimova Aysel', phone: '0517778899', source: 'Şəxsi müraciət', salaryExpectation: 850, vacancyId: v3 }, n));
  const r8 = must(call('saveCandidate', { fullName: 'Rəhimov Elvin', phone: '0518889900', source: 'Jobsearch', salaryExpectation: 900, vacancyId: v3 }, e));
  const a7 = r7.bundle.applications.find(x => x.candidateId === r7.id).id, a8 = r8.bundle.applications.find(x => x.candidateId === r8.id).id;
  path_(a7, ['İlkin söhbət', 'Müsahibə'], n); path_(a8, ['İlkin söhbət', 'Müsahibə'], e);
  must(call('saveInterview', { applicationId: a7, type: 'İR əməkdaşları ilə', format: 'Onlayn', date: ago(18), startTime: '10:00', endTime: '10:25', attendance: 'İştirak edib', result: 'Bəyənildi' }, n));
  must(call('saveInterview', { applicationId: a8, recruiterId: ids.emiliya, type: 'İR əməkdaşları ilə', format: 'Onlayn', date: ago(18), startTime: '11:00', endTime: '11:20', attendance: 'İştirak edib', result: 'Qənaətbəxş' }, e));
  must(call('saveInterview', { applicationId: a8, type: 'Birbaşa struktur bölmə rəhbəri ilə', format: 'Oflayn', date: ago(15), startTime: '12:00', endTime: '12:30', attendance: 'İştirak edib', result: 'Bəyənildi' }, n));
  path_(a7, ['Final'], n, { stage: 'Təklif', fields: { offerDate: ago(14), offerSalary: 850 } });
  must(call('updateApplication', { id: a7, stage: 'İmtina', fields: { rejectBy: 'Namizəd', rejectReason: 'Ə/H uyğun gəlmədi' } }, n));
  path_(a8, ['Final'], e, { stage: 'Təklif', fields: { offerDate: ago(12), offerSalary: 900 } });
  must(call('updateApplication', { id: a8, stage: 'İşə qəbul', fields: { offerResponseDate: ago(10), hireDate: ago(7) } }, n));
  must(call('setVacancyStatus', { id: v3, status: 'Bağlandı' }, n));
  const st = must(call('createSatisfactionLink', { vacancyId: v3 }, n)).token;
  must(call('publicSubmit', { token: st, score: 4, comment: 'Yaxşı oldu' }));
  // Emiliya: vakansiyasız müsahibələr
  const g1 = must(call('saveCandidate', { fullName: 'Nağıyev Rauf', phone: '0559991122', source: 'Şəxsi müraciət' }, e)).id;
  must(call('saveInterview', { candidateId: g1, date: ago(6), startTime: '15:00', endTime: '15:30', attendance: 'İştirak edib', result: 'Qənaətbəxş' }, e));
  const g2 = must(call('saveCandidate', { fullName: 'Səfərova Günay', phone: '0559993344', source: 'Daxili müraciət' }, e)).id;
  must(call('saveInterview', { candidateId: g2, date: ago(4), startTime: '12:00', attendance: 'İştirak etməyib', absenceReason: 'Vaxt uyğun gəlmədi' }, e));
  const pend = must(call('createScorecardLink', { interviewId: m3, evaluatorName: 'Rüstəm Alışov' }, n)).token;
  fs.writeFileSync(path.join(__dirname, '.pending-token'), pend);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/api')) {
    let body = '';
    req.on('data', ch => { body += ch; });
    req.on('end', () => {
      const r = sandbox.doPost({ postData: { contents: body } });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(r.getContent());
    });
    return;
  }
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(process.env.PORT || 8080, () => console.log('Hazır: http://localhost:' + (process.env.PORT || 8080) + '/?api=/api  (admin / Admin2026; sebnem, nesibe, emiliya / Test2026)'));
