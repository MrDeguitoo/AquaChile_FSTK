import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const { Pool } = pg;

/**
 * Build pool configuration from environment variables (local only)
 */
function buildPoolConfig() {
  return {
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'aquachile_db',
    password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
    port: parseInt(process.env.DB_PORT) || 5432,
    max: parseInt(process.env.DB_POOL_MAX) || 20,
    idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT) || 30000,
    connectionTimeoutMillis: parseInt(process.env.DB_POOL_CONNECTION_TIMEOUT) || 5000,
  };
}

const pool = new Pool(buildPoolConfig());

// Handle pool errors
pool.on('error', (err) => {
  console.error('❌ Unexpected pool error:', err);
});

async function hashPasswords() {
  const plainPassword = '123456';
  const hash = await bcrypt.hash(plainPassword, 10);
  console.log(`🔐 Password hash for "${plainPassword}": ${hash}`);
  return hash;
}

async function runSchema(client, passwordHash) {
  console.log('📄 Reading schema.sql...');
  const schemaPath = join(__dirname, '..', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');

  // Replace hardcoded hashes with actual bcrypt hash
  const updatedSchema = schema.replace(
    /\$2a\$10\$xJwK5q9vJzqVqJ5q9vJzqO/g,
    passwordHash
  );

  console.log('🏗️  Executing schema...');
  await client.query(updatedSchema);
  console.log('✅ Schema executed successfully');
}

async function verifyData(client) {
  console.log('\n📊 Verifying seeded data...');

  const users = await client.query('SELECT id, nombre, email, rol FROM usuarios ORDER BY id');
  console.log('\n👥 Usuarios:');
  users.rows.forEach(u => console.log(`  - ${u.nombre} (${u.email}) [${u.rol}]`));

  const ofertas = await client.query('SELECT id, cargo, publicada FROM ofertas ORDER BY id');
  console.log('\n💼 Ofertas:');
  ofertas.rows.forEach(o => console.log(`  - ${o.cargo} [${o.publicada ? 'Publicada' : 'Borrador'}]`));

  const candidatos = await client.query('SELECT id, nombre, rut, estado FROM candidatos ORDER BY id');
  console.log('\n👤 Candidatos:');
  candidatos.rows.forEach(c => console.log(`  - ${c.nombre} (${c.rut}) [${c.estado}]`));

  const solicitudes = await client.query('SELECT id, cargo_postulado, estado FROM solicitudes ORDER BY id');
  console.log('\n📋 Solicitudes:');
  solicitudes.rows.forEach(s => console.log(`  - ${s.cargo_postulado} [${s.estado}]`));

  const postulaciones = await client.query('SELECT id, oferta_id, nombre, estado FROM postulaciones ORDER BY id');
  console.log('\n📝 Postulaciones:');
  postulaciones.rows.forEach(p => console.log(`  - ${p.nombre} (Oferta #${p.oferta_id}) [${p.estado}]`));

  const evaluaciones = await client.query('SELECT id, solicitud_id, resultado FROM evaluaciones ORDER BY id');
  console.log('\n🧪 Evaluaciones:');
  if (evaluaciones.rows.length === 0) {
    console.log('  (ninguna)');
  } else {
    evaluaciones.rows.forEach(e => console.log(`  - Solicitud #${e.solicitud_id}: ${e.resultado}`));
  }
}

async function testConnection() {
  console.log('🔍 Testing database connection...');
  console.log(`🔗 Using local PostgreSQL: ${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`);
  const client = await pool.connect();
  try {
    const result = await client.query('SELECT version()');
    console.log(`✅ Connected to: ${result.rows[0].version.split(' ')[0]} ${result.rows[0].version.split(' ')[1]}`);
    return client;
  } catch (err) {
    console.error('❌ Connection failed:', err.message);
    throw err;
  }
}

async function setup() {
  let client;
  const startTime = Date.now();

  try {
    console.log('🚀 AquaChile Database Setup');
    console.log('============================\n');

    client = await testConnection();

    const passwordHash = await hashPasswords();

    await runSchema(client, passwordHash);

    await verifyData(client);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n🎉 Setup completed successfully in ${duration}s`);

  } catch (err) {
    console.error('\n❌ Setup failed:', err);
    process.exit(1);
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

// Run if executed directly
setup().catch(() => process.exit(1));

export { pool, buildPoolConfig };