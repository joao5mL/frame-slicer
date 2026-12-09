'use strict';

const { intervalToSeconds, buildTimestamps, formatTimestamp } = window.FrameSlicerInterval;

const els = {
  drop: document.getElementById('drop'),
  file: document.getElementById('file'),
  player: document.getElementById('player'),
  videoInfo: document.getElementById('video-info'),
  intervalValue: document.getElementById('interval-value'),
  intervalUnit: document.getElementById('interval-unit'),
  start: document.getElementById('start'),
  end: document.getElementById('end'),
  format: document.getElementById('format'),
  quality: document.getElementById('quality'),
  estimate: document.getElementById('estimate'),
  extract: document.getElementById('extract'),
  cancel: document.getElementById('cancel'),
  downloadZip: document.getElementById('download-zip'),
  progress: document.getElementById('progress'),
  status: document.getElementById('status'),
  gallery: document.getElementById('gallery'),
  galleryTitle: document.getElementById('gallery-title'),
};

const MAX_FRAMES = 2000;
let videoURL = null;
let frames = []; // { time, blob, url, name }
let cancelled = false;

function currentTimestamps() {
  const step = intervalToSeconds(els.intervalValue.value, els.intervalUnit.value);
  return buildTimestamps({
    duration: els.player.duration,
    start: Number(els.start.value) || 0,
    end: els.end.value === '' ? null : Number(els.end.value),
    step,
  });
}

function updateEstimate() {
  if (!els.player.duration) { els.estimate.textContent = ''; return; }
  try {
    const stamps = currentTimestamps();
    els.estimate.textContent = stamps.length > MAX_FRAMES
      ? `Isso geraria ${stamps.length} frames — acima do limite de ${MAX_FRAMES}. Aumente o espaço entre eles.`
      : `Serão extraídos ${stamps.length} frame(s).`;
    els.extract.disabled = stamps.length === 0 || stamps.length > MAX_FRAMES;
  } catch (err) {
    els.estimate.textContent = err.message;
    els.extract.disabled = true;
  }
}

function loadVideo(file) {
  if (!file || !file.type.startsWith('video/')) {
    els.status.textContent = 'Escolha um arquivo de vídeo válido.';
    return;
  }
  if (videoURL) URL.revokeObjectURL(videoURL);
  videoURL = URL.createObjectURL(file);
  els.player.src = videoURL;
  els.player.hidden = false;
  els.status.textContent = '';
  els.player.onloadedmetadata = () => {
    const d = els.player.duration;
    els.videoInfo.textContent =
      `${file.name} — ${els.player.videoWidth}x${els.player.videoHeight}, ${d.toFixed(2)}s de duração.`;
    updateEstimate();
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
  els.galleryTitle.hidden = true;
  els.downloadZip.disabled = true;
}

async function extract() {
  clearFrames();
  cancelled = false;
  els.extract.disabled = true;
  els.cancel.disabled = false;
  els.progress.hidden = false;
  els.progress.value = 0;

  let stamps;
  try {
    stamps = currentTimestamps();
  } catch (err) {
    els.status.textContent = err.message;
    els.extract.disabled = false;
    els.cancel.disabled = true;
    return;
  }

  const format = els.format.value;
  const quality = Math.min(1, Math.max(0.1, Number(els.quality.value) || 0.92));
  const ext = format === 'image/png' ? 'png' : 'jpg';
  els.player.pause();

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
      `<figcaption><span>${time.toFixed(3)}s</span>` +
      `<a href="${url}" download="${name}">baixar</a></figcaption>`;
    els.gallery.appendChild(figure);
    els.galleryTitle.hidden = false;
    els.progress.value = Math.round(((i + 1) / stamps.length) * 100);
    els.status.textContent = `Extraindo... ${i + 1} de ${stamps.length}`;
  }

  els.status.textContent = cancelled
    ? `Cancelado. ${frames.length} frame(s) extraído(s).`
    : `Pronto! ${frames.length} frame(s) extraído(s).`;
  els.extract.disabled = false;
  els.cancel.disabled = true;
  els.downloadZip.disabled = frames.length === 0;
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

els.file.addEventListener('change', () => loadVideo(els.file.files[0]));
els.drop.addEventListener('dragover', (e) => { e.preventDefault(); els.drop.classList.add('dragging'); });
els.drop.addEventListener('dragleave', () => els.drop.classList.remove('dragging'));
els.drop.addEventListener('drop', (e) => {
  e.preventDefault();
  els.drop.classList.remove('dragging');
  loadVideo(e.dataTransfer.files[0]);
});
[els.intervalValue, els.intervalUnit, els.start, els.end].forEach((el) =>
  el.addEventListener('input', updateEstimate));
els.extract.addEventListener('click', extract);
els.cancel.addEventListener('click', () => { cancelled = true; });
els.downloadZip.addEventListener('click', downloadZip);
