// The round itself: one train, twelve carriages, a boiler that leaks.
// Screens: 'howto' (the title screen is the how-to screen) → 'play' → 'end'.
// Every transition and every number goes through here; the renderer only
// paints what this state already says.
import {
  BEST_KEY, CARGO_LETTERS, MAX_CARRIAGES, PRESSURE_DRAIN_PER_SEC,
  PRESSURE_MAX, PRESSURE_REFILL_BASE, PRESSURE_REFILL_PER_LETTER,
  PRESSURE_START, SHUNT_COST, START_LETTERS,
} from './config.js';
import { createRandom } from './random.js';
import { refuseReason, scoreWord } from './rules.js';

export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

export function createGame(seed) {
  const game = { seed, rng: createRandom(seed) };
  resetGame(game, seed);
  return game;
}

/** Re-deal the same game object in place, so the renderer and input keep
 * holding it across restarts instead of going stale. */
export function resetGame(game, seed) {
  game.seed = seed;
  game.rng = createRandom(seed);
  game.screen = SCREEN_HOWTO;
  game.score = 0;
  game.best = 0;
  game.isNewBest = false;
  game.howtoOpen = false;
  game.pressure = PRESSURE_START;
  game.combo = 0;
  game.maxCombo = 0;
  game.carriages = [];
  game.usedWords = new Set();
  game.requiredLetter = game.rng.pick(START_LETTERS);
  game.cargoLetter = game.rng.pick(CARGO_LETTERS);
  game.input = '';
  game.message = '';
  game.messageKind = '';
  game.lastEvent = null;
  game.endReason = '';
  game.wordsPlayed = 0;
  game.longestWord = '';
  game.cargoHits = 0;
  game.frozen = false;
  return game;
}

/** Couple one word to the train. Returns the event the renderer announces. */
export function submitWord(game, rawWord) {
  const word = rawWord.trim().toUpperCase();
  const reason = refuseReason(word, game.requiredLetter, game.usedWords);
  if (reason !== null) {
    game.message = reason;
    game.messageKind = 'bad';
    game.lastEvent = { kind: 'reject', text: 'NO — ' + reason };
    return { accepted: false, reason };
  }
  const scored = scoreWord(word, game.cargoLetter, game.combo);
  game.score += scored.points;
  game.combo = scored.streak;
  game.maxCombo = Math.max(game.maxCombo, game.combo);
  if (scored.cargoHit) game.cargoHits += 1;
  game.usedWords.add(word);
  game.wordsPlayed += 1;
  if (word.length > game.longestWord.length) game.longestWord = word;
  game.carriages.push({
    word,
    cargo: game.cargoLetter,
    cargoHit: scored.cargoHit,
    points: scored.points,
  });
  game.pressure = Math.min(PRESSURE_MAX, game.pressure + PRESSURE_REFILL_BASE + PRESSURE_REFILL_PER_LETTER * word.length);
  game.input = '';
  game.requiredLetter = word[word.length - 1];
  game.cargoLetter = game.rng.pick(CARGO_LETTERS);
  game.message = scored.cargoHit
    ? `${word} coupled! +${scored.points} — CARGO ${game.carriages[game.carriages.length - 1].cargo} HIT`
    : `${word} coupled! +${scored.points}`;
  game.messageKind = 'good';
  game.lastEvent = scored.cargoHit
    ? { kind: 'cargo', text: `CARGO HIT +${scored.cargoBonus}` }
    : { kind: 'accept', text: `+${scored.points}` };
  if (game.carriages.length >= MAX_CARRIAGES) {
    game.screen = SCREEN_END;
    game.endReason = 'arrived';
    game.lastEvent = { kind: 'arrived', text: 'ARRIVED AT TERMINUS' };
  }
  return { accepted: true, ...scored };
}

/**
 * Shunt: ditch a bad starting letter for a fresh one. Costs coal, breaks the
 * combo, and never hands back the letter you just ditched.
 */
export function shunt(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  let next = game.requiredLetter;
  while (next === game.requiredLetter) next = game.rng.pick(START_LETTERS);
  game.requiredLetter = next;
  game.cargoLetter = game.rng.pick(CARGO_LETTERS);
  game.pressure = Math.max(0, game.pressure - SHUNT_COST);
  game.combo = 0;
  game.input = '';
  game.message = `shunted — new letter ${next}, −${SHUNT_COST} pressure`;
  game.messageKind = 'shunt';
  game.lastEvent = { kind: 'shunt', text: `SHUNT −${SHUNT_COST}` };
  if (game.pressure <= 0) stall(game);
  return true;
}

/** The boiler ran dry: the train stalls where it stands. */
export function stall(game) {
  game.screen = SCREEN_END;
  game.endReason = 'stalled';
  game.lastEvent = { kind: 'stalled', text: 'STALLED — BOILER DRY' };
}

/** One frame of boiler leak; only while the train is actually rolling. */
export function tick(game, dtSeconds) {
  if (game.screen !== SCREEN_PLAY || game.frozen) return;
  game.pressure -= PRESSURE_DRAIN_PER_SEC * dtSeconds;
  if (game.pressure <= 0) {
    game.pressure = 0;
    stall(game);
  }
}

export function startRound(game) {
  game.screen = SCREEN_PLAY;
  game.message = `first word starts with ${game.requiredLetter}`;
  game.messageKind = 'info';
  game.lastEvent = { kind: 'start', text: 'ALL ABOARD' };
}

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}
