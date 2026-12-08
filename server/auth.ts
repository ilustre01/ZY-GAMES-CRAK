import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from './db';

// Secreto JWT leído de entorno o generado en memoria por arranque (sin secretos literales en código).
const JWT_SECRET = process.env.ZY_CRAK_JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_IN = '12h';

export interface AuthTokenPayload {
  sub: string;
  username: string;
  role: 'admin' | 'moderator' | 'player';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(`scrypt$${salt}$${derivedKey.toString('hex')}`);
    });
  });
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, keyHex] = parts;
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else {
        const expectedBuf = Buffer.from(keyHex, 'hex');
        if (expectedBuf.length !== derivedKey.length) resolve(false);
        else resolve(crypto.timingSafeEqual(expectedBuf, derivedKey));
      }
    });
  });
}

export function signJwt(payload: AuthTokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyJwt(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    if (!decoded?.sub || !decoded?.username) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión requerida. Inicia sesión en ZY GAMES CRAK.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({ error: 'Token inválido o expirado.' });
    return;
  }

  const userRow = db
    .prepare('SELECT id, username, role, is_banned FROM users WHERE id = ?')
    .get(payload.sub) as { id: string; username: string; role: 'admin' | 'moderator' | 'player'; is_banned: number } | undefined;

  if (!userRow) {
    res.status(401).json({ error: 'Usuario no encontrado.' });
    return;
  }
  if (userRow.is_banned === 1) {
    res.status(403).json({ error: 'Cuenta suspendida por ZY CRAK ADMIN.' });
    return;
  }

  req.user = {
    sub: userRow.id,
    username: userRow.username,
    role: userRow.role,
  };
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Acceso restringido a administradores de ZY CRAK ADMIN.' });
    return;
  }
  next();
}

export function isEnvAdminPasscodeConfigured(): boolean {
  return Boolean(process.env.ZY_CRAK_ADMIN_PASSCODE && process.env.ZY_CRAK_ADMIN_PASSCODE.trim().length > 0);
}

export function verifyEnvAdminPasscode(passcode: string): boolean {
  const expected = process.env.ZY_CRAK_ADMIN_PASSCODE?.trim() ?? '';
  if (!expected) return false;
  const a = Buffer.from(passcode);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
