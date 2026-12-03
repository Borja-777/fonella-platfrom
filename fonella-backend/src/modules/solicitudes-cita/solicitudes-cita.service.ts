import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EstadoCita,
  EstadoRegistro,
  EstadoSolicitudCita,
  TipoRemision,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CitasService } from '../citas/citas.service';
import {
  ActualizarSolicitudCitaDto,
  AprobarSolicitudCitaDto,
  CrearSolicitudCitaDto,
} from './dto/solicitudes-cita.dto';

@Injectable()
export class SolicitudesCitaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly citasService: CitasService,
  ) {}

  private calcularEdad(fechaNacimiento: Date): number {
    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getUTCFullYear();
    const diffMes = hoy.getMonth() - fechaNacimiento.getUTCMonth();
    if (
      diffMes < 0 ||
      (diffMes === 0 && hoy.getDate() < fechaNacimiento.getUTCDate())
    ) {
      edad--;
    }
    return edad;
  }

  private enriquecerSolicitud<T extends { fechaNacimiento: Date }>(item: T) {
    return {
      ...item,
      edad: this.calcularEdad(item.fechaNacimiento),
    };
  }

  async crearPublica(dto: CrearSolicitudCitaDto) {
    const fechaNac = new Date(`${dto.fechaNacimiento.slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(fechaNac.getTime())) {
      throw new BadRequestException('La fecha de nacimiento no es vÃ¡lida.');
    }

    const edad = this.calcularEdad(fechaNac);
    const esMenor = edad < 18 || dto.esMenorEdad;

    if (esMenor) {
      if (
        !dto.acudienteNumeroDocumento?.trim() ||
        !dto.acudienteNombres?.trim() ||
        !dto.acudienteApellidos?.trim() ||
        !dto.acudienteTelefono?.trim()
      ) {
        throw new BadRequestException(
          'Para pacientes menores de edad son obligatorios los datos completos del acudiente.',
        );
      }
    } else if (!dto.telefonoContacto?.trim()) {
      throw new BadRequestException(
        'El telÃ©fono de contacto es obligatorio para pacientes adultos.',
      );
    }

    const creada = await this.prisma.solicitudCita.create({
      data: {
        esMenorEdad: esMenor,
        tipoDocumento: dto.tipoDocumento,
        numeroDocumento: dto.numeroDocumento.trim(),
        nombres: dto.nombres.trim(),
        apellidos: dto.apellidos.trim(),
        fechaNacimiento: fechaNac,
        genero: dto.genero?.trim() || null,
        telefonoContacto:
          dto.telefonoContacto?.trim() || dto.acudienteTelefono?.trim() || null,
        email: dto.email?.trim() || null,
        ciudad: dto.ciudad?.trim() || 'Palmira',
        direccion: dto.direccion?.trim() || null,
        tipoRemision: dto.tipoRemision || TipoRemision.PARTICULAR,
        institucionRemitente: dto.institucionRemitente?.trim() || null,
        acudienteTipoDocumento: esMenor
          ? dto.acudienteTipoDocumento || 'CC'
          : null,
        acudienteNumeroDocumento: esMenor
          ? dto.acudienteNumeroDocumento?.trim() || null
          : null,
        acudienteNombres: esMenor ? dto.acudienteNombres?.trim() || null : null,
        acudienteApellidos: esMenor
          ? dto.acudienteApellidos?.trim() || null
          : null,
        acudienteParentesco: esMenor
          ? dto.acudienteParentesco?.trim() || 'Acudiente'
          : null,
        acudienteTelefono: esMenor
          ? dto.acudienteTelefono?.trim() || null
          : null,
        acudienteEmail: esMenor ? dto.acudienteEmail?.trim() || null : null,
        servicioInteres: dto.servicioInteres.trim(),
        jornadaPreferida: dto.jornadaPreferida.trim(),
        horaSugerida: dto.horaSugerida.trim(),
        fechaAcordada: dto.fechaAcordada
          ? new Date(`${dto.fechaAcordada.slice(0, 10)}T00:00:00.000Z`)
          : null,
        horaAcordada: dto.horaAcordada?.trim() || null,
        motivoConsulta: dto.motivoConsulta.trim(),
      },
    });

    return this.enriquecerSolicitud(creada);
  }

  async listar() {
    const lista = await this.prisma.solicitudCita.findMany({
      orderBy: [{ estado: 'asc' }, { createdAt: 'desc' }],
    });
    return lista.map((item) => this.enriquecerSolicitud(item));
  }

  async actualizar(id: string, dto: ActualizarSolicitudCitaDto) {
    const existente = await this.prisma.solicitudCita.findUnique({
      where: { id },
    });
    if (!existente) {
      throw new NotFoundException('La solicitud de cita no existe.');
    }

    const fechaNac = dto.fechaNacimiento
      ? new Date(`${dto.fechaNacimiento.slice(0, 10)}T00:00:00.000Z`)
      : undefined;

    const fechaAcordada =
      dto.fechaAcordada !== undefined
        ? dto.fechaAcordada
          ? new Date(`${dto.fechaAcordada.slice(0, 10)}T00:00:00.000Z`)
          : null
        : undefined;

    const actualizada = await this.prisma.solicitudCita.update({
      where: { id },
      data: {
        ...(dto.esMenorEdad !== undefined ? { esMenorEdad: dto.esMenorEdad } : {}),
        ...(dto.tipoDocumento ? { tipoDocumento: dto.tipoDocumento } : {}),
        ...(dto.numeroDocumento ? { numeroDocumento: dto.numeroDocumento.trim() } : {}),
        ...(dto.nombres ? { nombres: dto.nombres.trim() } : {}),
        ...(dto.apellidos ? { apellidos: dto.apellidos.trim() } : {}),
        ...(fechaNac ? { fechaNacimiento: fechaNac } : {}),
        ...(dto.genero !== undefined ? { genero: dto.genero?.trim() || null } : {}),
        ...(dto.telefonoContacto !== undefined
          ? { telefonoContacto: dto.telefonoContacto?.trim() || null }
          : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
        ...(dto.ciudad !== undefined ? { ciudad: dto.ciudad?.trim() || 'Palmira' } : {}),
        ...(dto.direccion !== undefined ? { direccion: dto.direccion?.trim() || null } : {}),
        ...(dto.tipoRemision ? { tipoRemision: dto.tipoRemision } : {}),
        ...(dto.institucionRemitente !== undefined
          ? { institucionRemitente: dto.institucionRemitente?.trim() || null }
          : {}),
        ...(dto.acudienteTipoDocumento !== undefined
          ? { acudienteTipoDocumento: dto.acudienteTipoDocumento }
          : {}),
        ...(dto.acudienteNumeroDocumento !== undefined
          ? { acudienteNumeroDocumento: dto.acudienteNumeroDocumento?.trim() || null }
          : {}),
        ...(dto.acudienteNombres !== undefined
          ? { acudienteNombres: dto.acudienteNombres?.trim() || null }
          : {}),
        ...(dto.acudienteApellidos !== undefined
          ? { acudienteApellidos: dto.acudienteApellidos?.trim() || null }
          : {}),
        ...(dto.acudienteParentesco !== undefined
          ? { acudienteParentesco: dto.acudienteParentesco?.trim() || null }
          : {}),
        ...(dto.acudienteTelefono !== undefined
          ? { acudienteTelefono: dto.acudienteTelefono?.trim() || null }
          : {}),
        ...(dto.acudienteEmail !== undefined
          ? { acudienteEmail: dto.acudienteEmail?.trim() || null }
          : {}),
        ...(dto.servicioInteres ? { servicioInteres: dto.servicioInteres.trim() } : {}),
        ...(dto.jornadaPreferida ? { jornadaPreferida: dto.jornadaPreferida.trim() } : {}),
        ...(dto.horaSugerida ? { horaSugerida: dto.horaSugerida.trim() } : {}),
        ...(fechaAcordada !== undefined ? { fechaAcordada } : {}),
        ...(dto.horaAcordada !== undefined
          ? { horaAcordada: dto.horaAcordada?.trim() || null }
          : {}),
        ...(dto.motivoConsulta ? { motivoConsulta: dto.motivoConsulta.trim() } : {}),
      },
    });

    return this.enriquecerSolicitud(actualizada);
  }

  async aprobar(id: string, dto: AprobarSolicitudCitaDto, usuarioId: string) {
    const solicitud = await this.prisma.solicitudCita.findUnique({
      where: { id },
    });
    if (!solicitud) {
      throw new NotFoundException('La solicitud de cita no existe.');
    }

    if (!dto.servicioId || !dto.fechaAcordada || !dto.horaAcordada) {
      throw new BadRequestException(
        'Debes seleccionar el servicio, la fecha y la franja horaria para confirmar la cita.',
      );
    }

    const edad = this.calcularEdad(solicitud.fechaNacimiento);
    const esMenor = edad < 18 || solicitud.esMenorEdad;

    if (
      esMenor &&
      (!solicitud.acudienteNumeroDocumento ||
        !solicitud.acudienteNombres ||
        !solicitud.acudienteApellidos ||
        !solicitud.acudienteTelefono)
    ) {
      throw new BadRequestException(
        'Completa primero los datos del acudiente antes de aprobar un paciente menor de edad.',
      );
    }

    const paciente = await this.prisma.$transaction(async (tx) => {
      const telefonoFinal =
        solicitud.telefonoContacto || solicitud.acudienteTelefono || '3000000000';

      let pac = await tx.paciente.findUnique({
        where: { numeroDocumento: solicitud.numeroDocumento },
      });

      if (pac) {
        pac = await tx.paciente.update({
          where: { id: pac.id },
          data: {
            tipoDocumento: solicitud.tipoDocumento,
            nombres: solicitud.nombres,
            apellidos: solicitud.apellidos,
            fechaNacimiento: solicitud.fechaNacimiento,
            genero: solicitud.genero || pac.genero || 'No especificado',
            telefonoContacto: telefonoFinal,
            email: solicitud.email || pac.email,
            ciudad: solicitud.ciudad || pac.ciudad || 'Palmira',
            direccion: solicitud.direccion || pac.direccion,
            tipoRemision: solicitud.tipoRemision,
            institucionRemitente: solicitud.institucionRemitente,
            estado: EstadoRegistro.ACTIVO,
          },
        });
      } else {
        pac = await tx.paciente.create({
          data: {
            tipoDocumento: solicitud.tipoDocumento,
            numeroDocumento: solicitud.numeroDocumento,
            nombres: solicitud.nombres,
            apellidos: solicitud.apellidos,
            fechaNacimiento: solicitud.fechaNacimiento,
            genero: solicitud.genero || 'No especificado',
            telefonoContacto: telefonoFinal,
            email: solicitud.email,
            ciudad: solicitud.ciudad || 'Palmira',
            direccion: solicitud.direccion,
            tipoRemision: solicitud.tipoRemision,
            institucionRemitente: solicitud.institucionRemitente,
            estado: EstadoRegistro.ACTIVO,
          },
        });
      }

      if (
        esMenor &&
        solicitud.acudienteNumeroDocumento &&
        solicitud.acudienteNombres &&
        solicitud.acudienteApellidos &&
        solicitud.acudienteTelefono
      ) {
        const acudiente = await tx.acudiente.upsert({
          where: { numeroDocumento: solicitud.acudienteNumeroDocumento },
          update: {
            tipoDocumento: solicitud.acudienteTipoDocumento || 'CC',
            nombres: solicitud.acudienteNombres,
            apellidos: solicitud.acudienteApellidos,
            telefonoPrincipal: solicitud.acudienteTelefono,
            email: solicitud.acudienteEmail || undefined,
          },
          create: {
            tipoDocumento: solicitud.acudienteTipoDocumento || 'CC',
            numeroDocumento: solicitud.acudienteNumeroDocumento,
            nombres: solicitud.acudienteNombres,
            apellidos: solicitud.acudienteApellidos,
            telefonoPrincipal: solicitud.acudienteTelefono,
            email: solicitud.acudienteEmail || null,
          },
        });

        await tx.pacienteAcudiente.upsert({
          where: {
            pacienteId_acudienteId: {
              pacienteId: pac.id,
              acudienteId: acudiente.id,
            },
          },
          update: {
            parentesco: solicitud.acudienteParentesco || 'Acudiente',
            esPrincipal: true,
          },
          create: {
            pacienteId: pac.id,
            acudienteId: acudiente.id,
            parentesco: solicitud.acudienteParentesco || 'Acudiente',
            esPrincipal: true,
          },
        });
      }

      return pac;
    });

    // Agendar cita unica (Nunca se repite) usando CitasService para respetar reglas de agenda
    const fechaSolo = dto.fechaAcordada.slice(0, 10);
    const citaCreada = await this.citasService.crear(
      {
        pacienteId: paciente.id,
        servicioId: dto.servicioId,
        fecha: fechaSolo,
        horaInicio: dto.horaAcordada,
      } as any,
      usuarioId,
    );

    await this.prisma.solicitudCita.update({
      where: { id: solicitud.id },
      data: {
        estado: EstadoSolicitudCita.APROBADA,
        pacienteCreadoId: paciente.id,
        fechaAcordada: new Date(`${fechaSolo}T00:00:00.000Z`),
        horaAcordada: dto.horaAcordada,
      },
    });

    return {
      mensaje: `Paciente registrado en el directorio y cita agendada para el ${fechaSolo} a las ${dto.horaAcordada}.`,
      paciente,
      cita: citaCreada,
    };
  }

  async eliminar(id: string) {
    const existente = await this.prisma.solicitudCita.findUnique({
      where: { id },
    });
    if (!existente) {
      throw new NotFoundException('La solicitud de cita no existe.');
    }

    await this.prisma.solicitudCita.delete({ where: { id } });
    return { id, mensaje: 'Solicitud eliminada correctamente.' };
  }
}
