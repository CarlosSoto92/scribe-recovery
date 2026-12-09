import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

import type {
  LessonState,
  LessonV3,
  ProposeLessonInput,
  TransitionInput,
} from "../engine/lesson.ts";
import {
  LessonError,
  createProposedLesson,
  latestLessonsById,
  transitionLesson,
  validateLesson,
} from "../engine/lesson.ts";
import type { NoteV2 } from "../engine/writer.ts";
import { NoteError, validateNoteV2 } from "../engine/writer.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, "../../..");

export class StoreError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "StoreError";
    this.status = status;
    this.code = code;
  }
}

export function defaultDbPath(): string {
  return join(homedir(), ".local", "share", "scribe-v2", "v2.db");
}

export function assertDbOutsideRepo(dbPath: string, repoRoot = REPO_ROOT): string {
  if (typeof dbPath !== "string" || dbPath.trim().length === 0) {
    throw new StoreError(400, "INVALID_DB_PATH", "La ruta de la base de datos es obligatoria");
  }
  if (dbPath === ":memory:") {
    throw new StoreError(
      400,
      "INVALID_DB_PATH",
      "La base SQLite debe ser un archivo fuera del repositorio, no :memory:",
    );
  }
  const resolvedDb = resolve(dbPath);
  const resolvedRoot = resolve(repoRoot);
  const rel = relative(resolvedRoot, resolvedDb);
  const insideRepo = rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
  if (insideRepo) {
    throw new StoreError(
      400,
      "DB_INSIDE_REPO",
      `La base de datos debe vivir fuera del repositorio: ${resolvedDb}`,
    );
  }
  return resolvedDb;
}

export class LessonStore {
  dbPath: string;
  db: DatabaseSync;

  constructor(dbPath = defaultDbPath(), repoRoot = REPO_ROOT) {
    this.dbPath = assertDbOutsideRepo(dbPath, repoRoot);
    mkdirSync(dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS lesson_events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        lesson_id TEXT NOT NULL,
        version INTEGER NOT NULL,
        doc_type TEXT NOT NULL,
        rule_type TEXT NOT NULL,
        state TEXT NOT NULL,
        payload TEXT NOT NULL,
        UNIQUE(lesson_id, version)
      );

      CREATE TRIGGER IF NOT EXISTS lesson_events_no_update
      BEFORE UPDATE ON lesson_events
      BEGIN
        SELECT RAISE(ABORT, 'historial append-only: UPDATE prohibido');
      END;

      CREATE TRIGGER IF NOT EXISTS lesson_events_no_delete
      BEFORE DELETE ON lesson_events
      BEGIN
        SELECT RAISE(ABORT, 'historial append-only: DELETE prohibido');
      END;

      CREATE TABLE IF NOT EXISTS note_events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        note_id TEXT NOT NULL,
        doc_type TEXT NOT NULL,
        payload TEXT NOT NULL,
        UNIQUE(doc_type, note_id)
      );

      CREATE TRIGGER IF NOT EXISTS note_events_no_update
      BEFORE UPDATE ON note_events
      BEGIN
        SELECT RAISE(ABORT, 'historial append-only: UPDATE prohibido');
      END;

      CREATE TRIGGER IF NOT EXISTS note_events_no_delete
      BEFORE DELETE ON note_events
      BEGIN
        SELECT RAISE(ABORT, 'historial append-only: DELETE prohibido');
      END;
    `);
  }

  private insertLessonRow(lesson: LessonV3): LessonV3 {
    const valid = validateLesson(lesson);
    const stmt = this.db.prepare(`
      INSERT INTO lesson_events (lesson_id, version, doc_type, rule_type, state, payload)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    try {
      stmt.run(
        valid.lesson_id,
        valid.version,
        valid.doc_type,
        valid.rule_type,
        valid.state,
        JSON.stringify(valid),
      );
    } catch (err) {
      const msg = (err as Error).message;
      if (msg.includes("UNIQUE constraint failed")) {
        throw new StoreError(
          409,
          "DUPLICATE_VERSION",
          `Ya existe ${valid.lesson_id}@v${valid.version}`,
        );
      }
      throw err;
    }
    return valid;
  }

  insertProposed(input: ProposeLessonInput): LessonV3 {
    const existing = this.getLessonHistory(input.lesson_id);
    if (existing.length > 0) {
      throw new StoreError(
        409,
        "LESSON_EXISTS",
        `Ya existe la lección ${input.lesson_id}`,
      );
    }
    try {
      const proposed = createProposedLesson(input);
      return this.insertLessonRow(proposed);
    } catch (err) {
      if (err instanceof LessonError) {
        throw new StoreError(400, err.code, err.message);
      }
      throw err;
    }
  }

  appendTransition(
    lessonId: string,
    targetState: Exclude<LessonState, "proposed">,
    input: TransitionInput,
  ): LessonV3 {
    const history = this.getLessonHistory(lessonId);
    if (history.length === 0) {
      throw new StoreError(404, "NOT_FOUND", `Lección no encontrada: ${lessonId}`);
    }
    const current = history[history.length - 1];
    try {
      const next = transitionLesson(current, targetState, input);
      return this.insertLessonRow(next);
    } catch (err) {
      if (err instanceof LessonError) {
        const status = err.code === "INVALID_TRANSITION" ? 409 : 400;
        throw new StoreError(status, err.code, err.message);
      }
      throw err;
    }
  }

  getLessonHistory(lessonId: string): LessonV3[] {
    const stmt = this.db.prepare(`
      SELECT payload FROM lesson_events
      WHERE lesson_id = ?
      ORDER BY version ASC, seq ASC
    `);
    const rows = stmt.all(lessonId) as Array<{ payload: string }>;
    return rows.map((row) => validateLesson(JSON.parse(row.payload)));
  }

  listAllEvents(): LessonV3[] {
    const stmt = this.db.prepare(`
      SELECT payload FROM lesson_events
      ORDER BY seq ASC
    `);
    const rows = stmt.all() as Array<{ payload: string }>;
    return rows.map((row) => validateLesson(JSON.parse(row.payload)));
  }

  listLatestLessons(filters?: {
    doc_type?: string;
    state?: string;
  }): LessonV3[] {
    let lessons = latestLessonsById(this.listAllEvents());
    if (filters?.doc_type) {
      lessons = lessons.filter((l) => l.doc_type === filters.doc_type);
    }
    if (filters?.state) {
      lessons = lessons.filter((l) => l.state === filters.state);
    }
    return lessons;
  }

  saveNote(noteInput: unknown): NoteV2 {
    let valid: NoteV2;
    try {
      valid = validateNoteV2(noteInput);
    } catch (err) {
      if (err instanceof NoteError) {
        throw new StoreError(400, "INVALID_NOTE", err.message);
      }
      throw err;
    }
    const stmt = this.db.prepare(`
      INSERT INTO note_events (note_id, doc_type, payload)
      VALUES (?, ?, ?)
    `);
    try {
      stmt.run(valid.note_id, valid.doc_type, JSON.stringify(valid));
    } catch (err) {
      const msg = (err as Error).message;
      if (msg.includes("UNIQUE constraint failed")) {
        throw new StoreError(
          409,
          "NOTE_EXISTS",
          `Ya existe la nota ${valid.note_id} para ${valid.doc_type}`,
        );
      }
      throw err;
    }
    return valid;
  }

  getNote(docType: string, noteId: string): NoteV2 | null {
    const stmt = this.db.prepare(`
      SELECT payload FROM note_events
      WHERE doc_type = ? AND note_id = ?
      ORDER BY seq DESC
      LIMIT 1
    `);
    const row = stmt.get(docType, noteId) as { payload: string } | undefined;
    if (!row) {
      return null;
    }
    return validateNoteV2(JSON.parse(row.payload));
  }

  listNotes(docType?: string): NoteV2[] {
    const stmt = docType
      ? this.db.prepare(
          "SELECT payload FROM note_events WHERE doc_type = ? ORDER BY seq ASC",
        )
      : this.db.prepare("SELECT payload FROM note_events ORDER BY seq ASC");
    const rows = (docType ? stmt.all(docType) : stmt.all()) as Array<{
      payload: string;
    }>;
    return rows.map((row) => validateNoteV2(JSON.parse(row.payload)));
  }

  close(): void {
    this.db.close();
  }
}
