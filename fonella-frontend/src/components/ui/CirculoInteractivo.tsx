'use client';

import { useEffect, useRef } from 'react';

interface Props {
  /** Clases de posición del contenedor (absolute, left/right/top/bottom, z) */
  posicion: string;
  /** Clases del círculo (tamaño, color, animación) */
  className: string;
  /** Intensidad de la reacción (px de desplazamiento máximo). Por defecto 70 */
  fuerza?: number;
}

/**
 * Círculo decorativo que sigue suavemente al cursor cuando está cerca
 * (y vuelve a su sitio con inercia). La animación CSS de deriva vive en el
 * elemento interior, así no choca con el desplazamiento del cursor.
 */
export default function CirculoInteractivo({ posicion, className, fuerza = 70 }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const objetivo = { x: 0, y: 0 };
    const actual = { x: 0, y: 0 };
    let raf = 0;
    let visible = true;
    const RADIO = 420;

    const paso = () => {
      actual.x += (objetivo.x - actual.x) * 0.07;
      actual.y += (objetivo.y - actual.y) * 0.07;
      el.style.transform = `translate3d(${actual.x.toFixed(2)}px, ${actual.y.toFixed(2)}px, 0)`;
      const quieto =
        Math.abs(objetivo.x - actual.x) < 0.1 && Math.abs(objetivo.y - actual.y) < 0.1;
      raf = quieto ? 0 : requestAnimationFrame(paso);
    };
    const arrancar = () => {
      if (!raf) raf = requestAnimationFrame(paso);
    };

    const alMover = (e: PointerEvent) => {
      if (!visible) return;
      const r = el.getBoundingClientRect();
      // centro real del círculo sin contar el desplazamiento actual
      const cx = r.left + r.width / 2 - actual.x;
      const cy = r.top + r.height / 2 - actual.y;
      const dx = cx - e.clientX;
      const dy = cy - e.clientY;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < RADIO) {
        const f = (1 - dist / RADIO) * fuerza;
        // negativo = hacia el cursor (el círculo lo sigue)
        objetivo.x = -(dx / dist) * f;
        objetivo.y = -(dy / dist) * f;
      } else {
        objetivo.x = 0;
        objetivo.y = 0;
      }
      arrancar();
    };
    const alSalir = () => {
      objetivo.x = 0;
      objetivo.y = 0;
      arrancar();
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(el);
    window.addEventListener('pointermove', alMover, { passive: true });
    document.addEventListener('pointerleave', alSalir);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', alMover);
      document.removeEventListener('pointerleave', alSalir);
    };
  }, [fuerza]);

  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none ${posicion}`}>
      <div className={className} />
    </div>
  );
}
