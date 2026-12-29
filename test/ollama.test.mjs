import { test, after } from 'node:test';
import assert from 'node:assert/strict';
process.env.OLLAMA_HOST = 'http://ollama-test.invalid';
globalThis.fetch = async (url) => {
  assert.equal(url, 'http://ollama-test.invalid/api/tags');
  return new Response(JSON.stringify({ models: [{ name: 'llama3.2:latest' }, { model: 'qwen2.5-coder:14b' }] }), { status: 200 });
};
const { modelOf, modelsFor, ollamaInfo, codexArgs } = await import('../server/agents.mjs');

after(() => { delete globalThis.fetch; });

test('discovers installed Ollama models without changing the Codex provider', async () => {
  const info = await ollamaInfo();
  assert.deepEqual(info, { available: true, models: ['llama3.2:latest', 'qwen2.5-coder:14b'] });
  const models = await modelsFor('codex');
  assert.deepEqual(models.slice(-2), [
    { id: '@ollama/llama3.2:latest', label: 'Ollama · llama3.2:latest' },
    { id: '@ollama/qwen2.5-coder:14b', label: 'Ollama · qwen2.5-coder:14b' },
  ]);
});

test('normalizes Ollama selector ids back to Codex model names', () => {
  assert.deepEqual(modelOf('@ollama/qwen2.5-coder:14b'), {
    id: '@ollama/qwen2.5-coder:14b', model: 'qwen2.5-coder:14b', localProvider: 'ollama',
  });
});

test('uses Ollama flags for new and resumed Codex sessions only', () => {
  assert.deepEqual(codexArgs({ fresh: true, model: 'qwen2.5-coder:14b', localProvider: 'ollama', mode: 'read-only', files: [] }), [
    'exec', '--json', '--skip-git-repo-check', '--oss', '--local-provider', 'ollama', '-m', 'qwen2.5-coder:14b', '-s', 'read-only', '-',
  ]);
  assert.deepEqual(codexArgs({ fresh: false, id: 'thread-1', model: 'qwen2.5-coder:14b', localProvider: 'ollama', mode: 'read-only', files: [] }), [
    'exec', '--json', '--skip-git-repo-check', '--oss', '--local-provider', 'ollama', '-m', 'qwen2.5-coder:14b', '-s', 'read-only', 'resume', 'thread-1', '-',
  ]);
  assert.deepEqual(codexArgs({ fresh: true, model: 'gpt-remote', mode: 'read-only', files: [] }), [
    'exec', '--json', '--skip-git-repo-check', '-m', 'gpt-remote', '-s', 'read-only', '-',
  ]);
});
