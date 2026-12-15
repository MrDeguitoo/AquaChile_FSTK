import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

let pool = null;

function getConfig() {
  const JWT_SECRET = process.env.JWT_SECRET;
  const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
  const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL || '15m';
  const REFRESH_TTL = process.env.REFRESH_TOKEN_TTL || '7d';

  if (!JWT_SECRET || !REFRESH_SECRET) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set in environment variables');
  }

  return { JWT_SECRET, REFRESH_SECRET, ACCESS_TTL, REFRESH_TTL };
}

export function setPool(pgPool) {
  pool = pgPool;
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function generateAccessToken(user) {
  const { JWT_SECRET, ACCESS_TTL } = getConfig();
  return jwt.sign(
    { sub: user.id, email: user.email, rol: user.rol, nombre: user.nombre },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL }
  );
}

import { randomUUID } from 'crypto';

export function generateRefreshToken(userId) {
  const { REFRESH_SECRET, REFRESH_TTL } = getConfig();
  return jwt.sign(
    { sub: userId, type: 'refresh', jti: randomUUID() },
    REFRESH_SECRET,
    { expiresIn: REFRESH_TTL }
  );
}

export async function storeRefreshToken(userId, token) {
  if (!pool) throw new Error('Database pool not initialized. Call setPool() first.');

  const tokenHash = await bcrypt.hash(token, 10);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );
}

export async function verifyAccessToken(token) {
  const { JWT_SECRET } = getConfig();
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token) {
  const { REFRESH_SECRET } = getConfig();
  try {
    const payload = jwt.verify(token, REFRESH_SECRET);
    if (payload.type !== 'refresh') return null;

    if (!pool) throw new Error('Database pool not initialized. Call setPool() first.');

    // Verify in DB that it's not revoked
    const result = await pool.query(
      `SELECT user_id, token_hash FROM refresh_tokens WHERE user_id = $1 AND revoked = false AND expires_at > NOW()`,
      [payload.sub]
    );
    if (result.rows.length === 0) return null;

    // Verify hash
    const stored = result.rows[0];
    const valid = await bcrypt.compare(token, stored.token_hash);
    return valid ? { sub: payload.sub } : null;
  } catch {
    return null;
  }
}

export async function revokeRefreshToken(userId, token) {
  if (!pool) throw new Error('Database pool not initialized. Call setPool() first.');

  if (token) {
    const tokenHash = await bcrypt.hash(token, 10);
    await pool.query(
      `UPDATE refresh_tokens SET revoked = true WHERE user_id = $1 AND token_hash = $2`,
      [userId, tokenHash]
    );
  } else {
    // Revoke all tokens for user
    await pool.query(
      `UPDATE refresh_tokens SET revoked = true WHERE user_id = $1`,
      [userId]
    );
  }
}

export async function rotateRefreshToken(userId, oldToken) {
  const valid = await verifyRefreshToken(oldToken);
  if (!valid) return null;

  // Revoke all tokens for user (we already verified the old token is valid)
  await revokeRefreshToken(userId, null);

  const userResult = await pool.query(`SELECT id, email, rol, nombre FROM usuarios WHERE id = $1`, [userId]);
  if (userResult.rows.length === 0) return null;

  const user = userResult.rows[0];
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user.id);
  await storeRefreshToken(user.id, refreshToken);

  return { accessToken, refreshToken };
}