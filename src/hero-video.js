/** Muted editorial film. One selected asset, native scroll, no network APIs. */
const hero = document.querySelector('[data-hero-film]');
if (hero) {
  const video = hero.querySelector('[data-hero-video]');
  const toggle = hero.querySelector('[data-hero-toggle]');
  const portrait = matchMedia('(orientation: portrait)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = hero.getBoundingClientRect().bottom > 0;
  let userPaused = false;
  let explicitlyPlaying = false;
  let selectedSource = '';
  let resumeTime = 0;
  let resizeFrame = 0;

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;

  const reduceMotion = () => {
    let preference = false;
    try { preference = localStorage.getItem('patricia-motion') === 'reduced'; } catch {}
    return reduced.matches || preference || document.documentElement.dataset.motion === 'reduced';
  };
  const updateLabel = () => {
    toggle.setAttribute('aria-label', video.paused ? 'Lire le film de 22 secondes, sans son' : 'Mettre le film en pause');
  };
  // Match the white-gallery sequence of this film without shadow or a video overlay.
  const updateInk = () => {
    const light = video.currentTime >= Number(video.dataset.lightStart)
      && video.currentTime < Number(video.dataset.lightEnd);
    if (hero.dataset.filmLight !== String(light)) hero.dataset.filmLight = String(light);
  };
  const ensureSource = () => {
    if (video.getAttribute('src') === selectedSource) return;
    video.src = selectedSource;
    video.preload = 'auto';
    video.load();
  };
  const syncPlayback = () => {
    const canPlay = visible && !document.hidden && !userPaused && (!reduceMotion() || explicitlyPlaying);
    video.autoplay = canPlay;
    if (!canPlay) {
      video.pause();
      updateLabel();
      return;
    }
    ensureSource();
    video.play()?.catch(() => {
      // Low-power mode and autoplay policies leave a complete poster and scroll link.
      updateLabel();
    });
  };
  const syncViewport = () => {
    const rect = hero.getBoundingClientRect();
    visible = rect.bottom > 1 && rect.top < window.innerHeight;
    document.body.dataset.filmIntro = String(visible);
    syncPlayback();
  };
  const selectMedia = () => {
    resumeTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    selectedSource = portrait.matches ? video.dataset.mobileSrc : video.dataset.desktopSrc;
    video.poster = portrait.matches ? video.dataset.mobilePoster : video.dataset.desktopPoster;
    delete hero.dataset.filmError;
    if (video.hasAttribute('src')) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    syncViewport();
  };

  video.addEventListener('loadedmetadata', () => {
    if (resumeTime > 0 && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(resumeTime, video.duration - 0.05);
      resumeTime = 0;
    }
  });
  video.addEventListener('play', updateLabel);
  video.addEventListener('pause', updateLabel);
  video.addEventListener('timeupdate', updateInk);
  video.addEventListener('seeked', updateInk);
  video.addEventListener('loadeddata', updateInk);
  video.addEventListener('emptied', () => { delete hero.dataset.filmLight; });
  video.addEventListener('error', () => {
    hero.dataset.filmError = 'true';
    updateLabel();
  });
  toggle.addEventListener('click', () => {
    if (!video.paused) {
      userPaused = true;
      explicitlyPlaying = false;
    } else {
      userPaused = false;
      explicitlyPlaying = true;
    }
    syncPlayback();
  });
  hero.querySelector('.film-hero-scroll').addEventListener('click', event => {
    const target = document.querySelector('#creation');
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion() ? 'instant' : 'smooth', block: 'start' });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    history.replaceState(null, '', '#creation');
  });
  const observer = new IntersectionObserver(syncViewport, { threshold: [0, 0.01, 0.5, 1] });
  observer.observe(hero);
  const preferenceObserver = new MutationObserver(() => {
    explicitlyPlaying = false;
    syncPlayback();
  });
  preferenceObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  portrait.addEventListener('change', selectMedia);
  reduced.addEventListener('change', () => { explicitlyPlaying = false; syncPlayback(); });
  window.addEventListener('storage', event => {
    if (event.key === 'patricia-motion' || event.key === null) syncPlayback();
  });
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(syncViewport);
  }, { passive: true });
  document.addEventListener('visibilitychange', syncPlayback);
  window.addEventListener('pagehide', () => video.pause());
  window.addEventListener('pageshow', syncViewport);
  selectMedia();
}
