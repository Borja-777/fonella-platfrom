'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  ContactRound,
  Calendar,
  ClipboardList,
  Package,
  LogOut,
  Clock,
  Stethoscope,
  ShieldAlert,
  User,
  BriefcaseMedical,
  BellRing,
  X,
  Snowflake,
} from 'lucide-react';
import { apiService, Usuario } from '@/services/api';
import { useInactividad } from '@/hooks/useInactividad';
import NieveEstacional, { EscarchaSidebar, esTemporadaNavidena } from '@/components/ui/NieveEstacional';

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalConfirmarLogout, setModalConfirmarLogout] = useState(false);
  const [solicitudesPendientesCount, setSolicitudesPendientesCount] = useState(0);
  const [enTemporadaNavidena, setEnTemporadaNavidena] = useState(false);
  const [nieveActiva, setNieveActiva] = useState(false);
  const logoClicksRef = useRef<{ count: number; ultimoMs: number }>({ count: 0, ultimoMs: 0 });

  useEffect(() => {
    const activa = esTemporadaNavidena();
    setEnTemporadaNavidena(activa);
    if (activa && typeof window !== 'undefined') {
      setNieveActiva(window.localStorage.getItem('fonella_nieve_estacional') === '1');
    }
  }, []);

  const toggleNieveEstacional = () => {
    if (!enTemporadaNavidena) return;
    setNieveActiva((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('fonella_nieve_estacional', next ? '1' : '0');
      }
      return next;
    });
  };

  const handleLogoEasterEggClick = () => {
    if (!enTemporadaNavidena) return;
    const ahora = Date.now();
    if (ahora - logoClicksRef.current.ultimoMs > 2500) {
      logoClicksRef.current = { count: 1, ultimoMs: ahora };
    } else {
      logoClicksRef.current = {
        count: logoClicksRef.current.count + 1,
        ultimoMs: ahora,
      };
    }
    if (logoClicksRef.current.count >= 5) {
      logoClicksRef.current = { count: 0, ultimoMs: 0 };
      toggleNieveEstacional();
    }
  };
  const [alertaNuevaSolicitud, setAlertaNuevaSolicitud] = useState<{
    id: string;
    paciente: string;
    servicio: string;
    fechaHora: string;
  } | null>(null);
  const idsNotificadosRef = useRef<Set<string>>(new Set());
  const cargaInicialRef = useRef(true);

  useEffect(() => {
    async function cargarSesion() {
      try {
        const data = await apiService.getMe();
        setUsuario(data.usuario);
      } catch (err) {
        router.replace('/login');
      } finally {
        setLoading(false);
      }
    }
    cargarSesion();
  }, [router]);


  useEffect(() => {
    if (!usuario) return;
    let activo = true;

    const revisarSolicitudes = async () => {
      try {
        const lista = await apiService.listarSolicitudesCita();
        if (!activo) return;
        const pendientes = lista.filter((s) => s.estado === 'PENDIENTE');
        setSolicitudesPendientesCount(pendientes.length);

        if (cargaInicialRef.current) {
          pendientes.forEach((s) => idsNotificadosRef.current.add(s.id));
          cargaInicialRef.current = false;
          return;
        }

        const nueva = pendientes.find((s) => !idsNotificadosRef.current.has(s.id));
        if (nueva) {
          pendientes.forEach((s) => idsNotificadosRef.current.add(s.id));
          const fechaTxt = nueva.fechaAcordada ? nueva.fechaAcordada.slice(0, 10) : '';
          setAlertaNuevaSolicitud({
            id: nueva.id,
            paciente: `${nueva.nombres} ${nueva.apellidos}`,
            servicio: nueva.servicioInteres,
            fechaHora: [fechaTxt, nueva.horaSugerida].filter(Boolean).join(' · '),
          });
        }
      } catch {
        // Ignorar errores transitorios de red en polling
      }
    };

    revisarSolicitudes();
    const intervalo = setInterval(revisarSolicitudes, 15000);
    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, [usuario]);

  const handleLogout = async (porInactividad = false) => {
    try {
      await apiService.logout();
      document.cookie = 'fonella_rol=; path=/; max-age=0';
      router.push(porInactividad ? '/login?inactividad=true' : '/login');
    } catch {
      router.push(porInactividad ? '/login?inactividad=true' : '/login');
    }
  };

  const {
    mostrarModalAdvertencia,
    segundosRestantes,
    extenderSesion,
  } = useInactividad({
    onCierre: () => handleLogout(true),
    activo: !loading && !!usuario,
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#0AA896] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#136A7B]">
            Verificando credenciales clínicas...
          </p>
        </div>
      </div>
    );
  }

  const esFonoaudiologa = usuario?.rol === 'FONOAUDIOLOGA';

  return (
    <div
      data-invierno={enTemporadaNavidena && nieveActiva ? 'true' : undefined}
      className="min-h-screen w-full flex bg-[#FAF6F0]"
    >
      {enTemporadaNavidena && <NieveEstacional activo={nieveActiva} />}
      <aside className="w-64 lg:w-72 fixed inset-y-0 left-0 h-screen bg-gradient-to-b from-[#094A57] via-[#106A7C] via-65% to-[#EAF5F6] text-white flex flex-col justify-between p-5 lg:p-6 border-r border-[#136A7B]/20 shadow-2xl z-30 overflow-y-auto">
        <EscarchaSidebar activo={enTemporadaNavidena && nieveActiva} />
        <div className="relative z-10 space-y-5 lg:space-y-6">
          <div className="flex flex-col items-center pb-3 border-b border-white/20">
            <div
              onClick={handleLogoEasterEggClick}
              className={`shadow-sm px-4 lg:px-5 py-2 rounded-2xl flex items-center justify-center gap-1.5 transition-all ${
                enTemporadaNavidena && nieveActiva
                  ? 'bg-gradient-to-r from-[#F5ECDD] via-[#F0F9FF] to-[#F5ECDD] border border-sky-300 ring-2 ring-sky-200/70 cursor-pointer select-none'
                  : enTemporadaNavidena
                  ? 'bg-[#F5ECDD] border border-[#DF9B78]/40 cursor-pointer select-none'
                  : 'bg-[#F5ECDD] border border-[#DF9B78]/40'
              }`}
            >
              {enTemporadaNavidena && nieveActiva && (
                <Snowflake className="w-4 h-4 text-sky-500 animate-spin [animation-duration:10s]" />
              )}
              <span className="font-black text-xl tracking-wider">
                <span className="text-[#0AA896]">F</span>
                <span className="text-[#5A96C8]">O</span>
                <span className="text-[#0AA896]">N</span>
                <span className="text-[#DF9B78]">E</span>
                <span className="text-[#0AA896]">L</span>
                <span className="text-[#5A96C8]">L</span>
                <span className="text-[#0AA896]">A</span>
              </span>
            </div>
            <p className="text-[11px] text-white/90 font-medium tracking-wide mt-2 text-center">
              Centro Integral de Fonoaudiología
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-xs p-3 rounded-2xl border border-white/20 shadow-xs">
            <div className="w-11 h-11 lg:w-12 lg:h-12 rounded-2xl overflow-hidden shadow-md border-2 border-white/80 shrink-0 bg-white">
              <img
                src={usuario?.fotoPerfilUrl || '/images/barbara-avatar.jpg'}
                alt={usuario?.nombreCompleto || 'Dra. Bárbara Ccucho Delgado'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs lg:text-sm font-extrabold text-white leading-tight truncate">
                {usuario?.nombreCompleto || 'Dra. Bárbara Ccucho Delgado'}
              </h3>
              <div className="flex items-center gap-1.5 mt-1">
                {esFonoaudiologa ? (
                  <Stethoscope className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                ) : (
                  <User className="w-3.5 h-3.5 text-teal-200 shrink-0" />
                )}
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 truncate">
                  {esFonoaudiologa ? 'FONOAUDIÓLOGA' : 'ASISTENTE / RECEPCIÓN'}
                </span>
              </div>
            </div>
          </div>

          <nav className="space-y-2 text-xs font-bold">
            {esFonoaudiologa && (
              <Link
                href="/personal"
                className={`px-3.5 py-3 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/personal')
                  ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                  : 'text-white hover:bg-white/15'
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-[#0AA896]" />
                  <span>Gestión de Personal</span>
                </span>
                {pathname.startsWith('/personal') && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0AA896] shadow-xs" />
                )}
              </Link>
            )}
            <Link
              href="/agenda"
              className={`px-3.5 py-3 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/agenda')
                ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                : 'text-white hover:bg-white/15'
                }`}
            >
              <span className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-[#0AA896]" />
                <span>Agenda Clínica</span>
              </span>
              {pathname.startsWith('/agenda') && (
                <span className="w-2.5 h-2.5 rounded-full bg-[#0AA896] shadow-xs" />
              )}
            </Link>

            <Link
              href="/pacientes"
              className={`px-3.5 py-3 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/pacientes')
                ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                : 'text-white hover:bg-white/15'
                }`}
            >
              <span className="flex items-center gap-2.5">
                <ContactRound className="w-4 h-4 text-[#0AA896]" />
                <span>Directorio de Pacientes</span>
              </span>
              <span className="flex items-center gap-1.5">
                {solicitudesPendientesCount > 0 && (
                  <span
                    title="Solicitudes web pendientes"
                    className="rounded-full bg-[#0AA896] px-2 py-0.5 text-[10px] font-black text-white shadow-xs"
                  >
                    {solicitudesPendientesCount}
                  </span>
                )}
                {pathname.startsWith('/pacientes') && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0AA896] shadow-xs" />
                )}
              </span>
            </Link>

            {esFonoaudiologa && (
              <Link
                href="/historias-clinicas"
                className={`px-3.5 py-3 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/historias-clinicas')
                  ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                  : 'text-white hover:bg-white/15'
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardList className="w-4 h-4 text-[#0AA896]" />
                  <span>Historias Clínicas</span>
                </span>
                {pathname.startsWith('/historias-clinicas') && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0AA896] shadow-xs" />
                )}
              </Link>
            )}

            <Link
              href="/servicios"
              className={`px-3.5 py-3 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/servicios')
                ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                : 'text-white hover:bg-white/15'
                }`}
            >
              <span className="flex items-center gap-2.5">
                <BriefcaseMedical className="w-4 h-4 text-[#0AA896]" />
                <span>Servicios Portal</span>
              </span>
              {pathname.startsWith('/servicios') && (
                <span className="w-2.5 h-2.5 rounded-full bg-[#0AA896] shadow-xs" />
              )}
            </Link>

            <Link
              href="/inventario"
              className={`px-3.5 py-3 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/inventario')
                ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                : 'text-white hover:bg-white/15'
                }`}
            >
              <span className="flex items-center gap-2.5">
                <Package className="w-4 h-4 text-[#0AA896]" />
                <span>Inventario Juguetes</span>
              </span>
              {pathname.startsWith('/inventario') && (
                <span className="w-2.5 h-2.5 rounded-full bg-[#0AA896] shadow-xs" />
              )}
            </Link>
          </nav>
        </div>

        <div className="relative z-10 mt-6 pt-4 border-t border-[#136A7B]/20 shrink-0">
          <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[#0E5666] mb-2.5 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-[#0AA896] animate-pulse shrink-0" />
            <span>Cierre por inactividad: 30m</span>
            {enTemporadaNavidena && (
              <button
                type="button"
                onClick={toggleNieveEstacional}
                title={nieveActiva ? 'Ocultar nieve' : 'Mostrar nieve'}
                className={`p-1 rounded-lg transition-all cursor-pointer shrink-0 ${
                  nieveActiva
                    ? 'bg-sky-100 text-sky-600 ring-1 ring-sky-300'
                    : 'text-[#136A7B]/50 hover:text-sky-600 hover:bg-sky-50'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => setModalConfirmarLogout(true)}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white text-xs font-black uppercase tracking-wider transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-white" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {modalConfirmarLogout && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-[#136A7B]/10">
            <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto text-red-600 shadow-inner">
              <LogOut className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-gray-900">
                ¿Estás seguro que deseas cerrar la sesión?
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Tendrás que ingresar nuevamente tus credenciales para acceder al portal clínico de Fonella.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarLogout(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleLogout(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white text-xs font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
              >
                Sí, Cerrar Sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrarModalAdvertencia && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 text-center space-y-4 border border-amber-200">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600 shadow-inner">
              <ShieldAlert className="w-8 h-8 animate-pulse" />
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-[11px] font-bold uppercase tracking-wider">
                Seguridad Clínica Fonella
              </span>
              <h3 className="text-lg font-black text-gray-900">
                ¿Sigues ahí? Tu sesión está por expirar
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Por normatividad de confidencialidad y protección de historias clínicas de los pacientes, el sistema cerrará tu sesión automáticamente por inactividad.
              </p>
            </div>

            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 flex flex-col items-center justify-center">
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                Tiempo restante para cierre seguro
              </span>
              <span className="text-3xl font-black text-amber-600 font-mono tracking-widest mt-1">
                {Math.floor(segundosRestantes / 60).toString().padStart(2, '0')}:
                {(segundosRestantes % 60).toString().padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleLogout(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 text-xs font-bold transition-all cursor-pointer"
              >
                Cerrar ahora
              </button>
              <button
                type="button"
                onClick={() => {
                  extenderSesion();
                  apiService.getMe().catch(() => handleLogout(false));
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099787] hover:to-[#0f5462] text-white text-xs font-black transition-all shadow-md hover:shadow-lg cursor-pointer tracking-wide"
              >
                Seguir trabajando
              </button>
            </div>
          </div>
        </div>
      )}


      {alertaNuevaSolicitud && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full rounded-2xl border border-[#0AA896]/40 bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0AA896]">
              <BellRing className="h-5 w-5 animate-bounce" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#0AA896]">
                  Nueva solicitud web de cita
                </span>
                <button
                  type="button"
                  onClick={() => setAlertaNuevaSolicitud(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-0.5 text-sm font-bold text-[#094A57] truncate">
                {alertaNuevaSolicitud.paciente}
              </p>
              <p className="text-xs text-slate-600 truncate">
                {alertaNuevaSolicitud.servicio}
              </p>
              {alertaNuevaSolicitud.fechaHora && (
                <p className="mt-0.5 text-[11px] font-semibold text-[#136A7B]">
                  {alertaNuevaSolicitud.fechaHora}
                </p>
              )}
              <div className="mt-2.5 flex items-center gap-2">
                <Link
                  href="/pacientes"
                  onClick={() => setAlertaNuevaSolicitud(null)}
                  className="rounded-xl bg-[#136A7B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0E5664]"
                >
                  Revisar en bandeja
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 ml-64 lg:ml-72 relative flex flex-col min-h-screen overflow-x-hidden">
        <div
          className="fixed inset-0 md:left-64 lg:left-72 bg-cover bg-no-repeat pointer-events-none filter brightness-95"
          style={{
            backgroundImage: "url('/images/panel-bg.jpg')",
            backgroundPosition: "center 12%",
          }}
        />

        <div className="fixed inset-0 md:left-64 lg:left-72 bg-gradient-to-br from-[#FAF6F0]/75 via-[#F5ECDD]/60 to-[#FAF6F0]/80 backdrop-blur-[1.5px] pointer-events-none" />

        <main className="relative z-10 flex-1 min-w-0 w-full p-4 sm:p-6 lg:p-7 xl:p-8 max-w-[1600px] mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
