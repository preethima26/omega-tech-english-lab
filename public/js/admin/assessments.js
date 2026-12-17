/**
 * Admin / Teacher Portal — Milestone Assessments (Days 1, 15, 22, 30, 39, 45)
 * - Auto-scores from the app + Teacher Rubric entry (1–3) for Pronunciation, Fluency, Grammar, Content, Delivery
 * - Mid-course (Day 22 / 30) and Final (Day 45) comparison against Day 1
 * - Certificate issuance after Day 45 + final assessment → printable/downloadable PDF certificate
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function openCertificatePdf(student, cert, categoryName) {
    const B = global.OMEGA_CONFIG.brand;
    const w = window.open('', '_blank', 'width=900,height=650');
    if (!w) return alert('Allow popups to preview & print the certificate PDF.');
    w.document.write(`<!DOCTYPE html><html><head><title>Certificate - ${esc(student.name)}</title>
      <style>
        body{font-family:Inter,system-ui,sans-serif;margin:0;padding:40px;background:#f6f5fa;color:#1e1535;text-align:center}
        .cert{max-width:780px;margin:0 auto;background:#fff;border:10px double #5b21b6;border-radius:18px;padding:48px 40px}
        .logo{width:64px;height:64px;border-radius:50%;background:#5b21b6;color:#fff;font:700 36px/64px Georgia,serif;margin:0 auto 10px}
        .org{font:800 22px/1.2 Outfit,sans-serif;color:#5b21b6;letter-spacing:.08em}
        h1{font:800 44px/1.15 Outfit,sans-serif;color:#4c1d95;margin:16px 0}
        .band{display:inline-block;padding:6px 18px;border-radius:999px;background:#ede9fe;color:#5b21b6;font-weight:800;font-size:16px;margin:10px 0}
        .foot{margin-top:36px;padding-top:16px;border-top:1px solid #e5e1f0;display:flex;justify-content:space-between;font-size:13px;color:#645c7a}
        @media print{.noprint{display:none}}
      </style></head><body>
      <div class="cert">
        <img src="${location.origin}/assets/omega-logo.jpg" alt="Omega Tech" style="width:92px;height:92px;object-fit:contain;margin-bottom:8px">
        <div class="org">OMEGA TECH ENGLISH LAB</div>
        <p style="letter-spacing:.12em;text-transform:uppercase;color:#645c7a;font-weight:700">Certificate of Achievement</p>
        <p>This certifies that</p>
        <h1>${esc(student.name)}</h1>
        <p>has successfully completed the 45-Day Spoken English Programme<br><b>${esc(categoryName)}</b></p>
        <div class="band">Achieved Ability Band: ${esc(cert.band)}</div>
        <p style="margin-top:18px;font-size:14px;color:#645c7a">Issued on ${new Date(cert.issuedAt).toLocaleDateString()} · Authorized by ${esc(cert.issuedBy)}</p>
        <div class="foot">
          <span><b>${esc(B.name)}</b> · ${esc(B.tagline)}</span>
          <span>${esc(B.phone)} · ${esc(B.web)}</span>
        </div>
      </div>
      <p class="noprint" style="margin-top:20px"><button onclick="window.print()" style="padding:12px 24px;background:#5b21b6;color:#fff;border:0;border-radius:10px;font-weight:700;cursor:pointer">🖨️ Print / Save as PDF</button></p>
      </body></html>`);
    w.document.close();
  }

  function renderAssessments(container, ctx, selectedStudentId, onRefresh) {
    const activeStudents = ctx.students.filter(s => s.status !== 'pending' && s.status !== 'inactive');
    let stuId = selectedStudentId || (activeStudents[0] && activeStudents[0].id) || '';
    let selectedDay = 30;
    const milestones = global.OMEGA_CONFIG.milestoneDays;

    const paint = () => {
      const s = activeStudents.find(x => x.id === stuId);
      const vids = ctx.videoClasses || [];
      const casms = ctx.customAssessments || [];

      const postSectionHtml = `
        <div class="adm-grid-2" style="margin-top:16px">
          <div class="adm-card">
            <h3>🎥 Post Video Class (or Reserve Slot)</h3>
            <form id="postVidForm">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
                <input id="pvTitle" class="adm-input" required placeholder="Video Class Title">
                <select id="pvCat" class="adm-input">
                  <option value="">All Categories</option>
                  ${global.OMEGA_CONFIG.categories.map(c => `<option value="${esc(c.key)}">${esc(c.name)}</option>`).join('')}
                </select>
                <select id="pvStu" class="adm-input">
                  <option value="">All Students in Category</option>
                  ${activeStudents.map(st => `<option value="${esc(st.id)}">Specific: ${esc(st.name)}</option>`).join('')}
                </select>
                <input id="pvDay" type="number" min="1" max="45" class="adm-input" placeholder="Day # (optional)">
              </div>
              <input id="pvUrl" class="adm-input" style="width:100%;margin-bottom:8px" placeholder="Video URL (YouTube / Google Drive / Meet link — leave blank to reserve slot)">
              <textarea id="pvDesc" rows="2" class="adm-input" style="width:100%;margin-bottom:8px" placeholder="Class notes or instructions…"></textarea>
              <button class="adm-btn" type="submit">Post Video Class</button>
            </form>
            <div style="margin-top:12px">
              ${vids.map(v => `
                <div style="padding:8px 0;border-bottom:1px solid #eeebf7;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px">
                  <div><b>${esc(v.title)}</b> <span style="color:#645c7a">· ${esc(v.category || 'All')} ${v.videoUrl ? '· 🔗 Link attached' : '· ⏳ Slot reserved'}</span></div>
                  <button class="adm-btn ghost sm" data-del-vid="${esc(v.id)}">Remove</button>
                </div>
              `).join('') || '<p style="font-size:13px;color:#645c7a;margin:8px 0 0">No video classes posted yet.</p>'}
            </div>
          </div>

          <div class="adm-card">
            <h3>📝 Post New Custom Assessment</h3>
            <form id="postCasmForm">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
                <input id="caTitle" class="adm-input" required placeholder="Assessment Title">
                <select id="caCat" class="adm-input">
                  <option value="">All Categories</option>
                  ${global.OMEGA_CONFIG.categories.map(c => `<option value="${esc(c.key)}">${esc(c.name)}</option>`).join('')}
                </select>
                <select id="caStu" class="adm-input">
                  <option value="">All Students in Category</option>
                  ${activeStudents.map(st => `<option value="${esc(st.id)}">Specific: ${esc(st.name)}</option>`).join('')}
                </select>
                <input id="caDue" type="date" class="adm-input" title="Due date">
              </div>
              <input id="caVid" class="adm-input" style="width:100%;margin-bottom:8px" placeholder="Optional Reference Video Class URL">
              <textarea id="caPrompt" required rows="2" class="adm-input" style="width:100%;margin-bottom:8px" placeholder="Speaking prompt or assessment instructions…"></textarea>
              <button class="adm-btn" type="submit">Publish Assessment</button>
            </form>
            <div style="margin-top:12px">
              ${casms.map(a => `
                <div style="padding:8px 0;border-bottom:1px solid #eeebf7;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px">
                  <div><b>${esc(a.title)}</b> <span style="color:#645c7a">· ${esc(a.category || 'All')} ${a.dueDate ? '· Due ' + esc(a.dueDate) : ''}</span></div>
                  <button class="adm-btn ghost sm" data-del-casm="${esc(a.id)}">Remove</button>
                </div>
              `).join('') || '<p style="font-size:13px;color:#645c7a;margin:8px 0 0">No custom assessments posted yet.</p>'}
            </div>
          </div>
        </div>
      `;

      const wirePosts = () => {
        const pvf = container.querySelector('#postVidForm');
        if (pvf) pvf.onsubmit = async e => {
          e.preventDefault();
          await global.OMEGA_API.postVideoClass({
            title: container.querySelector('#pvTitle').value,
            category: container.querySelector('#pvCat').value,
            studentId: container.querySelector('#pvStu').value,
            day: container.querySelector('#pvDay').value,
            videoUrl: container.querySelector('#pvUrl').value,
            description: container.querySelector('#pvDesc').value
          });
          onRefresh();
        };
        const caf = container.querySelector('#postCasmForm');
        if (caf) caf.onsubmit = async e => {
          e.preventDefault();
          await global.OMEGA_API.postCustomAssessment({
            title: container.querySelector('#caTitle').value,
            category: container.querySelector('#caCat').value,
            studentId: container.querySelector('#caStu').value,
            dueDate: container.querySelector('#caDue').value,
            videoUrl: container.querySelector('#caVid').value,
            prompt: container.querySelector('#caPrompt').value
          });
          onRefresh();
        };
        container.querySelectorAll('[data-del-vid]').forEach(b => {
          b.onclick = async () => { await global.OMEGA_API.deleteVideoClass(b.dataset.delVid); onRefresh(); };
        });
        container.querySelectorAll('[data-del-casm]').forEach(b => {
          b.onclick = async () => { await global.OMEGA_API.deleteCustomAssessment(b.dataset.delCasm); onRefresh(); };
        });
      };

      if (!s) {
        container.innerHTML = `
          <div class="adm-head"><div><h1>Assessments, Evaluations &amp; Video Classes</h1><p>Evaluate registered learners, post new assessments, and manage video class slots.</p></div></div>
          <div class="adm-card"><p style="margin:0;color:#645c7a">No students registered yet. Once a student registers, you can evaluate their communication level and issue certificates here. You can still post Video Classes and Assessments below!</p></div>
          ${postSectionHtml}
        `;
        wirePosts();
        return;
      }
      const m = ctx.metricsByStudent[s.id];
      const existing = ctx.assessments.find(a => a.studentId === s.id && Number(a.day) === Number(selectedDay));
      const rub = (existing && existing.rubric) || { pronunciation: 2, fluency: 2, grammar: 2, content: 2, delivery: 2 };
      const d1 = m.summarizeDay(1);
      const dMid = m.summarizeDay(30);
      const dFin = m.summarizeDay(45);
      const day45Done = !!(ctx.progress[s.id]?.days?.[45]?.done || ctx.progress[s.id]?.days?.[45]?.status === 'completed');
      const finalRubricDone = ctx.assessments.some(a => a.studentId === s.id && Number(a.day) === 45);
      const cert = ctx.certificates.find(c => c.studentId === s.id);
      const catObj = global.OMEGA_CONFIG.categories.find(c => c.key === s.category);

      container.innerHTML = `
        <div class="adm-head">
          <div>
            <h1>Assessments, Evaluations &amp; Video Classes</h1>
            <p>Evaluate student communication level (Days 1, 15, 22, 30, 39, 45), post new assessments, and share video classes.</p>
          </div>
        </div>

        <div class="adm-filters">
          <select id="asmStu" aria-label="Select learner">
            ${activeStudents.map(st => `<option value="${esc(st.id)}" ${st.id === stuId ? 'selected' : ''}>${esc(st.name)} (${esc(st.category)})</option>`).join('')}
          </select>
          <select id="asmDay" aria-label="Select milestone day">
            ${milestones.map(d => `<option value="${d}" ${Number(selectedDay) === d ? 'selected' : ''}>Day ${d} Milestone</option>`).join('')}
          </select>
        </div>

        <div class="adm-grid-2">
          <div class="adm-card">
            <h3>Day ${selectedDay} Communication Evaluation Rubric (1–3)</h3>
            <form id="rubricForm">
              ${['pronunciation', 'fluency', 'grammar', 'content', 'delivery'].map(k => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eeebf7">
                  <label style="font-weight:700;text-transform:capitalize">${k}</label>
                  <select name="${k}" class="adm-input" style="min-height:38px">
                    <option value="1" ${rub[k] === 1 ? 'selected' : ''}>1 — Developing</option>
                    <option value="2" ${rub[k] === 2 ? 'selected' : ''}>2 — Competent</option>
                    <option value="3" ${rub[k] === 3 ? 'selected' : ''}>3 — Strong</option>
                  </select>
                </div>
              `).join('')}
              <div style="margin:12px 0">
                <label style="display:block;font-weight:700;font-size:13px;margin-bottom:4px">Assessor Notes</label>
                <textarea id="rubNotes" rows="2" class="adm-input" style="width:100%">${esc(existing ? existing.notes : '')}</textarea>
              </div>
              <button class="adm-btn" type="submit">Save Day ${selectedDay} Evaluation</button>
            </form>
          </div>

          <div>
            <div class="adm-card">
              <h3>Day 1 vs Mid-Course (Day 30) vs Final (Day 45)</h3>
              <table class="adm-table">
                <thead><tr><th>Metric</th><th>Day 1</th><th>Day 30</th><th>Day 45</th></tr></thead>
                <tbody>
                  <tr><td>Pronunciation %</td><td>${d1.accuracy ?? '—'}%</td><td>${dMid.accuracy ?? '—'}%</td><td>${dFin.accuracy ?? '—'}%</td></tr>
                  <tr><td>Speed (wpm)</td><td>${d1.wpm ?? '—'}</td><td>${dMid.wpm ?? '—'}</td><td>${dFin.wpm ?? '—'}</td></tr>
                  <tr><td>Fillers / min</td><td>${d1.fillersPerMin ?? '—'}</td><td>${dMid.fillersPerMin ?? '—'}</td><td>${dFin.fillersPerMin ?? '—'}</td></tr>
                  <tr><td>Quiz %</td><td>${d1.quiz ?? '—'}%</td><td>${dMid.quiz ?? '—'}%</td><td>${dFin.quiz ?? '—'}%</td></tr>
                </tbody>
              </table>
            </div>

            <div class="adm-card">
              <h3>🎓 Certificate Issuance</h3>
              <p style="font-size:13.5px;color:#645c7a">Eligibility: Day 45 completed (${day45Done ? '✅ Yes' : '⏳ Not yet'}) + Day 45 Final Rubric (${finalRubricDone ? '✅ Saved' : '⏳ Pending'}).</p>
              <p style="font-size:14px">Current Band: <span class="adm-badge" style="background:${m.band.bg};color:${m.band.color}">${esc(m.band.code)}</span></p>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="adm-btn" id="issueCertBtn">${cert ? 'Re-issue Certificate' : 'Issue Certificate'}</button>
                ${cert ? '<button class="adm-btn ghost" id="viewCertPdfBtn">📄 Download / Print PDF</button>' : ''}
              </div>
            </div>
          </div>
        </div>
        ${postSectionHtml}
      `;

      wirePosts();

      container.querySelector('#asmStu').onchange = e => { stuId = e.target.value; paint(); };
      container.querySelector('#asmDay').onchange = e => { selectedDay = Number(e.target.value); paint(); };
      container.querySelector('#rubricForm').onsubmit = async e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await global.OMEGA_API.saveAssessmentRubric(s.id, selectedDay, {
          pronunciation: fd.get('pronunciation'),
          fluency: fd.get('fluency'),
          grammar: fd.get('grammar'),
          content: fd.get('content'),
          delivery: fd.get('delivery')
        }, container.querySelector('#rubNotes').value);
        onRefresh();
      };
      container.querySelector('#issueCertBtn').onclick = async () => {
        await global.OMEGA_API.issueCertificate(s.id, m.band.code);
        onRefresh();
      };
      const pdfBtn = container.querySelector('#viewCertPdfBtn');
      if (pdfBtn) pdfBtn.onclick = () => openCertificatePdf(s, cert, catObj ? catObj.name : s.category);
    };
    paint();
  }

  global.OMEGA_ADMIN_ASSESSMENTS = { renderAssessments, openCertificatePdf };
})(window);
