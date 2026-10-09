import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { mcqs, userVotes, bookmarks } from './schema.ts';

export async function getAllMCQs() {
  try {
    return await db.select().from(mcqs).orderBy(desc(mcqs.createdAt));
  } catch (error) {
    console.error('Database query failed in getAllMCQs:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function insertMCQ(data: typeof mcqs.$inferInsert) {
  try {
    const result = await db.insert(mcqs).values(data).returning();
    return result[0];
  } catch (error) {
    console.error('Database query failed in insertMCQ:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordVote(userUid: string, mcqId: string, selectedOptionId: string, isCorrect: boolean) {
  try {
    const result = await db.insert(userVotes).values({
      userUid,
      mcqId,
      selectedOptionId,
      isCorrect,
    }).returning();
    return result[0];
  } catch (error) {
    console.error('Database query failed in recordVote:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserBookmarks(userUid: string) {
  try {
    return await db.select().from(bookmarks).where(eq(bookmarks.userUid, userUid));
  } catch (error) {
    console.error('Database query failed in getUserBookmarks:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
