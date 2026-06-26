import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto, AssignTaskDto, UpdateTaskStatusDto, BulkSyncDto } from './tasks.dto';
import { isValidTransition, requiresCheckIn, requiresAfterPhoto } from './task-state-machine';

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  // ── CREATE TASK ──────────────────────────────────────────────────────────────

  async create(dto: CreateTaskDto, createdById: string) {
    const issue = await this.prisma.issue.findUnique({ where: { id: dto.issueId } });
    if (!issue) throw new NotFoundException('Issue not found');

    const task = await this.prisma.task.create({
      data: {
        issueId: dto.issueId,
        title: dto.title,
        description: dto.description,
        category: dto.category,
        latitude: dto.latitude,
        longitude: dto.longitude,
        checklist: dto.checklist,
        priority: dto.priority || 3,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        createdById,
        status: 'CREATED',
      },
      include: { issue: { select: { id: true, title: true } } },
    });

    await this.createEvent(task.id, createdById, 'STATUS_CHANGE', null, 'CREATED', 'Task created');
    return this.formatTask(task);
  }

  // ── ASSIGN TASK ──────────────────────────────────────────────────────────────

  async assign(taskId: string, dto: AssignTaskDto, supervisorId: string) {
    const task = await this.getTaskOrThrow(taskId);
    if (!isValidTransition(task.status, 'ASSIGNED', 'SUPERVISOR')) {
      throw new BadRequestException(`Cannot assign task from status ${task.status}`);
    }

    const worker = await this.prisma.user.findUnique({ where: { id: dto.workerId } });
    if (!worker || worker.role !== 'WORKER') throw new NotFoundException('Worker not found');

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        workerId: dto.workerId,
        supervisorId,
        status: 'ASSIGNED',
        assignedAt: new Date(),
        version: { increment: 1 },
      },
    });

    await this.createEvent(taskId, supervisorId, 'STATUS_CHANGE', task.status as any, 'ASSIGNED', `Assigned to ${worker.name}`);
    await this.createNotification(dto.workerId, taskId, 'TASK_ASSIGNED', 'New Task Assigned', `You have been assigned: ${task.title}`);

    return this.formatTask(updated);
  }

  // ── GET TASKS FOR WORKER ─────────────────────────────────────────────────────

  async getWorkerTasks(workerId: string) {
    const tasks = await this.prisma.task.findMany({
      where: {
        workerId,
        status: { notIn: ['VERIFIED', 'CANCELLED'] },
      },
      orderBy: [{ priority: 'desc' }, { assignedAt: 'asc' }],
    });
    return tasks.map(this.formatTask);
  }

  // ── GET ALL TASKS (Supervisor/Admin) ─────────────────────────────────────────

  async getAllTasks(filter?: { status?: string; workerId?: string; zone?: string }) {
    const tasks = await this.prisma.task.findMany({
      where: {
        ...(filter?.status ? { status: filter.status as any } : {}),
        ...(filter?.workerId ? { workerId: filter.workerId } : {}),
      },
      include: {
        worker: { select: { id: true, name: true, email: true } },
        supervisor: { select: { id: true, name: true } },
        issue: { select: { id: true, title: true, zone: true } },
        evidence: { select: { id: true, tag: true, fileUrl: true, uploadedAt: true } },
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
    return tasks;
  }

  // ── GET SINGLE TASK ──────────────────────────────────────────────────────────

  async getTaskDetail(taskId: string, user: any) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        worker: { select: { id: true, name: true, email: true } },
        supervisor: { select: { id: true, name: true } },
        issue: { select: { id: true, title: true, zone: true, latitude: true, longitude: true } },
        evidence: { orderBy: { uploadedAt: 'asc' } },
        events: {
          include: { actor: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
        escalations: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!task) throw new NotFoundException('Task not found');

    // Workers can only see their own tasks
    if (user.role === 'WORKER' && task.workerId !== user.id) {
      throw new ForbiddenException('Not your task');
    }

    return task;
  }

  // ── UPDATE STATUS ────────────────────────────────────────────────────────────

  async updateStatus(taskId: string, dto: UpdateTaskStatusDto, user: any) {
    const task = await this.getTaskOrThrow(taskId);

    if (user.role === 'WORKER' && task.workerId !== user.id) {
      throw new ForbiddenException('Not your task');
    }

    if (!isValidTransition(task.status, dto.status, user.role)) {
      throw new BadRequestException(`Transition ${task.status} → ${dto.status} not allowed for ${user.role}`);
    }

    // Check idempotency — skip if already processed
    if (dto.idempotencyKey) {
      const existing = await this.prisma.taskEvent.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) return this.formatTask(task);
    }

    // Validate RESOLVED requires evidence
    if (requiresAfterPhoto(task.status, dto.status)) {
      const afterProof = await this.prisma.evidence.findFirst({
        where: { taskId, tag: 'AFTER' },
      });
      if (!afterProof) {
        throw new BadRequestException('After-photo evidence required before resolving');
      }
    }

    const updateData: any = {
      status: dto.status as any,
      version: { increment: 1 },
    };
    if (dto.status === 'RESOLVED') updateData.resolvedAt = new Date();
    if (dto.status === 'VERIFIED') updateData.verifiedAt = new Date();
    if (dto.status === 'ASSIGNED') updateData.assignedAt = new Date();
    if (dto.status === 'IN_PROGRESS' && !task.startedAt) updateData.startedAt = new Date();

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: updateData,
    });

    await this.createEvent(
      taskId, user.id, 'STATUS_CHANGE',
      task.status as any, dto.status as any,
      dto.notes, dto.checklist,
      dto.latitude, dto.longitude, dto.accuracy,
      dto.idempotencyKey,
    );

    // Notify supervisor when worker resolves
    if (dto.status === 'RESOLVED' && task.supervisorId) {
      await this.createNotification(task.supervisorId, taskId, 'TASK_RESOLVED', 'Task Ready for Review', `${task.title} has been resolved and needs verification`);
    }

    // Notify worker when reopened
    if (dto.status === 'REOPENED' && task.workerId) {
      await this.createNotification(task.workerId, taskId, 'TASK_REOPENED', 'Task Reopened', `${task.title} has been reopened for revisions`);
    }

    return this.formatTask(updated);
  }

  // ── BULK SYNC ────────────────────────────────────────────────────────────────

  async bulkSync(dto: BulkSyncDto, user: any) {
    const processedIds: string[] = [];
    const conflicts: Array<{ taskId: string; reason: string; action: string }> = [];

    for (const op of dto.operations) {
      try {
        const task = await this.prisma.task.findUnique({ where: { id: op.taskId } });
        if (!task) {
          conflicts.push({ taskId: op.taskId, reason: 'Task not found', action: 'SKIP' });
          continue;
        }

        // Check if worker is still assigned
        if (user.role === 'WORKER' && task.workerId !== user.id) {
          conflicts.push({ taskId: op.taskId, reason: 'Task reassigned to another worker', action: 'FORCE_PULL' });
          continue;
        }

        if (op.operationType === 'UPDATE_STATUS') {
          const statusDto: UpdateTaskStatusDto = {
            status: op.payload.status,
            notes: op.payload.notes,
            latitude: op.payload.latitude,
            longitude: op.payload.longitude,
            accuracy: op.payload.accuracy,
            checklist: op.payload.checklist,
            idempotencyKey: op.idempotencyKey,
          };

          // Skip invalid transitions without throwing (offline conflicts)
          if (!isValidTransition(task.status, op.payload.status, user.role)) {
            conflicts.push({
              taskId: op.taskId,
              reason: `Stale transition: task is now ${task.status}, cannot go to ${op.payload.status}`,
              action: 'FORCE_PULL',
            });
            continue;
          }

          await this.updateStatus(op.taskId, statusDto, user);
        }

        processedIds.push(op.id);
      } catch (err: any) {
        if (err instanceof ConflictException) {
          processedIds.push(op.id); // Idempotent — already processed
        } else {
          conflicts.push({ taskId: op.taskId, reason: err.message, action: 'RETRY' });
        }
      }
    }

    return { success: true, processedIds, conflicts };
  }

  // ── SUPERVISOR ANALYTICS ─────────────────────────────────────────────────────

  async getStats() {
    const [total, open, resolved, overdue] = await Promise.all([
      this.prisma.task.count(),
      this.prisma.task.count({ where: { status: { notIn: ['VERIFIED', 'CANCELLED'] } } }),
      this.prisma.task.count({ where: { status: { in: ['RESOLVED', 'VERIFIED'] } } }),
      this.prisma.task.count({
        where: {
          dueAt: { lt: new Date() },
          status: { notIn: ['VERIFIED', 'CANCELLED', 'RESOLVED'] },
        },
      }),
    ]);

    const byStatus = await this.prisma.task.groupBy({
      by: ['status'],
      _count: { id: true },
    });

    return {
      total,
      open,
      resolved,
      overdue,
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count.id })),
    };
  }

  // ── HELPERS ──────────────────────────────────────────────────────────────────

  private async getTaskOrThrow(id: string) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  private formatTask(task: any) {
    return {
      id: task.id,
      issueId: task.issueId,
      title: task.title,
      description: task.description,
      category: task.category,
      status: task.status,
      latitude: task.latitude,
      longitude: task.longitude,
      checklist: task.checklist,
      priority: task.priority,
      version: task.version,
      assignedAt: task.assignedAt?.toISOString() || null,
      updatedAt: task.updatedAt?.toISOString() || null,
      dueAt: task.dueAt?.toISOString() || null,
    };
  }

  private async createEvent(
    taskId: string, actorId: string, eventType: string,
    previousStatus: any, currentStatus: any,
    notes?: string, checklist?: string,
    latitude?: number, longitude?: number, accuracy?: number,
    idempotencyKey?: string,
  ) {
    await this.prisma.taskEvent.create({
      data: {
        taskId, actorId, eventType,
        previousStatus, currentStatus,
        notes, checklist,
        latitude, longitude, accuracy,
        idempotencyKey,
      },
    });
  }

  private async createNotification(userId: string, taskId: string, type: string, title: string, body: string) {
    await this.prisma.notification.create({ data: { userId, taskId, type, title, body } });
  }
}
