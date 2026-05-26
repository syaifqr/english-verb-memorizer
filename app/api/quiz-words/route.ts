import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabaseServer";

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

    const { data: previousSets, error: setError } = await supabase
      .from("daily_words")
      .select("set_number")
      .eq("user_id", user.id)
      .eq("is_current", false)
      .order("set_number", { ascending: false })
      .limit(1);

    if (setError) {
      throw setError;
    }

    const previousSetNumber = previousSets?.[0]?.set_number;

    if (!previousSetNumber) {
      return NextResponse.json({ words: [] });
    }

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
          batch_number
        )
      `,
      )
      .eq("user_id", user.id)
      .eq("set_number", previousSetNumber)
      .eq("is_current", false)
      .order("created_at", { ascending: true });

    if (quizError) {
      throw quizError;
    }

    const words =
      quizWords
        ?.map((item) => item.verbs)
        .filter(Boolean)
        .flat() ?? [];

    return NextResponse.json({ words });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: "Gagal mengambil kata untuk quiz." },
      { status: 500 },
    );
  }
}
