(function () {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], { esc } = U, app = $('#app');
  const store = { get(k) { try { return localStorage.getItem('maean.' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('maean.' + k, v); } catch (e) { } } };
  let code = store.get('code') || '', me = null, R = null, S = null, guest = '';
  const md1 = d => +d.slice(5, 7) + '.' + +d.slice(8, 10) + '.', rng = (d, e) => !e || e === d ? md1(d) : md1(d) + '-' + (e.slice(5, 7) === d.slice(5, 7) ? +e.slice(8, 10) + '.' : md1(e)), kdate = d => +d.slice(5, 7) + '월 ' + +d.slice(8, 10) + '일', fmt = n => Number(n).toLocaleString('ko-KR');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* 수채화 학교 위의 창문: 세로줄은 주, 층은 요일(위가 월요일). 좌표는 night.webp(900x400)에 맞춥니다 */
  const START = Date.UTC(2026, 2, 2), DAY = 864e5, WEEKS = 45;
  function windows(lit) {
    let s = ''; const j = (i, k) => (((i * 7919 + k * 104729) % 97) / 97 - .5) * 0;
    for (let w = 0; w < WEEKS; w++) for (let d = 0; d < 5; d++) {
      const iso = new Date(START + (w * 7 + d) * DAY).toISOString().slice(0, 10), v = lit[iso], x = 54 + w * 16.6 + (w >= 23 ? 64 : 0), y = 141 + d * 31.5, i = w * 5 + d, q = [x + j(i, 1), y + j(i, 2), x + 10.5 + j(i, 3), y + j(i, 4), x + 10.5 + j(i, 5), y + 20 + j(i, 6), x + j(i, 7), y + 20 + j(i, 8)].map(n => n.toFixed(1));
      s += `<g class="w"${v ? ` data-day="${iso}" tabindex="0" role="button" aria-label="${kdate(iso)} 자세히 보기" data-on="${v.length > 3 ? 3 : v.length > 1 ? 2 : 1}" data-tip="${esc(kdate(iso) + '\n' + v.slice(0, 4).join('\n') + (v.length > 4 ? '\n외 ' + (v.length - 4) + '가지' : ''))}"` : ''}>${v ? `<ellipse class="halo" cx="${x + 5.2}" cy="${y + 10}" rx="17" ry="21" fill="url(#halo)"/>` : ''}<path d="M${q[0]} ${q[1]}Q${x + 5.2} ${+q[1]} ${q[2]} ${q[3]}L${q[4]} ${q[5]}Q${x + 5.2} ${+q[5]} ${q[6]} ${q[7]}z"/></g>`;
    }
    return `<div class="nightart"><svg class="bld" viewBox="0 0 900 400" role="img" aria-label="한 해 동안 불이 켜진 학교 창문"><defs><radialGradient id="halo"><stop offset="0" stop-color="#ffcf7d" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf7d" stop-opacity="0"/></radialGradient></defs>${s}</svg></div>`;
  }
  function light(root) {
    const w = $$('.w[data-on]', root), n = w.length; w.forEach((e, i) => { const go = () => e.classList.add(['', 'on', 'on2', 'on3'][e.dataset.on]); calm ? go() : setTimeout(go, i / n * 3200); });
  }
  const tip = $('#tip');
  function showTip(e) { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t || (e.type === 'click' && t.dataset.day)) { tip.hidden = true; return; } tip.hidden = false; tip.innerText = t.dataset.tip; const r = t.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px'; }
  ['pointerover', 'click'].forEach(k => document.addEventListener(k, showTip)); addEventListener('scroll', () => tip.hidden = true, { passive: true });

  /* 입장 */
  function gate(err) {
    const h = location.hash.match(/^#c=(.+)/); me = R = null; guest = ''; if (h) { code = decodeURIComponent(h[1]); store.set('code', code); } if (h || /^#(me|write)$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    scrollTo(0, 0);
    if (!API.ready) { app.innerHTML = '<div class="gate"><div class="in"><h1>아직 연결 전입니다</h1><p>config.js에 Supabase 주소와 키를 넣으면 시작할 수 있습니다. 자세한 순서는 README.md에 있습니다.</p></div></div>'; return; }
    app.innerHTML = `<div class="gate"><div class="in"><h1>선생님의 2026년은<br>어떤 빛깔이었나요?</h1><p>이름을 적으면 봄부터 겨울까지, 선생님이 지나온 날들을 펼쳐 드립니다.</p>
      <form>${code ? '' : '<label>입장 코드<input name="code" autocomplete="off" required></label>'}<input name="name" aria-label="이름" placeholder="이름을 적어 주세요" autocomplete="name" required maxlength="20"><button class="btn">펼쳐 보기</button><p class="err" role="alert" ${err ? '' : 'hidden'}>${esc(err || '')}</p></form><div id="pick"></div></div></div>`;
    $('form').onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target, b = $('button', f), er = $('.err', f), name = f.name.value.trim(); if (f.code) code = f.code.value.trim(); b.disabled = true; er.hidden = true; $('#pick').innerHTML = '';
      try {
        const l = await API.call('mr_enter', { code, name }); store.set('code', code);
        if (l.length === 1) return await open(l[0].id);
        $('#pick').innerHTML = l.length ? `<div class="pick"><p>${esc(name)} 선생님이 ${l.length}분 계십니다. 어느 분이신가요?</p>${l.map(p => `<button data-id="${esc(p.id)}"><b>${esc(p.name)}</b>${esc(p.role)}<br>${esc(p.dept || '')}</button>`).join('')}</div>` : `<div class="pick"><p>명단에서 ‘${esc(name)}’을 찾지 못했습니다. 이름을 다시 확인해 주세요. 올해 명단에 없는 분은 학교의 한 해만 보고 작성할 수 있습니다.</p><button data-id=""><b>학교의 한 해 보고 작성하기</b></button></div>`;
        $$('#pick button').forEach(x => x.onclick = () => { guest = x.dataset.id ? '' : name; open(x.dataset.id || null).catch(e => { er.textContent = e.message; er.hidden = false; }); });
        $('#pick button').focus();
      } catch (e) { if (/코드/.test(e.message)) { code = ''; store.set('code', ''); gate(e.message); return; } er.textContent = e.message; er.hidden = false; } finally { b.disabled = false; }
    };
  }
  async function open(id) { R = await API.call('mr_recap', { code, pid: id }); R.daily = R.events.filter(e => e.src); R.events = R.events.filter(e => !e.src); me = R.person; S = Engine.summarize(R.docs); if (location.hash === '#me') route(); else location.hash = 'me'; }
  const office = () => me && me.grp === '행정실', team = () => me && ['행정실', '늘봄실'].includes(me.grp), title = () => !me ? `${esc(guest)} 선생님` : team() ? (me.grp === '늘봄실' ? '늘봄실 선생님들' : '행정실') : `${esc(me.name)} ${esc(me.call || '선생님')}`;
  const bar = (st = 1) => `<nav class="topbar"><span class="who"><b>${title()}</b>${me && !team() ? ` <span class="dep">${esc(me.dept)}</span>` : ''}</span><span class="steps">${[['me', '1 한 해 보기'], ['write', '2 생각 남기기']].map(([h, t], i) => i + 1 === st ? `<b aria-current="step">${t}</b>` : `<a href="#${h}">${st === 3 ? '✓ ' + t.slice(2) : t}</a>`).join('')}</span><button class="link" data-exit>이름 다시 입력</button></nav>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-exit]')) location.hash = ''; });

  /* AI 도우미. 이름은 보내지 않습니다 */
  const gHead = () => me ? +((me.role.match(/(\d)학년부장/) || [])[1] || 0) : 0, dHead = () => !!me && /부장/.test(me.role) && !gHead();
  /* 사업 목록: 문서를 사업 단위로 묶어 접었다 펼 수 있게 */
  const pjRow = p => `<details class="pj"><summary><span class="nm">${esc(p.name)}</span><span class="pd">${rng(p.from, p.to)}</span><span class="pn">${p.n}건</span>${p.stages.map(x => `<i>${x}</i>`).join('')}</summary><ul>${p.items.map(x => `<li><time>${md1(x.d)}</time>${x.m === 'P' ? '<b>기안</b>' : x.m === 'E' ? '<b class="e">안내</b>' : '<b class="r">접수</b>'}${esc(x.t)}</li>`).join('')}</ul></details>`;
  function workList(docs, duties, opt = {}) {
    const all = Engine.projects(docs), mine = all.filter(p => p.P), got = all.filter(p => !p.P);
    let h = mine.length ? Engine.byDuty(mine, duties).map(g => `<div class="duty"><h3>${esc(g.duty)}</h3>${g.list.map(pjRow).join('')}</div>`).join('') : `<p class="lead">${opt.none || '직접 기안한 문서는 없었습니다.'}</p>`;
    if (got.length && !opt.noGot) h += `<details class="got"><summary>받아 본 공문 ${got.reduce((a, p) => a + p.n, 0)}건, ${got.length}가지</summary><p class="after">담당자로 받은 공문입니다. 직접 추진한 일과 나눠 두었습니다.</p>${got.map(pjRow).join('')}</details>`;
    return h;
  }
  /* 교육활동 안내(일일)에서 찾은 일: 담당자 태그(p:아이디), 학년(g5), 반(c5-3) */
  const dailyOf = f => (R.daily || []).filter(f), myDaily = () => me ? dailyOf(e => e.w.includes('p:' + me.id)) : [], gradeDaily = g => dailyOf(e => e.w.some(t => t === 'g' + g || t.startsWith('c' + g + '-')));
  const dAgg = (l, g) => Engine.projects(l.map(e => ({ d: e.d, t: e.t, m: 'E', w: e.w }))).map(p => { const cs = new Set(); p.items.forEach(x => x.w.forEach(t => g && t.startsWith('c' + g + '-') && cs.add(t.slice(1)))); return { ...p, days: new Set(p.items.map(x => x.d)).size, cls: [...cs].sort() }; }).sort((a, b) => b.days - a.days || (a.from < b.from ? -1 : 1));
  const dRow = p => `<details class="pj"><summary><span class="nm">${esc(p.name)}</span><span class="pd">${rng(p.from, p.to)}</span><span class="pn">${p.days}일${p.cls.length ? `, ${p.cls.length}개 반` : ''}</span></summary><ul>${p.items.map(x => `<li><time>${md1(x.d)}</time><b class="e">안내</b>${esc(x.t)}${x.w.filter(t => /^c\d-/.test(t)).length ? ` <small>(${x.w.filter(t => /^c\d-/.test(t)).map(t => t.slice(1)).join(', ')})</small>` : ''}</li>`).join('')}</ul></details>`;
  const noun = x => String(x).trim().replace(/[.。]+$/, '').replace(/([가-힣A-Za-z0-9)])\s*(?:함|임|됨)$/, '$1');
  const ai = (mode, x) => API.ai({ mode, code, pid: me ? me.id : null, ...x });

  const mine = e => me && e.d >= (me.since || '') && e.w.some(t => t !== 'all' && me.tags.includes(t));
  const common = e => e.w.includes('all');

  /* 되돌아보기 */
  function chart() {
    const M = Object.entries(S.months), max = Math.max(...M.map(([, v]) => v.P + v.R), 1), H = 190, bw = 24, st = 62; let s = '';
    M.forEach(([m, v], i) => {
      const x = i * st + 19, hp = v.P / max * H, hr = v.R / max * H, tot = v.P + v.R, y = H + 24, gap = hp && hr ? 2 : 0;
      const cap = (yy, h, c) => h > 0 ? `<path d="M${x} ${yy}v${-Math.max(h - 4, 0)}q0 ${-Math.min(4, h)} 4 ${-Math.min(4, h)}h${bw - 8}q4 0 4 ${Math.min(4, h)}v${Math.max(h - 4, 0)}z" fill="${c}"/>` : '';
      s += (hp ? (hr ? `<rect x="${x}" y="${y - hp}" width="${bw}" height="${hp}" fill="#5b95e6"/>` : cap(y, hp, '#5b95e6')) : '') + cap(y - hp - gap, Math.max(hr - gap, hr ? 1.5 : 0), '#ffb35c');
      s += `<text x="${x + bw / 2}" y="${y + 20}" text-anchor="middle">${m}월</text>` + (S.busy && S.busy.m == m ? `<text class="v" x="${x + bw / 2}" y="${y - hp - hr - 8}" text-anchor="middle">${tot}건</text>` : '') + `<rect x="${i * st}" y="0" width="${st}" height="${y + 26}" fill="transparent" data-tip="${m}월\n기안 ${v.P}건\n받은 공문 ${v.R}건"/>`;
    });
    return `<div class="chart"><div class="legend"><span><i style="background:#5b95e6"></i>기안한 문서</span><span><i style="background:#ffb35c"></i>받은 공문</span></div><svg viewBox="0 0 ${M.length * st} 244" role="img" aria-label="월별 문서 수">${s}<path d="M0 ${H + 24.5}H${M.length * st}" stroke="#9fb0c4"/></svg>
      <details class="data"><summary>표로 보기</summary><table><tr><th>월</th><th>기안</th><th>받은 공문</th></tr>${M.map(([m, v]) => `<tr><td>${m}월</td><td>${v.P}</td><td>${v.R}</td></tr>`).join('')}</table></details></div>`;
  }
  function litDays() {
    const L = {}, add = (d, t) => { const a = L[d] = L[d] || []; if (!a.includes(t)) a.push(t); };
    R.events.forEach(e => (common(e) && e.d >= (me && me.joined ? me.since : '') || mine(e)) && add(e.d, e.t));
    if (me) { const s = me.stats; s.lessons.forEach(l => add(l.d, '공개수업' + (l.s ? ' ' + l.s : ''))); (s.swim || []).forEach(d => add(d, '우리 반 생활수영')); (s.ib || []).forEach(d => add(d, 'IB 동학년 협의회')); (s.lead || []).forEach(d => add(d, 'IB 업무교사 협의회')); Object.entries(S.days).forEach(([d, n]) => add(d, '문서 ' + n + '건')); }
    return L;
  }
  function story() {
    const n = title(), off = office(), home = me && me.tags.includes('home'), L = litDays(), days = Object.keys(L).length, T = S.themes.slice(0, 12), mx = T[0] ? T[0][1] : 1, st = me ? me.stats : {}; let h = bar(1);
    const scene = (c, when, head, body) => h += `<section class="scene ${c}"><div class="in">${when ? `<p class="when">${when}</p>` : ''}<h2>${head}</h2>${body}</div></section>`, art = k => h += `<div class="band ${k}" aria-hidden="true"></div>`;
    const late = me && me.joined, mates = R.mates || [], dep = !me || off ? '' : me.grp === '늘봄실' ? `<p class="lead">올해 <b>늘봄실</b>에서 ${[me.name, ...(me.alias || [])].map(esc).join(', ')} 선생님이 함께했습니다.</p>` : `<p class="lead">${me.dept === '관리' ? '' : `올해 <b>${esc(me.dept)}</b>에서 ${mates.length ? mates.map(m => esc(m.name)).join(', ') + ' 선생님과 ' : ''}함께했습니다.`}</p>`;
    scene('s1', late || off ? '' : '3월 3일, 아침 8시 40분', late ? `${n},<br>${+me.since.slice(5, 7)}월에 우리 학교에<br>새 빛깔이 번졌습니다.` : off ? '행정실이 있어<br>학교의 하루가<br>멈추지 않았습니다.' : `${n},<br>우리의 봄은<br>그렇게 시작되었지요.`,
      me ? `<p class="lead">${off ? '교실에 불이 켜지고, 급식이 나오고, 아이들이 버스에 오르기까지. 그 뒤에는 늘 행정실의 손길이 있었습니다.' : `${esc(me.role)}. ${esc(me.note || (home ? '아이들이 책을 펴는 8시 40분, 교실에는 선생님이 있었습니다.' : '아이들이 책을 펴는 8시 40분, 학교의 하루는 선생님이 있어 시작되었습니다.'))}`}</p>${dep}${me.duties.length ? `<ul class="duties">${me.duties.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}` : '<p class="lead">올해 우리 학교가 지나온 날들을 함께 보시겠어요?</p>');
    if (S.total || R.intake) {
      const f = off ? null : S.first, o = st.office;
      scene('s2', '', off ? '보이지 않는 곳의 일들' : S.total >= 30 ? '책상 위에 쌓인 시간' : '조용히 챙긴 일들', (f ? `<p class="lead">${kdate(f.d)}, ‘${esc(f.t)}’. 선생님의 이름으로 남은 올해의 첫 기록 가운데 하나입니다.</p>` : '') +
        (o ? `<div class="two"><div><b>${fmt(o.pay)}</b><span>교육활동을 위한 지출 서류</span></div><div><b>${fmt(o.in)}</b><span>수입과 반환 서류</span></div><div><b>${fmt(S.got)}</b><span>담당자로 받은 공문</span></div></div><p class="after">지출과 수입 서류는 12월 8일까지 센 것입니다.</p>` : S.total < 8 && R.intake <= 20 ? '' : `<div class="two">${R.intake > 20 ? `<div><b>${fmt(R.intake)}</b><span>학교로 온 공문을 접수</span></div>` : ''}<div><b>${fmt(S.made)}</b><span>직접 기안한 문서</span></div><div><b>${fmt(S.got)}</b><span>담당자로 받은 공문</span></div></div>`) +
        (S.total >= 8 ? `<p class="lead">가장 바빴던 달은 ${S.busy.m}월이었습니다. 한 달 동안 ${fmt(S.busy.n)}건이 ${off ? '행정실을' : '선생님을'} 거쳐 갔습니다.</p>` + chart() : '<p class="lead">문서로 남지 않은 일이 훨씬 많았던 한 해였습니다.</p>') + (st.inherit ? `<p class="lead">앞서 맡은 선생님이 챙긴 문서 ${st.inherit}건에 이어, 선생님이 이 일을 이어 주셨습니다.</p>` : ''));
    }
    art('summer');
    if (T.length >= 2) scene('s3', '', off ? '행정실이 뒷받침한 일들' : '한 해를 물들인 말들', `<p class="lead">문서 제목에서 가장 자주 만난 주제는 ‘${esc(T[0][0])}’, 그다음은 ‘${esc(T[1][0])}’입니다.</p><ul class="words">${T.map(([w, c], i) => `<li class="${i < 3 ? 'dab d' + i : ''}" style="font-size:${Math.round(19 + 33 * Math.sqrt(c / mx))}px;font-weight:${c > mx * .4 ? 700 : 400}">${esc(w)}</li>`).join('')}</ul><p class="after">글자가 클수록 자주 다룬 주제입니다. 직접 기안한 문서를 두 배로 셌습니다.</p>`);
    if (me && !off && (S.total || myDaily().length)) scene('sw', '올해 한 일, 빠짐없이', '나의 분장 업무', `<p class="lead">직접 기안한 문서를 사업별로 묶어 분장 업무 아래에 나눠 두었습니다. 사업 이름을 누르면 그 사업의 문서가 날짜순으로 펼쳐집니다.</p>${workList(R.docs, me.duties)}${myDaily().length ? `<div class="duty"><h3>교육활동 안내에 실린 담당 일</h3><p class="after">공문에는 없어도 매일 아침 교육활동 안내에 실린 일 가운데, 맡은 업무와 이름이 맞는 것을 모았습니다.</p>${dAgg(myDaily()).map(dRow).join('')}</div>` : ''}<p class="after">문서 제목과 교육활동 안내로 묶은 것이라 실제 사업 단위와 조금 다를 수 있습니다. 제목을 가린 문서는 넣지 않았습니다.</p>`);
    if (dHead() && (R.team || []).length) scene('sd', '부서 전체 보기', `${esc(me.dept)}의 한 해`, `<p class="lead">부서 선생님들이 맡은 업무와, 업무마다 기안한 사업입니다. 부서 성찰 자료를 정리할 때 빠진 사업이 없는지 살펴보세요.</p>${R.team.map(t => { const pj = Engine.projects(t.docs).filter(p => p.P); return `<details class="mem"><summary><b>${esc((t.duties || [])[0] || t.role)}</b> <span>${esc(t.name)}</span><span class="pn">사업 ${pj.length}가지</span></summary>${pj.length ? pj.map(pjRow).join('') : '<p class="after">직접 기안한 문서가 없습니다.</p>'}</details>`; }).join('')}`);
    if (gHead()) { const g = gHead(), mine = e => e.w.some(t => t === 'g' + g || t.startsWith('c' + g + '-')); let gm = ''; for (let m = 3; m <= 12; m++) { const ev = R.events.filter(e => +e.d.slice(5, 7) === m && mine(e)); if (ev.length) gm += `<li><b>${m}월</b><ul>${ev.map(e => { const cs = e.w.filter(t => t.startsWith('c' + g + '-')).map(t => t.slice(1)); return `<li><time>${rng(e.d, e.e)}</time><span>${esc(e.t)}${cs.length && !e.w.includes('g' + g) ? ` <small>(${cs.join(', ')})</small>` : ''}</span></li>`; }).join('')}</ul></li>`; }
      const ga = dAgg(gradeDaily(g), g);
      if (gm || ga.length) scene('sg', '학년 전체 보기', `${g}학년의 한 해`, `<p class="lead">교육활동 안내에 실린 ${g}학년 행사와 체험학습입니다. 학년 교육과정 성찰을 쓸 때 참고하세요.</p>${gm ? `<ol class="months">${gm}</ol>` : ''}${ga.length ? `<div class="duty"><h3>날마다 안내된 학년 교육활동</h3><p class="after">생활수영, 협의회, 검사처럼 여러 날에 걸쳐 반별로 이어진 일입니다. 이름을 누르면 날짜와 반이 펼쳐집니다.</p>${ga.map(dRow).join('')}</div>` : ''}`); }
    const facts = [];
    if (me) {
      st.lessons.forEach(l => facts.push([md1(l.d), `${l.c ? esc(l.c) + (/\d-\d/.test(l.c) ? '반에서 ' : '에서 ') : ''}${l.s ? esc(l.s) + ' ' : ''}수업을 동료에게 열어 보였습니다.`]));
      if ((st.ib || []).length) facts.push([st.ib.length + '번', '동학년 선생님들과 IB 협의회로 모이는 날이 있었습니다.']);
      if (st.lead) facts.push([st.lead.length + '번', 'IB 업무교사 협의회 자리가 있었습니다.']);
      if ((st.swim || []).length) facts.push([st.swim.length + '일', '우리 반 아이들이 물에 뛰어든 생활수영 날입니다.']);
    }
    if (facts.length) scene('s4', '', home ? '교실에서, 아이들과' : '수업으로 만난 날', `<ul class="facts">${facts.map(f => `<li><b>${f[0]}</b><span>${f[1]}</span></li>`).join('')}</ul><p class="after">매일 아침 교육활동 안내에 적힌 일정으로 세었습니다.</p>`);
    if (me && !off) {
      let o = ''; for (let m = 3; m <= 12; m++) { const ev = R.events.filter(e => +e.d.slice(5, 7) === m && mine(e) && !e.w.every(t => t === 'home' || t === 'all')).slice(0, 5).map(e => [e.d, e.t, 1, e.e]), d = S.hl[m]; if (d) ev.push([d.d, d.t, 0]); if (ev.length) o += `<li><b>${m}월</b><ul>${ev.sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => `<li class="${x[2] ? 'mine' : ''}"><time>${rng(x[0], x[3])}</time><span>${esc(x[1])}</span></li>`).join('')}</ul></li>`; }
      if (o) scene('s5', '', '달마다 남은 장면', `<p class="lead">굵은 글씨는 아이들, 동료들과 함께한 일정이고 나머지는 선생님이 쓴 문서입니다.</p><ol class="months">${o}</ol>`);
    }
    art('autumn');
    const tot = Object.values(R.months || {}).reduce((a, b) => a + b, 0), sc = R.school || {}; let om = '';
    for (let m = 3; m <= 12; m++) { const ev = R.events.filter(e => +e.d.slice(5, 7) === m && common(e)); if (ev.length) om += `<li><b>${m}월</b><ul>${ev.map(e => `<li><time>${rng(e.d, e.e)}</time><span>${esc(e.t)}</span></li>`).join('')}</ul></li>`; }
    scene('s6', '', '우리가 함께 그린 한 해', `<p class="lead">혼자였다면 하지 못했을 일들입니다.</p><ul class="facts"><li><b>${fmt(sc.lessons || 0)}번</b><span>공개수업(좋은수업, 동료장학)으로 서로에게 교실 문을 열었습니다.</span></li><li><b>${fmt(sc.swim || 0)}번</b><span>학급별로 아이들과 생활수영을 다녀왔습니다.</span></li><li><b>${fmt(sc.ib || 0)}번</b><span>학년마다 IB 동학년 협의회로 모였습니다.</span></li><li><b>${fmt(tot)}건</b><span>학교 이름으로 문서가 오갔습니다.</span></li></ul><ol class="months">${om}</ol>`);
    const ASK = off ? ['올해 행정실이 가장 바빴던 때는 언제였나요?', '어떤 교육활동을 가장 많이 뒷받침했나요?', '올해를 한 문장으로 정리해 주세요'] : ['올해 나는 어떤 일에 마음을 많이 썼나요?', '1학기와 2학기는 어떻게 달랐나요?', '올해의 나에게 한마디 해 주세요'];
    scene('s8', '', '나의 올해에게 물어보기', `<p class="lead">${off ? '행정실' : '선생님'}의 기록을 읽은 AI가 대답합니다. 눌러서 묻거나 직접 적어 보세요.</p><div class="chips">${ASK.map(q => `<button type="button" class="chip" data-q>${q}</button>`).join('')}</div><div class="chat" aria-live="polite"></div><form class="askf"><input class="txt" maxlength="300" aria-label="질문" placeholder="예: 5월에는 무슨 일이 있었나요?"><button class="btn small">물어보기</button></form><p class="after">질문을 입력하여도 AI에게 선생님의 개인 정보를 보내지 않습니다. 역할과 업무, 일정, 문서 제목만 가지고 답변하므로 AI의 답은 틀릴 수 있습니다.</p>`);
    h += `<div class="dusk" aria-hidden="true"></div><section class="scene s7"><div class="in"><h2>${days}일, ${off ? '행정실이' : me ? '선생님이' : '학교가'} 켠 불빛입니다.</h2><p class="lead">${off ? '서류와 행사가 있던 날마다 창문에 불을 켰습니다. 그 불빛 덕분에 아이들의 하루가 환했습니다.' : me ? '문서와 수업, 행사와 협의회가 있던 날마다 창문에 불을 켰습니다. 기록되지 않은 날의 불빛은 아이들이 기억할 거예요.' : '학교에 큰 행사가 있던 날마다 창문에 불을 켰습니다.'}</p><p class="lg">세로줄 하나가 한 주, 맨 위층이 월요일입니다. 불 켜진 창문을 누르면 그날 있었던 일과 문서가 아래에 펼쳐집니다.</p><div class="go"><button class="btn lamp" data-go>내년을 위한 생각 남기기</button><button class="link" data-top>처음부터 다시 보기</button></div></div>${windows(L)}<div class="in"><div class="dayview" id="dv" aria-live="polite" hidden></div></div><div class="last in"><h2>여기까지가 ${off ? '행정실' : me ? '선생님' : '우리 학교'}의 2026년입니다.</h2><p class="lead">이제 2027년을 위한 생각을 남겨 주세요.</p><button class="btn lamp big" data-go>내년을 위한 생각 남기기</button></div></section><div class="cue"><button class="btn" data-down><span>${off ? '행정실의 한 해 보기' : me ? '나의 한 해 보기' : '학교의 한 해 보기'}</span><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 4v15M5.5 12.5L12 19l6.5-6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="link" data-go>건너뛰고 바로 작성하기</button></div>`;
    app.innerHTML = h; scrollTo(0, 0);
    const dv = $('#dv'), day = g => { const iso = g.dataset.day, ev = (L[iso] || []).filter(x => !/^문서 \d+건$/.test(x)), ds = (R.docs || []).filter(x => x.d === iso), open = ds.filter(x => x.t), hid = ds.length - open.length;
      $$('.w.sel').forEach(x => x.classList.remove('sel')); g.classList.add('sel'); tip.hidden = true; dv.hidden = false;
      dv.innerHTML = `<h3>${kdate(iso)} ${'일월화수목금토'[new Date(iso).getDay()]}요일</h3>${ev.length ? `<ul class="ev">${ev.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${ds.length ? `<p class="dn">${off ? '행정실' : '선생님'}을 거쳐 간 문서 ${ds.length}건</p><ul class="dl">${open.slice(0, 12).map(x => `<li><span>${x.m === 'P' ? '기안' : '접수'}</span>${esc(x.t)}</li>`).join('')}</ul>${open.length > 12 ? `<p class="dn">외 ${open.length - 12}건</p>` : ''}${hid ? `<p class="dn">제목을 가린 문서 ${hid}건</p>` : ''}` : ''}<button class="link" data-x>닫기</button>`;
      $('[data-x]', dv).onclick = () => { dv.hidden = true; g.classList.remove('sel'); g.focus(); };
      dv.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); };
    $$('.w[data-day]').forEach(g => { g.onclick = () => day(g); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); day(g); } }; });
    $$('[data-go]').forEach(b => b.onclick = () => location.hash = 'write'); $('[data-top]').onclick = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { light($('.s7')); o.disconnect(); } }, { threshold: .3 }).observe($('.s7 .bld'));
    // 아래쪽 안내 버튼: 스크롤하는 동안 숨고 멈추면 다시 나옵니다. 학교 불빛이 보이면 '생각 남기기'로 바뀝니다
    const cue = $('.cue'), cb = $('[data-down]'), cl = $('span', cb), skipL = $('.link', cue), TOP = () => $('.topbar').offsetHeight; let end = false, t = 0;
    const mode = () => { const top = scrollY < 120; cl.textContent = end ? '내년을 위한 생각 남기기' : top ? (off ? '행정실의 한 해 보기' : me ? '나의 한 해 보기' : '학교의 한 해 보기') : '계속 보기'; cb.classList.toggle('lamp', end); cue.classList.toggle('end', end); skipL.hidden = !top || end; };
    onscroll = () => { if (!cue.isConnected) return onscroll = null; if (!end) cue.classList.add('off'); clearTimeout(t); t = setTimeout(() => { mode(); cue.classList.remove('off'); }, 650); };
    new IntersectionObserver(e => { end = e[0].isIntersecting; mode(); cue.classList.remove('off'); }, { threshold: .35 }).observe($('.s7 .bld')); mode();
    new IntersectionObserver(e => cue.classList.toggle('gone', e[0].isIntersecting)).observe($('.last .btn'));
    cb.onclick = () => { if (end) return location.hash = 'write'; const y = scrollY + TOP() + 8, nx = $$('.scene,.dusk').map(e => e.getBoundingClientRect().top + scrollY).find(v => v > y + 30); scrollTo({ top: Math.min(nx ? nx - TOP() : 1e9, scrollY + innerHeight * .8), behavior: calm ? 'auto' : 'smooth' }); };
    const msgs = [], box = $('.chat'), inp = $('.askf input'); let busy = false;
    const ask = async q => {
      q = q.trim(); if (!q || busy) return; busy = true; inp.value = ''; msgs.push({ role: 'user', text: q });
      box.insertAdjacentHTML('beforeend', `<p class="q">${esc(q)}</p><p class="a">기록을 읽고 있습니다.</p>`); const a = box.lastElementChild;
      try { const t = await ai('chat', { messages: msgs }); a.textContent = t; msgs.push({ role: 'model', text: t }); } catch (e) { msgs.pop(); a.textContent = e.message; } busy = false;
    };
    $$('[data-q]').forEach(b => b.onclick = () => ask(b.textContent)); $('.askf').onsubmit = e => { e.preventDefault(); ask(inp.value); };
  }

  /* 작성 */
  function questions() {
    const q = { keep: '올해 아이들이나 동료가 가장 좋아했던 순간은 언제였나요?', change: '올해 ‘이건 꼭 이렇게 해야 하나?’ 싶었던 일이 있었나요?' }; if (!me) return q; if (office()) return { keep: '올해 교무실과 손발이 잘 맞았던 일은 무엇이었나요?', change: `${S.busy.m}월에 서류가 ${fmt(S.busy.n)}건으로 가장 많았습니다. 미리 알려 주거나 시기를 나누면 좋을 일이 있을까요?` }; const s = me.stats;
    if (s.lessons.length > 1) q.keep = `공개수업을 ${s.lessons.length}번 하셨습니다. 준비한 만큼 남는 것이 있었던 쪽은 언제였나요?`;
    else if ((s.ib || []).length) q.keep = `IB 동학년 협의회가 ${s.ib.length}번 있었습니다. 어떤 협의가 수업에 실제로 도움이 되었나요?`;
    else if (S.themes[0]) q.keep = `‘${S.themes[0][0]}’ 일을 가장 자주 하셨습니다. 내년 담당자에게도 꼭 물려주고 싶은 방식이 있나요?`;
    if (S.busy && S.busy.n >= 12) q.change = `${S.busy.m}월에 문서가 ${S.busy.n}건으로 가장 많았습니다. 그때 겹친 일 가운데 옮기거나 줄일 수 있는 것이 있을까요?`;
    else if (S.got > 40) q.change = `공문을 ${S.got}건 받으셨습니다. 합치거나 덜어 낼 수 있는 일이 있을까요?`;
    else if ((s.swim || []).length) q.change = `생활수영, 체험학습, 협의회 가운데 내년에 시기나 방식을 바꾸면 좋을 것은 무엇인가요?`;
    return q;
  }
  async function write() {
    const key = me ? me.id : 'guest', uniq = a => [...new Set(a)];
    let token = store.get('token.' + key); if (!token) { token = [...crypto.getRandomValues(new Uint8Array(20))].map(x => x.toString(16).padStart(2, '0')).join(''); store.set('token.' + key, token); }
    let B = { word: '', promises: {}, keep: { items: [], text: '' }, change: { items: [], how: [], text: '' }, idea: '', ask: '', rows: {}, gnote: '' }, sent = false;
    try { const r = await API.call('mr_mine', { code, token }); if (r) { B = { ...B, ...r.body }; sent = true; } } catch (e) { }
    try { const d = JSON.parse(store.get('draft.' + key)); if (d) { B = { ...B, ...d }; } } catch (e) { }
    const ev = R.events.filter(e => mine(e) && !e.w.includes('home')).map(e => e.t.replace(/\(.*\)|, .*$/g, '').replace(/^\d학년 /, '').replace(/^\d학기 /, '')).filter(x => !/^(체육대회|서·논술형 평가)$/.test(x)), base = ['IB 동학년 협의회', '공개수업', '교육과정 공개의 날', '학년별 체육대회', '매안버스킹', '서·논술형 평가', '생활지도', '공문과 기안'];
    const items = office() ? me.chips : uniq([...(me ? me.duties.filter(x => !/부장$|학년 IB$|^학년/.test(x)).slice(0, 4) : []), ...uniq(ev).slice(0, 7), ...base]).slice(0, 17), Q = questions();
    const chips = (a, on, k) => `<div class="chips" data-k="${k}">${uniq([...a, ...on]).map(x => `<button type="button" class="chip" aria-pressed="${on.includes(x)}">${esc(x)}</button>`).join('')}</div>`, starts = (k, a) => `<div class="starts">${a.map(x => `<button type="button" class="link" data-start="${k}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`, ta = (k, v, p, l) => `<textarea data-t="${k}" maxlength="1500" aria-label="${l}" placeholder="${p}">${esc(v)}</textarea>`;
    const aid = k => `<div class="aid" data-aid="${k}"><button type="button" class="btn small ai q" data-m="questions"><i aria-hidden="true">✦</i>AI에게 질문 받기</button><button type="button" class="btn small ai d" data-m="draft"><i aria-hidden="true">✦</i>AI 문장 제안</button><div class="out" aria-live="polite"></div></div>`;
    /* 성찰 양식 칸: 학년부장은 학년 영역, 모두는 분장 업무 */
    const gh = gHead(), cls = me && (me.tags.find(t => /^c\d-\d$/.test(t)) || ''), pjs = me && !office() && !gh ? Engine.projects(R.docs).filter(p => p.P) : [], RW = [];
    const area = t => /건강검진|신체발달|구강|소변|정서행동|심폐소생/.test(t) ? 'g.life' : /생활수영|IB|UOI|탐구|협의회|수업|평가|교육과정|전학공|동아리|도서관|독서|진단|교과|창체|자율시간|헌법교육|에너지교육|경제교실|연계교육|SW|코딩|시수/.test(t) ? 'g.cur' : /체험|체육대회|버스킹|작가|만남|축제|행사|의 날|캠프|수학여행|야영|수련|나들이|견학|공연|대회|시장|장터|입학식|졸업|방학식|발표회|전시|공모전|플로깅|탐험|관람/.test(t) ? 'g.ev' : /예방|성교육|흡연|학교폭력|마약|도박|생명존중|자살|안전|상담|생활|인성|평화|관계|감수성|규칙|급식|위생/.test(t) ? 'g.life' : 'g.cur';
    const gAll = gh ? uniq([...R.events.filter(e => e.w.some(t => t === 'g' + gh || t.startsWith('c' + gh + '-'))).map(e => e.t.replace(/\(.*\)/g, '').trim()), ...dAgg(gradeDaily(gh), gh).map(p => p.name)]) : [];
    if (gh) [['g.cur', '교육과정 운영', 'IB 탐구 단원, 교과와 창체, 평가(서·논술형), 학교자율시간'], ['g.ev', '행사', '체험학습, 학년 행사, 학교 행사 참여'], ['g.life', '생활지도', '생활 습관, 교우 관계, 안전, 가정과의 소통']].forEach(([k, a, sub]) => RW.push({ k, a, sub, grp: 'grade', chips: gAll.filter(t => area(t) === k), other: gAll.filter(t => area(t) !== k) }));
    if (me && !office() && !gh) {   // 학년부장은 학년 성찰만 씀
      if (me.grp === '늘봄실') [['d.after', '방과후 프로그램'], ['d.care', '돌봄 프로그램']].forEach(([k, a]) => RW.push({ k, a, sub: '', grp: 'duty', chips: pjs.filter(p => (k === 'd.care') === /돌봄/.test(p.name)).map(p => p.name) }));
      else { const du = me.duties.filter(d => !/부장$|^학년|학년 IB$/.test(d)), head = gh ? '' : du[0] || me.role, sub = gh ? du : du.slice(1);
        if (head || sub.length) RW.push({ k: 'd.main', a: head || '맡은 업무', sub: sub.join(', '), grp: 'duty', chips: [...pjs.map(p => p.name), ...dAgg(myDaily()).map(p => p.name)] }); }
    }
    RW.forEach(r => { B.rows[r.k] = { a: r.a, r: '', b: '', ...(B.rows[r.k] || {}) }; B.rows[r.k].a = r.a; });
    const rowH = r => `<div class="frow" data-row="${r.k}"><h3>${esc(r.a)}</h3>${r.sub ? `<p class="sub">${esc(r.sub)}</p>` : ''}${r.chips.length ? `<details class="pjc"><summary>${r.grp === 'grade' ? `올해 학년 일정 가운데 ‘${esc(r.a)}’ ${uniq(r.chips).length}가지` : `올해 한 사업과 일정 ${uniq(r.chips).length}가지`} <span>누르면 리뷰 칸에 들어갑니다</span></summary><div class="chips">${uniq(r.chips).slice(0, 40).map(x => `<button type="button" class="chip ins">${esc(x)}</button>`).join('')}</div>${(r.other || []).length ? `<details class="pjo"><summary>다른 영역으로 나눈 일정 ${r.other.length}가지</summary><div class="chips">${r.other.map(x => `<button type="button" class="chip ins">${esc(x)}</button>`).join('')}</div></details>` : ''}</details>` : ''}
      <div class="rb"><label>2026 리뷰 (2학기 위주)<textarea data-r="${r.k}.r" maxlength="2000" placeholder="◾2학기에 한 일과 결과, 좋았던 점과 아쉬운 점">${esc(B.rows[r.k].r)}</textarea></label><label>2027 빌드업<textarea data-r="${r.k}.b" maxlength="2000" placeholder="◾내년에 이어 가거나 바꿀 점, 예정된 일">${esc(B.rows[r.k].b)}</textarea></label></div>
      <div class="aid" data-raid="${r.k}"><button type="button" class="btn small ai q" data-m="questions"><i aria-hidden="true">✦</i>AI에게 질문 받기</button><button type="button" class="btn small ai d" data-m="draft" data-w="r"><i aria-hidden="true">✦</i>리뷰 문장 제안</button><button type="button" class="btn small ai b" data-m="draft" data-w="b"><i aria-hidden="true">✦</i>빌드업 문장 제안</button><div class="out" aria-live="polite"></div></div></div>`;
    const gRows = RW.filter(r => r.grp === 'grade'), dRows = RW.filter(r => r.grp === 'duty');
    const formH = (gRows.length ? `<section class="form"><h2>${gh}학년 교육과정 운영 성찰하기</h2><p class="sub">동학년 선생님들과 나눈 이야기를 바탕으로 영역마다 올해 리뷰와 2027 빌드업을 적어 주세요. 건의·협의 사항은 아래 칸에 적습니다.</p><div class="peers" id="peerG"></div>${gRows.map(rowH).join('')}</section>` : '') +
      (dRows.length ? `<section class="form"><h2>${gh ? '맡은 업무 성찰하기' : me.grp === '늘봄실' ? '늘봄실 운영 성찰하기' : '나의 분장 업무 성찰하기'}</h2><p class="sub">${dHead() ? `부서 선생님들도 각자 맡은 업무를 적습니다. 부장님은 맡은 업무와 함께, 부서 전체의 건의·협의 사항을 아래 칸에 모아 주세요.` : '1학기 성찰 양식의 ‘업무’ 칸입니다. 한 일은 리뷰에, 내년에 이어 가거나 바꿀 점은 빌드업에 적어 주세요.'}</p>${dHead() ? '<div class="peers" id="peerD"></div>' : ''}${dRows.map(rowH).join('')}</section>` : '') +
      (cls && !gh ? `<section><h2>우리 학년 교육과정에 한마디</h2><p class="sub">선택입니다. 학년부장님이 쓰는 학년 성찰과 함께 모아 봅니다.</p>${ta('gnote', B.gnote, '◾예: 탐구 단원 산출물 전시를 학년 공동으로 운영하면 좋겠음', '우리 학년 교육과정에 한마디')}</section>` : '');
    const HOW = ['시기 옮기기', '횟수 줄이기', '합치기', '없애기', '방식 바꾸기', '지원 늘리기'];
    app.innerHTML = bar(2) + `<div class="write in"><button class="link" id="back">되돌아보기로 돌아가기</button><h1>내년을 위한 생각 남기기</h1><p class="sub"><b class="em">글은 쓸 내용이 있는 곳에만 쓰셔도 됩니다. 빈칸이 있어도 제출할 수 있습니다.</b><br>문장은 되도록 개조식으로 작성해주세요. AI 도움을 받아도 개인 정보는 보내지 않습니다.</p>
      ${formH}${me && me.promises.length ? `<section><h2>${office() ? '7월의 부탁, 어떻게 되었나요?' : '7월에 했던 약속, 어떻게 되었나요?'}</h2><p class="sub">${office() ? '7월 협의회에서 선생님들이 행정실에 부탁한 일입니다.' : '1학기 성찰 때 우리 학년과 부서가 적은 2학기 계획입니다.'}</p>${me.promises.map(p => `<div class="prom"><p>${esc(p)}</p><div class="chips" data-p="${esc(p)}">${['해냈어요', '하는 중', '내년으로'].map(x => `<button type="button" class="chip" aria-pressed="${B.promises[p] === x}">${x}</button>`).join('')}</div></div>`).join('')}</section>` : ''}
      <section><h2>내년을 위해 함께 이야기하고 싶은 것</h2><p class="sub">적어 주신 내용으로 12월 23일 협의회의 이야깃거리를 만듭니다.</p>${ta('idea', B.idea, '◾예: 전 교직원이 함께 지키는 생활교육 약속', '함께 이야기하고 싶은 것')}${aid('idea')}</section>
      <section><h2>${gh ? `${gh}학년 건의·협의 사항` : dHead() ? `${esc(me.dept)} 건의·협의 사항` : '건의하거나 협의할 일'}</h2><p class="sub">시설, 예산, 부서 협조처럼 바로 전하고 싶은 내용을 적어 주세요.</p>${ta('ask', B.ask, '◾예: 2층 복도 방충망 설치 요청', '건의·협의 사항')}</section>
      <section><h2>올해를 한 단어 또는 한 문장으로 남긴다면?</h2><input class="txt" data-t="word" maxlength="200" aria-label="올해를 한 단어 또는 한 문장으로" value="${esc(B.word)}"></section></div>
      <div class="sendbar"><div class="in"><p id="stat" role="status">${sent ? '이미 제출했습니다. 고쳐서 다시 제출할 수 있습니다.' : '쓰던 내용은 이 기기에 저장됩니다.'}</p><button class="btn" id="send" ${R.open ? '' : 'disabled'}>${sent ? '다시 제출하기' : '제출하기'}</button></div></div>`;
    scrollTo(0, 0); const stat = $('#stat'), past = R.deadline && new Date(Date.now() + 324e5).toISOString().slice(0, 10) > R.deadline; if (!R.open) stat.textContent = '제출 기간이 끝났습니다.'; else if (past) stat.textContent = '마감일이 지났습니다. 지금 제출하면 23일 협의회에 반영되지 못할 수 있습니다.'; else if (R.deadline) stat.textContent += ` ${kdate(R.deadline)}까지 제출해 주세요.`;
    const save = () => store.set('draft.' + key, JSON.stringify(B)), set = (k, v) => { const i = k.indexOf('.'); if (i < 0) B[k] = v; else B[k.slice(0, i)][k.slice(i + 1)] = v; save(); };
    $('#back').onclick = () => location.hash = 'me';
    $$('[data-aid] [data-m]').forEach(b => b.onclick = async () => {
      const w = b.parentElement, k = w.dataset.aid, out = $('.out', w), t = $(`[data-t="${k === 'idea' ? 'idea' : k + '.text'}"]`), bs = $$('[data-m]', w), part = k === 'idea' ? { items: [...B.keep.items, ...B.change.items] } : B[k];
      bs.forEach(x => x.disabled = true); out.innerHTML = '<p class="sub">생각하고 있습니다.</p>';
      try {
        const l = await ai(b.dataset.m, { area: k, picks: part.items, how: k === 'change' ? B.change.how : [], text: t.value }), q = b.dataset.m === 'questions';
        out.innerHTML = q ? `<ul class="qs">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="sub">누르면 글에 들어갑니다. 내 말로 고쳐 쓰세요.</p>${l.map(x => `<button type="button" class="sug">${esc(noun(x))}</button>`).join('')}`;
        $$('.sug', out).forEach(x => x.onclick = () => { t.value = (t.value.replace(/◾\s*$/, '').trimEnd() ? t.value.replace(/◾\s*$/, '').trimEnd() + '\n' : '') + '◾' + x.textContent.replace(/^[-•·◾▪■\s]+/, ''); set(t.dataset.t, t.value); x.remove(); t.focus(); });
      } catch (e) { out.innerHTML = `<p class="err">${esc(e.message)}</p>`; } bs.forEach(x => x.disabled = false);
    });
    $$('[data-t]').forEach(e => e.oninput = () => set(e.dataset.t, e.value));
    /* 학년부장: 학년 담임들의 한마디, 업무부장: 부서 선생님들의 업무 성찰 (참고용, 접어 둠) */
    if (me && (gh || dHead())) API.call('mr_peers', { code, pid: me.id }).then(P => {
      const ln = t => esc(t || '').replace(/\n/g, '<br>'), g = $('#peerG'), d = $('#peerD');
      if (g && P.notes) g.innerHTML = P.notes.length ? `<details class="peer"><summary>학년 선생님들이 남긴 한마디 ${P.notes.length}개 보기</summary><ul>${P.notes.map(n => `<li><b>${esc((n.cls || '').slice(1))} ${esc(n.name)}</b><div>${ln(n.text)}</div></li>`).join('')}</ul></details>` : '<p class="after">아직 학년 선생님들이 남긴 한마디가 없습니다. 담임 선생님들이 ‘우리 학년 교육과정에 한마디’에 쓰면 여기에 모입니다.</p>';
      if (d && P.members) { const done = P.members.filter(m => m.day).length;
        d.innerHTML = `<details class="peer"><summary>부서 선생님들의 성찰 보기 <span>제출 ${done}/${P.members.length}명</span></summary><p class="after">부서 성찰 자료를 정리할 때 참고하세요. 각 선생님이 마지막으로 낸 내용입니다.</p>${P.members.map(m => !m.day ? `<div class="mem none"><b>${esc(m.duty || m.role)}</b> ${esc(m.name)} <span class="pn">아직 제출 전</span></div>` : `<details class="mem"><summary><b>${esc(m.duty || m.role)}</b> ${esc(m.name)} <span class="pn">${m.day ? md1(m.day) + ' 제출' : '아직 제출 전'}</span></summary>${(m.rows || []).map(r => `<div class="pr"><h4>${esc(r.a)}</h4>${r.r ? `<p class="k">2026 리뷰</p><div>${ln(r.r)}</div>` : ''}${r.b ? `<p class="k">2027 빌드업</p><div>${ln(r.b)}</div>` : ''}</div>`).join('')}${m.ask ? `<div class="pr"><p class="k">건의·협의</p><div>${ln(m.ask)}</div></div>` : ''}${m.idea ? `<div class="pr"><p class="k">함께 이야기하고 싶은 것</p><div>${ln(m.idea)}</div></div>` : ''}${m.day && !(m.rows || []).length && !m.ask && !m.idea ? '<p class="after">업무 성찰 칸은 비어 있습니다.</p>' : ''}</details>`).join('')}</details>`; }
    }).catch(() => {});
    const setR = (t) => { const [a, b, w] = t.dataset.r.split('.'); B.rows[a + '.' + b][w] = t.value; save(); };
    $$('textarea').forEach(t => { t.addEventListener('focus', () => { if (!t.value) { t.value = '◾'; t.dispatchEvent(new Event('input')); } }); t.addEventListener('blur', () => { if (t.value.trim() === '◾') { t.value = ''; t.dispatchEvent(new Event('input')); } });
      t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); const p = t.selectionStart; t.setRangeText('\n◾', p, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); } }); });
    $$('[data-r]').forEach(t => t.oninput = () => setR(t));
    const put = (t, line) => { const v = t.value.replace(/◾\s*$/, '').trimEnd(); t.value = (v ? v + '\n' : '') + '◾' + line.replace(/^[-•·◾▪■\s]+/, ''); t.dataset.r ? setR(t) : set(t.dataset.t, t.value); };
    $$('.chip.ins').forEach(c => c.onclick = () => { const t = $('textarea[data-r$=".r"]', c.closest('.frow')); put(t, c.textContent); c.setAttribute('aria-pressed', true); t.focus(); });
    $$('[data-raid] [data-m]').forEach(b => b.onclick = async () => {
      const w = b.parentElement, k = w.dataset.raid, row = RW.find(r => r.k === k), out = $('.out', w), bs = $$('[data-m]', w), want = b.dataset.w || 'r', t = $(`[data-r="${k}.${want}"]`);
      bs.forEach(x => x.disabled = true); out.innerHTML = '<p class="sub">생각하고 있습니다.</p>';
      try {
        const l = await ai(b.dataset.m, { area: want === 'b' ? 'build' : 'review', row: row.a, sub: row.sub, kind: row.grp, items: uniq(row.chips).slice(0, 30), review: B.rows[k].r, build: B.rows[k].b, text: t.value }), q = b.dataset.m === 'questions';
        out.innerHTML = q ? `<ul class="qs">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="sub">누르면 ${want === 'b' ? '빌드업' : '리뷰'} 칸에 들어갑니다. 내 말로 고쳐 쓰세요.</p>${l.map(x => `<button type="button" class="sug">${esc(noun(x))}</button>`).join('')}`;
        $$('.sug', out).forEach(x => x.onclick = () => { put(t, x.textContent); x.remove(); t.focus(); });
      } catch (e) { out.innerHTML = `<p class="err">${esc(e.message)}</p>`; } bs.forEach(x => x.disabled = false);
    });
    $$('[data-start]').forEach(b => b.onclick = () => { const t = $(`[data-t="${b.dataset.start}"]`); t.value = (t.value ? t.value.trimEnd() + '\n' : '') + b.dataset.v; set(b.dataset.start, t.value); t.focus(); });
    $$('.chip:not(.ins)').forEach(c => c.onclick = () => {
      const g = c.parentElement, v = c.textContent, on = c.getAttribute('aria-pressed') !== 'true';
      if (g.dataset.p) { $$('.chip', g).forEach(x => x.setAttribute('aria-pressed', false)); if (on) B.promises[g.dataset.p] = v; else delete B.promises[g.dataset.p]; }
      else { const a = g.dataset.k === 'how' ? B.change.how : B[g.dataset.k].items; on ? a.push(v) : a.splice(a.indexOf(v), 1); if (g.dataset.k === 'change') $('.how').hidden = !a.length; }
      c.setAttribute('aria-pressed', on); save();
    });
    $('#send').onclick = async e => {
      const b = e.target, body = JSON.parse(JSON.stringify(B)); if (!body.change.items.length) body.change.how = []; const cl = v => String(v || '').split('\n').filter(x => x.replace(/[◾\s]/g, '')).join('\n'); Object.keys(body.rows).forEach(k => { if (!RW.some(r => r.k === k)) return delete body.rows[k]; body.rows[k].r = cl(body.rows[k].r); body.rows[k].b = cl(body.rows[k].b); }); ['ask', 'idea', 'gnote'].forEach(k => body[k] = cl(body[k])); body.keep.text = cl(body.keep.text); body.change.text = cl(body.change.text); if (gh) body.grade = gh;
      if (!(body.word.trim() || Object.keys(body.promises).length || body.idea.trim() || body.ask.trim() || body.gnote.trim() || Object.values(body.rows).some(r => r.r || r.b))) { stat.textContent = '하나만이라도 고르거나 적어 주세요.'; return; }
      b.disabled = true; stat.textContent = '제출하는 중입니다.';
      try { await API.call('mr_submit', { code, pid: me ? me.id : null, guest: guest || null, token, anon: false, body }); store.set('draft.' + key, ''); thanks(body.word.trim()); } catch (x) { stat.textContent = x.message; b.disabled = false; }
    };
  }
  function thanks(w) {
    app.innerHTML = bar(3) + `<div class="thanks"><div class="in">${w ? (w.length > 14 ? `<h1 class="long">‘${esc(w)}’</h1><p class="lead">그런 한 해였군요.</p>` : `<h1>‘${esc(w)}’,<br>그런 한 해였군요.</h1>`) : '<h1>잘 받았습니다.</h1>'}<p>제출했습니다. 남겨 주신 생각은 2027학년도 교육계획을 준비하는 데 쓰겠습니다. 올 한 해 정말 애쓰셨습니다.</p><p>12월 23일(수) 14시, 도서관에서 만나요.</p><button class="btn" id="ed">내 답 고치기</button> <button class="link" data-exit>처음으로</button></div></div>`; scrollTo(0, 0);
    $('#ed').onclick = write;
  }
const route = () => { tip.hidden = true; const h = location.hash; h === '#admin' ? Admin.start(app) : R && h === '#me' ? story() : R && h === '#write' ? write() : gate(); };
  addEventListener('hashchange', route); addEventListener('DOMContentLoaded', route);
})();
