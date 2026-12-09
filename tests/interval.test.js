const test = require('node:test');
const assert = require('node:assert/strict');
const { intervalToSeconds, buildTimestamps, formatTimestamp } = require('../interval.js');

test('converte unidades para segundos', () => {
  assert.equal(intervalToSeconds(2, 'minutos'), 120);
  assert.equal(intervalToSeconds(5, 'segundos'), 5);
  assert.equal(intervalToSeconds(250, 'milissegundos'), 0.25);
});

test('rejeita intervalo zero ou negativo', () => {
  assert.throws(() => intervalToSeconds(0, 'segundos'));
  assert.throws(() => intervalToSeconds(-3, 'segundos'));
});

test('gera instantes espaçados até o fim do vídeo', () => {
  const stamps = buildTimestamps({ duration: 10, step: 3 });
  assert.deepEqual(stamps, [0, 3, 6, 9]);
});

test('respeita início e fim personalizados', () => {
  const stamps = buildTimestamps({ duration: 100, start: 10, end: 20, step: 2.5 });
  assert.deepEqual(stamps, [10, 12.5, 15, 17.5, 20]);
});

test('fim maior que a duração é limitado à duração', () => {
  const stamps = buildTimestamps({ duration: 5, end: 999, step: 2 });
  assert.deepEqual(stamps, [0, 2, 4]);
});

test('intervalo em milissegundos gera muitos frames sem erro de soma', () => {
  const stamps = buildTimestamps({ duration: 1, step: intervalToSeconds(100, 'milissegundos') });
  assert.equal(stamps.length, 11);
  assert.equal(stamps[10], 1);
});

test('formata o instante para nome de arquivo', () => {
  assert.equal(formatTimestamp(0), '00h00m00s000');
  assert.equal(formatTimestamp(3723.456), '01h02m03s456');
});
