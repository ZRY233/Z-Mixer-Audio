const search = document.querySelector('#sound-search');
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const resultsCount = document.querySelector('.results-count');
const emptyState = document.querySelector('.empty-state');
const playbackError = document.querySelector('.playback-error');
const volume = document.querySelector('#preview-volume');
const playTemplate = document.querySelector('#play-template');
const waveTemplate = document.querySelector('#wave-template');

let category = 'all';
let activePreview;
let composing = false;

function normalizeSearch(text) {
  return text.normalize('NFKC').toLowerCase();
}

const sounds = [...document.querySelectorAll('.sound-card')].map(card => {
  const title = card.querySelector('h3').textContent;
  const preview = card.querySelector('audio');
  const filename = card.querySelector('.download-link').download;
  const badges = [...card.querySelectorAll('[data-category]')];
  const categories = badges.map(badge => badge.dataset.category);
  const searchText = normalizeSearch([
    title, filename, ...categories, ...badges.map(badge => badge.textContent), card.dataset.keywords
  ].join(' '));
  const playButton = playTemplate.content.firstElementChild.cloneNode(true);
  const wave = waveTemplate.content.firstElementChild.cloneNode(true);
  const bars = wave.querySelector('.wave-bars');
  const seek = wave.querySelector('.seek');

  card.dataset.playing = 'false';
  playButton.setAttribute('aria-label', `试听：${title}`);
  seek.setAttribute('aria-label', `${title}的试听进度`);

  const peaks = card.dataset.wave.split(' ');
  peaks.forEach((peak, index) => {
    const bar = document.createElement('span');
    bar.style.setProperty('--peak', peak);
    bar.style.setProperty('--index', index / peaks.length);
    bars.append(bar);
  });
  bars.style.setProperty('--count', peaks.length);

  function updateProgress() {
    const duration = preview.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;

    seek.max = duration;
    seek.value = preview.currentTime;
    seek.setAttribute('aria-valuetext', `${preview.currentTime.toFixed(1)} 秒 / ${duration.toFixed(1)} 秒`);
    bars.style.setProperty('--progress', preview.currentTime / duration);
  }

  let frame;

  function animateProgress() {
    updateProgress();
    if (!preview.paused && !preview.ended) {
      frame = requestAnimationFrame(animateProgress);
    }
  }

  function syncPlayback() {
    const playing = !preview.paused && !preview.ended;
    card.dataset.playing = String(playing);
    playButton.setAttribute('aria-label', `${playing ? '暂停' : '试听'}：${title}`);
    cancelAnimationFrame(frame);
    animateProgress();
  }

  playButton.addEventListener('click', async () => {
    if (!preview.paused) {
      preview.pause();
      return;
    }

    activePreview?.pause();
    activePreview = preview;
    playbackError.hidden = true;
    preview.volume = volume.valueAsNumber / 100;

    try {
      await preview.play();
    } catch (error) {
      if (error.name !== 'AbortError' && activePreview === preview) {
        card.append(playbackError);
        playbackError.hidden = false;
      }
    }
  });

  preview.addEventListener('play', syncPlayback);
  preview.addEventListener('pause', syncPlayback);
  preview.addEventListener('ended', () => {
    preview.currentTime = 0;
    syncPlayback();
  });
  preview.addEventListener('loadedmetadata', () => {
    seek.disabled = !Number.isFinite(preview.duration) || preview.duration <= 0;
    updateProgress();
  });
  preview.addEventListener('seeked', updateProgress);

  seek.addEventListener('input', () => {
    preview.currentTime = seek.valueAsNumber;
    updateProgress();
  });

  card.classList.add('enhanced');
  card.querySelector('.sound-heading').prepend(playButton);
  preview.before(wave);
  preview.controls = false;
  preview.hidden = true;
  return { card, preview, categories, searchText };
});

function updateResults() {
  const terms = normalizeSearch(search.value.trim()).split(/\s+/).filter(Boolean);
  let visible = 0;

  for (const { card, preview, categories, searchText } of sounds) {
    const matchesCategory = category === 'all' || categories.includes(category);
    const matchesSearch = terms.every(term => searchText.includes(term));
    card.hidden = !matchesCategory || !matchesSearch;

    if (card.hidden && preview === activePreview) {
      preview.pause();
      activePreview = undefined;
      playbackError.hidden = true;
    }
    if (!card.hidden) visible += 1;
  }

  resultsCount.textContent = `显示 ${visible} / ${sounds.length} 段音效`;
  emptyState.hidden = visible > 0;
}

function selectCategory(nextCategory) {
  category = nextCategory;
  for (const button of filterButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  }
  updateResults();
}

for (const button of filterButtons) {
  button.addEventListener('click', () => selectCategory(button.dataset.filter));
}

search.addEventListener('compositionstart', () => { composing = true; });
search.addEventListener('compositionend', () => {
  composing = false;
  updateResults();
});
search.addEventListener('input', () => {
  if (!composing) updateResults();
});

emptyState.querySelector('button').addEventListener('click', () => {
  search.value = '';
  selectCategory('all');
  search.focus();
});

const volumeCheck = new Audio();
volumeCheck.volume = 0.5;
if (volumeCheck.volume === 0.5) {
  volume.closest('.volume').hidden = false;
  volume.addEventListener('input', () => {
    if (activePreview) activePreview.volume = volume.valueAsNumber / 100;
  });
}

search.closest('.search').hidden = false;
document.querySelector('.library-tools').hidden = false;
updateResults();
