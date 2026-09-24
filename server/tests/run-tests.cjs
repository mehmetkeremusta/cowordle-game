const { spawnSync } = require('node:child_process');
const path = require('node:path');

const tests = ['validator', 'security_ratelimit', 'multiplayer_simulation', 'legacy_modes', 'room_recovery'];
for (const test of tests) {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../dist/tests', test + '.test.js')], {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'test' },
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
