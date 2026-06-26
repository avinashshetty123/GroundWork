import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Seed issue categories
  const categories = [
    { name: 'Pothole', description: 'Road surface damage requiring repair' },
    { name: 'Garbage Overflow', description: 'Waste collection point overflow' },
    { name: 'Water Leakage', description: 'Pipeline or supply leakage' },
    { name: 'Broken Streetlight', description: 'Non-functional street lighting' },
    { name: 'Drainage Blockage', description: 'Blocked or overflowing drainage' },
    { name: 'Road Obstruction', description: 'Object blocking public road' },
    { name: 'Public Property Damage', description: 'Damage to public infrastructure' },
    { name: 'Campus Maintenance', description: 'General campus/facility maintenance' },
  ];

  for (const cat of categories) {
    await prisma.issueCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }

  // Seed users
  const hash = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@groundwork.com' },
    update: {},
    create: { name: 'Admin User', email: 'admin@groundwork.com', passwordHash: hash, role: 'ADMIN' },
  });

  const supervisor = await prisma.user.upsert({
    where: { email: 'supervisor@groundwork.com' },
    update: {},
    create: { name: 'Raj Supervisor', email: 'supervisor@groundwork.com', passwordHash: hash, role: 'SUPERVISOR', zone: 'Central Ward' },
  });

  const worker1 = await prisma.user.upsert({
    where: { email: 'worker1@groundwork.com' },
    update: {},
    create: { name: 'Avinash Worker', email: 'worker1@groundwork.com', passwordHash: hash, role: 'WORKER', zone: 'Central Ward' },
  });

  const worker2 = await prisma.user.upsert({
    where: { email: 'worker2@groundwork.com' },
    update: {},
    create: { name: 'Priya Field Tech', email: 'worker2@groundwork.com', passwordHash: hash, role: 'WORKER', zone: 'East Ward' },
  });

  // Seed sample issues
  const potholeCat = await prisma.issueCategory.findFirst({ where: { name: 'Pothole' } });
  const waterCat = await prisma.issueCategory.findFirst({ where: { name: 'Water Leakage' } });

  const issue1 = await prisma.issue.create({
    data: {
      title: 'Deep Pothole on Main Street',
      description: 'Large pothole causing traffic blockage near central market',
      categoryId: potholeCat!.id,
      latitude: 12.9716,
      longitude: 77.5946,
      address: 'Main Street, Central Ward',
      zone: 'Central Ward',
      severity: 4,
      createdById: admin.id,
    },
  });

  const issue2 = await prisma.issue.create({
    data: {
      title: 'Water Pipeline Leakage',
      description: 'Burst pipeline near residential building causing flooding',
      categoryId: waterCat!.id,
      latitude: 12.9756,
      longitude: 77.5986,
      address: 'Park Road, East Ward',
      zone: 'East Ward',
      severity: 5,
      createdById: admin.id,
    },
  });

  // Seed sample tasks assigned to workers
  const task1 = await prisma.task.create({
    data: {
      issueId: issue1.id,
      title: 'Repair Deep Pothole on Main Street',
      description: 'Fill and seal the pothole with hot asphalt mix',
      category: 'pothole',
      status: 'ASSIGNED',
      latitude: 12.9716,
      longitude: 77.5946,
      checklist: JSON.stringify(['Inspect pothole depth', 'Clean cavity', 'Apply tack coat', 'Fill with asphalt', 'Compact and level']),
      priority: 4,
      workerId: worker1.id,
      supervisorId: supervisor.id,
      createdById: supervisor.id,
      assignedAt: new Date(),
    },
  });

  await prisma.taskEvent.create({
    data: {
      taskId: task1.id,
      actorId: supervisor.id,
      eventType: 'STATUS_CHANGE',
      previousStatus: 'CREATED',
      currentStatus: 'ASSIGNED',
      notes: 'Assigned to field worker Avinash',
    },
  });

  const task2 = await prisma.task.create({
    data: {
      issueId: issue2.id,
      title: 'Repair Water Pipe Leakage',
      description: 'Locate and seal the burst pipe on Park Road',
      category: 'water_leakage',
      status: 'ASSIGNED',
      latitude: 12.9756,
      longitude: 77.5986,
      checklist: JSON.stringify(['Locate leakage point', 'Shut main valve', 'Repair pipe seal', 'Test pressure', 'Restore flow']),
      priority: 5,
      workerId: worker2.id,
      supervisorId: supervisor.id,
      createdById: supervisor.id,
      assignedAt: new Date(),
    },
  });

  await prisma.taskEvent.create({
    data: {
      taskId: task2.id,
      actorId: supervisor.id,
      eventType: 'STATUS_CHANGE',
      previousStatus: 'CREATED',
      currentStatus: 'ASSIGNED',
      notes: 'Critical leakage - priority 5',
    },
  });

  console.log('Seed complete.');
  console.log('Login credentials (all use password: password123):');
  console.log('  admin@groundwork.com (ADMIN)');
  console.log('  supervisor@groundwork.com (SUPERVISOR)');
  console.log('  worker1@groundwork.com (WORKER)');
  console.log('  worker2@groundwork.com (WORKER)');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
