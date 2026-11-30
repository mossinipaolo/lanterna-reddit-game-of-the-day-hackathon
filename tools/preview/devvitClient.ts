/**
 * Stand-in for `@devvit/web/client` in the local preview. Only the pieces the
 * game uses: context, toasts, zero-field forms, login prompt, navigation and
 * expanded mode. Reddit draws toasts and forms itself; here they are plain DOM.
 */

const USER_COOKIE = 'lanterna-preview-user';
const params = new URLSearchParams(window.location.search);

const userParam = params.get('user');
if (userParam !== null) {
  document.cookie = `${USER_COOKIE}=${encodeURIComponent(userParam)}; path=/; SameSite=Lax`;
}

const postNight = params.get('postNight');

export const context: {
  postId: string;
  subredditName: string;
  postData: { night: number } | undefined;
} = {
  postId: 't3_preview1',
  subredditName: params.get('sub') ?? 'lanterna_preview',
  postData: postNight ? { night: Number(postNight) } : undefined,
};

const overlayStyle =
  'position:fixed;z-index:99999;font:14px system-ui,sans-serif;color:#1a1a1b;';

export const showToast = (text: string | { text: string }) => {
  const message = typeof text === 'string' ? text : text.text;
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.textContent = message;
  el.style.cssText = `${overlayStyle}left:50%;bottom:24px;transform:translateX(-50%);background:#fff;padding:10px 16px;border-radius:999px;box-shadow:0 4px 16px rgba(0,0,0,.4);max-width:85vw;text-align:center;`;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 2600);
};

type FormSpec = {
  title?: string;
  description?: string;
  acceptLabel?: string;
  cancelLabel?: string;
};

export const showForm = (form: FormSpec): Promise<{ action: 'SUBMITTED' | 'CANCELED'; values: object }> =>
  new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.style.cssText = `${overlayStyle}inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;`;
    const card = document.createElement('div');
    card.setAttribute('role', 'dialog');
    card.style.cssText =
      'background:#fff;border-radius:16px;padding:20px;width:min(360px,85vw);box-shadow:0 8px 32px rgba(0,0,0,.5);';
    const title = document.createElement('h2');
    title.textContent = form.title ?? '';
    title.style.cssText = 'margin:0 0 8px;font-size:18px;';
    const desc = document.createElement('p');
    desc.textContent = form.description ?? '';
    desc.style.cssText = 'margin:0 0 16px;color:#576f76;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';
    const button = (label: string, primary: boolean, action: 'SUBMITTED' | 'CANCELED') => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `font:inherit;border:0;border-radius:999px;padding:8px 16px;cursor:pointer;${primary ? 'background:#0045ac;color:#fff;' : 'background:#e5ebee;color:#1a1a1b;'}`;
      b.addEventListener('click', () => {
        backdrop.remove();
        resolve({ action, values: {} });
      });
      return b;
    };
    row.append(button(form.cancelLabel ?? 'Cancel', false, 'CANCELED'), button(form.acceptLabel ?? 'OK', true, 'SUBMITTED'));
    card.append(title, desc, row);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  });

export const showLoginPrompt = () => showToast('[preview] Reddit would ask you to log in here');

export const navigateTo = (url: string) => showToast(`[preview] Would open ${url}`);

export const requestExpandedMode = (_event: Event, entry: string) => {
  const target = `/${entry}.html?t=${Date.now()}`;
  const frame = window.parent !== window ? window.parent.document.getElementById(entry) : null;
  if (frame instanceof HTMLIFrameElement) frame.src = target;
  else window.location.href = target;
};
