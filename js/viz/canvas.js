// Canvas plots keep a dark background in both themes.
export const colors = {
  grid: '#2c2d3a', axis: '#4a4b5a', rule: '#363745',
  muted: '#adadba', dim: '#797a85', fg: '#f0f0f5',
  accent: '#d4af7a', accentHi: '#ebc999', blue: '#8aa9e0',
  err: '#e08a7a', errHi: 'rgba(224,138,122,0.9)'
};

export const mono = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
export const monoSm = '10px ui-monospace, SFMono-Regular, Menlo, monospace';

// Each ES module runs once, after all instances of its figure have been parsed.
export function mount(selector, readout, init) {
  for (const fig of document.querySelectorAll(selector)) {
    const canvas = fig.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const out = {};
    for (const el of fig.querySelectorAll('[' + readout + ']')) {
      out[el.getAttribute(readout)] = el;
    }
    init(fig, canvas, ctx, out);
  }
}

export function fitCanvas(ctx, height) {
  const canvas = ctx.canvas;
  const width = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.height = height + 'px';
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return width;
}

export function onResize(resize) {
  let pending = false;
  window.addEventListener('resize', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      resize();
    });
  });
}
