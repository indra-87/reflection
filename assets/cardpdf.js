/* 토의 카드 인쇄용 페이지 (PDF로 저장하기 좋게 자동 맞춤)
   - 카드마다 새 쪽에서 시작합니다.
   - 마지막 쪽에 조금만 넘치는 카드는 글자를 조금씩 줄여 한 쪽 덜 쓰게 맞춥니다.
   - 소제목이 쪽 끝에 혼자 남지 않고, 표의 한 줄이나 목록 한 항목이 두 쪽으로 갈라지지 않게 합니다.
   CardPdf.html(topics, opt) → 인쇄용 HTML 문서 문자열, CardPdf.print(topics, opt) → 바로 인쇄 창 열기 */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');

  function body(src) {
    const ls = String(src || '').replace(/\r/g, '').split('\n'); let o = '', stack = [], open = 0;
    const close = (lv = 0) => { while (stack.length > lv) o += `</${stack.pop()}>`; };
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]; let m;
      if (/^\s*\|/.test(l)) {
        close(); const t = []; while (i < ls.length && /^\s*\|/.test(ls[i])) t.push(ls[i++]); i--;
        const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(x => inl(x.trim()));
        const rows = t.filter((r, k) => !(k === 1 && /^[\s|:-]+$/.test(r)));
        o += `<table><thead><tr>${cells(rows[0]).map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${cells(r).map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      } else if ((m = l.match(/^#+\s+(.*)/))) { close(); o += `${o ? '</div>' : ''}<div class="sec"><h3>${inl(m[1])}</h3>`; open = 1; }
      else if ((m = l.match(/^(\s*)([-*•]|\d+\.)\s+(.*)/))) {
        const lv = m[1].length >= 2 ? 2 : 1, k = /\d/.test(m[2]) ? 'ol' : 'ul';
        if (stack.length > lv) close(lv);
        if (stack.length === lv && stack[lv - 1] !== k) close(lv - 1);
        while (stack.length < lv) { stack.push(k); o += `<${k}>`; }
        o += k === 'ol' ? `<li value="${parseInt(m[2])}">${inl(m[3])}</li>` : `<li>${inl(m[3])}</li>`;
      } else if (l.trim() && l.trim() !== '---') { close(); o += `<p>${inl(l.trim().replace(/^>\s?/, ''))}</p>`; }
    }
    close(); return o + (open ? '</div>' : '');
  }

  const CSS = `
@page{size:A4;margin:14mm 15mm 14mm}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#1d2433}
body{font-family:"Malgun Gothic","맑은 고딕","Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.card{width:180mm;font-size:var(--f,11pt);line-height:var(--lh,1.55);break-before:page}
.card:first-child{break-before:auto}
.area{color:#a8641a;font-weight:700;font-size:.9em;margin:0 0 1mm}
h2{font-size:1.75em;line-height:1.3;margin:0 0 2.5mm;color:#16213e}
.kq{margin:0 0 3mm;padding:2.2mm 3.5mm;background:#fdf2d6;border-radius:2mm;break-inside:avoid}
.kq b{color:#8a4e0c;margin-right:2mm}
h3{font-size:1.12em;color:#1f4e79;margin:4mm 0 1.2mm;padding-bottom:.8mm;border-bottom:.3mm solid #cfd9e6;break-after:avoid;page-break-after:avoid}
p{margin:1.2mm 0;orphans:2;widows:2}
ul,ol{margin:1mm 0;padding-left:5.5mm}ul ul,ol ul{margin:.5mm 0}
li{margin:.6mm 0;break-inside:avoid}
table{width:100%;border-collapse:collapse;margin:1.5mm 0 2mm;font-size:.92em;line-height:1.4}
th,td{border:.25mm solid #b9c2cf;padding:1.2mm 1.8mm;text-align:left;vertical-align:top}
th{background:#e7eef7;font-weight:700}
thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}
h3+table,h3+ul,h3+ol,h3+p{break-before:avoid}
.cover h1{font-size:20pt;margin:0 0 2mm}.cover .sub{color:#555;margin:0 0 6mm}
@media screen{body{background:#eee}.card{background:#fff;margin:8mm auto;padding:0}}`;

  // 쪽 높이(약 269mm)를 기준으로 카드마다 글자 크기를 맞춤
  const FIT = `(${function () {
    const mm = 96 / 25.4, page = (297 - 28) * mm * 0.96, base = 11, min = 9.75;
    const cards = [...document.querySelectorAll('.card[data-fit]')];
    // 짧은 표와 짧은 묶음(소제목+내용)은 쪽 사이에서 나뉘지 않게
    const keep = () => document.querySelectorAll('.card table, .card .sec').forEach(e => { e.style.breakInside = e.offsetHeight < page * (e.tagName === 'TABLE' ? 0.5 : 0.4) ? 'avoid' : ''; });
    for (const c of cards) {
      c.style.setProperty('--f', base + 'pt'); c.style.setProperty('--lh', 1.55);
      const h = c.scrollHeight, n = Math.ceil(h / page);
      if (n < 2 || (h - (n - 1) * page) > page * 0.4) continue;   // 마지막 쪽이 절반 넘게 차면 그대로
      let ok = false;
      for (let f = base - 0.25; f >= min - 1e-6 && !ok; f -= 0.25) {
        for (const lh of [1.55, 1.48, 1.42]) { c.style.setProperty('--f', f + 'pt'); c.style.setProperty('--lh', lh); if (c.scrollHeight <= (n - 1) * page) { ok = true; break; } }
      }
      if (!ok) { c.style.setProperty('--f', base + 'pt'); c.style.setProperty('--lh', 1.55); }
      c.dataset.fitted = ok ? 'yes' : 'no';
    }
    keep(); document.documentElement.dataset.ready = '1';
  }})`;

  function html(topics, opt = {}) {
    const cover = opt.cover ? `<section class="card cover"><h1>${esc(opt.title)}</h1>${opt.sub ? `<p class="sub">${esc(opt.sub)}</p>` : ''}<table><thead><tr><th style="width:12mm">번호</th><th style="width:38mm">영역</th><th>주제</th></tr></thead><tbody>${topics.map((t, i) => `<tr><td>${i + 1}</td><td>${esc(t.area || '')}</td><td>${esc(t.title)}</td></tr>`).join('')}</tbody></table></section>` : '';
    const cards = topics.map((t, i) => `<section class="card" data-fit>${t.area ? `<p class="area">${esc(t.area)}</p>` : ''}<h2>${i + 1}. ${esc(t.title)}</h2>${t.question ? `<p class="kq"><b>핵심 질문</b>${esc(t.question)}</p>` : ''}${body(t.body)}</section>`).join('');
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(opt.title || '토의 카드')}</title><style>${CSS}</style></head><body>${cover}${cards}
<script>(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { ${FIT}(); ${opt.print ? 'setTimeout(() => print(), 200);' : ''} });<\/script></body></html>`;
  }

  function print(topics, opt = {}) {
    const old = document.getElementById('cardpdf'); if (old) old.remove();
    const f = document.createElement('iframe'); f.id = 'cardpdf'; f.title = '토의 카드 인쇄';
    f.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;visibility:hidden';
    document.body.append(f);
    f.srcdoc = html(topics, { ...opt, print: true });
  }
  window.CardPdf = { html, print, body };
})();
