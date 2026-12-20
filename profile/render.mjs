import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');

const FONT_REG_PATH = path.join(
  rootDir,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  rootDir,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-700-normal.woff2'
);

// Build lookup map of simple-icons by slug
const ICON_BY_SLUG = new Map();
for (const icon of Object.values(simpleIcons)) {
  if (icon && typeof icon === 'object' && icon.slug && icon.path) {
    ICON_BY_SLUG.set(icon.slug, icon);
  }
}

// Custom crisp line/solid SVG paths (24x24 viewBox) for icons not in simple-icons
const CUSTOM_ICONS = {
  linkedin:
    '<path d="M4.98 3.5A2.5 2.5 0 1 0 5 8.5a2.5 2.5 0 0 0-.02-5ZM3 9.75h4v11.25H3V9.75Zm6.75 0h3.83v1.54h.05c.53-1.01 1.84-2.08 3.79-2.08 4.05 0 4.8 2.67 4.8 6.14V21h-4v-5.02c0-1.2-.02-2.74-1.67-2.74-1.67 0-1.93 1.3-1.93 2.65V21h-4V9.75Z"/>',
  mail:
    '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11Zm0 .5 9 6 9-6"/>',
  repo:
    '<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 0 5 22V4.5Zm0 15A2.5 2.5 0 0 1 7.5 17H19"/>',
  pin:
    '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/>',
  fallback:
    '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M8 7 3 12l5 5m8-10 5 5-5 5M14 4l-4 16"/>',
};

// 5x7 Pixel Font for the Header Name
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const LANG_COLORS = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Swift: '#F05138',
  Python: '#3572A5',
  HTML: '#E34C26',
  CSS: '#563D7C',
  Other: '#8B949E',
};

function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function formatNumber(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function getIconSvg(slug, x, y, size, color) {
  const icon = ICON_BY_SLUG.get(slug);
  const scale = (size / 24).toFixed(4);
  if (icon) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})" fill="${color}"><path d="${icon.path}"/></g>`;
  }
  const custom = CUSTOM_ICONS[slug] || CUSTOM_ICONS.fallback;
  return `<g transform="translate(${x}, ${y}) scale(${scale})" fill="${color}" color="${color}">${custom}</g>`;
}

let fontRegBuf;
let fontBoldBuf;

async function buildFontCss(usedText) {
  if (!fontRegBuf) fontRegBuf = await fs.readFile(FONT_REG_PATH);
  if (!fontBoldBuf) fontBoldBuf = await fs.readFile(FONT_BOLD_PATH);
  const uniqueChars = [...new Set(usedText + ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-:/@')].join('');
  const [subReg, subBold] = await Promise.all([
    subsetFont(fontRegBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, uniqueChars, { targetFormat: 'woff2' }),
  ]);
  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url('data:font/woff2;base64,${subReg.toString('base64')}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url('data:font/woff2;base64,${subBold.toString('base64')}') format('woff2');
}`;
}

function wrapSvg({ width, height, title, theme, css, body, fontCss }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(title)}">
  <title>${escXml(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .card-bg { fill: ${theme.card}; stroke: ${theme.border}; stroke-width: 1.5; }
    .text-main { fill: ${theme.text}; }
    .text-sec { fill: ${theme.secondary}; }
    .text-acc { fill: ${theme.accent}; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18"/>
  ${body}
</svg>
`;
}

function sampleBadge(x, y, theme) {
  return `<g transform="translate(${x}, ${y})">
    <rect width="102" height="22" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
    <circle cx="12" cy="11" r="3" fill="${theme.accent}"/>
    <text x="21" y="15" font-size="10.5" font-weight="400" class="text-sec">Sample data</text>
  </g>`;
}

// Generate deterministic realistic sample data when GITHUB_TOKEN hasn't run yet
function buildSampleData(config) {
  const rand = seededRandom(20031220);
  const today = new Date();
  const weeks = [];
  const totalDays = 52 * 7;
  const start = new Date(today.getTime() - (totalDays - 1) * 86400000);

  // Create a nice 18-day longest streak around week 34 and a 6-day current streak
  const streakStartIdx = 34 * 7 + 1;
  const streakLen = 18;
  const currentLen = 6;

  let total = 0;
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const idx = w * 7 + d;
      const dt = new Date(start.getTime() + idx * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      let count = 0;
      if (idx >= streakStartIdx && idx < streakStartIdx + streakLen) {
        count = 3 + Math.floor(rand() * 7);
      } else if (idx >= totalDays - currentLen) {
        count = 2 + Math.floor(rand() * 5);
      } else if (idx === totalDays - currentLen - 1) {
        count = 0;
      } else {
        const r = rand();
        if (r > 0.58) count = 1 + Math.floor(rand() * 6);
        if (r > 0.88) count += 4;
      }
      total += count;
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
      days.push({ date: iso, count, level });
    }
    weeks.push(days);
  }

  const longestStart = weeks[34][1].date;
  const longestEnd = weeks[36][4].date;
  const currentStart = weeks[51][1].date;
  const currentEnd = weeks[51][6].date;

  return {
    isSample: true,
    username: config.username,
    stats: {
      commits: 184,
      prs: 14,
      issues: 9,
      stars: 12,
      repos: 15,
      followers: 8,
    },
    languages: [
      { name: 'TypeScript', color: '#3178C6', percent: 44.0 },
      { name: 'Swift', color: '#F05138', percent: 24.0 },
      { name: 'JavaScript', color: '#F1E05A', percent: 17.0 },
      { name: 'Python', color: '#3572A5', percent: 9.0 },
      { name: 'HTML/CSS', color: '#E34C26', percent: 6.0 },
    ],
    contributions: {
      total,
      weeks,
      streaks: {
        longest: { count: streakLen, start: longestStart, end: longestEnd },
        current: { count: currentLen, start: currentStart, end: currentEnd },
      },
    },
  };
}

async function loadGitHubData(config) {
  try {
    const raw = await fs.readFile(dataPath, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    return buildSampleData(config);
  }
}

// Optional photo-to-40x40 grid if profile/avatar.jpg exists; otherwise sleek geometric 16x16 GitHub-green emblem
async function buildAvatarGrid(config, theme, mode) {
  const avatarPath = path.join(rootDir, config.avatar?.path || 'profile/avatar.jpg');
  const boxX = 48;
  const boxY = 44;
  const boxSize = 332;

  try {
    await fs.access(avatarPath);
    const { data } = await sharp(avatarPath)
      .resize(40, 40, { fit: 'cover', position: 'attention' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // 7 shades derived from the theme's 5 square colors
    const shades =
      mode === 'dark'
        ? [theme.squares[0], '#0B2F1E', theme.squares[1], '#07582B', theme.squares[2], theme.squares[3], theme.squares[4]]
        : [theme.squares[0], '#C6F2CF', theme.squares[1], '#6FD685', theme.squares[2], theme.squares[3], theme.squares[4]];

    const cell = boxSize / 40;
    const gap = 1.4;
    const rectSize = (cell - gap).toFixed(2);
    const rects = [];

    for (let r = 0; r < 40; r++) {
      for (let c = 0; c < 40; c++) {
        const lum = data[r * 40 + c]; // 0..255
        // Bright background -> empty square
        let level;
        if (lum > 235) {
          level = 0;
        } else {
          const norm = 1 - lum / 235; // darker face detail = higher intensity
          level = Math.min(6, Math.max(1, Math.round(norm * 6)));
        }
        const x = (boxX + c * cell).toFixed(1);
        const y = (boxY + r * cell).toFixed(1);
        const delay = (((r + c) / 78) * 1.4).toFixed(2);
        rects.push(
          `<rect class="av-sq" x="${x}" y="${y}" width="${rectSize}" height="${rectSize}" rx="1.6" fill="${shades[level]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
    return rects.join('\n');
  } catch {
    // Sleek 16x16 pixel-art developer emblem inspired by QuangHuy's green GitHub identicon + terminal vibe
    const pattern = [
      '0000111111110000',
      '0011222222221100',
      '0122334444332210',
      '0123444334443210',
      '1234432222344321',
      '1234321111234321',
      '1243214444123421',
      '1243214004123421',
      '1243214004123421',
      '1243214444123421',
      '1234321111234321',
      '1234432222344321',
      '0123444334443210',
      '0122334004332210',
      '0011222222221100',
      '0000111111110000',
    ];
    // Overlay a crisp pixel "< >" & inner core motif
    const customArt = [
      '0001111111111000',
      '0012222222222100',
      '0122111111112210',
      '1221000000001221',
      '1210044004400121',
      '1210440000440121',
      '1214400330044121',
      '1214003443004121',
      '1214003443004121',
      '1214400330044121',
      '1210440000440121',
      '1210044004400121',
      '1221000000001221',
      '0122111221112210',
      '0012222332222100',
      '0001111111111000',
    ];
    void pattern;
    const gridN = 16;
    const cell = boxSize / gridN;
    const gap = 3.5;
    const rectSize = (cell - gap).toFixed(1);
    const rects = [];
    for (let r = 0; r < gridN; r++) {
      for (let c = 0; c < gridN; c++) {
        const lvl = Number(customArt[r][c]);
        const x = (boxX + c * cell).toFixed(1);
        const y = (boxY + r * cell).toFixed(1);
        const dist = Math.hypot(r - 7.5, c - 7.5);
        const delay = (dist * 0.11).toFixed(2);
        const cls = lvl >= 4 ? 'av-sq av-glow' : 'av-sq';
        rects.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${rectSize}" height="${rectSize}" rx="4" fill="${theme.squares[lvl]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
    return `
      <rect x="${boxX - 10}" y="${boxY - 10}" width="${boxSize + 20}" height="${boxSize + 20}" rx="16" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      ${rects.join('\n')}
    `;
  }
}

// 1. HEADER CARD (1280 x 420)
async function renderHeader(config, theme, mode) {
  const width = 1280;
  const height = 420;
  const name = (config.headerName || 'QUANGHUY').toUpperCase().slice(0, 8);
  const avatarSvg = await buildAvatarGrid(config, theme, mode);

  // Build pixel name matrix (cols = name.length * 6 - 1 + padding)
  const nameCols = name.length * 6 - 1;
  const padX = 2;
  const padY = 2;
  const totalCols = nameCols + padX * 2; // 47 + 4 = 51 for 8 chars
  const totalRows = 7 + padY * 2; // 11

  const nameMask = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));
  for (let i = 0; i < name.length; i++) {
    const glyph = PIXEL_FONT_5X7[name[i]] || PIXEL_FONT_5X7[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          nameMask[r + padY][padX + i * 6 + c] = true;
        }
      }
    }
  }

  const gridX = 430;
  const gridY = 66;
  const availW = 804;
  const cell = Math.floor(availW / totalCols); // ~15px
  const gap = 3;
  const sq = cell - gap;
  const rand = seededRandom(777);

  const gridRects = [];
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const x = gridX + c * cell;
      const y = gridY + r * cell;
      const isLetter = nameMask[r][c];
      const bgLevel = rand() > 0.72 ? (rand() > 0.65 ? 2 : 1) : 0;
      const delay = ((c / totalCols) * 1.45 + r * 0.03).toFixed(2);
      if (isLetter) {
        gridRects.push(
          `<rect class="nm-lit" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[4]}" style="--start-fill:${theme.squares[bgLevel]};animation-delay:${delay}s"/>`
        );
      } else {
        gridRects.push(
          `<rect class="nm-bg" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[bgLevel]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  const roleY = 286;
  const locY = 336;
  const usedText = `${config.username} ${config.role} ${config.location} ONLINE · READY TO BUILD`;
  const fontCss = await buildFontCss(usedText);

  const css = `
    .av-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqCycle 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .nm-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLit 12s ease-in-out infinite;
    }
    .nm-bg {
      animation: nameBg 12s ease-in-out infinite;
    }
    .hdr-meta {
      animation: fadeHold 12s ease-in-out infinite;
    }
    .pulse-dot {
      animation: pulse 2.4s ease-in-out infinite;
    }
    @keyframes sqCycle {
      0%, 4% { opacity: 0.15; transform: scale(0.45); }
      14%, 84% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0.15; transform: scale(0.45); }
    }
    @keyframes nameLit {
      0%, 6% { fill: var(--start-fill); opacity: 0.5; transform: scale(0.82); }
      18% { fill: ${theme.squares[4]}; opacity: 1; transform: scale(1.06); }
      24%, 82% { fill: ${theme.squares[4]}; opacity: 1; transform: scale(1); }
      92%, 100% { fill: var(--start-fill); opacity: 0.5; transform: scale(0.82); }
    }
    @keyframes nameBg {
      0%, 6% { opacity: 0.85; }
      18%, 82% { opacity: 0.32; }
      92%, 100% { opacity: 0.85; }
    }
    @keyframes fadeHold {
      0%, 8% { opacity: 0; transform: translateY(6px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(6px); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
  `;

  const body = `
    ${avatarSvg}
    <g>
      ${gridRects.join('\n')}
    </g>
    <g class="hdr-meta">
      <text x="${gridX}" y="${roleY}" font-size="23" font-weight="700" class="text-main">${escXml(config.role)}</text>
      ${getIconSvg('pin', gridX, locY - 17, 19, theme.accent)}
      <text x="${gridX + 28}" y="${locY}" font-size="16" font-weight="400" class="text-sec">${escXml(config.location)}</text>
      <text x="${gridX + 225}" y="${locY}" font-size="16" font-weight="400" class="text-sec">·</text>
      <text x="${gridX + 245}" y="${locY}" font-size="16" font-weight="400" class="text-acc">@${escXml(config.username)}</text>

      <rect x="${gridX}" y="358" width="214" height="28" rx="8" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <circle class="pulse-dot" cx="${gridX + 16}" cy="372" r="4.5" fill="${theme.accent}"/>
      <text x="${gridX + 30}" y="376.5" font-size="12" font-weight="700" class="text-sec">ONLINE · READY TO BUILD</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${config.username} — ${config.role}`,
    theme,
    css,
    body,
    fontCss,
  });
}

// 2. ABOUT CARD — git log --graph (1280 x 285)
async function renderAbout(config, theme) {
  const width = 1280;
  const height = 285;
  const commits = config.about || [];
  const startY = 92;
  const rowGap = 48;
  const lineX = 56;
  const lineLen = Math.max(0, (commits.length - 1) * rowGap);

  const usedText =
    'ABOUT // GIT LOG $ git log --graph --oneline -n 4 (HEAD -> main) ' +
    commits.map((c) => `${shortHash(c.message)} ${c.message} ${c.date}`).join(' ');
  const fontCss = await buildFontCss(usedText);

  const rows = commits
    .map((c, i) => {
      const y = startY + i * rowGap;
      const hash = shortHash(c.message + i);
      const delay = (0.3 + i * 0.35).toFixed(2);
      const isHead = i === 0;
      const headBadge = isHead
        ? `<rect x="160" y="${y - 16}" width="118" height="22" rx="6" fill="${theme.squares[1]}" opacity="0.9"/>
           <text x="170" y="${y - 1}" font-size="11.5" font-weight="700" fill="${theme.card === '#0D1117' ? '#39D353' : '#1F2328'}">HEAD -&gt; main</text>`
        : '';
      const msgX = isHead ? 294 : 162;

      return `<g class="commit-row" style="animation-delay:${delay}s">
        <circle cx="${lineX}" cy="${y - 5}" r="7" fill="${isHead ? theme.squares[4] : theme.squares[2]}" stroke="${theme.card}" stroke-width="3"/>
        <text x="80" y="${y}" font-size="14.5" font-weight="700" class="text-acc">${hash}</text>
        ${headBadge}
        <text x="${msgX}" y="${y}" font-size="15.5" font-weight="400" class="text-main">${escXml(c.message)}</text>
        <rect x="1116" y="${y - 17}" width="116" height="24" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <text x="1174" y="${y - 1}" text-anchor="middle" font-size="12" font-weight="400" class="text-sec">${escXml(c.date)}</text>
      </g>`;
    })
    .join('\n');

  const css = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-in-out infinite;
    }
    .commit-row {
      animation: rowIn 12s ease-out infinite;
    }
    @keyframes drawBranch {
      0%, 4% { stroke-dashoffset: ${lineLen}; }
      22%, 85% { stroke-dashoffset: 0; }
      94%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    @keyframes rowIn {
      0%, 4% { opacity: 0; transform: translateX(-10px); }
      14%, 85% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; transform: translateX(-10px); }
    }
  `;

  const body = `
    <text x="44" y="42" font-size="13" font-weight="700" letter-spacing="1.5" class="text-acc">ABOUT // GIT LOG</text>
    <text x="1232" y="42" text-anchor="end" font-size="12.5" font-weight="400" class="text-sec">$ git log --graph --oneline -n ${commits.length}</text>
    <line x1="44" y1="56" x2="1236" y2="56" stroke="${theme.border}" stroke-width="1"/>
    <line class="branch-line" x1="${lineX}" y1="${startY - 5}" x2="${lineX}" y2="${startY - 5 + lineLen}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rows}
  `;

  return wrapSvg({ width, height, title: 'About — Git Log', theme, css, body, fontCss });
}

// 3. STACK CARD — 8 tiles per row (1280 x 320)
async function renderStack(config, theme) {
  const width = 1280;
  const height = 320;
  const stack = (config.stack || []).slice(0, 16);
  const cols = 8;
  const padX = 44;
  const startY = 78;
  const gapX = 16;
  const gapY = 16;
  const tileW = Math.floor((width - padX * 2 - gapX * (cols - 1)) / cols); // 135
  const tileH = 102;

  const usedText = 'STACK // TOOLS & TECHNOLOGIES ' + stack.map((s) => s.name).join(' ');
  const fontCss = await buildFontCss(usedText);

  const tiles = stack
    .map((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = padX + c * (tileW + gapX);
      const y = startY + r * (tileH + gapY);
      const delay = (0.15 + idx * 0.08).toFixed(2);
      const iconColor = theme.accent;

      return `<g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${x + tileW - 16}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${theme.squares[(idx % 3) + 2]}"/>
        ${getIconSvg(item.slug, x + Math.round((tileW - 34) / 2), y + 20, 34, iconColor)}
        <text x="${x + tileW / 2}" y="${y + 82}" text-anchor="middle" font-size="13" font-weight="700" class="text-main">${escXml(item.name)}</text>
      </g>`;
    })
    .join('\n');

  const css = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes tileFlip {
      0%, 4% { opacity: 0; transform: scale(0.75) translateY(8px); }
      14%, 85% { opacity: 1; transform: scale(1) translateY(0); }
      94%, 100% { opacity: 0; transform: scale(0.75) translateY(8px); }
    }
  `;

  const body = `
    <text x="44" y="42" font-size="13" font-weight="700" letter-spacing="1.5" class="text-acc">STACK // TOOLS &amp; TECHNOLOGIES</text>
    <text x="1232" y="42" text-anchor="end" font-size="12.5" font-weight="400" class="text-sec">${stack.length} tools</text>
    <line x1="44" y1="56" x2="1236" y2="56" stroke="${theme.border}" stroke-width="1"/>
    ${tiles}
  `;

  return wrapSvg({ width, height, title: 'Tech Stack', theme, css, body, fontCss });
}

// 4. STATS CARD — half width (630 x 340)
async function renderStats(data, theme) {
  const width = 630;
  const height = 340;
  const items = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const usedText =
    'STATS // GITHUB ACTIVITY Sample data ' +
    items.map((i) => `${i.label} ${formatNumber(i.value)}`).join(' ');
  const fontCss = await buildFontCss(usedText);

  const maxLog = Math.max(...items.map((i) => Math.log10(i.value + 1)), 1);
  const maxBlocks = 9;
  const colW = 104;
  const startX = 56;
  const baseY = 276;
  const blockW = 54;
  const blockH = 16;
  const blockGap = 4;

  const towers = items
    .map((item, idx) => {
      const cx = startX + idx * colW + blockW / 2;
      const x = startX + idx * colW;
      const count = item.value === 0 ? 1 : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(item.value + 1) / maxLog) * maxBlocks)));
      const blocks = [];
      for (let b = 0; b < count; b++) {
        const y = baseY - (b + 1) * (blockH + blockGap);
        const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(count - 1, 1)) * 3));
        const delay = (0.15 + idx * 0.14 + b * 0.08).toFixed(2);
        blocks.push(
          `<rect class="st-blk" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
        );
      }
      const numY = baseY - count * (blockH + blockGap) - 10;
      const numDelay = (0.25 + idx * 0.14 + count * 0.08).toFixed(2);
      return `
        ${blocks.join('\n')}
        <text class="st-num text-main" x="${cx}" y="${numY}" text-anchor="middle" font-size="17" font-weight="700" style="animation-delay:${numDelay}s">${formatNumber(item.value)}</text>
        <text x="${cx}" y="302" text-anchor="middle" font-size="13" font-weight="400" class="text-sec">${item.label}</text>
      `;
    })
    .join('\n');

  const css = `
    .st-blk {
      animation: dropBlock 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .st-num {
      fill: ${theme.text};
      animation: numFade 12s ease-out infinite;
    }
    @keyframes dropBlock {
      0%, 4% { opacity: 0; transform: translateY(-28px); }
      14%, 85% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-28px); }
    }
    @keyframes numFade {
      0%, 8% { opacity: 0; }
      18%, 85% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <text x="34" y="40" font-size="13" font-weight="700" letter-spacing="1.5" class="text-acc">STATS // ACTIVITY</text>
    ${data.isSample ? sampleBadge(width - 134, 22, theme) : ''}
    <line x1="34" y1="56" x2="${width - 34}" y2="56" stroke="${theme.border}" stroke-width="1"/>
    <line x1="34" y1="${baseY + 2}" x2="${width - 34}" y2="${baseY + 2}" stroke="${theme.border}" stroke-width="1.2"/>
    ${towers}
  `;

  return wrapSvg({ width, height, title: 'GitHub Stats', theme, css, body, fontCss });
}

// 5. LANGUAGES CARD — 10x10 square grid, half width (630 x 340)
async function renderLanguages(data, theme) {
  const width = 630;
  const height = 340;
  const rawLangs = (data.languages || []).slice(0, 5);
  const sumTop = rawLangs.reduce((s, l) => s + l.percent, 0) || 100;

  // Allocate exactly 100 squares
  let allocated = 0;
  const langs = rawLangs.map((l, i) => {
    const share = i === rawLangs.length - 1 ? Math.max(0, 100 - allocated) : Math.round((l.percent / sumTop) * 100);
    allocated += share;
    const shade = theme.squares[Math.max(1, 4 - i)] || theme.squares[1];
    return {
      name: l.name,
      percent: l.percent,
      squares: share,
      fill: shade,
      dot: l.color || LANG_COLORS[l.name] || theme.accent,
    };
  });

  const cellFills = [];
  for (const l of langs) {
    for (let k = 0; k < l.squares; k++) cellFills.push(l.fill);
  }
  while (cellFills.length < 100) cellFills.push(theme.squares[0]);

  const gridX = 38;
  const gridY = 82;
  const cell = 22;
  const sq = 18;
  const cellsSvg = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * cell;
    const y = gridY + r * cell;
    const delay = (0.1 + i * 0.018).toFixed(2);
    cellsSvg.push(
      `<rect class="lg-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${cellFills[i]}" style="animation-delay:${delay}s"/>`
    );
  }

  const legendX = 292;
  const legendY = 98;
  const legendSvg = langs
    .map((l, idx) => {
      const y = legendY + idx * 42;
      const delay = (0.25 + idx * 0.14).toFixed(2);
      return `<g class="lg-row" style="animation-delay:${delay}s">
        <rect x="${legendX}" y="${y - 14}" width="16" height="16" rx="4" fill="${l.fill}"/>
        <text x="${legendX + 28}" y="${y - 1}" font-size="14.5" font-weight="700" class="text-main">${escXml(l.name)}</text>
        <text x="${width - 36}" y="${y - 1}" text-anchor="end" font-size="14" font-weight="400" class="text-sec">${l.percent.toFixed(1)}%</text>
        <line x1="${legendX}" y1="${y + 12}" x2="${width - 36}" y2="${y + 12}" stroke="${theme.border}" stroke-width="1" opacity="0.6"/>
      </g>`;
    })
    .join('\n');

  const usedText =
    'LANGUAGES // 100 SQUARES = 100% Sample data ' +
    langs.map((l) => `${l.name} ${l.percent.toFixed(1)}%`).join(' ');
  const fontCss = await buildFontCss(usedText);

  const css = `
    .lg-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: popSq 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .lg-row {
      animation: lgFade 12s ease-out infinite;
    }
    @keyframes popSq {
      0%, 4% { opacity: 0.12; transform: scale(0.4); }
      14%, 85% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.12; transform: scale(0.4); }
    }
    @keyframes lgFade {
      0%, 5% { opacity: 0; transform: translateX(8px); }
      16%, 85% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const body = `
    <text x="34" y="40" font-size="13" font-weight="700" letter-spacing="1.5" class="text-acc">LANGUAGES // 1% PER SQUARE</text>
    ${data.isSample ? sampleBadge(width - 134, 22, theme) : ''}
    <line x1="34" y1="56" x2="${width - 34}" y2="56" stroke="${theme.border}" stroke-width="1"/>
    ${cellsSvg.join('\n')}
    ${legendSvg}
  `;

  return wrapSvg({ width, height, title: 'Top Languages', theme, css, body, fontCss });
}

// 6. STREAK CARD — full year graph + longest streak spotlight (1280 x 290)
async function renderStreak(data, theme) {
  const width = 1280;
  const height = 290;
  const contrib = data.contributions;
  const weeks = contrib.weeks.slice(-52);
  const longest = contrib.streaks.longest;
  const current = contrib.streaks.current;

  const gridX = 44;
  const gridY = 82;
  const cell = 17;
  const sq = 13;

  let streakIdx = 0;
  const cells = [];
  for (let w = 0; w < weeks.length; w++) {
    for (let d = 0; d < weeks[w].length; d++) {
      const day = weeks[w][d];
      const x = gridX + w * cell;
      const y = gridY + d * cell;
      const inLongest =
        longest.start && longest.end && day.date >= longest.start && day.date <= longest.end && day.count > 0;

      if (inLongest) {
        const delay = (1.1 + streakIdx * 0.08).toFixed(2);
        streakIdx += 1;
        cells.push(
          `<rect class="str-hi" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[4]}" style="animation-delay:${delay}s"/>`
        );
      } else {
        const delay = ((w / 52) * 0.9).toFixed(2);
        cells.push(
          `<rect class="str-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[day.level]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  const statX = 954;
  const totalStr = formatNumber(contrib.total);
  const curRange = current.count > 0 ? `${formatDateShort(current.start)} – ${formatDateShort(current.end)}` : 'Rest day';
  const longRange = longest.count > 0 ? `${formatDateShort(longest.start)} – ${formatDateShort(longest.end)}` : '—';

  const usedText = `STREAK // 52-WEEK CONTRIBUTION GRAPH Sample data Total Contributions ${totalStr} Current Streak ${current.count}d ${curRange} Longest Streak ${longest.count}d ${longRange} Less More`;
  const fontCss = await buildFontCss(usedText);

  const css = `
    .str-sq {
      animation: strBase 12s ease-out infinite;
    }
    .str-hi {
      transform-box: fill-box;
      transform-origin: center;
      animation: strGlow 12s ease-out infinite;
    }
    @keyframes strBase {
      0%, 4% { opacity: 0.15; }
      14%, 85% { opacity: 1; }
      94%, 100% { opacity: 0.15; }
    }
    @keyframes strGlow {
      0%, 10% { fill: ${theme.squares[1]}; transform: scale(0.85); }
      20% { fill: ${theme.squares[4]}; transform: scale(1.22); }
      26%, 84% { fill: ${theme.squares[4]}; transform: scale(1); }
      94%, 100% { fill: ${theme.squares[1]}; transform: scale(0.85); }
    }
  `;

  const legendSquares = theme.squares
    .map((c, i) => `<rect x="${gridX + 46 + i * 16}" y="220" width="12" height="12" rx="3" fill="${c}"/>`)
    .join('');

  const body = `
    <text x="44" y="40" font-size="13" font-weight="700" letter-spacing="1.5" class="text-acc">STREAK // 52-WEEK CONTRIBUTION GRAPH</text>
    ${data.isSample ? sampleBadge(width - 146, 22, theme) : ''}
    <line x1="44" y1="56" x2="1236" y2="56" stroke="${theme.border}" stroke-width="1"/>
    ${cells.join('\n')}
    <text x="${gridX}" y="230" font-size="11.5" class="text-sec">Less</text>
    ${legendSquares}
    <text x="${gridX + 132}" y="230" font-size="11.5" class="text-sec">More</text>

    <line x1="932" y1="76" x2="932" y2="252" stroke="${theme.border}" stroke-width="1"/>

    <text x="${statX}" y="98" font-size="12" font-weight="400" class="text-sec">TOTAL CONTRIBUTIONS</text>
    <text x="${statX}" y="128" font-size="26" font-weight="700" class="text-main">${totalStr}</text>

    <text x="${statX}" y="164" font-size="12" font-weight="400" class="text-sec">CURRENT STREAK</text>
    <text x="${statX}" y="190" font-size="22" font-weight="700" class="text-acc">${current.count}d</text>
    <text x="${statX + 66}" y="188" font-size="12" font-weight="400" class="text-sec">${escXml(curRange)}</text>

    <text x="${statX}" y="226" font-size="12" font-weight="400" class="text-sec">LONGEST STREAK</text>
    <text x="${statX}" y="252" font-size="22" font-weight="700" class="text-main">${longest.count}d</text>
    <text x="${statX + 66}" y="250" font-size="12" font-weight="400" class="text-sec">${escXml(longRange)}</text>
  `;

  return wrapSvg({ width, height, title: 'Contribution Streak', theme, css, body, fontCss });
}

// 7A. PROJECTS HEADING CARD (1280 x 72)
async function renderProjectsHeader(config, theme) {
  const width = 1280;
  const height = 72;
  const usedText = `PROJECTS // FEATURED REPOSITORIES ${config.projects.length} pinned`;
  const fontCss = await buildFontCss(usedText);
  const body = `
    <rect x="44" y="29" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <rect x="60" y="29" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
    <rect x="76" y="29" width="12" height="12" rx="3" fill="${theme.squares[2]}"/>
    <text x="104" y="40" font-size="14" font-weight="700" letter-spacing="1.5" class="text-acc">PROJECTS // FEATURED REPOSITORIES</text>
    <text x="1236" y="40" text-anchor="end" font-size="12.5" class="text-sec">${config.projects.length} pinned · click any card to open</text>
  `;
  return wrapSvg({ width, height, title: 'Featured Projects', theme, css: '', body, fontCss });
}

// 7B. INDIVIDUAL PROJECT CARD — half width (630 x 198)
async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 198;
  const langColor = LANG_COLORS[project.language] || theme.accent;
  const tags = (project.tags || []).slice(0, 3);

  // Corner pixel accent (3x3 mini contribution squares)
  const cornerSq = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const lvl = ((r + c + index) % 4) + 1;
      const delay = ((r + c) * 0.12).toFixed(2);
      cornerSq.push(
        `<rect class="pj-sq" x="${width - 74 + c * 15}" y="${26 + r * 15}" width="11" height="11" rx="2.5" fill="${theme.squares[lvl]}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  let tagX = 166;
  const tagsSvg = tags
    .map((t) => {
      const w = Math.max(54, t.length * 8.2 + 20);
      const out = `<g>
        <rect x="${tagX}" y="138" width="${w.toFixed(0)}" height="26" rx="7" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${(tagX + w / 2).toFixed(1)}" y="155" text-anchor="middle" font-size="11.5" font-weight="400" class="text-sec">${escXml(t)}</text>
      </g>`;
      tagX += w + 8;
      return out;
    })
    .join('\n');

  const usedText = `${project.name} ${project.description} ${project.language} ${tags.join(' ')} ->`;
  const fontCss = await buildFontCss(usedText);

  const css = `
    .pj-sq {
      animation: pjPulse 12s ease-in-out infinite;
    }
    @keyframes pjPulse {
      0%, 5% { opacity: 0.2; }
      18%, 85% { opacity: 1; }
      94%, 100% { opacity: 0.2; }
    }
  `;

  const body = `
    ${getIconSvg('repo', 32, 30, 22, theme.accent)}
    <text x="64" y="48" font-size="20" font-weight="700" class="text-main">${escXml(project.name)}</text>
    ${cornerSq.join('\n')}
    <text x="34" y="92" font-size="14" font-weight="400" class="text-sec">${escXml(project.description)}</text>
    <line x1="34" y1="120" x2="${width - 34}" y2="120" stroke="${theme.border}" stroke-width="1"/>
    <circle cx="42" cy="151" r="6" fill="${langColor}"/>
    <text x="56" y="156" font-size="13.5" font-weight="700" class="text-main">${escXml(project.language)}</text>
    ${tagsSvg}
  `;

  return wrapSvg({ width, height, title: `Project: ${project.name}`, theme, css, body, fontCss });
}

// 8. LINK BUTTON CARD — quarter width (304 x 88)
async function renderLinkCard(link, index, theme) {
  const width = 304;
  const height = 88;
  const usedText = `${link.name} ${link.handle || ''}`;
  const fontCss = await buildFontCss(usedText);
  const delay = (index * 0.15).toFixed(2);

  const css = `
    .lk-sq {
      animation: lkBlink 12s ease-in-out infinite;
    }
    @keyframes lkBlink {
      0%, 5% { opacity: 0.25; }
      16%, 85% { opacity: 1; }
      94%, 100% { opacity: 0.25; }
    }
  `;

  const body = `
    <rect x="18" y="18" width="52" height="52" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
    ${getIconSvg(link.slug, 31, 31, 26, theme.accent)}
    <text x="86" y="42" font-size="16" font-weight="700" class="text-main">${escXml(link.name)}</text>
    <text x="86" y="62" font-size="12.5" font-weight="400" class="text-sec">${escXml(link.handle || '')}</text>
    <rect class="lk-sq" x="${width - 28}" y="22" width="10" height="10" rx="2.5" fill="${theme.squares[4]}" style="animation-delay:${delay}s"/>
  `;

  return wrapSvg({ width, height, title: link.name, theme, css, body, fontCss });
}

// 9. FOOTER CARD — git push origin main + square progress bar (1280 x 116)
async function renderFooter(theme) {
  const width = 1280;
  const height = 116;
  const barCount = 32;
  const barStartX = 336;
  const barY = 48;
  const barSq = 15;
  const barGap = 5;

  const bars = [];
  for (let i = 0; i < barCount; i++) {
    const x = barStartX + i * (barSq + barGap);
    const shade = theme.squares[Math.min(4, 1 + Math.floor((i / barCount) * 4))];
    const delay = (0.2 + i * 0.055).toFixed(2);
    bars.push(
      `<rect x="${x}" y="${barY}" width="${barSq}" height="${barSq}" rx="3.5" fill="${theme.squares[0]}"/>
       <rect class="ft-sq" x="${x}" y="${barY}" width="${barSq}" height="${barSq}" rx="3.5" fill="${shade}" style="animation-delay:${delay}s"/>`
    );
  }

  const usedText = '$ git push origin main Everything up-to-date';
  const fontCss = await buildFontCss(usedText);

  const css = `
    .ft-sq {
      animation: barFill 12s ease-out infinite;
    }
    .ft-done {
      animation: doneReveal 12s ease-out infinite;
    }
    @keyframes barFill {
      0%, 4% { opacity: 0; }
      14%, 86% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    @keyframes doneReveal {
      0%, 22% { opacity: 0; }
      30%, 86% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <text x="44" y="61" font-size="16" font-weight="700" class="text-acc">$</text>
    <text x="64" y="61" font-size="16" font-weight="700" class="text-main">git push origin main</text>
    ${bars.join('\n')}
    <text class="ft-done" x="1236" y="61" text-anchor="end" font-size="15.5" font-weight="700" fill="${theme.accent}">Everything up-to-date</text>
  `;

  return wrapSvg({ width, height, title: 'git push origin main — Everything up-to-date', theme, css, body, fontCss });
}

function pictureTag(name, alt, widthAttr) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg"><img alt="${escXml(alt)}" src="./profile/cards/${name}-dark.svg" width="${widthAttr}"></picture>`;
}

function buildReadme(config) {
  const projects = config.projects || [];
  const links = config.links || [];

  const projectPair1 = projects
    .slice(0, 2)
    .map((p, i) => `<a href="${p.url}">${pictureTag(`project-${i + 1}`, `Project: ${p.name}`, '49%')}</a>`)
    .join(' ');
  const projectPair2 = projects
    .slice(2, 4)
    .map((p, i) => `<a href="${p.url}">${pictureTag(`project-${i + 3}`, `Project: ${p.name}`, '49%')}</a>`)
    .join(' ');
  const linksRow = links
    .slice(0, 4)
    .map((l, i) => `<a href="${l.url}">${pictureTag(`link-${i + 1}`, `${l.name} — ${l.handle || ''}`, '23%')}</a>`)
    .join(' ');

  return `<div align="center">

${pictureTag('header', `${config.username} — ${config.role}`, '100%')}

${pictureTag('about', 'About — Git Log', '100%')}

${pictureTag('stack', 'Tech Stack', '100%')}

${pictureTag('stats', 'GitHub Stats', '49%')} ${pictureTag('languages', 'Top Languages', '49%')}

${pictureTag('streak', 'Contribution Streak', '100%')}

${pictureTag('projects-header', 'Featured Projects', '100%')}

${projectPair1}

${projectPair2}

${linksRow}

${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const data = await loadGitHubData(config);
  await fs.mkdir(cardsDir, { recursive: true });

  const outputs = [];
  for (const mode of ['light', 'dark']) {
    const theme = config.themes[mode];
    const tasks = [
      ['header', renderHeader(config, theme, mode)],
      ['about', renderAbout(config, theme)],
      ['stack', renderStack(config, theme)],
      ['stats', renderStats(data, theme)],
      ['languages', renderLanguages(data, theme)],
      ['streak', renderStreak(data, theme)],
      ['projects-header', renderProjectsHeader(config, theme)],
      ...config.projects.slice(0, 4).map((p, i) => [`project-${i + 1}`, renderProjectCard(p, i, theme)]),
      ...config.links.slice(0, 4).map((l, i) => [`link-${i + 1}`, renderLinkCard(l, i, theme)]),
      ['footer', renderFooter(theme)],
    ];

    for (const [name, promise] of tasks) {
      const svg = await promise;
      const file = path.join(cardsDir, `${name}-${mode}.svg`);
      await fs.writeFile(file, svg, 'utf8');
      outputs.push(`${name}-${mode}.svg`);
    }
  }

  const readme = buildReadme(config);
  await fs.writeFile(path.join(rootDir, 'README.md'), readme, 'utf8');

  console.log(`Rendered ${outputs.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
