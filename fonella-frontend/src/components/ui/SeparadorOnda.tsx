/**
 * Separador de sección con forma de onda que se desplaza muy despacio.
 * `relleno` es el color de la sección que viene DESPUÉS (abajo).
 * `fondo` es el color de la sección de arriba.
 */
export default function SeparadorOnda({
  relleno,
  fondo,
  className = '',
}: {
  relleno: string;
  fondo: string;
  className?: string;
}) {
  const ruta =
    'M0 22 C 120 4, 240 4, 360 22 S 600 40, 720 22 S 960 4, 1080 22 S 1320 40, 1440 22 L1440 60 L0 60 Z';
  return (
    <div
      aria-hidden="true"
      className={`relative -mb-px h-8 w-full overflow-hidden sm:h-12 ${className}`}
      style={{ backgroundColor: fondo }}
    >
      <svg
        className="onda-deriva absolute bottom-0 left-0 h-full w-[200%]"
        viewBox="0 0 2880 60"
        preserveAspectRatio="none"
      >
        <path d={ruta} fill={relleno} />
        <path d={ruta} fill={relleno} transform="translate(1440 0)" />
      </svg>
    </div>
  );
}
