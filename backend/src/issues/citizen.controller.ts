import { Body, Controller, Get, Param, Post, Query, UploadedFile, UseInterceptors, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { IssuesService } from './issues.service';
import { CreateIssueDto } from './issues.dto';
import { Public } from '../common/roles.guard';

// All routes here are fully public — no JWT required.
// Paths: POST /api/citizen, GET /api/citizen/status, GET /api/citizen/categories
@Controller('citizen')
@Public()
export class CitizenController {
  constructor(private readonly issuesService: IssuesService) {}

  // POST /api/citizen — anonymous issue report
  @Post()
  createCitizen(@Body() dto: CreateIssueDto) {
    return this.issuesService.create(dto, null as any);
  }

  // GET /api/citizen/categories — public category list for the report form
  @Get('categories')
  getCategories() {
    return this.issuesService.getCategories();
  }

  // GET /api/citizen/status?email=x or ?phone=x — citizen tracks their own reports
  @Get('status')
  findCitizenByContact(
    @Query('email') email?: string,
    @Query('phone') phone?: string,
  ) {
    const contact = (phone || email || '').trim();
    if (!contact) return [];
    return this.issuesService.findCitizenIssuesByContact(contact);
  }

  // GET /api/citizen/track/:id — citizen tracks a specific report by issue ID
  @Get('track/:id')
  trackIssue(@Param('id') id: string) {
    return this.issuesService.getPublicIssueStatus(id);
  }

  // POST /api/citizen/photos — attach a photo to a citizen issue (public, no auth)
  @Post('photos')
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Only JPEG, PNG, WEBP allowed'), false);
      }
      cb(null, true);
    },
  }))
  uploadCitizenPhoto(
    @UploadedFile() file: Express.Multer.File,
    @Body('issueId') issueId: string,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (!issueId) throw new BadRequestException('issueId required');
    return this.issuesService.saveCitizenPhoto(issueId, file);
  }
}
