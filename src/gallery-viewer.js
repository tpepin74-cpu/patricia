/**
 * A local viewing room. Native dialog, normal page links and original images.
 * Horizontal swipe has visible button/keyboard alternatives. Zoom uses a
 * scrollable image; it never disables the browser's pinch-zoom behavior.
 */
function initializeGalleryViewer() {
  const dialog = document.querySelector('#gallery-viewer');
  const source = document.querySelector('#gallery-viewer-catalog');
  if (!dialog || !source || typeof dialog.showModal !== 'function') return;
  let works;
  try { works = JSON.parse(source.textContent); } catch { return; }
  if (!Array.isArray(works)) return;
  works = works.filter(work => /^[a-z0-9-]+$/.test(work.slug) && typeof work.image === 'string' && work.image.startsWith('/assets/') && Number(work.width) > 0 && Number(work.height) > 0);
  if (!works.length) return;
  const $ = query => dialog.querySelector(query);
  const stage = $('[data-viewer-stage]');
  const canvas = $('[data-viewer-canvas]');
  const picture = $('[data-viewer-picture]');
  const notice = $('#gallery-viewer-notice');
  const noticeButton = $('[data-viewer-notice]');
  const zoomButton = $('[data-viewer-zoom]');
  const loadMessage = $('[data-viewer-load]');
  const title = $('#gallery-viewer-title');
  const position = $('[data-viewer-position]');
  const noticeTitle = $('#viewer-notice-title');
  const saveButton = $('[data-save-artwork]');
  const shareButton = $('[data-share-artwork]');
  let current = Math.max(0, works.findIndex(work => work.slug === document.body.dataset.artworkSlug));
  let opener = null;
  let zoomed = false;
  let focusPoint = [50, 50];
  let loadSequence = 0;
  let restoreFocus = true;
  let pointer = null;
  let swapAnimation = null;
  let loadedImage = null;
  const reduced = () => document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const workURL = work => `/oeuvres/${work.slug}/`;

  function setNotice(open, focus = true) {
    notice.hidden = !open;
    noticeButton.setAttribute('aria-expanded', String(open));
    dialog.classList.toggle('notice-open', open);
    if (open) {
      // Keep the image and its controls out of the focus sequence while the
      // inner sheet is open; the parent dialog keeps the page behind inert.
      stage.inert = true;
      $('.viewer-footer').inert = true;
      $('.viewer-header').inert = true;
      if (focus) $('[data-viewer-notice-close]').focus({ preventScroll: true });
    } else {
      stage.inert = false;
      $('.viewer-footer').inert = false;
      $('.viewer-header').inert = false;
      if (focus && dialog.open) noticeButton.focus({ preventScroll: true });
    }
  }

  function layoutImage(center = false) {
    if (!dialog.open) return;
    const work = works[current];
    const bounds = stage.getBoundingClientRect();
    const padding = bounds.width < 801 ? 24 : 64;
    const ratio = Math.min(Math.max(1, bounds.width - padding) / work.width, Math.max(1, bounds.height - padding) / work.height);
    const factor = zoomed ? 2.35 : 1;
    const width = Math.round(work.width * ratio * factor);
    const height = Math.round(work.height * ratio * factor);
    picture.style.width = `${width}px`;
    picture.style.height = `${height}px`;
    canvas.style.width = `${Math.max(bounds.width, width + padding)}px`;
    canvas.style.height = `${Math.max(bounds.height, height + padding)}px`;
    if (center && zoomed) {
      stage.scrollLeft = Math.max(0, canvas.offsetWidth / 2 - width / 2 + width * focusPoint[0] / 100 - bounds.width / 2);
      stage.scrollTop = Math.max(0, canvas.offsetHeight / 2 - height / 2 + height * focusPoint[1] / 100 - bounds.height / 2);
    } else if (!zoomed) {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
  }

  function setZoom(value, focus = [50, 50]) {
    zoomed = value;
    focusPoint = focus;
    dialog.classList.toggle('is-zoomed', zoomed);
    zoomButton.setAttribute('aria-pressed', String(zoomed));
    zoomButton.textContent = zoomed ? 'Voir l’œuvre entière' : 'Voir de près';
    stage.setAttribute('aria-label', zoomed ? 'Détail agrandi. Faites défiler l’image pour l’explorer.' : 'Œuvre entière. Utilisez les boutons pour parcourir la galerie.');
    layoutImage(true);
  }

  function updateCartel(work) {
    title.textContent = work.title;
    noticeTitle.textContent = work.title;
    $('[data-viewer-subtitle]').textContent = `${work.technique} · ${work.dimensions}`;
    $('[data-viewer-technique]').textContent = work.technique;
    $('[data-viewer-dimensions]').textContent = work.dimensions;
    $('[data-viewer-reading]').textContent = work.reading;
    $('[data-viewer-contact]').href = `/contact/?oeuvre=${encodeURIComponent(work.title)}`;
    $('[data-viewer-page]').href = workURL(work);
    position.textContent = `${current + 1} / ${works.length}`;
    position.setAttribute('aria-label', `Œuvre ${current + 1} sur ${works.length} : ${work.title}`);
    saveButton.dataset.saveArtwork = work.slug;
    saveButton.dataset.artworkTitle = work.title;
    shareButton.dataset.shareArtwork = work.slug;
    shareButton.dataset.shareTitle = work.title;
    shareButton.setAttribute('aria-label', `Partager ${work.title}`);
    dialog.dataset.artworkSlug = work.slug;
    window.dispatchEvent(new CustomEvent('gallery:artwork-change', { detail: { slug: work.slug } }));
  }

  function preloadNeighbours() {
    for (const step of [-1, 1]) {
      const image = new Image();
      image.src = works[(current + step + works.length) % works.length].image;
    }
  }

  function renderWork(index, { direction = 0, detail = null } = {}) {
    current = (index + works.length) % works.length;
    const work = works[current];
    const sequence = ++loadSequence;
    setNotice(false, false);
    swapAnimation?.cancel();
    swapAnimation = null;
    picture.style.opacity = '';
    picture.style.transform = '';
    updateCartel(work);
    zoomed = detail !== null;
    focusPoint = detail !== null ? work.focus[detail] || [50, 50] : [50, 50];
    setZoom(zoomed, focusPoint);
    stage.setAttribute('aria-busy', 'true');
    loadMessage.textContent = 'Chargement de l’œuvre…';
    loadMessage.hidden = false;
    dialog.classList.add('is-loading');
    const loading = new Image();
    loadedImage = loading;
    const complete = () => {
      if (sequence !== loadSequence || !dialog.open) return;
      picture.src = work.image;
      picture.hidden = false;
      picture.alt = work.alt;
      picture.width = work.width;
      picture.height = work.height;
      dialog.classList.remove('is-loading');
      loadMessage.hidden = true;
      stage.setAttribute('aria-busy', 'false');
      setZoom(detail !== null, focusPoint);
      if (direction && !reduced() && picture.animate) {
        swapAnimation = picture.animate([
          { opacity: .45, transform: `translateX(${direction * 16}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ], { duration: 360, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
      preloadNeighbours();
    };
    loading.onload = complete;
    loading.onerror = () => {
      if (sequence !== loadSequence || !dialog.open) return;
      dialog.classList.remove('is-loading');
      stage.setAttribute('aria-busy', 'false');
      picture.hidden = true;
      loadMessage.textContent = 'L’image n’a pas pu se charger. Ouvrez la fiche de l’œuvre ou réessayez.';
      loadMessage.hidden = false;
    };
    loading.src = work.image;
    if (loading.complete && loading.naturalWidth > 0) {
      loading.onload = null;
      complete();
    }
  }

  function close({ focus = true } = {}) {
    if (!dialog.open) return;
    restoreFocus = focus;
    dialog.close();
  }

  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest('[data-gallery-viewer-open]') : null;
    if (!target || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const index = works.findIndex(work => work.slug === target.dataset.galleryArtwork);
    if (index < 0) return;
    event.preventDefault();
    opener = target;
    restoreFocus = true;
    dialog.showModal();
    document.body.classList.add('gallery-viewer-open');
    const rawDetail = target.getAttribute('data-viewer-detail');
    const detail = rawDetail !== null && [0, 1].includes(Number(rawDetail)) ? Number(rawDetail) : null;
    renderWork(index, { detail });
    $('[data-viewer-close]').focus({ preventScroll: true });
  });

  $('[data-viewer-close]').addEventListener('click', () => close());
  $('[data-viewer-prev]').addEventListener('click', () => renderWork(current - 1, { direction: -1 }));
  $('[data-viewer-next]').addEventListener('click', () => renderWork(current + 1, { direction: 1 }));
  zoomButton.addEventListener('click', () => setZoom(!zoomed));
  noticeButton.addEventListener('click', () => setNotice(notice.hidden));
  $('[data-viewer-notice-close]').addEventListener('click', () => setNotice(false));
  $('[data-viewer-guide]').addEventListener('click', () => {
    const slug = works[current].slug;
    close({ focus: true });
    window.dispatchEvent(new CustomEvent('gallery:guide', { detail: { slug, question: 'Que regarder dans ce tableau ?' } }));
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!notice.hidden) setNotice(false);
    else close();
  });
  dialog.addEventListener('close', () => {
    ++loadSequence;
    if (loadedImage) { loadedImage.onload = null; loadedImage.onerror = null; }
    swapAnimation?.cancel();
    document.body.classList.remove('gallery-viewer-open');
    setNotice(false, false);
    dialog.classList.remove('is-loading');
    pointer = null;
    if (restoreFocus && opener?.isConnected && !document.querySelector('dialog[open]')) opener.focus({ preventScroll: true });
  });
  dialog.addEventListener('keydown', event => {
    if (!notice.hidden || zoomed || event.altKey || event.ctrlKey || event.metaKey || event.target.matches('input,textarea,select')) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      renderWork(current + direction, { direction });
    }
  });

  stage.addEventListener('pointerdown', event => {
    if (zoomed || !notice.hidden || !event.isPrimary || event.button !== 0 || window.visualViewport?.scale > 1.05) { pointer = null; return; }
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
  }, { passive: true });
  stage.addEventListener('pointerup', event => {
    if (!pointer || pointer.id !== event.pointerId || zoomed) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    const elapsed = performance.now() - pointer.time;
    pointer = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6 && elapsed < 950) {
      const direction = dx < 0 ? 1 : -1;
      renderWork(current + direction, { direction });
    }
  }, { passive: true });
  stage.addEventListener('pointercancel', () => { pointer = null; }, { passive: true });
  window.addEventListener('resize', () => layoutImage(true), { passive: true });
  window.addEventListener('pagehide', () => close({ focus: false }));
  if ('ResizeObserver' in window) new ResizeObserver(() => layoutImage(false)).observe(stage);
  document.documentElement.classList.add('gallery-viewer-ready');
}

if (typeof document !== 'undefined') initializeGalleryViewer();
