"use client";

import { useMemo, useState, type DragEvent } from "react";
import type { Verb } from "@/types/verb";

type AnswerType = "v1" | "v2" | "v3" | "meaning";

type DragChoice = {
  readonly id: string;
  readonly text: string;
  readonly type: AnswerType;
  readonly verbId: string;
};

type AnswerMap = Record<string, DragChoice | null>;

type DragDropQuizProps = {
  readonly words: readonly Verb[];
};

function hashString(value: string): number {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash);
}

function buildChoices(words: readonly Verb[]): DragChoice[] {
  const allChoices = words.flatMap((word) => [
    {
      id: `${word.id}-v1`,
      text: word.v1,
      type: "v1" as const,
      verbId: word.id,
    },
    {
      id: `${word.id}-v2`,
      text: word.v2,
      type: "v2" as const,
      verbId: word.id,
    },
    {
      id: `${word.id}-v3`,
      text: word.v3,
      type: "v3" as const,
      verbId: word.id,
    },
    {
      id: `${word.id}-meaning`,
      text: word.meaning_id,
      type: "meaning" as const,
      verbId: word.id,
    },
  ]);

  return [...allChoices].sort((firstChoice, secondChoice) => {
    return hashString(firstChoice.id) - hashString(secondChoice.id);
  });
}

function getExpectedText(word: Verb, targetType: AnswerType): string {
  if (targetType === "v1") {
    return word.v1;
  }

  if (targetType === "v2") {
    return word.v2;
  }

  if (targetType === "v3") {
    return word.v3;
  }

  return word.meaning_id;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

export default function DragDropQuiz({ words }: DragDropQuizProps) {
  const choices = useMemo(() => buildChoices(words), [words]);

  const [answers, setAnswers] = useState<AnswerMap>({});
  const [selectedChoice, setSelectedChoice] = useState<DragChoice | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  function setAnswer(
    verbId: string,
    targetType: AnswerType,
    choice: DragChoice,
  ) {
    const answerKey = `${verbId}-${targetType}`;

    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [answerKey]: choice,
    }));

    setScore(null);
    setSaveMessage("");
  }

  function handleChoiceClick(choice: DragChoice) {
    setSelectedChoice(choice);
  }

  function handleTargetClick(verbId: string, targetType: AnswerType) {
    if (!selectedChoice) {
      return;
    }

    setAnswer(verbId, targetType, selectedChoice);
    setSelectedChoice(null);
  }

  function handleDragStart(
    event: DragEvent<HTMLDivElement>,
    choice: DragChoice,
  ) {
    event.dataTransfer.setData("application/json", JSON.stringify(choice));
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>,
    verbId: string,
    targetType: AnswerType,
  ) {
    event.preventDefault();

    const rawData = event.dataTransfer.getData("application/json");

    if (!rawData) {
      return;
    }

    const choice = JSON.parse(rawData) as DragChoice;

    setAnswer(verbId, targetType, choice);
  }

  function clearAnswer(verbId: string, targetType: AnswerType) {
    const answerKey = `${verbId}-${targetType}`;

    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [answerKey]: null,
    }));

    setScore(null);
    setSaveMessage("");
  }

  function isAnswerCorrect(word: Verb, targetType: AnswerType): boolean {
    const answerKey = `${word.id}-${targetType}`;
    const answer = answers[answerKey];

    if (!answer) {
      return false;
    }

    const expectedText = getExpectedText(word, targetType);

    return normalizeText(answer.text) === normalizeText(expectedText);
  }

  function getAnswerStatus(
    word: Verb,
    targetType: AnswerType,
  ): "empty" | "correct" | "wrong" {
    if (score === null) {
      return "empty";
    }

    const answerKey = `${word.id}-${targetType}`;
    const answer = answers[answerKey];

    if (!answer) {
      return "wrong";
    }

    return isAnswerCorrect(word, targetType) ? "correct" : "wrong";
  }

  async function saveQuizResult(finalScore: number, total: number) {
    try {
      setIsSaving(true);
      setSaveMessage("");

      const response = await fetch("/api/quiz-results", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          score: finalScore,
          total,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save quiz result");
      }

      setSaveMessage("Skor berhasil disimpan.");
    } catch {
      setSaveMessage("Skor belum bisa disimpan. Pastikan kamu sudah login.");
    } finally {
      setIsSaving(false);
    }
  }

  async function checkAnswers() {
    let correctCount = 0;
    const total = words.length * 4;

    words.forEach((word) => {
      const targets: AnswerType[] = ["v1", "v2", "v3", "meaning"];

      targets.forEach((targetType) => {
        if (isAnswerCorrect(word, targetType)) {
          correctCount += 1;
        }
      });
    });

    setScore(correctCount);
    await saveQuizResult(correctCount, total);
  }

  if (words.length === 0) {
    return (
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900">Belum Ada Quiz</h2>
        <p className="mt-2 text-gray-600">
          Belum ada kata dari set sebelumnya. Klik Refresh Kata di halaman
          hafalan terlebih dahulu, lalu kembali ke halaman pengujian.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-30 rounded-b-2xl border bg-white/95 p-5 shadow-md backdrop-blur">
        <h2 className="mb-2 text-xl font-bold text-gray-900">
          Pilihan Jawaban
        </h2>

        <p className="mb-4 text-sm text-gray-600">
          Kamu bisa drag jawaban ke kotak, atau klik pilihan lalu klik kotak
          tujuan. Cara klik lebih mudah untuk layar panjang.
        </p>

        {selectedChoice && (
          <div className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-700">
            Pilihan aktif:{" "}
            <span className="font-bold">{selectedChoice.text}</span>. Klik kotak
            tujuan untuk meletakkannya.
          </div>
        )}

        <div className="max-h-32 overflow-y-auto rounded-2xl bg-slate-50 p-3">
          <div className="flex flex-wrap gap-3">
            {choices.map((choice) => {
              const isSelected = selectedChoice?.id === choice.id;

              return (
                <div
                  key={choice.id}
                  draggable
                  onClick={() => handleChoiceClick(choice)}
                  onDragStart={(event) => handleDragStart(event, choice)}
                  className={`cursor-pointer rounded-xl px-4 py-2 font-semibold transition active:cursor-grabbing ${
                    isSelected
                      ? "bg-blue-600 text-white ring-4 ring-blue-100"
                      : "bg-blue-100 text-blue-800 hover:bg-blue-200"
                  }`}
                >
                  {choice.text}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Letakkan Jawaban
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Kalau V2 dan V3 bentuknya sama, posisi keduanya tetap dianggap
              benar selama teks jawabannya sesuai.
            </p>
          </div>

          <button
            type="button"
            onClick={checkAnswers}
            disabled={isSaving}
            className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {isSaving ? "Menyimpan..." : "Cek Jawaban"}
          </button>
        </div>

        <div className="space-y-4">
          {words.map((word) => (
            <div
              key={word.id}
              className="rounded-xl border border-gray-200 p-4"
            >
              <h3 className="mb-3 font-bold text-gray-800">
                Verb utama: {word.v1}
              </h3>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {(["v1", "v2", "v3", "meaning"] as const).map((targetType) => {
                  const answerKey = `${word.id}-${targetType}`;
                  const answer = answers[answerKey];
                  const status = getAnswerStatus(word, targetType);

                  let boxClass =
                    "min-h-24 rounded-xl border-2 border-dashed p-3 text-center transition";

                  if (status === "correct") {
                    boxClass += " border-green-500 bg-green-50";
                  } else if (status === "wrong") {
                    boxClass += " border-red-500 bg-red-50";
                  } else {
                    boxClass += selectedChoice
                      ? " border-blue-300 bg-blue-50 hover:border-blue-500"
                      : " border-gray-300 bg-white";
                  }

                  return (
                    <div
                      key={answerKey}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleTargetClick(word.id, targetType)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          handleTargetClick(word.id, targetType);
                        }
                      }}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => handleDrop(event, word.id, targetType)}
                      className={boxClass}
                    >
                      <p className="mb-2 text-sm font-semibold uppercase text-gray-500">
                        {targetType === "meaning" ? "Arti" : targetType}
                      </p>

                      <p className="font-bold text-gray-800">
                        {answer?.text ?? "Klik/drop di sini"}
                      </p>

                      {answer && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            clearAnswer(word.id, targetType);
                          }}
                          className="mt-2 text-xs font-bold text-red-500 hover:text-red-700"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {score !== null && (
          <p className="mt-5 text-lg font-bold text-gray-900">
            Skor: {score} / {words.length * 4}
          </p>
        )}

        {saveMessage && (
          <p className="mt-2 text-sm text-gray-600">{saveMessage}</p>
        )}
      </div>
    </div>
  );
}
