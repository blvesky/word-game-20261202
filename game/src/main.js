// Boot and the one loop: input is read as it happens, the boiler leaks in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between three screens: how-to (the title screen), play and end.
//
// ?seed=N fixes the dealt letters. ?shot=howto|play|cargo|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import {
  createGame, readBest, resetGame, saveBest, shunt, startRound,
  submitWord, tick, SCREEN_END, SCREEN_HOWTO, SCREEN_PLAY,
} from './state.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { SHOT_SEED, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const game = createGame(shot ? SHOT_SEED : seed);
game.best = readBest();
const renderer = createRenderer(game);
const audio = createAudio();

function announce(message) {
  status.textContent = message;
}

function submitCurrent() {
  if (game.screen !== SCREEN_PLAY || game.howtoOpen || game.input.length === 0) return;
  const result = submitWord(game, game.input);
  if (result.accepted) {
    audio.play(result.cargoHit ? 'cargo' : 'accept');
    // A wrong guess freezes input for 60 ms and shakes the word row.
    announce(result.cargoHit ? `Cargo hit. ${game.score} points.` : `Coupled. ${game.score} points.`);
  } else {
    audio.play('reject');
    const row = document.getElementById('word-tiles');
    row.classList.remove('shake');
    void row.offsetWidth;
    row.classList.add('shake');
    game.input = '';
    setTimeout(() => renderer.render(), 60);
  }
  renderer.render();
}

function openHowto() {
  game.howtoOpen = true;
  if (game.screen === SCREEN_PLAY) game.frozen = true;
  renderer.render();
}

function closeHowto() {
  game.howtoOpen = false;
  if (game.screen === SCREEN_PLAY) game.frozen = false;
  renderer.render();
}

function startFresh() {
  resetGame(game, Math.floor(Math.random() * 4294967296));
  game.best = readBest();
  startRound(game);
  announce(`Playing. First word starts with ${game.requiredLetter}.`);
  renderer.render();
}

createInput(game, {
  afterInput: () => renderer.render(),
  backspace: () => { game.input = game.input.slice(0, -1); renderer.render(); },
  submit: submitCurrent,
  toggleHowto: () => {
    if (game.howtoOpen) closeHowto();
    else if (game.screen === SCREEN_PLAY || game.screen === SCREEN_HOWTO) openHowto();
  },
  restart: () => { if (game.screen === SCREEN_END) startFresh(); },
});

document.getElementById('btn-enter').addEventListener('click', submitCurrent);
document.getElementById('btn-shunt').addEventListener('click', () => {
  if (shunt(game)) {
    audio.play('shunt');
    announce(game.message);
    renderer.render();
  }
});
document.getElementById('btn-howto').addEventListener('click', openHowto);
document.getElementById('btn-start').addEventListener('click', () => {
  if (game.screen === SCREEN_HOWTO) {
    startRound(game);
    announce(`Playing. First word starts with ${game.requiredLetter}.`);
  } else {
    closeHowto();
  }
  renderer.render();
});
document.getElementById('btn-again').addEventListener('click', startFresh);
document.getElementById('btn-new').addEventListener('click', startFresh);
document.getElementById('btn-sound').addEventListener('click', (event) => {
  audio.setMuted(!audio.isMuted());
  event.currentTarget.textContent = audio.isMuted() ? 'SOUND OFF' : 'SOUND ON';
});

function runShot(name) {
  const scene = stageShot(name, game);
  game.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.render();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();
  let accumulator = 0;
  let prevScreen = game.screen;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    while (accumulator >= STEP) {
      tick(game, STEP);
      accumulator -= STEP;
    }
    renderer.paintPressure();
    if (game.screen !== prevScreen) {
      if (game.screen === SCREEN_END) {
        game.isNewBest = game.score > game.best;
        if (game.isNewBest) {
          game.best = game.score;
          saveBest(game.best);
        }
        audio.play(game.endReason === 'arrived' ? 'arrived' : 'stalled');
        announce(`Round over. Final score ${game.score}. Best ${game.best}.`);
      }
      prevScreen = game.screen;
      renderer.render();
    }
  }

  // Leaving the tab stops the boiler leaking unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN_PLAY) game.frozen = true;
    else if (!document.hidden && game.screen === SCREEN_PLAY && !game.howtoOpen) game.frozen = false;
  });

  announce('TERMINUS. Press Start to play.');
  renderer.render();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
