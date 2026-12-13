import { MCQPost, Comment } from '../types';

/**
 * CLEAN PRODUCTION REPOSITORY
 * All sample/demo questions and comments have been permanently removed.
 * Only genuine user-created questions exist in the platform.
 */
export const SEED_MCQS: MCQPost[] = [];

export const SEED_COMMENTS: Record<string, Comment[]> = {};

const DEMO_QUESTION_IDS = new Set([
  'world-mcq-01',
  'world-mcq-02',
  'world-mcq-03',
  'world-mcq-04',
  'world-mcq-05',
  'world-mcq-06',
  'mcq-1',
  'mcq-2',
  'mcq-3',
  'mcq-4',
  'mcq-5',
  'mcq-6',
  'mcq-7',
  'mcq-8',
  'mcq-9',
  'mcq-10',
]);

const DEMO_AUTHOR_IDS = new Set([
  'author-alan-turing',
  'author-world-history',
  'author-biochem',
  'author-astrophysics',
  'author-game-theory',
  'author-logic',
]);

const DEMO_AUTHOR_NAMES = new Set([
  'Dr. Elena Rostova',
  'Prof. Marcus Aurelius Sterling',
  'Dr. Sarah Lin, MD-PhD',
  'Dr. Arthur Vance',
  'Claire Beauchamp, PhD',
  'Kofi Mensah',
]);

export function isDemoOrSampleMCQ(raw: any, docId?: string): boolean {
  const id = String(raw?.id || docId || '').trim();
  if (!id) return false;
  if (DEMO_QUESTION_IDS.has(id) || id.startsWith('world-mcq-') || id.startsWith('seed-') || id.startsWith('demo-')) {
    return true;
  }
  const authorId = String(raw?.authorId || raw?.author?.id || '').trim();
  if (DEMO_AUTHOR_IDS.has(authorId)) {
    return true;
  }
  const authorName = String(raw?.author?.name || '').trim();
  if (DEMO_AUTHOR_NAMES.has(authorName)) {
    return true;
  }
  return false;
}
