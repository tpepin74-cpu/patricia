/** Mobile gallery companion. Local preferences only; no account or AI service. */
export const SAVED_KEY = 'patricia-lustre-saved-v1';
const VISIT_KEY = 'patricia-lustre-visit-v1';

/** Treat storage as untrusted input; only catalogue slugs enter the collection. */
export function validSavedSlugs(value, catalogue) {
  if (!Array.isArray(value)) return [];
  const allowed = catalogue instanceof Set ? catalogue : new Set(catalogue);
  return [...new Set(value.filter(slug => typeof slug === 'string' && allowed.has(slug)))];
}

export function createSavedCollection({ catalogue, storage = null, key = SAVED_KEY }) {
  const allowed = new Set(catalogue);
  let selected = [];
  let persistent = Boolean(storage);
  const read = () => {
    if (!persistent) return selected;
    try {
      const raw = storage.getItem(key);
      if (!raw) return [];
      try { return validSavedSlugs(JSON.parse(raw), allowed); }
      catch { return []; }
    } catch { persistent = false; return selected; }
  };
  selected = read();
  const write = next => {
    selected = validSavedSlugs(next, allowed);
    if (persistent) {
      try { storage.setItem(key, JSON.stringify(selected)); }
      catch { persistent = false; }
    }
    return [...selected];
  };
  return {
    all: () => [...selected],
    has: slug => selected.includes(slug),
    isPersistent: () => persistent,
    refresh: () => { selected = read(); return [...selected]; },
    toggle: slug => {
      if (!allowed.has(slug)) return [...selected];
      return write(selected.includes(slug) ? selected.filter(item => item !== slug) : [...selected, slug]);
    },
    clear: () => write([]),
    // An undo must not remove anything added after the original action.
    restore: previous => write([...selected, ...validSavedSlugs(previous, allowed)]),
  };
}

function initMobileApp() {
  if (document.body.dataset.mobileAppReady) return;
  document.body.dataset.mobileAppReady = 'true';
  document.documentElement.classList.add('app-enhanced');
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const mobile = matchMedia('(max-width: 800px)');
  let artworkIndex = [];
  try {
    const raw = JSON.parse($('#app-artwork-index')?.textContent || '[]');
    if (Array.isArray(raw)) artworkIndex = raw.filter(item => item && typeof item.slug === 'string' && typeof item.title === 'string');
  } catch { /* The rest of the navigation remains available without the index. */ }
  const works = new Map(artworkIndex.map(work => [work.slug, work]));
  // Let the browser restore each history entry, including the gallery's filters
  // and scroll position, instead of rebuilding a private navigation stack.
  if ('scrollRestoration' in history) history.scrollRestoration = 'auto';
  const backLink = $('.app-back');
  try {
    const from = new URL(document.referrer);
    if (backLink && from.origin === location.origin && history.length > 1 && from.href !== location.href) {
      backLink.setAttribute('aria-label', 'Revenir à la page précédente');
      backLink.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.back();
      });
    }
  } catch { /* A direct visit retains the explicit fallback link. */ }
  let lastViewed = null;
  try {
    const saved = sessionStorage.getItem(VISIT_KEY);
    if (works.has(saved)) lastViewed = saved;
  } catch { /* A visit can still continue without session storage. */ }
  function renderResume() {
    const resume = $('[data-app-resume]');
    const work = works.get(lastViewed);
    if (!resume) return;
    resume.hidden = !work;
    if (!work) return;
    resume.href = work.url;
    $('[data-app-resume-title]', resume).textContent = work.title;
    resume.setAttribute('aria-label', `Reprendre la visite avec ${work.title}`);
  }
  function rememberWork(slug) {
    if (!works.has(slug)) return;
    lastViewed = slug;
    try { sessionStorage.setItem(VISIT_KEY, slug); } catch { /* In-memory fallback. */ }
    renderResume();
  }
  if (works.has(document.body.dataset.artworkSlug)) rememberWork(document.body.dataset.artworkSlug);
  else renderResume();
  let storage;
  try { storage = window.localStorage; } catch { storage = null; }
  const collection = createSavedCollection({ catalogue: works.keys(), storage });
  const savedView = $('[data-saved-view]');
  const toastElement = $('#app-toast');
  let toastTimer;
  let storageNoticeShown = false;

  function dismissToastAfter(delay) {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      // An undo action must not disappear while a keyboard user is on it.
      if (!toastElement?.contains(document.activeElement)) toastElement?.classList.remove('is-visible');
    }, delay);
  }
  toastElement?.addEventListener('focusin', () => clearTimeout(toastTimer));
  toastElement?.addEventListener('focusout', () => dismissToastAfter(4000));

  function toast(text, undo = null) {
    if (!toastElement) return;
    clearTimeout(toastTimer);
    toastElement.replaceChildren();
    const message = document.createElement('span');
    message.className = 'app-toast-message';
    message.textContent = text;
    toastElement.append(message);
    if (undo) {
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'app-toast-action';
      action.textContent = 'Annuler';
      action.addEventListener('click', () => {
        undo();
        toast('Votre sélection a été rétablie.');
        if (savedView) $('[data-saved-grid] .art-card:not([hidden]) [data-save-artwork]')?.focus({ preventScroll: true });
      });
      toastElement.append(action);
    }
    toastElement.classList.add('is-visible');
    dismissToastAfter(undo ? 12000 : 5500);
  }

  function storageNote() {
    if (collection.isPersistent() || storageNoticeShown) return '';
    storageNoticeShown = true;
    return ' Le stockage est indisponible : cette sélection reste sur la page actuelle.';
  }

  function renderSaved() {
    const selected = new Set(collection.all());
    $$('[data-save-artwork]').forEach(button => {
      const slug = button.dataset.saveArtwork;
      const work = works.get(slug);
      if (!work) { button.disabled = true; return; }
      const active = selected.has(slug);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', active ? `Retirer « ${work.title} » des favoris` : `Enregistrer « ${work.title} » dans les favoris`);
      button.classList.toggle('is-saved', active);
      const label = $('[data-save-label]', button);
      if (label) label.textContent = active ? 'Enregistrée' : 'Enregistrer';
    });
    $$('.app-saved-count').forEach(badge => {
      badge.textContent = String(selected.size);
      badge.hidden = selected.size === 0;
      badge.setAttribute('aria-hidden', 'true');
    });
    $$('[data-app-tab="saved"]').forEach(link => {
      link.setAttribute('aria-label', `Favoris, ${selected.size} œuvre${selected.size === 1 ? '' : 's'} enregistrée${selected.size === 1 ? '' : 's'}`);
    });
    if (!savedView) return;
    const grid = $('[data-saved-grid]', savedView);
    const empty = $('[data-saved-empty]', savedView);
    if (grid) {
      $$('.art-card[data-artwork-slug]', grid).forEach(card => { card.hidden = !selected.has(card.dataset.artworkSlug); });
      grid.hidden = selected.size === 0;
    }
    if (empty) empty.hidden = selected.size !== 0;
    const summary = $('[data-saved-summary]', savedView);
    if (summary) summary.textContent = `${selected.size} œuvre${selected.size === 1 ? '' : 's'} enregistrée${selected.size === 1 ? '' : 's'}`;
    const clear = $('[data-clear-saved]', savedView);
    if (clear) clear.hidden = selected.size === 0;
  }

  document.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-save-artwork]') : null;
    if (!button || !works.has(button.dataset.saveArtwork)) return;
    event.preventDefault();
    const slug = button.dataset.saveArtwork;
    const removing = collection.has(slug);
    let nextFocus;
    if (removing && savedView?.contains(button)) {
      const visible = $$('[data-saved-grid] .art-card:not([hidden]) [data-save-artwork]');
      const position = visible.indexOf(button);
      nextFocus = visible[position + 1] || visible[position - 1];
    }
    collection.toggle(slug);
    renderSaved();
    const undo = removing ? () => { collection.restore([slug]); renderSaved(); button.focus({ preventScroll: true }); } : null;
    toast(`« ${works.get(slug).title} » ${removing ? 'retirée de' : 'ajoutée à'} vos favoris.${storageNote()}`, undo);
    if (removing && savedView?.contains(button)) {
      (nextFocus || $('[data-saved-empty] a', savedView))?.focus({ preventScroll: true });
    }
  });

  $('[data-clear-saved]')?.addEventListener('click', () => {
    const previous = collection.all();
    if (!previous.length) return;
    collection.clear();
    renderSaved();
    toast(`Votre sélection a été vidée.${storageNote()}`, () => { collection.restore(previous); renderSaved(); });
    $('.app-toast-action', toastElement)?.focus({ preventScroll: true });
  });
  window.addEventListener('storage', event => {
    if (event.key === SAVED_KEY || event.key === null) { collection.refresh(); renderSaved(); }
  });
  window.addEventListener('pageshow', () => { collection.refresh(); renderSaved(); });
  window.addEventListener('gallery:artwork-change', event => {
    renderSaved();
    if (typeof event.detail?.slug === 'string') rememberWork(event.detail.slug);
  });
  renderSaved();

  // Native dialogs keep the background inert and provide the keyboard focus trap.
  const menu = $('#app-menu-sheet');
  let menuOpener = null;
  let restoreMenuFocus = true;
  function syncMenu() {
    const open = Boolean(menu?.open);
    document.body.classList.toggle('app-menu-open', open);
    $$('[data-app-menu-open]').forEach(button => {
      button.setAttribute('aria-expanded', String(open));
      button.classList.toggle('is-active', open);
    });
  }
  function closeMenu(restore = true) {
    if (!menu?.open) return;
    restoreMenuFocus = restore;
    menu.close();
    syncMenu();
  }
  $$('[data-app-menu-open]').forEach(button => button.addEventListener('click', () => {
    if (!menu) return;
    if (menu.open) { closeMenu(); return; }
    menuOpener = button;
    restoreMenuFocus = true;
    menu.showModal();
    syncMenu();
    $('[data-app-menu-close]', menu)?.focus({ preventScroll: true });
  }));
  $$('[data-app-menu-close]').forEach(button => button.addEventListener('click', () => closeMenu()));
  menu?.addEventListener('cancel', event => { event.preventDefault(); closeMenu(); });
  menu?.addEventListener('close', () => {
    syncMenu();
    if (restoreMenuFocus && !$('dialog[open]') && menuOpener?.isConnected) menuOpener.focus({ preventScroll: true });
  });
  menu?.addEventListener('click', event => {
    if (event.target !== menu) return;
    const rect = menu.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeMenu();
  });
  document.addEventListener('click', event => {
    if (!menu?.open || !(event.target instanceof Element)) return;
    const action = event.target.closest('[data-gallery-chat-open], [data-app-install], a[href]');
    if (!action || !menu.contains(action)) return;
    closeMenu(false);
    // A hidden menu item cannot be the returning focus target of the next dialog.
    if (action.matches('[data-gallery-chat-open]')) $('[data-app-tab="guide"]')?.focus({ preventScroll: true });
    else if (action.matches('[data-app-install]')) menuOpener?.focus({ preventScroll: true });
  }, true);
  mobile.addEventListener('change', event => { if (!event.matches) closeMenu(false); });
  syncMenu();

  function bindGuide(dialog) {
    const sync = () => {
      $$('[data-app-tab="guide"]').forEach(button => {
        button.setAttribute('aria-expanded', String(dialog.open));
        button.classList.toggle('is-active', dialog.open);
      });
    };
    new MutationObserver(sync).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    sync();
  }
  const guideDialog = $('#gallery-chat-dialog');
  if (guideDialog) bindGuide(guideDialog);
  else {
    const guideRoot = $('#gallery-chat-root');
    if (guideRoot) {
      const observer = new MutationObserver(() => {
        const dialog = $('#gallery-chat-dialog');
        if (dialog) { observer.disconnect(); bindGuide(dialog); }
      });
      observer.observe(guideRoot, { childList: true });
    }
  }

  document.addEventListener('click', async event => {
    const button = event.target instanceof Element ? event.target.closest('[data-share-artwork]') : null;
    if (!button) return;
    event.preventDefault();
    const slug = works.has(button.dataset.shareArtwork) ? button.dataset.shareArtwork : document.body.dataset.artworkSlug;
    const work = works.get(slug);
    const title = work?.title || button.dataset.shareTitle || 'Une œuvre de Patricia Lustre';
    // The canonical URL avoids leaking query parameters and uses the published origin in preview.
    let url = new URL(location.pathname, location.origin).href;
    try {
      const canonical = new URL($('link[rel="canonical"]')?.href || url);
      if (['https:', 'http:'].includes(canonical.protocol)) url = work ? new URL(work.url, canonical.origin).href : canonical.href;
    } catch { /* Keep the valid current page URL. */ }
    $('.app-share-fallback')?.remove();
    const data = { title: `${title} · Patricia Lustre`, url };
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      try { await navigator.share(data); return; }
      catch (error) { if (error?.name === 'AbortError') return; }
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      toast('Le lien de l’œuvre a été copié.');
    } catch {
      const panel = document.createElement('div');
      panel.className = 'app-share-fallback';
      const label = document.createElement('label');
      label.textContent = 'Copier le lien de cette œuvre';
      const input = document.createElement('input');
      input.className = 'app-share-url';
      input.type = 'url';
      input.readOnly = true;
      input.value = url;
      input.addEventListener('focus', () => input.select());
      label.append(input);
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'app-share-close';
      close.textContent = 'Fermer';
      close.addEventListener('click', () => { panel.remove(); button.focus({ preventScroll: true }); });
      panel.append(label, close);
      const container = button.closest('.app-artwork-actions') || button.parentElement;
      container.insertAdjacentElement('afterend', panel);
      input.focus({ preventScroll: true });
      toast('Le partage automatique est indisponible. Sélectionnez et copiez le lien affiché.');
    }
  });

  // The mobile journey is a native horizontal rail: no touch interception.
  const journey = $('[data-journey]');
  const rail = journey && $('.journey-cards', journey);
  if (rail) {
    const chapters = $$('.journey-chapter', rail);
    const links = $$('.journey-step-link[data-step-link]', journey);
    let observer;
    const setStep = index => {
      if (!mobile.matches || !chapters[index]) return;
      links.forEach(link => {
        const current = Number(link.dataset.stepLink) === index;
        if (current) link.setAttribute('aria-current', 'step');
        else link.removeAttribute('aria-current');
        link.classList.toggle('is-active', current);
      });
      const label = $('.journey-current', journey);
      if (label) label.textContent = links.find(link => Number(link.dataset.stepLink) === index)?.textContent || '';
      journey.dataset.mobileStep = String(index);
    };
    const currentStep = () => {
      const left = rail.getBoundingClientRect().left;
      let current = 0;
      let closest = Infinity;
      chapters.forEach((chapter, index) => {
        const distance = Math.abs(chapter.getBoundingClientRect().left - left);
        if (distance < closest) { closest = distance; current = index; }
      });
      return current;
    };
    const goTo = (index, behavior = 'smooth') => {
      if (!mobile.matches || !chapters[index]) return;
      const target = chapters[index].getBoundingClientRect().left - chapters[0].getBoundingClientRect().left;
      const reduced = document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
      rail.scrollTo({ left: target, behavior: reduced ? 'instant' : behavior });
      setStep(index);
    };
    links.forEach(link => link.addEventListener('click', event => {
      if (!mobile.matches || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      goTo(Number(link.dataset.stepLink));
      history.replaceState(history.state, '', link.hash);
    }));
    const followHash = () => {
      const index = chapters.findIndex(chapter => `#${chapter.id}` === location.hash);
      if (index >= 0) goTo(index, 'instant');
    };
    const observe = () => {
      observer?.disconnect();
      if (!mobile.matches) return;
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(() => setStep(currentStep()), { root: rail, threshold: [0.35, 0.55, 0.75] });
        chapters.forEach(chapter => observer.observe(chapter));
      }
      requestAnimationFrame(() => { if (mobile.matches) { setStep(currentStep()); followHash(); } });
    };
    mobile.addEventListener('change', observe);
    rail.addEventListener('scrollend', () => setStep(currentStep()));
    window.addEventListener('hashchange', followHash);
    observe();
  }

  const viewport = window.visualViewport;
  if (viewport) {
    const syncKeyboard = () => {
      const active = document.activeElement;
      const editing = active instanceof HTMLElement && (active.matches('input:not([type="button"]):not([type="submit"]), textarea') || active.isContentEditable);
      const obscured = viewport.scale <= 1.01 && window.innerHeight - viewport.height > 120;
      document.body.classList.toggle('app-keyboard-open', Boolean(mobile.matches && editing && obscured));
    };
    viewport.addEventListener('resize', syncKeyboard);
    document.addEventListener('focusin', syncKeyboard);
    document.addEventListener('focusout', () => requestAnimationFrame(syncKeyboard));
    mobile.addEventListener('change', syncKeyboard);
  }
}

if (typeof document !== 'undefined') initMobileApp();
