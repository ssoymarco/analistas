// Player page view model on real CR7 data — pure, no emulator, no network.
//   cd functions && npm run build && cd ../scripts/fb-tests && npm install && node player-profile.check.js
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
const esbuild = require('esbuild');

const here = __dirname;
const root = path.resolve(here, '../..');
const out = path.join(here, '.build');

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const outfile = path.join(out, 'player-profile.js');
  await esbuild.build({
    entryPoints: [path.join(here, 'player-profile.test.ts')], outfile, bundle: true, platform: 'node',
    format: 'cjs', target: 'node20', nodePaths: [path.join(root, 'node_modules')],
    logLevel: 'warning',
  });
  // Fixtures and the built server code are loaded at run time from this folder.
  const res = spawnSync(process.execPath, [outfile], { stdio: 'inherit', cwd: path.join(root, 'functions'), env: { ...process.env, FB_TESTS_DIR: here } });
  process.exit(res.status ?? 1);
}
main().catch(err => { console.error(err); process.exit(1); });
