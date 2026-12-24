import { z } from 'zod';

export const CreateConnectionSchema = z.object({
  name: z.string().min(1).max(128),
  type: z.enum(['mysql', 'postgresql']),
  host: z.string().min(1),
  port: z.coerce.number().int().min(1).max(65535),
  database: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(1),
  ssl: z.boolean().default(false),
});

export type CreateConnectionDto = z.infer<typeof CreateConnectionSchema>;

export interface DbConnection {
  id: string;
  name: string;
  type: 'mysql' | 'postgresql';
  host: string;
  port: number;
  database: string;
  username: string;
  ssl: boolean;
  status: 'connected' | 'failed' | 'untested';
  createdAt: Date;
  updatedAt: Date;
}

export interface DbConnectionRow {
  id: string;
  name: string;
  type: 'mysql' | 'postgresql';
  host: string;
  port: number;
  database: string;
  username: string;
  password_encrypted: string;
  password_iv: string;
  password_tag: string;
  ssl: boolean;
  status: 'connected' | 'failed' | 'untested';
  created_at: Date;
  updated_at: Date;
}
