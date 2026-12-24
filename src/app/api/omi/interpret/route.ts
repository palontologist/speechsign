import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { translations } from '@/db/schema';

function extractTranscript(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = value.trim();
    return text || null;
  }

  if (Array.isArray(value)) {
    const segments = value
      .map(extractTranscript)
      .filter((text): text is string => Boolean(text));
    return segments.length ? segments.join(' ') : null;
  }

  if (!value || typeof value !== 'object') return null;

  const body = value as Record<string, unknown>;
  for (const key of ['transcript', 'text', 'transcript_segments', 'segments', 'segment', 'data']) {
    const text = extractTranscript(body[key]);
    if (text) return text;
  }

  return null;
}

export async function GET() {
  return NextResponse.json({ status: 'ok', message: 'Interpret route is reachable' });
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    console.log(`[Omi Webhook] Request received. Content-Type: ${contentType}`);
    
    // HANDLE BINARY AUDIO DATA
    if (contentType.includes('application/octet-stream') || contentType.includes('audio')) {
      console.log('[Omi Webhook] Detected binary audio stream. Ignoring for transcript demo.');
      // We save a marker but log a warning that this is NOT a transcript
      await db.insert(translations).values({
        transcript: `[AUDIO CHUNK] - Received audio but expected transcript. Check Omi trigger settings.`,
      });
      
      return NextResponse.json({ success: true, mode: 'audio' });
    }

    // HANDLE JSON TRANSCRIPTS (The original way)
    try {
      const body = await req.json();
      console.log('[Omi Webhook] Received JSON payload:', JSON.stringify(body, null, 2));

      // Omi's real-time transcript webhook sends an array of segments. Memory
      // triggers send an object containing transcript_segments instead.
      const transcript = extractTranscript(body);

      if (!transcript) {
        return NextResponse.json({ error: 'Missing transcript' }, { status: 400 });
      }

      await db.insert(translations).values({
        transcript: String(transcript),
      });

      return NextResponse.json({ success: true });
    } catch {
      // If it's not JSON and not a known audio type, treat as generic binary
      await db.insert(translations).values({
        transcript: `[UNKNOWN BINARY DATA RECEIVED]`,
      });
      return NextResponse.json({ success: true });
    }
  } catch (error) {
    console.error('[Omi Webhook Error]:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
