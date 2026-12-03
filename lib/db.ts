/**
 * Turso (libSQL) storage for the Loophalt GitHub App.
 *
 * Tables (all prefixed loophalt_):
 *   loophalt_installations        — GitHub App installations seen via webhook
 *   loophalt_installation_repos   — repos belonging to an installation
 *   loophalt_scans                — one row per scanned PR
 *
 * Schema is created lazily (CREATE TABLE IF NOT EXISTS). No demo seeding:
 * an empty dashboard honestly means the app has not been installed yet.
 */
import { createClient, type Client } from "@libsql/client";

let client: Client | null = null;
let ready: Promise<void> | null = null;

export function db(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("TURSO_DATABASE_URL is not set");
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS loophalt_installations (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     github_installation_id INTEGER UNIQUE,
     account_login TEXT,
     account_type TEXT,
     created_at TEXT DEFAULT (datetime('now')),
     updated_at TEXT DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS loophalt_installation_repos (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     installation_id INTEGER,
     repo_full_name TEXT UNIQUE,
     created_at TEXT DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS loophalt_scans (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     repo TEXT,
     pr_number INTEGER,
     title TEXT,
     author TEXT,
     head_sha TEXT,
     files_scanned INTEGER DEFAULT 0,
     critical_count INTEGER DEFAULT 0,
     high_count INTEGER DEFAULT 0,
     medium_count INTEGER DEFAULT 0,
     findings_json TEXT,
     conclusion TEXT,
     source TEXT DEFAULT 'webhook',
     note TEXT,
     created_at TEXT DEFAULT (datetime('now'))
   )`,
];

export function ensureDb(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const c = db();
      for (const sql of SCHEMA) await c.execute(sql);
    })().catch((e) => {
      ready = null; // allow retry on next request
      throw e;
    });
  }
  return ready;
}

// ---------------------------------------------------------------------------
// Installations
// ---------------------------------------------------------------------------

export interface InstallationRow {
  id: number;
  github_installation_id: number | null;
  account_login: string | null;
  account_type: string | null;
  created_at: string;
  repos: string[];
}

export async function getInstallations(): Promise<InstallationRow[]> {
  await ensureDb();
  const c = db();
  const insts = await c.execute(
    "SELECT * FROM loophalt_installations ORDER BY account_login"
  );
  const repos = await c.execute(
    "SELECT installation_id, repo_full_name FROM loophalt_installation_repos ORDER BY repo_full_name"
  );
  const byInst = new Map<number, string[]>();
  for (const r of repos.rows) {
    const k = Number(r.installation_id);
    if (!byInst.has(k)) byInst.set(k, []);
    byInst.get(k)!.push(String(r.repo_full_name));
  }
  return insts.rows.map((r) => ({
    id: Number(r.id),
    github_installation_id:
      r.github_installation_id === null ? null : Number(r.github_installation_id),
    account_login: r.account_login as string | null,
    account_type: r.account_type as string | null,
    created_at: String(r.created_at),
    repos: byInst.get(Number(r.id)) || [],
  }));
}

export async function recordInstallation(
  installationId: number,
  accountLogin: string,
  accountType: string,
  repos: string[]
): Promise<void> {
  await ensureDb();
  const c = db();
  await c.execute({
    sql: `INSERT INTO loophalt_installations (github_installation_id, account_login, account_type)
          VALUES (?, ?, ?)
          ON CONFLICT(github_installation_id) DO UPDATE SET
            account_login = excluded.account_login,
            account_type = excluded.account_type,
            updated_at = datetime('now')`,
    args: [installationId, accountLogin, accountType],
  });
  const row = await c.execute({
    sql: "SELECT id FROM loophalt_installations WHERE github_installation_id = ?",
    args: [installationId],
  });
  const id = Number(row.rows[0].id);
  for (const repo of repos) {
    await c.execute({
      sql: "INSERT OR IGNORE INTO loophalt_installation_repos (installation_id, repo_full_name) VALUES (?, ?)",
      args: [id, repo],
    });
  }
}

export async function removeInstallation(installationId: number): Promise<void> {
  await ensureDb();
  const c = db();
  const row = await c.execute({
    sql: "SELECT id FROM loophalt_installations WHERE github_installation_id = ?",
    args: [installationId],
  });
  if (!row.rows.length) return;
  const id = Number(row.rows[0].id);
  await c.execute({ sql: "DELETE FROM loophalt_installation_repos WHERE installation_id = ?", args: [id] });
  await c.execute({ sql: "DELETE FROM loophalt_installations WHERE id = ?", args: [id] });
}

// ---------------------------------------------------------------------------
// Scans
// ---------------------------------------------------------------------------

export interface ScanRow {
  id: number;
  repo: string;
  pr_number: number;
  title: string;
  author: string;
  files_scanned: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  conclusion: string | null;
  source: string;
  note: string | null;
  created_at: string;
}

export async function getRecentScans(limit = 50): Promise<ScanRow[]> {
  await ensureDb();
  const res = await db().execute({
    sql: "SELECT * FROM loophalt_scans ORDER BY id DESC LIMIT ?",
    args: [limit],
  });
  return res.rows.map((r) => ({
    id: Number(r.id),
    repo: String(r.repo || ""),
    pr_number: Number(r.pr_number || 0),
    title: String(r.title || ""),
    author: String(r.author || ""),
    files_scanned: Number(r.files_scanned || 0),
    critical_count: Number(r.critical_count || 0),
    high_count: Number(r.high_count || 0),
    medium_count: Number(r.medium_count || 0),
    conclusion: (r.conclusion as string) || null,
    source: String(r.source || "webhook"),
    note: (r.note as string) || null,
    created_at: String(r.created_at),
  }));
}

export interface NewScan {
  repo: string;
  pr_number: number;
  title: string;
  author: string;
  head_sha: string | null;
  files_scanned: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  findings_json: string;
  conclusion: string;
  source: string;
  note?: string | null;
}

export async function insertScan(s: NewScan): Promise<void> {
  await ensureDb();
  await db().execute({
    sql: `INSERT INTO loophalt_scans
            (repo, pr_number, title, author, head_sha, files_scanned,
             critical_count, high_count, medium_count, findings_json,
             conclusion, source, note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      s.repo, s.pr_number, s.title, s.author, s.head_sha, s.files_scanned,
      s.critical_count, s.high_count, s.medium_count, s.findings_json,
      s.conclusion, s.source, s.note ?? null,
    ],
  });
}
