/**
 * Admin / Teacher Portal — Overview Dashboard
 * KPIs, 4 Charts (Learners by category, Module funnel M1-M6, Weekly active learners, Skill averages per batch),
 * and "Needs Attention" list.
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderOverview(container, ctx) {
    const { students, batches, metricsByStudent } = ctx;
    const activeStudents = students.filter(s => s.status !== 'inactive' && s.status !== 'pending');
    const total = activeStudents.length;
    const activeToday = activeStudents.filter(s => (metricsByStudent[s.id]?.inactiveDays ?? 999) === 0).length;
    const activeWeek = activeStudents.filter(s => (metricsByStudent[s.id]?.inactiveDays ?? 999) <= 7).length;

    const avgVal = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
    const avgDays = avgVal(activeStudents.map(s => metricsByStudent[s.id]?.daysDone || 0));
    const pronVals = activeStudents.map(s => metricsByStudent[s.id]?.pronunciationPct).filter(v => v != null);
    const wpmVals = activeStudents.map(s => metricsByStudent[s.id]?.wpm).filter(v => v != null);
    const avgPron = avgVal(pronVals);
    const avgWpm = avgVal(wpmVals);

    // 1. Learners by category
    const cats = global.OMEGA_CONFIG.categories;
    const catCounts = cats.map(c => ({
      name: c.name,
      mascot: c.mascot,
      count: activeStudents.filter(s => s.category === c.key).length
    }));
    const maxCat = Math.max(1, ...catCounts.map(c => c.count));

    // 2. Module completion funnel M1->M6
    const modRanges = [[1, 7], [8, 15], [16, 22], [23, 30], [31, 38], [39, 45]];
    const funnel = modRanges.map((r, i) => {
      const done = activeStudents.filter(s => {
        const days = ctx.progress[s.id]?.days || {};
        for (let d = r[0]; d <= r[1]; d++) if (!(days[d] && (days[d].done || days[d].status === 'completed'))) return false;
        return true;
      }).length;
      return { label: `Module ${i + 1} (D${r[0]}–${r[1]})`, count: done, pct: total ? Math.round(done / total * 100) : 0 };
    });

    // 3. Weekly active learners (last 6 weeks)
    const now = Date.now();
    const weeklyActive = Array.from({ length: 6 }, (_, idx) => {
      const wIdx = 5 - idx;
      const start = now - (wIdx + 1) * 7 * 86400000;
      const end = now - wIdx * 7 * 86400000;
      const set = new Set();
      ctx.attempts.forEach(a => {
        const ts = new Date(a.timestamp).getTime();
        if (ts >= start && ts < end) set.add(a.userId);
      });
      return { label: wIdx === 0 ? 'This wk' : `${wIdx}w ago`, count: set.size };
    });
    const maxWk = Math.max(1, ...weeklyActive.map(w => w.count));

    // 4. Skill averages per batch
    const batchSkills = batches.map(b => {
      const bStus = activeStudents.filter(s => s.batchId === b.id);
      const avgSk = k => avgVal(bStus.map(s => metricsByStudent[s.id]?.skills[k] || 0));
      return {
        name: b.name,
        pron: avgSk('pronunciation'),
        flu: avgSk('fluency'),
        gram: avgSk('grammar'),
        conv: avgSk('conversation')
      };
    });

    // Needs attention
    const attention = activeStudents
      .map(s => ({ student: s, m: metricsByStudent[s.id], batch: batches.find(b => b.id === s.batchId) }))
      .filter(x => x.m && x.m.needsAttention);

    container.innerHTML = `
      <div class="adm-head">
        <div>
          <h1>Overview Dashboard</h1>
          <p>Real-time speaking ability and progress across your assigned learners.</p>
        </div>
        <div style="display:flex;gap:8px">
          <button class="adm-btn ghost" onclick="location.hash='#/admin/batches'">View Batch Table</button>
          <button class="adm-btn" onclick="location.hash='#/admin/reports'">Export Reports</button>
        </div>
      </div>

      <div class="adm-kpis">
        <div class="adm-kpi"><small>Total Learners</small><b>${total}</b><span>${batches.length} active batches</span></div>
        <div class="adm-kpi"><small>Active Today / Week</small><b>${activeToday} / ${activeWeek}</b><span>${total ? Math.round(activeWeek / total * 100) : 0}% weekly engagement</span></div>
        <div class="adm-kpi"><small>Avg Days Completed</small><b>${avgDays} / 45</b><span>${Math.round(avgDays / 45 * 100)}% curriculum</span></div>
        <div class="adm-kpi"><small>Avg Pronunciation</small><b>${avgPron}%</b><span>Word-level speech score</span></div>
        <div class="adm-kpi"><small>Avg Speaking Speed</small><b>${avgWpm} wpm</b><span>Timed talks &amp; JAM</span></div>
      </div>

      ${(() => {
        const cs = global.OMEGA_API.getCloudStatus ? global.OMEGA_API.getCloudStatus() : { enabled: false, connected: false, error: '' };
        if (cs.connected) return '<div class="adm-card" style="border-color:#22c55e;background:#f0fdf4;padding:10px 16px;font-size:13.5px"><b>🟢 Live Cloud Sync Active (Firebase Firestore):</b> Registrations and progress from all phones and laptops sync here in real time.</div>';
        if (cs.enabled && cs.error) return `<div class="adm-card" style="border-color:#ef4444;background:#fef2f2;padding:12px 16px;font-size:13.5px"><b>🔴 Cloud Firestore Blocked:</b> ${esc(cs.error)}. Open Firebase Console → Firestore Database → <b>Rules</b> and publish open rules so phones and laptops can sync.</div>`;
        return '<div class="adm-card" style="border-color:#f59e0b;background:#fffbeb;padding:12px 16px"><b>ℹ️ Storage Notice (Local Browser Mode):</b> Connect Firebase Firestore in <code>public/js/config.js</code> for cross-device sync.</div>';
      })()}

      <div class="adm-card">
        <h3>👥 Registered Students — Quick Evaluate &amp; Assist (${activeStudents.length})</h3>
        ${activeStudents.length ? `
        <div class="adm-table-wrap"><table class="adm-table">
          <thead><tr><th>Student</th><th>Login ID</th><th>Grade / Pathway</th><th>Progress</th><th>Ability Band</th><th>Actions</th></tr></thead>
          <tbody>
            ${activeStudents.map(s => {
              const m = metricsByStudent[s.id];
              return `<tr>
                <td><b>${esc(s.name)}</b></td>
                <td><code>${esc(s.username)}</code></td>
                <td>${esc(s.grade || s.category)}</td>
                <td>${m ? m.daysDone : 0} / 45 days</td>
                <td>${m ? `<span class="adm-badge" style="background:${m.band.bg};color:${m.band.color}">${esc(m.band.code)}</span>` : '—'}</td>
                <td style="display:flex;gap:6px">
                  <button class="adm-btn sm" onclick="location.hash='#/admin/assessments/${esc(s.id)}'">🎯 Evaluate</button>
                  <button class="adm-btn ghost sm" onclick="location.hash='#/admin/learner/${esc(s.id)}'">💬 Assist &amp; Profile</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>` : '<p style="color:#645c7a;margin:0">No students registered in this browser yet. Register a student via <b>Registration &amp; Mgmt</b> or the public <b>Register as a Learner</b> page.</p>'}
      </div>

      <div class="adm-card">
        <h3>⚠️ Needs Attention (${attention.length})</h3>
        ${attention.length ? attention.map(x => `
          <div class="adm-alert-item">
            <div>
              <b>${esc(x.student.name)}</b> <span style="color:#645c7a">· ${esc(x.batch ? x.batch.name : x.student.category)}</span>
              <div style="font-size:13px;color:#991b1b;margin-top:2px">${x.m.attentionReasons.map(r => `<span class="adm-badge" style="background:#fee2e2;color:#991b1b;margin-right:4px">${esc(r)}</span>`).join('')}</div>
            </div>
            <button class="adm-btn sm" onclick="location.hash='#/admin/learner/${esc(x.student.id)}'">Inspect Learner →</button>
          </div>
        `).join('') : '<p style="color:#15803d;font-weight:600;margin:0">All learners are on track! No risk flags detected.</p>'}
      </div>

      <div class="adm-grid-2">
        <div class="adm-card">
          <h3>Learners by Category</h3>
          ${catCounts.map(c => `
            <div class="adm-bar-row">
              <span>${c.mascot} ${esc(c.name)}</span>
              <div class="adm-bar-track"><div class="adm-bar-fill" style="width:${Math.round(c.count / maxCat * 100)}%"></div></div>
              <b>${c.count}</b>
            </div>
          `).join('')}
        </div>

        <div class="adm-card">
          <h3>Module Completion Funnel (M1 → M6)</h3>
          ${funnel.map(f => `
            <div class="adm-bar-row">
              <span>${esc(f.label)}</span>
              <div class="adm-bar-track"><div class="adm-bar-fill" style="width:${f.pct}%;background:#0f8f6f"></div></div>
              <b>${f.count}</b>
            </div>
          `).join('')}
        </div>

        <div class="adm-card">
          <h3>Weekly Active Learners</h3>
          <div style="display:flex;align-items:flex-end;gap:12px;height:150px;padding-top:16px">
            ${weeklyActive.map(w => `
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end">
                <b style="font-size:12px">${w.count}</b>
                <div style="width:100%;max-width:44px;height:${Math.max(8, Math.round(w.count / maxWk * 110))}px;background:#7c3aed;border-radius:6px 6px 0 0"></div>
                <small style="font-size:11px;color:#645c7a">${esc(w.label)}</small>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="adm-card">
          <h3>Skill Averages per Batch</h3>
          ${batchSkills.length ? `
          <div class="adm-table-wrap"><table class="adm-table">
            <thead><tr><th>Batch</th><th>Pron %</th><th>Fluency</th><th>Grammar</th><th>Conv %</th></tr></thead>
            <tbody>
              ${batchSkills.map(b => `<tr><td><b>${esc(b.name)}</b></td><td>${b.pron}%</td><td>${b.flu}%</td><td>${b.gram}%</td><td>${b.conv}%</td></tr>`).join('')}
            </tbody>
          </table></div>` : '<p style="color:#645c7a">No batches yet.</p>'}
        </div>
      </div>
    `;
  }

  global.OMEGA_ADMIN_OVERVIEW = { renderOverview };
})(window);
