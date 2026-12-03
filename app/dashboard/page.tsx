import SiteNav, { SiteFooter } from "@/components/SiteNav";
import { getSessionUser } from "@/lib/session";
import { oauthConfigured, appConfigured } from "@/lib/github";
import {
  getInstallations,
  getRecentScans,
  type ScanRow,
} from "@/lib/db";

export const dynamic = "force-dynamic";

function conclusionChip(s: ScanRow) {
  if (s.conclusion === "failure") return <span className="chip high">FAILURE</span>;
  if (s.conclusion === "neutral") return <span className="chip medium">NEUTRAL</span>;
  if (s.conclusion === "success") return <span className="chip ok">SUCCESS</span>;
  return <span className="chip none">NOT SCANNED</span>;
}

function sevCounts(s: ScanRow) {
  if (s.conclusion === "none") {
    return <span style={{ color: "var(--muted2)" }}>—</span>;
  }
  return (
    <span className="sev-counts">
      {s.critical_count > 0 ? <span className="chip critical">{s.critical_count} CRITICAL</span> : null}
      {s.high_count > 0 ? <span className="chip high">{s.high_count} HIGH</span> : null}
      {s.medium_count > 0 ? <span className="chip medium">{s.medium_count} MEDIUM</span> : null}
      {s.critical_count + s.high_count + s.medium_count === 0 ? (
        <span className="chip ok">CLEAN</span>
      ) : null}
    </span>
  );
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  const oauthReady = oauthConfigured();
  const appReady = appConfigured();

  let installations: Awaited<ReturnType<typeof getInstallations>> = [];
  let scans: ScanRow[] = [];
  let dbError: string | null = null;
  try {
    [installations, scans] = await Promise.all([
      getInstallations(),
      getRecentScans(50),
    ]);
  } catch (e) {
    dbError = e instanceof Error ? e.message : "database unavailable";
  }

  return (
    <>
      <SiteNav user={user} />
      <main className="dash">
        <div className="wrap">
          <div className="dash-head">
            <div>
              <h1>Dashboard</h1>
              <p>
                Where the Loophalt GitHub App is installed, and every PR it has scanned —
                straight from the webhook pipeline.
              </p>
            </div>
            {!oauthReady ? <span className="chip demo">GITHUB LOGIN SETUP PENDING</span> : null}
          </div>

          {dbError ? (
            <div className="notice" style={{ maxWidth: "none" }}>
              <b>Database error:</b> {dbError}
            </div>
          ) : null}

          {!appReady ? (
            <div className="notice" style={{ maxWidth: "none" }}>
              <b>GitHub App not connected yet:</b> the <code>GITHUB_APP_ID</code> and{" "}
              <code>GITHUB_APP_PRIVATE_KEY</code> environment variables are not set on this
              deployment, so no installation can report in and PR contents cannot be
              fetched. Webhook events that arrive in the meantime are recorded honestly
              as &ldquo;not scanned&rdquo;. Once the App is created and installed, scans
              appear here automatically.
            </div>
          ) : null}

          <section className="dash-sec">
            <h2>Installations</h2>
            <p>Accounts and repos the Loophalt GitHub App is installed on, captured from installation webhooks.</p>
            {installations.length === 0 ? (
              <div className="empty">
                No installations recorded yet. Install the app on a repo and it will appear
                here the moment GitHub delivers the installation webhook.
              </div>
            ) : (
              <div className="inst-grid">
                {installations.map((inst) => (
                  <div className="inst-card" key={inst.id}>
                    <h3>{inst.account_login || "unknown"}</h3>
                    <div className="meta">
                      {inst.account_type || "Account"}
                      {inst.github_installation_id
                        ? ` · installation ${inst.github_installation_id}`
                        : ""}
                      {` · since ${inst.created_at} UTC`}
                    </div>
                    {inst.repos.length ? (
                      <ul>
                        {inst.repos.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ color: "var(--muted)", fontSize: "14px" }}>No repos recorded.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="dash-sec">
            <h2>Recent scans</h2>
            <p>
              Every pull request the Loophalt App has processed, with the severity counts
              and the conclusion posted to its GitHub Check.
            </p>
            {scans.length === 0 ? (
              <div className="empty">No scans yet.</div>
            ) : (
              <div className="tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Repo / PR</th>
                      <th>Title</th>
                      <th>Files</th>
                      <th>Findings</th>
                      <th>Check</th>
                      <th>Source</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scans.map((s) => (
                      <tr key={s.id}>
                        <td className="sig">
                          {s.repo}
                          <span className="sub">#{s.pr_number} · @{s.author}</span>
                        </td>
                        <td className="title-cell">{s.title}</td>
                        <td style={{ fontFamily: "var(--mono)", fontSize: "13px" }}>{s.files_scanned}</td>
                        <td>{sevCounts(s)}</td>
                        <td>{conclusionChip(s)}</td>
                        <td>
                          {s.source === "payload-only" ? (
                            <span className="chip none">PAYLOAD ONLY</span>
                          ) : (
                            <span style={{ fontFamily: "var(--mono)", fontSize: "12.5px" }}>{s.source}</span>
                          )}
                        </td>
                        <td style={{ fontFamily: "var(--mono)", fontSize: "12.5px", whiteSpace: "nowrap" }}>
                          {s.created_at} UTC
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
