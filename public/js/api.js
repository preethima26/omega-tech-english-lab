/**
 * Omega Tech English Lab — Swappable Data Layer (api.js)
 *
 * All database and authentication operations go through window.OMEGA_API so the
 * backend (Firebase Auth + Cloud Firestore) can be swapped later (e.g. to Supabase)
 * without touching the Student Portal or Admin Portal UI.
 *
 * Features:
 * - Firebase Auth + Cloud Firestore adapter (when OMEGA_CONFIG.useDemoMode === false)
 * - Built-in Local/Demo adapter (for instant testing & offline demos)
 * - IndexedDB offline queue for attempts & day progress, auto-syncing when online
 * - Strict role-based scoping matching firestore.rules
 */
(function (global) {
  'use strict';

  const DB_KEY = 'omega_english_lab_db_v4_private';
  const SESSION_KEY = 'omega_english_lab_session_v1';
  const IDB_NAME = 'omega_english_lab_offline';
  const IDB_STORE = 'queue';

  /* ---------------- IndexedDB Offline Queue ---------------- */
  const OfflineQueue = {
    _mem: [], // fallback if IndexedDB unavailable (e.g. Node tests)
    _open() {
      if (typeof indexedDB === 'undefined') return Promise.resolve(null);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'qid', autoIncrement: true });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
    },
    async enqueue(item) {
      const entry = Object.assign({ queuedAt: new Date().toISOString() }, item);
      const db = await this._open();
      if (!db) {
        entry.qid = Date.now() + Math.random();
        this._mem.push(entry);
        return entry;
      }
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).add(entry);
        tx.oncomplete = () => resolve(entry);
        tx.onerror = () => resolve(entry);
      });
    },
    async list() {
      const db = await this._open();
      if (!db) return this._mem.slice();
      return new Promise(resolve => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
    },
    async remove(qid) {
      const db = await this._open();
      if (!db) {
        this._mem = this._mem.filter(x => x.qid !== qid);
        return;
      }
      return new Promise(resolve => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(qid);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
    async clear() {
      const db = await this._open();
      if (!db) { this._mem = []; return; }
      return new Promise(resolve => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  };

  /* ---------------- Helpers ---------------- */
  const uid = (prefix = 'id') => prefix + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const clone = o => JSON.parse(JSON.stringify(o));
  const isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false);

  function deviceLabel() {
    if (typeof navigator === 'undefined') return 'node-test';
    const ua = navigator.userAgent || '';
    const mobile = /Android|iPhone|iPad|Mobile/i.test(ua) ? 'Mobile' : 'Desktop';
    const browser = /Edg/i.test(ua) ? 'Edge' : /Chrome/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : /Firefox/i.test(ua) ? 'Firefox' : 'Browser';
    return `${mobile} · ${browser}`;
  }

  /* ---------------- Local / Demo Storage Engine ---------------- */
  function loadLocalDB() {
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(DB_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          // Seeded staff accounts are intentionally disabled for production security.
          // One-time migration: enforce sequential day unlocking by default
          if (!parsed._seqMigrated && Array.isArray(parsed.batches)) {
            parsed.batches.forEach(b => { b.unlockMode = 'sequential'; });
            parsed._seqMigrated = true;
            localStorage.setItem(DB_KEY, JSON.stringify(parsed));
          }
          // Rescue any real registered students from previous v3_clean key if present
          if (!parsed._rescuedV3) {
            try {
              const oldRaw = localStorage.getItem('omega_english_lab_db_v3_clean');
              if (oldRaw) {
                const oldDb = JSON.parse(oldRaw);
                (oldDb.students || []).forEach(st => {
                  if (!/^stu_[1-7]$/.test(st.id) && !parsed.students.some(x => x.id === st.id || x.username === st.username)) {
                    parsed.students.push(st);
                    if (oldDb.progress && oldDb.progress[st.id]) parsed.progress[st.id] = oldDb.progress[st.id];
                  }
                });
                (oldDb.attempts || []).forEach(a => {
                  if (!parsed.attempts.some(x => x.id === a.id)) parsed.attempts.push(a);
                });
              }
            } catch (e) {}
            parsed._rescuedV3 = true;
            localStorage.setItem(DB_KEY, JSON.stringify(parsed));
          }
          return parsed;
        }
      } catch (e) {}
    }
    const seed = global.OMEGA_SEED ? clone(global.OMEGA_SEED) : {
      settings: { allowSelfSignup: true },
      branches: [],
      institutions: [],
      staff: [],
      batches: [],
      students: [],
      progress: {},
      attempts: [],
      assessments: [],
      customAssessments: [],
      videoClasses: [],
      comments: [],
      notifications: [],
      certificates: []
    };
    saveLocalDB(seed);
    return seed;
  }

  let _memDB = null;
  function getDB() {
    if (typeof localStorage === 'undefined') {
      if (!_memDB) _memDB = loadLocalDB();
      return _memDB;
    }
    return loadLocalDB();
  }

  /* ---------------- Real-time Event Bus ---------------- */
  const listeners = new Set();
  function notifyListeners() {
    listeners.forEach(fn => { try { fn(); } catch (e) {} });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', e => {
      if (e.key === DB_KEY) notifyListeners();
    });
  }

  /* ---------------- Firebase Cloud Firestore Real-Time Adapter ---------------- */
  let fbApp = null, fbDb = null, cloudReady = false, cloudError = '', cloudInitPromise = null;
  const CLOUD_COLS = ['branches', 'institutions', 'staff', 'batches', 'students', 'attempts', 'assessments', 'customAssessments', 'videoClasses', 'comments', 'notifications', 'certificates'];

  function isFirebaseMode() {
    const cfg = global.OMEGA_CONFIG;
    return !!(cfg && !cfg.useDemoMode && cfg.firebase && cfg.firebase.apiKey && global.firebase && global.firebase.firestore);
  }

  function ensureFirebase() {
    if (!isFirebaseMode()) return false;
    if (!fbApp) {
      fbApp = global.firebase.apps && global.firebase.apps.length
        ? global.firebase.apps[0]
        : global.firebase.initializeApp(global.OMEGA_CONFIG.firebase);
      fbDb = global.firebase.firestore();
    }
    return true;
  }

  function pushCollectionToCloud(colName, items) {
    if (!ensureFirebase() || !cloudReady) return;
    try {
      const batch = fbDb.batch();
      (items || []).forEach(item => {
        if (item && item.id) batch.set(fbDb.collection(colName).doc(String(item.id)), item, { merge: true });
      });
      batch.commit().catch(() => {});
    } catch (e) {}
  }

  function pushDocToCloud(colName, docId, data) {
    if (!ensureFirebase()) return Promise.resolve();
    return fbDb.collection(colName).doc(String(docId)).set(data, { merge: true }).catch(() => {});
  }

  function deleteDocFromCloud(colName, docId) {
    if (!ensureFirebase()) return Promise.resolve();
    return fbDb.collection(colName).doc(String(docId)).delete().catch(() => {});
  }

  function initCloudSync() {
    if (cloudInitPromise) return cloudInitPromise;
    if (!ensureFirebase()) return Promise.resolve(false);
    cloudInitPromise = (async () => {
      try {
        const db = getDB();
        // Initial pull of all collections from Firestore
        const snaps = await Promise.all([
          ...CLOUD_COLS.map(c => fbDb.collection(c).get()),
          fbDb.collection('progress').get(),
          fbDb.collection('config').doc('app').get()
        ]);
        const progSnap = snaps[CLOUD_COLS.length];
        const cfgSnap = snaps[CLOUD_COLS.length + 1];

        let hasCloudStaff = false;
        CLOUD_COLS.forEach((col, i) => {
          const docs = snaps[i].docs.map(d => Object.assign({ id: d.id }, d.data()));
          if (col === 'staff' && docs.length > 0) hasCloudStaff = true;
          if (docs.length > 0) db[col] = docs;
        });
        if (!progSnap.empty) {
          progSnap.docs.forEach(d => { db.progress[d.id] = d.data(); });
        }
        if (cfgSnap.exists) db.settings = cfgSnap.data();

        cloudReady = true;
        cloudError = '';
        // Bootstrap clean branches, batches, and COO admin into empty Firestore on first run
        if (!hasCloudStaff && global.OMEGA_SEED) {
          pushCollectionToCloud('branches', db.branches);
          pushCollectionToCloud('staff', db.staff);
          pushCollectionToCloud('batches', db.batches);
          pushDocToCloud('config', 'app', db.settings || { allowSelfSignup: true });
        }
        // Push any locally registered students that haven't synced to cloud yet
        const cloudStudentIds = new Set(snaps[CLOUD_COLS.indexOf('students')].docs.map(d => d.id));
        (db.students || []).forEach(st => {
          if (st && st.id && !cloudStudentIds.has(st.id)) {
            pushDocToCloud('students', st.id, st);
            if (db.progress && db.progress[st.id]) pushDocToCloud('progress', st.id, db.progress[st.id]);
          }
        });

        // Persist synced snapshot locally (without re-pushing)
        _memDB = db;
        if (typeof localStorage !== 'undefined') localStorage.setItem(DB_KEY, JSON.stringify(db));

        // Attach real-time listeners so all devices update live within 1 second
        CLOUD_COLS.forEach(col => {
          fbDb.collection(col).onSnapshot(snap => {
            const cur = getDB();
            cur[col] = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
            _memDB = cur;
            if (typeof localStorage !== 'undefined') localStorage.setItem(DB_KEY, JSON.stringify(cur));
            notifyListeners();
          }, () => {});
        });
        fbDb.collection('progress').onSnapshot(snap => {
          const cur = getDB();
          cur.progress = cur.progress || {};
          snap.docs.forEach(d => { cur.progress[d.id] = d.data(); });
          _memDB = cur;
          if (typeof localStorage !== 'undefined') localStorage.setItem(DB_KEY, JSON.stringify(cur));
          notifyListeners();
        }, () => {});

        return true;
      } catch (e) {
        cloudError = (e && e.message) || 'Firestore connection blocked';
        console.warn('Cloud Firestore sync fallback to local:', cloudError);
        return false;
      }
    })();
    return cloudInitPromise;
  }

  // Override saveLocalDB to also mirror key collections to Firestore
  function saveLocalDB(db, cloudHint) {
    _memDB = db;
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) {}
    }
    if (cloudHint && ensureFirebase()) {
      if (cloudHint.del) deleteDocFromCloud(cloudHint.col, cloudHint.id);
      else if (cloudHint.col && cloudHint.id) pushDocToCloud(cloudHint.col, cloudHint.id, cloudHint.data);
      else if (cloudHint.col && Array.isArray(cloudHint.items)) pushCollectionToCloud(cloudHint.col, cloudHint.items);
    }
    notifyListeners();
  }

  /* ---------------- Session Management ---------------- */
  let _memSession = null;
  function getSession() {
    if (typeof localStorage !== 'undefined') {
      try {
        const s = localStorage.getItem(SESSION_KEY);
        if (s) return JSON.parse(s);
      } catch (e) {}
    }
    return _memSession;
  }
  function setSession(user) {
    _memSession = user;
    if (typeof localStorage !== 'undefined') {
      if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      else localStorage.removeItem(SESSION_KEY);
    }
  }

  /* ---------------- Role Access Guard ---------------- */
  function assertStaff(session) {
    if (!session || !['super_admin', 'branch_admin', 'teacher'].includes(session.role)) {
      throw new Error('PERMISSION_DENIED: Staff authentication required.');
    }
  }

  function canAccessBranch(session, branchId) {
    if (!session) return false;
    if (session.role === 'super_admin') return true;
    if (session.role === 'branch_admin') return session.branchId === branchId;
    if (session.role === 'teacher') return session.branchId === branchId;
    return false;
  }

  function canAccessBatch(session, batch) {
    if (!session || !batch) return false;
    if (session.role === 'super_admin') return true;
    if (session.role === 'branch_admin') return batch.branchId === session.branchId;
    if (session.role === 'teacher') return batch.teacherId === session.id;
    return false;
  }

  function canAccessStudent(session, student, db) {
    if (!session || !student) return false;
    if (session.role === 'student') return session.id === student.id;
    if (session.role === 'super_admin') return true;
    if (session.role === 'branch_admin') return student.branchId === session.branchId;
    if (session.role === 'teacher') {
      const batch = (db.batches || []).find(b => b.id === student.batchId);
      return !!(batch && batch.teacherId === session.id);
    }
    return false;
  }

  /* ---------------- Public API ---------------- */
  const API = {
    isFirebaseMode,
    getCloudStatus: () => ({ enabled: isFirebaseMode(), connected: cloudReady, error: cloudError }),
    ready: initCloudSync,
    OfflineQueue,

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    resetDemoData() {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(DB_KEY);
      _memDB = null;
      return getDB();
    },

    exportBackupJson() {
      return JSON.stringify(getDB(), null, 2);
    },

    importBackupJson(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !Array.isArray(parsed.students)) throw new Error('Invalid backup file.');
      saveLocalDB(parsed);
      return parsed.students.length;
    },

    async getSettings() {
      if (ensureFirebase()) {
        const doc = await fbDb.collection('config').doc('app').get();
        return doc.exists ? doc.data() : { allowSelfSignup: true };
      }
      return clone(getDB().settings || { allowSelfSignup: true });
    },

    async updateSettings(patch) {
      const session = getSession();
      if (!session || session.role !== 'super_admin') throw new Error('PERMISSION_DENIED: Super admin only.');
      if (ensureFirebase()) {
        await fbDb.collection('config').doc('app').set(patch, { merge: true });
        return patch;
      }
      const db = getDB();
      db.settings = Object.assign({}, db.settings, patch);
      saveLocalDB(db);
      return clone(db.settings);
    },

    /* ---------- Authentication ---------- */
    getCurrentUser() {
      return getSession();
    },

    async logout() {
      try {
        if (global.firebase && typeof global.firebase.auth === 'function') {
          await global.firebase.auth().signOut();
        }
      } catch (e) { /* ignore signOut errors */ }
      setSession(null);
    },

    async loginStaff(email, password) {
      const em = String(email || '').trim().toLowerCase();
      const pw = String(password || '');
      if (!em || !pw) throw new Error('Email and password are required.');

      if (global.firebase && typeof global.firebase.auth === 'function') {
        const cred = await global.firebase.auth().signInWithEmailAndPassword(em, pw);
        const uid = cred && cred.user ? cred.user.uid : '';
        await initCloudSync();
        const db = getDB();
        let user = db.staff.find(s => (uid && s.id === uid) || (s.email && s.email.toLowerCase() === em));
        if (!user && uid && typeof global.firebase.firestore === 'function') {
          const snap = await global.firebase.firestore().collection('staff').doc(uid).get();
          if (snap.exists) user = Object.assign({ id: snap.id }, snap.data());
        }
        if (!user || user.active === false) {
          await global.firebase.auth().signOut();
          throw new Error('Staff profile not found or inactive.');
        }
        const safe = clone(user);
        delete safe.password;
        setSession(safe);
        return safe;
      }

      throw new Error('Firebase Authentication is required for staff login.');
    },

    async loginStudent(identifier, pin) {
      await initCloudSync();
      const idf = String(identifier || '').trim().toLowerCase();
      const idfDigits = idf.replace(/\D/g, '');
      const p = String(pin || '').trim().toLowerCase();
      const db = getDB();
      const st = db.students.find(s =>
        (s.username.toLowerCase() === idf ||
          (s.email && s.email.toLowerCase() === idf) ||
          (idfDigits.length >= 7 && String(s.mobile || '').replace(/\D/g, '') === idfDigits)) &&
        (String(s.pin).toLowerCase() === p || String(s.picturePin || '').toLowerCase() === p)
      );
      if (!st) throw new Error('Wrong Login ID / Email / Contact Number or Password. Please try again.');
      if (st.status === 'pending') throw new Error('Your account is waiting for teacher approval.');
      if (st.status === 'inactive') throw new Error('Your account has been deactivated. Please contact your teacher.');
      const safe = Object.assign({ role: 'student' }, clone(st));
      delete safe.pin;
      setSession(safe);
      return safe;
    },

    async joinWithBatchCode({ name, mobile, grade, joinCode, pin, picturePin }) {
      const code = String(joinCode || '').trim().toUpperCase();
      const db = getDB();
      const batch = db.batches.find(b => b.joinCode.toUpperCase() === code && b.active !== false);
      if (!batch) throw new Error('Batch join code not found. Please check with your teacher.');
      const username = (name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'student') + Math.floor(100 + Math.random() * 900);
      const student = {
        id: uid('stu'),
        role: 'student',
        name: name.trim(),
        username,
        mobile: String(mobile || '').trim(),
        grade: String(grade || '').trim(),
        pin: String(pin || '1234').trim(),
        picturePin: picturePin || '',
        category: batch.category,
        branchId: batch.branchId,
        batchId: batch.id,
        teacherId: batch.teacherId,
        status: 'active',
        xp: 0,
        streak: 0,
        lastActive: new Date().toISOString(),
        micChecked: false,
        createdAt: new Date().toISOString()
      };
      if (ensureFirebase()) {
        await fbDb.collection('students').doc(student.id).set(student);
      } else {
        db.students.push(student);
        db.progress[student.id] = { days: {}, xp: 0, streak: 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true };
        saveLocalDB(db);
      }
      const safe = clone(student);
      delete safe.pin;
      setSession(safe);
      return { student: safe, batch: clone(batch) };
    },

    async quickRegister({ name, gradeOrProfession, mobile, email, branchId, username: customUser, pin }) {
      await initCloudSync();
      const db = getDB();
      const cleanMobile = String(mobile || '').trim();
      const mobileDigits = cleanMobile.replace(/\D/g, '');
      const cleanEmail = String(email || '').trim().toLowerCase();

      if (mobileDigits.length < 10) {
        throw new Error('Please enter a valid 10-digit contact number.');
      }
      if (db.students.some(s => String(s.mobile || '').replace(/\D/g, '') === mobileDigits)) {
        throw new Error('Number already exist. Please sign in with your existing account or use a different contact number.');
      }
      if (cleanEmail && db.students.some(s => s.email && s.email.toLowerCase() === cleanEmail)) {
        throw new Error('Email ID already exist. Please sign in with your existing account or use a different email.');
      }

      const category = global.OMEGA_SCORING.mapGradeToCategory(gradeOrProfession);
      const batch = db.batches.find(b => b.category === category && b.active !== false) || db.batches[0] || null;
      const base = (customUser || name).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
      let username = customUser ? base : ((base.slice(0, 10) || 'learner') + Math.floor(100 + Math.random() * 900));
      if (!username) username = 'learner' + Math.floor(1000 + Math.random() * 9000);
      if (db.students.some(s => s.username.toLowerCase() === username)) {
        if (customUser) throw new Error('That Login ID is already taken. Please choose another.');
        username = username + Math.floor(10 + Math.random() * 89);
      }
      const password = String(pin || '').trim();
      if (password.length < 4) throw new Error('Password / PIN must be at least 4 characters.');
      const student = {
        id: uid('stu'),
        role: 'student',
        name: name.trim(),
        username,
        email: cleanEmail,
        mobile: cleanMobile,
        grade: String(gradeOrProfession || '').trim(),
        pin: password,
        picturePin: '',
        category,
        branchId: branchId || (batch && batch.branchId) || 'br_pallikaranai',
        batchId: batch ? batch.id : null,
        teacherId: batch ? batch.teacherId : null,
        status: 'active',
        xp: 0,
        streak: 0,
        lastActive: new Date().toISOString(),
        micChecked: false,
        createdAt: new Date().toISOString()
      };
      const initProg = { days: {}, xp: 0, streak: 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true };
      const welcomeNote = {
        id: uid('not'),
        userId: student.id,
        type: 'info',
        title: 'Welcome to Your Learning Journey!',
        body: `Hi ${student.name}! Your Login ID is "${student.username}". Let's Learn · Practice · Evaluate · Fluency!`,
        read: false,
        createdAt: student.createdAt
      };
      db.students.push(student);
      db.progress[student.id] = initProg;
      db.notifications.push(welcomeNote);
      saveLocalDB(db, { col: 'students', id: student.id, data: student });
      await pushDocToCloud('progress', student.id, initProg);
      await pushDocToCloud('notifications', welcomeNote.id, welcomeNote);
      const safe = clone(student);
      delete safe.pin;
      return { student: safe, loginId: username, password, category, batch: batch ? clone(batch) : null };
    },

    async selfSignup({ name, mobile, gradeOrProfession, branchId, pin }) {
      const db = getDB();
      if (db.settings && db.settings.allowSelfSignup === false) {
        throw new Error('Self sign-up is currently disabled by the administrator.');
      }
      const category = global.OMEGA_SCORING.mapGradeToCategory(gradeOrProfession);
      const username = (name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'learner') + Math.floor(100 + Math.random() * 900);
      const student = {
        id: uid('stu'),
        role: 'student',
        name: name.trim(),
        username,
        mobile: String(mobile || '').trim(),
        grade: String(gradeOrProfession || '').trim(),
        pin: String(pin || '1234').trim(),
        picturePin: '',
        category,
        branchId: branchId || (db.branches[0] && db.branches[0].id) || 'br_pallikaranai',
        batchId: null,
        teacherId: null,
        status: 'pending',
        xp: 0,
        streak: 0,
        lastActive: null,
        micChecked: false,
        createdAt: new Date().toISOString()
      };
      if (ensureFirebase()) {
        await fbDb.collection('students').doc(student.id).set(student);
      } else {
        db.students.push(student);
        db.progress[student.id] = { days: {}, xp: 0, streak: 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true };
        saveLocalDB(db);
      }
      return { student: clone(student), category };
    },

    /* ---------- Student Progress & Telemetry ---------- */
    async getStudentBundle(studentId) {
      const session = getSession();
      const db = getDB();
      const st = db.students.find(s => s.id === studentId);
      if (!st) throw new Error('Student not found.');
      if (!canAccessStudent(session, st, db)) throw new Error('PERMISSION_DENIED: Cannot access this student.');

      const batch = db.batches.find(b => b.id === st.batchId) || null;
      const progress = db.progress[st.id] || { days: {}, xp: st.xp || 0, streak: st.streak || 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true };
      const attempts = db.attempts.filter(a => a.userId === st.id);
      const comments = db.comments.filter(c => c.studentId === st.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const notifications = db.notifications.filter(n => n.userId === st.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const assessments = db.assessments.filter(a => a.studentId === st.id);
      const customAssessments = (db.customAssessments || []).filter(ca =>
        (!ca.studentId && (!ca.category || ca.category === st.category)) || ca.studentId === st.id
      ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const videoClasses = (db.videoClasses || []).filter(vc =>
        (!vc.studentId && (!vc.category || vc.category === st.category)) || vc.studentId === st.id
      ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const certificate = db.certificates.find(c => c.studentId === st.id) || null;

      return clone({
        student: st,
        batch,
        progress,
        attempts,
        comments,
        notifications,
        assessments,
        customAssessments,
        videoClasses,
        certificate
      });
    },

    async markMicChecked(studentId) {
      const db = getDB();
      const st = db.students.find(s => s.id === studentId);
      if (st) {
        st.micChecked = true;
        saveLocalDB(db);
        const s = getSession();
        if (s && s.id === studentId) { s.micChecked = true; setSession(s); }
      }
    },

    async recordAttempt(attempt, opts = {}) {
      const payload = Object.assign({
        id: uid('att'),
        userId: attempt.userId,
        batchId: attempt.batchId || null,
        category: attempt.category,
        day: Number(attempt.day) || 0,
        step: Number(attempt.step) || 0,
        activityType: attempt.activityType,
        itemText: attempt.itemText || '',
        transcript: attempt.transcript || '',
        accuracyPct: attempt.accuracyPct ?? null,
        wpm: attempt.wpm ?? null,
        fillerCount: attempt.fillerCount ?? 0,
        wordsSpoken: attempt.wordsSpoken ?? 0,
        durationSec: attempt.durationSec ?? 0,
        attemptNo: attempt.attemptNo || 1,
        score: Number(attempt.score) || 0,
        timestamp: attempt.timestamp || new Date().toISOString(),
        device: attempt.device || deviceLabel()
      });

      if (!isOnline() || opts.forceOffline) {
        await OfflineQueue.enqueue({ op: 'recordAttempt', payload });
        return { queued: true, payload };
      }

      const db = getDB();
      db.attempts.push(payload);
      const st = db.students.find(s => s.id === payload.userId);
      if (st) {
        st.lastActive = payload.timestamp;
        pushDocToCloud('students', st.id, { lastActive: st.lastActive });
      }
      saveLocalDB(db, { col: 'attempts', id: payload.id, data: payload });
      return { queued: false, payload };
    },

    async saveDayProgress(studentId, dayNum, dayData, summaryPatch, opts = {}) {
      const payload = {
        studentId,
        day: Number(dayNum),
        dayData: Object.assign({
          status: 'completed',
          done: true,
          stars: dayData.stars || 1,
          bestScore: dayData.bestScore ?? dayData.score ?? 0,
          score: dayData.bestScore ?? dayData.score ?? 0,
          timeSpent: dayData.timeSpent || 0,
          completedAt: dayData.completedAt || new Date().toISOString(),
          practiceTaskDone: !!dayData.practiceTaskDone
        }, dayData),
        summaryPatch: summaryPatch || {}
      };

      if (!isOnline() || opts.forceOffline) {
        await OfflineQueue.enqueue({ op: 'saveDayProgress', payload });
        return { queued: true, payload };
      }

      const db = getDB();
      db.progress[studentId] = db.progress[studentId] || { days: {}, xp: 0, streak: 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true };
      const prev = db.progress[studentId].days[dayNum] || {};
      db.progress[studentId].days[dayNum] = Object.assign({}, prev, payload.dayData, {
        stars: Math.max(prev.stars || 0, payload.dayData.stars || 0),
        bestScore: Math.max(prev.bestScore || prev.score || 0, payload.dayData.bestScore || 0),
        score: Math.max(prev.bestScore || prev.score || 0, payload.dayData.bestScore || 0),
        timeSpent: (prev.timeSpent || 0) + (payload.dayData.timeSpent || 0)
      });
      if (payload.dayData.practiceTaskDone) {
        db.progress[studentId].hw = db.progress[studentId].hw || {};
        db.progress[studentId].hw[dayNum] = true;
      }
      Object.assign(db.progress[studentId], payload.summaryPatch);
      const st = db.students.find(s => s.id === studentId);
      if (st) {
        if (payload.summaryPatch.xp != null) st.xp = payload.summaryPatch.xp;
        if (payload.summaryPatch.streak != null) st.streak = payload.summaryPatch.streak;
        st.lastActive = new Date().toISOString();
        pushDocToCloud('students', st.id, { xp: st.xp, streak: st.streak, lastActive: st.lastActive });
      }
      saveLocalDB(db, { col: 'progress', id: studentId, data: db.progress[studentId] });
      return { queued: false, payload };
    },

    async syncOfflineQueue() {
      if (!isOnline()) return { synced: 0, remaining: (await OfflineQueue.list()).length };
      const items = await OfflineQueue.list();
      let synced = 0;
      for (const item of items) {
        try {
          if (item.op === 'recordAttempt') {
            await this.recordAttempt(item.payload);
          } else if (item.op === 'saveDayProgress') {
            await this.saveDayProgress(item.payload.studentId, item.payload.day, item.payload.dayData, item.payload.summaryPatch);
          }
          await OfflineQueue.remove(item.qid);
          synced++;
        } catch (e) {
          break;
        }
      }
      const remaining = (await OfflineQueue.list()).length;
      return { synced, remaining };
    },

    async markNotificationsRead(studentId) {
      const db = getDB();
      db.notifications.forEach(n => { if (n.userId === studentId) n.read = true; });
      saveLocalDB(db);
    },

    async pushNotification(userId, { title, body, type = 'info' }) {
      const db = getDB();
      const note = { id: uid('not'), userId, title, body, type, read: false, createdAt: new Date().toISOString() };
      db.notifications.push(note);
      saveLocalDB(db);
      return note;
    },

    /* ---------- Admin / Teacher Portal Queries (Role-Scoped) ---------- */
    async getAdminScopeData() {
      const session = getSession();
      assertStaff(session);
      const db = getDB();

      const branches = session.role === 'super_admin'
        ? db.branches
        : db.branches.filter(b => b.id === session.branchId);

      const institutions = session.role === 'super_admin'
        ? db.institutions
        : db.institutions.filter(i => !i.branchId || i.branchId === session.branchId);

      const staff = session.role === 'super_admin'
        ? db.staff
        : session.role === 'branch_admin'
          ? db.staff.filter(s => s.branchId === session.branchId)
          : db.staff.filter(s => s.id === session.id);

      const batches = db.batches.filter(b => canAccessBatch(session, b));
      const batchIds = new Set(batches.map(b => b.id));

      const students = db.students.filter(st => {
        if (session.role === 'super_admin') return true;
        if (session.role === 'branch_admin') return st.branchId === session.branchId;
        return batchIds.has(st.batchId);
      });
      const studentIds = new Set(students.map(s => s.id));

      const progress = {};
      students.forEach(s => { progress[s.id] = db.progress[s.id] || { days: {} }; });

      const attempts = db.attempts.filter(a => studentIds.has(a.userId));
      const assessments = db.assessments.filter(a => studentIds.has(a.studentId));
      const customAssessments = db.customAssessments || [];
      const videoClasses = db.videoClasses || [];
      const comments = db.comments.filter(c => studentIds.has(c.studentId));
      const certificates = db.certificates.filter(c => studentIds.has(c.studentId));

      return clone({
        session,
        settings: db.settings || { allowSelfSignup: true },
        branches,
        institutions,
        staff: staff.map(s => { const c = clone(s); delete c.password; return c; }),
        batches,
        students,
        progress,
        attempts,
        assessments,
        customAssessments,
        videoClasses,
        comments,
        certificates
      });
    },

    async addTeacherComment(studentId, { comment, recommendedPractice }) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      const st = db.students.find(s => s.id === studentId);
      if (!canAccessStudent(session, st, db)) throw new Error('PERMISSION_DENIED');
      const entry = {
        id: uid('cmt'),
        studentId,
        teacherId: session.id,
        teacherName: session.name,
        comment: comment.trim(),
        recommendedPractice: (recommendedPractice || '').trim(),
        createdAt: new Date().toISOString()
      };
      db.comments.push(entry);
      const note = {
        id: uid('not'),
        userId: studentId,
        type: 'teacher',
        title: `Message from ${session.name}`,
        body: entry.comment + (entry.recommendedPractice ? ` · Practice: ${entry.recommendedPractice}` : ''),
        read: false,
        createdAt: entry.createdAt
      };
      db.notifications.push(note);
      saveLocalDB(db, { col: 'comments', id: entry.id, data: entry });
      pushDocToCloud('notifications', note.id, note);
      return clone(entry);
    },

    async postVideoClass({ title, category, studentId, day, videoUrl, description }) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      db.videoClasses = db.videoClasses || [];
      const item = {
        id: uid('vid'),
        title: title.trim(),
        category: category || '',
        studentId: studentId || '',
        day: day ? Number(day) : null,
        videoUrl: (videoUrl || '').trim(),
        description: (description || '').trim(),
        postedBy: session.name,
        createdAt: new Date().toISOString()
      };
      db.videoClasses.push(item);
      // Notify matching students
      db.students.forEach(st => {
        if ((item.studentId && st.id === item.studentId) || (!item.studentId && (!item.category || st.category === item.category))) {
          const n = {
            id: uid('not'), userId: st.id, type: 'video',
            title: `🎥 New Video Class: ${item.title}`,
            body: item.description || 'Your teacher posted a new video class.',
            read: false, createdAt: item.createdAt
          };
          db.notifications.push(n);
          pushDocToCloud('notifications', n.id, n);
        }
      });
      saveLocalDB(db, { col: 'videoClasses', id: item.id, data: item });
      return clone(item);
    },

    async deleteVideoClass(id) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      db.videoClasses = (db.videoClasses || []).filter(v => v.id !== id);
      saveLocalDB(db, { col: 'videoClasses', id, del: true });
    },

    async postCustomAssessment({ title, category, studentId, prompt, dueDate, videoUrl }) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      db.customAssessments = db.customAssessments || [];
      const item = {
        id: uid('casm'),
        title: title.trim(),
        category: category || '',
        studentId: studentId || '',
        prompt: (prompt || '').trim(),
        dueDate: dueDate || '',
        videoUrl: (videoUrl || '').trim(),
        postedBy: session.name,
        createdAt: new Date().toISOString()
      };
      db.customAssessments.push(item);
      db.students.forEach(st => {
        if ((item.studentId && st.id === item.studentId) || (!item.studentId && (!item.category || st.category === item.category))) {
          const n = {
            id: uid('not'), userId: st.id, type: 'assessment',
            title: `📝 New Assessment: ${item.title}`,
            body: item.prompt || 'Open your lab to complete this assessment.',
            read: false, createdAt: item.createdAt
          };
          db.notifications.push(n);
          pushDocToCloud('notifications', n.id, n);
        }
      });
      saveLocalDB(db, { col: 'customAssessments', id: item.id, data: item });
      return clone(item);
    },

    async deleteCustomAssessment(id) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      db.customAssessments = (db.customAssessments || []).filter(a => a.id !== id);
      saveLocalDB(db, { col: 'customAssessments', id, del: true });
    },

    async saveAssessmentRubric(studentId, day, rubric, notes) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      const st = db.students.find(s => s.id === studentId);
      if (!canAccessStudent(session, st, db)) throw new Error('PERMISSION_DENIED');
      const idx = db.assessments.findIndex(a => a.studentId === studentId && Number(a.day) === Number(day));
      const rec = {
        id: idx >= 0 ? db.assessments[idx].id : uid('asm'),
        studentId,
        day: Number(day),
        rubric: {
          pronunciation: Number(rubric.pronunciation) || 2,
          fluency: Number(rubric.fluency) || 2,
          grammar: Number(rubric.grammar) || 2,
          content: Number(rubric.content) || 2,
          delivery: Number(rubric.delivery) || 2
        },
        notes: notes || '',
        assessedBy: session.name,
        assessedAt: new Date().toISOString()
      };
      if (idx >= 0) db.assessments[idx] = rec;
      else db.assessments.push(rec);
      saveLocalDB(db, { col: 'assessments', id: rec.id, data: rec });
      return clone(rec);
    },

    async issueCertificate(studentId, bandCode) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      const st = db.students.find(s => s.id === studentId);
      if (!canAccessStudent(session, st, db)) throw new Error('PERMISSION_DENIED');
      const cert = {
        id: uid('cert'),
        studentId,
        studentName: st.name,
        category: st.category,
        band: bandCode,
        issuedBy: session.name,
        issuedAt: new Date().toISOString()
      };
      const idx = db.certificates.findIndex(c => c.studentId === studentId);
      if (idx >= 0) db.certificates[idx] = cert;
      else db.certificates.push(cert);
      const cn = {
        id: uid('not'),
        userId: studentId,
        type: 'badge',
        title: '🎓 Certificate Issued!',
        body: `Congratulations! Your Omega Tech certificate (${bandCode}) is ready to download.`,
        read: false,
        createdAt: cert.issuedAt
      };
      db.notifications.push(cn);
      saveLocalDB(db, { col: 'certificates', id: cert.id, data: cert });
      pushDocToCloud('notifications', cn.id, cn);
      return clone(cert);
    },

    /* ---------- Management CRUD ---------- */
    async createBranch({ name, city, phone }) {
      const session = getSession();
      if (!session || session.role !== 'super_admin') throw new Error('PERMISSION_DENIED');
      const db = getDB();
      const br = { id: uid('br'), name: name.trim(), city: (city || name).trim(), phone: phone || '' };
      db.branches.push(br);
      saveLocalDB(db);
      return clone(br);
    },

    async createInstitution({ name, type, branchId, mouDate }) {
      const session = getSession();
      if (!session || !['super_admin', 'branch_admin'].includes(session.role)) throw new Error('PERMISSION_DENIED');
      const db = getDB();
      const inst = { id: uid('inst'), name: name.trim(), type: type || 'School', branchId: branchId || session.branchId, mouDate: mouDate || new Date().toISOString().slice(0, 10) };
      db.institutions.push(inst);
      saveLocalDB(db);
      return clone(inst);
    },

    async createStaff({ name, email, password, role, branchId }) {
      const session = getSession();
      if (!session || !['super_admin', 'branch_admin'].includes(session.role)) throw new Error('PERMISSION_DENIED');
      const db = getDB();
      if (db.staff.some(s => s.email.toLowerCase() === email.toLowerCase())) throw new Error('Email already exists.');
      const st = { id: uid('stf'), name: name.trim(), email: email.trim().toLowerCase(), password: password || 'omega123', role: role || 'teacher', branchId: branchId || session.branchId, active: true };
      db.staff.push(st);
      saveLocalDB(db);
      return clone(st);
    },

    async createBatch({ name, category, branchId, teacherId, institutionId, startDate, joinCode, unlockMode }) {
      const session = getSession();
      if (!session || !['super_admin', 'branch_admin'].includes(session.role)) throw new Error('PERMISSION_DENIED');
      const db = getDB();
      const code = (joinCode || (category.slice(0, 3).toUpperCase() + Math.floor(1000 + Math.random() * 9000))).toUpperCase();
      const batch = {
        id: uid('bat'),
        name: name.trim(),
        category,
        branchId: branchId || session.branchId,
        teacherId,
        institutionId: institutionId || '',
        startDate: startDate || new Date().toISOString().slice(0, 10),
        joinCode: code,
        unlockMode: unlockMode || 'sequential', // 'sequential' | 'open'
        schedule: '6 sessions/week (W1–5), 5 sessions/week (W6–8)',
        active: true
      };
      db.batches.push(batch);
      saveLocalDB(db, { col: 'batches', id: batch.id, data: batch });
      return clone(batch);
    },

    async updateBatch(batchId, patch) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      const b = db.batches.find(x => x.id === batchId);
      if (!canAccessBatch(session, b)) throw new Error('PERMISSION_DENIED');
      Object.assign(b, patch);
      saveLocalDB(db, { col: 'batches', id: b.id, data: b });
      return clone(b);
    },

    async bulkAddStudents(batchId, rows) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      const batch = db.batches.find(b => b.id === batchId);
      if (!canAccessBatch(session, batch)) throw new Error('PERMISSION_DENIED');
      const added = [];
      for (const r of rows) {
        if (!r.name) continue;
        const mDigits = String(r.mobile || '').replace(/\D/g, '');
        if (mDigits.length >= 10 && db.students.some(s => String(s.mobile || '').replace(/\D/g, '') === mDigits)) {
          throw new Error(`Number already exist (${r.mobile}). Duplicate contact numbers are not allowed.`);
        }
        const username = (r.username || (r.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 9) + Math.floor(100 + Math.random() * 900)));
        const st = {
          id: uid('stu'),
          role: 'student',
          name: r.name.trim(),
          username,
          mobile: String(r.mobile || '').trim(),
          grade: String(r.grade || '').trim(),
          pin: String(r.pin || '1234').trim(),
          picturePin: r.picturePin || '',
          category: batch.category,
          branchId: batch.branchId,
          batchId: batch.id,
          teacherId: batch.teacherId,
          status: 'active',
          xp: 0,
          streak: 0,
          lastActive: null,
          micChecked: false,
          createdAt: new Date().toISOString()
        };
        const initP = { days: {}, xp: 0, streak: 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true };
        db.students.push(st);
        db.progress[st.id] = initP;
        pushDocToCloud('students', st.id, st);
        pushDocToCloud('progress', st.id, initP);
        added.push(st);
      }
      saveLocalDB(db);
      return clone(added);
    },

    async updateStudentAdmin(studentId, patch) {
      const session = getSession();
      assertStaff(session);
      const db = getDB();
      const st = db.students.find(s => s.id === studentId);
      if (!st) throw new Error('Student not found');
      if (session.role === 'branch_admin' && st.branchId !== session.branchId) throw new Error('PERMISSION_DENIED');
      if (patch.batchId) {
        const b = db.batches.find(x => x.id === patch.batchId);
        if (b) {
          st.batchId = b.id;
          st.category = b.category;
          st.branchId = b.branchId;
          st.teacherId = b.teacherId;
        }
      }
      if (patch.pin != null) st.pin = String(patch.pin);
      if (patch.picturePin != null) st.picturePin = String(patch.picturePin);
      if (patch.status != null) st.status = patch.status;
      if (patch.name != null) st.name = patch.name;
      saveLocalDB(db, { col: 'students', id: st.id, data: st });
      return clone(st);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      API.syncOfflineQueue().then(res => {
        if (res.synced > 0) notifyListeners();
      });
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  } else {
    global.OMEGA_API = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
