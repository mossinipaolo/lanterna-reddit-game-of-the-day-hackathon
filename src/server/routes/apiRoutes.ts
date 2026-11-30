import { Hono } from 'hono';
import type { Context } from 'hono';
import type { ApiError, PlayError } from '../../shared/api.ts';
import type { Deps } from '../core/deps.ts';
import {
  finishRun,
  getGardenView,
  getNightView,
  getStats,
  markHint,
  plantSeed,
  startRun,
  submitPath,
} from '../core/play.ts';
import type { PlayResult, PlayUser } from '../core/play.ts';
import { parseHint, parsePath, parsePlant } from './validate.ts';

const errorStatus = (error: PlayError) =>
  error === 'login'
    ? 401
    : error === 'conflict'
      ? 409
      : error === 'noSeason'
        ? 404
        : 400;

const respond = <T, B extends object>(
  c: Context,
  result: PlayResult<T>,
  body: (value: T) => B
) => {
  if (result.ok) return c.json(body(result.value), 200);
  const error: ApiError = { status: 'error', error: result.error };
  if (result.reason) error.reason = result.reason;
  if (result.garden) error.garden = result.garden;
  return c.json(error, errorStatus(result.error));
};

const badRequest = (c: Context) => {
  const error: ApiError = { status: 'error', error: 'invalidPath' };
  return c.json(error, 400);
};

const readBody = async (c: Context): Promise<unknown> => {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
};

/**
 * The player API, independent of where deps and the user come from: Devvit in
 * production, an in-memory store in the local preview.
 */
export const createApi = (
  getDeps: () => Deps,
  getUser: (c: Context) => PlayUser | null
) => {
  const api = new Hono();

  api.get('/night', async (c) =>
    respond(c, await getNightView(getDeps(), getUser(c)), (v) => v)
  );

  api.get('/garden', async (c) =>
    respond(c, await getGardenView(getDeps(), getUser(c)), (v) => v)
  );

  api.get('/stats', async (c) =>
    respond(c, await getStats(getDeps(), getUser(c)), (v) => v)
  );

  api.post('/run/start', async (c) =>
    respond(c, await startRun(getDeps(), getUser(c)), (run) => ({
      status: 'ok',
      run,
    }))
  );

  api.post('/run/path', async (c) => {
    const path = parsePath(await readBody(c));
    if (!path) return badRequest(c);
    return respond(c, await submitPath(getDeps(), getUser(c), path), (v) => ({
      status: 'ok',
      ...v,
    }));
  });

  api.post('/run/plant', async (c) => {
    const req = parsePlant(await readBody(c));
    if (!req) return badRequest(c);
    return respond(c, await plantSeed(getDeps(), getUser(c), req), (v) => v);
  });

  api.post('/run/finish', async (c) =>
    respond(c, await finishRun(getDeps(), getUser(c)), (result) => ({
      status: 'ok',
      result,
    }))
  );

  api.post('/hints', async (c) => {
    const id = parseHint(await readBody(c));
    if (!id) return badRequest(c);
    return respond(c, await markHint(getDeps(), getUser(c), id), () => ({
      status: 'ok',
    }));
  });

  return api;
};
