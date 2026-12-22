/* 2027 교육과정 성찰 협의회 기록판
   모둠마다 노트북 한 대로 토의 결과를 기록합니다. 8절지 사진을 올리면 AI가 글자를 읽어 칸을 채워 줍니다.
   주소: council.html#c=입장코드 (선생님), council.html#admin (관리자, 성찰 앱과 같은 비밀번호) */
(function () {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], { esc } = U;
  Object.assign(API.MSG, { NOT_OPEN: '협의회 기록판이 아직 열리지 않았습니다. 협의회 날 다시 들어와 주세요.', NO_TOPIC: '토의 주제를 다시 골라 주세요.', GONE: '다른 노트북에서 지운 기록입니다. 화면을 새로 불러옵니다.', TOO_MANY: '사진은 기록 하나에 6장까지 올릴 수 있습니다.' });
  const store = { get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
  const app = $('#app');
  const touch = matchMedia('(pointer: coarse)').matches;
  let code = '', B = null, tab = 'board', mine = +store.get('maean.council.grp') || 0, byTopic = '', cardSel = '', timer = 0, busy = 0;
  const call = (f, a) => API.call(f, { code, ...a });
  const T = id => (B.topics || []).find(t => t.id === id);
  const no = t => (B.topics || []).indexOf(t) + 1;   // 화면의 주제 번호는 1부터 차례대로
  const FREE = 'free';
  const plan = g => { const x = (B.plan || {})[g] || {}; const ok = a => (a || []).map(T).filter(Boolean); return { req: ok(x.req), rec: ok(x.rec) }; };
  const topicOpts = (g, sel) => {   // 이 모둠의 필수·추천 주제를 먼저
    const { req, rec } = plan(g), mine = [...req, ...rec], rest = B.topics.filter(t => !mine.includes(t));
    const o = (t, pre = '') => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${pre}${no(t)}. ${esc(t.title)}</option>`;
    return `<option value="">주제를 골라 주세요</option>${req.length ? `<optgroup label="${g}모둠 필수 주제">${req.map(t => o(t)).join('')}</optgroup>` : ''}${rec.length ? `<optgroup label="${g}모둠 추천 주제 (시간이 남으면)">${rec.map(t => o(t, '★추천 ')).join('')}</optgroup>` : ''}
      <optgroup label="${mine.length ? '다른 주제' : '토의 주제'}">${rest.map(t => o(t)).join('')}<option value="${FREE}" ${sel === FREE ? 'selected' : ''}>자유 주제 (직접 기록)</option></optgroup>`;
  };
  const tname = id => { const t = T(id); return t ? `${no(t)}. ${t.title}` : id === FREE ? '자유 주제' : '(숨긴 주제)'; };
  const ptitle = p => p.topic === FREE ? `자유 주제: ${(p.body || {}).ftitle || '(제목 없음)'}` : tname(p.topic);
  const FIELDS = [['agree', '① 많이 동의한 제안', '동의한 인원도 함께 적어 주세요. 예) 체육대회는 운동장에서 (7명 중 6명)'], ['minor', '② 소수 의견, 다른 의견', ''], ['cond', '③ 실행하려면 필요한 조건, 걱정되는 점', ''], ['more', '④ 부장회의에서 추가로 논의할 것', '']];
  const linkify = h => h.replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const md = s => linkify(U.md(s));
  const text = s => esc(s || '').replace(/\n/g, '<br>');
  const hue = id => { const t = T(id); return t ? (no(t) * 47) % 360 : 200; };
  const when = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }); };

  function dlg(html, cls = '') { const d = document.createElement('dialog'); d.className = cls; d.innerHTML = html; document.body.append(d); busy++; d.addEventListener('close', () => { d.remove(); busy--; }); d.addEventListener('click', e => { if (e.target.matches('[data-x]') || e.target === d) d.close(); }); d.showModal(); const h = $('h2', d); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } d.scrollTop = 0; return d; }
  const note = m => dlg(`<p>${esc(m)}</p><div class="row"><button class="btn" data-x>확인</button></div>`);
  const sure = (msg, yes) => new Promise(r => { const d = dlg(`<p>${esc(msg)}</p><div class="row"><button class="btn" data-y>${esc(yes)}</button><button class="btn line" data-x>취소</button></div>`); let ok = false; $('[data-y]', d).onclick = () => { ok = true; d.close(); }; d.addEventListener('close', () => r(ok)); });

  // 입장 ----------------------------------------------------------------
  async function start() {
    if (!API.ready) return app.innerHTML = '<p class="in">설정 파일이 없습니다.</p>';
    const h = location.hash.slice(1), m = h.match(/(?:^|&)c=([^&]+)/);
    if (h === 'admin') return admin();
    const g = h.match(/(?:^|&)g=(\d+)/); if (g) { mine = +g[1]; store.set('maean.council.grp', mine); }
    if (m) { store.set('maean.council.code', decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname); }
    code = store.get('maean.council.code') || store.get('maean.adm');
    if (!code) return gate('');
    try { await load(); draw(); } catch (e) { if (/코드/.test(e.message)) { store.set('maean.council.code', ''); return gate(e.message); } gate(e.message, true); }
  }
  function gate(err, keep) {
    app.innerHTML = `<div class="cn-gate"><h1>2027 교육과정 성찰 협의회</h1><p>모둠 토의 기록판</p>${keep ? '' : `<form><label>입장 코드<input class="txt" name="c" autocomplete="off" required></label><button class="btn">들어가기</button></form>`}<p class="err" role="alert">${esc(err)}</p>${keep ? '<button class="btn line" id="again">다시 시도</button>' : ''}</div>`;
    const f = $('form'); if (f) f.onsubmit = e => { e.preventDefault(); store.set('maean.council.code', e.target.c.value.trim()); start(); };
    const a = $('#again'); if (a) a.onclick = start;
  }
  function admin() {
    const t = store.get('maean.adm');
    if (t) { code = t; return load().then(() => { tab = 'admin'; history.replaceState(null, '', location.pathname); draw(); }).catch(() => { store.set('maean.adm', ''); admin(); }); }
    app.innerHTML = `<div class="cn-gate"><h1>기록판 관리자</h1><form><label>비밀번호<input class="txt" type="password" inputmode="numeric" name="c" autocomplete="current-password" required></label><button class="btn">들어가기</button></form><p class="err" role="alert"></p></div>`;
    $('form').onsubmit = async e => { e.preventDefault(); try { const l = await API.call('mr_admin_login', { pin: e.target.c.value.trim() }); if (l.error) throw new Error(API.MSG[l.error]); store.set('maean.adm', l.token); admin(); } catch (x) { $('.err').textContent = x.message; } };
  }
  async function load() { B = await call('mc_board', {}); B.groups = +B.groups || 10; B.topics = (B.topics || []).slice().sort((a, b) => a.ord - b.ord); if (mine > B.groups) mine = 0; }
  async function refresh() { try { await load(); draw(); stamp = ''; check(); } catch (e) { note(e.message); } }
  let stamp = '', fresh = null;   // fresh: 열린 기록 창이 새 자료를 받을 때 부르는 함수
  async function check(force) {
    if (document.hidden || !B || tab === 'admin' && !force) return;
    try {
      const st = await call('mc_stamp', {}); if (st === stamp && !force) return; const first = !stamp; stamp = st; if (first && !force) return;
      const y = scrollY, x = ($('.board') || {}).scrollLeft; await load();
      if (['board', 'topic'].includes(tab)) { draw(); scrollTo(0, y); if ($('.board') && x != null) $('.board').scrollLeft = x; }
      if (fresh) fresh();
    } catch (e) { }
  }
  function poll() { clearInterval(timer); timer = setInterval(check, 4000); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); }

  // 화면 ----------------------------------------------------------------
  const HAKSA = 'https://indra-87.github.io/haksa-calendar/';   // 토의 주제 2(학사일정)용 편성 프로그램
  const TABS = { board: '모둠 기록판', topic: '주제별 모아 보기', cards: '토의 카드', slides: '설문 결과 보고 자료' };
  function draw() {
    const tabs = { ...TABS, ...(B.admin ? { admin: '관리' } : {}) };
    app.innerHTML = `<header class="cn-top"><h1>2027 교육과정 성찰 협의회 <span>모둠 토의 기록판</span></h1>
      <div class="tools">${mine ? `<span class="mine">이 노트북: <b>${mine}모둠</b></span>` : ''}<button class="btn small" id="join">휴대폰으로 들어오기 (QR)</button>${touch && !mine ? '' : `<button class="link small muted" id="setg">${mine ? '바꾸기' : '이 노트북 모둠 정하기'}</button>`}</div>
      <nav class="cn-tabs" role="tablist">${Object.entries(tabs).map(([k, v]) => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${v}</button>`).join('')}<a class="tablink" href="${HAKSA}" target="_blank" rel="noopener" title="새 창에서 열립니다">학사일정 편성 ↗</a></nav></header>
      ${B.admin && !(B.open === true || B.open === 'true') ? '<p class="cn-warn">기록판이 닫혀 있어 선생님들은 아직 들어올 수 없습니다. 관리 탭에서 열어 주세요.</p>' : ''}
      <section id="v"></section>`;
    $('#join').onclick = qr;
    const sg = $('#setg'); if (sg) sg.onclick = setGroup;
    $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); scrollTo(0, 0); });
    ({ board, topic, cards, slides, admin: adminTab })[tab]($('#v'));
  }
  const range = () => Array.from({ length: B.groups }, (_, i) => i + 1);
  const postsOf = g => B.posts.filter(p => p.grp === g);
  function postCard(p, withGroup) {
    const b = p.body || {};
    return `<article class="post" data-post="${p.id}" tabindex="0" ${touch ? '' : 'draggable="true"'} style="--h:${hue(p.topic)}"><div class="chip">${esc(ptitle(p))}</div>${withGroup ? `<b class="gno">${p.grp}모둠</b>` : ''}
      ${p.photos.length ? `<div class="thumbs">${p.photos.slice(0, 3).map(f => `<img src="${f.thumb}" alt="8절지 사진">`).join('')}</div>` : ''}
      ${b.agree ? `<p class="lead">${text(b.agree).slice(0, 400)}</p>` : '<p class="muted">아직 정리한 내용이 없습니다.</p>'}
      <p class="muted small">${when(p.at)} 기록${b.notes ? ' · 포스트잇 의견 있음' : ''}</p></article>`;
  }
  function bindPosts(v) { $$('[data-post]', v).forEach(el => { const open = () => view(B.posts.find(p => p.id === el.dataset.post)); el.onclick = open; el.onkeydown = e => { if (e.key === 'Enter') open(); }; }); }

  function board(v) {
    v.innerHTML = `<p class="cn-help">포스트잇으로 토의한 뒤, 결과지 사진을 올리고 결과를 정리해 기록합니다. 한 주제를 마칠 때마다 자기 모둠 칸의 <b>+ 기록하기</b>를 눌러 주세요.${touch ? '' : ' 다른 모둠에 잘못 올린 기록은 끌어서 옮길 수 있습니다.'}</p>
      ${touch ? `<nav class="jump">${range().map(n => `<button data-j="${n}">${n}</button>`).join('')}<span class="muted small">모둠으로 가기</span></nav>` : ''}
      <div class="board">${range().map(n => `<div class="col ${n === mine ? 'me' : ''}" data-col="${n}"><div class="colhead"><h2>${n}모둠</h2>${planBox(n)}
        <button class="who" data-mem="${n}">${B.members[n] ? `<span>참여: ${esc(B.members[n])}</span>` : '<span class="muted">참여한 선생님 적기</span>'}</button>
        <button class="btn small add" data-add="${n}">+ 기록하기</button></div>
        ${postsOf(n).map(p => postCard(p)).join('') || '<p class="muted empty">아직 기록이 없습니다.</p>'}</div>`).join('')}</div>`;
    $$('[data-add]', v).forEach(b => b.onclick = () => edit({ grp: +b.dataset.add }));
    $$('[data-mem]', v).forEach(b => b.onclick = () => members(+b.dataset.mem));
    $$('[data-j]', v).forEach(b => b.onclick = () => { const c = $(`[data-col="${b.dataset.j}"]`, v); c && c.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' }); });
    bindPosts(v);
    if (!touch) {   // 끌어서 다른 모둠으로 옮기기
      $$('.post[draggable]', v).forEach(el => { el.ondragstart = e => { e.dataTransfer.setData('text/plain', el.dataset.post); el.classList.add('drag'); }; el.ondragend = () => el.classList.remove('drag'); });
      $$('.col', v).forEach(c => {
        c.ondragover = e => { e.preventDefault(); c.classList.add('drop'); };
        c.ondragleave = e => { if (!c.contains(e.relatedTarget)) c.classList.remove('drop'); };
        c.ondrop = e => { e.preventDefault(); c.classList.remove('drop'); const p = B.posts.find(x => x.id === e.dataTransfer.getData('text/plain')); if (p) move(p, +c.dataset.col); };
      });
    }
    if (mine && !board.seen) { board.seen = 1; const c = $(`[data-col="${mine}"]`, v); c && c.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  }
  function planBox(n) {
    const { req, rec } = plan(n); if (!req.length && !rec.length) return '';
    const li = (t, k) => `<li class="${k}"><span class="tag">${k === 'req' ? '필수' : '추천'}</span>${no(t)}. ${esc(t.title)}</li>`;
    return `<ul class="plan">${req.map(t => li(t, 'req')).join('')}${rec.map(t => li(t, 'rec')).join('')}</ul>`;
  }
  async function move(p, g) {
    if (!p || p.grp === g) return;
    if (!await sure(`이 기록(${ptitle(p)})을 ${p.grp}모둠에서 ${g}모둠으로 옮길까요?`, `${g}모둠으로 옮기기`)) return;
    try { await call('mc_post_move', { id: p.id, grp: g }); await refresh(); } catch (x) { note(x.message); }
  }
  function setGroup() {
    const d = dlg(`<h2>이 노트북의 모둠</h2><p class="muted">테이블에 둘 노트북을 미리 정해 두는 기능입니다. 정하면 기록판이 그 모둠 칸에서 열리고 칸이 파랗게 표시됩니다. 휴대폰은 정하지 않아도 됩니다.</p>
      <div class="row"><select id="sg"><option value="0">정하지 않음</option>${range().map(n => `<option value="${n}" ${n === mine ? 'selected' : ''}>${n}모둠</option>`).join('')}</select><button class="btn" id="ok">정하기</button><button class="btn line" data-x>취소</button></div>`);
    $('#ok', d).onclick = () => { mine = +$('#sg', d).value; store.set('maean.council.grp', mine || ''); d.close(); board.seen = 0; tab = 'board'; draw(); };
  }

  function members(n) {
    const sel = (B.members[n] || '').split(/[,\n]+/).map(x => x.trim()).filter(Boolean), names = B.names || [];
    const d = dlg(`<h2>${n}모둠 참여 선생님</h2><p class="muted">이름을 눌러 넣고, 다시 누르면 뺍니다. 명단에 없는 분은 찾기 칸에 적고 Enter를 누르세요.</p>
      <div class="picked" id="pk"></div><input class="txt" id="q" placeholder="이름 찾기 (성만 적어도 됩니다)" autocomplete="off"><div class="names-pick" id="nl"></div>
      <div class="row"><button class="btn" id="sv">저장하기</button><button type="button" class="btn line" data-x>닫기</button></div><p class="err"></p>`, 'wide');
    const q = $('#q', d);
    const drawSel = () => { $('#pk', d).innerHTML = sel.length ? sel.map(x => `<button type="button" class="nm on" data-n="${esc(x)}">${esc(x)} ×</button>`).join('') : '<span class="muted">아직 넣은 분이 없습니다.</span>'; bind(); };
    const drawList = () => { const k = q.value.trim(); $('#nl', d).innerHTML = names.filter(x => !k || x.includes(k)).map(x => `<button type="button" class="nm ${sel.includes(x) ? 'on' : ''}" data-n="${esc(x)}">${esc(x)}</button>`).join('') || '<span class="muted">찾는 이름이 없습니다. Enter를 누르면 그대로 넣습니다.</span>'; bind(); };
    const toggle = x => { const i = sel.indexOf(x); i >= 0 ? sel.splice(i, 1) : sel.push(x); drawSel(); drawList(); };
    function bind() { $$('[data-n]', d).forEach(b => b.onclick = () => toggle(b.dataset.n)); }
    q.oninput = drawList; q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const x = q.value.trim(); if (x && !sel.includes(x)) { sel.push(x); q.value = ''; drawSel(); drawList(); } } };
    drawSel(); drawList();
    $('#sv', d).onclick = async () => { try { const m = sel.join(', '); await call('mc_members', { no: n, members: m }); B.members[n] = m; d.close(); draw(); } catch (x) { $('.err', d).textContent = x.message; } };
  }
  function qr() {
    const tc = store.get('maean.council.code') || store.get('maean.council.tcode');
    const d = dlg(`<h2>휴대폰으로 들어오기</h2><p>휴대폰 카메라로 아래 그림을 찍으면 기록판이 열립니다. 입장 코드는 따로 적지 않아도 됩니다.</p>
      ${tc ? '' : '<p class="muted">관리자 화면에서는 선생님 입장 코드를 알 수 없습니다. 입장 코드를 한 번 적어 주세요.</p><div class="row"><input class="txt" id="tc" placeholder="선생님 입장 코드" autocomplete="off"><button class="btn" id="mk">QR 만들기</button></div>'}
      <div id="qrc" class="qrc"></div><p class="muted small center" id="qu"></p>
      <ol class="steps"><li>자기 모둠 칸에서 <b>+ 기록하기</b>를 누르고 토의한 주제를 고릅니다.</li><li><b>카메라로 찍기</b>로 결과지를 찍고 <b>저장하기</b>를 누릅니다.</li><li>노트북에서 그 기록을 열어 <b>고치기 → 사진에서 글자 읽어 채우기</b>로 내용을 다듬습니다.</li></ol>
      <div class="row"><button class="btn line" data-x>닫기</button></div>`, 'wide');
    const make = c => {
      const url = `${location.origin}${location.pathname}#c=${encodeURIComponent(c)}`;
      const go = () => { try { const q = qrcode(0, 'M'); q.addData(url); q.make(); $('#qrc', d).innerHTML = q.createSvgTag({ cellSize: 8, margin: 3, scalable: true }); } catch (e) { $('#qrc', d).textContent = url; } $('#qu', d).textContent = url.replace(/#c=.*/, ''); };
      if (window.qrcode) go(); else { const sc = document.createElement('script'); sc.src = 'assets/vendor/qrcode.js'; sc.onload = go; sc.onerror = () => $('#qrc', d).textContent = url; document.head.append(sc); }
    };
    if (tc) make(tc); else $('#mk', d).onclick = async () => { const c = $('#tc', d).value.trim(); if (!c) return; try { await API.call('mc_check', { code: c }); store.set('maean.council.tcode', c); $('#tc', d).closest('.row').remove(); make(c); } catch (x) { $('#qu', d).textContent = '입장 코드를 다시 확인해 주세요.'; } };
  }

  function view(p) {
    if (!p) return;
    const b = p.body || {}, t = T(p.topic);
    const d = dlg(`<div class="vhead" style="--h:${hue(p.topic)}"><span class="chip">${p.grp}모둠</span><h2>${esc(ptitle(p))}</h2>${t ? `<p class="muted">핵심 질문: ${esc(t.question)}</p>` : ''}</div>
      ${p.photos.length ? `<div class="thumbs big">${p.photos.map(f => `<button data-ph="${f.id}"><img src="${f.thumb}" alt="8절지 사진 크게 보기"></button>`).join('')}</div>` : ''}
      ${FIELDS.map(([k, l]) => b[k] ? `<h3>${l}</h3><p>${text(b[k])}</p>` : '').join('')}
      ${b.notes ? `<details><summary>포스트잇 의견 (${b.notes.split('\n').filter(Boolean).length}개)</summary><p>${text(b.notes)}</p></details>` : ''}
      <div class="row"><button class="btn" data-ed>고치기</button><button class="btn line" data-x>닫기</button><label class="mv">다른 모둠으로 옮기기 <select data-mv><option value="">모둠 고르기</option>${range().filter(n => n !== p.grp).map(n => `<option value="${n}">${n}모둠</option>`).join('')}</select></label><button class="link muted" data-del>삭제</button></div>`, 'wide');
    $$('[data-ph]', d).forEach(x => x.onclick = () => photo(x.dataset.ph));
    $('[data-mv]', d).onchange = e => { const g = +e.target.value; if (g) { d.close(); move(p, g); } };
    $('[data-ed]', d).onclick = () => { d.close(); edit(p); };
    $('[data-del]', d).onclick = async () => { if (!await sure('이 기록을 지울까요? 사진도 함께 지워집니다.', '지우기')) return; try { await call('mc_post_del', { id: p.id }); d.close(); refresh(); } catch (x) { note(x.message); } };
  }
  function zoom(src) {   // 사진 크게 보기: 누르면 원래 크기, 다시 누르면 화면에 맞춤
    const d = dlg(`<div class="zbox">${src ? '' : '<p class="muted">사진을 불러오는 중입니다.</p>'}</div><div class="row zrow"><span class="muted small">사진을 누르면 더 크게 볼 수 있습니다.</span><button class="btn line" data-x>닫기</button></div>`, 'zoom');
    const show = u => { $('.zbox', d).innerHTML = `<img src="${u}" alt="결과지 사진">`; const im = $('img', d); im.onclick = () => d.classList.toggle('actual'); };
    if (src) show(src);
    return { d, show };
  }
  async function photo(id) {
    const z = zoom('');
    try { z.show(await call('mc_photo', { id })); } catch (e) { $('.zbox', z.d).textContent = e.message; }
  }

  // 기록하기 --------------------------------------------------------------
  const blobUrl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const imgOf = src => new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = src; });
  async function decode(file) {   // <img>는 휴대폰 사진의 회전 정보(EXIF)를 반영해 그림
    const src = URL.createObjectURL(file);
    try { return await imgOf(src); } catch (e) { if (window.createImageBitmap) return await createImageBitmap(file, { imageOrientation: 'from-image' }); throw e; } finally { setTimeout(() => URL.revokeObjectURL(src), 1000); }
  }
  async function turn(src) {   // 시계 방향으로 90도 돌리기
    const im = await imgOf(src), [w, h] = sizeOf(im), c = document.createElement('canvas'); c.width = h; c.height = w;
    const g = c.getContext('2d'); g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, 0);
    const out = await imgOf(c.toDataURL('image/png')); c.width = c.height = 0;
    return { data: jpeg(out, 2000, .85), thumb: jpeg(out, 420, .72) };
  }
  const sizeOf = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];
  function jpeg(im, max, q) {
    const [w, h] = sizeOf(im), s = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const u = c.toDataURL('image/jpeg', q); c.width = c.height = 0; return u;
  }
  async function shrink(file) {   // 휴대폰에서 막 찍은 사진은 첫 읽기에 실패할 때가 있어 두 번 더 시도
    let last;
    for (let t = 0; t < 3; t++) {
      try {
        if (t) await new Promise(ok => setTimeout(ok, 700 * t));
        const im = await decode(file); const [w, h] = sizeOf(im); if (!w || !h) throw new Error('empty');
        let data = jpeg(im, 2000, .85); if (data.length > 3800000) data = jpeg(im, 1600, .8);
        const thumb = jpeg(im, 420, .72); if (im.close) im.close();
        if (data.length < 1000) throw new Error('empty');
        return { data, thumb };
      } catch (e) { last = e; }
    }
    throw last;
  }
  function edit(p) {
    const b = { ...(p.body || {}) }, photos = (p.photos || []).map(f => ({ ...f })), gone = [];
    const d = dlg(`<form class="ed"><h2>${p.id ? '기록 고치기' : '토의 결과 기록하기'}</h2>
      <div class="two"><label>모둠<select name="grp">${range().map(n => `<option ${n === p.grp ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>토의한 주제<select name="topic" required>${topicOpts(p.grp, p.topic)}</select></label></div>
      <label class="ft" hidden>자유 주제 제목<input class="txt" name="ftitle" maxlength="80" placeholder="토의한 주제를 짧게 적어 주세요" value="${esc(b.ftitle || '')}"></label>
      <p class="muted q" id="tq"></p>
      <fieldset><legend>1. 8절지 사진</legend><div class="thumbs" id="ph"></div>
        <div class="row">${touch ? '<label class="btn line small file">카메라로 찍기<input type="file" accept="image/*" capture="environment" hidden class="pf"></label>' : ''}<label class="btn line small file">${touch ? '사진 고르기' : '사진 올리기'}<input type="file" accept="image/*" multiple hidden class="pf"></label><button type="button" class="btn lamp small" id="ocr">사진에서 글자 읽어 채우기(선택)</button></div>
        <p class="muted small" id="om">8절지 전체가 보이게, 글씨가 읽힐 만큼 가까이 찍어 주세요.<br>글자 인식 기능은 편의를 위한 기능입니다. 직접 입력하셔도 됩니다. AI가 읽은 내용은 꼭 확인하고 고쳐 주세요.</p></fieldset>
      <fieldset><legend>2. 토의 결과 정리</legend>${FIELDS.map(([k, l, ph]) => `<label>${l}<textarea name="${k}" rows="3" placeholder="${esc(ph)}" maxlength="4000">${esc(b[k] || '')}</textarea></label>`).join('')}
        <label>포스트잇 의견 (한 줄에 하나)<textarea name="notes" rows="5" maxlength="12000">${esc(b.notes || '')}</textarea></label></fieldset>
      <div class="row"><button class="btn">저장하기</button><button type="button" class="btn line" data-x>취소</button></div><p class="err" role="alert"></p></form>`, 'wide');
    const f = $('form', d), tq = $('#tq', d), om = $('#om', d);
    const showQ = () => { $('.ft', d).hidden = f.topic.value !== FREE; const t = T(f.topic.value); tq.innerHTML = t ? `핵심 질문: ${esc(t.question)} <button type="button" class="link" id="seecard">카드 보기</button>` : ''; const s = $('#seecard', d); if (s) s.onclick = () => cardDlg(t); };
    f.topic.onchange = showQ; showQ();
    f.grp.onchange = () => { f.topic.innerHTML = topicOpts(+f.grp.value, f.topic.value); showQ(); };
    const full = async x => x.data || (x.data = await call('mc_photo', { id: x.id }));
    const drawPh = () => {
      $('#ph', d).innerHTML = photos.map((x, i) => `<span class="ph"><button type="button" class="zi" data-z="${i}" aria-label="사진 ${i + 1} 크게 보기"><img src="${x.thumb}" alt=""></button><button type="button" class="rm" data-rm="${i}" aria-label="사진 ${i + 1} 빼기">×</button><button type="button" class="rt" data-rt="${i}" aria-label="사진 ${i + 1} 돌리기" title="시계 방향으로 돌리기">↻</button></span>`).join('');
      $$('[data-rm]', d).forEach(x => x.onclick = () => { const [r] = photos.splice(+x.dataset.rm, 1); if (r.id) gone.push(r.id); drawPh(); });
      $$('[data-z]', d).forEach(x => x.onclick = async () => { const ph = photos[+x.dataset.z]; if (ph.data) return zoom(ph.data); const z = zoom(''); try { z.show(await full(ph)); } catch (e) { $('.zbox', z.d).textContent = e.message; } });
      $$('[data-rt]', d).forEach(x => x.onclick = async () => { const i = +x.dataset.rt, ph = photos[i]; x.disabled = true; try { const nw = await turn(await full(ph)); if (ph.id) gone.push(ph.id); photos[i] = nw; drawPh(); om.textContent = '사진을 돌렸습니다. 저장하면 돌린 사진으로 바뀝니다.'; } catch (e) { om.textContent = '사진을 돌리지 못했습니다.'; x.disabled = false; } });
    };
    drawPh();
    $$('.pf', d).forEach(inp => inp.onchange = async e => {
      const fs = [...e.target.files]; e.target.value = '';
      if (photos.length + fs.length > 6) return om.textContent = '사진은 6장까지 올릴 수 있습니다.';
      om.textContent = '사진을 줄이는 중입니다.';
      let bad = 0; for (const x of fs) { try { photos.push(await shrink(x)); } catch (x) { bad++; } }
      om.textContent = bad ? `사진 ${bad}장을 읽지 못했습니다. 잠시 뒤 다시 올려 주세요. (아이폰 HEIC 사진이면 카메라 설정에서 ‘호환성 우선’을 고르면 됩니다.)` : '사진을 넣었습니다. 휴대폰이면 이대로 저장하고, 노트북에서 글자 읽기를 해도 됩니다.';
      drawPh();
    });
    if (p.id) {   // 휴대폰에서 같은 기록에 사진을 더 올리면 열린 창에도 넣기
      fresh = () => { const q = (B.posts || []).find(x => x.id === p.id); if (!q) return; let n = 0; for (const f of q.photos || []) if (!photos.some(x => x.id === f.id) && !gone.includes(f.id)) { photos.push({ ...f }); n++; } if (n) { drawPh(); om.textContent = `휴대폰에서 올린 사진 ${n}장이 들어왔습니다.`; } };
      d.addEventListener('close', () => { fresh = null; });
    }
    $('#ocr', d).onclick = async e => {
      const btn = e.target; if (!photos.length) return om.textContent = '먼저 결과지 사진을 올려 주세요.';
      const tall = await Promise.all(photos.map(x => imgOf(x.thumb).then(m => m.naturalHeight > m.naturalWidth * 1.1, () => false)));
      if (tall.some(Boolean) && !await sure('세로로 누운 사진이 있습니다. 결과지는 가로이므로, 사진 오른쪽 아래 ↻ 버튼으로 바로 세운 뒤 읽으면 더 정확합니다. 그래도 지금 읽을까요?', '그대로 읽기')) return;
      btn.disabled = true; om.textContent = 'AI가 사진을 읽고 있습니다. 30초쯤 걸릴 수 있습니다.';
      try {
        const imgs = []; for (const x of photos) imgs.push(x.data || await call('mc_photo', { id: x.id }));
        const t = T(f.topic.value), r = await API.ai({ mode: 'ocr', code, topic: t ? `${t.title} / 핵심 질문: ${t.question}` : f.topic.value === FREE ? f.ftitle.value : '', images: imgs.slice(0, 4) });
        const put = (k, v) => { v = Array.isArray(v) ? v.join('\n') : String(v || '').trim(); if (!v) return 0; const el = f[k]; if (el.value.trim() && el.value.trim() !== v) el.value = el.value.trim() + '\n' + v; else el.value = v; return 1; };
        let n = ['agree', 'minor', 'cond', 'more', 'notes'].reduce((s, k) => s + put(k, r[k]), 0);
        if (!n && r.all) n = put('notes', r.all);   // 결과지 모양이 아니면 읽은 글을 포스트잇 칸에 모두 넣음
        om.textContent = n ? '사진에서 읽은 내용을 칸에 넣었습니다. 잘못 읽은 글자가 없는지 확인하고 고쳐 주세요.' : '사진에서 글자를 찾지 못했습니다. 더 가까이 다시 찍어 보세요.';
      } catch (x) { om.textContent = x.message; }
      btn.disabled = false;
    };
    f.onsubmit = async e => {
      e.preventDefault(); const err = $('.err', d), sb = $('button:not([type])', f);
      if (!f.topic.value) return err.textContent = '토의한 주제를 골라 주세요.';
      if (f.topic.value === FREE && !f.ftitle.value.trim()) { f.ftitle.focus(); return err.textContent = '자유 주제의 제목을 적어 주세요.'; }
      const body = {}; ['agree', 'minor', 'cond', 'more', 'notes'].forEach(k => { const v = f[k].value.trim(); if (v) body[k] = v; });
      if (f.topic.value === FREE) body.ftitle = f.ftitle.value.trim();
      sb.disabled = true; err.textContent = '저장하는 중입니다.';
      try {
        const id = await call('mc_post_save', { id: p.id || null, grp: +f.grp.value, topic: f.topic.value, body });
        for (const g of gone) await call('mc_photo_del', { id: g });
        const add = photos.filter(x => !x.id);
        for (let i = 0; i < add.length; i++) { err.textContent = `사진을 올리는 중입니다. (${i + 1}/${add.length})`; await call('mc_photo_add', { post: id, thumb: add[i].thumb, data: add[i].data }); }
        d.close(); await refresh();
      } catch (x) { err.textContent = x.message; sb.disabled = false; if (/지운 기록/.test(x.message)) { d.close(); refresh(); } }
    };
  }

  // 주제별 모아 보기 ---------------------------------------------------------
  function topic(v) {
    const free = B.posts.filter(p => p.topic === FREE).sort((a, b) => a.grp - b.grp);
    const sec = (key, title, q, ps) => `<section class="tsec" style="--h:${hue(key)}"><h2>${esc(title)} <span class="muted">${ps.length}개 기록</span></h2>${q ? `<p class="muted">핵심 질문: ${esc(q)}</p>` : ''}
        ${ps.length ? `<div class="tgrid">${ps.map(p => `<article class="tcard" data-post="${p.id}" tabindex="0"><h3>${p.grp}모둠 <span class="muted small">${esc(B.members[p.grp] || '')}</span></h3>${p.topic === FREE ? `<p class="ftt">${esc(p.body.ftitle || '')}</p>` : ''}${FIELDS.map(([k, l]) => p.body[k] ? `<h4>${l}</h4><p>${text(p.body[k])}</p>` : '').join('')}${p.photos.length ? `<div class="thumbs">${p.photos.map(f => `<img src="${f.thumb}" alt="결과지 사진">`).join('')}</div>` : ''}</article>`).join('')}</div>` : '<p class="muted">아직 이 주제를 기록한 모둠이 없습니다.</p>'}</section>`;
    const list = byTopic === FREE ? [] : (byTopic ? B.topics.filter(t => t.id === byTopic) : B.topics.filter(t => B.posts.some(p => p.topic === t.id)));
    v.innerHTML = `<div class="row tsel"><select id="ts"><option value="">모든 주제 (${B.posts.length}개 기록)</option>${B.topics.map(t => { const n = B.posts.filter(p => p.topic === t.id).length; return `<option value="${t.id}" ${t.id === byTopic ? 'selected' : ''}>${no(t)}. ${esc(t.title)} (${n})</option>`; }).join('')}<option value="${FREE}" ${byTopic === FREE ? 'selected' : ''}>자유 주제 (${free.length})</option></select><button class="btn line small" id="pr">인쇄하기</button></div>
      ${list.map(t => sec(t.id, `${no(t)}. ${t.title}`, t.question, B.posts.filter(p => p.topic === t.id).sort((a, b) => a.grp - b.grp))).join('')}
      ${(!byTopic && free.length) || byTopic === FREE ? sec(FREE, '자유 주제', '', free) : ''}
      ${!list.length && !free.length ? '<p class="muted">아직 기록이 없습니다.</p>' : ''}`;
    $('#ts').onchange = e => { byTopic = e.target.value; draw(); };
    $('#pr').onclick = () => print();
    bindPosts(v);
  }

  // 토의 카드 ---------------------------------------------------------------
  const cardHtml = t => `<article class="card-full"><p class="area">${esc(t.area || '')}</p><h2>${no(t)}. ${esc(t.title)}</h2><p class="kq"><b>핵심 질문</b> ${esc(t.question)}</p>${md(t.body)}</article>`;
  const cardDlg = t => { const d = dlg(cardHtml(t) + '<div class="row"><button class="btn line" data-x>닫기</button></div>', 'wide'); };
  function cards(v) {
    if (!cardSel || !T(cardSel)) cardSel = (B.topics[0] || {}).id || '';
    v.innerHTML = `<div class="row noprint"><button class="btn line small" id="pp">인쇄·PDF 저장</button><button class="btn line small" id="hw">한글 파일(hwpx)로 내려받기</button></div><div class="cards"><nav class="clist">${B.topics.map(t => `<button data-c="${t.id}" aria-current="${t.id === cardSel}"><b>${no(t)}</b> ${esc(t.title)}</button>`).join('')}</nav><div class="cbody">${T(cardSel) ? cardHtml(T(cardSel)) : '<p class="muted">토의 카드가 없습니다.</p>'}</div></div>`;
    $$('[data-c]', v).forEach(b => b.onclick = () => { cardSel = b.dataset.c; draw(); });
    $('#hw', v).onclick = e => cardFile(B.topics, e.target);
    $('#pp', v).onclick = async () => { try { await need(() => window.CardPdf, 'assets/cardpdf.js'); CardPdf.print(B.topics, { title: '2027학년도 교육과정 성찰 협의회 토의 카드' }); } catch (x) { note(x.message); } };
  }

  const need = (ok, src) => ok() ? Promise.resolve() : new Promise((y, n) => { const sc = document.createElement('script'); sc.src = src; sc.onload = y; sc.onerror = () => n(new Error('파일을 불러오지 못했습니다.')); document.head.append(sc); });
  async function cardFile(list, btn) {   // 토의 카드를 한글 파일로
    const was = btn.textContent; btn.disabled = true; btn.textContent = '만드는 중입니다.';
    try {
      await need(() => window.JSZip, 'assets/vendor/jszip.min.js'); await need(() => window.CardHwpx, 'assets/cardhwpx.js');
      const blob = await CardHwpx.make(list, { title: '2027학년도 교육과정 성찰 협의회 토의 카드', sub: '2026. 12. 23.(수) 14:00 · 도서관' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '2027학년도 교육과정 성찰 협의회 토의 카드.hwpx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (x) { note('한글 파일을 만들지 못했습니다. ' + x.message); }
    btn.disabled = false; btn.textContent = was;
  }

  // 보고 자료 --------------------------------------------------------------
  let pdfUrl = '', pdfAt = '';
  async function slides(v) {
    const f = (B.files || {}).slides;
    if (!f) return v.innerHTML = '<p class="muted cn-help">설문 결과 보고 자료가 아직 올라오지 않았습니다.</p>';
    v.innerHTML = `<div class="row"><span class="muted">${esc(f.name)}</span><a class="btn line small" id="nw" target="_blank" rel="noopener" hidden>새 창에서 크게 보기</a></div><p class="muted" id="sm">자료를 불러오는 중입니다.</p><iframe id="sf" title="설문 결과 보고 자료" hidden></iframe>`;
    try {
      if (!pdfUrl || pdfAt !== f.at) { const x = await call('mc_file', { k: 'slides' }); const bin = atob(x.data.split(',').pop()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); if (pdfUrl) URL.revokeObjectURL(pdfUrl); pdfUrl = URL.createObjectURL(new Blob([u], { type: x.mime || 'application/pdf' })); pdfAt = f.at; }
      if (tab !== 'slides') return;
      $('#sf').src = pdfUrl; $('#sf').hidden = false; $('#nw').href = pdfUrl; $('#nw').hidden = false; $('#sm').remove();
    } catch (e) { $('#sm').textContent = e.message; }
  }

  // 관리 ------------------------------------------------------------------
  function adminTab(v) {
    const open = B.open === true || B.open === 'true';
    v.innerHTML = `<div class="adm-c">
      <section><h2>기록판 열기</h2><p>${open ? '<b>열려 있습니다.</b> 입장 코드가 든 주소로 선생님들이 들어올 수 있습니다.' : '<b>닫혀 있습니다.</b> 관리자만 볼 수 있습니다.'}</p>
        <div class="row"><button class="btn ${open ? 'line' : ''}" id="op">${open ? '닫기' : '열기'}</button></div>
        <p class="muted">선생님용 주소: 성찰 앱 주소의 <code>index.html</code> 자리에 <code>council.html</code>을 넣은 주소입니다. 예) .../reflection/council.html#c=입장코드</p></section>
      <section><h2>모둠 수</h2><div class="row"><select id="gn">${Array.from({ length: 20 }, (_, i) => i + 1).map(n => `<option ${n === B.groups ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="muted">모둠</span></div></section>
      <section><h2>모둠별 주제</h2><p class="muted">주제 번호를 쉼표로 적습니다. 예: 필수 <b>2, 9</b> · 추천 <b>1</b>. 모둠 칸 위와 ‘+ 기록하기’ 주제 목록에 먼저 보입니다.</p>
        <table class="plan-ed"><tr><th>모둠</th><th>필수 주제</th><th>추천 주제</th></tr>${range().map(n => { const { req, rec } = plan(n); return `<tr><td>${n}모둠</td><td><input class="txt" data-req="${n}" value="${req.map(no).join(', ')}"></td><td><input class="txt" data-rec="${n}" value="${rec.map(no).join(', ')}"></td></tr>`; }).join('')}</table>
        <div class="row"><button class="btn small" id="plsv">저장하기</button></div></section>
      <section><h2>토의 카드 바꾸기</h2><p class="muted">토의 카드 한글(hwpx) 파일을 올리면 카드를 읽어 토의 주제를 바꿉니다. 성찰 앱 관리자 화면의 토의 주제도 함께 바뀝니다. 바꾸기 전에 미리 보여 드립니다.</p>
        <label class="btn line small file">한글 파일 고르기<input type="file" accept=".hwpx" hidden id="hx"></label></section>
      <section><h2>설문 결과 보고 자료</h2><p class="muted">슬라이드를 PDF로 내보내 올려 주세요. (슬라이드 화면 오른쪽 위 Share › Export › PDF)</p>${B.files.slides ? `<p>지금 자료: ${esc(B.files.slides.name)}</p>` : ''}
        <div class="row"><label class="btn line small file">PDF 올리기<input type="file" accept="application/pdf" hidden id="sp"></label>${B.files.slides ? '<button class="link muted" id="sx">자료 내리기</button>' : ''}</div><p class="muted" id="spm"></p></section>
      <section><h2>토의 결과 내려받기</h2><div class="row"><button class="btn line small" id="ex1">주제별 정리 글 복사</button><button class="btn line small" id="ex2">엑셀용 파일(CSV)</button></div></section></div>`;
    $('#op').onclick = async () => { try { await call('mc_admin_set', { key: 'council_open', val: !open }); refresh(); } catch (e) { note(e.message); } };
    $('#plsv').onclick = async () => {
      const ids = v => v.split(/[,\s]+/).filter(Boolean).map(x => B.topics[+x - 1]).filter(Boolean).map(t => t.id), out = {};
      range().forEach(n => { const req = ids($(`[data-req="${n}"]`).value), rec = ids($(`[data-rec="${n}"]`).value); if (req.length || rec.length) out[n] = { req, rec }; });
      try { await call('mc_admin_set', { key: 'council_plan', val: out }); await refresh(); note('모둠별 주제를 저장했습니다.'); } catch (x) { note(x.message); }
    };
    $('#gn').onchange = async e => { try { await call('mc_admin_set', { key: 'council_groups', val: +e.target.value }); refresh(); } catch (x) { note(x.message); } };
    $('#hx').onchange = e => upCards(e.target.files[0]);
    $('#sp').onchange = async e => { const fl = e.target.files[0], m = $('#spm'); if (!fl) return; if (fl.size > 20e6) return m.textContent = '20MB보다 작은 PDF로 올려 주세요.'; m.textContent = '올리는 중입니다.'; try { await call('mc_admin_file', { k: 'slides', name: fl.name, mime: 'application/pdf', data: await blobUrl(fl) }); pdfAt = ''; await refresh(); } catch (x) { m.textContent = x.message; } };
    const sx = $('#sx'); if (sx) sx.onclick = async () => { if (!await sure('보고 자료를 내릴까요?', '내리기')) return; await call('mc_admin_file', { k: 'slides', name: '', mime: '', data: '' }); refresh(); };
    $('#ex1').onclick = async e => { const s = [...B.topics, { id: FREE, title: '자유 주제' }].map(t => { const ps = B.posts.filter(p => p.topic === t.id).sort((a, b) => a.grp - b.grp); return ps.length ? `## ${t.id === FREE ? '' : no(t) + '. '}${t.title}\n\n${ps.map(p => `### ${p.grp}모둠${B.members[p.grp] ? ` (${B.members[p.grp]})` : ''}${p.topic === FREE ? ` — ${p.body.ftitle || ''}` : ''}\n\n${FIELDS.map(([k, l]) => p.body[k] ? `**${l}**\n${p.body[k]}\n` : '').join('\n')}`).join('\n')}` : ''; }).filter(Boolean).join('\n\n---\n\n'); try { await navigator.clipboard.writeText(s); e.target.textContent = '복사했습니다'; } catch (x) { dlg(`<textarea style="min-height:300px;width:100%">${esc(s)}</textarea><div class="row"><button class="btn line" data-x>닫기</button></div>`, 'wide'); } };
    $('#ex2').onclick = () => { const q = s => '"' + String(s || '').replace(/"/g, '""') + '"', rows = [['주제 번호', '주제', '모둠', '참여', ...FIELDS.map(f => f[1]), '포스트잇 의견', '기록 시각'], ...B.posts.map(p => { const t = T(p.topic); return [t ? no(t) : '', t ? t.title : ptitle(p), p.grp, B.members[p.grp] || '', ...FIELDS.map(f => p.body[f[0]]), p.body.notes, new Date(p.at).toLocaleString('ko-KR')]; })]; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = '성찰협의회_토의결과.csv'; a.click(); };
  }
  async function upCards(file) {
    if (!file) return;
    try {
      if (!window.JSZip) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/vendor/jszip.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
      const { topics, warn } = await Cards.parse(await file.arrayBuffer());
      const old = (await call('mr_admin_all', {})).topics, { rows, hide } = Cards.plan(old, topics);
      const tag = { same: '그대로', renamed: '제목 바뀜', new: '새 주제' };
      const d = dlg(`<h2>토의 카드 ${rows.length}개를 읽었습니다</h2>${warn.length ? `<ul class="err">${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        <ol class="plan">${rows.map(r => `<li><b>${r.ord}. ${esc(r.title)}</b> <span class="tag ${r._was}">${tag[r._was]}</span>${r._was === 'renamed' ? `<br><span class="muted small">이전: ${esc(r._old)}</span>` : ''}<br><span class="muted small">${esc(r.area)} · 핵심 질문: ${esc(r.question || '(없음)')}</span></li>`).join('')}</ol>
        ${hide.length ? `<p>새 파일에 없는 주제 ${hide.length}개는 숨깁니다(지우지 않음): ${hide.map(h => esc(h.title)).join(', ')}</p>` : ''}
        <p class="muted">이미 기록된 토의 결과는 같은 주제에 그대로 남습니다.</p><div class="row"><button class="btn" data-y ${rows.length ? '' : 'disabled'}>이대로 바꾸기</button><button class="btn line" data-x>취소</button></div><p class="err"></p>`, 'wide');
      $('[data-y]', d).onclick = async () => { try { await call('mr_admin_put', { kind: 'topics', rows: [...rows.map(({ _was, _old, ...r }) => r), ...hide] }); d.close(); await refresh(); note(`토의 카드 ${rows.length}개로 바꿨습니다.`); } catch (x) { $('.err:last-child', d).textContent = x.message; } };
    } catch (e) { note('카드를 읽지 못했습니다. ' + e.message); }
  }

  window.addEventListener('hashchange', () => { if (location.hash === '#admin') admin(); });
  start().then(poll);
})();
