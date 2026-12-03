import type { SessionUser } from "@/lib/session";

export function Logo() {
  return (
    <a className="logo" href="/">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/loophalt-logo.png" alt="Loophalt logo" width="30" height="30" />
      Loophalt
    </a>
  );
}

export default function SiteNav({ user }: { user: SessionUser | null }) {
  return (
    <nav className="site">
      <div className="wrap nav-in">
        <Logo />
        <div className="nav-links">
          <a href="/#how">How it works</a>
          <a href="/#features">Features</a>
          <a href="/#rules">Coverage</a>
          <a href="/#faq">FAQ</a>
        </div>
        <div className="nav-right">
          {user ? (
            <>
              <span className="user-chip">
                {user.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatar_url} alt="" />
                ) : null}
                {user.login}
              </span>
              <a className="btn btn-ghost btn-sm" href="/api/auth/logout">Log out</a>
            </>
          ) : (
            <a className="btn btn-ghost btn-sm" href="/login">Login with GitHub</a>
          )}
          <a className="btn btn-primary btn-sm" href="/dashboard">Open dashboard</a>
        </div>
      </div>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <div className="fam">
            <Logo />
            <p>
              Part of the <b style={{ color: "var(--text)" }}>Loophalt family</b> of free,
              open-source security tools — built and dogfooded in the open by the loophalt org.
            </p>
          </div>
          <div className="foot-links">
            <div>
              <h5>Project</h5>
              <a href="https://github.com/loophalt/loophalt-app">This web app</a>
              <a href="https://github.com/loophalt/loophalt">Loophalt scanner (CLI + Action)</a>
              <a href="https://frinjo.me/loophalt">frinjo.me/loophalt</a>
              <a href="/dashboard">Dashboard</a>
            </div>
            <div>
              <h5>Loophalt family</h5>
              <a href="https://github.com/loophalt/mergegate">MergeGate — PR triage</a>
              <a href="https://github.com/loophalt/mergegate-app">MergeGate web app</a>
              <a href="https://github.com/loophalt">github.com/loophalt</a>
            </div>
          </div>
        </div>
        <div className="foot-base">
          <span>Loophalt App — free, open-source PR security scanning. MIT licensed.</span>
          <span>GitHub App · No tracking</span>
        </div>
      </div>
    </footer>
  );
}
