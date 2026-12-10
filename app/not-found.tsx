import Link from "next/link";

export default function NotFound() {
  return (
    <main className="frame flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-lg font-medium">Nothing here</p>
      <p className="text-muted">This page doesn&apos;t exist, or the trip was deleted.</p>
      <Link href="/" className="pill grid h-11 place-items-center px-5">
        Go to OweYeah
      </Link>
    </main>
  );
}
