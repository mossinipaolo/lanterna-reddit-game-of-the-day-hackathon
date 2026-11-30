import { context } from '@devvit/web/client';

export const OldPostBanner = ({ night }: { night: number }) => {
  const postNight = context.postData?.night;
  if (typeof postNight !== 'number' || postNight === night) return null;
  return (
    <div
      role="note"
      className="absolute inset-x-0 top-0 bg-silhouette/90 px-4 py-2 text-center text-sm text-ink-muted"
    >
      Night {postNight} is over — tonight is Night {night}
    </div>
  );
};
