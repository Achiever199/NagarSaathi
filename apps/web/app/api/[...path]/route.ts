import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function upstreamUrl(path: string[], search: string): URL {
  const apiBase = process.env.API_INTERNAL_URL?.trim();
  if (!apiBase) throw new Error('API_INTERNAL_URL is not configured');

  const base = apiBase.endsWith('/') ? apiBase : `${apiBase}/`;
  const target = new URL(`api/${path.map(encodeURIComponent).join('/')}`, base);
  target.search = search;
  return target;
}

async function forward(request: NextRequest, path: string[]) {
  let target: URL;
  try {
    target = upstreamUrl(path, request.nextUrl.search);
  } catch {
    return Response.json({ error: { code: 'API_PROXY_MISCONFIGURED', message: 'The backend is unavailable.' } }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }

  const headers = new Headers(request.headers);
  headers.delete('connection');
  headers.delete('content-length');
  headers.delete('host');
  headers.delete('transfer-encoding');
  headers.delete('accept-encoding');

  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      redirect: 'manual',
      cache: 'no-store'
    });

    const responseHeaders = new Headers(response.headers);
    const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
    if (getSetCookie) {
      responseHeaders.delete('set-cookie');
      for (const cookie of getSetCookie.call(response.headers)) responseHeaders.append('set-cookie', cookie);
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
  } catch {
    return Response.json({ error: { code: 'API_PROXY_UNAVAILABLE', message: 'The backend is unavailable.' } }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}

type RouteContext = { params: Promise<{ path: string[] }> };

async function handler(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return forward(request, path);
}

export const GET = handler;
export const HEAD = handler;
export const OPTIONS = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;

