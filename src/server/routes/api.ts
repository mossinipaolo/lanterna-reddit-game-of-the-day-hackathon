import { createDevvitDeps, currentUser } from '../core/devvitDeps.ts';
import { createApi } from './apiRoutes.ts';

export const api = createApi(createDevvitDeps, () => currentUser());
