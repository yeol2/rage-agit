'use client';

import { useEffect, useRef } from 'react';

// 시상대 뒤 폭죽(2026-12-10). 아래에서 불꽃이 올라가 터진다 — 한 번에 3~5곳(왼쪽·가운데·오른쪽에
// 고루), 모양은 다섯 가지(구·여러 색·고리·버들·반짝이)를 섞는다. 그 사이엔 금빛 먼지가 천천히
// 떠오른다. 캔버스 하나에 그려서 가볍고, 움직임 줄이기를 켠 사람에겐 아무것도 안 그린다.
const PALETTES = [
  ['#FFE04D', '#FFF6C8'],
  ['#FF9233', '#FFD08A'],
  ['#6FF0B8', '#D4FFF0'],
  ['#FF7A66', '#FFC2B8'],
  ['#C99BFF', '#EBDDFF'],
  ['#5FC8FF', '#D2F0FF'],
  ['#FF6FB5', '#FFD0E8'],
];
const RAINBOW = ['#FFE04D', '#FF9233', '#FF7A66', '#FF6FB5', '#C99BFF', '#5FC8FF', '#6FF0B8'];
type Shape = 'peony' | 'multi' | 'ring' | 'willow' | 'crackle';
const SHAPES: Shape[] = ['peony', 'multi', 'ring', 'willow', 'crackle'];

// 60fps 한 프레임을 1로 잡은 값들. 실제 흐른 시간만큼 곱해서 주사율과 상관없이 같은 속도로 움직인다.
const GRAVITY = 0.05;

interface Spark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  drag: number;
  gravity: number;
  color: string;
  width: number;
  flicker: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  shape: Shape;
  palette: string[];
}

interface Dust {
  x: number;
  y: number;
  vy: number;
  r: number;
  phase: number;
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function Fireworks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    // 폰처럼 좁은 칸에선 폭죽 크기를 줄인다.
    let scale = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      scale = Math.max(0.55, Math.min(1, width / 800));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const sparks: Spark[] = [];
    const rockets: Rocket[] = [];
    const dust: Dust[] = Array.from({ length: 36 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 0.15 + Math.random() * 0.3,
      r: 0.8 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));

    const spark = (x: number, y: number, vx: number, vy: number, extra: Partial<Spark>): Spark => ({
      x,
      y,
      px: x,
      py: y,
      vx,
      vy,
      life: 1,
      decay: 0.011,
      drag: 0.965,
      gravity: GRAVITY,
      color: '#FFFFFF',
      width: 2.2,
      flicker: false,
      ...extra,
    });

    const explode = (r: Rocket) => {
      const [main, light] = r.palette;
      const power = (5 + Math.random() * 2) * scale;
      const count = r.shape === 'ring' ? 90 : r.shape === 'willow' ? 110 : 150;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.08;
        let v = power * (r.shape === 'ring' ? 0.95 + Math.random() * 0.05 : 0.35 + Math.random() * 0.65);
        let extra: Partial<Spark> = { color: Math.random() < 0.25 ? light : main };
        if (r.shape === 'multi') extra = { color: pick(RAINBOW) };
        if (r.shape === 'willow') {
          v *= 0.8;
          extra = { color: Math.random() < 0.3 ? '#FFF6C8' : '#FFC94D', decay: 0.0065, drag: 0.955, gravity: 0.035, width: 1.6 };
        }
        if (r.shape === 'crackle') extra = { color: Math.random() < 0.5 ? '#FFFFFF' : light, flicker: true, decay: 0.009, width: 1.8 };
        sparks.push(spark(r.x, r.y, Math.cos(angle) * v, Math.sin(angle) * v, extra));
      }
      // 고리 모양엔 가운데 작은 구를 하나 더 얹는다.
      if (r.shape === 'ring') {
        for (let i = 0; i < 40; i++) {
          const angle = Math.random() * Math.PI * 2;
          const v = power * 0.35 * Math.random();
          sparks.push(spark(r.x, r.y, Math.cos(angle) * v, Math.sin(angle) * v, { color: light }));
        }
      }
    };

    const launch = (xRatio: number) => {
      const x = width * xRatio;
      const targetY = height * (0.1 + Math.random() * 0.3);
      // 꼭대기(targetY)에서 거의 멈추도록 처음 속도를 맞춘다: v² = 2·g·거리.
      const vy = -Math.sqrt(2 * GRAVITY * (height - targetY)) * 1.05;
      rockets.push({ x, y: height, vy, targetY, shape: pick(SHAPES), palette: pick(PALETTES) });
    };

    // 한 번에 3~5발 — 화면을 칸으로 나눠 칸마다 한 발씩 쏴서 한쪽에 몰리지 않게.
    const volley = (count: number) => {
      const timers: number[] = [];
      for (let i = 0; i < count; i++) {
        const xRatio = (i + 0.2 + Math.random() * 0.6) / count;
        timers.push(window.setTimeout(() => launch(0.06 + xRatio * 0.88), Math.random() * 600));
      }
      return timers;
    };

    let frame = 0;
    let last = performance.now();
    let time = 0;
    const tick = (now: number) => {
      const step = Math.min((now - last) / (1000 / 60), 3);
      last = now;
      time += step;
      ctx.clearRect(0, 0, width, height);

      // 떠오르는 금빛 먼지
      for (const d of dust) {
        d.y -= d.vy * step;
        if (d.y < -4) {
          d.y = height + 4;
          d.x = Math.random() * width;
        }
        ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.05 + d.phase));
        ctx.fillStyle = '#FFE08A';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // 올라가는 불꽃 — 꼬리 불티를 흘리며 올라가다 꼭대기에서 터진다.
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += GRAVITY * step;
        r.y += r.vy * step;
        if (Math.random() < 0.6) {
          sparks.push(
            spark(r.x, r.y, (Math.random() - 0.5) * 0.4, Math.random() * 0.6, {
              color: '#FFD9A0',
              decay: 0.04,
              width: 1.4,
            }),
          );
        }
        if (r.vy >= -0.4 || r.y <= r.targetY) {
          explode(r);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const drag = Math.pow(s.drag, step);
        s.px = s.x;
        s.py = s.y;
        s.vx *= drag;
        s.vy = s.vy * drag + s.gravity * step;
        s.x += s.vx * step;
        s.y += s.vy * step;
        s.life -= s.decay * step;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        if (s.flicker && Math.random() < 0.35) continue;
        ctx.globalAlpha = Math.min(1, s.life * 1.3);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width * (0.5 + s.life * 0.5);
        // 지난 위치에서 지금 위치까지 선으로 — 움직임 방향으로 꼬리가 생긴다.
        ctx.beginPath();
        ctx.moveTo(s.px - s.vx * 1.5, s.py - s.vy * 1.5);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    let timers = volley(5);
    let next = 0;
    const schedule = () => {
      next = window.setTimeout(() => {
        // 다른 탭에 가 있는 동안엔 쌓아두지 않는다.
        if (!document.hidden) timers = timers.concat(volley(3 + Math.floor(Math.random() * 3)));
        schedule();
      }, 2200 + Math.random() * 1200);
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
