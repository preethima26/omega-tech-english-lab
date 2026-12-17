/**
 * Omega Tech English Lab — PWA & Native Capacitor Android Bridge (mobile.js)
 *
 * Handles:
 * - Service Worker registration + automatic update support (web/PWA only)
 * - PWA install prompt banner
 * - Capacitor Android StatusBar styling, SplashScreen handoff, Keyboard behavior
 * - Android hardware Back Button navigation inside the SPA
 * - Opening external links (YouTube / Google Drive / Meet / website) in system browser
 */
(function (global) {
  'use strict';

  const isNative = !!(global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function' && global.Capacitor.isNativePlatform());

  /* ---------- 1. Service Worker Registration (Web/PWA) ---------- */
  if (!isNative && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then(reg => {
        // Check for updates periodically
        reg.update().catch(() => {});
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              nw.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      }).catch(() => {});

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    });
  }

  /* ---------- 2. PWA Install Prompt ---------- */
  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    global.OMEGA_PWA = {
      canInstall: true,
      async promptInstall() {
        if (!deferredInstallPrompt) return false;
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        return choice && choice.outcome === 'accepted';
      }
    };
  });

  /* ---------- 3. Capacitor Native Android Integration ---------- */
  if (isNative) {
    document.documentElement.classList.add('is-capacitor-android');
    const plugins = global.Capacitor.Plugins || {};

    // Status bar branding
    if (plugins.StatusBar) {
      plugins.StatusBar.setBackgroundColor({ color: '#5b21b6' }).catch(() => {});
      plugins.StatusBar.setStyle({ style: 'LIGHT' }).catch(() => {});
    }

    // Hide native splash once web splash takes over
    window.addEventListener('DOMContentLoaded', () => {
      if (plugins.SplashScreen) {
        setTimeout(() => plugins.SplashScreen.hide().catch(() => {}), 300);
      }
    });

    // Android hardware Back Button navigation
    if (plugins.App) {
      let lastBackPress = 0;
      plugins.App.addListener('backButton', ({ canGoBack }) => {
        const hash = location.hash || '#/';
        // If inside a student day player, go back to Journey
        if (document.querySelector('.player') && global.LAB && typeof global.LAB.go === 'function') {
          global.LAB.go('journey');
          return;
        }
        // If inside a student sub-tab (not home), return to student Home
        if (hash.startsWith('#/student') && global.LAB && typeof global.LAB.go === 'function' && !document.querySelector('.hero')) {
          global.LAB.go('home');
          return;
        }
        // If inside an admin sub-page, go back in history
        if (hash !== '#/' && hash !== '' && canGoBack) {
          window.history.back();
          return;
        }
        // On root screen: double-tap back to exit cleanly
        const now = Date.now();
        if (now - lastBackPress < 2000) {
          plugins.App.exitApp();
        } else {
          lastBackPress = now;
          const t = document.createElement('div');
          t.className = 'toast';
          t.textContent = 'Press back again to exit Omega Tech English Lab';
          document.body.appendChild(t);
          setTimeout(() => t.remove(), 2000);
        }
      });
    }

    // Open external links (YouTube/Drive/Meet/web) cleanly in Capacitor Browser
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (href && /^https?:\/\//i.test(href) && !href.startsWith(location.origin)) {
        e.preventDefault();
        if (plugins.Browser && plugins.Browser.open) {
          plugins.Browser.open({ url: href }).catch(() => window.open(href, '_blank'));
        } else {
          window.open(href, '_blank');
        }
      }
    });
  }
})(window);
