/**
 * Single place to wire Devvit Journeys once the SDK exposes them
 * (0.15.3 only ships the protocol and the `permissions.journeys` flag).
 */
export type Journey = {
  start(): void;
  progress(value: number, action: string): void;
  interaction(action: string, details: string): void;
  end(complete: boolean, score: number): void;
};

export const createJourney = (): Journey => ({
  start: () => {},
  progress: () => {},
  interaction: () => {},
  end: () => {},
});
