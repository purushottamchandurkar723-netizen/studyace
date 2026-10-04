import serverless from 'serverless-http';
import app from '../../server';

export const handler = serverless(app, {
  // Requests rewritten from /api/* can arrive as /.netlify/functions/api/*; map them
  // back to the /api/* routes Express defines so they don't fall through to a 404 page
  request(req: any) {
    if (typeof req.url === 'string' && req.url.startsWith('/.netlify/functions/api')) {
      req.url = '/api' + req.url.slice('/.netlify/functions/api'.length);
    }
  },
});
