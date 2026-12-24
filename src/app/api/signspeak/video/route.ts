import { NextRequest, NextResponse } from 'next/server';
import { SIGN_SPEAK_API_BASE, signSpeakApiKey } from '@/lib/relay/config';

export const dynamic = 'force-dynamic';

type SignGeneration = {
  status?: string;
  output?: { url?: string; mime_type?: string };
};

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
    // The provider's media URL is short-lived. Resolve a fresh one for each
    // browser range request, but keep that signed URL on the server.
    const generationResponse = await fetch(
      `${SIGN_SPEAK_API_BASE}/sign/generations/${encodeURIComponent(generationId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store',
      },
    );
    const generation = (await generationResponse.json().catch(() => null)) as SignGeneration | null;
    const mediaUrl = generation?.output?.url;

    if (!generationResponse.ok || !mediaUrl) {
      return NextResponse.json({ error: 'Signing video is not ready' }, { status: 404 });
    }

    const range = req.headers.get('range');
    const mediaResponse = await fetch(mediaUrl, {
      headers: {
        ...(range ? { Range: range } : {}),
        ...(req.headers.get('if-range') ? { 'If-Range': req.headers.get('if-range')! } : {}),
      },
      cache: 'no-store',
    });

    if (!mediaResponse.ok && mediaResponse.status !== 206) {
      console.error(`[Sign-Speak video] Media host returned ${mediaResponse.status}`);
      return NextResponse.json({ error: 'Unable to load signing video' }, { status: 502 });
    }
    if (!mediaResponse.body) {
      return NextResponse.json({ error: 'Signing video response was empty' }, { status: 502 });
    }

    const headers = new Headers({
      'Content-Type': generation.output?.mime_type || 'video/mp4',
      'Accept-Ranges': mediaResponse.headers.get('accept-ranges') || 'bytes',
      'Cache-Control': 'private, no-store',
      'Content-Disposition': 'inline; filename="speechsign-output.mp4"',
    });
    for (const name of ['content-length', 'content-range', 'etag', 'last-modified']) {
      const value = mediaResponse.headers.get(name);
      if (value) headers.set(name, value);
    }

    return new Response(mediaResponse.body, {
      status: mediaResponse.status,
      headers,
    });
  } catch (error) {
    console.error('[Sign-Speak video proxy]', error);
    return NextResponse.json({ error: 'Sign-Speak video is unavailable' }, { status: 502 });
  }
}
