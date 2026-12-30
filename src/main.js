import './style.css';
import './menu.css';
import { initGame } from './game/scene.js';

const STORAGE_KEY = 'm2_rally_best_time';
const TARGET_TIME = 23.40;
const COUPON = 'RALLY10';
const STORE_URL = 'https://m2arteracing.com/#catalogo';

// Guarde sus imágenes en la carpeta public/ con estos nombres
const LOGO = '/logo.png';
const PHOTO = '/foto.jpg';

let bestTime = Number(localStorage.getItem(STORAGE_KEY)) || null;
let state = 'menu'; // menu | playing | paused | finished

const add = (className, html = '') => {
  const el = document.createElement('div');
  el.className = className;
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
};
const button = (action, text, main = false) =>
  `<button class="${main ? 'game-btn' : 'game-link'}" data-action="${action}" type="button">${text}</button>`;

add('hud-top', `
  <div class="hud-pill" id="hud-time">⏱ 0.00 s</div>
  <div class="hud-pill" id="hud-best"></div>
  <div class="hud-pill" id="hud-dist">1400 m</div>
`);
const paceNote = add('pace-note');
const speedo = add('speedo', '<strong>0</strong><span>km/h</span>');
const countdown = add('countdown');
add('hud-controls', `
  <div class="hud-group">
    <button class="hud-btn" data-control="left" type="button" aria-label="Izquierda">◀\uFE0E</button>
    <button class="hud-btn" data-control="right" type="button" aria-label="Derecha">▶\uFE0E</button>
  </div>
  <div class="hud-group">
    <button class="hud-btn" data-control="brake" type="button">FRENO</button>
    <button class="hud-btn" data-control="gas" type="button">GAS</button>
  </div>
`);
add('', '<button class="pause-btn" data-action="pause" type="button" aria-label="Pausa">❚❚</button>');

const menu = add('game-overlay', `
  <div class="game-card">
    <img class="brand-logo" src="${LOGO}" alt="Logo de M2 Arte Racing">
    <h1 class="game-title">M2 Arte Racing</h1>
    <img class="brand-photo" src="${PHOTO}" alt="Foto de M2 Arte Racing">
    <p class="game-desc">Rally de 1400 m. Baje de <strong>${TARGET_TIME} s</strong> y gane <strong>10% de descuento</strong>.</p>
    <p class="game-best" id="menu-best"></p>
    <div class="game-actions">
      ${button('start', 'Iniciar juego', true)}
      ${button('settings', 'Configuración')}
      <a class="game-link" href="${STORE_URL}" target="_blank" rel="noopener noreferrer">Ver catálogo</a>
    </div>
  </div>
`);
const pause = add('game-overlay', `
  <div class="game-card">
    <h2 class="game-title">Juego en pausa</h2>
    <div class="game-actions">
      ${button('resume', 'Continuar', true)}
      ${button('start', 'Repetir tramo')}
      ${button('settings', 'Configuración')}
      ${button('menu', 'Menú principal')}
    </div>
  </div>
`);
const finish = add('game-overlay', `
  <div class="game-card">
    <h2 class="game-title" id="finish-time"></h2>
    <p class="game-desc" id="finish-stats"></p>
    <div class="game-reward" id="finish-reward"></div>
    <div class="game-actions">
      ${button('start', 'Repetir tramo', true)}
      ${button('menu', 'Menú principal')}
      <a class="game-link" href="${STORE_URL}" target="_blank" rel="noopener noreferrer">Ir a la tienda</a>
    </div>
  </div>
`);

// Si falta una imagen, se oculta en vez de salir rota
menu.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => img.remove()));

const $ = (id) => document.getElementById(id);

function show(next) {
  state = next;
  menu.classList.toggle('is-visible', next === 'menu');
  pause.classList.toggle('is-visible', next === 'paused');
  finish.classList.toggle('is-visible', next === 'finished');
  document.body.classList.toggle('in-menu', next === 'menu');
  document.body.classList.toggle('playing', next === 'playing');
  const best = bestTime ? `${bestTime.toFixed(2)} s` : '--';
  $('hud-best').textContent = `🏆 ${best}`;
  $('menu-best').textContent = `Su mejor tiempo: ${best}`;
}

const game = initGame(document.getElementById('game-container'), {
  onCountdown(text) {
    countdown.textContent = text;
    countdown.classList.toggle('is-visible', Boolean(text));
  },
  onPaceNote(note) {
    paceNote.textContent = note.text;
    paceNote.dataset.severity = note.severity;
  },
  onHudUpdate({ speedKmh, time, distanceLeft }) {
    speedo.firstElementChild.textContent = speedKmh;
    // Diferencia contra su mejor tiempo
    const progress = 1 - distanceLeft / 1400;
    const diff = bestTime && progress > 0.05 ? time - bestTime * progress : null;
    const delta = diff === null ? '' : ` (${diff > 0 ? '+' : ''}${diff.toFixed(1)} s)`;
    $('hud-time').textContent = `⏱ ${time.toFixed(2)} s${delta}`;
    $('hud-dist').textContent = `${distanceLeft} m`;
  },
  onFinish(time) {
    const record = !bestTime || time < bestTime;
    if (record) {
      bestTime = time;
      localStorage.setItem(STORAGE_KEY, String(time));
    }
    $('finish-time').textContent = `${time.toFixed(2)} s`;
    $('finish-stats').textContent = record ? '¡Nuevo récord!' : `Su mejor tiempo: ${bestTime.toFixed(2)} s`;
    $('finish-reward').innerHTML = time <= TARGET_TIME
      ? `<p>Ganó <strong>10% de descuento</strong></p><button class="game-coupon" data-action="copy" type="button">Copiar cupón ${COUPON}</button>`
      : `<p>Le faltaron <strong>${(time - TARGET_TIME).toFixed(2)} s</strong> para el cupón.</p>`;
    show('finished');
  },
});

const actions = {
  start() { show('playing'); game.startRace(); },
  pause() { if (state === 'playing') { show('paused'); game.setPaused(true); } },
  resume() { show('playing'); game.setPaused(false); },
  menu() { game.goToMenu(); show('menu'); },
  settings() { document.querySelector('.cfg-open').click(); },
  async copy(btn) {
    try {
      await navigator.clipboard.writeText(COUPON);
      btn.textContent = `Copiado: ${COUPON}`;
    } catch {
      btn.textContent = `Use el cupón ${COUPON}`;
    }
  },
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  btn.blur();
  actions[btn.dataset.action](btn);
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' && e.key.toLowerCase() !== 'p') return;
  if (document.querySelector('.cfg.is-visible')) return;
  if (state === 'playing') actions.pause();
  else if (state === 'paused') actions.resume();
});

// Controles táctiles: sin menú de copiar ni selección de texto
for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
  document.addEventListener(type, (e) => e.preventDefault());
}
document.querySelectorAll('[data-control]').forEach((btn) => {
  const set = (on) => {
    btn.classList.toggle('is-down', on);
    game.setControl(btn.dataset.control, on);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId); // no se suelta si el dedo se mueve un poco
    set(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    btn.addEventListener(type, () => set(false));
  }
  btn.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
});

show('menu');