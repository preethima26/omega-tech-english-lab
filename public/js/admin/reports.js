/**
 * Admin / Teacher Portal — Reports & Exports
 * - Individual Report Card (PDF)
 * - Batch Report (PDF)
 * - CSV / Excel export of the batch table
 * - Filters by date range, branch, category, and teacher
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function csvEscape(v) {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function buildBatchCsv(rows) {
    const header = [
      'Learner', 'Category', 'Current Day', 'Days Done / 45', '% Complete', 'Stars',
      'Pronunciation %', 'Fluency (wpm)', 'Fillers/min', 'Grammar %', 'Listening %',
      'Conversation %', 'Streak', 'Last Active', 'Practice Tasks Done', 'Ability Band'
    ];
    const lines = [header.map(csvEscape).join(',')];
    rows.forEach(({ s, m }) => {
      lines.push([
        s.name, s.category, m.currentDay, m.daysDone, m.pctComplete, m.stars,
        m.pronunciationPct ?? '', m.wpm ?? '', m.fillersPerMin ?? '', m.grammarPct ?? '',
        m.listeningPct ?? '', m.conversationPct ?? '', m.streak,
        m.lastActive ? m.lastActive.slice(0, 10) : '', m.practiceTasksDone, m.band.code
      ].map(csvEscape).join(','));
    });
    return lines.join('\n');
  }

  function downloadText(content, filename, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 200);
  }

  function openIndividualReportCard(s, m, batch, branch, comments) {
    const B = global.OMEGA_CONFIG.brand;
    const w = window.open('', '_blank', 'width=860,height=920');
    if (!w) return alert('Allow popups to open the printable PDF Report Card.');
    w.document.write(`<!DOCTYPE html><html><head><title>Report Card - ${esc(s.name)}</title>
      <style>
        body{font-family:Inter,system-ui,sans-serif;margin:0;padding:30px;color:#1b1630;background:#fff}
        .hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #5b21b6;padding-bottom:14px;margin-bottom:20px}
        .hdr h1{margin:0;color:#5b21b6;font-size:24px}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:18px}
        .box{border:1px solid #e5e1f0;border-radius:12px;padding:14px}
        table{width:100%;border-collapse:collapse;font-size:13.5px}
        th,td{padding:8px;border-bottom:1px solid #eeebf7;text-align:left}
        th{background:#f8f6fd}
        .band{display:inline-block;padding:4px 12px;border-radius:999px;background:${m.band.bg};color:${m.band.color};font-weight:700}
        .foot{margin-top:24px;padding-top:12px;border-top:1px solid #e5e1f0;font-size:12px;color:#645c7a;display:flex;justify-content:space-between}
        @media print{.noprint{display:none}}
      </style></head><body>
      <div class="hdr">
        <div style="display:flex;align-items:center;gap:12px"><img src="${location.origin}/assets/omega-logo.jpg" alt="Omega Tech" style="width:54px;height:54px;object-fit:contain"><div><h1>OMEGA TECH ENGLISH LAB</h1><div>Learner Speaking Ability Report Card</div></div></div>
        <div style="text-align:right"><b>Date:</b> ${new Date().toLocaleDateString()}<br><b>Branch:</b> ${esc(branch ? branch.name : '—')}</div>
      </div>
      <div class="grid">
        <div class="box">
          <b>Learner:</b> ${esc(s.name)}<br>
          <b>Category:</b> ${esc(s.category)}<br>
          <b>Batch:</b> ${esc(batch ? batch.name : '—')}<br>
          <b>Progress:</b> ${m.daysDone} / 45 days (${m.pctComplete}%) · ★ ${m.stars} stars
        </div>
        <div class="box" style="text-align:center">
          <div>Overall Ability Band</div>
          <div style="margin:8px 0"><span class="band">${esc(m.band.code)}</span></div>
          <b>Combined Score: ${m.combinedScore} / 100</b>
        </div>
      </div>
      <div class="box" style="margin-bottom:16px">
        <h3 style="margin-top:0">6-Skill Breakdown</h3>
        <table><tr><th>Pronunciation</th><th>Fluency</th><th>Grammar</th><th>Vocabulary</th><th>Listening</th><th>Conversation</th></tr>
        <tr><td>${m.skills.pronunciation}%</td><td>${m.skills.fluency}%</td><td>${m.skills.grammar}%</td><td>${m.skills.vocabulary}%</td><td>${m.skills.listening}%</td><td>${m.skills.conversation}%</td></tr></table>
      </div>
      <div class="box" style="margin-bottom:16px">
        <h3 style="margin-top:0">Day 1 Baseline vs Latest</h3>
        <table><tr><th>Metric</th><th>Day 1</th><th>Latest</th></tr>
        <tr><td>Pronunciation %</td><td>${m.baseline.accuracy ?? '—'}%</td><td>${m.latest.accuracy ?? '—'}%</td></tr>
        <tr><td>Speaking Speed (wpm)</td><td>${m.baseline.wpm ?? '—'}</td><td>${m.latest.wpm ?? '—'}</td></tr>
        <tr><td>Fillers / min</td><td>${m.baseline.fillersPerMin ?? '—'}</td><td>${m.latest.fillersPerMin ?? '—'}</td></tr>
        <tr><td>Quiz Accuracy %</td><td>${m.baseline.quiz ?? '—'}%</td><td>${m.latest.quiz ?? '—'}%</td></tr></table>
      </div>
      <div class="box">
        <h3 style="margin-top:0">Teacher Comments</h3>
        ${(comments || []).slice(0, 3).map(c => `<p><b>${esc(c.teacherName)}:</b> ${esc(c.comment)}${c.recommendedPractice ? ` <i>(Practice: ${esc(c.recommendedPractice)})</i>` : ''}</p>`).join('') || '<p>Consistent effort shown. Continue daily voice practice.</p>'}
      </div>
      <div class="foot"><span>${esc(B.name)} · ${esc(B.tagline)}</span><span>${esc(B.phone)} · ${esc(B.email)} · ${esc(B.web)}</span></div>
      <p class="noprint" style="text-align:center;margin-top:18px"><button onclick="window.print()" style="padding:10px 22px;background:#5b21b6;color:#fff;border:0;border-radius:10px;font-weight:700;cursor:pointer">🖨️ Print / Save PDF</button></p>
      </body></html>`);
    w.document.close();
  }

  function openBatchReportPdf(rows, title) {
    const B = global.OMEGA_CONFIG.brand;
    const w = window.open('', '_blank', 'width=1050,height=760');
    if (!w) return alert('Allow popups to open the printable Batch PDF Report.');
    w.document.write(`<!DOCTYPE html><html><head><title>${esc(title)}</title>
      <style>
        body{font-family:Inter,system-ui,sans-serif;margin:0;padding:24px;color:#1b1630}
        h1{color:#5b21b6;margin:0 0 4px}
        table{width:100%;border-collapse:collapse;font-size:12px;margin-top:14px}
        th,td{padding:6px 8px;border:1px solid #e5e1f0;text-align:left}
        th{background:#f8f6fd}
        @media print{.noprint{display:none}}
      </style></head><body>
      <h1>Ω OMEGA TECH ENGLISH LAB — ${esc(title)}</h1>
      <div style="color:#645c7a;font-size:13px">Generated on ${new Date().toLocaleString()} · ${rows.length} learners</div>
      <table><thead><tr><th>Learner</th><th>Category</th><th>Days/45</th><th>%</th><th>Stars</th><th>Pron%</th><th>WPM</th><th>Fillers/m</th><th>Quiz%</th><th>Conv%</th><th>Band</th></tr></thead>
      <tbody>${rows.map(({ s, m }) => `<tr><td>${esc(s.name)}</td><td>${esc(s.category)}</td><td>${m.daysDone}</td><td>${m.pctComplete}%</td><td>${m.stars}</td><td>${m.pronunciationPct ?? '—'}%</td><td>${m.wpm ?? '—'}</td><td>${m.fillersPerMin ?? '—'}</td><td>${m.grammarPct ?? '—'}%</td><td>${m.conversationPct ?? '—'}%</td><td>${esc(m.band.code)}</td></tr>`).join('')}</tbody></table>
      <p style="margin-top:18px;font-size:12px;color:#645c7a">${esc(B.name)} · ${esc(B.phone)} · ${esc(B.email)} · ${esc(B.web)}</p>
      <p class="noprint"><button onclick="window.print()" style="padding:10px 20px;background:#5b21b6;color:#fff;border:0;border-radius:10px;font-weight:700;cursor:pointer">🖨️ Print / Save PDF</button></p>
      </body></html>`);
    w.document.close();
  }

  function renderReports(container, ctx) {
    let fBranch = '', fCat = '', fTeacher = '', fFrom = '', fTo = '';

    const paint = () => {
      const teachers = ctx.staff.filter(s => s.role === 'teacher' || s.role === 'branch_admin');
      const rows = ctx.students
        .filter(s => s.status !== 'pending' && s.status !== 'inactive')
        .map(s => {
          const batch = ctx.batches.find(b => b.id === s.batchId) || {};
          const atts = ctx.attempts.filter(a => {
            if (a.userId !== s.id) return false;
            if (fFrom && a.timestamp.slice(0, 10) < fFrom) return false;
            if (fTo && a.timestamp.slice(0, 10) > fTo) return false;
            return true;
          });
          const m = (fFrom || fTo)
            ? global.OMEGA_SCORING.computeLearnerMetrics(s, ctx.progress[s.id]?.days, atts, batch)
            : ctx.metricsByStudent[s.id];
          return { s, batch, m };
        })
        .filter(r => {
          if (fBranch && r.s.branchId !== fBranch) return false;
          if (fCat && r.s.category !== fCat) return false;
          if (fTeacher && r.batch.teacherId !== fTeacher) return false;
          return true;
        });

      container.innerHTML = `
        <div class="adm-head">
          <div><h1>Reports &amp; Exports</h1><p>Filter by date range, branch, category, or teacher and export matching PDF or CSV reports.</p></div>
        </div>
        <div class="adm-filters">
          <select id="rBranch"><option value="">All Branches</option>${ctx.branches.map(b => `<option value="${esc(b.id)}" ${fBranch === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
          <select id="rCat"><option value="">All Categories</option>${global.OMEGA_CONFIG.categories.map(c => `<option value="${esc(c.key)}" ${fCat === c.key ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          <select id="rTeacher"><option value="">All Teachers</option>${teachers.map(t => `<option value="${esc(t.id)}" ${fTeacher === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
          <input type="date" id="rFrom" value="${esc(fFrom)}" title="From date">
          <input type="date" id="rTo" value="${esc(fTo)}" title="To date">
        </div>
        <div class="adm-card">
          <h3>Batch Summary Exports (${rows.length} learners)</h3>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">
            <button class="adm-btn" id="btnBatchPdf">📄 Batch Report (PDF)</button>
            <button class="adm-btn ghost" id="btnBatchCsv">📊 Export CSV / Excel</button>
          </div>
          <div class="adm-table-wrap"><table class="adm-table">
            <thead><tr><th>Learner</th><th>Category</th><th>Days/45</th><th>Pron %</th><th>WPM</th><th>Ability Band</th><th>Individual Report</th></tr></thead>
            <tbody>
              ${rows.map(({ s, m, batch }) => `<tr>
                <td><b>${esc(s.name)}</b></td><td>${esc(s.category)}</td><td>${m.daysDone} / 45</td>
                <td>${m.pronunciationPct ?? '—'}%</td><td>${m.wpm ?? '—'}</td>
                <td><span class="adm-badge" style="background:${m.band.bg};color:${m.band.color}">${esc(m.band.code)}</span></td>
                <td><button class="adm-btn ghost sm" data-rc="${esc(s.id)}">📄 Report Card PDF</button></td>
              </tr>`).join('')}
            </tbody>
          </table></div>
        </div>
      `;

      container.querySelector('#rBranch').onchange = e => { fBranch = e.target.value; paint(); };
      container.querySelector('#rCat').onchange = e => { fCat = e.target.value; paint(); };
      container.querySelector('#rTeacher').onchange = e => { fTeacher = e.target.value; paint(); };
      container.querySelector('#rFrom').onchange = e => { fFrom = e.target.value; paint(); };
      container.querySelector('#rTo').onchange = e => { fTo = e.target.value; paint(); };
      container.querySelector('#btnBatchPdf').onclick = () => openBatchReportPdf(rows, 'Batch Performance Report');
      container.querySelector('#btnBatchCsv').onclick = () => downloadText(buildBatchCsv(rows), 'omega-batch-export.csv', 'text/csv');
      container.querySelectorAll('[data-rc]').forEach(b => {
        b.onclick = () => {
          const row = rows.find(x => x.s.id === b.dataset.rc);
          if (!row) return;
          const br = ctx.branches.find(x => x.id === row.s.branchId);
          const cmts = ctx.comments.filter(c => c.studentId === row.s.id);
          openIndividualReportCard(row.s, row.m, row.batch, br, cmts);
        };
      });
    };
    paint();
  }

  global.OMEGA_ADMIN_REPORTS = { renderReports, buildBatchCsv, downloadText, openIndividualReportCard, openBatchReportPdf };
})(window);
