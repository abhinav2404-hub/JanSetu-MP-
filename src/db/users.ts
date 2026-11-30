import { eq } from 'drizzle-orm';
import { db, isDatabaseConfigured } from './index.ts';
import { users } from './schema.ts';

interface InMemoryUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

const memoryUsers = new Map<string, InMemoryUser>();
let nextUserId = 1;

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  role?: string
) {
  if (!isDatabaseConfigured) {
    const now = new Date();
    const existing = memoryUsers.get(uid);
    if (existing) {
      const updated: InMemoryUser = {
        ...existing,
        email,
        displayName: displayName !== undefined ? displayName : existing.displayName,
        role: role || existing.role,
        updatedAt: now,
      };
      memoryUsers.set(uid, updated);
      return updated;
    }
    const created: InMemoryUser = {
      id: nextUserId++,
      uid,
      email,
      displayName: displayName ?? null,
      role: role || 'Nodal Officer — PSMD',
      createdAt: now,
      updatedAt: now,
    };
    memoryUsers.set(uid, created);
    return created;
  }

  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role: role || 'Nodal Officer — PSMD',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName !== undefined ? { displayName } : {}),
          ...(role ? { role } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  if (!isDatabaseConfigured) {
    return memoryUsers.get(uid) ?? null;
  }

  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Failed to load user profile.', { cause: error });
  }
}

