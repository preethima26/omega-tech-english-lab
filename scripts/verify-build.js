/**
 * Build verification script for Omega Tech English Lab (no bundler required; webDir is /public).
 * Verifies all required web assets, PWA manifest, service worker, icons, and JS syntax.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');

const requiredFiles = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'offline.html',
  'assets/omega-logo.jpg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'js/config.js',
  'js/api.js',
  'js/engine.js',
  'js/app.js'
];

let ok = true;
for (const rel of requiredFiles) {
  const full = path.join(PUB, rel);
  if (!fs.existsSync(full)) {
    console.error(`Missing required asset: public/${rel}`);
    ok = false;
  }
}

function checkJsDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) checkJsDir(full);
    else if (entry.name.endsWith('.js')) {
      execFileSync(process.execPath, ['--check', full], { stdio: 'inherit' });
    }
  }
}
checkJsDir(path.join(PUB, 'js'));
execFileSync(process.execPath, ['--check', path.join(PUB, 'sw.js')], { stdio: 'inherit' });

if (!ok) process.exit(1);
console.log('Build verification passed! Output directory public/ is ready for Vercel & Capacitor.');
