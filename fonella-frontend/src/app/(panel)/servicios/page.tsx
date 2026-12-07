'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BriefcaseMedical,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Reveal from '@/components/ui/Reveal';
import ContadorAnimado from '@/components/ui/ContadorAnimado';
import { apiService, ServicioTerapeutico } from '@/services/api';

const MAX_IMAGEN_BYTES = 10 * 1024 * 1024; // 10 MB

export default function ServiciosPortalPage() {
  const [servicios, setServicios] = useState<ServicioTerapeutico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [exito, setExito] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Estado del modal de creación / edición
  const [modalAbierto, setModalAbierto] = useState(false);
  const [servicioEditando, setServicioEditando] =
    useState<ServicioTerapeutico | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [imagenUrl, setImagenUrl] = useState<string | null>(null);
  const [publicadoPortal, setPublicadoPortal] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estado de confirmación para eliminar
  const [servicioAEliminar, setServicioAEliminar] =
    useState<ServicioTerapeutico | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const cargarServicios = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const lista = await apiService.listarServiciosPanel();
      setServicios(lista);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los servicios terapéuticos.',
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarServicios();
  }, [cargarServicios]);

  const abrirModalCrear = () => {
    setServicioEditando(null);
    setNombre('');
    setDescripcion('');
    setImagenUrl(null);
    setPublicadoPortal(true);
    setErrorModal(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (s: ServicioTerapeutico) => {
    setServicioEditando(s);
    setNombre(s.nombre);
    setDescripcion(s.descripcion);
    setImagenUrl(s.imagenUrl || null);
    setPublicadoPortal(s.publicadoPortal ?? true);
    setErrorModal(null);
    setModalAbierto(true);
  };

  const handleSeleccionarImagen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorModal(null);

    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setErrorModal('Solo se permiten imágenes en formato PNG o JPG.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGEN_BYTES) {
      setErrorModal('La imagen supera el tamaño máximo permitido de 10 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagenUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGuardar = async (e: React.FormEvent, publicarAhora?: boolean) => {
    e.preventDefault();
    setErrorModal(null);

    if (!nombre.trim()) {
      setErrorModal('El nombre del servicio es obligatorio.');
      return;
    }
    if (!descripcion.trim()) {
      setErrorModal('La descripción breve es obligatoria.');
      return;
    }

    const visibilidadFinal =
      publicarAhora !== undefined ? publicarAhora : publicadoPortal;

    setGuardando(true);
    try {
      if (servicioEditando) {
        await apiService.actualizarServicio(servicioEditando.id, {
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          imagenUrl,
          publicadoPortal: visibilidadFinal,
        });
        setExito(`Servicio "${nombre.trim()}" actualizado correctamente.`);
      } else {
        await apiService.crearServicio({
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          imagenUrl,
          publicadoPortal: visibilidadFinal,
        });
        setExito(
          visibilidadFinal
            ? `Servicio "${nombre.trim()}" creado y publicado en el portal web.`
            : `Servicio "${nombre.trim()}" guardado como oculto en el portal.`,
        );
      }
      setModalAbierto(false);
      await cargarServicios();
    } catch (err) {
      setErrorModal(
        err instanceof Error ? err.message : 'Error guardando el servicio.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleTogglePortal = async (s: ServicioTerapeutico) => {
    const nuevoEstado = !(s.publicadoPortal ?? true);
    setProcesandoId(s.id);
    setError(null);
    setExito(null);
    try {
      await apiService.cambiarVisibilidadPortalServicio(s.id, nuevoEstado);
      setExito(
        nuevoEstado
          ? `"${s.nombre}" ahora es visible en el portal web.`
          : `"${s.nombre}" dejó de mostrarse en el portal web.`,
      );
      await cargarServicios();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar la visibilidad en el portal.',
      );
    } finally {
      setProcesandoId(null);
    }
  };

  const handleConfirmarEliminar = async () => {
    if (!servicioAEliminar) return;
    setProcesandoId(servicioAEliminar.id);
    setError(null);
    setExito(null);
    try {
      const res = await apiService.eliminarServicio(servicioAEliminar.id);
      setExito(res.mensaje);
      setServicioAEliminar(null);
      await cargarServicios();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar el servicio.',
      );
    } finally {
      setProcesandoId(null);
    }
  };

  const serviciosFiltrados = servicios.filter((s) => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    return (
      s.nombre.toLowerCase().includes(q) ||
      s.descripcion.toLowerCase().includes(q)
    );
  });

  const totalPublicados = servicios.filter(
    (s) => s.publicadoPortal ?? true,
  ).length;

  return (
    <div className="w-full max-w-[1240px] mx-auto space-y-6">
      {/* Encabezado */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-6 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] border border-[#136A7B]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0AA896] to-[#136A7B] text-white flex items-center justify-center shadow-md shrink-0">
            <BriefcaseMedical className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#094A57]">
              Servicios del Portal
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
              Gestiona los servicios visibles en la página pública.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirModalCrear}
          className="btn-sheen px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5563] text-white font-bold text-xs sm:text-sm shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Crear Servicio
        </button>
      </div>

      {exito && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-emerald-800 text-xs sm:text-sm font-bold shadow-xs">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            {exito}
          </span>
          <button
            type="button"
            onClick={() => setExito(null)}
            className="text-xs underline cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-rose-800 text-xs sm:text-sm font-bold shadow-xs">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs underline cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Barra de búsqueda y resumen */}
      <div className="bg-white/95 rounded-2xl p-4 border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md group">
          <Search className="w-4 h-4 text-slate-400 group-focus-within:text-[#0AA896] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar servicio por nombre o descripción..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-100/90 border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            Visibles en portal: <ContadorAnimado valor={totalPublicados} duracion={600} />
          </span>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            Total: <ContadorAnimado valor={servicios.length} duracion={600} />
          </span>
        </div>
      </div>

      {/* Cuadrícula de Servicios */}
      {cargando ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Cargando servicios">
          {[0, 1, 2].map((i) => (
            <div key={i} className="gp-skel-card bg-white/95 rounded-3xl border border-[#136A7B]/25 overflow-hidden">
              <div className="gp-skel h-36 w-full" />
              <div className="p-5 space-y-3">
                <div className="gp-skel h-4 w-2/3 rounded-full" />
                <div className="gp-skel h-3 w-full rounded-full" />
                <div className="gp-skel h-3 w-4/5 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : serviciosFiltrados.length === 0 ? (
        <div className="bg-white/95 rounded-3xl p-12 text-center text-slate-500 border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)]">
          <div className="gp-vacio-ico mx-auto mb-3"><BriefcaseMedical className="w-8 h-8 text-teal-600" /></div>
          <p className="text-sm font-bold text-slate-700">
            No se encontraron servicios con ese criterio.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {serviciosFiltrados.map((servicio, idx) => {
            const visible = servicio.publicadoPortal ?? true;
            return (
              <Reveal key={servicio.id} delay={Math.min(idx, 8) * 50} className="h-full [&>*]:h-full">
              <div
                className={`tarjeta-viva bg-white/95 rounded-3xl border shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] overflow-hidden flex flex-col justify-between transition-all ${
                  visible ? 'border-[#136A7B]/25' : 'border-amber-400/80 opacity-95'
                }`}
              >
                <div>
                  {servicio.imagenUrl ? (
                    <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                      <img
                        src={servicio.imagenUrl}
                        alt={servicio.nombre}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-extrabold border shadow-xs ${
                          visible
                            ? 'bg-emerald-50/95 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50/95 text-amber-800 border-amber-200'
                        }`}
                      >
                        {visible ? 'Visible en portal' : 'Oculto del portal'}
                      </span>
                    </div>
                  ) : (
                    <div className="px-5 pt-5 flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600">
                        <BriefcaseMedical className="w-5 h-5" />
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                          visible
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {visible ? 'Visible en portal' : 'Oculto del portal'}
                      </span>
                    </div>
                  )}

                  <div className="p-5 space-y-2">
                    <h3 className="text-base font-extrabold text-slate-800 leading-snug">
                      {servicio.nombre}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {servicio.descripcion}
                    </p>
                  </div>
                </div>

                {/* Botones de acción: Ocultar/Publicar, Editar y Eliminar */}
                <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    disabled={procesandoId === servicio.id}
                    onClick={() => handleTogglePortal(servicio)}
                    title={visible ? 'Dejar de mostrar en portal' : 'Publicar en portal'}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1 whitespace-nowrap shadow-[0_4px_10px_-2px_rgba(9,74,87,0.18)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.26)] transition-all cursor-pointer disabled:opacity-50 ${
                      visible
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-400/80'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-400/80'
                    }`}
                  >
                    {visible ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 shrink-0" />
                        <span>Ocultar</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Publicar</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={procesandoId === servicio.id}
                      onClick={() => abrirModalEditar(servicio)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F2F9F8] border border-[#136A7B]/40 text-[#094A57] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shadow-[0_4px_10px_-2px_rgba(9,74,87,0.16)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.24)] transition-all cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      disabled={procesandoId === servicio.id}
                      onClick={() => setServicioAEliminar(servicio)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shadow-[0_4px_10px_-2px_rgba(9,74,87,0.16)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.24)] transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              </div>
              </Reveal>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Servicio */}
      {modalAbierto && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-5 sm:p-7">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-100">
            <div className="px-6 py-4 bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BriefcaseMedical className="w-5 h-5" />
                <h2 className="text-base font-extrabold">
                  {servicioEditando ? 'Editar Servicio' : 'Nuevo Servicio del Portal'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => handleGuardar(e)}
              className="p-6 space-y-4 text-xs"
            >
              {errorModal && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorModal}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Nombre del servicio *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Estimulación Temprana del Lenguaje"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Descripción breve *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Describe brevemente en qué consiste el servicio terapéutico..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Imagen ilustrativa (PNG o JPG, máx. 10 MB)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  onChange={handleSeleccionarImagen}
                  className="hidden"
                />

                {imagenUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={imagenUrl}
                      alt="Vista previa del servicio"
                      className="w-full h-44 object-cover"
                    />
                    <div className="p-2.5 bg-white/95 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                      >
                        Cambiar imagen
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImagenUrl(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                      >
                        Quitar imagen
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-teal-400 hover:bg-teal-50/40 text-slate-500 hover:text-teal-700 flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-6 h-6" />
                    <span className="font-bold">
                      Haz clic para subir imagen PNG o JPG
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Tamaño máximo permitido: 10 MB
                    </span>
                  </button>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-800">
                    Visibilidad en la plataforma
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {publicadoPortal
                      ? 'Se mostrará públicamente en el portal web de Fonella.'
                      : 'Permanecerá oculto del portal público hasta que lo publiques.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPublicadoPortal((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                    publicadoPortal
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {publicadoPortal ? 'Visible en portal' : 'Oculto'}
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                {!servicioEditando && !publicadoPortal && (
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={(e) => handleGuardar(e, true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Publicar en plataforma
                  </button>
                )}
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white font-extrabold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {guardando
                    ? 'Guardando...'
                    : servicioEditando
                      ? 'Guardar cambios'
                      : publicadoPortal
                        ? 'Publicar en plataforma'
                        : 'Guardar como oculto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmación Eliminar */}
      {servicioAEliminar && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-5 sm:p-7">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 border border-slate-100">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-800">
                  ¿Eliminar servicio?
                </h3>
                <p className="text-xs text-slate-500">
                  {servicioAEliminar.nombre}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Esta acción retirará el servicio del portal web. Si ya tiene citas registradas en agenda, se desactivará preservando el historial clínico.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setServicioAEliminar(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={procesandoId === servicioAEliminar.id}
                onClick={handleConfirmarEliminar}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {procesandoId === servicioAEliminar.id
                  ? 'Eliminando...'
                  : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
