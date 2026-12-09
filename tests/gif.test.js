const test = require('node:test');
const assert = require('node:assert/strict');
const { fitSize, delayToCentiseconds, fpsToDelayMs, buildPalette, quantizeFrame, encodeGif } = require('../gif.js');

function solidFrame(width, height, [r, g, b]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return data;
}

function gradientFrame(width, height, offset) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      data[o] = (x * 8 + offset) % 256;
      data[o + 1] = (y * 8) % 256;
      data[o + 2] = ((x + y) * 4) % 256;
      data[o + 3] = 255;
    }
  }
  return data;
}

test('reduz o tamanho mantendo a proporção, sem ampliar', () => {
  assert.deepEqual(fitSize(1920, 1080, 480), { width: 480, height: 270 });
  assert.deepEqual(fitSize(320, 240, 480), { width: 320, height: 240 });
  assert.throws(() => fitSize(0, 240, 480));
});

test('converte atraso para centésimos com mínimo de 2', () => {
  assert.equal(delayToCentiseconds(100), 10);
  assert.equal(delayToCentiseconds(500), 50);
  assert.equal(delayToCentiseconds(5), 2);
});

test('converte FPS para atraso e valida a faixa', () => {
  assert.equal(fpsToDelayMs(10), 100);
  assert.equal(fpsToDelayMs(20), 50);
  assert.throws(() => fpsToDelayMs(0));
  assert.throws(() => fpsToDelayMs(60));
});

test('paleta tem 256 cores e frame sólido usa um índice só', () => {
  const frame = solidFrame(8, 8, [200, 40, 90]);
  const palette = buildPalette([frame], 8, 8);
  assert.equal(palette.length, 256);
  const indices = quantizeFrame(frame, 8, 8, palette);
  assert.equal(new Set(indices).size, 1);
  assert.deepEqual(palette[indices[0]], [200, 40, 90]);
});

test('gera um GIF89a válido, em loop, com os dois frames', () => {
  const frames = [
    { data: gradientFrame(32, 24, 0), delayMs: 100 },
    { data: gradientFrame(32, 24, 80), delayMs: 250 },
  ];
  const gif = encodeGif({ width: 32, height: 24, frames });
  assert.equal(Buffer.from(gif.slice(0, 6)).toString('ascii'), 'GIF89a');
  assert.equal(gif[gif.length - 1], 0x3b);
  const text = Buffer.from(gif).toString('latin1');
  assert.ok(text.includes('NETSCAPE2.0'));
  // Dois descritores de imagem (0x2C) — um por frame.
  assert.equal(gif.filter((b) => b === 0x2c).length >= 2, true);
  // Atraso do primeiro frame (10 centésimos) gravado no controle gráfico.
  const gce = gif.findIndex((b, i) => b === 0x21 && gif[i + 1] === 0xf9);
  assert.equal(gif[gce + 4] | (gif[gce + 5] << 8), 10);
});

test('rejeita GIF sem frames ou com frame de tamanho errado', () => {
  assert.throws(() => encodeGif({ width: 4, height: 4, frames: [] }));
  assert.throws(() => encodeGif({ width: 4, height: 4, frames: [solidFrame(2, 2, [0, 0, 0])] }));
});
