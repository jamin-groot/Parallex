import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="notfound">
      <h1>Not available</h1>
      <p>This page does not exist or you do not have access to it.</p>
      <Link href="/">Return to your workspace</Link>
    </main>
  );
}
