import { NextResponse } from 'next/server';
import { proxyResponseBody, resolveProxyApiTarget, type ProxyApiEnv } from '@/lib/proxy-api-target';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'authorization',
  'content-type',
  'cookie',
  'origin',
  'referer',
  'user-agent',
  'x-admin-secret',
  'x-cleexs-channel-key',
  'x-cron-secret',
  'x-visitor-id',
];

const RESPONSE_HEADERS = ['content-type', 'content-disposition', 'cache-control', 'location'];

function proxyEnv(): ProxyApiEnv {
  return {
    CLEEXS_API_PROXY_TARGET: process.env.CLEEXS_API_PROXY_TARGET,
    API_URL: process.env.API_URL,
    // Acceso dinámico: Next no debe congelar NEXT_PUBLIC_* en el build.
    NEXT_PUBLIC_API_URL: process.env['NEXT_PUBLIC_API_URL'],
  };
}

async function proxy(request: Request): Promise<NextResponse> {
  const resolved = resolveProxyApiTarget(request.url, proxyEnv());
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const method = request.method.toUpperCase();
  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const init: RequestInit = {
    method,
    headers,
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(25_000),
  };
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = await request.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(resolved.target, init);
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    console.error('[proxy-api]', timedOut ? 'timeout' : error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: timedOut ? 'La API tardó demasiado en responder.' : 'No se pudo alcanzar la API.' },
      { status: 502, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const responseHeaders = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  if (typeof upstream.headers.getSetCookie === 'function') {
    for (const cookie of upstream.headers.getSetCookie()) {
      responseHeaders.append('set-cookie', cookie);
    }
  }

  const raw = await upstream.arrayBuffer();
  const body = proxyResponseBody(method, upstream.status, raw);
  return new NextResponse(body, { status: upstream.status, headers: responseHeaders });
}

export function GET(request: Request) {
  return proxy(request);
}

export function POST(request: Request) {
  return proxy(request);
}

export function PUT(request: Request) {
  return proxy(request);
}

export function PATCH(request: Request) {
  return proxy(request);
}

export function DELETE(request: Request) {
  return proxy(request);
}

export function HEAD(request: Request) {
  return proxy(request);
}
