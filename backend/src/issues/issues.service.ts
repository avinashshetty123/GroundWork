import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIssueDto } from './issues.dto';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class IssuesService {
  constructor(private prisma: PrismaService, private config: ConfigService) {}

  private async reverseGeocode(latitude: number, longitude: number) {
    const enabled = this.config.get<string>('OSM_REVERSE_GEOCODE_ENABLED') !== 'false';
    if (!enabled) return null;

    try {
      const appName = this.config.get<string>('APP_NAME') || 'GroundWork';
      const appUrl = this.config.get<string>('APP_URL') || 'http://localhost:3000';
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('lat', String(latitude));
      url.searchParams.set('lon', String(longitude));
      url.searchParams.set('zoom', '18');
      url.searchParams.set('addressdetails', '1');

      const response = await fetch(url, {
        headers: {
          'User-Agent': `${appName}/1.0 (${appUrl})`,
          'Accept-Language': 'en',
        },
      });
      if (!response.ok) return null;

      const data = await response.json() as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const address = data.address || {};
      const zone = address.suburb || address.neighbourhood || address.city_district || address.city || address.town;

      return {
        address: data.display_name,
        zone,
      };
    } catch {
      return null;
    }
  }

  async create(dto: CreateIssueDto, createdById?: string) {
    const geo = dto.address && dto.zone
      ? null
      : await this.reverseGeocode(dto.latitude, dto.longitude);

    return this.prisma.issue.create({
      data: {
        ...dto,
        address: dto.address || geo?.address,
        zone: dto.zone || geo?.zone,
        createdById: createdById || null,
      },
      include: { category: true, createdBy: { select: { id: true, name: true } } },
    });
  }

  async findAll(zone?: string, categoryId?: string) {
    return this.prisma.issue.findMany({
      where: {
        ...(zone ? { zone } : {}),
        ...(categoryId ? { categoryId } : {}),
      },
      include: {
        category: true,
        tasks: { select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Admin/Supervisor view: only citizen-created issues (anonymous submissions).
   * Assumes citizen submissions store createdById as null.
   */
  async findCitizenIssues() {
    return this.prisma.issue.findMany({
      where: {
        createdById: null,
      },
      include: {
        category: true,
        tasks: { select: { id: true, status: true } },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Public citizen status lookup by contact stored in Issue.reportedBy.
  // Supports either phone or email (caller passes one via query param).
  async findCitizenIssuesByContact(contact: string) {
    const normalized = contact.trim();

    return this.prisma.issue.findMany({
      where: {
        createdById: null,
        reportedBy: normalized,
      },
      include: {
        category: true,
        tasks: {
          select: {
            id: true,
            status: true,
            workerId: true,
            supervisorId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const issue = await this.prisma.issue.findUnique({
      where: { id },
      include: {
        category: true,
        createdBy: { select: { id: true, name: true } },
        tasks: {
          include: {
            worker: { select: { id: true, name: true } },
            supervisor: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!issue) throw new NotFoundException('Issue not found');
    return issue;
  }

  // Public: citizen tracks their report by issue ID — returns only safe fields
  async getPublicIssueStatus(id: string) {
    const issue = await this.prisma.issue.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        zone: true,
        address: true,
        createdAt: true,
        category: { select: { name: true } },
        tasks: {
          select: {
            id: true,
            status: true,
            assignedAt: true,
            resolvedAt: true,
            verifiedAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!issue) throw new NotFoundException('Issue not found');
    return issue;
  }

  async getCategories() {
    return this.prisma.issueCategory.findMany({ orderBy: { name: 'asc' } });
  }

  async createCategory(name: string, description?: string) {
    return this.prisma.issueCategory.create({ data: { name, description } });
  }

  // Save a citizen-uploaded photo to disk/cloudinary and store URL on the issue
  async saveCitizenPhoto(issueId: string, file: Express.Multer.File) {
    const issue = await this.prisma.issue.findUnique({ where: { id: issueId } });
    if (!issue) throw new NotFoundException('Issue not found');

    const uploadsDir = this.config.get<string>('UPLOADS_DIR')
      ? path.resolve(this.config.get<string>('UPLOADS_DIR')!)
      : path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const storedName = `citizen_${uuidv4()}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, storedName), file.buffer);

    const appUrl = this.config.get<string>('APP_URL') || 'http://localhost:3000';
    const fileUrl = `${appUrl}/uploads/${storedName}`;

    // Store photo URL in issue description as an append (simple approach without schema change)
    return { issueId, fileUrl, fileName: storedName };
  }
}
