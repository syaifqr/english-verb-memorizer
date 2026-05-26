import Link from "next/link";
import { redirect } from "next/navigation";
import DragDropQuiz from "@/components/DragDropQuiz";
import { createServerSupabaseClient } from "@/lib/supabaseServer";
import type { Verb } from "@/types/verb";
import FillBlankQuiz from "@/components/FillBlankQuiz";

export default async function QuizPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: previousSets, error: setError } = await supabase
    .from("daily_words")
    .select("set_number")
    .eq("user_id", user.id)
    .eq("is_current", false)
    .order("set_number", { ascending: false })
    .limit(1);

  if (setError) {
    console.error("Quiz previous set error:", setError);
  }

  const previousSetNumber = previousSets?.[0]?.set_number;

  let words: Verb[] = [];

  if (previousSetNumber) {
    const { data: quizWords, error: quizError } = await supabase
      .from("daily_words")
      .select(
        `
        set_number,
        verbs (
          id,
          v1,
          v2,
          v3,
          meaning_id,
          level,
          category,
          verb_type,
          batch_number,
          example_v1,
          example_v2,
          example_v3
        )
      `,
      )
      .eq("user_id", user.id)
      .eq("set_number", previousSetNumber)
      .eq("is_current", false)
      .order("created_at", { ascending: true });

    if (quizError) {
      console.error("Quiz words error:", quizError);
    }

    words =
      (quizWords
        ?.map((item) => item.verbs)
        .filter(Boolean)
        .flat() as Verb[]) ?? [];
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Pengujian Kata</h1>

          <p className="mt-2 text-slate-600">
            Quiz memakai kata-kata dari set hafalan sebelum kamu menekan tombol
            Refresh Kata.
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
      <div className="mt-8">
        <FillBlankQuiz words={words} />
      </div>
    </main>
  );
}
