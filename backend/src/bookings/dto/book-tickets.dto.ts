import { IsInt, Max, Min } from 'class-validator';
import { MAX_PG_INT } from '../../events/events.constants';

export class BookTicketsDto {
  @IsInt()
  @Min(1)
  @Max(MAX_PG_INT)
  tickets!: number;
}
