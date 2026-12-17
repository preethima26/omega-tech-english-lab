/**
 * Omega Tech English Lab — Main SPA Hash Router (app.js)
 * Routes:
 *   #/                        → Landing Page
 *   #/login/student           → Student Login (PIN / Picture-PIN)
 *   #/login/staff             → Staff Login (Email + Password)
 *   #/join                    → Join with Batch Code
 *   #/signup                  → Optional Self Sign-Up
 *   #/student/:category       → Student Portal (dynamically loads category theme + content)
 *   #/admin/:section(/:id)    → Admin / Teacher Portal
 */
(function (global) {
  'use strict';

  const loadedScripts = new Set();

  function loadScript(src) {
    if (loadedScripts.has(src)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => { loadedScripts.add(src); resolve(); };
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function setStudentTheme(categoryKey) {
    const oldLink = document.getElementById('studentThemeCss');
    if (oldLink) oldLink.remove();
    const oldFont = document.getElementById('studentFontCss');
    if (oldFont) oldFont.remove();

    if (!categoryKey) return;

    const cat = global.OMEGA_CONFIG.categories.find(c => c.key === categoryKey);
    if (cat) {
      const link = document.createElement('link');
      link.id = 'studentThemeCss';
      link.rel = 'stylesheet';
      link.href = cat.theme + '?v=10';
      document.head.appendChild(link);
    }
    const content = global.OMEGA_CONTENT && global.OMEGA_CONTENT[categoryKey];
    if (content && content.fontUrl) {
      const fl = document.createElement('link');
      fl.id = 'studentFontCss';
      fl.rel = 'stylesheet';
      fl.href = content.fontUrl;
      document.head.appendChild(fl);
    }
  }

  async function route() {
    const root = document.getElementById('app');
    const raw = (location.hash || '#/').replace(/^#/, '');
    const [pathOnly] = raw.split('?');
    const parts = pathOnly.split('/').filter(Boolean);

    // Reset body mode classes
    document.body.classList.remove('om-landing-body', 'student-mode', 'admin-mode');

    if (parts[0] === 'student') {
      const catKey = parts[1] || (global.OMEGA_API.getCurrentUser()?.category) || 'grade4-6';
      const catObj = global.OMEGA_CONFIG.categories.find(c => c.key === catKey);
      document.body.classList.add('student-mode');
      root.innerHTML = `<div style="min-height:70vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center"><img src="assets/omega-logo.jpg" alt="Omega Tech" style="width:76px;height:76px;object-fit:contain;border-radius:18px;background:#fff;padding:6px;box-shadow:0 8px 24px rgba(91,33,182,.2)"><b style="font-family:Outfit,sans-serif;font-size:18px">Opening your English Lab…</b></div>`;
      try {
        if (catObj) await loadScript(catObj.script);
        setStudentTheme(catKey);
        await global.OMEGA_STUDENT.mountStudentPortal(root, catKey, parts[2] || 'home');
      } catch (e) {
        root.innerHTML = `<div style="padding:40px;text-align:center"><h2>Unable to load lab</h2><p>${e.message}</p><button onclick="location.hash='#/'">Return Home</button></div>`;
      }
      return;
    }

    setStudentTheme(null);

    if (parts[0] === 'admin') {
      document.body.classList.add('admin-mode');
      await global.OMEGA_ADMIN.mountAdminPortal(root, parts[1] || 'overview', parts[2] || null);
      return;
    }

    document.body.classList.add('om-landing-body');
    if (parts[0] === 'phonics') {
      global.OMEGA_PHONICS.renderStandalonePage(root);
    } else if (parts[0] === 'login' && parts[1] === 'student') {
      global.OMEGA_LANDING.renderStudentLogin(root);
    } else if (parts[0] === 'admin-portal' || (parts[0] === 'login' && parts[1] === 'staff')) {
      global.OMEGA_LANDING.renderStaffLogin(root);
    } else if (parts[0] === 'register' || parts[0] === 'signup' || parts[0] === 'join') {
      await global.OMEGA_LANDING.renderSelfSignup(root);
    } else {
      await global.OMEGA_LANDING.renderHome(root);
    }
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', async () => {
    const minSplash = new Promise(r => setTimeout(r, 850));
    const readyPromise = (global.OMEGA_API && global.OMEGA_API.ready) ? global.OMEGA_API.ready() : Promise.resolve();
    await Promise.all([readyPromise, minSplash]);
    await route();
    const sp = document.getElementById('omSplash');
    if (sp) {
      sp.classList.add('hide');
      setTimeout(() => sp.remove(), 500);
    }
  });
})(window);
