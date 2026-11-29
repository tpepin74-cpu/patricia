import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useInView, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';

const clamp = value => Math.max(0, Math.min(1, value));
const fade = (start, end, value) => { const p = clamp((value - start) / (end - start)); return p * p * (3 - 2 * p); };

/** One real image moves from a close view of the eyes to the complete artwork.
 * No scroll interception, no simulated painting, no image alteration.
 * The static white composition is the reduced-motion and no-JS fallback.
 */
export function EncounterExperience({ element, reduced, mobile, documentVisible }) {
  const target = useRef(element);
  const inView = useInView(target, { amount: 0, margin: '80px 0px 80px 0px' });
  const [tall, setTall] = useState(() => window.innerHeight >= (mobile ? 720 : 640));
  const { scrollYProgress } = useScroll({ target, offset: ['start start', 'end end'], trackContentSize: true });
  const smooth = useSpring(scrollYProgress, { stiffness: 145, damping: 33, mass: .32, restDelta: .0001 });
  const timeline = useTransform(smooth, value => {
    const p = clamp(value);
    return { p, retreat: fade(.02, .68, p), first: 1 - fade(.035, .24, p), last: fade(.56, .78, p), shade: 1 - fade(.04, .42, p), note: 1 - fade(.2, .42, p) };
  });
  const scene = useMemo(() => ({
    stage: element.querySelector('.encounter-stage'),
    artwork: element.querySelector('.encounter-art'),
    first: element.querySelector('.encounter-first'),
    last: element.querySelector('.encounter-last'),
    shade: element.querySelector('.encounter-shade'),
    line: element.querySelector('.encounter-track > span'),
    note: element.querySelector('.encounter-crop-note'),
  }), [element]);
  const geometry = useRef(null);
  const enabled = !reduced && tall;
  const active = inView && documentVisible;
  const render = useCallback((state, force = false) => {
    if (!enabled || (!active && !force) || !geometry.current) return;
    const { width, height, initialScale, initialY } = geometry.current;
    const { p, retreat, first, last, shade, note } = state;
    const scale = initialScale + (1 - initialScale) * retreat;
    const x = mobile ? 0 : width * .185 * retreat;
    const finishY = mobile ? -Math.min(height * .16, 98) : -8;
    const y = initialY + (finishY - initialY) * retreat;
    scene.artwork.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(5)})`;
    scene.first.style.opacity = first.toFixed(4);
    scene.first.style.transform = `translate3d(0,${(-22 * (1 - first)).toFixed(2)}px,0)`;
    scene.first.style.visibility = first > .005 ? 'visible' : 'hidden';
    scene.shade.style.opacity = shade.toFixed(4);
    scene.last.style.opacity = last.toFixed(4);
    scene.last.style.visibility = last > .005 ? 'visible' : 'hidden';
    scene.note.style.opacity = note.toFixed(4);
    scene.line.style.transform = `scaleX(${p.toFixed(4)})`;
    const finalVisible = last > .2;
    scene.first.toggleAttribute('inert', first < .1);
    scene.last.toggleAttribute('inert', !finalVisible);
    // Only transfer focus when the visitor is already inside the outgoing text.
    if (first < .1 && scene.first.contains(document.activeElement)) {
      scene.artwork.focus({ preventScroll: true });
    }
    if (!finalVisible && scene.last.contains(document.activeElement)) {
      scene.artwork.focus({ preventScroll: true });
    }
    element.dataset.encounterPhase = p > .42 ? 'full' : 'detail';
  }, [enabled, active, mobile, element, scene]);
  useMotionValueEvent(timeline, 'change', render);
  const restore = useCallback(() => {
    element.classList.remove('encounter-ready');
    delete element.dataset.encounterPhase;
    Object.values(scene).forEach(node => {
      if (!node) return;
      node.style.removeProperty('opacity');
      node.style.removeProperty('transform');
      node.style.removeProperty('visibility');
      node.style.removeProperty('will-change');
      node.removeAttribute('inert');
    });
    geometry.current = null;
  }, [element, scene]);
  useEffect(() => {
    const onResize = () => setTall(window.innerHeight >= (mobile ? 720 : 640));
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [mobile]);
  useLayoutEffect(() => {
    if (!enabled) { restore(); return; }
    element.classList.add('encounter-ready');
    let raf = 0;
    const measure = () => {
      const width = scene.stage.clientWidth;
      const height = scene.stage.clientHeight;
      const artworkWidth = scene.artwork.offsetWidth;
      const artworkHeight = artworkWidth * 1179 / 1200;
      // Include the downward eye-line offset in cover sizing, so a tall phone
      // never exposes a white strip above the enlarged canvas.
      const initialScale = Math.max(width / artworkWidth, height / (artworkHeight * .84)) * 1.025;
      geometry.current = { width, height, initialScale, initialY: .08 * artworkHeight * initialScale };
      const p = clamp(-element.getBoundingClientRect().top / Math.max(1, element.offsetHeight - window.innerHeight));
      smooth.jump(p);
      render({ p, retreat: fade(.02,.68,p), first: 1-fade(.035,.24,p), last:fade(.56,.78,p), shade:1-fade(.04,.42,p), note:1-fade(.2,.42,p) }, true);
    };
    measure();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    observer.observe(scene.stage);
    observer.observe(scene.artwork);
    return () => { observer.disconnect(); cancelAnimationFrame(raf); restore(); };
  }, [enabled, mobile, element, scene, smooth, restore]);
  useLayoutEffect(() => {
    if (!enabled) return;
    scene.artwork.style.willChange = active ? 'transform' : 'auto';
    if (active) render(timeline.get(), true);
  }, [enabled, active, scene, timeline, render]);
  useEffect(() => restore, [restore]);
  return null;
}
