// Frame Slicer — codificador de GIF animado (GIF89a) em JavaScript puro.
// Funciona no navegador (window.FrameSlicerGif) e no Node (module.exports),
// para poder ser testado sem navegador. Sem bibliotecas externas:
// a paleta é gerada por corte mediano (median cut) a partir dos próprios
// frames e a compressão usa o LZW do formato GIF.

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FrameSlicerGif = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_COLORS = 256;
  const MAX_GIF_FRAMES = 300;

  // Reduz (sem ampliar) mantendo a proporção, para o GIF não ficar gigante.
  function fitSize(width, height, maxWidth) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new Error('Dimensões inválidas para o GIF.');
    }
    if (!Number.isFinite(maxWidth) || maxWidth <= 0) {
      throw new Error('A largura máxima do GIF precisa ser maior que zero.');
    }
    const scale = Math.min(1, maxWidth / width);
    return {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
    };
  }

  // O GIF guarda o atraso em centésimos de segundo. Atrasos abaixo de 2
  // costumam ser ignorados pelos navegadores, então o mínimo é 2.
  function delayToCentiseconds(delayMs) {
    const cs = Math.round(Number(delayMs) / 10);
    if (!Number.isFinite(cs)) throw new Error('Atraso do GIF inválido.');
    return Math.min(65535, Math.max(2, cs));
  }

  function fpsToDelayMs(fps) {
    const value = Number(fps);
    if (!Number.isFinite(value) || value <= 0 || value > 50) {
      throw new Error('O FPS do GIF precisa estar entre 1 e 50.');
    }
    return 1000 / value;
  }

  // --- Paleta por corte mediano -------------------------------------------

  function samplePixels(frames, width, height) {
    const total = width * height * frames.length;
    // Amostra no máximo ~60 mil pixels para a paleta ficar rápida.
    const step = Math.max(1, Math.floor(total / 60000));
    const pixels = [];
    for (const frame of frames) {
      const data = frame.data || frame;
      for (let i = 0; i < width * height; i += step) {
        const o = i * 4;
        pixels.push([data[o], data[o + 1], data[o + 2]]);
      }
    }
    return pixels;
  }

  function channelRange(box, channel) {
    let min = 255;
    let max = 0;
    for (const p of box) {
      if (p[channel] < min) min = p[channel];
      if (p[channel] > max) max = p[channel];
    }
    return max - min;
  }

  function buildPalette(frames, width, height, maxColors) {
    const limit = Math.min(MAX_COLORS, maxColors || MAX_COLORS);
    const pixels = samplePixels(frames, width, height);
    if (pixels.length === 0) throw new Error('Nenhum frame para gerar o GIF.');

    let boxes = [pixels];
    while (boxes.length < limit) {
      // Escolhe a caixa com maior variação de cor para dividir.
      let best = -1;
      let bestRange = 0;
      let bestChannel = 0;
      boxes.forEach((box, idx) => {
        if (box.length < 2) return;
        for (let c = 0; c < 3; c++) {
          const range = channelRange(box, c);
          if (range > bestRange) { bestRange = range; best = idx; bestChannel = c; }
        }
      });
      if (best === -1) break; // nada mais para dividir
      const box = boxes.splice(best, 1)[0];
      box.sort((a, b) => a[bestChannel] - b[bestChannel]);
      const mid = Math.floor(box.length / 2);
      boxes.push(box.slice(0, mid), box.slice(mid));
    }

    const palette = boxes.map((box) => {
      const sum = [0, 0, 0];
      for (const p of box) { sum[0] += p[0]; sum[1] += p[1]; sum[2] += p[2]; }
      return sum.map((v) => Math.round(v / box.length));
    });
    // A tabela global do GIF precisa ter 256 cores; completa com preto.
    while (palette.length < MAX_COLORS) palette.push([0, 0, 0]);
    return palette;
  }

  function quantizeFrame(rgba, width, height, palette) {
    const indices = new Uint8Array(width * height);
    const cache = new Map(); // cor reduzida (5 bits/canal) -> índice
    for (let i = 0; i < width * height; i++) {
      const o = i * 4;
      const r = rgba[o];
      const g = rgba[o + 1];
      const b = rgba[o + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let index = cache.get(key);
      if (index === undefined) {
        let bestDist = Infinity;
        index = 0;
        for (let p = 0; p < palette.length; p++) {
          const dr = r - palette[p][0];
          const dg = g - palette[p][1];
          const db = b - palette[p][2];
          const dist = dr * dr + dg * dg + db * db;
          if (dist < bestDist) { bestDist = dist; index = p; }
        }
        cache.set(key, index);
      }
      indices[i] = index;
    }
    return indices;
  }

  // --- LZW do GIF ----------------------------------------------------------

  function lzwEncode(indices) {
    const minCodeSize = 8;
    const clearCode = 1 << minCodeSize; // 256
    const eoiCode = clearCode + 1; // 257
    const out = [];
    let buffer = 0;
    let bits = 0;

    function emit(code, size) {
      buffer |= code << bits;
      bits += size;
      while (bits >= 8) {
        out.push(buffer & 0xff);
        buffer >>= 8;
        bits -= 8;
      }
    }

    let dict;
    let nextCode;
    let codeSize;
    function resetDict() {
      dict = new Map();
      for (let i = 0; i < clearCode; i++) dict.set(String(i), i);
      nextCode = eoiCode + 1;
      codeSize = minCodeSize + 1;
    }

    resetDict();
    emit(clearCode, codeSize);
    let prefix = String(indices[0]);
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const joined = prefix + ',' + k;
      if (dict.has(joined)) {
        prefix = joined;
        continue;
      }
      emit(dict.get(prefix), codeSize);
      if (nextCode < 4096) {
        dict.set(joined, nextCode);
        nextCode++;
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode, codeSize);
        resetDict();
      }
      prefix = String(k);
    }
    emit(dict.get(prefix), codeSize);
    emit(eoiCode, codeSize);
    if (bits > 0) out.push(buffer & 0xff);
    return out;
  }

  function pushSubBlocks(bytes, data) {
    for (let i = 0; i < data.length; i += 255) {
      const chunk = data.slice(i, i + 255);
      bytes.push(chunk.length, ...chunk);
    }
    bytes.push(0);
  }

  // frames: [{ data: Uint8ClampedArray RGBA, delayMs }] ou só os arrays RGBA
  // (nesse caso delayMs vale para todos). Retorna Uint8Array com o GIF.
  function encodeGif({ width, height, frames, delayMs }) {
    if (!Array.isArray(frames) || frames.length === 0) {
      throw new Error('Nenhum frame para gerar o GIF.');
    }
    if (frames.length > MAX_GIF_FRAMES) {
      throw new Error(`O GIF aceita no máximo ${MAX_GIF_FRAMES} frames; aumente o espaço entre eles.`);
    }
    const expected = width * height * 4;
    for (const frame of frames) {
      const data = frame.data || frame;
      if (!data || data.length !== expected) {
        throw new Error('Um dos frames tem tamanho diferente do GIF.');
      }
    }

    const palette = buildPalette(frames, width, height);
    const bytes = [];
    const pushText = (text) => { for (const ch of text) bytes.push(ch.charCodeAt(0)); };
    const push16 = (v) => { bytes.push(v & 0xff, (v >> 8) & 0xff); };

    pushText('GIF89a');
    push16(width);
    push16(height);
    bytes.push(0xf7, 0, 0); // tabela global de 256 cores
    for (const [r, g, b] of palette) bytes.push(r, g, b);

    // Extensão de loop infinito (NETSCAPE2.0)
    bytes.push(0x21, 0xff, 11);
    pushText('NETSCAPE2.0');
    bytes.push(3, 1, 0, 0, 0);

    for (const frame of frames) {
      const data = frame.data || frame;
      const delay = delayToCentiseconds(frame.delayMs != null ? frame.delayMs : delayMs);
      bytes.push(0x21, 0xf9, 4, 0); // controle gráfico
      push16(delay);
      bytes.push(0, 0);
      bytes.push(0x2c); // descritor da imagem
      push16(0); push16(0); push16(width); push16(height);
      bytes.push(0);
      bytes.push(8); // tamanho mínimo do código LZW
      pushSubBlocks(bytes, lzwEncode(quantizeFrame(data, width, height, palette)));
    }

    bytes.push(0x3b); // fim
    return Uint8Array.from(bytes);
  }

  return {
    MAX_GIF_FRAMES,
    fitSize,
    delayToCentiseconds,
    fpsToDelayMs,
    buildPalette,
    quantizeFrame,
    encodeGif,
  };
});
