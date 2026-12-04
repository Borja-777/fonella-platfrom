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
        'INFORME DE PROGRESO TERAPÉUTICO DE FONOAUDIOLOGÍA (CORTE TRIMESTRAL)',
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
    const filename = `Informe_Fonella_${apellidoLimpio}_${nombreLimpio}_${fechaIso}.pdf`;

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'LETTER',
        margins: { top: 45, bottom: 55, left: 50, right: 50 },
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

      const PETROLEO = '#136A7B';
      const TURQUESA = '#19AF9C';
      const TERRACOTA = '#DF9B78';
      const CREMA = '#FBF8F2';
      const TEXTO = '#1F2937';
      const GRIS = '#4B5563';

      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - 100;

      // 1. MEMBRETE OFICIAL FONELLA
      doc.rect(0, 0, pageWidth, 92).fill(PETROLEO);
      doc.rect(0, 92, pageWidth, 5).fill(TERRACOTA);

      doc.circle(74, 46, 22).fill(TURQUESA);
      doc.circle(74, 46, 13).fill(CREMA);
      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(15)
        .text('F', 69, 39, { lineBreak: false });

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('FONELLA', 108, 24);

      doc
        .fillColor('#D1FAE5')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          'Consultorio Especializado en Fonoaudiología Integral • Palmira, Valle del Cauca',
          108,
          48,
        );

      doc
        .fillColor('#F3F4F6')
        .fontSize(8.5)
        .text(
          `Expediente: ${historia.numeroExpediente}  •  Fecha de informe: ${fechaHoy.toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' })}`,
          108,
          64,
        );

      doc.y = 112;

      doc.roundedRect(50, doc.y, contentWidth, 32, 5).fill(CREMA);
      doc
        .roundedRect(50, doc.y, contentWidth, 32, 5)
        .lineWidth(1)
        .stroke(TERRACOTA);

      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(tituloInforme, 58, doc.y + 10, {
          width: contentWidth - 16,
          align: 'center',
        });

      doc.y += 42;

      const dibujarEncabezadoSeccion = (titulo: string) => {
        if (doc.y > 665) doc.addPage();
        doc.moveDown(0.35);
        const yActual = doc.y;
        doc.rect(50, yActual, 4, 15).fill(TURQUESA);
        doc
          .fillColor(PETROLEO)
          .font('Helvetica-Bold')
          .fontSize(10.5)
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
      doc.roundedRect(50, yDatos, contentWidth, altoCajaDatos, 4).fill(CREMA);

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
        .text(historia.estado === 'CERRADA' ? 'FINALIZADO / ALTA' : 'EN PROCESO');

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
      doc.roundedRect(50, yDiag, contentWidth, 32, 4).fill('#ECFDF5');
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
          if (doc.y > 655) doc.addPage();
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

        const yAlta = doc.y;
        doc.roundedRect(50, yAlta, contentWidth, 62, 4).fill('#ECFDF5');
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
          .text(`Estado comunicativo al alta: ${logrosAltaTexto}`, 62, yAlta + 26, {
            width: contentWidth - 24,
          });
        doc.y = yAlta + 70;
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

      doc.moveDown(0.5);
      doc
        .fillColor(TEXTO)
        .font('Helvetica')
        .fontSize(9.2)
        .text(
          'Agradezco la atención prestada y quedo atenta a cualquier solicitud o inquietud.',
        );

      // 9. PIE DE FIRMA PROFESIONAL COMPLETO (ESTILO FONELLA)
      if (doc.y > 610) doc.addPage();
      doc.moveDown(1.4);
      const yFirma = doc.y;

      doc
        .save()
        .moveTo(68, yFirma + 18)
        .bezierCurveTo(88, yFirma - 4, 108, yFirma + 28, 132, yFirma + 6)
        .bezierCurveTo(148, yFirma - 6, 165, yFirma + 22, 198, yFirma + 10)
        .lineWidth(1.6)
        .stroke(PETROLEO)
        .restore();

      doc
        .moveTo(50, yFirma + 26)
        .lineTo(285, yFirma + 26)
        .lineWidth(1)
        .stroke(PETROLEO);

      const nombreProfesional =
        historia.creadoPor?.nombreCompleto || 'Fonoaudióloga Bárbara Ccucho Delgado';
      const tpNumero = historia.creadoPor?.registroRethus || '1113688962';

      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Atentamente, ${nombreProfesional}`, 50, yFirma + 32);

      doc
        .fillColor(TEXTO)
        .font('Helvetica')
        .fontSize(8.8)
        .text(
          'Fonoaudióloga • Universidad Santiago de Cali',
          50,
          yFirma + 45,
        );

      doc
        .fillColor(TURQUESA)
        .font('Helvetica-Bold')
        .fontSize(8.8)
        .text(
          `T.P. ${tpNumero} • TEL. 3104686733 • barbarafono20@gmail.com`,
          50,
          yFirma + 57,
        );

      doc
        .fillColor(GRIS)
        .font('Helvetica')
        .fontSize(8.5)
        .text('Palmira - Valle del Cauca - Colombia', 50, yFirma + 69);

      doc.roundedRect(335, yFirma + 12, 225, 64, 5).fill(CREMA);
      doc
        .roundedRect(335, yFirma + 12, 225, 64, 5)
        .lineWidth(0.8)
        .stroke(TERRACOTA);
      doc
        .fillColor(PETROLEO)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('DOCUMENTO CLÍNICO OFICIAL', 347, yFirma + 20);
      doc
        .fillColor(GRIS)
        .font('Helvetica')
        .fontSize(7.8)
        .text(
          'Emitido conforme a la Resolución 1995 de 1999 y Ley 1581 de 2012 de Protección de Datos Personales.',
          347,
          yFirma + 33,
          { width: 201 },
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
      const telefonoNormalizado = this.normalizarTelefonoColombia(
        historia.paciente.telefonoContacto,
      );

      if (!telefonoNormalizado || telefonoNormalizado.length < 12) {
        throw new BadRequestException(
          'No es posible iniciar el chat: El paciente no cuenta con un número de teléfono móvil registrado',
        );
      }

      const nombreLimpio = nombrePaciente.replace(/\s+/g, ' ').trim();
      const mensajeWhatsApp = [
        '*FONELLA* | Portal Clínico Fonoaudiológico',
        '',
        'Cordial saludo, estimada familia de *' + nombreLimpio + '*.',
        '',
        'Desde *Fonella - Consultorio de Fonoaudiología*, compartimos el *' + nombreTipo + '* emitido hoy:',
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

    const acudienteCorreo =
      historia.paciente.acudientes?.find((a) => a.esPrincipal)?.acudiente ??
      historia.paciente.acudientes?.[0]?.acudiente;
    const correoDestino =
      acudienteCorreo?.email?.trim() || historia.paciente.email?.trim();
    if (!correoDestino) {
      throw new BadRequestException(
        'No es posible enviar el correo: El paciente o acudiente no cuenta con un correo electrónico registrado.',
      );
    }

    const asunto = `Informe Fonoaudiológico - ${nombrePaciente} - Fonella`;
    const cuerpoCorreo = [
      `Estimada familia de ${nombrePaciente},`,
      ``,
      `Desde Fonella - Consultorio Especializado en Fonoaudiología, compartimos el ${nombreTipo} correspondiente al expediente ${historia.numeroExpediente}.`,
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
