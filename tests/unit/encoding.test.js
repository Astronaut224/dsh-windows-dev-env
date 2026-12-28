import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { inspectUtf8Bytes, inspectLocalTextFile, looksLikeGarbledText } from '../../src/encoding.js';

test('strict UTF-8 inspection accepts UTF-8 text and rejects GBK or UTF-16 BOM bytes', () => {
  assert.equal(inspectUtf8Bytes(Buffer.from('中文正常文本', 'utf8')).status, 'valid');
  assert.equal(inspectUtf8Bytes(Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('带 BOM', 'utf8')])).status, 'valid');
  assert.deepEqual(inspectUtf8Bytes(Buffer.from([0xD6, 0xD0, 0xCE, 0xC4])), { status: 'invalid', reason: 'invalid-utf8' });
  assert.deepEqual(inspectUtf8Bytes(Buffer.from([0xFF, 0xFE, 0x2D, 0x4E])), { status: 'invalid', reason: 'utf16-bom' });
});

test('local file inspection is bounded and does not block what it cannot confidently judge', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-wde-encoding-'));
  try {
    const good = join(dir, 'good.txt');
    const bad = join(dir, 'bad.txt');
    const secondBad = join(dir, 'second-bad.txt');
    writeFileSync(good, '中文正常文本\n', 'utf8');
    writeFileSync(bad, Buffer.from([0xD6, 0xD0, 0xCE, 0xC4, 0x0A]));
    writeFileSync(secondBad, Buffer.concat([Buffer.from(`${'a'.repeat(70_000)}\n`), Buffer.from([0xD6, 0xD0, 0xCE, 0xC4, 0x0A])]));
    assert.equal((await inspectLocalTextFile(good)).status, 'valid');
    assert.equal((await inspectLocalTextFile(bad)).status, 'invalid');
    assert.equal((await inspectLocalTextFile(bad, { maxBytes: 2 })).status, 'unchecked');
    assert.equal((await inspectLocalTextFile(secondBad, { offset: 1, limit: 1 })).status, 'valid', 'only the requested line range is inspected');
    assert.equal((await inspectLocalTextFile(secondBad, { offset: 2, limit: 1 })).status, 'invalid', 'a selected line spanning chunks is still inspected');
    assert.equal((await inspectLocalTextFile(secondBad, { offset: 2, limit: 1, maxBytes: 2 })).status, 'unchecked');
    assert.equal((await inspectLocalTextFile(join(dir, 'missing.txt'))).status, 'unchecked');
    assert.equal((await inspectLocalTextFile(dir)).status, 'unchecked');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('garbled-text warning signals are conservative and do not flag ordinary Chinese or code', () => {
  assert.equal(looksLikeGarbledText('Windows 中文正常输出 done.'), false);
  assert.equal(looksLikeGarbledText('const path = "C:\\\\work\\node.exe";'), false);
  assert.equal(looksLikeGarbledText('内容含有替换字符：\uFFFD'), true);
  assert.equal(looksLikeGarbledText('鈥?涓枃'), true);
  assert.equal(looksLikeGarbledText('Ã¤Â¸Â­'), true);
});
