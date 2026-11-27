(() => {
  'use strict';
  const KEY = 'mytodolist.v1';
  const $ = (id) => document.getElementById(id);
  const QUOTES = [
    'Kamu nggak harus sempurna, cukup konsisten. Hari ini kamu buktiin itu.',
    'Satu tugas selesai = satu beban lepas. Hari ini kamu lepas semuanya.',
    'Progres kecil tiap hari ngalahin motivasi yang cuma muncul sesekali.',
    'Capek itu wajar. Berhenti sebentar boleh, nyerah jangan.',
    'Kamu lagi bangun versi dirimu yang lebih keren, tugas demi tugas.',
    'Deadline boleh dekat, tapi kamu selalu lebih siap dari yang kamu kira.',
    'Hari ini kamu nepatin janji ke diri sendiri. Itu keren banget.'
  ];
  const GIFTS = [
    'Boba favorit tanpa rasa bersalah 🧋',
    'Nonton satu episode series 🍿',
    'Tidur siang 30 menit 😴',
    'Jalan sore sambil dengerin playlist 🎧',
    'Scroll santai 20 menit, tanpa mikirin tugas 📱',
    'Makan enak di tempat yang kamu incar 🍜'
  ];

  let tasks = [];
  let meta = { rewardDate: '', streak: 0 };
  let tab = 'today';
  let audioCtx = null;

  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dateStr(new Date());
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const isTime = (s) => /^\d{2}:\d{2}$/.test(s);

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (Array.isArray(raw.tasks)) {
        tasks = raw.tasks.filter((t) => t && typeof t.title === 'string' && isDate(t.date)).map((t) => ({
          id: String(t.id || uid()),
          title: t.title.slice(0, 80),
          date: t.date,
          time: isTime(t.time) ? t.time : '',
          prio: ['high', 'mid', 'low'].includes(t.prio) ? t.prio : 'mid',
          remind: Math.min(Math.max(parseInt(t.remind, 10) || 0, 0), 1440),
          done: t.done === true,
          alerted: t.alerted === true
        }));
      }
      if (raw.meta && typeof raw.meta === 'object') {
        meta.rewardDate = isDate(raw.meta.rewardDate) ? raw.meta.rewardDate : '';
        meta.streak = Math.max(parseInt(raw.meta.streak, 10) || 0, 0);
      }
    } catch (e) { tasks = []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ tasks, meta })); } catch (e) { toast('Penyimpanan penuh atau diblokir browser.'); }
  }

  function toast(msg, alarm) {
    const el = document.createElement('div');
    el.className = alarm ? 'toast alarm' : 'toast';
    el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => el.remove(), alarm ? 7000 : 3200);
  }

  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach((delay) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.2, audioCtx.currentTime + delay);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + 0.2);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(audioCtx.currentTime + delay); o.stop(audioCtx.currentTime + delay + 0.22);
      });
    } catch (e) { /* audio tidak tersedia */ }
  }

  const todayList = () => { const t = today(); return tasks.filter((x) => x.date === t || (x.date < t && !x.done)); };
  const visible = () => {
    const t = today();
    if (tab === 'done') return tasks.filter((x) => x.done);
    if (tab === 'upcoming') return tasks.filter((x) => !x.done && x.date > t);
    return todayList();
  };
  const sortFn = (a, b) => (a.done - b.done) || (a.date + a.time).localeCompare(b.date + b.time);

  function fmtDate(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function render() {
    const now = new Date();
    $('todayLabel').textContent = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const h = now.getHours();
    $('greeting').textContent = h < 11 ? 'Pagi, semangat ya!' : h < 15 ? 'Siang, tetap fokus ya.' : h < 19 ? 'Sore, dikit lagi!' : 'Malam, tutup hari dengan manis.';
    $('streakChip').textContent = `🔥 ${meta.streak} hari`;

    const tl = todayList();
    const done = tl.filter((x) => x.done).length;
    $('doneCount').textContent = done;
    $('totalCount').textContent = tl.length;
    $('bar').value = tl.length ? Math.round((done / tl.length) * 100) : 0;
    $('heroNote').textContent = !tl.length ? 'Belum ada tugas. Tambah satu biar harimu terarah.'
      : done === tl.length ? 'Semua beres. Saatnya self-reward!'
      : `Tinggal ${tl.length - done} lagi. Kamu pasti bisa.`;

    document.querySelectorAll('.tab').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });

    const list = $('list');
    list.textContent = '';
    const items = visible().sort(sortFn);
    items.forEach((t) => list.appendChild(row(t)));
    const empty = $('empty');
    empty.hidden = items.length > 0;
    empty.textContent = tab === 'done' ? 'Belum ada tugas selesai. Yuk mulai dari yang paling gampang.'
      : tab === 'upcoming' ? 'Tidak ada tugas mendatang. Santai dulu, atau rencanakan duluan.'
      : 'Hari ini kosong. Tekan "Tambah tugas" untuk mulai.';

    const bell = $('notifBtn');
    const granted = 'Notification' in window && Notification.permission === 'granted';
    bell.classList.toggle('is-on', granted);
    bell.setAttribute('aria-label', granted ? 'Notifikasi aktif' : 'Aktifkan notifikasi');
  }

  function row(t) {
    const li = document.createElement('li');
    li.className = 'item' + (t.done ? ' is-done' : '');
    const chk = document.createElement('button');
    chk.type = 'button'; chk.className = 'check'; chk.textContent = '✓';
    chk.setAttribute('aria-label', (t.done ? 'Batalkan selesai: ' : 'Tandai selesai: ') + t.title);
    chk.addEventListener('click', () => toggle(t.id));
    const body = document.createElement('div'); body.className = 'body';
    const name = document.createElement('p'); name.className = 'name'; name.textContent = t.title;
    const meta$ = document.createElement('div'); meta$.className = 'meta';
    const tag = document.createElement('span');
    tag.className = 'tag ' + t.prio;
    tag.textContent = { high: 'Penting', mid: 'Biasa', low: 'Santai' }[t.prio];
    const when = document.createElement('span');
    when.textContent = fmtDate(t.date) + (t.time ? ' · ' + t.time : '');
    meta$.append(tag, when);
    if (!t.done && t.date < today()) {
      const late = document.createElement('span'); late.className = 'tag late'; late.textContent = 'Terlewat';
      meta$.appendChild(late);
    }
    body.append(name, meta$);
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'del'; del.textContent = '🗑';
    del.setAttribute('aria-label', 'Hapus tugas: ' + t.title);
    del.addEventListener('click', () => remove(t.id));
    li.append(chk, body, del);
    return li;
  }

  function toggle(id) {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    save(); render();
    if (t.done) checkReward();
  }
  function remove(id) {
    const t = tasks.find((x) => x.id === id);
    tasks = tasks.filter((x) => x.id !== id);
    save(); render();
    if (t) toast('Tugas dihapus: ' + t.title);
  }

  function checkReward() {
    const tl = todayList();
    const t = today();
    if (!tl.length || !tl.every((x) => x.done) || meta.rewardDate === t) return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    meta.streak = meta.rewardDate === dateStr(y) ? meta.streak + 1 : 1;
    meta.rewardDate = t;
    save(); render();
    $('rewardQuote').textContent = pick(QUOTES);
    $('rewardGift').textContent = pick(GIFTS);
    $('rewardDialog').showModal();
  }

  function fireAlarm(t) {
    const label = `Waktunya: ${t.title}${t.time ? ' (' + t.time + ')' : ''}`;
    toast('⏰ ' + label, true);
    beep();
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('My To Do List', { body: label }); } catch (e) { /* abaikan */ }
    }
  }
  function tick() {
    const now = Date.now();
    let changed = false;
    tasks.forEach((t) => {
      if (t.done || t.alerted || !t.time) return;
      const [y, m, d] = t.date.split('-').map(Number);
      const [hh, mm] = t.time.split(':').map(Number);
      const at = new Date(y, m - 1, d, hh, mm).getTime() - t.remind * 60000;
      if (at <= now) { t.alerted = true; changed = true; fireAlarm(t); }
    });
    if (changed) { save(); render(); }
  }

  function openAdd() {
    $('addForm').reset();
    $('fDate').value = today();
    $('formError').hidden = true;
    $('addDialog').showModal();
    $('fTitle').focus();
  }
  function submitAdd(e) {
    e.preventDefault();
    const f = $('addForm');
    const title = f.title.value.trim().replace(/\s+/g, ' ');
    const err = $('formError');
    if (!title) { err.textContent = 'Isi nama tugas dulu.'; err.hidden = false; return; }
    if (!isDate(f.date.value)) { err.textContent = 'Pilih tanggal yang valid.'; err.hidden = false; return; }
    tasks.push({
      id: uid(), title: title.slice(0, 80), date: f.date.value,
      time: isTime(f.time.value) ? f.time.value : '',
      prio: ['high', 'mid', 'low'].includes(f.prio.value) ? f.prio.value : 'mid',
      remind: parseInt(f.remind.value, 10) || 0, done: false, alerted: false
    });
    save();
    $('addDialog').close();
    tab = f.date.value > today() ? 'upcoming' : 'today';
    render();
    toast('Tugas disimpan: ' + title);
    if (f.time.value && 'Notification' in window && Notification.permission === 'default') {
      toast('Tekan 🔔 untuk mengaktifkan notifikasi.');
    }
  }

  function askNotif() {
    if (!('Notification' in window)) { toast('Browser ini tidak mendukung notifikasi. Alarm tetap muncul di halaman.'); return; }
    if (Notification.permission === 'granted') { toast('Notifikasi sudah aktif.'); return; }
    if (Notification.permission === 'denied') { toast('Notifikasi diblokir. Izinkan lewat pengaturan situs di browser.'); return; }
    Notification.requestPermission().then((p) => { toast(p === 'granted' ? 'Notifikasi aktif.' : 'Notifikasi tidak diizinkan.'); render(); });
  }

  function init() {
    load();
    document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
    $('addBtn').addEventListener('click', openAdd);
    $('cancelAdd').addEventListener('click', () => $('addDialog').close());
    $('addForm').addEventListener('submit', submitAdd);
    $('notifBtn').addEventListener('click', askNotif);
    $('closeReward').addEventListener('click', () => $('rewardDialog').close());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); render(); } });
    render();
    tick();
    setInterval(tick, 15000);
  }
  init();
})();
