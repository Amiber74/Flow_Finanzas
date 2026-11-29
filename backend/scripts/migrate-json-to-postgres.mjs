import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const backendRoot = resolve(__dirname, '..');

function loadEnvFallback(envFilePath) {
  if (!existsSync(envFilePath)) return;
  const content = readFileSync(envFilePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvFallback(join(backendRoot, '.env'));

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    console.error(
      '❌ Falta DATABASE_URL. Definilo en el entorno o en backend/.env antes de migrar.',
    );
    process.exit(1);
  }

  const dataDir = resolve(backendRoot, process.env.JSON_DB_PATH || './data');
  if (!existsSync(dataDir)) {
    console.error(`❌ No existe la carpeta de origen: ${dataDir}`);
    process.exit(1);
  }

  const jsonFiles = readdirSync(dataDir)
    .filter((name) => name.endsWith('.json'))
    .sort();

  if (jsonFiles.length === 0) {
    console.log(`ℹ️ No se encontraron archivos .json en ${dataDir}.`);
    return;
  }

  const rawSsl = (process.env.DATABASE_SSL || '').trim().toLowerCase();
  let ssl;
  if (rawSsl === 'false') {
    ssl = false;
  } else if (rawSsl === 'true') {
    ssl = { rejectUnauthorized: true };
  } else if (
    !/sslmode=/i.test(databaseUrl) &&
    (databaseUrl.includes('neon.tech') || databaseUrl.includes('render.com'))
  ) {
    ssl = { rejectUnauthorized: true };
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 15000,
    ...(ssl !== undefined ? { ssl } : {}),
  });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ff_collections (
        collection_name TEXT PRIMARY KEY,
        data JSONB NOT NULL DEFAULT '[]'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const fileName of jsonFiles) {
      const collectionName = fileName.replace(/\.json$/i, '');
      const rawContent = readFileSync(join(dataDir, fileName), 'utf8').trim();
      const parsed = rawContent ? JSON.parse(rawContent) : [];
      if (!Array.isArray(parsed)) {
        console.warn(`⚠️ Omitiendo ${fileName}: su raíz no es un array JSON.`);
        continue;
      }

      await pool.query(
        `
        INSERT INTO ff_collections (collection_name, data, updated_at)
        VALUES ($1, $2::jsonb, NOW())
        ON CONFLICT (collection_name)
        DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
        `,
        [collectionName, JSON.stringify(parsed)],
      );

      console.log(
        `✅ Colección "${collectionName}" migrada (${parsed.length} registros, cifrado AES-256-GCM preservado).`,
      );
    }

    console.log('🎉 Migración hacia Neon PostgreSQL completada sin alterar los archivos locales.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ Error durante la migración:', err);
  process.exit(1);
});
