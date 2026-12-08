import HeaderPublico from '../../components/publico/HeaderPublico';
import CirculoInteractivo from '@/components/ui/CirculoInteractivo';
import PresentacionProfesional from '../../components/publico/PresentacionProfesional';
import CatalogoServicios from '../../components/publico/CatalogoServicios';
import CatalogoDidacticos from '../../components/publico/CatalogoDidacticos';
import BotonFlotanteWhatsApp from '../../components/ui/BotonFlotanteWhatsApp';
import OndasSonido from '../../components/ui/OndasSonido';
import SeparadorOnda from '../../components/ui/SeparadorOnda';
import { RESUMEN_HORARIO } from '../../utils/horario-atencion';

export default function HomePage() {
  return (
    <>
      <HeaderPublico />

      <main className="bg-[#FAF6F0]">
        <PresentacionProfesional />
        <div className="relative overflow-hidden">
          <OndasSonido relleno={false} className="opacity-60" />
          <CirculoInteractivo posicion="absolute -left-10 top-24" className="h-40 w-40 rounded-full bg-[#DF9B78]/25 circulo-a" />
          <CirculoInteractivo posicion="absolute -right-8 bottom-24" className="h-32 w-32 rounded-full border-2 border-[#0AA896]/35 circulo-b" />
          <div className="relative">
            <CatalogoServicios />
          </div>
        </div>
        {/* Onda entre servicios y didácticos (color de la sección que sigue) */}
        <SeparadorOnda fondo="#FAF6F0" relleno="#F6EEE2" />
        <CatalogoDidacticos />

        <section
          id="contacto"
          className="relative border-t border-[#136A7B]/10 bg-[#FAF8F5] px-4 py-16 text-center overflow-hidden"
        >
          {/* Resplandor sutil de fondo */}
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-[#0AA896]/5 blur-3xl pointer-events-none" />

          <div className="relative mx-auto max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-black text-[#08424E] tracking-tight">
              Estamos aquí para acompañarte
            </h2>

            <p className="mt-3 text-sm text-[#136A7B] leading-relaxed font-medium">
              Comunícate con FONELLA para conocer nuestros servicios y
              materiales terapéuticos.
            </p>

            <p className="mt-4 text-xs sm:text-sm font-black tracking-wider uppercase text-[#0AA896]">
              Comunicación que Transforma <span className="latido">♥</span>
            </p>

            {/* Horario de atención */}
            <div className="mt-8 rounded-3xl border border-[#136A7B]/15 bg-white/80 p-5 text-left shadow-[0_8px_24px_-8px_rgba(19,106,123,0.12)] backdrop-blur-xl">
              <div className="mb-3">
                <h3 className="text-xs font-black uppercase tracking-widest text-[#094A57]/70">
                  Horario de atención
                </h3>
              </div>
              <ul className="divide-y divide-[#136A7B]/10 text-sm">
                {RESUMEN_HORARIO.map((h) => (
                  <li key={h.dias} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
                    <span className="font-bold text-[#094A57]">{h.dias}</span>
                    <span className="font-medium text-gray-600">{h.horas}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* Onda hacia el pie de página */}
      <SeparadorOnda fondo="#FAF8F5" relleno="#08424E" />

      {/* Pie de página integrado con el azul petróleo profundo */}
      <footer className="bg-[#08424E] py-8 px-4 text-center text-xs text-teal-100/70">
        <p className="font-medium text-white/95">
          © 2026 FONELLA · Todos los derechos reservados · Dra. Bárbara Ccucho Delgado
        </p>
        <p className="text-[10px] text-teal-200/80 mt-1">
          Centro Integral de Fonoaudiología · Palmira, Colombia
        </p>
        <p className="mt-3 inline-flex items-center justify-center gap-1.5 text-[11px] text-teal-100/80">
          <span>Hecho por</span>
          <strong className="font-extrabold text-white">InnovaCode Software Solutions</strong>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-4 h-4 text-teal-200 shrink-0"
            aria-hidden="true"
          >
            {/* Contorno de cabeza y orejas de mapache en trazo lineal */}
            <path d="M5 10 L6.5 4.5 L10 7.5 Q12 7 14 7.5 L17.5 4.5 L19 10 C20.5 11.5 21 13.5 20.5 15.5 C19.5 18.8 16 20.5 12 20.5 C8 20.5 4.5 18.8 3.5 15.5 C3 13.5 3.5 11.5 5 10 Z" />
            {/* Antifaz / ojos */}
            <path d="M6.5 13.2 C7.5 12 9.5 12 10.5 13.5 C9.5 14.8 7.5 14.8 6.5 13.2 Z" />
            <path d="M17.5 13.2 C16.5 12 14.5 12 13.5 13.5 C14.5 14.8 16.5 14.8 17.5 13.2 Z" />
            {/* Nariz */}
            <path d="M11 16.8 Q12 17.8 13 16.8" />
            <circle cx="12" cy="16.4" r="0.4" fill="currentColor" stroke="none" />
          </svg>
        </p>
      </footer>

      <BotonFlotanteWhatsApp />
    </>
  );
}
