const express = require('express');
const { nanoid } = require('nanoid');
const hljs = require('highlight.js');
const { stmts } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Expire duration options (in seconds)
const EXPIRE_OPTIONS = {
  '10m':  10 * 60,
  '1h':   60 * 60,
  '1d':   24 * 60 * 60,
  '7d':   7 * 24 * 60 * 60,
  'never': null,
};

// Supported languages for dropdown
const LANGUAGES = [
  'plaintext', 'javascript', 'typescript', 'python', 'java', 'c', 'cpp',
  'csharp', 'go', 'rust', 'php', 'ruby', 'swift', 'kotlin', 'bash',
  'sql', 'html', 'css', 'json', 'yaml', 'markdown', 'xml', 'dockerfile',
];

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

// ── Helpers ──────────────────────────────────────────────────────────────────

function highlight(content, language) {
  try {
    if (language && language !== 'plaintext' && hljs.getLanguage(language)) {
      return hljs.highlight(content, { language }).value;
    }
    return hljs.highlightAuto(content).value;
  } catch {
    return escapeHtml(content);
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgo(unixTs) {
  const diff = Math.floor(Date.now() / 1000) - unixTs;
  if (diff < 60)      return `${diff}s ago`;
  if (diff < 3600)    return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400)   return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function layout(title, body) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — PasteBin</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css" id="hljs-theme">
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header>
    <a class="logo" href="/">📋 PasteBin</a>
    <nav>
      <a href="/">+ New Paste</a>
      <a href="/recent">Recent</a>
    </nav>
  </header>
  <main>${body}</main>
  <footer>Self-hosted PasteBin · <a href="https://github.com" target="_blank">GitHub</a></footer>
</body>
</html>`;
}

// ── Routes ────────────────────────────────────────────────────────────────────

// GET / — new paste form
app.get('/', (req, res) => {
  const langOptions = LANGUAGES.map(l =>
    `<option value="${l}">${l}</option>`
  ).join('\n');

  const expireOptions = Object.keys(EXPIRE_OPTIONS).map(k =>
    `<option value="${k}">${k === 'never' ? 'Never' : k}</option>`
  ).join('\n');

  res.send(layout('New Paste', `
    <form action="/paste" method="POST" class="paste-form">
      <div class="form-row">
        <input type="text" name="title" placeholder="Title (optional)" maxlength="120">
        <select name="language">${langOptions}</select>
        <select name="expires">
          <option value="never">Never expires</option>
          ${expireOptions}
        </select>
        <button type="submit">Save Paste</button>
      </div>
      <textarea name="content" placeholder="Paste your code or text here..." required autofocus spellcheck="false"></textarea>
    </form>
  `));
});

// POST /paste — create paste
app.post('/paste', (req, res) => {
  const { title, content, language, expires } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).send(layout('Error', '<p class="error">Content cannot be empty.</p>'));
  }

  const id = nanoid(8);
  const expireSecs = EXPIRE_OPTIONS[expires] ?? null;
  const expires_at = expireSecs ? Math.floor(Date.now() / 1000) + expireSecs : null;

  stmts.insert.run({
    id,
    title: (title || 'Untitled').trim().slice(0, 120),
    content: content.trim(),
    language: LANGUAGES.includes(language) ? language : 'plaintext',
    expires_at,
  });

  res.redirect(`/${id}`);
});

// GET /:id — view paste
app.get('/:id', (req, res) => {
  const paste = stmts.findById.get(req.params.id);
  if (!paste) {
    return res.status(404).send(layout('Not Found', '<p class="error">Paste not found or has expired.</p>'));
  }

  stmts.incrementViews.run(paste.id);

  const highlighted = highlight(paste.content, paste.language);
  const lineCount = paste.content.split('\n').length;
  const expireInfo = paste.expires_at
    ? `Expires in ${timeAgo(paste.expires_at).replace(' ago', '')}`
    : 'Never expires';

  res.send(layout(paste.title, `
    <div class="paste-header">
      <div>
        <h1>${escapeHtml(paste.title)}</h1>
        <div class="paste-meta">
          <span>${paste.language}</span>
          <span>${lineCount} lines</span>
          <span>${paste.views + 1} views</span>
          <span>Created ${timeAgo(paste.created_at)}</span>
          <span>${expireInfo}</span>
        </div>
      </div>
      <div class="paste-actions">
        <a href="/raw/${paste.id}" class="btn-secondary">Raw</a>
        <a href="/?clone=${paste.id}" class="btn-secondary">Clone</a>
        <button onclick="copyPaste()" class="btn-secondary">Copy</button>
      </div>
    </div>
    <div class="code-wrap">
      <pre><code id="paste-content" class="language-${paste.language}">${highlighted}</code></pre>
    </div>
    <script>
      function copyPaste() {
        navigator.clipboard.writeText(${JSON.stringify(paste.content)})
          .then(() => alert('Copied!'));
      }
    </script>
  `));
});

// GET /raw/:id — raw text
app.get('/raw/:id', (req, res) => {
  const paste = stmts.findById.get(req.params.id);
  if (!paste) return res.status(404).type('text').send('Not found');
  stmts.incrementViews.run(paste.id);
  res.type('text/plain').send(paste.content);
});

// GET /recent — list recent pastes
app.get('/recent', (req, res) => {
  const pastes = stmts.recent.all();
  const rows = pastes.map(p => `
    <tr>
      <td><a href="/${p.id}">${escapeHtml(p.title)}</a></td>
      <td><span class="badge">${p.language}</span></td>
      <td>${timeAgo(p.created_at)}</td>
      <td>${p.views}</td>
    </tr>
  `).join('');

  res.send(layout('Recent Pastes', `
    <h1>Recent Pastes</h1>
    <table class="recent-table">
      <thead><tr><th>Title</th><th>Language</th><th>Created</th><th>Views</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4" style="text-align:center;color:#888">No pastes yet.</td></tr>'}</tbody>
    </table>
  `));
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ PasteBin running at http://localhost:${PORT}`);
});
