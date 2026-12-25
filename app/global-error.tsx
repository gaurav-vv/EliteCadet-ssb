"use client";

// Last-resort boundary (the root layout itself failed), so it brings its own
// <html> and plain styles.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "-apple-system, Inter, sans-serif", background: "#F5F5F7", color: "#1C1C1E", margin: 0 }}>
        <main style={{ maxWidth: 480, margin: "15vh auto", padding: "0 24px", textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
          <p style={{ color: "#6E6E73" }}>Please try again. Nothing you saved has been lost.</p>
          <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 20px", borderRadius: 14, border: "1px solid rgba(0,0,0,0.08)", background: "#fff", fontSize: 15 }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
