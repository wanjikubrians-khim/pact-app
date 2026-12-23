import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { parseMpesaSms } from '@/lib/mpesa';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase/env';

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ ok: false, error: 'Supabase not configured' }, { status: 503 });
  }

  const url = new URL(request.url);
  let token = url.searchParams.get('token')?.trim() ?? '';
  let message = '';

  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      const body = (await request.json()) as { token?: string; message?: string; text?: string; sms?: string };
      if (!token && body.token) token = body.token.trim();
      message = (body.message ?? body.text ?? body.sms ?? '').trim();
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
    }
  } else {
    message = (await request.text()).trim();
  }

  if (!token) {
    return NextResponse.json({ ok: false, error: 'Missing webhook token' }, { status: 401 });
  }

  if (!message) {
    return NextResponse.json({ ok: false, error: 'Missing SMS message text' }, { status: 400 });
  }

  const parsed = parseMpesaSms(message);
  if (!parsed || parsed.amount <= 0) {
    return NextResponse.json(
      { ok: false, error: 'Could not parse M-Pesa transaction from message' },
      { status: 422 }
    );
  }

  const now = new Date();
  const occurredOn = parsed.occurredOn ?? now.toISOString().slice(0, 10);
  const occurredTime =
    parsed.occurredTime ??
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const cycleKey = occurredOn.slice(0, 7);

  const txPayload = {
    id: `tx-sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cycleKey,
    kind: parsed.kind,
    title: parsed.title,
    amount: parsed.amount,
    classification: parsed.classification,
    status: parsed.kind === 'outflow' ? 'paid' : 'confirmed',
    occurredOn,
    occurredTime,
    createdAt: now.toISOString(),
    walletId: parsed.walletId,
    ...(parsed.toWalletId ? { toWalletId: parsed.toWalletId } : {}),
    ...(parsed.kind === 'transfer' && parsed.fee > 0
      ? { transferFee: parsed.fee }
      : parsed.fee > 0
        ? { fee: parsed.fee }
        : {}),
    notes: parsed.notes ?? 'Auto-logged from M-Pesa SMS',
    reference: parsed.reference ?? '',
  };

  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.rpc('ingest_mpesa_sms', {
    p_token: token,
    p_tx: txPayload,
  });

  if (error) {
    return NextResponse.json({ ok: false, error: 'Failed to ingest transaction' }, { status: 500 });
  }

  const result = data as { ok?: boolean; error?: string; duplicate?: boolean } | null;
  if (!result?.ok) {
    return NextResponse.json(
      { ok: false, error: result?.error ?? 'Unauthorized token' },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    duplicate: Boolean(result.duplicate),
    logged: {
      title: parsed.title,
      amount: parsed.amount,
      kind: parsed.kind,
      fee: parsed.fee,
      reference: parsed.reference ?? null,
    },
  });
}
