import bcrypt from 'bcryptjs';
import { DEFAULT_MODULE_CATALOGUE } from '../config/moduleCatalogue.js';
import { getEnv } from '../config/env.js';
import { Module } from '../models/Module.js';
import { User } from '../models/User.js';

export async function seedModules() {
  for (const mod of DEFAULT_MODULE_CATALOGUE) {
    const existing = await Module.findOne({ key: mod.key });
    if (!existing) {
      await Module.create(mod);
    }
  }
}

export async function seedAdminFromEnv() {
  const { adminEmail, adminPassword } = getEnv();
  if (!adminEmail || !adminPassword) {
    return null;
  }

  const normalizedEmail = adminEmail.toLowerCase();
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    existing.role = 'ADMIN';
    existing.passwordHash = passwordHash;
    existing.isActive = true;
    await existing.save();
    return existing;
  }

  return User.create({
    name: 'Platform Admin',
    email: normalizedEmail,
    passwordHash,
    role: 'ADMIN',
    isActive: true,
  });
}

export async function runSeeds() {
  await seedModules();
  await seedAdminFromEnv();
}
