// Builds a self-contained standalone zip of Soul Ember — The Last Light
// suitable for itch.io, CrazyGames, or Poki (zero broken ../assets/ links).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'release');
const outZip = path.join(outDir, 'soul-ember-standalone.zip');

if (!fs.existsSync(distDir)) {
  throw new Error('soul-ember/dist missing — run npm run build:soul-ember first.');
}

const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-ember-itch-'));
try {
  fs.cpSync(distDir, stage, { recursive: true });
  const indexPath = path.join(stage, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  // Replace parent-relative portal scripts with safe inline no-op shims
  const shim = `<script>window.ValixisTelemetry=window.ValixisTelemetry||{init(){},startGame(){},milestone(){},gameOver(){}};window.ValixisSDK=window.ValixisSDK||{isPortal(){return false},registerAudioHooks(){},loadingStart(){},loadingStop(){},init(){return Promise.resolve()},gameplayStart(){},gameplayStop(){},happytime(){},canShowRewarded(){return false},requestRewardedAd(){return Promise.resolve({rewarded:false})},requestMidgameAd(){return Promise.resolve()}};</script>`;
  html = html
    .replace(/<script>[\s\S]*?Safe ValixisSDK default[\s\S]*?<\/script>/g, shim)
    .replace(/<script\s+src="\.\.\/assets\/js\/valixis-sdk-adapter\.js"><\/script>/g, shim)
    .replace(/<script\s+src="\.\.\/assets\/js\/valixis-telemetry\.js"><\/script>/g, '')
    .replace(/<script>\s*if \('serviceWorker' in navigator[\s\S]*?<\/script>/g, '<!-- standalone portal build: SW omitted -->')
    .replace(/<span>NO ACCOUNT REQUIRED<\/span>/, '<a href="https://games.valixis.tech/soul-ember/" target="_blank" rel="noopener noreferrer" style="color:#d4af37;text-decoration:none;">WEB EDITION &amp; DAILY SEEDS · GAMES.VALIXIS.TECH</a>');

  fs.writeFileSync(indexPath, html, 'utf8');
  fs.mkdirSync(outDir, { recursive: true });
  if (fs.existsSync(outZip)) fs.rmSync(outZip);

  if (process.platform === 'win32') {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${stage}\\*' -DestinationPath '${outZip}' -Force"`, { stdio: 'inherit' });
  } else {
    execSync(`zip -r "${outZip}" .`, { cwd: stage, stdio: 'inherit' });
  }
  const bytes = fs.statSync(outZip).size;
  console.log(`Standalone package created: ${outZip} (${(bytes / 1024).toFixed(1)} KB)`);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
