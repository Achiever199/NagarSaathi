import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';

export const IDLE_MS = 7 * 24 * 60 * 60 * 1000;
export const ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000;
export const VERIFY_MS = 24 * 60 * 60 * 1000;
export const RESET_MS = 30 * 60 * 1000;
export function makeToken(): string { return randomBytes(32).toString('hex'); }
export function hashToken(token: string): string { return createHash('sha256').update(token).digest('hex'); }
export function hashPassword(password: string): Promise<string> { return argon2.hash(password, { type: argon2.argon2id }); }
export function verifyPassword(hash: string, password: string): Promise<boolean> { return argon2.verify(hash, password); }
