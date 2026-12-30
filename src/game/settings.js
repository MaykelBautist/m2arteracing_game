// src/game/settings.js — ventana de configuración (se guarda en localStorage)
const KEY = 'm2_rally_settings';
const DEFAULTS = { quality: 1, fps: 60, crowd: 1, difficulty: 'normal', steer: 1, color: 0xeab308 };

const FIELDS = [
  ['quality', 'Gráficos', [[0.75, 'Bajos'], [1, 'Medios'], [1.5, 'Altos']]],
  ['fps', 'Fluidez', [[30, 'Ahorro (30)'], [60, '60 FPS']]],
  ['crowd', 'Público', [[0, 'No'], [1, 'Sí']]],
  ['difficulty', 'Dificultad', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']]],
  ['steer', 'Volante', [[0.8, 'Suave'], [1, 'Normal'], [1.25, 'Rápido']]],
  ['color', 'Color del coche', [[0xeab308, 'Amarillo'], [0xdc2626, 'Rojo'], [0x2563eb, 'Azul'], [0xf4f4f5, 'Blanco']]],
];

const CSS = `
.cfg-open{position:fixed;top:60px;right:16px;z-index:26;width:44px;height:44px;border-radius:12px;border:1px solid #fff3;background:#18181bd9;color:#fff;font-size:20px;cursor:pointer}
.cfg{position:fixed;inset:0;z-index:30;display:none;place-items:center;padding:16px;background:#09090bb3;font-family:system-ui,sans-serif;color:#fafafa}
.cfg.is-visible{display:grid}
.cfg-card{width:min(100%,380px);max-height:90dvh;overflow:auto;padding:20px;border-radius:18px;background:#18181b;border:1px solid #eab30880}
.cfg fieldset{border:0;padding:0;margin:14px 0}
.cfg legend{font-size:13px;color:#a1a1aa;margin-bottom:6px}
.cfg-row{display:flex;gap:6px}
.cfg-row button{flex:1;padding:9px 4px;border-radius:9px;border:1px solid #fff3;background:none;color:inherit;cursor:pointer}
.cfg-row button[aria-pressed=true]{background:#eab308;color:#18181b;font-weight:800}
`;

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function createSettingsUI(settings, { onChange, onToggle }) {
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  document.body.insertAdjacentHTML('beforeend', `
    <button class="cfg-open" type="button" aria-label="Configuración">⚙</button>
    <div class="cfg" role="dialog" aria-label="Configuración"><div class="cfg-card">
      <h2>Configuración</h2>
      ${FIELDS.map(([key, label, opts]) => `<fieldset><legend>${label}</legend><div class="cfg-row">
        ${opts.map(([v, t]) => `<button type="button" data-key="${key}" data-value="${v}">${t}</button>`).join('')}
      </div></fieldset>`).join('')}
      <p><small>La dificultad se aplica al iniciar el siguiente tramo.</small></p>
      <div class="cfg-row"><button type="button" data-close>Volver al juego</button></div>
    </div></div>`);

  const panel = document.querySelector('.cfg');
  const paint = () => panel.querySelectorAll('[data-key]').forEach((b) =>
    b.setAttribute('aria-pressed', String(settings[b.dataset.key]) === b.dataset.value));
  const toggle = (open) => { panel.classList.toggle('is-visible', open); onToggle(open); };

  document.querySelector('.cfg-open').addEventListener('click', (e) => { e.currentTarget.blur(); toggle(true); });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('close' in b.dataset) return toggle(false);
    const { key, value } = b.dataset;
    settings[key] = key === 'difficulty' ? value : Number(value);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
    paint();
    onChange(settings);
  });
  paint();
}