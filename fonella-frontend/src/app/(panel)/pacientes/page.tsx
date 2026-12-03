
'use client';

import { useEffect, useState } from 'react';
import {
  Search,
  Users,
  LoaderCircle,
  AlertCircle,
  UserRound,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { apiService, Paciente } from '@/services/api';
import FormularioPaciente from '@/components/pacientes/FormularioPaciente';

export default function PacientesPage() {
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');
  const [modalNuevoPaciente, setModalNuevoPaciente] = useState(false);

  const cargarPacientes = async (termino?: string) => {
    try {
      setError('');

      if (termino) {
        setBuscando(true);
      } else {
        setCargando(true);
      }

      const respuesta = await apiService.buscarPacientes(termino || undefined);
      setPacientes(respuesta);
    } catch (err) {
      console.error('Error al cargar pacientes:', err);
      setError(
        'No fue posible cargar el directorio. Verifica tu conexión e inténtalo nuevamente.'
      );
    } finally {
      setCargando(false);
      setBuscando(false);
    }
  };

  useEffect(() => {
    cargarPacientes();
  }, []);

  const buscar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const termino = busqueda.trim();

    if (termino.length > 0 && termino.length < 3) {
      setError('Escribe al menos 3 caracteres para realizar la búsqueda.');
      return;
    }

    cargarPacientes(termino);
  };

  const nombreCompleto = (paciente: Paciente) =>
    `${paciente.nombres} ${paciente.apellidos}`;

  const obtenerRemision = (tipo: Paciente['tipoRemision']) => {
    switch (tipo) {
      case 'REMISION_EXTERNA':
        return 'Remisión médica';
      case 'ESCOLAR':
        return 'Remisión escolar';
      default:
        return 'Particular';
    }
  };



  return (
    <>
      <div className="w-full max-w-[1240px] mx-auto space-y-6">

        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white/95 backdrop-blur-md p-6 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)]">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0AA896] to-[#136A7B] text-white flex items-center justify-center shadow-md shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#094A57]">
                Directorio de Pacientes
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                Consulta y administra la información de los pacientes registrados.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => setModalNuevoPaciente(true)}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5563] px-5 py-3 text-sm font-semibold text-white shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] transition-all cursor-pointer"
            >
              <Plus size={19} />
              Nuevo paciente
            </button>

            <div className="flex items-center gap-3 rounded-xl border border-[#136A7B]/20 bg-white px-4 py-3 shadow-[0_4px_12px_-3px_rgba(9,74,87,0.12)]">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E6F5F1] text-[#0AA896]">
                <Users size={21} />
              </div>
              <div>
                <p className="text-xs text-gray-500">Pacientes encontrados</p>
                <p className="text-xl font-bold text-[#136A7B]">
                  {pacientes.length}
                </p>
              </div>
            </div>
          </div>
        </div>



        {/* Buscador */}
        <div className="rounded-2xl border border-[#136A7B]/25 bg-white p-4 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] md:p-6">
          <form
            onSubmit={buscar}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                size={20}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, apellido o documento..."
                className="w-full rounded-xl border border-slate-300 bg-slate-100/90 py-3 pl-12 pr-4 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20"
              />
            </div>

            <button
              type="submit"
              disabled={buscando || cargando}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#094A57]/45 bg-[#136A7B] px-6 py-3 text-sm font-semibold text-white shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] transition hover:bg-[#0E5664] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {buscando ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <Search size={18} />
              )}
              Buscar
            </button>

            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                cargarPacientes();
              }}
              disabled={cargando || buscando}
              title="Actualizar directorio"
              className="flex items-center justify-center gap-2 rounded-xl border border-[#136A7B]/35 bg-white px-4 py-3 text-sm font-semibold text-[#094A57] shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] transition hover:bg-[#F2F9F8] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={17} />
              Actualizar
            </button>
          </form>

          <p className="mt-3 text-xs text-gray-400">
            Ingresa al menos 3 caracteres para buscar un paciente.
          </p>
        </div>

        {/* Mensaje de error */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Tabla */}
        <div className="overflow-hidden rounded-2xl border border-[#136A7B]/25 bg-white shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)]">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-[#136A7B]">
                Pacientes registrados
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Información general del directorio
              </p>
            </div>
          </div>

          {cargando ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-gray-400">
              <LoaderCircle size={32} className="animate-spin text-[#0AA896]" />
              <p className="text-sm">Cargando pacientes...</p>
            </div>
          ) : pacientes.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F5F1] text-[#0AA896]">
                <UserRound size={30} />
              </div>
              <h3 className="font-semibold text-gray-700">
                No se encontraron pacientes
              </h3>
              <p className="mt-2 max-w-md text-sm text-gray-400">
                {busqueda
                  ? 'No hay resultados para esta búsqueda. Intenta con otro nombre o documento.'
                  : 'Cuando se registren pacientes, aparecerán aquí.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <span>Paciente</span>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Documento</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Edad</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Contacto</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Acudiente</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Remisión</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Estado</span>
                      </div>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {pacientes.map((paciente) => {
                    const acudientePrincipal =
                      paciente.acudientes?.find((a) => a.esPrincipal) ||
                      paciente.acudientes?.[0];

                    return (
                      <tr
                        key={paciente.id}
                        className="transition hover:bg-[#FAF6F0]/60"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F5F1] text-sm font-bold text-[#136A7B]">
                              {paciente.nombres.charAt(0)}
                              {paciente.apellidos.charAt(0)}
                            </div>
                            <span className="font-semibold text-gray-700">
                              {nombreCompleto(paciente)}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          <span className="font-medium">{paciente.tipoDocumento}</span>
                          <p className="text-xs text-gray-400">
                            {paciente.numeroDocumento}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {paciente.edad !== undefined
                            ? `${paciente.edad} años`
                            : '—'}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {paciente.telefonoContacto || '—'}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {acudientePrincipal ? (
                            <div>
                              <p className="font-medium">
                                {acudientePrincipal.acudiente.nombres}{' '}
                                {acudientePrincipal.acudiente.apellidos}
                              </p>
                              <p className="text-xs text-gray-400">
                                {acudientePrincipal.acudiente.telefonoPrincipal}
                              </p>
                            </div>
                          ) : (
                            'No registra'
                          )}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {obtenerRemision(paciente.tipoRemision)}
                        </td>

                        <td className="px-5 py-4">
                          <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                            {paciente.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>


        <p className="text-xs text-slate-600 font-medium px-1">
          El directorio muestra los resultados disponibles según los permisos de tu cuenta.
        </p>
      </div>

      {/* Modal para registrar pacientes desde el directorio */}
      <FormularioPaciente
        abierto={modalNuevoPaciente}
        onCerrar={() => setModalNuevoPaciente(false)}
        onPacienteCreado={() => {
          cargarPacientes(busqueda.trim() || undefined);
        }}
      />
    </>
  );
}
