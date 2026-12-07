#!/usr/bin/env node
// Static checks for the diagnostic app. No dependencies; run with `node scripts/check.mjs`.
// Optional: if the Tizen SDK is installed, config.xml is also validated against its widgets.xsd via xmllint.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'app');
const failures = [];
const notes = [];
const fail = (m) => failures.push(m);

const config = readFileSync(join(app, 'config.xml'), 'utf8');
const attr = (tag, name) => {
  const m = config.match(new RegExp(`<${tag}\\s[^>]*\\b${name}="([^"]*)"`));
  return m ? m[1] : null;
};

// Widget version: x.y.z with x,y <= 255 and z <= 65535 (otherwise install fails with a parsing error).
const version = attr('widget', 'version');
const vm = version && version.match(/^(\d+)\.(\d+)\.(\d+)$/);
if (!vm || +vm[1] > 255 || +vm[2] > 255 || +vm[3] > 65535) fail(`widget version "${version}" must be x.y.z (x,y<=255, z<=65535)`);

// Package ID: exactly 10 alphanumeric characters; application ID: <package>.<name>.
const pkg = attr('tizen:application', 'package');
const appId = attr('tizen:application', 'id');
if (!pkg || !/^[0-9A-Za-z]{10}$/.test(pkg)) fail(`package "${pkg}" must be 10 alphanumeric characters`);
if (!appId || !new RegExp(`^${pkg}\\.[0-9A-Za-z]{1,52}$`).test(appId)) fail(`application id "${appId}" must be <package>.<alphanumeric name>`);
if (/\$\{|PACKAGE_ID|yourdomain/.test(config)) fail('config.xml still contains template placeholders');

const required = attr('tizen:application', 'required_version');
if (!required || !/^\d+\.\d+$/.test(required)) fail(`required_version "${required}" must be major.minor`);

if (!/<tizen:profile name="(tv-samsung|tv)"\s*\/>/.test(config)) fail('tizen:profile must be tv-samsung (or tv)');
if (!/<content src="index\.html"\s*\/>/.test(config)) fail('content src must be index.html');
const icon = attr('icon', 'src');
if (!icon || !existsSync(join(app, icon))) fail(`icon "${icon}" missing`);

// Bundled APP_VERSION must match config.xml.
const mainJs = readFileSync(join(app, 'js', 'main.js'), 'utf8');
const jsVersion = (mainJs.match(/APP_VERSION = '([^']+)'/) || [])[1];
if (jsVersion !== version) fail(`main.js APP_VERSION "${jsVersion}" != config.xml version "${version}"`);

// Local references in index.html must exist ($WEBAPIS is resolved by the TV runtime).
const html = readFileSync(join(app, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const ref = m[1];
  if (ref.startsWith('$WEBAPIS/') || /^[a-z]+:/i.test(ref)) continue;
  if (!existsSync(join(app, ref))) fail(`index.html references missing file ${ref}`);
}
if (/(src|href)="https?:/i.test(html)) fail('index.html must not depend on the network');

// JavaScript syntax, ES5 target: parse with node and reject common ES2015+ syntax.
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(app);
for (const f of files.filter((f) => extname(f) === '.js')) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fail(`syntax error in ${f}: ${e.stderr}`);
  }
  const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  if (/\b(let|const|class)\s|=>|`/.test(src)) fail(`${f} uses ES2015+ syntax; keep ES5 for older Tizen runtimes`);
}

// Signing material and local env must never be inside app/.
for (const f of files) {
  if (/\.(p12|pfx|pem|key|crt|cer|wgt)$|signature.*\.xml$|profiles\.xml$|\.env/i.test(f)) fail(`forbidden file in app/: ${f}`);
}

// Optional schema validation against the installed SDK.
const sdk = process.env.TIZEN_SDK_HOME || join(homedir(), '.tizen-extension-platform/server/sdktools/data');
const xsd = join(sdk, 'platforms/tizen-10.0/tv-samsung/schemas/widgets.xsd');
if (existsSync(xsd)) {
  try {
    execFileSync('xmllint', ['--noout', '--schema', xsd, join(app, 'config.xml')], { stdio: 'pipe' });
    notes.push('config.xml validates against SDK tizen-10.0 tv-samsung widgets.xsd');
  } catch (e) {
    fail(`config.xml schema validation failed: ${e.stderr || e.message}`);
  }
} else {
  notes.push('SDK schema not found; schema validation skipped');
}

for (const n of notes) console.log(`note: ${n}`);
if (failures.length) {
  for (const f of failures) console.error(`FAIL: ${f}`);
  process.exit(1);
}
console.log(`OK: ${appId} v${version} (required_version ${required})`);
