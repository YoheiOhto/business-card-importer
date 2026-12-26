const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

async function submit(url, ok) {
  const events = {};
  const status = { dataset: {}, append(_, link) { this.link = link; } };
  const document = {
    querySelector(selector) {
      if (selector === '#register-status') return status;
      return {
        querySelectorAll: () => [],
        addEventListener(type, fn) { events[type] = fn; },
      };
    },
    createElement: tag => ({ tag }),
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../static/app.js'), 'utf8'), {
    document, URL,
    FormData: class extends Map { constructor() { super(); } },
    fetch: async () => ({ ok, json: async () => ({ url, error: 'Duplicate' }) }),
  });
  await events.submit({ preventDefault() {} });
  assert.equal(status.dataset.kind, ok ? 'success' : 'error');
  return status.link;
}

test('created and duplicate cards link to supported Notion pages', async () => {
  for (const host of ['app.notion.com', 'www.notion.so', 'notion.so', 'demo.notion.site']) {
    for (const ok of [true, false]) {
      const url = `https://${host}/p/0123456789abcdef0123456789abcdef`;
      const link = await submit(url, ok);
      assert.equal(link.tag, 'a');
      assert.equal(link.href, url);
      assert.equal(link.rel, 'noopener noreferrer');
    }
  }
});

test('untrusted and invalid links do not replace the registration message', async () => {
  for (const url of [undefined, 'bad', 'http://app.notion.com', 'https://app.notion.com.example.org',
    'https://example.org@app.notion.com', 'https://other.notion.com', 'https://notnotion.so']) {
    assert.equal(await submit(url, false), undefined);
  }
});
