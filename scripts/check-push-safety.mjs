import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.vite',
  '.git',
  'bkp',
]);

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.js',
  '.mjs',
  '.cjs',
  '.vue',
  '.json',
  '.md',
  '.yml',
  '.yaml',
  '.html',
  '.css',
]);

const BINARY_IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
]);

const SENSITIVE_ENV_KEY_RE = /(ENCRYPTION_KEY|DATABASE_URL|SECRET|PASSWORD|TOKEN|ADMIN_PIN|API_KEY)/i;
const NON_SECRET_ENV_KEY_RE =
  /_(TTL|TTL_HOURS|TTL_SECONDS|EXPIRES_IN|TIMEOUT|HEADER|COOKIE_NAME)$/i;
const VITE_SECRET_NAME_RE = /^VITE_[A-Z0-9_]*(ENCRYPTION_KEY|SECRET|PRIVATE_KEY|PASSWORD|TOKEN)/;
const VITE_SRC_SECRET_RE = /\bVITE_[A-Z0-9_]*(ENCRYPTION_KEY|SECRET|PRIVATE_KEY|PASSWORD|TOKEN)\b/g;

const SECRET_PATTERNS = [
  {
    label: 'Token de GitHub real detectado',
    regex: /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,})\b/,
  },
  {
    label: 'ENCRYPTION_KEY real (64 hex) detectada',
    regex: /ENCRYPTION_KEY\s*[:=]\s*['"]?[0-9a-fA-F]{64}['"]?/,
  },
  {
    label: 'Cabecera de clave privada PEM detectada',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
];

function parseArgs(argv) {
  let rootDir = process.cwd();
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root' && argv[i + 1]) {
      rootDir = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return rootDir;
}

function toPosixRel(rootDir, fullPath) {
  return path.relative(rootDir, fullPath).replace(/\\/g, '/');
}

function collectFiles(dirPath, rootDir, result = []) {
  if (!fs.existsSync(dirPath)) {
    return result;
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) {
        continue;
      }
      collectFiles(path.join(dirPath, entry.name), rootDir, result);
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    result.push({
      fullPath,
      relPath: toPosixRel(rootDir, fullPath),
      name: entry.name,
      ext: path.extname(entry.name).toLowerCase(),
    });
  }
  return result;
}

function isPlaceholderValue(value) {
  return /^<[^>]+>$/.test(value.trim());
}

function checkForbiddenMcpConfig(rootDir, errors) {
  const localMcpPath = path.join(rootDir, '.agents', 'mcp_config.json');
  if (fs.existsSync(localMcpPath)) {
    errors.push(
      'Existe .agents/mcp_config.json dentro del proyecto. Debe vivir únicamente en ~/.gemini/config/mcp_config.json.',
    );
  }
}

function checkGitignore(rootDir, errors) {
  const gitignorePath = path.join(rootDir, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    errors.push('Falta el archivo .gitignore en la raíz del proyecto.');
    return;
  }
  const lines = fs
    .readFileSync(gitignorePath, 'utf-8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const requiredEntries = ['.env', '.agents/mcp_config.json', 'backend/data/*.json'];
  for (const entry of requiredEntries) {
    if (!lines.includes(entry)) {
      errors.push(`.gitignore debe incluir "${entry}" para proteger secretos y datos locales.`);
    }
  }
}

function checkEnvExamples(rootDir, errors) {
  const envExampleFiles = [
    '.env.docker.example',
    'backend/.env.example',
    'frontend/.env.example',
  ];

  for (const relPath of envExampleFiles) {
    const fullPath = path.join(rootDir, relPath);
    if (!fs.existsSync(fullPath)) {
      continue;
    }
    const lines = fs.readFileSync(fullPath, 'utf-8').split(/\r?\n/);
    lines.forEach((rawLine, index) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        return;
      }
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) {
        return;
      }
      const key = line.slice(0, eqIdx).trim();
      const value = line.slice(eqIdx + 1).trim();

      if (relPath === 'frontend/.env.example' && VITE_SECRET_NAME_RE.test(key)) {
        errors.push(
          `${relPath}:${index + 1} define una variable VITE_ sensible (${key}). Nunca expongas secretos al frontend.`,
        );
      }

      if (
        SENSITIVE_ENV_KEY_RE.test(key) &&
        !NON_SECRET_ENV_KEY_RE.test(key) &&
        value !== '' &&
        !isPlaceholderValue(value)
      ) {
        errors.push(
          `${relPath}:${index + 1} asigna un valor no vacío a la clave sensible "${key}". Déjala vacía o con <placeholder>.`,
        );
      }
    });
  }
}

function isExcludedFromSecretScan(relPath, name) {
  if (
    name === '.env' ||
    name === '.env.local' ||
    /^\.env\..+\.local$/.test(name) ||
    name === 'package-lock.json' ||
    relPath === 'scripts/check-push-safety.mjs'
  ) {
    return true;
  }
  if (relPath.startsWith('backend/data/') && relPath.endsWith('.json')) {
    return true;
  }
  return false;
}

function checkVersionableFiles(files, errors, warnings) {
  for (const file of files) {
    if (
      file.relPath.startsWith('docs/design-references/') &&
      BINARY_IMAGE_EXTENSIONS.has(file.ext)
    ) {
      warnings.push(
        `Imagen local de moodboard detectada (${file.relPath}): github-sync (push_files) la omitirá; mantenla local o sincronízala con git.`,
      );
      continue;
    }

    if (!TEXT_EXTENSIONS.has(file.ext)) {
      continue;
    }
    if (isExcludedFromSecretScan(file.relPath, file.name)) {
      continue;
    }

    const content = fs.readFileSync(file.fullPath, 'utf-8');
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        errors.push(`${file.relPath}: ${pattern.label}.`);
      }
    }

    if (file.relPath.startsWith('frontend/src/')) {
      const viteMatches = content.match(VITE_SRC_SECRET_RE);
      if (viteMatches && viteMatches.length > 0) {
        const unique = [...new Set(viteMatches)].join(', ');
        errors.push(
          `${file.relPath}: referencia a variable VITE_ sensible (${unique}).`,
        );
      }
    }
  }
}

function main() {
  const rootDir = parseArgs(process.argv.slice(2));
  const errors = [];
  const warnings = [];

  checkForbiddenMcpConfig(rootDir, errors);
  checkGitignore(rootDir, errors);
  checkEnvExamples(rootDir, errors);

  const files = collectFiles(rootDir, rootDir);
  checkVersionableFiles(files, errors, warnings);

  for (const warning of warnings) {
    console.warn(`[WARN] ${warning}`);
  }
  for (const error of errors) {
    console.error(`[ERROR] ${error}`);
  }

  console.log(
    `Auditoría de seguridad pre-push (${rootDir}): ${errors.length} error(es), ${warnings.length} advertencia(s).`,
  );

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main();
