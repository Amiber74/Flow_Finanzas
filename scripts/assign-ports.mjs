import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_RANGES = {
  frontend: { min: 8080, max: 8999, description: 'Puerto host del frontend en Docker (Nginx)' },
  backend: { min: 3000, max: 3999, description: 'Puerto host de la API backend' },
  frontendDev: { min: 5173, max: 5999, description: 'Puerto local de desarrollo (Vite)' },
  db: { min: 5432, max: 5599, description: 'Puerto host opcional para base de datos' },
};

const LOCAL_PORT_ENV_KEYS = new Set([
  'PORT',
  'BACKEND_PORT',
  'FRONTEND_PORT',
  'VITE_PORT',
  'DB_PORT',
  'REDIS_PORT',
  'APP_PORT',
  'HOST_PORT',
]);

const IGNORED_SCAN_DIRS = new Set(['template', 'skills', 'node_modules', '.git']);

function normalizeExecPath(targetPath) {
  const resolved = path.resolve(targetPath);
  let real = resolved;
  try {
    real = fs.realpathSync.native ? fs.realpathSync.native(resolved) : fs.realpathSync(resolved);
  } catch {
    real = resolved;
  }
  return process.platform === 'win32' ? real.toLowerCase() : real;
}

export function isMainModule(importMetaUrl) {
  if (!process.argv[1]) return false;
  return normalizeExecPath(fileURLToPath(importMetaUrl)) === normalizeExecPath(process.argv[1]);
}

export function slugifyProjectName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('El nombre del proyecto no puede estar vacío.');
  }

  const normalized = name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalized || !/^[a-z0-9]/.test(normalized)) {
    throw new Error(
      `El nombre "${name}" no genera un slug válido (debe empezar con letra o número).`,
    );
  }

  return normalized;
}

export function formatAppName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    return 'App';
  }
  const spaced = name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return spaced
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (word.length > 1 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function findRegistryPath(startDir = process.cwd(), explicitPath = undefined) {
  if (explicitPath) {
    const resolved = path.resolve(explicitPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`No se encontró el archivo de puertos especificado: ${resolved}`);
    }
    return resolved;
  }

  let current = path.resolve(startDir);
  while (true) {
    const candidate = path.join(current, 'ports.json');
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  throw new Error(
    `No se encontró "ports.json" buscando desde "${path.resolve(startDir)}" hacia arriba. Usá --registry <ruta> o crealo en la raíz del workspace.`,
  );
}

export function loadRegistry(registryPath) {
  const raw = fs.readFileSync(registryPath, 'utf-8');
  const parsed = JSON.parse(raw);

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Formato inválido en ${registryPath}: se esperaba un objeto JSON.`);
  }

  const ranges = { ...DEFAULT_RANGES, ...(parsed.ranges || {}) };
  const reservedPorts = Array.isArray(parsed.reservedPorts)
    ? parsed.reservedPorts.map((p) => Number(p)).filter((p) => Number.isInteger(p) && p > 0)
    : [];
  const projects =
    parsed.projects && typeof parsed.projects === 'object' && !Array.isArray(parsed.projects)
      ? parsed.projects
      : {};

  return {
    version: parsed.version ?? 1,
    description:
      parsed.description ??
      'Registro centralizado de puertos para proyectos en Antigravity.',
    ranges,
    reservedPorts,
    projects,
  };
}

export function saveRegistryAtomic(registryPath, registry) {
  const dir = path.dirname(registryPath);
  const tmpPath = path.join(
    dir,
    `${path.basename(registryPath)}.${process.pid}.${Date.now()}.tmp`,
  );
  const serialized = `${JSON.stringify(registry, null, 2)}\n`;

  try {
    fs.writeFileSync(tmpPath, serialized, 'utf-8');
    fs.renameSync(tmpPath, registryPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {
      // Ignorar fallo al limpiar temporal
    }
    throw err;
  }
}

export function parseEnvText(content) {
  const result = new Map();
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const match = trimmed.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;

    const key = match[1];
    let value = match[2].trim();

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }

    result.set(key, value);
  }

  return result;
}

function readEnvFileIfExists(filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return new Map();
  }
  return parseEnvText(fs.readFileSync(filePath, 'utf-8'));
}

function resolveComposePortToken(token, rootEnvMap) {
  const clean = token.trim().replace(/^["']|["']$/g, '');
  if (/^\d+$/.test(clean)) {
    const port = Number(clean);
    return port >= 1 && port <= 65535 ? port : null;
  }

  const varMatch = clean.match(/^\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}$/);
  if (varMatch) {
    const [, varName, defaultVal] = varMatch;
    const resolved = rootEnvMap.get(varName) ?? defaultVal;
    if (resolved && /^\d+$/.test(resolved.trim())) {
      const port = Number(resolved.trim());
      return port >= 1 && port <= 65535 ? port : null;
    }
  }

  return null;
}

function extractComposeHostPorts(composeContent, rootEnvMap) {
  const found = [];
  const lines = composeContent.split(/\r?\n/);
  let inPorts = false;
  let portsIndent = -1;

  for (const rawLine of lines) {
    const noComment = rawLine.replace(/#.*$/, '');
    if (!noComment.trim()) continue;

    const indent = noComment.search(/\S/);
    const trimmed = noComment.trim();

    if (/^ports\s*:\s*$/.test(trimmed)) {
      inPorts = true;
      portsIndent = indent;
      continue;
    }

    if (inPorts) {
      if (indent <= portsIndent && !trimmed.startsWith('-')) {
        inPorts = false;
      } else if (trimmed.startsWith('-')) {
        const entry = trimmed.slice(1).trim().replace(/^["']|["']$/g, '');
        // Formatos soportados: "HOST:CONTAINER", "IP:HOST:CONTAINER", "HOST:CONTAINER/tcp"
        const withoutProto = entry.replace(/\/(tcp|udp)$/i, '');
        const parts = withoutProto.split(':');
        if (parts.length >= 2) {
          // El último elemento es el puerto del contenedor; el penúltimo es el host port
          const hostToken = parts[parts.length - 2];
          const port = resolveComposePortToken(hostToken, rootEnvMap);
          if (port !== null) {
            found.push({ port, raw: entry });
          }
        }
        continue;
      } else if (!/^\s*-/.test(rawLine) && indent <= portsIndent) {
        inPorts = false;
      }
    }
  }

  return found;
}

export function scanSingleProjectDirPorts(projectDir) {
  const hits = [];
  const rootEnvPath = path.join(projectDir, '.env');
  const rootEnvExamplePath = path.join(projectDir, '.env.docker.example');
  const hasRootEnv = fs.existsSync(rootEnvPath);

  const rootEnvMap = hasRootEnv
    ? readEnvFileIfExists(rootEnvPath)
    : readEnvFileIfExists(rootEnvExamplePath);

  const envSources = [
    { rel: hasRootEnv ? '.env' : '.env.docker.example', map: rootEnvMap },
    { rel: path.join('backend', '.env'), map: readEnvFileIfExists(path.join(projectDir, 'backend', '.env')) },
    { rel: path.join('frontend', '.env'), map: readEnvFileIfExists(path.join(projectDir, 'frontend', '.env')) },
  ];

  for (const src of envSources) {
    for (const [key, val] of src.map.entries()) {
      if (!LOCAL_PORT_ENV_KEYS.has(key)) continue;
      if (!/^\d+$/.test(val.trim())) continue;
      const port = Number(val.trim());
      if (port >= 1 && port <= 65535) {
        hits.push({ port, source: src.rel, key });
      }
    }
  }

  for (const composeName of ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml']) {
    const composePath = path.join(projectDir, composeName);
    if (!fs.existsSync(composePath) || !fs.statSync(composePath).isFile()) continue;
    const content = fs.readFileSync(composePath, 'utf-8');
    const composePorts = extractComposeHostPorts(content, rootEnvMap);
    for (const item of composePorts) {
      hits.push({ port: item.port, source: composeName, key: `ports:${item.raw}` });
    }
  }

  return hits;
}

export function scanWorkspaceProjectPorts(workspaceDir, excludeProjectName = undefined) {
  const entries = fs.readdirSync(workspaceDir, { withFileTypes: true });
  const results = new Map();
  const excludedLower = excludeProjectName ? excludeProjectName.toLowerCase() : null;

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.')) continue;
    const nameLower = entry.name.toLowerCase();
    if (IGNORED_SCAN_DIRS.has(nameLower)) continue;
    if (excludedLower && nameLower === excludedLower) continue;

    const projectDir = path.join(workspaceDir, entry.name);
    const hits = scanSingleProjectDirPorts(projectDir);
    if (hits.length > 0) {
      results.set(entry.name, hits);
    }
  }

  return results;
}

function tryBindAddress(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    let settled = false;

    const finish = (free, reason = undefined) => {
      if (settled) return;
      settled = true;
      try {
        server.close();
      } catch {
        // Ignorar error al cerrar
      }
      resolve({ free, reason });
    };

    server.unref();
    server.once('error', (err) => {
      const code = err && typeof err === 'object' ? err.code : undefined;
      if (code === 'EADDRINUSE' || code === 'EACCES') {
        finish(false, code);
      } else {
        // EAFNOSUPPORT, EADDRNOTAVAIL, EPROTONOSUPPORT, EPERM -> no abortar
        finish(true, code);
      }
    });

    server.once('listening', () => {
      finish(true);
    });

    try {
      server.listen({ port, host, exclusive: true });
    } catch (err) {
      const code = err && typeof err === 'object' ? err.code : undefined;
      if (code === 'EADDRINUSE' || code === 'EACCES') {
        finish(false, code);
      } else {
        finish(true, code);
      }
    }
  });
}

export async function isPortFreeOnHost(port) {
  const ipv4 = await tryBindAddress(port, '127.0.0.1');
  if (!ipv4.free) return false;
  const ipv6 = await tryBindAddress(port, '::');
  return ipv6.free;
}

function findProjectKey(projects, targetName) {
  if (projects[targetName]) return targetName;
  const targetLower = targetName.toLowerCase();
  return Object.keys(projects).find((key) => key.toLowerCase() === targetLower);
}

export async function allocatePorts({
  registry,
  workspaceDir,
  projectName,
  includeDb = false,
  requested = {},
  checkOs = true,
  force = false,
}) {
  const existingKey = findProjectKey(registry.projects, projectName);
  const existingPorts = existingKey ? registry.projects[existingKey].ports || {} : {};

  // Puertos ocupados por otros proyectos registrados, reservados o escaneados en disco
  const usedByOthers = new Set(registry.reservedPorts || []);
  const portOwners = new Map();

  for (const p of registry.reservedPorts || []) {
    portOwners.set(p, 'reservedPorts');
  }

  for (const [otherName, projectInfo] of Object.entries(registry.projects || {})) {
    if (existingKey && otherName === existingKey) continue;
    for (const [role, val] of Object.entries(projectInfo?.ports || {})) {
      const num = Number(val);
      if (Number.isInteger(num) && num > 0) {
        usedByOthers.add(num);
        if (!portOwners.has(num)) {
          portOwners.set(num, `${otherName} (${role})`);
        }
      }
    }
  }

  const siblingScan = scanWorkspaceProjectPorts(workspaceDir, existingKey || projectName);
  for (const [dirName, hits] of siblingScan.entries()) {
    for (const hit of hits) {
      usedByOthers.add(hit.port);
      if (!portOwners.has(hit.port)) {
        portOwners.set(hit.port, `${dirName}/${hit.source} (${hit.key})`);
      }
    }
  }

  const needDb =
    Boolean(includeDb) ||
    requested.db !== undefined ||
    (!force && existingPorts.db !== undefined);

  const roles = ['frontend', 'backend', 'frontendDev'];
  if (needDb) roles.push('db');

  const allocated = {};
  const usedInCurrentProject = new Set();

  for (const role of roles) {
    const range = registry.ranges?.[role] || DEFAULT_RANGES[role];
    if (!range || !Number.isInteger(range.min) || !Number.isInteger(range.max)) {
      throw new Error(`Rango inválido o faltante en ports.json para el rol "${role}".`);
    }

    const explicitPort = requested[role];
    if (explicitPort !== undefined) {
      const parsedPort = Number(explicitPort);
      if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
        throw new Error(`Puerto inválido para "${role}": ${explicitPort}`);
      }
      if (usedByOthers.has(parsedPort)) {
        throw new Error(
          `El puerto ${parsedPort} (${role}) ya está asignado o usado por ${portOwners.get(parsedPort)}.`,
        );
      }
      if (usedInCurrentProject.has(parsedPort)) {
        throw new Error(
          `El puerto ${parsedPort} fue asignado a más de un rol en el mismo proyecto.`,
        );
      }
      if (checkOs && !(await isPortFreeOnHost(parsedPort))) {
        throw new Error(
          `El puerto ${parsedPort} (${role}) está ocupado actualmente en el host. Cerrá el proceso que lo usa o pasá --no-os-check si pertenece a este proyecto.`,
        );
      }
      allocated[role] = parsedPort;
      usedInCurrentProject.add(parsedPort);
      continue;
    }

    if (!force && existingPorts[role] !== undefined) {
      const currentPort = Number(existingPorts[role]);
      if (
        Number.isInteger(currentPort) &&
        currentPort >= 1 &&
        currentPort <= 65535 &&
        !usedByOthers.has(currentPort) &&
        !usedInCurrentProject.has(currentPort)
      ) {
        allocated[role] = currentPort;
        usedInCurrentProject.add(currentPort);
        continue;
      }
    }

    let chosen = null;
    for (let candidate = range.min; candidate <= range.max; candidate += 1) {
      if (usedByOthers.has(candidate) || usedInCurrentProject.has(candidate)) {
        continue;
      }
      if (checkOs && !(await isPortFreeOnHost(candidate))) {
        continue;
      }
      chosen = candidate;
      break;
    }

    if (chosen === null) {
      throw new Error(
        `No hay puertos libres disponibles para "${role}" en el rango ${range.min}-${range.max}.`,
      );
    }

    allocated[role] = chosen;
    usedInCurrentProject.add(chosen);
  }

  return allocated;
}

function formatEnvValue(value) {
  const str = String(value);
  if (str === '') return '';
  if (/[\r\n#]/.test(str) || /^\s|\s$/.test(str)) {
    return JSON.stringify(str);
  }
  return str;
}

export function upsertEnvFile(
  filePath,
  entries,
  {
    defaultsOnlyKeys = [],
    placeholderDefaults = {},
    seedFromPath = undefined,
    dryRun = false,
  } = {},
) {
  const defaultsSet = new Set(defaultsOnlyKeys);
  let baseContent = '';

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    baseContent = fs.readFileSync(filePath, 'utf-8');
  } else if (seedFromPath && fs.existsSync(seedFromPath) && fs.statSync(seedFromPath).isFile()) {
    baseContent = fs.readFileSync(seedFromPath, 'utf-8');
  }

  const eol = baseContent.includes('\r\n') ? '\r\n' : '\n';
  const rawLines = baseContent ? baseContent.split(/\r?\n/) : [];
  // Quitar la línea vacía final generada por split si el archivo termina en salto de línea
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
    rawLines.pop();
  }

  const seenKeys = new Set();
  const updatedLines = rawLines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return line;
    }

    const match = line.match(/^(\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=)(.*)$/);
    if (!match) {
      return line;
    }

    const [, prefix, key, rest] = match;
    if (!(key in entries)) {
      return line;
    }

    seenKeys.add(key);
    if (defaultsSet.has(key)) {
      const currentVal = rest.trim().replace(/^["']|["']$/g, '');
      const placeholder = placeholderDefaults[key];
      if (currentVal !== '' && (placeholder === undefined || currentVal !== placeholder)) {
        return line;
      }
    }

    return `${prefix}${formatEnvValue(entries[key])}`;
  });

  for (const [key, value] of Object.entries(entries)) {
    if (seenKeys.has(key)) continue;
    updatedLines.push(`${key}=${formatEnvValue(value)}`);
  }

  const finalContent = `${updatedLines.join(eol)}${eol}`;
  if (!dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, finalContent, 'utf-8');
  }

  return finalContent;
}

function replaceIfPresent(filePath, replacements, dryRun = false) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return false;
  }
  const original = fs.readFileSync(filePath, 'utf-8');
  let next = original;

  for (const [search, replaceWith] of replacements) {
    if (search instanceof RegExp) {
      next = next.replace(search, replaceWith);
    } else if (next.includes(search)) {
      next = next.split(search).join(replaceWith);
    }
  }

  if (next === original) {
    return false;
  }

  if (!dryRun) {
    fs.writeFileSync(filePath, next, 'utf-8');
  }
  return true;
}

function escapeSingleQuotedTs(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function escapeHtmlText(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveProjectEncryptionKey(rootEnvPath, backendEnvPath) {
  const rootKey = readEnvFileIfExists(rootEnvPath).get('ENCRYPTION_KEY')?.trim();
  if (rootKey) {
    return rootKey;
  }
  const backendKey = readEnvFileIfExists(backendEnvPath).get('ENCRYPTION_KEY')?.trim();
  if (backendKey) {
    return backendKey;
  }
  return crypto.randomBytes(32).toString('hex');
}

export function applyProjectConfig(
  projectDir,
  {
    projectName,
    slug,
    appName,
    ports,
    updateMetadata = true,
    explicitAppName = false,
    dryRun = false,
  },
) {
  const modifiedFiles = [];
  const dockerDefaultsOnly = explicitAppName
    ? ['DB_DRIVER', 'SWAGGER_ENABLED']
    : ['DB_DRIVER', 'SWAGGER_ENABLED', 'VITE_APP_NAME'];
  const frontendDefaultsOnly = explicitAppName ? [] : ['VITE_APP_NAME'];
  const placeholderDefaults = { VITE_APP_NAME: 'Template App' };

  const dockerExamplePath = path.join(projectDir, '.env.docker.example');
  const rootEnvPath = path.join(projectDir, '.env');
  const backendDir = path.join(projectDir, 'backend');
  const backendEnvPath = path.join(backendDir, '.env');
  const encryptionKey = resolveProjectEncryptionKey(rootEnvPath, backendEnvPath);

  const dockerEntries = {
    COMPOSE_PROJECT_NAME: slug,
    FRONTEND_PORT: String(ports.frontend),
    BACKEND_PORT: String(ports.backend),
    CORS_ORIGIN: `http://localhost:${ports.frontend}`,
    DB_DRIVER: 'json',
    SWAGGER_ENABLED: 'false',
    VITE_APP_NAME: appName,
  };
  if (ports.db !== undefined) {
    dockerEntries.DB_PORT = String(ports.db);
  }

  upsertEnvFile(
    rootEnvPath,
    { ...dockerEntries, ENCRYPTION_KEY: encryptionKey },
    {
      defaultsOnlyKeys: [...dockerDefaultsOnly, 'ENCRYPTION_KEY'],
      placeholderDefaults,
      seedFromPath: dockerExamplePath,
      dryRun,
    },
  );
  modifiedFiles.push('.env');

  if (fs.existsSync(dockerExamplePath)) {
    upsertEnvFile(dockerExamplePath, dockerEntries, {
      defaultsOnlyKeys: dockerDefaultsOnly,
      placeholderDefaults,
      dryRun,
    });
    modifiedFiles.push('.env.docker.example');
  }

  if (fs.existsSync(backendDir)) {
    const backendExamplePath = path.join(backendDir, '.env.example');
    const backendEntries = {
      PORT: String(ports.backend),
      CORS_ORIGIN: `http://localhost:${ports.frontendDev}`,
    };
    if (ports.db !== undefined) {
      backendEntries.DB_PORT = String(ports.db);
    }

    upsertEnvFile(
      backendEnvPath,
      { ...backendEntries, ENCRYPTION_KEY: encryptionKey },
      {
        defaultsOnlyKeys: ['ENCRYPTION_KEY'],
        seedFromPath: backendExamplePath,
        dryRun,
      },
    );
    modifiedFiles.push('backend/.env');

    if (fs.existsSync(backendExamplePath)) {
      upsertEnvFile(backendExamplePath, backendEntries, { dryRun });
      modifiedFiles.push('backend/.env.example');
    }
  }

  const frontendDir = path.join(projectDir, 'frontend');
  if (fs.existsSync(frontendDir)) {
    const frontendExamplePath = path.join(frontendDir, '.env.example');
    const frontendEnvPath = path.join(frontendDir, '.env');
    const frontendEntries = {
      VITE_API_URL: `http://localhost:${ports.backend}`,
      VITE_PORT: String(ports.frontendDev),
      VITE_APP_NAME: appName,
    };

    upsertEnvFile(frontendEnvPath, frontendEntries, {
      defaultsOnlyKeys: frontendDefaultsOnly,
      placeholderDefaults,
      seedFromPath: frontendExamplePath,
      dryRun,
    });
    modifiedFiles.push('frontend/.env');

    if (fs.existsSync(frontendExamplePath)) {
      upsertEnvFile(frontendExamplePath, frontendEntries, {
        defaultsOnlyKeys: frontendDefaultsOnly,
        placeholderDefaults,
        dryRun,
      });
      modifiedFiles.push('frontend/.env.example');
    }
  }

  if (updateMetadata) {
    const safeTsAppName = escapeSingleQuotedTs(appName);
    const safeHtmlTitle = escapeHtmlText(appName);

    if (
      replaceIfPresent(
        path.join(projectDir, 'backend', 'package.json'),
        [['"name": "template-backend"', `"name": "${slug}-backend"`]],
        dryRun,
      )
    ) {
      modifiedFiles.push('backend/package.json');
    }

    if (
      replaceIfPresent(
        path.join(projectDir, 'frontend', 'package.json'),
        [['"name": "template-frontend"', `"name": "${slug}-frontend"`]],
        dryRun,
      )
    ) {
      modifiedFiles.push('frontend/package.json');
    }

    if (
      replaceIfPresent(
        path.join(projectDir, 'backend', 'src', 'health', 'health.service.ts'),
        [["'template-backend'", `'${slug}-backend'`]],
        dryRun,
      )
    ) {
      modifiedFiles.push('backend/src/health/health.service.ts');
    }

    if (
      replaceIfPresent(
        path.join(projectDir, 'backend', 'src', 'health', 'health.controller.spec.ts'),
        [["'template-backend'", `'${slug}-backend'`]],
        dryRun,
      )
    ) {
      modifiedFiles.push('backend/src/health/health.controller.spec.ts');
    }

    if (
      replaceIfPresent(
        path.join(projectDir, 'backend', 'src', 'main.ts'),
        [
          ["'Project Template API'", `'${safeTsAppName} API'`],
          [
            "Number(configService.get<string>('PORT') || 3000)",
            `Number(configService.get<string>('PORT') || ${ports.backend})`,
          ],
        ],
        dryRun,
      )
    ) {
      modifiedFiles.push('backend/src/main.ts');
    }

    if (
      replaceIfPresent(
        path.join(projectDir, 'frontend', 'index.html'),
        [['<title>Template App</title>', `<title>${safeHtmlTitle}</title>`]],
        dryRun,
      )
    ) {
      modifiedFiles.push('frontend/index.html');
    }
  }

  return modifiedFiles;
}

export function registerProjectInRegistry(
  registry,
  { projectName, slug, appName, ports, mode = 'docker-compose' },
) {
  const existingKey = findProjectKey(registry.projects, projectName);
  const key = existingKey || projectName;
  const previous = registry.projects[key] || {};

  registry.projects[key] = {
    ...previous,
    slug,
    appName,
    mode: previous.mode || mode,
    ports,
    updatedAt: new Date().toISOString(),
  };

  return key;
}

export function parsePortArg(value, flagName) {
  if (value === undefined || !/^\d+$/.test(String(value))) {
    throw new Error(`El argumento ${flagName} requiere un número de puerto entero válido.`);
  }
  const num = Number(value);
  if (num < 1 || num > 65535) {
    throw new Error(`Puerto fuera de rango (1-65535) en ${flagName}: ${value}`);
  }
  return num;
}

function parseCliArgs(argv) {
  const opts = {
    withDb: false,
    force: false,
    dryRun: false,
    checkOs: true,
    allowTemplate: false,
    help: false,
    requested: {},
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--with-db') {
      opts.withDb = true;
    } else if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--no-os-check') {
      opts.checkOs = false;
    } else if (arg === '--allow-template') {
      opts.allowTemplate = true;
    } else if (arg === '--project') {
      opts.project = argv[++i];
    } else if (arg === '--app-name' || arg === '--name') {
      opts.appName = argv[++i];
    } else if (arg === '--registry') {
      opts.registry = argv[++i];
    } else if (arg === '--frontend-port') {
      opts.requested.frontend = parsePortArg(argv[++i], '--frontend-port');
    } else if (arg === '--backend-port') {
      opts.requested.backend = parsePortArg(argv[++i], '--backend-port');
    } else if (arg === '--dev-port') {
      opts.requested.frontendDev = parsePortArg(argv[++i], '--dev-port');
    } else if (arg === '--db-port') {
      opts.requested.db = parsePortArg(argv[++i], '--db-port');
    } else {
      throw new Error(`Opción desconocida: ${arg}. Usá --help para ver las opciones.`);
    }
  }

  return opts;
}

function printHelp() {
  console.log(`Uso: node scripts/assign-ports.mjs [opciones]

Asigna automáticamente puertos libres desde ../ports.json al proyecto actual
(ideal cuando copiaste la carpeta Template manualmente).

Opciones:
  --project <nombre>       Nombre del proyecto en ports.json (default: carpeta actual)
  --app-name <título>      Nombre visible de la app (alias: --name)
  --with-db                Asigna también un puerto para base de datos
  --force                  Fuerza la reasignación de puertos aunque ya esté registrado
  --dry-run                Muestra los puertos que se asignarían sin modificar archivos
  --no-os-check            No verifica puertos ocupados en vivo en el sistema operativo
  --registry <ruta>        Ruta explícita al archivo ports.json
  --frontend-port <n>      Puerto explícito para frontend Docker
  --backend-port <n>       Puerto explícito para backend
  --dev-port <n>           Puerto explícito para Vite dev server
  --db-port <n>            Puerto explícito para base de datos
  --allow-template         Permite ejecutar dentro de la carpeta Template
  -h, --help               Muestra esta ayuda`);
}

async function runLocalCli() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const projectDir = process.cwd();
  const dirName = path.basename(projectDir);

  if (dirName.toLowerCase() === 'template' && !opts.allowTemplate) {
    throw new Error(
      'Por seguridad, no se ejecuta assign-ports.mjs dentro de la carpeta base "Template".\n' +
        'Creá un proyecto nuevo desde la raíz con:\n' +
        '  node ports-manager.mjs create MiProyecto\n' +
        'O copiá Template a una carpeta nueva y ejecutá este script dentro de esa copia.',
    );
  }

  const projectName = opts.project || dirName;
  const slug = slugifyProjectName(projectName);
  const appName = opts.appName ? opts.appName.trim() : formatAppName(projectName);
  const registryPath = findRegistryPath(projectDir, opts.registry);
  const workspaceDir = path.dirname(registryPath);
  const registry = loadRegistry(registryPath);

  const ports = await allocatePorts({
    registry,
    workspaceDir,
    projectName,
    includeDb: opts.withDb,
    requested: opts.requested,
    checkOs: opts.checkOs,
    force: opts.force,
  });

  const modifiedFiles = applyProjectConfig(projectDir, {
    projectName,
    slug,
    appName,
    ports,
    updateMetadata: true,
    explicitAppName: Boolean(opts.appName),
    dryRun: opts.dryRun,
  });

  if (!opts.dryRun) {
    registerProjectInRegistry(registry, { projectName, slug, appName, ports });
    saveRegistryAtomic(registryPath, registry);
  }

  const prefix = opts.dryRun ? '[DRY-RUN] ' : '';
  console.log(`\n${prefix}Puertos asignados para "${projectName}" (${slug})`);
  console.log(`Registro: ${registryPath}`);
  console.log(`  - Frontend Docker : http://localhost:${ports.frontend}  (FRONTEND_PORT=${ports.frontend})`);
  console.log(`  - Backend API     : http://localhost:${ports.backend}   (BACKEND_PORT=${ports.backend})`);
  console.log(`  - Vite Dev Server : http://localhost:${ports.frontendDev} (VITE_PORT=${ports.frontendDev})`);
  if (ports.db !== undefined) {
    console.log(`  - Base de Datos   : localhost:${ports.db}         (DB_PORT=${ports.db})`);
  }
  console.log(`Archivos actualizados: ${modifiedFiles.join(', ')}`);
  console.log(`\nPara levantar con Docker en simultáneo con otros proyectos:`);
  console.log(`  docker compose up --build -d\n`);
}

if (isMainModule(import.meta.url)) {
  runLocalCli().catch((err) => {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
