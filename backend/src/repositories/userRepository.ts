import sql from 'mssql';
import { getPool } from '../db/pool.ts';
import { createRequest } from '../db/request.ts';
import type { UserRole } from '../types/user.ts';

export interface UserRow {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date | null;
}

const userSelect = `
  SELECT
    id,
    name,
    email,
    password_hash AS passwordHash,
    role,
    created_at AS createdAt
  FROM dbo.USERS
`;

export class UserRepository {
  async findByEmail(email: string): Promise<UserRow | null> {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('email', sql.NVarChar(150), email)
      .query<UserRow>(`${userSelect} WHERE email = @email`);

    return result.recordset[0] ?? null;
  }

  async findById(id: number, transaction?: sql.Transaction): Promise<UserRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, id)
      .query<UserRow>(`${userSelect} WHERE id = @id`);

    return result.recordset[0] ?? null;
  }

  async findAll(params: { role?: UserRole; search?: string } = {}): Promise<UserRow[]> {
    const pool = await getPool();
    const request = pool.request();
    const conditions: string[] = [];

    if (params.role) {
      request.input('role', sql.NVarChar(20), params.role);
      conditions.push('role = @role');
    }

    if (params.search) {
      request.input('search', sql.NVarChar(102), `%${params.search}%`);
      conditions.push('(name LIKE @search OR email LIKE @search)');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await request.query<UserRow>(`${userSelect} ${where} ORDER BY id`);
    return result.recordset;
  }

  async countByRole(role: UserRole): Promise<number> {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('role', sql.NVarChar(20), role)
      .query<{ total: number }>('SELECT COUNT(*) AS total FROM dbo.USERS WHERE role = @role');

    return Number(result.recordset[0]?.total ?? 0);
  }

  /**
   * Pendaftaran publik selalu membuat role customer. Role tidak pernah
   * diambil dari body request, supaya user tidak bisa mendaftar sebagai admin.
   */
  async createCustomer(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRow | null> {
    return this.create({ ...input, role: 'customer' });
  }

  async create(
    input: { name: string; email: string; passwordHash: string; role: UserRole },
    transaction?: sql.Transaction,
  ): Promise<UserRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('name', sql.NVarChar(100), input.name)
      .input('email', sql.NVarChar(150), input.email)
      .input('passwordHash', sql.NVarChar(255), input.passwordHash)
      .input('role', sql.NVarChar(20), input.role)
      .query<{ id: number }>(`
        INSERT INTO dbo.USERS (name, email, password_hash, role)
        OUTPUT INSERTED.id
        VALUES (@name, @email, @passwordHash, @role)
      `);

    const id = result.recordset[0]?.id;
    return id ? this.findById(id, transaction) : null;
  }

  async updateRole(
    id: number,
    role: UserRole,
    transaction?: sql.Transaction,
  ): Promise<UserRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, id)
      .input('role', sql.NVarChar(20), role)
      .query('UPDATE dbo.USERS SET role = @role WHERE id = @id');

    return result.rowsAffected[0] > 0 ? this.findById(id, transaction) : null;
  }

  async updateProfile(
    id: number,
    name: string,
    email: string,
    transaction?: sql.Transaction,
  ): Promise<UserRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, id)
      .input('name', sql.NVarChar(100), name)
      .input('email', sql.NVarChar(150), email)
      .query('UPDATE dbo.USERS SET name = @name, email = @email WHERE id = @id');

    return result.rowsAffected[0] > 0 ? this.findById(id, transaction) : null;
  }

  async updatePassword(
    id: number,
    passwordHash: string,
    transaction?: sql.Transaction,
  ): Promise<boolean> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, id)
      .input('passwordHash', sql.NVarChar(255), passwordHash)
      .query('UPDATE dbo.USERS SET password_hash = @passwordHash WHERE id = @id');

    return result.rowsAffected[0] > 0;
  }
}
