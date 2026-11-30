export const keys = {
  season: () => 'season:current',
  night: (s: number, n: number) => `night:${s}:${n}`,
  garden: (s: number) => `garden:${s}`,
  run: (s: number, n: number, userId: string) => `run:${s}:${n}:${userId}`,
  user: (userId: string) => `user:${userId}`,
  leaderboard: (s: number) => `lb:${s}`,
  stats: (s: number, n: number) => `stats:${s}:${n}`,
  gifts: (s: number, n: number) => `gifts:${s}:${n}`,
  seedClaims: (s: number, n: number, userId: string) =>
    `seeds:${s}:${n}:${userId}`,
  playerSeason: (s: number, userId: string) => `pstats:${s}:${userId}`,
  playerAllTime: (userId: string) => `pstats:all:${userId}`,
};
