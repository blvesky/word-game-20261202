// Sound with no assets: a thin facade over the sfx engine, so the game
// says play('cargo') and never touches an oscillator directly.
import { createSfxEngine } from './sfx-engine.js';

export function createAudio() {
  return createSfxEngine();
}
