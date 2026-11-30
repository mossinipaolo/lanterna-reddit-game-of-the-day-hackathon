import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { createDevvitDeps } from '../core/devvitDeps.ts';
import { loadSeason } from '../core/repo.ts';
import { startSeason } from '../core/season.ts';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const deps = createDevvitDeps();
    if (!(await loadSeason(deps.store))) await startSeason(deps);
    return c.json<TriggerResponse>({ status: 'success', message: 'Lanterna is ready' }, 200);
  } catch (error) {
    console.error('Install trigger failed', error);
    return c.json<TriggerResponse>({ status: 'error', message: 'Could not start a season' }, 400);
  }
});
