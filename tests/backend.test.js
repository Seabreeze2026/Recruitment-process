// Arxa tərəfin avtomatik testi: node tests/backend.test.js
const assert = require('assert');
const { createEnv } = require('./gas-mock');

let passed = 0;
function ok(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; }
}
function must(res) { if (!res.ok) throw new Error('Gözlənilməyən xəta: ' + res.error); return res.data; }
function fails(res, re) { assert.strictEqual(res.ok, false, 'Xəta gözlənilirdi'); if (re) assert.match(res.error, re); }

const env = createEnv();
const { call, sandbox } = env;
const today = sandbox.todayStr_();
const daysAgo = n => sandbox.addDays_(today, -n);
const step = (id, stage, tok, extra) => must(call('updateApplication', Object.assign({ id, stage }, extra || {}), tok));

console.log('Quraşdırma və giriş');
let adminPw, adminToken, recToken, rec2Token, rec3Token, recId, rec2Id, rec3Id;
ok('platformaQur bazanı yaradır və admin açır', () => {
  const out = sandbox.platformaQur();
  adminPw = out.match(/Müvəqqəti parol: (\S+)/)[1];
  assert.ok(env.ss.getSheetByName('DB_Sessions'));
  assert.strictEqual(adminPw.length, 10);
});
ok('hər dəyər apostrofla (mətn kimi) yazılır', () => {
  assert.strictEqual(sandbox.textCell_('3.6'), "'3.6");
  assert.strictEqual(sandbox.textCell_('=HYPERLINK("x")'), "'=HYPERLINK(\"x\")");
  assert.strictEqual(sandbox.textCell_(''), '');
});
ok('səhv parol rədd edilir', () => fails(call('login', { username: 'admin', password: 'yanlis' }), /səhvdir/));
ok('admin daxil olur, parolu dəyişməyə məcburdur', () => {
  const d = must(call('login', { username: 'ADMIN', password: adminPw, asAdmin: true }));
  adminToken = d.token;
  assert.strictEqual(d.user.mustChange, true);
  fails(call('saveVacancy', { title: 'x' }, adminToken), /parolunuzu dəyişməlisiniz/);
});
ok('parol dəyişir, cari sessiya qalır', () => {
  fails(call('changePassword', { oldPassword: adminPw, newPassword: 'abc' }, adminToken), /8 simvol/);
  must(call('changePassword', { oldPassword: adminPw, newPassword: 'Admin2026x' }, adminToken));
  must(call('loadAll', {}, adminToken));
});
ok('tokensiz sorğu rədd edilir', () => fails(call('loadAll', {}), /Sessiya/));

console.log('İstifadəçilər və giriş seçimləri');
ok('admin 3 recruiter yaradır (parolu özü təyin edir)', () => {
  const mk = (u, n, p) => must(call('saveUser', { username: u, fullName: n, role: 'recruiter', password: p }, adminToken));
  const a = mk('sebnem', 'Rzayeva Şəbnəm Məhərrəm qızı', 'Sebnem2026');
  assert.strictEqual(a.tempPassword, 'Sebnem2026');
  mk('nesibe', 'Məmmədova Nəsibə Elxan qızı', 'Nesibe2026');
  mk('emiliya', 'Abdulayeva Emiliya Abdulovna', 'Emiliya2026');
  const b = must(call('loadAll', {}, adminToken));
  recId = b.users.find(u => u.username === 'sebnem').id;
  rec2Id = b.users.find(u => u.username === 'nesibe').id;
  rec3Id = b.users.find(u => u.username === 'emiliya').id;
  assert.strictEqual(b.users.find(u => u.username === 'sebnem').mustChange, false);
});
ok('giriş ekranı üçün recruiter siyahısı (admin daxil deyil)', () => {
  const o = must(call('loginOptions', {}));
  assert.deepStrictEqual(o.recruiters.map(r => r.username).sort(), ['emiliya', 'nesibe', 'sebnem']);
  assert.ok(!('hash' in o.recruiters[0]));
});
ok('recruiter admin bölməsindən daxil ola bilmir', () => fails(call('login', { username: 'sebnem', password: 'Sebnem2026', asAdmin: true }), /admin deyil/));
ok('recruiterlər daxil olur ("Məni xatırla")', () => {
  const l = must(call('login', { username: 'sebnem', password: 'Sebnem2026', remember: true }));
  recToken = l.token;
  assert.ok(new Date(l.expiresAt) - Date.now() > 29 * 86400000);
  rec2Token = must(call('login', { username: 'nesibe', password: 'Nesibe2026' })).token;
  rec3Token = must(call('login', { username: 'emiliya', password: 'Emiliya2026' })).token;
});
ok('sessiya keş silinsə də işləyir (Sheet-də saxlanılır)', () => {
  env.cache.clear();
  must(call('loadAll', {}, recToken));
});
ok('vaxtı keçmiş sessiya rədd edilir', () => {
  const th = sandbox.sha256_(rec3Token);
  sandbox.resetCache_();
  sandbox.T_('Sessions').update(th, { expiresAt: new Date(Date.now() - 1000).toISOString() });
  env.cache.clear();
  fails(call('loadAll', {}, rec3Token), /Sessiya bitib/);
  rec3Token = must(call('login', { username: 'emiliya', password: 'Emiliya2026' })).token;
});
ok('parol sıfırlananda köhnə sessiyalar bağlanır', () => {
  const t1 = must(call('login', { username: 'nesibe', password: 'Nesibe2026' })).token;
  const r = must(call('resetPassword', { id: rec2Id, password: 'Nesibe2027' }, adminToken));
  assert.strictEqual(r.tempPassword, 'Nesibe2027');
  fails(call('loadAll', {}, t1), /Sessiya bitib/);
  rec2Token = must(call('login', { username: 'nesibe', password: 'Nesibe2027' })).token;
});
ok('çıxış sessiyanı bağlayır', () => {
  const t = must(call('login', { username: 'nesibe', password: 'Nesibe2027' })).token;
  must(call('logout', {}, t));
  fails(call('loadAll', {}, t), /Sessiya/);
});
ok('5 səhv cəhddən sonra bloklanır, sıfırlama bloku açır', () => {
  for (let i = 0; i < 5; i++) call('login', { username: 'emiliya', password: 'yanlis' + i });
  fails(call('login', { username: 'emiliya', password: 'Emiliya2026' }), /bloklanıb/);
  must(call('resetPassword', { id: rec3Id, password: 'Emiliya2026' }, adminToken));
  rec3Token = must(call('login', { username: 'emiliya', password: 'Emiliya2026' })).token;
});

console.log('Komanda (əsas və köməkçi recruiter)');
let vId, cId, aId, mId;
ok('vakansiya: əsas Şəbnəm, köməkçi Nəsibə', () => {
  fails(call('saveVacancy', { title: 'X', company: 'NARDARAN INVEST MMC', openedAt: daysAgo(20), recruiterId: rec3Id }, recToken), /komandasında/);
  const d = must(call('saveVacancy', { title: 'Call-operatoru', company: 'NARDARAN INVEST MMC', department: 'İT', hiringManager: 'Rüstəm Alışov', openedAt: daysAgo(20), deadline: sandbox.addDays_(today, 10), salaryMin: 900, salaryMax: 1000, headcount: 1, difficulty: 'Asan', recruiterId: recId, assistants: [rec2Id, recId, 'U-9999'] }, recToken));
  vId = d.id;
  const v = d.bundle.vacancies.find(x => x.id === vId);
  assert.deepStrictEqual(JSON.parse(v.assistants), [rec2Id]);
  assert.strictEqual(v.hasTask, 'true');
});
ok('köməkçi vakansiyanı görür, amma dəyişə bilmir; kənar recruiter görmür', () => {
  assert.strictEqual(must(call('loadAll', {}, rec2Token)).vacancies.length, 1);
  fails(call('saveVacancy', { id: vId, title: 'Hack', company: 'X', openedAt: today, recruiterId: recId }, rec2Token), /əsas recruiter/);
  fails(call('setVacancyStatus', { id: vId, status: 'Ləğv edildi' }, rec2Token), /əsas recruiter/);
  assert.strictEqual(must(call('loadAll', {}, rec3Token)).vacancies.length, 0);
});
ok('namizəd yaradılarkən birbaşa vakansiyaya bağlanır (köməkçi tərəfindən)', () => {
  const d = must(call('saveCandidate', { fullName: 'Sadıqzadə Yasəmən', phone: '+994 50 123 45 67', email: 'Yasemen@mail.az', source: 'LinkedIn', salaryExpectation: '1000', vacancyId: vId }, rec2Token));
  cId = d.id;
  const app = d.bundle.applications.find(a => a.candidateId === cId);
  assert.ok(app); aId = app.id;
  assert.strictEqual(app.stage, 'Müraciət');
});
ok('kənar recruiter vakansiyaya namizəd bağlaya bilmir və namizəd yaranmır', () => {
  const before = must(call('loadAll', {}, rec3Token)).candidates.length;
  fails(call('saveCandidate', { fullName: 'Test', phone: '0559990000', vacancyId: vId }, rec3Token), /icazəniz yoxdur/);
  assert.strictEqual(must(call('loadAll', {}, rec3Token)).candidates.length, before);
});
ok('dublikat telefon və email aşkarlanır', () => {
  fails(call('saveCandidate', { fullName: 'Y. Sadıqzadə', phone: '050-123-45-67' }, rec3Token), /^DUPLICATE:N-0001/);
  fails(call('saveCandidate', { fullName: 'Başqa', email: 'yasemen@mail.az' }, recToken), /DUPLICATE/);
});

console.log('Mərhələlər ardıcıl keçilir');
ok('mərhələ atlamaq olmur', () => fails(call('updateApplication', { id: aId, stage: 'Müsahibə' }, recToken), /ardıcıl.*İlkin söhbət/));
ok('növbəti mərhələyə keçid (tapşırıq müsahibədən əvvəl)', () => { step(aId, 'İlkin söhbət', recToken); fails(call('updateApplication', { id: aId, stage: 'Müsahibə' }, recToken), /Növbəti mərhələ: "Tapşırıq"/); step(aId, 'Tapşırıq', rec2Token); step(aId, 'Müsahibə', rec2Token); });
ok('geri qaytarmaq yalnız təsdiqlə', () => {
  fails(call('updateApplication', { id: aId, stage: 'Müraciət' }, recToken), /təsdiq/);
  const b = step(aId, 'Tapşırıq', recToken, { back: true }).bundle;
  const h = JSON.parse(b.applications.find(a => a.id === aId).stageHistory);
  assert.strictEqual(h[h.length - 1].kind, 'back');
  step(aId, 'Müsahibə', recToken);
});
ok('tapşırıq mərhələsi olmayan vakansiyada "Final" növbətidir', () => {
  const v2 = must(call('saveVacancy', { title: 'Sürücü', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(5), hasTask: false }, recToken)).id;
  const c = must(call('saveCandidate', { fullName: 'Quliyev Tural', phone: '0556667788', vacancyId: v2 }, recToken));
  const a = c.bundle.applications.find(x => x.candidateId === c.id).id;
  step(a, 'İlkin söhbət', recToken); step(a, 'Müsahibə', recToken);
  fails(call('updateApplication', { id: a, stage: 'Tapşırıq' }, recToken), /mərhələsi yoxdur/);
  step(a, 'Final', recToken);
});

console.log('Müsahibə və qiymətləndirmə');
ok('müsahibə: aparan şəxs komandada olmalıdır', () => {
  fails(call('saveInterview', { applicationId: aId, recruiterId: rec3Id, date: daysAgo(10), startTime: '14:00' }, recToken), /komandasında/);
});
ok('köməkçi müsahibə aparır (mərhələ avtomatik dəyişmir)', () => {
  const d = must(call('saveInterview', { applicationId: aId, recruiterId: rec2Id, type: 'Panel müsahibə (qarışıq)', format: 'Oflayn', date: daysAgo(10), startTime: '14:00', endTime: '14:40', attendance: 'İştirak edib', result: 'Bəyənildi' }, rec2Token));
  mId = d.id;
  assert.strictEqual(d.bundle.interviews.find(m => m.id === mId).recruiterId, rec2Id);
  assert.strictEqual(d.bundle.applications.find(a => a.id === aId).stage, 'Müsahibə');
});
let token;
ok('recruiter kartı + rəhbər linki; ortalama rəqəm kimi qalır', () => {
  const scores = { 'Peşəkar bilik': 4, 'Təcrübə': 4, 'Ünsiyyət bacarığı': 3, 'Motivasiya': 3, 'Komanda və mədəniyyət uyğunluğu': 4 };
  must(call('saveMyScorecard', { interviewId: mId, scores, recommendation: 'Tövsiyə edirəm' }, rec2Token));
  token = must(call('createScorecardLink', { interviewId: mId, evaluatorName: 'Rüstəm Alışov' }, recToken)).token;
  const b = must(call('loadAll', {}, rec2Token));
  assert.strictEqual(b.scorecards.find(s => s.userId === rec2Id).average, '3.6');
});
ok('rəhbər linklə qiymət verir', () => {
  const f = must(call('publicForm', { token }));
  assert.strictEqual(f.candidate, 'Sadıqzadə Yasəmən');
  must(call('publicSubmit', { token, scores: { 'Peşəkar bilik': 5, 'Təcrübə': 4, 'Ünsiyyət bacarığı': 4, 'Motivasiya': 5, 'Komanda və mədəniyyət uyğunluğu': 4 }, recommendation: 'Tövsiyə edirəm' }));
  fails(call('publicSubmit', { token, scores: {}, recommendation: 'x' }), /artıq/);
});
ok('kor qiymətləndirmə qalır', () => {
  must(call('createScorecardLink', { interviewId: mId, evaluatorName: 'Camal Babayev' }, recToken));
  const b = must(call('loadAll', {}, rec2Token));
  assert.strictEqual(b.scorecards.find(s => s.evaluatorName === 'Rüstəm Alışov').hidden, true);
  const pend = b.scorecards.find(s => s.evaluatorName === 'Camal Babayev');
  must(call('cancelLink', { id: pend.id, kind: 'sc' }, rec2Token));
});
let gId;
ok('vakansiyasız (ümumi) müsahibə', () => {
  const c = must(call('saveCandidate', { fullName: 'Həsənov Orxan', phone: '0505556677', source: 'Şəxsi müraciət' }, rec3Token)).id;
  fails(call('saveInterview', { candidateId: c, recruiterId: recId, date: daysAgo(3), startTime: '10:00' }, rec3Token), /özünüz üçün/);
  const d = must(call('saveInterview', { candidateId: c, date: daysAgo(3), startTime: '10:00', endTime: '10:30', attendance: 'İştirak edib', result: 'Qənaətbəxş' }, rec3Token));
  gId = d.id;
  const m = d.bundle.interviews.find(x => x.id === gId);
  assert.strictEqual(m.vacancyId, ''); assert.strictEqual(m.recruiterId, rec3Id);
  assert.ok(!must(call('loadAll', {}, recToken)).interviews.some(x => x.id === gId), 'başqası görməməlidir');
  assert.ok(must(call('loadAll', {}, adminToken)).interviews.some(x => x.id === gId));
  const t = must(call('createScorecardLink', { interviewId: gId, evaluatorName: 'Leyla' }, rec3Token)).token;
  assert.match(must(call('publicForm', { token: t })).vacancy, /Ümumi müsahibə/);
});

console.log('Toplu mərhələ qərarı');
ok('ilkin söhbət və tapşırıq toplu keçdi/keçmədi', () => {
  const v3 = must(call('saveVacancy', { title: 'Satış meneceri', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(10) }, recToken)).id;
  const ids = ['Aaa Bbb', 'Ccc Ddd', 'Eee Fff', 'Ggg Hhh'].map((n, i) => { const c = must(call('saveCandidate', { fullName: n, phone: '05090000' + (10 + i), vacancyId: v3 }, recToken)); return c.bundle.applications.find(x => x.candidateId === c.id).id; });
  fails(call('stageReview', { vacancyId: v3, stage: 'Müsahibə', items: [{ id: ids[0], decision: 'pass' }] }, recToken), /fərdi/);
  fails(call('stageReview', { vacancyId: v3, stage: 'Müraciət', items: [{ id: ids[0], decision: 'fail' }] }, recToken), /imtina səbəbini/);
  let r = must(call('stageReview', { vacancyId: v3, stage: 'Müraciət', rejectReason: 'Təcrübə kifayət deyil', items: [{ id: ids[0], decision: 'pass' }, { id: ids[1], decision: 'pass' }, { id: ids[2], decision: 'pass' }, { id: ids[3], decision: 'fail' }] }, recToken));
  assert.strictEqual(r.passed, 3); assert.strictEqual(r.failed, 1); assert.strictEqual(r.next, 'İlkin söhbət');
  const st = (id) => r.bundle.applications.find(a => a.id === id);
  assert.strictEqual(st(ids[3]).stage, 'İmtina'); assert.strictEqual(st(ids[3]).rejectBy, 'Biz');
  r = must(call('stageReview', { vacancyId: v3, stage: 'İlkin söhbət', rejectReason: 'Digər', items: [{ id: ids[0], decision: 'pass', note: 'motivasiyalı' }, { id: ids[1], decision: 'pass' }, { id: ids[2], decision: 'fail' }] }, recToken));
  assert.strictEqual(r.bundle.applications.find(a => a.id === ids[0]).stage, 'Tapşırıq');
  assert.strictEqual(r.bundle.applications.find(a => a.id === ids[0]).stageNote, 'motivasiyalı');
  r = must(call('stageReview', { vacancyId: v3, stage: 'Tapşırıq', items: [{ id: ids[0], decision: 'pass', note: '9/10' }, { id: ids[1], decision: '', note: 'gözlənilir' }] }, recToken));
  const a0 = r.bundle.applications.find(a => a.id === ids[0]), a1 = r.bundle.applications.find(a => a.id === ids[1]);
  assert.strictEqual(a0.stage, 'Müsahibə'); assert.strictEqual(a0.taskResult, '9/10');
  assert.strictEqual(a1.stage, 'Tapşırıq'); assert.strictEqual(a1.taskResult, 'gözlənilir'); assert.strictEqual(r.noted, 1);
  r = must(call('stageReview', { vacancyId: v3, stage: 'Tapşırıq', items: [{ id: ids[0], decision: 'pass' }, { id: ids[1], decision: 'pass' }] }, recToken));
  assert.strictEqual(r.passed, 1); assert.strictEqual(r.skipped.length, 1);
  fails(call('stageReview', { vacancyId: v3, stage: 'Tapşırıq', items: [{ id: ids[1], decision: 'pass' }] }, rec3Token), /İcazə/);
});
ok('keçmiş vakansiyada açılışdan əvvəlki tarix qəbul olunmur', () => {
  const vh = must(call('saveVacancy', { title: 'Köhnə vakansiya', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(30), historical: true }, recToken)).id;
  const c = must(call('saveCandidate', { fullName: 'Tarix Yoxlama', phone: '0509998877' }, recToken));
  fails(call('addApplication', { vacancyId: vh, candidateId: c.id, date: daysAgo(60) }, recToken), /açılış tarixindən/);
  must(call('addApplication', { vacancyId: vh, candidateId: c.id, date: daysAgo(20) }, recToken));
});

console.log('Təklif, işə qəbul, bağlanma');
ok('təklif yalnız Final-dan sonra', () => {
  fails(call('updateApplication', { id: aId, stage: 'Təklif', fields: { offerDate: daysAgo(8), offerSalary: 1000 } }, recToken), /ardıcıl/);
  step(aId, 'Final', recToken);
  fails(call('updateApplication', { id: aId, stage: 'Təklif' }, recToken), /Təklif tarixini/);
  step(aId, 'Təklif', recToken, { fields: { offerDate: daysAgo(8), offerSalary: 1000 } });
});
ok('işə qəbul — vakansiya doldu (yalnız əsas recruiterə təklif olunur)', () => {
  const d = step(aId, 'İşə qəbul', rec2Token, { fields: { offerResponseDate: daysAgo(7), hireDate: daysAgo(5) } });
  assert.strictEqual(d.vacancyFilled, false, 'köməkçi bağlaya bilməz');
  must(call('setVacancyStatus', { id: vId, status: 'Bağlandı' }, recToken));
});
ok('bitmiş prosesi bərpa etmək təsdiq tələb edir', () => {
  fails(call('updateApplication', { id: aId, stage: 'Final' }, recToken), /prosesi bitib/);
});
ok('məmnuniyyət linki', () => {
  const t = must(call('createSatisfactionLink', { vacancyId: vId }, recToken)).token;
  const f = must(call('publicForm', { token: t }));
  assert.match(f.recruiter, /Rzayeva.*Məmmədova/);
  must(call('publicSubmit', { token: t, score: 5 }));
});
ok('təklifdən imtina və gəlməmə', () => {
  const v2 = must(call('saveVacancy', { title: 'Mühasib', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(40), deadline: daysAgo(2) }, recToken)).id;
  const c = must(call('saveCandidate', { fullName: 'Əhmədova Zümrüd', phone: '0701112233', source: 'Tövsiyə', vacancyId: v2 }, recToken));
  const a = c.bundle.applications.find(x => x.candidateId === c.id).id;
  ['İlkin söhbət', 'Tapşırıq', 'Müsahibə', 'Final'].forEach(s => step(a, s, recToken));
  step(a, 'Təklif', recToken, { fields: { offerDate: daysAgo(3), offerSalary: 1500 } });
  const b = step(a, 'İmtina', recToken, { fields: { rejectBy: 'Namizəd', rejectReason: 'Ə/H uyğun gəlmədi' } }).bundle;
  assert.strictEqual(b.applications.find(x => x.id === a).offerResponse, 'İmtina etdi');
  const c2 = must(call('saveCandidate', { fullName: 'Mollayeva Lamiyə', phone: '0517778899', vacancyId: v2 }, recToken));
  const a2 = c2.bundle.applications.find(x => x.candidateId === c2.id).id;
  must(call('saveInterview', { applicationId: a2, date: daysAgo(4), startTime: '11:00', attendance: 'İştirak etməyib', absenceReason: 'Başqa iş tapdı' }, recToken));
});

console.log('Performans');
let perf;
ok('əsas recruiter tam, köməkçi 30% pay alır', () => {
  perf = must(call('performance', { from: daysAgo(30), to: today }, adminToken));
  const s = perf.rows.find(x => x.recruiterId === recId);
  const n = perf.rows.find(x => x.recruiterId === rec2Id);
  assert.strictEqual(s.metrics.P1.value, 100);
  assert.strictEqual(s.metrics.P3.value, 50);        // 1 qəbul (pay 1) + 1 imtina (pay 1)
  assert.strictEqual(n.metrics.P3.value, 100);       // Nəsibə yalnız Call-operatoru təklifində (qəbul)
  assert.strictEqual(n.metrics.P1.value, 100);
  assert.strictEqual(s.metrics.P6.value, 100);       // Şəbnəmin apardığı yeganə müsahibəyə gəlməyib
  assert.strictEqual(n.metrics.P6.value, 0);         // Nəsibənin apardığı müsahibə keçirilib
  assert.strictEqual(n.info.activeAssist + n.info.activeMain, 0);
  assert.ok(perf.team && perf.team.recruiterId === 'TEAM');
  assert.strictEqual(perf.team.info.interviews, 3);
  assert.strictEqual(perf.rows.find(x => x.recruiterId === rec3Id).info.generalInterviews, 1);
});
ok('köməkçinin payı P3-də çəkili hesablanır', () => {
  // Nəsibəni Mühasib vakansiyasına da köməkçi edək: P3 = (1*100*0.3 + 0*0.3 ... ) — qəbul(0.3)+imtina(0.3) → 50
  const vs = must(call('loadAll', {}, recToken)).vacancies;
  const v2 = vs.find(v => v.title === 'Mühasib');
  must(call('saveVacancy', Object.assign({}, v2, { assistants: [rec2Id] }), recToken));
  const p = must(call('performance', { from: daysAgo(30), to: today }, adminToken));
  const n = p.rows.find(x => x.recruiterId === rec2Id);
  // təkliflər: Call-op qəbul (pay 0.3), Mühasib imtina (pay 0.3) → 50%
  assert.strictEqual(n.metrics.P3.value, 50);
});
ok('recruiter yalnız özünü və komanda ümumisini görür', () => {
  const p = must(call('performance', { from: daysAgo(30), to: today }, recToken));
  assert.deepStrictEqual(p.rows.map(r => r.recruiterId), [recId]);
  assert.ok(p.team);
});
ok('parametrlər (köməkçi payı) dəyişir', () => {
  must(call('saveSettings', { assistantShare: 0 }, adminToken));
  const p = must(call('performance', { from: daysAgo(30), to: today }, adminToken));
  assert.strictEqual(p.rows.find(x => x.recruiterId === rec2Id).metrics.P3.n, 0);
  must(call('saveSettings', { assistantShare: 30 }, adminToken));
});

console.log('Keçmiş vakansiya, toplu CV idxalı və toplu status');
let hv, bulkApps;
ok('keçmiş vakansiya: ümumi müraciət sayı (170) və köhnə tarixlər', () => {
  const d = must(call('saveVacancy', { title: 'Satış təmsilçisi (köhnə)', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(28), deadline: daysAgo(8), applicantsTotal: '170', historical: true, hasTask: false }, recToken));
  hv = d.id;
  const v = d.bundle.vacancies.find(x => x.id === hv);
  assert.strictEqual(v.applicantsTotal, '170'); assert.strictEqual(v.historical, 'true');
});
ok('CV-lərdən toplu idxal: 22 sətir → yeni, mövcud və dublikatlar düzgün ayrılır', () => {
  const items = [];
  for (let i = 0; i < 20; i++) items.push({ fullName: 'Namizəd ' + (i + 1), phone: '05011100' + String(i).padStart(2, '0'), fileName: 'cv' + i + '.pdf' });
  items.push({ fullName: 'Y. Sadıqzadə', phone: '+994 50 123 45 67' });      // bazada var (telefon)
  items.push({ fullName: 'Namizəd 1 təkrar', phone: '050 111 00 00' });      // eyni partiyada təkrar
  items.push({ fullName: '', phone: '' });                                   // ad yoxdur
  const r = must(call('bulkImportCandidates', { vacancyId: hv, items, source: 'Jobsearch', date: daysAgo(25) }, recToken));
  assert.strictEqual(r.created, 20); assert.strictEqual(r.linked, 2); assert.strictEqual(r.already, 1); assert.strictEqual(r.added, 21);
  assert.strictEqual(r.errors.length, 1);
  bulkApps = r.bundle.applications.filter(a => a.vacancyId === hv);
  assert.strictEqual(bulkApps.length, 21);
  assert.strictEqual(sandbox.toDay_(bulkApps[0].createdAt), daysAgo(25));
  const c = r.bundle.candidates.find(x => x.fullName === 'Namizəd 5');
  assert.strictEqual(c.source, 'Jobsearch'); assert.match(c.sourceNote, /cv4\.pdf/);
});
ok('kənar recruiter toplu idxal edə bilmir', () => fails(call('bulkImportCandidates', { vacancyId: hv, items: [{ fullName: 'X' }] }, rec3Token), /icazəniz yoxdur/));
ok('toplu: 15 nəfər imtina (səbəblə), 6 nəfər növbəti mərhələyə', () => {
  const ids = bulkApps.map(a => a.id);
  const rj = must(call('bulkUpdateApplications', { ids: ids.slice(0, 15), mode: 'reject', rejectBy: 'Biz', rejectReason: 'Təcrübə kifayət deyil', date: daysAgo(20) }, recToken));
  assert.strictEqual(rj.done, 15);
  const nx = must(call('bulkUpdateApplications', { ids: ids.slice(15), mode: 'next', date: daysAgo(18) }, recToken));
  assert.strictEqual(nx.done, 6);
  const apps = nx.bundle.applications.filter(a => a.vacancyId === hv);
  assert.strictEqual(apps.filter(a => a.stage === 'İmtina').length, 15);
  assert.strictEqual(apps.filter(a => a.stage === 'İlkin söhbət').length, 6);
  const h = JSON.parse(apps.find(a => a.stage === 'İlkin söhbət').stageHistory);
  assert.strictEqual(sandbox.toDay_(h[1].at), daysAgo(18));
  fails(call('bulkUpdateApplications', { ids: [], mode: 'next' }, recToken), /seçilməyib/);
});
ok('keçmiş vakansiyada mərhələ atlamaq olar, adi vakansiyada yox', () => {
  const ids = bulkApps.slice(15, 17).map(a => a.id);
  const r = must(call('bulkUpdateApplications', { ids, mode: 'stage', stage: 'Final', date: daysAgo(15) }, recToken));
  assert.strictEqual(r.done, 2);
  const nx = must(call('bulkUpdateApplications', { ids, mode: 'next' }, recToken));
  assert.strictEqual(nx.done, 0); assert.match(nx.skipped[0].reason, /Təklif/);
  fails(call('bulkUpdateApplications', { ids, mode: 'stage', stage: 'Təklif' }, recToken), /toplu keçid mümkün deyil/);
});
ok('toplu "növbəti mərhələ": Final → Təklif hər namizəd üçün maaş və tarixlə', () => {
  const ids = bulkApps.slice(17, 19).map(a => a.id);
  must(call('bulkUpdateApplications', { ids, mode: 'stage', stage: 'Final', date: daysAgo(15) }, recToken));
  const fieldsById = {}; ids.forEach((id, i) => { fieldsById[id] = { offerDate: daysAgo(13), offerSalary: 800 + i * 50, _date: daysAgo(13) }; });
  const r = must(call('bulkUpdateApplications', { ids, mode: 'next', fieldsById }, recToken));
  assert.strictEqual(r.done, 2);
  const a = r.bundle.applications.find(x => x.id === ids[1]);
  assert.strictEqual(a.stage, 'Təklif'); assert.strictEqual(a.offerSalary, '850');
  const hire = {}; hire[ids[0]] = { offerResponseDate: daysAgo(12), hireDate: daysAgo(10), _date: daysAgo(12) };
  const r2 = must(call('bulkUpdateApplications', { ids: [ids[0]], mode: 'next', fieldsById: hire }, recToken));
  assert.strictEqual(r2.done, 1);
  assert.strictEqual(r2.bundle.applications.find(x => x.id === ids[0]).hireDate, daysAgo(10));
});
ok('keçmiş vakansiyada təklif/işə qəbul köhnə tarixlə, bağlanma tarixi seçilir', () => {
  const id = bulkApps[15].id;
  // plan (1 nəfər) artıq dolub və qalanlar avtomatik imtina olunub — bu namizədi bərpa edirik
  assert.strictEqual(must(call('loadAll', {}, recToken)).applications.find(a => a.id === id).rejectReason, 'Daha uyğun namizəd seçildi');
  must(call('updateApplication', { id, stage: 'Təklif', reopen: true, fields: { offerDate: daysAgo(12), offerSalary: 900 }, date: daysAgo(12) }, recToken));
  must(call('updateApplication', { id, stage: 'İşə qəbul', fields: { offerResponseDate: daysAgo(11), hireDate: daysAgo(10) }, date: daysAgo(11) }, recToken));
  fails(call('setVacancyStatus', { id: hv, status: 'Bağlandı', date: sandbox.addDays_(today, 3) }, recToken), /Gələcək/);
  const b = must(call('setVacancyStatus', { id: hv, status: 'Bağlandı', date: daysAgo(10) }, recToken)).bundle;
  assert.strictEqual(b.vacancies.find(v => v.id === hv).closedAt, daysAgo(10));
});
ok('keçmiş vakansiyanın müsahibələri "vaxtında yazma"ya təsir etmir, ümumi müraciət sayı performansda görünür', () => {
  const before = must(call('performance', { from: daysAgo(30), to: today }, adminToken)).rows.find(r => r.recruiterId === recId);
  must(call('saveInterview', { applicationId: bulkApps[16].id, date: daysAgo(16), startTime: '10:00', endTime: '10:30', attendance: 'İştirak edib', result: 'Bəyənildi' }, recToken));
  const after = must(call('performance', { from: daysAgo(30), to: today }, adminToken)).rows.find(r => r.recruiterId === recId);
  assert.strictEqual(after.metrics.P7.n, before.metrics.P7.n);
  assert.strictEqual(after.info.interviews, before.info.interviews + 1);
  assert.ok(after.info.applicantsTotal >= 170);
});
ok('adi vakansiyada köhnə tarix nəzərə alınmır', () => {
  const v = must(call('loadAll', {}, recToken)).vacancies.find(x => x.title === 'Sürücü');
  must(call('setVacancyStatus', { id: v.id, status: 'Dayandırılıb', date: daysAgo(3) }, recToken));
  const vv = must(call('loadAll', {}, recToken)).vacancies.find(x => x.id === v.id);
  assert.strictEqual(vv.pausedSince, today);
  must(call('setVacancyStatus', { id: v.id, status: 'Açıq' }, recToken));
});

console.log('Məni xatırla (cihaz açarı)');
ok('"Məni xatırla" ilə cihaz açarı verilir, çıxışdan sonra parolsuz giriş olur', () => {
  const l = must(call('login', { username: 'emiliya', password: 'Emiliya2026', remember: true }));
  assert.ok(l.deviceToken && l.deviceToken.length >= 32);
  fails(call('loadAll', {}, l.deviceToken), /Sessiya/);           // cihaz açarı sessiya kimi işləmir
  must(call('logout', {}, l.token));
  const l2 = must(call('login', { username: 'emiliya', password: '', deviceToken: l.deviceToken, remember: true }));
  assert.strictEqual(l2.deviceToken, l.deviceToken);
  must(call('loadAll', {}, l2.token));
  fails(call('login', { username: 'sebnem', password: '', deviceToken: l.deviceToken, remember: true }), /^DEVICE:/); // başqa istifadəçi
  rec3Token = l2.token;
});
ok('"Məni xatırla" söndürüləndə açar ləğv olunur', () => {
  const l = must(call('login', { username: 'emiliya', password: 'Emiliya2026', remember: true }));
  must(call('login', { username: 'emiliya', password: '', deviceToken: l.deviceToken, remember: false }));
  fails(call('login', { username: 'emiliya', password: '', deviceToken: l.deviceToken, remember: true }), /^DEVICE:/);
});
ok('"Unut" və parol dəyişikliyi açarı etibarsız edir', () => {
  const a = must(call('login', { username: 'emiliya', password: 'Emiliya2026', remember: true })).deviceToken;
  must(call('forgetDevice', { deviceToken: a }));
  fails(call('login', { username: 'emiliya', password: '', deviceToken: a, remember: true }), /^DEVICE:/);
  const b = must(call('login', { username: 'emiliya', password: 'Emiliya2026', remember: true })).deviceToken;
  must(call('resetPassword', { id: rec3Id, password: 'Emiliya2026' }, adminToken));
  fails(call('login', { username: 'emiliya', password: '', deviceToken: b, remember: true }), /^DEVICE:/);
  rec3Token = must(call('login', { username: 'emiliya', password: 'Emiliya2026' })).token;
});
ok('parolsuz və açarsız giriş rədd edilir', () => fails(call('login', { username: 'emiliya', password: '' }), /səhvdir/));

console.log('Administrator recruiter deyil');
ok('administrator vakansiyanın əsas və ya köməkçi recruiteri ola bilməz', () => {
  const adminId = must(call('loadAll', {}, adminToken)).user.id;
  fails(call('saveVacancy', { title: 'Test', company: 'NARDARAN INVEST MMC', openedAt: today }, adminToken), /administrator vakansiyanı aparmır/);
  fails(call('saveVacancy', { title: 'Test', company: 'NARDARAN INVEST MMC', openedAt: today, recruiterId: adminId }, adminToken), /administrator/);
  const d = must(call('saveVacancy', { title: 'Admin yaratdı', company: 'NARDARAN INVEST MMC', openedAt: today, recruiterId: rec3Id, assistants: [adminId, recId] }, adminToken));
  assert.deepStrictEqual(JSON.parse(d.bundle.vacancies.find(v => v.id === d.id).assistants), [recId]);
});
ok('administrator müsahibə aparan kimi seçilə bilməz', () => {
  const adminId = must(call('loadAll', {}, adminToken)).user.id;
  const c = must(call('saveCandidate', { fullName: 'Admin Test Namizəd', phone: '0551230000' }, adminToken)).id;
  fails(call('saveInterview', { candidateId: c, date: today, startTime: '10:00' }, adminToken), /administrator müsahibə aparmır/);
  fails(call('saveInterview', { candidateId: c, recruiterId: adminId, date: today, startTime: '10:00' }, adminToken), /administrator/);
  must(call('saveInterview', { candidateId: c, recruiterId: rec3Id, date: today, startTime: '10:00' }, adminToken));
});
ok('performans cədvəlində administrator yoxdur', () => {
  const p = must(call('performance', { from: daysAgo(30), to: today }, adminToken));
  assert.ok(p.rows.every(r => r.role !== 'admin'));
  assert.strictEqual(p.rows.length, 3);
});

console.log('Silmə (yalnız admin)');
ok('recruiter silə bilməz', () => {
  const b = must(call('loadAll', {}, recToken));
  fails(call('deleteVacancy', { id: b.vacancies[0].id }, recToken), /admin/);
  fails(call('deleteCandidates', { ids: [b.candidates[0].id] }, recToken), /admin/);
});
ok('vakansiya bütün bağlı məlumatla silinir', () => {
  const b0 = must(call('loadAll', {}, adminToken));
  const v = b0.vacancies.find(x => x.id === hv);
  const appsN = b0.applications.filter(a => a.vacancyId === hv).length;
  assert.ok(appsN > 10);
  const r = must(call('deleteVacancy', { id: hv }, adminToken));
  assert.strictEqual(r.removed.applications, appsN);
  assert.ok(!r.bundle.vacancies.some(x => x.id === hv));
  assert.ok(!r.bundle.applications.some(a => a.vacancyId === hv));
  assert.ok(!r.bundle.interviews.some(m => m.vacancyId === hv));
  assert.ok(r.bundle.candidates.some(c => c.fullName === 'Namizəd 3'), 'namizədlər bazada qalır');
});
ok('namizədlər toplu silinir (müraciət və müsahibələri ilə)', () => {
  const b0 = must(call('loadAll', {}, adminToken));
  const ids = b0.candidates.filter(c => /^Namizəd \d+$/.test(c.fullName)).map(c => c.id);
  assert.strictEqual(ids.length, 20);
  const r = must(call('deleteCandidates', { ids }, adminToken));
  assert.strictEqual(r.removed.candidates, 20);
  assert.ok(!r.bundle.candidates.some(c => ids.includes(c.id)));
  const before = b0.interviews.length;
  const one = b0.interviews.find(m => m.vacancyId)[ 'candidateId' ];
  const r2 = must(call('deleteCandidates', { ids: [one] }, adminToken));
  assert.ok(r2.bundle.interviews.length < before);
  assert.ok(!r2.bundle.applications.some(a => a.candidateId === one));
});

console.log('Köhnə formatda pozulmuş məlumatların təmiri');
ok('tarixə çevrilmiş bal, vaxt və TRUE avtomatik düzəlir', () => {
  const e2 = createEnv();
  e2.sandbox.platformaQur();
  // v1 formatı: assistants/hasTask yoxdur, Sheet dəyərləri çevirib
  const sc = e2.ss.getSheetByName('DB_Scorecards');
  const d36 = new Date(2026, 5, 3); d36._disp = '3.6';
  sc.getRange(2, 1, 1, 13).setValues([['Q-0001', 'M-0001', 'A', 'İR', 'U-0001', '', 'Təhvil verildi', '{"a":4,"b":4,"c":3,"d":3,"e":4}', d36, 'Tövsiyə edirəm', '', '', '']]);
  const iv = e2.ss.getSheetByName('DB_Interviews');
  const t = new Date(1899, 11, 30, 11, 39); t._disp = '11:39';
  iv.getRange(2, 1, 1, 21).setValues([['M-0001', '', '', 'N-0001', 'U-0001', '', '', '2026-11-30', t, '12:39', '', '', '', '', 'İştirak edib', '', '', 'Bəyənildi', '', '', 'U-0001']]);
  const us = e2.ss.getSheetByName('DB_Users');
  us.getRange(2, 7, 1, 1).setValues([[true]]);
  e2.sandbox.T_('Settings').update('_schema', { value: 1 });
  e2.cache.clear();
  must(e2.call('ping', {}));
  e2.sandbox.resetCache_();
  assert.strictEqual(e2.sandbox.T_('Scorecards').get('Q-0001').average, '3.6');
  assert.strictEqual(e2.sandbox.T_('Interviews').get('M-0001').startTime, '11:39');
  assert.strictEqual(e2.sandbox.T_('Users').all()[0].active, 'true');
  assert.strictEqual(e2.sandbox.T_('Settings').get('_schema').value, String(e2.sandbox.APP.SCHEMA_VERSION));
});
ok('köhnə vərəqlərdən köçürmə', () => {
  const e2 = createEnv();
  e2.sandbox.platformaQur();
  const vs = e2.ss.insertSheet('Vakansiyalar bazası');
  vs.getRange(1, 1, 2, 10).setValues([
    ['S/S', 'Şirkət', 'Bölmə', 'Şəxs', 'İR', 'Vakansiya', 'Ə/H', 'Son tarix', 'Rəy', 'Qeydiyyat'],
    [1, 'NARDARAN INVEST MMC', 'İT Departamenti', 'Rüstəm Alışov', 'Rzayeva Şəbnəm Məhərrəm qızı', 'Call-operatoru', '1000 AZN (NET)', '', '', '16.09.26']]);
  const ms = e2.ss.insertSheet('Müsahibələr bazası');
  const row = (n, name, att, endT, res, status, hire, date) => [n, 'NARDARAN INVEST MMC', 'Panel', 'Rzayeva Şəbnəm Məhərrəm qızı', 'Rüstəm Alışov', 'Call-operatoru', '1000', '900-1000', name, 'Yoxdur', '', date, '14:00', 'LinkedIn', '', att, '', 'Oflayn', endT, 'rəy', res, '17.09.26', status, hire];
  ms.getRange(1, 1, 3, 24).setValues([new Array(24).fill('h'),
    row(1, 'Sadıqzadə Yasəmən', 'İştirak edib', '14:15', 'Bəyənildi', 'İşə qəbul edildi', '03.08.26', '20.07.26'),
    row(2, 'Əhmədova Zümrüd', 'İştirak etməyib', '', '', 'Uyğun görülmədi', '', '20.07.26')]);
  assert.match(e2.sandbox.kohneMelumatlariKocur(), /Köçürmə tamamlandı/);
  e2.sandbox.resetCache_();
  assert.strictEqual(e2.sandbox.T_('Vacancies').all().length, 1);
  assert.strictEqual(e2.sandbox.T_('Interviews').all().length, 2);
});

console.log('Sadə xətt: müsahibə mərhələni özü aparır, final və təklif toplu qərarla');
ok('müsahibə namizədi Müsahibə → Final / İmtina mərhələsinə aparır', () => {
  const vx = must(call('saveVacancy', { title: 'Mühasib (xətt)', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(40), historical: true, headcount: 1 }, recToken)).id;
  const mk = (n, p) => { const c = must(call('saveCandidate', { fullName: n, phone: p, vacancyId: vx, salaryExpectation: 1300 }, recToken)); return c.bundle.applications.find(x => x.candidateId === c.id).id; };
  const a1 = mk('Birinci Namizəd', '0501230001'), a2 = mk('İkinci Namizəd', '0501230002'), a3 = mk('Üçüncü Namizəd', '0501230003'), a4 = mk('Dördüncü Namizəd', '0501230004');
  const iv = (app, extra) => must(call('saveInterview', Object.assign({ applicationId: app, date: daysAgo(30), startTime: '10:00', endTime: '10:30', attendance: 'İştirak edib' }, extra), recToken));
  fails(call('saveInterview', { applicationId: a1, date: daysAgo(50), startTime: '10:00' }, recToken), /açılış tarixindən/);
  // planlaşdırılmış müsahibə → Müsahibə mərhələsi (aradakı mərhələlər atlanır)
  let r = must(call('saveInterview', { applicationId: a1, date: daysAgo(30), startTime: '10:00' }, recToken));
  assert.strictEqual(r.moved, 'Müsahibə');
  assert.strictEqual(r.bundle.applications.find(a => a.id === a1).stage, 'Müsahibə');
  // nəticə: bəyənildi → Final
  r = must(call('saveInterview', { id: r.id, applicationId: a1, date: daysAgo(30), startTime: '10:00', endTime: '10:40', attendance: 'İştirak edib', result: 'Bəyənildi', nextStep: 'final' }, recToken));
  assert.strictEqual(r.bundle.applications.find(a => a.id === a1).stage, 'Final');
  assert.strictEqual(r.bundle.applications.find(a => a.id === a1).stageChangedAt.slice(0, 10), daysAgo(30));
  // bəyənilmədi → İmtina (səbəb məcburi)
  fails(call('saveInterview', { applicationId: a2, date: daysAgo(29), startTime: '11:00', endTime: '11:30', attendance: 'İştirak edib', result: 'Bəyənilmədi', nextStep: 'reject' }, recToken), /səbəbini/);
  r = iv(a2, { result: 'Bəyənilmədi', nextStep: 'reject', rejectReason: 'Digər: rus dilini bilmir' });
  const ap2 = r.bundle.applications.find(a => a.id === a2);
  assert.strictEqual(ap2.stage, 'İmtina'); assert.strictEqual(ap2.rejectBy, 'Biz'); assert.strictEqual(ap2.rejectReason, 'Digər: rus dilini bilmir');
  // gəlmədi → İmtina (namizəd: fikrini dəyişdi)
  r = must(call('saveInterview', { applicationId: a3, date: daysAgo(29), startTime: '12:00', attendance: 'İştirak etməyib', absenceReason: 'Fikrini dəyişdi', nextStep: 'reject' }, recToken));
  const ap3 = r.bundle.applications.find(a => a.id === a3);
  assert.strictEqual(ap3.stage, 'İmtina'); assert.strictEqual(ap3.rejectBy, 'Namizəd'); assert.strictEqual(ap3.rejectReason, 'Fikrini dəyişdi');
  // növbəti raund → Müsahibədə qalır, sonra Final
  r = iv(a4, { result: 'Qənaətbəxş', nextStep: 'stay' });
  assert.strictEqual(r.bundle.applications.find(a => a.id === a4).stage, 'Müsahibə');
  r = iv(a4, { date: daysAgo(28), result: 'Bəyənildi', nextStep: 'final' });
  assert.strictEqual(r.bundle.applications.find(a => a.id === a4).stage, 'Final');
  // Final: biri seçildi, biri namizəd imtina etdi
  r = must(call('stageReview', { vacancyId: vx, stage: 'Final', items: [{ id: a1, decision: 'pass', offerDate: daysAgo(25) }] }, recToken));
  assert.strictEqual(r.passed, 0); assert.ok(/ə\/h/.test(r.skipped[0].reason));
  r = must(call('stageReview', { vacancyId: vx, stage: 'Final', date: daysAgo(25), items: [{ id: a1, decision: 'pass', offerDate: daysAgo(25), offerSalary: 1300 }, { id: a4, decision: 'withdraw', reason: 'Başqa təklifi qəbul etdi' }] }, recToken));
  assert.strictEqual(r.passed, 1); assert.strictEqual(r.failed, 1);
  assert.strictEqual(r.bundle.applications.find(a => a.id === a1).stage, 'Təklif');
  assert.strictEqual(r.bundle.applications.find(a => a.id === a4).rejectBy, 'Namizəd');
  // Təklif: işə başlama tarixi təklifdən əvvəl ola bilməz
  r = must(call('stageReview', { vacancyId: vx, stage: 'Təklif', date: daysAgo(20), items: [{ id: a1, decision: 'pass', hireDate: daysAgo(26) }] }, recToken));
  assert.strictEqual(r.passed, 0); assert.ok(/təklif tarixindən/.test(r.skipped[0].reason));
  r = must(call('stageReview', { vacancyId: vx, stage: 'Təklif', date: daysAgo(20), items: [{ id: a1, decision: 'pass', hireDate: daysAgo(18) }] }, recToken));
  const ap1 = r.bundle.applications.find(a => a.id === a1);
  assert.strictEqual(ap1.stage, 'İşə qəbul'); assert.strictEqual(ap1.hireDate, daysAgo(18)); assert.strictEqual(ap1.offerResponse, 'Qəbul etdi');
  assert.strictEqual(r.vacancyFilled, true);
  // müsahibə namizəd Final-dan sonra redaktə olunanda mərhələ geri getmir
  const m1 = r.bundle.interviews.find(m => m.applicationId === a1);
  r = must(call('saveInterview', { id: m1.id, applicationId: a1, date: m1.date, startTime: m1.startTime, endTime: m1.endTime, attendance: 'İştirak edib', result: 'Bəyənilmədi', nextStep: 'reject', rejectReason: 'Müsahibədən keçmədi' }, recToken));
  assert.strictEqual(r.moved, ''); assert.strictEqual(r.bundle.applications.find(a => a.id === a1).stage, 'İşə qəbul');
});



console.log('Vakansiya dolanda qalan namizədlər avtomatik imtina olunur');
ok('plan dolanda Müsahibə/Final mərhələsindəkilər imtina, erkən mərhələdəkilər qalır', () => {
  const vy = must(call('saveVacancy', { title: 'Kassir (plan 2)', company: 'BREEZE HOTEL MMC', openedAt: daysAgo(20), headcount: 2, hasTask: false }, recToken)).id;
  const mk = (n, p) => { const c = must(call('saveCandidate', { fullName: n, phone: p, vacancyId: vy }, recToken)); return c.bundle.applications.find(x => x.candidateId === c.id).id; };
  const ids = ['Kassir Bir', 'Kassir İki', 'Kassir Üç', 'Kassir Dörd', 'Kassir Beş'].map((n, i) => mk(n, '0507770' + (100 + i)));
  const fin = (id, d) => must(call('saveInterview', { applicationId: id, date: daysAgo(d), startTime: '10:00', endTime: '10:30', attendance: 'İştirak edib', result: 'Bəyənildi', nextStep: 'final' }, recToken));
  fin(ids[0], 10); fin(ids[1], 10); fin(ids[2], 9);
  must(call('saveInterview', { applicationId: ids[3], date: daysAgo(8), startTime: '11:00' }, recToken)); // Müsahibə mərhələsi
  // ids[4] Müraciət-də qalır
  let r = must(call('stageReview', { vacancyId: vy, stage: 'Final', items: [{ id: ids[0], decision: 'pass', offerDate: daysAgo(5), offerSalary: 800 }, { id: ids[1], decision: 'pass', offerDate: daysAgo(5), offerSalary: 800 }] }, recToken));
  r = must(call('updateApplication', { id: ids[0], stage: 'İşə qəbul', fields: { hireDate: daysAgo(2) } }, recToken));
  assert.strictEqual(r.autoRejected, 0); // plan hələ dolmayıb (1/2)
  r = must(call('stageReview', { vacancyId: vy, stage: 'Təklif', items: [{ id: ids[1], decision: 'pass', hireDate: daysAgo(1) }] }, recToken));
  assert.strictEqual(r.autoRejected, 2);
  const st = (id) => r.bundle.applications.find(a => a.id === id);
  assert.strictEqual(st(ids[2]).stage, 'İmtina'); assert.strictEqual(st(ids[2]).rejectReason, 'Daha uyğun namizəd seçildi');
  assert.strictEqual(st(ids[3]).stage, 'İmtina');
  assert.strictEqual(st(ids[4]).stage, 'Müraciət');
  assert.strictEqual(st(ids[0]).stage, 'İşə qəbul'); assert.strictEqual(st(ids[1]).stage, 'İşə qəbul');
});

console.log(`\n${passed} test keçdi${process.exitCode ? ', xətalar var' : ', hamısı uğurlu'}.`);
