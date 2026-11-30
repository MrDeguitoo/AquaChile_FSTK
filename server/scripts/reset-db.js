import pg from 'pg';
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

pool.on('error', (err) => {
  console.error('❌ Unexpected pool error:', err);
});

// Tables in dependency order (children first for CASCADE drops)
const TABLES = [
  'evaluaciones',
  'solicitudes',
  'postulaciones',
  'candidatos',
  'ofertas',
  'usuarios'
];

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

async function dropTables(client) {
  console.log('\n🗑️  Dropping existing tables...');

  for (const table of TABLES) {
    try {
      await client.query(`DROP TABLE IF EXISTS ${table} CASCADE`);
      console.log(`  ✓ Dropped ${table}`);
    } catch (err) {
      console.warn(`  ⚠ Could not drop ${table}: ${err.message}`);
    }
  }

  console.log('✅ All tables dropped');
}

async function verifyClean(client) {
  const result = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_type = 'BASE TABLE'
  `);

  if (result.rows.length === 0) {
    console.log('✅ Database is clean (no tables)');
  } else {
    console.log('\n📋 Remaining tables:');
    result.rows.forEach(row => console.log(`  - ${row.table_name}`));
  }
}

async function reset() {
  let client;
  const startTime = Date.now();

  try {
    console.log('🔄 AquaChile Database Reset');
    console.log('============================\n');
    console.log('⚠️  WARNING: This will DELETE ALL DATA in the database!');
    console.log('');

    client = await testConnection();

    await dropTables(client);

    await verifyClean(client);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n🎉 Reset completed successfully in ${duration}s`);
    console.log('\n💡 Run "npm run db:setup" to recreate schema and seed data');

  } catch (err) {
    console.error('\n❌ Reset failed:', err);
    process.exit(1);
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

// Run if executed directly
reset().catch(() => process.exit(1));

export { pool, buildPoolConfig };