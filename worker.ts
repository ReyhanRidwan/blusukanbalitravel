import { handleApiRequest } from './backend/apiHandler.ts';
import type { BackendEnv } from './backend/types.ts';

export default {
  async fetch(request: Request, env: BackendEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
