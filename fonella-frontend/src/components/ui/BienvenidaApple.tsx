'use client';

import React from 'react';

interface Props {
  saludo: string;
  saliendo: boolean;
  onCerrar: () => void;
}

/**
 * Pantalla de bienvenida estilo Apple/iPhone:
 * revela el saludo completo a velocidad lineal constante (sin aceleraciones ni pausas bruscas)
 * sobre el panel difuminado.
 */
export default function BienvenidaApple({ saludo, saliendo, onCerrar }: Props) {
  return (
    <div
      onClick={onCerrar}
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[90] flex items-center justify-center bg-[#062229]/65 backdrop-blur-2xl px-6 select-none cursor-pointer transition-opacity duration-500 ease-out ${
        saliendo ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <p
        className={`bienvenida-iphone-texto inline-block text-center text-white text-4xl sm:text-5xl md:text-6xl leading-tight px-4 py-2 drop-shadow-[0_4px_18px_rgba(0,0,0,0.22)] transition-all duration-500 ${
          saliendo ? 'opacity-0 -translate-y-1' : 'opacity-100 translate-y-0'
        }`}
      >
        {saludo}
      </p>
    </div>
  );
}
