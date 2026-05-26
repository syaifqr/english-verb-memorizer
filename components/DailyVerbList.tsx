"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Verb } from "@/types/verb";
import VerbCard from "@/components/VerbCard";

export function DailyVerbList() {
  const [words, setWords] = useState<Verb[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [message, setMessage] = useState("");

  async function loadExamplesForWords(currentWords: Verb[]) {
    const needExamples = currentWords.filter(
      (word) => !word.example_v1 || !word.example_v2 || !word.example_v3,
    );

    if (needExamples.length === 0) {
      return;
    }

    const response = await fetch("/api/examples/batch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        verbIds: needExamples.map((word) => word.id),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error(result.error);
      return;
    }

    setWords((currentWordsState) =>
      currentWordsState.map((word) => {
        const generated = result.examples?.[word.id];

        if (!generated) {
          return word;
        }

        return {
          ...word,
          example_v1: generated.example_v1,
          example_v2: generated.example_v2,
          example_v3: generated.example_v3,
        };
      }),
    );
  }

  async function loadWords() {
    try {
      setMessage("");

      const response = await fetch("/api/daily-words", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Gagal mengambil kata.");
      }

      const loadedWords = result.words ?? [];
      setWords(loadedWords);
      void loadExamplesForWords(loadedWords);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal mengambil kata.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshWords() {
    const confirmed = window.confirm(
      "Refresh kata akan mengganti 10 kata hafalan saat ini. Kata lama akan masuk ke fitur pengujian. Lanjutkan?",
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsRefreshing(true);
      setMessage("");

      const response = await fetch("/api/daily-words", {
        method: "POST",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Gagal refresh kata.");
      }

      const refreshedWords = result.words ?? [];
      setWords(refreshedWords);
      void loadExamplesForWords(refreshedWords);
      setMessage(
        "Kata berhasil direfresh. Kata sebelumnya sudah masuk ke fitur pengujian.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal refresh kata.",
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    /*
      ESLint React Compiler memperingatkan setState di dalam effect.
      Untuk kasus ini effect dipakai hanya untuk initial fetch data dari API.
    */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadWords();
  }, []);

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <p className="text-slate-600">Memuat kata hafalan...</p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Set Hafalan Aktif
            </h2>

            <p className="mt-1 text-sm text-slate-600">
              Kata ini akan tetap sama sampai kamu menekan tombol Refresh Kata.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/quiz"
              className="rounded-xl bg-emerald-600 px-5 py-3 text-center font-bold text-white transition hover:bg-emerald-700"
            >
              Mulai Pengujian
            </Link>

            <button
              type="button"
              onClick={refreshWords}
              disabled={isRefreshing}
              className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing ? "Merefresh..." : "Refresh Kata"}
            </button>
          </div>
        </div>

        {message && (
          <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-700">
            {message}
          </p>
        )}
      </div>

      {words.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-slate-600">
            Tidak ada kata aktif. Coba klik Refresh Kata, atau tambahkan data
            verb baru.
          </p>
        </div>
      ) : (
        <div className="grid items-stretch gap-6 md:grid-cols-2">
          {words.map((word) => (
            <VerbCard key={word.id} verb={word} />
          ))}
        </div>
      )}
    </section>
  );
}
