'use strict';

const { intervalToSeconds, buildTimestamps, formatTimestamp } = window.FrameSlicerInterval;
const { fitSize, fpsToDelayMs, encodeGif, MAX_GIF_FRAMES } = window.FrameSlicerGif;

const els = {
  drop: document.getElementById('drop'),
  file: document.getElementById('file'),
  fileSwap: document.getElementById('file-swap'),
  pick: document.getElementById('pick'),
  swap: document.getElementById('swap'),
  stage: document.getElementById('stage'),
  player: document.getElementById('player'),
  videoInfo: document.getElementById('video-info'),
  progressBar: document.getElementById('progress-bar'),
  settings: document.getElementById('settings'),
  preset: document.getElementById('interval-preset'),
  customBox: document.getElementById('custom-interval'),
  intervalValue: document.getElementById('interval-value'),
  intervalUnit: document.getElementById('interval-unit'),
  format: document.getElementById('format'),
  quality: document.getElementById('quality'),
  estimate: document.getElementById('estimate'),
  extract: document.getElementById('extract'),
  cancel: document.getElementById('cancel'),
  status: document.getElementById('status'),
  results: document.getElementById('results'),
  gallery: document.getElementById('gallery'),
  downloadZip: document.getElementById('download-zip'),
  exportGif: document.getElementById('export-gif'),
  gifPreview: document.getElementById('gif-preview'),
  gifImg: document.getElementById('gif-img'),
  gifDownload: document.getElementById('gif-download'),
};

const MAX_FRAMES = 2000;
let videoURL = null;
let frames = []; // { time, blob, url, name }
let cancelled = false;
let gifURL = null;

function currentStepSeconds() {
  if (els.preset.value === 'custom') {
    return intervalToSeconds(els.intervalValue.value, els.intervalUnit.value);
  }
  return Number(els.preset.value);
}

function currentTimestamps() {
  return buildTimestamps({
    duration: els.player.duration,
    start: 0,
    end: null,
    step: currentStepSeconds(),
  });
}

function updateEstimate() {
  els.customBox.hidden = els.preset.value !== 'custom';
  if (!els.player.duration) { els.estimate.textContent = ''; return; }
  try {
    const stamps = currentTimestamps();
    els.estimate.textContent = stamps.length > MAX_FRAMES
      ? `Isso geraria ${stamps.length} frames, acima do limite de ${MAX_FRAMES}. Escolha um intervalo maior.`
      : `Serão extraídos ${stamps.length} frame(s) deste vídeo.`;
    els.extract.disabled = stamps.length === 0 || stamps.length > MAX_FRAMES;
  } catch (err) {
    els.estimate.textContent = err.message;
    els.extract.disabled = true;
  }
}

const VIDEO_EXT = /\.(mp4|webm|mov|mkv|avi|m4v|3gp|mpeg|mpg)$/i;

function loadVideo(file) {
  if (!file) return;
  const looksVideo = (file.type && file.type.startsWith('video/')) || VIDEO_EXT.test(file.name || '');
  if (!looksVideo) {
    els.drop.hidden = false;
    els.status.textContent = 'Esse arquivo não parece ser um vídeo. Tente um MP4, WebM ou MOV.';
    return;
  }
  if (videoURL) URL.revokeObjectURL(videoURL);
  videoURL = URL.createObjectURL(file);
  els.player.src = videoURL;
  els.drop.hidden = true;
  els.stage.hidden = false;
  els.settings.hidden = false;
  clearFrames();
  els.videoInfo.textContent = `Carregando ${file.name}...`;
  els.player.onloadedmetadata = () => {
    els.videoInfo.textContent = `${file.name} • ${els.player.duration.toFixed(2)}s`;
    els.status.textContent = 'Vídeo carregado! Ajuste as opções e toque em Continuar.';
    updateEstimate();
  };
  els.player.onerror = () => {
    els.videoInfo.textContent = '';
    els.status.textContent = 'Seu navegador não conseguiu abrir esse vídeo (formato não suportado). Tente um MP4.';
  };
}

function seekTo(time) {
  return new Promise((resolve, reject) => {
    const onSeeked = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error('Falha ao buscar o instante ' + time)); };
    const cleanup = () => {
      els.player.removeEventListener('seeked', onSeeked);
      els.player.removeEventListener('error', onError);
    };
    els.player.addEventListener('seeked', onSeeked);
    els.player.addEventListener('error', onError);
    els.player.currentTime = time;
  });
}

function captureFrame(format, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = els.player.videoWidth;
  canvas.height = els.player.videoHeight;
  canvas.getContext('2d').drawImage(els.player, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, format, quality));
}

function clearFrames() {
  frames.forEach((f) => URL.revokeObjectURL(f.url));
  frames = [];
  els.gallery.innerHTML = '';
  els.results.hidden = true;
  els.gifPreview.hidden = true;
  if (gifURL) { URL.revokeObjectURL(gifURL); gifURL = null; }
  els.progressBar.style.width = '0';
  els.status.textContent = '';
}

async function extract() {
  clearFrames();
  cancelled = false;
  els.extract.disabled = true;
  els.cancel.hidden = false;

  let stamps;
  try {
    stamps = currentTimestamps();
  } catch (err) {
    els.status.textContent = err.message;
    els.extract.disabled = false;
    els.cancel.hidden = true;
    return;
  }

  const format = els.format.value;
  const quality = Number(els.quality.value) || 0.85;
  const ext = format === 'image/png' ? 'png' : 'jpg';
  els.player.pause();
  els.results.hidden = false;

  for (let i = 0; i < stamps.length; i++) {
    if (cancelled) break;
    const time = stamps[i];
    await seekTo(Math.min(time, els.player.duration - 0.001));
    const blob = await captureFrame(format, quality);
    if (!blob) continue;
    const name = `frame-${String(i + 1).padStart(4, '0')}-${formatTimestamp(time)}.${ext}`;
    const url = URL.createObjectURL(blob);
    frames.push({ time, blob, url, name });

    const figure = document.createElement('figure');
    figure.className = 'frame';
    figure.innerHTML =
      `<img src="${url}" alt="Frame em ${time.toFixed(3)}s">` +
      `<figcaption><span>${time.toFixed(2)}s</span>` +
      `<a href="${url}" download="${name}">baixar</a></figcaption>`;
    els.gallery.appendChild(figure);
    els.progressBar.style.width = Math.round(((i + 1) / stamps.length) * 100) + '%';
    els.status.textContent = `Extraindo... ${i + 1} de ${stamps.length}`;
  }

  els.status.textContent = cancelled
    ? `Extração cancelada. ${frames.length} frame(s) pronto(s).`
    : `Pronto! ${frames.length} frame(s) extraído(s).`;
  els.extract.disabled = false;
  els.cancel.hidden = true;
}

async function downloadZip() {
  if (typeof JSZip === 'undefined') {
    els.status.textContent = 'A biblioteca de ZIP não carregou; baixe os frames um a um.';
    return;
  }
  const zip = new JSZip();
  frames.forEach((f) => zip.file(f.name, f.blob));
  els.status.textContent = 'Gerando o ZIP...';
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'frames.zip';
  a.click();
  URL.revokeObjectURL(url);
  els.status.textContent = 'ZIP gerado!';
}

async function exportGif() {
  if (frames.length === 0) return;
  els.exportGif.disabled = true;
  els.status.textContent = 'Gerando o GIF animado...';
  try {
    const step = currentStepSeconds();
    const chosen = frames.slice(0, MAX_GIF_FRAMES);
    const size = fitSize(els.player.videoWidth, els.player.videoHeight, 480);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const gifFrames = [];
    for (const frame of chosen) {
      const bitmap = await createImageBitmap(frame.blob);
      ctx.drawImage(bitmap, 0, 0, size.width, size.height);
      gifFrames.push(ctx.getImageData(0, 0, size.width, size.height).data);
      bitmap.close();
    }
    const bytes = encodeGif({
      width: size.width,
      height: size.height,
      frames: gifFrames,
      delayMs: fpsToDelayMs(Math.min(30, Math.max(1, Math.round(1 / step)))),
    });
    if (gifURL) URL.revokeObjectURL(gifURL);
    gifURL = URL.createObjectURL(new Blob([bytes], { type: 'image/gif' }));
    els.gifImg.src = gifURL;
    els.gifDownload.href = gifURL;
    els.gifPreview.hidden = false;
    els.status.textContent = `GIF pronto com ${chosen.length} frame(s)!`;
  } catch (err) {
    els.status.textContent = 'Não consegui gerar o GIF: ' + err.message;
  }
  els.exportGif.disabled = false;
}

// Neve decorativa de fundo (canvas leve, pausa quando a aba está oculta).
(function snow() {
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  let flakes = [];
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = Math.min(140, Math.floor(canvas.width / 10));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2.2,
      speed: 0.4 + Math.random() * 1.1,
      drift: Math.random() * Math.PI * 2,
    }));
  }
  function tick() {
    if (!document.hidden) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const f of flakes) {
        f.y += f.speed;
        f.drift += 0.01;
        f.x += Math.sin(f.drift) * 0.4;
        if (f.y > canvas.height) { f.y = -4; f.x = Math.random() * canvas.width; }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    requestAnimationFrame(tick);
  }
  window.addEventListener('resize', resize);
  resize();
  tick();
})();

els.pick.addEventListener('click', () => els.file.click());
els.swap.addEventListener('click', () => els.fileSwap.click());
els.file.addEventListener('change', () => { loadVideo(els.file.files[0]); els.file.value = ''; });
els.fileSwap.addEventListener('change', () => { loadVideo(els.fileSwap.files[0]); els.fileSwap.value = ''; });
els.drop.addEventListener('dragover', (e) => { e.preventDefault(); els.drop.classList.add('dragging'); });
els.drop.addEventListener('dragleave', () => els.drop.classList.remove('dragging'));
els.drop.addEventListener('drop', (e) => {
  e.preventDefault();
  els.drop.classList.remove('dragging');
  loadVideo(e.dataTransfer.files[0]);
});
[els.preset, els.intervalValue, els.intervalUnit].forEach((el) =>
  el.addEventListener('input', updateEstimate));
els.extract.addEventListener('click', extract);
els.cancel.addEventListener('click', () => { cancelled = true; });
els.downloadZip.addEventListener('click', downloadZip);
els.exportGif.addEventListener('click', exportGif);
