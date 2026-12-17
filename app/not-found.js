import Link from "next/link";

export default function NotFound() {
  return (
    <main className="section lost">
      <h1>No lights at this address.</h1>
      <Link className="btn" href="/">Back to the hillside</Link>
    </main>
  );
}
