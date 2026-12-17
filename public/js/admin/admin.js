/**
 * Omega Tech English Lab — Admin / Teacher Portal Shell
 * Left sidebar: Overview, Batches, Learners, Assessments, Reports, Management, Settings
 * Real-time subscription updates dashboard immediately when student attempts arrive.
 */
(function (global) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let unsub = null;

  async function mountAdminPortal(root, section, paramId) {
    if (unsub) { unsub(); unsub = null; }
    const session = global.OMEGA_API.getCurrentUser();
    if (!session || !['super_admin', 'branch_admin', 'teacher'].includes(session.role)) {
      location.hash = '#/login/staff';
      return;
    }

    const sec = section || 'overview';
    const B = global.OMEGA_CONFIG.brand;

    const loadAndRender = async () => {
      const data = await global.OMEGA_API.getAdminScopeData();
      const metricsByStudent = {};
      data.students.forEach(s => {
        const batch = data.batches.find(b => b.id === s.batchId);
        const atts = data.attempts.filter(a => a.userId === s.id);
        metricsByStudent[s.id] = global.OMEGA_SCORING.computeLearnerMetrics(s, data.progress[s.id]?.days, atts, batch);
      });
      const ctx = Object.assign({ metricsByStudent }, data);

      const navItems = [
        ['overview',    '📊', 'Overview'],
        ['batches',     '📋', 'Batches'],
        ['learners',    '👥', 'Learners'],
        ['assessments', '🎥', 'Videos & Assessments'],
        ['reports',     '📄', 'Reports'],
        ['management',  '🏫', 'Registration & Mgmt'],
        ['settings',    '⚙️', 'Settings']
      ];

      const roleLabel = session.role === 'super_admin' ? 'Super Admin (HQ)' : session.role === 'branch_admin' ? 'Branch Admin' : 'Teacher / Trainer';

      root.innerHTML = `
        <div class="adm-shell">
          <aside class="adm-side">
            <div class="adm-brand">
              <img src="assets/omega-logo.jpg" alt="Omega Tech" width="42" height="42" style="width:42px;height:42px;object-fit:contain;border-radius:10px;background:#fff">
              <span><b>Omega Tech</b><small>English Lab Portal</small></span>
            </div>
            <nav class="adm-nav" aria-label="Admin navigation">
              ${navItems.map(([k, ic, lab]) => `
                <button class="${sec === k || (sec === 'learner' && k === 'learners') ? 'on' : ''}" onclick="location.hash='#/admin/${k}'">${ic} ${lab}</button>
              `).join('')}
            </nav>
            <div class="adm-user">
              <div style="margin-bottom:10px">
                <label style="display:block;font-size:11.5px;font-weight:700;color:#645c7a;margin-bottom:4px">👁️ Preview Student Portal</label>
                <select id="admPreviewCat" class="adm-input" style="width:100%;min-height:36px;padding:4px 8px;font-size:12.5px">
                  <option value="">Choose pathway…</option>
                  ${global.OMEGA_CONFIG.categories.map(c => `<option value="${esc(c.key)}">${c.mascot} ${esc(c.name)}</option>`).join('')}
                </select>
              </div>
              <b>${esc(session.name)}</b>
              <small>${esc(roleLabel)}</small>
              <button class="adm-btn ghost sm" style="width:100%" id="admLogout">Sign Out</button>
            </div>
          </aside>
          <main class="adm-main">
            <div id="admContent"></div>
            <footer class="adm-foot">
              <span><b>${esc(B.name)}</b> · ${esc(B.tagline)}</span>
              <span>${esc(B.phone)} · ${esc(B.email)} · ${esc(B.web)}</span>
            </footer>
          </main>
        </div>
      `;

      root.querySelector('#admLogout').onclick = async () => {
        await global.OMEGA_API.logout();
        location.hash = '#/';
      };
      const prevSel = root.querySelector('#admPreviewCat');
      if (prevSel) prevSel.onchange = () => {
        if (prevSel.value) location.hash = `#/student/${prevSel.value}`;
      };

      const content = root.querySelector('#admContent');
      if (sec === 'overview') global.OMEGA_ADMIN_OVERVIEW.renderOverview(content, ctx);
      else if (sec === 'batches') global.OMEGA_ADMIN_BATCHES.renderBatches(content, ctx);
      else if (sec === 'learners') global.OMEGA_ADMIN_LEARNER.renderLearnersList(content, ctx);
      else if (sec === 'learner') global.OMEGA_ADMIN_LEARNER.renderLearnerProfile(content, ctx, paramId, loadAndRender);
      else if (sec === 'assessments') global.OMEGA_ADMIN_ASSESSMENTS.renderAssessments(content, ctx, paramId, loadAndRender);
      else if (sec === 'reports') global.OMEGA_ADMIN_REPORTS.renderReports(content, ctx);
      else if (sec === 'management') global.OMEGA_ADMIN_MANAGEMENT.renderManagement(content, ctx, loadAndRender);
      else if (sec === 'settings') global.OMEGA_ADMIN_MANAGEMENT.renderSettings(content, ctx, loadAndRender);
    };

    await loadAndRender();
    unsub = global.OMEGA_API.subscribe(() => {
      if (location.hash.startsWith('#/admin')) loadAndRender();
    });
  }

  global.OMEGA_ADMIN = { mountAdminPortal };
})(window);
