#!/bin/sh
set -e

echo "[GroundWork] Running database migrations..."
./node_modules/.bin/prisma migrate deploy

echo "[GroundWork] Seeding database..."
node -e "
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function seed() {
  const categories = [
    { name: 'Pothole',                description: 'Road surface damage requiring repair' },
    { name: 'Garbage Overflow',       description: 'Waste collection point overflow' },
    { name: 'Water Leakage',          description: 'Pipeline or supply leakage' },
    { name: 'Broken Streetlight',     description: 'Non-functional street lighting' },
    { name: 'Drainage Blockage',      description: 'Blocked or overflowing drainage' },
    { name: 'Road Obstruction',       description: 'Object blocking public road' },
    { name: 'Public Property Damage', description: 'Damage to public infrastructure' },
    { name: 'Campus Maintenance',     description: 'General campus/facility maintenance' },
  ];
  for (const cat of categories) {
    await prisma.issueCategory.upsert({ where: { name: cat.name }, update: {}, create: cat });
  }

  const hash = await bcrypt.hash('password123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@groundwork.com' }, update: {},
    create: { name: 'Admin User', email: 'admin@groundwork.com', passwordHash: hash, role: 'ADMIN' },
  });
  await prisma.user.upsert({
    where: { email: 'supervisor@groundwork.com' }, update: {},
    create: { name: 'Raj Supervisor', email: 'supervisor@groundwork.com', passwordHash: hash, role: 'SUPERVISOR', zone: 'Central Ward' },
  });
  await prisma.user.upsert({
    where: { email: 'worker1@groundwork.com' }, update: {},
    create: { name: 'Avinash Worker', email: 'worker1@groundwork.com', passwordHash: hash, role: 'WORKER', zone: 'Central Ward' },
  });
  await prisma.user.upsert({
    where: { email: 'worker2@groundwork.com' }, update: {},
    create: { name: 'Priya Field Tech', email: 'worker2@groundwork.com', passwordHash: hash, role: 'WORKER', zone: 'East Ward' },
  });

  console.log('[GroundWork] Seed complete.');
  await prisma.\$disconnect();
}

seed().catch(e => { console.error(e); process.exit(1); });
"

echo "[GroundWork] Starting NestJS server..."
exec node dist/main.js
