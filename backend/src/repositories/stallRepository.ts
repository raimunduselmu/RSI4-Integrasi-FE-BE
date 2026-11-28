import sql from 'mssql';
import { createRequest } from '../db/request.ts';
import type { StallQuery } from '../schemas/stallSchema.ts';

export interface StallRow {
  id: number;
  ownerId: number;
  ownerName: string;
  name: string;
  category: string | null;
  location: string | null;
  description: string | null;
  avgRating: number | string;
  reviewCount: number;
  createdAt: Date | null;
}

export interface StallWriteInput {
  ownerId: number;
  name: string;
  category: string | null;
  location: string | null;
  description: string | null;
}

const stallSelect = `
  SELECT
    s.id,
    s.owner_id AS ownerId,
    u.name AS ownerName,
    s.name,
    s.category,
    s.location,
    s.description,
    ISNULL(s.avg_rating, 0) AS avgRating,
    ISNULL(s.review_count, 0) AS reviewCount,
    s.created_at AS createdAt
  FROM dbo.STALLS s
  INNER JOIN dbo.USERS u ON u.id = s.owner_id
`;

export class StallRepository {
  async findAll(params: StallQuery = {}): Promise<StallRow[]> {
    const request = await createRequest();
    const conditions: string[] = [];

    if (params.search) {
      request.input('search', sql.NVarChar(102), `%${params.search}%`);
      conditions.push('(s.name LIKE @search OR s.location LIKE @search OR s.description LIKE @search)');
    }

    if (params.category) {
      request.input('category', sql.NVarChar(50), params.category);
      conditions.push('s.category = @category');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await request.query<StallRow>(`${stallSelect} ${where} ORDER BY s.name`);
    return result.recordset;
  }

  /**
   * Hanya warung yang dimiliki user tertentu. Dipakai dashboard Owner supaya
   * form tambah menu tidak pernah menawarkan warung milik orang lain.
   */
  async findByOwnerId(ownerId: number): Promise<StallRow[]> {
    const request = await createRequest();
    const result = await request
      .input('ownerId', sql.Int, ownerId)
      .query<StallRow>(`${stallSelect} WHERE s.owner_id = @ownerId ORDER BY s.name`);

    return result.recordset;
  }

  async findById(id: number, transaction?: sql.Transaction): Promise<StallRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, id)
      .query<StallRow>(`${stallSelect} WHERE s.id = @id`);

    return result.recordset[0] ?? null;
  }

  async create(input: StallWriteInput, transaction?: sql.Transaction): Promise<StallRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('ownerId', sql.Int, input.ownerId)
      .input('name', sql.NVarChar(100), input.name)
      .input('category', sql.NVarChar(50), input.category)
      .input('location', sql.NVarChar(100), input.location)
      .input('description', sql.NVarChar(1000), input.description)
      .query<{ id: number }>(`
        INSERT INTO dbo.STALLS (owner_id, name, category, location, description)
        OUTPUT INSERTED.id
        VALUES (@ownerId, @name, @category, @location, @description)
      `);

    const id = result.recordset[0]?.id;
    return id ? this.findById(id, transaction) : null;
  }

  async update(
    input: StallWriteInput & { id: number },
    transaction?: sql.Transaction,
  ): Promise<StallRow | null> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, input.id)
      .input('ownerId', sql.Int, input.ownerId)
      .input('name', sql.NVarChar(100), input.name)
      .input('category', sql.NVarChar(50), input.category)
      .input('location', sql.NVarChar(100), input.location)
      .input('description', sql.NVarChar(1000), input.description)
      .query(`
        UPDATE dbo.STALLS
        SET owner_id = @ownerId,
            name = @name,
            category = @category,
            location = @location,
            description = @description
        WHERE id = @id
      `);

    return result.rowsAffected[0] > 0 ? this.findById(input.id, transaction) : null;
  }

  async remove(id: number, transaction?: sql.Transaction): Promise<boolean> {
    const request = await createRequest(transaction);
    const result = await request
      .input('id', sql.Int, id)
      .query('DELETE FROM dbo.STALLS WHERE id = @id');

    return result.rowsAffected[0] > 0;
  }
}
