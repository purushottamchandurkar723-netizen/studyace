import type { IncomingMessage, ServerResponse } from 'http';
import app from '../server.js';

export default function handler(
  req: IncomingMessage & {
    url?: string;
    body?: unknown;
    rawBody?: Buffer;
    _body?: boolean;
  },
  res: ServerResponse
) {
  try {
    if (req.url && !req.url.startsWith('/api')) {
      req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
    }

    const bodyDesc = Object.getOwnPropertyDescriptor(req, 'body');
    if (bodyDesc) {
      let materialized: unknown = undefined;
      let hasMaterialized = false;

      if ('value' in bodyDesc) {
        materialized = bodyDesc.value;
        hasMaterialized = materialized !== undefined;
      } else if (typeof bodyDesc.get === 'function') {
        try {
          materialized = bodyDesc.get.call(req);
          hasMaterialized = materialized !== undefined;
        } catch {
          materialized = undefined;
        }
        // Replace getter-only property so Express body-parser (`req.body = req.body || {}`) never throws
        if (bodyDesc.configurable) {
          delete req.body;
        }
      }

      if (hasMaterialized) {
        const contentType = String(req.headers?.['content-type'] || '').toLowerCase();

        if (!req.rawBody) {
          if (typeof materialized === 'string') {
            req.rawBody = Buffer.from(materialized, 'utf8');
          } else if (Buffer.isBuffer(materialized)) {
            req.rawBody = materialized;
          } else if (typeof materialized === 'object' && materialized !== null) {
            req.rawBody = Buffer.from(JSON.stringify(materialized), 'utf8');
          }
        }

        if (contentType.includes('application/json')) {
          if (typeof materialized === 'string' && materialized.trim()) {
            try {
              materialized = JSON.parse(materialized);
            } catch {
              // Keep string so express.json or route validation can handle it if stream remains readable
            }
          } else if (Buffer.isBuffer(materialized) && materialized.length > 0) {
            try {
              materialized = JSON.parse(materialized.toString('utf8'));
            } catch {
              // Ignore parse failure
            }
          }
        }

        if (bodyDesc.configurable || !('get' in bodyDesc)) {
          req.body = materialized;
        }

        if (typeof materialized === 'object' && materialized !== null && !Buffer.isBuffer(materialized)) {
          req._body = true;
        }
      }
    }

    return app(req as any, res as any);
  } catch (err) {
    console.error('Vercel handler invocation error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'API server failed to initialize request.' }));
    }
  }
}
