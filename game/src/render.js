// Paints the state, nothing else: every number and tile on screen comes from
// the game object, so a screenshot can never show a number the rules did not
// produce. The renderer never decides — it only lays out.
import { MAX_CARRIAGES, MAX_WORD_LEN } from './config.js';
import { SCREEN_END, SCREEN_HOWTO, SCREEN_PLAY } from './state.js';

const $ = (id) => document.getElementById(id);

export function createRenderer(game) {
  let lastEventText = '';
  let lastCarriageCount = 0;

  function paintPressure() {
    const bar = $('hud-pressure-bar');
    bar.style.width = `${Math.max(0, Math.min(100, game.pressure))}%`;
    bar.classList.toggle('low', game.pressure <= 30);
    $('hud-pressure-num').textContent = `${Math.round(game.pressure)}%`;
  }

  function paintTrain() {
    const train = $('train');
    train.innerHTML = '';
    for (const carriage of game.carriages) {
      const el = document.createElement('div');
      el.className = 'carriage';
      const badge = document.createElement('span');
      badge.className = 'cargo-badge' + (carriage.cargoHit ? ' hit' : '');
      badge.textContent = carriage.cargo;
      badge.title = carriage.cargoHit ? `cargo ${carriage.cargo} hit` : `cargo letter ${carriage.cargo}`;
      const tiles = document.createElement('div');
      tiles.className = 'tiles';
      for (const letter of carriage.word) {
        const tile = document.createElement('span');
        tile.textContent = letter;
        tiles.appendChild(tile);
      }
      const meta = document.createElement('div');
      meta.className = 'meta';
      const wordLabel = document.createElement('span');
      wordLabel.textContent = carriage.word;
      const points = document.createElement('span');
      points.textContent = `+${carriage.points}`;
      meta.append(wordLabel, points);
      el.append(badge, tiles, meta);
      train.appendChild(el);
    }
    if (game.carriages.length > lastCarriageCount && train.lastChild) {
      train.lastChild.classList.add('pop');
    }
    lastCarriageCount = game.carriages.length;
  }

  function paintInput() {
    $('engine-letter').textContent = game.requiredLetter;
    $('prompt-letter').textContent = game.requiredLetter;
    $('prompt-cargo').textContent = game.cargoLetter;
    const row = $('word-tiles');
    row.innerHTML = '';
    for (let i = 0; i < MAX_WORD_LEN; i++) {
      const slot = document.createElement('span');
      if (i < game.input.length) {
        slot.className = 'tile';
        slot.textContent = game.input[i];
      } else {
        slot.className = 'slot';
      }
      row.appendChild(slot);
    }
    const message = $('message');
    message.textContent = game.message;
    message.className = game.messageKind === 'good' ? 'good' : game.messageKind === 'bad' ? 'bad' : '';
  }

  function paintBanner() {
    const banner = $('event-banner');
    if (!game.lastEvent || game.lastEvent.text === lastEventText) return;
    lastEventText = game.lastEvent.text;
    banner.textContent = game.lastEvent.text;
    banner.className = '';
    void banner.offsetWidth; // restart the animation
    banner.classList.add('show');
    if (game.lastEvent.kind === 'reject') banner.classList.add('kind-bad');
    if (game.frozen) banner.classList.add('frozen');
  }

  function paintOverlay() {
    const overlay = $('overlay');
    const howto = $('howto-panel');
    const end = $('end-panel');
    if (game.screen === SCREEN_HOWTO || game.howtoOpen) {
      overlay.hidden = false;
      howto.hidden = false;
      end.hidden = true;
    } else if (game.screen === SCREEN_END) {
      overlay.hidden = false;
      howto.hidden = true;
      end.hidden = false;
      $('end-title').textContent = game.endReason === 'arrived' ? 'ARRIVED AT TERMINUS' : 'STALLED — BOILER DRY';
      $('end-sub').textContent = game.endReason === 'arrived'
        ? 'all twelve carriages coupled'
        : `${game.carriages.length} of 12 carriages coupled`;
      $('end-score').textContent = game.score;
      $('new-best').hidden = !(game.score > 0 && game.score >= game.best && game.isNewBest);
      const stats = $('end-stats');
      stats.innerHTML = '';
      const rows = [
        ['WORDS', String(game.wordsPlayed)],
        ['LONGEST', game.longestWord || '—'],
        ['CARGO HITS', String(game.cargoHits)],
        ['BEST COMBO', `×${game.maxCombo}`],
      ];
      for (const [label, value] of rows) {
        const box = document.createElement('div');
        box.className = 'stat';
        const l = document.createElement('span');
        l.className = 'label';
        l.textContent = label;
        const v = document.createElement('span');
        v.className = 'value';
        v.textContent = value;
        box.append(l, v);
        stats.appendChild(box);
      }
    } else {
      overlay.hidden = true;
    }
  }

  /** Full repaint after any move, button or screen change. */
  function render() {
    $('hud-score').textContent = game.score;
    $('hud-best').textContent = game.best;
    $('hud-carriages').textContent = `${game.carriages.length} / ${MAX_CARRIAGES}`;
    const combo = $('hud-combo');
    combo.textContent = `×${game.combo}`;
    combo.classList.toggle('hot', game.combo >= 2);
    $('hud-words').textContent = game.wordsPlayed;
    paintPressure();
    paintTrain();
    paintInput();
    paintBanner();
    paintOverlay();
  }

  return { render, paintPressure };
}
