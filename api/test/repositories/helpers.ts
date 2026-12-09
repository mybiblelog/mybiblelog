import crypto from 'node:crypto';
import { ObjectId } from 'mongodb';
import { expect } from 'vitest';
import useRepositories from '../../repositories/useRepositories';
import useCollections, { ensureIndexes as ensureCollectionIndexes } from '../../mongo/useCollections';
import { getMemoryStore, resetMemoryStore, type MemoryCollectionName, type MemoryStore } from '../../repositories/memory/store';
import type { UserRecord } from '../../repositories/helpers/types';

/**
 * Shared fixtures and utilities for the repository test suite. The suite runs
 * against either backend: the dedicated Mongo test database configured in
 * `setup.ts`, or the in-memory store (`setup-memory.ts`, `DATA_STORE=memory`).
 */

const isMemory = (): boolean => process.env.DATA_STORE === 'memory';

export const getRepos = () => useRepositories();

/** Reads a stored document by id, bypassing the repository (whichever backend is active). */
export const findRawDoc = async <K extends MemoryCollectionName>(
  collection: K,
  id: string,
): Promise<MemoryStore[K][number] | null> => {
  const _id = new ObjectId(id);
  if (isMemory()) {
    const docs = getMemoryStore()[collection] as MemoryStore[K][number][];
    // Cloned so later writes can't change a snapshot taken by the test.
    const doc = docs.find((item) => item._id.equals(_id));
    return doc ? { ...doc } : null;
  }
  const collections = await useCollections();
  return (await collections[collection].findOne({ _id })) as MemoryStore[K][number] | null;
};

/** Counts every stored document in a collection, bypassing the repository. */
export const countRawDocs = async (collection: MemoryCollectionName): Promise<number> => {
  if (isMemory()) {
    return getMemoryStore()[collection].length;
  }
  const collections = await useCollections();
  return collections[collection].countDocuments({});
};

/** A unique, lowercase email so the unique index never collides across tests. */
export const uniqueEmail = (): string =>
  `repo_test_${crypto.randomBytes(8).toString('hex')}@example.com`;

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Ensures the application indexes exist (unique constraints, the PassageNote
 * `$text` index, etc.). Tests that depend on them call this first.
 */
export const ensureIndexes = async (): Promise<void> => {
  if (isMemory()) {
    return; // the memory backend enforces uniqueness in code
  }
  await ensureCollectionIndexes();
};

/** Empties every collection (indexes are preserved). Used between tests. */
export const clearCollections = async (): Promise<void> => {
  if (isMemory()) {
    resetMemoryStore();
    return;
  }
  const collections = await useCollections();
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
};

/** Creates a throwaway verified user and returns the full record (use `.id` as an owner). */
export const makeOwner = async (overrides: { email?: string } = {}): Promise<UserRecord> => {
  const { users } = await getRepos();
  return users.create({
    email: overrides.email ?? uniqueEmail(),
    password: 'password123',
    locale: 'en',
    emailVerificationCode: '', // mark verified
  });
};

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/;

/** Asserts a value is a stringified Mongo ObjectId. */
export const expectObjectId = (id: unknown): void => {
  expect(typeof id).toBe('string');
  expect(id as string).toMatch(OBJECT_ID_PATTERN);
  // Round-trips back to an ObjectId whose string form is unchanged.
  expect(new ObjectId(id as string).toString()).toBe(id);
};
