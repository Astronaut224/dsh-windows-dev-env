/**
 * Test-only probe for the PowerShell takeover seam. It is never included in
 * the shipped package; the real settings plugin only consumes the adapter once
 * this probe proves DSH's config editor can change and reload the official row.
 */
const OFFICIAL_NAME = '@deepseek-ai/dsh-pwsh-sandbox';

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sameOrigin(request) {
  try {
    const origin = new URL(request.headers.origin);
    return origin.host === String(request.headers.host).toLowerCase();
  } catch {
    return false;
  }
}

function officialEntries(editor) {
  return editor.entries().filter((entry) => entry.options?.name === OFFICIAL_NAME);
}

function entrySummary(entry) {
  return {
    id: entry.id,
    name: entry.options?.name ?? null,
    disabled: entry.options?.disabled ?? null,
    optionKeys: Object.keys(entry.options ?? {}),
    config: entry.options?.config ?? null,
  };
}

function shellSummary(shell) {
  // Reading `.pwshPath` makes the official executor reconcile its reactive
  // config value with its resolved executable. This is the same getter its
  // argv construction uses for the next command.
  const effectivePath = shell?.pwshPath ?? null;
  return {
    constructor: shell?.constructor?.name ?? null,
    keys: Object.keys(shell ?? {}),
    pwshPath: effectivePath,
    declaredPwshPath: shell?.declaredPwshPath ?? null,
    resolvedPwshPath: shell?.resolvedPwshPath ?? null,
  };
}

export function apply(ctx) {
  ctx.inject(['webServer', 'configEditor', 'shell'], (host) => {
    host.effect(() => host.webServer.register({
      kind: 'exact',
      path: '/__dsh-wde-spike/state',
      handler: async (request, response) => {
        if (request.method !== 'GET') return send(response, 405, { ok: false });
        const allEntries = host.configEditor.entries();
        const entries = officialEntries(host.configEditor);
        send(response, 200, {
          ok: true,
          matchingEntries: entries.length,
          otherEntriesWithSameId: allEntries.filter((entry) => entry.id === 'include:pwsh-sandbox' && entry.options?.name !== OFFICIAL_NAME).length,
          entries: entries.map(entrySummary),
          shell: shellSummary(ctx.get('shell')),
        });
      },
    }), 'dsh-wde-pwsh-probe: state');

    host.effect(() => host.webServer.register({
      kind: 'exact',
      path: '/__dsh-wde-spike/apply',
      handler: async (request, response) => {
        if (request.method !== 'POST') return send(response, 405, { ok: false });
        if (!sameOrigin(request)) return send(response, 403, { ok: false, error: { code: 'UNTRUSTED_ORIGIN' } });
        try {
          const { pwshPath } = await readJson(request);
          const entries = officialEntries(host.configEditor).filter((entry) => entry.options?.disabled !== true);
          if (entries.length !== 1) {
            return send(response, 409, { ok: false, error: { code: 'AMBIGUOUS_EXECUTOR', count: entries.length } });
          }
          const entry = entries[0];
          await host.configEditor.edit(entry, (current) => ({ ...current, pwshPath }));
          send(response, 200, { ok: true, editedId: entry.id });
        } catch (error) {
          send(response, 500, { ok: false, error: { code: error?.code ?? 'SPIKE_EDIT_FAILED', message: error instanceof Error ? error.message : String(error) } });
        }
      },
    }), 'dsh-wde-pwsh-probe: apply');

    host.effect(() => host.webServer.register({
      kind: 'exact',
      path: '/__dsh-wde-spike/shell',
      handler: async (request, response) => {
        if (request.method !== 'GET') return send(response, 405, { ok: false });
        try {
          const shell = ctx.get('shell');
          const command = "$PSVersionTable.PSEdition + ' ' + $PSVersionTable.PSVersion.ToString()";
          const spec = shell.resolve({ command, workdir: process.cwd(), timeoutMs: 20000, onExpiry: 'kill', sandboxPolicy: { mode: 'danger-full-access', workspaceRoot: process.cwd() } });
          const handle = await shell.execute(spec);
          const result = await handle.result();
          send(response, 200, { ok: true, exitCode: result.exitCode, stdout: result.stdout.text.trim(), stderr: result.stderr.text.trim() });
        } catch (error) {
          send(response, 500, { ok: false, error: { code: error?.code ?? 'SPIKE_SHELL_FAILED', message: error instanceof Error ? error.message : String(error) } });
        }
      },
    }), 'dsh-wde-pwsh-probe: shell');
  });
}
