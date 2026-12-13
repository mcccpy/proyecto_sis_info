import { IsString, Length } from 'class-validator';

export class CancelarVisitaDto {
  @IsString()
  @Length(5, 500)
  motivo!: string;
}
