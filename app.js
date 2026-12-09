'use strict';

const { intervalToSeconds, buildTimestamps, formatTimestamp } = window.FrameSlicerInterval;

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
  format: document.getElementById('format'),
  quality: document.getElementById('quality'),
  estimate: document.getElementById('estimate'),
  extract: document.getElementById('extract'),
  cancel: document.getElementById('cancel'),
  resume: document.getElementById('resume'),
  status: document.getElementById('status'),
  results: document.getElementById('results'),
  gallery: document.getElementById('gallery'),
  galleryBox: document.querySelector('.gallery-box'),
  downloadZip: document.getElementById('download-zip'),
};

const MAX_FRAMES = 2000;
let videoURL = null;
let frames = []; // { time, blob, url, name }
let cancelled = false;
let pausedByVisibility = false;
let running = false;
let followBottom = true;
let job = null; // { stamps, nextIndex, format, quality, ext }

function currentStepSeconds() {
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
  return new Promise((resolve) => {
    if (Math.abs(els.player.currentTime - time) < 0.01) { resolve(); return; }
    let done = false;
    const finish = () => { if (!done) { done = true; els.player.removeEventListener('seeked', finish); resolve(); } };
    els.player.addEventListener('seeked', finish);
    els.player.currentTime = time;
    setTimeout(finish, 4000); // se o navegador segurar o seek, segue sem travar
  });
}

function captureFrame(format, quality) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (blob) => { if (!done) { done = true; resolve(blob); } };
    setTimeout(() => finish(null), 4000);
    const canvas = document.createElement('canvas');
    canvas.width = els.player.videoWidth;
    canvas.height = els.player.videoHeight;
    canvas.getContext('2d').drawImage(els.player, 0, 0);
    canvas.toBlob(finish, format, quality);
  });
}

function clearFrames() {
  frames.forEach((f) => URL.revokeObjectURL(f.url));
  frames = [];
  els.gallery.innerHTML = '';
  els.results.hidden = true;
  els.resume.hidden = true;
  job = null;
  els.progressBar.style.width = '0';
  els.status.textContent = '';
}

function showPausedUI() {
  els.extract.disabled = false;
  els.cancel.hidden = true;
  if (job && job.nextIndex < job.stamps.length) {
    els.status.textContent = pausedByVisibility
      ? `Pausado porque você saiu da página. ${frames.length} frame(s) pronto(s) — toque em Continuar extração para seguir de onde parou.`
      : `Extração pausada. ${frames.length} frame(s) pronto(s) — toque em Continuar extração para seguir de onde parou.`;
    els.resume.hidden = false;
  }
}

function pauseExtraction(byVisibility) {
  if (!job) return;
  pausedByVisibility = byVisibility;
  cancelled = true;
  showPausedUI();
}

async function runExtraction() {
  if (running) return;
  running = true;
  cancelled = false;
  pausedByVisibility = false;
  els.extract.disabled = true;
  els.cancel.hidden = false;
  els.resume.hidden = true;
  els.player.pause();
  els.results.hidden = false;

  while (job.nextIndex < job.stamps.length) {
    if (cancelled) break;
    const i = job.nextIndex;
    const time = job.stamps[i];
    await seekTo(Math.min(time, els.player.duration - 0.001));
    if (cancelled) break;
    const blob = await captureFrame(job.format, job.quality);
    if (cancelled) break;
    job.nextIndex = i + 1;
    if (!blob) continue;
    const name = `frame-${String(i + 1).padStart(4, '0')}-${formatTimestamp(time)}.${job.ext}`;
    const url = URL.createObjectURL(blob);
    frames.push({ time, blob, url, name });

    const box = els.galleryBox;
    const figure = document.createElement('figure');
    figure.className = 'frame';
    const img = document.createElement('img');
    img.src = url;
    img.alt = `Frame em ${time.toFixed(3)}s`;
    if (els.player.videoWidth && els.player.videoHeight) {
      img.style.aspectRatio = `${els.player.videoWidth} / ${els.player.videoHeight}`;
    }
    img.addEventListener('load', () => { fitGalleryBox(); if (followBottom) box.scrollTop = box.scrollHeight; });
    const caption = document.createElement('figcaption');
    caption.innerHTML = `<span>${time.toFixed(2)}s</span><a href="${url}" download="${name}">baixar</a>`;
    figure.append(img, caption);
    els.gallery.appendChild(figure);
    fitGalleryBox();
    if (followBottom) box.scrollTop = box.scrollHeight;
    els.progressBar.style.width = Math.round((job.nextIndex / job.stamps.length) * 100) + '%';
    els.status.textContent = `Extraindo... ${job.nextIndex} de ${job.stamps.length}`;
  }

  running = false;
  if (cancelled && job && job.nextIndex < job.stamps.length) {
    showPausedUI();
  } else {
    els.extract.disabled = false;
    els.cancel.hidden = true;
    els.status.textContent = `Pronto! ${frames.length} frame(s) extraído(s).`;
    job = null;
  }
}

async function extract() {
  clearFrames();
  let stamps;
  try {
    stamps = currentTimestamps();
  } catch (err) {
    els.status.textContent = err.message;
    return;
  }
  const format = els.format.value;
  job = {
    stamps,
    nextIndex: 0,
    format,
    quality: Number(els.quality.value) || 0.85,
    ext: format === 'image/png' ? 'png' : 'jpg',
  };
  await runExtraction();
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
els.preset.addEventListener('input', updateEstimate);
els.extract.addEventListener('click', extract);
els.cancel.addEventListener('click', () => pauseExtraction(false));

// O quadro mostra exatamente 2 linhas de frames, para não tomar a tela
// inteira e deixar a página fácil de rolar.
function fitGalleryBox() {
  const first = els.gallery.querySelector('.frame');
  if (!first) return;
  const gap = 12;
  const boxPadding = 24; // 12px em cima + 12px embaixo
  els.galleryBox.style.maxHeight = `${2 * first.offsetHeight + gap + boxPadding}px`;
}
window.addEventListener('resize', fitGalleryBox);

// Acompanha o fim do quadro só enquanto a pessoa está no fim dele.
els.galleryBox.addEventListener('scroll', () => {
  const box = els.galleryBox;
  followBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
});

// Se a pessoa sair da página (trocar de app/aba), pausa a extração
// na hora, em vez de deixar o navegador congelar o processo no meio.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseExtraction(true);
});
window.addEventListener('pagehide', () => pauseExtraction(true));
els.resume.addEventListener('click', () => { if (job) runExtraction(); });
els.downloadZip.addEventListener('click', downloadZip);
