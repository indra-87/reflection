/* 토의 카드를 한글(hwpx) 파일로 만들기
   assets/vendor/cards-template.hwpx(글자 모양·문단 모양만 든 견본)에 카드 내용을 채워 넣습니다.
   만든 파일은 성찰 앱·기록판의 '한글 카드 파일로 바꾸기'로 다시 올릴 수 있는 모양입니다.
   JSZip이 먼저 불러와져 있어야 합니다. */
(function () {
  // 견본 파일 안의 모양 번호 (견본을 바꾸면 함께 고칩니다)
  const P = { sub: 21, area: 22, h2: 23, h3: 25, body: 26, b1: 28, b2: 29, cell: 0 };
  const C = { sub: 8, area: 9, h2: 10, h3: 11, body: 12, bold: 13, th: 14, td: 0 };
  const WIDTH = 42520;   // 본문 너비 (A4 세로, 좌우 여백 15mm)
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let seq = 1000;
  const id = () => String(++seq);
  const run = (cp, t) => `<hp:run charPrIDRef="${cp}">${t ? `<hp:t>${x(t)}</hp:t>` : '<hp:t/>'}</hp:run>`;
  const rich = (t, cp = C.body, bcp = C.bold) => t.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(s => /^\*\*.+\*\*$/.test(s) ? run(bcp, s.slice(2, -2)) : run(cp, s)).join('') || run(cp, '');
  const para = (pp, runs, brk) => `<hp:p id="${id()}" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="${brk ? 1 : 0}" columnBreak="0" merged="0">${runs}</hp:p>`;
  const plain = s => s.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');

  function table(rows) {
    rows = rows.map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => plain(c.trim())));
    rows = rows.filter((r, i) => !(i === 1 && r.every(c => /^[-: ]*$/.test(c))));
    const nc = Math.max(...rows.map(r => r.length));
    const w = Array.from({ length: nc }, (_, j) => Math.min(40, Math.max(4, ...rows.map(r => (r[j] || '').length))));
    const sum = w.reduce((a, b) => a + b, 0), cw = w.map(v => Math.floor(WIDTH * v / sum));
    cw[nc - 1] += WIDTH - cw.reduce((a, b) => a + b, 0);
    const tr = rows.map((r, i) => `<hp:tr>${cw.map((wd, j) => `<hp:tc name="" header="${i ? 0 : 1}" hasMargin="0" protect="0" editable="0" dirty="1" borderFillIDRef="${i ? 3 : 4}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${para(P.cell, run(i ? C.td : C.th, r[j] || ' '))}</hp:subList><hp:cellAddr colAddr="${j}" rowAddr="${i}"/><hp:cellSpan colSpan="1" rowSpan="1"/><hp:cellSz width="${wd}" height="282"/><hp:cellMargin left="510" right="510" top="141" bottom="141"/></hp:tc>`).join('')}</hp:tr>`).join('');
    const tbl = `<hp:tbl id="${id()}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${rows.length}" colCnt="${nc}" cellSpacing="0" borderFillIDRef="3" noAdjust="0"><hp:sz width="${WIDTH}" widthRelTo="ABSOLUTE" height="${282 * rows.length}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="510" right="510" top="141" bottom="141"/>${tr}</hp:tbl>`;
    return para(0, `<hp:run charPrIDRef="0">${tbl}</hp:run>`) + para(P.area, run(C.area, ''));
  }

  function bodyXml(md) {
    const L = String(md || '').replace(/\r/g, '').split('\n'); let out = '';
    for (let i = 0; i < L.length; i++) {
      const s = L[i], t = s.trim();
      if (!t || t === '---') continue;
      if (t.startsWith('|')) { const rows = []; while (i < L.length && L[i].trim().startsWith('|')) rows.push(L[i++]); i--; out += table(rows); continue; }
      let m;
      if ((m = t.match(/^#{2,6}\s+(.*)/))) out += para(P.h3, run(C.h3, plain(m[1])));
      else if ((m = s.match(/^(\s*)[-*•]\s+(.*)/))) out += m[1].length >= 2 ? para(P.b2, rich('- ' + m[2])) : para(P.b1, rich('• ' + m[2]));
      else out += para(P.body, rich(t.replace(/^>\s?/, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')));
    }
    return out;
  }

  // topics: [{title, area, question, body}] (보이는 순서대로), opt: {title, sub}
  async function make(topics, opt = {}) {
    const tpl = await (await fetch('assets/vendor/cards-template.hwpx')).arrayBuffer();
    const zip = await JSZip.loadAsync(tpl), path = 'Contents/section0.xml';
    const src = await zip.file(path).async('string');
    const k = src.indexOf('@TITLE'), head = src.slice(0, k), end = src.indexOf('</hp:p>', k) + 7, tail = src.slice(k + 6, end);
    let xml = head + x(opt.title || '토의 카드') + tail;
    if (opt.sub) xml += para(P.sub, run(C.sub, opt.sub));
    xml += table(['| 번호 | 영역 | 주제 |', '|---|---|---|', ...topics.map((t, i) => `| ${i + 1} | ${(t.area || '').replace(/\|/g, '/')} | ${(t.title || '').replace(/\|/g, '/')} |`)]);
    topics.forEach((t, i) => {
      xml += para(P.h2, run(C.h2, `${i + 1}. ${t.title}`), true);
      if (t.area) xml += para(P.area, run(C.area, t.area));
      if (t.question) xml += para(P.body, run(C.bold, '핵심 질문: ') + run(C.body, t.question));
      xml += bodyXml(t.body);
    });
    xml += '</hs:sec>';
    zip.file(path, xml);
    zip.file('mimetype', await zip.file('mimetype').async('string'), { compression: 'STORE' });   // 한글은 mimetype을 압축하지 않은 첫 파일로 읽음
    zip.file('Preview/PrvText.txt', [opt.title || '토의 카드', ...topics.map((t, i) => `${i + 1}. ${t.title}`)].join('\r\n'));
    return zip.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip', compression: 'DEFLATE' });
  }
  window.CardHwpx = { make };
})();
