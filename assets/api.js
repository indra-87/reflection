/* 서버 호출 */
(function () {
  const C = window.APP_CONFIG || {};
  const MSG = { LOGIN: '비밀번호를 입력해 주세요.', BAD_PIN: '비밀번호가 맞지 않습니다.', LOCKED: '비밀번호를 여러 번 틀려 잠시 막혔습니다. 10분 뒤에 다시 해 주세요. 하루 30번을 넘기면 다음 날 풀립니다.', BAD_CODE: '코드가 맞지 않습니다. 안내받은 코드를 다시 확인해 주세요.', CLOSED: '제출 기간이 끝났습니다. 담당 선생님께 문의해 주세요.', TOO_LONG: '내용이 너무 깁니다. 조금 줄여서 다시 제출해 주세요.', NO_PERSON: '명단에서 선생님 정보를 찾지 못했습니다. 이름부터 다시 입력해 주세요.' };
  async function remote(fn, args) {
    let r;
    try { r = await fetch(C.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: C.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); }
    catch (e) { throw new Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.'); }
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(MSG[j && j.message] || '요청을 처리하지 못했습니다. (' + ((j && j.message) || r.status) + ')');
    return j;
  }
  async function ai(args) {
    let r; try { r = await fetch(C.aiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); } catch (e) { throw new Error('AI에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); }
    const j = await r.json().catch(() => null); if (!r.ok || !j || !j.result) throw new Error((j && j.error) || 'AI가 지금 답하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); return j.result;
  }
  window.API = { ready: !!(C.supabaseUrl && C.supabaseKey), call: remote, ai, MSG };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 토의 카드 본문용 간단한 마크다운 (제목, 목록, 표, 굵게)
  function md(src) {
    let ls = String(src || '').split('\n');
    const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); let o = '', li = '';
    const end = () => { if (li) { o += '</' + li + '>'; li = ''; } };
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]; let m;
      if (/^\|/.test(l)) { end(); const t = []; while (i < ls.length && /^\|/.test(ls[i])) t.push(ls[i++]); i--; const c = r => r.replace(/^\||\|\s*$/g, '').split('|').map(x => inl(x.trim())); o += '<div class="tbl"><table><tr>' + c(t[0]).map(x => '<th>' + x + '</th>').join('') + '</tr>' + t.slice(2).map(r => '<tr>' + c(r).map(x => '<td>' + x + '</td>').join('') + '</tr>').join('') + '</table></div>'; }
      else if (m = l.match(/^#+\s+(.*)/)) { end(); o += '<h4>' + inl(m[1]) + '</h4>'; }
      else if (m = l.match(/^\s*(-|\d+\.)\s+(.*)/)) { const k = m[1] === '-' ? 'ul' : 'ol'; if (li !== k) { end(); o += '<' + k + '>'; li = k; } o += '<li>' + inl(m[2]) + '</li>'; }
      else if (l.trim()) { end(); o += '<p>' + inl(l) + '</p>'; }
    }
    end(); return o;
  }
  window.U = { esc, md };
})();
