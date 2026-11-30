/** Control page for the local preview: the feed card, the game, and buttons for what Reddit would do. */
export const shellHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Lanterna preview</title>
<style>
  :root { color-scheme: dark; font-family: system-ui, sans-serif; }
  body { margin: 0; background: #0b0d12; color: #d8d4c8; }
  header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 16px; border-bottom: 1px solid #222632; }
  header strong { margin-right: 8px; }
  button, input, select { font: inherit; font-size: 13px; background: #1a1e28; color: inherit; border: 1px solid #333949; border-radius: 6px; padding: 5px 10px; }
  button:hover { background: #252b39; cursor: pointer; }
  #status { font-size: 12px; color: #8d8a80; margin-left: auto; }
  main { display: flex; flex-wrap: wrap; gap: 24px; padding: 16px; align-items: flex-start; }
  section h2 { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #8d8a80; margin: 0 0 8px; }
  iframe { border: 1px solid #222632; border-radius: 12px; background: #000; display: block; }
  #feed { width: 552px; max-width: calc(100vw - 32px); height: 320px; }
  #game.phone { width: 390px; height: 760px; }
  #game.desktop { width: 1000px; height: 680px; }
  pre { font-size: 11px; white-space: pre-wrap; max-width: 552px; color: #8d8a80; }
</style>
</head>
<body>
<header>
  <strong>Lanterna preview</strong>
  <button data-action="advance">Advance night</button>
  <button data-action="seed-demo">Seed demo garden</button>
  <button data-action="new-season">New season</button>
  <button data-action="finale">Trigger finale</button>
  <button data-action="reset">Reset all</button>
  <label>User <input id="user" size="14" /></label>
  <button id="setUser">Switch</button>
  <select id="size"><option value="phone">Phone</option><option value="desktop">Desktop</option></select>
  <span id="status"></span>
</header>
<main>
  <section>
    <h2>Feed card (splash)</h2>
    <iframe id="feed" title="Feed card"></iframe>
    <h2 style="margin-top:16px">Posts and comments</h2>
    <pre id="log"></pre>
  </section>
  <section>
    <h2>Expanded view (game)</h2>
    <iframe id="game" class="phone" title="Game"></iframe>
  </section>
</main>
<script>
  const COOKIE = 'lanterna-preview-user';
  const feed = document.getElementById('feed');
  const game = document.getElementById('game');
  const status = document.getElementById('status');
  const userInput = document.getElementById('user');
  const readUser = () => {
    const m = document.cookie.match(new RegExp(COOKIE + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : 'preview_gardener';
  };
  const reload = () => {
    feed.src = '/splash.html?t=' + Date.now();
    game.src = '/game.html?t=' + Date.now();
    refreshState();
  };
  const refreshState = async () => {
    const s = await fetch('/__preview/state').then((r) => r.json());
    const season = s.season;
    status.textContent = season
      ? 'Season ' + season.id + ' · night ' + season.night + ' · ' + season.status + (season.heartLit ? ' · heart lit' : '') + ' · user ' + (s.user ? s.user.username : 'logged out')
      : 'No season';
    document.getElementById('log').textContent = s.posts
      .map((p) => p.id + '  ' + p.title + (p.comments.length ? '\\n' + p.comments.join('\\n---\\n') : ''))
      .join('\\n\\n') + (s.flairs.length ? '\\n\\nFlairs:\\n' + s.flairs.map((f) => f.username + ': ' + f.text).join('\\n') : '');
  };
  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      status.textContent = 'Working…';
      const res = await fetch('/__preview/' + btn.dataset.action, { method: 'POST' });
      if (!res.ok) status.textContent = 'Failed: ' + (await res.text());
      reload();
    });
  });
  document.getElementById('setUser').addEventListener('click', () => {
    document.cookie = COOKIE + '=' + encodeURIComponent(userInput.value.trim() || 'anon') + '; path=/; SameSite=Lax';
    reload();
  });
  document.getElementById('size').addEventListener('change', (e) => {
    game.className = e.target.value;
  });
  userInput.value = readUser();
  reload();
</script>
</body>
</html>`;
