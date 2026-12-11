import { describe, it, expect } from 'vitest';
import { buildSupabaseSql } from './supabaseExport';
import { seed } from './data';

describe('buildSupabaseSql', () => {
  it('genera inserts con comillas escapadas y una sola transacción', () => {
    const db = seed();
    db.parties.push({ id: 'PX', name: "O'Brien", kind: 'persona' });
    const sql = buildSupabaseSql(db, 'Demo', '00000000-0000-0000-0000-000000000001');
    expect(sql).toContain("'O''Brien'");
    expect(sql.match(/^begin;$/gm)?.length).toBe(1);
    expect(sql.trim().endsWith('commit;')).toBe(true);
    expect(sql).toContain('insert into public.entities');
  });
});
