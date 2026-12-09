import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';

type Handler = (request: Request) => Promise<Response>;

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const BODYLESS = new Set(['GET', 'HEAD']);

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks);
}

async function toRequest(req: IncomingMessage, url: URL): Promise<Request> {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else if (value !== undefined) {
      headers.set(key, value);
    }
  }
  const method = req.method ?? 'GET';
  return new Request(url, {
    method,
    headers,
    body: BODYLESS.has(method) ? undefined : await readBody(req),
  });
}

async function send(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  res.end(Buffer.from(await response.arrayBuffer()));
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

/**
 * Local `/api` (S7): forwards `/api/<name>` to the handler exported by
 * `api/<name>.ts` (`GET`, `POST`...), called with a `Request` and answered with its
 * `Response`, like Vercel Functions. `api/_lib/` is never routed.
 */
export function vercelApi(env: Record<string, string>): Plugin {
  return {
    name: 'savepoint:vercel-api',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      // The functions read their configuration from process.env (api/_lib/env.ts).
      Object.assign(process.env, env);
      const root = server.config.root;

      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const match = /^\/api\/([^/]+)\/?$/.exec(url.pathname);
        if (match?.[1] === undefined) {
          next();
          return;
        }
        const name = match[1];
        const file = resolve(root, 'api', `${name}.ts`);
        if (!NAME.test(name) || !existsSync(file)) {
          sendJson(res, 404, { error: 'not-found' });
          return;
        }

        void (async () => {
          try {
            const mod = (await server.ssrLoadModule(file)) as Record<
              string,
              unknown
            >;
            const handler = mod[req.method ?? 'GET'];
            if (typeof handler !== 'function') {
              sendJson(res, 405, { error: 'method-not-allowed' });
              return;
            }
            const origin = `http://${req.headers.host ?? 'localhost'}`;
            const request = await toRequest(
              req,
              new URL(url.pathname + url.search, origin),
            );
            await send(res, await (handler as Handler)(request));
          } catch (error) {
            server.config.logger.error(
              `[api] ${name}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
            );
            if (!res.headersSent) sendJson(res, 500, { error: 'internal' });
            else res.end();
          }
        })();
      });
    },
  };
}
