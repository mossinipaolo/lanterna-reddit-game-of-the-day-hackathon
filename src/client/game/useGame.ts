import { showForm, showLoginPrompt, showToast } from '@devvit/web/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ApiError, NightView } from '../../shared/api.ts';
import { PLANTS } from '../../shared/config.ts';
import { computeLit } from '../../shared/light.ts';
import { planRoute, whyBlocked } from '../../shared/route.ts';
import { initialRunState, replayPath, step } from '../../shared/run.ts';
import type { RunCtx, RunState } from '../../shared/run.ts';
import type {
  Dir,
  NightState,
  PlantRecord,
  ResultCard,
  RunRecord,
  Tile,
  TileKey,
  World,
} from '../../shared/types.ts';
import { explorableZones } from '../../shared/night.ts';
import { DIRS, generateWorld, tileKey } from '../../shared/world.ts';
import { api } from '../lib/api.ts';
import { addBurst } from './bursts.ts';
import type { Burst } from './bursts.ts';
import { blockedText, CLOSED_LAND_TEXT, errorText } from './copy.ts';
import { pathKey, readPath, writePath } from './pathStore.ts';
import { createJourney } from '../lib/journey.ts';

const journey = createJourney();
const PROGRESS_MARKS = [0.25, 0.5, 0.75] as const;
/** Pace of tap-to-walk, a touch slower than the canvas walk animation. */
const ROUTE_STEP_MS = 140;

export type Phase =
  'loading' | 'start' | 'explore' | 'plant' | 'result' | 'error';

export type Explore = {
  state: RunState;
  path: Dir[];
  visited: ReadonlySet<TileKey>;
  initialOil: number;
};

export type GameState = {
  phase: Phase;
  view: NightView | null;
  run: RunRecord | null;
  garden: PlantRecord[];
  explore: Explore | null;
  result: ResultCard | null;
  error: string | null;
  busy: boolean;
  selectedSeedId: string | null;
  inspected: PlantRecord | null;
  freshLight: ReadonlyMap<TileKey, number>;
  /** A short line explaining why the explorer could not go somewhere. */
  notice: { text: string; at: number } | null;
  bump: { dir: Dir; at: number } | null;
  bursts: readonly Burst[];
};

const INITIAL: GameState = {
  phase: 'loading',
  view: null,
  run: null,
  garden: [],
  explore: null,
  result: null,
  error: null,
  busy: false,
  selectedSeedId: null,
  inspected: null,
  freshLight: new Map(),
  notice: null,
  bump: null,
  bursts: [],
};

export const runNightOf = (view: NightView): NightState =>
  view.runNight ?? view.night;

export const buildCtx = (
  world: World,
  view: NightView,
  garden: PlantRecord[]
): RunCtx => {
  const night = runNightOf(view);
  return {
    world,
    lit: computeLit(garden),
    unlocked: explorableZones(night),
    bridges: new Set(night.bridges),
    seeds: night.seeds,
  };
};

const exploreFrom = (ctx: RunCtx, run: RunRecord, path: Dir[]): Explore => {
  const replay = replayPath(ctx, run.oil, path);
  const usable = replay.ok ? path : [];
  const state = replay.ok ? replay.state : initialRunState(run.oil);
  const visited = new Set<TileKey>([tileKey(0, 0)]);
  let pos: Tile = { x: 0, y: 0 };
  for (const d of usable) {
    const r = step(ctx, { pos, oil: 999, collected: [], steps: 0 }, d);
    if (!r.ok) break;
    pos = r.state.pos;
    visited.add(tileKey(pos.x, pos.y));
  }
  return { state, path: usable, visited, initialOil: run.oil };
};

export const useGame = () => {
  const [state, setState] = useState<GameState>(INITIAL);
  const ref = useRef(state);
  useEffect(() => {
    ref.current = state;
  }, [state]);

  const seed = state.view?.season.seed;
  const world = useMemo(
    () => (seed === undefined ? null : generateWorld(seed)),
    [seed]
  );

  const patch = useCallback((next: Partial<GameState>) => {
    setState((prev) => ({ ...prev, ...next }));
  }, []);

  const showResult = useCallback(async () => {
    const res = await api.finish();
    if (res.status === 'error') {
      patch({ phase: 'error', error: errorText(res.error), busy: false });
      return;
    }
    journey.end(true, res.result.lightAdded);
    patch({ phase: 'result', result: res.result, busy: false });
  }, [patch]);

  const applyView = useCallback(
    async (view: NightView | ApiError) => {
      if (view.status === 'error') {
        patch({ phase: 'error', error: errorText(view.error) });
        return;
      }
      const run = view.me?.run ?? null;
      const base = { view, run, garden: view.garden };
      if (!run) {
        patch({ ...base, phase: 'start' });
      } else if (run.status === 'exploring') {
        const ctx = buildCtx(
          generateWorld(view.season.seed),
          view,
          view.garden
        );
        const path = readPath(
          pathKey(view.season.id, run.night, view.me?.username ?? '')
        );
        patch({
          ...base,
          phase: 'explore',
          explore: exploreFrom(ctx, run, path),
        });
      } else if (run.status === 'planting') {
        patch({
          ...base,
          phase: 'plant',
          selectedSeedId: run.inventory[0]?.id ?? null,
        });
      } else {
        patch(base);
        await showResult();
      }
    },
    [patch, showResult]
  );

  useEffect(() => {
    void api.getNight().then(applyView);
  }, [applyView]);

  const submit = useCallback(
    async (path: Dir[]) => {
      const { view } = ref.current;
      if (!view) return;
      patch({ busy: true });
      let res = await api.submitPath(path);
      if (res.status === 'error' && res.error === 'invalidPath')
        res = await api.submitPath([]);
      if (res.status === 'error') {
        showToast(errorText(res.error));
        patch({ busy: false });
        return;
      }
      writePath(
        pathKey(view.season.id, res.run.night, view.me?.username ?? ''),
        null
      );
      if (res.run.status === 'planting') {
        patch({
          run: res.run,
          phase: 'plant',
          explore: null,
          busy: false,
          selectedSeedId: res.run.inventory[0]?.id ?? null,
        });
      } else if (res.result) {
        journey.end(true, res.result.lightAdded);
        patch({
          run: res.run,
          explore: null,
          phase: 'result',
          result: res.result,
          busy: false,
        });
      } else {
        patch({ run: res.run, explore: null });
        await showResult();
      }
    },
    [patch, showResult]
  );

  const begin = useCallback(async () => {
    const { view, busy } = ref.current;
    if (!view || busy) return;
    if (!view.me) {
      showLoginPrompt();
      return;
    }
    patch({ busy: true });
    const res = await api.startRun();
    if (res.status === 'error') {
      showToast(errorText(res.error));
      patch({ busy: false });
      return;
    }
    journey.start();
    const ctx = buildCtx(
      generateWorld(view.season.seed),
      view,
      ref.current.garden
    );
    patch({
      run: res.run,
      phase: 'explore',
      explore: exploreFrom(ctx, res.run, []),
      busy: false,
    });
  }, [patch]);

  const walkTimer = useRef<number | null>(null);
  const stopWalk = useCallback(() => {
    if (walkTimer.current !== null) window.clearTimeout(walkTimer.current);
    walkTimer.current = null;
  }, []);
  useEffect(() => stopWalk, [stopWalk]);

  const notify = useCallback(
    (text: string, bumpDir: Dir | null) => {
      const at = performance.now();
      patch({
        notice: { text, at },
        ...(bumpDir ? { bump: { dir: bumpDir, at } } : {}),
      });
    },
    [patch]
  );

  /** One step; false when the explorer could not take it. */
  const stepOnce = useCallback(
    (dir: Dir): boolean => {
      const { phase, explore, view, garden, busy } = ref.current;
      if (phase !== 'explore' || !explore || !view || !world || busy)
        return false;
      const ctx = buildCtx(world, view, garden);
      const r = step(ctx, explore.state, dir);
      if (!r.ok) {
        const ahead = {
          x: explore.state.pos.x + DIRS[dir].x,
          y: explore.state.pos.y + DIRS[dir].y,
        };
        const why =
          r.reason === 'blocked' ? whyBlocked(ctx, ahead.x, ahead.y) : null;
        if (why) notify(blockedText(why), dir);
        else if (r.reason === 'tooLong')
          notify('That is enough walking for one night', dir);
        return false;
      }
      if (r.picked) journey.interaction('seed_found', r.picked.plant);
      const used = (v: number) => 1 - v / explore.initialOil;
      for (const mark of PROGRESS_MARKS) {
        if (used(explore.state.oil) < mark && used(r.state.oil) >= mark)
          journey.progress(mark, 'step');
      }
      const path = [...explore.path, dir];
      const visited = new Set(explore.visited);
      visited.add(tileKey(r.state.pos.x, r.state.pos.y));
      writePath(
        pathKey(
          view.season.id,
          runNightOf(view).night,
          view.me?.username ?? ''
        ),
        path
      );
      const next: Explore = { ...explore, state: r.state, path, visited };
      const bursts = r.picked
        ? addBurst(ref.current.bursts, {
            x: r.picked.x,
            y: r.picked.y,
            rarity: PLANTS[r.picked.plant].rarity,
            kind: 'pickup',
            radius: 0,
            at: performance.now(),
          })
        : ref.current.bursts;
      ref.current = { ...ref.current, explore: next, bursts };
      patch({ explore: next, bursts });
      if (r.state.oil === 0) {
        stopWalk();
        void submit(path);
        return false;
      }
      return true;
    },
    [notify, patch, stopWalk, submit, world]
  );

  /** A step the player asked for; false when it was refused. */
  const move = useCallback(
    (dir: Dir): boolean => {
      stopWalk();
      return stepOnce(dir);
    },
    [stepOnce, stopWalk]
  );

  const walk = useCallback(
    (route: Dir[]) => {
      stopWalk();
      const next = (i: number) => {
        walkTimer.current = null;
        const dir = route[i];
        if (!dir || !stepOnce(dir)) return;
        if (i + 1 < route.length)
          walkTimer.current = window.setTimeout(
            () => next(i + 1),
            ROUTE_STEP_MS
          );
      };
      next(0);
    },
    [stepOnce, stopWalk]
  );

  const tapTile = useCallback(
    (tile: Tile) => {
      const { phase, explore, view, garden, busy } = ref.current;
      if (phase !== 'explore' || !explore || !view || !world || busy) return;
      const pos = explore.state.pos;
      const dx = tile.x - pos.x;
      const dy = tile.y - pos.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        move(dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : 'n');
        return;
      }
      const ctx = buildCtx(world, view, garden);
      const route = planRoute(ctx, pos, tile);
      if (route) {
        walk(route);
        return;
      }
      stopWalk();
      const why = whyBlocked(ctx, tile.x, tile.y);
      notify(
        why ? blockedText(why) : 'There is no way through from here',
        null
      );
    },
    [move, notify, stopWalk, walk, world]
  );

  const clearNotice = useCallback(() => patch({ notice: null }), [patch]);

  const returnHome = useCallback(() => {
    stopWalk();
    const explore = ref.current.explore;
    if (explore) void submit(explore.path);
  }, [stopWalk, submit]);

  const selectSeed = useCallback(
    (id: string) => patch({ selectedSeedId: id, inspected: null }),
    [patch]
  );

  const plantAt = useCallback(
    async (tile: Tile) => {
      const s = ref.current;
      if (s.phase !== 'plant' || s.busy) return;
      const existing =
        s.garden.find((p) => p.x === tile.x && p.y === tile.y) ?? null;
      if (!s.selectedSeedId || existing) {
        patch({ inspected: existing });
        return;
      }
      patch({ busy: true, inspected: null });
      const res = await api.plant({
        seedId: s.selectedSeedId,
        x: tile.x,
        y: tile.y,
      });
      if (res.status === 'error') {
        if (res.error === 'conflict') {
          showToast('That spot was just taken — pick another');
          patch({ busy: false, garden: res.garden ?? ref.current.garden });
        } else {
          showToast(
            res.error !== 'cannotPlant'
              ? errorText(res.error)
              : res.reason === 'locked'
                ? CLOSED_LAND_TEXT
                : 'Plants only grow on free grass inside the light'
          );
          patch({ busy: false });
        }
        return;
      }
      journey.interaction('planted', res.plant.plant);
      const before = computeLit(s.garden);
      const now = performance.now();
      const fresh = new Map(s.freshLight);
      for (const key of computeLit(res.garden))
        if (!before.has(key)) fresh.set(key, now);
      const planted = res.plant;
      const sameKind = res.run.inventory.find(
        (seed) => seed.plant === planted.plant
      );
      patch({
        garden: res.garden,
        run: res.run,
        freshLight: fresh,
        bursts: addBurst(ref.current.bursts, {
          x: planted.x,
          y: planted.y,
          rarity: PLANTS[planted.plant].rarity,
          kind: 'bloom',
          radius: Math.max(1, planted.radius),
          at: now,
        }),
        selectedSeedId: (sameKind ?? res.run.inventory[0])?.id ?? null,
        busy: false,
      });
      const result = res.result;
      if (result)
        window.setTimeout(() => patch({ phase: 'result', result }), 900);
    },
    [patch]
  );

  const finishEarly = useCallback(async () => {
    const left = ref.current.run?.inventory.length ?? 0;
    if (left > 0) {
      const answer = await showForm({
        title: 'Leave the rest behind?',
        description: `${left} ${left === 1 ? 'seed' : 'seeds'} will fade at dawn.`,
        fields: [],
        acceptLabel: 'Finish the night',
        cancelLabel: 'Keep planting',
      });
      if (answer.action !== 'SUBMITTED') return;
    }
    patch({ busy: true });
    await showResult();
  }, [patch, showResult]);

  const closeInspect = useCallback(() => patch({ inspected: null }), [patch]);

  return {
    state,
    world,
    patch,
    showResult,
    begin,
    move,
    tapTile,
    clearNotice,
    returnHome,
    selectSeed,
    plantAt,
    finishEarly,
    closeInspect,
  };
};
