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

  // A percentage anchor keeps the same point under the cursor even at the edges.
  function positionInImage(image, event) {
    const rect = image.getBoundingClientRect();
    const unit = (v) => Math.min(1, Math.max(0, v));
    return [unit((event.clientX - rect.left) / rect.width),
            unit((event.clientY - rect.top) / rect.height)];
  }

  function setFigureZoom(scale, point) {
    const image = viewport.querySelector('img');
    if (!point) {
      point = [(viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth,
               (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight];
    }
    zoom.value = String(scale);
    viewport.classList.toggle('is-zoomed', scale > 0);
    image.style.width = scale ? (scale * (image.naturalWidth || Number(image.getAttribute('width')))) + 'px' : '';
    viewport.scrollLeft = point[0] * viewport.scrollWidth - viewport.clientWidth / 2;
    viewport.scrollTop = point[1] * viewport.scrollHeight - viewport.clientHeight / 2;
  }

  document.querySelectorAll('.publication-figure').forEach((link) => {
    const thumb = link.querySelector('img');
    const lens = document.createElement('div');
    lens.className = 'figure-lens';
    lens.setAttribute('aria-hidden', 'true');
    lens.hidden = true;
    link.append(lens);
    thumb.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || !thumb.naturalWidth || figureViewer.open) return;
      const [x, y] = positionInImage(thumb, event);
      lens.style.backgroundImage = 'url("' + thumb.currentSrc + '")';
      lens.style.setProperty('--lens-x', (100 * x) + '%');
      lens.style.setProperty('--lens-y', (100 * y) + '%');
      lens.hidden = false;
    });
    thumb.addEventListener('pointerleave', () => { lens.hidden = true; });

    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lens.hidden = true;
      const image = thumb.cloneNode();
      image.loading = 'eager';
      image.draggable = false;

      journal.textContent = link.closest('li').querySelector('.publication-meta em').textContent;
      viewport.replaceChildren(image);
      figureViewer.showModal();
      // On a phone, a fitted dialog would barely enlarge the preview.
      const detail = event.target === thumb && event.detail && window.innerWidth <= 760;
      setFigureZoom(detail ? 1 : 0, detail ? positionInImage(thumb, event) : [0.5, 0.5]);
    });
  });

  zoom.addEventListener('change', () => setFigureZoom(Number(zoom.value)));
  viewport.addEventListener('click', (event) => {
    if (event.target.tagName === 'IMG' && !viewport.classList.contains('is-zoomed')) {
      setFigureZoom(1, positionInImage(event.target, event));
    }
  });

  // Touchscreens use native scrolling. Mouse users can pan a magnified image.
  let drag;
  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 ||
        event.target.tagName !== 'IMG' || !viewport.classList.contains('is-zoomed')) return;
    drag = { x: event.clientX + viewport.scrollLeft, y: event.clientY + viewport.scrollTop };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-dragging');
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!drag || !viewport.hasPointerCapture(event.pointerId)) return;
    viewport.scrollLeft = drag.x - event.clientX;
    viewport.scrollTop = drag.y - event.clientY;
  });
  viewport.addEventListener('lostpointercapture', () => {
    drag = null;
    viewport.classList.remove('is-dragging');
  });
  figureViewer.querySelector('.figure-close').addEventListener('click', () => figureViewer.close());
  figureViewer.addEventListener('click', (event) => {
    if (event.target === figureViewer) figureViewer.close();
  });
}
