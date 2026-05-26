import { redirect } from "next/navigation";
import { DailyVerbList } from "@/components/DailyVerbList";
import LogoutButton from "@/components/LogoutButton";
import { createServerSupabaseClient } from "@/lib/supabaseServer";

export default async function LearnPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900">
            Hafalan Verb Hari Ini
          </h1>
          <p className="mt-1 text-slate-600">
            Hafalkan 10 verb baru setiap hari.
          </p>
        </div>

        <LogoutButton />
      </div>

      <DailyVerbList />
    </main>
  );
}
