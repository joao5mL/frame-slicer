// Frame Slicer — cálculo dos instantes de extração.
// Funciona no navegador (window.FrameSlicerInterval) e no Node (module.exports),
// para poder ser testado sem navegador.

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FrameSlicerInterval = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const UNIT_TO_SECONDS = { minutos: 60, segundos: 1, milissegundos: 0.001 };

  function intervalToSeconds(value, unit) {
    const factor = UNIT_TO_SECONDS[unit];
    if (factor === undefined) throw new Error('Unidade inválida: ' + unit);
    const seconds = Number(value) * factor;
    if (!Number.isFinite(seconds) || seconds <= 0) {
      throw new Error('O intervalo precisa ser maior que zero.');
    }
    return seconds;
  }

  // Gera os instantes (em segundos) de start até end, espaçados por step.
  // O último instante nunca passa de end; end é limitado pela duração.
  function buildTimestamps({ duration, start = 0, end = null, step }) {
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error('Duração do vídeo inválida.');
    }
    if (!Number.isFinite(step) || step <= 0) {
      throw new Error('O intervalo precisa ser maior que zero.');
    }
    const from = Math.max(0, Number(start) || 0);
    const to = end === null || end === undefined || end === ''
      ? duration
      : Math.min(duration, Number(end));
    if (to < from) throw new Error('O fim precisa ser maior ou igual ao início.');

    const stamps = [];
    // Evita acúmulo de erro de ponto flutuante somando a partir de um índice.
    for (let i = 0; ; i++) {
      const t = from + i * step;
      if (t > to + 1e-9) break;
      stamps.push(Math.min(t, duration));
      if (stamps.length > 100000) break; // trava de segurança
    }
    return stamps;
  }

  function formatTimestamp(seconds) {
    const totalMs = Math.round(seconds * 1000);
    const ms = totalMs % 1000;
    const totalSec = Math.floor(totalMs / 1000);
    const s = totalSec % 60;
    const m = Math.floor(totalSec / 60) % 60;
    const h = Math.floor(totalSec / 3600);
    const pad = (n, w) => String(n).padStart(w, '0');
    return `${pad(h, 2)}h${pad(m, 2)}m${pad(s, 2)}s${pad(ms, 3)}`;
  }

  return { UNIT_TO_SECONDS, intervalToSeconds, buildTimestamps, formatTimestamp };
});
