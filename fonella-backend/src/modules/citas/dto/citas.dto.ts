import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import {
  FRECUENCIAS_REPETICION,
  FrecuenciaRepeticion,
  MAX_OCURRENCIAS_RECURRENCIA,
  TIPOS_FIN_REPETICION,
  TipoFinRepeticion,
  UNIDADES_PERSONALIZADAS,
  UnidadPersonalizada,
} from "../citas-recurrencia";

/**
 * Configuración opcional de repetición para agendar series de citas.
 */
export class RepeticionCitaDto {
  @IsIn(FRECUENCIAS_REPETICION, {
    message: "La frecuencia de repetición seleccionada no es válida.",
  })
  frecuencia: FrecuenciaRepeticion;

  @IsOptional()
  @IsIn(TIPOS_FIN_REPETICION, {
    message: "El tipo de finalización de repetición no es válido.",
  })
  tipoFin?: TipoFinRepeticion;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_OCURRENCIAS_RECURRENCIA)
  cantidad?: number;

  @IsOptional()
  @IsDateString(
    {},
    { message: "La fecha límite de repetición debe tener formato YYYY-MM-DD." },
  )
  fechaFin?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  intervalo?: number;

  @IsOptional()
  @IsIn(UNIDADES_PERSONALIZADAS, {
    message: "La unidad personalizada de repetición no es válida.",
  })
  unidadPersonalizada?: UnidadPersonalizada;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  diasSemana?: number[];
}

/**
 * Payload para agendar una nueva cita en consultorio (HU - Agenda - 001).
 */
export class CrearCitaDto {
  // Identificador UUID del paciente previamente registrado
  @IsUUID("4", { message: "El identificador del paciente no es válido." })
  pacienteId: string;

  // Identificador UUID del servicio terapéutico del catálogo
  @IsUUID("4", { message: "El identificador del servicio no es válido." })
  servicioId: string;

  // Fecha de la cita en formato ISO corto (YYYY-MM-DD)
  @IsDateString(
    {},
    { message: "La fecha debe tener formato válido (YYYY-MM-DD)." },
  )
  fecha: string;

  // Hora de inicio en formato 24h (HH:mm), por ejemplo "08:00" o "14:45"
  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: "La hora de inicio debe tener formato HH:mm (ej. 08:00 o 14:45).",
  })
  horaInicio: string;

  // Regla opcional de repetición de la cita
  @IsOptional()
  @ValidateNested()
  @Type(() => RepeticionCitaDto)
  repeticion?: RepeticionCitaDto;
}

/**
 * Payload para previsualizar qué ocurrencias de una cita repetitiva están disponibles.
 */
export class PrevisualizarRepeticionDto {
  @IsUUID("4", { message: "El identificador del servicio no es válido." })
  servicioId: string;

  @IsDateString(
    {},
    { message: "La fecha debe tener formato válido (YYYY-MM-DD)." },
  )
  fecha: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: "La hora de inicio debe tener formato HH:mm (ej. 08:00 o 14:45).",
  })
  horaInicio: string;

  @ValidateNested()
  @Type(() => RepeticionCitaDto)
  repeticion: RepeticionCitaDto;
}

/**
 * Payload para reprogramar fecha u hora de una cita confirmada (HU - Agenda - 003).
 */
export class ReprogramarCitaDto {
  @IsDateString(
    {},
    { message: "La nueva fecha debe tener formato válido (YYYY-MM-DD)." },
  )
  fecha: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message:
      "La nueva hora de inicio debe tener formato HH:mm (ej. 08:00 o 14:45).",
  })
  horaInicio: string;
}

/**
 * Payload para cancelar una cita registrando el motivo obligatorio (HU - Agenda - 003).
 */
export class CancelarCitaDto {
  @IsString()
  @IsNotEmpty({ message: "El motivo de cancelación es obligatorio." })
  @MaxLength(500, {
    message: "El motivo de cancelación no puede superar los 500 caracteres.",
  })
  motivoCancelacion: string;
}

/**
 * Payload para registrar el desenlace de una cita confirmada (asistencia o inasistencia).
 */
export class ActualizarEstadoCitaDto {
  @IsIn(["ATENDIDA", "INASISTENCIA"], {
    message: "El estado solo puede actualizarse a ATENDIDA o INASISTENCIA.",
  })
  estado: "ATENDIDA" | "INASISTENCIA";
}
