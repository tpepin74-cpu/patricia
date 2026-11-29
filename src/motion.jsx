/**
 * Patricia Lustre — Motion V4.
 * React owns no editorial markup: every page remains readable without JS.
 * Scroll is native. Only transforms, opacity, clipping and accessibility states
 * are enhanced; reduced motion always takes priority over the visitor setting.
 * Official APIs checked: https://motion.dev/docs/react-use-scroll
 * https://motion.dev/docs/react-use-in-view
 * https://motion.dev/docs/react-use-reduced-motion
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EncounterExperience } from './curatorial-motion.jsx';
import { ArtworkRoomFocus, ArtworkRoomStatement } from './artwork-room-motion.jsx';
import {
  animateMini,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

const EASE = [0.16, 1, 0.3, 1];
const STORAGE_KEY = 'patricia-motion';
const CHAPTER_NAMES = ['Observer', 'Peindre', 'Rencontrer'];
const CHAPTER_STOPS = [0.06, 0.5, 0.94];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const number = (value, fallback = 0) => Number.isFinite(parseFloat(value)) ? parseFloat(value) : fallback;
const styles = (element, properties) => Object.fromEntries(properties.map(property => [property, element.style[property]]));
const restoreAttribute = (element, name, value) => value === null ? element.removeAttribute(name) : element.setAttribute(name, value);
const easeBetween = (start, end, value) => {
  const p = clamp((value - start) / (end - start));
  return p * p * (3 - 2 * p);
};

function readVisitorMotion() {
  try { return window.localStorage.getItem(STORAGE_KEY) === 'reduced'; }
  catch { return false; }
}

function useMediaQuery(query, initialValue) {
  const [matches, setMatches] = useState(() => initialValue ?? window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    window.addEventListener('pageshow', update);
    return () => {
      media.removeEventListener('change', update);
      window.removeEventListener('pageshow', update);
    };
  }, [query]);
  return matches;
}

function useDocumentVisible() {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    const hide = () => setVisible(false);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', update);
    };
  }, []);
  return visible;
}

function useMotionPreference() {
  const initialSystemPreference = useReducedMotion();
  // Listen explicitly: Motion's hook is not reactive in every released build.
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)', initialSystemPreference);
  const [visitorReduced, setVisitorReduced] = useState(readVisitorMotion);
  const toggle = useCallback(() => {
    if (systemReduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = !visitorReduced;
    setVisitorReduced(next);
    try { window.localStorage.setItem(STORAGE_KEY, next ? 'reduced' : 'full'); }
    catch { /* The preference still works for this visit when storage is blocked. */ }
  }, [systemReduced, visitorReduced]);
  useEffect(() => {
    const syncStorage = event => {
      if (event.key === STORAGE_KEY || event.key === null) setVisitorReduced(readVisitorMotion());
    };
    const syncPage = event => {
      if (event.persisted) setVisitorReduced(readVisitorMotion());
    };
    window.addEventListener('storage', syncStorage);
    window.addEventListener('pageshow', syncPage);
    return () => {
      window.removeEventListener('storage', syncStorage);
      window.removeEventListener('pageshow', syncPage);
    };
  }, []);
  return { reduced: systemReduced || visitorReduced, systemReduced, toggle };
}

function MotionToggle({ reduced, systemReduced, toggle }) {
  const controls = useMemo(() => [...document.querySelectorAll('.motion-toggle')].map(element => ({
    element,
    text: element.textContent,
    disabled: element.disabled,
    pressed: element.getAttribute('aria-pressed'),
  })), []);
  useLayoutEffect(() => {
    controls.forEach(({ element }) => {
      element.disabled = systemReduced;
      element.setAttribute('aria-pressed', String(reduced));
      element.textContent = systemReduced ? 'Animations réduites' : reduced ? 'Rétablir les animations' : 'Réduire les animations';
    });
  }, [controls, reduced, systemReduced]);
  useEffect(() => {
    controls.forEach(({ element }) => element.addEventListener('click', toggle));
    return () => controls.forEach(({ element }) => element.removeEventListener('click', toggle));
  }, [controls, toggle]);
  useEffect(() => () => {
    controls.forEach(({ element, text, disabled, pressed }) => {
      element.textContent = text;
      element.disabled = disabled;
      restoreAttribute(element, 'aria-pressed', pressed);
    });
  }, [controls]);
  return null;
}

function Progress({ reduced, documentVisible }) {
  const element = useMemo(() => document.querySelector('.motion-progress'), []);
  const saved = useRef(element ? styles(element, ['transform', 'scale', 'transformOrigin', 'opacity']) : null);
  const { scrollYProgress } = useScroll({ trackContentSize: true });
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.35 });
  const render = useCallback(value => {
    if (!element || reduced || !documentVisible) return;
    element.style.transformOrigin = '0% 50%';
    // Neutralise an initial CSS individual scale before applying scaleX.
    element.style.scale = '1 1';
    element.style.transform = `scaleX(${clamp(value).toFixed(5)})`;
  }, [element, reduced, documentVisible]);
  useMotionValueEvent(progress, 'change', render);
  useLayoutEffect(() => {
    if (!element) return;
    element.style.opacity = reduced ? '0' : saved.current.opacity;
    render(progress.get());
  }, [element, reduced, documentVisible, progress, render]);
  useEffect(() => () => { if (element) Object.assign(element.style, saved.current); }, [element]);
  return null;
}

function Reveal({ element, index, reduced, mobile, documentVisible }) {
  const target = useRef(element);
  const inView = useInView(target, { once: true, amount: 0, margin: '0px 0px -4% 0px' });
  const completed = useRef(false);
  const animation = useRef(null);
  const generation = useRef(0);
  const saved = useRef(styles(element, ['opacity', 'transform', 'clipPath', 'willChange']));
  const restore = useCallback(() => Object.assign(element.style, saved.current), [element]);
  const cancelAnimation = useCallback(() => {
    ++generation.current;
    const current = animation.current;
    animation.current = null;
    // Cancel removes the WAAPI effect without committing its current opacity.
    // stop() in the full DOM renderer also schedules a MotionValue style write,
    // which can otherwise run after our synchronous reduced-motion restore.
    current?.cancel();
  }, []);
  const showImmediately = useCallback(() => {
    completed.current = true;
    cancelAnimation();
    restore();
    element.dataset.motionRevealed = 'true';
  }, [element, restore, cancelAnimation]);
  useLayoutEffect(() => {
    if (reduced) { showImmediately(); return; }
    if (!completed.current && element.getBoundingClientRect().top >= window.innerHeight && !element.hidden) {
      element.style.opacity = '0';
    }
    return restore;
  }, [element, reduced, restore, showImmediately]);
  useEffect(() => {
    // Tabbing into a card must reveal it before focus can become invisible.
    element.addEventListener('focusin', showImmediately);
    window.addEventListener('beforeprint', showImmediately);
    return () => {
      element.removeEventListener('focusin', showImmediately);
      window.removeEventListener('beforeprint', showImmediately);
    };
  }, [element, showImmediately]);
  useEffect(() => {
    if (reduced || completed.current || !inView || !documentVisible) return;
    completed.current = true;
    const run = ++generation.current;
    const mode = element.dataset.reveal || 'up';
    const computed = getComputedStyle(element).transform;
    const base = computed === 'none' ? '' : computed;
    const keyframes = { opacity: [mode === 'line' ? 0.15 : 0, 1] };
    const hasParallax = element.matches('[data-parallax], [data-parallax-scale]');
    if (mode !== 'fade' && !hasParallax) {
      const shift = mode === 'line' ? `${mobile ? 75 : 110}%` : `${mobile ? 24 : 58}px`;
      keyframes.transform = [`translate3d(0,${shift},0) ${base}`, base || 'none'];
    }
    if (mode === 'image' || (mode === 'line' && !element.parentElement?.classList.contains('reveal-line'))) {
      keyframes.clipPath = ['inset(0% 0% 100% 0%)', 'inset(0% 0% 0% 0%)'];
    }
    const delay = clamp(number(element.dataset.delay, (index % 3) * 0.085), 0, 0.6);
    element.style.willChange = mode === 'image' ? 'opacity, transform, clip-path' : 'opacity, transform';
    // Mini uses native CSS animations directly, with no deferred styleEffect
    // renderer left attached to the static HTML after an entrance is cancelled.
    const current = animateMini(element, keyframes, {
      duration: mobile ? 0.72 : mode === 'image' ? 1.25 : mode === 'line' ? 1.08 : 0.95,
      delay,
      ease: EASE,
    });
    animation.current = current;
    current.then(() => {
      if (generation.current !== run || animation.current !== current) return;
      animation.current = null;
      restore();
      element.dataset.motionRevealed = 'true';
    });
    return () => {
      if (animation.current === current) {
        cancelAnimation();
        restore();
      }
    };
  }, [element, index, reduced, mobile, inView, documentVisible, restore, cancelAnimation]);
  useEffect(() => () => { cancelAnimation(); restore(); }, [restore, cancelAnimation]);
  return null;
}

function discoverParallax() {
  const groups = new Map();
  document.querySelectorAll('[data-parallax], [data-parallax-scale]').forEach(element => {
    if (element.closest('[data-journey]')) return;
    const scene = element.closest('[data-motion-scene]') || element.closest('section') || element.parentElement;
    if (!groups.has(scene)) groups.set(scene, { element: scene, layers: [] });
    groups.get(scene).layers.push(element);
  });
  return [...groups.values()];
}

function ParallaxLayer({ element, progress, active, reduced, mobile }) {
  const saved = useRef(styles(element, ['translate', 'scale', 'willChange']));
  const travel = clamp(number(element.dataset.parallax, 0), -160, 160);
  // On mobile, the maximum displacement from the resting position is 15px.
  const distance = mobile ? clamp(travel * 0.25, -30, 30) : travel;
  const zoom = clamp(number(element.dataset.parallaxScale, 1), 1, mobile ? 1.025 : 1.15);
  const frame = useTransform(progress, value => ({ y: (0.5 - clamp(value)) * distance, scale: 1 + (zoom - 1) * clamp(value) }));
  const restore = useCallback(() => {
    Object.assign(element.style, saved.current);
    delete element.dataset.motionActive;
  }, [element]);
  const render = useCallback(value => {
    if (!active || reduced) return;
    element.style.translate = `0 ${value.y.toFixed(2)}px`;
    element.style.scale = value.scale.toFixed(4);
    element.dataset.motionActive = 'true';
  }, [element, active, reduced]);
  useMotionValueEvent(frame, 'change', render);
  useLayoutEffect(() => {
    if (reduced) { restore(); return; }
    element.style.willChange = active ? 'translate, scale' : saved.current.willChange;
    render(frame.get());
  }, [element, active, reduced, mobile, frame, render, restore]);
  useEffect(() => restore, [restore]);
  return null;
}

function ParallaxScene({ scene, reduced, mobile, documentVisible }) {
  const target = useRef(scene.element);
  const inView = useInView(target, { amount: 0 });
  const { scrollYProgress } = useScroll({ target, offset: ['start end', 'end start'], trackContentSize: true });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.35, restDelta: 0.0005 });
  const active = inView && documentVisible;
  return <>{scene.layers.map((element, index) => <ParallaxLayer key={index} {...{element, progress, active, reduced, mobile}} />)}</>;
}

function CreationJourney({ element, reduced, desktop, documentVisible }) {
  const target = useRef(element);
  const inView = useInView(target, { amount: 0 });
  const { scrollYProgress } = useScroll({ target, offset: ['start start', 'end end'], trackContentSize: true });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4, restDelta: 0.0005 });
  const state = useMemo(() => {
    const chapters = [...element.querySelectorAll('.journey-chapter[data-journey-step]')]
      .sort((a, b) => number(a.dataset.journeyStep) - number(b.dataset.journeyStep))
      .map(chapter => {
        const media = chapter.querySelector('.journey-media');
        const image = media?.matches('img, video') ? media : media?.querySelector('img, video');
        const copy = chapter.querySelector('.journey-copy');
        return {
          element: chapter, image, copy,
          style: styles(chapter, ['opacity', 'visibility', 'pointerEvents', 'zIndex']),
          ariaHidden: chapter.getAttribute('aria-hidden'),
          inert: chapter.getAttribute('inert'),
          imageStyle: image ? styles(image, ['scale', 'willChange']) : null,
          copyStyle: copy ? styles(copy, ['translate', 'willChange']) : null,
        };
      });
    const links = [...element.querySelectorAll('.journey-step-link[data-step-link]')].map(link => ({
      element: link, step: number(link.dataset.stepLink, -1),
      current: link.getAttribute('aria-current'), active: link.classList.contains('is-active'),
    }));
    const line = element.querySelector('.journey-line');
    const current = element.querySelector('.journey-current');
    return {
      chapters, links, line, current,
      lineStyle: line ? styles(line, ['scale', 'transform', 'transformOrigin']) : null,
      currentText: current?.textContent,
      enhanced: element.classList.contains('journey-enhanced'),
      tabIndex: element.getAttribute('tabindex'),
    };
  }, [element]);
  const enabled = desktop && !reduced && state.chapters.length === 3;
  const active = inView && documentVisible;
  const activeIndex = useRef(-1);
  const initialHashHandled = useRef(false);
  const restore = useCallback(() => {
    element.classList.toggle('journey-enhanced', state.enhanced);
    restoreAttribute(element, 'tabindex', state.tabIndex);
    delete element.dataset.journeyActive;
    state.chapters.forEach(chapter => {
      Object.assign(chapter.element.style, chapter.style);
      restoreAttribute(chapter.element, 'aria-hidden', chapter.ariaHidden);
      restoreAttribute(chapter.element, 'inert', chapter.inert);
      if (chapter.image) Object.assign(chapter.image.style, chapter.imageStyle);
      if (chapter.copy) Object.assign(chapter.copy.style, chapter.copyStyle);
    });
    state.links.forEach(link => {
      restoreAttribute(link.element, 'aria-current', link.current);
      link.element.classList.toggle('is-active', link.active);
    });
    if (state.line) Object.assign(state.line.style, state.lineStyle);
    if (state.current) state.current.textContent = state.currentText;
    activeIndex.current = -1;
  }, [element, state]);
  const render = useCallback((value, force = false) => {
    if (!enabled || (!active && !force)) return;
    const p = clamp(value);
    const first = easeBetween(0.26, 0.4, p);
    const second = easeBetween(0.6, 0.74, p);
    const weights = [1 - first, first * (1 - second), second];
    const translations = [-24 * first, 28 * (1 - first) - 24 * second, 28 * (1 - second)];
    const next = p < 0.33 ? 0 : p < 0.67 ? 1 : 2;
    if (activeIndex.current !== next) {
      // Focus in the common chapter navigation stays exactly where it is.
      // Focus inside an outgoing chapter moves to a visible navigation link.
      const focusedChapter = state.chapters.findIndex(chapter => chapter.element.contains(document.activeElement));
      if (focusedChapter >= 0 && focusedChapter !== next) {
        const destination = state.links.find(link => link.step === next)?.element || element;
        if (destination === element && !element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
        destination.focus({ preventScroll: true });
      }
      state.chapters.forEach((chapter, index) => {
        chapter.element.setAttribute('aria-hidden', String(index !== next));
        chapter.element.toggleAttribute('inert', index !== next);
      });
      state.links.forEach(link => {
        const selected = link.step === next;
        if (selected) link.element.setAttribute('aria-current', 'step');
        else link.element.removeAttribute('aria-current');
        link.element.classList.toggle('is-active', selected);
      });
      if (state.current) state.current.textContent = CHAPTER_NAMES[next];
      element.dataset.journeyActive = String(next);
      activeIndex.current = next;
    }
    state.chapters.forEach((chapter, index) => {
      const weight = weights[index];
      chapter.element.style.opacity = weight.toFixed(4);
      chapter.element.style.visibility = weight > 0.001 ? 'visible' : 'hidden';
      chapter.element.style.pointerEvents = index === next ? 'auto' : 'none';
      chapter.element.style.zIndex = String(index + 1);
      if (chapter.copy) chapter.copy.style.translate = `0 ${translations[index].toFixed(2)}px`;
      if (chapter.image) {
        const ranges = [[0, 0.4], [0.26, 0.74], [0.6, 1]];
        const local = clamp((p - ranges[index][0]) / (ranges[index][1] - ranges[index][0]));
        chapter.image.style.scale = (1.015 + local * 0.04).toFixed(4);
      }
    });
    if (state.line) {
      state.line.style.transformOrigin = '0% 50%';
      state.line.style.scale = '1 1';
      state.line.style.transform = `scaleX(${p.toFixed(5)})`;
    }
  }, [element, enabled, active, state]);
  useMotionValueEvent(progress, 'change', render);
  const scrollToStep = useCallback((step, behavior = 'smooth') => {
    const position = CHAPTER_STOPS[step];
    if (position === undefined) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    const distance = Math.max(0, element.offsetHeight - window.innerHeight);
    window.scrollTo({ top: top + distance * position, behavior });
  }, [element]);
  useLayoutEffect(() => {
    if (!enabled) { restore(); return; }
    element.classList.add('journey-enhanced');
    const rect = element.getBoundingClientRect();
    const measured = clamp(-rect.top / Math.max(1, element.offsetHeight - window.innerHeight));
    progress.jump(measured);
    render(measured, true);
    return restore;
  }, [enabled, element, progress, restore]);
  useLayoutEffect(() => {
    if (!enabled) return;
    state.chapters.forEach(chapter => {
      if (chapter.image) chapter.image.style.willChange = active ? 'scale' : chapter.imageStyle.willChange;
      if (chapter.copy) chapter.copy.style.willChange = active ? 'translate' : chapter.copyStyle.willChange;
    });
    if (active) render(progress.get());
  }, [enabled, active, state, progress, render]);
  useEffect(() => {
    if (!enabled) return;
    const onClick = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = state.links.find(item => item.element === event.currentTarget);
      if (!link || CHAPTER_STOPS[link.step] === undefined) return;
      event.preventDefault();
      link.element.focus({ preventScroll: true });
      scrollToStep(link.step);
      if (link.element.hash) history.replaceState(history.state, '', link.element.hash);
    };
    const followHash = () => {
      const link = state.links.find(item => item.element.hash && item.element.hash === window.location.hash);
      if (link) scrollToStep(link.step, 'instant');
    };
    state.links.forEach(link => link.element.addEventListener('click', onClick));
    window.addEventListener('hashchange', followHash);
    let frame;
    if (!initialHashHandled.current) {
      initialHashHandled.current = true;
      frame = requestAnimationFrame(followHash);
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      state.links.forEach(link => link.element.removeEventListener('click', onClick));
      window.removeEventListener('hashchange', followHash);
    };
  }, [enabled, state, scrollToStep]);
  useEffect(() => restore, [restore]);
  return null;
}

function AmbientFilm({ element, reduced, mobile, documentVisible }) {
  const target = useRef(element);
  const near = useInView(target, { amount: 0, margin: '240px 0px 240px 0px' });
  const inView = useInView(target, { amount: 0.1 });
  const [intent, setIntent] = useState('auto');
  const [request, setRequest] = useState(0);
  const [playback, setPlayback] = useState(element.paused ? 'paused' : 'playing');
  const loadedSource = useRef('');
  const attempt = useRef(0);
  const saveData = navigator.connection?.saveData === true;
  const state = useMemo(() => {
    const scope = element.closest('[data-film], section') || element.parentElement;
    const button = [...document.querySelectorAll('.film-toggle')].find(candidate => element.id && candidate.getAttribute('aria-controls') === element.id)
      || scope.querySelector('.film-toggle');
    return {
      button,
      buttonText: button?.textContent,
      buttonPressed: button?.getAttribute('aria-pressed'),
      buttonDisabled: button?.disabled,
      playback: element.getAttribute('data-playback'),
      autoplay: element.autoplay,
      muted: element.muted,
      loop: element.loop,
      playsInline: element.playsInline,
      preload: element.getAttribute('preload'),
      src: element.getAttribute('src'),
    };
  }, [element]);
  const hasSource = Boolean(element.dataset.src || element.dataset.mobileSrc || state.src);
  const ensureSource = useCallback(() => {
    if (loadedSource.current) return true;
    const source = (mobile ? element.dataset.mobileSrc : '') || element.dataset.src || element.dataset.mobileSrc || state.src;
    if (!source) return false;
    loadedSource.current = source;
    element.preload = 'metadata';
    if (element.getAttribute('src') !== source) element.setAttribute('src', source);
    element.load();
    return true;
  }, [element, mobile, state]);
  useLayoutEffect(() => {
    element.autoplay = false;
    element.muted = true;
    element.loop = true;
    element.playsInline = true;
    if (!loadedSource.current) element.preload = 'none';
  }, [element]);
  useEffect(() => {
    const onPlaying = () => setPlayback('playing');
    const onPause = () => setPlayback('paused');
    const onWaiting = () => setPlayback('loading');
    const onError = () => setPlayback('error');
    const pause = () => element.pause();
    element.addEventListener('playing', onPlaying);
    element.addEventListener('pause', onPause);
    element.addEventListener('ended', onPause);
    element.addEventListener('waiting', onWaiting);
    element.addEventListener('error', onError);
    window.addEventListener('pagehide', pause);
    window.addEventListener('beforeprint', pause);
    return () => {
      element.removeEventListener('playing', onPlaying);
      element.removeEventListener('pause', onPause);
      element.removeEventListener('ended', onPause);
      element.removeEventListener('waiting', onWaiting);
      element.removeEventListener('error', onError);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('beforeprint', pause);
    };
  }, [element]);
  useEffect(() => {
    if (near && documentVisible && !reduced && !saveData) ensureSource();
  }, [near, documentVisible, reduced, saveData, ensureSource]);
  useEffect(() => {
    const allowed = inView && documentVisible && (intent === 'play' || (intent === 'auto' && !reduced && !saveData));
    const token = ++attempt.current;
    if (!allowed || !ensureSource()) { element.pause(); return; }
    let disposed = false;
    setPlayback('loading');
    Promise.resolve(element.play()).then(() => {
      // A newer request may already be playing; a stale promise must not pause it.
      if (disposed || token !== attempt.current) return;
      setPlayback(element.paused ? 'paused' : 'playing');
    }).catch(error => {
      if (!disposed && token === attempt.current && error?.name !== 'AbortError') {
        setPlayback(error?.name === 'NotAllowedError' ? 'blocked' : 'error');
      }
    });
    return () => { disposed = true; element.pause(); };
  }, [element, inView, documentVisible, intent, request, reduced, saveData, ensureSource]);
  useLayoutEffect(() => {
    element.dataset.playback = playback;
    const button = state.button;
    if (!button) return;
    button.disabled = !hasSource;
    button.setAttribute('aria-pressed', String(playback === 'playing'));
    button.textContent = playback === 'playing' ? 'Mettre le film en pause'
      : playback === 'loading' ? 'Chargement du film…'
      : playback === 'error' ? 'Réessayer le film' : 'Lire le film';
  }, [element, state, playback, hasSource]);
  useEffect(() => {
    if (!state.button) return;
    const onClick = () => {
      if (!element.paused) {
        setIntent('pause');
        element.pause();
        return;
      }
      if (playback === 'error') { loadedSource.current = ''; ensureSource(); }
      setIntent('play');
      setRequest(value => value + 1);
    };
    state.button.addEventListener('click', onClick);
    return () => state.button.removeEventListener('click', onClick);
  }, [element, state, playback, ensureSource]);
  useEffect(() => () => {
    ++attempt.current;
    element.pause();
    element.autoplay = state.autoplay;
    element.muted = state.muted;
    element.loop = state.loop;
    element.playsInline = state.playsInline;
    restoreAttribute(element, 'preload', state.preload);
    restoreAttribute(element, 'src', state.src);
    restoreAttribute(element, 'data-playback', state.playback);
    if (state.button) {
      state.button.textContent = state.buttonText;
      state.button.disabled = state.buttonDisabled;
      restoreAttribute(state.button, 'aria-pressed', state.buttonPressed);
    }
  }, [element, state]);
  return null;
}

function MotionEnhancement() {
  const preference = useMotionPreference();
  const { reduced } = preference;
  const desktop = useMediaQuery('(min-width: 801px)');
  const journeyDesktop = useMediaQuery('(min-width: 801px) and (min-height: 700px)');
  const mobile = !desktop;
  const documentVisible = useDocumentVisible();
  const scenes = useMemo(discoverParallax, []);
  const reveals = useMemo(() => [...document.querySelectorAll('[data-reveal]')].filter(element => !element.closest('[data-journey]')), []);
  const journeys = useMemo(() => [...document.querySelectorAll('[data-journey]')], []);
  const films = useMemo(() => [...document.querySelectorAll('video[data-ambient-video]')], []);
  const encounters = useMemo(() => [...document.querySelectorAll('[data-encounter]')], []);
  const artworkFocuses = useMemo(() => [...document.querySelectorAll('[data-artwork-focus]')], []);
  const artworkStatements = useMemo(() => [...document.querySelectorAll('[data-artwork-statement]')], []);
  const initialMotion = useRef(document.documentElement.getAttribute('data-motion'));
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    return () => restoreAttribute(document.documentElement, 'data-motion', initialMotion.current);
  }, [reduced]);
  return <>
    <MotionToggle {...preference} />
    <Progress {...{reduced, documentVisible}} />
    {artworkFocuses.map((element, index) => <ArtworkRoomFocus key={`artwork-focus-${index}`} {...{element, reduced, mobile, documentVisible}} />)}
    {artworkStatements.map((element, index) => <ArtworkRoomStatement key={`artwork-statement-${index}`} {...{element, reduced, documentVisible}} />)}
    {encounters.map((element, index) => <EncounterExperience key={`encounter-${index}`} {...{element, reduced, mobile, documentVisible}} />)}
    {scenes.map((scene, index) => <ParallaxScene key={`scene-${index}`} {...{scene, reduced, mobile, documentVisible}} />)}
    {reveals.map((element, index) => <Reveal key={`reveal-${index}`} {...{element, index, reduced, mobile, documentVisible}} />)}
    {journeys.map((element, index) => <CreationJourney key={`journey-${index}`} {...{element, reduced, documentVisible}} desktop={journeyDesktop} />)}
    {films.map((element, index) => <AmbientFilm key={`film-${index}`} {...{element, reduced, mobile, documentVisible}} />)}
  </>;
}

function start() {
  const mount = document.getElementById('motion-root');
  if (!mount || mount.dataset.mounted === 'true') return;
  mount.dataset.mounted = 'true';
  const root = createRoot(mount);
  root.render(<MotionEnhancement />);
  const onPageHide = event => {
    if (event.persisted) return;
    window.removeEventListener('pagehide', onPageHide);
    root.unmount();
  };
  window.addEventListener('pagehide', onPageHide);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
