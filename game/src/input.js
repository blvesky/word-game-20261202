// Keyboard and mouse, one place: physical keys and the on-screen keys call
// the same handlers, so a click and a keypress can never disagree.
import { MAX_WORD_LEN } from './config.js';
import { SCREEN_END, SCREEN_PLAY } from './state.js';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function createInput(game, handlers) {
  const board = document.getElementById('keyboard');
  board.innerHTML = '';
  for (const row of ROWS) {
    const rowEl = document.createElement('div');
    rowEl.className = 'kb-row';
    for (const letter of row) {
      const key = document.createElement('button');
      key.type = 'button';
      key.textContent = letter;
      key.addEventListener('click', () => type(letter));
      rowEl.appendChild(key);
    }
    if (row === 'ZXCVBNM') {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'wide';
      back.textContent = 'DEL';
      back.addEventListener('click', handlers.backspace);
      rowEl.appendChild(back);
    }
    board.appendChild(rowEl);
  }

  function type(letter) {
    if (game.screen !== SCREEN_PLAY || game.howtoOpen) return;
    if (game.input.length >= MAX_WORD_LEN) return;
    game.input += letter;
    handlers.afterInput();
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      handlers.toggleHowto();
      return;
    }
    if (game.screen === SCREEN_END && (event.key === 'r' || event.key === 'R')) {
      handlers.restart();
      return;
    }
    if (game.screen !== SCREEN_PLAY || game.howtoOpen) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      type(event.key.toUpperCase());
    } else if (event.key === 'Backspace') {
      game.input = game.input.slice(0, -1);
      handlers.afterInput();
    } else if (event.key === 'Enter') {
      handlers.submit();
    }
  });

  return { type };
}
