/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState, type DragEvent } from "react";
import type { Verb } from "@/types/verb";

type FormType = "v1" | "v2" | "v3";

type BlankChoice = {
  id: string;
  text: string;
  verbId: string;
  formType: FormType;
};

type BlankQuestion = {
  id: string;
  verbId: string;
  verbBase: string;
  formType: FormType;
  answer: string;
  sentence: string;
  blankSentence: string;
};

type FillBlankQuizProps = {
  words: readonly Verb[];
};

type AnswerMap = Record<string, BlankChoice | null>;

type BatchExampleResult = {
  example_v1: string;
  example_v2: string;
  example_v3: string;
};

function hashString(value: string): number {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function getAnswerByForm(word: Verb, formType: FormType): string {
  if (formType === "v1") return word.v1;
  if (formType === "v2") return word.v2;
  return word.v3;
}

function getExampleByForm(word: Verb, formType: FormType): string {
  if (formType === "v1") return word.example_v1 || "";
  if (formType === "v2") return word.example_v2 || "";
  return word.example_v3 || "";
}

function makeBlankSentence(sentence: string, answer: string): string {
  if (!sentence || !answer) {
    return "Kalimat sedang dibuat...";
  }

  const pattern = new RegExp(`\\b${escapeRegExp(answer)}\\b`, "i");

  if (pattern.test(sentence)) {
    return sentence.replace(pattern, "______");
  }

  return sentence.replace(answer, "______");
}

function buildQuestions(words: readonly Verb[]): BlankQuestion[] {
  const questions = words.slice(0, 10).map((word) => {
    const forms: FormType[] = ["v1", "v2", "v3"];
    const selectedForm = forms[hashString(`${word.id}-blank`) % forms.length];

    const answer = getAnswerByForm(word, selectedForm);
    const sentence = getExampleByForm(word, selectedForm);

    return {
      id: `${word.id}-${selectedForm}`,
      verbId: word.id,
      verbBase: word.v1,
      formType: selectedForm,
      answer,
      sentence,
      blankSentence: makeBlankSentence(sentence, answer),
    };
  });

  return [...questions].sort((firstQuestion, secondQuestion) => {
    return (
      hashString(`${firstQuestion.id}-question-order`) -
      hashString(`${secondQuestion.id}-question-order`)
    );
  });
}

function buildChoices(words: readonly Verb[]): BlankChoice[] {
  const choices = words.flatMap((word) => [
    {
      id: `${word.id}-v1-blank-choice`,
      text: word.v1,
      verbId: word.id,
      formType: "v1" as const,
    },
    {
      id: `${word.id}-v2-blank-choice`,
      text: word.v2,
      verbId: word.id,
      formType: "v2" as const,
    },
    {
      id: `${word.id}-v3-blank-choice`,
      text: word.v3,
      verbId: word.id,
      formType: "v3" as const,
    },
  ]);

  const uniqueChoices = new Map<string, BlankChoice>();

  choices.forEach((choice) => {
    const key = `${choice.verbId}-${choice.text}`;

    if (!uniqueChoices.has(key)) {
      uniqueChoices.set(key, choice);
    }
  });

  return [...uniqueChoices.values()].sort((firstChoice, secondChoice) => {
    return (
      hashString(`${firstChoice.id}-choice-order`) -
      hashString(`${secondChoice.id}-choice-order`)
    );
  });
}

function getExplanation(question: BlankQuestion): string {
  const sentence = question.sentence.toLowerCase();

  if (question.formType === "v1") {
    if (
      sentence.includes("will ") ||
      sentence.includes("can ") ||
      sentence.includes("could ") ||
      sentence.includes("should ") ||
      sentence.includes("must ") ||
      sentence.includes("may ") ||
      sentence.includes("might ") ||
      sentence.includes("to ")
    ) {
      return `Kalimat ini membutuhkan bentuk dasar "${question.answer}" karena setelah modal seperti will/can/should/must atau setelah "to", verb memakai bentuk V1.`;
    }

    return `Kalimat ini membutuhkan bentuk V1 "${question.answer}" karena konteks kalimat memakai bentuk dasar dari verb.`;
  }

  if (question.formType === "v2") {
    if (
      sentence.includes("yesterday") ||
      sentence.includes("last ") ||
      sentence.includes("ago") ||
      sentence.includes("this morning") ||
      sentence.includes("last night")
    ) {
      return `Kalimat ini membutuhkan bentuk V2 "${question.answer}" karena konteksnya menunjukkan kejadian lampau.`;
    }

    return `Kalimat ini membutuhkan bentuk V2 "${question.answer}" karena kalimatnya menceritakan aksi yang sudah terjadi di masa lalu.`;
  }

  if (
    sentence.includes("have ") ||
    sentence.includes("has ") ||
    sentence.includes("had ")
  ) {
    return `Kalimat ini membutuhkan bentuk V3 "${question.answer}" karena digunakan setelah have/has/had dalam pola perfect tense.`;
  }

  return `Kalimat ini membutuhkan bentuk V3 "${question.answer}" karena konteksnya memakai past participle.`;
}

export default function FillBlankQuiz({ words }: FillBlankQuizProps) {
  const [quizWords, setQuizWords] = useState<Verb[]>([...words]);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [selectedChoice, setSelectedChoice] = useState<BlankChoice | null>(
    null,
  );
  const [score, setScore] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingExamples, setIsGeneratingExamples] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const questions = useMemo(() => buildQuestions(quizWords), [quizWords]);
  const choices = useMemo(() => buildChoices(quizWords), [quizWords]);

  async function loadMissingExamples(currentWords: Verb[]) {
    const needExamples = currentWords.filter(
      (word) => !word.example_v1 || !word.example_v2 || !word.example_v3,
    );

    if (needExamples.length === 0) {
      return;
    }

    try {
      setIsGeneratingExamples(true);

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

      let result: {
        examples?: Record<string, BatchExampleResult>;
        error?: string;
      } = {};

      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok) {
        console.error(
          "Gagal mengambil batch examples:",
          result.error ?? response.statusText,
        );
        return;
      }

      setQuizWords((currentState) =>
        currentState.map((word) => {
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
    } catch (error) {
      if (error instanceof Error && error.message === "Failed to fetch") {
        return;
      }

      console.warn(
        "Fetch batch examples gagal:",
        error instanceof Error ? error.message : error,
      );
    } finally {
      setIsGeneratingExamples(false);
    }
  }

  useEffect(() => {
    void loadMissingExamples([...words]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);

  function setQuestionAnswer(questionId: string, choice: BlankChoice) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: choice,
    }));

    setScore(null);
    setSaveMessage("");
  }

  function handleChoiceClick(choice: BlankChoice) {
    setSelectedChoice(choice);
  }

  function handleQuestionClick(questionId: string) {
    if (!selectedChoice) return;

    setQuestionAnswer(questionId, selectedChoice);
    setSelectedChoice(null);
  }

  function handleDragStart(
    event: DragEvent<HTMLDivElement>,
    choice: BlankChoice,
  ) {
    event.dataTransfer.setData("application/json", JSON.stringify(choice));
  }

  function handleDrop(event: DragEvent<HTMLElement>, questionId: string) {
    event.preventDefault();

    const rawData = event.dataTransfer.getData("application/json");

    if (!rawData) return;

    const choice = JSON.parse(rawData) as BlankChoice;
    setQuestionAnswer(questionId, choice);
  }

  function clearAnswer(questionId: string) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: null,
    }));

    setScore(null);
    setSaveMessage("");
  }

  function isCorrect(question: BlankQuestion): boolean {
    const answer = answers[question.id];

    if (!answer) return false;

    return normalizeText(answer.text) === normalizeText(question.answer);
  }

  function getQuestionStatus(
    question: BlankQuestion,
  ): "empty" | "correct" | "wrong" {
    if (score === null) return "empty";

    return isCorrect(question) ? "correct" : "wrong";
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
        throw new Error("Gagal menyimpan skor.");
      }

      setSaveMessage("Skor pengujian kalimat berhasil disimpan.");
    } catch {
      setSaveMessage("Skor belum bisa disimpan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function checkAnswers() {
    let correctCount = 0;

    questions.forEach((question) => {
      if (isCorrect(question)) {
        correctCount += 1;
      }
    });

    setScore(correctCount);
    await saveQuizResult(correctCount, questions.length);
  }

  if (questions.length === 0) {
    return (
      <section className="rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">
          Pengujian Kalimat Kosong
        </h2>

        <p className="mt-2 text-slate-600">Belum ada kata untuk diuji.</p>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="sticky top-0 z-30 rounded-b-2xl border bg-white/95 p-5 shadow-md backdrop-blur">
        <div className="mb-4 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Pengujian Kalimat Kosong
            </h2>

            <p className="mt-1 text-sm text-slate-600">
              Pilih kata yang paling tepat, lalu letakkan ke bagian kosong pada
              kalimat.
            </p>
          </div>

          <button
            type="button"
            onClick={checkAnswers}
            disabled={isSaving || isGeneratingExamples}
            className="rounded-xl bg-purple-600 px-5 py-3 font-bold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isSaving ? "Menyimpan..." : "Cek Jawaban Kalimat"}
          </button>
        </div>

        {isGeneratingExamples && (
          <div className="mb-4 rounded-xl bg-yellow-50 p-3 text-sm text-yellow-700">
            Sedang membuat beberapa kalimat soal...
          </div>
        )}

        {selectedChoice && (
          <div className="mb-4 rounded-xl bg-purple-50 p-3 text-sm text-purple-700">
            Pilihan aktif:{" "}
            <span className="font-bold">{selectedChoice.text}</span>. Klik kotak
            kosong pada kalimat untuk meletakkannya.
          </div>
        )}

        <div className="max-h-40 overflow-y-auto rounded-2xl bg-slate-50 p-3">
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
                      ? "bg-purple-600 text-white ring-4 ring-purple-100"
                      : "bg-purple-100 text-purple-800 hover:bg-purple-200"
                  }`}
                >
                  {choice.text}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <div className="space-y-4">
          {questions.map((question, index) => {
            const answer = answers[question.id];
            const status = getQuestionStatus(question);

            let dropClass =
              "inline-flex min-w-32 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed px-4 py-2 text-base font-black transition";

            if (status === "correct") {
              dropClass += " border-green-500 bg-green-50 text-green-700";
            } else if (status === "wrong") {
              dropClass += " border-red-500 bg-red-50 text-red-700";
            } else {
              dropClass += selectedChoice
                ? " border-purple-400 bg-purple-50 text-purple-700 hover:border-purple-600"
                : " border-slate-300 bg-white text-slate-700";
            }

            const sentenceParts = question.blankSentence.split("______");

            return (
              <div
                key={question.id}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
              >
                <div className="mb-4 flex items-center gap-2 text-sm">
                  <span className="rounded-full bg-slate-900 px-3 py-1 font-bold text-white">
                    {index + 1}
                  </span>
                </div>

                <div className="text-lg font-semibold leading-10 text-slate-900">
                  <span>{sentenceParts[0]}</span>

                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => handleQuestionClick(question.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        handleQuestionClick(question.id);
                      }
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleDrop(event, question.id)}
                    className={dropClass}
                  >
                    {answer?.text ?? "Drop di sini"}
                  </span>

                  <span>{sentenceParts.slice(1).join("______")}</span>
                </div>

                {answer && (
                  <button
                    type="button"
                    onClick={() => clearAnswer(question.id)}
                    className="mt-3 text-sm font-bold text-red-500 hover:text-red-700"
                  >
                    Hapus jawaban
                  </button>
                )}

                {score !== null && (
                  <div
                    className={`mt-4 rounded-xl p-4 text-sm leading-6 ${
                      isCorrect(question)
                        ? "bg-green-50 text-green-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    <p className="font-bold">
                      {isCorrect(question) ? "Benar." : "Jawaban belum tepat."}
                    </p>

                    {!isCorrect(question) && (
                      <p className="mt-1">
                        Jawaban benar:{" "}
                        <span className="font-bold">{question.answer}</span>
                      </p>
                    )}

                    <p className="mt-1">
                      <span className="font-bold">Alasan:</span>{" "}
                      {getExplanation(question)}
                    </p>

                    <p className="mt-1">
                      <span className="font-bold">Kalimat lengkap:</span>{" "}
                      {question.sentence}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {score !== null && (
          <p className="mt-5 text-lg font-black text-slate-900">
            Skor kalimat kosong: {score} / {questions.length}
          </p>
        )}

        {saveMessage && (
          <p className="mt-2 text-sm text-slate-600">{saveMessage}</p>
        )}
      </div>
    </section>
  );
}
