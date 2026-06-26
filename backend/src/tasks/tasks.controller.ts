import {
  Controller, Get, Post, Patch, Body, Param, Query, Request, UseGuards,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto, AssignTaskDto, UpdateTaskStatusDto, BulkSyncDto } from './tasks.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard, Roles } from '../common/roles.guard';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('tasks')
export class TasksController {
  constructor(private tasksService: TasksService) {}

  // Worker: Get my assigned tasks
  @Get()
  getTasks(@Request() req: any, @Query('status') status?: string, @Query('workerId') workerId?: string) {
    if (req.user.role === 'WORKER') {
      return this.tasksService.getWorkerTasks(req.user.id);
    }
    return this.tasksService.getAllTasks({ status, workerId, organizationId: req.user.organizationId });
  }

  // Supervisor/Admin: Get analytics
  @Roles('ADMIN', 'SUPERVISOR')
  @Get('stats')
  getStats(@Request() req: any) {
    return this.tasksService.getStats(req.user.organizationId);
  }

  // Supervisor/Admin: Create a task
  @Roles('ADMIN', 'SUPERVISOR')
  @Post()
  create(@Body() dto: CreateTaskDto, @Request() req: any) {
    return this.tasksService.create(dto, req.user.id, req.user.organizationId);
  }

  // Supervisor/Admin: Assign a task to a worker
  @Roles('ADMIN', 'SUPERVISOR')
  @Patch(':id/assign')
  assign(@Param('id') id: string, @Body() dto: AssignTaskDto, @Request() req: any) {
    return this.tasksService.assign(id, dto, req.user.id, req.user.organizationId);
  }

  // All: Get task detail
  @Get(':id')
  getDetail(@Param('id') id: string, @Request() req: any) {
    return this.tasksService.getTaskDetail(id, req.user);
  }

  // All: Update task status (worker lifecycle + supervisor review)
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateTaskStatusDto, @Request() req: any) {
    return this.tasksService.updateStatus(id, dto, req.user);
  }

  // Worker: Bulk sync offline operations
  @Post('sync')
  bulkSync(@Body() dto: BulkSyncDto, @Request() req: any) {
    return this.tasksService.bulkSync(dto, req.user);
  }
}
