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

function isValidExampleResponse(value: unknown): value is ExampleResponse {
  if (!value || typeof value !== "object") {
    return false;
  }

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
    throw new Error(`JSON tidak ditemukan dari respons Groq: ${cleaned}`);
  }

  return cleaned.slice(start, end + 1);
}

function buildFallbackExamples(verb: VerbRow): ExampleResponse {
  return {
    example_v1: `Contoh V1 untuk "${verb.v1}" belum berhasil dibuat.`,
    example_v2: `Contoh V2 untuk "${verb.v2}" belum berhasil dibuat.`,
    example_v3: `Contoh V3 untuk "${verb.v3}" belum berhasil dibuat.`,
  };
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "User belum login." }, { status: 401 });
    }

    const body = await request.json();
    const verbId = body?.verbId;

    if (!verbId || typeof verbId !== "string") {
      return NextResponse.json(
        { error: "verbId wajib dikirim." },
        { status: 400 },
      );
    }

    const { data: verb, error: verbError } = await supabase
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
      .eq("id", verbId)
      .single<VerbRow>();

    if (verbError || !verb) {
      return NextResponse.json(
        { error: "Verb tidak ditemukan." },
        { status: 404 },
      );
    }

    if (verb.example_v1 && verb.example_v2 && verb.example_v3) {
      return NextResponse.json({
        example_v1: verb.example_v1,
        example_v2: verb.example_v2,
        example_v3: verb.example_v3,
        source: "cache",
      });
    }

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "GROQ_API_KEY belum diatur di .env.local." },
        { status: 500 },
      );
    }

    const groq = new Groq({
      apiKey,
    });

    const systemPrompt = `
You are an English learning assistant.
Your task is to create short, natural, beginner-friendly English example sentences.
Always return valid JSON only.
Do not include markdown.
Do not include explanations.
`;

    const userPrompt = `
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
1. example_v1 must use the V1 form "${verb.v1}" correctly.
2. example_v2 must use the V2 form "${verb.v2}" correctly.
3. example_v3 must use the V3 form "${verb.v3}" correctly, usually with have/has/had.
4. The sentences must sound natural.
5. The sentences must use different contexts.
6. Do not use "something important".
7. Do not use the same template for every verb.
8. Keep each sentence short and easy for Indonesian learners.

Return only this JSON format:
{
  "example_v1": "...",
  "example_v2": "...",
  "example_v3": "..."
}
`;

    let examples: ExampleResponse;

    try {
      const completion = await groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        temperature: 0.8,
        max_tokens: 300,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
      });

      const text = completion.choices[0]?.message?.content ?? "";
      const jsonText = extractJson(text);
      const parsed: unknown = JSON.parse(jsonText);

      if (!isValidExampleResponse(parsed)) {
        throw new Error("Format JSON dari Groq tidak valid.");
      }

      examples = parsed;
    } catch (groqError) {
      console.error("Groq error:", groqError);

      examples = buildFallbackExamples(verb);

      return NextResponse.json(
        {
          ...examples,
          source: "fallback",
          error:
            groqError instanceof Error
              ? groqError.message
              : "Groq gagal membuat example.",
        },
        { status: 200 },
      );
    }

    const { error: updateError } = await supabase
      .from("verbs")
      .update({
        example_v1: examples.example_v1,
        example_v2: examples.example_v2,
        example_v3: examples.example_v3,
      })
      .eq("id", verb.id);

    if (updateError) {
      return NextResponse.json(
        { error: "Gagal menyimpan example ke Supabase." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      example_v1: examples.example_v1,
      example_v2: examples.example_v2,
      example_v3: examples.example_v3,
      source: "generated",
    });
  } catch (error) {
    console.error("Examples API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal generate example.",
      },
      { status: 500 },
    );
  }
}
