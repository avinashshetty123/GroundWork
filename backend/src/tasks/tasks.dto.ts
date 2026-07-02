import { IsNotEmpty, IsString, IsNumber, IsOptional, IsArray, IsDateString, Min, Max, MinLength, MaxLength, IsIn } from 'class-validator';

export class CreateTaskDto {
  @IsOptional()
  @IsString()
  issueId?: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Issue title must be at least 3 characters' })
  @MaxLength(200, { message: 'Issue title must be at most 200 characters' })
  issueTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Issue description must be at most 1000 characters' })
  issueDescription?: string;

  @IsOptional()
  @IsString()
  issueCategoryId?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90, { message: 'Latitude must be between -90 and 90' })
  @Max(90, { message: 'Latitude must be between -90 and 90' })
  issueLatitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180, { message: 'Longitude must be between -180 and 180' })
  @Max(180, { message: 'Longitude must be between -180 and 180' })
  issueLongitude?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  issueAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  issueZone?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  issueSeverity?: number;

  @IsString()
  @IsNotEmpty({ message: 'Task title is required' })
  @MinLength(3, { message: 'Task title must be at least 3 characters' })
  @MaxLength(150, { message: 'Task title must be at most 150 characters' })
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  category: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @IsOptional()
  @IsString()
  checklist?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  priority?: number;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsString()
  workerId?: string;

  // Blockchain wallet address of the creator (optional)
  @IsOptional()
  @IsString()
  creatorWalletAddress?: string;
}

export class AssignTaskDto {
  @IsString()
  @IsNotEmpty()
  workerId: string;
}

export class UpdateTaskStatusDto {
  @IsString()
  @IsNotEmpty()
  @IsIn([
    'ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS',
    'BLOCKED', 'ESCALATED', 'RESOLVED', 'VERIFIED',
    'REOPENED', 'CANCELLED', 'ASSIGNED',
  ], { message: 'Invalid status transition' })
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  accuracy?: number;

  @IsOptional()
  @IsString()
  checklist?: string;

  @IsOptional()
  @IsString()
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
