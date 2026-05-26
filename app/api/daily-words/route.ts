import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabaseServer";

type VerbRow = {
  id: string;
  v1: string;
  v2: string;
  v3: string;
  meaning_id: string;
  level: string;
  category: string;
  verb_type: string;
  batch_number: number;
};

function shuffleArray<T>(items: T[]): T[] {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const temporary = shuffled[index];

    shuffled[index] = shuffled[randomIndex];
    shuffled[randomIndex] = temporary;
  }

  return shuffled;
}

async function createNewWordSet(userId: string) {
  const supabase = await createServerSupabaseClient();

  const { data: previousWords, error: previousError } = await supabase
    .from("daily_words")
    .select("verb_id, set_number")
    .eq("user_id", userId);

  if (previousError) {
    throw previousError;
  }

  const usedVerbIds = new Set(previousWords?.map((item) => item.verb_id) ?? []);

  const maxSetNumber =
    previousWords?.reduce((max, item) => {
      return Math.max(max, item.set_number ?? 1);
    }, 0) ?? 0;

  const nextSetNumber = maxSetNumber + 1;

  const { data: verbs, error: verbsError } = await supabase
    .from("verbs")
    .select(
      "id, v1, v2, v3, meaning_id, level, category, verb_type, batch_number, example_v1, example_v2, example_v3",
    )
    .eq("is_active", true);

  if (verbsError) {
    throw verbsError;
  }

  const availableVerbs = (verbs ?? []).filter(
    (verb: VerbRow) => !usedVerbIds.has(verb.id),
  );

  const selectedVerbs = shuffleArray(availableVerbs).slice(0, 10);

  if (selectedVerbs.length === 0) {
    return [];
  }

  const today = new Date().toISOString().split("T")[0];

  const rowsToInsert = selectedVerbs.map((verb) => ({
    user_id: userId,
    verb_id: verb.id,
    study_date: today,
    set_number: nextSetNumber,
    is_current: true,
  }));

  const { error: insertError } = await supabase
    .from("daily_words")
    .insert(rowsToInsert);

  if (insertError) {
    throw insertError;
  }

  return selectedVerbs;
}

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "User belum login." }, { status: 401 });
    }

    const { data: currentWords, error: currentError } = await supabase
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
      .eq("is_current", true)
      .order("created_at", { ascending: true });

    if (currentError) {
      throw currentError;
    }

    const words =
      currentWords
        ?.map((item) => item.verbs)
        .filter(Boolean)
        .flat() ?? [];

    if (words.length > 0) {
      return NextResponse.json({ words });
    }

    const newWords = await createNewWordSet(user.id);

    return NextResponse.json({ words: newWords });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: "Gagal mengambil kata hafalan." },
      { status: 500 },
    );
  }
}

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "User belum login." }, { status: 401 });
    }

    const { error: updateError } = await supabase
      .from("daily_words")
      .update({ is_current: false })
      .eq("user_id", user.id)
      .eq("is_current", true);

    if (updateError) {
      throw updateError;
    }

    const newWords = await createNewWordSet(user.id);

    if (newWords.length === 0) {
      return NextResponse.json(
        {
          error:
            "Semua kata sudah pernah ditampilkan. Tambahkan batch kata baru ke database.",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({ words: newWords });
  } catch (error) {
    console.error("Refresh kata error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Gagal refresh kata.",
      },
      { status: 500 },
    );
  }
}
