/**
 * Admin / Teacher Portal — Batch View Table
 * Sortable & filterable by branch / category / teacher with all 16 required columns
 * and green / amber / red colour-coded cells.
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderBatches(container, ctx) {
    let fBranch = '', fCat = '', fTeacher = '', fBatch = '';
    let sortKey = 'pctComplete', sortDir = -1;

    const paint = () => {
      const teachers = ctx.staff.filter(s => s.role === 'teacher' || s.role === 'branch_admin');
      const filtered = ctx.students
        .filter(s => s.status !== 'pending' && s.status !== 'inactive')
        .map(s => {
          const batch = ctx.batches.find(b => b.id === s.batchId) || {};
          const m = ctx.metricsByStudent[s.id];
          return { s, batch, m };
        })
        .filter(row => {
          if (fBranch && row.s.branchId !== fBranch) return false;
          if (fCat && row.s.category !== fCat) return false;
          if (fTeacher && row.batch.teacherId !== fTeacher) return false;
          if (fBatch && row.s.batchId !== fBatch) return false;
          return true;
        });

      const getSortVal = row => {
        const { s, m } = row;
        if (sortKey === 'name') return s.name.toLowerCase();
        if (sortKey === 'category') return s.category;
        if (sortKey === 'lastActive') return m.lastActive ? new Date(m.lastActive).getTime() : 0;
        if (sortKey === 'band') return m.combinedScore;
        return m[sortKey] ?? -1;
      };
      filtered.sort((a, b) => {
        const va = getSortVal(a), vb = getSortVal(b);
        return va < vb ? -1 * sortDir : va > vb ? 1 * sortDir : 0;
      });

      const S = global.OMEGA_SCORING;
      const cls = (metric, val, extra) => {
        const c = S.cellStatus(metric, val, extra);
        return c ? `cell-${c}` : '';
      };

      container.innerHTML = `
        <div class="adm-head">
          <div>
            <h1>Batch Progress &amp; Ability Table</h1>
            <p>Click any column header to sort, or click a learner's name to open their full speaking profile.</p>
          </div>
          <button class="adm-btn ghost" id="expCsvBtn">⬇ Export CSV</button>
        </div>

        <div class="adm-filters">
          <select id="fBranch" aria-label="Filter by branch">
            <option value="">All Branches</option>
            ${ctx.branches.map(b => `<option value="${esc(b.id)}" ${fBranch === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}
          </select>
          <select id="fCat" aria-label="Filter by category">
            <option value="">All Categories</option>
            ${global.OMEGA_CONFIG.categories.map(c => `<option value="${esc(c.key)}" ${fCat === c.key ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <select id="fTeacher" aria-label="Filter by teacher">
            <option value="">All Teachers</option>
            ${teachers.map(t => `<option value="${esc(t.id)}" ${fTeacher === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
          </select>
          <select id="fBatch" aria-label="Filter by batch">
            <option value="">All Batches</option>
            ${ctx.batches.map(b => `<option value="${esc(b.id)}" ${fBatch === b.id ? 'selected' : ''}>${esc(b.name)} (${esc(b.joinCode)})</option>`).join('')}
          </select>
        </div>

        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th data-sort="name">Learner</th>
                <th data-sort="category">Category</th>
                <th data-sort="currentDay">Cur Day</th>
                <th data-sort="daysDone">Days / 45</th>
                <th data-sort="pctComplete">% Done</th>
                <th data-sort="stars">Stars</th>
                <th data-sort="pronunciationPct">Pron %</th>
                <th data-sort="wpm">Fluency (wpm)</th>
                <th data-sort="fillersPerMin">Fillers/m</th>
                <th data-sort="grammarPct">Grammar %</th>
                <th data-sort="listeningPct">Listening %</th>
                <th data-sort="conversationPct">Conv %</th>
                <th data-sort="streak">Streak</th>
                <th data-sort="lastActive">Last Active</th>
                <th data-sort="practiceTasksDone">Tasks</th>
                <th data-sort="band">Ability Band</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(({ s, m }) => `
                <tr>
                  <td><a href="#/admin/learner/${esc(s.id)}" style="color:#5b21b6;font-weight:700;text-decoration:none">${esc(s.name)}</a></td>
                  <td>${esc(s.category)}</td>
                  <td>Day ${m.currentDay}</td>
                  <td class="${cls('daysBehind', m.daysBehind)}">${m.daysDone} / 45</td>
                  <td class="${cls('daysBehind', m.daysBehind)}">${m.pctComplete}%</td>
                  <td>★ ${m.stars}</td>
                  <td class="${cls('pct', m.pronunciationPct)}">${m.pronunciationPct != null ? m.pronunciationPct + '%' : '—'}</td>
                  <td class="${cls('wpm', m.wpm, s.category)}">${m.wpm != null ? m.wpm : '—'}</td>
                  <td class="${cls('fpm', m.fillersPerMin)}">${m.fillersPerMin != null ? m.fillersPerMin : '—'}</td>
                  <td class="${cls('pct', m.grammarPct)}">${m.grammarPct != null ? m.grammarPct + '%' : '—'}</td>
                  <td class="${cls('pct', m.listeningPct)}">${m.listeningPct != null ? m.listeningPct + '%' : '—'}</td>
                  <td class="${cls('pct', m.conversationPct)}">${m.conversationPct != null ? m.conversationPct + '%' : '—'}</td>
                  <td>🔥 ${m.streak}</td>
                  <td class="${cls('inactiveDays', m.inactiveDays)}">${m.lastActive ? new Date(m.lastActive).toLocaleDateString() : 'Never'}</td>
                  <td>${m.practiceTasksDone}</td>
                  <td><span class="adm-badge" style="background:${m.band.bg};color:${m.band.color}">${esc(m.band.code)}</span></td>
                </tr>
              `).join('') || '<tr><td colspan="16" style="text-align:center;color:#645c7a;padding:24px">No learners match these filters.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;

      container.querySelector('#fBranch').onchange = e => { fBranch = e.target.value; paint(); };
      container.querySelector('#fCat').onchange = e => { fCat = e.target.value; paint(); };
      container.querySelector('#fTeacher').onchange = e => { fTeacher = e.target.value; paint(); };
      container.querySelector('#fBatch').onchange = e => { fBatch = e.target.value; paint(); };
      container.querySelectorAll('th[data-sort]').forEach(th => {
        th.onclick = () => {
          const k = th.dataset.sort;
          if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = -1; }
          paint();
        };
      });
      container.querySelector('#expCsvBtn').onclick = () => {
        const csv = global.OMEGA_ADMIN_REPORTS.buildBatchCsv(filtered);
        global.OMEGA_ADMIN_REPORTS.downloadText(csv, 'omega-batch-report.csv', 'text/csv');
      };
    };
    paint();
  }

  global.OMEGA_ADMIN_BATCHES = { renderBatches };
})(window);
