import React, { useEffect, useRef, useState } from 'react';

interface ParticleFlowCanvasProps {
  variant?: 'light-dots' | 'dark-starfield';
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  baseRadius: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
  alpha: number;
}

const LIGHT_COLORS = ['#2563EB', '#3B82F6', '#0F1115', '#EA580C', '#64748B'];
const DARK_COLORS = ['#60A5FA', '#3B82F6', '#F4F5F7', '#F59E0B', '#93C5FD'];

/**
 * Interactive particle / dot-flow field backed by requestAnimationFrame.
 * Gently ripples/repels near a fine pointer and degrades to static dots when
 * prefers-reduced-motion is enabled.
 */
export function ParticleFlowCanvas({
  variant = 'light-dots',
  className = '',
}: ParticleFlowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let lastFrameTime = 0;

    const palette = variant === 'dark-starfield' ? DARK_COLORS : LIGHT_COLORS;
    let particles: Particle[] = [];

    const buildParticles = () => {
      const area = Math.max(1, width * height);
      const targetCount =
        variant === 'dark-starfield'
          ? Math.min(85, Math.max(36, Math.floor(area / 14500)))
          : Math.min(72, Math.max(30, Math.floor(area / 16000)));

      const next: Particle[] = [];
      for (let i = 0; i < targetCount; i++) {
        next.push({
          x: Math.random() * width,
          y: Math.random() * height,
          baseRadius:
            variant === 'dark-starfield'
              ? 1 + Math.random() * 1.6
              : 1.2 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 0.28,
          vy: (Math.random() - 0.5) * 0.24,
          phase: Math.random() * Math.PI * 2,
          color: palette[i % palette.length],
          alpha:
            variant === 'dark-starfield'
              ? 0.25 + Math.random() * 0.55
              : 0.14 + Math.random() * 0.26,
        });
      }
      particles = next;
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildParticles();
    };

    resize();

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.baseRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    if (reducedMotion) {
      drawStatic();
      const ro = new ResizeObserver(() => {
        resize();
        drawStatic();
      });
      if (canvas.parentElement) ro.observe(canvas.parentElement);
      return () => ro.disconnect();
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (!finePointer) return;
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        pointerX = e.clientX - rect.left;
        pointerY = e.clientY - rect.top;
        pointerActive = true;
      } else {
        pointerActive = false;
      }
    };

    const handlePointerLeave = () => {
      pointerActive = false;
    };

    const host = canvas.parentElement;
    if (finePointer) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      host?.addEventListener('pointerleave', handlePointerLeave);
    }

    const ro = new ResizeObserver(resize);
    if (host) ro.observe(host);

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastFrameTime < 16) return;
      lastFrameTime = now;

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.00075;
      const influenceRadius = 135;

      for (const p of particles) {
        const flowX = Math.cos(t + p.phase) * 0.14;
        const flowY = Math.sin(t * 0.9 + p.phase) * 0.12;
        p.x += p.vx + flowX;
        p.y += p.vy + flowY;

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;

        let drawRadius = p.baseRadius;
        let drawAlpha = p.alpha;

        if (pointerActive) {
          const dx = p.x - pointerX;
          const dy = p.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.1 && dist < influenceRadius) {
            const strength = (1 - dist / influenceRadius) * 2.2;
            p.x += (dx / dist) * strength;
            p.y += (dy / dist) * strength;
            drawRadius = p.baseRadius * (1 + (1 - dist / influenceRadius) * 0.7);
            drawAlpha = Math.min(0.95, p.alpha + (1 - dist / influenceRadius) * 0.35);
          }
        }

        ctx.globalAlpha = drawAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, drawRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (variant === 'light-dots' || variant === 'dark-starfield') {
        const connectDist = 92;
        ctx.lineWidth = 0.6;
        for (let i = 0; i < particles.length; i++) {
          const a = particles[i];
          for (let j = i + 1; j < particles.length; j++) {
            const b = particles[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < connectDist) {
              const lineAlpha =
                (1 - d / connectDist) *
                (variant === 'dark-starfield' ? 0.12 : 0.08);
              ctx.globalAlpha = lineAlpha;
              ctx.strokeStyle = variant === 'dark-starfield' ? '#60A5FA' : '#2563EB';
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      if (finePointer) {
        window.removeEventListener('pointermove', handlePointerMove);
        host?.removeEventListener('pointerleave', handlePointerLeave);
      }
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}

interface RevealBlockProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Reveals content once as it intersects the viewport.
 */
export function RevealBlock({
  children,
  className = '',
  delayMs = 0,
}: RevealBlockProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`transition-all duration-700 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface CursorGlowCardProps {
  children: React.ReactNode;
  className?: string;
  tone?: 'light' | 'dark';
}

/**
 * Interactive container that tracks local pointer coordinates via CSS variables
 * to render a subtle ambient radial spotlight without per-frame React renders.
 */
export function CursorGlowCard({
  children,
  className = '',
  tone = 'light',
}: CursorGlowCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--glow-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--glow-y', `${e.clientY - rect.top}px`);
  };

  const glowColor =
    tone === 'dark' ? 'rgba(96, 165, 250, 0.14)' : 'rgba(37, 99, 235, 0.08)';

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={`group relative overflow-hidden transition-all duration-300 ease-out hover:-translate-y-0.5 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(360px circle at var(--glow-x, 50%) var(--glow-y, 50%), ${glowColor}, transparent 68%)`,
        }}
      />
      {children}
    </div>
  );
}
