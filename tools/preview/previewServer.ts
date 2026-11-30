import { Hono } from 'hono';
import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Deps, NightPostData } from '../../src/server/core/deps.ts';
import { seedDemoGarden } from '../../src/server/core/demo.ts';
import { createMemoryStore } from '../../src/server/core/memoryStore.ts';
import type { PlayUser } from '../../src/server/core/play.ts';
import { loadNight, loadSeason } from '../../src/server/core/repo.ts';
import { advanceNight, startSeason, triggerFinale } from '../../src/server/core/season.ts';
import { createApi } from '../../src/server/routes/apiRoutes.ts';
import { shellHtml } from './shell.ts';

/**
 * Local stand-in for the Devvit server: the real player API and season logic
 * over an in-memory store, plus /__preview controls for what moderators,
 * the scheduler and Reddit itself would do.
 */

export const USER_COOKIE = 'lanterna-preview-user';
const DEFAULT_USER = 'preview_gardener';

type PostLog = { id: string; title: string; postData: NightPostData; comments: string[] };

export const createPreviewServer = (log: (line: string) => void) => {
  let posts: PostLog[] = [];
  let flairs: { username: string; text: string }[] = [];
  let clockOffset = 0;

  const makeDeps = (): Deps => ({
    store: createMemoryStore(),
    now: () => Date.now() + clockOffset,
    posts: {
      createNightPost: async ({ title, postData }) => {
        const id = `t3_preview${posts.length + 1}`;
        posts.push({ id, title, postData, comments: [] });
        log(`post ${id}: ${title}`);
        return id;
      },
      comment: async (postId, text) => {
        posts.find((p) => p.id === postId)?.comments.push(text);
        log(`comment on ${postId}:\n${text}`);
      },
      setFlair: async (username, text) => {
        flairs.push({ username, text });
        log(`flair u/${username}: ${text}`);
      },
    },
  });

  let deps = makeDeps();
  const ready = startSeason(deps);

  const userOf = (c: Context): PlayUser | null => {
    const name = getCookie(c, USER_COOKIE) ?? DEFAULT_USER;
    if (name === '' || name === 'anon') return null;
    return { userId: `t2_${name}`, username: name };
  };

  const app = new Hono();
  app.use(async (_c, next) => {
    await ready;
    await next();
  });

  app.route(
    '/api',
    createApi(() => deps, userOf)
  );

  const control = new Hono();

  control.get('/', (c) => c.html(shellHtml));

  control.get('/state', async (c) => {
    const season = await loadSeason(deps.store);
    const night = season ? await loadNight(deps.store, season.id, season.night) : null;
    return c.json({ season, night, posts, flairs, user: userOf(c), clockOffset });
  });

  control.post('/advance', async (c) => {
    clockOffset += 24 * 60 * 60 * 1000;
    const { night } = await advanceNight(deps);
    return c.json({ ok: true, night: night.night });
  });

  control.post('/seed-demo', async (c) => {
    const { planted } = await seedDemoGarden(deps, { nights: 5, plantsPerNight: 12 });
    clockOffset += 5 * 24 * 60 * 60 * 1000;
    return c.json({ ok: true, planted });
  });

  control.post('/new-season', async (c) => {
    const { season } = await startSeason(deps);
    return c.json({ ok: true, season: season.id });
  });

  control.post('/finale', async (c) => {
    const { postId } = await triggerFinale(deps);
    return c.json({ ok: true, postId });
  });

  control.post('/reset', async (c) => {
    posts = [];
    flairs = [];
    clockOffset = 0;
    deps = makeDeps();
    await startSeason(deps);
    return c.json({ ok: true });
  });

  app.route('/__preview', control);

  return app;
};
