// Screenshot scenes behind ?shot=howto|play|cargo|end (with &seed=N).
// Each one plays the real rules forward from a fresh game for a fixed script
// of twelve legal words, ten seconds of thinking before each word, so the
// frame is what a real round looks like and the same seed always gives the
// same frame — and the play, cargo and end shots are three prefixes of one
// round, so their scores, carriage counts and combos agree with each other.
import { SCREEN_END, SCREEN_PLAY } from './state.js';
import { submitWord, startRound, tick } from './state.js';

export const SHOT_SEED = 46;
export const SHOT_BEST = 120;
const THINK_SECONDS = 10;
const SCRIPT = [
  'TRAIN', 'NEST', 'TABLE', 'EAGLE', 'ENGINE', 'ECHO',
  'OCEAN', 'NIGHT', 'TRAIL', 'LANTERN', 'NOBLE', 'EASY',
];

/** Play the first `count` words of the script, thinking between each one. */
function playScript(game, count) {
  startRound(game);
  for (let index = 0; index < count; index += 1) {
    tick(game, THINK_SECONDS);
    const result = submitWord(game, SCRIPT[index]);
    if (!result.accepted) throw new Error(`shot script broke on ${SCRIPT[index]}: ${result.reason}`);
  }
  game.frozen = true;
}

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * 'howto' is the title screen; 'play' is five words in; 'cargo' is nine
 * words in, on the payoff of a cargo hit; 'end' is the full twelve-word
 * train arriving at the terminus.
 */
export function stageShot(name, game) {
  game.best = SHOT_BEST;
  if (name === 'play') {
    playScript(game, 5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'cargo') {
    playScript(game, 9);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    playScript(game, 12);
    // The round ended on a new best, exactly as live play records it.
    game.isNewBest = game.score > game.best;
    game.best = Math.max(game.best, game.score);
    return { screen: SCREEN_END };
  }
  return { screen: 'howto' };
}
