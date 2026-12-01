import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** DTO para crear un servicio terapéutico del portal y agenda. */
export class CrearServicioDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del servicio es obligatorio.' })
  @MaxLength(120, { message: 'El nombre no puede superar los 120 caracteres.' })
  nombre: string;

  @IsString()
  @IsNotEmpty({ message: 'La descripción breve del servicio es obligatoria.' })
  @MaxLength(1000, {
    message: 'La descripción breve no puede superar los 1000 caracteres.',
  })
  descripcion: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  publicoObjetivo?: string;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(180)
  duracionMinutos?: number;

  @IsOptional()
  @IsString()
  imagenUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  publicadoPortal?: boolean;
}

/** DTO para actualizar los datos de un servicio terapéutico existente. */
export class ActualizarServicioDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'El nombre del servicio no puede quedar vacío.' })
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'La descripción breve no puede quedar vacía.' })
  @MaxLength(1000)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  publicoObjetivo?: string;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(180)
  duracionMinutos?: number;

  @IsOptional()
  @IsString()
  imagenUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  publicadoPortal?: boolean;
}

/** DTO para publicar o retirar un servicio del portal público. */
export class CambiarVisibilidadServicioDto {
  @IsBoolean({ message: 'El campo publicadoPortal debe ser booleano.' })
  publicadoPortal: boolean;
}
