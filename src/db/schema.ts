import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table keyed by Firebase Auth UID
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  name: text('name').notNull().default('Aspirant'),
  handle: text('handle').notNull().default('aspirant'),
  avatarColor: text('avatar_color').notNull().default('bg-indigo-600'),
  examFocus: text('exam_focus').default('General Competitive Exams'),
  targetYear: text('target_year').default('2026'),
  institution: text('institution').default('Self-Study Scholar'),
  rankGoal: text('rank_goal').default('Top Rank AIR'),
  streakDays: integer('streak_days').default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

// MCQs table
export const mcqs = pgTable('mcqs', {
  id: text('id').primaryKey(), // String MCQ ID (e.g. mcq-123456789)
  authorUid: text('author_uid').references(() => users.uid).notNull(),
  authorName: text('author_name').notNull(),
  authorHandle: text('author_handle').notNull(),
  authorAvatarColor: text('author_avatar_color').notNull().default('bg-indigo-600'),
  authorExamFocus: text('author_exam_focus'),
  stream: text('stream').notNull(), // tech, govt, medical, engineering, business
  examTarget: text('exam_target').notNull(),
  subTopic: text('sub_topic').notNull(),
  difficulty: text('difficulty').notNull(), // Foundation, Intermediate, Rank-Decider
  questionText: text('question_text').notNull(),
  codeSnippet: text('code_snippet'),
  optionsJson: text('options_json').notNull(), // JSON array of options with votes
  correctOptionId: text('correct_option_id').notNull(),
  explanationJson: text('explanation_json').notNull(), // JSON object with explanation
  likesCount: integer('likes_count').default(0),
  totalAttempts: integer('total_attempts').default(0),
  correctAttempts: integer('correct_attempts').default(0),
  commentsCount: integer('comments_count').default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

// User votes table (recording individual student attempts)
export const userVotes = pgTable('user_votes', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid).notNull(),
  mcqId: text('mcq_id').references(() => mcqs.id, { onDelete: 'cascade' }).notNull(),
  selectedOptionId: text('selected_option_id').notNull(),
  isCorrect: boolean('is_correct').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Bookmarks table
export const bookmarks = pgTable('bookmarks', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid).notNull(),
  mcqId: text('mcq_id').references(() => mcqs.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  mcqs: many(mcqs),
  votes: many(userVotes),
  bookmarks: many(bookmarks),
}));

export const mcqsRelations = relations(mcqs, ({ one, many }) => ({
  author: one(users, {
    fields: [mcqs.authorUid],
    references: [users.uid],
  }),
  votes: many(userVotes),
  bookmarks: many(bookmarks),
}));

export const userVotesRelations = relations(userVotes, ({ one }) => ({
  user: one(users, {
    fields: [userVotes.userUid],
    references: [users.uid],
  }),
  mcq: one(mcqs, {
    fields: [userVotes.mcqId],
    references: [mcqs.id],
  }),
}));

export const bookmarksRelations = relations(bookmarks, ({ one }) => ({
  user: one(users, {
    fields: [bookmarks.userUid],
    references: [users.uid],
  }),
  mcq: one(mcqs, {
    fields: [bookmarks.mcqId],
    references: [mcqs.id],
  }),
}));
