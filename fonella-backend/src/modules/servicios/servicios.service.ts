import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoRegistro } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ActualizarServicioDto,
  CrearServicioDto,
} from './dto/servicios.dto';

const MAX_IMAGEN_BYTES = 10 * 1024 * 1024; // 10 MB

@Injectable()
export class ServiciosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Valida que una imagen base64 sea PNG o JPG y no supere los 10 MB. */
  private validarImagenIlustrativa(imagenUrl?: string | null): string | null {
    if (imagenUrl === undefined || imagenUrl === null) return null;
    const limpio = imagenUrl.trim();
    if (!limpio) return null;

    if (limpio.startsWith('data:')) {
      const match = limpio.match(
        /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i,
      );
      if (!match) {
        throw new BadRequestException(
          'Formato de imagen no válido. Solo se permiten imágenes PNG o JPG.',
        );
      }
      const bytesAprox = Buffer.from(match[2], 'base64').byteLength;
      if (bytesAprox > MAX_IMAGEN_BYTES) {
        throw new BadRequestException(
          'La imagen supera el límite máximo permitido de 10 MB.',
        );
      }
      return limpio;
    }

    if (limpio.startsWith('/') || limpio.startsWith('http://') || limpio.startsWith('https://')) {
      return limpio;
    }

    throw new BadRequestException(
      'La imagen ilustrativa debe ser un archivo PNG/JPG válido.',
    );
  }

  /** Genera un código corto único para nuevos servicios (ej. SRV-007). */
  private async generarCodigoServicio(): Promise<string> {
    const total = await this.prisma.servicioTerapeutico.count();
    let secuencia = total + 1;
    while (secuencia < total + 200) {
      const candidato = `SRV-${String(secuencia).padStart(3, '0')}`;
      const existe = await this.prisma.servicioTerapeutico.findUnique({
        where: { codigo: candidato },
        select: { id: true },
      });
      if (!existe) return candidato;
      secuencia++;
    }
    return `SRV-${Date.now().toString().slice(-6)}`;
  }

  /** Lista servicios activos publicados en el portal web (sin exponer precios). */
  async listarPublicos() {
    return this.prisma.servicioTerapeutico.findMany({
      where: {
        estado: EstadoRegistro.ACTIVO,
        publicadoPortal: true,
      },
      select: {
        id: true,
        codigo: true,
        nombre: true,
        descripcion: true,
        publicoObjetivo: true,
        duracionMinutos: true,
        imagenUrl: true,
      },
      orderBy: { codigo: 'asc' },
    });
  }

  /** Lista todos los servicios activos para gestión administrativa en el panel. */
  async listarPanel() {
    return this.prisma.servicioTerapeutico.findMany({
      where: { estado: EstadoRegistro.ACTIVO },
      include: {
        _count: {
          select: { citas: true },
        },
      },
      orderBy: { codigo: 'asc' },
    });
  }

  /** Crea un nuevo servicio terapéutico sin requerir precio para el portal. */
  async crear(dto: CrearServicioDto) {
    const imagenValidada = this.validarImagenIlustrativa(dto.imagenUrl);
    const codigo = await this.generarCodigoServicio();

    return this.prisma.servicioTerapeutico.create({
      data: {
        codigo,
        nombre: dto.nombre.trim(),
        descripcion: dto.descripcion.trim(),
        publicoObjetivo: dto.publicoObjetivo?.trim() || 'Niños y Adultos',
        duracionMinutos: dto.duracionMinutos ?? 45,
        precioReferencia: 0,
        imagenUrl: imagenValidada,
        publicadoPortal: dto.publicadoPortal ?? true,
        estado: EstadoRegistro.ACTIVO,
      },
      include: {
        _count: {
          select: { citas: true },
        },
      },
    });
  }

  /** Actualiza nombre, descripción, imagen o visibilidad de un servicio existente. */
  async actualizar(id: string, dto: ActualizarServicioDto) {
    const actual = await this.prisma.servicioTerapeutico.findUnique({
      where: { id },
    });
    if (!actual || actual.estado === EstadoRegistro.INACTIVO) {
      throw new NotFoundException('El servicio terapéutico no existe.');
    }

    const imagenActualizada =
      dto.imagenUrl !== undefined
        ? this.validarImagenIlustrativa(dto.imagenUrl)
        : undefined;

    return this.prisma.servicioTerapeutico.update({
      where: { id },
      data: {
        ...(dto.nombre !== undefined && { nombre: dto.nombre.trim() }),
        ...(dto.descripcion !== undefined && {
          descripcion: dto.descripcion.trim(),
        }),
        ...(dto.publicoObjetivo !== undefined && {
          publicoObjetivo: dto.publicoObjetivo.trim() || 'Niños y Adultos',
        }),
        ...(dto.duracionMinutos !== undefined && {
          duracionMinutos: dto.duracionMinutos,
        }),
        ...(imagenActualizada !== undefined && { imagenUrl: imagenActualizada }),
        ...(dto.publicadoPortal !== undefined && {
          publicadoPortal: dto.publicadoPortal,
        }),
      },
      include: {
        _count: {
          select: { citas: true },
        },
      },
    });
  }

  /** Publica o retira el servicio del portal público sin eliminarlo. */
  async cambiarVisibilidadPortal(id: string, publicadoPortal: boolean) {
    const actual = await this.prisma.servicioTerapeutico.findUnique({
      where: { id },
    });
    if (!actual || actual.estado === EstadoRegistro.INACTIVO) {
      throw new NotFoundException('El servicio terapéutico no existe.');
    }

    return this.prisma.servicioTerapeutico.update({
      where: { id },
      data: { publicadoPortal },
      include: {
        _count: {
          select: { citas: true },
        },
      },
    });
  }

  /**
   * Elimina el servicio: si tiene citas históricas asociadas realiza desactivación
   * lógica (INACTIVO + oculto del portal) para preservar integridad referencial;
   * si no tiene citas, lo elimina físicamente.
   */
  async eliminar(id: string) {
    const actual = await this.prisma.servicioTerapeutico.findUnique({
      where: { id },
      include: { _count: { select: { citas: true } } },
    });
    if (!actual || actual.estado === EstadoRegistro.INACTIVO) {
      throw new NotFoundException('El servicio terapéutico no existe.');
    }

    if (actual._count.citas > 0) {
      await this.prisma.servicioTerapeutico.update({
        where: { id },
        data: {
          estado: EstadoRegistro.INACTIVO,
          publicadoPortal: false,
        },
      });
      return {
        eliminado: true,
        tipo: 'INACTIVADO',
        mensaje:
          'El servicio tenía citas históricas y fue retirado del portal y del catálogo activo.',
      };
    }

    await this.prisma.servicioTerapeutico.delete({ where: { id } });
    return {
      eliminado: true,
      tipo: 'ELIMINADO',
      mensaje: 'Servicio eliminado correctamente.',
    };
  }
}
