import assert from 'node:assert/strict';
import test from 'node:test';
import { proxyResponseBody, resolveProxyApiTarget } from './proxy-api-target';

const REQUEST = 'https://cleexs-web.example/proxy-api/api/reports/platform-dashboard?brand=1';

test('usa CLEEXS_API_PROXY_TARGET en runtime y conserva path y query', () => {
  const result = resolveProxyApiTarget(REQUEST, {
    CLEEXS_API_PROXY_TARGET: 'http://cleexs_api:8080/',
    API_URL: 'https://otro.example',
    NEXT_PUBLIC_API_URL: 'https://cleexsapi-production.up.railway.app',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(
      result.target,
      'http://cleexs_api:8080/api/reports/platform-dashboard?brand=1'
    );
  }
});

test('si no hay CLEEXS_API_PROXY_TARGET usa API_URL', () => {
  const result = resolveProxyApiTarget(REQUEST, {
    API_URL: 'https://cleexs-api.wd75db.easypanel.host',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(
      result.target,
      'https://cleexs-api.wd75db.easypanel.host/api/reports/platform-dashboard?brand=1'
    );
  }
});

test('sin destino configurado no cae en Railway', () => {
  const result = resolveProxyApiTarget(REQUEST, {});
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 503);
    assert.equal(result.error.includes('cleexsapi-production'), false);
    assert.equal(result.error.includes('railway'), false);
  }
});

test('un .. en la URL no sale del origen del API', () => {
  const traversal = resolveProxyApiTarget('https://web.example/proxy-api/api/../admin', {
    CLEEXS_API_PROXY_TARGET: 'http://cleexs_api:8080',
  });
  assert.equal(traversal.ok, true);
  if (traversal.ok) {
    assert.equal(new URL(traversal.target).origin, 'http://cleexs_api:8080');
    assert.equal(traversal.target.startsWith('http://cleexs_api:8080/'), true);
  }

  const protocolRelative = resolveProxyApiTarget('https://web.example/proxy-api//evil.example/x', {
    CLEEXS_API_PROXY_TARGET: 'http://cleexs_api:8080',
  });
  assert.equal(protocolRelative.ok, false);
});

test('204, 205 y 304 no llevan cuerpo; el resto sí', () => {
  const empty = new ArrayBuffer(0);
  const payload = new TextEncoder().encode('ok').buffer;
  assert.equal(proxyResponseBody('DELETE', 204, empty), null);
  assert.equal(proxyResponseBody('GET', 205, empty), null);
  assert.equal(proxyResponseBody('GET', 304, empty), null);
  assert.equal(proxyResponseBody('HEAD', 200, payload), null);
  assert.equal(proxyResponseBody('GET', 200, payload), payload);
  assert.doesNotThrow(() => new Response(proxyResponseBody('DELETE', 204, empty), { status: 204 }));
  assert.throws(() => new Response(empty, { status: 204 }));
});

test('conserva un path base del destino', () => {
  const result = resolveProxyApiTarget('https://web.example/proxy-api/reports/platform-dashboard', {
    API_URL: 'https://api.example/v1/',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.target, 'https://api.example/v1/reports/platform-dashboard');
  }
});
