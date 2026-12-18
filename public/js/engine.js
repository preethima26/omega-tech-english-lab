/**
 * Omega Tech English Lab — Shared Student Portal Engine (engine.js)
 *
 * Reuses the exact engine from the 5 standalone apps and extends it with:
 * - Cloud/API sync + IndexedDB offline queue via window.OMEGA_API
 * - Batch unlockMode ('open' | 'sequential')
 * - Voice Lab tab (Read-Aloud, Shadowing, JAM topics)
 * - My Report tab (6-skill radar, CEFR band, Day 1 vs Now, Teacher Comments)
 * - Notifications bell (teacher messages, practice reminders, badges)
 * - First-login Mic Check modal + clear "Mic ready / Self-check mode" badge
 * - Full attempt telemetry for every activity
 */
(function (global) {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
  const dstr = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const words = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  const FILL = /\b(um+|uh+|er+|erm|hmm+|like|basically|actually|you know)\b/g;

  function compare(target, said) {
    const a = words(target), b = words(said);
    const L = [];
    for (let i = 0; i <= a.length; i++) { L[i] = []; for (let j = 0; j <= b.length; j++) L[i][j] = 0; }
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        L[i][j] = a[i - 1] === b[j - 1] ? L[i - 1][j - 1] + 1 : Math.max(L[i - 1][j], L[i][j - 1]);
    const hit = Array(a.length).fill(false);
    let i = a.length, j = b.length;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) { hit[i - 1] = true; i--; j--; }
      else if (L[i - 1][j] >= L[i][j - 1]) i--; else j--;
    }
    const tw = String(target).split(/\s+/); let k = 0;
    const html = tw.map(w => {
      const ok = words(w).length ? hit[k++] : true;
      return '<span class="' + (ok ? 'wok' : 'wno') + '">' + esc(w) + '</span>';
    }).join(' ');
    return {
      pct: a.length ? Math.min(100, Math.round(L[a.length][b.length] / Math.max(a.length, b.length * 0.85) * 100)) : 0,
      html
    };
  }

  function radarSvg(skills, size = 240) {
    const keys = [
      ['pronunciation', 'Pronunciation'],
      ['fluency', 'Fluency'],
      ['grammar', 'Grammar'],
      ['vocabulary', 'Vocabulary'],
      ['listening', 'Listening'],
      ['conversation', 'Conversation']
    ];
    const cx = size / 2, cy = size / 2, R = size * 0.34;
    const pt = (idx, pct) => {
      const ang = -Math.PI / 2 + (idx * 2 * Math.PI / keys.length);
      const r = (Math.max(5, pct || 0) / 100) * R;
      return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    };
    const rings = [25, 50, 75, 100].map(p => {
      const pts = keys.map((_, i) => pt(i, p).map(n => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="var(--line,#d8d4e6)" stroke-width="1"/>`;
    }).join('');
    const axes = keys.map((k, i) => {
      const [x, y] = pt(i, 100);
      const [lx, ly] = pt(i, 126);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line,#d8d4e6)" stroke-width="1"/>
              <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="10.5" font-weight="700" fill="currentColor">${k[1]}</text>`;
    }).join('');
    const poly = keys.map((k, i) => pt(i, skills[k[0]] || 0).map(n => n.toFixed(1)).join(',')).join(' ');
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Six-skill ability radar chart">${rings}${axes}<polygon points="${poly}" fill="var(--pri,#5b21b6)" fill-opacity="0.25" stroke="var(--pri,#5b21b6)" stroke-width="2.5"/></svg>`;
  }

  const VOICE_LAB_BANK = {
    'grade1-3': {
      readAloud: [
        'My name is bright and sunny. I wake up early, brush my teeth, and smile at my family.',
        'The little yellow bird sits on a green tree and sings a happy song every morning.'
      ],
      shadowing: ['Good morning, teacher!', 'May I come in, please?', 'Thank you for helping me.', 'I love reading English stories.'],
      jam: ['My favourite toy', 'My best friend at school', 'What I do on Sunday morning']
    },
    'grade4-6': {
      readAloud: [
        'Every morning our school garden comes alive with butterflies and birds. My friends and I water the plants before the assembly bell rings.',
        'Reading a new storybook takes me on an adventure without leaving my chair. I learn five new words every week.'
      ],
      shadowing: ['Could you please explain that again?', 'I think teamwork makes every project easier.', 'Yesterday we visited the science museum.'],
      jam: ['A hobby I enjoy after school', 'My favourite festival and why', 'If I could invent a robot']
    },
    'grade7-12': {
      readAloud: [
        'Clear communication is not about using complicated words; it is about expressing your ideas with clarity, structure, and confidence.',
        'When we prepare for a debate or presentation, pausing briefly between key points helps the audience absorb our message.'
      ],
      shadowing: ['From my perspective, technology supports learning when used responsibly.', 'Let me illustrate that with a quick example.', 'To summarise my point, consistency beats last-minute cramming.'],
      jam: ['Should smartphones be allowed in schools?', 'How sports build leadership', 'One skill every teenager should learn']
    },
    'college': {
      readAloud: [
        'During campus placements, recruiters look for candidates who listen carefully, structure their answers logically, and speak with calm assurance.',
        'Collaborating across departments taught me how to align technical goals with real user needs and deliver results on schedule.'
      ],
      shadowing: ['Thank you for the opportunity to introduce myself today.', 'I would like to build on the point raised earlier.', 'Based on our project metrics, we reduced response time by thirty percent.'],
      jam: ['Tell me about yourself (60s elevator pitch)', 'A challenge you overcame in a team project', 'AI and the future of careers']
    },
    'pro': {
      readAloud: [
        'To keep our Q3 roadmap on track, I recommend prioritising the customer onboarding flow while deferring non-critical UI enhancements to next sprint.',
        'Thank you for raising that risk. Let us review the root cause, align on mitigation steps, and confirm ownership before we wrap up.'
      ],
      shadowing: ['Let us align on the key decision before diving into details.', 'I appreciate your perspective; here is an alternative approach.', 'To recap our action items and timelines for this week…'],
      jam: ['Pitch a process improvement to leadership', 'Handle a difficult client escalation calmly', 'Give a 60-second executive status update']
    }
  };

  let activeCleanup = null;

  async function mountStudentPortal(root, categoryKey, subRoute) {
    if (activeCleanup) { try { activeCleanup(); } catch (e) {} activeCleanup = null; }

    const session = global.OMEGA_API.getCurrentUser();
    if (!session) {
      location.hash = '#/login/student';
      return;
    }

    const isStaffPreview = ['super_admin', 'branch_admin', 'teacher'].includes(session.role);
    const catKey = categoryKey || session.category || 'grade4-6';
    const A = global.OMEGA_CONTENT && global.OMEGA_CONTENT[catKey];
    if (!A) {
      root.innerHTML = `<div style="padding:40px;text-align:center"><h2>Content not loaded for ${esc(catKey)}</h2><button class="om-btn" onclick="location.hash='#/'">Back Home</button></div>`;
      return;
    }

    // Load student bundle from API (or staff preview bundle)
    let bundle;
    if (isStaffPreview) {
      const admData = await global.OMEGA_API.getAdminScopeData();
      bundle = {
        student: { id: 'preview_' + catKey, name: session.name + ' (Preview)', category: catKey, batchId: null, micChecked: true, xp: 0, streak: 0 },
        batch: { unlockMode: 'sequential' },
        progress: { days: {}, xp: 0, streak: 0, last: '', acc: [], wpm: [], quiz: [], hw: {}, sound: true },
        attempts: [], comments: [], notifications: [], assessments: [],
        customAssessments: (admData.customAssessments || []).filter(ca => !ca.category || ca.category === catKey),
        videoClasses: (admData.videoClasses || []).filter(vc => !vc.category || vc.category === catKey),
        certificate: null
      };
    } else {
      bundle = await global.OMEGA_API.getStudentBundle(session.id);
    }
    let P = Object.assign({ days: {}, xp: 0, streak: 0, last: '', name: bundle.student.name, acc: [], wpm: [], quiz: [], hw: {}, sound: true }, bundle.progress);
    P.name = bundle.student.name;

    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => [...r.querySelectorAll(s)];
    const N = A.days.length;
    const weekOf = n => Math.min(8, Math.ceil(n * 8 / N));
    const modOf = n => A.modules.findIndex(m => n >= m.d[0] && n <= m.d[1]);
    const doneCount = () => Object.values(P.days).filter(d => d && (d.done || d.status === 'completed')).length;
    const nextDay = () => { for (let i = 1; i <= N; i++) if (!(P.days[i] && (P.days[i].done || P.days[i].status === 'completed'))) return i; return N; };
    const isDayUnlocked = n => {
      if (bundle.batch && bundle.batch.unlockMode === 'open') return true;
      if (n <= 1) return true;
      return !!(P.days[n - 1] && (P.days[n - 1].done || P.days[n - 1].status === 'completed'));
    };
    const level = () => {
      let L = A.levels[0];
      A.levels.forEach(l => { if (P.xp >= l[0]) L = l; });
      const i = A.levels.indexOf(L), nx = A.levels[i + 1];
      return { name: L[1], i, next: nx ? nx[0] : null, base: L[0] };
    };

    const B = global.OMEGA_CONFIG.brand;
    const unreadCount = () => (bundle.notifications || []).filter(n => !n.read).length;

    root.innerHTML = `
      <header class="top"><div class="topin">
        <button class="brand" data-v="home" aria-label="Home">
          <img src="assets/omega-logo.jpg" alt="Omega Tech" width="44" height="44" style="width:44px;height:44px;object-fit:contain;border-radius:10px;background:#fff">
          <span><b>${esc(A.title)}</b><small>${esc(A.sub)}</small></span>
        </button>
        <nav class="nav" aria-label="Main">
          <button data-v="home">${A.pro ? 'Dashboard' : '🏠 Home'}</button>
          <button data-v="journey">${A.pro ? 'Curriculum' : '🗺️ Journey'}</button>
          <button data-v="gym">${A.pro ? 'Drills' : '💪 Gym'}</button>
          <button data-v="voicelab">${A.pro ? 'Voice Lab' : '🎙️ Voice Lab'}</button>
          <button data-v="phonics">${A.pro ? 'Phonics' : '🔤 Phonics'}</button>
          <button data-v="videos">${A.pro ? 'Video Classes' : '🎥 Videos'}</button>
          <button data-v="report">${A.pro ? 'My Report' : '📋 My Report'}</button>
          <button data-v="stats">${A.pro ? 'Analytics' : '📊 Progress'}</button>
        </nav>
        <div class="hud">
          <span class="chip">⭐ XP <b id="hxp">${P.xp}</b></span>
          <span class="chip">🔥 <b id="hst">${P.streak}</b></span>
          <span class="chip lv">🏅 <b id="hlv"></b></span>
          <span id="syncPill" class="sync-pill" style="display:none">Offline Queue: 0</span>
          <button class="vb" id="vb" title="Tap to run microphone check">…</button>
          <button id="bellBtn" aria-label="Notifications">🔔<span class="bell-dot" id="bellDot" style="display:none">0</span></button>
          <button id="snd" aria-pressed="${P.sound}">${P.sound ? (A.pro ? 'SOUND ON' : '🔊') : (A.pro ? 'SOUND OFF' : '🔇')}</button>
          <button id="stuLogoutBtn" title="${isStaffPreview ? 'Back to Admin Portal' : 'Sign out'}">${isStaffPreview ? '← Admin' : 'Exit'}</button>
        </div>
      </div></header>
      <main id="main"></main>
      <footer class="foot">
        <span>${esc(B.name)} · ${esc(B.tagline)}</span>
        <span>${esc(B.phone)} · ${esc(B.email)} · ${esc(B.web)}</span>
        <span>Voice scoring uses Web Speech API (en-IN) with Self-Check fallback.</span>
      </footer>
      <div id="modalRoot"></div>
    `;

    function toast(t) {
      const d = document.createElement('div');
      d.className = 'toast';
      d.textContent = t;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 3400);
    }

    let AC = null;
    function beep(seq, type) {
      if (!P.sound) return;
      try {
        AC = AC || new (window.AudioContext || window.webkitAudioContext)();
        const t = AC.currentTime;
        seq.forEach((n, i) => {
          const o = AC.createOscillator(), g = AC.createGain();
          o.type = type || 'triangle';
          o.frequency.value = n[0];
          g.gain.setValueAtTime(.07, t + i * .1);
          g.gain.exponentialRampToValueAtTime(.001, t + i * .1 + n[1]);
          o.connect(g); g.connect(AC.destination);
          o.start(t + i * .1); o.stop(t + i * .1 + n[1] + .02);
        });
      } catch (e) {}
    }
    const FX = {
      ok: () => beep([[660, .1], [880, .16]]),
      bad: () => beep([[220, .16], [160, .22]], 'sawtooth'),
      win: () => beep([[523, .12], [659, .12], [784, .12], [1047, .3]]),
      tap: () => beep([[520, .05]])
    };
    function confetti() {
      const e = A.confetti || ['🎉', '⭐', '✨', '🎊'];
      for (let i = 0; i < 24; i++) {
        const s = document.createElement('span');
        s.className = 'conf';
        s.textContent = e[i % e.length];
        s.style.left = Math.random() * 100 + 'vw';
        s.style.animationDelay = Math.random() * .7 + 's';
        document.body.appendChild(s);
        setTimeout(() => s.remove(), 3000);
      }
    }

    /* ---------- Voice (Web Speech API en-IN + speechSynthesis) ---------- */
    const V = { d: null, t: null, on: false, buf: '', part: '', done: null, live: null, single: true };
    function browserDict() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return null;
      let rec = null, cb = {}, err = '';
      return {
        onPartial: f => cb.p = f,
        onFinal: f => cb.f = f,
        onState: f => cb.s = f,
        start() {
          return new Promise((res, rej) => {
            err = '';
            try { rec = new SR(); } catch (x) { rej({ code: 'unavailable' }); return; }
            rec.lang = 'en-IN';
            rec.interimResults = true;
            rec.continuous = !V.single;
            let st = false;
            rec.onstart = () => { st = true; cb.s && cb.s({ state: 'listening' }); res(); };
            rec.onresult = e => {
              let f = '', it = '';
              for (let i = e.resultIndex; i < e.results.length; i++) {
                const r = e.results[i];
                if (r.isFinal) f += r[0].transcript; else it += r[0].transcript;
              }
              if (it && cb.p) cb.p({ text: it });
              if (f && cb.f) cb.f({ text: f });
            };
            rec.onerror = e => {
              err = e.error || '';
              if (!st) rej({ code: /not-allowed|service-not-allowed/.test(err) ? 'not_granted' : 'unavailable' });
            };
            rec.onend = () => { cb.s && cb.s({ state: 'idle', reason: /not-allowed/.test(err) ? 'not_granted' : 'stopped' }); };
            try { rec.start(); } catch (x) { rej({ code: 'unavailable' }); }
          });
        },
        stop() { try { rec && rec.stop(); } catch (e) {} return Promise.resolve(); }
      };
    }
    function browserTts() {
      const S = window.speechSynthesis;
      if (!S || !window.SpeechSynthesisUtterance) return null;
      let cb = {}, tok = 0;
      const pick = () => {
        const v = (S.getVoices() || []).filter(v => /^en/i.test(v.lang));
        return v.find(x => /en-IN/i.test(x.lang)) || v.find(x => /en-GB|en-US/i.test(x.lang)) || v[0] || null;
      };
      return {
        onState: f => cb.s = f,
        stop() { tok++; S.cancel(); cb.s && cb.s({ state: 'idle' }); return Promise.resolve(); },
        speak(text, o = {}) {
          S.cancel(); const my = ++tok;
          return new Promise(res => {
            const u = new SpeechSynthesisUtterance(String(text));
            const v = pick(); if (v) u.voice = v;
            u.lang = v ? v.lang : 'en-IN';
            u.rate = o.rate || 1; u.pitch = o.pitch || 1;
            u.onstart = () => cb.s && cb.s({ state: 'speaking' });
            u.onend = u.onerror = () => { if (my === tok) cb.s && cb.s({ state: 'idle' }); res(); };
            S.speak(u);
          });
        }
      };
    }
    function badge() {
      const b = $('#vb'); if (!b) return;
      b.className = 'vb ' + (V.d ? 'ok' : 'off');
      b.textContent = V.d ? (A.pro ? 'MIC READY' : '🎤 Mic ready') : (A.pro ? 'SELF-CHECK MODE' : '⌨️ Self-check mode');
    }
    function initVoice() {
      V.d = browserDict();
      V.t = browserTts();
      if (V.d) {
        V.d.onPartial(e => { V.part = e.text || ''; V.live && V.live((V.buf + ' ' + V.part).trim()); });
        V.d.onFinal(e => { V.buf = (V.buf + ' ' + (e.text || '')).trim(); V.part = ''; V.live && V.live(V.buf); if (V.single) V.d.stop().catch(() => {}); });
        V.d.onState(e => {
          V.on = e.state !== 'idle';
          $$('.mic').forEach(m => m.classList.toggle('rec', V.on));
          if (e.state === 'idle') {
            const t = (V.buf + ' ' + V.part).trim(); V.buf = ''; V.part = '';
            const f = V.done; V.done = null;
            if (e.reason === 'not_granted') toast('Microphone blocked. Self-check buttons are ready!');
            f && f(t);
          }
        });
      }
      if (V.t) V.t.onState(e => { $$('.spk').forEach(b => b.classList.toggle('speaking', e.state === 'speaking')); });
      badge();
    }
    function speak(text, o = {}) {
      if (!V.t || !P.sound) return Promise.resolve();
      return Promise.resolve(V.t.speak(String(text).replace(/_+/g, 'blank'), { rate: o.rate || 1 })).catch(() => {});
    }
    function stopSpeak() { try { V.t && V.t.stop().catch(() => {}); } catch (e) {} }
    function listen(onDone, onLive, single = true) {
      if (!V.d) { toast('Speech recognition unavailable in this browser. Use Self-Check mode!'); return false; }
      if (V.on) { V.d.stop().catch(() => {}); return true; }
      stopSpeak(); V.buf = ''; V.part = ''; V.done = onDone; V.live = onLive; V.single = single;
      V.d.start().catch(() => { V.done = null; toast('Could not start microphone. You can use Self-Check mode.'); });
      return true;
    }

    async function updateSyncBadge() {
      const q = await global.OMEGA_API.OfflineQueue.list();
      const el = $('#syncPill');
      if (!el) return;
      if (q.length > 0) {
        el.style.display = 'inline-block';
        el.textContent = `Offline Queue: ${q.length}`;
      } else {
        el.style.display = 'none';
      }
    }

    async function logAttempt(data) {
      if (isStaffPreview) return { queued: false };
      const res = await global.OMEGA_API.recordAttempt(Object.assign({
        userId: bundle.student.id,
        batchId: bundle.student.batchId,
        category: catKey,
        day: RUN ? RUN.n : 0,
        step: RUN ? RUN.i : 0
      }, data));
      bundle = await global.OMEGA_API.getStudentBundle(bundle.student.id);
      updateSyncBadge();
      return res;
    }

    function hud() {
      const L = level();
      $('#hxp').textContent = P.xp;
      $('#hst').textContent = P.streak;
      $('#hlv').textContent = L.name;
      const u = unreadCount();
      const dot = $('#bellDot');
      if (dot) { dot.style.display = u ? 'inline-flex' : 'none'; dot.textContent = u; }
    }

    function ring(p, size, label) {
      const r = size / 2 - 8, c = 2 * Math.PI * r;
      return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rb"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rf" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="48%" text-anchor="middle" dominant-baseline="central" class="rt">${label}</text><text x="50%" y="66%" text-anchor="middle" class="rs">${A.pro ? 'SESSIONS' : 'lab days'}</text></svg>`;
    }
    const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;

    function dayTile(n) {
      const d = A.days[n - 1], p = P.days[n] || {}, done = !!(p.done || p.status === 'completed');
      const unlocked = isDayUnlocked(n);
      const cur = n === nextDay() && !done && unlocked;
      return `<button class="tile${done ? ' done' : ''}${cur ? ' cur' : ''}${!unlocked ? ' locked' : ''}" ${!unlocked ? 'disabled' : ''} data-day="${n}" title="Day ${n}: ${esc(d.t)}"><b>${n}</b><small>${esc(d.t)}</small>${done ? stars(p.stars || 1) : (!unlocked ? '<em>🔒 Locked</em>' : (cur ? `<em>${A.pro ? 'NEXT' : 'Next ▶'}</em>` : '<em>&nbsp;</em>'))}</button>`;
    }

    /* ---------- Views ---------- */
    let VIEW = 'home', RUN = null, dayStartTime = 0;

    function go(v, arg) {
      stopSpeak();
      if (V.on && V.d) V.d.stop().catch(() => {});
      VIEW = v;
      $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v || (v === 'day' && b.dataset.v === 'journey')));
      const m = $('#main'); m.innerHTML = ''; window.scrollTo(0, 0);
      if (v === 'home') home(m);
      else if (v === 'journey') journey(m);
      else if (v === 'gym') gym(m);
      else if (v === 'voicelab') voiceLab(m);
      else if (v === 'phonics') global.OMEGA_PHONICS.renderPhonicsContent(m);
      else if (v === 'videos') videoClassesView(m);
      else if (v === 'report') myReport(m);
      else if (v === 'stats') stats(m);
      else if (v === 'day') startDay(arg);
      else if (v === 'cert') cert(m);
      hud();
    }

    const allSteps = t => A.days.flatMap((d, i) => d.s.filter(s => s[0] === t).map(s => ({ s, day: i + 1 })));
    const GYM = A.gym || [['👅', 'Tongue twister sprint', '5 random twisters, speak fast and clear'], ['⏱️', 'Speak timer', 'Random topic, talk for 60 seconds'], ['👂', 'Sound pairs', 'Hear a word, pick the right one'], ['🧠', 'Mixed quiz', '10 quick questions from all days']];

    function gymSteps(i) {
      if (i === 0) return [['say', 'Tongue twister sprint', shuf(A.days.map(d => d.w)).slice(0, 5)]];
      if (i === 1) { const t = shuf(allSteps('talk'))[0]; return t ? [t.s] : [['talk', 'Speak timer', 'Talk about your day.', 60, []]]; }
      if (i === 2) { const p = shuf(allSteps('pairs').flatMap(x => x.s[2])).slice(0, 8); return [['pairs', 'Sound pairs', p.length ? p : [['ship', 'sheep'], ['full', 'fool']]]]; }
      const q = shuf(allSteps('mcq').flatMap(x => x.s[2])).slice(0, 10);
      return [['mcq', 'Mixed quiz', q]];
    }

    function home(m) {
      const n = nextDay(), d = A.days[n - 1], dc = doneCount(), L = level(), mi = modOf(n), mod = A.modules[mi];
      const lp = L.next ? Math.min(100, Math.round((P.xp - L.base) / (L.next - L.base) * 100)) : 100;
      const catMeta = (global.OMEGA_CONFIG.categories || []).find(c => c.key === catKey);
      m.innerHTML = `<section class="hero"><div class="hcopy">${A.mascot ? `<div class="masc" aria-hidden="true">${A.mascot}</div>` : ''}
        <p class="kick">${esc(A.greet(P.name))}</p><h1>${esc(A.title)}</h1><p class="lead">${esc(A.tagline)}</p>
        <div class="cont"><span class="pill">${A.pro ? 'WEEK ' + weekOf(n) + ' / 8 · MODULE ' + (mi + 1) : 'Week ' + weekOf(n) + ' of 8 · ' + esc(mod.n)}</span>
        <h2>Day ${n} · ${esc(d.t)}</h2><p>${esc(d.o)}</p>
        <button class="btn big" data-day="${n}">${dc ? (A.pro ? 'Resume session' : 'Continue Day ' + n + ' ▶') : 'Start Day 1 ▶'}</button></div></div>
        <div class="hside">${catMeta && catMeta.image ? `<img class="hero-art" src="${esc(catMeta.image)}" alt="${esc(A.title)}">` : ''}${ring(dc / N, 156, dc + '/' + N)}<div class="lvbox"><span>${A.pro ? 'Rank' : 'Level'}</span><b>${esc(L.name)}</b><div class="bar"><i style="width:${lp}%"></i></div><small>${L.next ? (L.next - P.xp) + ' XP to next' : 'Top level reached'}</small></div></div></section>
        <section class="sec"><div class="sh"><h2>${A.pro ? 'Today’s session format' : 'How each lab day works'}</h2></div><div class="flow">${A.flow.map(f => `<div><span>${f[0]}</span><b>${esc(f[1])}</b><small>${esc(f[2])}</small></div>`).join('')}</div></section>
        <section class="sec"><div class="sh"><h2>${A.pro ? 'Programme modules' : 'Your 2-month journey'}</h2><button class="lnk" data-v="journey">See all 45 days →</button></div><div class="mods">${A.modules.map((md, i) => {
          let c = 0; for (let k = md.d[0]; k <= md.d[1]; k++) if (P.days[k] && (P.days[k].done || P.days[k].status === 'completed')) c++;
          const t = md.d[1] - md.d[0] + 1;
          const modUnlocked = isDayUnlocked(md.d[0]);
          const targetDay = (() => { for (let k = md.d[0]; k <= md.d[1]; k++) if (!(P.days[k] && (P.days[k].done || P.days[k].status === 'completed'))) return k; return md.d[0]; })();
          return `<button class="mod${i === mi ? ' on' : ''}${!modUnlocked ? ' locked' : ''}" ${!modUnlocked ? 'disabled' : ''} data-day="${targetDay}" style="${!modUnlocked ? 'opacity:.52;cursor:not-allowed' : ''}"><span class="me">${modUnlocked ? md.e : '🔒'}</span><b>${esc(md.n)}</b><small>${modUnlocked ? `Days ${md.d[0]}–${md.d[1]} · ${c}/${t} done` : `Complete Day ${md.d[0] - 1} to unlock`}</small><div class="bar"><i style="width:${Math.round(c / t * 100)}%"></i></div>${c === t ? `<span class="bdg">${A.pro ? 'CERTIFIED' : '🏅 Badge'}</span>` : (!modUnlocked ? '<span class="bdg" style="background:var(--line);color:var(--mut)">Locked</span>' : '')}</button>`;
        }).join('')}</div></section>
        <section class="sec"><div class="sh"><h2>${A.pro ? 'Quick drills' : 'Practice gym'}</h2><button class="lnk" data-v="gym">Open gym →</button></div><div class="gymrow">${GYM.map((g, i) => `<button class="gcard" data-gym="${i}"><span>${g[0]}</span><b>${esc(g[1])}</b><small>${esc(g[2])}</small></button>`).join('')}</div></section>`;
    }

    function journey(m) {
      const unlockInfo = (bundle.batch && bundle.batch.unlockMode === 'open') ? ' · All 45 days open' : ' · Complete each day to unlock the next';
      m.innerHTML = `<section class="sec"><div class="sh"><h1 class="pt">${A.pro ? 'Curriculum' : '45-day journey'}</h1><p class="mut">8 weeks · 6 modules · 45 lab days${unlockInfo}</p></div>
        ${A.modules.map((md, i) => `<div class="jm"><div class="jh"><span class="me">${md.e}</span><div><b>${A.pro ? 'Module ' + (i + 1) + ' · ' : ''}${esc(md.n)}</b><small>${esc(md.f)}</small></div></div><div class="tiles">${Array.from({ length: md.d[1] - md.d[0] + 1 }, (_, k) => dayTile(md.d[0] + k)).join('')}</div></div>`).join('')}
        ${(doneCount() === N || bundle.certificate) ? `<p><button class="btn" data-v="cert">${A.pro ? 'View certificate' : '🎓 See my certificate'}</button></p>` : ''}</section>`;
    }

    function gym(m) {
      m.innerHTML = `<section class="sec"><div class="sh"><h1 class="pt">${A.pro ? 'Drill centre' : 'Practice gym'}</h1><p class="mut">Free practice. Every drill earns XP.</p></div><div class="gymrow big">${GYM.map((g, i) => `<button class="gcard" data-gym="${i}"><span>${g[0]}</span><b>${esc(g[1])}</b><small>${esc(g[2])}</small></button>`).join('')}</div></section>`;
    }

    /* ---------- NEW: Voice Lab Tab ---------- */
    function voiceLab(m) {
      const bank = VOICE_LAB_BANK[catKey] || VOICE_LAB_BANK['grade4-6'];
      let mode = 'read';
      let idx = 0;

      const draw = () => {
        m.innerHTML = `
          <section class="sec">
            <div class="sh"><h1 class="pt">🎙️ Voice Lab</h1><p class="mut">Free speaking practice with instant scores saved to your skill profile.</p></div>
            <div class="row" style="margin-bottom:14px">
              <button class="btn ${mode === 'read' ? '' : 'ghost'}" id="vlRead">📖 Read-Aloud Passages</button>
              <button class="btn ${mode === 'shadow' ? '' : 'ghost'}" id="vlShadow">🗣️ Shadowing</button>
              <button class="btn ${mode === 'jam' ? '' : 'ghost'}" id="vlJam">⏱️ JAM Topics (60s)</button>
            </div>
            <div class="card" id="vlStage"></div>
          </section>
        `;
        $('#vlRead', m).onclick = () => { mode = 'read'; idx = 0; draw(); };
        $('#vlShadow', m).onclick = () => { mode = 'shadow'; idx = 0; draw(); };
        $('#vlJam', m).onclick = () => { mode = 'jam'; idx = 0; draw(); };

        const st = $('#vlStage', m);
        if (mode === 'read' || mode === 'shadow') {
          const list = mode === 'read' ? bank.readAloud : bank.shadowing;
          const text = list[idx % list.length];
          st.innerHTML = `
            <span class="kind">${mode === 'read' ? '📖 Read-Aloud' : '🗣️ Shadowing'} · ${(idx % list.length) + 1} / ${list.length}</span>
            <p class="target sm" id="vlTg">${esc(text)}</p>
            <div class="row c">
              <button class="spk" data-say="${esc(text)}">🔊 Listen first</button>
              <button class="spk" data-say="${esc(text)}" data-rate="0.8">🐢 Slow</button>
              <button class="mic" id="vlMic">🎤 Tap &amp; Speak</button>
              <button class="btn ghost sm" id="vlNext">Another prompt →</button>
            </div>
            <p class="heard" id="vlHd" aria-live="polite"></p>
            <div class="row c" id="vlSc">${V.d ? '' : '<button class="btn ghost" id="vlSelf">I practised aloud ✓</button>'}</div>
          `;
          $('#vlNext', st).onclick = () => { idx++; draw(); };
          const t0 = Date.now();
          $('#vlMic', st).onclick = () => listen(async txt => {
            if (!txt) { $('#vlHd', st).textContent = 'Nothing heard. Try again or use Self-Check.'; return; }
            const c = compare(text, txt);
            const dur = Math.max(3, Math.round((Date.now() - t0) / 1000));
            const wCount = words(txt).length;
            const wpm = Math.round(wCount / (dur / 60));
            const fillers = (txt.toLowerCase().match(FILL) || []).length;
            $('#vlTg', st).innerHTML = c.html;
            $('#vlHd', st).innerHTML = `Accuracy: <b class="${c.pct >= 70 ? 'g' : 'r'}">${c.pct}%</b> · Speed: <b>${wpm} wpm</b> · Fillers: <b>${fillers}</b>`;
            c.pct >= 70 ? FX.ok() : FX.bad();
            await logAttempt({
              day: 0, step: 0,
              activityType: mode === 'read' ? 'voice_read' : 'voice_shadow',
              itemText: text, transcript: txt, accuracyPct: c.pct, wpm, fillerCount: fillers,
              wordsSpoken: wCount, durationSec: dur, score: c.pct
            });
            P.xp += 10; hud();
          }, l => { $('#vlHd', st).textContent = '🎧 ' + l; }, false);
          const sf = $('#vlSelf', st);
          if (sf) sf.onclick = async () => {
            await logAttempt({ day: 0, step: 0, activityType: mode === 'read' ? 'voice_read' : 'voice_shadow', itemText: text, transcript: '[self-check]', accuracyPct: 75, score: 75 });
            $('#vlHd', st).innerHTML = '<span class="fb g">Saved! +10 XP</span>';
            P.xp += 10; hud();
          };
        } else {
          const topic = bank.jam[idx % bank.jam.length];
          ACT.talk(['talk', 'JAM Topic', topic, 60, ['Introduction', '2 key points', 'Example', 'Conclusion']], st, async sc => {
            P.xp += 15; hud();
            const btn = document.createElement('button');
            btn.className = 'btn ghost';
            btn.textContent = 'Next JAM Topic →';
            btn.onclick = () => { idx++; draw(); };
            st.appendChild(btn);
          }, 'voice_jam');
        }
      };
      draw();
    }

    /* ---------- NEW: Video Classes & Teacher Assessments Tab ---------- */
    async function videoClassesView(m) {
      if (!isStaffPreview) bundle = await global.OMEGA_API.getStudentBundle(bundle.student.id);
      const vids = bundle.videoClasses || [];
      const casms = bundle.customAssessments || [];

      const embedHtml = url => {
        if (!url) return '<div style="padding:28px;border:2px dashed var(--line);border-radius:var(--r2);text-align:center;color:var(--mut)">🎥 Video class slot reserved — your teacher will attach the class video or live session link here.</div>';
        const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
        if (yt) return `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:var(--r2)"><iframe src="https://www.youtube.com/embed/${yt[1]}" style="position:absolute;inset:0;width:100%;height:100%;border:0" allowfullscreen></iframe></div>`;
        return `<p><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">▶ Open Video Class</a></p>`;
      };

      m.innerHTML = `
        <section class="sec">
          <div class="sh"><h1 class="pt">🎥 Video Classes &amp; Teacher Assessments</h1><p class="mut">Watch trainer-shared video classes and complete custom speaking assessments posted for your pathway.</p></div>
          <div class="card">
            <h3>🎥 Video Classes (${vids.length})</h3>
            ${vids.length ? vids.map(v => `
              <div style="padding:14px 0;border-bottom:1px solid var(--line)">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px">
                  <b>${esc(v.title)}</b>
                  <span class="pill">${v.day ? 'Day ' + v.day : esc(A.title)} · By ${esc(v.postedBy)}</span>
                </div>
                ${v.description ? `<p class="mut" style="margin:0 0 10px">${esc(v.description)}</p>` : ''}
                ${embedHtml(v.videoUrl)}
              </div>
            `).join('') : '<div style="padding:28px;border:2px dashed var(--line);border-radius:var(--r2);text-align:center;color:var(--mut)">🎥 Dedicated space for Video Classes — videos and live class recordings posted by your teacher will appear here automatically.</div>'}
          </div>

          <div class="card">
            <h3>📝 Teacher-Posted Assessments (${casms.length})</h3>
            ${casms.length ? casms.map((ca, i) => `
              <div style="padding:14px 0;border-bottom:1px solid var(--line)">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
                  <b>${esc(ca.title)}</b>
                  <small class="mut">${ca.dueDate ? 'Due: ' + esc(ca.dueDate) : ''} · Posted by ${esc(ca.postedBy)}</small>
                </div>
                <p style="margin:6px 0">${esc(ca.prompt)}</p>
                ${ca.videoUrl ? embedHtml(ca.videoUrl) : ''}
                <button class="btn sm" data-casm="${i}">🎤 Attempt Assessment</button>
              </div>
            `).join('') : '<p class="mut">No custom assessments posted by your teacher yet.</p>'}
          </div>
        </section>
      `;

      m.querySelectorAll('[data-casm]').forEach(btn => {
        btn.onclick = () => {
          const ca = casms[+btn.dataset.casm];
          startDay(0, [['talk', ca.title, ca.prompt || ca.title, 60, ['Speak clearly', 'Give examples']]]);
        };
      });
    }

    /* ---------- NEW: My Report Tab ---------- */
    async function myReport(m) {
      if (!isStaffPreview) bundle = await global.OMEGA_API.getStudentBundle(bundle.student.id);
      const metrics = global.OMEGA_SCORING.computeLearnerMetrics(bundle.student, P.days, bundle.attempts, bundle.batch);
      const delta = (a, b, inv = false) => {
        if (a == null || b == null) return '<span class="mut">—</span>';
        const diff = +(b - a).toFixed(1);
        const good = inv ? diff <= 0 : diff >= 0;
        const sign = diff > 0 ? '+' : '';
        return `<span class="${good ? 'delta-pos' : 'delta-neg'}">${sign}${diff}</span>`;
      };
      m.innerHTML = `
        <section class="sec">
          <div class="sh"><h1 class="pt">📋 My Speaking Report</h1><p class="mut">Your 6-skill speaking profile, Day 1 baseline vs now, and teacher feedback.</p></div>
          <div class="report-grid">
            <div class="card" style="text-align:center">
              <h3>Ability Band &amp; 6-Skill Radar</h3>
              <p><span class="pill" style="background:${metrics.band.bg};color:${metrics.band.color};font-size:15px">${esc(metrics.band.code)} · ${metrics.combinedScore}/100</span></p>
              ${radarSvg(metrics.skills, 250)}
              <div class="kpis sm" style="margin-top:8px">
                <div><small>Pronunciation</small><b>${metrics.skills.pronunciation}%</b></div>
                <div><small>Fluency</small><b>${metrics.skills.fluency}%</b></div>
                <div><small>Grammar</small><b>${metrics.skills.grammar}%</b></div>
                <div><small>Vocabulary</small><b>${metrics.skills.vocabulary}%</b></div>
                <div><small>Listening</small><b>${metrics.skills.listening}%</b></div>
                <div><small>Conversation</small><b>${metrics.skills.conversation}%</b></div>
              </div>
            </div>
            <div>
              <div class="card">
                <h3>Day 1 Baseline vs Latest</h3>
                <table style="width:100%;border-collapse:collapse;font-size:14px">
                  <tr><th style="text-align:left;padding:6px;border-bottom:1px solid var(--line)">Metric</th><th style="padding:6px;border-bottom:1px solid var(--line)">Day 1</th><th style="padding:6px;border-bottom:1px solid var(--line)">Now</th><th style="padding:6px;border-bottom:1px solid var(--line)">Change</th></tr>
                  <tr><td style="padding:6px">Pronunciation %</td><td style="text-align:center">${metrics.baseline.accuracy ?? '—'}%</td><td style="text-align:center"><b>${metrics.latest.accuracy ?? '—'}%</b></td><td style="text-align:center">${delta(metrics.baseline.accuracy, metrics.latest.accuracy)}</td></tr>
                  <tr><td style="padding:6px">Speaking Speed (wpm)</td><td style="text-align:center">${metrics.baseline.wpm ?? '—'}</td><td style="text-align:center"><b>${metrics.latest.wpm ?? '—'}</b></td><td style="text-align:center">${delta(metrics.baseline.wpm, metrics.latest.wpm)}</td></tr>
                  <tr><td style="padding:6px">Fillers / min</td><td style="text-align:center">${metrics.baseline.fillersPerMin ?? '—'}</td><td style="text-align:center"><b>${metrics.latest.fillersPerMin ?? '—'}</b></td><td style="text-align:center">${delta(metrics.baseline.fillersPerMin, metrics.latest.fillersPerMin, true)}</td></tr>
                  <tr><td style="padding:6px">Quiz Accuracy %</td><td style="text-align:center">${metrics.baseline.quiz ?? '—'}%</td><td style="text-align:center"><b>${metrics.latest.quiz ?? '—'}%</b></td><td style="text-align:center">${delta(metrics.baseline.quiz, metrics.latest.quiz)}</td></tr>
                </table>
              </div>
              <div class="card">
                <h3>👩‍🏫 Teacher Comments &amp; Practice Tips</h3>
                ${(bundle.comments && bundle.comments.length) ? bundle.comments.map(c => `
                  <div class="notif-item">
                    <b>${esc(c.teacherName)}</b> <small class="mut">· ${new Date(c.createdAt).toLocaleDateString()}</small>
                    <p style="margin:4px 0">${esc(c.comment)}</p>
                    ${c.recommendedPractice ? `<p style="margin:4px 0;font-size:13px"><b>Recommended practice:</b> ${esc(c.recommendedPractice)}</p>` : ''}
                  </div>
                `).join('') : '<p class="mut">No teacher comments yet. Keep practising!</p>'}
              </div>
            </div>
          </div>
        </section>
      `;
    }

    function stats(m) {
      const dc = doneCount(), tot = Object.values(P.days).reduce((s, d) => s + (d.stars || 0), 0);
      const metrics = global.OMEGA_SCORING.computeLearnerMetrics(bundle.student, P.days, bundle.attempts, bundle.batch);
      const tiles = [
        ['Lab days done', dc + ' / ' + N],
        ['Stars earned', tot + ' / ' + N * 3],
        ['Pronunciation accuracy', metrics.pronunciationPct != null ? metrics.pronunciationPct + '%' : '—'],
        ['Speaking speed', metrics.wpm != null ? metrics.wpm + ' wpm' : '—'],
        ['Quiz accuracy', metrics.grammarPct != null ? metrics.grammarPct + '%' : '—'],
        ['Day streak', P.streak + (P.streak === 1 ? ' day' : ' days')]
      ];
      const last = (bundle.attempts || []).filter(a => Number.isFinite(a.accuracyPct)).slice(-20).map(a => a.accuracyPct);
      m.innerHTML = `<section class="sec"><div class="sh"><h1 class="pt">${A.pro ? 'Performance analytics' : 'My progress'}</h1><p class="mut">Synced to your Omega Tech account across all devices.</p></div>
        <div class="kpis">${tiles.map(t => `<div><small>${t[0]}</small><b>${t[1]}</b></div>`).join('')}</div>
        <div class="card"><h3>${A.pro ? 'Pronunciation accuracy · last 20 attempts' : 'My last 20 speaking tries'}</h3>${last.length ? `<div class="spark">${last.map(v => `<i style="height:${Math.max(4, v)}%" title="${v}%"></i>`).join('')}</div>` : '<p class="mut">Speak in any lab to see your chart.</p>'}</div>
        <div class="card"><h3>${A.pro ? 'Module completion' : 'Badges'}</h3><div class="bdgs">${A.modules.map(md => {
          let c = 0; for (let k = md.d[0]; k <= md.d[1]; k++) if (P.days[k] && (P.days[k].done || P.days[k].status === 'completed')) c++;
          const t = md.d[1] - md.d[0] + 1;
          return `<div class="${c === t ? 'got' : ''}"><span>${md.e}</span><b>${esc(md.n)}</b><small>${c}/${t}</small></div>`;
        }).join('')}</div></div></section>`;
    }

    function cert(m) {
      const nm = P.name || 'Learner';
      const issued = bundle.certificate;
      m.innerHTML = `<section class="sec"><div class="cert"><img src="assets/omega-logo.jpg" alt="Omega Tech" style="width:86px;height:86px;object-fit:contain;margin-bottom:8px"><div class="ck">OMEGA TECH</div><p>Certificate of Completion</p><h1>${esc(nm)}</h1><p>has completed the <b>${esc(A.title)}</b> 45-day Spoken English Lab<br>${esc(A.sub)}</p>${issued ? `<p><b>Ability Band:</b> ${esc(issued.band)} · <b>Date:</b> ${new Date(issued.issuedAt).toLocaleDateString()}</p>` : ''}<div class="cs">${stars(3)}</div><p class="mut">Knowledge · Skills · Excellence</p></div><p style="text-align:center"><button class="btn" onclick="window.print()">🖨️ Print / Save Certificate PDF</button></p></section>`;
    }

    /* ---------- Day Player ---------- */
    function startDay(n, custom) {
      if (!custom && !isDayUnlocked(n)) {
        toast(`Complete Day ${n - 1} first to unlock Day ${n}.`);
        return;
      }
      const d = custom ? null : A.days[n - 1];
      const steps = custom || [['say', A.pro ? 'Warm-up · articulation' : 'Warm-up: tongue twister', [d.w]], ...d.s];
      RUN = { n, d, steps, i: 0, scores: [], gym: !!custom };
      dayStartTime = Date.now();
      renderStep();
    }

    const KIND = A.kinds || { learn: '📘 Learn', say: '🎤 Speak lab', mcq: '✅ Quick check', build: '🧩 Sentence builder', match: '🔗 Match it', sort: '🗂️ Sort it', pairs: '👂 Listening lab', role: '🎭 Role-play lab', talk: '⏱️ Speaking challenge' };

    const PHASE_OF = t => t === 'learn' ? 0 : (['build', 'match', 'sort', 'pairs'].includes(t) ? 1 : (t === 'mcq' ? 2 : 3));
    const COMPANION_TIPS = [
      'Focus & Think: Read the key concept and tap the speaker to absorb natural rhythm and pronunciation.',
      'Play & Practice: Interactive drills lock new grammar and vocabulary into active memory.',
      'Evaluate Yourself: Quick checks test your accuracy so you know exactly what is strong.',
      'Build Fluency: Speak clearly out loud — every voice try sharpens your pronunciation and confidence!'
    ];

    function renderStep() {
      const R = RUN, m = $('#main'), s = R.steps[R.i], tot = R.steps.length;
      const ph = PHASE_OF(s[0]);
      const catMeta = (global.OMEGA_CONFIG.categories || []).find(c => c.key === catKey);
      m.innerHTML = `<section class="player"><div class="ptop"><button class="lnk" id="quit">← ${R.gym ? 'Gym' : 'Back'}</button><div class="pt2">${R.gym ? '<b>Practice gym</b>' : `<small>Day ${R.n} · Week ${weekOf(R.n)}</small><b>${esc(R.d.t)}</b>`}</div><span class="pc">${R.i + 1}/${tot + (R.gym ? 0 : 1)}</span></div>
        <div class="steps">${R.steps.map((x, i) => `<i class="${i < R.i ? 'd' : i === R.i ? 'c' : ''} k-${x[0]}" title="${esc(x[1])}"></i>`).join('')}${R.gym ? '' : '<i class="k-end"></i>'}</div>
        <div class="companion-bar">
          ${catMeta && catMeta.image ? `<img class="companion-ava" src="${esc(catMeta.image)}" alt="Companion">` : `<div class="companion-ico">${A.mascot || '✨'}</div>`}
          <div class="companion-txt">
            <b>Your Learning Companion · ${esc(P.name || 'Friend')}</b>
            <span>${COMPANION_TIPS[ph]}</span>
            <div class="lpef-pills">
              ${['1. Learn', '2. Practice', '3. Evaluate', '4. Fluency'].map((lbl, i) => `<em class="${i === ph ? 'on' : ''}">${lbl}</em>`).join('')}
            </div>
          </div>
        </div>
        ${R.i === 0 && !R.gym ? `<p class="obj"><b>${A.pro ? 'Outcome' : 'Today you will'}:</b> ${esc(R.d.o)}</p>${(() => { const vMap = { 'grade1-3': 'little-speakers', 'Little Speakers': 'little-speakers', 'grade4-6': 'word-explorers', 'Word Explorers': 'word-explorers', 'grade7-12': 'speak-up-arena', 'Speak Up Arena': 'speak-up-arena', 'college': 'campus', 'Campus Talk Lab': 'campus', 'pro': 'prospeak', 'ProSpeak': 'prospeak', 'ProSpeak Executive Portal': 'prospeak' }; const vf = vMap[A.id] || vMap[A.key] || vMap[A.title]; return vf ? `<div class="card" style="margin:0 0 16px;padding:12px"><div style="font-weight:700;margin-bottom:8px">🎬 Day ${R.n} Video Lesson</div><video controls playsinline preload="metadata" style="width:100%;border-radius:12px;max-height:360px;background:#000" src="videos/${vf}/day-${String(R.n).padStart(2, '0')}.mp4"></video></div>` : ''; })()}` : ''}
        <div class="stage card" id="stage">
          ${catMeta && catMeta.image ? `<div class="learn-visual-3d"><img src="${esc(s[0] === 'say' || s[0] === 'pairs' ? 'assets/teacher-phonics.jpg' : catMeta.image)}" alt="Learning visual"><div><b>${esc(KIND[s[0]] || s[0])} · ${esc(A.title)}</b><span>${s[0] === 'say' || s[0] === 'pairs' ? 'Ms. Aria says: Listen first, watch your pronunciation, and speak with confidence!' : 'Stay focused, think clearly, and complete this interactive activity.'}</span></div></div>` : ''}
          <span class="kind">${KIND[s[0]] || s[0]}</span><h2>${esc(s[1])}</h2><div id="act"></div>
        </div>
        <div class="pnav"><span class="mut" style="font-size:13px;font-weight:700">${R.gym ? 'Practice drill' : 'Complete this activity to unlock the next step'}</span><button class="btn" id="nxt" disabled>Next →</button></div></section>`;
      $('#quit', m).onclick = () => go(R.gym ? 'gym' : 'journey');
      const fin = sc => {
        if (sc != null) R.scores[R.i] = sc;
        const b = $('#nxt', m); if (b) { b.disabled = false; b.focus({ preventScroll: true }); }
        if (sc != null) { P.xp += Math.round(sc / 10); hud(); }
      };
      $('#nxt', m).onclick = () => { R.i++; R.i < R.steps.length ? renderStep() : wrap(); };
      ACT[s[0]](s, $('#act', m), fin);
    }

    async function wrap() {
      const R = RUN, m = $('#main'), sc = R.scores.filter(x => x != null), a = avg(sc), st = a >= 85 ? 3 : a >= 60 ? 2 : 1;
      if (R.gym) {
        m.innerHTML = `<section class="player"><div class="card done"><h2>${A.pro ? 'Drill complete' : 'Great practice!'}</h2><p class="big2">${a}%</p><div class="row"><button class="btn" data-v="gym">More drills</button><button class="btn ghost" data-v="home">Home</button></div></div></section>`;
        FX.win(); return;
      }
      const n = R.n, old = P.days[n] || {}, first = !(old.done || old.status === 'completed');
      const timeSpent = Math.max(10, Math.round((Date.now() - dayStartTime) / 1000));
      if (first) {
        const t = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
        P.streak = P.last === dstr(t) ? P.streak : (P.last === dstr(y) ? P.streak + 1 : 1);
        P.last = dstr(t); P.xp += 50;
      }
      P.days[n] = { status: 'completed', done: true, stars: Math.max(st, old.stars || 0), bestScore: Math.max(a, old.bestScore || old.score || 0), score: Math.max(a, old.score || 0), timeSpent: (old.timeSpent || 0) + timeSpent, completedAt: new Date().toISOString(), practiceTaskDone: !!(P.hw && P.hw[n]) };

      if (!isStaffPreview) await global.OMEGA_API.saveDayProgress(bundle.student.id, n, P.days[n], { xp: P.xp, streak: P.streak, last: P.last });
      updateSyncBadge();
      hud(); FX.win(); confetti();

      const md = A.modules[modOf(n)];
      let mc = 0; for (let k = md.d[0]; k <= md.d[1]; k++) if (P.days[k] && (P.days[k].done || P.days[k].status === 'completed')) mc++;
      const modDone = mc === md.d[1] - md.d[0] + 1;

      m.innerHTML = `<section class="player"><div class="card done">${A.mascot ? `<div class="masc sm">${A.mascot}</div>` : ''}<h2>${esc(A.cheer[st - 1])}</h2>${stars(st)}<p class="big2">${a}%</p><p class="mut">Day ${n} complete${first ? ' · +50 bonus XP' : ''}</p>
        ${modDone ? `<p class="mb">${md.e} ${A.pro ? 'Module complete: ' : 'New badge: '}${esc(md.n)}</p>` : ''}
        <div class="hw"><h3>${A.pro ? 'Practice assignment' : '📝 Practice task for home'}</h3><p>${esc(R.d.hw)}</p><label><input type="checkbox" id="hwc"${P.hw && P.hw[n] ? ' checked' : ''}> ${A.pro ? 'Mark as completed' : 'I did my practice task'}</label></div>
        <div class="row">${n < N ? `<button class="btn" data-day="${n + 1}">Day ${n + 1} →</button>` : `<button class="btn" data-v="cert">${A.pro ? 'Certificate' : '🎓 Certificate'}</button>`}<button class="btn ghost" data-day="${n}">Replay</button><button class="btn ghost" data-v="home">Home</button></div></div></section>`;

      $('#hwc', m).onchange = async e => {
        P.hw = P.hw || {};
        P.hw[n] = e.target.checked;
        P.days[n].practiceTaskDone = e.target.checked;
        if (e.target.checked) P.xp += 10;
        await global.OMEGA_API.saveDayProgress(bundle.student.id, n, P.days[n], { xp: P.xp });
        hud();
      };
    }

    /* ---------- 9 Activities ---------- */
    const spkBtn = (t, lab) => `<button class="spk" data-say="${esc(t)}" aria-label="Listen: ${esc(t)}">${lab || '🔊'}</button>`;
    const micBtn = lab => `<button class="mic"><span class="mi">🎤</span><span class="ml">${lab || 'Tap & speak'}</span></button>`;
    const ACT = {};

    ACT.learn = (s, el, fin) => {
      el.innerHTML = `<div class="lbody">${s[2]}</div>${s[3] && s[3].length ? `<div class="ex"><small>${A.pro ? 'EXAMPLES — TAP TO HEAR' : 'Tap to listen 👇'}</small>${s[3].map(x => `<button class="exb spk" data-say="${esc(x)}"><span>🔊</span>${esc(x)}</button>`).join('')}</div>` : ''}`;
      fin(null);
    };

    ACT.say = (s, el, fin) => {
      const items = s[2]; let k = 0; const best = []; let attemptNo = 0;
      const draw = () => {
        const t = items[k]; attemptNo = 0; const t0 = Date.now();
        el.innerHTML = `<p class="cnt">${k + 1} / ${items.length}</p><p class="target" id="tg">${esc(t)}</p><div class="row c">${spkBtn(t, '🔊 Listen')}<button class="spk slow" data-say="${esc(t)}" data-rate=".75">🐢 Slow</button>${micBtn()}</div><p class="heard" id="hd" aria-live="polite"></p><div class="row c" id="sc"></div>`;
        $('.mic', el).onclick = () => listen(txt => res(txt, t0), live => { $('#hd', el).textContent = '🎧 ' + live; });
        if (!V.d) selfBtns();
      };
      const selfBtns = () => {
        $('#sc', el).innerHTML = `<button class="btn ghost" id="selfok">${A.pro ? 'Said it clearly ✓' : 'I said it! ✓'}</button>`;
        $('#selfok', el).onclick = async () => {
          best[k] = 75;
          await logAttempt({ activityType: 'say', itemText: items[k], transcript: '[self-check]', accuracyPct: 75, score: 75, attemptNo: 1 });
          nx();
        };
      };
      const res = async (txt, t0) => {
        if (!txt) { $('#hd', el).textContent = 'I heard nothing. Tap the mic and try again.'; return; }
        attemptNo++;
        const c = compare(items[k], txt);
        best[k] = Math.max(best[k] || 0, c.pct);
        const dur = Math.max(2, Math.round((Date.now() - t0) / 1000));
        const wCount = words(txt).length;
        await logAttempt({
          activityType: 'say', itemText: items[k], transcript: txt, accuracyPct: c.pct,
          wordsSpoken: wCount, durationSec: dur, attemptNo, score: c.pct
        });
        $('#tg', el).innerHTML = c.html;
        $('#hd', el).innerHTML = `You said: “${esc(txt)}” · <b class="${c.pct >= 70 ? 'g' : 'r'}">${c.pct}%</b>`;
        c.pct >= 70 ? FX.ok() : FX.bad();
        $('#sc', el).innerHTML = `${c.pct >= 70 ? `<span class="fb g">${esc(A.praise[Math.floor(Math.random() * A.praise.length)])}</span>` : '<span class="fb r">Red words need practice. Try again!</span>'}<button class="btn" id="sn">${k < items.length - 1 ? 'Next sentence →' : 'Done ✓'}</button>`;
        $('#sn', el).onclick = nx;
      };
      const nx = () => { k++; if (k < items.length) draw(); else { const sc = avg(best.map(x => x || 0)); el.innerHTML = `<p class="fb g big2">${sc}%</p><p class="mut c">Speaking score for this lab</p>`; fin(sc); } };
      draw();
    };

    ACT.mcq = (s, el, fin) => {
      const qs = s[2]; let k = 0, ok = 0; const t0 = Date.now();
      const draw = () => {
        const q = qs[k], ops = q[1].map((o, i) => [o, i]), sh = q[1].length > 1 && !/both|all|none/i.test(q[1].join(' ')) ? shuf(ops) : ops;
        el.innerHTML = `<p class="cnt">${k + 1} / ${qs.length}</p><p class="q">${esc(q[0]).replace(/_{2,}/g, '<span class="blank">____</span>')} ${spkBtn(q[0].replace(/_{2,}/g, 'blank'))}</p><div class="ops">${sh.map(o => `<button class="op" data-i="${o[1]}">${esc(o[0])}</button>`).join('')}</div><p class="why" id="why"></p>`;
        $$('.op', el).forEach(b => b.onclick = () => {
          const i = +b.dataset.i, right = i === q[2];
          $$('.op', el).forEach(x => { x.disabled = true; if (+x.dataset.i === q[2]) x.classList.add('g'); });
          if (!right) b.classList.add('r');
          right ? (ok++, FX.ok()) : FX.bad();
          const full = q[0].replace(/_{2,}/g, q[1][q[2]]);
          $('#why', el).innerHTML = `${right ? '✅ ' : '❌ '}${esc(q[3] || (q[0].includes('__') ? full : 'Answer: ' + q[1][q[2]]))} <button class="btn sm" id="qn">${k < qs.length - 1 ? 'Next →' : 'Finish ✓'}</button>`;
          if (q[0].includes('__')) speak(full);
          $('#qn', el).onclick = () => { k++; k < qs.length ? draw() : end(); };
        });
      };
      const end = async () => {
        const p = Math.round(ok / qs.length * 100);
        await logAttempt({ activityType: 'mcq', itemText: s[1], durationSec: Math.round((Date.now() - t0) / 1000), score: p });
        el.innerHTML = `<p class="fb g big2">${ok} / ${qs.length}</p><p class="mut c">${p >= 80 ? 'Excellent!' : 'Review the red ones and try again later.'}</p>`;
        fin(p);
      };
      draw();
    };

    ACT.build = (s, el, fin) => {
      const items = s[2]; let k = 0, score = 0; const t0 = Date.now();
      const draw = () => {
        const t = items[k], tw = t.split(/\s+/);
        let pool = shuf(tw.map((w, i) => ({ w, i })));
        if (pool.map(x => x.w).join(' ') === t && tw.length > 1) pool = pool.reverse();
        let ans = [], tries = 0;
        const paint = () => {
          el.innerHTML = `<p class="cnt">${k + 1} / ${items.length}</p><p class="mut">Tap the words in the right order.</p><div class="ansl">${ans.length ? ans.map((x, i) => `<button class="wt a" data-a="${i}">${esc(x.w)}</button>`).join('') : '<span class="ph">Your sentence appears here…</span>'}</div><div class="pool">${pool.map((x, i) => `<button class="wt" data-p="${i}">${esc(x.w)}</button>`).join('')}</div><div class="row c" id="bc"><button class="btn ghost" id="clr">Clear</button><button class="btn" id="chk"${pool.length ? ' disabled' : ''}>Check</button></div><p class="why" id="why"></p>`;
          $$('[data-p]', el).forEach(b => b.onclick = () => { FX.tap(); ans.push(pool.splice(+b.dataset.p, 1)[0]); paint(); });
          $$('[data-a]', el).forEach(b => b.onclick = () => { pool.push(ans.splice(+b.dataset.a, 1)[0]); paint(); });
          $('#clr', el).onclick = () => { pool = pool.concat(ans); ans = []; paint(); };
          $('#chk', el).onclick = () => {
            const got = ans.map(x => x.w).join(' '); tries++;
            if (got === t) { FX.ok(); score += tries === 1 ? 100 : 60; speak(t); $('#bc', el).innerHTML = `<span class="fb g">✅ ${esc(t)}</span><button class="btn" id="bn">Next →</button>`; $('#bn', el).onclick = nx; }
            else if (tries < 2) { FX.bad(); $('#why', el).textContent = 'Not quite. Tap a word in your sentence to move it back, then try again.'; }
            else { FX.bad(); speak(t); $('#bc', el).innerHTML = `<span class="fb r">Correct order: ${esc(t)}</span><button class="btn" id="bn">Next →</button>`; $('#bn', el).onclick = nx; }
          };
        };
        paint();
      };
      const nx = async () => {
        k++;
        if (k < items.length) draw();
        else {
          const p = Math.round(score / items.length);
          await logAttempt({ activityType: 'build', itemText: s[1], durationSec: Math.round((Date.now() - t0) / 1000), score: p });
          el.innerHTML = `<p class="fb g big2">${p}%</p>`; fin(p);
        }
      };
      draw();
    };

    ACT.match = (s, el, fin) => {
      const pr = s[2], L = shuf(pr.map((p, i) => [p[0], i])), R = shuf(pr.map((p, i) => [p[1], i]));
      let sel = null, done = 0, miss = 0; const t0 = Date.now();
      el.innerHTML = `<p class="mut">Tap one on the left, then its partner on the right.</p><div class="mt"><div>${L.map(x => `<button class="mb2" data-l="${x[1]}">${esc(x[0])}</button>`).join('')}</div><div>${R.map(x => `<button class="mb2" data-r="${x[1]}">${esc(x[0])}</button>`).join('')}</div></div><p class="why" id="why"></p>`;
      $$('[data-l]', el).forEach(b => b.onclick = () => { $$('[data-l]', el).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = b; speak(b.textContent); });
      $$('[data-r]', el).forEach(b => b.onclick = async () => {
        if (!sel) { $('#why', el).textContent = 'Pick from the left column first.'; return; }
        if (sel.dataset.l === b.dataset.r) {
          FX.ok(); sel.classList.add('g'); b.classList.add('g'); sel.disabled = b.disabled = true; sel.classList.remove('sel'); sel = null; done++;
          if (done === pr.length) {
            const p = Math.max(30, 100 - miss * 12);
            await logAttempt({ activityType: 'match', itemText: s[1], durationSec: Math.round((Date.now() - t0) / 1000), score: p });
            $('#why', el).innerHTML = `<span class="fb g">All matched! ${p}%</span>`; fin(p);
          }
        } else { FX.bad(); miss++; b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 450); }
      });
    };

    ACT.sort = (s, el, fin) => {
      const bins = s[2], it = shuf(s[3]); let k = 0, ok = 0; const t0 = Date.now();
      const draw = () => {
        const x = it[k];
        el.innerHTML = `<p class="cnt">${k + 1} / ${it.length}</p><p class="target sm">${esc(x[0])} ${spkBtn(x[0])}</p><div class="bins">${bins.map((b, i) => `<button class="bin" data-b="${i}">${esc(b)}</button>`).join('')}</div><p class="why" id="why"></p>`;
        $$('.bin', el).forEach(b => b.onclick = () => {
          const r = +b.dataset.b === x[1]; r ? (ok++, FX.ok()) : FX.bad();
          $$('.bin', el).forEach(q => { q.disabled = true; if (+q.dataset.b === x[1]) q.classList.add('g'); });
          if (!r) b.classList.add('r');
          $('#why', el).innerHTML = `${r ? '✅ ' : '❌ '}${esc(x[2] || bins[x[1]])} <button class="btn sm" id="sn2">Next →</button>`;
          $('#sn2', el).onclick = async () => {
            k++;
            if (k < it.length) draw();
            else {
              const p = Math.round(ok / it.length * 100);
              await logAttempt({ activityType: 'sort', itemText: s[1], durationSec: Math.round((Date.now() - t0) / 1000), score: p });
              el.innerHTML = `<p class="fb g big2">${ok} / ${it.length}</p>`; fin(p);
            }
          };
        });
      };
      draw();
    };

    ACT.pairs = (s, el, fin) => {
      const ps = s[2]; let k = 0, ok = 0; const t0 = Date.now();
      const draw = () => {
        const p = ps[k], w = p[Math.random() < .5 ? 0 : 1];
        el.innerHTML = `<p class="cnt">${k + 1} / ${ps.length}</p><p class="mut">Listen. Which word did you hear?</p><div class="row c"><button class="spk big" data-say="${esc(w)}" data-rate=".85">🔊 Play word</button></div><div class="bins">${shuf(p).map(x => `<button class="bin" data-w="${esc(x)}">${esc(x)}</button>`).join('')}</div><p class="why" id="why"></p>`;
        setTimeout(() => speak(w, { rate: .85 }), 250);
        $$('.bin', el).forEach(b => b.onclick = () => {
          const r = b.dataset.w === w; r ? (ok++, FX.ok()) : FX.bad();
          $$('.bin', el).forEach(q => { q.disabled = true; if (q.dataset.w === w) q.classList.add('g'); });
          if (!r) b.classList.add('r');
          $('#why', el).innerHTML = `Now say both: ${p.map(x => `<button class="exb spk" data-say="${esc(x)}">🔊 ${esc(x)}</button>`).join(' ')} <button class="btn sm" id="pn">Next →</button>`;
          $('#pn', el).onclick = async () => {
            k++;
            if (k < ps.length) draw();
            else {
              const pct = Math.round(ok / ps.length * 100);
              await logAttempt({ activityType: 'pairs', itemText: s[1], durationSec: Math.round((Date.now() - t0) / 1000), score: pct });
              el.innerHTML = `<p class="fb g big2">${ok} / ${ps.length}</p>`; fin(pct);
            }
          };
        });
      };
      draw();
    };

    ACT.role = (s, el, fin) => {
      const scene = s[2], turns = s[3]; let k = 0, hide = false; const sc = [], saidLines = []; const t0 = Date.now();
      el.innerHTML = `<p class="scene">${esc(scene)}</p><div class="chat" id="chat"></div><div id="me"></div>`;
      const chat = $('#chat', el);
      const add = (who, t, cls) => { const d = document.createElement('div'); d.className = 'bub ' + cls; d.innerHTML = `<small>${esc(who)}</small>${esc(t)}`; chat.appendChild(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
      const turn = () => {
        const t = turns[k];
        if (t[0]) { add(s[4] || 'Partner', t[0], 'them'); speak(t[0]); }
        if (!t[1]) { k++; return k < turns.length ? turn() : end(); }
        $('#me', el).innerHTML = `<div class="mine"><small>${A.pro ? 'YOUR LINE' : 'Your turn — say:'}</small><p class="target sm ${hide ? 'hid' : ''}" id="ml">${esc(t[1])}</p><div class="row c">${spkBtn(t[1], '🔊 Hear it')}${micBtn('Speak my line')}<button class="btn ghost sm" id="hh">${hide ? 'Show line' : 'Hide line (challenge)'}</button></div><p class="heard" id="hd"></p><div class="row c" id="rc">${V.d ? '' : '<button class="btn" id="said">I said it ✓</button>'}</div></div>`;
        $('#hh', el).onclick = () => { hide = !hide; $('#ml', el).classList.toggle('hid', hide); $('#hh', el).textContent = hide ? 'Show line' : 'Hide line (challenge)'; };
        $('.mic', $('#me', el)).onclick = () => listen(txt => {
          if (!txt) { $('#hd', el).textContent = 'I heard nothing. Try again.'; return; }
          const c = compare(t[1], txt); const p = Math.min(100, c.pct + (hide ? 15 : 0));
          $('#hd', el).innerHTML = `You: “${esc(txt)}” · <b class="${p >= 50 ? 'g' : 'r'}">${p}%</b>`;
          if (p >= 45) { FX.ok(); sc.push(p); saidLines.push(txt); next(txt); }
          else { FX.bad(); $('#rc', el).innerHTML = '<span class="fb r">Try once more, or</span><button class="btn ghost sm" id="mv">move on</button>'; $('#mv', el).onclick = () => { sc.push(p); saidLines.push(txt); next(txt); }; }
        }, l => { $('#hd', el).textContent = '🎧 ' + l; });
        const sb = $('#said', el); if (sb) sb.onclick = () => { sc.push(75); saidLines.push(t[1]); next(t[1]); };
      };
      const next = said => { add(A.pro ? 'You' : 'Me', said, 'me'); $('#me', el).innerHTML = ''; k++; k < turns.length ? setTimeout(turn, 450) : end(); };
      const end = async () => {
        const p = avg(sc);
        await logAttempt({
          activityType: 'role', itemText: scene, transcript: saidLines.join(' | '),
          accuracyPct: p, wordsSpoken: words(saidLines.join(' ')).length,
          durationSec: Math.max(5, Math.round((Date.now() - t0) / 1000)), score: p
        });
        $('#me', el).innerHTML = `<p class="fb g big2">${p}%</p><p class="mut c">Role-play complete!</p>`;
        fin(p);
      };
      turn();
    };

    ACT.talk = (s, el, fin, overrideType) => {
      const secs = s[3] || 60, hints = s[4] || []; let t0 = 0, iv = null, txt = '', running = false;
      el.innerHTML = `<p class="target sm">${esc(s[2])}</p>${hints.length ? `<div class="chips">${hints.map(h => `<span>${esc(h)}</span>`).join('')}</div>` : ''}<div class="timer"><b id="tm">${secs}</b><small>seconds</small></div><div class="row c"><button class="btn big" id="go">${V.d ? '🎤 Start speaking' : '▶ Start timer'}</button></div><p class="live" id="lv" aria-live="polite"></p><div id="tr"></div>`;
      const stopAll = () => { clearInterval(iv); running = false; if (V.on && V.d) V.d.stop().catch(() => {}); };
      const report = async said => {
        const w = words(said), f = (said.toLowerCase().match(FILL) || []).length;
        const used = Math.max(5, Math.round((Date.now() - t0) / 1000));
        const wpm = Math.round(w.length / (used / 60));
        const tgt = (A.wpm || 80) * secs / 60;
        const p = Math.max(10, Math.min(100, Math.round(w.length / tgt * 100) - f * 3));
        await logAttempt({
          activityType: overrideType || 'talk', itemText: s[2], transcript: said,
          wpm, fillerCount: f, wordsSpoken: w.length, durationSec: used, score: p
        });
        $('#tr', el).innerHTML = `<div class="kpis sm"><div><small>Words</small><b>${w.length}</b></div><div><small>Speed</small><b>${wpm} wpm</b></div><div><small>Fillers</small><b>${f}</b></div><div><small>Score</small><b>${p}%</b></div></div><p class="mut">${f > 2 ? 'Tip: replace “um / like” with a short pause.' : w.length < tgt * .6 ? 'Tip: add reasons and examples to speak longer.' : 'Fluent! Keep it up.'}</p>`;
        FX.win(); fin(p);
      };
      const self = () => {
        $('#tr', el).innerHTML = `<p class="mut c">How did it go?</p><div class="row c">${[['😐 Stopped a lot', 50], ['🙂 A few pauses', 75], ['🤩 Spoke all the time', 100]].map(x => `<button class="btn ghost" data-sr="${x[1]}">${x[0]}</button>`).join('')}</div>`;
        $$('[data-sr]', el).forEach(b => b.onclick = async () => {
          const scVal = +b.dataset.sr;
          await logAttempt({ activityType: overrideType || 'talk', itemText: s[2], transcript: '[self-rated]', durationSec: secs, score: scVal });
          $('#tr', el).innerHTML = '<p class="fb g c">Saved ✓</p>'; fin(scVal);
        });
      };
      $('#go', el).onclick = () => {
        if (running) { stopAll(); if (!V.d) { $('#go', el).remove(); self(); } return; }
        running = true; txt = ''; t0 = Date.now(); $('#go', el).textContent = '■ Stop';
        if (V.d) {
          const ok = listen(said => { if (!running && !said && !txt) { report(''); return; } txt = said || txt; stopAll(); const g = $('#go', el); if (g) g.remove(); report(txt); }, l => { txt = l; $('#lv', el).textContent = l; }, false);
          if (!ok) { running = false; return; }
        }
        iv = setInterval(() => {
          if (!document.body.contains(el)) { clearInterval(iv); if (V.on && V.d) V.d.stop().catch(() => {}); return; }
          const left = secs - Math.floor((Date.now() - t0) / 1000);
          $('#tm', el).textContent = Math.max(0, left);
          if (left <= 0) {
            clearInterval(iv);
            if (V.d) { if (V.on) V.d.stop().catch(() => {}); }
            else { running = false; const g = $('#go', el); if (g) g.remove(); self(); }
          }
        }, 250);
      };
    };

    /* ---------- Modals: Mic Check & Notifications ---------- */
    function openMicModal() {
      const mr = $('#modalRoot');
      mr.innerHTML = `
        <div class="om-modal-bg"><div class="om-modal" role="dialog" aria-modal="true">
          <h2>🎤 Microphone Check</h2>
          <p class="mut">${V.d ? 'Your browser supports voice scoring (en-IN). Say "Hello Omega Tech" to test your mic!' : 'Voice recognition is not available in this browser. You can use Self-Check mode seamlessly for all speaking labs.'}</p>
          <div class="row c" style="margin:16px 0">
            ${V.d ? '<button class="mic" id="mcTest">🎤 Say "Hello Omega Tech"</button>' : ''}
            <button class="btn ghost" id="mcDone">${V.d ? 'Skip / Continue' : 'Continue in Self-Check Mode'}</button>
          </div>
          <p class="heard" id="mcOut" aria-live="polite"></p>
        </div></div>
      `;
      const close = async () => { mr.innerHTML = ''; await global.OMEGA_API.markMicChecked(bundle.student.id); };
      $('#mcDone', mr).onclick = close;
      const tBtn = $('#mcTest', mr);
      if (tBtn) tBtn.onclick = () => listen(txt => {
        $('#mcOut', mr).innerHTML = txt ? `<span class="fb g">Heard: “${esc(txt)}” — Mic is ready! ✓</span>` : 'Heard nothing — check mic permissions or use Self-Check mode.';
      }, l => { $('#mcOut', mr).textContent = '🎧 ' + l; });
    }

    async function openNotifModal() {
      bundle = await global.OMEGA_API.getStudentBundle(bundle.student.id);
      const mr = $('#modalRoot');
      const notes = bundle.notifications || [];
      mr.innerHTML = `
        <div class="om-modal-bg"><div class="om-modal" role="dialog" aria-modal="true">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h2 style="margin:0">🔔 Notifications</h2>
            <button class="btn ghost sm" id="ntClose">Close</button>
          </div>
          ${notes.length ? notes.map(n => `
            <div class="notif-item ${n.read ? '' : 'unread'}">
              <b>${esc(n.title)}</b> <small class="mut">· ${new Date(n.createdAt).toLocaleDateString()}</small>
              <p style="margin:4px 0 0;font-size:14px">${esc(n.body)}</p>
            </div>
          `).join('') : '<p class="mut">No notifications yet.</p>'}
        </div></div>
      `;
      await global.OMEGA_API.markNotificationsRead(bundle.student.id);
      bundle = await global.OMEGA_API.getStudentBundle(bundle.student.id);
      hud();
      $('#ntClose', mr).onclick = () => { mr.innerHTML = ''; };
    }

    /* ---------- Events ---------- */
    const onClick = async e => {
      const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.dataset.say != null) { speak(b.dataset.say, { rate: +(b.dataset.rate || 1) }); return; }
      if (b.dataset.day) { go('day', +b.dataset.day); return; }
      if (b.dataset.v) { go(b.dataset.v); return; }
      if (b.dataset.gym != null) { startDay(0, gymSteps(+b.dataset.gym)); $$('.nav button').forEach(x => x.classList.toggle('on', x.dataset.v === 'gym')); return; }
      if (b.id === 'vb') { openMicModal(); return; }
      if (b.id === 'bellBtn') { openNotifModal(); return; }
      if (b.id === 'stuLogoutBtn') { if (isStaffPreview) { location.hash = '#/admin/overview'; } else { await global.OMEGA_API.logout(); location.hash = '#/'; } return; }
      if (b.id === 'snd') {
        P.sound = !P.sound;
        b.textContent = P.sound ? (A.pro ? 'SOUND ON' : '🔊') : (A.pro ? 'SOUND OFF' : '🔇');
        b.setAttribute('aria-pressed', P.sound);
        if (!P.sound) stopSpeak();
      }
    };
    root.addEventListener('click', onClick);
    activeCleanup = () => {
      stopSpeak();
      if (V.on && V.d) V.d.stop().catch(() => {});
      root.removeEventListener('click', onClick);
    };

    initVoice();
    updateSyncBadge();
    global.OMEGA_API.syncOfflineQueue().then(r => { if (r.synced > 0) updateSyncBadge(); });
    global.LAB = { go, P, startDay, ACT, compare };
    go(subRoute || 'home');

    if (!bundle.student.micChecked) {
      openMicModal();
    }
  }

  global.OMEGA_STUDENT = { mountStudentPortal, compare, radarSvg };
})(window);
