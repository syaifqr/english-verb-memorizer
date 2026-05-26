"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabaseClient";

type AuthMode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSignUp() {
    try {
      setIsLoading(true);
      setMessage("");

      if (!username.trim()) {
        setMessage("Username wajib diisi.");
        return;
      }

      if (!email.trim()) {
        setMessage("Email wajib diisi.");
        return;
      }

      if (password.length < 6) {
        setMessage("Password minimal 6 karakter.");
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      const user = data.user;

      if (!user) {
        setMessage(
          "Akun dibuat. Cek email kamu untuk verifikasi, lalu login kembali.",
        );
        return;
      }

      const { error: profileError } = await supabase.from("profiles").insert({
        id: user.id,
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
      });

      if (profileError) {
        setMessage(profileError.message);
        return;
      }

      setMessage("Sign up berhasil. Mengalihkan ke halaman belajar...");
      router.push("/learn");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  async function handleLogin() {
    try {
      setIsLoading(true);
      setMessage("");

      if (!email.trim()) {
        setMessage("Email wajib diisi.");
        return;
      }

      if (!password) {
        setMessage("Password wajib diisi.");
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      router.push("/learn");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (mode === "signup") {
      await handleSignUp();
      return;
    }

    await handleLogin();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6 py-10">
      <section className="w-full rounded-3xl bg-white p-6 shadow-sm">
        <h1 className="text-3xl font-black text-blue-700">
          {mode === "login" ? "Login" : "Sign Up"}
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          {mode === "login"
            ? "Masuk menggunakan email dan password."
            : "Buat akun baru menggunakan username, email, dan password."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div>
              <label className="text-sm font-bold text-slate-700">
                Username
              </label>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                placeholder="contoh: figo123"
                type="text"
              />
            </div>
          )}

          <div>
            <label className="text-sm font-bold text-slate-700">Email</label>
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              placeholder="email@example.com"
              type="email"
            />
          </div>

          <div>
            <label className="text-sm font-bold text-slate-700">Password</label>
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              placeholder="Minimal 6 karakter"
              type="password"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isLoading
              ? "Memproses..."
              : mode === "login"
                ? "Login"
                : "Buat Akun"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setMessage("");
          }}
          className="mt-4 w-full rounded-xl bg-slate-100 px-4 py-3 font-bold text-slate-800"
        >
          {mode === "login"
            ? "Belum punya akun? Sign Up"
            : "Sudah punya akun? Login"}
        </button>

        {message && (
          <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-700">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}
