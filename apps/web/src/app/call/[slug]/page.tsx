import Link from "next/link";
import { getPublicLine, retellSettings } from "@ello/core";
import { CallLine } from "@/components/call-line";

export const instant = false;

export default async function PublicCallPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const line = await getPublicLine(slug);
  const retellReady = Boolean(retellSettings());

  return (
    <main className="public-call">
      <header className="public-call-head">
        <Link className="brand brand-light" href="/">
          <span className="brand-mark" aria-hidden="true" />
          Ello
        </Link>
      </header>
      {line && retellReady ? (
        <CallLine
          businessName={line.name}
          publicMode
          startPath={`/api/call/${encodeURIComponent(line.slug)}/web-call`}
        />
      ) : (
        <section className="call-shell call-shell-solo">
          <div className="call-board">
            <div className="call-board-top">
              <p className="call-kicker">Line</p>
              <h1>
                {line
                  ? "This line cannot start a call right now"
                  : "This line is not available"}
              </h1>
              <p className="hint">
                {line
                  ? "The calling service is not configured."
                  : "The business may be offline, or this link is not in service."}
              </p>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
