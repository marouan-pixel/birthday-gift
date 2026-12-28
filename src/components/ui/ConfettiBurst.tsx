"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  kind: "rect" | "heart" | "dot";
  life: number;
};

const COLORS = ["#D94F55", "#F4A58C", "#D9B875", "#A92D42", "#F7B6A5", "#FFFFFF"];

/**
 * Lightweight one-shot confetti (hearts, gold foil, dots).
 * Runs a single rAF loop, caps particle count, and cleans up on unmount.
 */
export function ConfettiBurst({
  fire = 0,
  intensity = 1,
}: {
  /** Increment to trigger a burst */
  fire?: number;
  intensity?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (fire === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const total = Math.round(70 * intensity);
    const w = rect.width;
    const h = rect.height;
    const spawn: Particle[] = [];
    for (let i = 0; i < total; i++) {
      const fromLeft = i % 2 === 0;
      const angle = (fromLeft ? -1 : 1) * (Math.PI / 3.4) + (Math.random() - 0.5) * 0.7;
      const speed = 5 + Math.random() * 7;
      spawn.push({
        x: fromLeft ? w * 0.12 : w * 0.88,
        y: h * 0.72,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: -Math.abs(Math.sin(angle) * speed),
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        size: 6 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        kind: i % 5 === 0 ? "heart" : i % 3 === 0 ? "dot" : "rect",
        life: 1,
      });
    }
    particlesRef.current.push(...spawn);

    const drawHeart = (ctx: CanvasRenderingContext2D, s: number) => {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.bezierCurveTo(-s, -s * 0.5, -s * 0.5, -s, 0, -s * 0.35);
      ctx.bezierCurveTo(s * 0.5, -s, s, -s * 0.5, 0, s * 0.3);
      ctx.fill();
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.vy += 0.16; // gravity
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= 0.006;
        if (p.life <= 0 || p.y > h + 40) {
          list.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === "heart") {
          drawHeart(ctx, p.size);
        } else if (p.kind === "dot") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }
      if (list.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) rafRef.current = requestAnimationFrame(tick);
    else {
      // Loop already running — just let the new particles join it.
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      particlesRef.current = [];
    };
  }, [fire, intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
