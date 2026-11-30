import './index.css';

import { StrictMode, useCallback, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GLOW_RANGE, LANTERN_RADIUS, PLANTS } from '../shared/config.ts';
import { canPlant } from '../shared/garden.ts';
import {
  computeLit,
  heartProgress,
  nextZone,
  openLight,
} from '../shared/light.ts';
import { explorableZones } from '../shared/night.ts';
import type { Dir, HintId, Tile, TileKey } from '../shared/types.ts';
import { DIRS, parseTileKey, tileKey } from '../shared/world.ts';
import { Hint } from './components/Hint.tsx';
import { Legend, LegendButton } from './components/Legend.tsx';
import { Notice } from './components/Notice.tsx';
import { OldPostBanner } from './components/OldPostBanner.tsx';
import { tonightNotes } from './game/copy.ts';
import { nextHint } from './game/hints.ts';
import { sceneFor } from './game/sceneFor.ts';
import { api } from './lib/api.ts';
import { runNightOf, useGame } from './game/useGame.ts';
import { useReducedMotion } from './game/useReducedMotion.ts';
import { ExploreScreen } from './screens/ExploreScreen.tsx';
import { PlantScreen } from './screens/PlantScreen.tsx';
import { ResultCard } from './screens/ResultCard.tsx';
import { StartScreen } from './screens/StartScreen.tsx';
import { StatsScreen } from './screens/StatsScreen.tsx';

const PAN_TILES = 3;

const Message = ({ text }: { text: string }) => (
  <div className="flex h-full items-center justify-center px-8 text-center">
    <p className="font-display text-2xl italic text-ink-muted">{text}</p>
  </div>
);

export const App = () => {
  const game = useGame();
  const { state, world } = game;
  const reducedMotion = useReducedMotion();
  const { view, garden, explore, phase } = state;
  const [plantFocus, setPlantFocus] = useState<Tile>({ x: 0, y: 0 });
  const [dismissed, setDismissed] = useState<HintId[]>([]);
  const [statsOpen, setStatsOpen] = useState(false);
  const openStats = useCallback(() => setStatsOpen(true), []);
  const [legendOpen, setLegendOpen] = useState(false);
  const closeLegend = useCallback(() => setLegendOpen(false), []);

  const seenSeedGlow = useMemo(() => {
    if (!explore || !view) return false;
    const pos = explore.state.pos;
    return runNightOf(view).seeds.some((s) => {
      if (explore.state.collected.includes(s.id)) return false;
      const range = Math.max(
        GLOW_RANGE[PLANTS[s.plant].rarity],
        LANTERN_RADIUS
      );
      return Math.hypot(s.x - pos.x, s.y - pos.y) <= range;
    });
  }, [explore, view]);
  const hint = nextHint({
    phase,
    oil: explore?.state.oil ?? Number.POSITIVE_INFINITY,
    seenSeedGlow,
    hintsSeen: [...(view?.me?.hintsSeen ?? []), ...dismissed],
  });
  const dismissHint = useCallback((id: HintId) => {
    setDismissed((d) => (d.includes(id) ? d : [...d, id]));
    void api.markHint(id);
  }, []);

  const plantable = useMemo(() => {
    if (phase !== 'plant' || !world || !view) return null;
    const lit = computeLit(garden);
    const occupied = new Set<TileKey>(garden.map((p) => tileKey(p.x, p.y)));
    // seeds can go in open land and in land that is still waking
    const unlocked = explorableZones(view.night);
    const tiles = new Set<TileKey>();
    for (const key of lit) {
      const { x, y } = parseTileKey(key);
      if (canPlant({ world, lit, occupied, unlocked, x, y }).ok) tiles.add(key);
    }
    return tiles;
  }, [phase, world, view, garden]);

  const scene = useMemo(
    () =>
      world && view
        ? sceneFor({
            world,
            view,
            garden,
            explore,
            reducedMotion,
            plantable,
            freshLight: state.freshLight,
            bump: state.bump,
            bursts: state.bursts,
          })
        : null,
    [
      world,
      view,
      garden,
      explore,
      reducedMotion,
      plantable,
      state.freshLight,
      state.bump,
      state.bursts,
    ]
  );
  // The next zone and the heart only count light growing in open land.
  const gardenLit = useMemo(
    () =>
      view
        ? openLight(garden, new Set(view.night.unlockedZones))
        : computeLit(garden),
    [garden, view]
  );
  const upcomingZone = useMemo(
    () =>
      view
        ? nextZone(
            gardenLit,
            new Set(view.night.unlockedZones),
            view.night.waking ?? [],
            view.night.night
          )
        : null,
    [view, gardenLit]
  );
  const heart = useMemo(
    () => (world ? heartProgress(world, gardenLit) : 0),
    [world, gardenLit]
  );
  const pan = useCallback((dir: Dir) => {
    setPlantFocus((f) => ({
      x: f.x + DIRS[dir].x * PAN_TILES,
      y: f.y + DIRS[dir].y * PAN_TILES,
    }));
  }, []);

  if (phase === 'error')
    return <Message text={state.error ?? 'Something went wrong.'} />;
  if (!view || !scene || phase === 'loading')
    return <Message text="Lighting the lantern…" />;

  let screen = <Message text="Back at the garden…" />;
  if (phase === 'start') {
    screen = (
      <StartScreen
        view={view}
        scene={scene}
        nextZone={upcomingZone}
        heart={heart}
        notes={tonightNotes(view.night)}
        busy={state.busy}
        onExplore={() => void game.begin()}
        onStats={openStats}
      />
    );
  } else if (phase === 'explore' && explore) {
    screen = (
      <ExploreScreen
        night={runNightOf(view).night}
        scene={scene}
        explore={explore}
        seeds={runNightOf(view).seeds}
        busy={state.busy}
        onDir={game.move}
        onTapTile={game.tapTile}
        onReturn={game.returnHome}
      />
    );
  } else if (phase === 'plant') {
    screen = (
      <PlantScreen
        night={state.run?.night ?? view.season.night}
        scene={scene}
        focus={plantFocus}
        inventory={state.run?.inventory ?? []}
        selectedSeedId={state.selectedSeedId}
        inspected={state.inspected}
        busy={state.busy}
        onPan={pan}
        onTapTile={(t) => void game.plantAt(t)}
        onSelect={game.selectSeed}
        onFinish={() => void game.finishEarly()}
        onCloseInspect={game.closeInspect}
      />
    );
  } else if (phase === 'result' && state.result) {
    screen = (
      <ResultCard
        night={state.run?.night ?? view.season.night}
        result={state.result}
        nextNightAt={view.nextNightAt}
        world={scene.world}
        garden={garden}
        unlocked={view.night.unlockedZones}
        reducedMotion={reducedMotion}
        onStats={openStats}
      />
    );
  }
  // Stats sit over the start screen or the result card, never mid-night.
  if (statsOpen && (phase === 'start' || phase === 'result')) {
    return <StatsScreen onBack={() => setStatsOpen(false)} />;
  }
  return (
    <div className="relative h-full w-full">
      {screen}
      {state.notice ? (
        <Notice
          key={state.notice.at}
          text={state.notice.text}
          onDone={game.clearNotice}
        />
      ) : (
        hint && <Hint key={hint} id={hint} onDismiss={dismissHint} />
      )}
      {phase === 'start' && <OldPostBanner night={view.season.night} />}
      {(phase === 'start' || phase === 'explore' || phase === 'plant') &&
        (legendOpen ? (
          <Legend onClose={closeLegend} />
        ) : (
          <LegendButton onOpen={() => setLegendOpen(true)} />
        ))}
    </div>
  );
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
