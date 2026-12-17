import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

const CREDENTIAL_FILE = path.resolve(process.cwd(), '.admin-credential.json');
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_ADMIN_SESSIONS = 200;

interface StoredCredential {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface AdminSessionEntry {
  expiresAt: number;
}

const globalAdminStore = globalThis as typeof globalThis & {
  __tikflowAdminSessions?: Map<string, AdminSessionEntry>;
};

const adminSessions = (globalAdminStore.__tikflowAdminSessions ??= new Map());

function hashPasscodeWithSalt(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readClaimedCredential(): StoredCredential | null {
  try {
    if (!fs.existsSync(CREDENTIAL_FILE)) return null;
    const raw = fs.readFileSync(CREDENTIAL_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredCredential>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: parsed.claimedAt || '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function isAdminSetupRequired(): boolean {
  const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
  if (envPasscode) return false;
  return readClaimedCredential() === null;
}

export function verifyAdminPasscode(candidate: string): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
  if (envPasscode) {
    const candidateDigest = crypto.createHash('sha256').update(candidate, 'utf8').digest('hex');
    const expectedDigest = crypto.createHash('sha256').update(envPasscode, 'utf8').digest('hex');
    return constantTimeCompareStrings(candidateDigest, expectedDigest);
  }

  const stored = readClaimedCredential();
  if (!stored) return false;
  const computedHash = hashPasscodeWithSalt(candidate, stored.salt);
  return constantTimeCompareStrings(computedHash, stored.hash);
}

export function claimInitialAdminPasscode(passcode: string): boolean {
  if (!isAdminSetupRequired()) return false;
  const clean = passcode.trim();
  if (clean.length < 4 || clean.length > 128) return false;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscodeWithSalt(clean, salt);
  const payload: StoredCredential = {
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };

  try {
    const fd = fs.openSync(CREDENTIAL_FILE, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL, 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(payload), 'utf8');
    } finally {
      fs.closeSync(fd);
    }
    return true;
  } catch {
    return false;
  }
}

export function createAdminSessionToken(): string {
  const now = Date.now();
  for (const [key, entry] of adminSessions.entries()) {
    if (entry.expiresAt <= now) adminSessions.delete(key);
  }
  while (adminSessions.size >= MAX_ADMIN_SESSIONS) {
    const oldest = adminSessions.keys().next().value;
    if (!oldest) break;
    adminSessions.delete(oldest);
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { expiresAt: now + ADMIN_SESSION_TTL_MS });
  return token;
}

export function verifyAdminBearerToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return false;
  const entry = adminSessions.get(token);
  if (!entry) return false;
  if (entry.expiresAt <= Date.now()) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  if (!verifyAdminBearerToken(req.headers.authorization)) {
    res.status(401).json({
      error: 'يتطلب فتح قفل المسؤول قبل تنفيذ الدفع التلقائي إلى GitHub.',
    });
    return;
  }
  next();
}
