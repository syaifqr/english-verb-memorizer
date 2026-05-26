import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabaseServer';

function todayJakarta() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const score = Number(body.score);
  const total = Number(body.total);

  if (!Number.isInteger(score) || !Number.isInteger(total) || score < 0 || total <= 0 || score > total) {
    return NextResponse.json({ error: 'Invalid score payload' }, { status: 400 });
  }

  const { error } = await supabase.from('quiz_results').insert({
    user_id: userData.user.id,
    quiz_date: todayJakarta(),
    score,
    total,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
