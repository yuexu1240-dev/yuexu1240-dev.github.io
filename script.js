'use strict';

document.querySelectorAll('.bib-toggle').forEach((button) => {
  button.addEventListener('click', () => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    const isOpen = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!isOpen));
    panel.hidden = isOpen;
  });
});

document.querySelectorAll('.copy-bib').forEach((button) => {
  button.addEventListener('click', async () => {
    const code = document.getElementById(button.dataset.bib);
    const status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
      status.textContent = 'BibTeX citation copied to clipboard.';
      window.setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2000);
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Text selected';
      status.textContent = 'Copy is unavailable. The citation is selected; copy it using your browser.';
      window.setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 3000);
    }
  });
});

const navigation = [...document.querySelectorAll('nav a')];
const sections = [...document.querySelectorAll('main section[id]')];
let framePending = false;
function updateNavigation() {
  let current = sections[0].id;
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= 150) current = section.id;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
    current = sections[sections.length - 1].id;
  }
  navigation.forEach((link) => {
    if (link.getAttribute('href') === `#${current}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  framePending = false;
}
window.addEventListener('scroll', () => {
  if (!framePending) { framePending = true; window.requestAnimationFrame(updateNavigation); }
}, { passive: true });
window.addEventListener('resize', updateNavigation);
updateNavigation();

// Start muted, looping flow animations; retain native playback controls.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const flowVideos = [...document.querySelectorAll('.flow-video')];
const startedVideos = new WeakSet();

function startFlowVideo(video) {
  if (!video.isConnected || reducedMotion.matches || document.hidden || startedVideos.has(video)) return;
  video.defaultMuted = true;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;
  const playback = video.play();
  if (playback) playback.catch(() => {
    // Browser autoplay policy may require a user gesture; native controls remain available.
  });
}

flowVideos.forEach((video) => {
  video.addEventListener('playing', () => startedVideos.add(video));
  video.addEventListener('canplay', () => startFlowVideo(video), { once: true });
});

function applyFlowMotionPreference() {
  flowVideos.forEach((video) => {
    video.autoplay = !reducedMotion.matches;
    if (reducedMotion.matches) video.pause();
    else startFlowVideo(video);
  });
}
applyFlowMotionPreference();
if (reducedMotion.addEventListener) {
  reducedMotion.addEventListener('change', applyFlowMotionPreference);
}

if ('IntersectionObserver' in window) {
  const flowObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) startFlowVideo(entry.target);
    });
  });
  flowVideos.forEach((video) => flowObserver.observe(video));
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) flowVideos.forEach(startFlowVideo);
});
function retryFlowPlayback() {
  flowVideos.forEach(startFlowVideo);
}
document.addEventListener('pointerdown', retryFlowPlayback, { once: true, passive: true });
document.addEventListener('keydown', retryFlowPlayback, { once: true });

// Prefer the looping GIF assets once they are available, retaining MP4 as a fallback.
function loadFlowGifs() {
  if (reducedMotion.matches) return;
  document.querySelectorAll('.flow-media[data-gif]').forEach((media) => {
    const video = media.querySelector('video');
    if (!video || media.dataset.gifRequested) return;
    media.dataset.gifRequested = 'true';
    const image = new Image();
    image.className = 'flow-gif';
    image.alt = video.getAttribute('aria-label') || 'Animated wind field';
    image.decoding = 'async';
    image.addEventListener('load', () => {
      const picture = document.createElement('picture');
      const still = document.createElement('source');
      still.media = '(prefers-reduced-motion: reduce)';
      still.srcset = video.poster;
      picture.append(still, image);
      video.pause();
      media.replaceChildren(picture);
    }, { once: true });
    // Keep the existing playable video if the GIF has not been uploaded yet.
    image.src = media.dataset.gif;
  });
}
loadFlowGifs();
if (reducedMotion.addEventListener) {
  reducedMotion.addEventListener('change', loadFlowGifs);
}

// Keep the image links usable in new tabs and in browsers without modal dialogs.
const figureViewer = document.querySelector('.figure-viewer');
if (figureViewer && typeof figureViewer.showModal === 'function') {
  const viewport = figureViewer.querySelector('.figure-viewport');
  const zoom = figureViewer.querySelector('.figure-zoom');
  const journal = figureViewer.querySelector('#figure-journal');

  function setFigureZoom(fullSize) {
    viewport.classList.toggle('is-zoomed', fullSize);
    zoom.textContent = fullSize ? 'Fit image' : 'Full size';
    viewport.scrollTo(0, 0);
  }

  document.querySelectorAll('.publication-figure').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const image = link.querySelector('img').cloneNode();
      image.loading = 'eager';
      journal.textContent = link.closest('li').querySelector('.publication-meta em').textContent;
      viewport.replaceChildren(image);
      setFigureZoom(false);
      figureViewer.showModal();
    });
  });

  zoom.addEventListener('click', () => setFigureZoom(!viewport.classList.contains('is-zoomed')));
  figureViewer.querySelector('.figure-close').addEventListener('click', () => figureViewer.close());
  figureViewer.addEventListener('click', (event) => {
    if (event.target === figureViewer) figureViewer.close();
  });
}
