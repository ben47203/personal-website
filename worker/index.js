// Entry point for the Cloudflare Worker. Static files are served straight
// from assets; only /api/* reaches this code (see run_worker_first).
import { handleNotify } from './notify.js';

export default {
    async fetch(request, env) {
        const { pathname } = new URL(request.url);
        if (pathname === '/api/notify') {
            if (request.method === 'POST') return handleNotify(request, env);
            return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
        }
        if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
        return env.ASSETS.fetch(request);
    },
};
