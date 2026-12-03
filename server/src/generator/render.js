import path from 'path';
import { fileURLToPath } from 'url';
import ejs from 'ejs';
import fs from 'fs-extra';
import prettier from 'prettier';
import { mergeMarkers } from './merge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const TEMPLATES_ROOT = path.resolve(__dirname, '../templates/store');

export async function formatCode(filePath, content) {
  const ext = path.extname(filePath).toLowerCase();
  let parser = null;
  if (ext === '.js' || ext === '.jsx') parser = 'babel';
  else if (ext === '.json') parser = 'json';
  else if (ext === '.md') parser = 'markdown';
  else if (ext === '.css') parser = 'css';

  if (!parser) return content;

  try {
    return await prettier.format(content, {
      parser,
      semi: true,
      singleQuote: true,
      trailingComma: 'es5',
      printWidth: 100,
    });
  } catch {
    return content;
  }
}

export async function writeSafeFile(baseDir, relativePath, rawContent, shouldFormat = true) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativePath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error(`Unsafe target path blocked: ${relativePath}`);
  }

  await fs.ensureDir(path.dirname(resolvedTarget));
  const finalContent = shouldFormat ? await formatCode(relativePath, rawContent) : rawContent;
  await fs.writeFile(resolvedTarget, finalContent, 'utf8');
  return resolvedTarget;
}

export async function renderTemplateToFile(
  templateRelativePath,
  outputBaseDir,
  outputRelativePath,
  context,
  markers = null
) {
  const templatePath = path.resolve(TEMPLATES_ROOT, `${templateRelativePath}.ejs`);
  const exists = await fs.pathExists(templatePath);
  if (!exists) {
    throw new Error(`Missing template: ${templateRelativePath}.ejs`);
  }

  const templateSource = await fs.readFile(templatePath, 'utf8');
  let rendered = ejs.render(templateSource, context, {
    filename: templatePath,
  });

  if (markers) {
    rendered = mergeMarkers(rendered, markers);
  }

  return writeSafeFile(outputBaseDir, outputRelativePath, rendered, true);
}
