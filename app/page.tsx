import SiteNav, { SiteFooter } from "@/components/SiteNav";
import { getSessionUser } from "@/lib/session";
import { oauthConfigured, appConfigured } from "@/lib/github";

export const dynamic = "force-dynamic";

const APP_SLUG = process.env.NEXT_PUBLIC_GITHUB_APP_SLUG || "loophalt-scanner";
const INSTALL_URL = `https://github.com/apps/${APP_SLUG}/installations/new`;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  const user = await getSessionUser();
  const params = await searchParams;
  const oauthReady = oauthConfigured();
  const appReady = appConfigured();

  return (
    <>
      <SiteNav user={user} />

      <header className="hero">
        <div className="wrap hero-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hero-logo" src="/loophalt-logo.png" alt="Loophalt logo" />
          <div className="badge">
            <span className="dot" />
            FREE &amp; OPEN SOURCE — MIT
          </div>
          <h1>
            Security scanning on <span className="grad">every pull request.</span>
          </h1>
          <p className="sub">
            Install the Loophalt GitHub App and every PR is scanned by the Loophalt
            engine the moment it opens — results land as a GitHub Check with annotations
            on the exact lines, plus one tidy summary comment. No workflow file.
            No config. No YAML to babysit.
          </p>
          {params.auth === "setup-pending" || !oauthReady || !appReady ? (
            <div className="notice">
              <b>Setup in progress:</b> this deployment is live, but the Loophalt GitHub
              App itself has not been created yet, so installs and GitHub login are not
              active. Nothing here is faked — the dashboard shows the real state, and the
              scanner engine below is the production one.
            </div>
          ) : null}
          <div className="hero-ctas">
            <a className="btn btn-primary" href={INSTALL_URL} style={{ fontSize: "16.5px", padding: "14px 28px" }}>
              Install on GitHub
            </a>
            <a className="btn btn-ghost" href="/dashboard" style={{ fontSize: "16.5px", padding: "14px 28px" }}>
              Open dashboard
            </a>
          </div>
          <div className="hero-stats">
            <div className="hstat"><b>112 rules</b><span>SECURITY CHECKS</span></div>
            <div className="hstat"><b>Checks API</b><span>LINE ANNOTATIONS</span></div>
            <div className="hstat"><b>1 comment</b><span>UPDATED PER PUSH</span></div>
            <div className="hstat"><b>Zero config</b><span>NO ACTION FILE</span></div>
          </div>
        </div>
      </header>

      <section className="section" id="how" style={{ paddingTop: 30 }}>
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">How it works</div>
            <h2>Installed in a minute, <span className="grad">working forever</span></h2>
            <p>Unlike the Action version, there is nothing to add to your repo — the App is the whole setup.</p>
          </div>
          <div className="grid3">
            <div className="step">
              <div className="num">1</div>
              <h3>Install the App</h3>
              <p>Click <b>Install on GitHub</b>, pick your account, choose the repos. That&rsquo;s the entire installation — no <code>.github/workflows</code> file, no secrets to create.</p>
            </div>
            <div className="step">
              <div className="num">2</div>
              <h3>Open a pull request</h3>
              <p>Every opened, reopened or updated PR sends a webhook to Loophalt. The changed files are fetched at the head SHA and run through the same engine as the CLI — taint tracking included.</p>
            </div>
            <div className="step">
              <div className="num">3</div>
              <h3>Get a Check + a comment</h3>
              <p>A <b>Loophalt</b> check run appears on the PR with annotations on the exact lines, and one summary comment that updates on every push instead of spamming new ones.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="features" style={{ background: "var(--bg2)", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", paddingTop: 80 }}>
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">Features</div>
            <h2>The scanner you know, <span className="grad">as an App</span></h2>
            <p>Same engine as <code style={{ fontFamily: "var(--mono)", fontSize: "15px" }}>pip install loophalt</code> and the Loophalt GitHub Action — delivered the way CodeRabbit and Greptile deliver: install once, controlled from the web.</p>
          </div>
          <div className="grid4">
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 5 5.8v5.4c0 4.5 3 7.6 7 9.3 4-1.7 7-4.8 7-9.3V5.8Z" /><path d="m9 11.6 2.2 2.2 4-4.2" /></svg></div>
              <h3>112 rules</h3>
              <p>Hardcoded secrets, SQL / command / code injection, XSS, SSRF, path traversal, weak crypto, insecure deserialization, TLS and JWT mistakes — with <b>taint tracking</b> from user input to sink.</p>
            </div>
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h10M4 18h13" /><path d="m16.5 15.5 2 2 3.5-4" /></svg></div>
              <h3>Checks with annotations</h3>
              <p>Findings are posted as a native GitHub <b>Check run</b> with annotations on the exact file and line — failure for critical/high, neutral for medium-only, green when clean. Mark it required in branch protection and bad PRs can&rsquo;t merge.</p>
            </div>
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" /><path d="M8.5 11h7M8.5 14.5h4" /></svg></div>
              <h3>One summary comment</h3>
              <p>A single PR comment with the severity counts and the findings table — <b>updated in place</b> on every push, never a new comment per commit. The top finding comes with its fix.</p>
            </div>
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4.5 13.5H11L9.5 22 19 9.5h-6.5Z" /></svg></div>
              <h3>Zero config</h3>
              <p>No Action file to write, no runner minutes burned, no config to maintain. Install the App and scanning starts on the next PR. Prefer self-hosting? The Action and CLI run the identical engine.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="sample">
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">What a result looks like</div>
            <h2>Annotations where <span className="grad">the code lives</span></h2>
            <p>A real finding shape from the engine — the check fails, the line is annotated, and the fix is spelled out.</p>
          </div>
          <div className="check-card">
            <div className="check-head">
              <span className="x">✕</span>
              <b>Loophalt</b>
              <span>2 issues: 2 high · completed</span>
            </div>
            <div className="anno">
              <span className="loc">src/config.py · line 3</span>
              <div className="ttl">SEC002 — Hardcoded password</div>
              <p>Secrets baked into source leak through version control, logs and build artifacts. <b>Fix:</b> load it from an environment variable or a secrets manager, and rotate the exposed password.</p>
            </div>
            <div className="anno">
              <span className="loc">src/config.py · line 4</span>
              <div className="ttl">SEC001 — Hardcoded API key / token / secret</div>
              <p>Anyone with read access owns the credential. <b>Fix:</b> <code>os.environ[&quot;API_KEY&quot;]</code> — and rotate any key that ever landed in git history.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="rules" style={{ background: "var(--bg2)", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", paddingTop: 80 }}>
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">Coverage</div>
            <h2>What the engine <span className="grad">checks</span></h2>
            <p>Three severities only — <b>critical, high, medium</b> — so every finding is worth reading. No low-severity noise.</p>
          </div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Area</th><th>Examples</th><th>Languages</th></tr></thead>
              <tbody>
                <tr><td className="sig">Secrets</td><td>Hardcoded passwords, API keys, tokens, private keys, high-entropy strings (SEC001–SEC005)</td><td>All</td></tr>
                <tr><td className="sig">Injection</td><td>SQL injection, command injection, eval/code injection, template injection — with taint flows from request input</td><td>Python · JS/TS · Go · PHP · Ruby</td></tr>
                <tr><td className="sig">Web flaws</td><td>XSS, SSRF, path traversal, open redirects, insecure file upload, unsafe deserialization</td><td>Python · JS/TS · Go · PHP · Ruby</td></tr>
                <tr><td className="sig">Crypto &amp; auth</td><td>Weak hashes, ECB, hardcoded IVs, insecure randomness, JWT misuse, missing auth checks</td><td>Python · JS/TS · Go · PHP · Ruby</td></tr>
                <tr><td className="sig">Config &amp; IaC</td><td>TLS verification off, permissive CORS, debug mode, Terraform and Kubernetes misconfigurations, Dockerfile risks</td><td>Terraform · YAML · Dockerfiles</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">FAQ</div>
            <h2>Questions, <span className="grad">answered</span></h2>
          </div>
          <div className="faq">
            <details open>
              <summary>How is this different from the Loophalt GitHub Action?<span className="plus">+</span></summary>
              <p>Same engine, different delivery. The Action runs inside your CI from a workflow file you add to each repo. The App installs once from GitHub — no workflow file, no runner minutes, results as native Checks — and is managed from this website&rsquo;s dashboard.</p>
            </details>
            <details>
              <summary>What permissions does the App ask for?<span className="plus">+</span></summary>
              <p>Pull requests (read &amp; write) for the summary comment, Checks (read &amp; write) for the Loophalt check run, Contents (read-only) to fetch the changed files at the PR&rsquo;s head SHA, and Metadata (read-only). It never writes to your code.</p>
            </details>
            <details>
              <summary>Can it block merges?<span className="plus">+</span></summary>
              <p>Yes. The Loophalt check concludes <b>failure</b> when a PR has any critical or high finding. Add &ldquo;Loophalt&rdquo; as a required status check in branch protection and those PRs cannot merge until the findings are fixed or a maintainer overrides.</p>
            </details>
            <details>
              <summary>Is my code stored anywhere?<span className="plus">+</span></summary>
              <p>Changed files are fetched per PR, scanned in memory-isolated serverless functions, and discarded. The dashboard stores only the findings (rule, severity, file, line) — never your source code.</p>
            </details>
            <details>
              <summary>Is it really free?<span className="plus">+</span></summary>
              <p>Yes. Loophalt is MIT-licensed open source — the scanner, the Action and this web app. There is no paid tier and no telemetry.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="wrap">
          <h2>Every PR,<br /><span style={{ background: "linear-gradient(92deg,var(--accent),var(--accent2))", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>scanned before review.</span></h2>
          <p>Install the App once and let the gate do the first pass — your reviewers start from the findings, not from zero.</p>
          <div className="hero-ctas" style={{ marginBottom: 0 }}>
            <a className="btn btn-primary" href={INSTALL_URL} style={{ fontSize: "16.5px", padding: "14px 28px" }}>Install on GitHub</a>
            <a className="btn btn-ghost" href="/dashboard" style={{ fontSize: "16.5px", padding: "14px 28px" }}>Open dashboard</a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
