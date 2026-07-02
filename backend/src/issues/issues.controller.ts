import { Controller, Get, Post, Body, Param, Query, Request, UseGuards } from '@nestjs/common';
import { IssuesService } from './issues.service';
import { CreateIssueDto } from './issues.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard, Roles } from '../common/roles.guard';
import {Public} from '../common/roles.guard'

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('issues')
export class IssuesController {
  constructor(private issuesService: IssuesService) {}

  @Post()
  create(@Body() dto: CreateIssueDto, @Request() req: any) {
    return this.issuesService.create(dto, req.user.id);
  }

  @Get()
  findAll(@Query('zone') zone?: string, @Query('categoryId') categoryId?: string) {
    return this.issuesService.findAll(zone, categoryId);
  }

  @Get('categories')
  @Public()
  getCategories() {
    return this.issuesService.getCategories();
  }

  @Roles('ADMIN', 'SUPERVISOR')
  @Get('citizen')
  findCitizenIssues() {
    return this.issuesService.findCitizenIssues();
  }

  @Roles('ADMIN')
  @Post('categories')
  createCategory(@Body() body: { name: string; description?: string }) {
    return this.issuesService.createCategory(body.name, body.description);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.issuesService.findOne(id);
  }
}
