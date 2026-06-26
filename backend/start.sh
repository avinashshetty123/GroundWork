#!/bin/sh
set -e

echo "[GroundWork] Running database migrations..."
npx prisma migrate deploy

echo "[GroundWork] Running database seed (idempotent)..."
node -e "
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function seed() {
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
    await prisma.issueCategory.upsert({ where: { name: cat.name }, update: {}, create: cat });
  }

  const hash = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@groundwork.com' }, update: {},
    create: { name: 'Admin User', email: 'admin@groundwork.com', passwordHash: hash, role: 'ADMIN' },
  });
  const supervisor = await prisma.user.upsert({
    where: { email: 'supervisor@groundwork.com' }, update: {},
    create: { name: 'Raj Supervisor', email: 'supervisor@groundwork.com', passwordHash: hash, role: 'SUPERVISOR', zone: 'Central Ward' },
  });
  const worker1 = await prisma.user.upsert({
    where: { email: 'worker1@groundwork.com' }, update: {},
    create: { name: 'Avinash Worker', email: 'worker1@groundwork.com', passwordHash: hash, role: 'WORKER', zone: 'Central Ward' },
  });
  const worker2 = await prisma.user.upsert({
    where: { email: 'worker2@groundwork.com' }, update: {},
    create: { name: 'Priya Field Tech', email: 'worker2@groundwork.com', passwordHash: hash, role: 'WORKER', zone: 'East Ward' },
  });

  const existing = await prisma.task.count();
  if (existing === 0) {
    const potholeCat = await prisma.issueCategory.findFirst({ where: { name: 'Pothole' } });
    const waterCat = await prisma.issueCategory.findFirst({ where: { name: 'Water Leakage' } });

    const issue1 = await prisma.issue.create({
      data: { title: 'Deep Pothole on Main Street', description: 'Large pothole causing traffic blockage', categoryId: potholeCat.id, latitude: 12.9716, longitude: 77.5946, address: 'Main Street, Central Ward', zone: 'Central Ward', severity: 4, createdById: admin.id },
    });
    const issue2 = await prisma.issue.create({
      data: { title: 'Water Pipeline Leakage', description: 'Burst pipeline near residential area', categoryId: waterCat.id, latitude: 12.9756, longitude: 77.5986, address: 'Park Road, East Ward', zone: 'East Ward', severity: 5, createdById: admin.id },
    });

    const task1 = await prisma.task.create({
      data: { issueId: issue1.id, title: 'Repair Deep Pothole on Main Street', description: 'Fill and seal with hot asphalt mix', category: 'pothole', status: 'ASSIGNED', latitude: 12.9716, longitude: 77.5946, checklist: JSON.stringify(['Inspect depth', 'Clean cavity', 'Apply tack coat', 'Fill asphalt', 'Compact and level']), priority: 4, workerId: worker1.id, supervisorId: supervisor.id, createdById: supervisor.id, assignedAt: new Date() },
    });
    await prisma.taskEvent.create({ data: { taskId: task1.id, actorId: supervisor.id, eventType: 'STATUS_CHANGE', previousStatus: 'CREATED', currentStatus: 'ASSIGNED', notes: 'Assigned to Avinash' } });

    const task2 = await prisma.task.create({
      data: { issueId: issue2.id, title: 'Repair Water Pipe Leakage', description: 'Locate and seal burst pipe', category: 'water_leakage', status: 'ASSIGNED', latitude: 12.9756, longitude: 77.5986, checklist: JSON.stringify(['Locate leak', 'Shut valve', 'Repair seal', 'Test pressure', 'Restore flow']), priority: 5, workerId: worker2.id, supervisorId: supervisor.id, createdById: supervisor.id, assignedAt: new Date() },
    });
    await prisma.taskEvent.create({ data: { taskId: task2.id, actorId: supervisor.id, eventType: 'STATUS_CHANGE', previousStatus: 'CREATED', currentStatus: 'ASSIGNED', notes: 'Critical - priority 5' } });
  }

  console.log('[GroundWork] Seed complete.');
  await prisma.\$disconnect();
}

seed().catch(e => { console.error(e); process.exit(1); });
"

echo "[GroundWork] Starting server..."
exec node dist/main.js
