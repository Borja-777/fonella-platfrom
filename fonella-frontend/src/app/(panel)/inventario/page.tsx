'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  DollarSign,
  ShoppingCart,
  X,
  Sparkles,
  Info,
  ShieldCheck,
  Tag,
  Boxes,
  Pencil,
  Trash2,
  Upload,
  Image as ImageIcon,
  Camera,
  BarChart3,
  History,
  CreditCard,
  ArrowUpRight,
  Receipt,
  Calendar,
  Layers,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  MessageCircle,
  BellRing,
  Check,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import {
  apiService,
  Juguete,
  Usuario,
  CrearJugueteData,
  VentaHistorial,
  ConsultaJuguete,
} from '@/services/api';
import {
  generarLinkNotificarDisponibilidadJuguete,
  generarLinkSeguimientoConsultaJuguete,
  TipoPlantillaSeguimientoJuguete,
} from '@/utils/whatsapp-link';
import GraficasVentasBento from './components/GraficasVentasBento';
import ContadorAnimado from '@/components/ui/ContadorAnimado';

function JugueteThumbnail({ url, nombre }: { url?: string; nombre: string }) {
  const [error, setError] = useState(false);
  if (!url || url === '/images/juguetes/default-toy.jpg' || error) {
    return (
      <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 overflow-hidden shrink-0 flex items-center justify-center text-[#0AA896]">
        <Package className="w-5 h-5" />
      </div>
    );
  }
  return (
    <div className="w-10 h-10 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
      <img
        src={url}
        alt={nombre}
        onError={() => setError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

function obtenerNombreAmigable(nombre: string): string {
  if (!nombre) return 'Juguete';
  const limpio = nombre.split('(')[0].trim();
  const palabras = limpio.split(/\s+/);
  if (palabras.length <= 2) return limpio;
  if (['de', 'en', 'para', 'con', 'del', 'la', 'el'].includes(palabras[1].toLowerCase())) {
    return palabras.slice(0, 3).join(' ');
  }
  return palabras.slice(0, 2).join(' ');
}

export default function InventarioPage() {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [juguetes, setJuguetes] = useState<Juguete[]>([]);
  const [ventas, setVentas] = useState<VentaHistorial[]>([]);
  const [consultas, setConsultas] = useState<ConsultaJuguete[]>([]);
  const [loading, setLoading] = useState(true);
  const [vistaActiva, setVistaActiva] = useState<'catalogo' | 'graficas' | 'historial' | 'consultas'>('catalogo');
  const [filtroConsulta, setFiltroConsulta] = useState<'TODAS' | 'PENDIENTES' | 'CONVERTIDAS'>('TODAS');
  const [consultaAConvertir, setConsultaAConvertir] = useState<ConsultaJuguete | null>(null);
  const [metodoPagoConversion, setMetodoPagoConversion] = useState<'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA'>('EFECTIVO');
  const [cantidadConversion, setCantidadConversion] = useState(1);
  const [procesandoConsultaId, setProcesandoConsultaId] = useState<string | null>(null);
  const [menuPlantillaWaId, setMenuPlantillaWaId] = useState<string | null>(null);
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroVenta, setFiltroVenta] = useState('');
  const [filtroEstadoStock, setFiltroEstadoStock] = useState<'TODOS' | 'BAJO_STOCK' | 'DISPONIBLES'>('TODOS');

  // Modales
  const [modalCrearAbierto, setModalCrearAbierto] = useState(false);
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);
  const [modalVentaAbierto, setModalVentaAbierto] = useState(false);

  const [jugueteSeleccionado, setJugueteSeleccionado] = useState<Juguete | null>(null);
  const [jugueteAEditar, setJugueteAEditar] = useState<Juguete | null>(null);
  const [jugueteAEliminar, setJugueteAEliminar] = useState<Juguete | null>(null);

  // Formulario de Creación
  const [sku, setSku] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [area, setArea] = useState('Lenguaje y Habla');
  const [edad, setEdad] = useState('2 a 5 años');
  const [stock, setStock] = useState<number | ''>(5);
  const [stockMinimo, setStockMinimo] = useState<number | ''>(3);
  const [costo, setCosto] = useState<number | ''>(15000);
  const [precio, setPrecio] = useState<number | ''>(25000);
  const [imagenUrl, setImagenUrl] = useState('');
  const fileInputRefCrear = useRef<HTMLInputElement>(null);

  // Formulario de Edición
  const [editSku, setEditSku] = useState('');
  const [editNombre, setEditNombre] = useState('');
  const [editDescripcion, setEditDescripcion] = useState('');
  const [editArea, setEditArea] = useState('Lenguaje y Habla');
  const [editEdad, setEditEdad] = useState('2 a 5 años');
  const [editStock, setEditStock] = useState<number | ''>(5);
  const [editStockMinimo, setEditStockMinimo] = useState<number | ''>(3);
  const [editCosto, setEditCosto] = useState<number | ''>(15000);
  const [editPrecio, setEditPrecio] = useState<number | ''>(25000);
  const [editImagenUrl, setEditImagenUrl] = useState('');
  const fileInputRefEditar = useRef<HTMLInputElement>(null);
  const [modalCapitalAbierto, setModalCapitalAbierto] = useState(false);

  // Formulario de Venta
  const [cantidadVenta, setCantidadVenta] = useState<number>(1);
  const [metodoPago, setMetodoPago] = useState<'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA'>('EFECTIVO');

  // Feedback y Errores
  const [feedback, setFeedback] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Función para sanitizar entradas numéricas: evita "01212" cuando se escribe sobre 0
  const parsearInputNumero = (valorStr: string): number | '' => {
    if (valorStr === '') return '';
    const sinCeros = valorStr.replace(/^0+(?=\d)/, '');
    const num = parseInt(sinCeros, 10);
    return isNaN(num) ? '' : Math.max(0, num);
  };

  useEffect(() => {
    const syncDesdeUrl = () => {
      if (typeof window === 'undefined') return;
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'consultas') setVistaActiva('consultas');
      else if (tab === 'graficas') setVistaActiva('graficas');
      else if (tab === 'historial' || tab === 'ventas') setVistaActiva('historial');
      else setVistaActiva('catalogo');
    };
    const onTabEvent = (e: Event) => {
      const det = (e as CustomEvent<string>).detail;
      if (det === 'catalogo' || det === 'graficas' || det === 'historial' || det === 'consultas') {
        setVistaActiva(det);
      }
    };
    syncDesdeUrl();
    cargarDatos();
    window.addEventListener('fonella-inventario-tab', onTabEvent);
    window.addEventListener('popstate', syncDesdeUrl);
    return () => {
      window.removeEventListener('fonella-inventario-tab', onTabEvent);
      window.removeEventListener('popstate', syncDesdeUrl);
    };
  }, []);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      const [perfilRes, juguetesRes, ventasRes, consultasRes] = await Promise.all([
        apiService.getMe(),
        apiService.getJuguetes(),
        apiService.listarVentas().catch(() => []),
        apiService.listarConsultasJuguetes().catch(() => []),
      ]);
      setUsuario(perfilRes.usuario);
      setJuguetes(juguetesRes);
      setVentas(ventasRes);
      setConsultas(consultasRes);
    } catch (err: any) {
      console.error('Error cargando inventario:', err);
    } finally {
      setLoading(false);
    }
  };

  const consultasPendientesCount = useMemo(
    () =>
      consultas.filter(
        (c) => c.estado === 'PENDIENTE' || c.estado === 'LISTA_ESPERA',
      ).length,
    [consultas],
  );

  const consultasFiltradas = useMemo(() => {
    if (filtroConsulta === 'PENDIENTES') {
      return consultas.filter(
        (c) => c.estado === 'PENDIENTE' || c.estado === 'LISTA_ESPERA',
      );
    }
    if (filtroConsulta === 'CONVERTIDAS') {
      return consultas.filter(
        (c) => c.estado === 'CONVERTIDA_VENTA' || c.estado === 'ATENDIDA',
      );
    }
    return consultas;
  }, [consultas, filtroConsulta]);

  const handleMarcarConsultaAtendida = async (consulta: ConsultaJuguete) => {
    try {
      setProcesandoConsultaId(consulta.id);
      await apiService.marcarConsultaJugueteAtendida(consulta.id);
      mostrarAlerta(
        'exito',
        `Consulta de ${consulta.nombreInteresado} marcada como atendida.`,
      );
      await cargarDatos();
      window.dispatchEvent(new Event('fonella-consultas-juguetes-actualizadas'));
    } catch (err: any) {
      mostrarAlerta('error', err.message || 'No se pudo actualizar la consulta.');
    } finally {
      setProcesandoConsultaId(null);
    }
  };

  const abrirModalConvertirVenta = (consulta: ConsultaJuguete) => {
    setConsultaAConvertir(consulta);
    setCantidadConversion(
      Math.min(
        Math.max(1, consulta.cantidadSolicitada),
        Math.max(1, consulta.juguete.stockDisponible),
      ),
    );
    setMetodoPagoConversion('EFECTIVO');
  };

  const handleConfirmarConvertirVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultaAConvertir) return;
    try {
      setProcesandoConsultaId(consultaAConvertir.id);
      const res = await apiService.convertirConsultaJugueteEnVenta(
        consultaAConvertir.id,
        {
          metodoPago: metodoPagoConversion,
          cantidad: cantidadConversion,
        },
      );
      setConsultaAConvertir(null);
      mostrarAlerta('exito', res.mensaje);
      await cargarDatos();
      window.dispatchEvent(new Event('fonella-consultas-juguetes-actualizadas'));
    } catch (err: any) {
      mostrarAlerta('error', err.message || 'No se pudo convertir en venta.');
    } finally {
      setProcesandoConsultaId(null);
    }
  };

  const descargarCsv = (nombreArchivo: string, encabezados: string[], filas: (string | number)[][]) => {
    const escapar = (val: string | number) => {
      const txt = String(val ?? '').replace(/"/g, '""');
      return `"${txt}"`;
    };
    const contenido = [
      encabezados.map(escapar).join(','),
      ...filas.map((fila) => fila.map(escapar).join(',')),
    ].join('\n');
    const blob = new Blob(['\uFEFF' + contenido], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nombreArchivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportarVentasCsv = () => {
    const hoy = new Date().toISOString().slice(0, 10);
    const encabezados = [
      'Código SKU',
      'Juguete',
      'Fecha',
      'Hora',
      'Cantidad',
      'Método de Pago',
      'Precio Unitario',
      'Total Venta',
      ...(esFonoaudiologa ? ['Ganancia Neta'] : []),
      'Vendido Por',
    ];
    const filas = ventasFiltradas.map((v) => {
      const f = new Date(v.fechaVenta);
      return [
        v.juguete?.codigoSku || '',
        v.juguete?.nombre || '',
        f.toLocaleDateString('es-CO'),
        f.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
        v.cantidad,
        v.metodoPago,
        v.precioUnitarioVenta,
        v.totalVenta,
        ...(esFonoaudiologa ? [v.gananciaNeta || 0] : []),
        v.vendidoPor?.nombreCompleto || '',
      ];
    });
    descargarCsv(`Ventas_Juguetes_Fonella_${hoy}.csv`, encabezados, filas);
    mostrarAlerta('exito', 'Reporte de ventas exportado en formato CSV/Excel.');
  };

  const handleImprimirComprobanteVenta = (v: VentaHistorial) => {
    const ventana = window.open('', '_blank', 'width=720,height=820');
    if (!ventana) {
      mostrarAlerta('error', 'Permite ventanas emergentes para generar el comprobante PDF.');
      return;
    }
    const fechaObj = new Date(v.fechaVenta);
    const fechaTxt = fechaObj.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    const horaTxt = fechaObj.toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    });

    ventana.document.write(`
      <!doctype html>
      <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Comprobante de Venta - FONELLA</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; color: #094a57; padding: 36px; margin: 0; background: #fff; }
          .card { max-width: 580px; margin: 0 auto; border: 1.5px solid #cde4e7; border-radius: 20px; padding: 28px; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0aa896; padding-bottom: 16px; margin-bottom: 20px; }
          .brand { font-size: 24px; font-weight: 900; letter-spacing: 2px; color: #0aa896; }
          .sub { font-size: 11px; color: #64748b; margin-top: 2px; }
          .badge { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; font-size: 12px; }
          .label { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #64748b; font-weight: 700; }
          .val { font-weight: 700; margin-top: 2px; }
          table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 12px; }
          th { background: #094a57; color: #fff; text-align: left; padding: 10px 12px; font-size: 10px; text-transform: uppercase; }
          td { padding: 12px; border-bottom: 1px solid #e2e8f0; }
          .total-box { display: flex; justify-content: space-between; align-items: center; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 14px; padding: 14px 18px; margin-top: 16px; }
          .total-val { font-size: 20px; font-weight: 900; color: #094a57; }
          .footer { margin-top: 24px; text-align: center; font-size: 11px; color: #64748b; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <div>
              <div class="brand">FONELLA</div>
              <div class="sub">Centro Integral de Fonoaudiología · Palmira, Colombia</div>
            </div>
            <span class="badge">Comprobante de Venta</span>
          </div>
          <div class="grid">
            <div><div class="label">Fecha de emisión</div><div class="val">${fechaTxt} · ${horaTxt}</div></div>
            <div><div class="label">Método de pago</div><div class="val">${v.metodoPago}</div></div>
            <div><div class="label">Referencia SKU</div><div class="val">${v.juguete?.codigoSku || 'N/A'}</div></div>
            <div><div class="label">Atendido por</div><div class="val">${v.vendidoPor?.nombreCompleto || 'Equipo FONELLA'}</div></div>
          </div>
          <table>
            <thead>
              <tr><th>Juguete Didáctico</th><th>Cant.</th><th>Valor Unit.</th><th>Subtotal</th></tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${v.juguete?.nombre || 'Juguete Didáctico'}</strong></td>
                <td>${v.cantidad} un.</td>
                <td>$${v.precioUnitarioVenta.toLocaleString('es-CO')}</td>
                <td><strong>$${v.totalVenta.toLocaleString('es-CO')}</strong></td>
              </tr>
            </tbody>
          </table>
          <div class="total-box">
            <span style="font-size:12px;font-weight:800;">TOTAL PAGADO</span>
            <span class="total-val">$${v.totalVenta.toLocaleString('es-CO')} COP</span>
          </div>
          <div class="footer">Gracias por apoyar el desarrollo comunicativo en casa · FONELLA</div>
        </div>
        <script>window.onload = () => { window.print(); };</script>
      </body>
      </html>
    `);
    ventana.document.close();
  };

  const mostrarAlerta = (tipo: 'exito' | 'error', texto: string) => {
    setFeedback({ tipo, texto });
    setTimeout(() => setFeedback(null), 6000);
  };

  // Cálculos matemáticos en tiempo real para Creación (HU-001)
  const numCosto = Number(costo) || 0;
  const numPrecio = Number(precio) || 0;
  const gananciaCalculada = numPrecio - numCosto;
  const margenCalculado = numPrecio > 0 ? Number(((gananciaCalculada / numPrecio) * 100).toFixed(1)) : 0;
  const rentabilidadCostoCalculada = numCosto > 0 ? Number(((gananciaCalculada / numCosto) * 100).toFixed(1)) : 0;
  const esRentable = numPrecio > numCosto;

  // Cálculos matemáticos en tiempo real para Edición
  const numEditCosto = Number(editCosto) || 0;
  const numEditPrecio = Number(editPrecio) || 0;
  const editGananciaCalculada = numEditPrecio - numEditCosto;
  const editMargenCalculado = numEditPrecio > 0 ? Number(((editGananciaCalculada / numEditPrecio) * 100).toFixed(1)) : 0;
  const editRentabilidadCostoCalculada = numEditCosto > 0 ? Number(((editGananciaCalculada / numEditCosto) * 100).toFixed(1)) : 0;
  const editEsRentable = numEditPrecio > numEditCosto;

  // Manejo de Fotos (JPG/PNG máx 10 MB)
  const procesarArchivoImagen = (
    file: File,
    onSuccess: (dataUrl: string) => void,
    inputRef: React.RefObject<HTMLInputElement | null>
  ) => {
    const formatosValidos = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!formatosValidos.includes(file.type.toLowerCase())) {
      mostrarAlerta('error', 'Formato no compatible. Solo se permiten imágenes en formato JPG o PNG.');
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    const MAX_MB = 10;
    if (file.size > MAX_MB * 1024 * 1024) {
      mostrarAlerta('error', `La fotografía seleccionada supera el límite máximo permitido de ${MAX_MB} MB.`);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Redimensionar suavemente a un máx de 1200px para almacenamiento óptimo en DB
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
          onSuccess(dataUrl);
        } else {
          onSuccess(reader.result as string);
        }
      };
      img.onerror = () => {
        mostrarAlerta('error', 'No se pudo procesar la imagen seleccionada.');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const abrirModalCrear = () => {
    const randomSku = `JUG-${Math.floor(100 + Math.random() * 900)}`;
    setSku(randomSku);
    setNombre('');
    setDescripcion('');
    setArea('Lenguaje y Habla');
    setEdad('2 a 5 años');
    setStock(5);
    setStockMinimo(3);
    setCosto(15000);
    setPrecio(25000);
    setImagenUrl('');
    if (fileInputRefCrear.current) fileInputRefCrear.current.value = '';
    setModalCrearAbierto(true);
  };

  const handleCrearJuguete = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!esRentable) {
      mostrarAlerta(
        'error',
        'El precio de venta debe ser superior al costo de compra para asegurar rentabilidad comercial.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const data: CrearJugueteData = {
        codigoSku: sku.trim().toUpperCase(),
        nombre: nombre.trim(),
        descripcionTerapeutica: descripcion.trim(),
        areaEstimulacion: area,
        edadSugerida: edad,
        stockDisponible: Number(stock),
        stockMinimoAlerta: Number(stockMinimo),
        costoUnitario: Number(costo),
        precioVenta: Number(precio),
        imagenUrl: imagenUrl.trim() || undefined,
        publicadoCatalogo: true,
      };

      const res = await apiService.crearJuguete(data);
      mostrarAlerta('exito', res.mensaje || `Juguete "${res.nombre}" registrado exitosamente.`);
      setModalCrearAbierto(false);
      cargarDatos();
    } catch (err: any) {
      mostrarAlerta('error', err.message || 'Error al registrar producto en inventario.');
    } finally {
      setSubmitting(false);
    }
  };

  // Abrir Modal de Edición
  const abrirModalEditar = (j: Juguete) => {
    setJugueteAEditar(j);
    setEditSku(j.codigoSku);
    setEditNombre(j.nombre);
    setEditDescripcion(j.descripcionTerapeutica);
    setEditArea(j.areaEstimulacion);
    setEditEdad(j.edadSugerida);
    setEditStock(j.stockDisponible);
    setEditStockMinimo(j.stockMinimoAlerta);
    setEditCosto(j.costoUnitario || 0);
    setEditPrecio(j.precioVenta);
    setEditImagenUrl(j.imagenUrl || '');
    if (fileInputRefEditar.current) fileInputRefEditar.current.value = '';
    setModalEditarAbierto(true);
  };

  const handleActualizarJuguete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jugueteAEditar) return;

    if (!editEsRentable) {
      mostrarAlerta(
        'error',
        'El precio de venta debe ser superior al costo de compra para asegurar rentabilidad comercial.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const data: Partial<CrearJugueteData> = {
        nombre: editNombre.trim(),
        descripcionTerapeutica: editDescripcion.trim(),
        areaEstimulacion: editArea,
        edadSugerida: editEdad,
        stockDisponible: Number(editStock),
        stockMinimoAlerta: Number(editStockMinimo),
        costoUnitario: Number(editCosto),
        precioVenta: Number(editPrecio),
        imagenUrl: editImagenUrl.trim() || undefined,
      };

      const res = await apiService.actualizarJuguete(jugueteAEditar.id, data);
      mostrarAlerta('exito', res.mensaje || `Juguete "${res.nombre}" actualizado correctamente.`);
      setModalEditarAbierto(false);
      cargarDatos();
    } catch (err: any) {
      mostrarAlerta('error', err.message || 'Error al actualizar producto.');
    } finally {
      setSubmitting(false);
    }
  };

  // Abrir Modal de Eliminación
  const abrirModalEliminar = (j: Juguete) => {
    setJugueteAEliminar(j);
    setModalEliminarAbierto(true);
  };

  const handleConfirmarEliminar = async () => {
    if (!jugueteAEliminar) return;

    setSubmitting(true);
    try {
      const res = await apiService.eliminarJuguete(jugueteAEliminar.id);
      mostrarAlerta('exito', res.mensaje || 'Juguete eliminado exitosamente del inventario.');
      setModalEliminarAbierto(false);
      cargarDatos();
    } catch (err: any) {
      mostrarAlerta('error', err.message || 'Error al eliminar el producto.');
    } finally {
      setSubmitting(false);
    }
  };

  // Modal de Venta
  const abrirModalVenta = (juguete: Juguete) => {
    setJugueteSeleccionado(juguete);
    setCantidadVenta(1);
    setMetodoPago('EFECTIVO');
    setModalVentaAbierto(true);
  };

  const handleRegistrarVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jugueteSeleccionado) return;

    if (cantidadVenta <= 0 || cantidadVenta > jugueteSeleccionado.stockDisponible) {
      mostrarAlerta('error', `Cantidad inválida. Solo hay ${jugueteSeleccionado.stockDisponible} unidades disponibles.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiService.registrarVentaJuguete(jugueteSeleccionado.id, {
        cantidad: cantidadVenta,
        metodoPago,
      });

      mostrarAlerta('exito', res.mensaje || 'Venta registrada con éxito.');
      setModalVentaAbierto(false);
      cargarDatos();
    } catch (err: any) {
      mostrarAlerta('error', err.message || 'Error al procesar la venta.');
    } finally {
      setSubmitting(false);
    }
  };

  const esFonoaudiologa = usuario?.rol === 'FONOAUDIOLOGA';

  // Filtros de búsqueda
  const juguetesFiltrados = juguetes.filter((j) => {
    const coincideTexto =
      j.nombre.toLowerCase().includes(filtroBusqueda.toLowerCase()) ||
      j.codigoSku.toLowerCase().includes(filtroBusqueda.toLowerCase()) ||
      j.areaEstimulacion.toLowerCase().includes(filtroBusqueda.toLowerCase());

    if (!coincideTexto) return false;

    if (filtroEstadoStock === 'BAJO_STOCK') {
      return j.stockDisponible <= j.stockMinimoAlerta;
    }
    if (filtroEstadoStock === 'DISPONIBLES') {
      return j.stockDisponible > j.stockMinimoAlerta;
    }
    return true;
  });

  // Métricas de inventario
  const totalProductos = juguetes.length;
  const unidadesTotales = juguetes.reduce((acc, j) => acc + j.stockDisponible, 0);
  const valorTotalCosto = juguetes.reduce((acc, j) => acc + (j.costoUnitario || 0) * j.stockDisponible, 0);
  const productosBajoStock = juguetes.filter((j) => j.stockDisponible <= j.stockMinimoAlerta).length;

  // Métricas agregadas de ventas (HU-INVENTARIO)
  const metricasVentas = useMemo(() => {
    const totalRecaudado = ventas.reduce((acc, v) => acc + (v.totalVenta || 0), 0);
    const totalGanancia = ventas.reduce((acc, v) => acc + (v.gananciaNeta || 0), 0);
    const totalUnidadesVendidas = ventas.reduce((acc, v) => acc + (v.cantidad || 0), 0);
    const transacciones = ventas.length;
    const ticketPromedio = transacciones > 0 ? Math.round(totalRecaudado / transacciones) : 0;

    // Desglose por método de pago
    const porMetodo: Record<string, { cantidad: number; total: number }> = {
      EFECTIVO: { cantidad: 0, total: 0 },
      TRANSFERENCIA: { cantidad: 0, total: 0 },
      TARJETA: { cantidad: 0, total: 0 },
    };
    ventas.forEach((v) => {
      if (!porMetodo[v.metodoPago]) {
        porMetodo[v.metodoPago] = { cantidad: 0, total: 0 };
      }
      porMetodo[v.metodoPago].cantidad += v.cantidad;
      porMetodo[v.metodoPago].total += v.totalVenta;
    });

    // Desglose por producto (para la gráfica por producto)
    const porProductoMap = new Map<
      string,
      {
        id: string;
        nombre: string;
        codigoSku: string;
        imagenUrl?: string;
        areaEstimulacion?: string;
        unidades: number;
        totalDinero: number;
        gananciaTotal: number;
      }
    >();

    ventas.forEach((v) => {
      const jId = v.jugueteId || v.juguete?.id || 'desconocido';
      const actual = porProductoMap.get(jId) || {
        id: jId,
        nombre: v.juguete?.nombre || 'Juguete',
        codigoSku: v.juguete?.codigoSku || 'SKU',
        imagenUrl: v.juguete?.imagenUrl,
        areaEstimulacion: v.juguete?.areaEstimulacion,
        unidades: 0,
        totalDinero: 0,
        gananciaTotal: 0,
      };
      actual.unidades += v.cantidad;
      actual.totalDinero += v.totalVenta;
      actual.gananciaTotal += v.gananciaNeta || 0;
      porProductoMap.set(jId, actual);
    });

    const productosVendidos = Array.from(porProductoMap.values()).sort(
      (a, b) => b.totalDinero - a.totalDinero
    );

    const maxVentaProducto = productosVendidos.length > 0 ? productosVendidos[0].totalDinero : 1;

    // Desglose temporal (por fecha para la gráfica general)
    const porFechaMap = new Map<string, { fecha: string; total: number; unidades: number }>();
    // Reversar para orden cronológico si vienen desc
    const ventasCronologicas = ventas.toReversed();
    ventasCronologicas.forEach((v) => {
      const fechaStr = new Date(v.fechaVenta).toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
      });
      const actual = porFechaMap.get(fechaStr) || { fecha: fechaStr, total: 0, unidades: 0 };
      actual.total += v.totalVenta;
      actual.unidades += v.cantidad;
      porFechaMap.set(fechaStr, actual);
    });

    const ventasPorFecha = Array.from(porFechaMap.values());
    const maxVentaFecha =
      ventasPorFecha.length > 0 ? Math.max(...ventasPorFecha.map((f) => f.total)) : 1;

    return {
      totalRecaudado,
      totalGanancia,
      totalUnidadesVendidas,
      transacciones,
      ticketPromedio,
      porMetodo,
      productosVendidos,
      maxVentaProducto,
      ventasPorFecha,
      maxVentaFecha,
    };
  }, [ventas]);

  const [cambiandoPortalId, setCambiandoPortalId] = useState<string | null>(null);
  const [menuEditarId, setMenuEditarId] = useState<string | null>(null);
  const [menuEditarPos, setMenuEditarPos] = useState<{
    top: number;
    right: number;
    abrirArriba: boolean;
  } | null>(null);

  useEffect(() => {
    const handleClickFuera = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.menu-editar-juguete')) {
        setMenuEditarId(null);
        setMenuEditarPos(null);
      }
    };
    const handleScrollOrResize = () => {
      setMenuEditarId(null);
      setMenuEditarPos(null);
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

  const handleTogglePortalJuguete = async (j: Juguete) => {
    setCambiandoPortalId(j.id);
    try {
      const nuevoEstado = !j.publicadoCatalogo;
      await apiService.actualizarJuguete(j.id, {
        publicadoCatalogo: nuevoEstado,
      });
      setJuguetes((prev) =>
        prev.map((item) =>
          item.id === j.id ? { ...item, publicadoCatalogo: nuevoEstado } : item,
        ),
      );
      setFeedback({
        tipo: 'exito',
        texto: nuevoEstado
          ? `"${j.nombre}" ahora es visible en el portal público.`
          : `"${j.nombre}" se ocultó del portal público.`,
      });
    } catch (err: any) {
      setFeedback({
        tipo: 'error',
        texto: err?.message || 'No se pudo actualizar la visibilidad en el portal.',
      });
    } finally {
      setCambiandoPortalId(null);
    }
  };

  // Filtro de ventas para la tabla
  const ventasFiltradas = useMemo(() => {
    return ventas.filter((v) => {
      const q = filtroVenta.toLowerCase().trim();
      if (!q) return true;
      return (
        v.juguete?.nombre?.toLowerCase().includes(q) ||
        v.juguete?.codigoSku?.toLowerCase().includes(q) ||
        v.metodoPago?.toLowerCase().includes(q) ||
        v.vendidoPor?.nombreCompleto?.toLowerCase().includes(q)
      );
    });
  }, [ventas, filtroVenta]);

  return (
    <div className="w-full max-w-[1240px] mx-auto space-y-5 animate-fade-in">
      {/* 1. Feedback Global Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm animate-fade-in shadow-xl border backdrop-blur-lg ${feedback.tipo === 'exito'
            ? 'bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 text-white border-emerald-400/40'
            : 'bg-gradient-to-r from-rose-600 via-rose-700 to-red-700 text-white border-rose-400/40'
            }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.tipo === 'exito' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-200" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-200" />
            )}
            <span className="font-bold">{feedback.texto}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:bg-white/20 rounded-lg cursor-pointer">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>
      )}

      {/* 2. Cabecera Principal */}
      <div className="bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-3xl shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] border border-[#136A7B]/25 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0AA896] to-[#136A7B] text-white flex items-center justify-center shadow-md shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-[#094A57]">
              Inventario de Juguetes
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
              Control de stock, ventas y rentabilidad.
            </p>
          </div>
        </div>

        {/* Botón de Acción Principal (Solo Fonoaudióloga) */}
        {esFonoaudiologa && (
          <button
            onClick={abrirModalCrear}
            className="h-[42px] bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5563] text-white px-5 rounded-2xl font-bold text-xs sm:text-sm shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Nuevo Juguete</span>
          </button>
        )}
      </div>

      {vistaActiva === 'catalogo' && (
        <div key="catalogo" className="gi-tab space-y-5">
          {/* 3. Tarjetas Resumen de Métricas (KPIs Catálogo) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Total Productos */}
            <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/25 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.13)] flex items-center gap-3 tarjeta-viva">
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-[#0AA896] font-black text-sm">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Catálogo</div>
                <div className="text-sm font-black text-[#094A57]"><ContadorAnimado valor={totalProductos} /> Productos</div>
              </div>
            </div>

            {/* Unidades Disponibles */}
            <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/25 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.13)] flex items-center gap-3 tarjeta-viva">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 font-black text-sm">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Stock Total</div>
                <div className="text-sm font-black text-sky-800"><ContadorAnimado valor={unidadesTotales} /> Unidades</div>
              </div>
            </div>

            {/* Valor Total Inventario (Solo Fonoaudióloga) */}
            {esFonoaudiologa ? (
              <button
                type="button"
                onClick={() => setModalCapitalAbierto(true)}
                title="Ver desglose de dónde proviene este valor"
                className="bg-white/95 hover:bg-white backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/25 hover:border-emerald-400 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.13)] hover:shadow-[0_14px_30px_-6px_rgba(9,74,87,0.20)] transition-all flex items-center justify-between gap-3 text-left group cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 font-black text-sm shrink-0">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">
                      Capital en Stock
                    </div>
                    <div className="text-sm font-black text-emerald-700">
                      <ContadorAnimado valor={valorTotalCosto} formato={(n) => `$${Math.round(n).toLocaleString('es-CO')}`} />
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            ) : (
              <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/25 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.13)] flex items-center gap-3 tarjeta-viva">
                <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 font-black text-sm">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Precios Públicos</div>
                  <div className="text-sm font-black text-purple-800">Venta Autorizada</div>
                </div>
              </div>
            )}

            {/* Productos en Alerta de Stock Mínimo */}
            <div
              className={`tarjeta-viva bg-white/95 backdrop-blur-md p-4 rounded-2xl border shadow-[0_10px_24px_-6px_rgba(9,74,87,0.13)] flex items-center gap-3 ${productosBajoStock > 0 ? 'border-amber-400 bg-amber-50/40' : 'border-[#136A7B]/25'
                }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm ${productosBajoStock > 0
                  ? 'bg-amber-100 text-amber-700 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                  }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Alerta de Stock</div>
                <div className={`text-sm font-black ${productosBajoStock > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                  {productosBajoStock > 0 ? (
                    <>
                      <ContadorAnimado valor={productosBajoStock} /> por reabastecer
                    </>
                  ) : (
                    'Stock saludable'
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Tabla y Filtros */}
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] border border-[#136A7B]/25 overflow-hidden">
            {/* Barra de Filtros */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap">
              {/* Búsqueda */}
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filtroBusqueda}
                  onChange={(e) => setFiltroBusqueda(e.target.value)}
                  placeholder="Buscar por nombre, SKU o área terapéutica..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-100/90 rounded-xl text-xs border border-slate-300 text-slate-800 placeholder:text-slate-400 font-medium outline-none transition focus:bg-white focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20"
                />
              </div>

              {/* Filtros de Pestañas */}
              <div className="flex items-center gap-1.5 bg-[#FAF6F0] p-1 rounded-xl border border-gray-200 text-xs">
                <button
                  onClick={() => setFiltroEstadoStock('TODOS')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${filtroEstadoStock === 'TODOS'
                    ? 'bg-[#0AA896] text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                    }`}
                >
                  Todos ({totalProductos})
                </button>
                <button
                  onClick={() => setFiltroEstadoStock('BAJO_STOCK')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${filtroEstadoStock === 'BAJO_STOCK'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-amber-700 hover:text-amber-900'
                    }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>Por Reabastecer ({productosBajoStock})</span>
                </button>
              </div>
            </div>

            {/* Tabla Responsiva */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    <th className="py-3.5 px-3 whitespace-nowrap">Código</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Producto</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-3 whitespace-nowrap w-14">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Imagen</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Área</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Edad</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Stock</span>
                      </div>
                    </th>
                    {esFonoaudiologa && (
                      <th className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                          <span>Costo</span>
                        </div>
                      </th>
                    )}
                    <th className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Venta</span>
                      </div>
                    </th>
                    {esFonoaudiologa && (
                      <>
                        <th className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                            <span>Ganancia</span>
                          </div>
                        </th>
                        <th className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                            <span>Margen</span>
                          </div>
                        </th>
                        <th className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                            <span>Rentabilidad</span>
                          </div>
                        </th>
                      </>
                    )}
                    {esFonoaudiologa && (
                      <th className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                          <span>Acciones</span>
                        </div>
                      </th>
                    )}
                    <th className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Vender</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loading ? (
                    <tr>
                      <td colSpan={esFonoaudiologa ? 13 : 8} className="py-12 text-center text-gray-400">
                        <div className="max-w-3xl mx-auto space-y-2.5" role="status" aria-label="Cargando inventario didáctico">
                          {[0, 1, 2, 3, 4].map((i) => (
                            <div key={i} className="flex items-center gap-3">
                              <div className="gi-skel h-9 w-9 rounded-lg shrink-0" />
                              <div className="gi-skel h-3 flex-1 rounded-full" style={{ opacity: 1 - i * 0.12 }} />
                              <div className="gi-skel h-3 w-16 rounded-full" />
                            </div>
                          ))}
                          <span className="sr-only">Cargando inventario didáctico...</span>
                        </div>
                      </td>
                    </tr>
                  ) : juguetesFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={esFonoaudiologa ? 13 : 8} className="py-16 text-center">
                        <div className="max-w-md mx-auto space-y-3">
                          <div className="w-14 h-14 bg-teal-50 border border-teal-200/80 rounded-2xl flex items-center justify-center text-[#0AA896] mx-auto shadow-xs">
                            <Package className="w-7 h-7" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="font-bold text-sm text-gray-800">
                              {filtroBusqueda ? 'No se encontraron productos con ese filtro' : 'No hay juguetes registrados en el inventario'}
                            </h4>
                            <p className="text-xs text-gray-500 leading-relaxed">
                              {filtroBusqueda
                                ? 'Intenta con otro término o borra la búsqueda.'
                                : 'Registra los juguetes didácticos del consultorio para controlar el stock y calcular márgenes.'}
                            </p>
                          </div>
                          {esFonoaudiologa && !filtroBusqueda && (
                            <button
                              onClick={abrirModalCrear}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0AA896] hover:bg-[#136A7B] text-white text-xs font-bold transition-all shadow-sm cursor-pointer mt-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Registrar Primer Juguete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    juguetesFiltrados.map((j) => {
                      const estaAgotado = j.stockDisponible === 0;
                      const stockBajo = j.stockDisponible <= j.stockMinimoAlerta && !estaAgotado;

                      return (
                        <tr key={j.id} className="hover:bg-teal-50/40 transition-colors">
                          {/* Código SKU */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="font-mono text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-semibold border border-gray-200">
                              {j.codigoSku}
                            </span>
                          </td>

                          {/* Producto */}
                          <td className="py-3 px-3 font-bold text-gray-900 min-w-[170px]">
                            <div className="font-extrabold text-gray-900 leading-tight">{j.nombre}</div>
                            {!j.publicadoCatalogo && (
                              <span className="mt-1 inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                                Oculto en portal
                              </span>
                            )}
                          </td>

                          {/* Imagen */}
                          <td className="py-3 px-3">
                            <JugueteThumbnail url={j.imagenUrl} nombre={j.nombre} />
                          </td>

                          {/* Área */}
                          <td className="py-3.5 px-3 text-gray-800 font-semibold min-w-[130px]">
                            {j.areaEstimulacion}
                          </td>

                          {/* Edad */}
                          <td className="py-3.5 px-3 text-gray-500 font-medium whitespace-nowrap">
                            {j.edadSugerida}
                          </td>

                          {/* Stock Disponible con Alertas (HU-002) */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {estaAgotado ? (
                              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[10px] uppercase tracking-wide border border-rose-300 flex items-center gap-1 w-max gi-pulso-rojo">
                                <span>⛔ Agotado (0 un.)</span>
                              </span>
                            ) : stockBajo ? (
                              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px] uppercase tracking-wide border border-amber-300 flex items-center gap-1 w-max gi-pulso-ambar">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>⚠️ Stock Bajo ({j.stockDisponible} un.)</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase tracking-wide border border-emerald-200 flex items-center gap-1 w-max">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>{j.stockDisponible} en stock</span>
                              </span>
                            )}
                          </td>

                          {/* Costo de Compra (Solo Fonoaudióloga) */}
                          {esFonoaudiologa && (
                            <td className="py-3.5 px-4 font-mono font-bold text-gray-600 whitespace-nowrap">
                              ${(j.costoUnitario || 0).toLocaleString('es-CO')}
                            </td>
                          )}

                          {/* Precio de Venta (Ambos Roles) */}
                          <td className="py-3.5 px-4 font-mono font-black text-[#094A57] whitespace-nowrap">
                            ${j.precioVenta.toLocaleString('es-CO')}
                          </td>

                          {/* Ganancia, Margen Comercial y Rentabilidad sobre el Costo (Solo Fonoaudióloga) */}
                          {esFonoaudiologa && (() => {
                            const costoItem = j.costoUnitario || 0;
                            const gananciaItem = j.gananciaNetaUnitaria || 0;
                            const rentabilidadCosto =
                              costoItem > 0
                                ? Number(((gananciaItem / costoItem) * 100).toFixed(1))
                                : 0;
                            return (
                              <>
                                <td className="py-3.5 px-3 whitespace-nowrap font-mono font-extrabold text-emerald-700 text-xs">
                                  +${gananciaItem.toLocaleString('es-CO')}
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <span
                                    title="Margen de ganancia sobre el precio de venta"
                                    className="px-2 py-0.5 rounded-md bg-teal-100 text-[#0E5666] font-mono font-black text-[10px] border border-teal-200 inline-flex items-center gap-1"
                                  >
                                    <TrendingUp className="w-2.5 h-2.5 text-[#0AA896]" />
                                    <span>{j.margenPorcentual}%</span>
                                  </span>
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <span
                                    title="Rentabilidad sobre el costo de compra (Markup)"
                                    className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono font-black text-[10px] border border-emerald-200"
                                  >
                                    {rentabilidadCosto}%
                                  </span>
                                </td>
                              </>
                            );
                          })()}

                          {/* Columna Editar (agrupa Mostrar/Ocultar, Editar y Eliminar en un solo cajón) */}
                          {esFonoaudiologa && (
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="relative inline-block text-left menu-editar-juguete">
                                <div className="inline-flex items-stretch rounded-xl border border-[#136A7B]/40 bg-white shadow-[0_4px_10px_-2px_rgba(9,74,87,0.16)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.24)] transition-all overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() => abrirModalEditar(j)}
                                    className="px-3 py-1.5 text-xs font-bold text-[#094A57] hover:bg-[#F2F9F8] transition-colors flex items-center cursor-pointer"
                                    title="Editar juguete"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (menuEditarId === j.id) {
                                        setMenuEditarId(null);
                                        setMenuEditarPos(null);
                                      } else {
                                        const splitButton = e.currentTarget.parentElement || e.currentTarget;
                                        const rect = splitButton.getBoundingClientRect();
                                        const abrirArriba = window.innerHeight - rect.bottom < 165;
                                        setMenuEditarId(j.id);
                                        setMenuEditarPos({
                                          top: abrirArriba ? rect.top - 6 : rect.bottom + 6,
                                          right: window.innerWidth - rect.right,
                                          abrirArriba,
                                        });
                                      }
                                    }}
                                    className="px-2 py-1.5 border-l border-[#136A7B]/25 text-[#094A57] hover:bg-[#F2F9F8] transition-colors flex items-center justify-center cursor-pointer"
                                    title="Ver más opciones"
                                  >
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 transition-transform duration-200 ${menuEditarId === j.id ? 'rotate-180' : ''
                                        }`}
                                    />
                                  </button>
                                </div>
                              </div>
                            </td>
                          )}

                          {/* Columna Vender al final */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <button
                              onClick={() => abrirModalVenta(j)}
                              disabled={estaAgotado}
                              className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition-all ${estaAgotado
                                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                : 'bg-[#00E676] hover:bg-[#00C853] text-[#05331C] shadow-[0_4px_14px_rgba(0,230,118,0.45)] hover:shadow-[0_6px_18px_rgba(0,200,83,0.55)] cursor-pointer'
                                }`}
                              title={estaAgotado ? 'Producto agotado' : 'Registrar venta directa'}
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>Vender</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VISTA: HISTORIAL Y GRÁFICAS DE VENTAS */}
      {vistaActiva === 'graficas' && (
        <GraficasVentasBento ventas={ventas} esFonoaudiologa={esFonoaudiologa} />
      )}

      {vistaActiva === 'historial' && (
        <div key="historial" className="space-y-6 gi-tab">
          {/* 3. Tabla Detallada del Historial de Ventas */}
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] border border-[#136A7B]/25 overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#0AA896]" />
                <h3 className="font-black text-xs sm:text-sm text-[#094A57]">
                  Historial Detallado de Transacciones ({ventasFiltradas.length})
                </h3>
              </div>

              {/* Búsqueda en historial + Exportar CSV */}
              <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                <div className="relative w-full sm:w-80 md:w-96">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filtroVenta}
                    onChange={(e) => setFiltroVenta(e.target.value)}
                    placeholder="Buscar por juguete, SKU o método de pago..."
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-100/90 rounded-xl text-xs border border-slate-300 text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportarVentasCsv}
                  disabled={ventasFiltradas.length === 0}
                  className="gi-accion inline-flex items-center gap-1.5 rounded-xl border border-[#136A7B]/25 bg-white hover:bg-teal-50 px-3 py-1.5 text-xs font-bold text-[#094A57] transition-all cursor-pointer disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#0AA896]" />
                  <span>Exportar CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    <th className="py-3.5 px-4 whitespace-nowrap">Código</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Juguete</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Imagen</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Fecha</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Hora</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Cantidad</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Método de Pago</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Precio Unitario</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Total Venta</span>
                      </div>
                    </th>
                    {esFonoaudiologa && (
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                          <span>Ganancia Neta</span>
                        </div>
                      </th>
                    )}
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Vendido Por</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Recibo</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ventasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={esFonoaudiologa ? 12 : 11} className="py-12 text-center text-gray-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <ShoppingCart className="w-8 h-8 text-gray-300 pop-in" />
                          <span className="font-semibold text-xs">No se encontraron ventas registradas.</span>
                          <button
                            onClick={() => setVistaActiva('catalogo')}
                            className="mt-1 text-xs text-[#0AA896] hover:underline font-bold cursor-pointer"
                          >
                            Ir al Catálogo para registrar una venta directa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    ventasFiltradas.map((v) => {
                      const fechaObj = new Date(v.fechaVenta);
                      const fechaSolo = fechaObj.toLocaleDateString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      });
                      const horaSolo = fechaObj.toLocaleTimeString('es-CO', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <tr key={v.id} className="hover:bg-teal-50/20 transition-colors">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-slate-600">
                              {v.juguete?.codigoSku || 'SKU'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-gray-900 min-w-[160px]">
                            {v.juguete?.nombre || 'Producto'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <JugueteThumbnail
                              url={v.juguete?.imagenUrl}
                              nombre={v.juguete?.nombre || 'Juguete'}
                            />
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-gray-700 font-mono text-[11px]">
                            {fechaSolo}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 font-mono text-[11px]">
                            {horaSolo}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 font-bold font-mono text-xs border border-teal-200">
                              {v.cantidad} un.
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${v.metodoPago === 'EFECTIVO'
                                ? 'gi-chip gi-chip-emerald'
                                : v.metodoPago === 'TRANSFERENCIA'
                                  ? 'gi-chip gi-chip-sky'
                                  : 'gi-chip gi-chip-purple'
                                }`}
                            >
                              {v.metodoPago}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-gray-600 whitespace-nowrap">
                            ${v.precioUnitarioVenta.toLocaleString('es-CO')}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-black text-[#094A57] whitespace-nowrap">
                            ${v.totalVenta.toLocaleString('es-CO')}
                          </td>
                          {esFonoaudiologa && (
                            <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 whitespace-nowrap">
                              +${(v.gananciaNeta || 0).toLocaleString('es-CO')}
                            </td>
                          )}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="text-gray-800 font-medium">
                              {v.vendidoPor?.nombreCompleto || 'Especialista'}
                            </div>
                            <div className="text-[10px] text-gray-400 capitalize">
                              {v.vendidoPor?.rol?.toLowerCase() || 'Equipo'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleImprimirComprobanteVenta(v)}
                              title="Imprimir o guardar comprobante PDF"
                              className="gi-accion inline-flex items-center gap-1 rounded-xl border border-[#136A7B]/25 bg-white hover:bg-teal-50 px-2.5 py-1.5 text-[11px] font-bold text-[#094A57] transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5 text-[#0AA896]" />
                              <span>PDF</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {vistaActiva === 'consultas' && (
        <div key="consultas" className="space-y-4 gi-tab">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#0AA896]" />
                <h3 className="font-black text-xs sm:text-sm text-[#094A57]">
                  Consultas Web y Lista de Espera ({consultasFiltradas.length})
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'TODAS', label: `Todas (${consultas.length})` },
                    { id: 'PENDIENTES', label: `Por atender (${consultasPendientesCount})` },
                    {
                      id: 'CONVERTIDAS',
                      label: `Cerradas (${consultas.length - consultasPendientesCount})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltroConsulta(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${filtroConsulta === f.id
                      ? 'bg-[#094A57] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    <th className="py-3.5 px-4 whitespace-nowrap">Código</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Juguete</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Imagen</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Fecha</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Hora</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Interesado</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Teléfono</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap text-center">
                      <div className="flex items-center justify-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Cantidad</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Estado</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Acciones</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {consultasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-gray-400">
                        <Package className="w-10 h-10 mx-auto mb-2 text-gray-300 pop-in" />
                        <span className="font-semibold text-xs">No hay consultas web registradas en esta vista.</span>
                      </td>
                    </tr>
                  ) : (
                    consultasFiltradas.map((c) => {
                      const fechaObj = new Date(c.createdAt);
                      const fechaTxt = fechaObj.toLocaleDateString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      });
                      const horaTxt = fechaObj.toLocaleTimeString('es-CO', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const esPendiente =
                        c.estado === 'PENDIENTE' || c.estado === 'LISTA_ESPERA';
                      const puedeConvertir =
                        c.estado !== 'CONVERTIDA_VENTA' &&
                        c.juguete.stockDisponible > 0;
                      const puedeAvisarEspera =
                        c.estado === 'LISTA_ESPERA' &&
                        c.juguete.stockDisponible > 0;

                      return (
                        <tr key={c.id} className="hover:bg-teal-50/20 transition-colors">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-slate-600">
                              {c.juguete.codigoSku}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 min-w-[160px]">
                            <div className="font-bold text-gray-900">
                              {c.juguete.nombre}
                            </div>
                            <div className="text-[10px] text-gray-400">
                              Stock actual:{' '}
                              <span
                                className={
                                  c.juguete.stockDisponible > 0
                                    ? 'font-bold text-emerald-700'
                                    : 'font-bold text-rose-600'
                                }
                              >
                                {c.juguete.stockDisponible} un.
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <JugueteThumbnail
                              url={c.juguete.imagenUrl}
                              nombre={c.juguete.nombre}
                            />
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-gray-700 font-mono text-[11px]">
                            {fechaTxt}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 font-mono text-[11px]">
                            {horaTxt}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#094A57] whitespace-nowrap">
                              {c.nombreInteresado}
                            </div>
                            {c.nota && (
                              <div className="mt-0.5 text-[10.5px] text-slate-500 italic max-w-[180px] truncate">
                                &ldquo;{c.nota}&rdquo;
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-gray-700">
                            {c.telefono}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 font-bold font-mono text-xs border border-teal-200">
                              {c.cantidadSolicitada} un.
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {c.estado === 'PENDIENTE' && (
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-black pop-in gi-chip gi-chip-amber">
                                <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 gi-pulso-ambar" aria-hidden="true" />
                                Pendiente
                              </span>
                            )}
                            {c.estado === 'LISTA_ESPERA' && (
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-black pop-in gi-chip gi-chip-rose">
                                Lista de espera
                              </span>
                            )}
                            {c.estado === 'ATENDIDA' && (
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-black pop-in gi-chip gi-chip-slate">
                                Atendida
                              </span>
                            )}
                            {c.estado === 'CONVERTIDA_VENTA' && (
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-black pop-in gi-chip gi-chip-emerald">
                                Vendida
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {puedeAvisarEspera && (
                                <a
                                  href={generarLinkNotificarDisponibilidadJuguete(
                                    c.telefono,
                                    c.nombreInteresado,
                                    c.juguete.nombre,
                                    c.juguete.precioVenta,
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-xl bg-[#00E676] hover:bg-[#00d46a] px-2.5 py-1.5 text-[11px] font-black text-[#05331c] shadow-xs gi-accion"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Avisar stock
                                </a>
                              )}
                              {puedeConvertir && (
                                <button
                                  type="button"
                                  disabled={procesandoConsultaId === c.id}
                                  onClick={() => abrirModalConvertirVenta(c)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5563] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs cursor-pointer btn-sheen gi-accion disabled:opacity-50"
                                >
                                  <ShoppingCart className="w-3.5 h-3.5" />
                                  Convertir en Venta
                                </button>
                              )}
                              {esPendiente && (
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMenuPlantillaWaId(
                                        menuPlantillaWaId === c.id ? null : c.id,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 cursor-pointer"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    <span>Plantillas WA</span>
                                    <ChevronDown className="w-3 h-3" />
                                  </button>
                                  {menuPlantillaWaId === c.id && (
                                    <div className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl z-30 text-left">
                                      {(
                                        [
                                          {
                                            tipo: 'CONFIRMAR_DISPONIBILIDAD',
                                            label: 'Confirmar disponibilidad',
                                          },
                                          {
                                            tipo: 'RECORDATORIO_RECOGIDA',
                                            label: 'Recordatorio de recogida',
                                          },
                                          {
                                            tipo: 'ALTERNATIVA_TERAPEUTICA',
                                            label: 'Sugerir alternativa',
                                          },
                                        ] as {
                                          tipo: TipoPlantillaSeguimientoJuguete;
                                          label: string;
                                        }[]
                                      ).map((tpl) => (
                                        <a
                                          key={tpl.tipo}
                                          href={generarLinkSeguimientoConsultaJuguete(
                                            tpl.tipo,
                                            {
                                              telefono: c.telefono,
                                              nombreInteresado: c.nombreInteresado,
                                              nombreJuguete: c.juguete.nombre,
                                              cantidad: c.cantidadSolicitada,
                                              precioVenta: c.juguete.precioVenta,
                                              areaEstimulacion:
                                                c.juguete.areaEstimulacion,
                                            },
                                          )}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          onClick={() => setMenuPlantillaWaId(null)}
                                          className="block rounded-xl px-3 py-2 text-[11px] font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                                        >
                                          {tpl.label}
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                              {esPendiente && (
                                <button
                                  type="button"
                                  disabled={procesandoConsultaId === c.id}
                                  onClick={() => handleMarcarConsultaAtendida(c)}
                                  title="Marcar consulta como atendida"
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Atendida
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Conversión a Venta en 1 Clic desde Consulta Web */}
      {consultaAConvertir && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-100 overflow-hidden">
            <div className="bg-gradient-to-r from-[#0AA896] to-[#136A7B] p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5" />
                <div>
                  <h3 className="font-bold text-sm">Convertir Consulta en Venta</h3>
                  <p className="text-[11px] text-white/80">
                    Descuenta stock y registra el ingreso automáticamente
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConsultaAConvertir(null)}
                className="p-1.5 rounded-full hover:bg-white/20 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmarConvertirVenta} className="p-5 space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 text-xs space-y-1">
                <div className="font-bold text-[#094A57]">
                  {consultaAConvertir.juguete.nombre}
                </div>
                <div className="text-slate-600">
                  Cliente: <span className="font-semibold">{consultaAConvertir.nombreInteresado}</span> ({consultaAConvertir.telefono})
                </div>
                <div className="text-slate-500">
                  Stock disponible: {consultaAConvertir.juguete.stockDisponible} un. · Valor unitario: $
                  {Number(consultaAConvertir.juguete.precioVenta).toLocaleString('es-CO')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cantidad a vender
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={consultaAConvertir.juguete.stockDisponible}
                    value={cantidadConversion}
                    onChange={(e) =>
                      setCantidadConversion(
                        Math.max(1, Number(e.target.value) || 1),
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Método de pago
                  </label>
                  <select
                    value={metodoPagoConversion}
                    onChange={(e) =>
                      setMetodoPagoConversion(
                        e.target.value as 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA',
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800"
                  >
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="TRANSFERENCIA">Transferencia</option>
                    <option value="TARJETA">Tarjeta</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3">
                <span className="text-xs font-bold text-emerald-900">Total a registrar</span>
                <span className="text-lg font-black text-emerald-700">
                  $
                  {(
                    Number(consultaAConvertir.juguete.precioVenta) * cantidadConversion
                  ).toLocaleString('es-CO')}{' '}
                  COP
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConsultaAConvertir(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={procesandoConsultaId === consultaAConvertir.id}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] text-white text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  Confirmar venta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL: Registrar Nuevo Juguete Didáctico (Solo Fonoaudióloga) */}
      {modalCrearAbierto && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-5 sm:p-7 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-slate-100 my-8 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] p-5 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5" />
                <h3 className="font-extrabold text-base text-white">
                  Registrar Juguete en Inventario
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalCrearAbierto(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCrearJuguete} className="p-6 overflow-y-auto space-y-3.5 text-xs">
              {/* Fotografía del Juguete (JPG/PNG max 10MB) */}
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Fotografía del Juguete (JPG o PNG, máx. 10 MB)
                </label>
                <input
                  type="file"
                  ref={fileInputRefCrear}
                  accept="image/png, image/jpeg, image/jpg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      procesarArchivoImagen(f, (dataUrl) => setImagenUrl(dataUrl), fileInputRefCrear);
                    }
                  }}
                  className="hidden"
                />

                {imagenUrl ? (
                  <div className="flex items-center gap-3 p-3 bg-teal-50/50 rounded-2xl border border-teal-200">
                    <img
                      src={imagenUrl}
                      alt="Vista previa juguete"
                      className="w-14 h-14 object-cover rounded-xl border border-teal-300 shadow-xs"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="font-bold text-gray-800 text-[11px] flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Foto adjuntada exitosamente</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRefCrear.current?.click()}
                          className="text-[10px] text-teal-700 hover:underline font-bold cursor-pointer"
                        >
                          Cambiar imagen
                        </button>
                        <span className="text-gray-300">•</span>
                        <button
                          type="button"
                          onClick={() => {
                            setImagenUrl('');
                            if (fileInputRefCrear.current) fileInputRefCrear.current.value = '';
                          }}
                          className="text-[10px] text-rose-600 hover:underline font-bold cursor-pointer flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Quitar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRefCrear.current?.click()}
                    className="border-2 border-dashed border-gray-300 hover:border-[#0AA896] hover:bg-teal-50/20 p-3.5 rounded-2xl text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1 bg-[#FAF6F0]/40"
                  >
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0AA896] flex items-center justify-center border border-teal-100">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="font-bold text-gray-700 text-xs">
                      Haz clic para subir fotografía del juguete
                    </div>
                    <p className="text-[10px] text-gray-400">
                      Formatos compatibles: JPG, JPEG o PNG (hasta 10 MB)
                    </p>
                  </div>
                )}
              </div>

              {/* SKU y Nombre */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Código SKU</label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold uppercase focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold text-gray-700 mb-1">Nombre del Juguete</label>
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Mordedor Sensorial de Silicona"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Descripción Terapéutica */}
              <div>
                <label className="block font-bold text-gray-700 mb-1">Finalidad y Descripción Terapéutica</label>
                <textarea
                  required
                  rows={2}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Estimulación propioceptiva orofacial para control de mordida y deglución atípica..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                />
              </div>

              {/* Área y Edad Sugerida */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Área Terapéutica</label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-white cursor-pointer"
                  >
                    <option value="Lenguaje y Habla">Lenguaje y Habla</option>
                    <option value="Motricidad Orofacial">Motricidad Orofacial</option>
                    <option value="Sensorial y Auditiva">Sensorial y Auditiva</option>
                    <option value="Cognitiva y Memoria">Cognitiva y Memoria</option>
                    <option value="Fluidez y Respiración">Fluidez y Respiración</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Edad Sugerida</label>
                  <input
                    type="text"
                    required
                    value={edad}
                    onChange={(e) => setEdad(e.target.value)}
                    placeholder="Ej. 2 a 5 años"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Stock Inicial y Stock Mínimo Alerta */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Stock Inicial</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => setStock(parsearInputNumero(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Umbral Stock Mínimo Alerta</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={stockMinimo}
                    onChange={(e) => setStockMinimo(parsearInputNumero(e.target.value))}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Precios Financieros: Costo de Compra y Precio de Venta */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Costo de Compra ($ COP)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={costo}
                    onChange={(e) => setCosto(parsearInputNumero(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Precio de Venta ($ COP)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={precio}
                    onChange={(e) => setPrecio(parsearInputNumero(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* CAJA DE CÁLCULO DE MARGEN EN TIEMPO REAL (DoD HU-001) */}
              <div
                className={`p-3.5 rounded-2xl border transition-all ${esRentable ? 'bg-teal-50/80 border-teal-200' : 'bg-rose-50 border-rose-300'
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-[11px] text-gray-800 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#0AA896]" />
                    <span>Rentabilidad Comercial Calculada en Vivo</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-[10px] ${esRentable ? 'bg-teal-100 text-[#0E5666]' : 'bg-rose-100 text-rose-800'
                        }`}
                    >
                      Margen: {margenCalculado}%
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-[10px] ${esRentable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                    >
                      Rent. s/costo: {rentabilidadCostoCalculada}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-500 text-[10px]">Ganancia Neta Unitaria:</span>
                    <div
                      className={`font-mono font-black text-sm ${esRentable ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                    >
                      ${gananciaCalculada.toLocaleString('es-CO')}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px]">Fórmula Aplicada:</span>
                    <div className="text-[10px] text-gray-600 font-mono">
                      (Precio - Costo) / Precio
                    </div>
                  </div>
                </div>

                {!esRentable && (
                  <p className="text-[11px] font-bold text-rose-700 mt-2 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>El precio de venta debe ser superior al costo de compra.</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalCrearAbierto(false)}
                  className="flex-1 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!esRentable || submitting}
                  className="flex-1 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-[#0F766E] to-[#14B8A6] shadow-md hover:shadow-lg transition-all text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Guardando...' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL: Editar Juguete Existente (Solo Fonoaudióloga) */}
      {modalEditarAbierto && jugueteAEditar && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-5 sm:p-7 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-slate-100 my-8 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] p-5 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Pencil className="w-5 h-5" />
                <h3 className="font-extrabold text-base text-white">
                  Editar Juguete Didáctico
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalEditarAbierto(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleActualizarJuguete} className="p-6 overflow-y-auto space-y-3.5 text-xs">
              {/* Fotografía del Juguete */}
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Fotografía del Juguete (JPG o PNG, máx. 10 MB)
                </label>
                <input
                  type="file"
                  ref={fileInputRefEditar}
                  accept="image/png, image/jpeg, image/jpg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      procesarArchivoImagen(f, (dataUrl) => setEditImagenUrl(dataUrl), fileInputRefEditar);
                    }
                  }}
                  className="hidden"
                />

                {editImagenUrl ? (
                  <div className="flex items-center gap-3 p-3 bg-teal-50/50 rounded-2xl border border-teal-200">
                    <img
                      src={editImagenUrl}
                      alt="Vista previa juguete"
                      className="w-14 h-14 object-cover rounded-xl border border-teal-300 shadow-xs"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="font-bold text-gray-800 text-[11px] flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Foto asignada al producto</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRefEditar.current?.click()}
                          className="text-[10px] text-teal-700 hover:underline font-bold cursor-pointer"
                        >
                          Cambiar imagen
                        </button>
                        <span className="text-gray-300">•</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditImagenUrl('');
                            if (fileInputRefEditar.current) fileInputRefEditar.current.value = '';
                          }}
                          className="text-[10px] text-rose-600 hover:underline font-bold cursor-pointer flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Quitar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRefEditar.current?.click()}
                    className="border-2 border-dashed border-gray-300 hover:border-[#0AA896] hover:bg-teal-50/20 p-3.5 rounded-2xl text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1 bg-[#FAF6F0]/40"
                  >
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0AA896] flex items-center justify-center border border-teal-100">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="font-bold text-gray-700 text-xs">
                      Haz clic para subir o actualizar fotografía
                    </div>
                    <p className="text-[10px] text-gray-400">
                      Formatos compatibles: JPG, JPEG o PNG (hasta 10 MB)
                    </p>
                  </div>
                )}
              </div>

              {/* SKU (Solo lectura) y Nombre */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Código SKU</label>
                  <input
                    type="text"
                    disabled
                    value={editSku}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold uppercase bg-gray-100 text-gray-500 cursor-not-allowed"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold text-gray-700 mb-1">Nombre del Juguete</label>
                  <input
                    type="text"
                    required
                    value={editNombre}
                    onChange={(e) => setEditNombre(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Descripción Terapéutica */}
              <div>
                <label className="block font-bold text-gray-700 mb-1">Finalidad y Descripción Terapéutica</label>
                <textarea
                  required
                  rows={2}
                  value={editDescripcion}
                  onChange={(e) => setEditDescripcion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                />
              </div>

              {/* Área y Edad Sugerida */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Área Terapéutica</label>
                  <select
                    value={editArea}
                    onChange={(e) => setEditArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-white cursor-pointer"
                  >
                    <option value="Lenguaje y Habla">Lenguaje y Habla</option>
                    <option value="Motricidad Orofacial">Motricidad Orofacial</option>
                    <option value="Sensorial y Auditiva">Sensorial y Auditiva</option>
                    <option value="Cognitiva y Memoria">Cognitiva y Memoria</option>
                    <option value="Fluidez y Respiración">Fluidez y Respiración</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Edad Sugerida</label>
                  <input
                    type="text"
                    required
                    value={editEdad}
                    onChange={(e) => setEditEdad(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Stock Disponible y Umbral Stock Mínimo */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Stock Disponible</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editStock}
                    onChange={(e) => setEditStock(parsearInputNumero(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Umbral Stock Mínimo Alerta</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editStockMinimo}
                    onChange={(e) => setEditStockMinimo(parsearInputNumero(e.target.value))}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Costo de Compra y Precio de Venta */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Costo de Compra ($ COP)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={editCosto}
                    onChange={(e) => setEditCosto(parsearInputNumero(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Precio de Venta ($ COP)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={editPrecio}
                    onChange={(e) => setEditPrecio(parsearInputNumero(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-none focus:border-[#0AA896] bg-[#FAF6F0]/40"
                  />
                </div>
              </div>

              {/* Caja de Rentabilidad Dinámica */}
              <div
                className={`p-3.5 rounded-2xl border transition-all ${editEsRentable ? 'bg-teal-50/80 border-teal-200' : 'bg-rose-50 border-rose-300'
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-[11px] text-gray-800 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#0AA896]" />
                    <span>Rentabilidad Actualizada</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-[10px] ${editEsRentable ? 'bg-teal-100 text-[#0E5666]' : 'bg-rose-100 text-rose-800'
                        }`}
                    >
                      Margen: {editMargenCalculado}%
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-[10px] ${editEsRentable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                    >
                      Rent. s/costo: {editRentabilidadCostoCalculada}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-500 text-[10px]">Ganancia Neta Unitaria:</span>
                    <div
                      className={`font-mono font-black text-sm ${editEsRentable ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                    >
                      ${editGananciaCalculada.toLocaleString('es-CO')}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px]">Fórmula:</span>
                    <div className="text-[10px] text-gray-600 font-mono">
                      (Precio - Costo) / Precio
                    </div>
                  </div>
                </div>

                {!editEsRentable && (
                  <p className="text-[11px] font-bold text-rose-700 mt-2 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>El precio de venta debe ser superior al costo de compra.</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalEditarAbierto(false)}
                  className="flex-1 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!editEsRentable || submitting}
                  className="flex-1 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-[#0F766E] to-[#14B8A6] shadow-md hover:shadow-lg transition-all text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Guardando cambios...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. MODAL: Confirmar Eliminación (Soft Delete) */}
      {modalEliminarAbierto && jugueteAEliminar && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-5 sm:p-7 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-rose-100">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-extrabold text-base text-gray-900">
                ¿Eliminar Juguete del Inventario?
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Estás a punto de retirar este producto del inventario activo de FONELLA.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-rose-50/50 border border-rose-200 space-y-1 text-xs">
              <div className="font-bold text-gray-900">{jugueteAEliminar.nombre}</div>
              <div className="flex items-center justify-between text-gray-600">
                <span>SKU: <strong className="font-mono">{jugueteAEliminar.codigoSku}</strong></span>
                <span>Stock Actual: <strong>{jugueteAEliminar.stockDisponible} un.</strong></span>
              </div>
            </div>

            <p className="text-[11px] text-gray-500 text-center">
              El producto pasará a estado inactivo para preservar el historial de movimientos y ventas pasadas.
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalEliminarAbierto(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarEliminar}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                {submitting ? 'Eliminando...' : 'Sí, Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. MODAL: Registrar Venta Directa (Ambos Roles) */}
      {modalVentaAbierto && jugueteSeleccionado && (
        <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-5 sm:p-7 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-[#136A7B]/10">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#0AA896]" />
                <h3 className="font-extrabold text-base text-gray-900">
                  Registrar Venta Directa
                </h3>
              </div>
              <button
                onClick={() => setModalVentaAbierto(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Resumen del Producto */}
            <div className="p-3 rounded-2xl bg-[#FAF6F0] border border-[#136A7B]/10 space-y-1">
              <div className="font-black text-gray-900 text-sm">{jugueteSeleccionado.nombre}</div>
              <div className="flex items-center justify-between text-xs text-gray-600">
                <span>SKU: <strong className="font-mono">{jugueteSeleccionado.codigoSku}</strong></span>
                <span>Stock: <strong>{jugueteSeleccionado.stockDisponible} un.</strong></span>
              </div>
              <div className="text-xs font-bold text-[#094A57]">
                Precio Unitario: ${jugueteSeleccionado.precioVenta.toLocaleString('es-CO')}
              </div>
            </div>

            <form onSubmit={handleRegistrarVenta} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Cantidad a Vender</label>
                <input
                  type="number"
                  min="1"
                  max={jugueteSeleccionado.stockDisponible}
                  required
                  value={cantidadVenta}
                  onChange={(e) =>
                    setCantidadVenta(
                      Math.max(1, Math.min(jugueteSeleccionado.stockDisponible, parseInt(e.target.value) || 1))
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-none focus:border-[#0AA896]"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Método de Pago</label>
                <select
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:border-[#0AA896] bg-white cursor-pointer"
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA">Transferencia (Nequi / Bancolombia)</option>
                  <option value="TARJETA">Tarjeta Débito / Crédito</option>
                </select>
              </div>

              {/* Total a Cobrar */}
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between">
                <span className="font-bold text-gray-700">Total a Cobrar:</span>
                <span className="font-mono font-black text-base text-[#094A57]">
                  ${(jugueteSeleccionado.precioVenta * cantidadVenta).toLocaleString('es-CO')}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalVentaAbierto(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 font-bold text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-[#0AA896] hover:bg-[#136A7B] text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  {submitting ? 'Procesando...' : 'Confirmar Venta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Desglose de Capital en Stock */}
      {modalCapitalAbierto && (
        <div
          className="fixed inset-0 md:left-64 lg:left-72 !mt-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-5 sm:p-7"
          onClick={() => setModalCapitalAbierto(false)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] p-5 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <DollarSign className="w-5 h-5" />
                <div>
                  <h3 className="font-extrabold text-base text-white">
                    Desglose de Capital en Stock
                  </h3>
                  <p className="text-xs text-teal-100">
                    Cálculo detallado del valor invertido en las unidades disponibles
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalCapitalAbierto(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#DF9B78]/30 text-xs text-slate-700 flex items-center justify-between gap-3 flex-wrap">
                <span>
                  <strong className="text-[#094A57]">Fórmula:</strong> Suma de{' '}
                  <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px]">
                    Stock disponible × Costo de compra
                  </code>{' '}
                  de cada juguete.
                </span>
                <span className="font-black text-emerald-700 text-sm">
                  Total: ${valorTotalCosto.toLocaleString('es-CO')}
                </span>
              </div>

              <div className="overflow-x-auto border border-gray-100 rounded-3xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                      <th className="py-3.5 px-4 whitespace-nowrap">Producto</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                          <span>Stock</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                          <span>Costo Unit.</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                          <span>Subtotal</span>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {juguetes.map((item) => {
                      const costoItem = item.costoUnitario || 0;
                      const subtotal = costoItem * item.stockDisponible;
                      return (
                        <tr key={item.id} className="hover:bg-[#FAF6F0]/80 transition-colors">
                          <td className="py-3 px-4 font-bold text-[#094A57]">
                            <div>{item.nombre}</div>
                            <div className="text-[10px] font-mono text-gray-400">{item.codigoSku}</div>
                          </td>
                          <td className="py-3 px-4 text-gray-700 font-semibold whitespace-nowrap">
                            {item.stockDisponible} un.
                          </td>
                          <td className="py-3 px-4 text-gray-700 font-mono whitespace-nowrap">
                            ${costoItem.toLocaleString('es-CO')}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                            ${subtotal.toLocaleString('es-CO')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalCapitalAbierto(false)}
                  className="px-5 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-xs cursor-pointer"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Menú flotante Editar (Ocultar/Publicar, Editar y Eliminar) */}
      {menuEditarId &&
        menuEditarPos &&
        (() => {
          const jSel = juguetes.find((item) => item.id === menuEditarId);
          if (!jSel) return null;
          return (
            <div
              className="menu-editar-juguete fixed z-[9999] w-48 bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 text-left divide-y divide-slate-100 animate-fade-in"
              style={{
                top: menuEditarPos.abrirArriba ? undefined : menuEditarPos.top,
                bottom: menuEditarPos.abrirArriba
                  ? window.innerHeight - menuEditarPos.top
                  : undefined,
                right: menuEditarPos.right,
              }}
            >
              <div className="py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuEditarId(null);
                    setMenuEditarPos(null);
                    abrirModalEliminar(jSel);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  <span>Eliminar juguete</span>
                </button>
              </div>

              <div className="py-0.5">
                <button
                  type="button"
                  disabled={cambiandoPortalId === jSel.id}
                  onClick={() => {
                    setMenuEditarId(null);
                    setMenuEditarPos(null);
                    handleTogglePortalJuguete(jSel);
                  }}
                  className={`w-full px-3.5 py-2 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 ${jSel.publicadoCatalogo
                    ? 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    : 'text-emerald-700 hover:bg-emerald-50'
                    }`}
                >
                  {jSel.publicadoCatalogo ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                      <span>Ocultar del portal</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Mostrar en portal</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
