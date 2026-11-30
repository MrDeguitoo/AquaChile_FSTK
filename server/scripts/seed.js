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

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aquachile_db',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
});

async function hashPasswords() {
  const plainPassword = '123456';
  const hash = await bcrypt.hash(plainPassword, 10);
  console.log(`Password hash for "${plainPassword}": ${hash}`);
  return hash;
}

async function seed() {
  const client = await pool.connect();

  try {
    console.log('🌱 Iniciando seed de base de datos...');

    const passwordHash = await hashPasswords();

    // Ejecutar schema.sql
    const schemaPath = join(__dirname, '..', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    // Reemplazar hashes hardcodeados con el hash real
    const updatedSchema = schema.replace(
      /\$2a\$10\$xJwK5q9vJzqVqJ5q9vJzqO/g,
      passwordHash
    );

    await client.query(updatedSchema);
    console.log('✅ Schema aplicado y datos insertados');

    // Verificar datos
    const users = await client.query('SELECT id, nombre, email, rol FROM usuarios');
    console.log('\n👥 Usuarios creados:');
    users.rows.forEach(u => console.log(`  - ${u.nombre} (${u.email}) [${u.rol}]`));

    const ofertas = await client.query('SELECT id, cargo, publicada FROM ofertas');
    console.log('\n💼 Ofertas creadas:');
    ofertas.rows.forEach(o => console.log(`  - ${o.cargo} [${o.publicada ? 'Publicada' : 'Borrador'}]`));

    const candidatos = await client.query('SELECT id, nombre, rut FROM candidatos');
    console.log('\n👤 Candidatos creados:');
    candidatos.rows.forEach(c => console.log(`  - ${c.nombre} (${c.rut})`));

    console.log('\n✅ Seed completado exitosamente');

  } catch (err) {
    console.error('❌ Error en seed:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(() => process.exit(1));