'use client';

import { useEffect, useState } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';

export type TemaFonella = 'claro' | 'oscuro' | 'sistema';

const STORAGE_KEY = 'fonella_tema';
const EVENTO_TEMA = 'fonella-tema-cambiado';

function aplicarTemaAlDom(tema: TemaFonella) {
  if (typeof window === 'undefined') return;
  const prefiereOscuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const usarOscuro = tema === 'oscuro' || (tema === 'sistema' && prefiereOscuro);
  document.documentElement.classList.toggle('dark', usarOscuro);
  document.documentElement.dataset.tema = tema;
}

export default function SelectorTema({
  variante = 'publico',
}: {
  variante?: 'publico' | 'panel';
}) {
  const [tema, setTema] = useState<TemaFonella>('claro');

  useEffect(() => {
    const guardado = window.localStorage.getItem(STORAGE_KEY) as TemaFonella | null;
    const inicial: TemaFonella =
      guardado === 'oscuro' || guardado === 'sistema' || guardado === 'claro'
        ? guardado
        : 'claro';
    setTema(inicial);
    aplicarTemaAlDom(inicial);

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      const actual = (window.localStorage.getItem(STORAGE_KEY) as TemaFonella | null) || 'claro';
      if (actual === 'sistema') {
        aplicarTemaAlDom('sistema');
      }
    };

    const onCustomEvent = (e: Event) => {
      const nuevo = (e as CustomEvent<TemaFonella>).detail;
      if (nuevo) {
        setTema(nuevo);
        aplicarTemaAlDom(nuevo);
      }
    };

    media.addEventListener('change', onSystemChange);
    window.addEventListener(EVENTO_TEMA, onCustomEvent);
    return () => {
      media.removeEventListener('change', onSystemChange);
      window.removeEventListener(EVENTO_TEMA, onCustomEvent);
    };
  }, []);

  const cambiarTema = (nuevo: TemaFonella) => {
    setTema(nuevo);
    window.localStorage.setItem(STORAGE_KEY, nuevo);
    aplicarTemaAlDom(nuevo);
    window.dispatchEvent(new CustomEvent<TemaFonella>(EVENTO_TEMA, { detail: nuevo }));
  };

  const opciones: { id: TemaFonella; label: string; title: string; Icon: typeof Sun }[] = [
    { id: 'claro', label: 'Claro', title: 'Tema claro', Icon: Sun },
    { id: 'oscuro', label: 'Negro', title: 'Fondo negro (modo oscuro)', Icon: Moon },
    { id: 'sistema', label: 'Auto', title: 'Automático según el sistema', Icon: Monitor },
  ];

  if (variante === 'panel') {
    return (
      <div className="flex justify-center mb-2.5">
        <div
          role="group"
          aria-label="Apariencia del panel"
          className="selector-tema-panel inline-flex items-center gap-1 p-1 rounded-full bg-white/25 backdrop-blur-md border border-white/45 shadow-xs"
        >
          {opciones.map(({ id, title, Icon }) => {
            const activo = tema === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => cambiarTema(id)}
                title={title}
                aria-label={title}
                aria-pressed={activo}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  activo
                    ? 'bg-white/90 text-[#0E515E] shadow-xs'
                    : 'text-[#08424E]/85 hover:text-[#08424E] hover:bg-white/30'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Selector de tema"
      className="inline-flex items-center gap-0.5 p-1 rounded-full bg-slate-100/90 border border-[#136A7B]/20 shadow-2xs"
    >
      {opciones.map(({ id, title, Icon }) => {
        const activo = tema === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => cambiarTema(id)}
            title={title}
            aria-label={title}
            aria-pressed={activo}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              activo
                ? 'bg-[#094A57] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#094A57] hover:bg-white/80'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
}
