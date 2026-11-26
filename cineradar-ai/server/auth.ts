import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { getSetting, getStorageMode, setSetting } from './db.ts';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_HASH_KEY = 'admin_password_hash';

function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || FALLBACK_SESSION_SECRET;
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + TOKEN_TTL_MS,
    }),
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { role?: string; exp?: number };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

export function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

export async function getAuthStatus(req: Request) {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  const storedHash = envPasscode ? null : await getSetting(ADMIN_HASH_KEY);
  const requiresSetup = !envPasscode && !storedHash;
  const token = extractBearerToken(req);

  return {
    authenticated: verifyAdminToken(token),
    requiresSetup,
    envPasscodeActive: Boolean(envPasscode),
    storageMode: getStorageMode(),
  };
}

export async function setupAdminPassword(password: string): Promise<{ token: string }> {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    throw new Error('La clave de administrador ya está configurada en el servidor.');
  }
  const existing = await getSetting(ADMIN_HASH_KEY);
  if (existing) {
    throw new Error('La cuenta de administrador ya fue inicializada.');
  }
  if (password.length < 6) {
    throw new Error('La clave debe tener al menos 6 caracteres.');
  }
  const hashed = hashPasswordScrypt(password);
  await setSetting(ADMIN_HASH_KEY, hashed);
  return { token: signAdminToken() };
}

export async function loginAdmin(password: string): Promise<{ token: string } | null> {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    if (verifyEnvPasscode(password, envPasscode)) {
      return { token: signAdminToken() };
    }
    return null;
  }

  const storedHash = await getSetting(ADMIN_HASH_KEY);
  if (!storedHash) {
    return null;
  }
  if (verifyPasswordScrypt(password, storedHash)) {
    return { token: signAdminToken() };
  }
  return null;
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({
      error: 'Permiso denegado. Inicia sesión como administrador para modificar el catálogo.',
    });
    return;
  }
  next();
}
