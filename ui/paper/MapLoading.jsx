import React, { useId, useLayoutEffect, useRef } from 'react';

const colors = [
  ['#a9eb86', '#55bf54', '#36a960'],
  ['#80db9b', '#21a979', '#1b9164'],
  ['#ceef93', '#83d263', '#6db859'],
];

function ease(time, from, to) {
  const progress = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return (1 - Math.cos(Math.PI * progress)) / 2;
}

export function MapLoading() {
  const id = useId();
  const sheet = useRef(null);
  const pin = useRef(null);
  const shadow = useRef(null);
  useLayoutEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    function draw(time) {
      const open = ease(time, 0, .36) - ease(time, .72, 1);
      const mark = ease(time, .26, .45) - ease(time, .59, .75);
      const width = 6 + 16 * open;
      const rise = 13 - 7 * open;
      // Adjacent panels share an edge throughout the fold.
      Array.from(sheet.current.children).forEach((panel, i) => {
        const slope = (i === 1 ? rise : -rise) / 22;
        panel.setAttribute('transform', `matrix(${width / 22} ${slope} 0 1 ${(i - 1) * width} ${6 - 5 * mark})`);
      });
      pin.current.setAttribute('transform', `translate(5 ${3 - 6 * mark}) scale(${.85 * mark})`);
      shadow.current.setAttribute('rx', 15 + 24 * open);
      shadow.current.setAttribute('ry', (15 + 24 * open) * .14);
    }
    function start() {
      cancelAnimationFrame(frame);
      if (motion.matches) return draw(.5);
      const startTime = performance.now();
      function tick(now) {
        draw(((now - startTime) % 3500) / 3500);
        frame = requestAnimationFrame(tick);
      }
      tick(startTime);
    }
    start();
    motion.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', start);
    };
  }, []);
  return <div className="pd-map-loading" role="status" aria-label="Загружаем карту">
    <svg width="96" height="96" viewBox="-48 -48 96 96" aria-hidden="true">
      <defs>
        {colors.map(([light, dark], i) => <linearGradient key={light} id={id + i} x2="100%" y2="100%">
          <stop stopColor={light} /><stop offset="1" stopColor={dark} />
        </linearGradient>)}
      </defs>
      <ellipse ref={shadow} cy="29" fill="#239550" opacity=".09" />
      <g ref={sheet}>
        {colors.map(([, , edge], i) => <g key={edge}>
          <rect x="-11" y="-16" width="22" height="35" fill={edge} />
          <rect x="-11" y="-18" width="22" height="35" fill={`url(#${id}${i})`} />
          <path d={['M-11 5H11 M-3 5V17', 'M-11 5H11 M5 -18V5', 'M-11 5H11 M5 5V17'][i]}
            fill="none" stroke="white" strokeWidth="2" opacity=".72" />
        </g>)}
      </g>
      <g ref={pin}>
        <path d="M0 0C-2 -1 -14 -12 -14 -21A14 14 0 1 1 14 -21C14 -12 2 -1 0 0Z"
          fill={`url(#${id}1)`} stroke="#159252" strokeWidth="1.5" paintOrder="stroke" />
        <circle cy="-21" r="5.4" fill="white" />
      </g>
    </svg>
  </div>;
}
