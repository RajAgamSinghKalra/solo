import { xpForLevel } from '@shared/constants/gamification';
import { updateGamificationStats } from '@/lib/repositories/userRepository';
import { useGamificationStore } from './gamificationStore';

vi.mock('@/lib/repositories/userRepository', () => ({
  updateGamificationStats: vi.fn().mockResolvedValue(undefined),
}));

describe('useGamificationStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useGamificationStore.getState().reset();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-05T12:00:00.000Z'));
    vi.mocked(updateGamificationStats).mockClear();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('handles multi-level ups from a single XP grant', () => {
    const result = useGamificationStore.getState().addXP(250);

    expect(result.leveledUp).toBe(true);
    expect(result.previousLevel).toBe(1);
    expect(result.newLevel).toBe(3);
    expect(result.newCurrentXP).toBe(30);
    expect(result.newTotalXP).toBe(250);
    expect(result.xpNeeded).toBe(xpForLevel(3));

    const state = useGamificationStore.getState();
    expect(state.level).toBe(3);
    expect(state.showLevelUp).toBe(true);
    expect(state.xpGainAnimation).toBe(250);

    vi.advanceTimersByTime(2000);
    expect(useGamificationStore.getState().xpGainAnimation).toBe(0);
  });

  it('applies streak multiplier and persists gamification stats through repository', async () => {
    useGamificationStore.setState({ streakDays: 7 });

    const result = await useGamificationStore.getState().awardXP('user-7', 80);

    expect(result.newLevel).toBe(2);
    expect(result.newCurrentXP).toBe(0);
    expect(result.newTotalXP).toBe(100);
    expect(vi.mocked(updateGamificationStats)).toHaveBeenCalledWith('user-7', {
      totalXP: 100,
      currentXP: 0,
      level: 2,
    });
  });

  it('sanitizes negative XP grants to zero', () => {
    const result = useGamificationStore.getState().addXP(-50);
    expect(result.newTotalXP).toBe(0);
    expect(result.newCurrentXP).toBe(0);
    expect(useGamificationStore.getState().level).toBe(1);
  });

  it('derives level fields from setStats totalXP and can dismiss level-up state', () => {
    useGamificationStore.getState().setStats({
      level: 1,
      totalXP: 220,
      currentXP: 0,
      streakDays: 3,
      longestStreak: 5,
    });

    const state = useGamificationStore.getState();
    expect(state.level).toBe(3);
    expect(state.currentXP).toBe(0);
    expect(state.xpNeeded).toBe(xpForLevel(3));

    useGamificationStore.setState({ showLevelUp: true });
    useGamificationStore.getState().dismissLevelUp();
    expect(useGamificationStore.getState().showLevelUp).toBe(false);
  });
});
