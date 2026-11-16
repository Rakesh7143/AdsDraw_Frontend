// Mini games API (scores, play sessions, coins). The server decides every coin award.
import ApiService from './api';
import type { CoinToken } from '@/games/html';

export type GameStats = {
  slug: string;
  name: string;
  goal: string;
  goal_coins: [number, number];
  goal_reward_left_today: number;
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

export type TodayStats = {
  earned: number;
  cap: number;
  seconds_played: number;
  bonus_minutes: number;
  bonus_coins: number;
  bonus_claimed: boolean;
};

export type CoinEntry = { amount: number; kind: 'pickup' | 'goal' | 'playtime' | 'convert'; game: string; note: string; at: string };

export type GamesHome = { games: GameStats[]; wallet: CoinWallet; today: TodayStats; recent: CoinEntry[] };

export type GameStart = { session: string; stage: number; best_score: number; plan: CoinToken[]; goal: string; goal_coins: [number, number] };

export type PlayReport = { score: number; duration: number; goal_met: boolean; collected: number[] };

export type GameResult = {
  coins: { pickup: number; goal: number; bonus: number; total: number };
  daily_cap_reached: boolean;
  score: number;
  best_score: number;
  new_best: boolean;
  goal_met: boolean;
  stage: number;
  wallet: CoinWallet;
  today: TodayStats;
};

async function json<T>(res: Response): Promise<T> {
  let data: any = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) throw new Error(data?.error || data?.detail || `Request failed (${res.status})`);
  return data as T;
}

export const GamesApi = {
  home: async () => json<GamesHome>(await ApiService.get('/api/games/')),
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
