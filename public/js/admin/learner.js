/**
 * Admin / Teacher Portal — Learner Profile View
 * - 6-skill SVG radar chart & CEFR Ability Band with documented formula
 * - Day 1 baseline vs latest comparison
 * - 45-day progress timeline (stars, score, time spent)
 * - Attempt log with full transcripts of timed talks & role-plays
 * - Weak areas: 5 most-missed words & question types
 * - Teacher comments + recommended next practice (sent to student)
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderLearnersList(container, ctx) {
    let q = '';
    const paint = () => {
      const list = ctx.students.filter(s => s.status !== 'pending' && (!q || s.name.toLowerCase().includes(q) || (s.username || '').toLowerCase().includes(q)));
      container.innerHTML = `
        <div class="adm-head">
          <div><h1>Learners Directory</h1><p>Select any learner to inspect their speaking transcripts, radar chart, and progress timeline.</p></div>
        </div>
        <div class="adm-filters">
          <input id="lSearch" placeholder="Search learner by name or username…" value="${esc(q)}" style="min-width:260px">
        </div>
        <div class="adm-table-wrap"><table class="adm-table">
          <thead><tr><th>Learner</th><th>Login ID</th><th>Grade / Category</th><th>Mobile</th><th>Days Done</th><th>Ability Band</th><th>Status</th><th>Evaluate &amp; Assist</th></tr></thead>
          <tbody>
            ${list.map(s => {
              const m = ctx.metricsByStudent[s.id];
              return `<tr>
                <td><b>${esc(s.name)}</b></td>
                <td><code>${esc(s.username)}</code></td>
                <td>${esc(s.grade || s.category)} <small style="color:#645c7a">(${esc(s.category)})</small></td>
                <td>${esc(s.mobile || '—')}</td>
                <td>${m ? m.daysDone : 0} / 45</td>
                <td>${m ? `<span class="adm-badge" style="background:${m.band.bg};color:${m.band.color}">${esc(m.band.code)}</span>` : '—'}</td>
                <td>${esc(s.status || 'active')}</td>
                <td style="display:flex;gap:6px;flex-wrap:wrap">
                  <button class="adm-btn sm" onclick="location.hash='#/admin/assessments/${esc(s.id)}'">🎯 Evaluate</button>
                  <button class="adm-btn ghost sm" onclick="location.hash='#/admin/learner/${esc(s.id)}'">💬 Assist &amp; Profile</button>
                </td>
              </tr>`;
            }).join('') || '<tr><td colspan="8" style="text-align:center;padding:24px;color:#645c7a">No registered students yet. Register a learner from the public portal or Registration &amp; Mgmt.</td></tr>'}
          </tbody>
        </table></div>
      `;
      container.querySelector('#lSearch').oninput = e => { q = e.target.value.toLowerCase(); paint(); };
    };
    paint();
  }

  function renderLearnerProfile(container, ctx, studentId, onRefresh) {
    const s = ctx.students.find(x => x.id === studentId);
    if (!s) {
      container.innerHTML = `<div class="adm-card"><h2>Learner not found or outside your scope.</h2><button class="adm-btn" onclick="location.hash='#/admin/learners'">← Back to Learners</button></div>`;
      return;
    }
    const m = ctx.metricsByStudent[s.id];
    const batch = ctx.batches.find(b => b.id === s.batchId);
    const branch = ctx.branches.find(b => b.id === s.branchId);
    const days = ctx.progress[s.id]?.days || {};
    const atts = ctx.attempts.filter(a => a.userId === s.id).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const comments = ctx.comments.filter(c => c.studentId === s.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const delta = (a, b, inv = false) => {
      if (a == null || b == null) return '—';
      const d = +(b - a).toFixed(1);
      const good = inv ? d <= 0 : d >= 0;
      return `<span style="color:${good ? '#15803d' : '#b91c1c'};font-weight:700">${d > 0 ? '+' : ''}${d}</span>`;
    };

    container.innerHTML = `
      <div class="adm-head">
        <div>
          <button class="adm-btn ghost sm" onclick="location.hash='#/admin/batches'" style="margin-bottom:8px">← Back to Batch Table</button>
          <h1>${esc(s.name)} <span class="adm-badge" style="background:${m.band.bg};color:${m.band.color};vertical-align:middle">${esc(m.band.code)}</span></h1>
          <p>${esc(s.category)} · Batch: <b>${esc(batch ? batch.name : 'Unassigned')}</b> · Branch: ${esc(branch ? branch.name : '—')} · Mobile: ${esc(s.mobile || '—')}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="adm-btn ghost" id="printRcBtn">📄 Print Report Card PDF</button>
          <button class="adm-btn" onclick="location.hash='#/admin/assessments/${esc(s.id)}'">Assessments &amp; Rubric</button>
        </div>
      </div>

      ${m.needsAttention ? `
        <div class="adm-alert-item" style="margin-bottom:16px">
          <div><b>⚠️ Attention Flags:</b> ${m.attentionReasons.map(r => `<span class="adm-badge" style="background:#fee2e2;color:#991b1b;margin-left:4px">${esc(r)}</span>`).join('')}</div>
        </div>
      ` : ''}

      <div class="adm-grid-2">
        <div class="adm-card" style="text-align:center">
          <h3>6-Skill Ability Radar <span>Combined: ${m.combinedScore}/100</span></h3>
          ${global.OMEGA_STUDENT.radarSvg(m.skills, 260)}
          <div class="adm-kpis" style="grid-template-columns:repeat(3,1fr);margin-top:8px;margin-bottom:8px">
            <div class="adm-kpi" style="padding:10px"><small>Pronunciation</small><b style="font-size:20px">${m.skills.pronunciation}%</b></div>
            <div class="adm-kpi" style="padding:10px"><small>Fluency</small><b style="font-size:20px">${m.skills.fluency}%</b></div>
            <div class="adm-kpi" style="padding:10px"><small>Grammar</small><b style="font-size:20px">${m.skills.grammar}%</b></div>
            <div class="adm-kpi" style="padding:10px"><small>Vocabulary</small><b style="font-size:20px">${m.skills.vocabulary}%</b></div>
            <div class="adm-kpi" style="padding:10px"><small>Listening</small><b style="font-size:20px">${m.skills.listening}%</b></div>
            <div class="adm-kpi" style="padding:10px"><small>Conversation</small><b style="font-size:20px">${m.skills.conversation}%</b></div>
          </div>
          <details style="text-align:left;font-size:12.5px;color:#645c7a;background:#f8f6fd;padding:10px;border-radius:10px">
            <summary style="cursor:pointer;font-weight:700;color:#5b21b6">Ability Band Formula (CEFR-aligned)</summary>
            <p style="margin:6px 0 0">Weighted score: Pronunciation 25% + Fluency 20% + Grammar 15% + Vocabulary 15% + Conversation 15% + Listening 10%. Bands: 0–39 Beginner (A1), 40–54 Elementary (A2), 55–69 Intermediate (B1), 70–84 Upper-Intermediate (B2), 85–100 Advanced (C1).</p>
          </details>
        </div>

        <div>
          <div class="adm-card">
            <h3>Baseline (Day 1) vs Latest</h3>
            <table class="adm-table">
              <thead><tr><th>Metric</th><th>Day 1</th><th>Latest</th><th>Change</th></tr></thead>
              <tbody>
                <tr><td>Pronunciation Accuracy</td><td>${m.baseline.accuracy != null ? m.baseline.accuracy + '%' : '—'}</td><td><b>${m.latest.accuracy != null ? m.latest.accuracy + '%' : '—'}</b></td><td>${delta(m.baseline.accuracy, m.latest.accuracy)}</td></tr>
                <tr><td>Fluency (wpm)</td><td>${m.baseline.wpm ?? '—'}</td><td><b>${m.latest.wpm ?? '—'}</b></td><td>${delta(m.baseline.wpm, m.latest.wpm)}</td></tr>
                <tr><td>Fillers / min</td><td>${m.baseline.fillersPerMin ?? '—'}</td><td><b>${m.latest.fillersPerMin ?? '—'}</b></td><td>${delta(m.baseline.fillersPerMin, m.latest.fillersPerMin, true)}</td></tr>
                <tr><td>Quiz / Grammar %</td><td>${m.baseline.quiz != null ? m.baseline.quiz + '%' : '—'}</td><td><b>${m.latest.quiz != null ? m.latest.quiz + '%' : '—'}</b></td><td>${delta(m.baseline.quiz, m.latest.quiz)}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="adm-card">
            <h3>Weak Areas</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
              <div>
                <b style="font-size:13px;color:#645c7a">5 Most-Missed Words</b>
                ${m.topMissedWords.length ? `<ul style="margin:6px 0 0;padding-left:18px">${m.topMissedWords.map(w => `<li><b>${esc(w.word)}</b> (${w.count}×)</li>`).join('')}</ul>` : '<p style="font-size:13px;color:#645c7a">No missed words logged yet.</p>'}
              </div>
              <div>
                <b style="font-size:13px;color:#645c7a">Weakest Activity Types</b>
                ${m.weakQuestionTypes.length ? `<ul style="margin:6px 0 0;padding-left:18px">${m.weakQuestionTypes.map(w => `<li><b>${esc(w.type)}</b>: ${w.avg}% (${w.count} tries)</li>`).join('')}</ul>` : '<p style="font-size:13px;color:#645c7a">No activity data yet.</p>'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="adm-card">
        <h3>45-Day Progress Timeline <span>${m.daysDone} / 45 completed · ★ ${m.stars} stars</span></h3>
        <div class="adm-timeline">
          ${Array.from({ length: 45 }, (_, i) => {
            const d = i + 1, p = days[d];
            const done = p && (p.done || p.status === 'completed');
            const mins = p && p.timeSpent ? Math.max(1, Math.round(p.timeSpent / 60)) + 'm' : '';
            return `<div class="adm-tday ${done ? 'done' : ''}" title="Day ${d}${done ? ` · Score ${p.bestScore || p.score}% · ${mins}` : ''}">
              <b>D${d}</b>
              <div>${done ? '★'.repeat(p.stars || 1) : '—'}</div>
              <small style="color:#645c7a">${done ? (p.bestScore || p.score || 0) + '%' : ''}</small>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="adm-grid-2">
        <div class="adm-card">
          <h3>Attempt Log &amp; Speaking Transcripts (${atts.length})</h3>
          <div style="max-height:380px;overflow:auto">
            ${atts.slice(0, 30).map(a => `
              <div style="padding:10px;border-bottom:1px solid #eeebf7;font-size:13.5px">
                <div style="display:flex;justify-content:space-between;gap:8px">
                  <span><b>Day ${a.day}</b> · <span class="adm-badge" style="background:#ede9fe;color:#5b21b6">${esc(a.activityType)}</span></span>
                  <span><b>${a.score}%</b>${a.wpm ? ` · ${a.wpm} wpm` : ''}${a.fillerCount ? ` · ${a.fillerCount} fillers` : ''} · <small style="color:#645c7a">${new Date(a.timestamp).toLocaleDateString()}</small></span>
                </div>
                ${a.itemText ? `<div style="color:#645c7a;font-size:12.5px;margin-top:3px">Prompt: ${esc(a.itemText)}</div>` : ''}
                ${a.transcript ? `<div style="background:#f8f6fd;border-left:3px solid #5b21b6;padding:6px 10px;margin-top:5px;border-radius:4px">“${esc(a.transcript)}”</div>` : ''}
              </div>
            `).join('') || '<p style="color:#645c7a">No attempts logged yet.</p>'}
          </div>
        </div>

        <div class="adm-card">
          <h3>Teacher Comments &amp; Recommended Practice</h3>
          <form id="cmtForm" style="margin-bottom:14px">
            <div style="margin-bottom:8px">
              <label style="display:block;font-size:13px;font-weight:700;margin-bottom:4px">Feedback to Learner</label>
              <textarea id="cmtText" required rows="3" class="adm-input" style="width:100%" placeholder="Write encouraging, actionable feedback…"></textarea>
            </div>
            <div style="margin-bottom:10px">
              <label style="display:block;font-size:13px;font-weight:700;margin-bottom:4px">Recommended Next Practice</label>
              <input id="cmtPrac" class="adm-input" style="width:100%" placeholder="e.g. Voice Lab Shadowing + Day 14 Role-Play">
            </div>
            <button class="adm-btn" type="submit">Send Comment to Learner</button>
          </form>
          <div>
            ${comments.map(c => `
              <div style="padding:10px;border-radius:10px;background:#f8f6fd;margin-bottom:8px;font-size:13.5px">
                <b>${esc(c.teacherName)}</b> <small style="color:#645c7a">· ${new Date(c.createdAt).toLocaleString()}</small>
                <p style="margin:4px 0">${esc(c.comment)}</p>
                ${c.recommendedPractice ? `<div style="font-size:12.5px;color:#5b21b6"><b>Recommended:</b> ${esc(c.recommendedPractice)}</div>` : ''}
              </div>
            `).join('') || '<p style="color:#645c7a;font-size:13px">No comments sent yet.</p>'}
          </div>
        </div>
      </div>
    `;

    container.querySelector('#printRcBtn').onclick = () => {
      global.OMEGA_ADMIN_REPORTS.openIndividualReportCard(s, m, batch, branch, comments);
    };

    container.querySelector('#cmtForm').onsubmit = async e => {
      e.preventDefault();
      await global.OMEGA_API.addTeacherComment(s.id, {
        comment: container.querySelector('#cmtText').value,
        recommendedPractice: container.querySelector('#cmtPrac').value
      });
      onRefresh();
    };
  }

  global.OMEGA_ADMIN_LEARNER = { renderLearnersList, renderLearnerProfile };
})(window);
