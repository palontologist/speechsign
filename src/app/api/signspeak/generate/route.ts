import { NextRequest, NextResponse } from 'next/server';
import { SIGN_SPEAK_API_BASE, signSpeakApiKey } from '@/lib/relay/config';

export const dynamic = 'force-dynamic';

type SignGeneration = {
  id?: string;
  status?: string;
  output?: { url?: string; mime_type?: string };
  error?: { message?: string };
};

function videoProxyUrl(generationId: string) {
  const params = new URLSearchParams({ generationId });
  return `/api/signspeak/video?${params.toString()}`;
}

function legacyFallback(text: string, reason: string) {
  const params = new URLSearchParams({ text, spoken: 'en', signed: 'ase' });
  return NextResponse.json({
    provider: 'legacy',
    poseUrl: `/api/proxy-sign?${params.toString()}`,
    reason,
  });
}

export async function POST(req: NextRequest) {
  let body: { text?: unknown; forceLegacy?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Expected a JSON request body' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 });
  }
  if (text.length > 10_000) {
    return NextResponse.json({ error: 'Text must be 10,000 characters or fewer' }, { status: 413 });
  }

  if (body.forceLegacy === true) {
    return legacyFallback(text, 'Using the legacy pose service.');
  }

  const apiKey = signSpeakApiKey();
  if (!apiKey) {
    return legacyFallback(text, 'Sign-Speak is not configured; using the legacy pose service.');
  }

  try {
    const upstream = await fetch(`${SIGN_SPEAK_API_BASE}/sign/generations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'slg.3.md',
        input: { text },
        avatar: 'default-female',
      }),
      cache: 'no-store',
    });
    const generation = (await upstream.json().catch(() => null)) as SignGeneration | null;

    if (!upstream.ok || !generation?.id) {
      console.warn(`[Sign-Speak generation] Upstream returned ${upstream.status}; using legacy fallback.`);
      return legacyFallback(text, 'Sign-Speak could not start this generation; using the legacy pose service.');
    }

    return NextResponse.json({
      provider: 'sign-speak',
      generationId: generation.id,
      status: generation.status ?? 'queued',
      videoUrl: generation.output?.url ? videoProxyUrl(generation.id) : null,
    });
  } catch (error) {
    console.error('[Sign-Speak generation]', error);
    return legacyFallback(text, 'Sign-Speak is unavailable; using the legacy pose service.');
  }
}

export async function GET(req: NextRequest) {
  const generationId = new URL(req.url).searchParams.get('generationId') ?? '';
  if (!/^slggen_[A-Za-z0-9_-]+$/.test(generationId)) {
    return NextResponse.json({ error: 'A valid generationId is required' }, { status: 400 });
  }

  const apiKey = signSpeakApiKey();
  if (!apiKey) {
    return NextResponse.json({ error: 'Sign-Speak is not configured' }, { status: 503 });
  }

  try {
    const upstream = await fetch(
      `${SIGN_SPEAK_API_BASE}/sign/generations/${encodeURIComponent(generationId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store',
      },
    );
    const generation = (await upstream.json().catch(() => null)) as SignGeneration | null;

    if (!upstream.ok || !generation) {
      return NextResponse.json({ error: 'Unable to retrieve this Sign-Speak generation' }, { status: 502 });
    }
    if (generation.status === 'failed' || generation.status === 'canceled') {
      return NextResponse.json(
        { error: generation.error?.message ?? `Generation ${generation.status}` },
        { status: 422 },
      );
    }

    return NextResponse.json({
      provider: 'sign-speak',
      generationId: generation.id,
      status: generation.status ?? 'in_progress',
      videoUrl: generation.output?.url ? videoProxyUrl(generationId) : null,
    });
  } catch (error) {
    console.error('[Sign-Speak generation status]', error);
    return NextResponse.json({ error: 'Sign-Speak is unavailable' }, { status: 502 });
  }
}
