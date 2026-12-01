/**
 * Utilidades puras para generar ocurrencias de citas recurrentes en hora de Colombia (UTC-5).
 */

export const FRECUENCIAS_REPETICION = [
  "NUNCA",
  "CADA_HORA",
  "CADA_DIA",
  "ENTRE_SEMANA",
  "FINES_DE_SEMANA",
  "CADA_SEMANA",
  "CADA_DOS_SEMANAS",
  "CADA_MES",
  "CADA_3_MESES",
  "CADA_6_MESES",
  "CADA_ANIO",
  "PERSONALIZADO",
] as const;

export type FrecuenciaRepeticion = (typeof FRECUENCIAS_REPETICION)[number];

export const UNIDADES_PERSONALIZADAS = [
  "HORA",
  "DIA",
  "SEMANA",
  "MES",
  "ANIO",
] as const;

export type UnidadPersonalizada = (typeof UNIDADES_PERSONALIZADAS)[number];

export const TIPOS_FIN_REPETICION = ["CANTIDAD", "FECHA"] as const;
export type TipoFinRepeticion = (typeof TIPOS_FIN_REPETICION)[number];

export interface ConfigRepeticion {
  frecuencia: FrecuenciaRepeticion;
  tipoFin?: TipoFinRepeticion;
  cantidad?: number;
  fechaFin?: string;
  intervalo?: number;
  unidadPersonalizada?: UnidadPersonalizada;
  diasSemana?: number[]; // 0 = Dom .. 6 = Sáb
}

export interface OcurrenciaCandidata {
  fecha: string; // YYYY-MM-DD
  horaInicio: string; // HH:mm
}

export const MAX_OCURRENCIAS_RECURRENCIA = 52;
const MAX_ITERACIONES_GENERADOR = 400;

function parseFechaUTC(fechaStr: string): Date {
  return new Date(`${fechaStr.slice(0, 10)}T12:00:00.000Z`);
}

function formatFechaUTC(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

function sumarDias(fechaStr: string, dias: number): string {
  const d = parseFechaUTC(fechaStr);
  d.setUTCDate(d.getUTCDate() + dias);
  return formatFechaUTC(d);
}

/** Suma meses conservando el día cuando existe, o ajustando al último día del mes. */
function sumarMeses(fechaStr: string, meses: number, diaOriginal: number): string {
  const [anio, mes] = fechaStr.slice(0, 10).split("-").map(Number);
  const totalMeses = anio * 12 + (mes - 1) + meses;
  const nuevoAnio = Math.floor(totalMeses / 12);
  const nuevoMes = (totalMeses % 12) + 1;
  const ultimoDiaMes = new Date(Date.UTC(nuevoAnio, nuevoMes, 0)).getUTCDate();
  const dia = Math.min(diaOriginal, ultimoDiaMes);
  return `${String(nuevoAnio).padStart(4, "0")}-${String(nuevoMes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function aMinutos(hora: string): number {
  const [hh, mm] = hora.split(":").map(Number);
  return hh * 60 + mm;
}

function minutosAHora(totalMin: number): string {
  const hh = String(Math.floor(totalMin / 60)).padStart(2, "0");
  const mm = String(totalMin % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function obtenerDiaSemana(fechaStr: string): number {
  return parseFechaUTC(fechaStr).getUTCDay();
}

/**
 * Avanza al siguiente bloque horario clínico válido (09–11, 14–17 L-V; 09–11 Sáb).
 */
function avanzarHorasClinicas(
  fechaStr: string,
  horaMin: number,
  pasoHoras: number,
): { fecha: string; horaMin: number } {
  let fecha = fechaStr;
  let min = horaMin + pasoHoras * 60;

  for (let i = 0; i < 60; i++) {
    const dia = obtenerDiaSemana(fecha);
    if (dia === 0) {
      fecha = sumarDias(fecha, 1);
      min = 9 * 60;
      continue;
    }
    const esSabado = dia === 6;
    if (min < 9 * 60) {
      min = 9 * 60;
    }
    if (!esSabado && min >= 12 * 60 && min < 14 * 60) {
      min = 14 * 60;
    }
    const limite = esSabado ? 11 * 60 : 17 * 60;
    if (min > limite) {
      fecha = sumarDias(fecha, 1);
      min = 9 * 60;
      continue;
    }
    return { fecha, horaMin: min };
  }

  return { fecha, horaMin: min };
}

/**
 * Genera la lista de ocurrencias candidatas (incluyendo la cita inicial) según la regla de repetición.
 */
export function generarOcurrenciasCandidatas(
  fechaInicial: string,
  horaInicial: string,
  config?: ConfigRepeticion,
): OcurrenciaCandidata[] {
  const fechaBase = fechaInicial.slice(0, 10);
  if (!config || config.frecuencia === "NUNCA") {
    return [{ fecha: fechaBase, horaInicio: horaInicial }];
  }

  const tipoFin: TipoFinRepeticion = config.tipoFin ?? "CANTIDAD";
  const maxCantidad = Math.min(
    Math.max(config.cantidad ?? 4, 1),
    MAX_OCURRENCIAS_RECURRENCIA,
  );
  const fechaLimite = config.fechaFin?.slice(0, 10);

  const dentroDeLimite = (fecha: string, totalActual: number): boolean => {
    if (totalActual >= MAX_OCURRENCIAS_RECURRENCIA) return false;
    if (tipoFin === "FECHA" && fechaLimite) {
      return fecha <= fechaLimite;
    }
    return totalActual < maxCantidad;
  };

  const resultado: OcurrenciaCandidata[] = [];
  const frecuencia = config.frecuencia;
  const intervalo = Math.max(config.intervalo ?? 1, 1);
  const diaOriginal = Number(fechaBase.slice(8, 10));

  // Caso 1: Repetición por horas (Cada hora o Personalizado en horas)
  if (
    frecuencia === "CADA_HORA" ||
    (frecuencia === "PERSONALIZADO" && config.unidadPersonalizada === "HORA")
  ) {
    const paso = frecuencia === "CADA_HORA" ? 1 : intervalo;
    let fechaActual = fechaBase;
    let minActual = aMinutos(horaInicial);

    for (
      let i = 0;
      i < MAX_ITERACIONES_GENERADOR &&
      dentroDeLimite(fechaActual, resultado.length);
      i++
    ) {
      resultado.push({
        fecha: fechaActual,
        horaInicio: minutosAHora(minActual),
      });
      const siguiente = avanzarHorasClinicas(fechaActual, minActual, paso);
      fechaActual = siguiente.fecha;
      minActual = siguiente.horaMin;
    }
    return resultado;
  }

  // Caso 2: Repetición semanal personalizada con días específicos (ej. L, X, V)
  if (
    frecuencia === "PERSONALIZADO" &&
    config.unidadPersonalizada === "SEMANA" &&
    config.diasSemana &&
    config.diasSemana.length > 0
  ) {
    const diasObjetivo = new Set(config.diasSemana);
    let cursor = fechaBase;
    // Calcular lunes de la semana base para respetar el intervalo cada N semanas
    const diaBase = obtenerDiaSemana(fechaBase);
    const offsetLunesBase = diaBase === 0 ? -6 : 1 - diaBase;
    const lunesBase = parseFechaUTC(sumarDias(fechaBase, offsetLunesBase));

    for (
      let i = 0;
      i < MAX_ITERACIONES_GENERADOR && dentroDeLimite(cursor, resultado.length);
      i++
    ) {
      const diaCursor = obtenerDiaSemana(cursor);
      const offsetLunesCursor = diaCursor === 0 ? -6 : 1 - diaCursor;
      const lunesCursor = parseFechaUTC(sumarDias(cursor, offsetLunesCursor));
      const diffSemanas = Math.round(
        (lunesCursor.getTime() - lunesBase.getTime()) / (7 * 86_400_000),
      );

      if (diffSemanas % intervalo === 0 && diasObjetivo.has(diaCursor)) {
        resultado.push({ fecha: cursor, horaInicio: horaInicial });
      }
      cursor = sumarDias(cursor, 1);
    }

    if (resultado.length === 0) {
      resultado.push({ fecha: fechaBase, horaInicio: horaInicial });
    }
    return resultado;
  }

  // Caso 3: Resto de frecuencias basadas en fecha
  let pasoIndex = 0;
  let fechaCursor = fechaBase;

  for (
    let i = 0;
    i < MAX_ITERACIONES_GENERADOR &&
    dentroDeLimite(fechaCursor, resultado.length);
    i++
  ) {
    const diaSemana = obtenerDiaSemana(fechaCursor);
    let incluir = true;

    if (frecuencia === "ENTRE_SEMANA") {
      incluir = diaSemana >= 1 && diaSemana <= 5;
    } else if (frecuencia === "FINES_DE_SEMANA") {
      incluir = diaSemana === 0 || diaSemana === 6;
    }

    // Siempre incluir la fecha inicial seleccionada por el usuario en la primera iteración
    if (i === 0 || incluir) {
      resultado.push({ fecha: fechaCursor, horaInicio: horaInicial });
    }

    pasoIndex += 1;

    switch (frecuencia) {
      case "CADA_DIA":
      case "ENTRE_SEMANA":
      case "FINES_DE_SEMANA":
        fechaCursor = sumarDias(fechaBase, pasoIndex);
        break;
      case "CADA_SEMANA":
        fechaCursor = sumarDias(fechaBase, pasoIndex * 7);
        break;
      case "CADA_DOS_SEMANAS":
        fechaCursor = sumarDias(fechaBase, pasoIndex * 14);
        break;
      case "CADA_MES":
        fechaCursor = sumarMeses(fechaBase, pasoIndex, diaOriginal);
        break;
      case "CADA_3_MESES":
        fechaCursor = sumarMeses(fechaBase, pasoIndex * 3, diaOriginal);
        break;
      case "CADA_6_MESES":
        fechaCursor = sumarMeses(fechaBase, pasoIndex * 6, diaOriginal);
        break;
      case "CADA_ANIO":
        fechaCursor = sumarMeses(fechaBase, pasoIndex * 12, diaOriginal);
        break;
      case "PERSONALIZADO": {
        const unidad = config.unidadPersonalizada ?? "SEMANA";
        if (unidad === "DIA") {
          fechaCursor = sumarDias(fechaBase, pasoIndex * intervalo);
        } else if (unidad === "SEMANA") {
          fechaCursor = sumarDias(fechaBase, pasoIndex * 7 * intervalo);
        } else if (unidad === "MES") {
          fechaCursor = sumarMeses(
            fechaBase,
            pasoIndex * intervalo,
            diaOriginal,
          );
        } else if (unidad === "ANIO") {
          fechaCursor = sumarMeses(
            fechaBase,
            pasoIndex * 12 * intervalo,
            diaOriginal,
          );
        }
        break;
      }
    }
  }

  return resultado;
}
