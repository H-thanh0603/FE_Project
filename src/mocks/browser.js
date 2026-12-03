import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import { request as mockRequest } from '../services/mockApi';

export const worker = setupWorker(
  http.all(`${window.location.origin}${import.meta.env.BASE_URL}api/*`, async ({ request }) => {
    const url = new URL(request.url);
    const path = url.pathname.slice(import.meta.env.BASE_URL.length);
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();
    const result = await mockRequest({
      method: request.method,
      url: `/${path}${url.search}`,
      body,
      headers: Object.fromEntries(request.headers),
    });
    return new HttpResponse(result.status === 204 ? null : result.raw, {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }),
);
