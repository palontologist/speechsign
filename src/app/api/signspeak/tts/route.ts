import { NextRequest, NextResponse } from 'next/server';
import { SIGN_SPEAK_API_BASE, signSpeakApiKey } from '@/lib/relay/config';

/**
 * Text-to-speech proxy. Keeps the Sign-Speak key server-side and returns
 * audio/mpeg bytes the browser can play.
 */
export async function POST(req: NextRequest) {
  const apiKey = signSpeakApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: { message: 'Mock mode: the browser voice is used instead' } },
      { status: 503 },
    );
  }

  let body: { text?: string; voice?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const text = (body.text ?? '').trim();
  if (!text) {
    return NextResponse.json(
      { error: { message: 'text is required' } },
      { status: 400 },
    );
  }
  const voice = body.voice === 'default-male' ? 'default-male' : 'default-female';

  try {
    const upstream = await fetch(`${SIGN_SPEAK_API_BASE}/audio/speech`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({ model: 'tts.1', input: text.slice(0, 4096), voice }),
      cache: 'no-store',
    });
    if (!upstream.ok) {
      const data = await upstream.json().catch(() => null);
      return NextResponse.json(
        data ?? { error: { message: `Sign-Speak returned ${upstream.status}` } },
        { status: upstream.status },
      );
    }
    const audio = await upstream.arrayBuffer();
    return new NextResponse(new Uint8Array(audio), {
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[Sign-Speak tts]', error);
    return NextResponse.json(
      { error: { message: 'Sign-Speak is unreachable' } },
      { status: 502 },
    );
  }
}
