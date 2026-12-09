'use client';

import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  UserPlus,
  ShieldAlert,
  CheckCircle2,
  X,
  Mail,
  Lock,
  User,
  Award,
  AlertTriangle,
  Eye,
  EyeOff,
  Pencil,
  Camera,
  Trash2,
  Archive,
  Check,
  RotateCcw,
  ChevronDown,
  Image as ImageIcon,
  Plus,
} from 'lucide-react';
import { apiService, Usuario } from '@/services/api';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,}$/;

export default function PersonalPage() {
  const [personal, setPersonal] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalArchivadosAbierto, setModalArchivadosAbierto] = useState(false);
  const [modoModal, setModoModal] = useState<'crear' | 'editar'>('crear');
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null);
  const [menuAbiertoId, setMenuAbiertoId] = useState<string | null>(null);
  const [menuPosicion, setMenuPosicion] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [usuarioAEliminar, setUsuarioAEliminar] = useState<Usuario | null>(null);
  const [eliminandoUsuario, setEliminandoUsuario] = useState(false);

  const esPerfilBarbara = (u: Usuario) => {
    const norm = (u.nombreCompleto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return (
      u.email?.toLowerCase() === 'barbara.ccucho@fonella.co' ||
      u.email?.toLowerCase().includes('barbara') ||
      norm.includes('barbara')
    );
  };

  const handleConfirmarEliminarUsuario = async () => {
    if (!usuarioAEliminar) return;
    setEliminandoUsuario(true);
    try {
      const res = await apiService.eliminarPersonal(usuarioAEliminar.id);
      setUsuarioAEliminar(null);
      setFeedback({ tipo: 'exito', texto: res.mensaje });
      await cargarPersonal();
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err?.message || 'Error al eliminar la cuenta de personal.',
      });
    } finally {
      setEliminandoUsuario(false);
    }
  };

  const [feedback, setFeedback] = useState<{
    tipo: 'exito' | 'error';
    texto: string;
  } | null>(null);
  const [contadorFeedback, setContadorFeedback] = useState<number>(5);

  // Estados del Formulario
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [rol, setRol] = useState<'FONOAUDIOLOGA' | 'ASISTENTE'>('ASISTENTE');
  const [registroRethus, setRegistroRethus] = useState('');
  const [fotoPreview, setFotoPreview] = useState<string>('');
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Configuración de Fotos del Portal Público (solo cuando se edita a Fonoaudióloga)
  const [tabModalBarbara, setTabModalBarbara] = useState<'cuenta' | 'portal'>('cuenta');
  const [fotoPortalPresentacion, setFotoPortalPresentacion] = useState<string>('/images/barbara-avatar.jpg');
  const [carruselPortal, setCarruselPortal] = useState<
    { src: string; titulo: string; descripcion: string }[]
  >([
    {
      src: '/images/terapia-fonoaudiologica.jpg',
      titulo: 'Atención Fonoaudiológica Personalizada',
      descripcion: 'Acompañamiento cercano y especializado durante cada proceso terapéutico.',
    },
    {
      src: '/images/evaluacion-clinica.jpg',
      titulo: 'Evaluación Fonoaudiológica',
      descripcion: 'Valoración profesional para identificar necesidades y orientar la intervención.',
    },
    {
      src: '/images/material-didactico.jpg',
      titulo: 'Material Didáctico Propio',
      descripcion: 'Estimulación sensorial y lúdica mediante materiales de apoyo terapéutico.',
    },
  ]);
  const [guardandoPortal, setGuardandoPortal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fotoPresentacionInputRef = useRef<HTMLInputElement>(null);

  const cargarPersonal = async () => {
    try {
      setLoading(true);
      const data = await apiService.listarPersonal();
      setPersonal(data);
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err.message || 'No se pudo cargar la lista de personal.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarPersonal();
    setMounted(true);
  }, []);

  // Cerrar menú de acciones al hacer clic fuera, scroll o resize
  useEffect(() => {
    const handleClickFuera = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.menu-acciones-container')) {
        setMenuAbiertoId(null);
        setMenuPosicion(null);
      }
    };

    const handleScrollOrResize = () => {
      setMenuAbiertoId(null);
      setMenuPosicion(null);
    };

    document.addEventListener('click', handleClickFuera);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('click', handleClickFuera);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, []);

  // Temporizador regresivo de 5 segundos para cerrar la notificación de feedback
  useEffect(() => {
    if (!feedback) return;

    setContadorFeedback(5);

    const interval = setInterval(() => {
      setContadorFeedback((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setFeedback(null);
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [feedback]);

  const abrirModalCrear = () => {
    setModoModal('crear');
    setUsuarioSeleccionado(null);
    setNombreCompleto('');
    setEmail('');
    setPassword('');
    setRol('ASISTENTE');
    setRegistroRethus('');
    setFotoPreview('');
    setFormError(null);
    setMostrarPassword(false);
    setModalAbierto(true);
  };

  const abrirModalEditar = (u: Usuario) => {
    setModoModal('editar');
    setUsuarioSeleccionado(u);
    setNombreCompleto(u.nombreCompleto);
    setEmail(u.email);
    setPassword('');
    setRol(u.rol);
    setRegistroRethus(u.registroRethus || '');
    setFotoPreview(u.fotoPerfilUrl || (u.rol === 'FONOAUDIOLOGA' ? '/images/barbara-avatar.jpg' : ''));
    setFormError(null);
    setMostrarPassword(false);
    setTabModalBarbara('cuenta');
    if (u.rol === 'FONOAUDIOLOGA') {
      apiService
        .obtenerPortalPublico()
        .then((cfg) => {
          setFotoPortalPresentacion(cfg.fotoPresentacionUrl || '/images/barbara-avatar.jpg');
          if (Array.isArray(cfg.carruselImagenes) && cfg.carruselImagenes.length > 0) {
            setCarruselPortal(cfg.carruselImagenes);
          }
        })
        .catch(() => {});
    }
    setModalAbierto(true);
  };

  const leerImagenComoDataUrl = (file: File, onReady: (dataUrl: string) => void) => {
    const formatosValidos = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!formatosValidos.includes(file.type.toLowerCase())) {
      setFormError('Formato no compatible. Solo se permiten imágenes JPG o PNG.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('La imagen supera el límite de 5 MB para el portal público.');
      return;
    }
    setFormError(null);
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        onReady(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGuardarPortalPublico = async () => {
    if (carruselPortal.some((f) => !f.src || !f.titulo.trim())) {
      setFormError('Cada fotografía del carrusel debe tener imagen y título.');
      return;
    }
    try {
      setGuardandoPortal(true);
      setFormError(null);
      await apiService.actualizarPortalPublico({
        fotoPresentacionUrl:
          fotoPortalPresentacion === '/images/barbara-avatar.jpg'
            ? null
            : fotoPortalPresentacion,
        carruselImagenes: carruselPortal.map((f) => ({
          src: f.src,
          titulo: f.titulo.trim(),
          descripcion: f.descripcion.trim(),
        })),
      });
      setModalAbierto(false);
      setFeedback({
        tipo: 'exito',
        texto: 'Fotografías del portal público actualizadas correctamente.',
      });
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudieron guardar las fotos del portal.',
      );
    } finally {
      setGuardandoPortal(false);
    }
  };

  const handleSeleccionarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validación estricta de formato (JPG / PNG)
    const formatosValidos = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!formatosValidos.includes(file.type.toLowerCase())) {
      setFormError('Formato no compatible. Solo se permiten imágenes en formato JPG o PNG.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Validación de tamaño máximo (10 MB)
    const MAX_MB = 10;
    if (file.size > MAX_MB * 1024 * 1024) {
      setFormError(`La fotografía seleccionada supera el límite máximo de ${MAX_MB} MB.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setFormError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Redimensionar suavemente a un máx de 1200px para almacenamiento óptimo sin perder calidad
        const maxDim = 1200;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const formatoSalida = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(formatoSalida, 0.90);
          setFotoPreview(dataUrl);
        } else {
          setFotoPreview(reader.result as string);
        }
      };
      img.onerror = () => {
        setFormError('No se pudo procesar la imagen seleccionada.');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const validarPasswordComplejidad = (pass: string) => {
    return PASSWORD_REGEX.test(pass);
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validación de contraseña según el modo
    if (modoModal === 'crear') {
      if (!validarPasswordComplejidad(password)) {
        setFormError(
          'La contraseña no cumple los requisitos: mínimo 8 caracteres, al menos 1 mayúscula, 1 minúscula, 1 número y 1 carácter especial.'
        );
        return;
      }
    } else if (password.trim().length > 0) {
      if (!validarPasswordComplejidad(password)) {
        setFormError(
          'La nueva contraseña debe contener mínimo 8 caracteres, al menos 1 mayúscula, 1 minúscula, 1 número y 1 carácter especial.'
        );
        return;
      }
    }

    setGuardando(true);

    try {
      if (modoModal === 'crear') {
        const res = await apiService.crearPersonal({
          nombreCompleto,
          email,
          password,
          rol,
          registroRethus: rol === 'FONOAUDIOLOGA' ? registroRethus : undefined,
          fotoPerfilUrl: fotoPreview || undefined,
        });

        setFeedback({
          tipo: 'exito',
          texto: res.mensaje || `Cuenta para "${nombreCompleto}" registrada exitosamente. Se envió un correo a ${email} para su activación.`,
        });
      } else if (usuarioSeleccionado) {
        await apiService.actualizarPersonal(usuarioSeleccionado.id, {
          nombreCompleto,
          email,
          password: password.trim() ? password : undefined,
          rol: usuarioSeleccionado.email === 'barbara.ccucho@fonella.co' ? 'FONOAUDIOLOGA' : rol,
          registroRethus: rol === 'FONOAUDIOLOGA' ? registroRethus : undefined,
          fotoPerfilUrl: fotoPreview || '',
        });

        setFeedback({
          tipo: 'exito',
          texto: `Información de "${nombreCompleto}" actualizada correctamente.`,
        });
      }

      setModalAbierto(false);
      await cargarPersonal();
    } catch (err: any) {
      setFormError(err.message || 'Error al procesar la solicitud.');
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleEstado = async (u: Usuario) => {
    const nuevoEstado = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    const accion = nuevoEstado === 'INACTIVO' ? 'desactivar' : 'activar';

    if (
      !confirm(
        `¿Estás segura de que deseas ${accion} la cuenta de ${u.nombreCompleto}?`
      )
    ) {
      return;
    }

    try {
      await apiService.cambiarEstado(u.id, nuevoEstado);
      setFeedback({
        tipo: 'exito',
        texto: `La cuenta de ${u.nombreCompleto} ahora está ${nuevoEstado}.`,
      });
      await cargarPersonal();
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err.message || `No se pudo cambiar el estado de la cuenta.`,
      });
    }
  };

  const handleOcultarCuenta = async (u: Usuario) => {
    if (
      !confirm(
        `¿Deseas ocultar del panel la cuenta de ${u.nombreCompleto}? Seguirá manteniendo su estado actual (${u.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}) y podrás restaurarla en cualquier momento desde "Cuentas Archivadas".`
      )
    ) {
      return;
    }

    try {
      await apiService.actualizarPersonal(u.id, { ocultoEnPanel: true });
      setFeedback({
        tipo: 'exito',
        texto: `Cuenta de ${u.nombreCompleto} archivada. Puedes restaurarla desde el botón "Cuentas Archivadas".`,
      });
      await cargarPersonal();
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err.message || 'No se pudo ocultar la cuenta.',
      });
    }
  };

  const handleRestaurarCuenta = async (u: Usuario) => {
    try {
      await apiService.actualizarPersonal(u.id, { ocultoEnPanel: false });
      setFeedback({
        tipo: 'exito',
        texto: `Cuenta de ${u.nombreCompleto} restaurada exitosamente al panel principal.`,
      });
      await cargarPersonal();
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err.message || 'No se pudo restaurar la cuenta.',
      });
    }
  };

  const handleReenviarActivacion = async (u: Usuario) => {
    try {
      setLoading(true);
      const res = await apiService.reenviarActivacionPersonal(u.id);
      setFeedback({
        tipo: 'exito',
        texto: res.mensaje || `Correo de activación reenviado a ${u.email}.`,
      });
      await cargarPersonal();
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err.message || 'Error al reenviar el correo de activación.',
      });
    } finally {
      setLoading(false);
    }
  };

  // Cuentas visibles en panel y cuentas archivadas
  const personalVisible = personal.filter((u) => !u.ocultoEnPanel);
  const personalArchivado = personal.filter((u) => u.ocultoEnPanel);

  // Verificadores de complejidad de contraseña en tiempo real
  const passLongitudOk = password.length >= 8;
  const passMayusculaOk = /[A-Z]/.test(password);
  const passMinusculaOk = /[a-z]/.test(password);
  const passNumeroOk = /\d/.test(password);
  const passEspecialOk = /[^a-zA-Z0-9]/.test(password);

  return (
    <div className="w-full max-w-[1240px] mx-auto space-y-6">
      {/* 1. Header Card Principal Responsivo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0AA896] to-[#136A7B] text-white flex items-center justify-center shadow-md shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#094A57]">
              Gestión de Personal
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
              Administra las cuentas y permisos del equipo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {/* Botón de Cuentas Archivadas / Ocultas */}
          <button
            onClick={() => setModalArchivadosAbierto(true)}
            className={`h-[42px] px-5 rounded-2xl font-bold text-xs sm:text-sm shadow-[0_6px_16px_-3px_rgba(9,74,87,0.22),0_2px_6px_-1px_rgba(9,74,87,0.12)] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.30)] transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer border ${
              personalArchivado.length > 0
                ? 'bg-amber-50/90 border-amber-400 text-amber-900 hover:bg-amber-100'
                : 'bg-white border-[#136A7B]/35 text-[#094A57] hover:bg-[#F2F9F8]'
            }`}
            title="Ver cuentas inactivas archivadas u ocultas"
          >
            <Archive className="w-4 h-4 text-[#136A7B]" />
            <span>Cuentas Archivadas ({personalArchivado.length})</span>
          </button>

          {/* Botón de Registrar Nueva Secretaria */}
          <button
            onClick={abrirModalCrear}
            className="btn-sheen h-[42px] bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5563] text-white px-5 rounded-2xl font-bold text-xs sm:text-sm shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Registrar Nueva Secretaria</span>
          </button>
        </div>
      </div>

      {/* 2. Banner de Feedback Global con Difuminado Glassmorphism y Contador */}
      {feedback && (
        <div
          className={`px-5 py-3.5 rounded-2xl flex items-center justify-between text-xs sm:text-sm animate-fade-in shadow-xl border backdrop-blur-lg transition-all ${
            feedback.tipo === 'exito'
              ? 'bg-gradient-to-r from-emerald-600/85 via-emerald-700/85 to-teal-700/85 border-emerald-400/50 text-white shadow-emerald-950/15'
              : 'bg-gradient-to-r from-rose-600/85 via-rose-700/85 to-red-700/85 border-rose-400/50 text-white shadow-rose-950/15'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="p-1 bg-white/20 rounded-lg shrink-0">
              {feedback.tipo === 'exito' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-100" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-100" />
              )}
            </div>
            <span className="font-extrabold tracking-wide">{feedback.texto}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Contador de 5 segundos que se actualiza en tiempo real */}
            <span className="text-[11px] font-black font-mono px-2 py-0.5 rounded-full bg-white/20 text-white/95 shadow-xs border border-white/25">
              {contadorFeedback}s
            </span>
            <button
              onClick={() => setFeedback(null)}
              className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              title="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Tabla de Personal con Ajuste Dinámico de Altura (Responsive a los datos) */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] border border-[#136A7B]/25 overflow-hidden w-full">
        {loading ? (
          <div className="p-16 text-center text-gray-500">
            <div className="space-y-3 mb-5 max-w-2xl mx-auto" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="gp-skel h-9 w-9 rounded-full shrink-0" />
                  <div className="gp-skel h-4 flex-1 rounded-full" />
                  <div className="gp-skel h-4 w-20 rounded-full" />
                </div>
              ))}
            </div>
            <p className="text-xs font-semibold text-[#136A7B]">
              Cargando cuentas de personal desde PostgreSQL...
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                  <th className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    <span>Nombre Completo</span>
                  </th>
                  <th className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                      <span>Correo Institucional</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-2 sm:px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                      <span>Rol RBAC</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-2 sm:px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                      <span>Registro ReTHUS</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-2 sm:px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                      <span>Estado</span>
                    </div>
                  </th>
                  <th className="w-[1%] py-3.5 pl-3 pr-5 sm:pl-4 sm:pr-7 text-left whitespace-nowrap">
                    <div className="flex items-center justify-start gap-2">
                      <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                      <span>Acciones</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {personalVisible.map((u, index) => {
                  const esFonoaudiologa = u.rol === 'FONOAUDIOLOGA';
                  const activo = u.estado === 'ACTIVO';
                  const fotoUrl = u.fotoPerfilUrl || (u.rol === 'FONOAUDIOLOGA' ? '/images/barbara-avatar.jpg' : null);

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-[#FAF6F0]/80 transition-colors"
                    >
                      {/* Colaborador con Foto o Inicial */}
                      <td className="py-3 px-3 sm:px-4">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          {fotoUrl ? (
                            <img
                              src={fotoUrl}
                              alt={u.nombreCompleto}
                              className="w-9 h-9 rounded-full object-cover border border-[#136A7B]/30 shadow-xs ring-2 ring-emerald-50 shrink-0 bg-white"
                            />
                          ) : (
                            <div className="gp-avatar w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0">
                              {u.nombreCompleto.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 text-xs sm:text-sm whitespace-nowrap">
                              {u.nombreCompleto}
                            </p>
                            <p className="text-[9.5px] text-gray-400 font-mono mt-0.5 whitespace-nowrap">
                              ID: {u.id.slice(0, 8)}...
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Correo Institucional */}
                      <td className="py-3 px-3 sm:px-4 font-medium text-slate-700 text-xs sm:text-sm whitespace-nowrap">
                        {u.email}
                      </td>

                      {/* Rol RBAC */}
                      <td className="py-3 px-2 sm:px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] sm:text-[10.5px] font-bold ${
                            u.rol === 'FONOAUDIOLOGA'
                              ? 'bg-[#136A7B] text-white shadow-xs'
                              : 'bg-[#0AA896]/15 text-[#00796B] border border-[#0AA896]/30'
                          }`}
                        >
                          {u.rol === 'FONOAUDIOLOGA' ? 'Fonoaudióloga' : 'Asistente / Recepción'}
                        </span>
                      </td>

                      {/* Registro ReTHUS */}
                      <td className="py-3 px-2 sm:px-3 whitespace-nowrap">
                        {u.registroRethus ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] sm:text-[10.5px] font-black bg-[#FAF6F0] text-gray-800 border border-[#DF9B78]/40 shadow-xs">
                            {u.registroRethus}
                          </span>
                        ) : (
                          <span className="text-[11px] text-gray-400 italic">No aplica</span>
                        )}
                      </td>

                      {/* Estado */}
                      <td className="py-3 px-2 sm:px-3 whitespace-nowrap">
                        {activo ? (
                          <span className="pop-in inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            <span>ACTIVO</span>
                          </span>
                        ) : u.pendienteActivacion ? (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[10.5px] font-bold bg-amber-50 text-amber-800 border border-amber-300 shadow-xs"
                            title="Cuenta creada, pendiente de confirmación vía correo"
                          >
                            <Mail className="w-3 h-3 text-amber-600" />
                            <span>Pendiente Activación</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                            <span>INACTIVO</span>
                          </span>
                        )}
                      </td>

                      {/* Acciones Integradas */}
                      <td className="py-3 pl-3 pr-5 sm:pl-4 sm:pr-7 text-left whitespace-nowrap relative">
                        {esPerfilBarbara(u) ? (
                          /* Perfil principal Dra. Bárbara: solo Editar (protegido contra eliminación) */
                          <div className="flex items-center justify-start gap-1.5">
                            <button
                              type="button"
                              onClick={() => abrirModalEditar(u)}
                              className="gp-accion inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#136A7B]/40 text-[#094A57] hover:bg-[#F2F9F8] transition-all text-xs font-bold shadow-[0_4px_10px_-2px_rgba(9,74,87,0.16)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.24)] cursor-pointer bg-white"
                              title="Editar información"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#094A57]" />
                              <span>Editar</span>
                            </button>
                          </div>
                        ) : (
                          /* Asistente o nueva Fonoaudióloga: Botón Split Editar con Menú Apilado */
                          <div className="relative inline-block text-left menu-acciones-container">
                            <div className="inline-flex items-stretch rounded-xl border border-[#136A7B]/40 bg-white shadow-[0_4px_10px_-2px_rgba(9,74,87,0.16)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.24)] transition-all overflow-hidden">
                              <button
                                type="button"
                                onClick={() => abrirModalEditar(u)}
                                className="px-3 py-1.5 text-xs font-bold text-[#094A57] hover:bg-[#F2F9F8] transition-colors flex items-center cursor-pointer"
                                title="Editar cuenta"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (menuAbiertoId === u.id) {
                                    setMenuAbiertoId(null);
                                    setMenuPosicion(null);
                                  } else {
                                    const splitButton = e.currentTarget.parentElement || e.currentTarget;
                                    const rect = splitButton.getBoundingClientRect();
                                    const espacioAbajo = window.innerHeight - rect.bottom;
                                    const abrirArriba = espacioAbajo < 180;

                                    setMenuAbiertoId(u.id);
                                    setMenuPosicion({
                                      top: abrirArriba ? Math.round(rect.top - 165) : Math.round(rect.bottom + 1),
                                      left: Math.round(rect.right - 184),
                                    });
                                  }
                                }}
                                className="px-2 py-1.5 border-l border-[#136A7B]/25 text-[#094A57] hover:bg-[#F2F9F8] transition-colors flex items-center justify-center cursor-pointer"
                                title="Ver más opciones"
                              >
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                    menuAbiertoId === u.id ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Menú Desplegable Flotante Portal (Directo a body: Cero offsets, pegado al botón, sobresale libremente) */}
      {mounted && menuAbiertoId && menuPosicion && typeof document !== 'undefined' && createPortal(
        (() => {
          const u = personalVisible.find((p) => p.id === menuAbiertoId);
          if (!u) return null;
          const activo = u.estado === 'ACTIVO';

          return (
            <div
              style={{
                position: 'fixed',
                top: `${menuPosicion.top}px`,
                left: `${menuPosicion.left}px`,
                width: '184px',
              }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 z-[9999] text-left divide-y divide-slate-100 animate-fade-in menu-acciones-container"
            >
              {/* 1. Reenviar Activación (Solo si está pendiente) */}
              {!activo && u.pendienteActivacion && (
                <div className="py-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuAbiertoId(null);
                      setMenuPosicion(null);
                      handleReenviarActivacion(u);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-amber-600" />
                    <span>Reenviar Activación</span>
                  </button>
                </div>
              )}

              {/* 2. Activar / Desactivar y Ocultar (Solo Asistente) */}
              {u.rol === 'ASISTENTE' && (
                <>
                  <div className="py-0.5">
                    {activo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuAbiertoId(null);
                          setMenuPosicion(null);
                          handleToggleEstado(u);
                        }}
                        className="w-full px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                        <span>Desactivar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuAbiertoId(null);
                          setMenuPosicion(null);
                          handleToggleEstado(u);
                        }}
                        className="w-full px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Activar</span>
                      </button>
                    )}
                  </div>

                  <div className="py-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuAbiertoId(null);
                        setMenuPosicion(null);
                        handleOcultarCuenta(u);
                      }}
                      className="w-full px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 transition-colors cursor-pointer"
                      title="Ocultar esta cuenta del panel principal"
                    >
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                      <span>Ocultar</span>
                    </button>
                  </div>
                </>
              )}

              {/* 3. Eliminar usuario (Asistente o nueva Fonoaudióloga, nunca Bárbara) */}
              {!esPerfilBarbara(u) && (
                <div className="py-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuAbiertoId(null);
                      setMenuPosicion(null);
                      setUsuarioAEliminar(u);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Eliminar usuario</span>
                  </button>
                </div>
              )}
            </div>
          );
        })(),
        document.body
      )}

      {usuarioAEliminar && (
        <div
          className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/55 backdrop-blur-sm z-[80] flex items-center justify-center p-4"
          onClick={() => !eliminandoUsuario && setUsuarioAEliminar(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#094A57]">
                  Eliminar cuenta de personal
                </h3>
                <p className="text-xs text-slate-500">
                  {usuarioAEliminar.rol === 'FONOAUDIOLOGA'
                    ? 'Fonoaudióloga adicional'
                    : 'Cuenta de asistente'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs text-slate-700">
              ¿Seguro que deseas eliminar a{' '}
              <strong className="text-[#094A57]">{usuarioAEliminar.nombreCompleto}</strong>{' '}
              ({usuarioAEliminar.email})?
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={eliminandoUsuario}
                onClick={() => setUsuarioAEliminar(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminandoUsuario}
                onClick={handleConfirmarEliminarUsuario}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {eliminandoUsuario ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal para Añadir o Editar Cuenta de Personal */}
      {modalAbierto && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/50 backdrop-blur-[3px] z-50 flex items-center justify-center p-5 sm:p-7 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-white/60">
            {/* Cabecera Naranja Terracota con Título Dinámico y Botón Rojo de Cerrar */}
            <div className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] px-6 py-4 flex items-center justify-between text-white shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-white/20 rounded-xl">
                  {modoModal === 'crear' ? (
                    <UserPlus className="w-5 h-5 text-white" />
                  ) : (
                    <Pencil className="w-5 h-5 text-white" />
                  )}
                </div>
                <h3 className="text-base font-black tracking-tight text-white">
                  {modoModal === 'crear'
                    ? 'Añadir Nueva Cuenta de Secretaria'
                    : usuarioSeleccionado?.email === 'barbara.ccucho@fonella.co'
                    ? 'Editar Perfil Profesional (Dra. Bárbara)'
                    : `Editar Cuenta de ${usuarioSeleccionado?.nombreCompleto}`}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cuerpo del Formulario */}
            <div className="p-6 space-y-4 max-h-[85vh] overflow-y-auto">
              {modoModal === 'editar' && usuarioSeleccionado?.rol === 'FONOAUDIOLOGA' && (
                <div className="flex items-center gap-2 p-1 rounded-2xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setTabModalBarbara('cuenta');
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      tabModalBarbara === 'cuenta'
                        ? 'bg-white text-[#094A57] shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Datos de Cuenta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setTabModalBarbara('portal');
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      tabModalBarbara === 'portal'
                        ? 'bg-white text-[#094A57] shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#0AA896]" />
                    <span>Fotos del Portal Público</span>
                  </button>
                </div>
              )}

              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              {tabModalBarbara === 'portal' &&
              modoModal === 'editar' &&
              usuarioSeleccionado?.rol === 'FONOAUDIOLOGA' ? (
                <div className="space-y-4">
                  {/* 1. Foto de Presentación Pública */}
                  <div className="p-4 rounded-2xl border border-[#136A7B]/20 bg-[#FAF6F0]/70 space-y-3">
                    <div>
                      <h4 className="text-xs font-extrabold text-[#094A57]">
                        Foto Principal de Presentación (Portal Web)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Es la fotografía que aparece en la tarjeta principal de presentación.
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <img
                        src={fotoPortalPresentacion}
                        alt="Foto presentación portal"
                        className="w-20 h-20 rounded-2xl object-cover object-top border-2 border-[#136A7B]/30 bg-white shrink-0"
                      />
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={fotoPresentacionInputRef}
                          type="file"
                          accept="image/png, image/jpeg, image/jpg"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              leerImagenComoDataUrl(f, (url) => setFotoPortalPresentacion(url));
                            }
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => fotoPresentacionInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#136A7B]/35 text-[#094A57] hover:bg-[#F2F9F8] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#0AA896]" />
                          <span>Cambiar foto</span>
                        </button>
                        {fotoPreview && (
                          <button
                            type="button"
                            onClick={() => setFotoPortalPresentacion(fotoPreview)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                          >
                            Usar foto de perfil
                          </button>
                        )}
                        {fotoPortalPresentacion !== '/images/barbara-avatar.jpg' && (
                          <button
                            type="button"
                            onClick={() => setFotoPortalPresentacion('/images/barbara-avatar.jpg')}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Restaurar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2. Carrusel "Nuestro Trabajo" */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-extrabold text-[#094A57]">
                          Carrusel &quot;Nuestro Trabajo&quot; ({carruselPortal.length}/6)
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Fotos, títulos y descripciones del carrusel público.
                        </p>
                      </div>
                      {carruselPortal.length < 6 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCarruselPortal((prev) => [
                              ...prev,
                              {
                                src: '/images/terapia-fonoaudiologica.jpg',
                                titulo: 'Nueva sesión terapéutica',
                                descripcion: 'Descripción breve de la actividad en consultorio.',
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#E6F5F1] hover:bg-[#d2ede6] text-[#094A57] text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar foto</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                      {carruselPortal.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-2xl border border-slate-200 bg-white flex items-start gap-3"
                        >
                          <div className="shrink-0 space-y-1.5 text-center">
                            <img
                              src={item.src}
                              alt={item.titulo || `Foto ${idx + 1}`}
                              className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                            />
                            <label className="block text-[10px] font-bold text-[#0AA896] hover:text-[#094A57] cursor-pointer">
                              Cambiar
                              <input
                                type="file"
                                accept="image/png, image/jpeg, image/jpg"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    leerImagenComoDataUrl(f, (url) => {
                                      setCarruselPortal((prev) =>
                                        prev.map((p, i) => (i === idx ? { ...p, src: url } : p)),
                                      );
                                    });
                                  }
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>

                          <div className="flex-1 space-y-1.5 min-w-0">
                            <input
                              type="text"
                              value={item.titulo}
                              onChange={(e) =>
                                setCarruselPortal((prev) =>
                                  prev.map((p, i) =>
                                    i === idx ? { ...p, titulo: e.target.value } : p,
                                  ),
                                )
                              }
                              placeholder="Título de la fotografía"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0AA896]"
                            />
                            <input
                              type="text"
                              value={item.descripcion}
                              onChange={(e) =>
                                setCarruselPortal((prev) =>
                                  prev.map((p, i) =>
                                    i === idx ? { ...p, descripcion: e.target.value } : p,
                                  ),
                                )
                              }
                              placeholder="Descripción breve"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] text-slate-600 focus:outline-none focus:border-[#0AA896]"
                            />
                          </div>

                          {carruselPortal.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setCarruselPortal((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                              title="Quitar fotografía del carrusel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setModalAbierto(false)}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={guardandoPortal}
                      onClick={handleGuardarPortalPublico}
                      className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                    >
                      {guardandoPortal ? 'Guardando...' : 'Guardar Fotos del Portal'}
                    </button>
                  </div>
                </div>
              ) : (
              <form onSubmit={handleGuardar} className="space-y-4">
                {/* 1.2 Sección para Subir / Cambiar Fotografía de Perfil */}
                <div className="flex items-center gap-4 p-3.5 bg-[#FAF6F0] rounded-2xl border border-[#DF9B78]/30">
                  <div className="relative group shrink-0">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-sm border-2 border-[#136A7B]/40 bg-white flex items-center justify-center">
                      {fotoPreview ? (
                        <img
                          src={fotoPreview}
                          alt="Foto Perfil"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#DF9B78]/20 flex items-center justify-center text-[#B86E47] font-black text-xl">
                          {nombreCompleto ? nombreCompleto.charAt(0) : 'U'}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute -bottom-1.5 -right-1.5 p-1.5 bg-[#136A7B] hover:bg-[#0AA896] text-white rounded-xl shadow-md transition-all cursor-pointer"
                      title="Subir fotografía (JPG o PNG, máx. 10 MB)"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/jpg"
                      onChange={handleSeleccionarFoto}
                      className="hidden"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#136A7B]">
                      Fotografía de Perfil
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      Formatos: <span className="font-bold text-slate-700">JPG o PNG</span>. Máximo: <span className="font-bold text-[#136A7B]">10 MB</span>.
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Haz clic en la cámara para seleccionar la imagen.
                    </p>
                    {fotoPreview && (
                      <button
                        type="button"
                        onClick={() => setFotoPreview('')}
                        className="text-[11px] text-rose-600 hover:underline font-semibold mt-1 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Quitar fotografía</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Nombre Completo */}
                <div>
                  <label className="block text-xs font-bold text-[#136A7B] mb-1">
                    Nombre Completo *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={nombreCompleto}
                      onChange={(e) => setNombreCompleto(e.target.value)}
                      placeholder="Ej: Valeria Ríos"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#136A7B] bg-white"
                    />
                  </div>
                </div>

                {/* Correo Electrónico */}
                <div>
                  <label className="block text-xs font-bold text-[#136A7B] mb-1">
                    Correo Electrónico *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="valeria.recepcion@fonella.co"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#136A7B] bg-white"
                    />
                  </div>
                  {modoModal === 'crear' && (
                    <p className="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1">
                      <span>ℹ️ Se enviará un enlace de confirmación a este correo para activar la cuenta.</span>
                    </p>
                  )}
                </div>

                {/* Contraseña con Regla de Complejidad */}
                <div>
                  <label className="block text-xs font-bold text-[#136A7B] mb-1">
                    {modoModal === 'crear'
                      ? 'Contraseña Segura *'
                      : 'Nueva Contraseña (opcional)'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type={mostrarPassword ? 'text' : 'password'}
                      required={modoModal === 'crear'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={modoModal === 'crear' ? 'Ej: Fonella2026*' : 'Dejar en blanco para conservar la actual'}
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#136A7B] bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarPassword(!mostrarPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      {mostrarPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Checklist visual de requisitos de contraseña */}
                  {(modoModal === 'crear' || password.length > 0) && (
                    <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-[11px]">
                      <p className="font-bold text-slate-700">Requisitos de contraseña:</p>
                      <div className="grid grid-cols-2 gap-1 text-slate-600">
                        <div className={`flex items-center gap-1.5 ${passLongitudOk ? 'text-emerald-700 font-semibold' : ''}`}>
                          <Check className={`w-3.5 h-3.5 ${passLongitudOk ? 'text-emerald-600' : 'text-slate-300'}`} />
                          <span>Mínimo 8 caracteres</span>
                        </div>
                        <div className={`flex items-center gap-1.5 ${passMayusculaOk ? 'text-emerald-700 font-semibold' : ''}`}>
                          <Check className={`w-3.5 h-3.5 ${passMayusculaOk ? 'text-emerald-600' : 'text-slate-300'}`} />
                          <span>1 letra Mayúscula</span>
                        </div>
                        <div className={`flex items-center gap-1.5 ${passMinusculaOk ? 'text-emerald-700 font-semibold' : ''}`}>
                          <Check className={`w-3.5 h-3.5 ${passMinusculaOk ? 'text-emerald-600' : 'text-slate-300'}`} />
                          <span>1 letra Minúscula</span>
                        </div>
                        <div className={`flex items-center gap-1.5 ${passNumeroOk ? 'text-emerald-700 font-semibold' : ''}`}>
                          <Check className={`w-3.5 h-3.5 ${passNumeroOk ? 'text-emerald-600' : 'text-slate-300'}`} />
                          <span>1 Número</span>
                        </div>
                        <div className={`col-span-2 flex items-center gap-1.5 ${passEspecialOk ? 'text-emerald-700 font-semibold' : ''}`}>
                          <Check className={`w-3.5 h-3.5 ${passEspecialOk ? 'text-emerald-600' : 'text-slate-300'}`} />
                          <span>1 Carácter especial (!@#$%^&*...)</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Rol */}
                <div>
                  <label className="block text-xs font-bold text-[#136A7B] mb-1">
                    Rol en el Sistema *
                  </label>
                  <select
                    value={rol}
                    disabled={usuarioSeleccionado?.email === 'barbara.ccucho@fonella.co'}
                    onChange={(e) => setRol(e.target.value as any)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#136A7B] bg-white disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="ASISTENTE">Asistente / Recepcionista</option>
                    <option value="FONOAUDIOLOGA">Fonoaudióloga Colega</option>
                  </select>
                </div>

                {/* ReTHUS (Condicional) */}
                {rol === 'FONOAUDIOLOGA' && (
                  <div>
                    <label className="block text-xs font-bold text-[#136A7B] mb-1">
                      Código ReTHUS (Salud Colombia)
                    </label>
                    <div className="relative">
                      <Award className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={registroRethus}
                        onChange={(e) => setRegistroRethus(e.target.value)}
                        placeholder="RETHUS-76001XXXX"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#136A7B] bg-white"
                      />
                    </div>
                  </div>
                )}

                {/* Acciones del Modal */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                  >
                    {guardando
                      ? 'Guardando...'
                      : modoModal === 'crear'
                      ? 'Guardar Cuenta'
                      : 'Guardar Cambios'}
                  </button>
                </div>
              </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal para Cuentas Archivadas / Ocultas */}
      {modalArchivadosAbierto && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/50 backdrop-blur-[3px] z-50 flex items-center justify-center p-5 sm:p-7 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden border border-white/60">
            {/* Cabecera Naranja Terracota con Botón Rojo Cerrar */}
            <div className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] px-6 py-4 flex items-center justify-between text-white shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-white/20 rounded-xl">
                  <Archive className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight text-white">
                    Cuentas de Personal Archivadas
                  </h3>
                  <p className="text-[11px] text-white/80">
                    Cuentas inactivas que fueron ocultadas del panel de control
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalArchivadosAbierto(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contenido del Modal de Archivados */}
            <div className="p-6 max-h-[75vh] overflow-y-auto">
              {personalArchivado.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Archive className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">
                    No hay cuentas archivadas
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Desde el menú Editar → Ocultar puedes archivar una cuenta aquí sin cambiar su estado.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                  {personalArchivado.map((u) => {
                    const fotoUrl = u.fotoPerfilUrl || (u.rol === 'FONOAUDIOLOGA' ? '/images/barbara-avatar.jpg' : null);

                    return (
                      <div
                        key={u.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white hover:bg-[#FAF6F0]/60 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          {fotoUrl ? (
                            <img
                              src={fotoUrl}
                              alt={u.nombreCompleto}
                              className="w-10 h-10 rounded-full object-cover border border-[#136A7B]/20 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                              {u.nombreCompleto.charAt(0)}
                            </div>
                          )}

                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-900 text-sm">
                                {u.nombreCompleto}
                              </p>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  u.estado === 'ACTIVO'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-gray-100 text-gray-600 border-gray-200'
                                }`}
                              >
                                {u.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {u.email} • <span className="font-medium text-[#136A7B]">{u.rol === 'FONOAUDIOLOGA' ? 'Fonoaudióloga' : 'Asistente'}</span>
                            </p>
                          </div>
                        </div>

                        {/* Botón Restaurar al Panel */}
                        <button
                          onClick={() => handleRestaurarCuenta(u)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#136A7B] hover:bg-[#0AA896] text-white shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                          title="Restaurar y volver a mostrar en el panel principal"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restaurar al Panel</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setModalArchivadosAbierto(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
