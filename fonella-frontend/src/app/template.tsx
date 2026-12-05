/**
 * Transición suave al entrar a cada página (fade).
 * Se usa solo opacidad: con transform o filter, los elementos
 * `position: fixed` (WhatsApp, modales) se descolocarían durante la animación.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pagina-entra">{children}</div>;
}
