import Link from "next/link";

export default function Home() {
  return (
    <main className="home">
      <p className="home-brand">Ello</p>
      <h1>The dealership line that always picks up.</h1>
      <p className="home-copy">
        A live voice receptionist for workshop bookings — speak, book, and hand
        off when a human should take it.
      </p>
      <div className="home-actions">
        <Link className="answer-link" href="/receptionist">
          Start a demo call
        </Link>
        <Link className="ghost-link" href="/dashboard">
          Staff dashboard
        </Link>
      </div>
    </main>
  );
}
