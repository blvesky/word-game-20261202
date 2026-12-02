// One move, judged: what a word is worth and why it is refused. Pure
// functions — the browser, the screenshot stager and the headless check all
// call the same code, so a staged frame can never show a score the real
// rules would not pay.
import { CARGO_BONUS, CARGO_STREAK_STEP, LETTER_VALUES, MAX_WORD_LEN, MIN_WORD_LEN } from './config.js';
import { WORD_SET, letterSum } from './words.js';

/** Why a word is refused, in the exact words the game shows the player. */
export function refuseReason(word, requiredLetter, usedWords) {
  if (word.length < MIN_WORD_LEN) return `too short — words need ${MIN_WORD_LEN} letters or more`;
  if (word.length > MAX_WORD_LEN) return `too long — ${MAX_WORD_LEN} letters at most`;
  if (word[0] !== requiredLetter) return `must start with ${requiredLetter}`;
  if (usedWords.has(word)) return `${word} is already on the train`;
  if (!WORD_SET.has(word.toLowerCase())) return `${word} is not in the station book`;
  return null;
}

/**
 * Score one accepted word. Length pays a little extra past three letters;
 * the cargo letter pays CARGO_BONUS plus CARGO_STREAK_STEP for every
 * consecutive cargo hit before it (streak counts the hit itself).
 */
export function scoreWord(word, cargoLetter, streakBefore) {
  const upper = word.toUpperCase();
  const letters = letterSum(upper);
  const lengthBonus = Math.max(0, upper.length - MIN_WORD_LEN) * 2;
  const cargoHit = upper.includes(cargoLetter);
  const streak = cargoHit ? streakBefore + 1 : 0;
  const cargoBonus = cargoHit ? CARGO_BONUS + CARGO_STREAK_STEP * (streak - 1) : 0;
  return {
    points: letters + lengthBonus + cargoBonus,
    letterSum: letters,
    lengthBonus,
    cargoHit,
    cargoBonus,
    streak,
  };
}

export { LETTER_VALUES };
