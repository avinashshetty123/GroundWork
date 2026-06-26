import {
  Controller, Post, Get, Delete, Param, Body, Request, UseGuards,
  UseInterceptors, UploadedFile, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { EvidenceService } from './evidence.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('evidence')
export class EvidenceController {
  constructor(private evidenceService: EvidenceService) {}

  @Post('upload/:taskId')
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Only JPEG, PNG, WEBP images allowed'), false);
      }
      cb(null, true);
    },
  }))
  async upload(
    @Param('taskId') taskId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('tag') tag: string,
    @Body('latitude') latitude: string,
    @Body('longitude') longitude: string,
    @Body('taskEventId') taskEventId: string,
    @Request() req: any,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (!tag) throw new BadRequestException('tag (BEFORE/AFTER/SUPPORTING) required');

    return this.evidenceService.saveEvidence({
      taskId,
      taskEventId: taskEventId || undefined,
      tag: tag as any,
      file,
      latitude: latitude ? parseFloat(latitude) : undefined,
      longitude: longitude ? parseFloat(longitude) : undefined,
      uploadedById: req.user.id,
    });
  }

  @Get('task/:taskId')
  getTaskEvidence(@Param('taskId') taskId: string) {
    return this.evidenceService.getTaskEvidence(taskId);
  }

  @Delete(':id')
  deleteEvidence(@Param('id') id: string, @Request() req: any) {
    return this.evidenceService.deleteEvidence(id, req.user.id, req.user.role);
  }
}
