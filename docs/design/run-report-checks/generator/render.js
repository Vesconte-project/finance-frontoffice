const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = __dirname, boards = path.join(dir, 'boards'), out = path.join(dir, 'png');
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const dsf = Number(process.argv[3] || 2);
(async () => {
  const b = await chromium.launch();
  const res = {};
  for (const f of fs.readdirSync(boards).filter(f => f.endsWith('.html')).sort()) {
    const name = f.replace('.html', '');
    if (only && !only.test(name)) continue;
    for (const [w, h] of (process.env.WIDTHS ? JSON.parse(process.env.WIDTHS) : [[1440, 900], [390, 844]])) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
      const p = await ctx.newPage();
      for (const theme of ['dark', 'light']) {
        await p.goto('file://' + path.join(boards, f) + '?theme=' + theme);
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(150);
        const m = await p.evaluate(() => {
          const t = document.getElementById('tabs'); const main = document.getElementById('main');
          const on = document.querySelector('.tabs a.on'); const tr = t.getBoundingClientRect(); const or = on ? on.getBoundingClientRect() : null;
          return { height: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth,
            tabsNeed: t.scrollWidth, tabsHave: t.clientWidth, activeClipped: or ? (or.right > tr.right + 0.5 || or.left < tr.left - 0.5) : null,
            mainTop: Math.round(main.getBoundingClientRect().top + scrollY) };
        });
        res[`${name}@${w}`] = m;
        await p.screenshot({ path: path.join(out, `${name}-${theme}-${w}.png`), fullPage: true });
      }
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(dir, only ? 'measure-partial.json' : 'measure.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res));
  await b.close();
})();
