'use strict';

/**
 * Frontend-only Netlify build script.
 * Copies strictly HTML, CSS, JS, and assets into `dist/`.
 * Never copies backend/, database/, .env, credentials, or node_modules/.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const ALLOWED_HTML = [
  'index.html',
  'login.html',
  'register.html',
  'home.html',
  'explore.html',
  'search.html',
  'messages.html',
  'notifications.html',
  'create-post.html',
  'profile.html',
  'edit-profile.html',
  'saved.html',
  'settings.html'
];

const ALLOWED_DIRS = ['css', 'js', 'assets'];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Clean previous dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

let htmlCount = 0;
for (const file of ALLOWED_HTML) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
    htmlCount += 1;
  }
}

for (const dir of ALLOWED_DIRS) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    copyDir(src, path.join(DIST, dir));
  }
}

console.log(`Netlify dist/ built cleanly: ${htmlCount} HTML pages + ${ALLOWED_DIRS.join(', ')}.`);
console.log('Excluded: backend/, database/, .env, credentials, node_modules/, scripts/.');
