import Link from "next/link";

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-split">
      <aside className="auth-aside">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true" />
          Ello
        </Link>
        <p className="auth-aside-lead">Every call answered. Every offer delivered.</p>
        <ul className="auth-aside-list">
          <li>Answers in your business’s own voice</li>
          <li>Writes bookings straight to the diary</li>
          <li>Calls your subscribers with this week’s offer</li>
        </ul>
      </aside>
      <div className="auth-panel">{children}</div>
    </div>
  );
}
