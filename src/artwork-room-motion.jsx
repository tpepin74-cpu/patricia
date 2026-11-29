import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useInView, useMotionValueEvent, useScroll, useSpring } from 'framer-motion';

const clamp = (value, min=0, max=1) => Math.max(min, Math.min(max, value));
const ease = value => { const p=clamp(value); return p*p*(3-2*p); };

/** Focus a real coordinate in the existing reproduction, without distorting it. */
export function ArtworkRoomFocus({ element, reduced, mobile, documentVisible }) {
  const target = useRef(element);
  const inView = useInView(target, { amount:0, margin:'100px 0px 100px 0px' });
  const [tall,setTall] = useState(() => window.innerHeight >= (mobile ? 650 : 620));
  const { scrollYProgress } = useScroll({ target, offset:[mobile ? 'start start':'start 78px','end end'], trackContentSize:true });
  const progress = useSpring(scrollYProgress, { stiffness:140, damping:32, mass:.28, restDelta:.0001 });
  const scene = useMemo(() => ({ stage:element.querySelector('.room-focus-stage'), image:element.querySelector('.room-focus-image') }), [element]);
  const saved = useRef(Object.fromEntries(['width','height','transform','willChange'].map(key=>[key,scene.image.style[key]])));
  const geometry = useRef(null);
  const enabled = !reduced && tall;
  const active = inView && documentVisible;
  const render = useCallback((value, force=false) => {
    if (!enabled || (!active && !force) || !geometry.current) return;
    const {width,height,iw,ih}=geometry.current;
    const p=ease(value);
    const fx=clamp(Number(element.dataset.focusX)/100),fy=clamp(Number(element.dataset.focusY)/100);
    const maxZoom=clamp(Number(element.dataset.focusZoom)||1.8,1.2,mobile?1.85:2.1);
    const zoom=element.dataset.focusDirection==='out' ? maxZoom+(1.08-maxZoom)*p : 1.08+(maxZoom-1.08)*p;
    const scale=Math.max(width/iw,height/ih)*zoom;
    const x=clamp(width/2-iw*scale*fx, width-iw*scale, 0);
    const y=clamp(height/2-ih*scale*fy+(mobile?12:30)*(.5-p),height-ih*scale,0);
    scene.image.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(5)})`;
    element.dataset.focusProgress=clamp(value).toFixed(3);
  },[element,scene,enabled,active,mobile]);
  useMotionValueEvent(progress,'change',render);
  const restore = useCallback(() => {
    element.classList.remove('is-motion-ready');
    delete element.dataset.focusProgress;
    Object.assign(scene.image.style,saved.current);
    geometry.current=null;
  },[element,scene]);
  useEffect(()=>{
    const resize=()=>setTall(window.innerHeight >= (mobile?650:620));
    window.addEventListener('resize',resize,{passive:true});resize();
    return()=>window.removeEventListener('resize',resize);
  },[mobile]);
  useLayoutEffect(()=>{
    if(!enabled){restore();return;}
    element.classList.add('is-motion-ready');
    let raf=0;
    const measure=()=>{
      const iw=Number(scene.image.getAttribute('width')),ih=Number(scene.image.getAttribute('height'));
      if(!iw||!ih)return;
      geometry.current={width:scene.stage.clientWidth,height:scene.stage.clientHeight,iw,ih};
      scene.image.style.width=`${iw}px`;
      scene.image.style.height=`${ih}px`;
      render(progress.get(),true);
    };
    measure();
    const resize=new ResizeObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(measure);});
    resize.observe(scene.stage);
    return()=>{resize.disconnect();cancelAnimationFrame(raf);restore();};
  },[enabled,mobile,scene,element,progress,restore]);
  useLayoutEffect(()=>{
    scene.image.style.willChange=enabled&&active?'transform':saved.current.willChange;
    if(enabled&&active)render(progress.get(),true);
  },[enabled,active,scene,progress,render]);
  useEffect(()=>restore,[restore]);
  return null;
}

/** A readable sentence takes emphasis as it enters the viewport. */
export function ArtworkRoomStatement({ element, reduced, documentVisible }) {
  const target=useRef(element);
  const inView=useInView(target,{amount:0});
  const words=useMemo(()=>[...element.querySelectorAll('.room-statement-word')],[element]);
  const saved=useRef(words.map(word=>word.style.opacity));
  const {scrollYProgress}=useScroll({target,offset:['start 85%','end 45%'],trackContentSize:true});
  const progress=useSpring(scrollYProgress,{stiffness:150,damping:34,mass:.25});
  const restore=useCallback(()=>words.forEach((word,i)=>{word.style.opacity=saved.current[i];}),[words]);
  const render=useCallback(value=>{
    if(reduced||!inView||!documentVisible)return;
    words.forEach((word,i)=>{word.style.opacity=(.5+.5*ease((value*1.3-i/words.length)*words.length/2)).toFixed(3);});
  },[words,reduced,inView,documentVisible]);
  useMotionValueEvent(progress,'change',render);
  useLayoutEffect(()=>{if(reduced)restore();else render(progress.get());},[reduced,inView,documentVisible,progress,restore,render]);
  useEffect(()=>restore,[restore]);
  return null;
}
