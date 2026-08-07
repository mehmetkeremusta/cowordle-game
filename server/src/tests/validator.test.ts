import { DictionaryEngine } from '../engines/DictionaryEngine';
import { WordleValidator } from '../engines/WordleValidator';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`❌ TEST FAILED: ${message}`);
  }
  console.log(`✅ PASS: ${message}`);
}

async function runTests() {
  console.log('--- RUNNING WORDLE VALIDATOR & DICTIONARY TESTS ---');
  const dict = DictionaryEngine.getInstance();
  const validator = new WordleValidator();

  // Test 1: Dictionary validation
  assert(dict.isValidWord('KALEM', 'TR'), 'KALEM is a valid TR word');
  assert(dict.isValidWord('kalem', 'TR'), 'kalem (lowercase) is valid TR word');
  assert(dict.isValidWord('GÜNEŞ', 'TR'), 'GÜNEŞ with Turkish characters is valid TR word');
  assert(!dict.isValidWord('XXXXX', 'TR'), 'XXXXX is invalid TR word');
  assert(dict.isValidWord('WORLD', 'EN'), 'WORLD is a valid EN word');
  assert(dict.isValidWord('speed', 'EN'), 'speed is a valid EN word');
  assert(!dict.isValidWord('ZZZZZ', 'EN'), 'ZZZZZ is invalid EN word');

  // Test 2: Two-pass Duplicate letters (SPEED vs ERASE)
  // SPEED: S P E E D
  // ERASE: E R A S E -> E: present, R: absent, A: absent, S: present, E: present
  const res1 = validator.evaluateGuess('SPEED', 'ERASE', 'EN');
  assert(res1.isValidWord, 'ERASE is valid word');
  assert(JSON.stringify(res1.colors) === JSON.stringify(['present', 'absent', 'absent', 'present', 'present']), 'SPEED vs ERASE returns correct yellow/grey matches');

  // Test 3: Two-pass Duplicate letters (SPEED vs GEESE)
  // SPEED: S P E E D
  // GEESE: G E E S E -> G: absent, E: present, E: correct, S: present, E: absent (3rd E is absent!)
  const res2 = validator.evaluateGuess('SPEED', 'GEESE', 'EN');
  assert(res2.isValidWord, 'GEESE is valid word');
  assert(JSON.stringify(res2.colors) === JSON.stringify(['absent', 'present', 'correct', 'present', 'absent']), 'SPEED vs GEESE handles 3rd E correctly as absent');

  // Test 4: Turkish exact match & win (GÜNEŞ vs GÜNEŞ)
  const res3 = validator.evaluateGuess('GÜNEŞ', 'güneş', 'TR');
  assert(res3.isValidWord && res3.isSolved, 'güneş lowercase matches GÜNEŞ');
  assert(res3.colors.every(c => c === 'correct'), 'All tiles are correct/green');

  // Test 5: Turkish duplicate letters (KAZAN vs KALEM)
  // KAZAN: K A Z A N
  // KALEM: K A L E M -> K: correct, A: correct, L: absent, E: absent, M: absent
  const res4 = validator.evaluateGuess('KAZAN', 'KALEM', 'TR');
  assert(JSON.stringify(res4.colors) === JSON.stringify(['correct', 'correct', 'absent', 'absent', 'absent']), 'KAZAN vs KALEM colors');

  // Test 6: Deterministic Daily Word
  const daily1 = dict.getDailyWord('TR', new Date('2026-08-07'));
  const daily2 = dict.getDailyWord('TR', new Date('2026-08-07'));
  assert(daily1 === daily2, `Daily word is deterministic: ${daily1}`);

  console.log('🎉 ALL UNIT TESTS PASSED WITH 100% SUCCESS!');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
