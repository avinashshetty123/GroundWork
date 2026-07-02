import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId?: string, role?: string) {
    return this.prisma.user.findMany({
      where: {
        organizationId: organizationId || undefined,
        role: role ? (role as any) : undefined,
      },
      select: { id: true, name: true, email: true, role: true, phone: true, zone: true, isActive: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string, organizationId?: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, organizationId: organizationId || undefined },
      select: { id: true, name: true, email: true, role: true, phone: true, zone: true, isActive: true, createdAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async findWorkers(organizationId?: string) {
    return this.prisma.user.findMany({
      where: { role: 'WORKER', isActive: true, organizationId: organizationId || undefined },
      select: { id: true, name: true, email: true, phone: true, zone: true, lastLat: true, lastLng: true, lastSeenAt: true },
      orderBy: { name: 'asc' },
    });
  }

  async updateLocation(userId: string, lat: number, lng: number) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { lastLat: lat, lastLng: lng, lastSeenAt: new Date() },
      select: { id: true, lastLat: true, lastLng: true, lastSeenAt: true },
    });
  }

  async updateRole(id: string, role: string, organizationId?: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, organizationId: organizationId || undefined },
    });
    if (!user) throw new NotFoundException('User not found in your organization');

    return this.prisma.user.update({
      where: { id },
      data: { role: role as any },
      select: { id: true, name: true, email: true, role: true },
    });
  }

  async deactivate(id: string, organizationId?: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, organizationId: organizationId || undefined },
    });
    if (!user) throw new NotFoundException('User not found in your organization');

    return this.prisma.user.update({ where: { id }, data: { isActive: false } });
  }
}
