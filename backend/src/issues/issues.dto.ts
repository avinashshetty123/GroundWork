import { IsNotEmpty, IsString, IsNumber, IsOptional, Min, Max } from 'class-validator';

export class CreateIssueDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  categoryId: string;

  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsOptional()
  address?: string;

  @IsOptional()
  zone?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  severity?: number;

  @IsOptional()
  reportedBy?: string;
}
