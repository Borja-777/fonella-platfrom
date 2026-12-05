'use client';

import { useEffect, useState } from 'react';
import { calcularEstado, type EstadoHorario } from '@/utils/horario-atencion';

/** Indicador "Abierto ahora / Cerrado" en vivo (hora de Colombia). */
export default function EstadoAtencion({ className = '' }: { className?: string }) {
  const [estado, setEstado] = useState<EstadoHorario | null>(null);

  useEffect(() => {
    const actualizar = () => setEstado(calcularEstado());
    actualizar();
    const id = setInterval(actualizar, 60_000);
    return () => clearInterval(id);
  }, []);

  // Reserva el espacio mientras carga para evitar saltos de diseño
  if (!estado) return <span className={`inline-block h-7 w-56 ${className}`} aria-hidden="true" />;

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-black ${
        estado.abierto
          ? 'border-emerald-300/70 bg-emerald-50/80 text-emerald-700'
          : 'border-[#DF9B78]/50 bg-[#FFF6F0] text-[#B4673F]'
      } ${className}`}
    >
      <span className="relative flex h-2 w-2">
        {estado.abierto && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            estado.abierto ? 'bg-emerald-500' : 'bg-[#DF9B78]'
          }`}
        />
      </span>
      {estado.texto}
    </span>
  );
}
