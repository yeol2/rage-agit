import { NextResponse } from 'next/server';
import { parseRosterFile } from '@/lib/scrimRoster';
import { importRoster, RosterImportError } from '@/lib/rosterImport';

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: '파일이 없습니다.' }, { status: 400 });
  }

  const rows = parseRosterFile(await file.text());
  if (rows.length === 0) {
    return NextResponse.json({ error: '파일에서 명단을 읽지 못했습니다.' }, { status: 400 });
  }

  try {
    const { matchedCount, totalCount } = await importRoster(rows);
    return NextResponse.json({ ok: true, matchedCount, totalCount });
  } catch (error) {
    if (error instanceof RosterImportError) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    throw error;
  }
}
