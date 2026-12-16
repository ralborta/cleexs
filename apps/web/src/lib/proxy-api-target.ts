/**
 * Destino de /proxy-api. Se resuelve por request: los rewrites de Next
 * quedan fijos en el build y no ven CLEEXS_API_PROXY_TARGET de runtime.
 */

export type ProxyApiEnv = {
  CLEEXS_API_PROXY_TARGET?: string;
  API_URL?: string;
  NEXT_PUBLIC_API_URL?: string;
};

export type ProxyApiTargetResult =
  | { ok: true; target: string }
  | { ok: false; status: 400 | 503; error: string };

function readBase(env: ProxyApiEnv): string {
  return (env.CLEEXS_API_PROXY_TARGET || env.API_URL || env.NEXT_PUBLIC_API_URL || '')
    .trim()
    .replace(/\/+$/, '');
}

export function resolveProxyApiTarget(requestUrl: string, env: ProxyApiEnv): ProxyApiTargetResult {
  const baseRaw = readBase(env);
  if (!baseRaw) {
    return {
      ok: false,
      status: 503,
      error: 'Proxy de API sin destino. Definí CLEEXS_API_PROXY_TARGET o API_URL.',
    };
  }

  let base: URL;
  try {
    base = new URL(baseRaw);
  } catch {
    return { ok: false, status: 503, error: 'CLEEXS_API_PROXY_TARGET o API_URL no es una URL válida.' };
  }
  if (base.protocol !== 'http:' && base.protocol !== 'https:') {
    return { ok: false, status: 503, error: 'El destino del proxy debe ser http o https.' };
  }
  if (base.username || base.password) {
    return { ok: false, status: 503, error: 'El destino del proxy no debe incluir credenciales.' };
  }

  let incoming: URL;
  try {
    incoming = new URL(requestUrl);
  } catch {
    return { ok: false, status: 400, error: 'Ruta inválida' };
  }

  const prefix = '/proxy-api';
  const path = incoming.pathname;
  if (path !== prefix && !path.startsWith(`${prefix}/`)) {
    return { ok: false, status: 400, error: 'Ruta inválida' };
  }

  let rest = path.slice(prefix.length) || '/';
  if (!rest.startsWith('/')) rest = `/${rest}`;
  if (rest.startsWith('//') || rest.includes('\\')) {
    return { ok: false, status: 400, error: 'Ruta inválida' };
  }

  let decoded = rest;
  try {
    decoded = decodeURIComponent(rest);
  } catch {
    return { ok: false, status: 400, error: 'Ruta inválida' };
  }
  if (decoded.split('/').some((segment) => segment === '..' || segment === '.')) {
    return { ok: false, status: 400, error: 'Ruta inválida' };
  }

  const basePath = base.pathname.replace(/\/$/, '');
  const target = new URL(`${base.origin}${basePath}${rest}${incoming.search}`);
  if (target.origin !== base.origin || (basePath && !target.pathname.startsWith(`${basePath}/`) && target.pathname !== basePath)) {
    return { ok: false, status: 400, error: 'Ruta inválida' };
  }

  return { ok: true, target: target.toString() };
}

/** 204, 205 y 304 no admiten cuerpo. Un ArrayBuffer vacío igual hace fallar Response. */
export function proxyResponseBody(
  method: string,
  status: number,
  raw: ArrayBuffer
): ArrayBuffer | null {
  if (method.toUpperCase() === 'HEAD') return null;
  if (status === 204 || status === 205 || status === 304) return null;
  return raw;
}
