/**
 * Unit test audit LOGIN/LOGOUT tanpa database.
 * Repository dan service diganti stub supaya skenario "audit gagal" bisa
 * dipaksa terjadi dan dibuktikan tidak menggagalkan autentikasi.
 */
import './helpers/unitEnv.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import { AuthController } from '../src/controllers/authController.ts';
import { AuditLogService } from '../src/services/auditLogService.ts';
import { AuthService } from '../src/services/authService.ts';
import { getRequestContext } from '../src/utils/requestContext.ts';

type AnyAuditEntry = { action: string; userId: number; targetId: number; metadata?: unknown };

const context = { ipAddress: '::1', userAgent: 'UnitTest/1.0' };
const customer = { id: 7, name: 'Bagas', email: 'bagas@student.test', role: 'customer' as const };

function failingRepository() {
  return {
    insert: async () => {
      throw new Error('Simulasi: koneksi database audit putus.');
    },
  };
}

function recordingRepository(entries: AnyAuditEntry[]) {
  return {
    insert: async (entry: AnyAuditEntry) => {
      entries.push(entry);
    },
  };
}

function silenceConsoleError(): () => void {
  const original = console.error;
  console.error = () => {};
  return () => {
    console.error = original;
  };
}

test('recordLogout menulis LOGOUT dengan role, ip_address, user_agent, result', async () => {
  const entries: AnyAuditEntry[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const service = new AuditLogService(recordingRepository(entries) as any);

  const ok = await service.recordLogout(customer, context);

  assert.equal(ok, true);
  assert.equal(entries.length, 1);
  assert.deepEqual(entries[0], {
    userId: 7,
    action: 'LOGOUT',
    targetTable: 'USERS',
    targetId: 7,
    metadata: { role: 'customer', ip_address: '::1', user_agent: 'UnitTest/1.0', result: 'success' },
  });
});

test('recordLogout tidak melempar error ketika insert audit gagal', async () => {
  const restore = silenceConsoleError();
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const service = new AuditLogService(failingRepository() as any);
    const ok = await service.recordLogout(customer, context);
    assert.equal(ok, false);
  } finally {
    restore();
  }
});

test('logout tetap 200 dan cookie dihapus walau audit LOGOUT gagal', async () => {
  const restore = silenceConsoleError();
  try {
    const throwingAuthService = {
      logout: async () => {
        throw new Error('Simulasi: audit LOGOUT gagal.');
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const controller = new AuthController(throwingAuthService as any);

    let statusCode = 0;
    let body: unknown;
    let clearedCookie = '';
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
      clearCookie(name: string) {
        clearedCookie = name;
        return this;
      },
    };
    const req = {
      user: customer,
      ip: '::1',
      socket: { remoteAddress: '::1' },
      get: () => 'UnitTest/1.0',
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await controller.logout(req as any, res as any);

    assert.equal(statusCode, 200);
    assert.ok(clearedCookie.length > 0, 'cookie sesi harus dihapus');
    assert.deepEqual((body as { data: unknown }).data, { loggedOut: true });
  } finally {
    restore();
  }
});

test('AuthService.logout memakai service audit asli: repository gagal, logout tidak melempar', async () => {
  const restore = silenceConsoleError();
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const audit = new AuditLogService(failingRepository() as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const auth = new AuthService({} as any, audit);
    await assert.doesNotReject(auth.logout(customer, context));
  } finally {
    restore();
  }
});

test('login tetap berhasil (token terbit) walau audit LOGIN gagal', async () => {
  const restore = silenceConsoleError();
  try {
    const passwordHash = bcrypt.hashSync('rahasia123', 4);
    const userRepository = {
      findByEmail: async () => ({ ...customer, passwordHash, createdAt: null }),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const audit = new AuditLogService(failingRepository() as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const auth = new AuthService(userRepository as any, audit);

    const result = await auth.login({ email: customer.email, password: 'rahasia123' }, context);

    assert.equal(result.user.id, customer.id);
    assert.equal(typeof result.token, 'string');
  } finally {
    restore();
  }
});

test('login password salah mencatat result failed lalu tetap 401', async () => {
  const entries: AnyAuditEntry[] = [];
  const passwordHash = bcrypt.hashSync('rahasia123', 4);
  const userRepository = {
    findByEmail: async () => ({ ...customer, passwordHash, createdAt: null }),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const audit = new AuditLogService(recordingRepository(entries) as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const auth = new AuthService(userRepository as any, audit);

  await assert.rejects(
    auth.login({ email: customer.email, password: 'salah-sekali' }, context),
    (error: unknown) => (error as { statusCode?: number }).statusCode === 401,
  );

  assert.equal(entries.length, 1);
  assert.equal(entries[0].action, 'LOGIN');
  assert.equal((entries[0].metadata as { result: string }).result, 'failed');
  assert.ok(!JSON.stringify(entries[0]).includes('salah-sekali'));
});

test('getRequestContext mengambil ip dan user-agent, memotong user-agent panjang', () => {
  const longAgent = 'A'.repeat(400);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ctx = getRequestContext({ ip: '127.0.0.1', socket: {}, get: () => longAgent } as any);

  assert.equal(ctx.ipAddress, '127.0.0.1');
  assert.equal(ctx.userAgent?.length, 255);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const empty = getRequestContext({ ip: undefined, socket: { remoteAddress: '::1' }, get: () => undefined } as any);
  assert.equal(empty.ipAddress, '::1');
  assert.equal(empty.userAgent, null);
});
