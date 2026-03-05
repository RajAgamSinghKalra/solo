import { z } from 'zod';
import { createFirestoreConverter } from './converters';

type FakeSnapshot = {
  id: string;
  data: (options?: unknown) => Record<string, unknown>;
};

function createSnapshot(id: string, data: Record<string, unknown>): FakeSnapshot {
  return {
    id,
    data: () => data,
  };
}

describe('createFirestoreConverter', () => {
  it('removes document id field when writing if idField is configured', () => {
    const schema = z.object({
      id: z.string(),
      name: z.string(),
    });
    const converter = createFirestoreConverter(schema, { idField: 'id' });

    const data = converter.toFirestore({ id: 'doc-1', name: 'Solo' });
    expect(data).toEqual({ name: 'Solo' });
  });

  it('keeps payload untouched when no id field is configured', () => {
    const schema = z.object({
      name: z.string(),
    });
    const converter = createFirestoreConverter(schema);

    const data = converter.toFirestore({ name: 'Solo' });
    expect(data).toEqual({ name: 'Solo' });
  });

  it('injects snapshot id on reads when enabled', () => {
    const schema = z.object({
      id: z.string(),
      name: z.string(),
    });
    const converter = createFirestoreConverter(schema, { idField: 'id' });
    const snapshot = createSnapshot('doc-22', { name: 'Hydrate me' });

    const parsed = converter.fromFirestore(snapshot as never);
    expect(parsed).toEqual({ id: 'doc-22', name: 'Hydrate me' });
  });

  it('throws descriptive errors for invalid Firestore data', () => {
    const schema = z.object({
      id: z.string(),
      name: z.string(),
    });
    const converter = createFirestoreConverter(schema, { idField: 'id' });
    const invalidSnapshot = createSnapshot('doc-bad', { name: 42 });

    expect(() => converter.fromFirestore(invalidSnapshot as never)).toThrow(
      /Invalid document Firestore data/
    );
  });
});
