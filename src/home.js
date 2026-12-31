// src/home.js — pantalla de inicio con Tailwind
// Imágenes en public/img/: hero.jpg y tramo1.jpg
const mono = 'font-mono text-label-sm uppercase tracking-widest';
const img = (src, alt, cls) =>
  `<div class="${cls} overflow-hidden bg-light-surface-container"><img src="${src}" alt="${alt}" class="h-full w-full object-cover" onerror="this.remove()"></div>`;

const track = (num, name, text, active) => `
  <div class="flex items-center gap-4 rounded-lg border bg-white p-4 ${active ? 'border-2 border-light-primary' : 'border-light-outline-variant opacity-60'}">
    ${active ? img('/img/tramo1.png', name, 'size-24 shrink-0 rounded-md') : '<div class="grid size-24 shrink-0 place-items-center rounded-md bg-light-surface-container text-2xl">🔒</div>'}
    <div>
      <p class="${mono} ${active ? 'text-light-primary' : ''}">${num}</p>
      <p class="text-title-md">${name}</p>
      <p class="text-body-sm text-light-on-surface-variant">${text}</p>
    </div>
  </div>`;

const data = (label, value, extra = '') => `
  <div><p class="${mono} text-light-on-surface-variant">${label}</p><p class="text-title-md ${extra}">${value}</p></div>`;

export function createHome(storeUrl) {
  const el = document.createElement('div');
  el.className = 'home fixed inset-0 z-[25] overflow-y-auto bg-light-surface text-light-on-surface font-body';
  el.innerHTML = `
    <header class="flex items-center justify-between gap-3 border-b border-light-outline-variant px-4 py-4 md:px-8">
      <div class="flex items-center gap-3">
        
        <div>
          <p class="font-display text-headline-lg-mobile">M2 Arte Racing</p>
          <p class="${mono} text-light-primary">Rally Game</p>
        </div>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" data-action="settings" class="cursor-pointer rounded-full border border-light-outline-variant px-4 py-2 text-label-lg">⚙ Ajustes</button>
        <a href="${storeUrl}" target="_blank" rel="noopener noreferrer" class="rounded-full border border-light-outline-variant px-4 py-2 text-label-lg">Volver a tienda</a>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-8 px-4 py-8 md:px-8">
      <section class="grid items-center gap-8 lg:grid-cols-[2fr_3fr]">
        <div class="space-y-5">
          <span class="${mono} inline-block rounded-full bg-light-secondary-container px-4 py-2 text-light-on-secondary-container">⚑ Temporada 01 · Contrarreloj</span>
          <h1 class="font-display text-display-md-mobile md:text-display-lg">M2 Rally Challenge</h1>
          <p class="text-body-lg text-light-on-surface-variant">Domine el Paso del Monte. Trazada limpia, buen uso del freno y contra el cronómetro.</p>
          <div class="border-y border-light-outline-variant py-4">
            <p class="${mono} mb-2 text-light-on-surface-variant">Su auto</p>
            <span class="inline-block rounded-full bg-light-on-surface px-4 py-2 text-label-lg text-white">M2 Gr.B Rosso</span>
          </div>
          <button type="button" data-action="start" class="cursor-pointer rounded-full bg-light-primary px-10 py-4 text-title-md text-white hover:bg-light-primary-container">▶\uFE0E Iniciar etapa</button>
        </div>

        <figure class="rounded-xl border border-light-outline-variant bg-white p-4">
          ${img('/img/hero.png', 'Auto de rally en carretera de montaña', 'aspect-video rounded-lg')}
          <figcaption class="mt-4 flex flex-wrap justify-between gap-4 border-t border-light-outline-variant pt-4">
            ${data('Tramo activo', 'Paso del Monte')}
            ${data('Vehículo', 'M2 Gr.B Rosso')}
            <div class="text-right"><p class="${mono} text-light-on-surface-variant">Su récord</p><p id="menu-best" class="font-mono text-title-lg text-light-primary">--</p></div>
          </figcaption>
        </figure>
      </section>

      <section>
        <p class="${mono} mb-3 text-light-primary">Selecciona el tramo</p>
        <div class="grid gap-4 md:grid-cols-3">
          ${track('01 · Asfalto · 1,4 km', 'Paso del Monte', 'Curvas rápidas y horquillas', true)}
          ${track('02 · Tierra', 'Ruta de los Andes', 'Próximamente')}
          ${track('03 · Nieve', 'Bosque Nórdico', 'Próximamente')}
        </div>
      </section>
    </main>`;
  document.body.appendChild(el);
  return el;
}