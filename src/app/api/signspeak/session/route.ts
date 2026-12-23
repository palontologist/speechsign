import { NextRequest, NextResponse } from 'next/server';
import { SIGN_SPEAK_API_BASE, signSpeakApiKey } from '@/lib/relay/config';

const MODALITIES = ['slr', 'asr', 'slg'] as const;
type Modality = (typeof MODALITIES)[number];

export const dynamic = 'force-dynamic';

/**
 * GET  -> whether this deployment can talk to Sign-Speak (no secrets returned)
 * POST -> mint a short-lived client secret for one realtime session
 *
 * The Sign-Speak key stays on the server. The browser only ever receives the
 * client secret from POST, which is valid for a single WebRTC call.
 */
export async function GET() {
  const apiKey = signSpeakApiKey();
  return NextResponse.json({
    mock: !apiKey,
    hasKey: Boolean(apiKey),
    beta: process.env.SIGN_SPEAK_BETA ?? null,
  });
}

export async function POST(req: NextRequest) {
  const apiKey = signSpeakApiKey();
  if (!apiKey) {
    return NextResponse.json({
      mock: true,
      client_secret: { value: null },
      ice_servers: [],
      session: { modalities: ['slr', 'asr', 'slg'] },
    });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const requested = Array.isArray(body.modalities) ? body.modalities : MODALITIES;
  const modalities = requested.filter(
    (m): m is Modality => MODALITIES.includes(m as Modality),
  );
  if (!modalities.length) modalities.push('slr');

  const slrModel =
    typeof body.slrModel === 'string' && body.slrModel
      ? body.slrModel
      : 'iris.5.glance';
  const avatar =
    typeof body.avatar === 'string' && body.avatar
      ? body.avatar
      : 'default-female';

  const slr: Record<string, unknown> = { model: slrModel };
  const beta = process.env.SIGN_SPEAK_BETA;
  if (beta?.includes('slr-continuous')) slr.continuous = true;
  if (beta?.includes('sign-activity-detection')) {
    slr.sign_activity_detection = {
      enabled: true,
      autotrigger: process.env.RELAY_AUTOTRIGGER === '1',
    };
  }

  const session: Record<string, unknown> = { modalities, slr };
  if (modalities.includes('slg')) session.slg = { avatar };

  try {
    const upstream = await fetch(`${SIGN_SPEAK_API_BASE}/realtime/client_secrets`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...(beta ? { 'Sign-Speak-Beta': beta } : {}),
      },
      body: JSON.stringify({ session }),
      cache: 'no-store',
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return NextResponse.json(
        data ?? { error: { message: `Sign-Speak returned ${upstream.status}` } },
        { status: upstream.status },
      );
    }
    return NextResponse.json({ ...data, mock: false });
  } catch (error) {
    console.error('[Sign-Speak session]', error);
    return NextResponse.json(
      { error: { message: 'Sign-Speak is unreachable' } },
      { status: 502 },
    );
  }
}
