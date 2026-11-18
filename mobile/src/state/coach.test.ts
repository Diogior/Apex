import { beforeEach, describe, expect, it, vi } from 'vitest';

import { postRecap, postWeekly, sendToCoach, useCoachStore } from './coach';

// vitest hoists vi.hoisted and vi.mock above the imports.
const chat = vi.hoisted(() => ({ reply: 'Eat more.' as string | null, body: null as unknown }));
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));
vi.mock('@/data/apiChat', () => ({
  chatText: async (body: unknown) => {
    chat.body = body;
    return chat.reply;
  },
  chatFailure: () => 'The request timed out.',
}));

const s = () => useCoachStore.getState();
const summary = { minutes: 60, sets: 12, volumeKg: 4000, prs: [], next: [], effort: 7 };

beforeEach(() => {
  useCoachStore.setState({ messages: [], seenTs: 0, weekKey: null, waiting: false });
  chat.reply = 'Eat more.';
});

describe('coach chat', () => {
  it('sends your message with the system prompt and keeps the reply', async () => {
    await sendToCoach({ text: 'Am I eating enough?', shown: 'Am I eating enough?', photos: [], system: 'SYS' });
    expect(s().messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'Am I eating enough?'],
      ['coach', 'Eat more.'],
    ]);
    expect(chat.body).toMatchObject({ model: 'claude-haiku-4-5-20251001', max_tokens: 1200, system: 'SYS', messages: [{ role: 'user', content: 'Am I eating enough?' }] });
    expect(s().waiting).toBe(false);
  });

  it('says why when the coach can’t answer, and doesn’t send that note back next time', async () => {
    chat.reply = null;
    await sendToCoach({ text: 'Hi', shown: 'Hi', photos: [], system: 'SYS' });
    expect(s().messages[1]).toMatchObject({ role: 'coach', kind: 'error' });
    expect(s().messages[1].text).toContain('The request timed out.');
    chat.reply = 'Hello';
    await sendToCoach({ text: 'Hi again', shown: 'Hi again', photos: [], system: 'SYS' });
    expect((chat.body as { messages: unknown[] }).messages).toEqual([{ role: 'user', content: 'Hi\n\nHi again' }]);
  });

  it('sends photos to the AI but keeps only how many there were', async () => {
    await sendToCoach({ text: 'Assess me', shown: 'Sent 2 photos for feedback', photos: ['AAA', 'BBB'], system: 'SYS' });
    const sent = (chat.body as { messages: { content: { type: string }[] }[] }).messages[0].content;
    expect(sent.map((b) => b.type)).toEqual(['image', 'image', 'text']);
    expect(s().messages[0]).toMatchObject({ text: 'Sent 2 photos for feedback', photos: 2 });
    expect(JSON.stringify(s().messages)).not.toContain('AAA');
  });

  it('posts a workout recap and a weekly update as the coach, which count as new', () => {
    postRecap('Push A', summary, 'kg');
    postWeekly('Your last 7 days: …', '2026-11-16');
    expect(s().messages.map((m) => m.kind)).toEqual(['recap', 'week']);
    expect(s().weekKey).toBe('2026-11-16');
    expect(s().messages.filter((m) => m.ts > s().seenTs)).toHaveLength(2);
  });

  it('keeps the newest 100 messages and clears on request', () => {
    for (let i = 0; i < 105; i++) postRecap(`W${i}`, summary, 'kg');
    expect(s().messages).toHaveLength(100);
    expect(s().messages[0].text).toContain('W5 done');
    s().clear();
    expect(s().messages).toHaveLength(0);
  });
});
