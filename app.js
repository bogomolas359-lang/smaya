(() => {
  'use strict';

  /* ============================================================
     утилиты
     ============================================================ */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad2 = n => String(n).padStart(2, '0');
  const MONTHS_FULL = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_SHORT = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];
  const WEEKDAYS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];
  const ART_KINDS = ['blossom', 'meadow', 'sea', 'city', 'rain', 'forest', 'campfire', 'train', 'snow', 'stars', 'room', 'cafe', 'road', 'autumn', 'newyear', 'lake'];
  const SAVE_KEY = 's-maya-progress-v1';
  const SOUND_KEY = 's-maya-sound-v1';

  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
    }
  };

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function plural(n, one, few, many) {
    const n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }
  const memWord = n => plural(n, 'воспоминание', 'воспоминания', 'воспоминаний');
  const memMany = n => plural(n, 'воспоминаний', 'воспоминаний', 'воспоминаний');
  const storyWord = n => plural(n, 'история', 'истории', 'историй');
  const chapterWord = n => plural(n, 'глава', 'главы', 'глав');
  const dayWord = n => plural(n, 'день', 'дня', 'дней');

  /* ============================================================
     иконки
     ============================================================ */
  const ICONS = {
    sound: ['...#.....', '..##..#..', '####.#.#.', '####.#.#.', '####.#.#.', '####...#.', '..##..#..', '...#.....', '.........'],
    mute: ['...#.....', '..##.....', '####.#.#.', '####..#..', '####.#.#.', '####.....', '..##.....', '...#.....', '.........'],
    full: ['###...###', '#.......#', '#.......#', '.........', '.........', '.........', '#.......#', '#.......#', '###...###'],
    unfull: ['#.#...#.#', '.#.....#.', '..#...#..', '.........', '.........', '.........', '..#...#..', '.#.....#.', '#.#...#.#'],
    close: ['#.......#', '.#.....#.', '..#...#..', '...#.#...', '....#....', '...#.#...', '..#...#..', '.#.....#.', '#.......#'],
    left: ['.....#...', '....##...', '...###...', '..####...', '.#####...', '..####...', '...###...', '....##...', '.....#...'],
    right: ['...#.....', '...##....', '...###...', '...####..', '...#####.', '...####..', '...###...', '...##....', '...#.....'],
    home: ['....#....', '...###...', '..#####..', '.#######.', '###...###', '.#.....#.', '.#.###.#.', '.#.#.#.#.', '........'],
    map: ['.........', '...###...', '..#...#..', '.#..#..#.', '#...#...#', '.#..#..#.', '..#...#..', '...###...', '.........'],
    check: ['.........', '.......#.', '......##.', '.....##..', '#...##...', '##.##....', '.###.....', '..#......', '.........'],
    star: ['....#....', '...###...', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.........']
  };
  function iconMarkup(name) {
    const grid = ICONS[name] || ICONS.star;
    let out = '';
    grid.forEach((row, y) => {
      [...row].forEach((c, x) => {
        if (c === '#') out += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
      });
    });
    return `<svg class="ic" viewBox="0 0 9 9" fill="currentColor" aria-hidden="true">${out}</svg>`;
  }
  function setIcon(el, name) {
    if (el) el.innerHTML = iconMarkup(name);
  }

  /* ============================================================
     данные истории
     ============================================================ */
  const story = window.STORY;
  if (!story || !Array.isArray(story.months) || !story.months.length) {
    document.body.innerHTML = '<p style="font-family:monospace;padding:40px;color:#fff">Не найден story.js или в нём нет месяцев.</p>';
    throw new Error('story.js is missing');
  }

  const months = [];
  let calcYear = Number(story.startYear) || new Date().getFullYear();
  let prevMonthNum = null;
  let allMemories = [];

  function parseDate(raw, month, index) {
    let y, mo, d;
    if (typeof raw === 'string') {
      let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
      m = raw.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/);
      if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; }
      m = raw.match(/^(\d{1,2})[.\/](\d{1,2})$/);
      if (m) { d = +m[1]; mo = +m[2]; y = month.year; }
    }
    if (!y || !mo || !d) {
      d = clamp(1 + index, 1, 28);
      mo = month.month;
      y = month.year;
    }
    const date = new Date(y, mo - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
      d = clamp(d, 1, 28);
      return { date: new Date(y, mo - 1, d), day: d, month: mo, year: y };
    }
    return { date, day: d, month: mo, year: y };
  }

  story.months.forEach((raw, monthIndex) => {
    const monthNum = clamp(Number(raw.month) || 1, 1, 12);
    if (raw.year) calcYear = Number(raw.year);
    else if (prevMonthNum != null && monthNum < prevMonthNum) calcYear++;
    prevMonthNum = monthNum;
    const month = {
      index: monthIndex,
      chapter: monthIndex + 1,
      month: monthNum,
      year: calcYear,
      full: MONTHS_FULL[monthNum - 1],
      short: MONTHS_SHORT[monthNum - 1],
      gen: MONTHS_GEN[monthNum - 1],
      quote: raw.quote || '',
      accent: raw.accent || ['#f39bbd', '#8ed0f0', '#ffd25a', '#f6b449', '#d9a86c', '#e07a3e', '#9aa4c8', '#ff8a8a', '#a8c8ff', '#f3a6c8', '#b7e08a', '#c9a7ff'][monthIndex % 12],
      memories: [],
      days: new Map(),
      total: 0,
      seen: 0,
      complete: false
    };
    (raw.memories || []).forEach((m, memoryIndex) => {
      const parsed = parseDate(m.date, month, memoryIndex);
      const art = ART_KINDS.includes(m.art) ? m.art : ART_KINDS[(hashStr(parsed.date.toISOString() + (m.title || '')) + memoryIndex) % ART_KINDS.length];
      const title = String(m.title || 'Без названия');
      const id = m.id || `${parsed.year}-${pad2(parsed.month)}-${pad2(parsed.day)}-${hashStr(title).toString(36)}`;
      const mem = {
        raw: m,
        id,
        monthIndex,
        month: month,
        date: parsed.date,
        day: parsed.day,
        dateMonth: parsed.month,
        year: parsed.year,
        title,
        text: String(m.text || ''),
        dialog: Array.isArray(m.dialog)
          ? m.dialog
              .filter(line => line && typeof line.text === 'string' && line.text.trim())
              .map(line => ({ who: String(line.who || '').trim(), act: !!line.act, text: line.text.trim() }))
          : [],
        photo: m.photo || '',
        video: m.video || '',
        photoFit: m.photoFit === 'contain' ? 'contain' : 'cover',
        art,
        seed: m.seed || hashStr(id + title) % 90000 + 7,
        demo: !!m.demo,
        order: memoryIndex,
        dateLabel: `${parsed.day} ${MONTHS_GEN[parsed.month - 1]} ${parsed.year}`,
        chapterLabel: `ГЛАВА ${String(monthIndex + 1).padStart(2, '0')}`
      };
      month.memories.push(mem);
    });
    month.memories.sort((a, b) => a.date - b.date || a.order - b.order);
    month.memories.forEach(mem => {
      if (!month.days.has(mem.day)) month.days.set(mem.day, []);
      month.days.get(mem.day).push(mem);
      allMemories.push(mem);
    });
    month.total = month.memories.length;
    months.push(month);
  });

  const chapterTotal = months.length;

  /* ============================================================
     прогресс
     ============================================================ */
  const state = {
    viewed: new Set(store.get(SAVE_KEY, []).filter(x => typeof x === 'string')),
    selected: 0,
    cal: null,
    viewer: null,
    confirm: null,
    screen: 'home',
    introShown: false,
    soundOn: store.get(SOUND_KEY, true) !== false
  };
  // убираем отметки, которых больше нет в истории
  const validIds = new Set(allMemories.map(m => m.id));
  state.viewed = new Set([...state.viewed].filter(id => validIds.has(id)));
  saveProgress();

  function saveProgress() {
    store.set(SAVE_KEY, [...state.viewed]);
  }
  function isViewed(mem) { return state.viewed.has(mem.id); }
  function seenInMonth(month) { return month.memories.reduce((n, m) => n + (isViewed(m) ? 1 : 0), 0); }
  function updateMonthProgress(month) {
    month.seen = seenInMonth(month);
    month.complete = month.total > 0 && month.seen === month.total;
  }
  function allMonthsComplete() {
    return months.length > 0 && months.every(m => {
      updateMonthProgress(m);
      return m.complete;
    });
  }
  function totalSeen() { return allMemories.reduce((n, m) => n + (isViewed(m) ? 1 : 0), 0); }
  function nextUnfinishedMonth() {
    for (const m of months) {
      updateMonthProgress(m);
      if (!m.complete) return m.index;
    }
    return Math.max(0, months.length - 1);
  }
  function uniqueDays() {
    const set = new Set();
    allMemories.forEach(m => set.add(`${m.year}-${pad2(m.dateMonth)}-${pad2(m.day)}`));
    return set.size;
  }
  function markViewed(mem) {
    if (state.viewed.has(mem.id)) return false;
    state.viewed.add(mem.id);
    saveProgress();
    return true;
  }

  /* ============================================================
     звук
     ============================================================ */
  const Sound = (() => {
    const STEP = .285;
    const chords = [
      [53, 57, 60, 64], // Fmaj7
      [48, 52, 55, 59], // Cmaj7
      [50, 53, 57, 60], // Dm7
      [46, 50, 53, 57]  // Bbmaj7
    ];
    let ac = null, master = null, musicGain = null, filter = null;
    let timer = null, step = 0, nextTime = 0, started = false;
    let noiseBuf = null;
    const midi = n => 440 * Math.pow(2, (n - 69) / 12);

    function ensure() {
      if (!state.soundOn) return null;
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = .9;
        filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1900;
        musicGain = ac.createGain();
        musicGain.gain.value = .9;
        filter.connect(musicGain);
        musicGain.connect(master);
        master.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac;
    }

    function tone(freq, at, dur, type, vol, dest) {
      if (!ac || !dest) return;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, at);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol, at + .02);
      g.gain.exponentialRampToValueAtTime(.0001, at + dur);
      o.connect(g); g.connect(dest);
      o.start(at); o.stop(at + dur + .05);
    }

    function scheduleStep(i, at) {
      const chord = chords[Math.floor(i / 8) % chords.length];
      const local = i % 8;
      if (local === 0) {
        chord.forEach((n, k) => tone(midi(n), at, STEP * 8 + .35, 'triangle', .022 - k * .002, filter));
        tone(midi(chord[0] - 12), at, STEP * 8 + .3, 'sine', .035, filter);
      }
      if (i % 2 === 0) {
        const n = chord[(i / 2) % chord.length] + 12;
        tone(midi(n), at + .01, .24, 'square', .011, filter);
      }
      if (i % 4 === 2) {
        const n = chord[(i / 2 + 2) % chord.length] + 24;
        tone(midi(n), at + .03, .16, 'triangle', .006, filter);
      }
    }

    function pump() {
      if (!started || !ac || !state.soundOn) return;
      while (nextTime < ac.currentTime + 1.1) {
        scheduleStep(step, nextTime);
        step = (step + 1) % 32;
        nextTime += STEP;
      }
    }
    function startMusic() {
      if (!state.soundOn || started) return;
      if (!ensure()) return;
      started = true;
      step = 0;
      nextTime = ac.currentTime + .12;
      musicGain.gain.cancelScheduledValues(ac.currentTime);
      musicGain.gain.setValueAtTime(.0001, ac.currentTime);
      musicGain.gain.linearRampToValueAtTime(.85, ac.currentTime + 1.4);
      pump();
      clearInterval(timer);
      timer = setInterval(pump, 300);
    }
    function stopMusic() {
      if (!ac || !started) return;
      started = false;
      clearInterval(timer);
      timer = null;
      if (musicGain) {
        musicGain.gain.cancelScheduledValues(ac.currentTime);
        musicGain.gain.linearRampToValueAtTime(.0001, ac.currentTime + .5);
      }
    }
    function toggle() {
      state.soundOn = !state.soundOn;
      store.set(SOUND_KEY, state.soundOn);
      updateSoundUI();
      if (state.soundOn) { ensure(); startMusic(); sfx('click'); }
      else stopMusic();
    }
    function noise(at, dur, vol, fType, fFreq, dest) {
      if (!ac || !dest) return;
      if (!noiseBuf) {
        const len = ac.sampleRate;
        noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      const s = ac.createBufferSource();
      s.buffer = noiseBuf;
      const f = ac.createBiquadFilter();
      f.type = fType || 'bandpass';
      f.frequency.setValueAtTime(fFreq || 1200, at);
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(.0001, at + dur);
      s.connect(f); f.connect(g); g.connect(dest);
      s.start(at); s.stop(at + dur + .05);
    }

    function sfx(kind) {
      if (!state.soundOn) return;
      if (!ensure()) return;
      const now = ac.currentTime + .01;
      const out = ac.createGain(); out.gain.value = .16; out.connect(ac.destination);
      if (kind === 'open') {
        [0, 4, 7, 12].forEach((n, i) => tone(midi(60 + n), now + i * .07, .32, 'triangle', .16, out));
      } else if (kind === 'page') {
        [72, 76, 79, 84].forEach((n, i) => tone(midi(n), now + i * .045, .22, 'triangle', .10, out));
        noise(now, .3, .10, 'bandpass', 2400, out);
      } else if (kind === 'hop') {
        tone(midi(84), now, .07, 'square', .05, out);
        tone(midi(91), now + .04, .06, 'square', .04, out);
        noise(now, .04, .03, 'bandpass', 2200, out);
      } else if (kind === 'shutter') {
        noise(now, .05, .3, 'highpass', 2500, out);
        noise(now + .07, .08, .2, 'highpass', 3500, out);
      } else if (kind === 'pop') {
        tone(midi(72 + Math.random() * 8), now, .16, 'triangle', .18, out);
        noise(now, .22, .08, 'lowpass', 1300, out);
      } else if (kind === 'bell') {
        [88, 91, 96].forEach((n, i) => tone(midi(n), now + i * .09, 1.1, 'sine', .08, out));
      } else if (kind === 'chest') {
        [72, 76, 79, 84, 88].forEach((n, i) => tone(midi(n), now + i * .07, .34, 'square', .06, out));
        noise(now, .45, .08, 'highpass', 3000, out);
      } else if (kind === 'stamp') {
        tone(150, now, .18, 'sine', .22, out);
        tone(90, now + .03, .24, 'triangle', .12, out);
        noise(now, .12, .18, 'lowpass', 500, out);
      } else if (kind === 'final') {
        [60, 64, 67, 72, 76].forEach((n, i) => tone(midi(n), now + i * .1, .6, 'triangle', .12, out));
      } else if (kind === 'no') {
        tone(180, now, .16, 'square', .08, out);
        tone(140, now + .1, .18, 'square', .06, out);
      } else {
        tone(520, now, .08, 'square', .07, out);
        tone(700, now + .04, .08, 'triangle', .04, out);
      }
    }
    return { toggle, sfx, startMusic, stopMusic, ensure };
  })();

  function updateSoundUI() {
    ['btnSoundHome', 'btnSoundMap', 'btnSoundFin'].forEach(id => {
      const b = $('#' + id);
      if (!b) return;
      setIcon(b, state.soundOn ? 'sound' : 'mute');
      b.setAttribute('aria-label', state.soundOn ? 'Выключить звук' : 'Включить звук');
      b.classList.toggle('muted', !state.soundOn);
    });
  }

  /* ============================================================
     фон и экраны
     ============================================================ */
  const homeCanvas = $('#homeCanvas');
  const mapCanvas = $('#mapCanvas');
  const finaleCanvas = $('#finaleCanvas');
  const homeScreen = $('#home');
  const mapScreen = $('#mapScreen');
  const finaleScreen = $('#finaleScreen');
  const introView = $('#introView');
  const titleView = $('#titleView');
  let raf = null, lastFrame = 0, resizeTimer = null;
  let homeSceneOn = true;

  function frameLoop(ts) {
    raf = requestAnimationFrame(frameLoop);
    if (ts - lastFrame < 42) return;
    lastFrame = ts;
    const time = ts / 1000;
    try {
      if (state.screen === 'home' && homeSceneOn) PixelArt.frameHome(homeCanvas, time);
      else if (state.screen === 'finale') PixelArt.frameFinale(finaleCanvas, time);
    } catch (e) { /* рисуем, пока можем */ }
  }

  function showScreen(name) {
    if (name !== 'finale') stopFinaleSeq();
    state.screen = name;
    homeScreen.classList.toggle('is-hidden', name !== 'home');
    mapScreen.classList.toggle('is-hidden', name !== 'map');
    finaleScreen.classList.toggle('is-hidden', name !== 'finale');
    closeOverlay('calendar', true);
    closeOverlay('viewer', true);
    if (name === 'map') {
      if (ensureWorld()) {
        WorldMap.resize();
        WorldMap.setProgress(months, state.selected);
        WorldMap.start();
      }
      updateMapHUD();
    } else {
      WorldMap.stop();
    }
    if (name === 'finale') {
      renderFinale();
      $('.finale-inner').scrollTop = 0;
    }
  }

  function setupHome() {
    const title = (story.title || 'С МАЯ').trim();
    $('#logoTitle').textContent = title;
    $('#logoSub').textContent = story.subtitle || 'история, которая начинается в мае';
    $('#titleEyebrow').textContent = story.eyebrow || 'история в главах';
    $('#brandHome').textContent = title.length <= 8 ? title : 'ИСТОРИЯ';
    const cast = Array.isArray(story.cast) ? story.cast.filter(Boolean) : [];
    if (cast.length) {
      $('#castLine').textContent = 'в главных ролях: ' + cast.join(' · ');
      $('#castLine').classList.remove('is-hidden');
    }
    const total = allMemories.length;
    $('#loadedLine').textContent = `${total} ${memWord(total)} · ${chapterTotal} ${chapterWord(chapterTotal)} · история начинается с мая`;
    const loadedNoDemo = allMemories.filter(m => !m.demo).length;
    if (total && !loadedNoDemo) {
      $('#loadedLine').textContent += ' · пока это демо';
    }
    updateTitleUI();
    updateSoundUI();
  }

  function updateTitleUI() {
    const hasProgress = state.viewed.size > 0;
    const complete = allMonthsComplete();
    const btn = $('#btnStart');
    if (complete) btn.textContent = '▶ К КАРТЕ';
    else btn.textContent = hasProgress ? '▶ ПРОДОЛЖИТЬ' : '▶ НАЧАТЬ';
    $('#btnReset').classList.toggle('is-hidden', !hasProgress);
    $('#btnTitleFinale').classList.toggle('is-hidden', !complete);
    updateSoundUI();
  }

  function enterTitle() {
    state.introShown = true;
    homeSceneOn = true;
    introView.classList.add('is-hidden');
    titleView.classList.remove('is-hidden');
    $('#tapme')?.classList.add('is-hidden');
    updateTitleUI();
    Sound.ensure();
    Sound.startMusic();
  }

  function openIntro() {
    if (state.introShown) return;
    const wrap = $('#envelopeWrap');
    wrap.classList.add('opening');
    $('#tapme').classList.add('is-hidden');
    Sound.ensure();
    Sound.sfx('open');
    const flash = $('#flash');
    setTimeout(() => {
      flash.classList.add('on');
      setTimeout(() => {
        enterTitle();
        requestAnimationFrame(() => flash.classList.remove('on'));
      }, 70);
    }, 330);
    setTimeout(() => {
      wrap.classList.remove('opening');
      wrap.classList.add('is-hidden');
    }, 1000);
  }

  function startMap() {
    Sound.ensure();
    Sound.startMusic();
    state.selected = nextUnfinishedMonth();
    showScreen('map');
    updateProgressUI();
    WorldMap.select(state.selected);
    if (!state.viewed.size) setTimeout(() => toast('история начинается в мае'), 650);
  }

  function backHome() {
    closeOverlay('calendar');
    closeOverlay('viewer');
    showScreen('home');
    enterTitle();
  }

  /* ============================================================
     карта
     ============================================================ */
  let worldReady = false;

  function hideMapHint() {
    const h = $('#mapHint');
    if (h) h.classList.add('is-hidden');
  }

  function ensureWorld() {
    if (worldReady) return true;
    if (!window.WorldMap || !mapCanvas) return false;
    worldReady = WorldMap.init({
      canvas: mapCanvas,
      months,
      names: Array.isArray(story.cast) ? story.cast : [],
      selected: state.selected,
      onSelect(i) {
        selectMonth(i, { silent: true, travel: false });
      },
      onOpenMonth(i) {
        selectMonth(i, { silent: true, travel: false });
        openCalendar(i, { fromWorld: true });
      },
      onFinale() {
        openFinale();
      },
      onInteract() {
        hideMapHint();
      }
    });
    if (worldReady) {
      buildMapMonthList();
      WorldMap.setProgress(months, state.selected);
      updateMapHUD();
    }
    return worldReady;
  }

  function buildMapMonthList() {
    const grid = $('#mapMonthsGrid');
    if (!grid) return;
    grid.replaceChildren();
    months.forEach((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mi';
      b.dataset.i = i;
      b.innerHTML = '<span class="mk" aria-hidden="true"></span><span></span>';
      b.lastChild.textContent = m.short;
      b.title = `${m.full} ${m.year}`;
      b.setAttribute('aria-label', `${m.full}: ${m.total} ${memWord(m.total)}`);
      b.addEventListener('click', () => selectMonth(i, { travel: true }));
      b.addEventListener('dblclick', () => openCalendar(i));
      grid.append(b);
    });
    if (window.innerWidth < 720) {
      $('#mapMonths')?.classList.add('is-min');
      $('#mapMonthsHead')?.setAttribute('aria-expanded', 'false');
    }
  }

  function mapDoneCount() {
    return months.reduce((n, m) => {
      updateMonthProgress(m);
      return n + (m.complete ? 1 : 0);
    }, 0);
  }

  function updateMapHUD() {
    const done = mapDoneCount();
    const cnt = $('#mapMonthsCount');
    if (cnt) cnt.textContent = `${done}/${chapterTotal}`;
    $$('#mapMonthsGrid .mi').forEach((b, i) => {
      const m = months[i];
      if (!m) return;
      updateMonthProgress(m);
      b.classList.toggle('done', m.complete);
      b.classList.toggle('part', m.seen > 0 && !m.complete);
      b.classList.toggle('left', m.seen === 0);
      b.classList.toggle('here', i === state.selected);
      b.setAttribute('aria-current', i === state.selected ? 'true' : 'false');
    });
    const sel = months[state.selected];
    const prev = months[state.selected - 1], next = months[state.selected + 1];
    const bp = $('#mapPrev'), bn = $('#mapNext');
    if (bp) {
      bp.disabled = !prev;
      const l = bp.querySelector('.ms-label');
      if (l) l.textContent = prev ? prev.short : '';
    }
    if (bn) {
      bn.disabled = !next;
      const l = bn.querySelector('.ms-label');
      if (l) l.textContent = next ? next.short : '';
    }
    const act = $('#btnOpenMonth');
    if (act && sel) {
      updateMonthProgress(sel);
      act.disabled = !sel.total;
      act.textContent = !sel.total ? 'ПОКА ПУСТО'
        : sel.complete ? `↺ ПЕРЕСМОТРЕТЬ: ${sel.short}`
        : `✦ ОТКРЫТЬ: ${sel.short}`;
      act.setAttribute('aria-label', sel.total
        ? `${sel.complete ? 'Пересмотреть' : 'Открыть'} ${sel.full}`
        : 'В этой главе пока пусто');
    }
    const all = allMonthsComplete();
    const fb = $('#btnMapFinale');
    if (fb) fb.classList.toggle('is-hidden', !all);
    const names = $('#mapNames');
    if (names) {
      const cast = Array.isArray(story.cast) ? story.cast.filter(Boolean) : [];
      names.textContent = cast.length ? cast.join(' · ') : (story.title || 'НАША ИСТОРИЯ');
    }
    if (worldReady) WorldMap.setProgress(months, state.selected);
  }

  function selectMonth(i, opts = {}) {
    if (!months[i]) return;
    state.selected = i;
    updateMapHUD();
    if (opts.travel && worldReady) WorldMap.focusMonth(i, false);
    if (!opts.silent) Sound.sfx('click');
    if (opts.announce) {
      const m = months[i];
      toast(m.complete ? `${m.full}: глава пройдена` : `${m.full}: открыто ${m.seen} из ${m.total}`);
    }
  }

  function updateProgressUI() {
    updateMapHUD();
    updateTitleUI();
  }

  function stepMonth(delta) {
    const i = state.selected + delta;
    if (!months[i]) return;
    selectMonth(i, { travel: true });
    Sound.sfx('page');
  }

  function toggleMonthList(force) {
    const box = $('#mapMonths'), head = $('#mapMonthsHead');
    if (!box || !head) return;
    const min = typeof force === 'boolean' ? force : !box.classList.contains('is-min');
    box.classList.toggle('is-min', min);
    head.setAttribute('aria-expanded', String(!min));
    Sound.sfx('page');
  }

  /* ============================================================
     календарь
     ============================================================ */
  const calendarScreen = $('#calendarScreen');
  const calGrid = $('#calGrid');
  const calStamp = $('#calStamp');
  let stampTimer = null;

  /* герои прыгают по календарю, как в примере */
  const calToken = $('#calToken');
  const TOKEN = { heroes: [], ready: false };
  const TOKEN_DIRS = ['down', 'left', 'right'];
  const lerp = (a, b, t) => a + (b - a) * t;

  function loadTokenHeroes() {
    ['maksim', 'tanya'].forEach((base, k) => {
      const F = {};
      let pending = TOKEN_DIRS.length;
      TOKEN_DIRS.forEach(d => {
        const img = new Image();
        img.onload = () => {
          F[d] = img;
          if (--pending === 0) {
            TOKEN.heroes[k] = F;
            if (TOKEN.heroes.filter(Boolean).length === 2) {
              TOKEN.ready = true;
              drawToken('down', null);
              placeToken(calGrid.querySelector('.day[data-day]'));
            }
          }
        };
        img.onerror = () => { pending--; };
        img.src = `sprites/${base}-${d}.png?v=2`;
      });
    });
  }

  function drawToken(dir, phase) {
    if (!TOKEN.ready || !calToken) return;
    const ctx = calToken.getContext('2d');
    ctx.clearRect(0, 0, calToken.width, calToken.height);
    ctx.imageSmoothingEnabled = false;
    const gap = 6, w = 22;
    TOKEN.heroes.forEach((F, k) => {
      const img = F[dir] || F.down;
      const bob = phase == null ? 0 : Math.round(Math.sin(Math.PI * clamp(phase - .12 * k, 0, 1)) * 2);
      ctx.drawImage(img, k * (w + gap), bob);
    });
  }

  function tokenCellPos(el) {
    const book = $('#book');
    let x = 0, y = 0, e = el;
    while (e && e !== book) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }

  function placeToken(el, lift = 0) {
    if (!calToken) return;
    if (!TOKEN.ready || !el) { calToken.classList.add('is-hidden'); return; }
    const p = tokenCellPos(el);
    calToken.classList.remove('is-hidden');
    const maxX = Math.max(0, $('#book').clientWidth - calToken.width);
    calToken.style.left = clamp(p.x + p.w / 2 - calToken.width / 2, 0, maxX) + 'px';
    calToken.style.top = (p.y + p.h - calToken.height - 2 - lift) + 'px';
  }

  async function hopToDay(day) {
    const cal = state.cal;
    if (!cal) return;
    const from = cal.cursor || day;
    const cell = d => calGrid.querySelector(`.day[data-day="${d}"]`);
    if (from === day) { placeToken(cell(day)); return; }
    const dir = day > from ? 1 : -1;
    const steps = [];
    for (let d = from + dir; dir > 0 ? d <= day : d >= day; d += dir) steps.push(d);
    const per = clamp(2600 / steps.length, 120, 220);
    const side = dir < 0 ? 'left' : 'right';
    drawToken(side, 0);
    for (const d of steps) {
      const fromCell = cell(cal.cursor), toCell = cell(d);
      if (!fromCell || !toCell) { cal.cursor = d; continue; }
      const a = tokenCellPos(fromCell);
      const b = tokenCellPos(toCell);
      Sound.sfx('hop');
      const t0 = performance.now();
      await new Promise(res => {
        const step = now => {
          const q = clamp((now - t0) / per, 0, 1);
          const arc = Math.sin(q * Math.PI) * a.h * .55;
          const maxX = Math.max(0, $('#book').clientWidth - calToken.width);
          calToken.style.left = clamp(lerp(a.x, b.x, q) + a.w / 2 - calToken.width / 2, 0, maxX) + 'px';
          calToken.style.top = (lerp(a.y, b.y, q) + a.h - calToken.height - 2 - arc) + 'px';
          drawToken(side, q);
          if (q < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
      cal.cursor = d;
    }
    drawToken('down', null);
    placeToken(cell(day));
  }

  async function goToDay(day) {
    if (!state.cal || state.cal.busy) return;
    state.cal.busy = true;
    await hopToDay(day);
    state.cal.busy = false;
    openViewer(state.cal.index, day, 0);
  }

  function buildWeekdays() {
    const week = $('#calWeek');
    week.replaceChildren();
    WEEKDAYS.forEach(d => {
      const s = document.createElement('span');
      s.textContent = d;
      week.append(s);
    });
  }

  function thumbFor(mem) {
    if (mem.photo) return mem.photo;
    return PixelArt.artURL(mem.art, mem.seed);
  }
  function cssUrl(url) {
    return 'url("' + String(url).replace(/"/g, '%22') + '")';
  }

  function renderCalendar() {
    if (!state.cal) return;
    const m = months[state.cal.index];
    updateMonthProgress(m);
    $('#calChapter').textContent = `ГЛАВА ${String(m.chapter).padStart(2, '0')}`;
    $('#calMonth').textContent = m.full;
    $('#calYear').textContent = String(m.year);
    $('#calQuote').textContent = m.quote || '';
    if (calStamp) { calStamp.classList.remove('on'); }
    // сетка
    calGrid.replaceChildren();
    const first = new Date(m.year, m.month - 1, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(m.year, m.month, 0).getDate();
    const now = new Date();
    for (let i = 0; i < offset; i++) {
      const filler = document.createElement('div');
      filler.className = 'day filler';
      calGrid.append(filler);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dayMems = m.days.get(d) || [];
      const isToday = now.getFullYear() === m.year && now.getMonth() === m.month - 1 && now.getDate() === d;
      if (!dayMems.length) {
        const cell = document.createElement('div');
        cell.className = 'day no-mem' + (isToday ? ' today' : '');
        cell.dataset.day = d;
        const num = document.createElement('span');
        num.className = 'day-num';
        num.textContent = d;
        cell.append(num);
        calGrid.append(cell);
        continue;
      }
      const seen = dayMems.filter(isViewed).length;
      const allSeen = seen === dayMems.length;
      const partial = seen > 0 && !allSeen;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'day has-mem' + (allSeen ? ' is-seen' : '') + (partial ? ' is-partial' : '') + (isToday ? ' today' : '');
      cell.dataset.day = d;
      cell.style.setProperty('--accent', m.accent);
      cell.setAttribute('aria-label', `${d} ${m.gen}, ${dayMems.length} ${memWord(dayMems.length)}, просмотрено ${seen}`);
      const num = document.createElement('span');
      num.className = 'day-num';
      num.textContent = d;
      cell.append(num);
      if (!allSeen) {
        const dot = document.createElement('span');
        dot.className = 'day-dot';
        cell.append(dot);
      }
      if (seen > 0) {
        const thumb = document.createElement('span');
        thumb.className = 'day-thumb';
        thumb.style.backgroundImage = cssUrl(thumbFor(dayMems[0]));
        cell.append(thumb);
      }
      if (dayMems.length > 1) {
        const badge = document.createElement('span');
        badge.className = 'day-badge';
        badge.textContent = dayMems.length;
        cell.append(badge);
      }
      if (!allSeen && seen > 0) {
        const bar = document.createElement('span');
        bar.className = 'day-bar';
        const fill = document.createElement('i');
        fill.style.width = (seen / dayMems.length * 100).toFixed(1) + '%';
        bar.append(fill);
        cell.append(bar);
      }
      cell.addEventListener('click', () => goToDay(d));
      calGrid.append(cell);
    }
    // герои стоят на дне, с которого начнётся прыжок
    if (state.cal) {
      const memDays = [...m.days.keys()].sort((a, b) => a - b);
      if (!state.cal.cursor || !m.days.has(state.cal.cursor)) {
        const today = now.getFullYear() === m.year && now.getMonth() === m.month - 1 ? now.getDate() : null;
        state.cal.cursor = today && m.days.has(today) ? today : (memDays[0] || 1);
      }
      requestAnimationFrame(() => placeToken(calGrid.querySelector(`.day[data-day="${state.cal.cursor}"]`)));
    }
    const totalSlots = offset + daysInMonth;
    const tail = (7 - totalSlots % 7) % 7;
    for (let i = 0; i < tail; i++) {
      const filler = document.createElement('div');
      filler.className = 'day filler';
      calGrid.append(filler);
    }
    // статус
    const status = $('#calStatus');
    status.replaceChildren();
    const dot = document.createElement('span');
    dot.className = 'cst-dot' + (m.complete ? ' done' : '');
    const stext = document.createElement('span');
    stext.textContent = m.complete
      ? `глава пройдена · ${m.seen} из ${m.total}`
      : `открыто ${m.seen} из ${m.total} ${memMany(m.total)}`;
    status.append(dot, stext);
    // низ
    const prev = months[state.cal.index - 1];
    const next = months[state.cal.index + 1];
    const prevBtn = $('#calPrev'), nextBtn = $('#calNext');
    prevBtn.disabled = !prev;
    nextBtn.disabled = !next;
    prevBtn.textContent = '◀';
    nextBtn.textContent = '▶';
    prevBtn.title = prev ? prev.full : '';
    nextBtn.title = next ? next.full : '';
    $('#calProgress').textContent = m.total
      ? `просмотрено ${m.seen} из ${m.total} ${memMany(m.total)}`
      : 'в этой главе пока пусто';
  }

  function openCalendar(i, opts = {}) {
    const m = months[i];
    if (!m) return;
    if (!m.total) { toast('в этой главе пока нет воспоминаний'); return; }
    updateMonthProgress(m);
    state.selected = i;
    if (worldReady) {
      if (!opts.fromWorld) WorldMap.focusMonth(i, false);
      WorldMap.select(i);
    }
    updateMapHUD();
    state.cal = { index: i, completedAtOpen: m.complete, cursor: null, busy: false };
    renderCalendar();
    calendarScreen.classList.remove('is-hidden');
    Sound.sfx('open');
    requestAnimationFrame(() => {
      placeToken(calGrid.querySelector(`.day[data-day="${state.cal.cursor}"]`));
      $('#calClose')?.focus({ preventScroll: true });
    });
  }

  function closeCalendar() {
    if (!state.cal) {
      calendarScreen.classList.add('is-hidden');
      return;
    }
    if (state.cal.busy) return;
    const selected = state.selected;
    calendarScreen.classList.add('is-hidden');
    state.cal = null;
    if (stampTimer) { clearTimeout(stampTimer); stampTimer = null; }
    calStamp?.classList.remove('on');
    updateProgressUI();
    if (worldReady) WorldMap.select(selected);
    const item = $(`#mapMonthsGrid .mi[data-i="${selected}"]`);
    if (item) item.focus({ preventScroll: true });
    Sound.sfx('page');
  }

  function shiftCalendar(delta) {
    if (!state.cal || state.cal.busy) return;
    const next = state.cal.index + delta;
    if (!months[next]) return;
    state.cal.index = next;
    state.selected = next;
    state.cal.cursor = null;
    state.cal.completedAtOpen = months[next].complete;
    selectMonth(next, { silent: true, travel: false });
    if (worldReady) WorldMap.select(next);
    renderCalendar();
    Sound.sfx('page');
  }

  function showCalendarStamp() {
    if (!calStamp) return;
    calStamp.classList.remove('on');
    void calStamp.offsetWidth;
    calStamp.classList.add('on');
    if (stampTimer) clearTimeout(stampTimer);
    stampTimer = setTimeout(() => {
      calStamp.classList.remove('on');
      stampTimer = null;
    }, 1900);
  }

  /* ============================================================
     просмотр воспоминания
     ============================================================ */
  const viewerScreen = $('#viewerScreen');
  const viewerMedia = $('#viewerMedia');
  const viewerNav = $('#viewerNav');
  const viewerStrip = $('#viewerStrip');

  function renderViewer() {
    const v = state.viewer;
    if (!v) return;
    const mem = v.list[v.index];
    const m = months[v.monthIndex];
    const art = PixelArt.artURL(mem.art, mem.seed);
    viewerMedia.style.backgroundImage = cssUrl(art);
    viewerMedia.replaceChildren();
    if (mem.video) {
      const vid = document.createElement('video');
      vid.controls = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      vid.src = mem.video;
      vid.poster = art;
      vid.setAttribute('aria-label', mem.title);
      vid.addEventListener('error', () => {
        if (!viewerMedia.contains(vid)) return;
        const img = document.createElement('img');
        img.src = art;
        img.alt = mem.title;
        img.className = 'pixel develop';
        viewerMedia.replaceChildren(img);
      }, { once: true });
      viewerMedia.append(vid);
    } else {
      const img = document.createElement('img');
      img.alt = mem.title;
      img.src = mem.photo || art;
      img.className = 'develop' + (mem.photo ? '' : ' pixel') + (mem.photo && mem.photoFit === 'contain' ? ' contain' : '');
      if (mem.photo) {
        img.addEventListener('error', () => {
          img.src = art;
          img.classList.add('pixel');
          img.classList.remove('contain');
        }, { once: true });
      }
      viewerMedia.append(img);
    }
    $('#viewerTitle').textContent = mem.title;
    $('#viewerText').textContent = mem.text;
    $('#viewerText').classList.toggle('is-hidden', !mem.text);
    const dialog = $('#viewerDialog');
    dialog.replaceChildren();
    dialog.classList.toggle('is-hidden', !mem.dialog.length);
    mem.dialog.forEach(line => {
      const row = document.createElement('p');
      row.className = 'vdlg' + (line.act ? ' is-act' : '');
      if (line.who) {
        const who = document.createElement('span');
        who.className = 'vdlg-who';
        who.textContent = line.who;
        row.append(who, document.createTextNode(line.text));
      } else {
        row.textContent = line.text;
      }
      dialog.append(row);
    });
    $('#viewerDate').textContent = mem.dateLabel;
    $('#viewerCount').textContent = v.list.length > 1
      ? `${mem.chapterLabel} · ${v.index + 1} / ${v.list.length}`
      : mem.chapterLabel;
    $('#viewerDemo').classList.toggle('is-hidden', !mem.demo);
    // навигация по дню
    viewerNav.classList.toggle('is-hidden', v.list.length < 2);
    viewerStrip.replaceChildren();
    if (v.list.length > 1) {
      v.list.forEach((item, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.backgroundImage = cssUrl(thumbFor(item));
        b.className = i === v.index ? 'on' : '';
        b.setAttribute('aria-label', item.title);
        b.title = item.title;
        b.addEventListener('click', () => {
          if (state.viewer) {
            state.viewer.index = i;
            renderViewer();
            Sound.sfx('page');
          }
        });
        viewerStrip.append(b);
      });
    }
    // отметка о просмотре
    if (!isViewed(mem)) {
      markViewed(mem);
      v.dirty = true;
    }
  }

  function openViewer(monthIndex, day, index = 0) {
    const m = months[monthIndex];
    const list = m && m.days.get(day);
    if (!list || !list.length) return;
    state.viewer = { monthIndex, day, list, index: clamp(index, 0, list.length - 1), dirty: false };
    renderViewer();
    viewerScreen.classList.remove('is-hidden');
    Sound.sfx('shutter');
    requestAnimationFrame(() => $('#viewerClose')?.focus({ preventScroll: true }));
  }

  function stepViewer(delta) {
    const v = state.viewer;
    if (!v || v.list.length < 2) return;
    v.index = (v.index + delta + v.list.length) % v.list.length;
    renderViewer();
    Sound.sfx('page');
  }

  function closeViewer() {
    const v = state.viewer;
    if (!v) {
      viewerScreen.classList.add('is-hidden');
      return;
    }
    const monthIndex = v.monthIndex;
    const day = v.day;
    const dirty = v.dirty;
    const calWasComplete = state.cal ? state.cal.completedAtOpen : true;
    const calWasOpen = state.cal && !calendarScreen.classList.contains('is-hidden');
    viewerMedia.replaceChildren();
    viewerScreen.classList.add('is-hidden');
    state.viewer = null;
    if (dirty) {
      updateMonthProgress(months[monthIndex]);
      updateProgressUI();
      if (calWasOpen && state.cal) {
        renderCalendar();
        const nowComplete = months[monthIndex].complete;
        if (nowComplete && !calWasComplete) {
          state.cal.completedAtOpen = true;
          showCalendarStamp();
          Sound.sfx('stamp');
          setTimeout(() => Sound.sfx('chest'), 260);
          const all = allMonthsComplete();
          setTimeout(() => toast(all ? 'все главы пройдены — финал открыт' : 'глава пройдена'), 500);
        }
      }
    }
    if (calWasOpen && state.cal) {
      const dayBtn = $(`#calGrid .day[data-day="${day}"]`);
      if (dayBtn) dayBtn.focus({ preventScroll: true });
      else $('#calClose')?.focus({ preventScroll: true });
    }
    Sound.sfx('page');
  }

  /* ============================================================
     финал
     ============================================================ */
  function renderFinale() {
    const fin = story.finale || {};
    $('#letterTitle').textContent = fin.title || 'И это только начало';
    $('#letterBody').textContent = fin.body || 'Продолжение следует…';
    $('#letterSign').textContent = fin.signature || 'с мая — и дальше';
    const cast = Array.isArray(story.cast) ? story.cast.filter(Boolean) : [];
    const castEl = $('#letterCast');
    if (cast.length) {
      castEl.replaceChildren();
      const label = document.createElement('div');
      label.textContent = 'В ГЛАВНЫХ РОЛЯХ';
      const names = document.createElement('b');
      names.textContent = cast.join(' · ');
      castEl.append(label, names);
      castEl.classList.remove('is-hidden');
    } else {
      castEl.classList.add('is-hidden');
    }
    const stats = $('#finaleStats');
    stats.replaceChildren();
    const items = [
      [allMemories.length, memWord(allMemories.length)],
      [chapterTotal, chapterWord(chapterTotal)],
      [uniqueDays(), dayWord(uniqueDays()) + ' с историями']
    ];
    items.forEach(([num, label]) => {
      const s = document.createElement('div');
      s.className = 'stat';
      const b = document.createElement('b');
      b.textContent = num;
      const span = document.createElement('span');
      span.textContent = label;
      s.append(b, span);
      stats.append(s);
    });
  }

  /* финал как в примере: тропинка через весь год и сердце из фото */
  const finalePath = $('#finalePath');
  const finaleHeart = $('#finaleHeart');
  const finaleCenter = $('#finaleCenter');
  const finaleSkip = $('#finaleSkip');
  let finaleSeq = null;

  function stopFinaleSeq() {
    if (!finaleSeq) return;
    cancelAnimationFrame(finaleSeq.raf);
    finaleSeq.timers.forEach(clearTimeout);
    finaleSeq = null;
  }

  function finaleShowFinal() {
    stopFinaleSeq();
    finalePath.classList.add('is-hidden');
    finaleHeart.classList.add('is-hidden');
    finaleHeart.replaceChildren();
    finaleHeart.style.opacity = 1;
    finaleHeart.style.transition = '';
    finaleCenter.classList.add('is-hidden');
    finaleCenter.classList.remove('on');
    finaleSkip.classList.add('is-hidden');
    $('#finaleStats').classList.remove('is-hidden');
    $('.finale-kicker').classList.remove('is-hidden');
    $('#letter').classList.remove('is-hidden');
    $('.finale-actions').classList.remove('is-hidden');
  }

  function drawFinalePath(seq, dur, done) {
    const cv = finalePath;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const N = 160, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      pts.push([w * .06 + u * w * .88, h * .78 - u * h * .5 - Math.sin(u * Math.PI * 2.4) * h * .1]);
    }
    const t0 = performance.now();
    const step = now => {
      if (finaleSeq !== seq) return;
      const q = clamp((now - t0) / dur, 0, 1);
      const upto = Math.floor(q * N);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < upto; i++) {
        const [x, y] = pts[i];
        ctx.fillStyle = '#241a2e';
        ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 7, 7);
        ctx.fillStyle = i % 8 < 4 ? '#c99a5e' : '#e9c98a';
        ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
      }
      months.forEach((m, k) => {
        const idx = Math.round((k + 1) / (months.length + 1) * N);
        if (idx > upto) return;
        const [x, y] = pts[idx];
        ctx.fillStyle = '#241a2e';
        ctx.fillRect(Math.round(x) - 10, Math.round(y) - 10, 21, 21);
        ctx.fillStyle = m.accent || '#ffd25a';
        ctx.fillRect(Math.round(x) - 7, Math.round(y) - 7, 15, 15);
        const label = m.full.slice(0, 3).toUpperCase();
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#241a2e';
        ctx.fillText(label, x + 1, y + 27);
        ctx.fillStyle = '#e9dcff';
        ctx.fillText(label, x, y + 26);
      });
      const tip = pts[Math.min(upto, N)];
      if (TOKEN.ready && tip) {
        TOKEN.heroes.forEach((F, k) => ctx.drawImage(F.right || F.down, Math.round(tip[0]) + k * 30 - 24, Math.round(tip[1]) - 62, 44, 68));
      }
      if (q < 1) seq.raf = requestAnimationFrame(step);
      else done();
    };
    seq.raf = requestAnimationFrame(step);
  }

  function showFinaleHeart(seq) {
    finaleHeart.classList.remove('is-hidden');
    finaleHeart.replaceChildren();
    const pics = allMemories.map(m => thumbFor(m)).filter(Boolean);
    const w = finaleHeart.clientWidth, h = finaleHeart.clientHeight;
    const N = Math.min(28, Math.max(18, pics.length));
    const sc = Math.min(w, h) / 52;
    const items = [];
    // точки сердца, разложенные равномерно по длине контура
    const M = 720, cs = [], cum = [0];
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * Math.PI * 2;
      cs.push([16 * Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
      if (i) cum[i] = cum[i - 1] + Math.hypot(cs[i][0] - cs[i - 1][0], cs[i][1] - cs[i - 1][1]);
    }
    for (let i = 0; i < N; i++) {
      const target = cum[M] * i / N;
      let lo = 0, hi = M;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < target) lo = mid; else hi = mid; }
      const x = cs[lo][0], y = cs[lo][1];
      const el = document.createElement('div');
      el.className = 'fhp';
      const im = document.createElement('img');
      im.src = pics[i % pics.length];
      im.alt = '';
      el.append(im);
      finaleHeart.append(el);
      const tx = w / 2 + x * sc * 1.05 - el.offsetWidth / 2;
      const ty = h / 2 + y * sc * 1.05 - el.offsetWidth / 2 - sc;
      const ang = Math.random() * 7;
      el.style.transform = `translate(${w / 2 + Math.cos(ang) * w}px,${h / 2 + Math.sin(ang) * h}px) rotate(${Math.random() * 60 - 30}deg)`;
      items.push([el, tx, ty]);
    }
    items.forEach(([el, tx, ty], i) => {
      const t = setTimeout(() => {
        if (finaleSeq !== seq) return;
        el.style.opacity = 1;
        el.style.transform = `translate(${tx}px,${ty}px) rotate(${(Math.random() * 16 - 8).toFixed(1)}deg) scale(.85)`;
        if (Math.random() < .5) Sound.sfx('pop');
      }, 120 * i);
      seq.timers.push(t);
    });
    const done = setTimeout(() => {
      if (finaleSeq !== seq) return;
      finaleCenter.classList.remove('is-hidden');
      requestAnimationFrame(() => finaleCenter.classList.add('on'));
      Sound.sfx('bell');
      const t2 = setTimeout(() => {
        if (finaleSeq !== seq) return;
        finaleHeart.style.transition = 'opacity 1s';
        finaleHeart.style.opacity = 0;
        finaleCenter.classList.remove('on');
        const t3 = setTimeout(() => {
          if (finaleSeq !== seq) return;
          finaleShowFinal();
        }, 1100);
        seq.timers.push(t3);
      }, 3200);
      seq.timers.push(t2);
    }, 120 * N + 900);
    seq.timers.push(done);
  }

  function runFinaleSeq() {
    stopFinaleSeq();
    const seq = { timers: [], raf: 0 };
    finaleSeq = seq;
    $('#finaleStats').classList.add('is-hidden');
    $('.finale-kicker').classList.add('is-hidden');
    $('#letter').classList.add('is-hidden');
    $('.finale-actions').classList.add('is-hidden');
    finaleHeart.classList.add('is-hidden');
    finaleCenter.classList.add('is-hidden');
    finaleCenter.classList.remove('on');
    finalePath.classList.remove('is-hidden');
    finaleSkip.classList.remove('is-hidden');
    Sound.sfx('chest');
    drawFinalePath(seq, 3400, () => {
      if (finaleSeq !== seq) return;
      finalePath.classList.add('is-hidden');
      Sound.sfx('bell');
      $('#finaleStats').classList.remove('is-hidden');
      $('.finale-kicker').classList.remove('is-hidden');
      const t = setTimeout(() => {
        if (finaleSeq !== seq) return;
        $('#finaleStats').classList.add('is-hidden');
        showFinaleHeart(seq);
      }, 2200);
      seq.timers.push(t);
    });
  }

  finaleSkip?.addEventListener('click', () => {
    Sound.sfx('page');
    finaleShowFinal();
  });

  function openFinale() {
    if (!allMonthsComplete()) {
      toast('финал откроется, когда будут пройдены все главы');
      return;
    }
    showScreen('finale');
    Sound.sfx('final');
    runFinaleSeq();
  }

  function resetAll(startOver = false) {
    state.viewed.clear();
    saveProgress();
    updateProgressUI();
    updateTitleUI();
    if (startOver) {
      state.selected = 0;
      showScreen('map');
      if (worldReady) WorldMap.reset();
      updateProgressUI();
      toast('начинаем заново — с мая');
    } else if (state.screen === 'finale') {
      showScreen('map');
      if (worldReady) WorldMap.select(state.selected);
      updateProgressUI();
    }
  }

  /* ============================================================
     подтверждение / тост
     ============================================================ */
  const confirmScreen = $('#confirm');
  function askConfirm(opts) {
    state.confirm = { onYes: opts.onYes || null };
    $('#confirmTitle').textContent = opts.title || 'начать заново?';
    $('#confirmText').textContent = opts.text || 'Отметки о просмотре будут сброшены.';
    $('#confirmYes').textContent = opts.label || 'ДА, ЗАНОВО';
    confirmScreen.classList.remove('is-hidden');
    requestAnimationFrame(() => $('#confirmNo')?.focus({ preventScroll: true }));
  }
  function closeConfirm() {
    confirmScreen.classList.add('is-hidden');
    state.confirm = null;
  }
  $('#confirmYes')?.addEventListener('click', () => {
    const fn = state.confirm?.onYes;
    closeConfirm();
    if (fn) setTimeout(fn, 40);
  });
  $('#confirmNo')?.addEventListener('click', closeConfirm);

  let toastTimer = null;
  function toast(text, ms = 2600) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); toastTimer = null; }, ms);
  }

  /* ============================================================
     оверлеи
     ============================================================ */
  function closeOverlay(name, instant) {
    if (name === 'calendar') {
      calendarScreen.classList.add('is-hidden');
      state.cal = null;
      calStamp?.classList.remove('on');
    } else if (name === 'viewer') {
      viewerMedia.replaceChildren();
      viewerScreen.classList.add('is-hidden');
      state.viewer = null;
    } else if (name === 'confirm') {
      closeConfirm();
    }
    if (!instant && name !== 'confirm') Sound.sfx('page');
  }

  document.addEventListener('click', e => {
    const closer = e.target.closest('[data-close]');
    if (!closer) return;
    const name = closer.dataset.close;
    if (name === 'calendar') closeCalendar();
    else if (name === 'viewer') closeViewer();
    else if (name === 'confirm') closeConfirm();
  });

  /* ============================================================
     кнопки
     ============================================================ */
  function initIcons() {
    setIcon($('#btnSoundHome'), 'sound');
    setIcon($('#btnSoundMap'), 'sound');
    setIcon($('#btnSoundFin'), 'sound');
    ['btnFullHome', 'btnFullMap', 'btnFullFin'].forEach(id => setIcon($('#' + id), 'full'));
    setIcon($('#btnHomeMap'), 'home');
    setIcon($('#btnMapFinale'), 'star');
    setIcon($('#btnMapFin'), 'map');
    setIcon($('#calClose'), 'close');
    setIcon($('#viewerClose'), 'close');
    setIcon($('#viewerPrev'), 'left');
    setIcon($('#viewerNext'), 'right');
    updateSoundUI();
  }

  function updateFullUI() {
    const on = !!document.fullscreenElement;
    ['btnFullHome', 'btnFullMap', 'btnFullFin'].forEach(id => {
      const b = $('#' + id);
      if (!b) return;
      setIcon(b, on ? 'unfull' : 'full');
      b.setAttribute('aria-label', on ? 'Выйти из полноэкранного режима' : 'На весь экран');
    });
  }
  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    } catch (e) {}
  }

  function bindEvents() {
    $('#envelopeWrap')?.addEventListener('click', openIntro);
    $('#btnStart')?.addEventListener('click', startMap);
    $('#btnTitleFinale')?.addEventListener('click', openFinale);
    $('#btnReset')?.addEventListener('click', () => {
      askConfirm({
        title: 'начать заново?',
        text: 'Отметки о просмотре будут сброшены. Сами воспоминания останутся на месте.',
        label: 'ДА, ЗАНОВО',
        onYes: () => {
          resetAll(false);
          toast('прогресс сброшен');
        }
      });
    });
    ['btnSoundHome', 'btnSoundMap', 'btnSoundFin'].forEach(id => $('#' + id)?.addEventListener('click', () => Sound.toggle()));
    ['btnFullHome', 'btnFullMap', 'btnFullFin'].forEach(id => $('#' + id)?.addEventListener('click', toggleFullscreen));
    $('#btnHomeMap')?.addEventListener('click', backHome);
    $('#btnMapFin')?.addEventListener('click', backToMap);
    $('#btnFinaleMap')?.addEventListener('click', backToMap);
    $('#btnMapFinale')?.addEventListener('click', openFinale);
    $('#mapMonthsHead')?.addEventListener('click', () => toggleMonthList());
    $('#mapPrev')?.addEventListener('click', () => stepMonth(-1));
    $('#mapNext')?.addEventListener('click', () => stepMonth(1));
    $('#btnOpenMonth')?.addEventListener('click', () => openCalendar(state.selected));
    $('#calClose')?.addEventListener('click', closeCalendar);
    $('#calMap')?.addEventListener('click', closeCalendar);
    $('#calPrev')?.addEventListener('click', () => shiftCalendar(-1));
    $('#calNext')?.addEventListener('click', () => shiftCalendar(1));
    $('#viewerClose')?.addEventListener('click', closeViewer);
    $('#viewerPrev')?.addEventListener('click', () => stepViewer(-1));
    $('#viewerNext')?.addEventListener('click', () => stepViewer(1));
    $('#btnReplay')?.addEventListener('click', () => {
      askConfirm({
        title: 'пройти год заново?',
        text: 'Все отметки о просмотре сбросятся, и карта снова начнётся с мая. Воспоминания останутся.',
        label: 'ДА, С МАЯ',
        onYes: () => {
          resetAll(true);
          Sound.sfx('open');
        }
      });
    });
    document.addEventListener('fullscreenchange', updateFullUI);
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        updateFullUI();
        if (state.screen === 'map' && worldReady) WorldMap.resize();
        if (state.cal) placeToken(calGrid.querySelector(`.day[data-day="${state.cal.cursor}"]`));
      }, 110);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (state.screen === 'map' && worldReady) WorldMap.resize();
      }).catch(() => {});
    }
  }

  function backToMap() {
    showScreen('map');
    if (worldReady) WorldMap.select(state.selected);
    updateProgressUI();
  }

  document.addEventListener('keydown', e => {
    const confirmOpen = !confirmScreen.classList.contains('is-hidden');
    if (confirmOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeConfirm(); }
      return;
    }
    if (state.viewer) {
      if (e.key === 'Escape') { e.preventDefault(); closeViewer(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepViewer(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepViewer(-1); }
      return;
    }
    if (state.cal) {
      if (e.key === 'Escape') { e.preventDefault(); closeCalendar(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); shiftCalendar(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); shiftCalendar(1); }
      return;
    }
    if (state.screen === 'map') {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        stepMonth(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        stepMonth(-1);
      } else if (e.key === 'Enter' && (document.activeElement === document.body || document.activeElement === document.documentElement || document.activeElement === mapCanvas)) {
        e.preventDefault();
        openCalendar(state.selected);
      }
    } else if (state.screen === 'finale' && e.key === 'Escape') {
      e.preventDefault();
      backToMap();
    }
  });

  /* ============================================================
     старт
     ============================================================ */
  function preloadArt() {
    const urls = new Set();
    allMemories.forEach(m => urls.add(PixelArt.artURL(m.art, m.seed)));
    return urls;
  }

  function init() {
    initIcons();
    PixelArt.drawEnvelope($('#envelopeCv'));
    setupHome();
    buildWeekdays();
    loadTokenHeroes();
    bindEvents();
    state.selected = nextUnfinishedMonth();
    updateProgressUI();
    updateFullUI();
    updateSoundUI();
    state.screen = 'home';
    homeSceneOn = true;
    raf = requestAnimationFrame(frameLoop);
    const warm = () => { ensureWorld(); preloadArt(); };
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2500 });
    else setTimeout(warm, 800);
  }

  init();
})();
