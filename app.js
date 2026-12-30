(function () {
  'use strict';

  const ENABLE_AUDIO = false; // Flip to true to re-enable Read Aloud & MP3 player
  const D = window.PANCHATANTRA_DATA || {};
  const BOOKS = D.books || {};
  const STORIES = Array.isArray(D.stories) ? D.stories : [];

  const BOOK_HINGLISH = {
    '1': { name: 'Book 1 • Mitrabheda', sub: 'Dosti mein Daraar & Samajhdari', emoji: '🦁' },
    '2': { name: 'Book 2 • Mitrasamprapti', sub: 'Sacche Dost ki Taakat', emoji: '🕊️' },
    '3': { name: 'Book 3 • Kakolukiyam', sub: 'Kauwe aur Ullu ki Kahani', emoji: '🦉' },
    '4': { name: 'Book 4 • Labdhapranasam', sub: 'Bandar aur Magarmach', emoji: '🐊' },
    '5': { name: 'Book 5 • Apariksitakarakam', sub: 'Soch-Samajh Kar Kaam', emoji: '🐒' }
  };

  const CAT_LABELS = {
    'मित्रता': { label: 'Dosti', emoji: '🤝' },
    'बुद्धिमानी': { label: 'Samajhdari', emoji: '💡' },
    'साहस': { label: 'Himmat', emoji: '🦁' },
    'एकता': { label: 'Teamwork', emoji: '🕊️' },
    'ईमानदारी': { label: 'Imaandari', emoji: '🌟' },
    'धीरज': { label: 'Dheeraj', emoji: '🌿' },
    'सोच-समझ': { label: 'Soch-Samajh', emoji: '🤔' }
  };

  const DEV_DIGITS = { '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9' };
  const toEnDigits = (s) => String(s == null ? '' : s).replace(/[०-९]/g, (d) => DEV_DIGITS[d] || d);

  const $ = (id) => document.getElementById(id);
  const els = {
    heroStats: $('heroStats'),
    searchInput: $('searchInput'),
    surpriseBtn: $('surpriseBtn'),
    nightBtn: $('nightBtn'),
    favToggleBtn: $('favToggleBtn'),
    bookGrid: $('bookGrid'),
    catBar: $('catBar'),
    safetyFilter: $('safetyFilter'),
    countLabel: $('countLabel'),
    storyGrid: $('storyGrid'),
    modalBackdrop: $('modalBackdrop'),
    readerSheet: $('readerSheet'),
    progressBar: $('progressBar'),
    closeModalBtn: $('closeModalBtn'),
    fontDownBtn: $('fontDownBtn'),
    fontUpBtn: $('fontUpBtn'),
    readAloudBtn: $('readAloudBtn'),
    stopAloudBtn: $('stopAloudBtn'),
    modalFavBtn: $('modalFavBtn'),
    readerMeta: $('readerMeta'),
    readerTitle: $('readerTitle'),
    readerAudioPlayer: $('readerAudioPlayer'),
    readerSloka: $('readerSloka'),
    readerBody: $('readerBody'),
    readerMoral: $('readerMoral'),
    prevStoryBtn: $('prevStoryBtn'),
    nextStoryBtn: $('nextStoryBtn')
  };

  const LS = { favs: 'pkb_favs', font: 'pkb_font', night: 'pkb_night' };
  const readLS = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const state = {
    book: '',
    cat: 'ALL',
    q: '',
    safety: 'all',
    favOnly: false,
    font: Math.min(28, Math.max(16, Number(readLS(LS.font, 19)) || 19)),
    night: !!readLS(LS.night, false),
    favs: new Set(readLS(LS.favs, []) || []),
    current: -1,
    filtered: STORIES.slice()
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function mdToHtml(src) {
    const clean = toEnDigits(src);
    const lines = esc(clean).split(/\r?\n/);
    let out = '', inList = false, para = [];
    const inline = (t) => t
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    const flushPara = () => { if (para.length) { out += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
    const closeList = () => { if (inList) { out += '</ul>'; inList = false; } };

    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { flushPara(); closeList(); return; }
      if (/^-{3,}$/.test(line)) { flushPara(); closeList(); out += '<hr>'; return; }
      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) { flushPara(); closeList(); const lv = Math.min(4, Math.max(2, h[1].length)); out += '<h' + lv + '>' + inline(h[2]) + '</h' + lv + '>'; return; }
      if (/^&gt;\s?/.test(line)) { flushPara(); closeList(); out += '<blockquote>' + inline(line.replace(/^&gt;\s?/, '')) + '</blockquote>'; return; }
      if (/^[-*]\s+/.test(line)) { flushPara(); if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + inline(line.replace(/^[-*]\s+/, '')) + '</li>'; return; }
      closeList();
      para.push(line);
    });
    flushPara();
    closeList();
    return out;
  }

  function renderHero() {
    if (!els.heroStats) return;
    const total = D.total_stories != null ? D.total_stories : STORIES.length;
    const words = D.total_words != null ? Number(D.total_words).toLocaleString('en-US') : '106,000+';
    els.heroStats.textContent = `${total} Kid-Safe Stories • 5 Books • ${words} Words • Ages 5–12`;
  }

  function renderBooks() {
    if (!els.bookGrid) return;
    const keys = ['1', '2', '3', '4', '5'];
    els.bookGrid.innerHTML = keys.map((n) => {
      const b = BOOKS[n] || {};
      const m = BOOK_HINGLISH[n];
      const count = b.count != null ? b.count : STORIES.filter((s) => String(s.book_number) === n).length;
      return `
        <button type="button" class="book-card book-${n}${state.book === n ? ' active' : ''}" data-book="${n}">
          <span class="book-emoji">${m.emoji}</span>
          <span class="book-num">${esc(m.name)}</span>
          <span class="book-name">${esc(m.sub)}</span>
          <span class="book-sub">${esc(b.sanskrit_devanagari || '')}</span>
          <span class="book-count">${count} stories</span>
        </button>`;
    }).join('');
  }

  function renderCats() {
    if (!els.catBar) return;
    const cats = Object.keys(CAT_LABELS);
    const pills = [
      `<button type="button" class="cat-pill${state.cat === 'ALL' && !state.favOnly ? ' active' : ''}" data-cat="ALL">✨ All Stories</button>`
    ].concat(
      cats.map((c) => {
        const info = CAT_LABELS[c];
        return `<button type="button" class="cat-pill${state.cat === c && !state.favOnly ? ' active' : ''}" data-cat="${esc(c)}">${info.emoji} ${esc(info.label)}</button>`;
      })
    );
    pills.push(
      `<button type="button" class="cat-pill cat-fav${state.favOnly ? ' active' : ''}" data-cat="__fav">❤️ Favorites (${state.favs.size})</button>`
    );
    els.catBar.innerHTML = pills.join('');
    if (els.favToggleBtn) {
      els.favToggleBtn.classList.toggle('active', state.favOnly);
      els.favToggleBtn.textContent = `❤️ Favorites (${state.favs.size})`;
    }
  }

  function matches(s) {
    if (state.favOnly && !state.favs.has(s.id)) return false;
    if (state.book && String(s.book_number) !== String(state.book)) return false;
    if (!state.favOnly && state.cat !== 'ALL' && s.category !== state.cat) return false;
    if (state.safety === 'safe' && s.kid_safety !== 'safe') return false;
    if (state.safety === 'gentle_adapt' && s.kid_safety !== 'gentle_adapt') return false;
    if (state.q) {
      const catEn = (CAT_LABELS[s.category] && CAT_LABELS[s.category].label) || '';
      const hay = [s.id, s.title_hi, s.title_en, s.hook_hi, s.category, catEn, s.book_title_hi, s.moral_niti_hi, (s.characters || []).join(' ')].join(' ').toLowerCase();
      if (!hay.includes(state.q)) return false;
    }
    return true;
  }

  function renderStories() {
    state.filtered = STORIES.filter(matches);
    if (els.countLabel) {
      const n = state.filtered.length;
      els.countLabel.textContent = `Showing ${n} ${n === 1 ? 'story' : 'stories'}`;
    }
    if (!els.storyGrid) return;
    if (!state.filtered.length) {
      els.storyGrid.innerHTML = '<div class="empty-state"><p>Koi story nahi mili 🙁</p><p>Try clearing search or picking another topic!</p></div>';
      return;
    }
    els.storyGrid.innerHTML = state.filtered.map((s, i) => {
      const fav = state.favs.has(s.id);
      const safe = s.kid_safety === 'safe';
      const catInfo = CAT_LABELS[s.category] || { label: s.category || 'Story', emoji: '✨' };
      const titleEn = toEnDigits(s.title_en || '');
      const titleHi = toEnDigits(s.title_hi || s.title_en || '');
      const hook = toEnDigits(s.hook_hi || '');
      return `
        <article class="story-card" style="--i:${Math.min(i, 16)}" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Read ${esc(titleEn)}">
          <div class="story-top">
            <span class="story-emoji">${esc(s.emoji || '📖')}</span>
            <button type="button" class="fav-btn${fav ? ' on' : ''}" data-fav="${esc(s.id)}" aria-label="${fav ? 'Remove from favorites' : 'Save to favorites'}" aria-pressed="${fav}">${fav ? '❤️' : '🤍'}</button>
          </div>
          <div class="story-meta">Book ${s.book_number} • ${esc(catInfo.emoji)} ${esc(catInfo.label)}</div>
          <h3 class="story-title">${esc(titleEn)}</h3>
          <div class="story-title-hi">${esc(titleHi)}</div>
          <p class="story-hook">${esc(hook)}</p>
          <div class="story-foot">
            <span class="pill ${safe ? 'pill-safe' : 'pill-gentle'}">${safe ? '🌿 Safe' : '🌼 Gentle'}</span>
            <span class="pill pill-time">⏱️ ${s.est_minutes || 5} min</span>
          </div>
        </article>`;
    }).join('');
  }

  function applyFont() {
    if (els.readerBody) els.readerBody.style.fontSize = state.font + 'px';
  }

  function syncFavBtn(s) {
    if (!els.modalFavBtn || !s) return;
    const fav = state.favs.has(s.id);
    els.modalFavBtn.classList.toggle('active', fav);
    els.modalFavBtn.setAttribute('aria-pressed', String(fav));
    els.modalFavBtn.textContent = fav ? '❤️ Saved' : '🤍 Save';
  }

  function openStory(id) {
    const idx = state.filtered.findIndex((s) => String(s.id) === String(id));
    if (idx < 0) return;
    state.current = idx;
    const s = state.filtered[idx];
    stopAloud();

    const catInfo = CAT_LABELS[s.category] || { label: s.category || 'Story', emoji: '✨' };
    const pages = Array.isArray(s.hertel_pages) && s.hertel_pages.length ? `Hertel p. ${toEnDigits(s.hertel_pages[0])}` : '';
    if (els.readerMeta) {
      els.readerMeta.textContent = [`Book ${s.book_number}`, `${catInfo.emoji} ${catInfo.label}`, `${s.est_minutes || 5} min read`, `${Number(s.word_count || 0).toLocaleString('en-US')} words`, pages].filter(Boolean).join(' • ');
    }
    if (els.readerTitle) {
      els.readerTitle.textContent = `${s.emoji || '📖'} ${toEnDigits(s.title_en || '')} — ${toEnDigits(s.title_hi || '')}`;
    }
    if (els.readerAudioPlayer) {
      const box = els.readerAudioPlayer.closest('.audio-box');
      if (box) box.style.display = ENABLE_AUDIO ? '' : 'none';
      els.readerAudioPlayer.innerHTML = ENABLE_AUDIO && s.audio_rel
        ? `<audio controls preload="metadata" src="${esc(s.audio_rel)}"></audio><span class="audio-tag">🎧 MP3 Audio Ready</span>`
        : '';
    }
    if (els.readerSloka) {
      const ks = Array.isArray(s.key_slokas) ? s.key_slokas.slice(0, 1) : [];
      els.readerSloka.innerHTML = ks.length
        ? `<div class="sloka-label">🕉️ Original Sanskrit Shloka</div><p class="sloka-sa">${esc(toEnDigits(ks[0].sanskrit || ''))}</p><p class="sloka-hi">${esc(toEnDigits(ks[0].meaning_hi || ''))}</p>`
        : '';
      els.readerSloka.hidden = !ks.length;
    }
    if (els.readerBody) els.readerBody.innerHTML = mdToHtml(s.story_text || '');
    if (els.readerMoral) {
      els.readerMoral.innerHTML = s.moral_niti_hi
        ? `<strong>🌟 Seekh (Moral):</strong> ${esc(toEnDigits(s.moral_niti_hi))}`
        : '';
      els.readerMoral.hidden = !s.moral_niti_hi;
    }

    syncFavBtn(s);
    if (els.prevStoryBtn) els.prevStoryBtn.disabled = idx === 0;
    if (els.nextStoryBtn) els.nextStoryBtn.disabled = idx === state.filtered.length - 1;
    applyFont();

    if (els.modalBackdrop) {
      els.modalBackdrop.classList.add('open');
      els.modalBackdrop.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      if (els.readerSheet) els.readerSheet.scrollTop = 0;
      onScroll();
    }
  }

  function closeModal() {
    stopAloud();
    if (els.modalBackdrop) {
      els.modalBackdrop.classList.remove('open');
      els.modalBackdrop.setAttribute('aria-hidden', 'true');
    }
    document.body.style.overflow = '';
    state.current = -1;
  }

  function toggleFav(id) {
    if (state.favs.has(id)) state.favs.delete(id);
    else state.favs.add(id);
    writeLS(LS.favs, Array.from(state.favs));
    renderCats();
    renderStories();
    const cur = state.filtered[state.current];
    if (cur) syncFavBtn(cur);
  }

  function step(delta) {
    const n = state.current + delta;
    if (n >= 0 && n < state.filtered.length) openStory(state.filtered[n].id);
  }

  function onScroll() {
    if (!els.progressBar || !els.readerSheet) return;
    const max = els.readerSheet.scrollHeight - els.readerSheet.clientHeight;
    const pct = max > 8 ? (els.readerSheet.scrollTop / max) * 100 : 0;
    els.progressBar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  }

  function readAloud() {
    const s = state.filtered[state.current];
    if (!s || !('speechSynthesis' in window)) return;
    stopAloud();
    const clean = String(s.story_text || '').replace(/[#>*_`-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const u = new SpeechSynthesisUtterance(clean.slice(0, 14000));
    u.lang = 'hi-IN';
    u.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const hi = voices.find((v) => /^hi/i.test(v.lang) && /Kiyara|Lekha|Swara|Enhanced/i.test(v.name)) || voices.find((v) => /^hi/i.test(v.lang));
    if (hi) u.voice = hi;
    window.speechSynthesis.speak(u);
  }

  function stopAloud() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function surprise() {
    const pool = STORIES.filter((s) => s.kid_safety === 'safe');
    const list = pool.length ? pool : STORIES;
    if (!list.length) return;
    const pick = list[Math.floor(Math.random() * list.length)];
    state.book = ''; state.cat = 'ALL'; state.favOnly = false; state.q = ''; state.safety = 'all';
    if (els.searchInput) els.searchInput.value = '';
    if (els.safetyFilter) els.safetyFilter.value = 'all';
    renderBooks(); renderCats(); renderStories();
    openStory(pick.id);
  }

  function setNight(on) {
    state.night = !!on;
    document.body.classList.toggle('night', state.night);
    writeLS(LS.night, state.night);
    if (els.nightBtn) {
      els.nightBtn.textContent = state.night ? '☀️ Day Mode' : '🌙 Night Mode';
      els.nightBtn.classList.toggle('active', state.night);
    }
  }

  function setFont(delta) {
    state.font = Math.min(28, Math.max(16, state.font + delta));
    writeLS(LS.font, state.font);
    applyFont();
  }

  function bind() {
    if (els.searchInput) els.searchInput.addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); renderStories(); });
    if (els.safetyFilter) els.safetyFilter.addEventListener('change', (e) => { state.safety = e.target.value; renderStories(); });
    if (els.bookGrid) els.bookGrid.addEventListener('click', (e) => {
      const b = e.target.closest('.book-card');
      if (!b) return;
      const n = b.dataset.book;
      state.book = state.book === n ? '' : n;
      renderBooks(); renderStories();
    });
    if (els.catBar) els.catBar.addEventListener('click', (e) => {
      const p = e.target.closest('.cat-pill');
      if (!p) return;
      if (p.dataset.cat === '__fav') { state.favOnly = !state.favOnly; state.cat = 'ALL'; }
      else { state.favOnly = false; state.cat = p.dataset.cat; }
      renderCats(); renderStories();
    });
    if (els.storyGrid) els.storyGrid.addEventListener('click', (e) => {
      const f = e.target.closest('.fav-btn');
      if (f) { e.stopPropagation(); toggleFav(f.dataset.fav); return; }
      const c = e.target.closest('.story-card');
      if (c) openStory(c.dataset.id);
    });
    if (els.surpriseBtn) els.surpriseBtn.addEventListener('click', surprise);
    if (els.nightBtn) els.nightBtn.addEventListener('click', () => setNight(!state.night));
    if (els.favToggleBtn) els.favToggleBtn.addEventListener('click', () => {
      state.favOnly = !state.favOnly; state.cat = 'ALL';
      renderCats(); renderStories();
      if (els.catBar) els.catBar.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    if (els.closeModalBtn) els.closeModalBtn.addEventListener('click', closeModal);
    if (els.modalBackdrop) els.modalBackdrop.addEventListener('click', (e) => { if (e.target === els.modalBackdrop) closeModal(); });
    if (els.fontDownBtn) els.fontDownBtn.addEventListener('click', () => setFont(-2));
    if (els.fontUpBtn) els.fontUpBtn.addEventListener('click', () => setFont(2));
    if (els.readAloudBtn) els.readAloudBtn.addEventListener('click', readAloud);
    if (els.stopAloudBtn) els.stopAloudBtn.addEventListener('click', stopAloud);
    if (els.modalFavBtn) els.modalFavBtn.addEventListener('click', () => { const cur = state.filtered[state.current]; if (cur) toggleFav(cur.id); });
    if (els.prevStoryBtn) els.prevStoryBtn.addEventListener('click', () => step(-1));
    if (els.nextStoryBtn) els.nextStoryBtn.addEventListener('click', () => step(1));
    if (els.readerSheet) els.readerSheet.addEventListener('scroll', onScroll);
    document.addEventListener('keydown', (e) => {
      if (!els.modalBackdrop || !els.modalBackdrop.classList.contains('open')) return;
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    });
  }

  function init() {
    renderHero();
    setNight(state.night);
    applyFont();
    renderBooks();
    renderCats();
    renderStories();
    bind();
  }

  init();
})();
