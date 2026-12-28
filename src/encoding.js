import { open, stat } from 'node:fs/promises';

export const DEFAULT_MAX_INSPECT_BYTES = 8 * 1024 * 1024;
export const ENCODING_WARNING_MARKER = '[dsh-windows-dev-env 编码警告]';
export const ENCODING_WARNING_TEXT = `${ENCODING_WARNING_MARKER} 工具结果包含替换字符或高置信度乱码，文本可能已失真。不要猜测、引用或据此下结论；请先确认原始编码，再用显式编码重读（按实际情况使用 -Encoding UTF8 或 -Encoding 936）。原结果未被插件修改。`;

/** Strict byte-level UTF-8 validation; never guesses a legacy encoding. */
export function inspectUtf8Bytes(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if ((buffer[0] === 0xFF && buffer[1] === 0xFE) || (buffer[0] === 0xFE && buffer[1] === 0xFF)) {
    return { status: 'invalid', reason: 'utf16-bom' };
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return { status: 'valid' };
  } catch {
    return { status: 'invalid', reason: 'invalid-utf8' };
  }
}

/**
 * Read-only, bounded sniff of the lines the read tool is about to return.
 * The file is scanned in chunks; only selected lines are retained, so a large
 * prefix or a large file does not need to be loaded into memory. Anything not
 * confidently checked is left to DSH.
 */
export async function inspectLocalTextFile(filePath, { offset = 1, limit = 2000, maxBytes = DEFAULT_MAX_INSPECT_BYTES } = {}) {
  if (!Number.isInteger(offset) || offset < 1 || !Number.isInteger(limit) || limit < 1) {
    return { status: 'unchecked', reason: 'invalid-read-range' };
  }
  let info;
  try {
    info = await stat(filePath);
  } catch (error) {
    return { status: 'unchecked', reason: error?.code ?? 'stat-failed' };
  }
  if (!info.isFile()) return { status: 'unchecked', reason: 'not-regular-file' };
  const lastLine = offset + limit - 1;
  const chunk = Buffer.allocUnsafe(64 * 1024);
  const selected = [];
  let selectedBytes = 0;
  let line = 1;
  let handle;
  try {
    handle = await open(filePath, 'r');
    scanning: while (true) {
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, null);
      if (bytesRead === 0) break;
      let start = 0;
      while (start < bytesRead) {
        const newline = chunk.subarray(start, bytesRead).indexOf(0x0A);
        const end = newline === -1 ? bytesRead : start + newline + 1;
        if (line >= offset && line <= lastLine) {
          const piece = Buffer.from(chunk.subarray(start, end));
          selectedBytes += piece.length;
          if (selectedBytes > maxBytes) return { status: 'unchecked', reason: 'range-too-large', size: info.size };
          selected.push(piece);
        }
        if (newline === -1) break;
        line += 1;
        start = end;
        if (line > lastLine) break scanning;
      }
    }
  } catch (error) {
    return { status: 'unchecked', reason: error?.code ?? 'read-failed' };
  } finally {
    if (handle !== undefined) {
      try { await handle.close(); } catch { /* the read result is already decided */ }
    }
  }
  return { ...inspectUtf8Bytes(Buffer.concat(selected, selectedBytes)), size: info.size, inspectedBytes: selectedBytes };
}

// Only well-known mojibake lead-ins and the Unicode replacement character are
// treated as suspicious. This intentionally produces advisory warnings, never
// a hard deny or an automatic rewrite; ordinary content must pass unaffected.
const GARBLED_TEXT_RE = /\uFFFD|(?:Ã[\u0080-\u00BF]|Â[\u0080-\u00BF]|â€[\u0080-\u2122]?|ðŸ[\u0080-\u00FF]|ï»¿|鈥.|銆.|锛.|绂.)/u;

export function looksLikeGarbledText(text) {
  return typeof text === 'string' && GARBLED_TEXT_RE.test(text);
}

export function encodingWarningBlock() {
  return { type: 'text', text: ENCODING_WARNING_TEXT };
}
