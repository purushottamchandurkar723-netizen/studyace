import serverless from 'serverless-http';
import app from '../../server';

export const handler = serverless(app, {
  request(req: any, event: any) {
    const rawUrl = String(req.url || event?.rawUrl || event?.path || '/');
    const qIdx = rawUrl.indexOf('?');
    const pathPart = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const queryPart = qIdx >= 0 ? rawUrl.slice(qIdx) : '';

    let normalizedPath = pathPart;
    if (normalizedPath.startsWith('/.netlify/functions/api')) {
      normalizedPath = normalizedPath.slice('/.netlify/functions/api'.length) || '/';
    }
    if (!normalizedPath.startsWith('/api')) {
      normalizedPath = `/api${normalizedPath.startsWith('/') ? '' : '/'}${normalizedPath}`;
    }
    req.url = `${normalizedPath}${queryPart}`;

    if (!req.rawBody && event?.body) {
      req.rawBody = Buffer.from(
        String(event.body),
        event.isBase64Encoded ? 'base64' : 'utf8'
      );
    }
  },
});
