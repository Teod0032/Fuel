/* =========================================================
   FUEL v2 — Main Application Logic (Offline-First PWA)
   Features: Meal Timeline, Live Countdown, Notifications,
   Light/Dark/System Theme, Skip-Meal Logic, Fast SW Updates
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEY = 'fuel_app_state_v1';
  const NOTIF_LOG_KEY = 'fuel_notif_sent_v2';
  const DB_NAME = 'fuel_images_db';
  const DB_STORE = 'meal_photos';

  /* ---------- IndexedDB Image Store ---------- */
  const ImageStore = {
    db: null,
    memory: {},
    async init() {
      if (!('indexedDB' in window)) return;
      return new Promise((resolve) => {
        try {
          const req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(DB_STORE)) {
              db.createObjectStore(DB_STORE);
            }
          };
          req.onsuccess = (e) => {
            this.db = e.target.result;
            this.loadAll().then(resolve);
          };
          req.onerror = () => resolve();
        } catch (err) {
          resolve();
        }
      });
    },
    async loadAll() {
      if (!this.db) return;
      return new Promise((resolve) => {
        const tx = this.db.transaction(DB_STORE, 'readonly');
        const store = tx.objectStore(DB_STORE);
        const req = store.openCursor();
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            this.memory[cursor.key] = cursor.value;
            cursor.continue();
          } else {
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    },
    async set(mealId, dataUrl) {
      this.memory[mealId] = dataUrl;
      if (!this.db) return;
      return new Promise((resolve) => {
        const tx = this.db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(dataUrl, mealId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
    async remove(mealId) {
      delete this.memory[mealId];
      if (!this.db) return;
      return new Promise((resolve) => {
        const tx = this.db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(mealId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
    async clear() {
      this.memory = {};
      if (!this.db) return;
      return new Promise((resolve) => {
        const tx = this.db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
    get(mealId) {
      return this.memory[mealId] || null;
    }
  };

  function compressImageFile(file, maxSize = 800, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxSize || h > maxSize) {
            if (w > h) {
              h = Math.round((h * maxSize) / w);
              w = maxSize;
            } else {
              w = Math.round((w * maxSize) / h);
              h = maxSize;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Utilities ---------- */
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix = 'id') {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(Math.floor(n)).padStart(2, '0');
  }

  function formatKr(num) {
    const val = Number(num) || 0;
    return val.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr.';
  }

  function getTodayDayId() {
    const map = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    return map[new Date().getDay()] || 'wed';
  }

  function getTodayDateKey() {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function getNowHHMM() {
    const d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function getNowTotalSeconds() {
    const d = new Date();
    return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  }

  function parseHHMM(str) {
    if (!str || typeof str !== 'string') return null;
    const m = str.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function formatMinutesAsHHMM(totalMin) {
    const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    return pad2(h) + ':' + pad2(m);
  }

  function formatIntervalLabel(hours) {
    const h = Number(hours) || 4;
    if (Number.isInteger(h)) return h + 't';
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    return whole > 0 ? whole + 't ' + mins + 'm' : mins + 'm';
  }

  function formatCountdown(diffSec) {
    const abs = Math.abs(Math.round(diffSec));
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    const s = abs % 60;
    if (h >= 1) {
      return h + 't ' + pad2(m) + 'm';
    }
    if (m >= 1) {
      return m + 'm ' + pad2(s) + 's';
    }
    return s + 's';
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  /* ---------- App State & Seamless v1 -> v2 Migration ---------- */
  function migrateState(raw) {
    const defaults = clone(window.FUEL_DEFAULTS);
    if (!raw || !raw.meals || !raw.schedule || !raw.pantry || !raw.shopping) {
      return defaults;
    }
    raw.settings = Object.assign({}, defaults.settings, raw.settings || {});
    if (!raw.dayTimelines || typeof raw.dayTimelines !== 'object') {
      raw.dayTimelines = {};
    }
    if (!Array.isArray(raw.days) || raw.days.length !== 7) {
      raw.days = defaults.days;
    }
    Object.keys(raw.schedule).forEach((d) => {
      if (!Array.isArray(raw.schedule[d])) raw.schedule[d] = [];
      raw.schedule[d].forEach((entry) => {
        if (!entry.status) {
          entry.status = entry.eaten ? 'eaten' : 'pending';
        }
      });
    });
    return raw;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return migrateState(JSON.parse(raw));
      }
    } catch (e) {}
    return clone(window.FUEL_DEFAULTS);
  }

  let state = loadState();
  let ui = {
    tab: 'plan',
    selectedDay: getTodayDayId(),
    rotationFilter: 'Alle',
    rotationSearch: '',
    pantryFilter: 'Alle',
    pantrySearch: '',
    quickPhotoMealId: null,
    deferredInstallPrompt: null,
    waitingWorker: null,
    swReg: null,
    notifTimers: [],
    liveClockTimer: null
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('Kunne ikke gemme lokalt');
    }
  }

  /* ---------- Theme Engine (System / Light / Dark) ---------- */
  const systemDarkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function resolveTheme(pref) {
    if (pref === 'light') return 'light';
    if (pref === 'dark') return 'dark';
    return systemDarkMQ && systemDarkMQ.matches ? 'dark' : 'light';
  }

  function updateThemeButtonIcon() {
    const btn = document.getElementById('btn-cycle-theme');
    if (!btn) return;
    const pref = state.settings.theme || 'system';
    const resolved = resolveTheme(pref);
    let svg = '';
    if (pref === 'system') {
      // Half sun/moon auto icon
      svg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" opacity="0.28"/></svg>';
      btn.title = 'Tema: System (' + (resolved === 'dark' ? 'Mørk' : 'Lys') + ')';
    } else if (pref === 'light') {
      svg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
      btn.title = 'Tema: Lys';
    } else {
      svg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
      btn.title = 'Tema: Mørk';
    }
    btn.innerHTML = svg;
  }

  function applyTheme() {
    const pref = state.settings.theme || 'system';
    const resolved = resolveTheme(pref);
    document.documentElement.dataset.theme = resolved;
    const meta = document.getElementById('meta-theme-color');
    if (meta) {
      meta.setAttribute('content', resolved === 'dark' ? '#09090B' : '#F4F5F7');
    }
    updateThemeButtonIcon();
  }

  function cycleTheme() {
    const order = ['system', 'light', 'dark'];
    const cur = state.settings.theme || 'system';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    state.settings.theme = next;
    saveState();
    applyTheme();
    const names = { system: 'System-tema (auto)', light: 'Light mode', dark: 'Dark mode' };
    showToast(names[next]);
  }

  if (systemDarkMQ && systemDarkMQ.addEventListener) {
    systemDarkMQ.addEventListener('change', () => {
      if ((state.settings.theme || 'system') === 'system') {
        applyTheme();
      }
    });
  }

  /* ---------- Timeline & Countdown Engine ---------- */
  function getIntervalMinutes() {
    const hrs = Number(state.settings.mealIntervalHours);
    return Math.round((hrs > 0 ? hrs : 4) * 60);
  }

  function getDayStartMinutes(dayId) {
    return parseHHMM(state.dayTimelines[dayId]);
  }

  function anchorDayTimelineIfNeeded(dayId, entryIndex) {
    if (getDayStartMinutes(dayId) !== null) return;
    const nowMin = Math.floor(getNowTotalSeconds() / 60);
    const intervalMin = getIntervalMinutes();
    const computedStart = Math.max(0, nowMin - entryIndex * intervalMin);
    state.dayTimelines[dayId] = formatMinutesAsHHMM(computedStart);
  }

  function getTimelineSlots(dayId) {
    const entries = state.schedule[dayId] || [];
    const startMin = getDayStartMinutes(dayId);
    const intervalMin = getIntervalMinutes();
    return entries.map((entry, idx) => {
      const targetMin = startMin !== null ? startMin + idx * intervalMin : null;
      return {
        entry,
        idx,
        meal: getMeal(entry.mealId),
        targetMin,
        timeLabel: targetMin !== null ? formatMinutesAsHHMM(targetMin) : null
      };
    });
  }

  function computeNextMealProgress(dayId) {
    const slots = getTimelineSlots(dayId);
    const startMin = getDayStartMinutes(dayId);
    const intervalMin = getIntervalMinutes();
    const nextSlot = slots.find((s) => !s.entry.eaten && s.meal) || null;

    if (startMin === null || !nextSlot) {
      return { active: false, startMin, intervalMin, slots, nextSlot };
    }

    const nowSec = getNowTotalSeconds();
    const targetSec = nextSlot.targetMin * 60;
    const prevMin = nextSlot.idx > 0 ? slots[nextSlot.idx - 1].targetMin : nextSlot.targetMin - intervalMin;
    const prevSec = prevMin * 60;
    const spanSec = Math.max(60, targetSec - prevSec);
    const diffSec = targetSec - nowSec;
    const elapsedRatio = Math.max(0, Math.min(1, (nowSec - prevSec) / spanSec));
    const pct = Math.round(elapsedRatio * 100);

    let stateMode = 'waiting'; // 'waiting' | 'soon' | 'due' | 'overdue'
    if (diffSec <= -60) {
      stateMode = 'overdue';
    } else if (diffSec <= 0) {
      stateMode = 'due';
    } else if (diffSec <= 15 * 60) {
      stateMode = 'soon';
    }

    return {
      active: true,
      startMin,
      intervalMin,
      slots,
      nextSlot,
      prevTimeLabel: formatMinutesAsHHMM(prevMin),
      nextTimeLabel: nextSlot.timeLabel,
      diffSec,
      pct,
      stateMode
    };
  }

  /* ---------- Notifications Engine ---------- */
  function getSentNotifLog() {
    try {
      const raw = localStorage.getItem(NOTIF_LOG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === getTodayDateKey() && parsed.sent) {
          return parsed;
        }
      }
    } catch (e) {}
    return { date: getTodayDateKey(), sent: {} };
  }

  function markNotifSent(key) {
    const log = getSentNotifLog();
    log.sent[key] = true;
    try {
      localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(log));
    } catch (e) {}
  }

  function wasNotifSent(key) {
    return Boolean(getSentNotifLog().sent[key]);
  }

  async function fireBrowserNotification(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const opts = {
      body: body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: tag || 'fuel-meal',
      renotify: true,
      vibrate: [140, 60, 140]
    };
    try {
      if (navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, opts);
          return true;
        }
      }
    } catch (e) {}
    try {
      new Notification(title, opts);
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearScheduledNotifTimers() {
    ui.notifTimers.forEach((t) => clearTimeout(t));
    ui.notifTimers = [];
  }

  function checkAndFireDueNotifications() {
    if (!state.settings.notificationsEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const todayId = getTodayDayId();
    const startMin = getDayStartMinutes(todayId);
    if (startMin === null) return;

    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;
    const nowSec = getNowTotalSeconds();
    const slots = getTimelineSlots(todayId);

    slots.forEach((slot) => {
      if (slot.entry.eaten || !slot.meal || slot.targetMin === null) return;
      const fireSec = (slot.targetMin - beforeMin) * 60;
      const key = slot.entry.uid + '@' + slot.targetMin + '-' + beforeMin;

      // Fire if we are within 0..10 minutes after the target notification moment
      if (nowSec >= fireSec && nowSec <= fireSec + 600 && !wasNotifSent(key)) {
        markNotifSent(key);
        const title = beforeMin > 0
          ? 'Om ' + beforeMin + ' min: ' + slot.meal.name
          : 'Spisetid (' + slot.timeLabel + '): ' + slot.meal.name;
        const body = slot.meal.prepTime + ' · ' + slot.meal.kcal + ' kcal · ' + slot.meal.protein + 'g protein';
        fireBrowserNotification(title, body, 'fuel-' + slot.entry.uid);
      }
    });
  }

  function scheduleNotifications() {
    clearScheduledNotifTimers();
    if (!state.settings.notificationsEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const todayId = getTodayDayId();
    const startMin = getDayStartMinutes(todayId);
    if (startMin === null) return;

    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;
    const nowSec = getNowTotalSeconds();
    const slots = getTimelineSlots(todayId);

    slots.forEach((slot) => {
      if (slot.entry.eaten || !slot.meal || slot.targetMin === null) return;
      const fireSec = (slot.targetMin - beforeMin) * 60;
      const delayMs = (fireSec - nowSec) * 1000;
      const key = slot.entry.uid + '@' + slot.targetMin + '-' + beforeMin;

      if (delayMs > 0 && delayMs < 24 * 3600 * 1000 && !wasNotifSent(key)) {
        const timer = setTimeout(() => {
          // Re-verify meal is still pending when timer triggers
          const freshEntry = (state.schedule[todayId] || []).find((x) => x.uid === slot.entry.uid);
          if (!freshEntry || freshEntry.eaten) return;
          if (wasNotifSent(key)) return;
          markNotifSent(key);
          const title = beforeMin > 0
            ? 'Om ' + beforeMin + ' min: ' + slot.meal.name
            : 'Spisetid (' + slot.timeLabel + '): ' + slot.meal.name;
          const body = slot.meal.prepTime + ' · ' + slot.meal.kcal + ' kcal · ' + slot.meal.protein + 'g protein';
          fireBrowserNotification(title, body, 'fuel-' + slot.entry.uid);
        }, delayMs);
        ui.notifTimers.push(timer);
      }
    });

    checkAndFireDueNotifications();
  }

  async function enableOrToggleNotifications() {
    if (!('Notification' in window)) {
      showToast('Notifikationer understøttes ikke i denne browser');
      return false;
    }

    if (state.settings.notificationsEnabled) {
      state.settings.notificationsEnabled = false;
      clearScheduledNotifTimers();
      saveState();
      showToast('Notifikationer slået fra');
      renderAll();
      return false;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }

    if (perm === 'granted') {
      state.settings.notificationsEnabled = true;
      saveState();
      scheduleNotifications();
      showToast('Notifikationer aktiveret ✓');
      renderAll();
      return true;
    }

    showToast('Tillad notifikationer i browser-indstillingerne');
    return false;
  }

  // Export today's meal timeline as .ics calendar reminders (bulletproof Android OS alarm backup)
  function downloadTodayCalendarICS(dayId) {
    const slots = getTimelineSlots(dayId).filter((s) => !s.entry.eaten && s.meal && s.targetMin !== null);
    if (!slots.length) {
      showToast('Sæt først en starttid for dagen');
      return;
    }
    const now = new Date();
    const y = now.getFullYear();
    const mo = pad2(now.getMonth() + 1);
    const da = pad2(now.getDate());
    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//FUEL//Madplan//DA'
    ];

    slots.forEach((s) => {
      const startH = pad2(Math.floor((s.targetMin % 1440) / 60));
      const startM = pad2(s.targetMin % 60);
      const endMin = s.targetMin + 20;
      const endH = pad2(Math.floor((endMin % 1440) / 60));
      const endM = pad2(endMin % 60);

      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + s.entry.uid + '@fuel.app');
      lines.push('DTSTART:' + y + mo + da + 'T' + startH + startM + '00');
      lines.push('DTEND:' + y + mo + da + 'T' + endH + endM + '00');
      lines.push('SUMMARY:FUEL: ' + s.meal.name);
      lines.push('DESCRIPTION:' + s.meal.prepTime + ' (' + s.meal.kcal + ' kcal / ' + s.meal.protein + 'g P)');
      lines.push('BEGIN:VALARM');
      lines.push('TRIGGER:-PT' + beforeMin + 'M');
      lines.push('ACTION:DISPLAY');
      lines.push('DESCRIPTION:Tid til ' + s.meal.name);
      lines.push('END:VALARM');
      lines.push('END:VEVENT');
    });

    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fuel-maaltider-' + getTodayDateKey() + '.ics';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Kalender-påmindelser (.ics) downloadet');
  }

  /* ---------- Live Countdown Updater (Smooth DOM Patch) ---------- */
  function patchLiveTimelineDOM() {
    checkAndFireDueNotifications();

    if (ui.tab !== 'plan') return;
    if (ui.selectedDay !== getTodayDayId()) return;
    const card = document.getElementById('live-timeline-card');
    if (!card) return;

    const info = computeNextMealProgress(ui.selectedDay);
    if (!info.active) return;

    card.classList.toggle('is-due', info.stateMode === 'due' || info.stateMode === 'soon');
    card.classList.toggle('is-overdue', info.stateMode === 'overdue');

    const bigEl = document.getElementById('tl-big-time');
    const kickerEl = document.getElementById('tl-kicker');
    const pctEl = document.getElementById('tl-ring-pct');
    const ringFg = document.getElementById('tl-ring-fg');
    const fillEl = document.getElementById('tl-distance-fill');
    const thumbEl = document.getElementById('tl-distance-thumb');

    const circ = 144.51;
    const offset = circ * (1 - info.pct / 100);

    if (ringFg) ringFg.style.strokeDashoffset = offset.toFixed(1);
    if (pctEl) pctEl.textContent = info.pct + '%';
    if (fillEl) fillEl.style.width = info.pct + '%';
    if (thumbEl) thumbEl.style.left = info.pct + '%';

    if (bigEl && kickerEl) {
      if (info.stateMode === 'overdue') {
        kickerEl.textContent = 'Spisetid · Over tid';
        bigEl.textContent = '+' + formatCountdown(info.diffSec) + ' over';
      } else if (info.stateMode === 'due') {
        kickerEl.textContent = 'Spisetid nu';
        bigEl.textContent = 'Tid til at spise!';
      } else if (info.stateMode === 'soon') {
        kickerEl.textContent = 'Snart spisetid · Gør klar';
        bigEl.textContent = 'Om ' + formatCountdown(info.diffSec);
      } else {
        kickerEl.textContent = 'Tid til næste måltid';
        bigEl.textContent = 'Om ' + formatCountdown(info.diffSec);
      }
    }
  }

  function startLiveClock() {
    if (ui.liveClockTimer) clearInterval(ui.liveClockTimer);
    ui.liveClockTimer = setInterval(patchLiveTimelineDOM, 1000);
  }

  /* ---------- Domain Helpers ---------- */
  function getMeal(mealId) {
    return state.meals.find((m) => m.id === mealId) || null;
  }

  function getPantryItem(pantryId) {
    return state.pantry.find((p) => p.id === pantryId) || null;
  }

  function getMealStockStatus(meal) {
    const ids = Array.isArray(meal.pantryIds) ? meal.pantryIds : [];
    if (!ids.length) return { ok: true, missing: [] };
    const missing = [];
    ids.forEach((pid) => {
      const item = getPantryItem(pid);
      if (item && item.qty <= 0) {
        missing.push(item);
      }
    });
    return { ok: missing.length === 0, missing };
  }

  function isPantryInShopping(pantryId) {
    return state.shopping.some((s) => s.pantryId === pantryId && !s.checked);
  }

  function addPantryItemToShopping(pantryItem, qtyToAdd = 1) {
    const existing = state.shopping.find((s) => s.pantryId === pantryItem.id && !s.checked);
    if (existing) {
      existing.qty += qtyToAdd;
    } else {
      state.shopping.push({
        id: uid('shop'),
        pantryId: pantryItem.id,
        name: pantryItem.name,
        store: pantryItem.store || 'REMA 1000',
        qty: qtyToAdd,
        unit: pantryItem.unit || 'stk',
        price: Number(pantryItem.price) || 0,
        checked: false
      });
    }
  }

  function getEquipmentBadgeClass(eq) {
    const lower = String(eq || '').toLowerCase();
    if (lower.includes('airfryer')) return 'badge-airfryer';
    if (lower.includes('mikro')) return 'badge-mikroovn';
    if (lower.includes('toast')) return 'badge-toaster';
    return 'badge-kombi';
  }

  /* ---------- Minimalist Category Artwork Fallback ---------- */
  const CATEGORY_ART = {
    pizza: {
      bg: 'linear-gradient(135deg, #2b1810 0%, #171219 100%)',
      color: '#FB923C',
      svg: '<path d="M12 2L22 20H2L12 2Z" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="11" r="1.4" fill="currentColor"/><circle cx="9.5" cy="15.5" r="1.4" fill="currentColor"/><circle cx="14.8" cy="15.8" r="1.4" fill="currentColor"/>'
    },
    burger: {
      bg: 'linear-gradient(135deg, #271b0d 0%, #15141a 100%)',
      color: '#F59E0B',
      svg: '<path d="M4 11C4 7.5 7.5 5 12 5C16.5 5 20 7.5 20 11H4Z" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="3" y1="14.5" x2="21" y2="14.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M5 17.5H19C19 19 17.5 20 15.5 20H8.5C6.5 20 5 19 5 17.5Z" stroke="currentColor" stroke-width="1.8" fill="none"/>'
    },
    toast: {
      bg: 'linear-gradient(135deg, #261d12 0%, #141419 100%)',
      color: '#FBBF24',
      svg: '<rect x="4" y="5" width="16" height="15" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="5" y1="19" x2="19" y2="6" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/>'
    },
    frikadeller: {
      bg: 'linear-gradient(135deg, #1a2414 0%, #131418 100%)',
      color: '#A3E635',
      svg: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6" fill="none"/><ellipse cx="9.2" cy="10.5" rx="2.6" ry="2" fill="currentColor"/><ellipse cx="14.6" cy="11.2" rx="2.4" ry="1.9" fill="currentColor"/><ellipse cx="11.5" cy="15" rx="2.5" ry="1.8" fill="currentColor"/>'
    },
    texmex: {
      bg: 'linear-gradient(135deg, #291318 0%, #14131a 100%)',
      color: '#F43F5E',
      svg: '<path d="M3 13C3 17.4 7 20 12 20C17 20 21 17.4 21 13H3Z" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M7 13L10 6L13 13" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M12 13L15.5 7L18.5 13" stroke="currentColor" stroke-width="1.6" fill="none"/>'
    },
    chicken: {
      bg: 'linear-gradient(135deg, #24190f 0%, #141418 100%)',
      color: '#F59E0B',
      svg: '<path d="M14.5 4.5C17.5 4.5 20 7 20 10C20 13.5 16.5 16 12.5 16L9.5 19L7 16.5L10 13.5C10 9.5 11.5 4.5 14.5 4.5Z" stroke="currentColor" stroke-width="1.8" fill="none"/>'
    },
    thai: {
      bg: 'linear-gradient(135deg, #102429 0%, #13141a 100%)',
      color: '#38BDF8',
      svg: '<path d="M4 12H20C20 16.4 16.4 20 12 20C7.6 20 4 16.4 4 12Z" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="9" y1="4" x2="11" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="15" y1="4" x2="13" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    },
    lasagne: {
      bg: 'linear-gradient(135deg, #241326 0%, #141418 100%)',
      color: '#C084FC',
      svg: '<rect x="3" y="7" width="18" height="12" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M4 11.5C7 10 10 13 12 11.5C14 10 17 13 20 11.5" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M4 15.5C7 14 10 17 12 15.5C14 14 17 17 20 15.5" stroke="currentColor" stroke-width="1.6" fill="none"/>'
    },
    other: {
      bg: 'linear-gradient(135deg, #1c1c24 0%, #121217 100%)',
      color: '#A3E635',
      svg: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke="currentColor" stroke-width="1.8" fill="none"/>'
    }
  };

  function renderMealMedia(meal) {
    const photo = ImageStore.get(meal.id);
    if (photo) {
      return '<img src="' + photo + '" alt="' + esc(meal.name) + '" loading="lazy" />';
    }
    const art = CATEGORY_ART[meal.category] || CATEGORY_ART.other;
    return (
      '<div class="art-cover" style="background:' + art.bg + ';color:' + art.color + '">' +
        '<svg viewBox="0 0 24 24">' + art.svg + '</svg>' +
      '</div>'
    );
  }

  /* ---------- Navigation & Rendering ---------- */
  function updateBadges() {
    const uncheckedCount = state.shopping.filter((s) => !s.checked).length;
    const badge = document.getElementById('nav-shop-badge');
    if (uncheckedCount > 0) {
      badge.textContent = uncheckedCount > 99 ? '99+' : String(uncheckedCount);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function updateHeaderSubtitle() {
    const sub = document.getElementById('header-subtitle');
    const labels = {
      plan: 'Timeline (' + formatIntervalLabel(state.settings.mealIntervalHours) + ') & næste måltid',
      rotation: state.meals.length + ' retter i rotationen',
      pantry: state.pantry.filter((p) => p.qty > 0).length + ' af ' + state.pantry.length + ' på lager',
      shopping: state.shopping.filter((s) => !s.checked).length + ' mangler på listen'
    };
    sub.textContent = labels[ui.tab] || 'Madplan & Lager';
  }

  function renderAll() {
    updateBadges();
    updateHeaderSubtitle();

    ['plan', 'rotation', 'pantry', 'shopping'].forEach((t) => {
      const el = document.getElementById('view-' + t);
      if (t === ui.tab) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === ui.tab);
    });

    if (ui.tab === 'plan') renderPlan();
    if (ui.tab === 'rotation') renderRotation();
    if (ui.tab === 'pantry') renderPantry();
    if (ui.tab === 'shopping') renderShopping();
  }

  /* =========================================================
     VIEW 1: PLAN / TIMELINE / NEXT UP
     ========================================================= */
  function renderTimelineCard(dayId, isToday) {
    const slots = getTimelineSlots(dayId);
    if (!slots.length) return '';

    const intervalLabel = formatIntervalLabel(state.settings.mealIntervalHours);
    const startStr = state.dayTimelines[dayId] || null;
    const notifOn = Boolean(state.settings.notificationsEnabled && ('Notification' in window) && Notification.permission === 'granted');
    const bellSvg = notifOn
      ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
      : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

    // Horizontal meal rail HTML
    const nextPending = slots.find((s) => !s.entry.eaten && s.meal) || null;
    const railHtml = slots.map((s) => {
      const isEquiv = s.entry.eaten && s.entry.status === 'equivalent';
      const isEaten = s.entry.eaten && !isEquiv;
      const isNext = nextPending && nextPending.entry.uid === s.entry.uid;
      const nodeCls = ['tl-node', isEaten ? 'eaten' : '', isEquiv ? 'equivalent' : '', isNext ? 'next' : ''].filter(Boolean).join(' ');
      const dotText = isEaten ? '✓' : (isEquiv ? '≈' : String(s.idx + 1));
      const timeText = s.timeLabel ? s.timeLabel : (s.idx === 0 ? 'Start' : '+' + formatIntervalLabel((Number(state.settings.mealIntervalHours) || 4) * s.idx));
      const shortName = s.meal ? s.meal.name.split(' ').slice(0, 2).join(' ') : 'Måltid';
      return (
        '<div class="' + nodeCls + '">' +
          '<div class="tl-dot tabular">' + dotText + '</div>' +
          '<div class="tl-node-time tabular">' + esc(timeText) + '</div>' +
          '<div class="tl-node-lbl">' + esc(shortName) + '</div>' +
        '</div>'
      );
    }).join('');

    // Case 1: Timeline NOT started yet for this day
    if (!startStr) {
      return (
        '<section class="timeline-card">' +
          '<div class="tl-empty-row" style="margin-bottom:12px">' +
            '<div class="tl-empty-info">' +
              '<h4>Måltids-timeline · ' + esc(intervalLabel) + ' interval</h4>' +
              '<p>Starter automatisk når du spiser 1. måltid — eller sæt tid nu.</p>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-open-start-time="1">Sæt tid</button>' +
          '</div>' +
          '<div class="tl-rail">' + railHtml + '</div>' +
        '</section>'
      );
    }

    // Case 2: Timeline IS set, and today has a pending meal -> Live Visual Countdown!
    const info = computeNextMealProgress(dayId);
    if (isToday && info.active) {
      const circ = 144.51;
      const offset = (circ * (1 - info.pct / 100)).toFixed(1);
      const cardCls = ['timeline-card', (info.stateMode === 'due' || info.stateMode === 'soon') ? 'is-due' : '', info.stateMode === 'overdue' ? 'is-overdue' : ''].filter(Boolean).join(' ');

      let kicker = 'Tid til næste måltid';
      let bigText = 'Om ' + formatCountdown(info.diffSec);
      if (info.stateMode === 'overdue') {
        kicker = 'Spisetid · Over tid';
        bigText = '+' + formatCountdown(info.diffSec) + ' over';
      } else if (info.stateMode === 'due') {
        kicker = 'Spisetid nu';
        bigText = 'Tid til at spise!';
      } else if (info.stateMode === 'soon') {
        kicker = 'Snart spisetid · Gør klar';
        bigText = 'Om ' + formatCountdown(info.diffSec);
      }

      return (
        '<section id="live-timeline-card" class="' + cardCls + '">' +
          '<div class="tl-top">' +
            '<div class="tl-countdown-wrap">' +
              '<div class="tl-ring-box">' +
                '<svg class="tl-ring-svg" viewBox="0 0 56 56">' +
                  '<circle class="tl-ring-bg" cx="28" cy="28" r="23"/>' +
                  '<circle id="tl-ring-fg" class="tl-ring-fg" cx="28" cy="28" r="23" stroke-dasharray="' + circ + '" stroke-dashoffset="' + offset + '"/>' +
                '</svg>' +
                '<div id="tl-ring-pct" class="tl-ring-pct tabular">' + info.pct + '%</div>' +
              '</div>' +
              '<div class="tl-status-text">' +
                '<div id="tl-kicker" class="tl-kicker">' + kicker + '</div>' +
                '<div id="tl-big-time" class="tl-big-time tabular">' + bigText + '</div>' +
                '<div class="tl-sub tabular">Næste kl. ' + esc(info.nextTimeLabel) + ' · ' + esc(intervalLabel) + ' interval</div>' +
              '</div>' +
            '</div>' +
            '<div class="tl-controls">' +
              '<button type="button" class="tl-pill tabular" data-open-start-time="1">Start ' + esc(startStr) + ' ✎</button>' +
              '<button type="button" class="tl-pill ' + (notifOn ? 'notif-on' : '') + '" data-toggle-notif="1">' + bellSvg + ' ' + (notifOn ? 'Notif til' : 'Notif fra') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="tl-distance-wrap">' +
            '<div class="tl-distance-labels tabular">' +
              '<span>' + esc(info.prevTimeLabel) + '</span>' +
              '<span>Næste: ' + esc(info.nextTimeLabel) + '</span>' +
            '</div>' +
            '<div class="tl-distance-track">' +
              '<div id="tl-distance-fill" class="tl-distance-fill" style="width:' + info.pct + '%"></div>' +
              '<div id="tl-distance-thumb" class="tl-distance-thumb" style="left:' + info.pct + '%"></div>' +
            '</div>' +
          '</div>' +
          '<div class="tl-rail">' + railHtml + '</div>' +
        '</section>'
      );
    }

    // Case 3: Start time is set, viewing another day OR all meals done today
    return (
      '<section class="timeline-card">' +
        '<div class="tl-empty-row" style="margin-bottom:12px">' +
          '<div class="tl-empty-info">' +
            '<h4 class="tabular">Timeline fra kl. ' + esc(startStr) + ' · ' + esc(intervalLabel) + ' interval</h4>' +
            '<p>' + (nextPending ? 'Næste planlagte måltid kl. ' + esc(nextPending.timeLabel) : 'Alle planlagte måltider er gennemført') + '</p>' +
          '</div>' +
          '<button type="button" class="tl-pill tabular" data-open-start-time="1">Rediger ✎</button>' +
        '</div>' +
        '<div class="tl-rail">' + railHtml + '</div>' +
      '</section>'
    );
  }

  function renderPlan() {
    const container = document.getElementById('view-plan');
    const todayId = getTodayDayId();
    const isToday = ui.selectedDay === todayId;
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const slots = getTimelineSlots(ui.selectedDay);
    const entries = state.schedule[ui.selectedDay] || [];

    // Calculate day macros (both 'eaten' and 'equivalent' fill macros!)
    let plannedKcal = 0, plannedP = 0, eatenKcal = 0, eatenP = 0;
    entries.forEach((entry) => {
      const m = getMeal(entry.mealId);
      if (!m) return;
      plannedKcal += Number(m.kcal) || 0;
      plannedP += Number(m.protein) || 0;
      if (entry.eaten) {
        eatenKcal += Number(m.kcal) || 0;
        eatenP += Number(m.protein) || 0;
      }
    });

    const kcalGoal = Number(state.settings.kcalTarget) || 2900;
    const protGoal = Number(state.settings.proteinTarget) || 160;
    const kcalPlannedPct = Math.min(100, Math.round((plannedKcal / kcalGoal) * 100));
    const kcalEatenPct = Math.min(100, Math.round((eatenKcal / kcalGoal) * 100));
    const protPlannedPct = Math.min(100, Math.round((plannedP / protGoal) * 100));
    const protEatenPct = Math.min(100, Math.round((eatenP / protGoal) * 100));

    // Day strip HTML
    const dayStripHtml = state.days.map((d) => {
      const list = state.schedule[d.id] || [];
      const done = list.filter((x) => x.eaten).length;
      const total = list.length;
      const cls = [
        'day-pill',
        d.id === ui.selectedDay ? 'active' : '',
        d.id === todayId ? 'is-today' : '',
        total > 0 && done === total ? 'all-done' : ''
      ].filter(Boolean).join(' ');
      return (
        '<button type="button" class="' + cls + '" data-select-day="' + d.id + '">' +
          '<span class="day-name">' + d.short + '</span>' +
          '<span class="day-count tabular">' + done + '/' + total + '</span>' +
        '</button>'
      );
    }).join('');

    // Macro card HTML
    const macroCardHtml =
      '<section class="macro-card">' +
        '<div class="macro-header">' +
          '<div class="macro-day-label">' +
            esc(dayObj.full) +
            (isToday ? '<span class="today-badge">I dag</span>' : '') +
          '</div>' +
          '<div class="macro-planned-note tabular">Planlagt: ' + plannedKcal.toLocaleString('da-DK') + ' kcal · ' + plannedP + 'g P</div>' +
        '</div>' +
        '<div class="macro-bars">' +
          '<div>' +
            '<div class="macro-item-head">' +
              '<span class="macro-label">Kalorier</span>' +
              '<span class="macro-val tabular">' + eatenKcal.toLocaleString('da-DK') + ' <span>/ ' + kcalGoal.toLocaleString('da-DK') + '</span></span>' +
            '</div>' +
            '<div class="progress-track">' +
              '<div class="progress-planned" style="width:' + kcalPlannedPct + '%"></div>' +
              '<div class="progress-eaten" style="width:' + kcalEatenPct + '%"></div>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="macro-item-head">' +
              '<span class="macro-label">Protein</span>' +
              '<span class="macro-val tabular">' + eatenP + 'g <span>/ ' + protGoal + 'g</span></span>' +
            '</div>' +
            '<div class="progress-track">' +
              '<div class="progress-planned" style="width:' + protPlannedPct + '%"></div>' +
              '<div class="progress-eaten protein" style="width:' + protEatenPct + '%"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>';

    const timelineHtml = renderTimelineCard(ui.selectedDay, isToday);

    // Find NEXT un-eaten meal slot
    const nextSlot = slots.find((s) => !s.entry.eaten && s.meal) || null;
    let heroHtml = '';

    if (nextSlot) {
      const meal = nextSlot.meal;
      const nextEntry = nextSlot.entry;
      const stock = getMealStockStatus(meal);
      const eqClass = getEquipmentBadgeClass(meal.equipment);
      const stockBadge = stock.ok
        ? '<span class="badge badge-stock-ok">✓ Klar på lager</span>'
        : '<button type="button" class="badge badge-stock-miss" data-add-missing-meal="' + esc(meal.id) + '">! Mangler ' + stock.missing.length + ' · + Indkøb</button>';

      const ingPills = (meal.ingredients || []).map((ing) => '<span class="ing-pill">' + esc(ing) + '</span>').join('');
      const nextLabel = nextSlot.timeLabel ? 'Næste · Kl. ' + nextSlot.timeLabel : 'Næste måltid';

      heroHtml =
        '<article class="hero-card">' +
          '<div class="hero-media">' +
            renderMealMedia(meal) +
            '<div class="hero-media-overlay"></div>' +
            '<div class="hero-top-badges">' +
              '<span class="next-tag tabular"><span class="next-dot"></span>' + esc(nextLabel) + '</span>' +
              '<button type="button" class="photo-upload-btn" data-quick-photo="' + esc(meal.id) + '">' +
                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
                (ImageStore.get(meal.id) ? 'Skift foto' : 'Tilføj foto') +
              '</button>' +
            '</div>' +
            '<div class="hero-bottom-meta">' +
              '<span class="badge ' + eqClass + '">' + esc(meal.prepTime) + '</span>' +
              stockBadge +
            '</div>' +
          '</div>' +
          '<div class="hero-body">' +
            '<h2 class="hero-title">' + esc(meal.name) + '</h2>' +
            '<div class="macro-strip tabular">' +
              '<span class="macro-chip kcal">' + meal.kcal + ' kcal</span>' +
              '<span class="macro-chip prot">' + meal.protein + 'g protein</span>' +
              '<span class="macro-chip dim">' + meal.carbs + 'g K</span>' +
              '<span class="macro-chip dim">' + meal.fat + 'g F</span>' +
            '</div>' +
            (ingPills ? '<div class="hero-ingredients"><div class="hero-ing-list">' + ingPills + '</div></div>' : '') +
            (meal.steps ? '<p class="hero-steps">' + esc(meal.steps) + '</p>' : '') +
            '<div class="hero-actions">' +
              '<button type="button" class="btn btn-primary" data-toggle-eaten="' + esc(nextEntry.uid) + '">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' +
                'Spist' +
              '</button>' +
              '<button type="button" class="btn btn-secondary" data-open-skip="' + esc(nextEntry.uid) + '">Skip</button>' +
              '<button type="button" class="btn btn-secondary" data-swap-entry="' + esc(nextEntry.uid) + '">Skift</button>' +
              '<button type="button" class="btn btn-secondary" data-defer-entry="' + esc(nextEntry.uid) + '" title="Ryk ned i køen">↓</button>' +
            '</div>' +
          '</div>' +
        '</article>';
    } else if (entries.length > 0) {
      heroHtml =
        '<div class="done-card">' +
          '<div class="done-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>' +
          '<h3>' + esc(dayObj.full) + ' er fuldført</h3>' +
          '<p class="tabular">Du ramte ' + eatenKcal.toLocaleString('da-DK') + ' kcal og ' + eatenP + 'g protein i dag.</p>' +
          '<div style="display:flex;gap:8px;justify-content:center">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-open-add-to-day="1">+ Ekstra måltid</button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-next-day="1">Gå til næste dag →</button>' +
          '</div>' +
        '</div>';
    } else {
      heroHtml =
        '<div class="empty-state" style="margin-bottom:16px">' +
          '<p style="margin:0 0 12px">Ingen måltider planlagt for ' + esc(dayObj.full) + ' endnu.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-open-add-to-day="1">+ Tilføj fra rotationen</button>' +
        '</div>';
    }

    // Queue list HTML
    const queueHtml = slots.map((slot) => {
      const entry = slot.entry;
      const meal = slot.meal;
      if (!meal) return '';
      const isNext = nextSlot && nextSlot.entry.uid === entry.uid;
      const isEquiv = entry.eaten && entry.status === 'equivalent';
      const stock = getMealStockStatus(meal);
      const rowCls = ['queue-row', entry.eaten ? 'is-eaten' : '', isNext ? 'is-next' : ''].filter(Boolean).join(' ');
      const circleCls = ['check-circle', entry.eaten ? (isEquiv ? 'equivalent' : 'checked') : ''].filter(Boolean).join(' ');

      return (
        '<div class="' + rowCls + '">' +
          '<button type="button" class="' + circleCls + '" data-toggle-eaten="' + esc(entry.uid) + '" aria-label="Marker spist">' +
            (entry.eaten ? (isEquiv ? '<span style="font-size:13px;font-weight:800">≈</span>' : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>') : '') +
          '</button>' +
          '<div class="queue-thumb">' + renderMealMedia(meal) + '</div>' +
          '<div class="queue-info" data-swap-entry="' + esc(entry.uid) + '">' +
            '<div class="queue-name">' + esc(meal.name) + '</div>' +
            '<div class="queue-sub tabular">' +
              (slot.timeLabel ? '<span class="time-tag">' + esc(slot.timeLabel) + '</span>' : '') +
              (isEquiv ? '<span class="equiv-pill">Tilsvarende</span>' : '') +
              '<span class="stock-dot ' + (stock.ok ? 'ok' : 'miss') + '"></span>' +
              '<span>' + meal.kcal + ' kcal · ' + meal.protein + 'g P</span>' +
            '</div>' +
          '</div>' +
          '<div class="queue-controls">' +
            (!entry.eaten ? '<button type="button" class="mini-btn" data-open-skip="' + esc(entry.uid) + '" title="Skip måltid">⏭</button>' : '') +
            (slot.idx > 0 ? '<button type="button" class="mini-btn" data-move-entry="' + esc(entry.uid) + '" data-dir="-1" aria-label="Ryk op">↑</button>' : '') +
            (slot.idx < slots.length - 1 ? '<button type="button" class="mini-btn" data-move-entry="' + esc(entry.uid) + '" data-dir="1" aria-label="Ryk ned">↓</button>' : '') +
            '<button type="button" class="mini-btn del" data-remove-entry="' + esc(entry.uid) + '" aria-label="Fjern">×</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="day-strip">' + dayStripHtml + '</div>' +
      macroCardHtml +
      timelineHtml +
      heroHtml +
      '<div class="section-head">' +
        '<h3 class="section-title">Dagens måltider (' + entries.length + ')</h3>' +
        ((entries.some((e) => e.eaten) || state.dayTimelines[ui.selectedDay])
          ? '<button type="button" class="text-action muted" data-reset-day="1">Nulstil dag</button>'
          : '') +
      '</div>' +
      (entries.length ? '<div class="queue-list">' + queueHtml + '</div>' : '') +
      '<button type="button" class="btn btn-secondary btn-full" data-open-add-to-day="1">+ Tilføj måltid til ' + esc(dayObj.full) + '</button>';
  }

  /* =========================================================
     VIEW 2: ROTATION (MEAL LIBRARY)
     ========================================================= */
  function renderRotation() {
    const container = document.getElementById('view-rotation');
    const filters = ['Alle', 'Airfryer', 'Mikroovn', 'Toaster', 'Kombi', 'Klar på lager'];

    const q = ui.rotationSearch.trim().toLowerCase();
    const filtered = state.meals.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q) && !(m.ingredients || []).join(' ').toLowerCase().includes(q)) {
        return false;
      }
      if (ui.rotationFilter === 'Klar på lager') {
        return getMealStockStatus(m).ok;
      }
      if (ui.rotationFilter !== 'Alle' && m.equipment !== ui.rotationFilter) {
        return false;
      }
      return true;
    });

    const filterHtml = filters.map((f) =>
      '<button type="button" class="filter-chip ' + (ui.rotationFilter === f ? 'active' : '') + '" data-rot-filter="' + esc(f) + '">' + esc(f) + '</button>'
    ).join('');

    const cardsHtml = filtered.map((m) => {
      const stock = getMealStockStatus(m);
      const eqClass = getEquipmentBadgeClass(m.equipment);
      return (
        '<article class="meal-card">' +
          '<div class="meal-card-media">' +
            renderMealMedia(m) +
            '<div class="meal-card-badges">' +
              '<span class="badge ' + eqClass + '">' + esc(m.equipment) + '</span>' +
              '<span class="stock-dot ' + (stock.ok ? 'ok' : 'miss') + '" title="' + (stock.ok ? 'Klar på lager' : 'Mangler varer') + '"></span>' +
            '</div>' +
          '</div>' +
          '<div class="meal-card-body">' +
            '<h3 class="meal-card-title">' + esc(m.name) + '</h3>' +
            '<div class="meal-card-prep">' + esc(m.prepTime) + '</div>' +
            '<div class="meal-card-macros tabular">' + m.kcal + ' kcal <span>' + m.protein + 'g P</span></div>' +
            '<div class="meal-card-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" data-assign-meal="' + esc(m.id) + '">+ Til plan</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-edit-meal="' + esc(m.id) + '">Rediger</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    container.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="rot-search-input" class="search-input" placeholder="Søg i retter eller ingredienser..." value="' + esc(ui.rotationSearch) + '" />' +
        '<button type="button" class="btn btn-primary btn-sm" data-new-meal="1">+ Ny ret</button>' +
      '</div>' +
      '<div class="filter-row">' + filterHtml + '</div>' +
      (filtered.length
        ? '<div class="rotation-grid">' + cardsHtml + '</div>'
        : '<div class="empty-state">Ingen retter matcher dit filter.</div>');

    const searchEl = document.getElementById('rot-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        ui.rotationSearch = e.target.value;
        renderRotation();
        const el = document.getElementById('rot-search-input');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
    }
  }

  /* =========================================================
     VIEW 3: PÅ LAGER (PANTRY)
     ========================================================= */
  function renderPantry() {
    const container = document.getElementById('view-pantry');
    const filters = ['Alle', 'På lager', 'Tomme', 'Frost', 'Køl', 'Kolonial & Dressinger', 'Non-food'];
    const categories = ['Frost', 'Køl', 'Kolonial & Dressinger', 'Non-food'];

    const inStockCount = state.pantry.filter((p) => p.qty > 0).length;
    const emptyCount = state.pantry.length - inStockCount;

    const q = ui.pantrySearch.trim().toLowerCase();
    const filtered = state.pantry.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.store.toLowerCase().includes(q)) return false;
      if (ui.pantryFilter === 'På lager') return p.qty > 0;
      if (ui.pantryFilter === 'Tomme') return p.qty <= 0;
      if (categories.includes(ui.pantryFilter)) return p.category === ui.pantryFilter;
      return true;
    });

    const filterHtml = filters.map((f) =>
      '<button type="button" class="filter-chip ' + (ui.pantryFilter === f ? 'active' : '') + '" data-pantry-filter="' + esc(f) + '">' + esc(f) + '</button>'
    ).join('');

    let groupsHtml = '';
    categories.forEach((cat) => {
      const items = filtered.filter((p) => p.category === cat);
      if (!items.length) return;
      const rows = items.map((item) => {
        const isEmpty = item.qty <= 0;
        const inCart = isPantryInShopping(item.id);
        return (
          '<div class="pantry-row ' + (isEmpty ? 'empty' : '') + '">' +
            '<div class="pantry-main" data-edit-pantry="' + esc(item.id) + '">' +
              '<div class="pantry-name">' + esc(item.name) + '</div>' +
              '<div class="pantry-meta">' +
                '<span>' + esc(item.store) + '</span>' +
                '<span>· ' + esc(item.unit) + '</span>' +
                (item.price ? '<span class="tabular">· ca. ' + Math.round(item.price) + ' kr.</span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="pantry-right">' +
              (isEmpty
                ? '<button type="button" class="quick-shop-btn ' + (inCart ? 'in-cart' : '') + '" data-pantry-to-shop="' + esc(item.id) + '">' + (inCart ? 'I kurv ✓' : '+ Indkøb') + '</button>'
                : '') +
              '<div class="stepper">' +
                '<button type="button" class="step-btn" data-pantry-step="' + esc(item.id) + '" data-delta="-1" aria-label="Minus">−</button>' +
                '<span class="step-val tabular ' + (isEmpty ? 'zero' : '') + '">' + item.qty + '</span>' +
                '<button type="button" class="step-btn" data-pantry-step="' + esc(item.id) + '" data-delta="1" aria-label="Plus">+</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      groupsHtml +=
        '<section class="group-block">' +
          '<div class="group-header">' +
            '<span class="group-title">' + esc(cat) + '</span>' +
            '<span class="group-meta tabular">' + items.filter((i) => i.qty > 0).length + '/' + items.length + ' på lager</span>' +
          '</div>' +
          '<div class="item-list">' + rows + '</div>' +
        '</section>';
    });

    container.innerHTML =
      '<div class="total-banner">' +
        '<div style="font-size:13px;font-weight:700" class="tabular">' +
          '<span style="color:var(--accent-text)">' + inStockCount + ' på lager</span> · ' +
          '<span style="color:var(--rose)">' + emptyCount + ' tomme</span>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-new-pantry="1">+ Ny vare</button>' +
      '</div>' +
      '<div class="toolbar">' +
        '<input type="search" id="pantry-search-input" class="search-input" placeholder="Søg på lageret..." value="' + esc(ui.pantrySearch) + '" />' +
      '</div>' +
      '<div class="filter-row">' + filterHtml + '</div>' +
      (groupsHtml || '<div class="empty-state">Ingen varer fundet på lageret.</div>');

    const searchEl = document.getElementById('pantry-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        ui.pantrySearch = e.target.value;
        renderPantry();
        const el = document.getElementById('pantry-search-input');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
    }
  }

  /* =========================================================
     VIEW 4: MANGLER / INDKØB (SHOPPING)
     ========================================================= */
  function renderShopping() {
    const container = document.getElementById('view-shopping');
    const stores = ['REMA 1000', 'MENY / Føtex', 'Andet'];

    const totalItems = state.shopping.length;
    const checkedItems = state.shopping.filter((s) => s.checked);
    const totalEstimate = state.shopping.reduce((sum, s) => sum + (Number(s.price) || 0) * (Number(s.qty) || 1), 0);

    let groupsHtml = '';
    stores.forEach((store) => {
      const items = state.shopping.filter((s) => (s.store || 'Andet') === store);
      if (!items.length) return;
      const storeSum = items.reduce((sum, s) => sum + (Number(s.price) || 0) * (Number(s.qty) || 1), 0);
      const sorted = items.slice().sort((a, b) => Number(a.checked) - Number(b.checked));

      const rows = sorted.map((item) => {
        const linePrice = (Number(item.price) || 0) * (Number(item.qty) || 1);
        return (
          '<div class="shop-row ' + (item.checked ? 'checked' : '') + '">' +
            '<button type="button" class="check-circle ' + (item.checked ? 'checked' : '') + '" data-toggle-shop="' + esc(item.id) + '" aria-label="Afkryds">' +
              (item.checked ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : '') +
            '</button>' +
            '<div class="pantry-main" data-toggle-shop="' + esc(item.id) + '">' +
              '<div class="pantry-name">' + esc(item.name) + '</div>' +
              '<div class="pantry-meta tabular">' +
                '<span>' + item.qty + ' ' + esc(item.unit || 'stk') + '</span>' +
                (linePrice > 0 ? '<span>· ca. ' + formatKr(linePrice) + '</span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="stepper">' +
              '<button type="button" class="step-btn" data-shop-step="' + esc(item.id) + '" data-delta="-1" aria-label="Minus">−</button>' +
              '<span class="step-val tabular">' + item.qty + '</span>' +
              '<button type="button" class="step-btn" data-shop-step="' + esc(item.id) + '" data-delta="1" aria-label="Plus">+</button>' +
            '</div>' +
            '<button type="button" class="mini-btn del" data-del-shop="' + esc(item.id) + '" aria-label="Slet">×</button>' +
          '</div>'
        );
      }).join('');

      groupsHtml +=
        '<section class="group-block">' +
          '<div class="group-header">' +
            '<span class="group-title">' + esc(store) + ' (' + items.length + ')</span>' +
            (storeSum > 0 ? '<span class="group-meta tabular">ca. ' + formatKr(storeSum) + '</span>' : '') +
          '</div>' +
          '<div class="item-list">' + rows + '</div>' +
        '</section>';
    });

    const floatingBar = checkedItems.length > 0
      ? '<div class="floating-cart-bar">' +
          '<button type="button" class="btn btn-primary btn-full" data-commit-shop="1">' +
            '✓ Læg ' + checkedItems.length + ' købte varer på lager' +
          '</button>' +
        '</div>'
      : '';

    container.innerHTML =
      '<div class="smart-bar">' +
        '<button type="button" class="smart-chip accent" data-sync-week-missing="1">+ Mangler til ugen</button>' +
        '<button type="button" class="smart-chip" data-sync-empty-pantry="1">+ Alle tomme varer</button>' +
        '<button type="button" class="smart-chip" data-copy-shop="1">Kopiér liste</button>' +
        (totalItems > 0 ? '<button type="button" class="smart-chip" data-check-all-shop="1">Afkryds alle</button>' : '') +
      '</div>' +
      '<form id="quick-shop-form" class="quick-add-form">' +
        '<input type="text" id="quick-shop-name" class="search-input" placeholder="Tilføj vare (fx Fugtigt papir)..." required />' +
        '<select id="quick-shop-store" class="select-input">' +
          '<option value="REMA 1000">REMA</option>' +
          '<option value="MENY / Føtex">MENY</option>' +
          '<option value="Andet">Andet</option>' +
        '</select>' +
        '<button type="submit" class="btn btn-primary btn-sm">+</button>' +
      '</form>' +
      (totalItems > 0
        ? '<div class="total-banner">' +
            '<span style="font-size:13px;font-weight:700" class="tabular">' + (totalItems - checkedItems.length) + ' mangler · ' + checkedItems.length + ' i kurv</span>' +
            '<span style="font-size:13px;font-weight:800;color:var(--accent-text)" class="tabular">ca. ' + formatKr(totalEstimate) + '</span>' +
          '</div>'
        : '') +
      (groupsHtml || '<div class="empty-state">Indkøbslisten er tom! Brug <strong>+ Mangler til ugen</strong> hvis du vil tjekke hvad du mangler til madplanen.</div>') +
      (checkedItems.length > 0 ? '<div style="height:66px"></div>' : '') +
      floatingBar;

    const form = document.getElementById('quick-shop-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('quick-shop-name');
        const storeSelect = document.getElementById('quick-shop-store');
        const name = nameInput.value.trim();
        if (!name) return;
        const match = state.pantry.find((p) => p.name.toLowerCase() === name.toLowerCase());
        if (match) {
          addPantryItemToShopping(match, 1);
        } else {
          state.shopping.push({
            id: uid('shop'),
            pantryId: null,
            name,
            store: storeSelect.value,
            qty: 1,
            unit: 'stk',
            price: 0,
            checked: false
          });
        }
        saveState();
        showToast('Tilføjet til indkøb');
        renderAll();
      });
    }
  }

  /* =========================================================
     MODALS (Skip Meal, Start Time, Picker, Editors, Settings)
     ========================================================= */
  function openModal(title, bodyHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML =
      '<div class="modal-sheet">' +
        '<div class="modal-header">' +
          '<h3 class="modal-title">' + esc(title) + '</h3>' +
          '<button type="button" class="icon-btn" data-close-modal="1" aria-label="Luk">✕</button>' +
        '</div>' +
        '<div class="modal-body">' + bodyHtml + '</div>' +
      '</div>';
    root.classList.remove('hidden');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  // Modal: Skip Meal (Spiste du noget tilsvarende?)
  function openSkipMealModal(entryUid) {
    const list = state.schedule[ui.selectedDay] || [];
    const entry = list.find((x) => x.uid === entryUid);
    if (!entry) return;
    const meal = getMeal(entry.mealId);
    if (!meal) return;

    const html =
      '<div class="skip-meal-preview">' +
        '<div class="queue-thumb">' + renderMealMedia(meal) + '</div>' +
        '<div style="min-width:0">' +
          '<div class="queue-name">' + esc(meal.name) + '</div>' +
          '<div class="queue-sub tabular">' + meal.kcal + ' kcal · ' + meal.protein + 'g protein</div>' +
        '</div>' +
      '</div>' +
      '<p style="margin:0;font-size:15px;font-weight:700">Spiste du noget tilsvarende i stedet?</p>' +
      '<button type="button" class="skip-option-card primary" data-skip-confirm="equivalent" data-skip-uid="' + esc(entryUid) + '">' +
        '<span class="skip-option-title">Ja, spiste noget tilsvarende</span>' +
        '<span class="skip-option-sub tabular">Fylder makroerne ud (+' + meal.kcal + ' kcal · +' + meal.protein + 'g P) og beholder tiden i din timeline.</span>' +
      '</button>' +
      '<button type="button" class="skip-option-card danger" data-skip-confirm="remove" data-skip-uid="' + esc(entryUid) + '">' +
        '<span class="skip-option-title">Nej, sprang helt over</span>' +
        '<span class="skip-option-sub">Måltidet forsvinder fra i dag og fylder IKKE makroerne op.</span>' +
      '</button>' +
      '<button type="button" class="btn btn-secondary btn-full" data-close-modal="1">Annuller</button>';

    openModal('Spring måltid over', html);
  }

  // Modal: Set or Edit Day Timeline Start Time
  function openStartTimeModal() {
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const currentStart = state.dayTimelines[ui.selectedDay] || getNowHHMM();
    const intervalLabel = formatIntervalLabel(state.settings.mealIntervalHours);
    const presets = [
      { lbl: 'Nu (' + getNowHHMM() + ')', val: getNowHHMM() },
      { lbl: '08:00', val: '08:00' },
      { lbl: '09:00', val: '09:00' },
      { lbl: '10:00', val: '10:00' },
      { lbl: '11:00', val: '11:00' },
      { lbl: '12:00', val: '12:00' }
    ];

    const presetHtml = presets.map((p) =>
      '<button type="button" class="preset-chip tabular" data-time-preset="' + p.val + '">' + p.lbl + '</button>'
    ).join('');

    const html =
      '<p style="margin:0;font-size:13px;color:var(--text-muted)">Vælg hvornår 1. måltid på <strong>' + esc(dayObj.full) + '</strong> spises. De efterfølgende måltider placeres automatisk med <strong>' + esc(intervalLabel) + '</strong> mellemrum.</p>' +
      '<div class="field">' +
        '<label for="tl-start-input">Tidspunkt for 1. måltid</label>' +
        '<input type="time" id="tl-start-input" value="' + esc(currentStart) + '" />' +
      '</div>' +
      '<div class="preset-row">' + presetHtml + '</div>' +
      '<div style="display:flex;gap:8px">' +
        '<button type="button" id="tl-save-start" class="btn btn-primary" style="flex:1">Gem starttid</button>' +
        (state.dayTimelines[ui.selectedDay] ? '<button type="button" id="tl-clear-start" class="btn btn-danger">Nulstil tid</button>' : '') +
      '</div>' +
      (state.dayTimelines[ui.selectedDay]
        ? '<hr style="border:none;border-top:1px solid var(--border);margin:2px 0" />' +
          '<button type="button" id="tl-export-ics" class="btn btn-secondary btn-sm btn-full">Eksportér dagens tider til Android Kalender (.ics)</button>'
        : '');

    openModal('Starttid for ' + dayObj.full, html);

    document.querySelectorAll('[data-time-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById('tl-start-input');
        if (inp) inp.value = btn.dataset.timePreset;
      });
    });

    document.getElementById('tl-save-start').addEventListener('click', () => {
      const val = document.getElementById('tl-start-input').value;
      if (!parseHHMM(val)) {
        showToast('Vælg et gyldigt tidspunkt');
        return;
      }
      state.dayTimelines[ui.selectedDay] = val;
      saveState();
      scheduleNotifications();
      closeModal();
      showToast('Timeline sat fra kl. ' + val);
      renderAll();
    });

    const clearBtn = document.getElementById('tl-clear-start');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        delete state.dayTimelines[ui.selectedDay];
        saveState();
        scheduleNotifications();
        closeModal();
        showToast('Starttid nulstillet');
        renderAll();
      });
    }

    const icsBtn = document.getElementById('tl-export-ics');
    if (icsBtn) {
      icsBtn.addEventListener('click', () => downloadTodayCalendarICS(ui.selectedDay));
    }
  }

  // Modal: Pick a meal from rotation to add to day OR swap an existing slot
  function openMealPickerModal(mode, targetUid = null) {
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const title = mode === 'swap' ? 'Skift måltid' : 'Tilføj til ' + dayObj.full;

    const listHtml = state.meals.map((m) => {
      const stock = getMealStockStatus(m);
      return (
        '<button type="button" class="picker-item" data-pick-meal="' + esc(m.id) + '" data-pick-mode="' + mode + '" data-pick-uid="' + esc(targetUid || '') + '">' +
          '<div class="queue-thumb">' + renderMealMedia(m) + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="queue-name">' + esc(m.name) + '</div>' +
            '<div class="queue-sub tabular">' +
              '<span class="stock-dot ' + (stock.ok ? 'ok' : 'miss') + '"></span>' +
              '<span>' + m.kcal + ' kcal · ' + m.protein + 'g P</span>' +
              '<span>· ' + esc(m.equipment) + '</span>' +
            '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    openModal(title, '<div style="display:flex;flex-direction:column;gap:8px">' + listHtml + '</div>');
  }

  // Modal: Pick which day(s) to assign a meal from Rotation
  function openAssignDayModal(mealId) {
    const meal = getMeal(mealId);
    if (!meal) return;
    const dayBtns = state.days.map((d) =>
      '<button type="button" class="btn btn-secondary btn-sm" data-confirm-assign="' + esc(meal.id) + '" data-day="' + d.id + '">' + d.full + '</button>'
    ).join('');
    openModal('Tilføj "' + meal.name + '"', '<div class="day-picker-grid">' + dayBtns + '</div>');
  }

  // Modal: Create or Edit a Meal in Rotation (with Photo Upload!)
  function openMealEditorModal(mealId = null) {
    const isEdit = Boolean(mealId);
    const meal = isEdit
      ? getMeal(mealId)
      : {
          id: uid('meal'),
          name: '',
          equipment: 'Airfryer',
          prepTime: 'Airfryer · 10 min v. 200°C',
          steps: '',
          ingredients: [],
          pantryIds: [],
          kcal: 800,
          protein: 45,
          carbs: 60,
          fat: 35,
          category: 'other'
        };
    if (!meal) return;

    const currentPhoto = ImageStore.get(meal.id);
    let pendingPhotoData = currentPhoto;
    let photoRemoved = false;

    const pantryChips = state.pantry.map((p) => {
      const selected = (meal.pantryIds || []).includes(p.id);
      return '<button type="button" class="pantry-toggle-chip ' + (selected ? 'selected' : '') + '" data-toggle-pantry-link="' + esc(p.id) + '">' + esc(p.name) + '</button>';
    }).join('');

    const html =
      '<form id="meal-editor-form" style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="field">' +
          '<label>Foto af retten (valgfrit — gemmes lokalt)</label>' +
          '<div class="photo-preview-box" id="editor-photo-preview">' +
            (currentPhoto ? '<img src="' + currentPhoto + '" alt="Preview" />' : '<span style="font-size:13px;color:var(--text-muted)">Intet foto valgt endnu</span>') +
          '</div>' +
          '<div style="display:flex;gap:8px">' +
            '<label class="btn btn-secondary btn-sm" style="flex:1;text-align:center;cursor:pointer">' +
              'Vælg / Tag foto' +
              '<input type="file" id="editor-photo-file" accept="image/*" class="hidden" />' +
            '</label>' +
            '<button type="button" id="editor-photo-clear" class="btn btn-danger btn-sm ' + (currentPhoto ? '' : 'hidden') + '">Fjern foto</button>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="me-name">Navn på ret</label>' +
          '<input type="text" id="me-name" required value="' + esc(meal.name) + '" placeholder="Fx Frikadeller & Kartoffelsalat" />' +
        '</div>' +
        '<div class="field-grid-2">' +
          '<div class="field">' +
            '<label for="me-eq">Udstyr</label>' +
            '<select id="me-eq">' +
              ['Airfryer', 'Mikroovn', 'Toaster', 'Kombi'].map((e) => '<option value="' + e + '"' + (meal.equipment === e ? ' selected' : '') + '>' + e + '</option>').join('') +
            '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label for="me-cat">Ikon-kategori</label>' +
            '<select id="me-cat">' +
              [
                ['pizza', 'Pizza'], ['burger', 'Burger'], ['toast', 'Toast'],
                ['frikadeller', 'Frikadeller'], ['texmex', 'Tex-Mex'],
                ['chicken', 'Kylling / Nuggets'], ['thai', 'Thai / Asiatisk'],
                ['lasagne', 'Lasagne / Pasta'], ['other', 'Andet']
              ].map(([k, lbl]) => '<option value="' + k + '"' + (meal.category === k ? ' selected' : '') + '>' + lbl + '</option>').join('') +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="me-prep">Tilberedningstid (vises stort på kortet)</label>' +
          '<input type="text" id="me-prep" value="' + esc(meal.prepTime) + '" placeholder="Fx Airfryer · 9 min v. 200°C" />' +
        '</div>' +
        '<div class="field-grid-4">' +
          '<div class="field"><label for="me-kcal">Kcal</label><input type="number" id="me-kcal" value="' + meal.kcal + '" /></div>' +
          '<div class="field"><label for="me-p">Prot (g)</label><input type="number" id="me-p" value="' + meal.protein + '" /></div>' +
          '<div class="field"><label for="me-c">Kulh (g)</label><input type="number" id="me-c" value="' + meal.carbs + '" /></div>' +
          '<div class="field"><label for="me-f">Fedt (g)</label><input type="number" id="me-f" value="' + meal.fat + '" /></div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="me-ing">Ingredienser & mængder (én pr. linje)</label>' +
          '<textarea id="me-ing" rows="3" placeholder="240 g Middagsfrikadeller&#10;330 g Kartoffelsalat">' + esc((meal.ingredients || []).join('\n')) + '</textarea>' +
        '</div>' +
        '<div class="field">' +
          '<label for="me-steps">Kort fremgangsmåde</label>' +
          '<textarea id="me-steps" rows="2" placeholder="Smid i airfryeren i 9 min...">' + esc(meal.steps || '') + '</textarea>' +
        '</div>' +
        '<div class="field">' +
          '<label>Kobl til lagervarer (tjekker automatisk om du mangler noget)</label>' +
          '<div class="pantry-picker-grid" id="me-pantry-links">' + pantryChips + '</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-primary" style="flex:1">' + (isEdit ? 'Gem ændringer' : 'Opret ret i rotationen') + '</button>' +
          (isEdit ? '<button type="button" id="me-delete-btn" class="btn btn-danger">Slet</button>' : '') +
        '</div>' +
      '</form>';

    openModal(isEdit ? 'Rediger ret' : 'Ny ret til rotationen', html);

    const selectedPantry = new Set(meal.pantryIds || []);
    document.getElementById('me-pantry-links').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-pantry-link]');
      if (!btn) return;
      const pid = btn.dataset.togglePantryLink;
      if (selectedPantry.has(pid)) {
        selectedPantry.delete(pid);
        btn.classList.remove('selected');
      } else {
        selectedPantry.add(pid);
        btn.classList.add('selected');
      }
    });

    const fileInput = document.getElementById('editor-photo-file');
    const clearBtn = document.getElementById('editor-photo-clear');
    const previewBox = document.getElementById('editor-photo-preview');

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        pendingPhotoData = await compressImageFile(file);
        photoRemoved = false;
        previewBox.innerHTML = '<img src="' + pendingPhotoData + '" alt="Preview" />';
        clearBtn.classList.remove('hidden');
      } catch (err) {
        showToast('Kunne ikke læse billedet');
      }
    });

    clearBtn.addEventListener('click', () => {
      pendingPhotoData = null;
      photoRemoved = true;
      previewBox.innerHTML = '<span style="font-size:13px;color:var(--text-muted)">Intet foto valgt</span>';
      clearBtn.classList.add('hidden');
    });

    const delBtn = document.getElementById('me-delete-btn');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        if (!confirm('Slet "' + meal.name + '" fra rotationen og ugeplanen?')) return;
        state.meals = state.meals.filter((m) => m.id !== meal.id);
        Object.keys(state.schedule).forEach((d) => {
          state.schedule[d] = state.schedule[d].filter((x) => x.mealId !== meal.id);
        });
        await ImageStore.remove(meal.id);
        saveState();
        closeModal();
        showToast('Ret slettet');
        renderAll();
      });
    }

    document.getElementById('meal-editor-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const updated = {
        id: meal.id,
        name: document.getElementById('me-name').value.trim(),
        equipment: document.getElementById('me-eq').value,
        category: document.getElementById('me-cat').value,
        prepTime: document.getElementById('me-prep').value.trim() || document.getElementById('me-eq').value,
        kcal: Number(document.getElementById('me-kcal').value) || 0,
        protein: Number(document.getElementById('me-p').value) || 0,
        carbs: Number(document.getElementById('me-c').value) || 0,
        fat: Number(document.getElementById('me-f').value) || 0,
        ingredients: document.getElementById('me-ing').value.split('\n').map((s) => s.trim()).filter(Boolean),
        steps: document.getElementById('me-steps').value.trim(),
        pantryIds: Array.from(selectedPantry)
      };

      if (isEdit) {
        const idx = state.meals.findIndex((m) => m.id === meal.id);
        if (idx >= 0) state.meals[idx] = updated;
      } else {
        state.meals.unshift(updated);
      }

      if (photoRemoved) {
        await ImageStore.remove(meal.id);
      } else if (pendingPhotoData && pendingPhotoData !== currentPhoto) {
        await ImageStore.set(meal.id, pendingPhotoData);
      }

      saveState();
      closeModal();
      showToast(isEdit ? 'Ret opdateret' : 'Ny ret tilføjet til rotationen');
      renderAll();
    });
  }

  // Modal: Create or Edit Pantry Item
  function openPantryEditorModal(pantryId = null) {
    const isEdit = Boolean(pantryId);
    const item = isEdit
      ? getPantryItem(pantryId)
      : { id: uid('pantry'), name: '', category: 'Frost', store: 'REMA 1000', unit: 'poser', qty: 1, price: 25 };
    if (!item) return;

    const html =
      '<form id="pantry-editor-form" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="field"><label for="pe-name">Varenavn</label><input type="text" id="pe-name" required value="' + esc(item.name) + '" placeholder="Fx REMA Thaibox Tom Yum" /></div>' +
        '<div class="field-grid-2">' +
          '<div class="field"><label for="pe-cat">Placering</label><select id="pe-cat">' +
            ['Frost', 'Køl', 'Kolonial & Dressinger', 'Non-food'].map((c) => '<option value="' + c + '"' + (item.category === c ? ' selected' : '') + '>' + c + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label for="pe-store">Butik</label><select id="pe-store">' +
            ['REMA 1000', 'MENY / Føtex', 'Andet'].map((s) => '<option value="' + s + '"' + (item.store === s ? ' selected' : '') + '>' + s + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field-grid-2">' +
          '<div class="field"><label for="pe-unit">Enhed</label><input type="text" id="pe-unit" value="' + esc(item.unit) + '" placeholder="poser / stk / bøtter" /></div>' +
          '<div class="field"><label for="pe-price">Ca. pris (kr.)</label><input type="number" step="0.5" id="pe-price" value="' + (item.price || 0) + '" /></div>' +
        '</div>' +
        '<div class="field"><label for="pe-qty">Antal på lager nu</label><input type="number" min="0" id="pe-qty" value="' + item.qty + '" /></div>' +
        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-primary" style="flex:1">' + (isEdit ? 'Gem vare' : 'Tilføj til lager') + '</button>' +
          (isEdit ? '<button type="button" id="pe-del-btn" class="btn btn-danger">Slet</button>' : '') +
        '</div>' +
      '</form>';

    openModal(isEdit ? 'Rediger lagervare' : 'Ny lagervare', html);

    const delBtn = document.getElementById('pe-del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm('Slet "' + item.name + '" fra lageret?')) return;
        state.pantry = state.pantry.filter((p) => p.id !== item.id);
        state.meals.forEach((m) => {
          m.pantryIds = (m.pantryIds || []).filter((pid) => pid !== item.id);
        });
        saveState();
        closeModal();
        showToast('Vare slettet');
        renderAll();
      });
    }

    document.getElementById('pantry-editor-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const updated = {
        id: item.id,
        name: document.getElementById('pe-name').value.trim(),
        category: document.getElementById('pe-cat').value,
        store: document.getElementById('pe-store').value,
        unit: document.getElementById('pe-unit').value.trim() || 'stk',
        price: Number(document.getElementById('pe-price').value) || 0,
        qty: Math.max(0, Number(document.getElementById('pe-qty').value) || 0)
      };
      if (isEdit) {
        const idx = state.pantry.findIndex((p) => p.id === item.id);
        if (idx >= 0) state.pantry[idx] = updated;
      } else {
        state.pantry.unshift(updated);
      }
      saveState();
      closeModal();
      showToast(isEdit ? 'Lagervare opdateret' : 'Lagervare oprettet');
      renderAll();
    });
  }

  // Modal: Settings (Theme, Interval, Notifications, Goals, Backup, Force Update)
  function openSettingsModal() {
    const themePref = state.settings.theme || 'system';
    const intervalHrs = Number(state.settings.mealIntervalHours) || 4;
    const notifOn = Boolean(state.settings.notificationsEnabled && ('Notification' in window) && Notification.permission === 'granted');
    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;

    const intervalPresets = [2.5, 3, 3.5, 4, 4.5, 5, 6].map((h) =>
      '<button type="button" class="preset-chip tabular ' + (intervalHrs === h ? 'active' : '') + '" data-interval-preset="' + h + '">' + formatIntervalLabel(h) + '</button>'
    ).join('');

    const html =
      '<div class="field">' +
        '<label>Tema (følger systemet som standard)</label>' +
        '<div class="segmented" id="set-theme-seg">' +
          '<button type="button" class="seg-btn ' + (themePref === 'system' ? 'active' : '') + '" data-set-theme="system">System</button>' +
          '<button type="button" class="seg-btn ' + (themePref === 'light' ? 'active' : '') + '" data-set-theme="light">Lys</button>' +
          '<button type="button" class="seg-btn ' + (themePref === 'dark' ? 'active' : '') + '" data-set-theme="dark">Mørk</button>' +
        '</div>' +
      '</div>' +

      '<div class="field">' +
        '<label for="set-interval">Mellemrum mellem måltider (timer)</label>' +
        '<div class="preset-row" style="margin-bottom:6px">' + intervalPresets + '</div>' +
        '<input type="number" id="set-interval" min="1" max="12" step="0.5" value="' + intervalHrs + '" />' +
      '</div>' +

      '<div class="field">' +
        '<label>Notifikationer</label>' +
        '<div class="toggle-row">' +
          '<div>' +
            '<div style="font-size:14px;font-weight:700">Måltids-notifikationer</div>' +
            '<div style="font-size:11px;color:var(--text-muted)">Giver besked når næste måltid nærmer sig</div>' +
          '</div>' +
          '<button type="button" id="set-notif-switch" class="switch ' + (notifOn ? 'on' : '') + '" aria-label="Slå notifikationer til/fra"></button>' +
        '</div>' +
        '<div class="field-grid-2" style="margin-top:6px">' +
          '<select id="set-notif-before" class="select-input">' +
            [
              [0, 'Præcis til tiden (0 min)'],
              [5, '5 min før'],
              [10, '10 min før (airfryer)'],
              [15, '15 min før'],
              [30, '30 min før']
            ].map(([v, lbl]) => '<option value="' + v + '"' + (beforeMin === v ? ' selected' : '') + '>' + lbl + '</option>').join('') +
          '</select>' +
          '<button type="button" id="set-test-notif" class="btn btn-secondary btn-sm">Test notifikation</button>' +
        '</div>' +
        '<p style="margin:4px 0 0;font-size:11px;color:var(--text-dim);line-height:1.45">Tip på Android: Browser-notifikationer kører bedst når appen har været åben for nylig. Vil du have hårde OS-alarmer selv ved lukket app, kan du eksportere dagens tider (.ics) under "Starttid".</p>' +
      '</div>' +

      '<div class="field-grid-2">' +
        '<div class="field"><label for="set-kcal">Dagligt kcal-mål</label><input type="number" id="set-kcal" value="' + state.settings.kcalTarget + '" /></div>' +
        '<div class="field"><label for="set-prot">Dagligt protein-mål (g)</label><input type="number" id="set-prot" value="' + state.settings.proteinTarget + '" /></div>' +
      '</div>' +
      '<button type="button" id="set-save-all" class="btn btn-primary btn-full">Gem indstillinger</button>' +

      '<hr style="border:none;border-top:1px solid var(--border);margin:4px 0" />' +
      '<div class="field">' +
        '<label>Uge-styring & Opdatering</label>' +
        '<button type="button" id="set-reset-week-checks" class="btn btn-secondary btn-full">Nulstil ugens afkrydsning & tider (ny uge)</button>' +
        '<button type="button" id="set-force-update" class="btn btn-secondary btn-full" style="margin-top:6px">Tjek for opdatering / Ryd app-cache</button>' +
      '</div>' +

      '<div class="field">' +
        '<label>Backup (gemmer plan, lager, indkøb + uploadede fotos)</label>' +
        '<div class="field-grid-2">' +
          '<button type="button" id="set-export-json" class="btn btn-secondary btn-sm">Eksportér JSON</button>' +
          '<button type="button" id="set-import-json" class="btn btn-secondary btn-sm">Importér JSON</button>' +
        '</div>' +
      '</div>' +

      '<div class="field">' +
        '<label>Installer på Android (Chrome)</label>' +
        '<p style="margin:0;font-size:12px;color:var(--text-muted);line-height:1.5">Åbn din GitHub Pages URL i Chrome → tryk på <strong>⋮</strong> → <strong>"Tilføj til startskærm"</strong> / <strong>"Installer app"</strong>. Version: <strong>FUEL v2.0</strong>.</p>' +
        (ui.deferredInstallPrompt ? '<button type="button" id="set-trigger-install" class="btn btn-primary btn-sm">Installer nu</button>' : '') +
      '</div>' +

      '<hr style="border:none;border-top:1px solid var(--border);margin:4px 0" />' +
      '<button type="button" id="set-factory-reset" class="btn btn-danger btn-full">Nulstil alt til standard-madplan</button>';

    openModal('Indstillinger & Backup', html);

    // Theme segmented control (instant live preview!)
    document.getElementById('set-theme-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-theme]');
      if (!btn) return;
      state.settings.theme = btn.dataset.setTheme;
      saveState();
      applyTheme();
      document.querySelectorAll('#set-theme-seg .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.setTheme === state.settings.theme);
      });
    });

    // Interval presets
    document.querySelectorAll('[data-interval-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.intervalPreset);
        document.getElementById('set-interval').value = val;
        document.querySelectorAll('[data-interval-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Notification switch
    document.getElementById('set-notif-switch').addEventListener('click', async (e) => {
      const enabled = await enableOrToggleNotifications();
      e.currentTarget.classList.toggle('on', enabled);
    });

    // Test notification button
    document.getElementById('set-test-notif').addEventListener('click', async () => {
      if (!('Notification' in window)) {
        showToast('Notifikationer understøttes ikke her');
        return;
      }
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      if (Notification.permission !== 'granted') {
        showToast('Tillad notifikationer i browseren først');
        return;
      }
      const ok = await fireBrowserNotification(
        'FUEL Test-notifikation ⚡',
        'Perfekt! Du får besked når næste måltid nærmer sig.',
        'fuel-test'
      );
      showToast(ok ? 'Test-notifikation sendt!' : 'Kunne ikke vise notifikation');
    });

    // Save all settings
    document.getElementById('set-save-all').addEventListener('click', () => {
      state.settings.kcalTarget = Math.max(1000, Number(document.getElementById('set-kcal').value) || 2900);
      state.settings.proteinTarget = Math.max(50, Number(document.getElementById('set-prot').value) || 160);
      const iv = Number(document.getElementById('set-interval').value);
      state.settings.mealIntervalHours = iv >= 1 && iv <= 12 ? iv : 4;
      state.settings.notifyBeforeMin = Math.max(0, Number(document.getElementById('set-notif-before').value) || 0);
      saveState();
      scheduleNotifications();
      closeModal();
      showToast('Indstillinger gemt ✓');
      renderAll();
    });

    // Reset week checks & timelines
    document.getElementById('set-reset-week-checks').addEventListener('click', () => {
      Object.keys(state.schedule).forEach((d) => {
        state.schedule[d].forEach((entry) => {
          entry.eaten = false;
          entry.status = 'pending';
        });
      });
      state.dayTimelines = {};
      saveState();
      scheduleNotifications();
      closeModal();
      showToast('Klar til en ny uge!');
      renderAll();
    });

    // Force PWA cache clear & reload (preserves localStorage + IndexedDB!)
    document.getElementById('set-force-update').addEventListener('click', async () => {
      showToast('Henter nyeste version...');
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if (navigator.serviceWorker) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update()));
        }
      } catch (e) {}
      setTimeout(() => window.location.reload(), 350);
    });

    // Backup export
    document.getElementById('set-export-json').addEventListener('click', () => {
      const payload = {
        version: 2,
        exportedAt: new Date().toISOString(),
        state: state,
        images: ImageStore.memory
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'fuel-backup-' + getTodayDateKey() + '.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup downloadet');
    });

    document.getElementById('set-import-json').addEventListener('click', () => {
      document.getElementById('backup-import-input').click();
    });

    const installTrigger = document.getElementById('set-trigger-install');
    if (installTrigger) {
      installTrigger.addEventListener('click', () => triggerPwaInstall());
    }

    document.getElementById('set-factory-reset').addEventListener('click', async () => {
      if (!confirm('Nulstil hele appen til standard-madplanen? Egne ændringer og fotos slettes.')) return;
      state = clone(window.FUEL_DEFAULTS);
      await ImageStore.clear();
      saveState();
      applyTheme();
      scheduleNotifications();
      closeModal();
      showToast('Appen er nulstillet');
      renderAll();
    });
  }

  /* =========================================================
     GLOBAL EVENT DELEGATION
     ========================================================= */
  function setupEvents() {
    // Bottom nav
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.tab = btn.dataset.tab;
        window.scrollTo({ top: 0, behavior: 'instant' });
        renderAll();
      });
    });

    // Header buttons
    document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
    document.getElementById('btn-cycle-theme').addEventListener('click', cycleTheme);
    document.getElementById('btn-install-pwa').addEventListener('click', triggerPwaInstall);

    // Live SW update banner button
    const applyUpdBtn = document.getElementById('btn-apply-update');
    if (applyUpdBtn) {
      applyUpdBtn.addEventListener('click', () => {
        if (ui.waitingWorker) {
          ui.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        } else {
          window.location.reload();
        }
      });
    }

    // Check for SW updates & pending notifications whenever user returns to app
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (ui.swReg && ui.swReg.update) ui.swReg.update().catch(() => {});
        scheduleNotifications();
        patchLiveTimelineDOM();
      }
    });

    // Quick photo upload from Hero card
    document.getElementById('quick-photo-input').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      const mealId = ui.quickPhotoMealId;
      e.target.value = '';
      if (!file || !mealId) return;
      try {
        const dataUrl = await compressImageFile(file);
        await ImageStore.set(mealId, dataUrl);
        showToast('Foto gemt på retten');
        renderAll();
      } catch (err) {
        showToast('Kunne ikke gemme foto');
      }
    });

    // Backup import handler
    document.getElementById('backup-import-input').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !parsed.state || !parsed.state.meals) {
            throw new Error('Ugyldigt format');
          }
          state = migrateState(parsed.state);
          saveState();
          await ImageStore.clear();
          if (parsed.images && typeof parsed.images === 'object') {
            for (const [k, v] of Object.entries(parsed.images)) {
              await ImageStore.set(k, v);
            }
          }
          applyTheme();
          scheduleNotifications();
          closeModal();
          showToast('Backup gendannet!');
          renderAll();
        } catch (err) {
          showToast('Ugyldig backup-fil');
        }
      };
      reader.readAsText(file);
    });

    // Delegated clicks across app + modals
    document.body.addEventListener('click', (e) => {
      // Close modal on backdrop click or close button
      if (e.target.id === 'modal-root' || e.target.closest('[data-close-modal]')) {
        closeModal();
        return;
      }

      // Select day
      const dayBtn = e.target.closest('[data-select-day]');
      if (dayBtn) {
        ui.selectedDay = dayBtn.dataset.selectDay;
        renderPlan();
        return;
      }

      // Jump to next day
      if (e.target.closest('[data-next-day]')) {
        const idx = state.days.findIndex((d) => d.id === ui.selectedDay);
        ui.selectedDay = state.days[(idx + 1) % state.days.length].id;
        renderPlan();
        return;
      }

      // Open start time modal
      if (e.target.closest('[data-open-start-time]')) {
        openStartTimeModal();
        return;
      }

      // Toggle notifications from timeline pill
      if (e.target.closest('[data-toggle-notif]')) {
        enableOrToggleNotifications();
        return;
      }

      // Open Skip Meal modal
      const skipBtn = e.target.closest('[data-open-skip]');
      if (skipBtn) {
        openSkipMealModal(skipBtn.dataset.openSkip);
        return;
      }

      // Confirm Skip Meal choice (equivalent vs remove)
      const skipConfirmBtn = e.target.closest('[data-skip-confirm]');
      if (skipConfirmBtn) {
        const action = skipConfirmBtn.dataset.skipConfirm;
        const entryUid = skipConfirmBtn.dataset.skipUid;
        const list = state.schedule[ui.selectedDay] || [];
        const idx = list.findIndex((x) => x.uid === entryUid);
        if (idx >= 0) {
          if (action === 'equivalent') {
            list[idx].eaten = true;
            list[idx].status = 'equivalent';
            anchorDayTimelineIfNeeded(ui.selectedDay, idx);
            saveState();
            scheduleNotifications();
            closeModal();
            showToast('Tilsvarende spist — makroer tilføjet ✓');
            renderAll();
          } else {
            list.splice(idx, 1);
            saveState();
            scheduleNotifications();
            closeModal();
            showToast('Måltid sprunget over (0 kcal tilføjet)');
            renderAll();
          }
        }
        return;
      }

      // Toggle eaten (anchors timeline automatically when first meal is eaten!)
      const toggleEatenBtn = e.target.closest('[data-toggle-eaten]');
      if (toggleEatenBtn) {
        const entryUid = toggleEatenBtn.dataset.toggleEaten;
        const list = state.schedule[ui.selectedDay] || [];
        const idx = list.findIndex((x) => x.uid === entryUid);
        if (idx >= 0) {
          const entry = list[idx];
          entry.eaten = !entry.eaten;
          entry.status = entry.eaten ? 'eaten' : 'pending';
          if (entry.eaten) {
            const hadTime = getDayStartMinutes(ui.selectedDay) !== null;
            anchorDayTimelineIfNeeded(ui.selectedDay, idx);
            saveState();
            scheduleNotifications();
            showToast(!hadTime ? 'Spist ✓ · Timeline startet kl. ' + state.dayTimelines[ui.selectedDay] : 'Markeret som spist ✓');
          } else {
            saveState();
            scheduleNotifications();
            showToast('Markeret som uspist');
          }
          renderAll();
        }
        return;
      }

      // Defer next meal to bottom of today's queue
      const deferBtn = e.target.closest('[data-defer-entry]');
      if (deferBtn) {
        const list = state.schedule[ui.selectedDay] || [];
        const idx = list.findIndex((x) => x.uid === deferBtn.dataset.deferEntry);
        if (idx >= 0 && idx < list.length - 1) {
          const [moved] = list.splice(idx, 1);
          list.push(moved);
          saveState();
          scheduleNotifications();
          showToast('Rykket ned i dagens kø');
          renderPlan();
        }
        return;
      }

      // Move queue item up/down
      const moveBtn = e.target.closest('[data-move-entry]');
      if (moveBtn) {
        const list = state.schedule[ui.selectedDay] || [];
        const idx = list.findIndex((x) => x.uid === moveBtn.dataset.moveEntry);
        const dir = Number(moveBtn.dataset.dir);
        const nextIdx = idx + dir;
        if (idx >= 0 && nextIdx >= 0 && nextIdx < list.length) {
          const temp = list[idx];
          list[idx] = list[nextIdx];
          list[nextIdx] = temp;
          saveState();
          scheduleNotifications();
          renderPlan();
        }
        return;
      }

      // Remove entry from day
      const remBtn = e.target.closest('[data-remove-entry]');
      if (remBtn) {
        state.schedule[ui.selectedDay] = (state.schedule[ui.selectedDay] || []).filter((x) => x.uid !== remBtn.dataset.removeEntry);
        saveState();
        scheduleNotifications();
        showToast('Fjernet fra dagen');
        renderPlan();
        return;
      }

      // Reset day checks + timeline start time
      if (e.target.closest('[data-reset-day]')) {
        (state.schedule[ui.selectedDay] || []).forEach((x) => {
          x.eaten = false;
          x.status = 'pending';
        });
        delete state.dayTimelines[ui.selectedDay];
        saveState();
        scheduleNotifications();
        showToast('Dag og timeline nulstillet');
        renderPlan();
        return;
      }

      // Open add meal to day modal
      if (e.target.closest('[data-open-add-to-day]')) {
        openMealPickerModal('add');
        return;
      }

      // Open swap meal modal
      const swapBtn = e.target.closest('[data-swap-entry]');
      if (swapBtn) {
        openMealPickerModal('swap', swapBtn.dataset.swapEntry);
        return;
      }

      // Confirm picked meal (add or swap)
      const pickBtn = e.target.closest('[data-pick-meal]');
      if (pickBtn) {
        const mealId = pickBtn.dataset.pickMeal;
        const mode = pickBtn.dataset.pickMode;
        const targetUid = pickBtn.dataset.pickUid;
        if (mode === 'swap') {
          const entry = (state.schedule[ui.selectedDay] || []).find((x) => x.uid === targetUid);
          if (entry) {
            entry.mealId = mealId;
            entry.eaten = false;
            entry.status = 'pending';
          }
          showToast('Måltid skiftet');
        } else {
          if (!state.schedule[ui.selectedDay]) state.schedule[ui.selectedDay] = [];
          state.schedule[ui.selectedDay].push({ uid: uid(ui.selectedDay), mealId, eaten: false, status: 'pending' });
          showToast('Tilføjet til dagen');
        }
        saveState();
        scheduleNotifications();
        closeModal();
        renderAll();
        return;
      }

      // Quick photo upload button on Hero card
      const quickPhotoBtn = e.target.closest('[data-quick-photo]');
      if (quickPhotoBtn) {
        ui.quickPhotoMealId = quickPhotoBtn.dataset.quickPhoto;
        document.getElementById('quick-photo-input').click();
        return;
      }

      // Add missing ingredients for specific meal to shopping
      const missMealBtn = e.target.closest('[data-add-missing-meal]');
      if (missMealBtn) {
        const meal = getMeal(missMealBtn.dataset.addMissingMeal);
        if (meal) {
          const { missing } = getMealStockStatus(meal);
          let added = 0;
          missing.forEach((p) => {
            if (!isPantryInShopping(p.id)) {
              addPantryItemToShopping(p, 1);
              added++;
            }
          });
          saveState();
          showToast(added > 0 ? added + ' manglende varer lagt i Indkøb' : 'Ligger allerede på indkøbslisten');
          renderAll();
        }
        return;
      }

      // Rotation filter
      const rotFilterBtn = e.target.closest('[data-rot-filter]');
      if (rotFilterBtn) {
        ui.rotationFilter = rotFilterBtn.dataset.rotFilter;
        renderRotation();
        return;
      }

      // New / Edit / Assign meal in Rotation
      if (e.target.closest('[data-new-meal]')) {
        openMealEditorModal(null);
        return;
      }
      const editMealBtn = e.target.closest('[data-edit-meal]');
      if (editMealBtn) {
        openMealEditorModal(editMealBtn.dataset.editMeal);
        return;
      }
      const assignMealBtn = e.target.closest('[data-assign-meal]');
      if (assignMealBtn) {
        openAssignDayModal(assignMealBtn.dataset.assignMeal);
        return;
      }
      const confirmAssignBtn = e.target.closest('[data-confirm-assign]');
      if (confirmAssignBtn) {
        const mealId = confirmAssignBtn.dataset.confirmAssign;
        const dayId = confirmAssignBtn.dataset.day;
        if (!state.schedule[dayId]) state.schedule[dayId] = [];
        state.schedule[dayId].push({ uid: uid(dayId), mealId, eaten: false, status: 'pending' });
        saveState();
        scheduleNotifications();
        closeModal();
        const dayObj = state.days.find((d) => d.id === dayId);
        showToast('Tilføjet til ' + (dayObj ? dayObj.full : dayId));
        renderAll();
        return;
      }

      // Pantry filters, steppers, editors, quick-shop
      const pantryFilterBtn = e.target.closest('[data-pantry-filter]');
      if (pantryFilterBtn) {
        ui.pantryFilter = pantryFilterBtn.dataset.pantryFilter;
        renderPantry();
        return;
      }
      if (e.target.closest('[data-new-pantry]')) {
        openPantryEditorModal(null);
        return;
      }
      const editPantryBtn = e.target.closest('[data-edit-pantry]');
      if (editPantryBtn) {
        openPantryEditorModal(editPantryBtn.dataset.editPantry);
        return;
      }
      const pantryStepBtn = e.target.closest('[data-pantry-step]');
      if (pantryStepBtn) {
        const item = getPantryItem(pantryStepBtn.dataset.pantryStep);
        const delta = Number(pantryStepBtn.dataset.delta);
        if (item) {
          item.qty = Math.max(0, (Number(item.qty) || 0) + delta);
          saveState();
          renderAll();
        }
        return;
      }
      const pantryToShopBtn = e.target.closest('[data-pantry-to-shop]');
      if (pantryToShopBtn) {
        const item = getPantryItem(pantryToShopBtn.dataset.pantryToShop);
        if (item) {
          if (isPantryInShopping(item.id)) {
            showToast('Ligger allerede i Indkøb');
          } else {
            addPantryItemToShopping(item, 1);
            saveState();
            showToast(item.name + ' lagt i Indkøb');
            renderAll();
          }
        }
        return;
      }

      // Shopping actions
      const toggleShopBtn = e.target.closest('[data-toggle-shop]');
      if (toggleShopBtn) {
        const item = state.shopping.find((s) => s.id === toggleShopBtn.dataset.toggleShop);
        if (item) {
          item.checked = !item.checked;
          saveState();
          renderShopping();
          updateBadges();
        }
        return;
      }
      const shopStepBtn = e.target.closest('[data-shop-step]');
      if (shopStepBtn) {
        const item = state.shopping.find((s) => s.id === shopStepBtn.dataset.shopStep);
        const delta = Number(shopStepBtn.dataset.delta);
        if (item) {
          item.qty = Math.max(1, (Number(item.qty) || 1) + delta);
          saveState();
          renderShopping();
        }
        return;
      }
      const delShopBtn = e.target.closest('[data-del-shop]');
      if (delShopBtn) {
        state.shopping = state.shopping.filter((s) => s.id !== delShopBtn.dataset.delShop);
        saveState();
        renderAll();
        return;
      }

      // Check all shopping items
      if (e.target.closest('[data-check-all-shop]')) {
        const allChecked = state.shopping.every((s) => s.checked);
        state.shopping.forEach((s) => { s.checked = !allChecked; });
        saveState();
        renderAll();
        return;
      }

      // Commit checked shopping items -> move straight into På lager
      if (e.target.closest('[data-commit-shop]')) {
        const checked = state.shopping.filter((s) => s.checked);
        checked.forEach((s) => {
          const p = s.pantryId ? getPantryItem(s.pantryId) : state.pantry.find((x) => x.name.toLowerCase() === s.name.toLowerCase());
          if (p) {
            p.qty = (Number(p.qty) || 0) + (Number(s.qty) || 1);
          } else {
            state.pantry.unshift({
              id: uid('pantry'),
              name: s.name,
              category: 'Kolonial & Dressinger',
              store: s.store || 'REMA 1000',
              unit: s.unit || 'stk',
              qty: Number(s.qty) || 1,
              price: Number(s.price) || 0
            });
          }
        });
        state.shopping = state.shopping.filter((s) => !s.checked);
        saveState();
        showToast(checked.length + ' varer flyttet til På lager ✓');
        renderAll();
        return;
      }

      // Smart sync: Missing items needed for un-eaten meals in current week
      if (e.target.closest('[data-sync-week-missing]')) {
        const neededIds = new Set();
        Object.values(state.schedule).forEach((entries) => {
          entries.forEach((entry) => {
            if (entry.eaten) return;
            const meal = getMeal(entry.mealId);
            if (!meal) return;
            (meal.pantryIds || []).forEach((pid) => neededIds.add(pid));
          });
        });
        let added = 0;
        neededIds.forEach((pid) => {
          const p = getPantryItem(pid);
          if (p && p.qty <= 0 && !isPantryInShopping(p.id)) {
            addPantryItemToShopping(p, 1);
            added++;
          }
        });
        saveState();
        showToast(added > 0 ? added + ' manglende varer tilføjet' : 'Ingen nye mangler til ugen ✓');
        renderAll();
        return;
      }

      // Smart sync: All empty pantry items
      if (e.target.closest('[data-sync-empty-pantry]')) {
        let added = 0;
        state.pantry.forEach((p) => {
          if (p.qty <= 0 && !isPantryInShopping(p.id)) {
            addPantryItemToShopping(p, 1);
            added++;
          }
        });
        saveState();
        showToast(added > 0 ? added + ' tomme lagervarer tilføjet' : 'Alle tomme varer er allerede på listen');
        renderAll();
        return;
      }

      // Copy shopping list to clipboard
      if (e.target.closest('[data-copy-shop]')) {
        const stores = ['REMA 1000', 'MENY / Føtex', 'Andet'];
        const lines = [];
        stores.forEach((st) => {
          const items = state.shopping.filter((s) => !s.checked && (s.store || 'Andet') === st);
          if (!items.length) return;
          lines.push('--- ' + st + ' ---');
          items.forEach((i) => lines.push('- ' + i.qty + 'x ' + i.name));
        });
        const text = lines.join('\n') || 'Indkøbslisten er tom.';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => showToast('Indkøbsliste kopieret!'));
        } else {
          showToast('Kunne ikke kopiere automatisk');
        }
        return;
      }
    });
  }

  /* =========================================================
     PWA SERVICE WORKER, AUTO-UPDATE & ANDROID INSTALL
     ========================================================= */
  function registerPWA() {
    if ('serviceWorker' in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js?v=2').then((reg) => {
          ui.swReg = reg;
          if (reg.waiting) {
            ui.waitingWorker = reg.waiting;
            document.getElementById('update-banner').classList.remove('hidden');
          }
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                ui.waitingWorker = newWorker;
                document.getElementById('update-banner').classList.remove('hidden');
              }
            });
          });
          // Actively check GitHub Pages for a newer sw.js right away
          reg.update().catch(() => {});
        }).catch(() => {});
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      ui.deferredInstallPrompt = e;
      const btn = document.getElementById('btn-install-pwa');
      if (btn) btn.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      ui.deferredInstallPrompt = null;
      const btn = document.getElementById('btn-install-pwa');
      if (btn) btn.classList.add('hidden');
      showToast('FUEL er installeret på din telefon!');
    });
  }

  async function triggerPwaInstall() {
    if (!ui.deferredInstallPrompt) {
      openSettingsModal();
      return;
    }
    ui.deferredInstallPrompt.prompt();
    const res = await ui.deferredInstallPrompt.userChoice;
    if (res && res.outcome === 'accepted') {
      ui.deferredInstallPrompt = null;
      document.getElementById('btn-install-pwa').classList.add('hidden');
    }
  }

  /* ---------- Bootstrap ---------- */
  async function init() {
    applyTheme();
    await ImageStore.init();
    setupEvents();
    registerPWA();
    renderAll();
    scheduleNotifications();
    startLiveClock();
  }

  init();
})();
