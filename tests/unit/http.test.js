import test from 'node:test';
import assert from 'node:assert/strict';

import { isTrustedMutationRequest } from '../../src/http.js';

const request = (headers) => ({ headers });

test('loopback Host without Origin is trusted for the DSH desktop forwarder', () => {
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789' })), true);
  assert.equal(isTrustedMutationRequest(request({ host: 'localhost:57789' })), true);
  assert.equal(isTrustedMutationRequest(request({ host: '[::1]:57789' })), true);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', 'sec-fetch-site': 'same-origin' })), true);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:80', origin: 'http://127.0.0.1' })), true);
  assert.equal(isTrustedMutationRequest(request({ host: 'localhost:57789', origin: 'http://localhost:57789' })), true);
  assert.equal(isTrustedMutationRequest(request({ host: '[::1]:57789', origin: 'http://[::1]:57789' })), true);
});

test('non-loopback Host, cross-site markers and mismatched or opaque Origins remain refused', () => {
  assert.equal(isTrustedMutationRequest(request({ host: 'attacker.example:57789' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', origin: 'http://127.0.0.1:1' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', origin: 'http://localhost:57789' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', origin: 'null' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', origin: 'dsh-app://app' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789', origin: 'http://127.0.0.1:57789', 'sec-fetch-site': 'cross-site' })), false);
});

test('missing or malformed Host is never trusted', () => {
  assert.equal(isTrustedMutationRequest(request({})), false);
  assert.equal(isTrustedMutationRequest(request({ host: '' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: 'user@127.0.0.1:57789' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:57789/path' })), false);
  assert.equal(isTrustedMutationRequest(request({ host: '127.0.0.1:99999' })), false);
});
