/**
 * GitHub webhook endpoint for the Loophalt App.
 *
 * - Verifies the X-Hub-Signature-256 signature when GITHUB_WEBHOOK_SECRET is
 *   set. When it is NOT set (v1, before the GitHub App is created), payloads
 *   are accepted in dev mode and that fact is logged + stored on the row.
 * - installation events: record/remove installations and their repos.
 * - pull_request events (opened/reopened/synchronize): with App credentials,
 *   mint an installation token, fetch the PR's changed files WITH contents
 *   at the head SHA, run the vendored Loophalt engine via the Python scan
 *   function (api/scan.py), then post the "Loophalt" check run (with line
 *   annotations) and the one updatable summary comment. The scan is stored
 *   in loophalt_scans either way.
 * - Without App credentials the event is recorded as a payload-only row
 *   (nothing was scanned — the row says so), never as a fake scan.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ensureDb,
  insertScan,
  recordInstallation,
  removeInstallation,
} from "@/lib/db";
import {
  appConfigured,
  getInstallationToken,
  fetchPrFilesWithContents,
  upsertComment,
  createScanCheckRun,
} from "@/lib/github";
import {
  runScan,
  scanConclusion,
  conclusionTitle,
  renderScanComment,
  toAnnotations,
} from "@/lib/scan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function signatureValid(rawBody: string, signature: string | null): boolean {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return true; // dev mode — caller logs it
  if (!signature) return false;
  const expected =
    "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const event = req.headers.get("x-github-event") || "";
  const signature = req.headers.get("x-hub-signature-256");
  const secretSet = Boolean(process.env.GITHUB_WEBHOOK_SECRET);

  if (!signatureValid(rawBody, signature)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  if (!secretSet) {
    console.log(
      "[loophalt] GITHUB_WEBHOOK_SECRET not set — accepting webhook in dev mode (no signature verification)"
    );
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  try {
    await ensureDb();

    // ---- installation lifecycle -------------------------------------------
    if (event === "installation") {
      const installationId = payload.installation?.id;
      const login = payload.installation?.account?.login || "";
      const type = payload.installation?.account?.type || "";
      if (payload.action === "created" && installationId) {
        const repos = (payload.repositories || []).map(
          (r: any) => r.full_name
        ) as string[];
        await recordInstallation(installationId, login, type, repos);
        return NextResponse.json({ ok: true, recorded: installationId, repos: repos.length });
      }
      if (payload.action === "deleted" && installationId) {
        await removeInstallation(installationId);
        return NextResponse.json({ ok: true, removed: installationId });
      }
      return NextResponse.json({ ok: true, ignored: payload.action });
    }

    if (event === "installation_repositories" && payload.installation?.id) {
      const repos = [
        ...(payload.repositories_added || []).map((r: any) => r.full_name),
      ] as string[];
      await recordInstallation(
        payload.installation.id,
        payload.installation?.account?.login || "",
        payload.installation?.account?.type || "",
        repos
      );
      return NextResponse.json({ ok: true, added: repos.length });
    }

    // ---- pull requests ------------------------------------------------------
    if (event === "pull_request") {
      const action = payload.action;
      if (!["opened", "reopened", "synchronize"].includes(action)) {
        return NextResponse.json({ ok: true, ignored: action });
      }
      const repo: string = payload.repository?.full_name || "";
      const pr = payload.pull_request || {};
      const prNumber: number = pr.number;
      const installationId: number | undefined = payload.installation?.id;
      if (!repo || !prNumber) {
        return NextResponse.json({ error: "missing repo or PR number" }, { status: 400 });
      }
      const title: string = pr.title || "";
      const author: string = pr.user?.login || "";
      const headSha: string | null = pr.head?.sha || null;

      // Payload-only mode: no App credentials (or no installation id), so we
      // cannot fetch file contents. Record the event honestly as unscanned.
      if (!appConfigured() || !installationId || !headSha) {
        await insertScan({
          repo,
          pr_number: prNumber,
          title,
          author,
          head_sha: headSha,
          files_scanned: 0,
          critical_count: 0,
          high_count: 0,
          medium_count: 0,
          findings_json: "[]",
          conclusion: "none",
          source: "payload-only",
          note:
            "GitHub App credentials not configured — PR contents could not be fetched, so nothing was scanned. Once GITHUB_APP_ID + GITHUB_APP_PRIVATE_KEY are set, PRs are scanned automatically.",
        });
        return NextResponse.json({ ok: true, repo, pr: prNumber, source: "payload-only" });
      }

      const token = await getInstallationToken(installationId);
      const { files, changed, skipped } = await fetchPrFilesWithContents(
        token,
        repo,
        prNumber,
        headSha
      );
      const origin = new URL(req.url).origin;
      const result = await runScan(origin, files);
      const conclusion = scanConclusion(result.counts);
      const comment = renderScanComment(result);

      await createScanCheckRun(
        token,
        repo,
        headSha,
        conclusion,
        conclusionTitle(result),
        comment,
        toAnnotations(result)
      );
      await upsertComment(token, repo, prNumber, comment);

      await insertScan({
        repo,
        pr_number: prNumber,
        title,
        author,
        head_sha: headSha,
        files_scanned: result.files_scanned,
        critical_count: result.counts.critical,
        high_count: result.counts.high,
        medium_count: result.counts.medium,
        findings_json: JSON.stringify(result.findings.slice(0, 200)),
        conclusion,
        source: "webhook",
        note:
          skipped > 0
            ? `${skipped} of ${changed} changed file(s) skipped (deleted, oversized, or unreadable via the Contents API).`
            : null,
      });

      return NextResponse.json({
        ok: true,
        repo,
        pr: prNumber,
        files_scanned: result.files_scanned,
        counts: result.counts,
        conclusion,
        source: "webhook",
      });
    }

    return NextResponse.json({ ok: true, ignored: event });
  } catch (e) {
    console.error("[loophalt] webhook error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "webhook failed" },
      { status: 500 }
    );
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
