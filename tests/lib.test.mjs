import test from 'node:test';import assert from 'node:assert';import {allowedUrl,titleKey} from '../netlify/functions/_lib.mjs';
test('rejects off-allowlist and non-http URLs',()=>{assert.equal(allowedUrl('https://evil.com/x',['thehindu.com']),null);assert.equal(allowedUrl('javascript:alert(1)',['a.com']),null);assert.ok(allowedUrl('https://www.thehindu.com/a',['thehindu.com']))});
test('titleKey normalises',()=>assert.equal(titleKey('Hello,  WORLD!'),'hello world'));
