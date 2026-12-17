// 일기장 · 화면과 상관없는 계산 (test/core.test.js 로 확인)
(function (root) {
  const DAY = 86400000;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  // 새벽 4시 전은 전날
  function diaryDate(now) {
    const d = new Date(now.getTime());
    if (d.getHours() < 4) d.setDate(d.getDate() - 1);
    return iso(d);
  }

  const newestFirst = (a, b) => b.date.localeCompare(a.date) || String(b.made).localeCompare(String(a.made));

  // 지난 해들의 같은 날 ±3일. 같은 날이 먼저, 그다음 최신 순
  function memories(entries, today) {
    const [ty, tm, td] = today.split('-').map(Number);
    return entries.map((e) => {
      const [y, m, d] = e.date.split('-').map(Number);
      let gap = Infinity;
      for (let year = y - 1; year <= y + 1; year++) {
        if (year >= ty) continue; // 올해 무렵은 '지난 해'가 아니다
        const diff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(year, tm - 1, td)) / DAY);
        if (Math.abs(diff) < Math.abs(gap)) gap = diff;
      }
      return { e, gap };
    }).filter((x) => Math.abs(x.gap) <= 3)
      .sort((a, b) => (a.gap !== 0) - (b.gap !== 0) || newestFirst(a.e, b.e))
      .map((x) => x.e);
  }

  // 서버에서 받은 글 위에, 아직 못 보낸 글을 덮어 보여 준다
  function merge(server, pending) {
    const byId = {};
    server.forEach((e) => { byId[e.id] = e; });
    Object.values(pending).forEach((p) => {
      if (p.deleted) delete byId[p.id];
      else byId[p.id] = p;
    });
    return Object.values(byId).sort(newestFirst);
  }

  const same = (a, b) => a.date === b.date && a.body === b.body && a.line === b.line && a.source === b.source;

  // 보낸 것에 대한 답이 왔을 때 '못 보낸 글' 정리
  function settle(pending, sent, res) {
    const next = { ...pending };
    const now = next[sent.id];
    if (!now || now.deleted) {
      // 보내는 사이에 지웠으면, 지우기가 새 번호·새 글에도 가게 한다
      if (now && res.entry) {
        delete next[sent.id];
        next[res.entry.id] = { id: res.entry.id, deleted: true, rev: res.entry.rev };
      }
      return next;
    }
    delete next[sent.id];
    if (!same(now, sent)) next[res.entry.id] = { ...now, id: res.entry.id, rev: res.entry.rev };
    return next;
  }

  const api = { diaryDate, memories, merge, settle, newestFirst };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Core = api;
})(this);
