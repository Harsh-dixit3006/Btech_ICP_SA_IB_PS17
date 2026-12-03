import path from 'path';
import { ZipArchive } from 'archiver';
import fs from 'fs-extra';

const DETERMINISTIC_DATE = new Date('2026-01-01T00:00:00.000Z');

export async function createProjectZip(sourceDir, zipOutputPath, rootFolderName = 'generated-store') {
  await fs.ensureDir(path.dirname(zipOutputPath));

  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipOutputPath);
    const archive = new ZipArchive({
      zlib: { level: 9 },
    });

    let fileCount = 0;

    output.on('close', () => {
      resolve({
        zipPath: zipOutputPath,
        sizeBytes: archive.pointer(),
        fileCount,
      });
    });

    archive.on('entry', () => {
      fileCount += 1;
    });

    archive.on('error', (err) => {
      reject(err);
    });

    archive.pipe(output);

    // Walk sourceDir deterministically so entry order is stable across runs
    async function addDirSorted(currentDir, archivePrefix) {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      entries.sort((a, b) => a.name.localeCompare(b.name));

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        const entryName = path.posix.join(archivePrefix, entry.name);
        if (entry.isDirectory()) {
          await addDirSorted(fullPath, entryName);
        } else if (entry.isFile()) {
          archive.file(fullPath, {
            name: entryName,
            date: DETERMINISTIC_DATE,
          });
        }
      }
    }

    addDirSorted(sourceDir, rootFolderName)
      .then(() => archive.finalize())
      .catch(reject);
  });
}
