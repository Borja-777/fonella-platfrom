import { TipoDocumento } from '@/services/api';

/** Reglas de formato y longitud para documentos de identidad en Colombia. */
export const REGLAS_DOCUMENTO_COLOMBIA: Record<
  TipoDocumento,
  { soloNumeros: boolean; min: number; max: number; nombre: string }
> = {
  CC: { soloNumeros: true, min: 6, max: 10, nombre: 'Cédula de Ciudadanía (CC)' },
  TI: { soloNumeros: true, min: 10, max: 11, nombre: 'Tarjeta de Identidad (TI)' },
  RC: { soloNumeros: true, min: 10, max: 11, nombre: 'Registro Civil (RC)' },
  CE: { soloNumeros: true, min: 6, max: 10, nombre: 'Cédula de Extranjería (CE)' },
  PA: { soloNumeros: false, min: 5, max: 16, nombre: 'Pasaporte (PA)' },
};

/** Tipos de documento permitidos para menores de edad (< 18 años) en Colombia. */
export const DOCUMENTOS_MENOR_COLOMBIA: TipoDocumento[] = ['RC', 'TI', 'PA'];

/** Prefijos válidos para líneas móviles en territorio colombiano. */
export const PREFIJOS_TELEFONO_COLOMBIA = new Set([
  '300', '301', '302', '303', '304', '305',
  '310', '311', '312', '313', '314', '315', '316', '317', '318', '319',
  '320', '321', '322', '323', '324',
  '333', '350', '351',
]);

/** Opciones predefinidas de parentesco para el acudiente. */
export const PARENTESCOS_ACUDIENTE = [
  'Madre',
  'Padre',
  'Hermano',
  'Hermana',
  'Tío',
  'Tía',
  'Abuelo',
  'Abuela',
] as const;

/** Filtra y limita los caracteres permitidos según el tipo de documento. */
export function limpiarEntradaDocumento(valor: string, tipo: TipoDocumento): string {
  const regla = REGLAS_DOCUMENTO_COLOMBIA[tipo];
  if (regla.soloNumeros) {
    return valor.replace(/\D/g, '').slice(0, regla.max);
  }
  return valor.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, regla.max);
}

/** Valida formato, caracteres y longitud mínima/máxima de un documento colombiano. */
export function validarDocumentoColombia(
  numero: string,
  tipo: TipoDocumento,
  etiqueta = 'El documento',
): string | null {
  const limpio = numero.trim();
  const regla = REGLAS_DOCUMENTO_COLOMBIA[tipo];

  if (!limpio) {
    return `${etiqueta} es obligatorio.`;
  }

  if (regla.soloNumeros && !/^\d+$/.test(limpio)) {
    return `${etiqueta} (${regla.nombre}) solo puede contener números.`;
  }

  if (!regla.soloNumeros && !/^[A-Za-z0-9]+$/.test(limpio)) {
    return `${etiqueta} (${regla.nombre}) solo puede contener letras y números sin espacios ni símbolos.`;
  }

  if (limpio.length < regla.min || limpio.length > regla.max) {
    const rango =
      regla.min === regla.max
        ? `${regla.min} caracteres`
        : `entre ${regla.min} y ${regla.max} ${regla.soloNumeros ? 'dígitos' : 'caracteres'}`;
    return `${etiqueta} (${regla.nombre}) debe tener ${rango} (actual: ${limpio.length}).`;
  }

  if (/^([A-Za-z0-9])\1+$/.test(limpio)) {
    return `${etiqueta} no puede tener todos sus caracteres iguales.`;
  }

  if (tipo === 'PA' && !/\d/.test(limpio)) {
    return `${etiqueta} (${regla.nombre}) debe incluir al menos un número.`;
  }

  if (
    (tipo === 'CC' || tipo === 'TI' || tipo === 'RC') &&
    limpio.length === 10 &&
    !/^1[0-3]\d{8}$/.test(limpio)
  ) {
    return `${etiqueta} de 10 dígitos no corresponde a un rango NUIP válido en Colombia (debe iniciar por 10, 11, 12 o 13).`;
  }

  if ('0123456789'.includes(limpio) || '9876543210'.includes(limpio)) {
    return `${etiqueta} no puede ser una secuencia numérica consecutiva.`;
  }

  return null;
}

/** Filtra solo dígitos y limita a 10 caracteres para teléfonos móviles colombianos. */
export function limpiarEntradaTelefono(valor: string): string {
  return valor.replace(/\D/g, '').slice(0, 10);
}

/** Valida longitud (10 dígitos) y prefijo válido en Colombia. */
export function validarTelefonoColombia(
  telefono: string,
  etiqueta = 'El teléfono',
): string | null {
  const limpio = telefono.trim();
  if (!/^\d{10}$/.test(limpio)) {
    return `${etiqueta} debe tener exactamente 10 dígitos numéricos (actual: ${limpio.length}).`;
  }
  const prefijo = limpio.slice(0, 3);
  if (!PREFIJOS_TELEFONO_COLOMBIA.has(prefijo)) {
    return `${etiqueta} debe iniciar con un prefijo móvil válido en Colombia (ej. 300–305, 310–324, 333, 350, 351).`;
  }
  const resto = limpio.slice(3);
  if (/^(\d)\1{6,}$/.test(resto)) {
    return `${etiqueta} contiene una secuencia repetida inválida.`;
  }
  if ('0123456789012345'.includes(resto) || '9876543210987654'.includes(resto)) {
    return `${etiqueta} contiene una secuencia consecutiva inválida.`;
  }
  return null;
}

/** Valida que nombres, apellidos o ciudad contengan solo letras y espacios reales. */
export function validarTextoPersonaColombia(
  valor: string,
  etiqueta = 'El campo',
  minimo = 2,
): string | null {
  const limpio = valor.trim();
  if (limpio.length < minimo) {
    return `${etiqueta} debe tener al menos ${minimo} letras.`;
  }
  if (!/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]+$/.test(limpio)) {
    return `${etiqueta} solo puede contener letras y espacios (sin números ni símbolos).`;
  }
  return null;
}

/** Valida formato estándar de correo electrónico. */
export function validarCorreoElectronico(
  correo: string,
  etiqueta = 'El correo electrónico',
): string | null {
  const limpio = correo.trim();
  if (!limpio) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpio)) {
    return `${etiqueta} no tiene un formato válido (ej. nombre@dominio.com).`;
  }
  return null;
}

/** Valida fecha de nacimiento coherente (ni futura ni >120 años). */
export function validarFechaNacimientoColombia(
  fechaISO: string,
  hoyISO: string,
  etiqueta = 'La fecha de nacimiento',
): string | null {
  if (!fechaISO) {
    return `${etiqueta} es obligatoria.`;
  }
  if (fechaISO > hoyISO) {
    return `${etiqueta} no puede ser posterior a hoy.`;
  }
  const anio = parseInt(fechaISO.slice(0, 4), 10);
  const anioActual = parseInt(hoyISO.slice(0, 4), 10);
  if (Number.isNaN(anio) || anioActual - anio > 120) {
    return `${etiqueta} no es válida.`;
  }
  return null;
}
