import { NextRequest, NextResponse } from 'next/server';

function extractInfo(payload: any) {
  const entries = Array.isArray(payload?.entries) ? payload.entries : [];
  const verbEntry = entries.find((entry: any) => entry.partOfSpeech === 'verb') ?? entries[0];
  const firstPronunciation = verbEntry?.pronunciations?.[0]?.text ?? entries?.[0]?.pronunciations?.[0]?.text ?? '';
  const firstSense = verbEntry?.senses?.[0];

  return {
    pronunciation: firstPronunciation || '-',
    definition: firstSense?.definition ?? 'Definition is not available from dictionary API.',
    example: firstSense?.examples?.[0] ?? '-',
  };
}

export async function GET(request: NextRequest) {
  const word = request.nextUrl.searchParams.get('word')?.trim();
  if (!word) {
    return NextResponse.json({ error: 'word is required' }, { status: 400 });
  }

  const baseWord = word.split(' ')[0];
  const apiBase = process.env.DICTIONARY_API_BASE ?? 'https://freedictionaryapi.com/api/v1/entries/en';

  try {
    let response = await fetch(`${apiBase}/${encodeURIComponent(word)}?translations=true`, {
      next: { revalidate: 60 * 60 * 24 * 30 },
    });

    if (!response.ok && baseWord !== word) {
      response = await fetch(`${apiBase}/${encodeURIComponent(baseWord)}?translations=true`, {
        next: { revalidate: 60 * 60 * 24 * 30 },
      });
    }

    if (!response.ok) {
      return NextResponse.json({ pronunciation: '-', definition: 'Dictionary data not found.', example: '-' });
    }

    const payload = await response.json();
    return NextResponse.json(extractInfo(payload));
  } catch {
    return NextResponse.json({ pronunciation: '-', definition: 'Dictionary API request failed.', example: '-' });
  }
}
