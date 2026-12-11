/* 문서등록대장 분석 엔진 (관리자 화면의 CSV 추가와 초기 자료 생성이 같은 규칙을 씁니다) */
(function (root) {
  const THEMES = [
    ['IB 탐구', /\bIB|UOI|PYP|탐구단원|학습자상|바칼로레아|IBAP|POI|QIRA/],
    ['연구학교', /연구학교|수업 ?나눔의 날/], ['수업공개', /수업 ?공개|공개 ?수업|좋은수업|동료교원평가|수업참관|공개의 날/],
    ['서·논술형 평가', /서.?논술/], ['학생평가', /학업성적|학생평가|성취도|진단검사|평가문항/],
    ['기초학력', /기초학력|수해력|문해력|난독|학습종합클리닉|학습지원대상|튜터링|탄탄|토닥/],
    ['독서·도서관', /독서|도서관|도서 ?(구입|선정|폐기)|작가와의|그림책|책읽|책-잇기/], ['현장체험학습', /체험학습|생태체험|잡월드|수목원|빙상/],
    ['수학여행', /수학여행/], ['야영수련', /야영|수련활동|수련원/], ['생활수영', /생활수영|수영/], ['육상·대회', /육상|소년체육|체육대회|스포츠클럽|배드민턴/],
    ['체력·체육', /PAPS|건강체력|체육/], ['학생 건강', /건강검진|보건|감염병|심폐소생|응급|구강|소변검사|결핵|아토피|미세먼지/], ['성교육', /성교육|성희롱|양성평등/], ['흡연예방', /흡연|금연|마약/],
    ['급식', /급식|식재료|영양|식생활|위생/], ['마음건강·상담', /Wee|위\(Wee|상담|마음|정서|또래/], ['생활교육', /생활교육|생활지도|회복적|어울림|생명존중|공존교실|인성/],
    ['학교폭력 예방', /학교폭력/], ['안전교육', /안전|안심알리미|민방위|재난|대피|소방/], ['학생자치', /학생자치|학생회|학급임원|리더십|임원 ?선거|생활규정|미래도전/],
    ['학부모회', /학부모회|학부모 ?(교육|연수|동아리)|녹색어머니/], ['민주시민·계기교육', /민주시민|인권|독도|헌법|통일|계기교육|평화/],
    ['AI·디지털', /AI|디지털|SW|소프트웨어|에듀테크|코딩|정보교육|인공지능|2030교실|아이모두/], ['정보보안', /정보보안|개인정보|사이버/], ['스마트기기', /태블릿|스마트기기|PC|컴퓨터|전자칠판/],
    ['과학교육', /과학/], ['영재·발명', /영재|발명|창의력|창의융합/], ['생태환경', /환경|생태|탄소|기후|텃밭|업사이클|에너지|플로깅/], ['문화예술', /예술|미술|음악|뮤지컬|공연|국악|연극|합창/],
    ['외국어교육', /영어|원어민|외국어/], ['다문화', /다문화|이주배경|한국어/], ['마을연계', /마을|교육공동체/], ['동아리', /동아리/], ['진로', /진로/],
    ['교원연수', /직무연수|자율연수|연수 ?(과정|신청|안내|개설)|자격연수|특수분야/], ['전문적학습공동체', /전문적 ?학습 ?공동체|전학공/], ['연구대회', /연구대회|연구회/], ['컨설팅', /컨설팅|장학/],
    ['교육과정', /교육과정/], ['교과서', /교과서|교과용|지도서/], ['학교생활기록부', /생활기록부|학생부/], ['학적·전출입', /학적|전입|전출|취학|학업중단/], ['입학·졸업', /입학|졸업|신입생|예비소집/], ['교육복지', /복지|교육비|학생맞춤통합|다자녀|장학금|장학생/],
    ['특수·통합교육', /특수교육|통합교육|도움반|장애|개별화/], ['유·초 이음', /이음/], ['유치원', /유치원|유아|원아/], ['방과후학교', /방과후|자유수강권/], ['돌봄', /돌봄|늘봄/],
    ['홍보·정보공시', /정보공시|홈페이지|누리집|학교종이/], ['방송', /방송/], ['학습준비물', /학습준비물|학습자료|교재교구|교구/], ['봉사·나눔', /봉사|성금|모금|나눔장터|위문/],
    ['교직원 인사', /인사|발령|승급|전보|임용|채용|기간제|표창|포상|성과상여/], ['교권', /교권보호|교권 |교원단체|교원노조|민원/], ['예산', /예산|교부|정산|본예산/], ['시설', /시설|보수|공사|소모품/], ['국제교류', /국제|글로벌|교류/]
  ];
  // 화면에 제목을 올리지 않는 문서: 특정 학생·교직원의 사안이 드러나는 것만 가립니다 (예방교육, 매뉴얼, 제도 안내는 보여 줍니다). 건수에는 포함합니다.
  const PERSONAL = /\d+호\)|서면사과|출석정지|전학 ?조치|분리 ?지도 ?(결과|실시|조치)|특별교육 ?(이수 ?(결과|확인|통보)|실시 ?결과|대상)|학교폭력 ?사안 ?(\(|보고|처리 ?결과|조사|접수|발생|조치)|대책심의위원회 ?(개최|출석|결과)|조치 ?결정|아동학대 ?(의심|사례|발생|조사|사안)|아동학대 ?신고(?!의무)|수사 ?(협조|의뢰)|수사협조|사실 ?조회|인적 ?사항|병가|휴직 ?(신청|연장|발령|원)|산재\)? ?휴직|복직 ?(신청|원|발령|승인|통보)|복직에 따른|징계|관련자 ?처분|처분 ?요구|산업재해조사표|공제급여 ?결정|장기재직휴가 ?사용|담임 ?교체|민원 ?(처리|회신|답변)|소송|고소|고발|자살 ?(시도|사안|발생)|자해 ?(시도|사안|발생)|고위험군|유소견|교권 ?침해|교권보호위원회 ?(개최|결과|심의)|성비위|조의금|조모상|부고/,
    GENERAL = /매뉴얼|개정|입법예고|지침|규칙|시행령|예규|기능개선|의견 ?제출|지원기준|요령|자료집|연수|예방교육|신고의무자/,
    SENSITIVE = { test: t => PERSONAL.test(t) && !(GENERAL.test(t) && !/\d+호/.test(t)) };
  const COUNSEL = /Wee|위\(|위닥터|상담|마음|정서|또래|심리|샘-품|자문의|게임과몰입|중독|동반자|가족센터|가족관계|자해|[수슈]퍼비|관심군|멘토단|대안교|케어 프로그램|공동체 놀이|갈등|응급|애착|학급응집력|사과 및 감사|청소년 실태조사|청소년폭력|디딤센터|위기|이상심리|경계선 지능|정신건강|학생맞춤통합지원|특별교육|고위기/;
  const IBLEAD = /대면 컨설팅|대상 이해교육|IB|UOI|PYP|연구학교|탐구|바칼로레아|좋은수업|현장맞춤형|서·논술형|수업성장교실|수업나눔|사회분과|개정교육과정연구회|교내 (온라인 )?(직무 )?연수|현직연구원|교\(원\)장 역량강화/;

  function parseCSV(text) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
    return rows.filter(r => r.length > 1);
  }
  function decode(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, ''); }
    catch (e) { return new TextDecoder('euc-kr').decode(buf); }
  }
  const themesOf = t => THEMES.filter(x => x[1].test(t)).map(x => x[0]).slice(0, 3);
  const clean = t => t.replace(/^\s*(\[[^\]]*\]|\([^)]*수정[^)]*\))\s*/g, '').replace(/^(?!20\d\d\S*\s*[~∼\-–]\s*\d)20\d\d(학년도|년도|년)?\.?\s*/, '').replace(/\s+/g, ' ').trim();

  /* people: [{id,name,grp}] → 문서 한 건을 {k,d,m,p,i,t,w,a}로 줄입니다.
     k 고유키, d 날짜, m 생산(P)/접수(R), p 담당자 id(''=명단 밖, '?이름'=동명이인 미확정), i 접수한 교무행정사 id, t 제목(공개 가능한 생산 문서만), w 주제 */
  function toDocs(csvText, people) {
    const rows = parseCSV(csvText), h = rows[0].map(s => s.trim());
    const col = n => { const i = h.indexOf(n); if (i < 0) throw new Error('문서등록대장 형식이 아닙니다. "' + n + '" 열이 없습니다.'); return i; };
    const c = { no: col('문서번호'), kind: col('결재유형'), title: col('제목'), dr: col('기안(접수)자'), ap: col('결재권자'), dt: col('등록일자'), open: col('공개구분') };
    const by = {}; people.forEach(p => [p.name, ...(p.alias || [])].forEach(n => (by[n] = by[n] || []).push(p)));
    const pick = (name, title) => {
      const l = by[name]; if (!l) return ''; if (l.length === 1) return l[0].id;
      const cp = l.find(p => p.split === 'counsel'), ip = l.find(p => p.split === 'ib');
      if (cp && ip) { const a = COUNSEL.test(title), b = IBLEAD.test(title); if (a && !b) return cp.id; if (b && !a) return ip.id; if (a && b) return /Wee|위\(|상담|마음|정서|학교폭력/.test(title) ? cp.id : ip.id; }
      return '?' + name;
    };
    return rows.slice(1).filter(r => r[c.no] && /^\d{4}-/.test(r[c.dt])).map(r => {
      const title = r[c.title], made = r[c.kind] === '생산';
      const p = pick(made ? r[c.dr] : r[c.ap], title);
      const who = people.find(x => x.id === p), unsure = p[0] === '?';
      const hide = SENSITIVE.test(title);
      const intake = made ? '' : ((by[r[c.dr]] || [])[0] || {}).id || '';
      return { k: r[c.no].replace(/^.*-/, '') + '@' + r[c.dt].replace(/\D/g, ''), d: r[c.dt].slice(0, 10), m: made ? 'P' : 'R', p, i: intake,
        t: (unsure || (p && !hide)) ? clean(title).slice(0, 110) : '', w: p ? themesOf(title) : [] };
    });
  }

  /* 한 사람의 문서 목록 → 되돌아보기에 쓸 통계 */
  const FIN = /구입|지급|지출|품의|집행|요구|운영비|물품|수당|예산|계약/;
  function summarize(docs) {
    const months = {}; for (let m = 3; m <= 12; m++) months[m] = { P: 0, R: 0 };
    const w = {}, days = {};
    docs.forEach(x => { const m = +x.d.slice(5, 7); if (months[m]) months[m][x.m]++; days[x.d] = (days[x.d] || 0) + 1; x.w.forEach(k => w[k] = (w[k] || 0) + (x.m === 'P' ? 2 : 1)); });
    const made = docs.filter(x => x.m === 'P'), titled = made.filter(x => x.t).sort((a, b) => a.d < b.d ? -1 : 1);
    const score = x => (/계획/.test(x.t) ? 4 : 0) + (/결과|보고회|행사|공모전|캠프|대회|주간/.test(x.t) ? 2 : 0) - (FIN.test(x.t) ? 6 : 0) - (/수정|제출|변경|재안내/.test(x.t) ? 2 : 0);
    const hl = {}; titled.forEach(x => { const m = +x.d.slice(5, 7); if (score(x) >= 0 && (!hl[m] || score(x) > score(hl[m]))) hl[m] = x; });
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]);
    let busy = null; for (const m in months) { const n = months[m].P + months[m].R; if (n && (!busy || n > busy.n)) busy = { m: +m, n }; }
    return { total: docs.length, made: made.length, got: docs.length - made.length, months, themes: top, days, busy, first: titled.find(x => !FIN.test(x.t)) || titled[0] || null, hl };
  }

  /* 문서 제목 → 사업 이름. '계획', '결과 보고', '제출' 같은 꼬리를 떼고 같은 사업끼리 묶습니다. */
  const TW = '계획서?|결과(?: ?보고서?)?|보고서?|제출|신청서?|안내문?|알림|협조|요청|재요청|개최|구입|품의|집행|지급|요구|수정|변경|재안내|배부|배정|확인|협의|회신|조사|공고|선정|모집|참가|참여|등록|명단|현황|자료|일정|실적|점검|자체점검|심의|안건|서류|성립전|운영비|교재|물품|검토|통보|송부|발송|운영|실시|추진|시행|결과물',
    TAIL = new RegExp('(?:\\s+(?:및|관련|대상|에 ?대한|을 ?위한))?\\s+(?:' + TW + ')$'), TAIL2 = /(?:운영|실시)?(?:계획서?|결과보고서?|운영계획)$/;
  function pkey(t) {
    let k = String(t || '').replace(/\[[^\]]*\]|\([^)]*\)|「|」|『|』|‘|’|"|'/g, ' ').replace(/20\d\d(학년도|년도|년)?\.?/g, ' ').replace(/매안초등학교|매안초|매안유치원/g, ' ')
      .replace(/(제\s?\d+\s?회|\d+\s?차|[12]학기|상반기|하반기|\d+월|\d+분기|\d+\.\d+\.?)/g, ' ').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < 8; i++) { const n = k.replace(TAIL, '').trim(); if (n === k || n.length < 2) break; k = n; }
    return k.replace(/[·,\-–]+$/, '').trim();
  }
  const BI = new Map(), bi = s => BI.get(s) || (BI.size > 20000 && BI.clear(), BI.set(s, bi0(s)), BI.get(s)), bi0 = s => { s = s.replace(/\s/g, ''); const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
  const sim = (a, b) => { if (!a || !b) return 0; if (a === b) return 1; const A = a.replace(/\s/g, ''), B = b.replace(/\s/g, ''); if (Math.min(A.length, B.length) >= 4 && (A.includes(B) || B.includes(A))) return .9; const x = bi(a), y = bi(b); let n = 0; x.forEach(v => y.has(v) && n++); return n / Math.max(1, Math.min(x.size, y.size)) * (2 * n / (x.size + y.size + 1e-9) > .35 ? 1 : .6); };
  const STAGE = [['계획', /계획/], ['실시', /실시|운영|개최|시행/], ['결과', /결과|보고/], ['예산', /구입|품의|집행|지급|운영비|예산|요구/], ['신청', /신청|참가|공모|수요조사/]];
  function projects(docs) {
    // 같은 두 글자 조각이 하나도 없는 묶음은 닮음 점수가 0이므로, 조각을 함께 가진 묶음끼리만 비교합니다 (결과는 같고 훨씬 빠름)
    const C = [], idx = new Map(), add = (c, k) => bi(k).forEach(g => { let l = idx.get(g); if (!l) idx.set(g, l = new Set()); l.add(c); });
    docs.filter(x => x.t).slice().sort((a, b) => a.d < b.d ? -1 : 1).forEach(x => {
      const k = pkey(x.t) || x.t; let best = null, bs = 0; const cand = new Set();
      bi(k).forEach(g => (idx.get(g) || []).forEach(c => cand.add(c)));
      cand.forEach(c => { const v = Math.max(...c.keys.slice(-6).map(q => sim(q, k))); if (v > bs || (v === bs && v > 0 && c.i < best.i)) { bs = v; best = c; } });
      if (best && bs >= .62) { best.items.push(x); best.keys.push(k); add(best, k); } else { const c = { i: C.length, keys: [k], items: [x] }; C.push(c); add(c, k); }
    });
    return C.map(c => {
      const cnt = {}; c.keys.forEach(k => cnt[k] = (cnt[k] || 0) + 1);
      const name = Object.entries(cnt).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
      const P = c.items.filter(x => x.m === 'P').length, all = c.items.map(x => x.t).join(' ');
      return { name, from: c.items[0].d, to: c.items[c.items.length - 1].d, n: c.items.length, P, R: c.items.length - P, stages: STAGE.filter(s => s[1].test(all)).map(s => s[0]), items: c.items };
    }).sort((a, b) => (b.P > 0) - (a.P > 0) || b.n - a.n || (a.from < b.from ? -1 : 1));
  }
  /* 사업을 분장 업무 항목에 나눠 담기. 맞는 항목이 없으면 '그 밖의 일' */
  function byDuty(list, duties) {
    const items = (duties || []).filter(d => !/부장$/.test(d)), out = items.map(d => ({ duty: d, list: [] })), etc = { duty: '그 밖의 일', list: [] };
    const tw = d => new Set(themesOf(d));
    list.forEach(p => {
      const th = new Set(themesOf(p.name + ' ' + p.items.map(x => x.t).join(' '))); let b = -1, bs = 0;
      items.forEach((d, i) => { const v = sim(d, p.name) * 2 + [...tw(d)].filter(x => th.has(x)).length; if (v > bs) { bs = v; b = i; } });
      (bs >= .9 ? out[b] : etc).list.push(p);
    });
    return [...out, etc].filter(x => x.list.length);
  }
  root.Engine = { parseCSV, decode, toDocs, summarize, clean, themesOf, THEMES, pkey, projects, byDuty };
})(typeof window !== 'undefined' ? window : globalThis);
