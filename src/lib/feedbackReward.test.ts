import { describe, expect, it } from 'vitest';
import { rewardStartX } from './feedbackReward';

describe('rewardStartX', () => {
  it('starts 48px past the edge of the number', () => {
    expect(rewardStartX(120, 390)).toBe(108);
  });

  it('is held on screen when the number is wide', () => {
    expect(rewardStartX(180, 320)).toBe(104);
  });
});
