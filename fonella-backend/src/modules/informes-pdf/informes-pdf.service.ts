import * as crypto from 'crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

const PDFDocument = require('pdfkit');

export type TipoInformeClinico =
  | 'VALORACION_INICIAL'
  | 'PROGRESO_TRIMESTRAL'
  | 'ALTA';

export type CanalEnvioInforme = 'WHATSAPP' | 'CORREO';

@Injectable()
export class InformesPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  private calcularEdadTexto(fechaNacimiento: Date): string {
    const hoy = new Date();
    let anios = hoy.getFullYear() - fechaNacimiento.getFullYear();
    let meses = hoy.getMonth() - fechaNacimiento.getMonth();
    if (hoy.getDate() < fechaNacimiento.getDate()) meses--;
    if (meses < 0) {
      anios--;
      meses += 12;
    }
    if (anios < 1) return `${Math.max(meses, 0)} meses`;
    return meses > 0 ? `${anios} años, ${meses} meses` : `${anios} años`;
  }

  private sanitizarNombreArchivo(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  }

  private normalizarTelefonoColombia(telefono?: string | null): string {
    if (!telefono) return '';
    const soloDigitos = telefono.replace(/\D/g, '');
    if (!soloDigitos) return '';
    if (soloDigitos.startsWith('57') && soloDigitos.length >= 12) {
      return soloDigitos;
    }
    return `57${soloDigitos}`;
  }

  private readonly enlacesTemporales = new Map<
    string,
    { historiaId: string; tipo: TipoInformeClinico; expiraEn: number }
  >();
  private readonly enlacesEnUso = new Set<string>();
  private readonly MAX_ENLACES_TEMPORALES = 500;

  generarCodigoTemporalDescarga(
    historiaId: string,
    tipo: TipoInformeClinico,
  ): string {
    const ahora = Date.now();
    for (const [key, val] of this.enlacesTemporales.entries()) {
      if (val.expiraEn < ahora) this.enlacesTemporales.delete(key);
    }

    if (this.enlacesTemporales.size >= this.MAX_ENLACES_TEMPORALES) {
      const claveMasAntigua = this.enlacesTemporales.keys().next().value;
      if (claveMasAntigua) {
        this.enlacesTemporales.delete(claveMasAntigua);
      }
    }

    const codigo = crypto.randomBytes(24).toString('base64url');
    this.enlacesTemporales.set(codigo, {
      historiaId,
      tipo,
      expiraEn: ahora + 15 * 60 * 1000,
    });
    return codigo;
  }

  validarCodigoTemporalDescarga(codigo: string): {
    historiaId: string;
    tipo: TipoInformeClinico;
  } {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(codigo)) {
      throw new UnauthorizedException(
        'El enlace temporal de descarga del informe no es válido.',
      );
    }

    if (this.enlacesEnUso.has(codigo)) {
      throw new UnauthorizedException(
        'El enlace temporal de descarga ya está siendo utilizado.',
      );
    }

    const registro = this.enlacesTemporales.get(codigo);
    if (!registro || registro.expiraEn < Date.now()) {
      this.enlacesTemporales.delete(codigo);
      throw new UnauthorizedException(
        'El enlace temporal de descarga del informe ha expirado o no es válido.',
      );
    }

    this.enlacesEnUso.add(codigo);

    return {
      historiaId: registro.historiaId,
      tipo: registro.tipo,
    };
  }

  consumirCodigoTemporalDescarga(codigo: string): void {
    this.enlacesEnUso.delete(codigo);
    this.enlacesTemporales.delete(codigo);
  }

  liberarCodigoTemporalDescarga(codigo: string): void {
    this.enlacesEnUso.delete(codigo);
  }

  /**
   * Marca de agua oficial Fonella (isotipo de ondas acústicas / oreja estilizada)
   * centrada en el fondo de cada página, igual al formato institucional.
   */
  private dibujarMarcaDeAguaFonella(doc: any): void {
    const savedY = doc.y;
    const prevBottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 10;

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const cx = pageWidth / 2;
    const cy = pageHeight / 2 + 15;

    doc.save();
    doc.opacity(0.11);

    // Cápsula crema redondeada grande centrada en la hoja
    const pillW = 390;
    const pillH = 126;
    const pillX = cx - pillW / 2;
    const pillY = cy - 75;

    doc.roundedRect(pillX, pillY, pillW, pillH, 46).fill('#F5E6D3');
    doc
      .roundedRect(pillX, pillY, pillW, pillH, 46)
      .lineWidth(2.5)
      .stroke('#DF9B78');

    // Letras FONELLA grandes en sus colores institucionales exactos
    const letrasWatermark = [
      { char: 'F', color: '#0AA896', x: pillX + 38 },
      { char: 'O', color: '#5B8FD1', x: pillX + 83 },
      { char: 'N', color: '#149E8C', x: pillX + 135 },
      { char: 'E', color: '#DF9B78', x: pillX + 186 },
      { char: 'L', color: '#149E8C', x: pillX + 232 },
      { char: 'L', color: '#5B8FD1', x: pillX + 274 },
      { char: 'A', color: '#0AA896', x: pillX + 315 },
    ];

    letrasWatermark.forEach((item) => {
      doc
        .fillColor(item.color)
        .font('Helvetica-Bold')
        .fontSize(52)
        .text(item.char, item.x, pillY + 37, { lineBreak: false });
    });

    // Subtítulo oficial debajo de la cápsula
    doc
      .fillColor('#136A7B')
      .font('Helvetica-Bold')
      .fontSize(21)
      .text('Centro Integral de Fonoaudiología', 50, pillY + pillH + 18, {
        width: pageWidth - 100,
        align: 'center',
        lineBreak: false,
      });

    doc.restore();
    doc.page.margins.bottom = prevBottomMargin;
    doc.y = savedY;
  }

  /**
   * Pie de página institucional centrado (igual al formato oficial de Fonella)
   */
  private dibujarPiePaginaInstitucional(doc: any): void {
    const pageWidth = doc.page.width;
    const prevY = doc.y;
    const prevBottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 10;

    doc
      .save()
      .fillColor('#374151')
      .font('Helvetica')
      .fontSize(8)
      .text('Fonoaudióloga. Bárbara Ccucho Delgado', 50, 740, {
        width: pageWidth - 100,
        align: 'center',
        lineBreak: false,
      })
      .text(
        'Universidad Santiago de Cali • T.P. 1113688962 • TEL. 3104686733',
        50,
        750,
        {
          width: pageWidth - 100,
          align: 'center',
          lineBreak: false,
        },
      )
      .text(
        'E-mail: barbarafono20@gmail.com • Palmira - Valle del Cauca - Colombia',
        50,
        760,
        {
          width: pageWidth - 100,
          align: 'center',
          lineBreak: false,
        },
      )
      .restore();

    doc.page.margins.bottom = prevBottomMargin;
    doc.y = prevY;
  }

  /**
   * Firma manuscrita vectorial fiel a la firma real de la Fonoaudióloga Bárbara Ccucho Delgado
   */
  private dibujarFirmaRealBarbara(doc: any, x: number, y: number): void {
    doc.save();
    doc.strokeColor('#111827');
    doc.lineCap('round');
    doc.lineJoin('round');

    // 1. Asta vertical alta izquierda + lazo inferior en U + bucle horizontal largo que cruza hacia la derecha
    doc
      .lineWidth(0.95)
      .moveTo(x + 31, y + 2)
      .lineTo(x + 36, y + 36)
      .bezierCurveTo(x + 37, y + 43, x + 44, y + 43, x + 45, y + 35)
      .bezierCurveTo(x + 46, y + 26, x + 2, y + 26, x + 2, y + 31)
      .bezierCurveTo(x + 2, y + 35, x + 45, y + 34, x + 106, y + 32)
      .stroke();

    // 2. Tres ondas minúsculas ("u / m") pegadas al asta + subida al primer óvalo alto
    doc
      .lineWidth(0.88)
      .moveTo(x + 36, y + 22)
      .bezierCurveTo(x + 38, y + 31, x + 44, y + 31, x + 46, y + 21)
      .bezierCurveTo(x + 48, y + 30, x + 53, y + 30, x + 55, y + 21)
      .bezierCurveTo(x + 57, y + 31, x + 69, y + 31, x + 72, y + 17)
      .bezierCurveTo(x + 74, y + 5, x + 60, y + 5, x + 60, y + 21)
      .bezierCurveTo(x + 60, y + 38, x + 68, y + 45, x + 78, y + 43)
      .stroke();

    // 3. Segundo óvalo alto + trazo interno en pico ("A") que baja hacia el tercer óvalo
    doc
      .lineWidth(0.88)
      .moveTo(x + 78, y + 43)
      .bezierCurveTo(x + 90, y + 41, x + 94, y + 10, x + 84, y + 9)
      .bezierCurveTo(x + 74, y + 8, x + 74, y + 36, x + 82, y + 43)
      .bezierCurveTo(x + 86, y + 36, x + 85, y + 21, x + 86, y + 18)
      .bezierCurveTo(x + 87, y + 29, x + 93, y + 34, x + 97, y + 31)
      .stroke();

    // 4. Tercer óvalo alto con lazo interno + caída diagonal hacia la punta derecha y retorno inferior
    doc
      .lineWidth(0.88)
      .moveTo(x + 97, y + 31)
      .bezierCurveTo(x + 106, y + 25, x + 107, y + 9, x + 99, y + 9)
      .bezierCurveTo(x + 92, y + 9, x + 94, y + 34, x + 104, y + 36)
      .bezierCurveTo(x + 108, y + 36, x + 106, y + 14, x + 102, y + 14)
      .bezierCurveTo(x + 99, y + 14, x + 106, y + 26, x + 138, y + 41)
      .bezierCurveTo(x + 144, y + 44, x + 139, y + 45, x + 128, y + 45)
      .lineTo(x + 9, y + 45)
      .stroke();

    // 5. Línea recta final de rúbrica que cruza toda la base de izquierda a derecha
    doc
      .lineWidth(0.82)
      .moveTo(x + 16, y + 44)
      .lineTo(x + 146, y + 39)
      .stroke();

    doc.restore();
  }

  async generarInformePdf(
    historiaId: string,
    tipo: TipoInformeClinico = 'VALORACION_INICIAL',
  ): Promise<{ buffer: Buffer; filename: string }> {
    const historia = await this.prisma.historiaClinica.findUnique({
      where: { id: historiaId },
      include: {
        paciente: {
          include: {
            acudientes: {
              include: { acudiente: true },
              orderBy: { esPrincipal: 'desc' },
            },
          },
        },
        creadoPor: {
          select: {
            nombreCompleto: true,
            registroRethus: true,
          },
        },
        notasEvolucion: {
          where: { numeroSesion: { gt: 0 } },
          orderBy: { numeroSesion: 'asc' },
        },
      },
    });

    if (!historia) {
      throw new NotFoundException('Historia clínica no encontrada.');
    }

    if (
      !historia.diagnosticoCie10Codigo?.trim() ||
      !historia.diagnosticoCie10Desc?.trim()
    ) {
      throw new BadRequestException(
        'No es posible generar el informe: El paciente no cuenta con diagnóstico clínico registrado',
      );
    }

    const tituloTipoMap: Record<TipoInformeClinico, string> = {
      VALORACION_INICIAL:
        'INFORME DE VALORACIÓN FONOAUDIOLÓGICA CON ENFOQUE EN NEURODESARROLLO',
      PROGRESO_TRIMESTRAL:
        'INFORME DE TERAPIA DE FONOAUDIOLOGÍA CON ENFOQUE EN NEURODESARROLLO',
      ALTA: 'INFORME CLÍNICO DE ALTA TERAPÉUTICA EN FONOAUDIOLOGÍA',
    };
    const tituloInforme =
      tituloTipoMap[tipo] || tituloTipoMap.VALORACION_INICIAL;

    const fechaHoy = new Date();
    const fechaIso = fechaHoy.toISOString().split('T')[0];
    const apellidoLimpio = this.sanitizarNombreArchivo(
      historia.paciente.apellidos,
    );
    const nombreLimpio = this.sanitizarNombreArchivo(historia.paciente.nombres);
    const prefijoArchivoMap: Record<TipoInformeClinico, string> = {
      VALORACION_INICIAL: 'Informe_Valoracion_Inicial',
      PROGRESO_TRIMESTRAL: 'Informe_Progreso_Terapeutico',
      ALTA: 'Informe_Alta_Fonoaudiologica',
    };
    const prefijoArchivo = prefijoArchivoMap[tipo] || 'Informe_Fonoaudiologico';
    const filename = `${prefijoArchivo}_${nombreLimpio}_${apellidoLimpio}_${fechaIso}.pdf`;

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'LETTER',
        margins: { top: 45, bottom: 74, left: 50, right: 50 },
        info: {
          Title: `${tituloInforme} - ${historia.paciente.nombres} ${historia.paciente.apellidos}`,
          Author: 'Fonoaudióloga Bárbara Ccucho Delgado - Fonella',
          Subject: 'Informe Clínico Fonoaudiológico Oficial',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Dibujar marca de agua y pie institucional en la primera página y en cada nueva página
      this.dibujarMarcaDeAguaFonella(doc);
      this.dibujarPiePaginaInstitucional(doc);
      doc.on('pageAdded', () => {
        this.dibujarMarcaDeAguaFonella(doc);
        this.dibujarPiePaginaInstitucional(doc);
      });

      const PETROLEO = '#136A7B';
      const TURQUESA = '#19AF9C';
      const TERRACOTA = '#DF9B78';
      const CREMA = '#FBF5EC';
      const TEXTO = '#1F2937';
      const GRIS = '#4B5563';

      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - 100;

      // 1. MEMBRETE OFICIAL FONELLA (CON LOGO CAPSULA MULTICOLOR OFICIAL)
      doc.rect(0, 0, pageWidth, 94).fill(PETROLEO);
      doc.rect(0, 94, pageWidth, 5).fill(TERRACOTA);

      // Cápsula crema oficial del logo FONELLA
      doc.roundedRect(50, 20, 134, 42, 16).fill(CREMA);
      const letrasLogo = [
        { char: 'F', color: '#0AA896', x: 64 },
        { char: 'O', color: '#5B8FD1', x: 79 },
        { char: 'N', color: '#149E8C', x: 96 },
        { char: 'E', color: '#DF9B78', x: 113 },
        { char: 'L', color: '#149E8C', x: 128 },
        { char: 'L', color: '#5B8FD1', x: 141 },
        { char: 'A', color: '#0AA896', x: 154 },
      ];
      letrasLogo.forEach((item) => {
        doc
          .fillColor(item.color)
          .font('Helvetica-Bold')
          .fontSize(17)
          .text(item.char, item.x, 33, { lineBreak: false });
      });

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(9.2)
        .text('Centro Integral de Fonoaudiología', 50, 68, {
          width: 165,
          lineBreak: false,
        });

      // Metadatos del expediente alineados simétricamente a la derecha en el membrete
      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`Expediente: ${historia.numeroExpediente}`, 320, 28, {
          width: pageWidth - 370,
          align: 'right',
        });

      doc
        .fillColor('#D1FAE5')
        .font('Helvetica')
        .fontSize(8.8)
        .text(
          `Fecha de informe: ${fechaHoy.toLocaleDateString('es-CO', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}`,
          300,
          44,
          {
            width: pageWidth - 350,
            align: 'right',
          },
        );

      doc
        .fillColor('#E5E7EB')
        .font('Helvetica')
        .fontSize(8.2)
        .text('Palmira - Valle del Cauca - Colombia', 320, 60, {
          width: pageWidth - 370,
          align: 'right',
        });

      doc.y = 112;

      doc.roundedRect(50, doc.y, contentWidth, 32, 5).fill(CREMA);
      doc
        .roundedRect(50, doc.y, contentWidth, 32, 5)
        .lineWidth(1)
        .stroke(TERRACOTA);

      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(10.2)
        .text(tituloInforme, 58, doc.y + 10, {
          width: contentWidth - 16,
          align: 'center',
        });

      doc.y += 42;

      const dibujarEncabezadoSeccion = (titulo: string) => {
        if (doc.y > 650) doc.addPage();
        doc.moveDown(0.35);
        const yActual = doc.y;
        doc.rect(50, yActual, 4, 15).fill(TURQUESA);
        doc
          .fillColor(PETROLEO)
          .font('Helvetica-Bold')
          .fontSize(10.3)
          .text(titulo, 60, yActual + 1);
        doc
          .moveTo(50, yActual + 18)
          .lineTo(50 + contentWidth, yActual + 18)
          .lineWidth(0.6)
          .stroke('#D1D5DB');
        doc.y = yActual + 24;
      };

      // 2. DATOS PERSONALES COMPLETOS DEL USUARIO(A) Y ACUDIENTE
      dibujarEncabezadoSeccion('1. DATOS PERSONALES DEL USUARIO(A) Y CONTEXTO CLÍNICO');

      const edadTexto = this.calcularEdadTexto(
        new Date(historia.paciente.fechaNacimiento),
      );
      const fechaNacStr = new Date(
        historia.paciente.fechaNacimiento,
      ).toLocaleDateString('es-CO');

      const vinculoPrincipal =
        historia.paciente.acudientes?.find((a) => a.esPrincipal) ??
        historia.paciente.acudientes?.[0];
      const acudiente = vinculoPrincipal?.acudiente;
      const esMenorEdad =
        (Date.now() - new Date(historia.paciente.fechaNacimiento).getTime()) /
          (1000 * 60 * 60 * 24 * 365.25) <
        18;
      const mostrarBloqueAcudiente = Boolean(acudiente || esMenorEdad);
      const altoCajaDatos = mostrarBloqueAcudiente ? 148 : 112;

      const yDatos = doc.y;
      doc.save();
      doc.opacity(0.92);
      doc.roundedRect(50, yDatos, contentWidth, altoCajaDatos, 4).fill(CREMA);
      doc.restore();

      doc.fillColor(TEXTO).fontSize(9.2);
      doc
        .font('Helvetica-Bold')
        .text('Nombre del usuario(a): ', 62, yDatos + 10, { continued: true })
        .font('Helvetica')
        .text(`${historia.paciente.nombres} ${historia.paciente.apellidos}`);

      doc
        .font('Helvetica-Bold')
        .text('Documento de identidad: ', 62, yDatos + 25, { continued: true })
        .font('Helvetica')
        .text(
          `${historia.paciente.tipoDocumento} ${historia.paciente.numeroDocumento}`,
        );

      doc
        .font('Helvetica-Bold')
        .text('Fecha de nacimiento / Edad: ', 62, yDatos + 40, { continued: true })
        .font('Helvetica')
        .text(`${fechaNacStr} (${edadTexto})`);

      doc
        .font('Helvetica-Bold')
        .text('Género / Ciudad: ', 62, yDatos + 55, { continued: true })
        .font('Helvetica')
        .text(
          `${historia.paciente.genero || 'No especificado'}${historia.paciente.ciudad ? ' • ' + historia.paciente.ciudad : ''}`,
        );

      doc
        .font('Helvetica-Bold')
        .text('Teléfono de contacto: ', 62, yDatos + 70, { continued: true })
        .font('Helvetica')
        .text(historia.paciente.telefonoContacto || 'No registrado');

      doc
        .font('Helvetica-Bold')
        .text('Correo / Dirección: ', 62, yDatos + 85, { continued: true })
        .font('Helvetica')
        .text(
          `${historia.paciente.email || 'Sin correo'}${historia.paciente.direccion ? ' • ' + historia.paciente.direccion : ''}`,
        );

      // Columna derecha
      doc
        .font('Helvetica-Bold')
        .text('Diagnóstico CIE-10: ', 330, yDatos + 10, { continued: true })
        .font('Helvetica')
        .text(historia.diagnosticoCie10Codigo);

      doc
        .font('Helvetica-Bold')
        .text('Remisión: ', 330, yDatos + 25, { continued: true })
        .font('Helvetica')
        .text(historia.paciente.tipoRemision.replace('_', ' '));

      doc
        .font('Helvetica-Bold')
        .text('Entidad / Institución: ', 330, yDatos + 40, { continued: true })
        .font('Helvetica')
        .text(historia.paciente.institucionRemitente || 'Consulta directa');

      doc
        .font('Helvetica-Bold')
        .text('Inicio del proceso: ', 330, yDatos + 55, { continued: true })
        .font('Helvetica')
        .text(new Date(historia.fechaApertura).toLocaleDateString('es-CO'));

      doc
        .font('Helvetica-Bold')
        .text('Sesiones documentadas: ', 330, yDatos + 70, { continued: true })
        .font('Helvetica')
        .text(
          `${historia.notasEvolucion.length} ${historia.notasEvolucion.length === 1 ? 'sesión' : 'sesiones'}`,
        );

      doc
        .font('Helvetica-Bold')
        .text('Estado del expediente: ', 330, yDatos + 85, { continued: true })
        .font('Helvetica')
        .text(
          historia.notasEvolucion.some((n) =>
            n.objetivoSesion.startsWith('[ALTA_TERAPEUTICA]'),
          )
            ? 'ALTA TERAPÉUTICA'
            : 'EN PROCESO',
        );

      if (mostrarBloqueAcudiente) {
        doc
          .moveTo(62, yDatos + 104)
          .lineTo(50 + contentWidth - 12, yDatos + 104)
          .strokeColor('#E2D9C8')
          .lineWidth(0.8)
          .stroke();

        if (acudiente) {
          doc
            .fillColor(TEXTO)
            .font('Helvetica-Bold')
            .text('Acudiente / Responsable: ', 62, yDatos + 111, {
              continued: true,
            })
            .font('Helvetica')
            .text(
              `${acudiente.nombres} ${acudiente.apellidos} (${vinculoPrincipal.parentesco}) • ${acudiente.tipoDocumento} ${acudiente.numeroDocumento}`,
            );

          doc
            .font('Helvetica-Bold')
            .text('Contacto Acudiente: ', 62, yDatos + 127, {
              continued: true,
            })
            .font('Helvetica')
            .text(
              `${acudiente.telefonoPrincipal}${acudiente.email ? ' • ' + acudiente.email : ''}`,
            );
        } else {
          doc
            .fillColor('#92400E')
            .font('Helvetica-Bold')
            .text('Acudiente / Responsable Legal: ', 62, yDatos + 116, {
              continued: true,
            })
            .font('Helvetica')
            .text(
              'Paciente menor de edad sin acudiente vinculado en directorio',
            );
        }
      }

      doc.y = yDatos + altoCajaDatos + 10;

      // 3. DIAGNÓSTICO Y CONTEXTO CLÍNICO INICIAL
      dibujarEncabezadoSeccion('2. DIAGNÓSTICO CLÍNICO Y ANTECEDENTES DEL PROCESO');

      const yDiag = doc.y;
      doc.save();
      doc.opacity(0.92);
      doc.roundedRect(50, yDiag, contentWidth, 32, 4).fill('#ECFDF5');
      doc.restore();

      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(9.8)
        .text(
          `Diagnóstico (CIE-10): ${historia.diagnosticoCie10Codigo} — ${historia.diagnosticoCie10Desc}`,
          62,
          yDiag + 10,
          { width: contentWidth - 24 },
        );
      doc.y = yDiag + 40;

      doc
        .fillColor(TEXTO)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('Motivo de consulta y remisión:');
      doc
        .font('Helvetica')
        .fillColor(GRIS)
        .text(historia.motivoConsulta, { align: 'justify' });
      doc.moveDown(0.45);

      if (historia.antecedentesPerinatales) {
        doc
          .fillColor(TEXTO)
          .font('Helvetica-Bold')
          .text('Antecedentes perinatales, auditivos y del desarrollo:');
        doc
          .font('Helvetica')
          .fillColor(GRIS)
          .text(historia.antecedentesPerinatales, { align: 'justify' });
        doc.moveDown(0.45);
      }

      // 4. OBJETIVOS ESPECÍFICOS DE INTERVENCIÓN
      dibujarEncabezadoSeccion('3. OBJETIVOS ESPECÍFICOS DE INTERVENCIÓN TERAPÉUTICA');

      doc
        .fillColor(GRIS)
        .font('Helvetica')
        .fontSize(9.2)
        .text(
          'A continuación se presentan los objetivos terapéuticos planteados con respecto a la valoración fonoaudiológica y las sesiones realizadas con el usuario(a):',
          { align: 'justify' },
        );
      doc.moveDown(0.35);

      const objetivosPlan = historia.planTratamiento
        .split(/\n|•|-\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2);

      if (objetivosPlan.length > 1) {
        objetivosPlan.forEach((obj) => {
          doc
            .fillColor(TEXTO)
            .font('Helvetica')
            .fontSize(9.2)
            .text(`• ${obj}`, { indent: 8, align: 'justify' });
        });
      } else {
        doc
          .fillColor(TEXTO)
          .font('Helvetica')
          .fontSize(9.2)
          .text(historia.planTratamiento, { align: 'justify' });
      }
      doc.moveDown(0.45);

      // 5. VALORACIÓN POR COMPONENTES FONOAUDIOLÓGICOS Y ÓRGANOS FONOARTICULATORIOS
      dibujarEncabezadoSeccion(
        '4. VALORACIÓN FONOAUDIOLÓGICA POR COMPONENTES Y ESTRUCTURAS OROFACIALES',
      );

      const ofa = (historia.evaluacionOfa as Record<string, string>) || {};
      const resumenOfa = [
        ofa.labios ? `Labios: ${ofa.labios}` : null,
        ofa.lengua ? `Lengua y frenillo: ${ofa.lengua}` : null,
        ofa.paladar ? `Paladar: ${ofa.paladar}` : null,
        ofa.dientesOclusion ? `Oclusión: ${ofa.dientesOclusion}` : null,
        ofa.respiracion ? `Respiración: ${ofa.respiracion}` : null,
        ofa.deglucion ? `Deglución: ${ofa.deglucion}` : null,
      ]
        .filter(Boolean)
        .join(' | ');

      if (resumenOfa) {
        doc
          .fillColor(TEXTO)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text('Estructuras Orofaciales y Órganos Fonoarticulatorios (OFA):');
        doc
          .font('Helvetica')
          .fillColor(GRIS)
          .fontSize(9.2)
          .text(resumenOfa, { align: 'justify' });
        doc.moveDown(0.4);
      }

      if (historia.evaluacionHabla) {
        doc
          .fillColor(TEXTO)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text('Componente Fonológico, Articulatorio y del Habla:');
        doc
          .font('Helvetica')
          .fillColor(GRIS)
          .fontSize(9.2)
          .text(historia.evaluacionHabla, { align: 'justify' });
        doc.moveDown(0.4);
      }

      if (historia.evaluacionLenguaje) {
        doc
          .fillColor(TEXTO)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text('Componentes Pragmático, Semántico y Morfosintáctico del Lenguaje:');
        doc
          .font('Helvetica')
          .fillColor(GRIS)
          .fontSize(9.2)
          .text(historia.evaluacionLenguaje, { align: 'justify' });
        doc.moveDown(0.4);
      }

      if (historia.evaluacionVoz) {
        doc
          .fillColor(TEXTO)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text('Función Vocal, Respiración y Prosodia:');
        doc
          .font('Helvetica')
          .fillColor(GRIS)
          .fontSize(9.2)
          .text(historia.evaluacionVoz, { align: 'justify' });
        doc.moveDown(0.4);
      }

      // 6. SÍNTESIS DE EVOLUCIÓN TERAPÉUTICA POR SESIONES
      const notaAlta = [...historia.notasEvolucion]
        .reverse()
        .find((n) => n.objetivoSesion.startsWith('[ALTA_TERAPEUTICA]'));
      const notasRegulares = historia.notasEvolucion.filter(
        (n) => !n.objetivoSesion.startsWith('[ALTA_TERAPEUTICA]'),
      );

      let numeroSeccionActual = 5;

      if (notasRegulares.length > 0) {
        dibujarEncabezadoSeccion(
          `${numeroSeccionActual}. EVOLUCIÓN Y AVANCES EN INTERVENCIÓN TERAPÉUTICA`,
        );
        numeroSeccionActual++;

        const notasMostrar = notasRegulares.slice(-6);
        notasMostrar.forEach((nota) => {
          if (doc.y > 640) doc.addPage();
          const fechaNota = new Date(nota.fechaHoraSesion).toLocaleDateString(
            'es-CO',
          );
          doc
            .fillColor(PETROLEO)
            .font('Helvetica-Bold')
            .fontSize(9.3)
            .text(`Sesión #${nota.numeroSesion} (${fechaNota}) — `, {
              continued: true,
            })
            .fillColor(TEXTO)
            .font('Helvetica-Bold')
            .text(nota.objetivoSesion);

          doc
            .fillColor(GRIS)
            .font('Helvetica')
            .fontSize(9)
            .text(`Desempeño y logros alcanzados: ${nota.desempenoObservado}`, {
              indent: 10,
              align: 'justify',
            });
          doc.moveDown(0.35);
        });
      }

      // 7. ACTA DE ALTA TERAPÉUTICA (SI APLICA)
      if (tipo === 'ALTA' || notaAlta) {
        if (doc.y > 605) doc.addPage();
        dibujarEncabezadoSeccion(
          `${numeroSeccionActual}. RESUMEN DE EGRESO Y ALTA TERAPÉUTICA`,
        );
        numeroSeccionActual++;

        const motivoAltaTexto = notaAlta
          ? notaAlta.objetivoSesion.replace('[ALTA_TERAPEUTICA]', '').trim()
          : 'Cumplimiento satisfactorio de los objetivos terapéuticos planteados para el proceso fonoaudiológico.';
        const logrosAltaTexto =
          notaAlta?.desempenoObservado ||
          'El usuario(a) consolida habilidades comunicativas, articulatorias y lingüísticas acordes a sus necesidades funcionales y etapa de desarrollo.';

        doc.font('Helvetica-Bold').fontSize(9.3);
        const hMotivo = doc.heightOfString(
          `Motivo de egreso clínico: ${motivoAltaTexto}`,
          { width: contentWidth - 24 },
        );
        doc.font('Helvetica').fontSize(9);
        const hLogros = doc.heightOfString(
          `Estado comunicativo al alta: ${logrosAltaTexto}`,
          { width: contentWidth - 24 },
        );
        const altoCajaAlta = Math.max(62, hMotivo + hLogros + 26);

        if (doc.y + altoCajaAlta > 712) {
          doc.addPage();
        }

        const yAlta = doc.y;
        doc.save();
        doc.opacity(0.92);
        doc.roundedRect(50, yAlta, contentWidth, altoCajaAlta, 4).fill('#ECFDF5');
        doc.restore();

        doc
          .fillColor(PETROLEO)
          .font('Helvetica-Bold')
          .fontSize(9.3)
          .text(`Motivo de egreso clínico: ${motivoAltaTexto}`, 62, yAlta + 8, {
            width: contentWidth - 24,
          });
        doc
          .fillColor(TEXTO)
          .font('Helvetica')
          .fontSize(9)
          .text(
            `Estado comunicativo al alta: ${logrosAltaTexto}`,
            62,
            yAlta + 14 + hMotivo,
            {
              width: contentWidth - 24,
            },
          );
        doc.y = yAlta + altoCajaAlta + 10;
      }

      // 8. RECOMENDACIONES PARA EL ACUDIENTE Y ENTORNO EDUCATIVO
      dibujarEncabezadoSeccion(
        `${numeroSeccionActual}. CONCLUSIONES Y RECOMENDACIONES PARA FAMILIA E INSTITUCIÓN EDUCATIVA`,
      );

      const ultimaNotaConPlan = [...historia.notasEvolucion]
        .reverse()
        .find((n) => n.planCaseroTareas?.trim());

      const textoRecomendaciones =
        notaAlta?.planCaseroTareas ||
        ultimaNotaConPlan?.planCaseroTareas ||
        (tipo === 'ALTA'
          ? 'Se otorga alta terapéutica por cumplimiento de objetivos. Se recomienda al acudiente e institución educativa mantener el modelamiento comunicativo positivo en casa y aula, fomentar la lectura compartida y realizar control fonoaudiológico preventivo ante cualquier cambio.'
          : 'Se recomienda al acudiente continuar de manera constante con el proceso de terapia de fonoaudiología con el fin de seguir favoreciendo su lenguaje expresivo y articulación, y a la institución educativa mantener el acompañamiento pedagógico articulado.');

      doc
        .font('Helvetica')
        .fillColor(GRIS)
        .fontSize(9.2)
        .text(textoRecomendaciones, { align: 'justify' });

      doc.moveDown(0.55);
      doc
        .fillColor(TEXTO)
        .font('Helvetica')
        .fontSize(9.2)
        .text(
          'Agradezco la atención prestada y quedo atenta a cualquier solicitud o inquietud.',
        );

      // 9. BLOQUE DE FIRMA REAL SIMÉTRICO Y PROFESIONAL (ESTILO OFICIAL FONELLA)
      if (doc.y > 575) doc.addPage();
      doc.moveDown(0.8);
      const yFirma = doc.y;

      doc
        .fillColor(TEXTO)
        .font('Helvetica')
        .fontSize(9.5)
        .text('Atentamente,', 50, yFirma);

      // Firma real trazada en vector
      this.dibujarFirmaRealBarbara(doc, 50, yFirma + 12);

      // Línea de firma limpia
      doc
        .moveTo(50, yFirma + 62)
        .lineTo(255, yFirma + 62)
        .lineWidth(0.9)
        .stroke('#374151');

      const tpNumero = '1113688962';

      doc
        .fillColor(TEXTO)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('Bárbara Ccucho Delgado', 50, yFirma + 68, { width: 265 });

      doc
        .fillColor(TEXTO)
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(`T.P. ${tpNumero}`, 50, yFirma + 81, { width: 265 });

      doc
        .fillColor(GRIS)
        .font('Helvetica')
        .fontSize(9)
        .text('Fonoaudióloga • Universidad Santiago de Cali', 50, yFirma + 93, {
          width: 265,
        });

      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('TEL. 3104686733 • barbarafono20@gmail.com', 50, yFirma + 105, {
          width: 265,
        });

      // Caja normativa alineada simétricamente a la derecha (sin tocar nunca la columna izquierda)
      const xCajaLegal = 335;
      const wCajaLegal = contentWidth - (xCajaLegal - 50); // 227pt exactos hasta margen derecho 562
      doc.save();
      doc.opacity(0.94);
      doc.roundedRect(xCajaLegal, yFirma + 44, wCajaLegal, 72, 6).fill(CREMA);
      doc.restore();
      doc
        .roundedRect(xCajaLegal, yFirma + 44, wCajaLegal, 72, 6)
        .lineWidth(0.9)
        .stroke(TERRACOTA);

      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('DOCUMENTO CLÍNICO OFICIAL', xCajaLegal + 12, yFirma + 53, {
          width: wCajaLegal - 24,
        });

      doc
        .fillColor(GRIS)
        .font('Helvetica')
        .fontSize(7.8)
        .text(
          'Emitido conforme a la Resolución 1995 de 1999 y Ley 1581 de 2012 de Protección de Datos Personales.',
          xCajaLegal + 12,
          yFirma + 66,
          {
            width: wCajaLegal - 24,
            align: 'left',
          },
        );

      doc.end();
    });

    return { buffer, filename };
  }

  async prepararYRegistrarEnvioInforme(
    historiaId: string,
    canal: CanalEnvioInforme,
    tipo: TipoInformeClinico,
    usuarioId: string,
    baseUrlBackend: string,
  ) {
    const historia = await this.prisma.historiaClinica.findUnique({
      where: { id: historiaId },
      include: {
        paciente: {
          include: {
            acudientes: {
              include: { acudiente: true },
              orderBy: { esPrincipal: 'desc' },
            },
          },
        },
        creadoPor: { select: { nombreCompleto: true } },
      },
    });

    if (!historia) {
      throw new NotFoundException('Historia clínica no encontrada.');
    }

    if (
      !historia.diagnosticoCie10Codigo?.trim() ||
      !historia.diagnosticoCie10Desc?.trim()
    ) {
      throw new BadRequestException(
        'No es posible compartir el informe: El paciente no cuenta con diagnóstico clínico registrado.',
      );
    }

    const nombreTipoMap: Record<TipoInformeClinico, string> = {
      VALORACION_INICIAL: 'Informe de Valoración Inicial',
      PROGRESO_TRIMESTRAL: 'Informe de Progreso Terapéutico',
      ALTA: 'Informe Clínico de Alta Fonoaudiológica',
    };
    const nombreTipo = nombreTipoMap[tipo] || 'Informe Fonoaudiológico';

    const nombrePaciente = `${historia.paciente.nombres} ${historia.paciente.apellidos}`;
    const codigoCorto = this.generarCodigoTemporalDescarga(historiaId, tipo);
    const urlDescargaTemporal = `${baseUrlBackend}/api/v1/historias/informes/pdf/${codigoCorto}`;

    const fechaHoraTexto = new Date().toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    if (canal === 'WHATSAPP') {
      const esMenorEdad =
        (Date.now() - new Date(historia.paciente.fechaNacimiento).getTime()) /
          (1000 * 60 * 60 * 24 * 365.25) <
        18;
      const acudienteWhatsapp =
        historia.paciente.acudientes?.find((a) => a.esPrincipal)?.acudiente ??
        historia.paciente.acudientes?.[0]?.acudiente;

      const telefonoObjetivo = esMenorEdad
        ? acudienteWhatsapp?.telefonoPrincipal || historia.paciente.telefonoContacto
        : historia.paciente.telefonoContacto || acudienteWhatsapp?.telefonoPrincipal;

      const telefonoNormalizado = this.normalizarTelefonoColombia(telefonoObjetivo);

      if (!telefonoNormalizado || telefonoNormalizado.length < 12) {
        throw new BadRequestException(
          esMenorEdad
            ? 'No es posible iniciar el chat: El acudiente ni el paciente cuentan con un número de teléfono móvil registrado'
            : 'No es posible iniciar el chat: El paciente no cuenta con un número de teléfono móvil registrado',
        );
      }

      const nombreLimpio = nombrePaciente.replace(/\s+/g, ' ').trim();
      const mensajeWhatsApp = [
        '*FONELLA* | Centro Integral de Fonoaudiología',
        '',
        'Cordial saludo, estimada familia de *' + nombreLimpio + '*.',
        '',
        'Desde *Fonella - Centro Integral de Fonoaudiología*, compartimos el *' + nombreTipo + '* emitido hoy:',
        '',
        '• *Expediente:* ' + historia.numeroExpediente,
        '• *Diagnóstico CIE-10:* ' + (historia.diagnosticoCie10Codigo || 'N/A'),
        '',
        '• *Descargar Informe PDF (válido por 15 min):*',
        urlDescargaTemporal,
        '',
        '_(También se adjunta el documento PDF en este chat para su archivo personal)._',
        '',
        'Quedo muy atenta a sus inquietudes.',
        'Cordialmente,',
        '*Fonoaudióloga Bárbara Ccucho Delgado*',
        'Universidad Santiago de Cali • T.P. 1113688962',
      ].join('\n');

      const whatsappUrl = `https://wa.me/${telefonoNormalizado}?text=${encodeURIComponent(mensajeWhatsApp)}`;
      const mensajeBitacora = `Informe PDF compartido vía WhatsApp el ${fechaHoraTexto} por Bárbara Ccucho`;

      await this.prisma.$transaction([
        this.prisma.notaEvolucion.create({
          data: {
            historiaClinicaId: historiaId,
            creadoPorId: usuarioId || historia.creadoPorId,
            numeroSesion: 0,
            fechaHoraSesion: new Date(),
            objetivoSesion: `[BITACORA_ENVIO_INFORME] ${mensajeBitacora}`,
            actividadesDesarrolladas: `Canal: WHATSAPP | Destinatario: +${telefonoNormalizado} | Tipo: ${tipo}`,
            desempenoObservado: mensajeBitacora,
            planCaseroTareas: 'Entrega documental registrada automáticamente por el sistema.',
            firmaProfesionalSnapshot: 'Fonoaudióloga Bárbara Ccucho Delgado - T.P. 1113688962',
          },
        }),
        this.prisma.paciente.update({
          where: { id: historia.pacienteId },
          data: { updatedAt: new Date() },
        }),
      ]);

      return {
        canal: 'WHATSAPP',
        destinatario: `+${telefonoNormalizado}`,
        whatsappUrl,
        urlDescargaTemporal,
        mensajeBitacora,
      };
    }

    const esMenorEdadCorreo =
      (Date.now() - new Date(historia.paciente.fechaNacimiento).getTime()) /
        (1000 * 60 * 60 * 24 * 365.25) <
      18;
    const acudienteCorreo =
      historia.paciente.acudientes?.find((a) => a.esPrincipal)?.acudiente ??
      historia.paciente.acudientes?.[0]?.acudiente;
    const correoDestino = esMenorEdadCorreo
      ? acudienteCorreo?.email?.trim() || historia.paciente.email?.trim()
      : historia.paciente.email?.trim() || acudienteCorreo?.email?.trim();
    if (!correoDestino) {
      throw new BadRequestException(
        esMenorEdadCorreo
          ? 'No es posible enviar el correo: El acudiente ni el paciente cuentan con un correo electrónico registrado.'
          : 'No es posible enviar el correo: El paciente no cuenta con un correo electrónico registrado.',
      );
    }

    const asunto = `Informe Fonoaudiológico - ${nombrePaciente} - Fonella`;
    const cuerpoCorreo = [
      `Estimada familia de ${nombrePaciente},`,
      ``,
      `Desde Fonella - Centro Integral de Fonoaudiología, compartimos el ${nombreTipo} correspondiente al expediente ${historia.numeroExpediente}.`,
      ``,
      `Puede descargar el documento oficial en formato PDF desde el siguiente enlace seguro (vigencia de 15 minutos):`,
      `${urlDescargaTemporal}`,
      ``,
      `Quedo muy atenta a cualquier inquietud.`,
      `Cordialmente,`,
      `Fonoaudióloga Bárbara Ccucho Delgado`,
      `Universidad Santiago de Cali • T.P. 1113688962 • Palmira - Valle del Cauca`,
    ].join('\n');

    const { buffer: pdfBuffer, filename: pdfFilename } =
      await this.generarInformePdf(historiaId, tipo);

    const resultadoSmtp = await this.mailService.enviarInformeClinicoPdf({
      destinatario: correoDestino,
      nombrePaciente,
      numeroExpediente: historia.numeroExpediente,
      nombreTipoInforme: nombreTipo,
      diagnosticoCie10: `${historia.diagnosticoCie10Codigo} - ${historia.diagnosticoCie10Desc}`,
      urlDescargaTemporal,
      pdfBuffer,
      pdfFilename,
    });

    const mailtoUrl = resultadoSmtp.enviadoPorSmtp
      ? null
      : `mailto:${encodeURIComponent(correoDestino)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpoCorreo)}`;

    const mensajeBitacora = resultadoSmtp.enviadoPorSmtp
      ? `Informe PDF (${pdfFilename}) enviado por Correo con adjunto el ${fechaHoraTexto} por Bárbara Ccucho`
      : `Informe PDF compartido vía Correo el ${fechaHoraTexto} por Bárbara Ccucho`;

    await this.prisma.$transaction([
      this.prisma.notaEvolucion.create({
        data: {
          historiaClinicaId: historiaId,
          creadoPorId: usuarioId || historia.creadoPorId,
          numeroSesion: 0,
          fechaHoraSesion: new Date(),
          objetivoSesion: `[BITACORA_ENVIO_INFORME] ${mensajeBitacora}`,
          actividadesDesarrolladas: `Canal: CORREO | Destinatario: ${correoDestino} | Tipo: ${tipo}`,
          desempenoObservado: mensajeBitacora,
          planCaseroTareas: 'Entrega documental registrada automáticamente por el sistema.',
          firmaProfesionalSnapshot: 'Fonoaudióloga Bárbara Ccucho Delgado - T.P. 1113688962',
        },
      }),
      this.prisma.paciente.update({
        where: { id: historia.pacienteId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return {
      canal: 'CORREO',
      enviadoPorSmtp: resultadoSmtp.enviadoPorSmtp,
      destinatario: correoDestino,
      asunto,
      mailtoUrl,
      urlDescargaTemporal,
      mensajeBitacora,
    };
  }

  async listarBitacoraEnvios(historiaId: string) {
    const registros = await this.prisma.notaEvolucion.findMany({
      where: {
        historiaClinicaId: historiaId,
        objetivoSesion: { startsWith: '[BITACORA_ENVIO_INFORME]' },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return registros.map((r) => ({
      id: r.id,
      detalle: `${r.desempenoObservado} (${r.actividadesDesarrolladas})`,
      createdAt: r.createdAt,
    }));
  }
}
