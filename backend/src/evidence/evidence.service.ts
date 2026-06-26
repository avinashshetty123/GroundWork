import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import { v4 as uuidv4 } from 'uuid';

type StoredUpload = {
  fileUrl: string;
  fileName: string;
};

@Injectable()
export class EvidenceService {
  constructor(private prisma: PrismaService, private config: ConfigService) {}

  private getCloudinaryConfig() {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET');
    const uploadPreset = this.config.get<string>('CLOUDINARY_UPLOAD_PRESET');

    if (!cloudName || !apiKey || !apiSecret) return null;
    return { cloudName, apiKey, apiSecret, uploadPreset };
  }

  private async persistUpload(file: Express.Multer.File, taskId: string): Promise<StoredUpload> {
    const cloudinary = this.getCloudinaryConfig();
    if (cloudinary) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const folder = this.config.get<string>('CLOUDINARY_FOLDER') || 'groundwork/evidence';
      const publicId = `${taskId}/${uuidv4()}`;
      const paramsToSign = [
        `folder=${folder}`,
        `public_id=${publicId}`,
        `timestamp=${timestamp}`,
      ];
      if (cloudinary.uploadPreset) paramsToSign.push(`upload_preset=${cloudinary.uploadPreset}`);

      const signatureBase = `${paramsToSign.sort().join('&')}${cloudinary.apiSecret}`;
      const signature = require('crypto').createHash('sha1').update(signatureBase).digest('hex');
      const form = new FormData();
      const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype });

      form.append('file', blob, file.originalname);
      form.append('api_key', cloudinary.apiKey);
      form.append('timestamp', timestamp);
      form.append('signature', signature);
      form.append('folder', folder);
      form.append('public_id', publicId);
      if (cloudinary.uploadPreset) form.append('upload_preset', cloudinary.uploadPreset);

      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/image/upload`, {
        method: 'POST',
        body: form as any,
      });

      if (!response.ok) {
        const body = await response.text();
        throw new BadRequestException(`Cloudinary upload failed: ${body}`);
      }

      const uploaded = await response.json() as { secure_url: string; public_id: string };
      return { fileUrl: uploaded.secure_url, fileName: uploaded.public_id };
    }

    const uploadsDir = this.config.get<string>('UPLOADS_DIR')
      ? path.resolve(this.config.get<string>('UPLOADS_DIR'))
      : path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const storedName = `${uuidv4()}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, storedName), file.buffer);

    const appUrl = this.config.get<string>('APP_URL') || 'http://localhost:3000';
    return {
      fileUrl: `${appUrl}/uploads/${storedName}`,
      fileName: storedName,
    };
  }

  async saveEvidence(params: {
    taskId: string;
    taskEventId?: string;
    tag: 'BEFORE' | 'AFTER' | 'SUPPORTING';
    file: Express.Multer.File;
    latitude?: number;
    longitude?: number;
    uploadedById: string;
  }) {
    const task = await this.prisma.task.findUnique({ where: { id: params.taskId } });
    if (!task) throw new NotFoundException('Task not found');

    if (!['BEFORE', 'AFTER', 'SUPPORTING'].includes(params.tag)) {
      throw new BadRequestException('Invalid evidence tag');
    }

    const stored = await this.persistUpload(params.file, params.taskId);
    const fileSizeKb = Math.round(params.file.size / 1024);

    const evidence = await this.prisma.evidence.create({
      data: {
        taskId: params.taskId,
        taskEventId: params.taskEventId,
        tag: params.tag as any,
        fileUrl: stored.fileUrl,
        fileName: stored.fileName,
        mimeType: params.file.mimetype,
        fileSizeKb,
        latitude: params.latitude || null,
        longitude: params.longitude || null,
      },
    });

    // Create a task event for this upload
    await this.prisma.taskEvent.create({
      data: {
        taskId: params.taskId,
        actorId: params.uploadedById,
        eventType: 'EVIDENCE_ADDED',
        currentStatus: task.status,
        previousStatus: task.status,
        notes: `${params.tag} photo uploaded`,
      },
    });

    return evidence;
  }

  async getTaskEvidence(taskId: string) {
    return this.prisma.evidence.findMany({
      where: { taskId },
      orderBy: { uploadedAt: 'asc' },
    });
  }

  async deleteEvidence(evidenceId: string, requesterId: string, requesterRole: string) {
    const evidence = await this.prisma.evidence.findUnique({
      where: { id: evidenceId },
      include: { task: true },
    });
    if (!evidence) throw new NotFoundException('Evidence not found');

    // Only admins or the assigned worker can delete
    if (requesterRole !== 'ADMIN' && evidence.task.workerId !== requesterId) {
      throw new BadRequestException('Cannot delete evidence you did not upload');
    }

    // Remove local development uploads. Cloudinary URLs are not deleted here.
    try {
      const uploadsDir = this.config.get<string>('UPLOADS_DIR') || './uploads';
      const fileName = path.basename(evidence.fileUrl);
      const filePath = path.join(uploadsDir, fileName);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (e) {
      // Non-blocking
    }

    await this.prisma.evidence.delete({ where: { id: evidenceId } });
    return { deleted: true };
  }
}
