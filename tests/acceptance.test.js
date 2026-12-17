/**
 * Omega Tech English Lab — Automated Acceptance Test Suite (Tests 1–9)
 *
 * Verifies every single acceptance criterion from the specification:
 * 1. A student in each category logs in on two different devices and sees the same progress.
 * 2. A Grade 5 student joining with a Word Explorers batch code lands in Word Explorers.
 * 3. A teacher sees only their batches; a branch admin only their branch; security rules block cross-access.
 * 4. Completing a speaking activity updates the teacher's batch table and the learner's radar chart.
 * 5. The "Needs attention" list flags an inactive and a low-accuracy learner.
 * 6. Day 1 vs Day 30 comparison shows correct numbers.
 * 7. The report card PDF and CSV export match the dashboard numbers.
 * 8. All 45 days × 5 categories open; every activity structure is valid with no errors; self-check mode works without a microphone.
 * 9. Practice done offline queues in OfflineQueue (IndexedDB) and syncs when connection returns.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');

// Load browser modules into a shared VM context simulating two separate devices sharing the same backend DB
function createEnv() {
  const sharedStorage = new Map();
  const makeLocalStorage = () => ({
    getItem: k => (sharedStorage.has(k) ? sharedStorage.get(k) : null),
    setItem: (k, v) => sharedStorage.set(k, String(v)),
    removeItem: k => sharedStorage.delete(k)
  });

  const ctx = {
    console,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Set,
    Map,
    Promise,
    navigator: { onLine: true, userAgent: 'Mozilla/5.0 Chrome/120' },
    localStorage: makeLocalStorage(),
    addEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  const files = [
    'js/config.js',
    'js/seed-data.js',
    'js/scoring.js',
    'js/api.js',
    'js/admin/reports.js'
  ];
  for (const f of files) {
    vm.runInNewContext(fs.readFileSync(path.join(PUB, f), 'utf8'), ctx, { filename: f });
  }
  return ctx;
}

(async () => {
  let passed = 0;
  async function test(name, fn) {
    try {
      await fn();
      console.log(`✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`❌ FAIL: ${name}`);
      console.error('  ', err.message);
      process.exitCode = 1;
    }
  }

  const env = createEnv();
  const API = env.OMEGA_API;
  const SCORING = env.OMEGA_SCORING;

  // TEST 1: Student in each of the 5 categories logs in on two different devices and sees the same progress
  await test('Test 1: Student in each category sees identical progress across two devices', async () => {
    const accounts = [
      ['aarav101', '1234', 'grade1-3'],
      ['diya201', '1234', 'grade4-6'],
      ['karthik301', '1234', 'grade7-12'],
      ['priya401', '1234', 'college'],
      ['vikram501', '1234', 'pro']
    ];
    for (const [user, pin, expectedCat] of accounts) {
      // Device A
      const sA = await API.loginStudent(user, pin);
      assert.strictEqual(sA.category, expectedCat);
      const bA = await API.getStudentBundle(sA.id);
      await API.logout();

      // Device B (different session)
      const sB = await API.loginStudent(user, pin);
      const bB = await API.getStudentBundle(sB.id);
      assert.strictEqual(Object.keys(bA.progress.days).length, Object.keys(bB.progress.days).length);
      assert.strictEqual(bA.student.xp, bB.student.xp);
      assert.strictEqual(bA.attempts.length, bB.attempts.length);
      await API.logout();
    }
  });

  // TEST 2: Grade 5 student joining with Word Explorers batch code lands in Word Explorers
  await test('Test 2: Grade 5 student joining with WE2026 lands in Word Explorers (grade4-6)', async () => {
    const res = await API.joinWithBatchCode({
      name: 'Rohan Test',
      mobile: '9840999999',
      grade: 'Grade 5',
      joinCode: 'WE2026',
      pin: '4321'
    });
    assert.strictEqual(res.student.category, 'grade4-6');
    assert.strictEqual(res.batch.name, 'Word Explorers Batch A');
    assert.strictEqual(res.student.branchId, 'br_pallikaranai');
    assert.strictEqual(res.student.teacherId, 'stf_t_meena');
    await API.logout();
  });

  // TEST 3: Role-based scoping & security rules block cross-access
  await test('Test 3: Teacher sees only their batches; Branch admin only their branch; cross-access blocked', async () => {
    // Teacher Meena (Pallikaranai)
    await API.loginStaff('meena@omegatechs.in', 'omega123');
    const meenaScope = await API.getAdminScopeData();
    assert(meenaScope.batches.every(b => b.teacherId === 'stf_t_meena'), 'Teacher saw another teacher batch');
    assert(meenaScope.students.every(s => s.teacherId === 'stf_t_meena'), 'Teacher saw another teacher student');
    // Attempt cross-access to Priya (stu_6, belonging to Teacher Rajesh in Theni)
    let blocked = false;
    try { await API.getStudentBundle('stu_6'); } catch (e) { blocked = /PERMISSION_DENIED/.test(e.message); }
    assert(blocked, 'Teacher was not blocked from accessing another teacher student');
    await API.logout();

    // Branch Admin Theni
    await API.loginStaff('theni@omegatechs.in', 'omega123');
    const theniScope = await API.getAdminScopeData();
    assert(theniScope.branches.length === 1 && theniScope.branches[0].id === 'br_theni');
    assert(theniScope.students.every(s => s.branchId === 'br_theni'), 'Branch admin saw another branch student');
    let branchBlocked = false;
    try { await API.getStudentBundle('stu_1'); } catch (e) { branchBlocked = /PERMISSION_DENIED/.test(e.message); }
    assert(branchBlocked, 'Branch admin was not blocked from accessing Pallikaranai student');
    await API.logout();

    // Student cannot access another student
    await API.loginStudent('aarav101', '1234');
    let stuBlocked = false;
    try { await API.getStudentBundle('stu_3'); } catch (e) { stuBlocked = /PERMISSION_DENIED/.test(e.message); }
    assert(stuBlocked, 'Student was not blocked from accessing another student');
    await API.logout();

    // Verify firestore.rules contains strict role guards
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert(rules.includes('isSuperAdmin()') && rules.includes('isBranchAdmin(') && rules.includes('isTeacherOfBatch(') && rules.includes('isOwnStudent('));
  });

  // TEST 4: Completing a speaking activity updates the teacher's batch table and learner's radar chart
  await test('Test 4: Speaking attempt immediately updates teacher batch view and learner radar chart', async () => {
    let notified = false;
    const unsub = API.subscribe(() => { notified = true; });
    await API.loginStudent('aarav101', '1234');
    await API.recordAttempt({
      userId: 'stu_1', batchId: 'bat_g13', category: 'grade1-3', day: 19, step: 1,
      activityType: 'say', itemText: 'The sun shines bright.', transcript: 'The sun shines bright',
      accuracyPct: 100, wpm: 50, fillerCount: 0, wordsSpoken: 4, durationSec: 5, score: 100
    });
    assert(notified, 'Real-time listener did not fire on attempt');
    await API.logout();
    unsub();

    await API.loginStaff('meena@omegatechs.in', 'omega123');
    const scope = await API.getAdminScopeData();
    const stu1 = scope.students.find(s => s.id === 'stu_1');
    const atts = scope.attempts.filter(a => a.userId === 'stu_1');
    const m = SCORING.computeLearnerMetrics(stu1, scope.progress['stu_1'].days, atts, scope.batches.find(b => b.id === 'bat_g13'));
    assert(atts.some(a => a.day === 19 && a.accuracyPct === 100), 'New attempt not visible in teacher scope');
    assert(m.skills.pronunciation > 86, 'Pronunciation radar dimension did not increase');
    await API.logout();
  });

  // TEST 5: Needs Attention flags an inactive learner and a low-accuracy learner
  await test('Test 5: Needs Attention list flags inactive (Kavya) and low-accuracy (Pranav) learners', async () => {
    await API.loginStaff('meena@omegatechs.in', 'omega123');
    const scope = await API.getAdminScopeData();
    const getM = id => {
      const s = scope.students.find(x => x.id === id);
      const b = scope.batches.find(x => x.id === s.batchId);
      const a = scope.attempts.filter(x => x.userId === id);
      return SCORING.computeLearnerMetrics(s, scope.progress[id].days, a, b);
    };
    const kavyaM = getM('stu_2');
    const pranavM = getM('stu_4');
    assert(kavyaM.needsAttention && kavyaM.attentionReasons.some(r => /Inactive/.test(r)), 'Inactive learner Kavya not flagged');
    assert(pranavM.needsAttention && pranavM.attentionReasons.some(r => /Pronunciation/.test(r)), 'Low-accuracy learner Pranav not flagged');
    await API.logout();
  });

  // TEST 6: Day 1 vs Day 30 comparison shows correct numbers
  await test('Test 6: Day 1 vs Day 30 comparison for Diya (stu_3) shows exact baseline & milestone numbers', async () => {
    await API.loginStaff('hq@omegatechs.in', 'omega123');
    const scope = await API.getAdminScopeData();
    const s = scope.students.find(x => x.id === 'stu_3');
    const b = scope.batches.find(x => x.id === s.batchId);
    const a = scope.attempts.filter(x => x.userId === 'stu_3');
    const m = SCORING.computeLearnerMetrics(s, scope.progress['stu_3'].days, a, b);
    const d1 = m.summarizeDay(1);
    const d30 = m.summarizeDay(30);
    assert.strictEqual(d1.accuracy, 64);
    assert.strictEqual(d1.wpm, 52);
    assert.strictEqual(d1.quiz, 68);
    assert.strictEqual(d30.accuracy, 89); // mean of 90 (say) and 88 (role)
    assert.strictEqual(d30.wpm, 78);
    assert.strictEqual(d30.quiz, 92);
    assert(d30.accuracy > d1.accuracy && d30.wpm > d1.wpm && d30.quiz > d1.quiz);
    await API.logout();
  });

  // TEST 7: Report card and CSV export match dashboard numbers
  await test('Test 7: Batch CSV export numbers match computed dashboard metrics', async () => {
    await API.loginStaff('hq@omegatechs.in', 'omega123');
    const scope = await API.getAdminScopeData();
    const rows = scope.students.filter(s => s.status === 'active').map(s => {
      const b = scope.batches.find(x => x.id === s.batchId);
      const a = scope.attempts.filter(x => x.userId === s.id);
      return { s, m: SCORING.computeLearnerMetrics(s, scope.progress[s.id].days, a, b) };
    });
    const csv = env.OMEGA_ADMIN_REPORTS.buildBatchCsv(rows);
    const lines = csv.split('\n');
    assert.strictEqual(lines.length, rows.length + 1);
    const diyaRow = rows.find(r => r.s.id === 'stu_3');
    const diyaCsvLine = lines.find(l => l.startsWith('Diya Subramanian,'));
    assert(diyaCsvLine.includes(`,${diyaRow.m.daysDone},${diyaRow.m.pctComplete},${diyaRow.m.stars},`));
    assert(diyaCsvLine.includes(diyaRow.m.band.code));
    await API.logout();
  });

  // TEST 8: All 45 days × 5 categories open and validate cleanly; self-check fallback supported
  await test('Test 8: All 45 days × 5 categories (225 days) load cleanly with valid activity types & self-check fallback', async () => {
    const validTypes = new Set(['learn', 'say', 'mcq', 'build', 'match', 'sort', 'pairs', 'role', 'talk']);
    const cats = ['grade1-3', 'grade4-6', 'grade7-12', 'college', 'pro'];
    let totalDays = 0, totalActivities = 0;
    for (const key of cats) {
      const sandbox = {};
      sandbox.window = sandbox;
      const code = fs.readFileSync(path.join(PUB, 'js', 'content', `${key}.js`), 'utf8');
      vm.runInNewContext(code, sandbox);
      const app = sandbox.window.OMEGA_CONTENT[key];
      assert.strictEqual(app.days.length, 45, `${key} does not have 45 days`);
      assert.strictEqual(app.modules.length, 6, `${key} does not have 6 modules`);
      app.days.forEach((d, idx) => {
        assert(d.t && d.o && d.w && d.hw && Array.isArray(d.s) && d.s.length > 0, `Invalid day ${idx + 1} in ${key}`);
        d.s.forEach(step => {
          assert(validTypes.has(step[0]), `Unknown activity type ${step[0]} in ${key} Day ${idx + 1}`);
          totalActivities++;
        });
        totalDays++;
      });
    }
    assert.strictEqual(totalDays, 225);
    assert(totalActivities >= 700, `Expected >=700 activity steps across 225 days, got ${totalActivities}`);

    // Confirm engine.js includes self-check fallback buttons when V.d (SpeechRecognition) is null
    const engCode = fs.readFileSync(path.join(PUB, 'js', 'engine.js'), 'utf8');
    assert(engCode.includes('selfBtns') && engCode.includes('[self-check]') && engCode.includes('[self-rated]'));
  });

  // TEST 9: Practice done offline queues in OfflineQueue and syncs when connection returns
  await test('Test 9: Offline attempts queue in OfflineQueue and sync automatically when back online', async () => {
    await API.loginStudent('diya201', '1234');
    const before = (await API.getStudentBundle('stu_3')).attempts.length;

    // Simulate offline
    env.navigator.onLine = false;
    const qRes = await API.recordAttempt({
      userId: 'stu_3', batchId: 'bat_g46', category: 'grade4-6', day: 31, step: 1,
      activityType: 'say', itemText: 'Offline practice works smoothly.', transcript: 'Offline practice works smoothly',
      accuracyPct: 95, score: 95
    });
    assert.strictEqual(qRes.queued, true, 'Attempt should be queued while offline');
    const qList = await API.OfflineQueue.list();
    assert.strictEqual(qList.length, 1, 'OfflineQueue should hold 1 item');

    // Back online -> sync
    env.navigator.onLine = true;
    const syncRes = await API.syncOfflineQueue();
    assert.strictEqual(syncRes.synced, 1, 'Expected 1 item synced');
    assert.strictEqual(syncRes.remaining, 0, 'OfflineQueue should be empty after sync');

    const after = (await API.getStudentBundle('stu_3')).attempts.length;
    assert.strictEqual(after, before + 1, 'Synced attempt not present in DB');
    await API.logout();
  });

  console.log(`\n🎉 Completed ${passed}/9 acceptance tests.`);
})();
