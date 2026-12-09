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
  BarChart3,
  History,
  ChevronDown,
  Sparkles,
  Inbox,
} from 'lucide-react';
import { apiService, Usuario } from '@/services/api';
import { useInactividad } from '@/hooks/useInactividad';
import NieveEstacional, { EscarchaSidebar, esTemporadaNavidena } from '@/components/ui/NieveEstacional';
import SelectorTema from '@/components/ui/SelectorTema';
import BienvenidaApple from '@/components/ui/BienvenidaApple';

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalConfirmarLogout, setModalConfirmarLogout] = useState(false);
  const [solicitudesPendientesCount, setSolicitudesPendientesCount] = useState(0);
  const [consultasJuguetesCount, setConsultasJuguetesCount] = useState(0);
  const [inventarioTab, setInventarioTab] = useState<'catalogo' | 'graficas' | 'historial' | 'consultas'>('catalogo');
  const [inventarioMenuAbierto, setInventarioMenuAbierto] = useState(false);
  const [pacientesTab, setPacientesTab] = useState<'directorio' | 'solicitudes'>('directorio');
  const [pacientesMenuAbierto, setPacientesMenuAbierto] = useState(false);
  const [bienvenidaSaludo, setBienvenidaSaludo] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const pendiente = window.sessionStorage.getItem('fonella_bienvenida_pendiente');
    if (pendiente) {
      window.sessionStorage.removeItem('fonella_bienvenida_pendiente');
      return pendiente;
    }
    return null;
  });
  const [bienvenidaSaliendo, setBienvenidaSaliendo] = useState(false);
  const [fondoIndex, setFondoIndex] = useState<0 | 1>(0);

  useEffect(() => {
    const calcularIndiceFondo = (): 0 | 1 =>
      (Math.floor(Date.now() / (30 * 60 * 1000)) % 2) as 0 | 1;

    setFondoIndex(calcularIndiceFondo());
    const interval = window.setInterval(() => {
      setFondoIndex(calcularIndiceFondo());
    }, 30_000);

    return () => window.clearInterval(interval);
  }, []);

  const cerrarBienvenida = () => {
    setBienvenidaSaliendo(true);
    window.setTimeout(() => {
      setBienvenidaSaludo(null);
      setBienvenidaSaliendo(false);
    }, 520);
  };

  useEffect(() => {
    if (!bienvenidaSaludo) return;
    const tSalida = window.setTimeout(() => setBienvenidaSaliendo(true), 2900);
    const tFin = window.setTimeout(() => {
      setBienvenidaSaludo(null);
      setBienvenidaSaliendo(false);
    }, 3450);
    return () => {
      window.clearTimeout(tSalida);
      window.clearTimeout(tFin);
    };
  }, [bienvenidaSaludo]);

  useEffect(() => {
    if (pathname.startsWith('/inventario')) {
      setInventarioMenuAbierto(true);
    }
    if (pathname.startsWith('/pacientes')) {
      setPacientesMenuAbierto(true);
    }
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncTabs = () => {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t === 'graficas' || t === 'historial' || t === 'consultas') {
        setInventarioTab(t);
      } else if (t === 'ventas') {
        setInventarioTab('historial');
      } else {
        setInventarioTab('catalogo');
      }

      if (pathname.startsWith('/pacientes')) {
        setPacientesTab(t === 'solicitudes' ? 'solicitudes' : 'directorio');
      }
    };
    syncTabs();
    const onInvTabEvent = (e: Event) => {
      const det = (e as CustomEvent<string>).detail;
      if (det === 'catalogo' || det === 'graficas' || det === 'historial' || det === 'consultas') {
        setInventarioTab(det);
      }
    };
    const onPacTabEvent = (e: Event) => {
      const det = (e as CustomEvent<string>).detail;
      if (det === 'directorio' || det === 'solicitudes') {
        setPacientesTab(det);
      }
    };
    window.addEventListener('fonella-inventario-tab', onInvTabEvent);
    window.addEventListener('fonella-pacientes-tab', onPacTabEvent);
    window.addEventListener('popstate', syncTabs);
    return () => {
      window.removeEventListener('fonella-inventario-tab', onInvTabEvent);
      window.removeEventListener('fonella-pacientes-tab', onPacTabEvent);
      window.removeEventListener('popstate', syncTabs);
    };
  }, [pathname]);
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

  const [alertaNuevaConsultaJuguete, setAlertaNuevaConsultaJuguete] = useState<{
    id: string;
    interesado: string;
    juguete: string;
    cantidad: number;
    enListaEspera: boolean;
  } | null>(null);
  const idsConsultasNotificadasRef = useRef<Set<string>>(new Set());
  const cargaInicialConsultasRef = useRef(true);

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

    const revisarConsultasJuguetes = async () => {
      try {
        const lista = await apiService.listarConsultasJuguetes();
        if (!activo) return;
        const pendientes = lista.filter(
          (c) => c.estado === 'PENDIENTE' || c.estado === 'LISTA_ESPERA',
        );
        setConsultasJuguetesCount(pendientes.length);

        if (cargaInicialConsultasRef.current) {
          pendientes.forEach((c) => idsConsultasNotificadasRef.current.add(c.id));
          cargaInicialConsultasRef.current = false;
          return;
        }

        const nueva = pendientes.find(
          (c) => !idsConsultasNotificadasRef.current.has(c.id),
        );
        if (nueva) {
          pendientes.forEach((c) => idsConsultasNotificadasRef.current.add(c.id));
          setAlertaNuevaConsultaJuguete({
            id: nueva.id,
            interesado: nueva.nombreInteresado,
            juguete: nueva.juguete?.nombre || 'Juguete didáctico',
            cantidad: nueva.cantidadSolicitada,
            enListaEspera: nueva.estado === 'LISTA_ESPERA',
          });
        }
      } catch {
        // Ignorar errores transitorios de red en polling
      }
    };

    revisarSolicitudes();
    revisarConsultasJuguetes();
    const onConsultasActualizadas = () => {
      revisarConsultasJuguetes();
    };
    window.addEventListener(
      'fonella-consultas-juguetes-actualizadas',
      onConsultasActualizadas,
    );
    const intervalo = setInterval(() => {
      revisarSolicitudes();
      revisarConsultasJuguetes();
    }, 15000);
    return () => {
      activo = false;
      clearInterval(intervalo);
      window.removeEventListener(
        'fonella-consultas-juguetes-actualizadas',
        onConsultasActualizadas,
      );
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

  const esFonoaudiologa = usuario?.rol === 'FONOAUDIOLOGA';

  return (
    <>
      {bienvenidaSaludo && (
        <BienvenidaApple
          saludo={bienvenidaSaludo}
          saliendo={bienvenidaSaliendo}
          onCerrar={cerrarBienvenida}
        />
      )}

      {loading ? (
        bienvenidaSaludo ? (
          <div className="min-h-screen w-full bg-[#061E25]" />
        ) : (
          <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center">
            <div className="text-center">
              <div className="w-10 h-10 border-4 border-[#0AA896] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#136A7B]">
                Verificando credenciales clínicas...
              </p>
            </div>
          </div>
        )
      ) : (
    <div
      data-invierno={enTemporadaNavidena && nieveActiva ? 'true' : undefined}
      className={`min-h-screen w-full flex bg-[#FAF6F0] ${
        bienvenidaSaludo
          ? `transition-[filter] duration-500 ease-out ${bienvenidaSaliendo ? '' : 'blur-xl'}`
          : ''
      }`}
    >
      {enTemporadaNavidena && <NieveEstacional activo={nieveActiva} />}
      <aside className="w-64 lg:w-72 fixed inset-y-0 left-0 h-screen bg-gradient-to-b from-[#094A57] via-[#106A7C] via-65% to-[#EAF5F6] text-white flex flex-col justify-between p-4 lg:p-5 border-r border-[#136A7B]/20 shadow-2xl z-30 overflow-hidden">
        <EscarchaSidebar activo={enTemporadaNavidena && nieveActiva} />
        <div className="relative z-10 flex-1 min-h-0 flex flex-col space-y-3 lg:space-y-3.5">
          <div className="flex flex-col items-center pb-3 border-b border-white/20">
            <div
              onClick={handleLogoEasterEggClick}
              className={`fonella-logo-pill shadow-sm px-4 lg:px-5 py-2 rounded-2xl flex items-center justify-center gap-1.5 transition-all ${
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
            <div className="w-11 h-11 lg:w-12 lg:h-12 rounded-2xl overflow-hidden shadow-md border-2 border-white/80 shrink-0 bg-white flex items-center justify-center">
              {usuario?.fotoPerfilUrl || esFonoaudiologa ? (
                <img
                  src={usuario?.fotoPerfilUrl || '/images/barbara-avatar.jpg'}
                  alt={usuario?.nombreCompleto || 'Dra. Bárbara Ccucho Delgado'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#DF9B78] to-[#C97852] flex items-center justify-center text-white font-black text-lg lg:text-xl select-none">
                  {(usuario?.nombreCompleto?.trim().charAt(0) || 'A').toUpperCase()}
                </div>
              )}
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

          <nav className="space-y-1.5 text-xs font-bold">
            {esFonoaudiologa && (
              <Link
                href="/personal"
                className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/personal')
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
              className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/agenda')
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

            <div className="flex flex-col min-h-0">
              <Link
                href="/pacientes?tab=directorio"
                onClick={() => {
                  setPacientesTab('directorio');
                  setPacientesMenuAbierto(true);
                  window.dispatchEvent(
                    new CustomEvent('fonella-pacientes-tab', { detail: 'directorio' }),
                  );
                }}
                className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-1.5 transition-all ${pathname.startsWith('/pacientes')
                  ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                  : 'text-white hover:bg-white/15'
                  }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ContactRound className="w-4 h-4 text-[#0AA896] shrink-0" />
                  <span className="whitespace-nowrap">Directorio de Pacientes</span>
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  {solicitudesPendientesCount > 0 && (
                    <span
                      title="Solicitudes web pendientes"
                      className="rounded-full bg-[#0AA896] px-1.5 py-0.5 text-[10px] font-black text-white shadow-xs"
                    >
                      {solicitudesPendientesCount}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-expanded={pacientesMenuAbierto}
                    aria-label={
                      pacientesMenuAbierto
                        ? 'Ocultar submenú de pacientes'
                        : 'Mostrar submenú de pacientes'
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setPacientesMenuAbierto((prev) => !prev);
                    }}
                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                      pathname.startsWith('/pacientes')
                        ? 'hover:bg-teal-50/80 dark:hover:bg-white/15 text-[#0AA896]'
                        : 'hover:bg-white/15 text-white/80'
                    }`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-300 ${
                        pacientesMenuAbierto ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </span>
              </Link>

              <div
                className="sidebar-submenu"
                data-open={pacientesMenuAbierto ? 'true' : 'false'}
                aria-hidden={!pacientesMenuAbierto}
              >
                <div className="sidebar-submenu-inner">
                  <div className="ml-3 pl-2 border-l border-white/25 space-y-1.5 py-0.5">
                    {(
                      [
                        { id: 'directorio', label: 'Pacientes', Icon: Users },
                        { id: 'solicitudes', label: 'Solicitudes Web', Icon: Inbox },
                      ] as const
                    ).map(({ id, label, Icon }, idx) => {
                      const activo = pathname.startsWith('/pacientes') && pacientesTab === id;
                      return (
                        <Link
                          key={id}
                          href={`/pacientes?tab=${id}`}
                          tabIndex={pacientesMenuAbierto ? 0 : -1}
                          style={{ '--d': idx } as React.CSSProperties}
                          onClick={() => {
                            setPacientesTab(id);
                            window.dispatchEvent(
                              new CustomEvent('fonella-pacientes-tab', { detail: id }),
                            );
                          }}
                          className={`sidebar-subitem px-2.5 py-2 rounded-2xl flex items-center justify-between text-[11px] ${
                            activo
                              ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                              : 'text-white/85 hover:bg-white/15 hover:text-white font-semibold'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                activo ? 'text-[#0AA896]' : 'text-teal-200'
                              }`}
                            />
                            <span className="whitespace-nowrap">{label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {id === 'solicitudes' && solicitudesPendientesCount > 0 && (
                              <span className="ml-1.5 rounded-full bg-[#0AA896] px-1.5 py-0.5 text-[9.5px] font-black text-white shrink-0">
                                {solicitudesPendientesCount}
                              </span>
                            )}
                            {activo && (
                              <span className="w-2 h-2 rounded-full bg-[#0AA896] shadow-xs shrink-0" />
                            )}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {esFonoaudiologa && (
              <Link
                href="/historias-clinicas"
                className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/historias-clinicas')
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
              className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-between transition-all ${pathname.startsWith('/servicios')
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

            <div className="flex flex-col min-h-0">
              <Link
                href="/inventario?tab=catalogo"
                onClick={() => {
                  setInventarioTab('catalogo');
                  setInventarioMenuAbierto(true);
                  window.dispatchEvent(
                    new CustomEvent('fonella-inventario-tab', { detail: 'catalogo' }),
                  );
                }}
                className={`px-3 py-2.5 rounded-2xl flex items-center justify-between gap-1.5 transition-all ${pathname.startsWith('/inventario')
                  ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                  : 'text-white hover:bg-white/15'
                  }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Package className="w-4 h-4 text-[#0AA896] shrink-0" />
                  <span className="whitespace-nowrap">Inventario Juguetes</span>
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  {consultasJuguetesCount > 0 && (
                    <span
                      title="Consultas web de juguetes pendientes"
                      className="rounded-full bg-[#0AA896] px-1.5 py-0.5 text-[10px] font-black text-white shadow-xs"
                    >
                      {consultasJuguetesCount}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-expanded={inventarioMenuAbierto}
                    aria-label={
                      inventarioMenuAbierto
                        ? 'Ocultar submenú de inventario'
                        : 'Mostrar submenú de inventario'
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setInventarioMenuAbierto((prev) => !prev);
                    }}
                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                      pathname.startsWith('/inventario')
                        ? 'hover:bg-teal-50/80 dark:hover:bg-white/15 text-[#0AA896]'
                        : 'hover:bg-white/15 text-white/80'
                    }`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-300 ${
                        inventarioMenuAbierto ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </span>
              </Link>

              <div
                className="sidebar-submenu"
                data-open={inventarioMenuAbierto ? 'true' : 'false'}
                aria-hidden={!inventarioMenuAbierto}
              >
                <div className="sidebar-submenu-inner">
                  <div className="ml-3 pl-2 border-l border-white/25 space-y-1.5 py-0.5">
                    {(
                      [
                        { id: 'catalogo', label: 'Catálogo de Juguetes', Icon: Package },
                        { id: 'graficas', label: 'Gráficas de Ventas', Icon: BarChart3 },
                        { id: 'historial', label: 'Historial de Transacciones', Icon: History },
                        { id: 'consultas', label: 'Consultas Web', Icon: BellRing },
                      ] as const
                    ).map(({ id, label, Icon }, idx) => {
                      const activo = pathname.startsWith('/inventario') && inventarioTab === id;
                      return (
                        <Link
                          key={id}
                          href={`/inventario?tab=${id}`}
                          tabIndex={inventarioMenuAbierto ? 0 : -1}
                          style={{ '--d': idx } as React.CSSProperties}
                          onClick={() => {
                            setInventarioTab(id);
                            window.dispatchEvent(
                              new CustomEvent('fonella-inventario-tab', { detail: id }),
                            );
                          }}
                          className={`sidebar-subitem px-2.5 py-2 rounded-2xl flex items-center justify-between text-[11px] ${
                            activo
                              ? 'bg-white text-[#0E5666] shadow-lg border border-white font-extrabold'
                              : 'text-white/85 hover:bg-white/15 hover:text-white font-semibold'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                activo ? 'text-[#0AA896]' : 'text-teal-200'
                              }`}
                            />
                            <span className="whitespace-nowrap">{label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {id === 'consultas' && consultasJuguetesCount > 0 && (
                              <span className="ml-1.5 rounded-full bg-[#0AA896] px-1.5 py-0.5 text-[9.5px] font-black text-white shrink-0">
                                {consultasJuguetesCount}
                              </span>
                            )}
                            {activo && (
                              <span className="w-2 h-2 rounded-full bg-[#0AA896] shadow-xs shrink-0" />
                            )}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </nav>
        </div>

        <div className="relative z-10 mt-3 pt-3 border-t border-[#136A7B]/20 shrink-0">
          <SelectorTema variante="panel" />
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
                  href="/pacientes?tab=solicitudes"
                  onClick={() => {
                    setAlertaNuevaSolicitud(null);
                    setPacientesTab('solicitudes');
                    window.dispatchEvent(
                      new CustomEvent('fonella-pacientes-tab', { detail: 'solicitudes' }),
                    );
                  }}
                  className="rounded-xl bg-[#136A7B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0E5664]"
                >
                  Revisar en bandeja
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {alertaNuevaConsultaJuguete && (
        <div
          className={`fixed right-5 z-50 max-w-sm w-full rounded-2xl border border-[#DF9B78]/50 bg-white p-4 shadow-2xl ${
            alertaNuevaSolicitud ? 'bottom-44' : 'bottom-5'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#DF9B78]">
              <Package className="h-5 w-5 animate-bounce" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#DF9B78]">
                  {alertaNuevaConsultaJuguete.enListaEspera
                    ? 'Nueva lista de espera web'
                    : 'Nueva consulta web de juguete'}
                </span>
                <button
                  type="button"
                  onClick={() => setAlertaNuevaConsultaJuguete(null)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-0.5 text-sm font-bold text-[#094A57] truncate">
                {alertaNuevaConsultaJuguete.interesado}
              </p>
              <p className="text-xs text-slate-600 truncate">
                {alertaNuevaConsultaJuguete.juguete} · {alertaNuevaConsultaJuguete.cantidad} un.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <Link
                  href="/inventario?tab=consultas"
                  onClick={() => setAlertaNuevaConsultaJuguete(null)}
                  className="rounded-xl bg-[#0AA896] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#099686]"
                >
                  Ir a Consultas Web
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 ml-64 lg:ml-72 relative flex flex-col min-h-screen overflow-x-hidden">
        <div
          className={`fixed inset-0 md:left-64 lg:left-72 bg-cover bg-no-repeat pointer-events-none filter brightness-95 transition-opacity duration-1000 ${
            fondoIndex === 0 ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            backgroundImage: "url('/images/panel-bg.jpg')",
            backgroundPosition: "center 12%",
          }}
        />

        <div
          className={`fixed inset-0 md:left-64 lg:left-72 bg-cover bg-no-repeat pointer-events-none filter brightness-95 transition-opacity duration-1000 ${
            fondoIndex === 1 ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            backgroundImage: "url('/images/panel-bg-2.jpg')",
            backgroundPosition: "center 12%",
          }}
        />

        <div className="fixed inset-0 md:left-64 lg:left-72 bg-gradient-to-br from-[#FAF6F0]/75 via-[#F5ECDD]/60 to-[#FAF6F0]/80 backdrop-blur-[1.5px] pointer-events-none" />

        <main className="panel-contenido relative z-10 flex-1 min-w-0 w-full p-4 sm:p-6 lg:p-7 xl:p-8 max-w-[1600px] mx-auto">
          {children}
        </main>
      </div>
    </div>
      )}
    </>
  );
}
