import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class ExpenseSummaryQueryDto {
  @IsDateString()
  from: string;

  @IsDateString()
  to: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
