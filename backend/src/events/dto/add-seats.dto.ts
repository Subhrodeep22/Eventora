import { IsInt, Max, Min } from 'class-validator';
import { MAX_PG_INT } from '../events.constants';

export class AddSeatsDto {
  @IsInt()
  @Min(1)
  @Max(MAX_PG_INT)
  seats!: number;
}
