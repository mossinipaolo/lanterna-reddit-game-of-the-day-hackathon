import { Hono } from 'hono';
import { createDevvitDeps } from '../core/devvitDeps.ts';
import { loadSeason } from '../core/repo.ts';
import { advanceNight, startSeason } from '../core/season.ts';

export const scheduler = new Hono();

scheduler.post('/new-night', async (c) => {
  const deps = createDevvitDeps();
  try {
    const season = await loadSeason(deps.store);
    if (!season) await startSeason(deps);
    else if (season.status === 'active') await advanceNight(deps);
  } catch (error) {
    console.error('Nightly tick failed', error);
  }
  return c.json({ status: 'ok' }, 200);
});
