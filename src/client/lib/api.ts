import type {
  ApiError,
  FinishResponse,
  GardenResponse,
  NightView,
  PlantRequest,
  PlantResponse,
  RunResponse,
  StatsView,
  SubmitPathResponse,
} from '../../shared/api.ts';
import type { Dir, HintId } from '../../shared/types.ts';

const request = async <T>(
  method: 'GET' | 'POST',
  url: string,
  body?: object
): Promise<T | ApiError> => {
  try {
    const init: RequestInit = { method };
    if (body) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    const res = await fetch(url, init);
    const data: T | ApiError = await res.json();
    return data;
  } catch (error) {
    console.error(`Request to ${url} failed`, error);
    return { status: 'error', error: 'network' };
  }
};

export const api = {
  getNight: () => request<NightView>('GET', '/api/night'),
  getGarden: () => request<GardenResponse>('GET', '/api/garden'),
  getStats: () => request<StatsView>('GET', '/api/stats'),
  startRun: () => request<RunResponse>('POST', '/api/run/start', {}),
  submitPath: (path: Dir[]) =>
    request<SubmitPathResponse>('POST', '/api/run/path', { path }),
  plant: (req: PlantRequest) =>
    request<PlantResponse>('POST', '/api/run/plant', req),
  finish: () => request<FinishResponse>('POST', '/api/run/finish', {}),
  markHint: (id: HintId) =>
    request<{ status: 'ok' }>('POST', '/api/hints', { id }),
};
