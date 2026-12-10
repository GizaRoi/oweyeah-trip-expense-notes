"use client";
// Last resort when the root layout itself fails: plain HTML, no app styles.
export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui", textAlign: "center", padding: "20vh 1rem" }}>
        <p>Something went wrong.</p>
        <button type="button" onClick={() => location.reload()} style={{ minHeight: 44, padding: "0 1.25rem" }}>
          Reload
        </button>
      </body>
    </html>
  );
}
