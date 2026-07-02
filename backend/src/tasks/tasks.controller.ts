import {
  Controller, Get, Post, Patch, Body, Param, Query, Request, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto, AssignTaskDto, UpdateTaskStatusDto, BulkSyncDto } from './tasks.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard, Roles } from '../common/roles.guard';
import { BlockchainService } from '../blockchain/blockchain.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('tasks')
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly blockchainService: BlockchainService,
  ) {}

  // ── Worker: Get my assigned tasks / Supervisor: Get all tasks ────────────────

  @Get()
  getTasks(
    @Request() req: any,
    @Query('status') status?: string,
    @Query('workerId') workerId?: string,
  ) {
    if (req.user.role === 'WORKER') {
      return this.tasksService.getWorkerTasks(req.user.id);
    }
    return this.tasksService.getAllTasks({
      status,
      workerId,
      organizationId: req.user.organizationId,
    });
  }

  // ── Supervisor/Admin: Analytics stats ───────────────────────────────────────

  @Roles('ADMIN', 'SUPERVISOR')
  @Get('stats')
  getStats(@Request() req: any) {
    return this.tasksService.getStats(req.user.organizationId);
  }

  // ── Supervisor/Admin: Blockchain ledger overview ─────────────────────────────

  @Roles('ADMIN', 'SUPERVISOR')
  @Get('blockchain/ledger')
  getBlockchainLedger() {
    const records = this.blockchainService.getAllRecords();
    return {
      total: records.length,
      records,
      network: 'Ethereum Sepolia',
      contractAddress: process.env.BLOCKCHAIN_CONTRACT_ADDRESS || 'Not configured',
    };
  }

  // ── Supervisor/Admin: Get on-chain record for a specific task ────────────────

  @Get('blockchain/:taskId')
  getTaskBlockchainRecord(@Param('taskId') taskId: string) {
    const record = this.blockchainService.getRecord(taskId);
    if (!record) {
      return { recorded: false, taskId };
    }
    return { recorded: true, ...record };
  }

  // ── Supervisor/Admin: Create a task (+ blockchain record) ───────────────────

  @Roles('ADMIN', 'SUPERVISOR')
  @Post()
  async create(@Body() dto: CreateTaskDto, @Request() req: any) {
    const createdTask = await this.tasksService.create(dto, req.user.id, req.user.organizationId);

    // Record on blockchain asynchronously — don't block the response
    this.blockchainService
      .recordTask({
        taskId: createdTask.id,
        title: createdTask.title,
        description: createdTask.description || '',
        creatorAddress: dto.creatorWalletAddress || '0x0000000000000000000000000000000000000000',
        timestamp: Math.floor(Date.now() / 1000),
      })
      .catch((err) => {
        // Non-fatal — log but don't fail the request
        console.warn(`[Blockchain] Failed to record task ${createdTask.id}:`, err.message);
      });

    return {
      ...createdTask,
      blockchain: {
        status: 'pending',
        message: 'Task is being recorded on Ethereum Sepolia blockchain.',
        network: 'Ethereum Sepolia',
        explorerBase: 'https://sepolia.etherscan.io',
      },
    };
  }

  // ── Supervisor/Admin: Assign a task ─────────────────────────────────────────

  @Roles('ADMIN', 'SUPERVISOR')
  @Patch(':id/assign')
  assign(
    @Param('id') id: string,
    @Body() dto: AssignTaskDto,
    @Request() req: any,
  ) {
    return this.tasksService.assign(id, dto, req.user.id, req.user.organizationId);
  }

  // ── All: Get task detail ────────────────────────────────────────────────────

  @Get(':id')
  getDetail(@Param('id') id: string, @Request() req: any) {
    return this.tasksService.getTaskDetail(id, req.user);
  }

  // ── All: Update task status ─────────────────────────────────────────────────

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTaskStatusDto,
    @Request() req: any,
  ) {
    return this.tasksService.updateStatus(id, dto, req.user);
  }

  // ── Worker: Bulk sync offline operations ────────────────────────────────────

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  bulkSync(@Body() dto: BulkSyncDto, @Request() req: any) {
    return this.tasksService.bulkSync(dto, req.user);
  }
}
