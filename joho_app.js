/* 情報の問題（自分用）。復習サイト（app.js）とは別のページ・別の記録。2026-12-21 */
(function () {
  const J = window.KOBETSU_JOHO; const app = document.getElementById('app');
  if (!J) { app.textContent = 'データが読みこめませんでした。ページを更新してください。'; return; }
  const KEY = 'kobetsu-joho:' + J.slug;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const save = st => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let ST = load(); ST.res = ST.res || {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = html => { app.innerHTML = html; window.scrollTo(0, 0); };
  const all = () => J.blocks.concat(J.others || []);
  const qkey = (b, q) => b.id + '/' + q.id;
  const last = (b, q) => { const a = ST.res[qkey(b, q)]; return a && a.length ? a[a.length - 1] : null; };
  const okCount = b => b.questions.filter(q => last(b, q) === true).length;
  const tried = b => b.questions.filter(q => last(b, q) !== null).length;
  const css = `<style>
    :root{--c:#6a1b9a}
    .jb{background:#fff;border:1px solid var(--line);border-left:6px solid var(--c);border-radius:10px;padding:12px 14px;margin:10px 0}
    .jb h3{margin:0 0 4px;font-size:1.02rem}
    .jb .why{color:var(--mut);font-size:.84rem;margin:2px 0 8px}
    .jb .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .jb .prog{font-size:.88rem;color:var(--mut)}
    .jb button{padding:9px 18px}
    .bar{height:6px;background:#eee;border-radius:3px;overflow:hidden;margin:6px 0 2px}.bar i{display:block;height:100%;background:var(--c)}
    .note{background:#f6effa;border:1px solid #dcc6ea;border-radius:10px;padding:10px 12px;font-size:.88rem;line-height:1.7;margin:10px 0}
    .qt{font-size:1rem;line-height:1.75}
    .res{font-weight:700;margin:12px 0 4px}.res.ok{color:var(--ok)}.res.ng{color:var(--ng)}
    .src{color:var(--mut);font-size:.78rem;margin-top:6px}
    .opt:disabled{opacity:1;color:var(--ink)}
    h2.sec2{font-size:1rem;margin:20px 0 4px;color:var(--c)}
  </style>`;

  function card(b) {
    const n = b.questions.length, ok = okCount(b), tr = tried(b);
    const st = tr === 0 ? 'まだ解いていません' : `正解 ${ok} / ${n} 問` + (ok === n ? '　全問正解' : '');
    return `<div class="jb"><h3>${esc(b.title)}</h3>${b.why ? `<p class="why">${esc(b.why)}</p>` : ''}${b.paper ? `<p class="why" style="color:var(--c);font-weight:700">先に紙でインプット：${esc(b.paper)}</p>` : ''}
      <div class="bar"><i style="width:${Math.round(ok / n * 100)}%"></i></div>
      <div class="row"><span class="prog">${st}</span>
      <button class="pri" style="flex:0 0 auto" data-go="${esc(b.id)}">${tr === 0 ? '解く' : (ok === n ? 'もう一度' : '続きを解く')}</button></div></div>`;
  }
  function top() {
    const nAll = J.blocks.reduce((v, b) => v + b.questions.length, 0), nOk = J.blocks.reduce((v, b) => v + okCount(b), 0);
    h(`${css}<header><a class="back" href="index.html">← 復習サイトにもどる</a><h1>${esc(J.student)} の 情報の問題</h1>
      <p class="sum">正解 <b>${nOk}</b> / ${nAll} 問</p></header>
      <div class="note"><b>このページについて</b><br>
      ・${J.rounds ? esc(J.rounds) : '模試①②③'}の情報で落とした所から、${esc(J.student)}用に選んだ問題です。${J.order_note ? esc(J.order_note) : '<b>上にあるものほど、点につながりやすい分野</b>です。'}<br>
      ・「今日の復習」や冊子とは<b>別</b>です。数や時間には入りません。時間があるときに、好きな所から解いてください。<br>
      ・${J.paper_note ? esc(J.paper_note) : '冊子や問題用紙は要りません。'}プログラムと計算の問題は、紙に表を書きながら解くのがおすすめです。<br>
      ・まちがえた問題は、その分野の最後にもう一度出ます。</div>
      <h2 class="sec2">模試で落とした分野（上から順に）</h2>
      ${J.blocks.map(card).join('')}
      ${(J.others && J.others.length) ? `<details><summary>ほかの分野（模試では落としていない所。確認用）</summary>${J.others.map(card).join('')}</details>` : ''}
      <footer><span class="hint">プログラムの書き方は、大学入試センター「共通テスト用プログラム表記」に合わせています。作成 ${esc(J.made)}</span><br>
      <button class="lnk" id="jrst">このページの記録を消す</button></footer>`);
    app.querySelectorAll('[data-go]').forEach(el => el.onclick = () => start(all().find(b => b.id === el.dataset.go)));
    document.getElementById('jrst').onclick = () => { if (document.getElementById('jrst').dataset.sure) { ST = { res: {} }; save(ST); top(); } else { const e = document.getElementById('jrst'); e.dataset.sure = '1'; e.textContent = '本当に消す（もう一度押す）'; } };
  }
  function start(b) {
    // 未正解の問題を先に。全問正解なら全部をもう一度
    let qs = b.questions.filter(q => last(b, q) !== true); if (!qs.length) qs = b.questions.slice();
    run(b, qs, 0, [], 0);
  }
  function run(b, qs, i, wrong, round) {
    if (i >= qs.length) {
      if (wrong.length && round < 2) return h(`${css}<header><h1>${esc(b.title)}</h1></header><div class="today"><p class="big">まちがえた ${wrong.length} 問を、もう一度</p>
        <p>解説を思い出しながら解いてみましょう。</p><button class="pri wide" id="nx">はじめる</button></div>`), document.getElementById('nx').onclick = () => run(b, wrong, 0, [], round + 1);
      const ok = okCount(b), n = b.questions.length;
      h(`${css}<header><h1>${esc(b.title)}</h1></header><div class="today"><p class="big">${ok === n ? '全問正解。おつかれさま' : 'ここまで。おつかれさま'}</p>
        <p>この分野：正解 <b>${ok}</b> / ${n} 問</p><button class="pri wide" id="nx">分野の一覧にもどる</button></div>`);
      document.getElementById('nx').onclick = top; return;
    }
    const q = qs[i]; const isTf = q.type === 'tf';
    const opts = isTf ? ['正しい', 'まちがっている'] : q.choices;
    const correct = isTf ? (q.answer ? 0 : 1) : q.answer - 1;
    h(`${css}<header><a class="back" href="#" id="bk">← 分野の一覧</a><h1>${esc(b.title)}</h1><p class="sub">${round ? 'もう一度　' : ''}${i + 1} / ${qs.length} 問</p></header>
      <div class="today"><p class="qt">${esc(q.q)}</p>
      ${opts.map((c, k) => `<button class="opt" data-k="${k}">${esc(c)}</button>`).join('')}
      <div id="fb"></div></div>`);
    document.getElementById('bk').onclick = e => { e.preventDefault(); top(); };
    app.querySelectorAll('.opt').forEach(el => el.onclick = () => {
      const k = +el.dataset.k, ok = k === correct;
      app.querySelectorAll('.opt').forEach((o, kk) => { o.disabled = true; if (kk === correct) o.classList.add('ok'); else if (kk === k) o.classList.add('ng'); });
      const key = qkey(b, q); (ST.res[key] = ST.res[key] || []).push(ok); if (ST.res[key].length > 6) ST.res[key].shift(); save(ST);
      if (!ok) wrong.push(q);
      document.getElementById('fb').innerHTML = `<p class="res ${ok ? 'ok' : 'ng'}">${ok ? '正解' : 'ちがいます。正解は「' + esc(opts[correct]) + '」'}</p>
        <p class="exp">${esc(q.exp || '')}</p>${q.src ? `<p class="src">出典：${esc(q.src)}</p>` : ''}
        <button class="pri wide" id="nx">${i + 1 < qs.length ? '次の問題' : '終わり'}</button>`;
      document.getElementById('nx').onclick = () => run(b, qs, i + 1, wrong, round);
      document.getElementById('nx').scrollIntoView({ block: 'nearest' });
    });
  }
  top();
})();
