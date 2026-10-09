var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { createServer as createViteServer } from "vite";

// src/lib/firebase-admin.ts
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "soy-proxy-d8gvj",
  appId: "1:982003631635:web:247acd313421df381321e6",
  apiKey: "AIzaSyD1GigNLp1EkVI2zKLVgteDy6VKnBdx1CI",
  authDomain: "soy-proxy-d8gvj.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-d97558f6-1a3f-4aa5-a768-8784d5b005eb",
  storageBucket: "soy-proxy-d8gvj.firebasestorage.app",
  messagingSenderId: "982003631635",
  measurementId: "",
  oAuthClientId: "982003631635-ueiihhfq23e6vg9cquf531rfi80abr08.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
if (!getApps().length) {
  initializeApp({
    projectId: firebase_applet_config_default.projectId
  });
}
var adminAuth = getAuth();

// src/middleware/auth.ts
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Missing token" });
  }
  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    return res.status(401).json({ error: "Unauthorized: Invalid token" });
  }
};

// src/db/users.ts
import { eq } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  bookmarks: () => bookmarks,
  bookmarksRelations: () => bookmarksRelations,
  mcqs: () => mcqs,
  mcqsRelations: () => mcqsRelations,
  userVotes: () => userVotes,
  userVotesRelations: () => userVotesRelations,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  // Firebase Auth UID
  email: text("email").notNull(),
  name: text("name").notNull().default("Aspirant"),
  handle: text("handle").notNull().default("aspirant"),
  avatarColor: text("avatar_color").notNull().default("bg-indigo-600"),
  examFocus: text("exam_focus").default("General Competitive Exams"),
  targetYear: text("target_year").default("2026"),
  institution: text("institution").default("Self-Study Scholar"),
  rankGoal: text("rank_goal").default("Top Rank AIR"),
  streakDays: integer("streak_days").default(0),
  createdAt: timestamp("created_at").defaultNow()
});
var mcqs = pgTable("mcqs", {
  id: text("id").primaryKey(),
  // String MCQ ID (e.g. mcq-123456789)
  authorUid: text("author_uid").references(() => users.uid).notNull(),
  authorName: text("author_name").notNull(),
  authorHandle: text("author_handle").notNull(),
  authorAvatarColor: text("author_avatar_color").notNull().default("bg-indigo-600"),
  authorExamFocus: text("author_exam_focus"),
  stream: text("stream").notNull(),
  // tech, govt, medical, engineering, business
  examTarget: text("exam_target").notNull(),
  subTopic: text("sub_topic").notNull(),
  difficulty: text("difficulty").notNull(),
  // Foundation, Intermediate, Rank-Decider
  questionText: text("question_text").notNull(),
  codeSnippet: text("code_snippet"),
  optionsJson: text("options_json").notNull(),
  // JSON array of options with votes
  correctOptionId: text("correct_option_id").notNull(),
  explanationJson: text("explanation_json").notNull(),
  // JSON object with explanation
  likesCount: integer("likes_count").default(0),
  totalAttempts: integer("total_attempts").default(0),
  correctAttempts: integer("correct_attempts").default(0),
  commentsCount: integer("comments_count").default(0),
  createdAt: timestamp("created_at").defaultNow()
});
var userVotes = pgTable("user_votes", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").references(() => users.uid).notNull(),
  mcqId: text("mcq_id").references(() => mcqs.id, { onDelete: "cascade" }).notNull(),
  selectedOptionId: text("selected_option_id").notNull(),
  isCorrect: boolean("is_correct").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var bookmarks = pgTable("bookmarks", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").references(() => users.uid).notNull(),
  mcqId: text("mcq_id").references(() => mcqs.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var usersRelations = relations(users, ({ many }) => ({
  mcqs: many(mcqs),
  votes: many(userVotes),
  bookmarks: many(bookmarks)
}));
var mcqsRelations = relations(mcqs, ({ one, many }) => ({
  author: one(users, {
    fields: [mcqs.authorUid],
    references: [users.uid]
  }),
  votes: many(userVotes),
  bookmarks: many(bookmarks)
}));
var userVotesRelations = relations(userVotes, ({ one }) => ({
  user: one(users, {
    fields: [userVotes.userUid],
    references: [users.uid]
  }),
  mcq: one(mcqs, {
    fields: [userVotes.mcqId],
    references: [mcqs.id]
  })
}));
var bookmarksRelations = relations(bookmarks, ({ one }) => ({
  user: one(users, {
    fields: [bookmarks.userUid],
    references: [users.uid]
  }),
  mcq: one(mcqs, {
    fields: [bookmarks.mcqId],
    references: [mcqs.id]
  })
}));

// src/db/index.ts
var createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15e3
    });
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/users.ts
async function getOrCreateUser(uid, email, name, handle) {
  try {
    const result = await db.insert(users).values({
      uid,
      email,
      name: name || "Aspirant",
      handle: handle || `aspirant_${uid.slice(0, 6)}`
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        ...name ? { name } : {}
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Database query failed in getOrCreateUser:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

// src/db/mcqs.ts
import { desc, eq as eq2 } from "drizzle-orm";
async function getAllMCQs() {
  try {
    return await db.select().from(mcqs).orderBy(desc(mcqs.createdAt));
  } catch (error) {
    console.error("Database query failed in getAllMCQs:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function insertMCQ(data) {
  try {
    const result = await db.insert(mcqs).values(data).returning();
    return result[0];
  } catch (error) {
    console.error("Database query failed in insertMCQ:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

// server.ts
async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3e3;
  app.use(express.json());
  app.get("/api/health", (_req, res) => {
    res.json({ status: "healthy", database: "Cloud SQL PostgreSQL (Developer Edition)" });
  });
  app.get("/api/mcqs", async (_req, res) => {
    try {
      const list = await getAllMCQs();
      res.json(list);
    } catch (error) {
      console.error("Failed to fetch MCQs:", error);
      res.status(500).json({ error: error.message || "Failed to fetch MCQs" });
    }
  });
  app.post("/api/users/sync", requireAuth, async (req, res) => {
    try {
      const { email, name, handle } = req.body;
      const user = await getOrCreateUser(req.user.uid, email || req.user.email || "", name, handle);
      res.json(user);
    } catch (error) {
      console.error("Failed to sync user with SQL:", error);
      res.status(500).json({ error: error.message || "Failed to sync user" });
    }
  });
  app.post("/api/mcqs", requireAuth, async (req, res) => {
    try {
      const mcq = await insertMCQ({
        ...req.body,
        authorUid: req.user.uid
      });
      res.status(201).json(mcq);
    } catch (error) {
      console.error("Failed to insert MCQ into SQL:", error);
      res.status(500).json({ error: error.message || "Failed to insert MCQ" });
    }
  });
  const distPath = path.resolve("dist");
  const indexHtmlPath = path.join(distPath, "index.html");
  const isProd = process.env.NODE_ENV === "production" || fs.existsSync(indexHtmlPath);
  if (isProd && fs.existsSync(indexHtmlPath)) {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on port ${port}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
