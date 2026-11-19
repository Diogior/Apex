import { describe, expect, it } from 'vitest';

import { REPORT_CONFIG, REPORT_SECTIONS, parseReport, reportAgeDays, reportForChat, reportIsFresh, reportSystem } from './report.js';

const NOW = new Date(2026, 10, 17, 12).getTime();
const DAY = 86400000;

describe('the report prompt', () => {
  const sys = reportSystem('Athlete: Dio.');
  it('asks for the four sections by name and carries the athlete’s data', () => {
    for (const s of REPORT_SECTIONS) expect(sys).toContain(s.key);
    expect(sys).toContain('Athlete: Dio.');
  });
  it('keeps the coach on the app’s plan and honest about gaps', () => {
    expect(sys).toContain('Don\'t invent different targets');
    expect(sys).toContain('Never fill a gap with a guess');
  });
  it('fits what the proxy allows', () => {
    expect(REPORT_CONFIG.model).toBe('claude-sonnet-4-6');
    expect(REPORT_CONFIG.maxTokens).toBeLessThanOrEqual(1500);
  });
});

describe('reading the reply', () => {
  const good = `CURRENT STATE
You weigh 176 lb, up 0.4 lb on the week.

PROGRESS ASSESSMENT
Right on the planned pace.
Food was logged on 5 of 7 days.

CRITICAL FACTOR
Protein ran low on rest days.

THIS WEEK’S PRIORITY
Add a shake on rest days.`;

  it('splits the four sections', () => {
    const s = parseReport(good);
    expect(s.map((x) => x.title)).toEqual(['Current state', 'Progress assessment', 'Critical factor', 'This week’s priority']);
    expect(s[1].body).toBe('Right on the planned pace.\nFood was logged on 5 of 7 days.');
  });
  it('copes with markdown headings, colons, plain apostrophes and chatter before the first heading', () => {
    const s = parseReport("Here you go!\n\n**CURRENT STATE**\nSteady.\n## Progress assessment:\nOn pace.\nCRITICAL FACTOR:\nSleep.\nTHIS WEEK'S PRIORITY\nEat.");
    expect(s.map((x) => x.body)).toEqual(['Steady.', 'On pace.', 'Sleep.', 'Eat.']);
  });
  it('keeps the whole reply as one section when there are no headings, and nothing when it is empty', () => {
    expect(parseReport('Just a paragraph.')).toEqual([{ title: 'Your week', body: 'Just a paragraph.' }]);
    expect(parseReport('')).toEqual([]);
    expect(parseReport(null)).toEqual([]);
  });
  it('drops a heading with nothing under it', () => {
    expect(parseReport('CURRENT STATE\n\nCRITICAL FACTOR\nSleep.').map((x) => x.title)).toEqual(['Critical factor']);
  });
});

describe('how old a report is', () => {
  const report = { ts: NOW - 3 * DAY, text: 'x' };
  it('is fresh for 7 days and stale after', () => {
    expect(reportIsFresh(report, NOW)).toBe(true);
    expect(reportIsFresh({ ts: NOW - 7 * DAY, text: 'x' }, NOW)).toBe(false);
    expect(reportIsFresh(null, NOW)).toBe(false);
  });
  it('counts whole days', () => {
    expect(reportAgeDays(report, NOW)).toBe(3);
    expect(reportAgeDays(null, NOW)).toBeNull();
  });
  it('is only shared with the chat for two weeks', () => {
    expect(reportForChat(report, NOW)).toEqual({ ts: report.ts, text: 'x' });
    expect(reportForChat({ ts: NOW - 15 * DAY, text: 'x' }, NOW)).toBeNull();
    expect(reportForChat(null, NOW)).toBeNull();
  });
});
