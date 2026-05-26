import Link from "next/link";
import { redirect } from "next/navigation";
import DragDropQuiz from "@/components/DragDropQuiz";
import { createServerSupabaseClient } from "@/lib/supabaseServer";
import type { Verb } from "@/types/verb";

async function getQuizWords(): Promise<Verb[]> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  try {
    const response = await fetch(`${baseUrl}/api/quiz-words`, {
      cache: "no-store",
    });

    const result = await response.json();

    return result.words ?? [];
  } catch {
    return [];
  }
}

export default async function QuizPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const words = await getQuizWords();

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black text-slate-900">
            Pengujian Kata Sebelumnya
          </h1>
          <p className="mt-1 text-slate-600">
            Quiz ini memakai kata dari set hafalan sebelum kamu melakukan
            refresh.
          </p>
        </div>

        <Link
          href="/learn"
          className="rounded-xl bg-slate-100 px-5 py-3 text-center font-bold text-slate-800 transition hover:bg-slate-200"
        >
          Kembali ke Hafalan
        </Link>
      </div>

      <DragDropQuiz words={words} />
    </main>
  );
}
