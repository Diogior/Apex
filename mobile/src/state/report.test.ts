import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generateReport, useReportStore } from './report';

// vitest hoists vi.hoisted and vi.mock above the imports.
const chat = vi.hoisted(() => ({ reply: 'CURRENT STATE\nSteady.' as string | null, body: null as unknown }));
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));
vi.mock('@/data/apiChat', () => ({
  chatText: async (body: unknown) => {
    chat.body = body;
    return chat.reply;
  },
  chatFailure: () => 'The request timed out.',
}));

const s = () => useReportStore.getState();

beforeEach(() => {
  useReportStore.setState({ report: null, loading: false, error: null });
  chat.reply = 'CURRENT STATE\nSteady.';
});

describe('weekly report', () => {
  it('asks Sonnet with the report prompt and keeps the reply with its week', async () => {
    expect(await generateReport('SYS')).toBe(true);
    expect(chat.body).toMatchObject({ model: 'claude-sonnet-4-6', max_tokens: 900, system: 'SYS', messages: [{ role: 'user', content: 'Write my weekly report now.' }] });
    expect(s().report?.text).toBe('CURRENT STATE\nSteady.');
    expect(s().report?.weekKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s().loading).toBe(false);
  });

  it('says why when it fails, and keeps the report you already had', async () => {
    await generateReport('SYS');
    const before = s().report;
    chat.reply = null;
    expect(await generateReport('SYS')).toBe(false);
    expect(s().error).toContain('The request timed out.');
    expect(s().report).toBe(before);
    expect(s().loading).toBe(false);
  });

  it('treats a blank reply as a failure', async () => {
    chat.reply = '   ';
    expect(await generateReport('SYS')).toBe(false);
    expect(s().report).toBeNull();
  });

  it('a new report clears the old error', async () => {
    chat.reply = null;
    await generateReport('SYS');
    chat.reply = 'ok';
    await generateReport('SYS');
    expect(s().error).toBeNull();
  });
});
