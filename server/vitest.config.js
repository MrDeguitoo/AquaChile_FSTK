import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
    env: {
      JWT_SECRET: 'test-jwt-secret-key-for-testing-only-32chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-for-testing-only-32chars',
      NODE_ENV: 'test',
      DB_HOST: 'localhost',
      DB_USER: 'postgres',
      DB_PASSWORD: 'aquachile_secure_pass',
      DB_NAME: 'aquachile_db',
      DB_PORT: 5432,
      FRONTEND_URL: 'http://localhost:5173'
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',
      include: ['src/**/*.js'],
      exclude: ['src/**/*.test.js'],
      thresholds: {
        lines: 85
      }
    }
  }
});