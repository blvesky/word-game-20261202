// TERMINUS — the last-letter railway. One screen, one job: every number the
// game runs on. Nothing here touches the DOM, so the same file is what the
// headless check and the screenshot stager run against.
export const GAME_NAME = 'TERMINUS';
export const GAME_TAGLINE = 'the last-letter railway';

// A round is one train: twelve carriages and it has arrived.
export const MAX_CARRIAGES = 12;
export const MIN_WORD_LEN = 3;
export const MAX_WORD_LEN = 8;

// Boiler pressure: 0–100. It leaks every second; every accepted word shovels
// coal back in. A quick word nets coal; a long think costs it — dawdle and
// the train stalls. At 0 the train stalls and the round ends.
export const PRESSURE_START = 100;
export const PRESSURE_DRAIN_PER_SEC = 1.5;
export const PRESSURE_REFILL_BASE = 4;
export const PRESSURE_REFILL_PER_LETTER = 1;
export const PRESSURE_MAX = 100;

// Ditching a bad starting letter costs coal and breaks the combo.
export const SHUNT_COST = 15;

// Cargo: every carriage carries one cargo letter. A word that holds it pays a
// bonus, and consecutive cargo hits stack +5 each time.
export const CARGO_BONUS = 25;
export const CARGO_STREAK_STEP = 5;
export const MAX_COMBO = 5;

// Letters the boiler will hand you as a starting letter or a cargo letter:
// common letters only, so the chain is always playable by hand.
export const START_LETTERS = 'ETAOINSRHLDCUMFPGWYBVK';
export const CARGO_LETTERS = 'AEIORSTNL';

// Own letter values (common 1, rare 10) — a scoring table, not a borrowed one.
export const LETTER_VALUES = {
  E: 1, A: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// The five-colour board. 60% warm paper, 30% ink navy, brass is the one
// high-saturation accent (reward + anything clickable); sage is a muted
// functional green for "accepted". No pure black anywhere.
export const PALETTE = {
  paper: '#EFE6D0',
  paperBright: '#FBF7EC',
  ink: '#22304A',
  brass: '#C98A1B',
  sage: '#5B7A5E',
};

export const BEST_KEY = 'terminus.best.score.v1';
export const STEP = 1 / 60;
