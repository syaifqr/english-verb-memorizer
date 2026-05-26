"use client";

import { useEffect, useState } from "react";
import type { DictionaryInfo, Verb } from "@/types/verb";

type VerbCardProps = {
  verb: Verb;
};

type VerbExamples = {
  example_v1: string;
  example_v2: string;
  example_v3: string;
};

function speakWord(word: string) {
  if (typeof window === "undefined") {
    return;
  }

  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = "en-US";
  utterance.rate = 0.85;

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function buildFallbackExamples(verb: Verb): VerbExamples {
  return {
    example_v1: `I need to ${verb.v1} something important today.`,
    example_v2: `Yesterday, I ${verb.v2} something important.`,
    example_v3: `I have ${verb.v3} something important before.`,
  };
}

export default function VerbCard({ verb }: VerbCardProps) {
  const [dictionary, setDictionary] = useState<DictionaryInfo | null>(null);
  const [isDictionaryLoading, setIsDictionaryLoading] = useState(true);

  const [examples, setExamples] = useState<VerbExamples>({
    example_v1: verb.example_v1 || "",
    example_v2: verb.example_v2 || "",
    example_v3: verb.example_v3 || "",
  });

  const [isExampleLoading, setIsExampleLoading] = useState(
    !(verb.example_v1 && verb.example_v2 && verb.example_v3),
  );

  useEffect(() => {
    let isMounted = true;

    async function loadDictionary() {
      try {
        setIsDictionaryLoading(true);

        const response = await fetch(
          `/api/dictionary?word=${encodeURIComponent(verb.v1)}`,
          {
            method: "GET",
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (!isMounted) {
          return;
        }

        if (response.ok) {
          setDictionary(result);
        } else {
          setDictionary(null);
        }
      } catch {
        if (isMounted) {
          setDictionary(null);
        }
      } finally {
        if (isMounted) {
          setIsDictionaryLoading(false);
        }
      }
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDictionary();

    return () => {
      isMounted = false;
    };
  }, [verb.v1]);

  return (
    <article className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="break-words text-2xl font-black text-blue-700">
            {verb.v1}
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            {verb.level} · {verb.category} · {verb.verb_type}
          </p>
        </div>

        <button
          type="button"
          onClick={() => speakWord(verb.v1)}
          className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
        >
          Pronounce
        </button>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            V1
          </p>
          <p className="mt-2 break-words text-sm font-bold text-slate-900">
            {verb.v1}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            V2
          </p>
          <p className="mt-2 break-words text-sm font-bold text-slate-900">
            {verb.v2}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            V3
          </p>
          <p className="mt-2 break-words text-sm font-bold text-slate-900">
            {verb.v3}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Arti
          </p>
          <p className="mt-2 break-words text-sm font-bold text-slate-900">
            {verb.meaning_id}
          </p>
        </div>
      </div>

      <div className="space-y-3 text-sm leading-6 text-slate-700">
        <p>
          <span className="font-bold text-slate-900">Pronunciation:</span>{" "}
          {isDictionaryLoading ? "Memuat..." : dictionary?.pronunciation || "-"}
        </p>

        <p>
          <span className="font-bold text-slate-900">Definition:</span>{" "}
          {isDictionaryLoading ? "Memuat..." : dictionary?.definition || "-"}
        </p>
      </div>

      <div className="mt-5 flex-1 rounded-2xl bg-slate-50 p-4">
        <h4 className="mb-3 text-sm font-black text-slate-900">
          Contoh Kalimat
        </h4>

        <div className="space-y-3 text-sm leading-6 text-slate-700">
          <p>
            <span className="font-bold text-blue-700">V1:</span>{" "}
            {verb.example_v1 || "Memuat contoh kalimat..."}
          </p>

          <p>
            <span className="font-bold text-blue-700">V2:</span>{" "}
            {verb.example_v2 || "Memuat contoh kalimat..."}
          </p>

          <p>
            <span className="font-bold text-blue-700">V3:</span>{" "}
            {verb.example_v3 || "Memuat contoh kalimat..."}
          </p>
        </div>
      </div>
    </article>
  );
}
