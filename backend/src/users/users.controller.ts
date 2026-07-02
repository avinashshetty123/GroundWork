import { Controller, Get, Param, Query, Patch, Body, UseGuards, Request } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard, Roles } from '../common/roles.guard';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  // Worker: push current GPS location (called on app open + periodic)
  @Patch('me/location')
  updateMyLocation(
    @Request() req: any,
    @Body('latitude') latitude: number,
    @Body('longitude') longitude: number,
  ) {
    return this.usersService.updateLocation(req.user.id, latitude, longitude);
  }

  // Admin/Supervisor: get all workers with their last known location
  @Roles('ADMIN', 'SUPERVISOR')
  @Get('workers/locations')
  getWorkerLocations(@Request() req: any) {
    return this.usersService.findWorkers(req.user.organizationId);
  }

  @Roles('ADMIN', 'SUPERVISOR')
  @Get()
  findAll(@Request() req, @Query('role') role?: string) {
    return this.usersService.findAll(req.user.organizationId, role);
  }

  @Roles('ADMIN', 'SUPERVISOR')
  @Get('workers')
  findWorkers(@Request() req) {
    return this.usersService.findWorkers(req.user.organizationId);
  }

  @Roles('ADMIN', 'SUPERVISOR')
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.usersService.findOne(id, req.user.organizationId);
  }

  @Roles('ADMIN')
  @Patch(':id/role')
  updateRole(@Param('id') id: string, @Body('role') role: string, @Request() req) {
    return this.usersService.updateRole(id, role, req.user.organizationId);
  }

  @Roles('ADMIN')
  @Patch(':id/deactivate')
  deactivate(@Param('id') id: string, @Request() req) {
    return this.usersService.deactivate(id, req.user.organizationId);
  }
}
