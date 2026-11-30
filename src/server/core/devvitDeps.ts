import { context, reddit, redis } from '@devvit/web/server';
import type { Deps } from './deps.ts';
import type { PlayUser } from './play.ts';
import type { Store } from './store.ts';

const isT3 = (id: string): id is `t3_${string}` => id.startsWith('t3_');

export const createDevvitDeps = (): Deps => {
  const store: Store = redis;
  return {
    store,
    now: () => Date.now(),
    posts: {
      createNightPost: async ({ title, postData }) => {
        const data: { [key: string]: number | boolean } = {
          night: postData.night,
          seasonId: postData.seasonId,
        };
        if (postData.finale) data.finale = true;
        const post = await reddit.submitCustomPost({ title, postData: data });
        return post.id;
      },
      comment: async (postId, text) => {
        if (!isT3(postId)) return;
        await reddit.submitComment({ id: postId, text });
      },
      setFlair: async (username, text) => {
        await reddit.setUserFlair({
          subredditName: context.subredditName,
          username,
          text,
        });
      },
    },
  };
};

export const currentUser = (): PlayUser | null => {
  const { userId, username } = context;
  return userId && username ? { userId, username } : null;
};

export const postUrl = (postId: string | null): string =>
  postId
    ? `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`
    : `https://www.reddit.com/r/${context.subredditName}`;
