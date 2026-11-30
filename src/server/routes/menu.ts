import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { seedDemoGarden } from '../core/demo.ts';
import { createDevvitDeps, postUrl } from '../core/devvitDeps.ts';
import { loadGarden, loadSeason } from '../core/repo.ts';
import { advanceNight, startSeason } from '../core/season.ts';

export const menu = new Hono();

export const failure = (message: string, error: unknown): UiResponse => {
  console.error(message, error);
  return { showToast: message };
};

menu.post('/start-season', async (c) => {
  try {
    const deps = createDevvitDeps();
    const season = await loadSeason(deps.store);
    if (season && season.status === 'active') {
      const plants = (await loadGarden(deps.store, season.id)).length;
      return c.json<UiResponse>(
        {
          showForm: {
            name: 'confirmNewSeason',
            form: {
              title: 'Start a new season?',
              description: `Season ${season.id} is still running (night ${season.night}, ${plants} plants). Everyone will start over in a new world.`,
              fields: [],
              acceptLabel: 'Start new season',
            },
          },
        },
        200
      );
    }
    const { night } = await startSeason(deps);
    return c.json<UiResponse>({ navigateTo: postUrl(night.postId) }, 200);
  } catch (error) {
    return c.json(failure('Could not start a new season', error), 400);
  }
});

menu.post('/advance-night', async (c) => {
  try {
    const { night } = await advanceNight(createDevvitDeps());
    return c.json<UiResponse>({ navigateTo: postUrl(night.postId) }, 200);
  } catch (error) {
    return c.json(failure('Could not advance the night', error), 400);
  }
});

menu.post('/trigger-finale', async (c) => {
  try {
    const season = await loadSeason(createDevvitDeps().store);
    if (!season) return c.json<UiResponse>({ showToast: 'There is no season to end' }, 200);
    if (season.status === 'finale') {
      return c.json<UiResponse>({ navigateTo: postUrl(season.finalePostId ?? null) }, 200);
    }
    return c.json<UiResponse>(
      {
        showForm: {
          name: 'confirmFinale',
          form: {
            title: 'End the season?',
            description: season.heartLit
              ? 'The heart of the world is lit. This posts the finale and flairs every gardener.'
              : 'The heart of the world is not lit yet. This ends the season early, posts the finale and flairs every gardener.',
            fields: [],
            acceptLabel: 'End the season',
          },
        },
      },
      200
    );
  } catch (error) {
    return c.json(failure('Could not trigger the finale', error), 400);
  }
});

menu.post('/seed-demo', async (c) => {
  try {
    const { planted } = await seedDemoGarden(createDevvitDeps(), { nights: 5, plantsPerNight: 12 });
    return c.json<UiResponse>({ showToast: `Seeded ${planted} plants over 5 nights` }, 200);
  } catch (error) {
    return c.json(failure('Could not seed the demo garden', error), 400);
  }
});
