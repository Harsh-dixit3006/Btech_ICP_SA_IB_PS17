import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'fs-extra';
import { fileURLToPath } from 'node:url';

const CACHE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.cache');

function stableValue(value) {
  if (Array.isArray(value)) {
    return value.map(stableValue);
  }
  if (value && typeof value === 'object') {
    if (typeof value.toJSON === 'function') {
      return stableValue(value.toJSON());
    }
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stableValue(value[key])])
    );
  }
  return value;
}

function cachePath(key) {
  if (!/^[a-f0-9]{64}$/.test(key)) {
    throw new TypeError('Cache key must be a SHA-256 hex digest');
  }
  return path.join(CACHE_DIR, `${key}.zip`);
}

export function keyFor(value) {
  return crypto.createHash('sha256').update(JSON.stringify(stableValue(value))).digest('hex');
}

export async function get(key) {
  const file = cachePath(key);
  if (!(await fs.pathExists(file))) {
    return null;
  }
  const stat = await fs.stat(file);
  if (!stat.isFile() || stat.size === 0) {
    await fs.remove(file);
    return null;
  }
  return file;
}

export async function put(key, zipPath) {
  const destination = cachePath(key);
  const temporary = `${destination}.${crypto.randomUUID()}.tmp`;
  await fs.ensureDir(CACHE_DIR);
  try {
    await fs.copyFile(zipPath, temporary);
    await fs.move(temporary, destination, { overwrite: true });
    return destination;
  } finally {
    await fs.remove(temporary);
  }
}
