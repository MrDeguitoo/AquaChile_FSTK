#!/usr/bin/env node
// Migration script to hash passwords and add admin role
import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aquachile_db',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
});

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Starting password migration...');

    // Get all users
    const result = await client.query('SELECT id, email, password FROM usuarios');

    for (const user of result.rows) {
      // Check if password is already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
      if (!user.password.startsWith('$2')) {
        console.log(`Hashing password for user: ${user.email}`);
        const hashedPassword = await bcrypt.hash(user.password, 10);
        await client.query(
          'UPDATE usuarios SET password = $1 WHERE id = $2',
          [hashedPassword, user.id]
        );
        console.log(`  -> Updated`);
      } else {
        console.log(`Password already hashed for user: ${user.email}`);
      }
    }

    // Add admin user if not exists
    const adminResult = await client.query(
      "SELECT * FROM usuarios WHERE email = 'admin@aquachile.cl'"
    );

    if (adminResult.rows.length === 0) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await client.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, 'admin')`,
        ['Administrador', 'admin@aquachile.cl', hashedPassword]
      );
      console.log('Admin user created');
    } else {
      console.log('Admin user already exists');
    }

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();