import { capturedOn } from './imagery-date';

describe('capturedOn', () => {
  const image = (date: string, from: number, to: number) => ({
    attributes: { 'DATE (YYYYMMDD)': date, MinMapLevel: String(from), MaxMapLevel: String(to) },
  });

  it('dates only the image shown at the current level', () => {
    const results = [image('Null', 0, 11), image('20210424', 12, 18), image('20250409', 19, 19)];
    expect(capturedOn({ results }, 17)).toBe('2021-04-24');
    expect(capturedOn({ results }, 8)).toBeNull();
    expect(capturedOn({}, 17)).toBeNull();
  });
});
