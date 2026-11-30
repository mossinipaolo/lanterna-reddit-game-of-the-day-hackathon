import type { Dir, SeedSpawn, Tile } from '../../shared/types.ts';
import { GameCanvas } from '../components/GameCanvas.tsx';
import { Hud } from '../components/Hud.tsx';
import type { Explore } from '../game/useGame.ts';
import type { Scene } from '../render/scene.ts';

type Props = {
  night: number;
  scene: Scene;
  explore: Explore;
  seeds: readonly SeedSpawn[];
  busy: boolean;
  onDir: (dir: Dir) => boolean | void;
  onTapTile: (tile: Tile) => void;
  onReturn: () => void;
};

export const ExploreScreen = ({
  night,
  scene,
  explore,
  seeds,
  busy,
  onDir,
  onTapTile,
  onReturn,
}: Props) => {
  const collected = seeds.filter((s) => explore.state.collected.includes(s.id));
  return (
    <div className="relative h-full w-full overflow-hidden">
      <GameCanvas
        scene={scene}
        focus={explore.state.pos}
        onDir={onDir}
        onTapTile={onTapTile}
        pannable
        label="Exploring the dark with a lantern. Tap where you want to walk, drag to look around, or use the arrow keys."
      />
      <Hud
        night={night}
        oil={explore.state.oil}
        initialOil={explore.initialOil}
        collected={collected}
        busy={busy}
        onReturn={onReturn}
      />
    </div>
  );
};
