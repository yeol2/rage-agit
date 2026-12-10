'use client';

import { useEffect, useRef } from 'react';

// 시상대 위로 폭죽이 터진다(2026-12-10). 들어오자마자 세 발, 그 뒤로는 1.4~2.6초마다 한 발씩.
// 캔버스 하나에 점만 그려서 가볍다. 움직임 줄이기를 켠 사람에겐 안 터뜨린다.
const COLORS = ['#FFE04D', '#FFF6C8', '#FF9233', '#6FF0B8', '#FF7A66', '#C99BFF'];
const GRAVITY = 0.045;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export function Fireworks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const particles: Particle[] = [];
    const burst = () => {
      const x = width * (0.15 + Math.random() * 0.7);
      const y = height * (0.12 + Math.random() * 0.35);
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const count = 70;
      const speed = 2.2 + Math.random() * 1.4;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.1;
        const v = speed * (0.55 + Math.random() * 0.45);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v,
          life: 1,
          // 몇 개는 흰 반짝이로 섞는다.
          color: Math.random() < 0.15 ? '#FFFFFF' : color,
        });
      }
    };

    // 움직임은 60fps 한 프레임(16.7ms)을 1로 잡고 실제 흐른 시간만큼 곱한다 — 144·300Hz 모니터에서
    // 프레임 수로 세면 폭죽이 몇 배 빨리 사라진다.
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const step = Math.min((now - last) / (1000 / 60), 3);
      last = now;
      const drag = Math.pow(0.985, step);
      ctx.clearRect(0, 0, width, height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= drag;
        p.vy = p.vy * drag + GRAVITY * step;
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.life -= 0.012 * step;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.4 + p.life * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const timers: number[] = [];
    [0, 350, 750].forEach((delay) => timers.push(window.setTimeout(burst, delay)));
    let next = 0;
    const schedule = () => {
      next = window.setTimeout(() => {
        // 다른 탭에 가 있는 동안엔 쌓아두지 않는다.
        if (!document.hidden) burst();
        schedule();
      }, 1400 + Math.random() * 1200);
    };
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      clearTimeout(next);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
