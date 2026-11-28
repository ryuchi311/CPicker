import { describe, expect, it } from 'vitest';
import { classifyError, parseIsoDuration, parseVideoInput } from './youtube';

describe('youtube helpers', () => {
  it('parses watch, youtu.be, shorts, and bare IDs and flags invalid lines', () => {
    const res = parseVideoInput(`
      https://www.youtube.com/watch?v=dQw4w9WgXcQ
      https://youtu.be/9bZkp7q19f0?t=42
      https://www.youtube.com/shorts/abcdefghijk
      1234567890_
      not-a-valid-url
    `);
    expect(res.refs.map((r) => [r.id, r.isShortUrl])).toEqual([
      ['dQw4w9WgXcQ', false],
      ['9bZkp7q19f0', false],
      ['abcdefghijk', true],
      ['1234567890_', false],
    ]);
    expect(res.invalid).toEqual(['not-a-valid-url']);
  });

  it('parses ISO-8601 durations', () => {
    expect(parseIsoDuration('PT45S')).toBe(45);
    expect(parseIsoDuration('PT3M0S')).toBe(180);
    expect(parseIsoDuration('PT1H2M3S')).toBe(3723);
  });

  it('classifies common Google API errors without leaking keys', () => {
    expect(classifyError(400, { error: { details: [{ reason: 'API_KEY_INVALID' }] } }).kind).toBe('keyInvalid');
    expect(classifyError(403, { error: { errors: [{ reason: 'quotaExceeded' }] } }).kind).toBe('quotaExceeded');
    expect(classifyError(403, { error: { details: [{ reason: 'API_KEY_HTTP_REFERRER_BLOCKED' }] } }).kind).toBe('referrerBlocked');
    expect(classifyError(403, { error: { errors: [{ reason: 'commentsDisabled' }] } }).kind).toBe('commentsDisabled');
  });
});
