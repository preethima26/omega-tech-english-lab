/**
 * Extracts window.APP objects verbatim and theme CSS from the 5 source HTML apps
 * into /public/js/content/<key>.js and /public/css/themes/<key>.css.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'public', 'js', 'content');
const THEME_DIR = path.join(ROOT, 'public', 'css', 'themes');

fs.mkdirSync(CONTENT_DIR, { recursive: true });
fs.mkdirSync(THEME_DIR, { recursive: true });

const APPS = [
  { key: 'grade1-3', file: 'Little_Speakers_Grade_1-3.html', pro: false },
  { key: 'grade4-6', file: 'Word_Explorers_Grade_4-6.html', pro: false },
  { key: 'grade7-12', file: 'Speak_Up_Arena_Grade_7-12.html', pro: false },
  { key: 'college', file: 'Campus_Talk_Lab_College.html', pro: false },
  { key: 'pro', file: 'ProSpeak_Executive_Portal_Working_Professionals.html', pro: true }
];

const metaSummary = {};

for (const app of APPS) {
  const html = fs.readFileSync(path.join(ROOT, app.file), 'utf8');

  // 1. Extract Google Font URL
  const fontMatch = html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"']+/);
  const fontUrl = fontMatch ? fontMatch[0] : '';

  // 2. Extract Theme CSS (:root{...} to </style>)
  const rootIdx = html.indexOf(':root{');
  const styleEnd = html.indexOf('</style>', rootIdx);
  if (rootIdx === -1 || styleEnd === -1) {
    throw new Error(`Could not find theme CSS in ${app.file}`);
  }
  const themeCss = html.slice(rootIdx, styleEnd).trim();
  const scopedThemeCss = `/* Theme for ${app.key} (extracted verbatim from ${app.file}) */\n${themeCss}\n`;
  fs.writeFileSync(path.join(THEME_DIR, `${app.key}.css`), scopedThemeCss, 'utf8');

  // 3. Extract helper functions + window.APP={...}; verbatim
  const helperStart = html.indexOf('const L=(t,h,e)=>');
  const appEndMarker = 'document.getElementById(\'apn\')';
  const appEndIdx = html.indexOf(appEndMarker, helperStart);
  if (helperStart === -1 || appEndIdx === -1) {
    throw new Error(`Could not find APP block in ${app.file}`);
  }

  // Extract from `const L=...` up to just before `document.getElementById('apn')`
  let rawBlock = html.slice(helperStart, appEndIdx).trim();
  rawBlock = rawBlock.replace(/\bAPP\.pro\s*=/g, 'window.APP.pro=');
  const contentJs = `/* Extracted verbatim from ${app.file} — DO NOT rewrite the 45 days of content */\n(function(){\n${rawBlock}\nwindow.APP.categoryKey='${app.key}';\nwindow.APP.fontUrl=${JSON.stringify(fontUrl)};\nwindow.OMEGA_CONTENT=window.OMEGA_CONTENT||{};\nwindow.OMEGA_CONTENT['${app.key}']=window.APP;\n})();\n`;

  fs.writeFileSync(path.join(CONTENT_DIR, `${app.key}.js`), contentJs, 'utf8');

  // Validate by evaluating in an isolated VM context
  const vm = require('vm');
  const sandbox = {};
  sandbox.window = sandbox;
  vm.runInNewContext(contentJs, sandbox);
  const parsed = sandbox.window.OMEGA_CONTENT[app.key];
  if (!parsed || !Array.isArray(parsed.days) || parsed.days.length !== 45) {
    throw new Error(`Validation failed for ${app.key}: expected 45 days, got ${parsed && parsed.days ? parsed.days.length : 0}`);
  }
  metaSummary[app.key] = {
    title: parsed.title,
    sub: parsed.sub,
    days: parsed.days.length,
    modules: parsed.modules.length,
    pro: !!parsed.pro,
    fontUrl
  };
  console.log(`Extracted ${app.key}: "${parsed.title}" (${parsed.days.length} days, ${parsed.modules.length} modules)`);
}

console.log('All 5 categories (225 days) extracted and verified!');
