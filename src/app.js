// 브라우저 안 검색·조건. 미리 그려진 카드(data-id)를 숨기고 보이기만 함. 라이브러리 없음
(function () {
  'use strict';

  var dataEl = document.getElementById('sites-data');
  var input = document.getElementById('q');
  if (!dataEl || !input) return;

  var sites;
  try {
    sites = JSON.parse(dataEl.textContent);
  } catch (e) {
    return;
  }

  // 대소문자·전각/반각·띄어쓰기 무시
  function norm(s) {
    return String(s == null ? '' : s).normalize('NFKC').toLowerCase();
  }
  function squash(s) {
    return norm(s).replace(/\s+/g, '');
  }

  // 검색 대상 = 이름·한 줄 소개·태그·장점·주의·스택. 필드끼리는 \u0001 로 끊어 필드를 넘는 일치 방지
  var index = {};
  sites.forEach(function (s) {
    var fields = [s.name, s.summary].concat(s.tags || [], s.pros || [], s.cons || [], s.stack || []);
    index[s.id] = {
      hay: fields.map(squash).join('\u0001'),
      kind: s.kind,
      category: s.category || '',
      login: s.login,
      oss: s.oss !== false,
      stack: (s.stack || []).map(norm),
    };
  });

  var cards = Array.prototype.slice.call(document.querySelectorAll('.card[data-id]'));
  var form = document.getElementById('search-form');
  var countEl = document.getElementById('result-count');
  var emptyEl = document.getElementById('empty');
  var kindBtns = Array.prototype.slice.call(document.querySelectorAll('.chip[data-kind]'));
  var catBtns = Array.prototype.slice.call(document.querySelectorAll('.chip[data-category]'));
  var loginBtn = document.getElementById('login-free');
  var ossBtn = document.getElementById('oss-only');
  var stackSel = document.getElementById('stack');
  var resetBtn = document.getElementById('reset');

  var state = { category: '', kind: '', loginFree: false, ossOnly: false };

  function matchText(hay, q) {
    var terms = norm(q).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return true;
    // "PDF병합" ↔ "PDF 병합" 은 통째로, "pdf 오프라인" 은 낱말마다 비교
    if (hay.indexOf(terms.join('')) !== -1) return true;
    return terms.every(function (t) {
      return hay.indexOf(t) !== -1;
    });
  }

  function apply() {
    var q = input.value;
    var stack = stackSel ? norm(stackSel.value) : '';
    var shown = 0;
    cards.forEach(function (card) {
      var s = index[card.getAttribute('data-id')];
      var ok =
        !!s &&
        (state.category === '' || s.category === state.category) &&
        (state.kind === '' || s.kind === state.kind) &&
        // 로그인 불필요 = 로그인 필요(true)만 뺌. 설치형·라이브러리(null, 해당 없음)는 남김
        (!state.loginFree || s.login !== true) &&
        // 오픈소스 라이선스만 = license null(소스 공개) 뺌
        (!state.ossOnly || s.oss) &&
        (stack === '' || s.stack.indexOf(stack) !== -1) &&
        matchText(s.hay, q);
      card.hidden = !ok;
      if (ok) shown++;
    });
    if (countEl) countEl.textContent = shown + '건 · 수록일 순';
    if (emptyEl) emptyEl.hidden = shown !== 0;
    syncUrl(q);
  }

  // 검색어를 주소 ?q= 에 반영 (다른 값·#해시는 유지)
  function syncUrl(q) {
    if (!window.history || !history.replaceState) return;
    var url = new URL(location.href);
    var v = q.trim();
    if (v) url.searchParams.set('q', v);
    else url.searchParams.delete('q');
    if (url.href !== location.href) history.replaceState(null, '', url.href);
  }

  function setCategory(cat) {
    state.category = cat;
    catBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-category') === cat));
    });
  }

  function setKind(kind) {
    state.kind = kind;
    kindBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === kind));
    });
  }

  input.addEventListener('input', apply);
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      apply();
    });
  }
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && input.value) {
      input.value = '';
      apply();
    }
  });

  Array.prototype.forEach.call(document.querySelectorAll('.tag-chip[data-q]'), function (b) {
    b.addEventListener('click', function () {
      input.value = b.getAttribute('data-q');
      apply();
    });
  });

  catBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      setCategory(b.getAttribute('data-category'));
      apply();
    });
  });

  kindBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      setKind(b.getAttribute('data-kind'));
      apply();
    });
  });

  if (loginBtn) {
    loginBtn.addEventListener('click', function () {
      state.loginFree = !state.loginFree;
      loginBtn.setAttribute('aria-pressed', String(state.loginFree));
      apply();
    });
  }

  if (ossBtn) {
    ossBtn.addEventListener('click', function () {
      state.ossOnly = !state.ossOnly;
      ossBtn.setAttribute('aria-pressed', String(state.ossOnly));
      apply();
    });
  }

  if (stackSel) stackSel.addEventListener('change', apply);

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      input.value = '';
      setKind('');
      setCategory('');
      state.loginFree = false;
      if (loginBtn) loginBtn.setAttribute('aria-pressed', 'false');
      state.ossOnly = false;
      if (ossBtn) ossBtn.setAttribute('aria-pressed', 'false');
      if (stackSel) stackSel.value = '';
      apply();
      input.focus();
    });
  }

  // `/` 키 → 검색창 포커스. 입력 중(입력칸·선택칸·편집 영역)이면 무시
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    var t = e.target;
    var tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    e.preventDefault();
    input.focus();
    input.select();
  });

  // 첫 진입: ?q= 가 있으면 반영
  var initial = new URLSearchParams(location.search).get('q');
  if (initial) input.value = initial;
  apply();
})();
