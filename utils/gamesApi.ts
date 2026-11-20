// Mini games API (scores, play sessions, coins). The server decides every coin award.
import ApiService from './api';
import type { CoinToken } from '@/games/html';
import { friendlyError, statusMessage } from '@/utils/friendlyError';

export type GameStats = {
  slug: string;
  name: string;
  goal: string;
  maps: string[];
  best_score: number;
  last_score: number;
  stage: number;
  best_stage: number;
  plays: number;
  seconds_played: number;
  coins_earned: number;
  last_played: string | null;
};

export type CoinWallet = {
  coins: number;
  lifetime_coins: number;
  converted_coins: number;
  block: number;
  rupees_per_block: number;
  to_next: number;
  convertible_rupees: number;
};

/** Today, as the player may see it: the server never sends the daily limit or today's total. */
export type TodayStats = {
  /** coins can still be earned today */
  coins_open: boolean;
  /** today's first-win bonus is still waiting */
  first_win_open: boolean;
  seconds_played: number;
};

export type CoinEntry = { amount: number; kind: 'pickup' | 'goal' | 'playtime' | 'convert'; game: string; note: string; at: string };

export type GamesHome = { games: GameStats[]; wallet: CoinWallet; today: TodayStats; recent: CoinEntry[] };

export type GameStart = { session: string; stage: number; best_score: number; plan: CoinToken[]; goal: string; today: TodayStats };

export type PlayReport = { score: number; duration: number; goal_met: boolean; collected: number[] };

export type GameResult = {
  coins: { pickup: number; goal: number; bonus: number; total: number };
  /** this play paid today's first-win bonus */
  first_win: boolean;
  /** no more coins today (yes/no only) */
  daily_cap_reached: boolean;
  score: number;
  best_score: number;
  new_best: boolean;
  goal_met: boolean;
  stage: number;
  wallet: CoinWallet;
  today: TodayStats;
};

export type GameHistory = {
  days: number;
  /** when the player last cleared this screen; older plays are hidden (not deleted) */
  cleared_at: string | null;
  daily: { date: string; plays: number; minutes: number; coins: number }[];
  games: { slug: string; name: string; plays: number; seconds: number; best_score: number; last_score: number; stage: number; coins: number; recent_scores: number[] }[];
  totals: {
    plays: number; seconds: number; goals_met: number; coins_earned: number; coins_converted: number; rupees_converted: number;
    streak_days: number; best_day: { date: string; plays: number } | null;
  };
  recent: { id: string; game: string; game_name: string; stage: number; score: number; duration: number; goal_met: boolean; coins: number; at: string }[];
};

async function json<T>(res: Response): Promise<T> {
  let data: any = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) throw new Error(friendlyError(data, statusMessage(res.status)));
  return data as T;
}

export const GamesApi = {
  home: async () => json<GamesHome>(await ApiService.get('/api/games/')),
  history: async (days: 7 | 14 | 30) => json<GameHistory>(await ApiService.get(`/api/games/history/?days=${days}`)),
  clearHistory: async () => json<{ cleared_at: string }>(await ApiService.post('/api/games/history/clear/', {})),
  start: async (slug: string, mode: 'continue' | 'new') =>
    json<GameStart>(await ApiService.post(`/api/games/${slug}/start/`, { mode })),
  finish: async (session: string, report: PlayReport) =>
    json<GameResult>(await ApiService.post(`/api/games/session/${session}/finish/`, report)),
  convert: async () =>
    json<{ converted_coins: number; rupees: number; wallet: CoinWallet; money_balance: number }>(
      await ApiService.post('/api/games/convert/', {})
    ),
};

export default GamesApi;
