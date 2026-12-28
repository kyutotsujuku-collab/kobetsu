/* 復習チェック（個別） — データは data.js の window.KOBETSU */
(function () {
  const D = window.KOBETSU;
  const KEY = 'kobetsu:' + D.slug;
  const COLORS = { '社会': '#e65100', '理科': '#2e7d32', '国語': '#b71c1c', '情報': '#6a1b9a', '数学': '#1565c0', '英語': '#b8860b' };
  const $ = (s, el) => (el || document).querySelector(s);
  const app = $('#app');

  // ---------- 記録 ----------
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  let ST = load();            // { sessions: [ {set, theme, date, results:{qid:bool}} ] }
  ST.sessions = ST.sessions || [];
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function themeStatus(set, th) {
    const ss = ST.sessions.filter(s => s.set === set.id && s.theme === th.id);
    const perfectDays = new Set(ss.filter(s => th.questions.every(q => s.results[q.id] === true)).map(s => s.date));
    const last = ss[ss.length - 1];
    const wrongNow = th.questions.filter(q => {
      const hist = ss.map(s => s.results[q.id]).filter(v => v !== undefined);
      return hist.length && hist[hist.length - 1] === false;
    });
    let level = 0, label = '未着手';
    if (perfectDays.size >= 2) { level = 3; label = '修得'; }
    else if (perfectDays.size === 1) { level = 2; label = 'あと1回（別の日に全問正解）'; }
    else if (ss.length) { level = 1; label = '学習中'; }
    return { level, label, tries: ss.length, last, wrongNow, perfectDays: perfectDays.size };
  }

  // ---------- 送信（任意：Googleフォーム） ----------
  // 段階（stage）：'none'＝未着手／'r3'＝新規を終え3日後の再チェック待ち／'r7'＝1週間後（または再確認）の再チェック待ち／'done'＝修得
  // 予定モードでないときは themeStatus から：'none'／'l1'＝学習中／'l2'＝あと1回／'done'＝修得
  function stageOf(set, th) {
    if (D.plan) { const s = (ST.th || {})[set.id + '/' + th.id]; return s ? s.stage : 'none'; }
    return ['none', 'l1', 'l2', 'done'][themeStatus(set, th).level];
  }
  function report(session, set, th) {
    try {
      const F = D.form; if (!F || !F.action) return;
      const correct = th.questions.filter(q => session.results[q.id] === true).length;
      const detail = th.questions.map(q => q.id + ':' + (session.results[q.id] === true ? 'o' : session.results[q.id] === false ? 'x' : '-')).join(' ');
      const fd = new FormData();
      if (F.entry) {           // 1項目に JSON をまとめて入れる形
        const state = {}; D.sets.forEach(s => s.themes.forEach(t => { state[s.id + '/' + t.id] = stageOf(s, t); }));
        const cur = D.plan && ST.th ? ST.th[set.id + '/' + th.id] : null;
        fd.append(F.entry, JSON.stringify({ v: 2, slug: D.slug, student: D.student, date: session.date, ts: new Date().toISOString(),
          set: set.id, exam: set.exam, subject: set.subject, theme: th.id, title: th.title, kind: session.kind || 'free',
          score: correct + '/' + th.questions.length, detail, stage: stageOf(set, th), due: cur && cur.due ? cur.due : null, state }));
      } else {
        if (!F.entries) return;
        const put = (k, v) => { if (F.entries[k]) fd.append(F.entries[k], v); };
        put('student', D.student); put('set', set.exam + ' ' + set.subject); put('theme', th.id + ' ' + th.title);
        put('score', correct + '/' + th.questions.length); put('date', session.date);
        put('detail', detail); put('status', themeStatus(set, th).label);
      }
      const p = fetch(F.action, { method: 'POST', mode: 'no-cors', body: fd }); if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  // ---------- 画面 ----------
  function h(html) { app.innerHTML = html; window.scrollTo(0, 0); }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CIRC = '①②③④⑤⑥⑦⑧⑨';

  function home() {
    let total = 0, done = 0;
    const cards = D.sets.map(set => {
      const col = COLORS[set.group] || '#455a64';
      const ths = set.themes.map(th => {
        total++; const s = themeStatus(set, th); if (s.level === 3) done++;
        return `<a class="theme lv${s.level}" href="#t/${set.id}/${th.id}">
          <span class="badge">${esc(s.label)}</span>
          <span class="ttl">${esc(th.title)}</span>
          <span class="meta">${th.questions.length}問${s.tries ? '・' + s.tries + '回' : ''}${s.wrongNow.length ? '・<b>×' + s.wrongNow.length + '</b>' : ''}</span></a>`;
      }).join('');
      return `<section class="set" style="--c:${col}"><h2>${esc(set.exam)}　${esc(set.subject)}<small>${esc(set.score || '')}</small></h2>${ths}</section>`;
    }).join('');
    h(`<header><h1>${esc(D.student)} の復習チェック</h1>
      <p class="sum">修得 <b>${done}</b> / ${total} テーマ　<span class="hint">「修得」＝別の日に2回、全問正解</span></p></header>
      ${cards}
      <footer><button class="lnk" id="exp">記録をコピー</button>　<button class="lnk" id="rst">記録を消す</button></footer>`);
    $('#exp').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(ST)); alert('コピーしました'); };
    $('#rst').onclick = () => { if (confirm('この端末の記録をすべて消します。よいですか？')) { ST = { sessions: [] }; save(ST); home(); } };
  }

  function find(setId, thId) {
    const set = D.sets.find(s => s.id === setId); const th = set && set.themes.find(t => t.id === thId); return { set, th };
  }

  function themePage(setId, thId) {
    const { set, th } = find(setId, thId); if (!th) return home();
    const s = themeStatus(set, th); const col = COLORS[set.group] || '#455a64';
    const hist = ST.sessions.filter(x => x.set === set.id && x.theme === th.id).slice(-5).reverse()
      .map(x => `<li>${x.date}　${th.questions.filter(q => x.results[q.id] === true).length}/${th.questions.length}</li>`).join('');
    h(`<header style="--c:${col}"><a class="back" href="#">← 一覧</a><h1>${esc(th.title)}</h1>
      <p class="sub">${esc(set.exam)} ${esc(set.subject)}　<span class="badge lv${s.level}">${esc(s.label)}</span></p></header>
      <div class="btns">
        <button class="pri" id="start">全部解く（${th.questions.length}問）</button>
        ${s.wrongNow.length ? `<button class="sec" id="wrong">前回×だけ（${s.wrongNow.length}問）</button>` : ''}
      </div>
      ${hist ? `<details><summary>これまでの結果</summary><ul class="hist">${hist}</ul></details>` : ''}
      ${th.keywords && th.keywords.length ? `<details><summary>必須キーワード</summary><ul>${th.keywords.map(k => '<li>' + esc(k) + '</li>').join('')}</ul></details>` : ''}
      ${th.points && th.points.length ? `<details><summary>共テで狙われるポイント</summary><ul>${th.points.map(k => '<li>' + esc(k) + '</li>').join('')}</ul></details>` : ''}
      ${th.source ? `<p class="src">${esc(th.source)}</p>` : ''}`);
    $('#start').onclick = () => quiz(set, th, th.questions);
    const w = $('#wrong'); if (w) w.onclick = () => quiz(set, th, s.wrongNow);
  }

  function quiz(set, th, qs, opt) {
    opt = opt || {};
    const col = COLORS[set.group] || '#455a64';
    const results = {}; const first = {}; let i = 0; let round = 1; let shown = false;
    let order = qs.slice(); tOn();
    const inputOf = q => q.input ? (Array.isArray(q.input) ? q.input : [q.input]) : null;
    function showInput(q) {
      h(`<header style="--c:${col}"><p class="kick">${esc(opt.label || '')}${round > 1 ? '　やり直し' : ''}</p><p class="sub">${esc(th.title)}　${i + 1} / ${order.length}</p></header>
        <div class="inp" style="--c:${col}"><p class="lab">インプット</p><ul>${inputOf(q).map(x => '<li>' + esc(x) + '</li>').join('')}</ul></div>
        <button class="pri wide" id="go" style="--c:${col}">覚えた。問題へ</button>`);
      $('#go').onclick = () => { shown = true; render(); };
    }
    function render() {
      if (i >= order.length) return finish();
      const q = order[i];
      if (opt.done && (opt.input || round > 1) && !shown && inputOf(q)) return showInput(q);
      let body = '';
      if (q.type === 'choice') body = q.choices.map((c, k) => `<button class="opt" data-k="${k + 1}">${CIRC[k]}　${esc(c)}</button>`).join('');
      else if (q.type === 'multi') body = q.choices.map((c, k) => `<button class="opt" data-k="${k + 1}">${CIRC[k]}　${esc(c)}</button>`).join('') + `<p class="hint">当てはまるものをすべて選んでから「決定」</p><button class="pri" id="dec">決定</button>`;
      else if (q.type === 'tf') body = `<button class="opt" data-k="true">○ 正しい</button><button class="opt" data-k="false">× 誤り</button>`;
      else body = `<div class="ans"><input id="txt" placeholder="答えを書く（省略可）" autocomplete="off"><button class="pri" id="show">答えを見る</button></div>`;
      h(`<header style="--c:${col}">${opt.done ? `<p class="kick">${esc(opt.label || '')}${round > 1 ? '　やり直し' : ''}</p>` : `<a class="back" href="#t/${set.id}/${th.id}">← やめる</a>`}<p class="sub">${esc(th.title)}　${i + 1} / ${order.length}</p></header>
        <div class="q">${opt.done && inputOf(q) ? '<p class="lab out">アウトプット</p>' : ''}<p class="qt"><span class="qid">${esc(q.id)}</span>${esc(q.q)}</p>${body}<div id="fb"></div></div>`);
      if (q.type === 'multi') {
        app.querySelectorAll('.opt').forEach(b => b.onclick = () => b.classList.toggle('sel'));
        $('#dec').onclick = () => { const sel = [...app.querySelectorAll('.opt.sel')].map(b => +b.dataset.k); $('#dec').disabled = true; multiJudge(q, sel); };
      } else app.querySelectorAll('.opt').forEach(b => b.onclick = () => judge(q, b.dataset.k));
      const sh = $('#show'); if (sh) sh.onclick = () => selfJudge(q);
    }
    function feedback(q, ok, chosen) {
      results[q.id] = ok; if (first[q.id] === undefined) first[q.id] = ok;
      let ansTxt = q.type === 'multi' ? q.answer.map(a => CIRC[a - 1] + '　' + q.choices[a - 1]).join('　／　') : q.type === 'choice' ? CIRC[q.answer - 1] + '　' + q.choices[q.answer - 1] : q.type === 'tf' ? (q.answer ? '○ 正しい' : '× 誤り') : q.answer;
      $('#fb').innerHTML = `<div class="res ${ok ? 'ok' : 'ng'}"><b>${ok ? '○ 正解' : '× 不正解'}</b>　正解：${esc(ansTxt)}</div>
        <p class="exp">${esc(q.exp || '')}</p>${q.src ? `<p class="src">出典：${esc(q.src)}</p>` : ''}
        <button class="pri" id="next">${i + 1 < order.length || opt.done ? '次へ' : '結果を見る'}</button>`;
      app.querySelectorAll('.opt').forEach(b => { b.disabled = true;
        if (q.type === 'multi') { const k = +b.dataset.k, inAns = q.answer.includes(k), inSel = b.classList.contains('sel'); if (inAns) b.classList.add('ok'); else if (inSel) b.classList.add('ng'); return; }
        if (String(b.dataset.k) === String(chosen)) b.classList.add(ok ? 'ok' : 'ng'); if (q.type !== 'text' && String(b.dataset.k) === String(q.answer)) b.classList.add('ok'); });
      $('#next').onclick = () => { i++; shown = false; render(); };
      $('#next').scrollIntoView({ block: 'nearest' });
    }
    function multiJudge(q, sel) { const a = q.answer.slice().sort().join(','), b = sel.slice().sort().join(','); feedback(q, a === b, null); }
    function judge(q, k) { const ok = String(k) === String(q.answer); feedback(q, ok, k); }
    function selfJudge(q) {
      const v = ($('#txt') || {}).value || '';
      $('#fb').innerHTML = `<div class="res"><b>正解：</b>${esc(q.answer)}${v ? '　／　あなた：' + esc(v) : ''}</div>
        <p class="exp">${esc(q.exp || '')}</p><p>自分の答えは…</p><div class="btns"><button class="pri" id="y">合っていた</button><button class="sec" id="n">違った</button></div>`;
      $('#show').disabled = true;
      $('#y').onclick = () => feedback(q, true, null); $('#n').onclick = () => feedback(q, false, null);
    }
    function finish() {
      if (opt.done && opt.noLoop) {
        h(`<header style="--c:${col}"><p class="kick">${esc(opt.label || '')}</p><h1>次は、まとめてアウトプット</h1><p class="sub">${esc(th.title)}</p></header>
          <p class="note">いま覚えた ${qs.length} 問を、インプットなしで続けて解きます。問題の順番と選択肢の並びは変わります。</p>
          <button class="pri wide" id="go" style="--c:${col}">はじめる</button>`);
        $('#go').onclick = () => opt.done(); return;
      }
      if (opt.done) {
        const wrong = order.filter(q => !results[q.id]);
        if (wrong.length && round < 4) {           // まちがえた問題は、その場でインプットからやり直す
          round++; order = wrong; i = 0; shown = false;
          h(`<header style="--c:${col}"><p class="kick">${esc(opt.label || '')}</p><h1>まちがえた ${wrong.length} 問をもう一度</h1><p class="sub">${esc(th.title)}</p></header>
            <p class="note">インプットを読み直してから、同じ問題にもう一度答えます。できるようになるまで続けます。</p>
            <button class="pri wide" id="go" style="--c:${col}">続ける</button>`);
          $('#go').onclick = () => render(); return;
        }
        const ses = { set: set.id, theme: th.id, date: today(), kind: opt.kind || '', results: {} };
        qs.forEach(q => { if (first[q.id] !== undefined) ses.results[q.id] = first[q.id]; });
        const n1 = qs.filter(q => first[q.id]).length; const perfect = n1 === qs.length;
        // 記録と段階の更新はここで確定させる（「次へ」を押さずに閉じても進み具合が残るように）→ 直後に送信
        tOff(); ST.sessions.push(ses); if (opt.commit) { try { opt.commit(perfect); } catch (e) {} } save(ST); report(ses, set, th);
        h(`<header style="--c:${col}"><p class="kick">${esc(opt.label || '')}</p><h1>${perfect ? '全問正解' : '1回目 ' + n1 + ' / ' + qs.length + ' → 最後は全部できた'}</h1><p class="sub">${esc(th.title)}</p></header>
          <ul class="list">${qs.map(q => `<li class="${first[q.id] ? 'ok' : 'ng'}"><b>${first[q.id] ? '○' : '×→○'}</b> ${esc(q.q)}</li>`).join('')}</ul>
          <p class="done">${esc(opt.after ? opt.after(perfect) : '')}</p>
          <button class="pri wide" id="nx" style="--c:${col}">次へ</button>`);
        $('#nx').onclick = () => opt.done(perfect); return;
      }
      const session = { set: set.id, theme: th.id, date: today(), kind: order.length === th.questions.length ? 'all' : 'wrong', results: {} };
      // 「前回×だけ」のときは、解かなかった問題は前回の結果を引き継ぐ
      const prev = ST.sessions.filter(x => x.set === set.id && x.theme === th.id).pop();
      th.questions.forEach(q => { if (results[q.id] !== undefined) session.results[q.id] = results[q.id]; else if (prev && prev.results[q.id] !== undefined) session.results[q.id] = prev.results[q.id]; });
      tOff(); ST.sessions.push(session); save(ST); report(session, set, th);
      const s = themeStatus(set, th);
      const n = order.filter(q => results[q.id]).length;
      h(`<header style="--c:${col}"><h1>${n} / ${order.length} 正解</h1><p class="sub">${esc(th.title)}　<span class="badge lv${s.level}">${esc(s.label)}</span></p></header>
        <ul class="list">${order.map(q => `<li class="${results[q.id] ? 'ok' : 'ng'}"><b>${results[q.id] ? '○' : '×'}</b> ${esc(q.id)}　${esc(q.q)}</li>`).join('')}</ul>
        <div class="btns"><a class="pri" href="#t/${set.id}/${th.id}">このテーマへ</a><a class="sec" href="#">一覧へ</a></div>
        ${s.level === 3 ? '<p class="done">修得！　別の日にもう一度解いて定着を確かめましょう。</p>' : s.level === 2 ? '<p class="done">全問正解。別の日にもう一度全問正解で「修得」です。</p>' : ''}`);
    }
    render();
  }


  // ================= 予定モード（D.plan があるとき） =================
  // D.plan = { start, end（'YYYY-MM-DD'）, weekday_min, holiday_min, factor(省略時0.8), noschool:[日付 または '開始..終了'], off:[同], next:'次回の表示名', now:['setId/themeId', …] }
  // 流れ：新しいテーマ＝インプット→アウトプット（まちがいはその場でやり直し）→ 3日後の再チェック → 1週間後の再チェック → 修得。
  // 新しいテーマの順番：P.now があればその順（now 以外は「時間ができたら」）。無ければ th.prio（小さい順）＞ th.gain÷所要時間（大きい順）＞ 並び順。
  // 日に入りきらないテーマは「時間ができたら」に出す。前の回（他の set）の未着手テーマも同じ候補に入る。
  const P = D.plan;
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toDate = s => { const a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
  const addDay = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
  const NOW = () => today();
  const inList = (list, s) => (list || []).some(x => { const r = x.split('..'); return r.length === 2 ? (s >= r[0] && s <= r[1]) : x === s; });
  const jdate = s => { const d = toDate(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + '日月火水木金土'[d.getDay()] + '）'; };
  function dayBudget(s) {
    if (inList(P.off, s)) return 0;
    const wd = toDate(s).getDay();
    const base = (wd === 0 || wd === 6 || inList(P.noschool, s)) ? P.holiday_min : P.weekday_min;
    return Math.round(base * (P.factor || 0.8));
  }
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
  // 出し方を変えた問題：q.alt（別パターンの問題。{type,q,choices,answer,exp}）があればそれを使い、選択肢の並びも入れ替える
  function variant(q) {
    const v = Object.assign({}, q, q.alt || {}); delete v.alt;
    if ((v.type === 'choice' || v.type === 'multi') && v.choices) {
      const perm = shuffle(v.choices.map((_, i) => i)); const ch = v.choices;
      v.choices = perm.map(i => ch[i]);
      v.answer = v.type === 'choice' ? perm.indexOf(v.answer - 1) + 1 : v.answer.map(a => perm.indexOf(a - 1) + 1);
    }
    return v;
  }
  const mix = th => shuffle(th.questions).map(variant);
  const tmin0 = th => th.min || Math.max(5, Math.round(3 * th.questions.length));
  const tmin = (th, key) => tmin0(th);   // 冊子モードの冊子テーマ：冊子の時間＋その日のサイトの問題       // 新しいテーマ：1問あたり約3分（インプット→アウトプット＋まとめ）
  const rmin0 = th => Math.max(2, Math.round(1 * th.questions.length));                // 再チェックの見込み（補正前）：1問あたり約1分
  // 実測からの補正：サイトの再チェック（3日後・1週間後）で実際にかかった時間 ÷ 見込み。直近6回の中央値。3回たまるまでは補正しない。0.6〜2.0倍の範囲に収める。
  // 冊子でやる時間は測れないので補正しない（再チェックの見込みだけが変わる）。
  function speed() {
    const a = (ST.done || []).filter(x => (x.kind === 'r3' || x.kind === 'r7') && x.sec > 0 && x.base > 0).slice(-6).map(x => x.sec / 60 / x.base).sort((p, q) => p - q);
    if (a.length < 3) return 1; const m = a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
    return Math.round(Math.max(0.6, Math.min(2.0, m)) * 10) / 10;
  }
  const rmin = th => Math.max(2, Math.round(rmin0(th) * speed()));                      // 再チェック：見込み × その生徒の実測の比
  function allThemes() {
    const a = []; D.sets.forEach((set, si) => set.themes.forEach((th, ti) => a.push({ set, th, key: set.id + '/' + th.id, prio: th.prio != null ? th.prio : null, eff: th.gain != null ? th.gain / tmin0(th) : null, ord: si * 100 + ti })));
    return a.sort((x, y) => (x.prio != null || y.prio != null) ? ((x.prio != null ? x.prio : 1e9) - (y.prio != null ? y.prio : 1e9)) || (x.ord - y.ord)
      : (x.eff != null || y.eff != null) ? ((y.eff != null ? y.eff : -1) - (x.eff != null ? x.eff : -1)) || (x.ord - y.ord) : x.ord - y.ord);
  }
  // P.now の有効なキー（実在するテーマだけ、重複なし）
  const nowKeys = () => { const ok = {}; D.sets.forEach(s => s.themes.forEach(t => ok[s.id + '/' + t.id] = 1));
    return ((P && Array.isArray(P.now)) ? P.now : []).filter((k, i, a) => ok[k] && a.indexOf(k) === i); };
  // 「今の回」の exam：P.now のセットの exam、無ければ最後のセットの exam。それ以外は前の回として回の名前を添える
  const curExams = () => { const nk = nowKeys(); const ex = {};
    if (nk.length) nk.forEach(k => { const st = D.sets.find(s => s.id === k.split('/')[0]); if (st) ex[st.exam] = 1; });
    else if (D.sets.length) ex[D.sets[D.sets.length - 1].exam] = 1; return ex; };
  const exl = x => curExams()[x.set.exam] ? '' : ` <span class="hint">（${esc(x.set.exam)}）</span>`;
  ST.used = ST.used || {};     // {日付: 秒}  その日に実際に使った時間（サイトの問題は実測、冊子は目安の分）
  ST.sitefirst = ST.sitefirst || {};   // {日付: true}  その日は「サイトの問題を先に、冊子はあとで」にした（2026-12-24）
  ST.ask = ST.ask || {};       // {日付: {stop|over|end: true}}  その日に「どうするか」を聞いた結果
  // 実測：問題を解いている間だけ数える。操作と操作の間が3分を超えたら、3分までしか数えない（放置した時間を入れない）
  const CLOCK = window.KOBETSU_CLOCK || (() => Date.now());
  const TM = { on: false, last: 0, task: 0, saved: 0 };
  function tk() { if (!TM.on) return; const t = CLOCK(); const dt = Math.max(0, Math.min(t - TM.last, 180000)) / 1000; TM.last = t; TM.task += dt;
    const d = today(); ST.used[d] = (ST.used[d] || 0) + dt; if (t - TM.saved > 20000) { TM.saved = t; save(ST); } }
  const tOn = () => { TM.on = true; TM.last = CLOCK(); };
  const tOff = () => { tk(); TM.on = false; };
  document.addEventListener('click', tk, true);
  // 開きっぱなしのタブで古い部品が動き続けないように：日付が変わってから画面に戻ったら、読み込み直す（問題を解いている最中はしない。2026-12-16）
  const VER = '12/24d'; const LOAD_DAY = today();
  const fresh = () => { if (document.visibilityState === 'visible' && today() !== LOAD_DAY && !TM.on) location.reload(); };
  document.addEventListener('visibilitychange', fresh); window.addEventListener('pageshow', e => { if (e.persisted) fresh(); });
  // 受験票に書いた時間（分）。予定を組むときの枠（dayBudget）はこれに P.factor を掛けたもの
  const declMin = s => { if (inList(P.off, s)) return 0; const wd = toDate(s).getDay(); return (wd === 0 || wd === 6 || inList(P.noschool, s)) ? P.holiday_min : P.weekday_min; };
  const usedMin = s => Math.round((ST.used[s] || 0) / 60);
  const askOf = s => ST.ask[s] || {};
  const setAsk = (s, k) => { ST.ask[s] = Object.assign({}, ST.ask[s], { [k]: true }); save(ST); };
  window.KOBETSU_SPEED = () => speed();   // 確認用
  window.KOBETSU_SCALE = k => { ST.done.forEach(x => { if (x.base > 0) x.sec = Math.round(x.base * 60 * k); }); save(ST); route(); };   // 確認用：再チェックの実測を見込みの k 倍に置き換える
  window.KOBETSU_ADDMIN = m => { const d = today(); ST.used[d] = Math.max(0, (ST.used[d] || 0) + m * 60); save(ST); route(); };   // 確認用
  ST.done = ST.done || [];     // [{date, key, kind, min}]  その日に終えた作業（目安の分）
  ST.th = ST.th || {};         // { key: {stage:'r3'|'r7'|'done', d0, due} }
  // P.assume（{"日付": ["setId/themeId", …]}）：その日の冊子テーマは、ボタンを押していなくても、日付が過ぎたら「やった」ものとして進める
  // P.assume が無くても、冊子モードで new_first（最初の冊子だけの日）があれば、P.now の先頭から順にその日の分として自動で決める
  if (P && !P.assume && P.paper && P.new_first) { const nk0 = nowKeys(); let i0 = 0; P.assume = {};
    Object.keys(P.new_first).sort().forEach(d => { P.assume[d] = nk0.slice(i0, i0 + P.new_first[d]); i0 += P.new_first[d]; }); }
  function assumeDone() {
    if (!P || !P.assume) return; const now = NOW(); let ch = false;
    Object.keys(P.assume).forEach(d => { if (d < now) (P.assume[d] || []).forEach(k => { if (!ST.th[k]) { ST.th[k] = { stage: 'r3', d0: d, due: addDay(d, 3), auto: true }; ch = true; } }); });
    if (ch) save(ST);
  }
  const isAssumed = key => !!(P && P.assume && Object.keys(P.assume).some(d => (P.assume[d] || []).indexOf(key) >= 0));
  function buildPlan() {
    assumeDone();
    const now = NOW(); const first = now > P.start ? now : P.start;
    const days = []; for (let s = first; s <= P.end; s = addDay(s, 1)) days.push({ date: s, left: dayBudget(s), tasks: [] });
    const spent = ST.done.filter(x => x.date === now).reduce((v, x) => v + x.min, 0);
    if (days.length && days[0].date === now) days[0].left = Math.max(0, days[0].left - spent);
    const closed = d => d.date === now && !!askOf(now).stop;   // 「今日はここまで」を選んだ日：残りは明日以降へ
    if (days.length && closed(days[0])) days[0].left = 0;
    const all = allThemes(); let mastered = 0; const later = [];
    const idxOf0 = due => { for (let i = 0; i < days.length; i++) if (days[i].date >= due && dayBudget(days[i].date) > 0 && !closed(days[i])) return i; return -1; };
    const rvMin = d => d.tasks.filter(x => x.kind !== 'first').reduce((v, x) => v + x.min, 0);
    const idxOf = (due, m) => { if (!P.review_max || m == null) return idxOf0(due);
      for (let i = 0; i < days.length; i++) if (days[i].date >= due && dayBudget(days[i].date) > 0 && !closed(days[i]) && rvMin(days[i]) + m <= P.review_max) return i;
      return idxOf0(due); };
    const newMax = d => (P.new_first && P.new_first[d.date] != null) ? P.new_first[d.date] : (P.new_per_day || 99);
    // 今日すでに「終わった」にした冊子テーマも、今日の数に入れる（入れないと、終わらせるたびに明日以降のテーマが今日にくり上がる。2026-12-14 修正）
    const nk0 = nowKeys(); const doneNew = Object.keys(ST.th).filter(k => ST.th[k] && ST.th[k].d0 === now && !ST.th[k].auto && nk0.indexOf(k) >= 0).length;
    const newCnt = d => d.tasks.filter(x => x.kind === 'first').length + ((d.date === now && P.new_first && P.new_first[d.date] != null) ? doneNew : 0);
    // 確認の問題の日：紙の「復習の予定」では、冊子の日の3日後。冊子を終えたのが予定よりおそくても、確認は予定の日に出す（終えた日の翌日より前には出さない。2026-12-24）
    const planDue = {}; if (P.paper && P.new_first) { let i1 = 0; Object.keys(P.new_first).sort().forEach(d => { nk0.slice(i1, i1 + P.new_first[d]).forEach(k => { planDue[k] = addDay(d, 3); }); i1 += P.new_first[d]; }); }
    const dueOf = key => { const t = ST.th[key]; if (!t || !t.due) return null; if (t.stage !== 'r3' || !planDue[key] || planDue[key] >= t.due) return t.due; const nx = addDay(t.d0, 1); return planDue[key] > nx ? planDue[key] : nx; };
    // 1) 再チェック（期日が来たら必ず入れる）
    all.slice().sort((a, b) => { const o = x => { const u = dueOf(x.key); return u && u < now ? 1 : 0; }; return o(a) - o(b); }).forEach(x => {
      const s = ST.th[x.key]; if (!s) return; if (s.stage === 'done') { mastered++; return; }
      const i = idxOf(dueOf(x.key), rmin(x.th)); if (i < 0) return;
      const task = { kind: s.stage, min: rmin(x.th), set: x.set, th: x.th, key: x.key }; days[i].tasks.push(task); days[i].left -= task.min;
    });
    // 2) 新しいテーマ（効果の高い順に、空いている日へ。あわせて3日後・1週間後の再チェックの時間も取っておく）
    //    P.now（["setId/themeId", …]＝その回の冊子の「今回やる」の順）があれば、まずその順に詰める。
    //    now 以外の未着手テーマ（前の回の分も含む）は日の枠に入れず「時間ができたら」へ（従来の優先順）。
    const fresh = all.filter(x => !ST.th[x.key]);
    const nk = nowKeys(); let queue = fresh, rest = [];
    if (nk.length) { queue = nk.map(k => fresh.find(x => x.key === k)).filter(Boolean); rest = fresh.filter(x => nk.indexOf(x.key) < 0); }
    // 冊子の日が紙で決まっている回（P.paper＋P.new_first）：テーマごとの日は紙の予定のまま動かさない。
    // 今日に出すのは「紙で今日の分」と「紙で昨日までの分なのにまだ終わっていないもの」だけ。明日以降の分は今日に出さない（2026-12-14）
    const fixedDay = {};
    if (P.paper && P.new_first && nk.length) { let i0 = 0; Object.keys(P.new_first).sort().forEach(d => { nk.slice(i0, i0 + P.new_first[d]).forEach(k => { fixedDay[k] = d; }); i0 += P.new_first[d]; }); }
    const useFixed = Object.keys(fixedDay).length > 0;
    if (useFixed) {
      queue.forEach(x => {
        const d0 = fixedDay[x.key]; let i = -1;
        if (d0) { const tgt = d0 < now ? now : d0; i = days.findIndex(d => d.date === tgt); if (i >= 0 && closed(days[i])) i = (i + 1 < days.length) ? i + 1 : -1; }
        if (i < 0) { later.push({ kind: 'first', min: tmin(x.th, x.key), set: x.set, th: x.th, key: x.key }); return; }
        const d = days[i]; d.tasks.push({ kind: 'first', min: tmin(x.th, x.key), set: x.set, th: x.th, key: x.key, late: d0 < d.date }); d.left -= tmin(x.th, x.key);
        [['r3', 3], ['r7', 7]].forEach(r => { const j = idxOf(addDay(d.date, r[1]), rmin(x.th)); if (j >= 0) { days[j].tasks.push({ kind: r[0], min: rmin(x.th), set: x.set, th: x.th, key: x.key, future: true }); days[j].left -= rmin(x.th); } });
      });
      queue = [];
    }
    queue.forEach(x => {
      let placed = false;
      for (let i = 0; i < days.length; i++) {
        const d = days[i];
        if (!closed(d) && newCnt(d) < newMax(d) && (d.left >= tmin(x.th, x.key) || (d.left > 0 && d.tasks.length === 0 && d.left === dayBudget(d.date)))) {
          d.tasks.push({ kind: 'first', min: tmin(x.th, x.key), set: x.set, th: x.th, key: x.key }); d.left -= tmin(x.th, x.key);
          [['r3', 3], ['r7', 7]].forEach(r => { const j = idxOf(addDay(d.date, r[1]), rmin(x.th)); if (j >= 0) { days[j].tasks.push({ kind: r[0], min: rmin(x.th), set: x.set, th: x.th, key: x.key, future: true }); days[j].left -= rmin(x.th); } });
          placed = true; break;
        }
      }
      if (!placed) later.push({ kind: 'first', min: tmin(x.th, x.key), set: x.set, th: x.th, key: x.key });
    });
    rest.forEach(x => later.push({ kind: 'first', min: tmin(x.th), set: x.set, th: x.th, key: x.key }));
    // 「時間ができたら」は、どの回のテーマも混ぜて 見込み点÷目安時間 の大きい順（同じなら元の順）。2026-12-17
    // th.prio（小さい順）があるテーマを先に出す（その生徒が先に固めたい分野。2026-12-28 川原さんのプログラミング）。無いテーマは従来どおり効果順
    { const ef = t => (t.th.gain != null ? t.th.gain / tmin0(t.th) : -1); const pr = t => (t.th.prio != null ? t.th.prio : 1e9); later.map((t, i) => [t, i]).sort((x, y) => (pr(x[0]) - pr(y[0])) || (ef(y[0]) - ef(x[0])) || (x[1] - y[1])).forEach((p, i) => { later[i] = p[0]; }); }
    // 冊子の回：冊子をやったかのチェックを先に、確認の問題（再チェック）をあとに（2026-12-21）
    // 今日やることの並び：①その日やるべきこと → ②前の日までのやり残し（→ ③「時間ができたら」は別の一覧で下に出す）。①の中は従来どおり冊子が先、②の中は③と同じ「見込み点÷目安時間」の大きい順（冊子と確認の問題を混ぜる。2026-12-24）
    // ②＝紙の予定の日が過ぎた冊子テーマ／確認の期限が前の日までだった再チェック（間が全部休みの日だったものは①）
    const over = due => { for (let s = due; s < now; s = addDay(s, 1)) if (dayBudget(s) > 0) return true; return false; };
    if (days.length && days[0].date === now) days[0].tasks.forEach(x => { if (x.kind !== 'first' && !x.future) x.late = over(dueOf(x.key)); });
    const eff2 = t => (t.th.gain != null ? t.th.gain / tmin0(t.th) : -1);
    const ORD = (P && P.paper) ? { first: 0, r3: 1, r7: 1 } : { r3: 0, r7: 0, first: 1 }; days.forEach(d => d.tasks.sort((a, b) => ((a.late ? 1 : 0) - (b.late ? 1 : 0)) || (a.late && b.late ? eff2(b) - eff2(a) : 0) || (ORD[a.kind] - ORD[b.kind])));
    return { now, days, later, mastered, total: all.length, started: Object.keys(ST.th).length };
  }
  const KIND = { first: (P && P.paper) ? '新しいテーマ' : 'インプット → アウトプット → まとめ', r3: '3日後の再チェック', r7: '1週間後の再チェック' };
  const kindOf = x => (x.kind === 'first' && P.paper) ? ((P.pages && P.pages[x.key]) ? '冊子 ' + P.pages[x.key] + 'ページ' : 'サイトでやる') : KIND[x.kind];
  function todayView() {
    const pl = buildPlan(); const now = pl.now;
    const head = `<header><h1>${esc(D.student)} の復習</h1><p class="sum">修得 <b>${pl.mastered}</b> テーマ　<span class="hint">学習中 ${pl.started - pl.mastered}${P.next ? '　次回：' + esc(P.next) : ''}</span></p></header>
      <p style="margin:0 0 10px;padding:8px 10px;border:1px solid #d9a400;background:#fff8e1;border-radius:8px;font-size:.88rem;line-height:1.5"><b>開いたら、毎回まずページを更新してください。</b>（記録は消えません）　<button class="sec sm" onclick="location.reload()">更新する</button></p>`;
    const sched = pl.days.filter(d => d.date > now && d.tasks.length).map(d => `<li><b>${jdate(d.date)}</b>　約${d.tasks.reduce((v, x) => v + x.min, 0)}分<ul>${d.tasks.map(x => `<li>${esc(x.set.subject)}：${esc(x.th.title)}${exl(x)} <span class="hint">${kindOf(x)}</span></li>`).join('')}</ul></li>`).join('');
    const d00 = pl.days[0]; const openLat = !(d00 && d00.date === now && d00.tasks.some(x => !x.future));
    const lat = pl.later.length ? `<details${openLat ? ' open' : ''}><summary>${P.paper ? '③ ' : ''}時間ができたら（${P.later_label || '効果が高い順'}・${pl.later.length}）</summary><p class="hint">予定の分が終わって、まだ時間があるときに。上から順にやるのがおすすめです。${P.paper ? '冊子には刷っていないテーマなので、サイトでいきなり問題を解きます（まちがえた問題にだけ要点と解説が出ます）。' : ''}${P.later_note ? esc(P.later_note) : ''}</p><ul class="lat">${pl.later.map((x, i) => `<li><span><b>${esc(x.set.subject)}</b>：${esc(x.th.title)}${exl(x)}${x.th.prio != null && P.pages && P.pages[x.key] ? ` <span class="hint">〔先に紙：その回の冊子 ${esc(P.pages[x.key])}ページのインプットを読む〕</span>` : ''} <span class="hint">約${P.paper ? Math.max(5, Math.round(1.5 * x.th.questions.length)) : x.min}分${x.th.gain != null ? '・見込み ＋' + x.th.gain + '点' : ''}</span></span><button class="sec sm" data-i="${i}">やる</button></li>`).join('')}</ul></details>` : '';
    const tail = `${sched ? `<details><summary>これからの予定</summary><ul class="sch">${sched}</ul></details>` : ''}${lat}
      ${(D.slug && D.slug.indexOf('sample') !== 0) ? '<p style="margin:18px 0 0"><a class="sec" style="display:block;border-color:#6a1b9a;color:#6a1b9a" href="joho.html">情報の問題（自分用）<br><span class="hint">復習の予定とは別。時間があるときに</span></a></p>' : ''}
      <footer><button class="lnk" id="exp">記録をコピー（先生用）</button> <span class="hint" style="font-size:.72rem">版 ${VER}</span></footer>`;
    const bind = () => { app.querySelectorAll('.lat button').forEach(b => b.onclick = () => runTask(pl.later[+b.dataset.i])); const e = $('#exp'); if (e) e.onclick = () => { try { navigator.clipboard.writeText(JSON.stringify(ST)).catch(() => {}); } catch (er) {} e.textContent = 'コピーしました'; }; };
    if (now < P.start) { h(`${head}<div class="today"><p class="big">復習は ${jdate(P.start)} から始まります</p></div>${tail}`); return bind(); }
    if (now > P.end) { h(`${head}<div class="today"><p class="big">この回の復習期間は終わりました</p><p>続きは次回の予定に組み直されます。</p></div>${tail}`); return bind(); }
    const d0 = pl.days[0]; const todo = d0 && d0.date === now ? d0.tasks.filter(x => !x.future) : [];
    // その日が期限のサイトの問題があるとき、本人が選べば、冊子より先にサイトの問題を出す（2026-12-24）
    const canSwap = !!(P.paper && todo.some(x => x.kind === 'first') && todo.some(x => x.kind !== 'first'));
    // 「先にサイトの問題をやる」を押した日は、サイトの問題だけを ①予定でその日のもの → ②やり残し（効果順）→ ③「時間ができたら」（効果順）の順に出し、冊子はあとに残す（2026-12-24）
    const siteFirst = !!(P.paper && ST.sitefirst[now] && todo.some(x => x.kind === 'first') && (canSwap || pl.later.length));
    if (siteFirst) { const rv0 = todo.filter(x => x.kind !== 'first'), bk0 = todo.filter(x => x.kind === 'first'); todo.length = 0; rv0.concat(bk0).forEach(x => todo.push(x)); }
    // 残りを「その日やるべきこと」と「やり残し」に分けて数える（2026-12-24）
    const g1 = todo.filter(x => !x.late), g2 = todo.filter(x => x.late), sumMin = a => a.reduce((v, x) => v + x.min, 0);
    const s1 = g1.filter(x => x.kind !== 'first'), s2 = g2.filter(x => x.kind !== 'first');
    const cntHtml = siteFirst ? `サイトの問題：今日の分 <b>${s1.length}</b> つ・やり残し <b>${s2.length}</b> つ・約 <b>${sumMin(s1) + sumMin(s2)}</b> 分` : `今日やること：${g1.length ? 'あと <b>' + g1.length + '</b> つ・約 <b>' + sumMin(g1) + '</b> 分' : 'なし'}${g2.length ? `<br>やり残し：<b>${g2.length}</b> つ・約 <b>${sumMin(g2)}</b> 分` : ''}`;
    const leftTxt = [g1.length ? `今日やることが <b>${g1.length}</b> つ（約${sumMin(g1)}分）` : '', g2.length ? `前の日までのやり残しが <b>${g2.length}</b> つ（約${sumMin(g2)}分）` : ''].filter(Boolean).join('、');
    const doneToday = ST.done.filter(x => x.date === now);
    const decl = declMin(now), um = usedMin(now), A = askOf(now);
    // (ア) 今日の分が終わっていないのに、使った時間が受験票の時間に達した → 続けるか、ここまでにするかを聞く（1日1回）
    if (todo.length && decl > 0 && um >= decl && !A.over && !A.stop) {
      h(`${head}<div class="today"><p class="kick">${jdate(now)}</p><p class="big">予定の時間になりました</p>
        <p>今日使った時間は約 <b>${um}</b> 分で、受験票に書いた時間（${decl}分）に達しました。残りは、${leftTxt}です。</p>
        <button class="pri wide" id="astop">今日はここまでにする</button>
        <p class="hint" style="margin:6px 0 14px">残りは、明日からの予定に自動で入れ直します。</p>
        <button class="sec wide" id="aover">まだ続ける</button></div>${tail}`);
      bind(); $('#astop').onclick = () => { setAsk(now, 'stop'); todayView(); }; $('#aover').onclick = () => { setAsk(now, 'over'); todayView(); }; return;
    }
    // (イ) 今日の分を、受験票の時間より早く終えた → もう1テーマやるかを聞く（最初の冊子だけの日は聞かない）
    // 冊子の日が紙で決まっている回：先に進めるのは「時間ができたら」の先頭（効果が高い順）だけ。明日以降の冊子テーマは出さない（2026-12-16）
    const pinned = !!(P.paper && P.new_first && P.new_first[now] != null);
    const firstOnly = !!(P.assume && P.assume[now]);   // 初回の「冊子だけの日」は聞かない
    const more = pinned ? (pl.later[0] || null) : (() => { for (const d of pl.days) { if (d.date <= now) continue; const t = d.tasks.find(x => x.kind === 'first' && !x.future); if (t) return t; } return pl.later[0] || null; })();
    if (!todo.length && doneToday.length && decl > 0 && um < decl && !A.end && !A.stop && more && !firstOnly) {
      const mm = (P.paper && !(P.pages && P.pages[more.key])) ? Math.max(5, Math.round(1.5 * more.th.questions.length)) : more.min;
      h(`${head}<div class="today"><p class="kick">${jdate(now)}</p><p class="big">今日の分は終わり。おつかれさま</p>
        <p>今日使った時間は約 <b>${um}</b> 分で、受験票に書いた時間（${decl}分）まで、あと約 <b>${decl - um}</b> 分あります。</p>
        <p>${pinned ? 'まだできるなら、「時間ができたら」のテーマ（効果が高い順）を1つ進められます。' : 'まだできるなら、次のテーマを先に進められます。'}</p>
        <div class="nextup"><span class="tag">${esc(more.set.subject)}</span><b>${esc(more.th.title)}</b>${exl(more)}<span class="hint">${kindOf(more)}・約${mm}分</span></div>
        <button class="pri wide" id="amore">まだできる（これをやる）</button>
        <p style="margin-top:10px"><button class="sec wide" id="aend">今日はここまで</button></p></div>${tail}`);
      bind(); $('#amore').onclick = () => runTask(more); $('#aend').onclick = () => { setAsk(now, 'end'); todayView(); }; return;
    }
    if (!todo.length) {
      const nx = pl.days.find(d => d.date > now && d.tasks.length);
      h(`${head}<div class="today"><p class="big">${A.stop ? '今日はここまで。おつかれさま' : doneToday.length ? '今日の分は終わり。おつかれさま' : '今日の予定はありません'}</p>${A.stop ? '<p>残りは、明日からの予定に入れ直しました。</p>' : ''}
        ${doneToday.length ? `<p>今日やった数：${doneToday.length}（${um > 0 ? '使った時間 約' + um : '約' + doneToday.reduce((v, x) => v + x.min, 0)}分）</p>` : ''}
        <p>${nx ? '次は ' + jdate(nx.date) + '（約' + nx.tasks.reduce((v, x) => v + x.min, 0) + '分）' : 'この回の予定はここまでです。'}</p></div>${tail}`);
      return bind();
    }
    const inLater = siteFirst && todo[0].kind === 'first'; // サイトの①②が終わったので③へ
    const t0 = inLater ? pl.later[0] : todo[0]; const col = COLORS[t0.set.group] || '#455a64';
    const lmin = x => Math.max(5, Math.round(1.5 * x.th.questions.length));
    const rowsOf = L => L.map((x, i) => `${i === 0 || !!L[i - 1].late !== !!x.late ? `<li style="list-style:none;margin:8px 0 2px -1.4em;font-weight:700">${x.late ? '② やり残し（前の日までの分・効果が高い順）' : '① 今日やること'}</li>` : ''}<li value="${i + 1}">${x.kind === 'first' ? (P.pages && P.pages[x.key] ? '<b>冊子</b> ' + esc(String(P.pages[x.key])) + 'ページ' : '<b>サイト</b>') : '<b>サイト</b>の問題'}：${esc(x.set.subject)}「${esc(x.th.title)}」 <span class="hint">約${x.min}分</span></li>`).join('');
    const nSite = todo.filter(x => x.kind !== 'first').length;
    const laterRows = !siteFirst || !pl.later.length ? '' : `<li style="list-style:none;margin:8px 0 2px -1.4em;font-weight:700">③ 時間ができたら（${P.later_label || '効果が高い順'}）</li>${pl.later.slice(0, 5).map((x, i) => `<li value="${nSite + i + 1}"><b>サイト</b>の問題：${esc(x.set.subject)}「${esc(x.th.title)}」 <span class="hint">約${lmin(x)}分</span></li>`).join('')}${pl.later.length > 5 ? `<li style="list-style:none" class="hint">ほか ${pl.later.length - 5} テーマ（下の一覧）</li>` : ''}`;
    const bookRows = !siteFirst ? '' : `<li style="list-style:none;margin:8px 0 2px -1.4em;font-weight:700">冊子（あとで）</li>${todo.filter(x => x.kind === 'first').map(x => `<li style="list-style:none"><b>冊子</b> ${esc(String((P.pages && P.pages[x.key]) || ''))}ページ：${esc(x.set.subject)}「${esc(x.th.title)}」${x.late ? '<span class="hint">（やり残し）</span>' : ''} <span class="hint">約${x.min}分</span></li>`).join('')}`;
    h(`${head}<div class="today" style="--c:${col}"><p class="kick">${jdate(now)}　今日の復習</p>
      <p class="cnt">${cntHtml}${doneToday.length ? '　<span class="hint">（終わった数 ' + doneToday.length + '）</span>' : ''}</p>
      <div class="nextup"><span class="tag">${esc(t0.set.subject)}</span>${inLater ? '<span class="tag">時間ができたら</span>' : t0.late ? '<span class="tag">やり残し</span>' : ''}<b>${esc(t0.th.title)}</b>${exl(t0)}<span class="hint">${inLater ? 'サイトでやる' : kindOf(t0)}・約${inLater ? lmin(t0) : t0.min}分${t0.kind === 'first' && t0.th.gain != null ? '・見込み ＋' + t0.th.gain + '点' : ''}</span></div>
      <button class="pri wide" id="go">${doneToday.length ? '続ける' : 'はじめる'}</button>
      ${canSwap || siteFirst ? `<p style="margin:10px 0 0"><button class="sec wide" id="swap">${siteFirst ? '冊子にもどる' : '先にサイトの問題をやる（冊子はあとで）'}</button></p><p class="hint" style="margin:4px 0 0">${siteFirst ? 'いまはサイトの問題だけを、①今日の分 → ②やり残し → ③時間ができたら の順に出しています。冊子はあとで、このボタンからもどれます。' : '冊子がまだ終わっていなくても、今日が期限のサイトの問題を先にできます。'}</p>` : ''}
      ${P.paper ? (() => { const bk = todo.filter(x => x.kind === 'first'), rv = todo.filter(x => x.kind !== 'first'); const mm = a => a.reduce((v, x) => v + x.min, 0);
        return `<div class="hint" style="margin:14px 0 0;padding:10px 12px;border:1px solid #ddd;border-radius:8px;line-height:1.7"><b>この一覧の見方</b><br>
        ・<b>全部やり切る必要はありません。</b>受験票に書いた時間（${decl}分）の中で、上から順に、やれるところまでやります。<br>
        ・順番は、<b>①今日やること → ②やり残し</b>（前の日までに終わらなかった分。効果が高い順）<b> → ③時間ができたら</b>（この下の一覧。やらなくてもおくれにはなりません）です。<br>
        ${bk.length ? `・<b>冊子</b>（${bk.length}つ・約${mm(bk)}分）：紙の「復習の予定」の、今日までの分です。冊子でやったら、ここで「終わった」を押します。<br>` : ''}
        ${rv.length ? `・<b>サイトの問題</b>（${rv.length}つ・約${mm(rv)}分）：前にやったテーマを覚えているかの確認です（やった3日後と1週間後に出ます。1つ4〜5分）。前の回の模試の分や、先の日にできなかった分もここに入ります。<b>今日やらないと、次の確認がおくれます。</b><br>
        ${(bk.length && rv.length) ? `・①の中は、冊子が先です。冊子が終わっていなくても、上の「先にサイトの問題をやる」を押すと、サイトの問題だけを ①今日の分 → ②やり残し → ③時間ができたら の順にできます（冊子はそのあと）。<br>` : ''}` : ''}
        ・時間になったら、続けるかどうかを聞きます。「今日はここまで」にした残りは、明日からの予定に入れ直します。</div>`; })() : ''}
      ${P.paper ? `<p class="hint" style="margin:14px 0 4px">今日の順番（上から）</p><ol class="tl" style="margin:0;padding-left:1.4em;font-size:.92rem;line-height:1.6">${rowsOf(siteFirst ? todo.filter(x => x.kind !== 'first') : todo)}${siteFirst ? laterRows + bookRows : ''}${(!siteFirst && !todo.some(x => x.kind !== 'first') && !(P.assume && P.assume[now])) ? '<li><b>サイト</b>：下の「時間ができたら」から1テーマ <span class="hint">約10〜15分（できれば）</span></li>' : ''}</ol>` : ''}</div>${tail}`);
    bind(); $('#go').onclick = () => runTask(Object.assign({}, t0, inLater ? { onSite: !!(P.pages && P.pages[t0.key]) } : { canSwap: canSwap && !siteFirst }));
    if ($('#swap')) $('#swap').onclick = () => { if (ST.sitefirst[now]) delete ST.sitefirst[now]; else ST.sitefirst[now] = true; save(ST); todayView(); };
  }
  window.KOBETSU_LATER = () => buildPlan().later.map(x => ({ key: x.key, gain: x.th.gain, min: tmin0(x.th), exam: x.set.exam }));
  window.KOBETSU_PLAN = () => { const pl = buildPlan(); return pl.days.map(d => ({ date: d.date, tasks: d.tasks.map(x => ({ kind: x.kind, key: x.key, min: x.min, site: rmin(x.th), paper: tmin0(x.th), subject: x.set.subject, title: x.th.title })) })); };
  function runTask(task) {
    const { set, th, key } = task; const now = NOW();
    TM.task = 0;
    const fin = () => { ST.done.push({ date: now, key, kind: task.kind, min: task.min, sec: Math.round(TM.task), base: (task.kind === 'r3' || task.kind === 'r7') ? rmin0(th) : 0 }); };   // 保存は quiz の finish で行う
    const back = () => todayView();
    const label = set.subject + '　' + KIND[task.kind];
    const pg = P.paper && P.pages ? P.pages[key] : null;
    const goQ = () => quiz(set, th, th.questions.map(q => variant(Object.assign({}, q, { alt: null }))), { kind: 'first', label: set.subject + '　問題',   // 選択肢の並びだけ入れ替える

      after: () => '3日後からあと（' + jdate(addDay(now, 3)) + '以降の、復習がある日）に確認の問題が出ます。',
      commit: () => { ST.th[key] = { stage: 'r3', d0: now, due: addDay(now, 3) }; fin(); }, done: back });
    if (task.kind === 'first' && pg && !task.onSite) {
      const col = COLORS[set.group] || '#455a64';
      h(`<header><h1>${esc(D.student)} の復習</h1></header><div class="today" style="--c:${col}"><p class="kick">${esc(set.subject)}　冊子でやるテーマ</p>
        <div class="nextup"><b>${esc(th.title)}</b><span class="hint">冊子「復習教材」${esc(String(pg))}ページ・約${task.min}分</span></div>
        <p>このテーマは<b>冊子で</b>やります。冊子の${esc(String(pg))}ページを、最後の問題まで解いて、右側の解答・解説で答え合わせをしてください。</p>
        <p class="hint">終わったら下のボタンを押します（記録だけ）。数日後と1週間後に、このサイトで同じ考え方の問題が出ます。${isAssumed(key) ? '<br>このテーマは、ボタンを押し忘れても予定どおりに進みます。' : ''}</p>
        <button class="pri wide" id="pdone">冊子で終わった</button>
        <p style="margin-top:14px"><button class="lnk" id="pback">まだ終わっていない（もどる）</button>　<button class="lnk" id="psite">冊子が手元にない（サイトでやる）</button></p>
        ${task.canSwap ? '<p style="margin-top:6px"><button class="sec wide" id="pswap">先にサイトの問題をやる（この冊子はあとで）</button></p>' : ''}</div>`);
      if ($('#pswap')) $('#pswap').onclick = () => { ST.sitefirst[now] = true; save(ST); todayView(); };
      $('#pdone').onclick = () => { ST.th[key] = { stage: 'r3', d0: now, due: addDay(now, 3) }; TM.task = task.min * 60; ST.used[now] = (ST.used[now] || 0) + task.min * 60; fin();
        const ses = { set: set.id, theme: th.id, date: now, kind: 'paper', results: {} }; ST.sessions = ST.sessions || []; ST.sessions.push(ses); save(ST); report(ses, set, th);
        h(`<header><h1>${esc(D.student)} の復習</h1></header><div class="today"><p class="big">記録しました</p><p>${jdate(addDay(now, 3))}からあとの復習がある日に、このサイトで問題が出ます。</p><button class="pri wide" id="pnext">もどる</button></div>`); $('#pnext').onclick = back; };
      $('#pback').onclick = back; $('#psite').onclick = () => runTask(Object.assign({}, task, { onSite: true }));
      return;
    }
    // 冊子モードで、冊子にないテーマ（「時間ができたら」）や冊子が手元にないとき：問題のみ。まちがえた問題だけ要点を読んで解き直す
    if (task.kind === 'first' && P.paper) {
      const col = COLORS[set.group] || '#455a64';
      const go = goQ; if (task.onSite) return go();
      h(`<header><h1>${esc(D.student)} の復習</h1></header><div class="today" style="--c:${col}"><p class="kick">${esc(set.subject)}　時間ができたらやるテーマ</p>
        <div class="nextup"><b>${esc(th.title)}</b><span class="hint">${th.questions.length}問・約${Math.max(5, Math.round(1.5 * th.questions.length))}分${th.gain != null ? '・見込み ＋' + th.gain + '点' : ''}</span></div>
        <p>このテーマは冊子に刷っていません。サイトで<b>いきなり問題を解きます</b>。</p>
        <p>ねらいは、解いてみて「どこが抜けているか」を先に知ることです。まちがえた問題には要点と解説が出るので、それを読んでから、まちがえた問題だけもう一度解きます。<b>はじめは全部まちがえても大丈夫</b>です。</p>
        <button class="pri wide" id="pgo">問題をはじめる</button><p style="margin-top:14px"><button class="lnk" id="pback">もどる</button></p></div>`);
      $('#pgo').onclick = go; $('#pback').onclick = back; return;
    }
    if (task.kind === 'first') return quiz(set, th, th.questions, { input: true, noLoop: true, label: set.subject + '　インプット → アウトプット',
      done: () => quiz(set, th, mix(th), { kind: 'first', label: set.subject + '　まとめてアウトプット',
        after: () => '3日後（' + jdate(addDay(now, 3)) + '）に再チェックが出ます。',
        commit: () => { ST.th[key] = { stage: 'r3', d0: now, due: addDay(now, 3) }; fin(); }, done: back }) });
    if (task.kind === 'r3') { const d0 = ST.th[key].d0; const due = addDay(d0, 7) > now ? addDay(d0, 7) : addDay(now, 1);
      return quiz(set, th, mix(th), { kind: 'r3', label, after: () => '次は1週間後の再チェック（' + jdate(due) + '）です。',
        commit: () => { ST.th[key] = { stage: 'r7', d0, due }; fin(); }, done: back }); }
    return quiz(set, th, mix(th), { kind: 'r7', label,
      after: ok => ok ? '修得！　このテーマは完了です。' : '1回目でまちがいがあったので、3日後にもう一度だけ確認します。',
      commit: ok => { ST.th[key] = ok ? { stage: 'done', d0: ST.th[key].d0, due: null } : { stage: 'r7', d0: ST.th[key].d0, due: addDay(now, 3) }; fin(); }, done: back });
  }

  function route() {
    const m = location.hash.match(/^#t\/([^/]+)\/([^/]+)$/);
    if (P) return todayView();
    if (m) themePage(decodeURIComponent(m[1]), decodeURIComponent(m[2])); else home();
  }
  window.addEventListener('hashchange', route);
  route();
})();
