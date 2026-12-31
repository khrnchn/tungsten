// node shots.cjs PANEL OUT: runs the panel on a fresh database and photographs it.
// PANEL must be built with answer.patch. OUT gets the pictures and logo.txt.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const [panel, out] = process.argv.slice(2).map(p => path.resolve(p));
const port = process.env.PORT || '18858';
const sentence = 'Active projects due before March';
const wait = ms => new Promise(done => setTimeout(done, ms));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const data = fs.mkdtempSync(path.join(out, 'data-'));
  let printed = '';
  const app = spawn(panel, [], { env: { ...process.env, FILAMENT_DATA: `${data}/panel.db`, FILAMENT_PORT: port, FILAMENT_AI_KEY: 'none', FILAMENT_AI_PROVIDER: 'openai', FILAMENT_AI_MODEL: 'none', FILAMENT_AI_URL: '' } });
  app.stdout.on('data', text => printed += text);
  app.stderr.on('data', text => printed += text);
  let browser;
  try {
    for (let i = 0; i < 40 && !printed.includes('/admin'); i++) await wait(250);
    await wait(300);
    browser = await chromium.launch({ channel: 'chrome' });
    const open = async (role, width, height, address) => {
      const context = await browser.newContext({ baseURL: `http://127.0.0.1:${port}`, viewport: { width, height }, deviceScaleFactor: 2, colorScheme: 'dark' });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      await page.goto('/login');
      await page.fill('[name=email]', `${role}@example.com`);
      await page.fill('[name=password]', printed.match(new RegExp(`${role}@example.com  (\\S+)`))[1]);
      await page.press('[name=password]', 'Enter');
      await page.waitForURL('**/admin');
      await page.goto(address);
      await wait(400);
      return page;
    };
    const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png`, caret: 'hide' });
    const box = async (page, name, selector) => {
      const b = await page.locator(selector).first().boundingBox();
      console.log(name, [b.x, b.y, b.width, b.height].map(n => n.toFixed(1)).join(' '));
    };

    const page = await open('administrator', 1360, 850, '/admin');
    await shot(page, 'dashboard');

    const list = '/admin/projects?configured=1&hide_tags=1&per_page=25';
    await page.goto(list);
    await shot(page, 'list');
    await box(page, 'tab', '.fi-tabs a:has-text("Active")');
    await box(page, 'group', 'select[name=group]');
    await box(page, 'content', 'main');
    await box(page, 'topbar', '.fi-topbar');
    await box(page, 'sentence', '#sentence');
    await box(page, 'set', 'button:has-text("Set filters")');
    await page.goto(`${list}&tab=active`);
    await shot(page, 'active');
    await page.setViewportSize({ width: 1360, height: 1700 });
    await page.goto(`${list}&group=client_id`);
    await shot(page, 'group');
    await page.setViewportSize({ width: 1360, height: 850 });

    await page.goto(list);
    await page.fill('#sentence', ' ');
    await shot(page, 'blank');
    await page.fill('#sentence', sentence);
    await shot(page, 'typed');
    console.log('letters', await page.evaluate(text => {
      const input = document.querySelector('#sentence');
      const style = getComputedStyle(input);
      const pen = document.createElement('canvas').getContext('2d');
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const left = input.getBoundingClientRect().x + parseFloat(style.paddingLeft);
      return [...text].map((_, i) => (left + pen.measureText(text.slice(0, i + 1)).width).toFixed(1)).join(', ');
    }, sentence));
    await page.press('#sentence', 'Enter');
    await page.waitForURL('**filter_status=Active**');
    await wait(300);
    console.log('answer', page.url());
    await shot(page, 'answer');

    const short = '/admin/projects?configured=1&hide_tags=1';
    const editor = await open('administrator', 700, 740, short);
    const viewer = await open('viewer', 700, 740, short);
    await shot(editor, 'editor-before');
    await shot(viewer, 'viewer-before');
    const row = 'tr:has-text("Expedition planner")';
    await box(editor, 'editor select', `${row} select`);
    await box(viewer, 'viewer row', row);
    await box(viewer, 'viewer tabs', '.fi-tabs');
    await editor.locator(`${row} select`).first().selectOption('Completed');
    await viewer.locator(row, { hasText: 'Completed' }).waitFor();
    await wait(400);
    await shot(editor, 'editor-after');
    await shot(viewer, 'viewer-after');

    const logo = await (await browser.newContext({ viewport: { width: 1320, height: 490 }, deviceScaleFactor: 2 })).newPage();
    await logo.setContent(`<style>body{margin:0}svg{display:block;width:1320px;height:490px}</style>${fs.readFileSync(path.join(__dirname, '../docs/logo.svg'), 'utf8')}`);
    await logo.screenshot({ path: `${out}/logo.png`, omitBackground: true });
    // One line for each closed outline: the part of the wire it is made from, then x and y of
    // its points. All in units of the logo's width.
    fs.writeFileSync(`${out}/logo.txt`, await logo.evaluate(() => {
      const outlines = [];
      for (const shape of [...document.querySelectorAll('svg path, svg rect')].slice(1)) {
        const matrix = shape.getScreenCTM();
        const at = name => shape.getAttribute(name) || 0;
        const drawn = shape.getAttribute('d') || `M${at('x')},${at('y')}h${at('width')}v${at('height')}h-${at('width')}Z`;
        for (const d of drawn.match(/M[^M]*/g)) {
          const outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          outline.setAttribute('d', d);
          const length = outline.getTotalLength();
          // An even count has a point at the far end of the wire.
          const count = Math.max(36, 2 * Math.round(length));
          const points = Array.from({ length: count }, (_, i) => outline.getPointAtLength(length * i / count).matrixTransform(matrix));
          const first = points.reduce((best, p, i) => p.x < points[best].x ? i : best, 0);
          const xs = points.map(p => p.x);
          outlines.push({ letter: length > 50, from: Math.min(...xs), to: Math.max(...xs), points: [...points.slice(first), ...points.slice(0, first)] });
        }
      }
      // Letters share the whole wire, so that it has no gaps.
      const letters = outlines.filter(o => o.letter).sort((a, b) => a.from - b.from);
      const seams = letters.slice(1).map((o, i) => (letters[i].to + o.from) / 2);
      letters.forEach((o, i) => { o.from = seams[i - 1] ?? 0; o.to = seams[i] ?? 1320; });
      return outlines.map(o => [o.from, o.to, ...o.points.flatMap(p => [p.x, p.y])].map(n => (n / 1320).toFixed(5)).join(' ')).join('\n');
    }));
  } finally {
    await browser?.close();
    app.kill();
    fs.rmSync(data, { recursive: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
