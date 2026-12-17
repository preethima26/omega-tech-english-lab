/**
 * Admin / Teacher Portal — Management & Settings
 * - Branches (Pallikaranai, Theni, Ramanathapuram + add new)
 * - Partner Institutions (Schools/Colleges under MOU)
 * - Teachers / Staff
 * - Batches (category, branch, teacher, institution, start date, join code, unlock mode, 6/wk W1-5 & 5/wk W6-8)
 * - Bulk-add students via CSV, Approve pending self-signups, Reset PINs, Move student, Deactivate account
 * - Settings (toggle self sign-up, reset demo data)
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderManagement(container, ctx, onRefresh) {
    const isSuper = ctx.session.role === 'super_admin';
    const isAdmin = isSuper || ctx.session.role === 'branch_admin';
    const pendingStudents = ctx.students.filter(s => s.status === 'pending');

    container.innerHTML = `
      <div class="adm-head">
        <div><h1>Student Registration &amp; Management</h1><p>Register new learners, manage batches, partner institutions, teachers, and accounts (laptop &amp; mobile friendly).</p></div>
      </div>

      <div class="adm-card" style="border-color:#5b21b6">
        <h3>➕ Register New Student (Instant Activation)</h3>
        <form id="regStuForm">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:10px">
            <input id="rsName" class="adm-input" required placeholder="Student Full Name">
            <input id="rsMobile" type="tel" class="adm-input" required placeholder="Mobile / Parent Mobile">
            <select id="rsGrade" class="adm-input" required>
              <option value="">Grade / Profession…</option>
              ${[1,2,3,4,5,6,7,8,9,10,11,12].map(g => `<option value="Grade ${g}">Grade ${g}</option>`).join('')}
              <option value="College">College / University</option>
              <option value="Working Professional">Working Professional</option>
            </select>
            <select id="rsBatch" class="adm-input">
              <option value="">Auto-assign Batch by Grade</option>
              ${ctx.batches.map(b => `<option value="${esc(b.id)}">${esc(b.name)} (${esc(b.joinCode)})</option>`).join('')}
            </select>
            <input id="rsPin" class="adm-input" value="1234" maxlength="6" placeholder="4-Digit PIN">
          </div>
          <button class="adm-btn" type="submit">Register Student &amp; Generate Login</button>
          <span id="rsMsg" style="margin-left:10px;font-size:13.5px;color:#15803d;font-weight:700"></span>
        </form>
      </div>

      ${pendingStudents.length ? `
      <div class="adm-card" style="border-color:#f59e0b">
        <h3>🕒 Pending Self Sign-Up Approvals (${pendingStudents.length})</h3>
        <div class="adm-table-wrap"><table class="adm-table">
          <thead><tr><th>Name</th><th>Mobile</th><th>Grade/Prof</th><th>Auto-Category</th><th>Assign Batch</th><th>Action</th></tr></thead>
          <tbody>
            ${pendingStudents.map(st => `<tr>
              <td><b>${esc(st.name)}</b></td><td>${esc(st.mobile)}</td><td>${esc(st.grade)}</td><td>${esc(st.category)}</td>
              <td><select class="adm-input" style="min-height:36px" id="apb_${esc(st.id)}">${ctx.batches.filter(b => b.category === st.category).map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('') || ctx.batches.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select></td>
              <td><button class="adm-btn sm" data-approve="${esc(st.id)}">Approve ✓</button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>` : ''}

      <div class="adm-grid-2">
        ${isAdmin ? `
        <div class="adm-card">
          <h3>Create New Batch</h3>
          <form id="newBatchForm">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
              <input id="nbName" class="adm-input" required placeholder="Batch Name (e.g. Grade 5 Evening)">
              <select id="nbCat" class="adm-input">${global.OMEGA_CONFIG.categories.map(c => `<option value="${c.key}">${esc(c.name)} (${esc(c.grades)})</option>`).join('')}</select>
              <select id="nbBranch" class="adm-input">${ctx.branches.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>
              <select id="nbTeacher" class="adm-input">${ctx.staff.filter(s => s.role !== 'super_admin').map(t => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.role)})</option>`).join('')}</select>
              <select id="nbInst" class="adm-input"><option value="">No Partner Institution</option>${ctx.institutions.map(i => `<option value="${esc(i.id)}">${esc(i.name)} (${esc(i.type)})</option>`).join('')}</select>
              <input id="nbStart" type="date" class="adm-input" value="${new Date().toISOString().slice(0, 10)}">
              <input id="nbCode" class="adm-input" placeholder="Join Code (auto if blank)">
              <select id="nbUnlock" class="adm-input"><option value="sequential">Unlock: Sequential (Day by Day)</option><option value="open">Unlock: All 45 Days Open</option></select>
            </div>
            <p style="font-size:12.5px;color:#645c7a;margin:4px 0 10px">Schedule: 6 sessions/week (Weeks 1–5) · 5 sessions/week (Weeks 6–8).</p>
            <button class="adm-btn" type="submit">Create Batch</button>
          </form>
        </div>` : ''}

        <div class="adm-card">
          <h3>Bulk-Add Students from CSV</h3>
          <p style="font-size:13px;color:#645c7a;margin:0 0 8px">Format: <code>Name,Mobile,Grade,PIN</code> (one learner per line; parent's mobile for under-18s).</p>
          <form id="bulkForm">
            <select id="bulkBatch" class="adm-input" style="width:100%;margin-bottom:8px">
              ${ctx.batches.map(b => `<option value="${esc(b.id)}">${esc(b.name)} (${esc(b.category)} · ${esc(b.joinCode)})</option>`).join('')}
            </select>
            <textarea id="bulkCsv" rows="4" class="adm-input" style="width:100%;margin-bottom:8px" placeholder="Ananya S,9876543210,Grade 5,1234&#10;Rohan K,9876543211,Grade 5,2345"></textarea>
            <button class="adm-btn" type="submit">Import Students</button>
          </form>
        </div>
      </div>

      <div class="adm-card">
        <h3>Active Batches (${ctx.batches.length})</h3>
        <div class="adm-table-wrap"><table class="adm-table">
          <thead><tr><th>Batch Name</th><th>Category</th><th>Branch</th><th>Teacher</th><th>MOU Institution</th><th>Join Code</th><th>Start Date</th><th>Unlock Mode</th></tr></thead>
          <tbody>
            ${ctx.batches.map(b => {
              const br = ctx.branches.find(x => x.id === b.branchId);
              const tr = ctx.staff.find(x => x.id === b.teacherId);
              const inst = ctx.institutions.find(x => x.id === b.institutionId);
              return `<tr>
                <td><b>${esc(b.name)}</b></td><td>${esc(b.category)}</td><td>${esc(br ? br.name : '—')}</td>
                <td>${esc(tr ? tr.name : '—')}</td><td>${esc(inst ? inst.name : '—')}</td>
                <td><code>${esc(b.joinCode)}</code></td><td>${esc(b.startDate)}</td>
                <td>
                  <button class="adm-btn ghost sm" data-toggle-unlock="${esc(b.id)}" data-cur="${esc(b.unlockMode)}">${b.unlockMode === 'sequential' ? '🔒 Sequential' : '🔓 All Open'}</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>
      </div>

      <div class="adm-card">
        <h3>Student Account Actions (Reset PIN · Move Batch · Deactivate)</h3>
        <div class="adm-table-wrap"><table class="adm-table">
          <thead><tr><th>Student</th><th>Username</th><th>Batch</th><th>Status</th><th>Reset PIN</th><th>Move Batch</th><th>Account</th></tr></thead>
          <tbody>
            ${ctx.students.filter(s => s.status !== 'pending').map(s => `<tr>
              <td><b>${esc(s.name)}</b></td><td><code>${esc(s.username)}</code></td>
              <td>${esc((ctx.batches.find(b => b.id === s.batchId) || {}).name || '—')}</td>
              <td>${esc(s.status || 'active')}</td>
              <td><button class="adm-btn ghost sm" data-reset-pin="${esc(s.id)}">Reset PIN → 1234</button></td>
              <td>
                <select class="adm-input" style="min-height:34px;padding:4px 8px" data-move-stu="${esc(s.id)}">
                  ${ctx.batches.map(b => `<option value="${esc(b.id)}" ${b.id === s.batchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}
                </select>
              </td>
              <td><button class="adm-btn sm ${s.status === 'inactive' ? '' : 'danger'}" data-toggle-stu="${esc(s.id)}" data-st="${esc(s.status || 'active')}">${s.status === 'inactive' ? 'Reactivate' : 'Deactivate'}</button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      ${isAdmin ? `
      <div class="adm-grid-2">
        <div class="adm-card">
          <h3>Partner Institutions (Schools / Colleges under MOU)</h3>
          <form id="newInstForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
            <input id="niName" class="adm-input" required placeholder="Institution Name">
            <select id="niType" class="adm-input"><option>School</option><option>College</option><option>Corporate</option></select>
            <button class="adm-btn sm" type="submit">Add MOU Partner</button>
          </form>
          <ul>${ctx.institutions.map(i => `<li><b>${esc(i.name)}</b> (${esc(i.type)}) · MOU: ${esc(i.mouDate)}</li>`).join('') || '<li style="color:#645c7a">None added yet.</li>'}</ul>
        </div>

        <div class="adm-card">
          <h3>Add Teacher / Branch Admin</h3>
          <form id="newStaffForm" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <input id="nsName" class="adm-input" required placeholder="Full Name">
            <input id="nsEmail" type="email" class="adm-input" required placeholder="Email">
            <select id="nsRole" class="adm-input"><option value="teacher">Teacher / Trainer</option>${isSuper ? '<option value="branch_admin">Branch Admin</option>' : ''}</select>
            <select id="nsBranch" class="adm-input">${ctx.branches.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>
            <button class="adm-btn sm" type="submit" style="grid-column:1/-1">Create Staff Account</button>
          </form>
        </div>
      </div>` : ''}
    `;

    // Wire events
    const rsf = container.querySelector('#regStuForm');
    if (rsf) rsf.onsubmit = async e => {
      e.preventDefault();
      const name = container.querySelector('#rsName').value.trim();
      const mobile = container.querySelector('#rsMobile').value.trim();
      const grade = container.querySelector('#rsGrade').value;
      const pin = container.querySelector('#rsPin').value.trim() || '1234';
      let batchId = container.querySelector('#rsBatch').value;
      if (!batchId) {
        const cat = global.OMEGA_SCORING.mapGradeToCategory(grade);
        const matchB = ctx.batches.find(b => b.category === cat) || ctx.batches[0];
        batchId = matchB && matchB.id;
      }
      if (!batchId) return alert('Create a batch first.');
      const added = await global.OMEGA_API.bulkAddStudents(batchId, [{ name, mobile, grade, pin }]);
      if (added && added[0]) {
        alert(`Registered ${added[0].name}!\nUsername: ${added[0].username}\nPIN: ${pin}\nCategory: ${added[0].category}`);
      }
      onRefresh();
    };

    container.querySelectorAll('[data-approve]').forEach(btn => {
      btn.onclick = async () => {
        const sid = btn.dataset.approve;
        const bid = container.querySelector(`#apb_${sid}`).value;
        await global.OMEGA_API.updateStudentAdmin(sid, { status: 'active', batchId: bid });
        onRefresh();
      };
    });

    const nbf = container.querySelector('#newBatchForm');
    if (nbf) nbf.onsubmit = async e => {
      e.preventDefault();
      await global.OMEGA_API.createBatch({
        name: container.querySelector('#nbName').value,
        category: container.querySelector('#nbCat').value,
        branchId: container.querySelector('#nbBranch').value,
        teacherId: container.querySelector('#nbTeacher').value,
        institutionId: container.querySelector('#nbInst').value,
        startDate: container.querySelector('#nbStart').value,
        joinCode: container.querySelector('#nbCode').value,
        unlockMode: container.querySelector('#nbUnlock').value
      });
      onRefresh();
    };

    container.querySelector('#bulkForm').onsubmit = async e => {
      e.preventDefault();
      const bid = container.querySelector('#bulkBatch').value;
      const lines = container.querySelector('#bulkCsv').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const rows = lines.map(l => {
        const [name, mobile, grade, pin] = l.split(',').map(x => (x || '').trim());
        return { name, mobile, grade, pin: pin || '1234' };
      });
      await global.OMEGA_API.bulkAddStudents(bid, rows);
      onRefresh();
    };

    container.querySelectorAll('[data-toggle-unlock]').forEach(b => {
      b.onclick = async () => {
        const next = b.dataset.cur === 'sequential' ? 'open' : 'sequential';
        await global.OMEGA_API.updateBatch(b.dataset.toggleUnlock, { unlockMode: next });
        onRefresh();
      };
    });

    container.querySelectorAll('[data-reset-pin]').forEach(b => {
      b.onclick = async () => {
        await global.OMEGA_API.updateStudentAdmin(b.dataset.resetPin, { pin: '1234' });
        alert('PIN reset to 1234.');
      };
    });

    container.querySelectorAll('[data-move-stu]').forEach(sel => {
      sel.onchange = async () => {
        await global.OMEGA_API.updateStudentAdmin(sel.dataset.moveStu, { batchId: sel.value });
        onRefresh();
      };
    });

    container.querySelectorAll('[data-toggle-stu]').forEach(b => {
      b.onclick = async () => {
        const next = b.dataset.st === 'inactive' ? 'active' : 'inactive';
        await global.OMEGA_API.updateStudentAdmin(b.dataset.toggleStu, { status: next });
        onRefresh();
      };
    });

    const nif = container.querySelector('#newInstForm');
    if (nif) nif.onsubmit = async e => {
      e.preventDefault();
      await global.OMEGA_API.createInstitution({
        name: container.querySelector('#niName').value,
        type: container.querySelector('#niType').value
      });
      onRefresh();
    };

    const nsf = container.querySelector('#newStaffForm');
    if (nsf) nsf.onsubmit = async e => {
      e.preventDefault();
      await global.OMEGA_API.createStaff({
        name: container.querySelector('#nsName').value,
        email: container.querySelector('#nsEmail').value,
        role: container.querySelector('#nsRole').value,
        branchId: container.querySelector('#nsBranch').value
      });
      onRefresh();
    };
  }

  function renderSettings(container, ctx, onRefresh) {
    const isSuper = ctx.session.role === 'super_admin';
    container.innerHTML = `
      <div class="adm-head"><div><h1>Portal Settings</h1><p>Platform configuration, privacy controls, and backend status.</p></div></div>
      <div class="adm-card">
        <h3>Registration &amp; Privacy</h3>
        <label style="display:flex;align-items:center;gap:10px;font-weight:700;margin-bottom:12px">
          <input type="checkbox" id="setSelfSignup" ${ctx.settings.allowSelfSignup !== false ? 'checked' : ''} ${!isSuper ? 'disabled' : ''} style="width:20px;height:20px">
          Allow learner Self Sign-Up (requires teacher approval before activation)
        </label>
        <p style="font-size:13.5px;color:#645c7a">Privacy policy: No learner photos collected. Only name, grade, batch, and mobile number (parent's number for under-18s). Speech transcripts are stored; raw audio is never recorded or uploaded.</p>
      </div>
      <div class="adm-card">
        <h3>Backend Mode</h3>
        <p style="font-size:14px">Current mode: <b>${global.OMEGA_API.isFirebaseMode() ? 'Live Firebase Auth + Cloud Firestore' : 'Demo / Local Storage + IndexedDB Mode'}</b></p>
        ${!global.OMEGA_API.isFirebaseMode() ? '<button class="adm-btn ghost" id="resetDemoBtn">Reset Demo Seed Data</button>' : ''}
      </div>
    `;
    const cb = container.querySelector('#setSelfSignup');
    if (cb && isSuper) cb.onchange = async () => {
      await global.OMEGA_API.updateSettings({ allowSelfSignup: cb.checked });
      onRefresh();
    };
    const rdb = container.querySelector('#resetDemoBtn');
    if (rdb) rdb.onclick = () => { global.OMEGA_API.resetDemoData(); onRefresh(); };
  }

  global.OMEGA_ADMIN_MANAGEMENT = { renderManagement, renderSettings };
})(window);
