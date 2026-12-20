import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));

function buildPreviewHtml() {
  const card = (name, width, href) => {
    const img = `<img data-card="${name}" src="/profile/cards/${name}-dark.svg" style="width:${width};height:auto;display:inline-block;vertical-align:top;">`;
    return href ? `<a href="${href}" target="_blank" rel="noreferrer">${img}</a>` : img;
  };

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — GitHub Profile Preview</title>
  <style>
    :root { --bg: #0d1117; --panel: #161b22; --border: #30363d; --text: #e6edf3; --muted: #8b949e; }
    [data-theme="light"] { --bg: #ffffff; --panel: #f6f8fa; --border: #d0d7de; --text: #1f2328; --muted: #59636e; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; transition: background 0.2s, color 0.2s; }
    .topbar { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; background: var(--panel); border-bottom: 1px solid var(--border); }
    .topbar strong { font-size: 14px; }
    .topbar span { font-size: 12px; color: var(--muted); margin-left: 8px; }
    .controls { display: flex; gap: 8px; }
    button { cursor: pointer; border: 1px solid var(--border); background: var(--bg); color: var(--text); padding: 6px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; }
    button.active { border-color: #2da44e; background: #2da44e; color: #fff; }
    .readme { max-width: 896px; margin: 28px auto 64px; padding: 24px; border: 1px solid var(--border); border-radius: 12px; display: flex; flex-direction: column; gap: 10px; }
    .row { display: flex; justify-content: space-between; gap: 10px; }
    .row a { display: contents; }
  </style>
</head>
<body>
  <div class="topbar">
    <div><strong>${config.username}/${config.username}</strong><span>README.md preview (896px GitHub width)</span></div>
    <div class="controls">
      <button id="btn-dark" class="active" onclick="setTheme('dark')">Dark mode</button>
      <button id="btn-light" onclick="setTheme('light')">Light mode</button>
    </div>
  </div>
  <main class="readme">
    ${card('header', '100%')}
    ${card('about', '100%')}
    ${card('stack', '100%')}
    <div class="row">
      ${card('stats', '49.2%')}
      ${card('languages', '49.2%')}
    </div>
    ${card('streak', '100%')}
    ${card('projects-header', '100%')}
    <div class="row">
      ${card('project-1', '49.2%', config.projects[0]?.url)}
      ${card('project-2', '49.2%', config.projects[1]?.url)}
    </div>
    <div class="row">
      ${card('project-3', '49.2%', config.projects[2]?.url)}
      ${card('project-4', '49.2%', config.projects[3]?.url)}
    </div>
    <div class="row">
      ${card('link-1', '24%', config.links[0]?.url)}
      ${card('link-2', '24%', config.links[1]?.url)}
      ${card('link-3', '24%', config.links[2]?.url)}
      ${card('link-4', '24%', config.links[3]?.url)}
    </div>
    ${card('footer', '100%')}
  </main>
  <script>
    function setTheme(mode) {
      document.documentElement.setAttribute('data-theme', mode);
      document.getElementById('btn-dark').classList.toggle('active', mode === 'dark');
      document.getElementById('btn-light').classList.toggle('active', mode === 'light');
      document.querySelectorAll('img[data-card]').forEach(img => {
        img.src = '/profile/cards/' + img.dataset.card + '-' + mode + '.svg';
      });
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buildPreviewHtml());
    return;
  }
  const safePath = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(rootDir, safePath);
  if (!fullPath.startsWith(rootDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  try {
    const content = await fs.readFile(fullPath);
    const ext = path.extname(fullPath);
    const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.html' ? 'text/html' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

const port = Number(process.env.PORT || 4173);
server.listen(port, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${port}`);
});
