import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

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
    max: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };
}

const pool = new Pool(buildPoolConfig());

async function testConnection() {
  console.log('🔍 Testing database connection...');
  console.log(`🔗 Using local PostgreSQL: ${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`);
  const client = await pool.connect();
  try {
    const result = await client.query('SELECT version(), current_database(), current_user');
    console.log(`✅ Connected successfully!`);
    console.log(`   Database: ${result.rows[0].current_database}`);
    console.log(`   User: ${result.rows[0].current_user}`);
    console.log(`   Version: ${result.rows[0].version.split(' ')[0]} ${result.rows[0].version.split(' ')[1]}`);
    return true;
  } catch (err) {
    console.error('❌ Connection failed:', err.message);
    return false;
  } finally {
    client.release();
    await pool.end();
  }
}

testConnection()
  .then(success => process.exit(success ? 0 : 1))
  .catch(() => process.exit(1));