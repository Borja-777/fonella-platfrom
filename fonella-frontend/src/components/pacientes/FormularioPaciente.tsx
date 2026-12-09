'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Pencil, Plus, Search, UserPlus, X } from 'lucide-react';
import {
  apiService,
  CrearPacienteData,
  Paciente,
  TipoDocumento,
  TipoRemision,
} from '@/services/api';
import { calcularEdadDesdeFecha, obtenerHoyColombia } from '@/app/(panel)/agenda/components/agendaUtils';
import {
  DOCUMENTOS_MENOR_COLOMBIA,
  PARENTESCOS_ACUDIENTE,
  REGLAS_DOCUMENTO_COLOMBIA,
  limpiarEntradaDocumento,
  limpiarEntradaTelefono,
  validarCorreoElectronico,
  validarDocumentoColombia,
  validarFechaNacimientoColombia,
  validarTelefonoColombia,
  validarTextoPersonaColombia,
} from '@/utils/validaciones-colombia';

interface FormularioPacienteProps {
  abierto: boolean;
  onCerrar: () => void;
  onPacienteCreado: (paciente: Paciente) => void;
  pacienteEditar?: Paciente | null;
  embebido?: boolean;
  textoBotonGuardar?: string;
}

const formularioInicial = {
  tipoDoc: 'CC' as TipoDocumento,
  numDoc: '',
  nombres: '',
  apellidos: '',
  fechaNacimiento: '',
  genero: '',
  telefonoContacto: '',
  email: '',
  ciudad: '',
  direccion: '',
  tipoRemision: 'PARTICULAR' as TipoRemision,
  institucionRemitente: '',
  profesionalRemitente: '',
  acudTipoDoc: 'CC' as TipoDocumento,
  acudNumDoc: '',
  acudNombres: '',
  acudApellidos: '',
  acudParentesco: 'Madre',
  acudParentescoOtro: '',
  acudTelefono: '',
  acudEmail: '',
};

type DatosFormulario = typeof formularioInicial;

export default function FormularioPaciente({
  abierto,
  onCerrar,
  onPacienteCreado,
  pacienteEditar = null,
  embebido = false,
  textoBotonGuardar,
}: FormularioPacienteProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [datos, setDatos] = useState<DatosFormulario>(formularioInicial);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [buscandoAcudiente, setBuscandoAcudiente] = useState(false);
  const [mensajeAcudiente, setMensajeAcudiente] = useState('');
  const [estadoEmailPaciente, setEstadoEmailPaciente] = useState<{
    estado: 'IDLE' | 'VALIDANDO' | 'VALIDO' | 'ERROR';
    mensaje?: string;
  }>({ estado: 'IDLE' });
  const [estadoEmailAcudiente, setEstadoEmailAcudiente] = useState<{
    estado: 'IDLE' | 'VALIDANDO' | 'VALIDO' | 'ERROR';
    mensaje?: string;
  }>({ estado: 'IDLE' });

  const esEdicion = Boolean(pacienteEditar);
  const hoyColombia = obtenerHoyColombia();
  const edad = calcularEdadDesdeFecha(datos.fechaNacimiento);
  const requiereAcudiente = edad !== null && edad < 18;

  const validarCorreoEnLinea = async (
    valor: string,
    setEstado: React.Dispatch<
      React.SetStateAction<{
        estado: 'IDLE' | 'VALIDANDO' | 'VALIDO' | 'ERROR';
        mensaje?: string;
      }>
    >,
  ) => {
    const limpio = valor.trim();
    if (!limpio) {
      setEstado({ estado: 'IDLE' });
      return;
    }
    setEstado({ estado: 'VALIDANDO', mensaje: 'Verificando correo...' });
    try {
      await apiService.validarEmail(limpio);
      setEstado({ estado: 'VALIDO', mensaje: 'Correo verificado' });
    } catch (err) {
      setEstado({
        estado: 'ERROR',
        mensaje:
          err instanceof Error ? err.message : 'El correo no es válido o no existe.',
      });
    }
  };

  useEffect(() => {
    if (!abierto) return;

    setError('');
    setMensajeAcudiente('');

    if (pacienteEditar) {
      const relAcud =
        pacienteEditar.acudientes?.find((a) => a.esPrincipal) ||
        pacienteEditar.acudientes?.[0];
      const parentescoOriginal = relAcud?.parentesco || 'Madre';
      const esParentescoEstandar = (PARENTESCOS_ACUDIENTE as readonly string[]).includes(parentescoOriginal);

      setDatos({
        tipoDoc: pacienteEditar.tipoDocumento,
        numDoc: pacienteEditar.numeroDocumento || '',
        nombres: pacienteEditar.nombres || '',
        apellidos: pacienteEditar.apellidos || '',
        fechaNacimiento: pacienteEditar.fechaNacimiento
          ? pacienteEditar.fechaNacimiento.slice(0, 10)
          : '',
        genero: pacienteEditar.genero || '',
        telefonoContacto: pacienteEditar.telefonoContacto || '',
        email: pacienteEditar.email || '',
        ciudad: pacienteEditar.ciudad || '',
        direccion: pacienteEditar.direccion || '',
        tipoRemision: pacienteEditar.tipoRemision || 'PARTICULAR',
        institucionRemitente: pacienteEditar.institucionRemitente || '',
        profesionalRemitente: pacienteEditar.profesionalRemitente || '',
        acudTipoDoc: relAcud?.acudiente.tipoDocumento || 'CC',
        acudNumDoc: relAcud?.acudiente.numeroDocumento || '',
        acudNombres: relAcud?.acudiente.nombres || '',
        acudApellidos: relAcud?.acudiente.apellidos || '',
        acudParentesco: esParentescoEstandar ? parentescoOriginal : 'Otro',
        acudParentescoOtro: esParentescoEstandar ? '' : parentescoOriginal,
        acudTelefono: relAcud?.acudiente.telefonoPrincipal || '',
        acudEmail: relAcud?.acudiente.email || '',
      });
    } else {
      setDatos(formularioInicial);
      setError('');
      setMensajeAcudiente('');
      setEstadoEmailPaciente({ estado: 'IDLE' });
      setEstadoEmailAcudiente({ estado: 'IDLE' });
    }
  }, [abierto, pacienteEditar]);

  useEffect(() => {
    if (
      requiereAcudiente &&
      !DOCUMENTOS_MENOR_COLOMBIA.includes(datos.tipoDoc)
    ) {
      setDatos((prev) => ({
        ...prev,
        tipoDoc: 'TI',
        numDoc: limpiarEntradaDocumento(prev.numDoc, 'TI'),
      }));
    }
  }, [requiereAcudiente, datos.tipoDoc]);

  const actualizar = <K extends keyof DatosFormulario>(
    campo: K,
    valor: DatosFormulario[K],
  ) => {
    setDatos((prev) => ({ ...prev, [campo]: valor }));
  };

  const buscarAcudiente = async () => {
    if (!datos.acudNumDoc.trim()) {
      setError('Escribe el documento del acudiente para buscarlo.');
      return;
    }

    setBuscandoAcudiente(true);
    setMensajeAcudiente('');
    setError('');

    try {
      const acudiente = await apiService.buscarAcudientePorDocumento(
        datos.acudNumDoc,
      );

      setDatos((prev) => ({
        ...prev,
        acudTipoDoc: acudiente.tipoDocumento,
        acudNombres: acudiente.nombres,
        acudApellidos: acudiente.apellidos,
        acudTelefono: acudiente.telefonoPrincipal,
        acudEmail: acudiente.email || '',
      }));

      setMensajeAcudiente('Acudiente existente cargado automáticamente.');
    } catch {
      setMensajeAcudiente(
        'No existe aún; puedes registrarlo como acudiente nuevo.',
      );
    } finally {
      setBuscandoAcudiente(false);
    }
  };

  const mostrarErrorYSubir = (mensaje: string) => {
    setError(mensaje);
    if (embebido) {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const guardarPaciente = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const errorFecha = validarFechaNacimientoColombia(
      datos.fechaNacimiento,
      hoyColombia,
      'La fecha de nacimiento',
    );
    if (errorFecha) {
      mostrarErrorYSubir(errorFecha);
      return;
    }

    if (
      requiereAcudiente &&
      !DOCUMENTOS_MENOR_COLOMBIA.includes(datos.tipoDoc)
    ) {
      mostrarErrorYSubir('El documento de un menor debe ser RC, TI o PA.');
      return;
    }

    if (
      !requiereAcudiente &&
      (datos.tipoDoc === 'RC' || datos.tipoDoc === 'TI')
    ) {
      mostrarErrorYSubir('Un paciente mayor de 18 años no puede tener RC ni TI; usa CC, CE o PA.');
      return;
    }

    const errorDocumento = validarDocumentoColombia(
      datos.numDoc,
      datos.tipoDoc,
      'El documento del paciente',
    );
    if (errorDocumento) {
      mostrarErrorYSubir(errorDocumento);
      return;
    }

    const errorNombres = validarTextoPersonaColombia(datos.nombres, 'Los nombres del paciente');
    if (errorNombres) {
      mostrarErrorYSubir(errorNombres);
      return;
    }

    const errorApellidos = validarTextoPersonaColombia(datos.apellidos, 'Los apellidos del paciente');
    if (errorApellidos) {
      mostrarErrorYSubir(errorApellidos);
      return;
    }

    if (!datos.genero) {
      mostrarErrorYSubir('El género del paciente es obligatorio.');
      return;
    }

    const errorCiudad = validarTextoPersonaColombia(datos.ciudad, 'La ciudad del paciente');
    if (errorCiudad) {
      mostrarErrorYSubir(errorCiudad);
      return;
    }

    if (!requiereAcudiente && !datos.telefonoContacto.trim()) {
      mostrarErrorYSubir('El teléfono de contacto del paciente es obligatorio.');
      return;
    }

    if (!requiereAcudiente || datos.telefonoContacto.trim()) {
      const errorTelefono = validarTelefonoColombia(
        datos.telefonoContacto,
        'El teléfono de contacto',
      );
      if (errorTelefono) {
        mostrarErrorYSubir(errorTelefono);
        return;
      }
    }

    if (!requiereAcudiente && !datos.email.trim()) {
      mostrarErrorYSubir('El correo electrónico del paciente es obligatorio para mayores de edad.');
      return;
    }

    const errorEmailPac = validarCorreoElectronico(
      datos.email,
      'El correo electrónico del paciente',
    );
    if (errorEmailPac) {
      mostrarErrorYSubir(errorEmailPac);
      return;
    }

    const parentesco =
      datos.acudParentesco === 'Otro'
        ? datos.acudParentescoOtro.trim()
        : datos.acudParentesco;

    if (requiereAcudiente) {
      const errorDocAcudiente = validarDocumentoColombia(
        datos.acudNumDoc,
        datos.acudTipoDoc,
        'El documento del acudiente',
      );
      if (errorDocAcudiente) {
        mostrarErrorYSubir(errorDocAcudiente);
        return;
      }

      if (datos.acudNumDoc.trim() === datos.numDoc.trim()) {
        mostrarErrorYSubir('El documento del acudiente no puede ser igual al del paciente.');
        return;
      }

      const errorNomAcu = validarTextoPersonaColombia(datos.acudNombres, 'Los nombres del acudiente');
      if (errorNomAcu) {
        mostrarErrorYSubir(errorNomAcu);
        return;
      }

      const errorApeAcu = validarTextoPersonaColombia(datos.acudApellidos, 'Los apellidos del acudiente');
      if (errorApeAcu) {
        mostrarErrorYSubir(errorApeAcu);
        return;
      }

      if (!parentesco) {
        mostrarErrorYSubir('Selecciona o indica el parentesco del acudiente.');
        return;
      }

      const errorTelAcudiente = validarTelefonoColombia(
        datos.acudTelefono,
        'El teléfono principal del acudiente',
      );
      if (errorTelAcudiente) {
        mostrarErrorYSubir(errorTelAcudiente);
        return;
      }

      if (!datos.acudEmail.trim()) {
        mostrarErrorYSubir('El correo electrónico del acudiente es obligatorio.');
        return;
      }

      const errorEmailAcu = validarCorreoElectronico(datos.acudEmail, 'El correo electrónico del acudiente');
      if (errorEmailAcu) {
        mostrarErrorYSubir(errorEmailAcu);
        return;
      }
    }

    setGuardando(true);

    try {
      if (datos.email.trim()) {
        try {
          await apiService.validarEmail(datos.email);
        } catch (err) {
          throw new Error(
            `Correo del paciente: ${err instanceof Error ? err.message : 'no es válido o no existe.'}`,
            { cause: err },
          );
        }
      }

      if (requiereAcudiente && datos.acudEmail.trim()) {
        try {
          await apiService.validarEmail(datos.acudEmail);
        } catch (err) {
          throw new Error(
            `Correo del acudiente: ${err instanceof Error ? err.message : 'no es válido o no existe.'}`,
            { cause: err },
          );
        }
      }

      const payload: CrearPacienteData = {
        tipoDocumento: datos.tipoDoc,
        numeroDocumento: datos.numDoc.trim(),
        nombres: datos.nombres.trim(),
        apellidos: datos.apellidos.trim(),
        fechaNacimiento: datos.fechaNacimiento,
        genero: datos.genero.trim(),
        telefonoContacto: datos.telefonoContacto.trim(),
        email: datos.email.trim() || undefined,
        ciudad: datos.ciudad.trim(),
        direccion: datos.direccion.trim() || undefined,
        tipoRemision: datos.tipoRemision,
        institucionRemitente:
          datos.tipoRemision !== 'PARTICULAR'
            ? datos.institucionRemitente.trim() || undefined
            : undefined,
        profesionalRemitente:
          datos.tipoRemision !== 'PARTICULAR'
            ? datos.profesionalRemitente.trim() || undefined
            : undefined,
        acudiente: requiereAcudiente
          ? {
              tipoDocumento: datos.acudTipoDoc,
              numeroDocumento: datos.acudNumDoc.trim(),
              nombres: datos.acudNombres.trim(),
              apellidos: datos.acudApellidos.trim(),
              parentesco: parentesco || 'Acudiente',
              telefonoPrincipal: datos.acudTelefono.trim(),
              email: datos.acudEmail.trim() || undefined,
            }
          : undefined,
      };

      const pacienteGuardado = pacienteEditar
        ? await apiService.actualizarPaciente(pacienteEditar.id, payload)
        : await apiService.crearPaciente(payload);

      onPacienteCreado(pacienteGuardado);
      onCerrar();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : esEdicion
            ? 'No fue posible actualizar el paciente.'
            : 'No fue posible registrar el paciente.',
      );
    } finally {
      setGuardando(false);
    }
  };

  if (!abierto) return null;

  const campo =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/15';

  const etiqueta = 'mb-1 block text-xs font-semibold text-slate-600';

  const contenidoFormulario = (
    <form
      ref={formRef}
      onSubmit={guardarPaciente}
      id="modal-formulario-paciente-scroll"
      className={
        embebido
          ? 'rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-5'
          : 'space-y-5 overflow-y-auto p-5'
      }
    >
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <h3 className="border-b border-slate-100 pb-2 text-sm font-bold text-[#136A7B]">
          Datos personales
        </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={etiqueta}>Tipo de documento *</label>
                <select
                  className={campo}
                  value={datos.tipoDoc}
                  onChange={(e) => {
                    const tipo = e.target.value as TipoDocumento;
                    setDatos((prev) => ({
                      ...prev,
                      tipoDoc: tipo,
                      numDoc: limpiarEntradaDocumento(prev.numDoc, tipo),
                    }));
                  }}
                >
                  <option value="RC">RC - Registro Civil</option>
                  <option value="TI">TI - Tarjeta de Identidad</option>
                  {!requiereAcudiente && (
                    <>
                      <option value="CC">CC - Cédula</option>
                      <option value="CE">CE - Extranjería</option>
                    </>
                  )}
                  <option value="PA">PA - Pasaporte</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={etiqueta}>Número de documento *</label>
                <input
                  required
                  className={campo}
                  value={datos.numDoc}
                  maxLength={REGLAS_DOCUMENTO_COLOMBIA[datos.tipoDoc].max}
                  placeholder="Número de documento"
                  onChange={(e) =>
                    actualizar(
                      'numDoc',
                      limpiarEntradaDocumento(e.target.value, datos.tipoDoc),
                    )
                  }
                />
              </div>

              <div>
                <label className={etiqueta}>Nombres *</label>
                <input
                  required
                  className={campo}
                  value={datos.nombres}
                  onChange={(e) => actualizar('nombres', e.target.value)}
                />
              </div>

              <div>
                <label className={etiqueta}>Apellidos *</label>
                <input
                  required
                  className={campo}
                  value={datos.apellidos}
                  onChange={(e) => actualizar('apellidos', e.target.value)}
                />
              </div>

              <div>
                <label className={etiqueta}>Fecha de nacimiento *</label>
                <input
                  required
                  type="date"
                  max={hoyColombia}
                  className={`${campo} input-fecha-animado`}
                  value={datos.fechaNacimiento}
                  onChange={(e) => {
                    const valor = e.target.value;
                    if (valor && valor > hoyColombia) {
                      setError('La fecha de nacimiento no puede ser mayor a la fecha actual.');
                      return;
                    }
                    setError('');
                    actualizar('fechaNacimiento', valor);
                  }}
                />
                {edad !== null && (
                  <p className="mt-1 text-xs text-slate-500">
                    Edad: {edad} años
                  </p>
                )}
              </div>

              <div>
                <label className={etiqueta}>Género *</label>
                <select
                  required
                  className={campo}
                  value={datos.genero}
                  onChange={(e) => actualizar('genero', e.target.value)}
                >
                  <option value="">Seleccionar</option>
                  <option value="Femenino">Femenino</option>
                  <option value="Masculino">Masculino</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>

              <div>
                <label className={etiqueta}>
                  {requiereAcudiente
                    ? 'Teléfono de contacto (Opcional)'
                    : 'Teléfono de contacto *'}
                </label>
                <input
                  required={!requiereAcudiente}
                  type="tel"
                  maxLength={10}
                  className={campo}
                  placeholder={requiereAcudiente ? 'Opcional (10 dígitos)' : '3001234567'}
                  value={datos.telefonoContacto}
                  onChange={(e) =>
                    actualizar(
                      'telefonoContacto',
                      limpiarEntradaTelefono(e.target.value),
                    )
                  }
                />
              </div>

              <div>
                <label className={etiqueta}>
                  Correo electrónico {!requiereAcudiente ? '*' : '(Opcional)'}
                </label>
                <input
                  type="email"
                  required={!requiereAcudiente}
                  className={`${campo} ${
                    estadoEmailPaciente.estado === 'ERROR'
                      ? '!border-rose-400'
                      : estadoEmailPaciente.estado === 'VALIDO'
                        ? '!border-emerald-400'
                        : ''
                  }`}
                  value={datos.email}
                  onChange={(e) => {
                    actualizar('email', e.target.value);
                    setEstadoEmailPaciente({ estado: 'IDLE' });
                  }}
                  onBlur={(e) =>
                    validarCorreoEnLinea(e.target.value, setEstadoEmailPaciente)
                  }
                />
                {estadoEmailPaciente.estado !== 'IDLE' && (
                  <p
                    className={`mt-1 text-[11px] font-semibold ${
                      estadoEmailPaciente.estado === 'ERROR'
                        ? 'text-rose-600'
                        : estadoEmailPaciente.estado === 'VALIDO'
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {estadoEmailPaciente.mensaje}
                  </p>
                )}
              </div>

              <div>
                <label className={etiqueta}>Ciudad *</label>
                <input
                  required
                  maxLength={100}
                  className={campo}
                  placeholder="Ej. Palmira"
                  value={datos.ciudad}
                  onChange={(e) => actualizar('ciudad', e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={etiqueta}>Dirección de residencia</label>
                <input
                  maxLength={200}
                  className={campo}
                  placeholder="Ej. Cra 28 # 30-15"
                  value={datos.direccion}
                  onChange={(e) => actualizar('direccion', e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="border-b border-slate-100 pb-2 text-sm font-bold text-[#136A7B]">
              Información de remisión
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={etiqueta}>Tipo de remisión</label>
                <select
                  className={campo}
                  value={datos.tipoRemision}
                  onChange={(e) =>
                    actualizar('tipoRemision', e.target.value as TipoRemision)
                  }
                >
                  <option value="PARTICULAR">Particular</option>
                  <option value="REMISION_EXTERNA">Remisión médica</option>
                  <option value="ESCOLAR">Remisión escolar</option>
                </select>
              </div>

              {datos.tipoRemision !== 'PARTICULAR' && (
                <>
                  <div>
                    <label className={etiqueta}>Institución remitente</label>
                    <input
                      className={campo}
                      value={datos.institucionRemitente}
                      onChange={(e) =>
                        actualizar('institucionRemitente', e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className={etiqueta}>Profesional que remite</label>
                    <input
                      className={campo}
                      value={datos.profesionalRemitente}
                      onChange={(e) =>
                        actualizar('profesionalRemitente', e.target.value)
                      }
                    />
                  </div>
                </>
              )}
            </div>
          </section>

          {requiereAcudiente && (
            <section className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-amber-800 uppercase">
                  Acudiente Obligatorio
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={datos.acudTipoDoc}
                  onChange={(e) => {
                    const tipo = e.target.value as TipoDocumento;
                    setDatos((prev) => ({
                      ...prev,
                      acudTipoDoc: tipo,
                      acudNumDoc: limpiarEntradaDocumento(prev.acudNumDoc, tipo),
                    }));
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs font-semibold outline-none focus:border-[#0AA896]"
                >
                  <option value="CC">CC</option>
                  <option value="CE">CE</option>
                  <option value="PA">PA</option>
                </select>
                <div className="sm:col-span-2 flex gap-1.5">
                  <input
                    type="text"
                    required
                    maxLength={REGLAS_DOCUMENTO_COLOMBIA[datos.acudTipoDoc].max}
                    placeholder={`Documento acudiente (${REGLAS_DOCUMENTO_COLOMBIA[datos.acudTipoDoc].min}–${REGLAS_DOCUMENTO_COLOMBIA[datos.acudTipoDoc].max}) *`}
                    value={datos.acudNumDoc}
                    onChange={(e) => {
                      actualizar(
                        'acudNumDoc',
                        limpiarEntradaDocumento(e.target.value, datos.acudTipoDoc),
                      );
                      setMensajeAcudiente('');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs outline-none focus:border-[#0AA896]"
                  />
                  <button
                    type="button"
                    onClick={buscarAcudiente}
                    disabled={buscandoAcudiente}
                    className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {buscandoAcudiente ? '...' : 'Buscar'}
                  </button>
                </div>
              </div>

              {mensajeAcudiente && (
                <p className="text-[11px] font-semibold text-amber-800">
                  {mensajeAcudiente}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Nombres acudiente *"
                  value={datos.acudNombres}
                  onChange={(e) => actualizar('acudNombres', e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs outline-none focus:border-[#0AA896]"
                />
                <input
                  type="text"
                  required
                  placeholder="Apellidos acudiente *"
                  value={datos.acudApellidos}
                  onChange={(e) => actualizar('acudApellidos', e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs outline-none focus:border-[#0AA896]"
                />
                <select
                  value={datos.acudParentesco}
                  onChange={(e) => {
                    actualizar('acudParentesco', e.target.value);
                    if (e.target.value !== 'Otro') {
                      actualizar('acudParentescoOtro', '');
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs font-semibold outline-none focus:border-[#0AA896]"
                >
                  {PARENTESCOS_ACUDIENTE.map((parentesco) => (
                    <option key={parentesco} value={parentesco}>
                      {parentesco}
                    </option>
                  ))}
                  <option value="Otro">Otro</option>
                </select>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="Teléfono principal (3XX...) *"
                  value={datos.acudTelefono}
                  onChange={(e) =>
                    actualizar(
                      'acudTelefono',
                      limpiarEntradaTelefono(e.target.value),
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs outline-none focus:border-[#0AA896]"
                />
              </div>

              {datos.acudParentesco === 'Otro' && (
                <div>
                  <input
                    type="text"
                    required
                    placeholder="Especifica el parentesco *"
                    value={datos.acudParentescoOtro}
                    onChange={(e) =>
                      actualizar('acudParentescoOtro', e.target.value)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs outline-none focus:border-[#0AA896]"
                  />
                </div>
              )}

              <div>
                <input
                  type="email"
                  required
                  placeholder="Correo acudiente *"
                  value={datos.acudEmail}
                  onChange={(e) => {
                    actualizar('acudEmail', e.target.value);
                    setEstadoEmailAcudiente({ estado: 'IDLE' });
                  }}
                  onBlur={(e) =>
                    validarCorreoEnLinea(e.target.value, setEstadoEmailAcudiente)
                  }
                  className={`w-full px-3 py-2 rounded-xl bg-white border text-xs outline-none focus:border-[#0AA896] ${
                    estadoEmailAcudiente.estado === 'ERROR'
                      ? 'border-rose-400'
                      : estadoEmailAcudiente.estado === 'VALIDO'
                        ? 'border-emerald-400'
                        : 'border-amber-200'
                  }`}
                />
                {estadoEmailAcudiente.estado !== 'IDLE' && (
                  <p
                    className={`text-[10px] font-semibold mt-1 ${
                      estadoEmailAcudiente.estado === 'ERROR'
                        ? 'text-rose-600'
                        : estadoEmailAcudiente.estado === 'VALIDO'
                          ? 'text-emerald-700'
                          : 'text-amber-800'
                    }`}
                  >
                    {estadoEmailAcudiente.mensaje}
                  </p>
                )}
              </div>
            </section>
          )}

      <div
        className={
          embebido
            ? 'flex gap-2 pt-2'
            : 'flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end'
        }
      >
        {(!embebido || esEdicion) && (
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            className="rounded-xl bg-slate-100 hover:bg-slate-200 px-5 py-2.5 text-sm font-bold text-slate-600 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={guardando}
          className={`flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#14B8A6] px-5 py-2.5 text-sm font-bold text-white shadow-md hover:shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
            embebido ? 'flex-1' : ''
          }`}
        >
          {guardando ? (
            <>
              <LoaderCircle size={18} className="animate-spin" />
              {esEdicion ? 'Actualizando...' : 'Guardando...'}
            </>
          ) : (
            <>
              {esEdicion ? (
                <Pencil size={17} />
              ) : embebido ? (
                <Plus size={18} />
              ) : (
                <UserPlus size={18} />
              )}
              {esEdicion
                ? 'Guardar cambios'
                : textoBotonGuardar || 'Guardar paciente'}
            </>
          )}
        </button>
      </div>
    </form>
  );

  if (embebido) {
    return contenidoFormulario;
  }

  return (
    <div
      className="fixed inset-0 md:left-64 lg:left-72 !mt-0 z-[70] flex items-center justify-center bg-slate-900/50 p-5 sm:p-7 backdrop-blur-sm"
      onClick={onCerrar}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#0F766E] to-[#14B8A6] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/15 p-2">
              {esEdicion ? <Pencil size={21} /> : <UserPlus size={22} />}
            </div>
            <div>
              <h2 className="font-bold">
                {esEdicion ? 'Editar ficha del paciente' : 'Registrar nuevo paciente'}
              </h2>
              <p className="text-xs text-white/75">
                {esEdicion
                  ? 'Actualiza los datos personales, remisión o acudiente'
                  : 'Completa la información del paciente'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Cerrar formulario"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {contenidoFormulario}
      </div>
    </div>
  );
}
