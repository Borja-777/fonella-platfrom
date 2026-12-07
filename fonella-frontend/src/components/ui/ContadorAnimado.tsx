'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  /** Valor final a mostrar */
  valor: number;
  /** Cómo formatear el número (por defecto, separador de miles es-CO) */
  formato?: (n: number) => string;
  /** Duración de la animación en ms */
  duracion?: number;
  className?: string;
}

/**
 * Número que "sube" desde 0 hasta su valor cuando entra en pantalla,
 * y se re-anima suavemente cuando el valor cambia.
 * Con "reducir movimiento" muestra el valor final directamente.
 */
export default function ContadorAnimado({
  valor,
  formato = (n) => Math.round(n).toLocaleString('es-CO'),
  duracion = 900,
  className = '',
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [mostrado, setMostrado] = useState(0);
  const anterior = useRef(0);
  const visible = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    const animar = () => {
      if (reducir || !Number.isFinite(valor)) {
        setMostrado(valor);
        anterior.current = valor;
        return;
      }
      const desde = anterior.current;
      const inicio = performance.now();
      const paso = (t: number) => {
        const p = Math.min(1, (t - inicio) / duracion);
        const suave = 1 - Math.pow(1 - p, 3); // ease-out cúbico
        const actual = desde + (valor - desde) * suave;
        setMostrado(actual);
        if (p < 1) raf = requestAnimationFrame(paso);
        else anterior.current = valor;
      };
      raf = requestAnimationFrame(paso);
    };

    if (visible.current) {
      animar();
    } else {
      const io = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting) {
            visible.current = true;
            io.disconnect();
            animar();
          }
        },
        { threshold: 0.3 }
      );
      io.observe(el);
      return () => {
        io.disconnect();
        cancelAnimationFrame(raf);
      };
    }
    return () => cancelAnimationFrame(raf);
  }, [valor, duracion]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formato(mostrado)}
    </span>
  );
}
