'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const folder = path.join(root, 'public');
const files = [
  'index.html',
  'paddle.js','paddle-data.js','ort-license.txt','ThirdPartyNotices.txt','enhance.js','barcode.js','registry.js','lookup.js','perspective.js','quality.js','camera.js','translate.js','guards.js','mobile.js','app.js',
  'style.css',
  'ocr.js',
  'compare.js',
  'regions.js',
  'engine.js',
  'reader.js',
  'hero.svg',
  'mark.svg',
  'NOTICE.txt',
  'LICENSE-OCR.txt'
];

assert.ok(fs.existsSync(folder), 'public/ is missing; run node build.cjs first');
const listed = fs.readdirSync(folder).filter((name) => !name.startsWith('._')).sort();
assert.deepEqual(listed, files.slice().sort());

const blocked = [
  'README.md',
  'package.json',
  'package-lock.json',
  'build.cjs',
  'bundle.cjs',
  'amplify.yml',
  'MedEcho-1.8.1.html',
  'tests',
  'scripts',
  '.git',
  '.gitignore'
];
for (const name of blocked) {
  assert.equal(fs.existsSync(path.join(folder, name)), false, name + ' must not be hosted from public/');
}

for (const name of files) {
  assert(!fs.lstatSync(path.join(folder,name)).isSymbolicLink(),name+" links outside the build");
  const hosted = fs.statSync(path.join(folder, name));
  assert.ok(hosted.isFile(), name + ' must be a file');
  assert.ok(hosted.size > 0, name + ' must not be empty');
}

console.log('public allowlist verified', files.length);
