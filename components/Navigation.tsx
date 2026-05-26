import Link from 'next/link';

export function Navigation() {
  return (
    <nav className="flex flex-wrap gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <Link className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white" href="/learn">Hafalan</Link>
      <Link className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-800" href="/quiz">Quiz</Link>
      <Link className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-800" href="/login">Login</Link>
    </nav>
  );
}
