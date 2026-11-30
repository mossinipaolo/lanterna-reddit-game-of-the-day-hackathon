import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { createDevvitDeps, postUrl } from '../core/devvitDeps.ts';
import { startSeason, triggerFinale } from '../core/season.ts';
import { failure } from './menu.ts';

export const forms = new Hono();

forms.post('/confirm-new-season', async (c) => {
  try {
    const { night } = await startSeason(createDevvitDeps());
    return c.json<UiResponse>({ navigateTo: postUrl(night.postId) }, 200);
  } catch (error) {
    return c.json(failure('Could not start a new season', error), 400);
  }
});

forms.post('/confirm-finale', async (c) => {
  try {
    const { postId } = await triggerFinale(createDevvitDeps());
    return c.json<UiResponse>({ navigateTo: postUrl(postId) }, 200);
  } catch (error) {
    return c.json(failure('Could not trigger the finale', error), 400);
  }
});
