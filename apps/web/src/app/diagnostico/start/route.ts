import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function looksLikeDomain(value: string): boolean {
  const v = value.trim();
  if (!v || /\s/.test(v)) return false;
  return v.includes('.');
}

function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function apiBase(): string {
  const configured =
    process.env.CLEEXS_API_PROXY_TARGET?.trim() ||
    process.env.API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  return 'https://cleexs-api.wd75db.easypanel.host';
}

/**
 * Entrada desde cleexs.net: crea el diagnóstico en el server y redirige a verificando.
 * Evita mostrar /diagnostico/crear (formulario duplicado).
 *
 * GET /diagnostico/start?q=tudominio.com&ref=...&utm_*=...
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = (sp.get('q') ?? '').trim();
  const urlParam = (sp.get('url') ?? '').trim();
  const brandParam = (sp.get('brand') || sp.get('marca') || '').trim();
  const tier = sp.get('tier') === 'gold' ? 'gold' : undefined;
  const email = (sp.get('email') ?? '').trim();
  const visitorId = (sp.get('vid') ?? '').trim();

  let url = urlParam;
  let brandName = brandParam;
  if (!url && q) {
    if (looksLikeDomain(q)) url = q;
    else brandName = brandName || q;
  }

  const fallbackCrear = new URL('/diagnostico/crear', request.url);
  for (const [k, v] of sp.entries()) {
    if (v) fallbackCrear.searchParams.set(k, v);
  }
  fallbackCrear.searchParams.set('autostart', '1');

  if (!url) {
    return NextResponse.redirect(fallbackCrear);
  }

  const body: Record<string, unknown> = {
    url: normalizeUrl(url),
  };
  if (brandName) body.brandName = brandName;
  if (tier) body.tier = tier;
  const refCode = (sp.get('ref') || sp.get('ref_code') || '').trim();
  const utmSource = (sp.get('utm_source') || '').trim();
  const utmMedium = (sp.get('utm_medium') || '').trim();
  const utmCampaign = (sp.get('utm_campaign') || '').trim();
  if (refCode) body.refCode = refCode;
  if (utmSource) body.utmSource = utmSource;
  if (utmMedium) body.utmMedium = utmMedium;
  if (utmCampaign) body.utmCampaign = utmCampaign;

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (visitorId) headers['x-visitor-id'] = visitorId;

    const res = await fetch(`${apiBase()}/api/public/diagnostic`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      diagnosticId?: string;
      error?: string;
    };

    if (!res.ok || !data.diagnosticId) {
      fallbackCrear.searchParams.set('manual', '1');
      return NextResponse.redirect(fallbackCrear);
    }

    const verify = new URL('/diagnostico/verificando', request.url);
    verify.searchParams.set('diagnosticId', data.diagnosticId);
    if (tier) verify.searchParams.set('tier', tier);
    if (email.includes('@')) verify.searchParams.set('email', email);
    return NextResponse.redirect(verify);
  } catch {
    fallbackCrear.searchParams.set('manual', '1');
    return NextResponse.redirect(fallbackCrear);
  }
}
