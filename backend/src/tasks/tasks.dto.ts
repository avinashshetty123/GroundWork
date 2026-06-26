import { IsNotEmpty, IsString, IsNumber, IsOptional, IsArray, IsEnum, IsDateString } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  issueId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  category: string;

  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsOptional()
  checklist?: string; // JSON array string

  @IsOptional()
  @IsNumber()
  priority?: number;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

export class AssignTaskDto {
  @IsString()
  @IsNotEmpty()
  workerId: string;
}

export class UpdateTaskStatusDto {
  @IsString()
  @IsNotEmpty()
  status: string;

  @IsOptional()
  notes?: string;

  @IsOptional()
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @IsNumber()
  longitude?: number;

  @IsOptional()
  @IsNumber()
  accuracy?: number;

  @IsOptional()
  checklist?: string;

  @IsOptional()
  idempotencyKey?: string;
}

export class SyncOperationDto {
  @IsString()
  id: string;

  @IsString()
  taskId: string;

  @IsString()
  operationType: string;

  payload: any;

  @IsString()
  idempotencyKey: string;

  @IsString()
  createdAt: string;
}

export class BulkSyncDto {
  @IsArray()
  operations: SyncOperationDto[];
}
