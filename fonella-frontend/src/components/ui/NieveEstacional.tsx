'use client';

import { useEffect, useRef } from 'react';

/**
 * Verifica si la fecha actual (hora Colombia) está dentro de la ventana estacional:
 * desde el 1 de diciembre a las 00:01 hasta el 10 de enero del siguiente año a las 23:59.
 */
export function esTemporadaNavidena(fecha: Date = new Date()): boolean {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(fecha);

  const getNum = (tipo: string) =>
    Number(partes.find((p) => p.type === tipo)?.value ?? 0);

  const mes = getNum('month');
  const dia = getNum('day');
  const hora = getNum('hour') % 24;
  const minuto = getNum('minute');

  if (mes === 12) {
    if (dia > 1) return true;
    return hora > 0 || minuto >= 1;
  }

  if (mes === 1) {
    return dia >= 1 && dia <= 10;
  }

  return false;
}

/**
 * Dibuja escarcha cristalina fina (agujas ramificadas + rocío congelado) en un canvas
 * estático sobre los bordes superior e inferior del sidebar. Se ejecuta una sola vez (0% CPU).
 */
export function EscarchaSidebar({ activo }: { activo: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!activo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const padre = canvas.parentElement;
    if (!padre) return;

    const dibujarEscarcha = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = padre.clientWidth;
      const h = padre.clientHeight;
      if (w === 0 || h === 0) return;

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Generador pseudoaleatorio determinístico para que los cristales no parpadeen
      let seed = 4219;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      const trazarCristal = (
        x: number,
        y: number,
        ang: number,
        len: number,
        profundidad: number,
        alpha: number,
        colorRgb: string,
      ) => {
        if (profundidad <= 0 || len < 2.2) return;
        const x2 = x + Math.cos(ang) * len;
        const y2 = y + Math.sin(ang) * len;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = `rgba(${colorRgb}, ${alpha})`;
        ctx.lineWidth = profundidad * 0.34;
        ctx.stroke();

        // Ramificaciones de escarcha (estilo ventana congelada)
        if (profundidad > 1) {
          const ramas = rand() > 0.3 ? 2 : 1;
          for (let i = 0; i < ramas; i++) {
            const t = 0.4 + rand() * 0.45;
            const bx = x + (x2 - x) * t;
            const by = y + (y2 - y) * t;
            const signo = i % 2 === 0 ? 1 : -1;
            const delta = signo * (0.38 + rand() * 0.45);
            trazarCristal(
              bx,
              by,
              ang + delta,
              len * (0.52 + rand() * 0.2),
              profundidad - 1,
              alpha * 0.74,
              colorRgb,
            );
          }
        }
      };

      const pintarZonaEscarcha = (esInferior: boolean) => {
        const altoZona = 72;
        const yBase = esInferior ? h : 0;
        const dirY = esInferior ? -1 : 1;

        // Velo helado blanco más concentrado en las esquinas y desvanecido hacia el centro
        const radioEsquina = 115;
        for (const cx of [0, w]) {
          const rad = ctx.createRadialGradient(cx, yBase, 0, cx, yBase, radioEsquina);
          rad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
          rad.addColorStop(0.45, 'rgba(224, 242, 254, 0.16)');
          rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = rad;
          ctx.fillRect(0, esInferior ? h - radioEsquina : 0, w, radioEsquina);
        }

        // Blanco granulado denso en las esquinas, más débil hacia el centro
        for (let i = 0; i < 1400; i++) {
          const esIzq = rand() < 0.5;
          const distX = Math.pow(rand(), 2.3) * (w * 0.52);
          const distY = Math.pow(rand(), 2.3) * altoZona;
          const px = esIzq ? distX : w - distX;
          const py = yBase + dirY * distY;

          const normDist = Math.min(1, Math.hypot(distX / (w * 0.5), distY / altoZona));
          const densidad = Math.pow(1 - normDist, 1.9);
          const alpha = densidad * (0.25 + rand() * 0.65);
          const radio = 0.45 + rand() * 0.95;

          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.fillRect(px, py, radio, radio);
        }

        // Grietas blancas más cortas y sutiles en las esquinas
        const semillas = [
          { x: 2, a: dirY > 0 ? 0.52 : -0.52, l: 28 },
          { x: 14, a: dirY > 0 ? 0.9 : -0.9, l: 22 },
          { x: 30, a: dirY > 0 ? 1.2 : -1.2, l: 16 },
          { x: w - 2, a: dirY > 0 ? Math.PI - 0.52 : -Math.PI + 0.52, l: 28 },
          { x: w - 14, a: dirY > 0 ? Math.PI - 0.9 : -Math.PI + 0.9, l: 22 },
          { x: w - 30, a: dirY > 0 ? Math.PI - 1.2 : -Math.PI + 1.2, l: 16 },
        ];

        for (const s of semillas) {
          trazarCristal(s.x, yBase + dirY * 1.5, s.a, s.l, 3, 0.4, '255, 255, 255');
        }
      };

      pintarZonaEscarcha(false);
      pintarZonaEscarcha(true);
    };

    dibujarEscarcha();
    const ro = new ResizeObserver(dibujarEscarcha);
    ro.observe(padre);
    return () => ro.disconnect();
  }, [activo]);

  if (!activo) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
    />
  );
}

interface Copo {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
}

export default function NieveEstacional({ activo }: { activo: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!activo) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let ancho = (canvas.width = window.innerWidth);
    let alto = (canvas.height = window.innerHeight);

    const cantidad = ancho < 768 ? 20 : 34;
    const copos: Copo[] = Array.from({ length: cantidad }, () => ({
      x: Math.random() * ancho,
      y: Math.random() * alto,
      r: 0.9 + Math.random() * 1.7,
      vy: 0.4 + Math.random() * 0.7,
      vx: -0.2 + Math.random() * 0.4,
      alpha: 0.32 + Math.random() * 0.5,
    }));

    let rafId = 0;
    let pausado = document.hidden;

    const onResize = () => {
      ancho = canvas.width = window.innerWidth;
      alto = canvas.height = window.innerHeight;
    };

    const onVisibility = () => {
      pausado = document.hidden;
      if (!pausado) {
        rafId = requestAnimationFrame(dibujar);
      }
    };

    const dibujar = () => {
      if (pausado) return;
      ctx.clearRect(0, 0, ancho, alto);

      for (const c of copos) {
        c.y += c.vy;
        c.x += c.vx + Math.sin(c.y * 0.014) * 0.2;

        if (c.y > alto + 6) {
          c.y = -6;
          c.x = Math.random() * ancho;
        }
        if (c.x > ancho + 6) c.x = -6;
        if (c.x < -6) c.x = ancho + 6;

        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(dibujar);
    };

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    if (!pausado) {
      rafId = requestAnimationFrame(dibujar);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, ancho, alto);
    };
  }, [activo]);

  if (!activo) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-40"
    />
  );
}
