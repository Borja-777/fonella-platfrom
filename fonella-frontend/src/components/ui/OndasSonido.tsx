'use client';

import { useEffect, useRef } from 'react';

/**
 * Fondo decorativo: ondas de sonido suaves (tema fonoaudiología).
 * - Las ondas se "avivan" cerca del cursor.
 * - Se pausa fuera de pantalla / pestaña oculta.
 * - Con "reducir movimiento" dibuja un único cuadro estático.
 */

const CAPAS = [
  { color: '10,168,150', alfa: 0.16, amp: 22, freq: 0.006, vel: 0.9, y: 0.3 },
  { color: '223,155,120', alfa: 0.18, amp: 18, freq: 0.0085, vel: -0.7, y: 0.5 },
  { color: '90,150,200', alfa: 0.14, amp: 26, freq: 0.005, vel: 0.55, y: 0.7 },
  { color: '19,106,123', alfa: 0.1, amp: 14, freq: 0.011, vel: -1.1, y: 0.85 },
];

export default function OndasSonido({
  className = '',
  relleno = true,
}: {
  className?: string;
  /** Si es false, solo se dibujan las líneas (sin relleno translúcido) */
  relleno?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ancho = 0;
    let alto = 0;
    let raf = 0;
    let visible = true;
    const raton = { x: -9999, y: -9999, fuerza: 0 };

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      ancho = r.width;
      alto = r.height;
      canvas.width = Math.floor(ancho * dpr);
      canvas.height = Math.floor(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const dibujar = (t: number) => {
      ctx.clearRect(0, 0, ancho, alto);
      raton.fuerza *= 0.96; // el efecto del cursor se disipa solo

      for (const c of CAPAS) {
        ctx.beginPath();
        const base = alto * c.y;
        for (let x = 0; x <= ancho; x += 6) {
          const dx = x - raton.x;
          const dy = base - raton.y;
          const cercania = Math.max(0, 1 - Math.hypot(dx, dy) / 260) * raton.fuerza;
          const y =
            base +
            Math.sin(x * c.freq + (t / 1000) * c.vel) * c.amp * (1 + cercania * 1.8) +
            Math.sin(x * c.freq * 2.3 - (t / 1000) * c.vel * 0.6) * (c.amp * 0.35);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${c.color},${c.alfa + 0.1})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (relleno) {
          ctx.lineTo(ancho, alto);
          ctx.lineTo(0, alto);
          ctx.closePath();
          ctx.fillStyle = `rgba(${c.color},${c.alfa * 0.25})`;
          ctx.fill();
        }
      }
    };

    const bucle = (t: number) => {
      if (visible && !document.hidden) dibujar(t);
      raf = requestAnimationFrame(bucle);
    };

    const alMover = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      raton.x = e.clientX - r.left;
      raton.y = e.clientY - r.top;
      raton.fuerza = 1;
    };

    ajustar();
    const ro = new ResizeObserver(() => {
      ajustar();
      if (reducir) dibujar(0);
    });
    ro.observe(canvas);

    if (reducir) {
      dibujar(0);
      return () => ro.disconnect();
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    window.addEventListener('pointermove', alMover, { passive: true });
    raf = requestAnimationFrame(bucle);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', alMover);
    };
  }, [relleno]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
