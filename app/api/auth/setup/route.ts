import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  return NextResponse.json(
    {
      error: 'មុខងារដំឡើងដំបូងត្រូវបានបិទ។ សូមចូលដោយប្រើគណនីម្ចាស់ហាងដែលបានកំណត់។',
    },
    { status: 410 }
  );
}
