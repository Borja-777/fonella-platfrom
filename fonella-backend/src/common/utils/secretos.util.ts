const PREFIJOS_PLACEHOLDER = [
  'reemplazar_',
  'changeme',
  'tu_secreto',
  'ejemplo_',
];

export function esEntornoProduccion(): boolean {
  const nodeEnv = (process.env.NODE_ENV || '').trim().toLowerCase();
  const frontendUrl = (process.env.FRONTEND_URL || '').trim().toLowerCase();
  return nodeEnv === 'production' || frontendUrl.startsWith('https://');
}

/**
 * Valida presencia, longitud mínima (32 chars) y descarta valores de ejemplo para secretos criptográficos.
 */
export function obtenerSecretoValidado(
  valor: string | undefined,
  nombreVariable: string,
): string {
  const limpio = valor?.trim() || '';
  if (!limpio) {
    throw new Error(
      `${nombreVariable} no está configurado en las variables de entorno.`,
    );
  }
  if (limpio.length < 32) {
    throw new Error(
      `${nombreVariable} debe tener al menos 32 caracteres aleatorios.`,
    );
  }

  const lower = limpio.toLowerCase();
  if (
    PREFIJOS_PLACEHOLDER.some((prefijo) => lower.startsWith(prefijo)) ||
    (esEntornoProduccion() && lower.startsWith('fonella_'))
  ) {
    throw new Error(
      `${nombreVariable} usa un valor de ejemplo inseguro; genera uno único con "openssl rand -hex 32".`,
    );
  }

  return limpio;
}
