import type { SeasonState, World } from '../../shared/types.ts';
import type { Store } from './store.ts';

export type NightPostData = { night: number; seasonId: number; finale?: true };

export type PostPort = {
  createNightPost(input: { title: string; postData: NightPostData }): Promise<string>;
  comment(postId: string, text: string): Promise<void>;
  setFlair(username: string, text: string): Promise<void>;
};

export type Deps = {
  store: Store;
  posts: PostPort;
  now: () => number;
  /** Injected in tests; production uses the season's generated world. */
  world?: (season: SeasonState) => World;
};
