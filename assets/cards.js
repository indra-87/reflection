/* 토의 카드 한글(hwpx) 파일을 읽어 토의 주제로 바꾸기.
   카드 제목은 "1. 제목"처럼 번호로 시작하는 큰 글자 문단, 소제목은 굵은 중간 글자 문단입니다.
   '핵심 질문:' 문단은 핵심 질문으로, 나머지는 마크다운 본문으로 옮깁니다.
   첫 카드 앞의 '토의 주제 목록' 표(번호 | 영역 | 주제)가 있으면 영역을 가져옵니다. */
(function (root) {
  const kids = (el, name) => Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.localName === name);
  const all = (el, name) => Array.from(el.getElementsByTagName('*')).filter(n => n.localName === name);
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const key = s => clean(s).replace(/[\s\d.?·,:!'"‘’“”]/g, '');

  async function load(src) {
    if (!root.JSZip) throw new Error('JSZip이 없습니다.');
    const zip = await root.JSZip.loadAsync(src);
    const hdr = zip.file('Contents/header.xml'), secs = Object.keys(zip.files).filter(n => /^Contents\/section\d+\.xml$/.test(n)).sort();
    if (!secs.length) throw new Error('한글(hwpx) 파일이 아니거나 내용을 찾지 못했습니다.');
    const P = new root.DOMParser(), chars = {};
    if (hdr) all(P.parseFromString(await hdr.async('string'), 'application/xml').documentElement, 'charPr')
      .forEach(c => chars[c.getAttribute('id')] = { size: +(c.getAttribute('height') || 1000) / 100, bold: all(c, 'bold').length > 0 });
    const docs = [];
    for (const s of secs) docs.push(P.parseFromString(await zip.file(s).async('string'), 'application/xml').documentElement);
    return { docs, chars };
  }
  // 문단 하나 → {text, md, size, bold, brk, table}
  function para(p, chars) {
    const tbl = all(p, 'tbl')[0];
    if (tbl) return { table: kids(tbl, 'tr').map(tr => kids(tr, 'tc').map(tc => clean(all(tc, 't').map(t => t.textContent).join(' ')))) };
    let text = '', md = '', size = 0, bold = true, any = false;
    kids(p, 'run').forEach(r => {
      const t = kids(r, 't').map(x => x.textContent).join(''); if (!t) return;
      const c = chars[r.getAttribute('charPrIDRef')] || { size: 10, bold: false };
      text += t; size = Math.max(size, c.size); any = true; if (!c.bold && t.trim()) bold = false;
      md += c.bold && t.trim() ? t.replace(/^(\s*)(.*?)(\s*)$/, (m, a, b, z) => `${a}**${b}**${z}`) : t;
    });
    return { text: clean(text), md: md.replace(/\*\*\*\*/g, '').trim(), size, bold: any && bold, brk: p.getAttribute('pageBreak') === '1' };
  }
  const row = r => '| ' + r.map(c => c.replace(/\|/g, '/') || ' ').join(' | ') + ' |';
  const table = t => t.length ? [row(t[0]), row(t[0].map(() => '---')), ...t.slice(1).map(row)].join('\n') : '';

  async function parse(src) {
    const { docs, chars } = await load(src);
    const ps = docs.flatMap(d => kids(d, 'p')).map(p => para(p, chars));
    const sizes = ps.filter(x => x.text).map(x => x.size);
    const big = Math.max(...sizes.filter(s => s < Math.max(...sizes)), 0) || 14;   // 문서 제목 다음으로 큰 글자 = 카드 제목
    const isCard = x => x.text && /^\d{1,2}\s*\.\s*\S/.test(x.text) && (x.size >= Math.min(big, 14) || x.brk);
    const isSub = x => x.text && !isCard(x) && x.bold && x.size >= 11.5 && x.text.length < 40;
    const area = {}, cards = []; let cur = null;
    for (const x of ps) {
      if (x.table) {
        const h = x.table[0] || [], ni = h.findIndex(c => /번호/.test(c)), ai = h.findIndex(c => /영역/.test(c));
        if (!cur && ni >= 0 && ai >= 0) x.table.slice(1).forEach(r => { if (+r[ni]) area[+r[ni]] = r[ai]; });
        else if (cur) cur.lines.push('', table(x.table), '');
        continue;
      }
      if (!x.text) continue;
      if (isCard(x)) { const m = x.text.match(/^(\d{1,2})\s*\.\s*(.+)$/); cur = { ord: +m[1], title: clean(m[2]), question: '', lines: [] }; cards.push(cur); continue; }
      if (!cur) continue;
      if (!cur.lines.length && !cur.question && area[cur.ord] && x.text === clean(area[cur.ord])) continue;   // 카드 제목 아래 영역 표시
      let m;
      if (!cur.question && (m = x.text.match(/^핵심\s*질문\s*[:：]\s*(.+)$/))) { cur.question = m[1]; continue; }
      if (isSub(x)) { cur.lines.push('', '### ' + x.text, ''); continue; }
      let l = x.md;
      if (m = l.match(/^[•·◦▪]\s*(.*)$/)) l = '- ' + m[1];
      else if (m = l.match(/^[-–]\s+(.*)$/)) l = '    - ' + m[1];
      else if (!/^\d+\.\s/.test(l)) l = l + '\n';
      cur.lines.push(l);
    }
    const topics = cards.map(c => ({ ord: c.ord, title: c.title, question: c.question, area: area[c.ord] || '',
      body: c.lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/(^- .*|^ {4}- .*|^\d+\. .*)\n\n(?=- |    - |\d+\. )/gm, '$1\n').trim() }));
    const warn = [];
    if (!topics.length) warn.push('카드를 찾지 못했습니다. 카드 제목이 "1. 제목"처럼 번호로 시작하는지 확인해 주세요.');
    topics.forEach(t => { if (!t.question) warn.push(`${t.ord}번 카드에서 '핵심 질문:' 문단을 찾지 못했습니다.`); });
    const seen = new Set(); topics.forEach(t => { if (seen.has(t.ord)) warn.push(`${t.ord}번 카드가 두 번 있습니다.`); seen.add(t.ord); });
    return { topics, warn };
  }

  // 지금 주제와 맞춰 보기: 제목이 같으면 그 주제를, 아니면 같은 번호의 주제를 이어 씁니다(기록이 이어지도록).
  // 새 파일에 없는 주제는 지우지 않고 숨깁니다.
  function plan(old, topics) {
    const used = new Set(), rows = [];
    topics.forEach(t => {
      const o = old.find(x => !used.has(x.id) && key(x.title) === key(t.title)) || old.find(x => !used.has(x.id) && x.active !== false && +x.ord === t.ord);
      if (o) used.add(o.id);
      rows.push({ ...(o || {}), id: o ? o.id : 't' + Date.now() + '_' + t.ord, ord: t.ord, title: t.title, question: t.question, area: t.area || (o && o.area) || '', body: t.body, keywords: (o && o.keywords) || [], active: true, _was: o ? (key(o.title) === key(t.title) ? 'same' : 'renamed') : 'new', _old: o ? o.title : '' });
    });
    const hide = old.filter(x => !used.has(x.id) && x.active !== false).map(x => ({ ...x, active: false }));
    return { rows, hide };
  }
  root.Cards = { parse, plan };
})(window);
