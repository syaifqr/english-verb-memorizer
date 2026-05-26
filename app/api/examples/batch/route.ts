import Groq from "groq-sdk";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabaseServer";

type ExampleResponse = {
  example_v1: string;
  example_v2: string;
  example_v3: string;
};

type VerbRow = {
  id: string;
  v1: string;
  v2: string;
  v3: string;
  meaning_id: string;
  level: string;
  category: string;
  verb_type: string;
  example_v1: string | null;
  example_v2: string | null;
  example_v3: string | null;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isValidExampleResponse(value: unknown): value is ExampleResponse {
  if (!value || typeof value !== "object") return false;

  const data = value as Record<string, unknown>;

  return (
    typeof data.example_v1 === "string" &&
    typeof data.example_v2 === "string" &&
    typeof data.example_v3 === "string"
  );
}

function extractJson(text: string): string {
  const cleaned = text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1) {
    throw new Error(`JSON tidak ditemukan: ${cleaned}`);
  }

  return cleaned.slice(start, end + 1);
}

async function generateExamplesWithGroq(
  groq: Groq,
  verb: VerbRow,
): Promise<ExampleResponse> {
  const completion = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    temperature: 0.7,
    max_tokens: 300,
    response_format: {
      type: "json_object",
    },
    messages: [
      {
        role: "system",
        content:
          "You create short, natural English example sentences. Return valid JSON only.",
      },
      {
        role: "user",
        content: `
Create 3 natural English example sentences for this verb.

Verb data:
- V1: ${verb.v1}
- V2: ${verb.v2}
- V3: ${verb.v3}
- Indonesian meaning: ${verb.meaning_id}
- CEFR level: ${verb.level}
- Category: ${verb.category}
- Verb type: ${verb.verb_type}

Rules:
1. example_v1 must use "${verb.v1}" correctly.
2. example_v2 must use "${verb.v2}" correctly.
3. example_v3 must use "${verb.v3}" correctly, usually with have/has/had.
4. Use different contexts.
5. Do not use "something important".
6. Keep each sentence short and natural.

Return JSON only:
{
  "example_v1": "...",
  "example_v2": "...",
  "example_v3": "..."
}
`,
      },
    ],
  });

  const text = completion.choices[0]?.message?.content ?? "";
  const parsed: unknown = JSON.parse(extractJson(text));

  if (!isValidExampleResponse(parsed)) {
    throw new Error("Format JSON dari Groq tidak valid.");
  }

  return parsed;
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "User belum login." }, { status: 401 });
    }

    const body = await request.json();
    const verbIds = body?.verbIds;

    if (!Array.isArray(verbIds) || verbIds.length === 0) {
      return NextResponse.json(
        { error: "verbIds wajib dikirim." },
        { status: 400 },
      );
    }

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "GROQ_API_KEY belum diatur di .env.local." },
        { status: 500 },
      );
    }

    const { data: verbs, error: verbsError } = await supabase
      .from("verbs")
      .select(
        `
        id,
        v1,
        v2,
        v3,
        meaning_id,
        level,
        category,
        verb_type,
        example_v1,
        example_v2,
        example_v3
        `,
      )
      .in("id", verbIds);

    if (verbsError) {
      throw verbsError;
    }

    const groq = new Groq({ apiKey });
    const results: Record<string, ExampleResponse> = {};

    for (const verb of (verbs ?? []) as VerbRow[]) {
      if (verb.example_v1 && verb.example_v2 && verb.example_v3) {
        results[verb.id] = {
          example_v1: verb.example_v1,
          example_v2: verb.example_v2,
          example_v3: verb.example_v3,
        };
        continue;
      }

      try {
        const examples = await generateExamplesWithGroq(groq, verb);

        await supabase
          .from("verbs")
          .update({
            example_v1: examples.example_v1,
            example_v2: examples.example_v2,
            example_v3: examples.example_v3,
          })
          .eq("id", verb.id);

        results[verb.id] = examples;

        await sleep(700);
      } catch (error) {
        console.error(`Gagal generate example untuk ${verb.v1}:`, error);
      }
    }

    return NextResponse.json({ examples: results });
  } catch (error) {
    console.error("Batch examples error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal generate batch examples.",
      },
      { status: 500 },
    );
  }
}
