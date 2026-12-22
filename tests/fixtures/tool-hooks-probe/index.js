/**
 * Test-only route that invokes real tools through the public DSH tool service,
 * so encoding hooks are observed at the same seam a model call uses.
 */
import { randomUUID } from 'node:crypto';

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function apply(ctx) {
  ctx.inject(['webServer', 'tools', 'agents', 'agentPresets'], (host) => {
    host.effect(() => host.webServer.register({
      kind: 'exact',
      path: '/__dsh-wde-hooks/run',
      handler: async (request, response) => {
        if (request.method !== 'POST') return send(response, 405, { ok: false });
        let handle;
        try {
          const { name, args } = await readJson(request);
          const controller = new AbortController();
          // A real agent supplies the same scoped tool registry a model call
          // uses. Mounting the resolved preset is the same step the web session
          // controller performs before publication.
          const presets = host.get('agentPresets');
          const preset = await presets.resolve(undefined);
          handle = await host.agents.create({
            sessionId: `wde-hooks-${randomUUID()}`,
            meta: { cwd: process.cwd(), agentPreset: preset.id },
            agentOptions: {},
            setup: async (agentCtx) => { await presets.mount(agentCtx, preset.id); },
          });
          const batch = await host.tools.execute({
            calls: [{ type: 'tool-call', id: `probe-${Date.now()}`, name, arguments: JSON.stringify(args ?? {}) }],
            signal: controller.signal,
            agent: handle.agent,
          });
          const result = batch.results[0]?.result ?? null;
          send(response, 200, { ok: true, result });
        } catch (error) {
          send(response, 500, { ok: false, error: { code: error?.code ?? 'PROBE_FAILED', message: error instanceof Error ? error.message : String(error) } });
        } finally {
          if (handle) await handle.dispose().catch(() => {});
        }
      },
    }), 'dsh-wde-tool-hooks-probe: invoke tool');
  });
}
