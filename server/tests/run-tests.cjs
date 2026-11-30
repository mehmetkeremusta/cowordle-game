const { spawnSync } = require('node:child_process');
const path = require('node:path');
const tests = ['validator', 'security_ratelimit', 'storage', 'game_rules', 'restored_modes', 'multiplayer_simulation'];
for (const test of tests) {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../dist/tests', test + '.test.js')], {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'test', REDIS_URL: '' },
  });
  if (result.error) { console.error(result.error); process.exit(1); }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
