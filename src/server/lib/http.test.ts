import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parsePatch } from './http';

describe('parsePatch', () => {
  const Body = z.object({ name: z.string(), description: z.string().default(''), visibility: z.enum(['private', 'public']).default('private'), price: z.number().nullable().default(null) }).partial();

  it('keeps only the fields that were sent, so defaults never overwrite stored values', () => {
    expect(parsePatch(Body, { name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });

  it('keeps explicitly sent values, including null and empty strings', () => {
    expect(parsePatch(Body, { description: '', price: null })).toEqual({ description: '', price: null });
  });

  it('still validates what was sent', () => {
    expect(() => parsePatch(Body, { visibility: 'everyone' })).toThrow();
  });

  it('treats an empty object as an empty edit', () => {
    expect(parsePatch(Body, {})).toEqual({});
  });
});
