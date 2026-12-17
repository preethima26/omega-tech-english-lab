/**
 * Phase 5 Verification Suite — PWA + Capacitor Android + End-to-End App Flows
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (e) {
    console.error(`❌ FAIL: ${name} -> ${e.message}`);
    process.exitCode = 1;
  }
}

(async () => {
  await check('PWA Manifest valid (standalone, 192 & 512 icons, Omega branding)', () => {
    const m = JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.webmanifest'), 'utf8'));
    assert.strictEqual(m.name, 'Omega Tech English Lab');
    assert.strictEqual(m.display, 'standalone');
    assert.strictEqual(m.id, 'in.omegatech.englishlab');
    assert(m.icons.some(i => i.sizes === '192x192' && fs.existsSync(path.join(PUB, i.src))));
    assert(m.icons.some(i => i.sizes === '512x512' && fs.existsSync(path.join(PUB, i.src))));
  });

  await check('Service Worker excludes Firestore/Auth sensitive data and supports offline fallback', () => {
    const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8');
    assert(sw.includes('firestore\\.googleapis\\.com'));
    assert(sw.includes('identitytoolkit\\.googleapis\\.com'));
    assert(sw.includes('SKIP_WAITING'));
    assert(sw.includes('/offline.html'));
    assert(fs.existsSync(path.join(PUB, 'offline.html')));
  });

  await check('Capacitor config uses local web assets (no hardcoded remote URL)', () => {
    const cap = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
    assert.strictEqual(cap.appId, 'in.omegatech.englishlab');
    assert.strictEqual(cap.appName, 'Omega Tech English Lab');
    assert.strictEqual(cap.webDir, 'public');
    assert.strictEqual(cap.server.androidScheme, 'https');
    assert(!cap.server.url, 'Must NOT hardcode a remote website URL in server.url');
  });

  await check('Native Android project configured (Manifest, Permissions, Icons, Splash, Local Assets)', () => {
    const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    assert(manifest.includes('android.permission.INTERNET'));
    assert(manifest.includes('android.permission.RECORD_AUDIO'));
    assert(manifest.includes('android:usesCleartextTraffic="false"'));
    assert(manifest.includes('android:windowSoftInputMode="adjustResize"'));
    assert(fs.existsSync(path.join(ROOT, 'android/app/src/main/assets/public/index.html')));
    assert(fs.existsSync(path.join(ROOT, 'android/app/src/main/res/drawable/splash.png')));
    for (const d of ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi']) {
      assert(fs.existsSync(path.join(ROOT, 'android/app/src/main/res', d, 'ic_launcher.png')));
    }
  });

  await check('End-to-End Student Registration, Login, Course Progress, Video Classes, Offline Queue', async () => {
    const store = new Map();
    const ctx = {
      console, Date, Math, JSON, Array, Object, String, Number, Set, Map, Promise,
      navigator: { onLine: true, userAgent: 'Android Chrome' },
      localStorage: { getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
      addEventListener: () => {}
    };
    ctx.window = ctx; ctx.globalThis = ctx;
    for (const f of ['js/config.js', 'js/seed-data.js', 'js/scoring.js', 'js/api.js']) {
      vm.runInNewContext(fs.readFileSync(path.join(PUB, f), 'utf8'), ctx);
    }
    const API = ctx.OMEGA_API;

    // 1. Register student -> Grade 5 -> Word Explorers
    const reg = await API.quickRegister({ name: 'Meera Test', gradeOrProfession: 'Grade 5', mobile: '9876543210', pin: '5678' });
    assert.strictEqual(reg.category, 'grade4-6');

    // 2. Login student & record attempt
    const stu = await API.loginStudent(reg.loginId, '5678');
    assert.strictEqual(stu.category, 'grade4-6');
    await API.recordAttempt({ userId: stu.id, batchId: stu.batchId, category: stu.category, day: 1, step: 1, activityType: 'say', itemText: 'Hello', transcript: 'Hello', accuracyPct: 95, score: 95 });
    await API.saveDayProgress(stu.id, 1, { stars: 3, bestScore: 95, timeSpent: 120 }, { xp: 75, streak: 1 });

    // 3. Offline queue & sync
    ctx.navigator.onLine = false;
    const off = await API.recordAttempt({ userId: stu.id, batchId: stu.batchId, category: stu.category, day: 2, step: 1, activityType: 'mcq', itemText: 'Quiz', score: 90 });
    assert.strictEqual(off.queued, true);
    ctx.navigator.onLine = true;
    const synced = await API.syncOfflineQueue();
    assert.strictEqual(synced.synced, 1);
    await API.logout();

    // 4. Admin login -> post Video Class -> verify student receives it
    await API.loginStaff('coo@omegatech.in', 'Coo@123');
    await API.postVideoClass({ title: 'Pronunciation Basics', category: 'grade4-6', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', description: 'Watch before Day 2' });
    const scope = await API.getAdminScopeData();
    assert(scope.students.some(s => s.id === stu.id));
    assert(scope.videoClasses.some(v => v.title === 'Pronunciation Basics'));
    await API.logout();
  });

  console.log(`\n🎉 Phase 5 verification: ${passed}/5 suites passed!`);
})();
