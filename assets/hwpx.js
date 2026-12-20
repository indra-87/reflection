/* 성찰 자료를 한글(hwpx) 양식에 채워 넣기.
   양식(assets/form.hwpx)의 첫 표는 학년, 둘째 표는 부서 성찰 표입니다.
   학년 표는 그대로 채우고, 부서 표는 업무 수만큼 줄을 늘리거나 줄입니다. */
(function (root) {
  const HP = 'http://www.hancom.co.kr/hwpml/2011/paragraph';
  const kids = (el, name) => Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.localName === name);
  const first = (el, name) => kids(el, name)[0];
  const desc = (el, name) => Array.from(el.getElementsByTagNameNS(HP, name));
  const noSeg = p => kids(p, 'linesegarray').forEach(x => p.removeChild(x));   // 줄 배치는 한글이 다시 계산

  function setText(p, text) {          // 문단의 첫 글자 칸에 글을 넣음
    noSeg(p);
    const runs = kids(p, 'run');
    let t = null;
    for (const r of runs) { t = first(r, 't'); if (t) break; }
    if (!t) { t = p.ownerDocument.createElementNS(HP, 'hp:t'); runs[runs.length - 1].appendChild(t); }
    t.textContent = text;
  }
  function fillCell(tc, text) {        // 칸 안의 문단을 줄 수만큼 만듦
    const sub = first(tc, 'subList'), tpl = first(sub, 'p'), lines = String(text || '').split('\n').map(s => s.trimEnd()).filter((s, i, a) => s || a.length === 1);
    kids(sub, 'p').forEach(p => sub.removeChild(p));
    (lines.length ? lines : ['']).forEach(line => {
      const q = tpl.cloneNode(true); noSeg(q);
      const run = first(q, 'run'); kids(run, 't').forEach(t => run.removeChild(t));
      if (line) { const t = q.ownerDocument.createElementNS(HP, 'hp:t'); t.textContent = line; run.appendChild(t); }
      sub.appendChild(q);
    });
  }
  const cells = tr => kids(tr, 'tc');
  const setRow = (tr, row, h) => cells(tr).forEach(tc => { const a = first(tc, 'cellAddr'); a.setAttribute('rowAddr', row); if (h) first(tc, 'cellSz').setAttribute('height', h); });

  async function build(template, data) {
    const zip = await root.JSZip.loadAsync(template);
    const xml = await zip.file('Contents/section0.xml').async('string');
    const doc = new root.DOMParser().parseFromString(xml, 'application/xml');
    const sec = doc.documentElement, P = kids(sec, 'p');
    // 양식에서 제목 문단과 표 문단을 찾음 (제목 아래 꾸밈 도형이 있으면 함께 복사)
    const hasTbl = p => desc(p, 'tbl').length > 0, isTitle = p => !hasTbl(p) && /성찰하기/.test(desc(p, 't').map(t => t.textContent).join(''));
    const titles = P.filter(isTitle), tables = P.filter(hasTbl);
    if (titles.length < 2 || tables.length < 2) throw new Error('한글 양식의 모양이 예상과 다릅니다.');
    const [gTitle, dTitle] = titles, [gTable, dTable] = tables;
    const between = (a, b) => P.slice(P.indexOf(a) + 1, P.indexOf(b)).filter(p => desc(p, 'rect').length || desc(p, 'line').length);
    const gDeco = between(gTitle, gTable), dDeco = between(dTitle, dTable);
    let nextId = 1900000000;
    const fresh = p => { desc(p, 'tbl').concat(desc(p, 'rect')).forEach(o => { o.setAttribute('id', String(nextId)); o.setAttribute('zOrder', String(nextId++ - 1900000000)); }); return p; };
    const out = [];
    const title = (text, isFirst) => {
      const p = (isFirst ? gTitle : dTitle).cloneNode(true);   // 첫 제목 문단에는 쪽 설정(secPr)이 들어 있음
      p.setAttribute('pageBreak', isFirst ? '0' : '1'); setText(p, text); return p;
    };

    // 학년: 교육과정 운영, 행사, 생활지도, 건의·협의
    data.grades.forEach((g, i) => {
      out.push(title(`2학기 ${g.g}학년 교육과정 운영 성찰하기`, i === 0), ...gDeco.map(x => fresh(x.cloneNode(true))));
      const p = fresh(gTable.cloneNode(true)), tr = kids(desc(p, 'tbl')[0], 'tr');
      ['cur', 'ev', 'life'].forEach((k, j) => { const c = cells(tr[j + 1]); fillCell(c[1], (g.rows[k] || {}).r); fillCell(c[2], (g.rows[k] || {}).b); });
      fillCell(cells(tr[4])[1], g.ask);
      out.push(p);
    });

    // 부서: 업무 줄 수에 맞춰 표를 늘리고 줄임
    data.depts.forEach((d, i) => {
      out.push(title(`2학기 ${d.name} 운영 성찰하기`, !data.grades.length && i === 0), ...dDeco.map(x => fresh(x.cloneNode(true))));
      const p = fresh(dTable.cloneNode(true)), tbl = desc(p, 'tbl')[0], tr = kids(tbl, 'tr');
      const head = tr[0], firstRow = tr[1], alt = [tr[2], tr[3]], last = tr[tr.length - 1];
      tr.slice(1, -1).forEach(r => tbl.removeChild(r));
      const rows = d.rows.length ? d.rows : [{ a: '', r: '', b: '' }];
      const headH = +first(cells(head)[0], 'cellSz').getAttribute('height'), lastH = +first(cells(last)[0], 'cellSz').getAttribute('height');
      const total = +first(tbl, 'sz').getAttribute('height'), h = Math.max(3800, Math.floor((total - headH - lastH) / rows.length));
      rows.forEach((x, k) => {
        const r = (k === 0 ? firstRow : alt[(k - 1) % 2]).cloneNode(true), c = cells(r);
        fillCell(c[0], x.a); fillCell(c[1], x.r); fillCell(c[2], x.b); setRow(r, k + 1, h);
        tbl.insertBefore(r, last);
      });
      setRow(last, rows.length + 1); fillCell(cells(last)[1], d.ask);
      tbl.setAttribute('rowCnt', String(rows.length + 2));
      first(tbl, 'sz').setAttribute('height', String(headH + h * rows.length + lastH));
      out.push(p);
    });

    P.forEach(p => sec.removeChild(p));
    out.forEach(p => sec.appendChild(p));
    let s = new root.XMLSerializer().serializeToString(doc);
    if (!s.startsWith('<?xml')) s = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' + s;
    zip.file('Contents/section0.xml', s);
    zip.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    return zip.generateAsync({ type: root.Blob ? 'blob' : 'nodebuffer', compression: 'DEFLATE', mimeType: 'application/hwp+zip' });
  }
  root.Hwpx = { build };
})(typeof window !== 'undefined' ? window : globalThis);
