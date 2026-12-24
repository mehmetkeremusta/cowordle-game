import { RateLimiter } from '../security/RateLimiter';
import { InputValidator } from '../security/InputValidator';

console.log('🧪 Starting Security & RateLimiter Unit Tests...\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message}`);
    passedTests++;
  }
}

// 1. RateLimiter Tests
console.log('--- 1. RateLimiter Sliding Window & Min Interval Tests ---');
const rateLimiter = RateLimiter.getInstance();
const testSocketId = 'test-socket-123';
rateLimiter.reset(testSocketId);

// First guess should be allowed
const req1 = rateLimiter.checkLimit(testSocketId, 'guess');
assert(req1.allowed === true, '1st guess within rate limit is ALLOWED');

// Immediate second guess within 50ms should be blocked (minIntervalMs: 250)
const req2 = rateLimiter.checkLimit(testSocketId, 'guess');
assert(req2.allowed === false, 'Rapid guess (<250ms) is BLOCKED with interval error');
assert(typeof req2.retryAfterMs === 'number' && req2.retryAfterMs > 0, 'Retry-After time provided');

// Reset and test max 3 requests limit
rateLimiter.reset(testSocketId);
// Manually insert 3 timestamps spaced out by 300ms in history
(rateLimiter as any).timestamps.set(`guess:${testSocketId}`, [
  Date.now() - 600,
  Date.now() - 300,
  Date.now() - 50,
]);
const req4 = rateLimiter.checkLimit(testSocketId, 'guess');
assert(req4.allowed === false, '4th guess within 1-second window is BLOCKED');

// Starting the game must not share a cooldown with lobby changes such as switching teams
rateLimiter.reset(testSocketId);
assert(rateLimiter.checkLimit(testSocketId, 'social').allowed === true, 'Team change is ALLOWED');
assert(rateLimiter.checkLimit(testSocketId, 'start_game').allowed === true, 'Starting right after a team change is ALLOWED');
assert(rateLimiter.checkLimit(testSocketId, 'start_game').allowed === false, 'Rapid repeated start is BLOCKED');

// 2. InputValidator - Nickname Tests
console.log('\n--- 2. InputValidator Nickname Tests ---');
const nick1 = InputValidator.validateNickname('Ahmet_99');
assert(nick1.isValid === true && nick1.sanitized === 'Ahmet_99', 'Valid nickname accepted');

const nick2 = InputValidator.validateNickname('<script>alert("XSS")</script>');
assert(nick2.sanitized.indexOf('<') === -1 && nick2.sanitized.indexOf('>') === -1, 'XSS HTML tags sanitized');

const nick3 = InputValidator.validateNickname('A');
assert(nick3.isValid === false, 'Single character nickname rejected (min 2 chars)');

const nick4 = InputValidator.validateNickname('BuKullaniciAdiCokUzunBirKullaniciAdi');
assert(nick4.isValid === false || nick4.sanitized.length <= 15, 'Overly long nickname truncated or rejected');

const nick5 = InputValidator.validateNickname(12345 as any);
assert(nick5.isValid === false, 'Non-string nickname rejected');

// 3. InputValidator - Guess Word Tests
console.log('\n--- 3. InputValidator Guess Word Tests ---');
const word1 = InputValidator.validateGuessWord('kalem', 'TR');
assert(word1.isValid === true && word1.normalized === 'KALEM', 'Valid TR word lowercase normalized to uppercase');

const word2 = InputValidator.validateGuessWord('güneş', 'TR');
assert(word2.isValid === true && word2.normalized === 'GÜNEŞ', 'Turkish specific chars (Ğ, Ü, Ş, İ) preserved');

const word3 = InputValidator.validateGuessWord('apple', 'EN');
assert(word3.isValid === true && word3.normalized === 'APPLE', 'Valid EN word normalized');

const word4 = InputValidator.validateGuessWord('dört', 'TR');
assert(word4.isValid === false, '4-letter word rejected (must be 5)');

const word5 = InputValidator.validateGuessWord('altılar', 'TR');
assert(word5.isValid === false, '7-letter word rejected (must be 5)');

const word6 = InputValidator.validateGuessWord('k4lem', 'TR');
assert(word6.isValid === false, 'Word containing numbers rejected');

const word7 = InputValidator.validateGuessWord('ka<em', 'TR');
assert(word7.isValid === false, 'Word containing symbols rejected');

// 4. InputValidator - Row Index & Room ID Tests
console.log('\n--- 4. InputValidator Row Index & Room ID Tests ---');
assert(InputValidator.validateRowIndex(0).isValid === true, 'Row index 0 valid');
assert(InputValidator.validateRowIndex(7).isValid === true, 'Row index 7 valid');
assert(InputValidator.validateRowIndex(-1).isValid === false, 'Row index -1 invalid');
assert(InputValidator.validateRowIndex(8).isValid === false, 'Row index 8 invalid');
assert(InputValidator.validateRowIndex('0').isValid === false, 'String row index invalid');

assert(InputValidator.validateRoomId('WDL-A7K9QX').isValid === true, 'Valid six-character room ID accepted');
assert(InputValidator.validateRoomId('wdl-a7k9qx').isValid === true && InputValidator.validateRoomId('wdl-a7k9qx').roomId === 'WDL-A7K9QX', 'Lowercase room ID normalized');
assert(InputValidator.validateRoomId('WDL-842').isValid === false, 'Legacy short room ID rejected');
assert(InputValidator.validateRoomId('INVALID_ROOM_ID_TOO_LONG').isValid === false, 'Overly long room ID rejected');

console.log(`\n🎉 All ${passedTests}/${totalTests} Security & RateLimiting Tests Passed Successfully!\n`);
