"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-GH">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", textAlign: "center" }}>
        <h1>Something went wrong</h1>
        <p>The app couldn&apos;t load. Check your internet connection, then try again.</p>
        <button onClick={reset} style={{ marginTop: "1.5rem", padding: "0.75rem 1.5rem", fontSize: "1rem" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
