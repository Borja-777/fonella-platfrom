/**
 * Horario de atención de la Dra. Bárbara Ccucho Delgado (hora de Colombia).
 *  - Lunes a viernes: 9:00 a. m. – 12:00 m.  y  2:00 p. m. – 6:00 p. m.
 *  - Sábados: 9:00 a. m. – 12:00 m.
 *  - Domingos: cerrado
 */
export type Tramo = [number, number]; // minutos desde medianoche [inicio, fin)

const SEMANA: Tramo[] = [
  [9 * 60, 12 * 60],
  [14 * 60, 18 * 60],
];
const SABADO: Tramo[] = [[9 * 60, 12 * 60]];

// 0 = domingo … 6 = sábado
const HORARIO: Record<number, Tramo[]> = {
  0: [],
  1: SEMANA,
  2: SEMANA,
  3: SEMANA,
  4: SEMANA,
  5: SEMANA,
  6: SABADO,
};

export const RESUMEN_HORARIO = [
  { dias: 'Lunes a viernes', horas: '9:00 a. m. – 12:00 m. y 2:00 p. m. – 6:00 p. m.' },
  { dias: 'Sábados', horas: '9:00 a. m. – 12:00 m.' },
  { dias: 'Domingos y festivos', horas: 'Cerrado' },
];

export function etiquetaHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 12 && m === 0) return '12:00 m.';
  const sufijo = h >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

const DIAS: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

function ahoraEnColombia(fecha: Date) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(fecha);
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? '0';
  return {
    dia: DIAS[get('weekday')] ?? 0,
    minutos: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export interface EstadoHorario {
  abierto: boolean;
  texto: string;
}

export function calcularEstado(fecha: Date = new Date()): EstadoHorario {
  const { dia, minutos } = ahoraEnColombia(fecha);
  const hoy = HORARIO[dia];

  const tramoActual = hoy.find(([i, f]) => minutos >= i && minutos < f);
  if (tramoActual) {
    return { abierto: true, texto: `Abierto ahora · cierra a las ${etiquetaHora(tramoActual[1])}` };
  }

  const siguienteHoy = hoy.find(([i]) => minutos < i);
  if (siguienteHoy) {
    return { abierto: false, texto: `Cerrado · abrimos hoy a las ${etiquetaHora(siguienteHoy[0])}` };
  }

  // Buscar el próximo día con atención
  for (let salto = 1; salto <= 7; salto++) {
    const d = (dia + salto) % 7;
    const tramos = HORARIO[d];
    if (tramos.length) {
      const nombre =
        salto === 1
          ? 'mañana'
          : ['el domingo', 'el lunes', 'el martes', 'el miércoles', 'el jueves', 'el viernes', 'el sábado'][d];
      return { abierto: false, texto: `Cerrado · abrimos ${nombre} a las ${etiquetaHora(tramos[0][0])}` };
    }
  }
  return { abierto: false, texto: 'Cerrado' };
}
