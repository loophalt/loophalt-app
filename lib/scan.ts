/**
 * Scan plumbing for the Loophalt App: the types the vendored Python engine
 * returns, the conclusion rules for the GitHub Check, the PR summary comment
 * renderer, and the client that calls the Python scan function (api/scan.py)
 * inside this same deployment.
 */

export const COMMENT_MARKER = "<!-- loophalt-app -->";

export type Severity = "critical" | "high" | "medium";

export interface ScanFinding {
  rule_id: string;
  cwe: string | null;
  severity: Severity;
  title: string;
  path: string;
  line: number;
  snippet: string;
  why: string;
  fix: string;
  priority: number;
  priority_band: string;
  taint_flow?: string;
}

export interface ScanResult {
  version: string;
  rule_entries: number;
  files_scanned: number;
  skipped: string[];
  counts: Record<Severity, number>;
  findings: ScanFinding[];
}

export interface ScanFileInput {
  path: string;
  content_base64: string;
}

/** failure if any critical/high, neutral if only medium, success if clean. */
export function scanConclusion(
  counts: Record<Severity, number>
): "failure" | "neutral" | "success" {
  if (counts.critical > 0 || counts.high > 0) return "failure";
  if (counts.medium > 0) return "neutral";
  return "success";
}

export function conclusionTitle(result: ScanResult): string {
  const { critical, high, medium } = result.counts;
  const total = critical + high + medium;
  if (total === 0) {
    return `No issues found — ${result.files_scanned} files scanned`;
  }
  const parts: string[] = [];
  if (critical) parts.push(`${critical} critical`);
  if (high) parts.push(`${high} high`);
  if (medium) parts.push(`${medium} medium`);
  return `${total} issue${total === 1 ? "" : "s"}: ${parts.join(", ")}`;
}

const SEV_ICON: Record<Severity, string> = {
  critical: "🟥",
  high: "🟧",
  medium: "🟨",
};

function esc(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/** The one updatable PR comment. Kept deterministic and self-contained. */
export function renderScanComment(result: ScanResult): string {
  const { critical, high, medium } = result.counts;
  const total = critical + high + medium;
  const lines: string[] = [COMMENT_MARKER, "## Loophalt security scan", ""];
  if (total === 0) {
    lines.push(
      `✅ **No security issues found** in the ${result.files_scanned} file(s) changed by this PR.`
    );
  } else {
    lines.push(
      `Found **${total} issue${total === 1 ? "" : "s"}** in ${result.files_scanned} changed file(s): ` +
        `**${critical} critical · ${high} high · ${medium} medium**. ` +
        `Details are annotated on the exact lines under the **Loophalt** check.`
    );
    lines.push("");
    lines.push("| Severity | Rule | Location | Finding |");
    lines.push("| --- | --- | --- | --- |");
    for (const f of result.findings.slice(0, 100)) {
      lines.push(
        `| ${SEV_ICON[f.severity]} ${f.severity} | \`${f.rule_id}\` | \`${esc(f.path)}:${f.line}\` | ${esc(f.title)} |`
      );
    }
    if (result.findings.length > 100) {
      lines.push("");
      lines.push(
        `_…and ${result.findings.length - 100} more — see the Loophalt check annotations for the full list._`
      );
    }
    const first = result.findings[0];
    if (first) {
      lines.push("");
      lines.push("<details><summary>Top finding — how to fix it</summary>", "");
      lines.push(
        `**${first.rule_id} — ${first.title}** (\`${first.path}:${first.line}\`)`,
        "",
        first.why,
        "",
        `**Fix:** ${first.fix}`,
        ""
      );
      lines.push("</details>");
    }
  }
  lines.push("");
  lines.push(
    `---\n<sub>Scanned by the [Loophalt](https://github.com/loophalt/loophalt) engine v${result.version} ` +
      `(${result.rule_entries} rule entries, taint tracking included) via the Loophalt GitHub App. ` +
      `This comment updates on every push.</sub>`
  );
  return lines.join("\n");
}

export interface CheckAnnotation {
  path: string;
  start_line: number;
  end_line: number;
  annotation_level: "failure" | "warning" | "notice";
  title: string;
  message: string;
}

/** GitHub accepts at most 50 annotations per check-run request. */
export function toAnnotations(result: ScanResult): CheckAnnotation[] {
  return result.findings.slice(0, 50).map((f) => ({
    path: f.path,
    start_line: Math.max(1, f.line || 1),
    end_line: Math.max(1, f.line || 1),
    annotation_level:
      f.severity === "medium" ? ("warning" as const) : ("failure" as const),
    title: `${f.rule_id} — ${f.title}`.slice(0, 255),
    message: `${f.why} Fix: ${f.fix}`.slice(0, 64000),
  }));
}

/**
 * Call the Python scan function in this deployment. `origin` is this app's
 * own origin (from the incoming request), so the call stays internal to the
 * deployment and is authenticated with SCAN_INTERNAL_SECRET.
 */
export async function runScan(
  origin: string,
  files: ScanFileInput[]
): Promise<ScanResult> {
  const secret = process.env.SCAN_INTERNAL_SECRET;
  if (!secret) throw new Error("SCAN_INTERNAL_SECRET is not set");
  const res = await fetch(`${origin}/api/scan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-scan-secret": secret,
    },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`scan function -> HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return (await res.json()) as ScanResult;
}
