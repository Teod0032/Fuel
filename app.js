/* =========================================================
   FUEL v3 — 3-Meal Madplan, Wake-Delay Timeline & Fixed Notifs
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEY = 'fuel_app_state_v3';
  const LEGACY_KEY = 'fuel_app_state_v1';
  const NOTIF_LOG_KEY = 'fuel_notif_sent_v3';
  const NTFY_LOG_KEY = 'fuel_ntfy_sent_v3';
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

  function getNowTotalMinutes() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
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
    return pad2(Math.floor(wrapped / 60)) + ':' + pad2(wrapped % 60);
  }

  function formatHoursLabel(hours) {
    const h = Number(hours) || 0;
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
    if (h >= 1) return h + 't ' + pad2(m) + 'm';
    if (m >= 1) return m + 'm ' + pad2(s) + 's';
    return s + 's';
  }

  function todayMinutesToUnixMs(totalMin) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime() + totalMin * 60 * 1000;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function playGentleChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
    } catch (e) {}
  }

  /* ---------- State Loading & Smart Migration from v1/v2 -> v3 ---------- */
  function normalizeTimelineEntry(val) {
    if (!val) return null;
    if (typeof val === 'string') {
      const m = parseHHMM(val);
      return m !== null ? { wakeMin: null, startMin: m } : null;
    }
    if (typeof val === 'object' && typeof val.startMin === 'number') {
      return {
        wakeMin: typeof val.wakeMin === 'number' ? val.wakeMin : null,
        startMin: val.startMin
      };
    }
    return null;
  }

  function normalizeState(raw) {
    const defaults = clone(window.FUEL_DEFAULTS);
    if (!raw || !raw.meals || !raw.schedule || !raw.pantry || !raw.shopping) {
      return defaults;
    }
    raw.settings = Object.assign({}, defaults.settings, raw.settings || {});
    if (!raw.dayTimelines || typeof raw.dayTimelines !== 'object') {
      raw.dayTimelines = {};
    } else {
      Object.keys(raw.dayTimelines).forEach((d) => {
        const norm = normalizeTimelineEntry(raw.dayTimelines[d]);
        if (norm) raw.dayTimelines[d] = norm;
        else delete raw.dayTimelines[d];
      });
    }
    if (!Array.isArray(raw.days) || raw.days.length !== 7) {
      raw.days = defaults.days;
    }
    Object.keys(raw.schedule).forEach((d) => {
      if (!Array.isArray(raw.schedule[d])) raw.schedule[d] = [];
      raw.schedule[d].forEach((entry) => {
        if (!entry.status) entry.status = entry.eaten ? 'eaten' : 'pending';
      });
    });
    return raw;
  }

  function loadState() {
    try {
      const rawV3 = localStorage.getItem(STORAGE_KEY);
      if (rawV3) {
        return normalizeState(JSON.parse(rawV3));
      }
      // First load of v3: upgrade cleanly to 3-meal structure while preserving pantry stock, settings & custom meals
      const fresh = clone(window.FUEL_DEFAULTS);
      const rawOld = localStorage.getItem(LEGACY_KEY);
      if (rawOld) {
        const old = JSON.parse(rawOld);
        if (old && old.settings) {
          fresh.settings.theme = old.settings.theme || 'system';
          if (old.settings.kcalTarget) fresh.settings.kcalTarget = old.settings.kcalTarget;
          if (old.settings.proteinTarget) fresh.settings.proteinTarget = old.settings.proteinTarget;
          if (old.settings.mealIntervalHours) fresh.settings.mealIntervalHours = old.settings.mealIntervalHours;
          if (typeof old.settings.notificationsEnabled === 'boolean') fresh.settings.notificationsEnabled = old.settings.notificationsEnabled;
          if (typeof old.settings.notifyBeforeMin === 'number') fresh.settings.notifyBeforeMin = old.settings.notifyBeforeMin;
        }
        if (old && Array.isArray(old.pantry)) {
          const oldMap = new Map(old.pantry.map((p) => [p.id, p]));
          fresh.pantry.forEach((p) => {
            if (oldMap.has(p.id)) p.qty = Number(oldMap.get(p.id).qty) || 0;
          });
          // Keep user-created pantry items
          const freshIds = new Set(fresh.pantry.map((p) => p.id));
          old.pantry.forEach((p) => {
            if (!freshIds.has(p.id)) fresh.pantry.push(p);
          });
        }
        if (old && Array.isArray(old.meals)) {
          // Keep any user-created custom meals (id starts with 'meal-')
          old.meals.forEach((m) => {
            if (m && typeof m.id === 'string' && m.id.startsWith('meal-')) {
              fresh.meals.unshift(m);
            }
          });
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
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
    liveClockTimer: null,
    notifHeartbeatTimer: null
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
    if (pref === 'system') {
      btn.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" opacity="0.28"/></svg>';
      btn.title = 'Tema: System (' + (resolved === 'dark' ? 'Mørk' : 'Lys') + ')';
    } else if (pref === 'light') {
      btn.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
      btn.title = 'Tema: Lys';
    } else {
      btn.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
      btn.title = 'Tema: Mørk';
    }
  }

  function applyTheme() {
    const pref = state.settings.theme || 'system';
    const resolved = resolveTheme(pref);
    document.documentElement.dataset.theme = resolved;
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#09090B' : '#F5F6F8');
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
      if ((state.settings.theme || 'system') === 'system') applyTheme();
    });
  }

  /* ---------- Wake-Up + 3-Meal Timeline Engine ---------- */
  function getWakeDelayMinutes() {
    const hrs = Number(state.settings.wakeDelayHours);
    return Math.round((hrs >= 0 ? hrs : 2) * 60);
  }

  function getIntervalMinutes() {
    const hrs = Number(state.settings.mealIntervalHours);
    return Math.round((hrs > 0 ? hrs : 4) * 60);
  }

  function getDayTimeline(dayId) {
    return normalizeTimelineEntry(state.dayTimelines[dayId]);
  }

  function setDayFromWake(dayId, wakeMin) {
    const startMin = wakeMin + getWakeDelayMinutes();
    state.dayTimelines[dayId] = { wakeMin, startMin };
  }

  function setDayFromFirstMeal(dayId, startMin) {
    state.dayTimelines[dayId] = { wakeMin: null, startMin };
  }

  function anchorDayIfUnset(dayId, entryIdx) {
    if (getDayTimeline(dayId)) return false;
    const nowMin = getNowTotalMinutes();
    const startMin = Math.max(0, nowMin - entryIdx * getIntervalMinutes());
    state.dayTimelines[dayId] = { wakeMin: null, startMin };
    return true;
  }

  function getTimelineSlots(dayId) {
    const entries = state.schedule[dayId] || [];
    const tl = getDayTimeline(dayId);
    const intervalMin = getIntervalMinutes();
    return entries.map((entry, idx) => {
      const targetMin = tl ? tl.startMin + idx * intervalMin : null;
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
    const tl = getDayTimeline(dayId);
    const slots = getTimelineSlots(dayId);
    const intervalMin = getIntervalMinutes();
    const wakeDelayMin = getWakeDelayMinutes();
    const nextSlot = slots.find((s) => !s.entry.eaten && s.meal) || null;

    if (!tl || !nextSlot) {
      return { active: false, tl, slots, nextSlot };
    }

    const nowSec = getNowTotalSeconds();
    const targetSec = nextSlot.targetMin * 60;
    let prevMin;
    let prevLabel;

    if (nextSlot.idx === 0) {
      prevMin = tl.wakeMin !== null ? tl.wakeMin : Math.max(0, nextSlot.targetMin - Math.max(30, wakeDelayMin));
      prevLabel = tl.wakeMin !== null ? 'Vågen ' + formatMinutesAsHHMM(tl.wakeMin) : formatMinutesAsHHMM(prevMin);
    } else {
      prevMin = slots[nextSlot.idx - 1].targetMin;
      prevLabel = 'Måltid ' + nextSlot.idx + ' · ' + formatMinutesAsHHMM(prevMin);
    }

    const prevSec = prevMin * 60;
    const spanSec = Math.max(60, targetSec - prevSec);
    const diffSec = targetSec - nowSec;
    const pct = Math.round(Math.max(0, Math.min(1, (nowSec - prevSec) / spanSec)) * 100);

    let stateMode = 'waiting';
    if (diffSec <= -60) stateMode = 'overdue';
    else if (diffSec <= 0) stateMode = 'due';
    else if (diffSec <= 15 * 60) stateMode = 'soon';

    return {
      active: true,
      tl,
      slots,
      nextSlot,
      prevLabel,
      nextLabel: 'Måltid ' + (nextSlot.idx + 1) + ' · ' + nextSlot.timeLabel,
      diffSec,
      pct,
      stateMode
    };
  }

  /* ---------- Fixed Notification Engine (SW + Heartbeat + Optional ntfy.sh) ---------- */
  function getTodayLog(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === getTodayDateKey() && parsed.sent) return parsed;
      }
    } catch (e) {}
    return { date: getTodayDateKey(), sent: {} };
  }

  function markKeySent(storageKey, key) {
    const log = getTodayLog(storageKey);
    log.sent[key] = true;
    try { localStorage.setItem(storageKey, JSON.stringify(log)); } catch (e) {}
  }

  function isKeySent(storageKey, key) {
    return Boolean(getTodayLog(storageKey).sent[key]);
  }

  function getUpcomingNotificationItems() {
    const todayId = getTodayDayId();
    const tl = getDayTimeline(todayId);
    if (!tl) return [];

    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;
    const slots = getTimelineSlots(todayId);
    const items = [];

    slots.forEach((slot) => {
      if (slot.entry.eaten || !slot.meal || slot.targetMin === null) return;
      const fireMin = slot.targetMin - beforeMin;
      const fireAtMs = todayMinutesToUnixMs(fireMin);
      const key = slot.entry.uid + '@' + slot.targetMin + '-' + beforeMin;
      const title = beforeMin > 0
        ? 'Om ' + beforeMin + ' min: ' + slot.meal.name
        : 'Spisetid (' + slot.timeLabel + '): ' + slot.meal.name;
      const body = slot.meal.prepTime + ' · ' + slot.meal.kcal + ' kcal · ' + slot.meal.protein + 'g protein';
      items.push({
        key,
        uid: slot.entry.uid,
        dayId: todayId,
        mealName: slot.meal.name,
        mealTimeLabel: slot.timeLabel,
        fireTimeLabel: formatMinutesAsHHMM(fireMin),
        fireAtMs,
        title,
        body,
        tag: 'fuel-' + slot.entry.uid
      });
    });

    return items;
  }

  async function showSystemNotification(title, body, extra = {}) {
    if (!('Notification' in window)) {
      return { ok: false, reason: 'Browseren understøtter ikke notifikationer.' };
    }
    if (Notification.permission !== 'granted') {
      return { ok: false, reason: 'Tilladelse mangler (' + Notification.permission + ').' };
    }

    const opts = {
      body: body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: extra.tag || 'fuel-meal',
      renotify: true,
      requireInteraction: true,
      vibrate: [180, 70, 180],
      data: { uid: extra.uid || null, dayId: extra.dayId || null },
      actions: extra.uid
        ? [
            { action: 'mark-eaten', title: '✓ Marker spist' },
            { action: 'open', title: 'Åbn FUEL' }
          ]
        : []
    };

    // Method 1 (Required on Android Chrome): ServiceWorkerRegistration.showNotification
    if ('serviceWorker' in navigator) {
      try {
        const reg = ui.swReg || (await navigator.serviceWorker.ready);
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, opts);
          return { ok: true, method: 'sw' };
        }
      } catch (swErr) {
        // Continue to fallback below
      }
    }

    // Method 2 (Desktop fallback only)
    try {
      new Notification(title, { body: opts.body, icon: opts.icon, tag: opts.tag });
      return { ok: true, method: 'window' };
    } catch (winErr) {
      return {
        ok: false,
        reason: 'Service Worker ikke klar endnu. Prøv at genindlæse siden på HTTPS (GitHub Pages).'
      };
    }
  }

  // Optional ntfy.sh server-backed push scheduler (works even when Android phone is locked & Chrome is closed!)
  async function scheduleNtfyBackgroundPushes(items) {
    const topic = (state.settings.ntfyTopic || '').trim();
    if (!topic) return 0;

    const now = Date.now();
    let scheduled = 0;

    for (const item of items) {
      const unixSec = Math.floor(item.fireAtMs / 1000);
      if (item.fireAtMs <= now + 15000) continue; // Only schedule future alerts
      const ntfyKey = topic + ':' + item.key;
      if (isKeySent(NTFY_LOG_KEY, ntfyKey)) continue;

      try {
        const url =
          'https://ntfy.sh/' + encodeURIComponent(topic) +
          '?at=' + unixSec +
          '&title=' + encodeURIComponent(item.title) +
          '&priority=4&tags=zap';
        const resp = await fetch(url, {
          method: 'POST',
          body: item.body
        });
        if (resp.ok) {
          markKeySent(NTFY_LOG_KEY, ntfyKey);
          scheduled++;
        }
      } catch (e) {}
    }
    return scheduled;
  }

  async function sendNtfyTest(topic) {
    const clean = (topic || '').trim();
    if (!clean) return false;
    try {
      const url =
        'https://ntfy.sh/' + encodeURIComponent(clean) +
        '?title=' + encodeURIComponent('FUEL Baggrunds-Push ⚡') +
        '&priority=4&tags=zap';
      const resp = await fetch(url, {
        method: 'POST',
        body: 'Forbundet! Dine måltids-alarmer virker nu selv når appen er lukket.'
      });
      return resp.ok;
    } catch (e) {
      return false;
    }
  }

  function checkDueNotificationsHeartbeat() {
    if (!state.settings.notificationsEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = Date.now();
    const items = getUpcomingNotificationItems();

    items.forEach((item) => {
      // Generous 60-minute catch-up window so sleeping tabs/phones never miss an alert
      if (now >= item.fireAtMs && now <= item.fireAtMs + 60 * 60 * 1000 && !isKeySent(NOTIF_LOG_KEY, item.key)) {
        markKeySent(NOTIF_LOG_KEY, item.key);
        playGentleChime();
        showSystemNotification(item.title, item.body, {
          tag: item.tag,
          uid: item.uid,
          dayId: item.dayId
        });
      }
    });
  }

  function syncNotifications() {
    if (!state.settings.notificationsEnabled) return;
    const items = getUpcomingNotificationItems();

    // 1. Send schedule to Service Worker
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({
          type: 'SCHEDULE_NOTIFS',
          items: items.filter((i) => !isKeySent(NOTIF_LOG_KEY, i.key))
        });
      } catch (e) {}
    }

    // 2. Check immediately for any due notification
    checkDueNotificationsHeartbeat();

    // 3. If optional ntfy.sh topic is configured, schedule server-backed Android background push
    if ((state.settings.ntfyTopic || '').trim()) {
      scheduleNtfyBackgroundPushes(items);
    }
  }

  async function toggleNotifications() {
    if (!('Notification' in window)) {
      showToast('Notifikationer understøttes ikke i denne browser');
      return false;
    }

    if (window.location.protocol === 'file:') {
      showToast('Notifikationer kræver HTTPS (GitHub Pages)');
      return false;
    }

    if (state.settings.notificationsEnabled && Notification.permission === 'granted') {
      state.settings.notificationsEnabled = false;
      saveState();
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'SCHEDULE_NOTIFS', items: [] });
      }
      showToast('Notifikationer slået fra');
      renderAll();
      return false;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch (e) {
        perm = 'denied';
      }
    }

    if (perm === 'granted') {
      state.settings.notificationsEnabled = true;
      saveState();
      syncNotifications();
      const nextItems = getUpcomingNotificationItems().filter((i) => i.fireAtMs > Date.now());
      if (nextItems.length > 0) {
        showToast('Notifikationer til · Næste kl. ' + nextItems[0].fireTimeLabel);
      } else {
        showToast('Notifikationer til ✓ (Tryk "Vågen nu" for at starte i dag)');
      }
      renderAll();
      return true;
    }

    showToast('Blokeret i Chrome — slå til via låseikonet i adresselinjen');
    return false;
  }

  function downloadTodayCalendarICS(dayId) {
    const slots = getTimelineSlots(dayId).filter((s) => !s.entry.eaten && s.meal && s.targetMin !== null);
    if (!slots.length) {
      showToast('Start dagens timeline først');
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
    showToast('Kalender-alarmer (.ics) downloadet');
  }

  /* ---------- Live Countdown DOM Patch ---------- */
  function patchLiveDOM() {
    if (ui.tab !== 'plan') return;
    if (ui.selectedDay !== getTodayDayId()) return;
    const card = document.getElementById('live-status-card');
    if (!card) return;

    const info = computeNextMealProgress(ui.selectedDay);
    if (!info.active) return;

    card.classList.toggle('is-due', info.stateMode === 'due' || info.stateMode === 'soon');
    card.classList.toggle('is-overdue', info.stateMode === 'overdue');

    const labelEl = document.getElementById('cd-label');
    const bigEl = document.getElementById('cd-big');
    const fillEl = document.getElementById('dist-fill');
    const dotEl = document.getElementById('dist-dot');

    if (fillEl) fillEl.style.width = info.pct + '%';
    if (dotEl) dotEl.style.left = info.pct + '%';

    if (labelEl && bigEl) {
      if (info.stateMode === 'overdue') {
        labelEl.textContent = 'Over tid';
        bigEl.textContent = '+' + formatCountdown(info.diffSec);
      } else if (info.stateMode === 'due') {
        labelEl.textContent = 'Nu';
        bigEl.textContent = 'Tid til at spise';
      } else if (info.stateMode === 'soon') {
        labelEl.textContent = 'Snart spisetid';
        bigEl.textContent = 'Om ' + formatCountdown(info.diffSec);
      } else {
        labelEl.textContent = info.nextSlot.idx === 0 ? 'Første måltid' : 'Næste måltid';
        bigEl.textContent = 'Om ' + formatCountdown(info.diffSec);
      }
    }
  }

  function startTimers() {
    if (ui.liveClockTimer) clearInterval(ui.liveClockTimer);
    if (ui.notifHeartbeatTimer) clearInterval(ui.notifHeartbeatTimer);
    ui.liveClockTimer = setInterval(patchLiveDOM, 1000);
    ui.notifHeartbeatTimer = setInterval(checkDueNotificationsHeartbeat, 10000);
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
      if (item && item.qty <= 0) missing.push(item);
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

  /* ---------- Category Artwork Fallback ---------- */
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

  /* ---------- Navigation & Render Coordinator ---------- */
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

  function renderAll() {
    updateBadges();
    ['plan', 'rotation', 'pantry', 'shopping'].forEach((t) => {
      document.getElementById('view-' + t).classList.toggle('hidden', t !== ui.tab);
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
     VIEW 1: PLAN (SIMPLIFIED 3-MEAL EXPERIENCE)
     ========================================================= */
  function renderUnifiedStatusCard(dayId, isToday, slots, macros) {
    const tl = getDayTimeline(dayId);
    const delayLbl = formatHoursLabel(state.settings.wakeDelayHours);
    const intervalLbl = formatHoursLabel(state.settings.mealIntervalHours);
    const notifOn = Boolean(state.settings.notificationsEnabled && ('Notification' in window) && Notification.permission === 'granted');
    const bellSvg = notifOn
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

    const macroFooter =
      '<div class="macro-footer">' +
        '<div>' +
          '<div class="macro-row-head">' +
            '<span class="lbl">Kalorier</span>' +
            '<span class="val tabular">' + macros.eatenKcal.toLocaleString('da-DK') + ' <span>/ ' + macros.kcalGoal.toLocaleString('da-DK') + '</span></span>' +
          '</div>' +
          '<div class="slim-bar">' +
            '<div class="planned" style="width:' + macros.kcalPlannedPct + '%"></div>' +
            '<div class="eaten" style="width:' + macros.kcalEatenPct + '%"></div>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<div class="macro-row-head">' +
            '<span class="lbl">Protein</span>' +
            '<span class="val tabular">' + macros.eatenP + 'g <span>/ ' + macros.protGoal + 'g</span></span>' +
          '</div>' +
          '<div class="slim-bar">' +
            '<div class="planned" style="width:' + macros.protPlannedPct + '%"></div>' +
            '<div class="eaten prot" style="width:' + macros.protEatenPct + '%"></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Case 1: Day not started yet (Morning wake-up state)
    if (!tl) {
      const meal1Est = formatMinutesAsHHMM(getNowTotalMinutes() + getWakeDelayMinutes());
      return (
        '<section class="status-card">' +
          '<div class="wake-prompt">' +
            '<div class="wake-head">' +
              '<div>' +
                '<h3 class="wake-title">' + (isToday ? 'Klar til dagens 3 måltider' : 'Planlagt: ' + macros.plannedKcal.toLocaleString('da-DK') + ' kcal · ' + macros.plannedP + 'g P') + '</h3>' +
                '<p class="wake-sub">' + (isToday ? '1. måltid ' + delayLbl + ' efter opvågning (ca. kl. ' + meal1Est + ') · derefter hver ' + intervalLbl : 'Sæt starttid hvis du vil planlægge tidspunkter for dagen.') + '</p>' +
              '</div>' +
              '<button type="button" class="icon-btn ' + (notifOn ? 'active-bell' : '') + '" data-toggle-notif="1" aria-label="Notifikationer">' + bellSvg + '</button>' +
            '</div>' +
            '<div class="wake-actions">' +
              (isToday
                ? '<button type="button" class="btn btn-primary" data-wake-now="1">☀ Jeg er vågen nu</button>'
                : '<button type="button" class="btn btn-secondary" data-open-start-time="1">Sæt starttid</button>') +
              (isToday ? '<button type="button" class="btn btn-secondary" data-open-start-time="1">Sæt tid</button>' : '') +
            '</div>' +
          '</div>' +
          '<div style="margin-top:14px">' + macroFooter + '</div>' +
        '</section>'
      );
    }

    // Build compact 3-meal schedule chips
    const nextPending = slots.find((s) => !s.entry.eaten && s.meal) || null;
    const chipsHtml = slots.map((s) => {
      const isEquiv = s.entry.eaten && s.entry.status === 'equivalent';
      const isEaten = s.entry.eaten && !isEquiv;
      const isNext = nextPending && nextPending.entry.uid === s.entry.uid;
      const cls = ['meal-time-pill', 'tabular', isNext ? 'next' : '', isEaten ? 'eaten' : '', isEquiv ? 'equivalent' : ''].filter(Boolean).join(' ');
      const prefix = isEaten ? '✓ ' : (isEquiv ? '≈ ' : '');
      return '<div class="' + cls + '">' + prefix + esc(s.timeLabel || '') + '</div>';
    }).join('');

    const timeChipText = tl.wakeMin !== null
      ? 'Vågen ' + formatMinutesAsHHMM(tl.wakeMin)
      : 'Start ' + formatMinutesAsHHMM(tl.startMin);

    // Case 2: Today with live countdown
    const info = computeNextMealProgress(dayId);
    if (isToday && info.active) {
      let label = info.nextSlot.idx === 0 ? 'Første måltid' : 'Næste måltid';
      let big = 'Om ' + formatCountdown(info.diffSec);
      if (info.stateMode === 'overdue') {
        label = 'Over tid';
        big = '+' + formatCountdown(info.diffSec);
      } else if (info.stateMode === 'due') {
        label = 'Nu';
        big = 'Tid til at spise';
      } else if (info.stateMode === 'soon') {
        label = 'Snart spisetid';
        big = 'Om ' + formatCountdown(info.diffSec);
      }

      const cardCls = [
        'status-card',
        (info.stateMode === 'due' || info.stateMode === 'soon') ? 'is-due' : '',
        info.stateMode === 'overdue' ? 'is-overdue' : ''
      ].filter(Boolean).join(' ');

      return (
        '<section id="live-status-card" class="' + cardCls + '">' +
          '<div class="cd-top">' +
            '<div>' +
              '<div id="cd-label" class="cd-label">' + label + '</div>' +
              '<div id="cd-big" class="cd-big tabular">' + big + '</div>' +
              '<div class="cd-meta tabular">Kl. ' + esc(info.nextSlot.timeLabel) + ' · ' + esc(info.nextSlot.meal.name) + '</div>' +
            '</div>' +
            '<div class="cd-right">' +
              '<button type="button" class="time-chip tabular" data-open-start-time="1">' + esc(timeChipText) + '</button>' +
              '<button type="button" class="icon-btn ' + (notifOn ? 'active-bell' : '') + '" data-toggle-notif="1" aria-label="Notifikationer">' + bellSvg + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="dist-track-wrap">' +
            '<div class="dist-labels tabular">' +
              '<span>' + esc(info.prevLabel) + '</span>' +
              '<span>' + esc(info.nextLabel) + '</span>' +
            '</div>' +
            '<div class="dist-track">' +
              '<div id="dist-fill" class="dist-fill" style="width:' + info.pct + '%"></div>' +
              '<div id="dist-dot" class="dist-dot" style="left:' + info.pct + '%"></div>' +
            '</div>' +
          '</div>' +
          '<div class="meal-times-row" style="grid-template-columns:repeat(' + Math.max(1, slots.length) + ',1fr)">' + chipsHtml + '</div>' +
          macroFooter +
        '</section>'
      );
    }

    // Case 3: Another day or all meals done
    return (
      '<section class="status-card">' +
        '<div class="cd-top" style="margin-bottom:10px">' +
          '<div>' +
            '<div class="cd-label">Timeline</div>' +
            '<div style="font-size:16px;font-weight:800;margin-top:2px" class="tabular">' + (nextPending ? 'Næste kl. ' + esc(nextPending.timeLabel) : 'Alle måltider gennemført ✓') + '</div>' +
          '</div>' +
          '<button type="button" class="time-chip tabular" data-open-start-time="1">' + esc(timeChipText) + '</button>' +
        '</div>' +
        '<div class="meal-times-row" style="grid-template-columns:repeat(' + Math.max(1, slots.length) + ',1fr)">' + chipsHtml + '</div>' +
        macroFooter +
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

    // Macros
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
    const macros = {
      plannedKcal, plannedP, eatenKcal, eatenP, kcalGoal, protGoal,
      kcalPlannedPct: Math.min(100, Math.round((plannedKcal / kcalGoal) * 100)),
      kcalEatenPct: Math.min(100, Math.round((eatenKcal / kcalGoal) * 100)),
      protPlannedPct: Math.min(100, Math.round((plannedP / protGoal) * 100)),
      protEatenPct: Math.min(100, Math.round((eatenP / protGoal) * 100))
    };

    // Slim Day Strip
    const dayStripHtml = state.days.map((d) => {
      const list = state.schedule[d.id] || [];
      const done = list.filter((x) => x.eaten).length;
      const cls = [
        'day-pill',
        d.id === ui.selectedDay ? 'active' : '',
        d.id === todayId ? 'is-today' : '',
        list.length > 0 && done === list.length ? 'all-done' : '',
        done > 0 && done < list.length ? 'has-progress' : ''
      ].filter(Boolean).join(' ');
      return (
        '<button type="button" class="' + cls + '" data-select-day="' + d.id + '">' +
          '<span class="day-name">' + d.short + '</span>' +
          '<span class="day-dot"></span>' +
        '</button>'
      );
    }).join('');

    const statusCardHtml = renderUnifiedStatusCard(ui.selectedDay, isToday, slots, macros);

    // Focused Hero Next Meal Card
    const nextSlot = slots.find((s) => !s.entry.eaten && s.meal) || null;
    let heroHtml = '';

    if (nextSlot) {
      const meal = nextSlot.meal;
      const entry = nextSlot.entry;
      const stock = getMealStockStatus(meal);
      const pillText = (nextSlot.timeLabel ? 'Kl. ' + nextSlot.timeLabel + ' · ' : '') + meal.prepTime;
      const ingText = (meal.ingredients || []).join(' · ');

      heroHtml =
        '<article class="hero-card">' +
          '<div class="hero-media">' +
            renderMealMedia(meal) +
            '<div class="hero-media-overlay"></div>' +
            '<button type="button" class="hero-cam-btn" data-quick-photo="' + esc(meal.id) + '" aria-label="Upload foto">' +
              '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
            '</button>' +
            '<div class="hero-pill-bottom tabular"><span class="hero-pill-dot"></span>' + esc(pillText) + '</div>' +
          '</div>' +
          '<div class="hero-body">' +
            '<h2 class="hero-title">' + esc(meal.name) + '</h2>' +
            '<div class="hero-macros-line tabular">' +
              '<span class="kcal">' + meal.kcal + ' kcal</span>' +
              '<span>·</span>' +
              '<span class="prot">' + meal.protein + 'g protein</span>' +
              (!stock.ok ? '<button type="button" class="missing-inline-btn" data-add-missing-meal="' + esc(meal.id) + '">Mangler ' + stock.missing.length + ' · + Indkøb</button>' : '') +
            '</div>' +
            (ingText ? '<p class="hero-ing-text">' + esc(ingText) + '</p>' : '') +
            (meal.steps ? '<p class="hero-steps">' + esc(meal.steps) + '</p>' : '') +
            '<div class="hero-actions">' +
              '<button type="button" class="btn btn-primary" data-toggle-eaten="' + esc(entry.uid) + '">✓ Spist</button>' +
              '<button type="button" class="btn btn-secondary" data-open-skip="' + esc(entry.uid) + '">Skip</button>' +
              '<button type="button" class="btn btn-secondary" data-open-entry-menu="' + esc(entry.uid) + '" aria-label="Flere muligheder">⋯</button>' +
            '</div>' +
          '</div>' +
        '</article>';
    } else if (entries.length > 0) {
      heroHtml =
        '<div class="done-card">' +
          '<div class="done-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>' +
          '<h3>' + esc(dayObj.full) + ' fuldført</h3>' +
          '<p class="tabular">' + eatenKcal.toLocaleString('da-DK') + ' kcal · ' + eatenP + 'g protein</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-next-day="1">Næste dag →</button>' +
        '</div>';
    } else {
      heroHtml =
        '<div class="empty-state" style="margin-bottom:16px">' +
          '<p style="margin:0 0 12px">Ingen måltider på ' + esc(dayObj.full) + '.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-open-add-to-day="1">+ Tilføj måltid</button>' +
        '</div>';
    }

    // Minimalist 3-Meal List
    const queueHtml = slots.map((slot) => {
      const entry = slot.entry;
      const meal = slot.meal;
      if (!meal) return '';
      const isNext = nextSlot && nextSlot.entry.uid === entry.uid;
      const isEquiv = entry.eaten && entry.status === 'equivalent';
      const rowCls = ['queue-row', entry.eaten ? 'is-eaten' : '', isNext ? 'is-next' : ''].filter(Boolean).join(' ');
      const circleCls = ['check-circle', entry.eaten ? (isEquiv ? 'equivalent' : 'checked') : ''].filter(Boolean).join(' ');
      const circleInner = entry.eaten
        ? (isEquiv ? '≈' : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>')
        : String(slot.idx + 1);

      return (
        '<div class="' + rowCls + '">' +
          '<button type="button" class="' + circleCls + '" data-toggle-eaten="' + esc(entry.uid) + '" aria-label="Marker spist">' + circleInner + '</button>' +
          '<div class="queue-thumb">' + renderMealMedia(meal) + '</div>' +
          '<div class="queue-info" data-open-entry-menu="' + esc(entry.uid) + '">' +
            '<div class="queue-name">' + esc(meal.name) + '</div>' +
            '<div class="queue-sub tabular">' +
              (slot.timeLabel ? '<span>' + esc(slot.timeLabel) + '</span><span>·</span>' : '') +
              '<span>' + meal.kcal + ' kcal · ' + meal.protein + 'g P</span>' +
              (isEquiv ? '<span>· Tilsvarende</span>' : '') +
            '</div>' +
          '</div>' +
          '<button type="button" class="more-btn" data-open-entry-menu="' + esc(entry.uid) + '" aria-label="Valgmuligheder">⋯</button>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="day-strip">' + dayStripHtml + '</div>' +
      statusCardHtml +
      heroHtml +
      '<div class="section-head">' +
        '<h3 class="section-title">' + esc(dayObj.full) + ' (' + entries.length + ')</h3>' +
        '<div style="display:flex;gap:8px">' +
          ((entries.some((e) => e.eaten) || getDayTimeline(ui.selectedDay))
            ? '<button type="button" class="text-action" data-reset-day="1">Nulstil</button>'
            : '') +
          '<button type="button" class="text-action accent" data-open-add-to-day="1">+ Tilføj</button>' +
        '</div>' +
      '</div>' +
      (entries.length ? '<div class="queue-list">' + queueHtml + '</div>' : '');
  }

  /* =========================================================
     VIEW 2: ROTATION (SIMPLIFIED GRID)
     ========================================================= */
  function renderRotation() {
    const container = document.getElementById('view-rotation');
    const filters = ['Alle', 'Airfryer', 'Mikroovn', 'Toaster', 'Kombi', 'Klar'];

    const q = ui.rotationSearch.trim().toLowerCase();
    const filtered = state.meals.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q) && !(m.ingredients || []).join(' ').toLowerCase().includes(q)) return false;
      if (ui.rotationFilter === 'Klar') return getMealStockStatus(m).ok;
      if (ui.rotationFilter !== 'Alle' && m.equipment !== ui.rotationFilter) return false;
      return true;
    });

    const filterHtml = filters.map((f) =>
      '<button type="button" class="filter-chip ' + (ui.rotationFilter === f ? 'active' : '') + '" data-rot-filter="' + esc(f) + '">' + esc(f) + '</button>'
    ).join('');

    const cardsHtml = filtered.map((m) => (
      '<article class="meal-card">' +
        '<div class="meal-card-media" data-edit-meal="' + esc(m.id) + '">' +
          renderMealMedia(m) +
          '<span class="meal-card-eq">' + esc(m.equipment) + '</span>' +
        '</div>' +
        '<div class="meal-card-body">' +
          '<h3 class="meal-card-title" data-edit-meal="' + esc(m.id) + '">' + esc(m.name) + '</h3>' +
          '<div class="meal-card-macros tabular"><span class="kcal">' + m.kcal + '</span> kcal · <span class="prot">' + m.protein + 'g</span> P</div>' +
          '<div class="meal-card-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-assign-meal="' + esc(m.id) + '">+ Plan</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-edit-meal="' + esc(m.id) + '">✎</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    )).join('');

    container.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="rot-search-input" class="search-input" placeholder="Søg i retter..." value="' + esc(ui.rotationSearch) + '" />' +
        '<button type="button" class="btn btn-primary btn-sm" data-new-meal="1">+ Ny</button>' +
      '</div>' +
      '<div class="filter-row">' + filterHtml + '</div>' +
      (filtered.length
        ? '<div class="rotation-grid">' + cardsHtml + '</div>'
        : '<div class="empty-state">Ingen retter fundet.</div>');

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
     VIEW 3: PÅ LAGER
     ========================================================= */
  function renderPantry() {
    const container = document.getElementById('view-pantry');
    const filters = ['Alle', 'På lager', 'Tomme', 'Frost', 'Køl', 'Kolonial & Dressinger'];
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
              '<div class="pantry-meta">' + esc(item.store) + ' · ' + esc(item.unit) + '</div>' +
            '</div>' +
            '<div class="pantry-right">' +
              (isEmpty
                ? '<button type="button" class="quick-shop-btn ' + (inCart ? 'in-cart' : '') + '" data-pantry-to-shop="' + esc(item.id) + '">' + (inCart ? 'I kurv' : '+ Indkøb') + '</button>'
                : '') +
              '<div class="stepper">' +
                '<button type="button" class="step-btn" data-pantry-step="' + esc(item.id) + '" data-delta="-1">−</button>' +
                '<span class="step-val tabular ' + (isEmpty ? 'zero' : '') + '">' + item.qty + '</span>' +
                '<button type="button" class="step-btn" data-pantry-step="' + esc(item.id) + '" data-delta="1">+</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      groupsHtml +=
        '<section class="group-block">' +
          '<div class="group-header">' +
            '<span class="group-title">' + esc(cat) + '</span>' +
            '<span class="group-meta tabular">' + items.filter((i) => i.qty > 0).length + '/' + items.length + '</span>' +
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
      (groupsHtml || '<div class="empty-state">Ingen varer fundet.</div>');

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
     VIEW 4: INDKØB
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
            '<button type="button" class="check-circle ' + (item.checked ? 'checked' : '') + '" data-toggle-shop="' + esc(item.id) + '">' +
              (item.checked ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : '') +
            '</button>' +
            '<div class="pantry-main" data-toggle-shop="' + esc(item.id) + '">' +
              '<div class="pantry-name">' + esc(item.name) + '</div>' +
              '<div class="pantry-meta tabular">' + item.qty + ' ' + esc(item.unit || 'stk') + (linePrice > 0 ? ' · ca. ' + formatKr(linePrice) : '') + '</div>' +
            '</div>' +
            '<div class="stepper">' +
              '<button type="button" class="step-btn" data-shop-step="' + esc(item.id) + '" data-delta="-1">−</button>' +
              '<span class="step-val tabular">' + item.qty + '</span>' +
              '<button type="button" class="step-btn" data-shop-step="' + esc(item.id) + '" data-delta="1">+</button>' +
            '</div>' +
            '<button type="button" class="more-btn" data-del-shop="' + esc(item.id) + '" aria-label="Slet">×</button>' +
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
          '<button type="button" class="btn btn-primary btn-full" data-commit-shop="1">✓ Læg ' + checkedItems.length + ' købte varer på lager</button>' +
        '</div>'
      : '';

    container.innerHTML =
      '<div class="smart-bar">' +
        '<button type="button" class="smart-chip accent" data-sync-week-missing="1">+ Mangler til ugen</button>' +
        '<button type="button" class="smart-chip" data-sync-empty-pantry="1">+ Tomme varer</button>' +
        '<button type="button" class="smart-chip" data-copy-shop="1">Kopiér</button>' +
        (totalItems > 0 ? '<button type="button" class="smart-chip" data-check-all-shop="1">Afkryds alle</button>' : '') +
      '</div>' +
      '<form id="quick-shop-form" class="quick-add-form">' +
        '<input type="text" id="quick-shop-name" class="search-input" placeholder="Tilføj vare..." required />' +
        '<select id="quick-shop-store" class="select-input">' +
          '<option value="REMA 1000">REMA</option>' +
          '<option value="MENY / Føtex">MENY</option>' +
          '<option value="Andet">Andet</option>' +
        '</select>' +
        '<button type="submit" class="btn btn-primary btn-sm">+</button>' +
      '</form>' +
      (totalItems > 0
        ? '<div class="total-banner">' +
            '<span style="font-size:13px;font-weight:700" class="tabular">' + (totalItems - checkedItems.length) + ' mangler</span>' +
            '<span style="font-size:13px;font-weight:800;color:var(--accent-text)" class="tabular">ca. ' + formatKr(totalEstimate) + '</span>' +
          '</div>'
        : '') +
      (groupsHtml || '<div class="empty-state">Indkøbslisten er tom.</div>') +
      (checkedItems.length > 0 ? '<div style="height:64px"></div>' : '') +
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
     MODALS & ACTION SHEETS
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

  // Clean Action Sheet for any meal slot ("⋯")
  function openEntryMenuModal(entryUid) {
    const list = state.schedule[ui.selectedDay] || [];
    const idx = list.findIndex((x) => x.uid === entryUid);
    if (idx < 0) return;
    const entry = list[idx];
    const meal = getMeal(entry.mealId);
    if (!meal) return;

    const html =
      '<div class="skip-meal-preview">' +
        '<div class="queue-thumb">' + renderMealMedia(meal) + '</div>' +
        '<div style="min-width:0">' +
          '<div class="queue-name">' + esc(meal.name) + '</div>' +
          '<div class="queue-sub tabular">' + meal.kcal + ' kcal · ' + meal.protein + 'g P · ' + esc(meal.prepTime) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="sheet-actions">' +
        '<button type="button" class="sheet-action-btn primary" data-sheet-toggle-eaten="' + esc(entryUid) + '"><span>' + (entry.eaten ? 'Marker som uspist' : '✓ Marker som spist') + '</span></button>' +
        (!entry.eaten ? '<button type="button" class="sheet-action-btn" data-sheet-skip="' + esc(entryUid) + '"><span>Skip måltid...</span><span>→</span></button>' : '') +
        '<button type="button" class="sheet-action-btn" data-swap-entry="' + esc(entryUid) + '"><span>Skift til en anden ret</span><span>⇄</span></button>' +
        (idx > 0 ? '<button type="button" class="sheet-action-btn" data-move-entry="' + esc(entryUid) + '" data-dir="-1"><span>Ryk tidligere på dagen</span><span>↑</span></button>' : '') +
        (idx < list.length - 1 ? '<button type="button" class="sheet-action-btn" data-move-entry="' + esc(entryUid) + '" data-dir="1"><span>Ryk senere på dagen</span><span>↓</span></button>' : '') +
        '<button type="button" class="sheet-action-btn" data-edit-meal="' + esc(meal.id) + '"><span>Rediger ret / foto</span><span>✎</span></button>' +
        '<button type="button" class="sheet-action-btn danger" data-remove-entry="' + esc(entryUid) + '"><span>Fjern fra dagen</span><span>×</span></button>' +
      '</div>';

    openModal('Måltid ' + (idx + 1), html);
  }

  // Modal: Skip Meal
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
        '<span class="skip-option-sub tabular">Fylder makroerne op (+' + meal.kcal + ' kcal · +' + meal.protein + 'g P) og beholder timelinen.</span>' +
      '</button>' +
      '<button type="button" class="skip-option-card danger" data-skip-confirm="remove" data-skip-uid="' + esc(entryUid) + '">' +
        '<span class="skip-option-title">Nej, sprang helt over</span>' +
        '<span class="skip-option-sub">Forsvinder fra dagen og tilføjer 0 kcal / 0g protein.</span>' +
      '</button>';

    openModal('Skip måltid', html);
  }

  // Modal: Set Wake-Up Time OR Meal 1 Time
  function openStartTimeModal() {
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const tl = getDayTimeline(ui.selectedDay);
    const delayLbl = formatHoursLabel(state.settings.wakeDelayHours);
    const intervalLbl = formatHoursLabel(state.settings.mealIntervalHours);
    const defaultWake = tl && tl.wakeMin !== null ? formatMinutesAsHHMM(tl.wakeMin) : getNowHHMM();
    const defaultMeal1 = tl ? formatMinutesAsHHMM(tl.startMin) : formatMinutesAsHHMM(getNowTotalMinutes() + getWakeDelayMinutes());

    let mode = tl && tl.wakeMin === null ? 'meal1' : 'wake';

    const html =
      '<div class="segmented" id="time-mode-seg">' +
        '<button type="button" class="seg-btn ' + (mode === 'wake' ? 'active' : '') + '" data-tmode="wake">Jeg vågnede kl.</button>' +
        '<button type="button" class="seg-btn ' + (mode === 'meal1' ? 'active' : '') + '" data-tmode="meal1">1. måltid kl.</button>' +
      '</div>' +
      '<p id="time-mode-help" style="margin:0;font-size:12.5px;color:var(--text-muted)">' +
        (mode === 'wake'
          ? '1. måltid planlægges automatisk <strong>' + esc(delayLbl) + '</strong> efter du vågnede, og derefter med <strong>' + esc(intervalLbl) + '</strong> mellemrum.'
          : 'Måltid 2 og 3 planlægges automatisk med <strong>' + esc(intervalLbl) + '</strong> mellemrum fra 1. måltid.') +
      '</p>' +
      '<div class="field">' +
        '<input type="time" id="tl-time-input" value="' + esc(mode === 'wake' ? defaultWake : defaultMeal1) + '" />' +
      '</div>' +
      '<div class="preset-row">' +
        ['Nu (' + getNowHHMM() + ')', '07:30', '08:00', '08:30', '09:00', '10:00', '11:00'].map((lbl) => {
          const val = lbl.startsWith('Nu') ? getNowHHMM() : lbl;
          return '<button type="button" class="preset-chip tabular" data-time-preset="' + val + '">' + lbl + '</button>';
        }).join('') +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
        '<button type="button" id="tl-save-btn" class="btn btn-primary" style="flex:1">Gem timeline</button>' +
        (tl ? '<button type="button" id="tl-clear-btn" class="btn btn-danger">Nulstil</button>' : '') +
      '</div>' +
      (tl ? '<button type="button" id="tl-export-ics" class="btn btn-secondary btn-sm btn-full">Tilføj dagens tider til Android Kalender (.ics)</button>' : '');

    openModal('Timeline · ' + dayObj.full, html);

    // Make segmented control 2-column for this modal
    document.getElementById('time-mode-seg').style.gridTemplateColumns = '1fr 1fr';

    document.getElementById('time-mode-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tmode]');
      if (!btn) return;
      mode = btn.dataset.tmode;
      document.querySelectorAll('#time-mode-seg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.tmode === mode));
      document.getElementById('tl-time-input').value = mode === 'wake' ? defaultWake : defaultMeal1;
      document.getElementById('time-mode-help').innerHTML = mode === 'wake'
        ? '1. måltid planlægges automatisk <strong>' + esc(delayLbl) + '</strong> efter du vågnede, og derefter med <strong>' + esc(intervalLbl) + '</strong> mellemrum.'
        : 'Måltid 2 og 3 planlægges automatisk med <strong>' + esc(intervalLbl) + '</strong> mellemrum fra 1. måltid.';
    });

    document.querySelectorAll('[data-time-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('tl-time-input').value = btn.dataset.timePreset;
      });
    });

    document.getElementById('tl-save-btn').addEventListener('click', () => {
      const mins = parseHHMM(document.getElementById('tl-time-input').value);
      if (mins === null) {
        showToast('Vælg et gyldigt tidspunkt');
        return;
      }
      if (mode === 'wake') {
        setDayFromWake(ui.selectedDay, mins);
      } else {
        setDayFromFirstMeal(ui.selectedDay, mins);
      }
      saveState();
      syncNotifications();
      closeModal();
      const newTl = getDayTimeline(ui.selectedDay);
      showToast('1. måltid kl. ' + formatMinutesAsHHMM(newTl.startMin));
      renderAll();
    });

    const clearBtn = document.getElementById('tl-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        delete state.dayTimelines[ui.selectedDay];
        saveState();
        syncNotifications();
        closeModal();
        showToast('Timeline nulstillet');
        renderAll();
      });
    }

    const icsBtn = document.getElementById('tl-export-ics');
    if (icsBtn) {
      icsBtn.addEventListener('click', () => downloadTodayCalendarICS(ui.selectedDay));
    }
  }

  // Modal: Pick Meal to Add or Swap
  function openMealPickerModal(mode, targetUid = null) {
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const title = mode === 'swap' ? 'Skift ret' : 'Tilføj til ' + dayObj.full;

    const listHtml = state.meals.map((m) => (
      '<button type="button" class="picker-item" data-pick-meal="' + esc(m.id) + '" data-pick-mode="' + mode + '" data-pick-uid="' + esc(targetUid || '') + '">' +
        '<div class="queue-thumb">' + renderMealMedia(m) + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="queue-name">' + esc(m.name) + '</div>' +
          '<div class="queue-sub tabular">' + m.kcal + ' kcal · ' + m.protein + 'g P · ' + esc(m.equipment) + '</div>' +
        '</div>' +
      '</button>'
    )).join('');

    openModal(title, '<div style="display:flex;flex-direction:column;gap:8px">' + listHtml + '</div>');
  }

  function openAssignDayModal(mealId) {
    const meal = getMeal(mealId);
    if (!meal) return;
    const dayBtns = state.days.map((d) =>
      '<button type="button" class="btn btn-secondary btn-sm" data-confirm-assign="' + esc(meal.id) + '" data-day="' + d.id + '">' + d.full + '</button>'
    ).join('');
    openModal('Tilføj "' + meal.name + '"', '<div class="day-picker-grid">' + dayBtns + '</div>');
  }

  // Modal: Meal Editor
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
          kcal: 950,
          protein: 55,
          carbs: 75,
          fat: 45,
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
      '<form id="meal-editor-form" style="display:flex;flex-direction:column;gap:13px">' +
        '<div class="field">' +
          '<label>Foto (valgfrit)</label>' +
          '<div class="photo-preview-box" id="editor-photo-preview">' +
            (currentPhoto ? '<img src="' + currentPhoto + '" alt="Preview" />' : '<span style="font-size:13px;color:var(--text-muted)">Intet foto valgt</span>') +
          '</div>' +
          '<div style="display:flex;gap:8px">' +
            '<label class="btn btn-secondary btn-sm" style="flex:1;text-align:center;cursor:pointer">Vælg / Tag foto<input type="file" id="editor-photo-file" accept="image/*" class="hidden" /></label>' +
            '<button type="button" id="editor-photo-clear" class="btn btn-danger btn-sm ' + (currentPhoto ? '' : 'hidden') + '">Fjern</button>' +
          '</div>' +
        '</div>' +
        '<div class="field"><label for="me-name">Navn</label><input type="text" id="me-name" required value="' + esc(meal.name) + '" placeholder="Fx Frikadeller & Kartoffelsalat" /></div>' +
        '<div class="field-grid-2">' +
          '<div class="field"><label for="me-eq">Udstyr</label><select id="me-eq">' +
            ['Airfryer', 'Mikroovn', 'Toaster', 'Kombi'].map((e) => '<option value="' + e + '"' + (meal.equipment === e ? ' selected' : '') + '>' + e + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label for="me-cat">Ikon</label><select id="me-cat">' +
            [['pizza','Pizza'],['burger','Burger'],['toast','Toast'],['frikadeller','Frikadeller'],['texmex','Tex-Mex'],['chicken','Kylling'],['thai','Thai'],['lasagne','Lasagne'],['other','Andet']].map(([k,lbl]) => '<option value="' + k + '"' + (meal.category === k ? ' selected' : '') + '>' + lbl + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field"><label for="me-prep">Tilberedningstid</label><input type="text" id="me-prep" value="' + esc(meal.prepTime) + '" /></div>' +
        '<div class="field-grid-4">' +
          '<div class="field"><label for="me-kcal">Kcal</label><input type="number" id="me-kcal" value="' + meal.kcal + '" /></div>' +
          '<div class="field"><label for="me-p">Prot</label><input type="number" id="me-p" value="' + meal.protein + '" /></div>' +
          '<div class="field"><label for="me-c">Kulh</label><input type="number" id="me-c" value="' + meal.carbs + '" /></div>' +
          '<div class="field"><label for="me-f">Fedt</label><input type="number" id="me-f" value="' + meal.fat + '" /></div>' +
        '</div>' +
        '<div class="field"><label for="me-ing">Ingredienser (én pr. linje)</label><textarea id="me-ing" rows="3">' + esc((meal.ingredients || []).join('\n')) + '</textarea></div>' +
        '<div class="field"><label for="me-steps">Fremgangsmåde</label><textarea id="me-steps" rows="2">' + esc(meal.steps || '') + '</textarea></div>' +
        '<div class="field"><label>Lagervarer</label><div class="pantry-picker-grid" id="me-pantry-links">' + pantryChips + '</div></div>' +
        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-primary" style="flex:1">' + (isEdit ? 'Gem' : 'Opret ret') + '</button>' +
          (isEdit ? '<button type="button" id="me-delete-btn" class="btn btn-danger">Slet</button>' : '') +
        '</div>' +
      '</form>';

    openModal(isEdit ? 'Rediger ret' : 'Ny ret', html);

    const selectedPantry = new Set(meal.pantryIds || []);
    document.getElementById('me-pantry-links').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-pantry-link]');
      if (!btn) return;
      const pid = btn.dataset.togglePantryLink;
      if (selectedPantry.has(pid)) { selectedPantry.delete(pid); btn.classList.remove('selected'); }
      else { selectedPantry.add(pid); btn.classList.add('selected'); }
    });

    document.getElementById('editor-photo-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        pendingPhotoData = await compressImageFile(file);
        photoRemoved = false;
        document.getElementById('editor-photo-preview').innerHTML = '<img src="' + pendingPhotoData + '" alt="Preview" />';
        document.getElementById('editor-photo-clear').classList.remove('hidden');
      } catch (err) { showToast('Kunne ikke læse billedet'); }
    });

    document.getElementById('editor-photo-clear').addEventListener('click', () => {
      pendingPhotoData = null;
      photoRemoved = true;
      document.getElementById('editor-photo-preview').innerHTML = '<span style="font-size:13px;color:var(--text-muted)">Intet foto</span>';
      document.getElementById('editor-photo-clear').classList.add('hidden');
    });

    const delBtn = document.getElementById('me-delete-btn');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        if (!confirm('Slet "' + meal.name + '"?')) return;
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

      if (photoRemoved) await ImageStore.remove(meal.id);
      else if (pendingPhotoData && pendingPhotoData !== currentPhoto) await ImageStore.set(meal.id, pendingPhotoData);

      saveState();
      closeModal();
      showToast(isEdit ? 'Ret opdateret' : 'Ret oprettet');
      renderAll();
    });
  }

  // Modal: Pantry Editor
  function openPantryEditorModal(pantryId = null) {
    const isEdit = Boolean(pantryId);
    const item = isEdit
      ? getPantryItem(pantryId)
      : { id: uid('pantry'), name: '', category: 'Frost', store: 'REMA 1000', unit: 'poser', qty: 1, price: 25 };
    if (!item) return;

    const html =
      '<form id="pantry-editor-form" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="field"><label for="pe-name">Varenavn</label><input type="text" id="pe-name" required value="' + esc(item.name) + '" /></div>' +
        '<div class="field-grid-2">' +
          '<div class="field"><label for="pe-cat">Placering</label><select id="pe-cat">' +
            ['Frost', 'Køl', 'Kolonial & Dressinger', 'Non-food'].map((c) => '<option value="' + c + '"' + (item.category === c ? ' selected' : '') + '>' + c + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label for="pe-store">Butik</label><select id="pe-store">' +
            ['REMA 1000', 'MENY / Føtex', 'Andet'].map((s) => '<option value="' + s + '"' + (item.store === s ? ' selected' : '') + '>' + s + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field-grid-2">' +
          '<div class="field"><label for="pe-unit">Enhed</label><input type="text" id="pe-unit" value="' + esc(item.unit) + '" /></div>' +
          '<div class="field"><label for="pe-price">Ca. pris (kr.)</label><input type="number" step="0.5" id="pe-price" value="' + (item.price || 0) + '" /></div>' +
        '</div>' +
        '<div class="field"><label for="pe-qty">Antal på lager</label><input type="number" min="0" id="pe-qty" value="' + item.qty + '" /></div>' +
        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-primary" style="flex:1">Gem</button>' +
          (isEdit ? '<button type="button" id="pe-del-btn" class="btn btn-danger">Slet</button>' : '') +
        '</div>' +
      '</form>';

    openModal(isEdit ? 'Rediger vare' : 'Ny lagervare', html);

    const delBtn = document.getElementById('pe-del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm('Slet "' + item.name + '"?')) return;
        state.pantry = state.pantry.filter((p) => p.id !== item.id);
        state.meals.forEach((m) => { m.pantryIds = (m.pantryIds || []).filter((pid) => pid !== item.id); });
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
      showToast('Lager opdateret');
      renderAll();
    });
  }

  // Modal: Settings (Theme, Wake Delay, Meal Interval, Fixed Notifications + Diagnostics + ntfy.sh, Goals, Backup)
  function openSettingsModal() {
    const themePref = state.settings.theme || 'system';
    const wakeDelay = Number(state.settings.wakeDelayHours);
    const wakeDelayVal = isNaN(wakeDelay) ? 2 : wakeDelay;
    const intervalHrs = Number(state.settings.mealIntervalHours) || 4;
    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;
    const ntfyTopic = state.settings.ntfyTopic || '';

    const notifSupported = 'Notification' in window;
    const perm = notifSupported ? Notification.permission : 'unsupported';
    const notifOn = Boolean(state.settings.notificationsEnabled && perm === 'granted');
    const upcoming = getUpcomingNotificationItems().filter((i) => i.fireAtMs > Date.now());

    let notifStatusHtml = '';
    if (!notifSupported) {
      notifStatusHtml = '<div class="status-box warn">Browseren understøtter ikke Web-notifikationer.</div>';
    } else if (perm === 'denied') {
      notifStatusHtml = '<div class="status-box warn">Blokeret i Chrome. Tryk på låseikonet i adresselinjen → Tilladelser → Notifikationer → Tillad.</div>';
    } else if (notifOn && upcoming.length > 0) {
      notifStatusHtml = '<div class="status-box ok">Aktiv · Næste besked kl. <strong>' + esc(upcoming[0].fireTimeLabel) + '</strong> (' + esc(upcoming[0].mealName) + ')</div>';
    } else if (notifOn) {
      notifStatusHtml = '<div class="status-box">Aktiv · Tryk <strong>"Jeg er vågen nu"</strong> på Plan-fanen for at planlægge dagens 3 påmindelser.</div>';
    } else {
      notifStatusHtml = '<div class="status-box">Slået fra. Slå til ovenfor for at få besked før næste måltid.</div>';
    }

    const html =
      '<div class="field">' +
        '<label>Tema</label>' +
        '<div class="segmented" id="set-theme-seg">' +
          '<button type="button" class="seg-btn ' + (themePref === 'system' ? 'active' : '') + '" data-set-theme="system">System</button>' +
          '<button type="button" class="seg-btn ' + (themePref === 'light' ? 'active' : '') + '" data-set-theme="light">Lys</button>' +
          '<button type="button" class="seg-btn ' + (themePref === 'dark' ? 'active' : '') + '" data-set-theme="dark">Mørk</button>' +
        '</div>' +
      '</div>' +

      '<div class="field-grid-2">' +
        '<div class="field">' +
          '<label for="set-wake-delay">Vågen før 1. meal (timer)</label>' +
          '<input type="number" id="set-wake-delay" min="0" max="6" step="0.5" value="' + wakeDelayVal + '" />' +
        '</div>' +
        '<div class="field">' +
          '<label for="set-interval">Mellemrum (timer)</label>' +
          '<input type="number" id="set-interval" min="1" max="10" step="0.5" value="' + intervalHrs + '" />' +
        '</div>' +
      '</div>' +
      '<div class="preset-row">' +
        [3, 3.5, 4, 4.5, 5].map((h) => '<button type="button" class="preset-chip tabular ' + (intervalHrs === h ? 'active' : '') + '" data-interval-preset="' + h + '">Interval ' + formatHoursLabel(h) + '</button>').join('') +
      '</div>' +

      '<div class="field">' +
        '<label>Notifikationer</label>' +
        '<div class="toggle-row">' +
          '<div>' +
            '<div style="font-size:14px;font-weight:700">Måltids-notifikationer</div>' +
            '<div style="font-size:11px;color:var(--text-muted)">Via Service Worker + lyd i appen</div>' +
          '</div>' +
          '<button type="button" id="set-notif-switch" class="switch ' + (notifOn ? 'on' : '') + '"></button>' +
        '</div>' +
        notifStatusHtml +
        '<div class="field-grid-2">' +
          '<select id="set-notif-before" class="select-input">' +
            [[0,'Til tiden (0 min)'],[5,'5 min før'],[10,'10 min før'],[15,'15 min før'],[30,'30 min før']].map(([v,lbl]) => '<option value="' + v + '"' + (beforeMin === v ? ' selected' : '') + '>' + lbl + '</option>').join('') +
          '</select>' +
          '<button type="button" id="set-test-notif" class="btn btn-secondary btn-sm">Test notifikation</button>' +
        '</div>' +
      '</div>' +

      '<div class="field">' +
        '<label for="set-ntfy">Android 100% baggrunds-push (valgfrit · gratis ntfy.sh)</label>' +
        '<div style="display:flex;gap:6px">' +
          '<input type="text" id="set-ntfy" value="' + esc(ntfyTopic) + '" placeholder="Fx mit-fuel-emne-4821" />' +
          '<button type="button" id="set-test-ntfy" class="btn btn-secondary btn-sm">Test</button>' +
        '</div>' +
        '<p style="margin:0;font-size:11px;color:var(--text-dim);line-height:1.4">Android lukker browser-timere når telefonen har været låst i flere timer. Vil du have 100% garanterede push-beskeder uden server: hent den gratis <strong>ntfy</strong>-app på Google Play, tilmeld et valgfrit privat navn og skriv det her — så planlægger FUEL ægte push-alarmer automatisk.</p>' +
      '</div>' +

      '<div class="field-grid-2">' +
        '<div class="field"><label for="set-kcal">Kcal-mål / dag</label><input type="number" id="set-kcal" value="' + state.settings.kcalTarget + '" /></div>' +
        '<div class="field"><label for="set-prot">Protein-mål (g)</label><input type="number" id="set-prot" value="' + state.settings.proteinTarget + '" /></div>' +
      '</div>' +
      '<button type="button" id="set-save-all" class="btn btn-primary btn-full">Gem indstillinger</button>' +

      '<hr style="border:none;border-top:1px solid var(--border);margin:2px 0" />' +
      '<div class="field-grid-2">' +
        '<button type="button" id="set-reset-week" class="btn btn-secondary btn-sm">Nulstil uge</button>' +
        '<button type="button" id="set-force-update" class="btn btn-secondary btn-sm">Opdater app-cache</button>' +
      '</div>' +
      '<div class="field-grid-2">' +
        '<button type="button" id="set-export-json" class="btn btn-secondary btn-sm">Eksportér backup</button>' +
        '<button type="button" id="set-import-json" class="btn btn-secondary btn-sm">Importér backup</button>' +
      '</div>' +
      '<button type="button" id="set-factory-reset" class="btn btn-danger btn-sm btn-full">Nulstil alt til standard 3-meal plan (v3)</button>';

    openModal('Indstillinger · FUEL v3', html);

    document.getElementById('set-theme-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-theme]');
      if (!btn) return;
      state.settings.theme = btn.dataset.setTheme;
      saveState();
      applyTheme();
      document.querySelectorAll('#set-theme-seg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.setTheme === state.settings.theme));
    });

    document.querySelectorAll('[data-interval-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('set-interval').value = btn.dataset.intervalPreset;
        document.querySelectorAll('[data-interval-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Fixed async toggle bug (captures element before await)
    document.getElementById('set-notif-switch').addEventListener('click', async () => {
      const swBtn = document.getElementById('set-notif-switch');
      const enabled = await toggleNotifications();
      if (swBtn) swBtn.classList.toggle('on', enabled);
      openSettingsModal(); // Refresh diagnostics cleanly
    });

    document.getElementById('set-test-notif').addEventListener('click', async () => {
      if (!('Notification' in window)) {
        showToast('Notifikationer understøttes ikke i denne browser');
        return;
      }
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      const res = await showSystemNotification(
        'FUEL Test-notifikation ⚡',
        'Notifikationer virker! Du får besked før næste måltid.',
        { tag: 'fuel-test' }
      );
      if (res.ok) {
        playGentleChime();
        showToast('Test-notifikation sendt ✓');
      } else {
        showToast(res.reason || 'Kunne ikke sende notifikation');
      }
    });

    document.getElementById('set-test-ntfy').addEventListener('click', async () => {
      const topic = document.getElementById('set-ntfy').value.trim();
      if (!topic) {
        showToast('Skriv et ntfy emne-navn først');
        return;
      }
      state.settings.ntfyTopic = topic;
      saveState();
      const ok = await sendNtfyTest(topic);
      showToast(ok ? 'ntfy test-push sendt ✓' : 'Kunne ikke nå ntfy.sh');
    });

    document.getElementById('set-save-all').addEventListener('click', () => {
      state.settings.kcalTarget = Math.max(1000, Number(document.getElementById('set-kcal').value) || 2900);
      state.settings.proteinTarget = Math.max(50, Number(document.getElementById('set-prot').value) || 160);
      const wd = Number(document.getElementById('set-wake-delay').value);
      state.settings.wakeDelayHours = (!isNaN(wd) && wd >= 0 && wd <= 6) ? wd : 2;
      const iv = Number(document.getElementById('set-interval').value);
      state.settings.mealIntervalHours = (iv >= 1 && iv <= 10) ? iv : 4;
      state.settings.notifyBeforeMin = Math.max(0, Number(document.getElementById('set-notif-before').value) || 0);
      state.settings.ntfyTopic = document.getElementById('set-ntfy').value.trim();

      // Recalculate today's startMin if it was anchored to a wake-up time
      Object.keys(state.dayTimelines).forEach((d) => {
        const tl = getDayTimeline(d);
        if (tl && tl.wakeMin !== null) {
          state.dayTimelines[d] = { wakeMin: tl.wakeMin, startMin: tl.wakeMin + getWakeDelayMinutes() };
        }
      });

      saveState();
      syncNotifications();
      closeModal();
      showToast('Indstillinger gemt ✓');
      renderAll();
    });

    document.getElementById('set-reset-week').addEventListener('click', () => {
      Object.keys(state.schedule).forEach((d) => {
        state.schedule[d].forEach((entry) => { entry.eaten = false; entry.status = 'pending'; });
      });
      state.dayTimelines = {};
      saveState();
      syncNotifications();
      closeModal();
      showToast('Ny uge klar!');
      renderAll();
    });

    document.getElementById('set-force-update').addEventListener('click', async () => {
      showToast('Henter nyeste version...');
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update()));
        }
      } catch (e) {}
      setTimeout(() => window.location.reload(), 300);
    });

    document.getElementById('set-export-json').addEventListener('click', () => {
      const payload = { version: 3, exportedAt: new Date().toISOString(), state, images: ImageStore.memory };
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

    document.getElementById('set-factory-reset').addEventListener('click', async () => {
      if (!confirm('Nulstil alt til standard 3-meal planen?')) return;
      state = clone(window.FUEL_DEFAULTS);
      await ImageStore.clear();
      saveState();
      applyTheme();
      syncNotifications();
      closeModal();
      showToast('Nulstillet til v3 standard');
      renderAll();
    });
  }

  /* =========================================================
     GLOBAL EVENT HANDLERS
     ========================================================= */
  function setupEvents() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.tab = btn.dataset.tab;
        window.scrollTo({ top: 0, behavior: 'instant' });
        renderAll();
      });
    });

    document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
    document.getElementById('btn-cycle-theme').addEventListener('click', cycleTheme);
    document.getElementById('btn-install-pwa').addEventListener('click', triggerPwaInstall);

    const applyUpdBtn = document.getElementById('btn-apply-update');
    if (applyUpdBtn) {
      applyUpdBtn.addEventListener('click', () => {
        if (ui.waitingWorker) ui.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        else window.location.reload();
      });
    }

    // Listen for notification "Marker spist" clicks from SW
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        const msg = event.data || {};
        if (msg.type === 'NOTIF_MARK_EATEN' && msg.uid) {
          const dayId = msg.dayId || getTodayDayId();
          const list = state.schedule[dayId] || [];
          const idx = list.findIndex((x) => x.uid === msg.uid);
          if (idx >= 0) {
            list[idx].eaten = true;
            list[idx].status = 'eaten';
            anchorDayIfUnset(dayId, idx);
            saveState();
            syncNotifications();
            showToast('Markeret som spist fra notifikation ✓');
            renderAll();
          }
        }
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (ui.swReg && ui.swReg.update) ui.swReg.update().catch(() => {});
        syncNotifications();
        patchLiveDOM();
      }
    });

    document.getElementById('quick-photo-input').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      const mealId = ui.quickPhotoMealId;
      e.target.value = '';
      if (!file || !mealId) return;
      try {
        const dataUrl = await compressImageFile(file);
        await ImageStore.set(mealId, dataUrl);
        showToast('Foto gemt');
        renderAll();
      } catch (err) { showToast('Kunne ikke gemme foto'); }
    });

    document.getElementById('backup-import-input').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !parsed.state || !parsed.state.meals) throw new Error('bad');
          state = normalizeState(parsed.state);
          saveState();
          await ImageStore.clear();
          if (parsed.images && typeof parsed.images === 'object') {
            for (const [k, v] of Object.entries(parsed.images)) await ImageStore.set(k, v);
          }
          applyTheme();
          syncNotifications();
          closeModal();
          showToast('Backup gendannet');
          renderAll();
        } catch (err) { showToast('Ugyldig backup-fil'); }
      };
      reader.readAsText(file);
    });

    document.body.addEventListener('click', (e) => {
      if (e.target.id === 'modal-root' || e.target.closest('[data-close-modal]')) {
        closeModal();
        return;
      }

      const dayBtn = e.target.closest('[data-select-day]');
      if (dayBtn) { ui.selectedDay = dayBtn.dataset.selectDay; renderPlan(); return; }

      if (e.target.closest('[data-next-day]')) {
        const idx = state.days.findIndex((d) => d.id === ui.selectedDay);
        ui.selectedDay = state.days[(idx + 1) % state.days.length].id;
        renderPlan();
        return;
      }

      // 1-tap "Jeg er vågen nu"
      if (e.target.closest('[data-wake-now]')) {
        const nowMin = getNowTotalMinutes();
        setDayFromWake(ui.selectedDay, nowMin);
        saveState();
        syncNotifications();
        const tl = getDayTimeline(ui.selectedDay);
        showToast('Godmorgen! 1. måltid kl. ' + formatMinutesAsHHMM(tl.startMin));
        renderAll();
        return;
      }

      if (e.target.closest('[data-open-start-time]')) { openStartTimeModal(); return; }
      if (e.target.closest('[data-toggle-notif]')) { toggleNotifications(); return; }

      // Open entry action sheet ("⋯")
      const menuBtn = e.target.closest('[data-open-entry-menu]');
      if (menuBtn) { openEntryMenuModal(menuBtn.dataset.openEntryMenu); return; }

      // Action sheet: toggle eaten
      const sheetToggle = e.target.closest('[data-sheet-toggle-eaten]');
      if (sheetToggle) {
        const uidVal = sheetToggle.dataset.sheetToggleEaten;
        closeModal();
        const list = state.schedule[ui.selectedDay] || [];
        const idx = list.findIndex((x) => x.uid === uidVal);
        if (idx >= 0) {
          list[idx].eaten = !list[idx].eaten;
          list[idx].status = list[idx].eaten ? 'eaten' : 'pending';
          if (list[idx].eaten) anchorDayIfUnset(ui.selectedDay, idx);
          saveState();
          syncNotifications();
          renderAll();
        }
        return;
      }

      // Action sheet: open skip
      const sheetSkip = e.target.closest('[data-sheet-skip]');
      if (sheetSkip) { openSkipMealModal(sheetSkip.dataset.sheetSkip); return; }

      // Direct skip button
      const skipBtn = e.target.closest('[data-open-skip]');
      if (skipBtn) { openSkipMealModal(skipBtn.dataset.openSkip); return; }

      // Confirm Skip Meal choice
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
            anchorDayIfUnset(ui.selectedDay, idx);
            saveState();
            syncNotifications();
            closeModal();
            showToast('Tilsvarende spist — makroer tilføjet ✓');
            renderAll();
          } else {
            list.splice(idx, 1);
            saveState();
            syncNotifications();
            closeModal();
            showToast('Sprunget over (0 kcal tilføjet)');
            renderAll();
          }
        }
        return;
      }

      // Toggle eaten directly
      const toggleEatenBtn = e.target.closest('[data-toggle-eaten]');
      if (toggleEatenBtn) {
        const entryUid = toggleEatenBtn.dataset.toggleEaten;
        const list = state.schedule[ui.selectedDay] || [];
        const idx = list.findIndex((x) => x.uid === entryUid);
        if (idx >= 0) {
          list[idx].eaten = !list[idx].eaten;
          list[idx].status = list[idx].eaten ? 'eaten' : 'pending';
          if (list[idx].eaten) {
            const newlyAnchored = anchorDayIfUnset(ui.selectedDay, idx);
            saveState();
            syncNotifications();
            showToast(newlyAnchored ? 'Spist ✓ · Timeline startet' : 'Markeret som spist ✓');
          } else {
            saveState();
            syncNotifications();
            showToast('Markeret som uspist');
          }
          renderAll();
        }
        return;
      }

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
          syncNotifications();
          closeModal();
          renderPlan();
        }
        return;
      }

      const remBtn = e.target.closest('[data-remove-entry]');
      if (remBtn) {
        state.schedule[ui.selectedDay] = (state.schedule[ui.selectedDay] || []).filter((x) => x.uid !== remBtn.dataset.removeEntry);
        saveState();
        syncNotifications();
        closeModal();
        showToast('Fjernet fra dagen');
        renderPlan();
        return;
      }

      if (e.target.closest('[data-reset-day]')) {
        (state.schedule[ui.selectedDay] || []).forEach((x) => { x.eaten = false; x.status = 'pending'; });
        delete state.dayTimelines[ui.selectedDay];
        saveState();
        syncNotifications();
        showToast('Dag nulstillet');
        renderPlan();
        return;
      }

      if (e.target.closest('[data-open-add-to-day]')) { openMealPickerModal('add'); return; }

      const swapBtn = e.target.closest('[data-swap-entry]');
      if (swapBtn) { openMealPickerModal('swap', swapBtn.dataset.swapEntry); return; }

      const pickBtn = e.target.closest('[data-pick-meal]');
      if (pickBtn) {
        const mealId = pickBtn.dataset.pickMeal;
        const mode = pickBtn.dataset.pickMode;
        const targetUid = pickBtn.dataset.pickUid;
        if (mode === 'swap') {
          const entry = (state.schedule[ui.selectedDay] || []).find((x) => x.uid === targetUid);
          if (entry) { entry.mealId = mealId; entry.eaten = false; entry.status = 'pending'; }
          showToast('Ret skiftet');
        } else {
          if (!state.schedule[ui.selectedDay]) state.schedule[ui.selectedDay] = [];
          state.schedule[ui.selectedDay].push({ uid: uid(ui.selectedDay), mealId, eaten: false, status: 'pending' });
          showToast('Tilføjet til dagen');
        }
        saveState();
        syncNotifications();
        closeModal();
        renderAll();
        return;
      }

      const quickPhotoBtn = e.target.closest('[data-quick-photo]');
      if (quickPhotoBtn) {
        ui.quickPhotoMealId = quickPhotoBtn.dataset.quickPhoto;
        document.getElementById('quick-photo-input').click();
        return;
      }

      const missMealBtn = e.target.closest('[data-add-missing-meal]');
      if (missMealBtn) {
        const meal = getMeal(missMealBtn.dataset.addMissingMeal);
        if (meal) {
          const { missing } = getMealStockStatus(meal);
          let added = 0;
          missing.forEach((p) => { if (!isPantryInShopping(p.id)) { addPantryItemToShopping(p, 1); added++; } });
          saveState();
          showToast(added > 0 ? added + ' varer lagt i Indkøb' : 'Allerede på indkøbslisten');
          renderAll();
        }
        return;
      }

      // Rotation
      const rotFilterBtn = e.target.closest('[data-rot-filter]');
      if (rotFilterBtn) { ui.rotationFilter = rotFilterBtn.dataset.rotFilter; renderRotation(); return; }
      if (e.target.closest('[data-new-meal]')) { openMealEditorModal(null); return; }
      const editMealBtn = e.target.closest('[data-edit-meal]');
      if (editMealBtn) { openMealEditorModal(editMealBtn.dataset.editMeal); return; }
      const assignMealBtn = e.target.closest('[data-assign-meal]');
      if (assignMealBtn) { openAssignDayModal(assignMealBtn.dataset.assignMeal); return; }
      const confirmAssignBtn = e.target.closest('[data-confirm-assign]');
      if (confirmAssignBtn) {
        const mealId = confirmAssignBtn.dataset.confirmAssign;
        const dayId = confirmAssignBtn.dataset.day;
        if (!state.schedule[dayId]) state.schedule[dayId] = [];
        state.schedule[dayId].push({ uid: uid(dayId), mealId, eaten: false, status: 'pending' });
        saveState();
        syncNotifications();
        closeModal();
        const dayObj = state.days.find((d) => d.id === dayId);
        showToast('Tilføjet til ' + (dayObj ? dayObj.full : dayId));
        renderAll();
        return;
      }

      // Pantry
      const pantryFilterBtn = e.target.closest('[data-pantry-filter]');
      if (pantryFilterBtn) { ui.pantryFilter = pantryFilterBtn.dataset.pantryFilter; renderPantry(); return; }
      if (e.target.closest('[data-new-pantry]')) { openPantryEditorModal(null); return; }
      const editPantryBtn = e.target.closest('[data-edit-pantry]');
      if (editPantryBtn) { openPantryEditorModal(editPantryBtn.dataset.editPantry); return; }
      const pantryStepBtn = e.target.closest('[data-pantry-step]');
      if (pantryStepBtn) {
        const item = getPantryItem(pantryStepBtn.dataset.pantryStep);
        if (item) { item.qty = Math.max(0, (Number(item.qty) || 0) + Number(pantryStepBtn.dataset.delta)); saveState(); renderAll(); }
        return;
      }
      const pantryToShopBtn = e.target.closest('[data-pantry-to-shop]');
      if (pantryToShopBtn) {
        const item = getPantryItem(pantryToShopBtn.dataset.pantryToShop);
        if (item) {
          if (isPantryInShopping(item.id)) showToast('Allerede i Indkøb');
          else { addPantryItemToShopping(item, 1); saveState(); showToast('Lagt i Indkøb'); renderAll(); }
        }
        return;
      }

      // Shopping
      const toggleShopBtn = e.target.closest('[data-toggle-shop]');
      if (toggleShopBtn) {
        const item = state.shopping.find((s) => s.id === toggleShopBtn.dataset.toggleShop);
        if (item) { item.checked = !item.checked; saveState(); renderShopping(); updateBadges(); }
        return;
      }
      const shopStepBtn = e.target.closest('[data-shop-step]');
      if (shopStepBtn) {
        const item = state.shopping.find((s) => s.id === shopStepBtn.dataset.shopStep);
        if (item) { item.qty = Math.max(1, (Number(item.qty) || 1) + Number(shopStepBtn.dataset.delta)); saveState(); renderShopping(); }
        return;
      }
      const delShopBtn = e.target.closest('[data-del-shop]');
      if (delShopBtn) {
        state.shopping = state.shopping.filter((s) => s.id !== delShopBtn.dataset.delShop);
        saveState();
        renderAll();
        return;
      }
      if (e.target.closest('[data-check-all-shop]')) {
        const allChecked = state.shopping.every((s) => s.checked);
        state.shopping.forEach((s) => { s.checked = !allChecked; });
        saveState();
        renderAll();
        return;
      }
      if (e.target.closest('[data-commit-shop]')) {
        const checked = state.shopping.filter((s) => s.checked);
        checked.forEach((s) => {
          const p = s.pantryId ? getPantryItem(s.pantryId) : state.pantry.find((x) => x.name.toLowerCase() === s.name.toLowerCase());
          if (p) p.qty = (Number(p.qty) || 0) + (Number(s.qty) || 1);
          else state.pantry.unshift({ id: uid('pantry'), name: s.name, category: 'Kolonial & Dressinger', store: s.store || 'REMA 1000', unit: s.unit || 'stk', qty: Number(s.qty) || 1, price: Number(s.price) || 0 });
        });
        state.shopping = state.shopping.filter((s) => !s.checked);
        saveState();
        showToast(checked.length + ' varer flyttet til På lager ✓');
        renderAll();
        return;
      }
      if (e.target.closest('[data-sync-week-missing]')) {
        const neededIds = new Set();
        Object.values(state.schedule).forEach((entries) => {
          entries.forEach((entry) => {
            if (entry.eaten) return;
            const meal = getMeal(entry.mealId);
            if (meal) (meal.pantryIds || []).forEach((pid) => neededIds.add(pid));
          });
        });
        let added = 0;
        neededIds.forEach((pid) => {
          const p = getPantryItem(pid);
          if (p && p.qty <= 0 && !isPantryInShopping(p.id)) { addPantryItemToShopping(p, 1); added++; }
        });
        saveState();
        showToast(added > 0 ? added + ' manglende varer tilføjet' : 'Ingen nye mangler ✓');
        renderAll();
        return;
      }
      if (e.target.closest('[data-sync-empty-pantry]')) {
        let added = 0;
        state.pantry.forEach((p) => { if (p.qty <= 0 && !isPantryInShopping(p.id)) { addPantryItemToShopping(p, 1); added++; } });
        saveState();
        showToast(added > 0 ? added + ' tomme varer tilføjet' : 'Alle tomme varer er allerede på listen');
        renderAll();
        return;
      }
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
          navigator.clipboard.writeText(text).then(() => showToast('Kopieret!'));
        }
        return;
      }
    });
  }

  /* =========================================================
     PWA SERVICE WORKER (Clean Registration + Fast Updates)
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
        // Clean URL (no query string) for reliable Android SW notifications & updates
        navigator.serviceWorker.register('./sw.js').then((reg) => {
          ui.swReg = reg;
          if (reg.waiting) {
            ui.waitingWorker = reg.waiting;
            document.getElementById('update-banner').classList.remove('hidden');
          }
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
              if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                ui.waitingWorker = nw;
                document.getElementById('update-banner').classList.remove('hidden');
              }
            });
          });
          reg.update().catch(() => {});
          syncNotifications();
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
      document.getElementById('btn-install-pwa').classList.add('hidden');
      showToast('FUEL er installeret!');
    });
  }

  async function triggerPwaInstall() {
    if (!ui.deferredInstallPrompt) { openSettingsModal(); return; }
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
    syncNotifications();
    startTimers();
  }

  init();
})();
