/* =========================================================
   FUEL v4 — Dynamic pr. 100g Macro & Auto-Scaling Engine
   3-Meal Plan, Wake-Delay Timeline, Fixed Notifs, Calm UI
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEY = 'fuel_app_state_v4';
  const LEGACY_KEYS = ['fuel_app_state_v3', 'fuel_app_state_v1'];
  const NOTIF_LOG_KEY = 'fuel_notif_sent_v4';
  const NTFY_LOG_KEY = 'fuel_ntfy_sent_v4';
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

  /* ---------- State Loading & Smart Migration from v1/v2/v3 -> v4 ---------- */
  function inferFoodRole(p) {
    if (p.role) return p.role;
    if (p.category === 'Non-food') return 'nonfood';
    const prot = Number(p.protein100) || 0;
    const fat = Number(p.fat100) || 0;
    if (prot >= 11) return 'protein';
    if (fat >= 40 && prot < 6) return 'fat';
    return 'energy';
  }

  function normalizePantryItem(p) {
    const def = (window.FUEL_DEFAULTS.pantry || []).find((d) => d.id === p.id);
    const out = Object.assign({
      shortName: p.name,
      packG: 100,
      kcal100: 0,
      protein100: 0,
      carbs100: 0,
      fat100: 0,
      stepG: 10
    }, def || {}, p);
    out.kcal100 = Number(out.kcal100) || 0;
    out.protein100 = Number(out.protein100) || 0;
    out.carbs100 = Number(out.carbs100) || 0;
    out.fat100 = Number(out.fat100) || 0;
    out.stepG = Number(out.stepG) || 10;
    out.role = inferFoodRole(out);
    if (!out.shortName) out.shortName = out.name;
    return out;
  }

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
    raw.pantry = raw.pantry.map(normalizePantryItem);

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
      const rawV4 = localStorage.getItem(STORAGE_KEY);
      if (rawV4) {
        return normalizeState(JSON.parse(rawV4));
      }

      // First load of v4: upgrade seamlessly to structured pr. 100g engine + 3.900 kcal / 180g P target
      // while preserving pantry stock, theme, timeline, notifications, ntfy topic & any user-created items!
      const fresh = clone(window.FUEL_DEFAULTS);
      let old = null;
      for (const k of LEGACY_KEYS) {
        const rawOld = localStorage.getItem(k);
        if (rawOld) {
          old = JSON.parse(rawOld);
          break;
        }
      }

      if (old) {
        if (old.settings) {
          fresh.settings.theme = old.settings.theme || 'system';
          if (old.settings.wakeDelayHours != null) fresh.settings.wakeDelayHours = old.settings.wakeDelayHours;
          if (old.settings.mealIntervalHours) fresh.settings.mealIntervalHours = old.settings.mealIntervalHours;
          if (typeof old.settings.notificationsEnabled === 'boolean') fresh.settings.notificationsEnabled = old.settings.notificationsEnabled;
          if (typeof old.settings.notifyBeforeMin === 'number') fresh.settings.notifyBeforeMin = old.settings.notifyBeforeMin;
          if (old.settings.ntfyTopic) fresh.settings.ntfyTopic = old.settings.ntfyTopic;
        }
        if (old.dayTimelines && typeof old.dayTimelines === 'object') {
          Object.keys(old.dayTimelines).forEach((d) => {
            const norm = normalizeTimelineEntry(old.dayTimelines[d]);
            if (norm) fresh.dayTimelines[d] = norm;
          });
        }
        if (Array.isArray(old.pantry)) {
          const oldMap = new Map(old.pantry.map((p) => [p.id, p]));
          fresh.pantry.forEach((p) => {
            if (oldMap.has(p.id)) p.qty = Number(oldMap.get(p.id).qty) || 0;
          });
          const freshIds = new Set(fresh.pantry.map((p) => p.id));
          old.pantry.forEach((p) => {
            if (!freshIds.has(p.id)) fresh.pantry.push(normalizePantryItem(p));
          });
        }
        if (Array.isArray(old.meals)) {
          old.meals.forEach((m) => {
            if (m && typeof m.id === 'string' && m.id.startsWith('meal-')) {
              // Convert legacy custom meal into a reusable ingredient food item so the engine can scale it too!
              const customIngId = 'food-' + m.id;
              const assumedG = 400;
              fresh.pantry.push(normalizePantryItem({
                id: customIngId,
                name: m.name,
                shortName: m.name,
                category: 'Køl',
                store: 'Andet',
                unit: 'portioner',
                packG: assumedG,
                qty: 1,
                price: 0,
                kcal100: Math.round(((Number(m.kcal) || 0) / assumedG) * 100),
                protein100: Math.round(((Number(m.protein) || 0) / assumedG) * 1000) / 10,
                carbs100: Math.round(((Number(m.carbs) || 0) / assumedG) * 1000) / 10,
                fat100: Math.round(((Number(m.fat) || 0) / assumedG) * 1000) / 10,
                stepG: 25
              }));
              fresh.meals.unshift({
                id: m.id,
                name: m.name,
                equipment: m.equipment || 'Airfryer',
                prepTime: m.prepTime || 'Airfryer',
                steps: m.steps || '',
                autoScale: true,
                category: m.category || 'other',
                items: [{ pantryId: customIngId, grams: assumedG, locked: false }]
              });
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

  /* =========================================================
     DYNAMIC PR. 100g MACRO & AUTO-SCALING ENGINE
     ========================================================= */
  function getPantryItem(pantryId) {
    return state.pantry.find((p) => p.id === pantryId) || null;
  }

  function getMealRaw(mealId) {
    return state.meals.find((m) => m.id === mealId) || null;
  }

  function getPerMealTargets() {
    const mealsPerDay = Math.max(1, Number(state.settings.mealsPerDay) || 3);
    const kcalTarget = Math.max(1000, Number(state.settings.kcalTarget) || 3900);
    const proteinTarget = Math.max(50, Number(state.settings.proteinTarget) || 180);
    return {
      kcal: Math.round(kcalTarget / mealsPerDay),
      protein: Math.round(proteinTarget / mealsPerDay),
      mealsPerDay
    };
  }

  function sumItemsMacros(items) {
    let kcal = 0, protein = 0, carbs = 0, fat = 0;
    (items || []).forEach((it) => {
      const ing = getPantryItem(it.pantryId);
      if (!ing) return;
      const g = Math.max(0, Number(it.grams) || 0);
      const fac = g / 100;
      kcal += (Number(ing.kcal100) || 0) * fac;
      protein += (Number(ing.protein100) || 0) * fac;
      carbs += (Number(ing.carbs100) || 0) * fac;
      fat += (Number(ing.fat100) || 0) * fac;
    });
    return {
      kcal: Math.round(kcal),
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fat: Math.round(fat)
    };
  }

  function roundToStep(val, step, minVal = 0) {
    const s = Number(step) || 10;
    if (s <= 1) return Math.max(minVal, Math.round(val));
    return Math.max(minVal, Math.round(val / s) * s);
  }

  function computeScaledItems(baseItems, targetKcal, targetProt) {
    const items = (baseItems || []).map((it) => ({
      pantryId: it.pantryId,
      grams: Math.max(0, Number(it.grams) || 0),
      locked: Boolean(it.locked)
    }));

    const scalable = items.filter((it) => {
      const ing = getPantryItem(it.pantryId);
      return !it.locked && ing && ing.kcal100 > 0;
    });

    if (!scalable.length) return items;

    const lockedItems = items.filter((it) => !scalable.includes(it));
    const lockedM = sumItemsMacros(lockedItems);
    const curM = sumItemsMacros(items);
    const scalK = curM.kcal - lockedM.kcal;

    // Step 1: Scale all scalable ingredients proportionally toward targetKcal
    if (scalK > 10) {
      const neededScalK = Math.max(60, targetKcal - lockedM.kcal);
      const ratio = Math.max(0.35, Math.min(2.5, neededScalK / scalK));
      scalable.forEach((it) => { it.grams = it.grams * ratio; });
    }

    // Step 2: Ensure protein hits targetProt by boosting high-protein scalable items (>= 11g P / 100g)
    let after1 = sumItemsMacros(items);
    const protItems = scalable.filter((it) => {
      const ing = getPantryItem(it.pantryId);
      return ing && (Number(ing.protein100) || 0) >= 11;
    });
    const nonProtItems = scalable.filter((it) => !protItems.includes(it));

    if (after1.protein < targetProt - 3 && protItems.length) {
      const pGap = targetProt - after1.protein;
      const protContrib = protItems.reduce((sum, it) => {
        const ing = getPantryItem(it.pantryId);
        return sum + (it.grams / 100) * (Number(ing.protein100) || 0);
      }, 0);
      if (protContrib > 1) {
        const pRatio = Math.min(2.0, (protContrib + pGap) / protContrib);
        protItems.forEach((it) => { it.grams = it.grams * pRatio; });
      }

      // Gently re-balance non-protein energy items so total kcal stays right around targetKcal
      const after2 = sumItemsMacros(items);
      const kDiff = targetKcal - after2.kcal;
      if (Math.abs(kDiff) > 35 && nonProtItems.length) {
        const npK = nonProtItems.reduce((sum, it) => {
          const ing = getPantryItem(it.pantryId);
          return sum + (it.grams / 100) * (Number(ing.kcal100) || 0);
        }, 0);
        if (npK > 20) {
          const npRatio = Math.max(0.25, Math.min(2.2, (npK + kDiff) / npK));
          nonProtItems.forEach((it) => { it.grams = it.grams * npRatio; });
        }
      }
    }

    // Step 3: Clean culinary rounding per ingredient step
    scalable.forEach((it) => {
      const ing = getPantryItem(it.pantryId);
      if (!ing) return;
      const step = ing.stepG || 10;
      if (ing.role === 'fat') {
        it.grams = Math.min(60, it.grams);
      }
      const minG = it.grams > step * 0.4 ? step : 0;
      it.grams = roundToStep(it.grams, step, minG);
    });

    return items;
  }

  function formatIngredientLine(item) {
    const ing = getPantryItem(item.pantryId);
    if (!ing) return '';
    const g = Math.round(Number(item.grams) || 0);
    if (g <= 0) return '';
    const label = ing.shortName || ing.name;

    // Human-friendly unit display when exact multiples match (e.g. "6 skiver Toastbrød", "1 hel pizza")
    if (ing.unitG && ing.unitLabel) {
      const count = g / ing.unitG;
      if (Math.abs(count - Math.round(count)) < 0.08 && Math.round(count) >= 1) {
        const n = Math.round(count);
        if (ing.unitLabel === 'skiver') {
          return n + ' skiver ' + label;
        }
        return n + ' ' + ing.unitLabel + ' ' + label;
      }
    }
    return g + ' g ' + label;
  }

  // Master resolver: returns a meal object with dynamically calculated items, ingredient labels & macros!
  function resolveMeal(mealOrId, forceManual = false) {
    const meal = typeof mealOrId === 'string' ? getMealRaw(mealOrId) : mealOrId;
    if (!meal) return null;

    // Fallback for any legacy meal without structured items
    if (!Array.isArray(meal.items) || !meal.items.length) {
      return Object.assign({}, meal, {
        resolvedItems: [],
        ingredientsText: (meal.ingredients || []).join(' · '),
        pantryIds: meal.pantryIds || [],
        kcal: Number(meal.kcal) || 0,
        protein: Number(meal.protein) || 0,
        carbs: Number(meal.carbs) || 0,
        fat: Number(meal.fat) || 0,
        isAutoScaled: false
      });
    }

    const shouldScale = !forceManual && state.settings.autoScale !== false && meal.autoScale !== false;
    const targets = getPerMealTargets();
    const activeItems = shouldScale
      ? computeScaledItems(meal.items, targets.kcal, targets.protein)
      : meal.items.map((it) => ({ pantryId: it.pantryId, grams: Math.round(Number(it.grams) || 0), locked: Boolean(it.locked) }));

    const macros = sumItemsMacros(activeItems);
    const ingredientLines = activeItems.map(formatIngredientLine).filter(Boolean);
    const pantryIds = Array.from(new Set(activeItems.filter((it) => it.grams > 0).map((it) => it.pantryId)));

    return Object.assign({}, meal, {
      resolvedItems: activeItems,
      ingredients: ingredientLines,
      ingredientsText: ingredientLines.join(' · '),
      pantryIds: pantryIds,
      kcal: macros.kcal,
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
      isAutoScaled: shouldScale
    });
  }

  function getMealStockStatus(resolvedMeal) {
    const ids = Array.isArray(resolvedMeal.pantryIds) ? resolvedMeal.pantryIds : [];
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

  /* ---------- Wake-Up + Timeline Engine ---------- */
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
    state.dayTimelines[dayId] = { wakeMin, startMin: wakeMin + getWakeDelayMinutes() };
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
        meal: resolveMeal(entry.mealId),
        targetMin,
        timeLabel: targetMin !== null ? formatMinutesAsHHMM(targetMin) : null
      };
    });
  }

  function computeNextMealProgress(dayId) {
    const tl = getDayTimeline(dayId);
    const slots = getTimelineSlots(dayId);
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

  /* ---------- Notification Engine (SW + Heartbeat + Optional ntfy.sh) ---------- */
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
        key, uid: slot.entry.uid, dayId: todayId,
        mealName: slot.meal.name, mealTimeLabel: slot.timeLabel,
        fireTimeLabel: formatMinutesAsHHMM(fireMin), fireAtMs,
        title, body, tag: 'fuel-' + slot.entry.uid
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
        ? [{ action: 'mark-eaten', title: '✓ Marker spist' }, { action: 'open', title: 'Åbn FUEL' }]
        : []
    };

    if ('serviceWorker' in navigator) {
      try {
        const reg = ui.swReg || (await navigator.serviceWorker.ready);
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, opts);
          return { ok: true, method: 'sw' };
        }
      } catch (e) {}
    }

    try {
      new Notification(title, { body: opts.body, icon: opts.icon, tag: opts.tag });
      return { ok: true, method: 'window' };
    } catch (e) {
      return { ok: false, reason: 'Service Worker ikke klar endnu. Genindlæs siden på HTTPS.' };
    }
  }

  async function scheduleNtfyBackgroundPushes(items) {
    const topic = (state.settings.ntfyTopic || '').trim();
    if (!topic) return 0;
    const now = Date.now();
    let scheduled = 0;

    for (const item of items) {
      const unixSec = Math.floor(item.fireAtMs / 1000);
      if (item.fireAtMs <= now + 15000) continue;
      const ntfyKey = topic + ':' + item.key;
      if (isKeySent(NTFY_LOG_KEY, ntfyKey)) continue;

      try {
        const url =
          'https://ntfy.sh/' + encodeURIComponent(topic) +
          '?at=' + unixSec +
          '&title=' + encodeURIComponent(item.title) +
          '&priority=4&tags=zap';
        const resp = await fetch(url, { method: 'POST', body: item.body });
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
    } catch (e) { return false; }
  }

  function checkDueNotificationsHeartbeat() {
    if (!state.settings.notificationsEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = Date.now();
    getUpcomingNotificationItems().forEach((item) => {
      if (now >= item.fireAtMs && now <= item.fireAtMs + 60 * 60 * 1000 && !isKeySent(NOTIF_LOG_KEY, item.key)) {
        markKeySent(NOTIF_LOG_KEY, item.key);
        playGentleChime();
        showSystemNotification(item.title, item.body, { tag: item.tag, uid: item.uid, dayId: item.dayId });
      }
    });
  }

  function syncNotifications() {
    if (!state.settings.notificationsEnabled) return;
    const items = getUpcomingNotificationItems();

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({
          type: 'SCHEDULE_NOTIFS',
          items: items.filter((i) => !isKeySent(NOTIF_LOG_KEY, i.key))
        });
      } catch (e) {}
    }

    checkDueNotificationsHeartbeat();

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
      try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
    }

    if (perm === 'granted') {
      state.settings.notificationsEnabled = true;
      saveState();
      syncNotifications();
      const nextItems = getUpcomingNotificationItems().filter((i) => i.fireAtMs > Date.now());
      showToast(nextItems.length > 0 ? 'Notifikationer til · Næste kl. ' + nextItems[0].fireTimeLabel : 'Notifikationer til ✓');
      renderAll();
      return true;
    }

    showToast('Blokeret i Chrome — slå til via låseikonet i adresselinjen');
    return false;
  }

  function downloadTodayCalendarICS(dayId) {
    const slots = getTimelineSlots(dayId).filter((s) => !s.entry.eaten && s.meal && s.targetMin !== null);
    if (!slots.length) { showToast('Start dagens timeline først'); return; }
    const now = new Date();
    const y = now.getFullYear(), mo = pad2(now.getMonth() + 1), da = pad2(now.getDate());
    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FUEL//Madplan//DA'];

    slots.forEach((s) => {
      const sH = pad2(Math.floor((s.targetMin % 1440) / 60)), sM = pad2(s.targetMin % 60);
      const endMin = s.targetMin + 20;
      const eH = pad2(Math.floor((endMin % 1440) / 60)), eM = pad2(endMin % 60);
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + s.entry.uid + '@fuel.app');
      lines.push('DTSTART:' + y + mo + da + 'T' + sH + sM + '00');
      lines.push('DTEND:' + y + mo + da + 'T' + eH + eM + '00');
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
    if (ui.tab !== 'plan' || ui.selectedDay !== getTodayDayId()) return;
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

  /* ---------- Category Artwork Fallback ---------- */
  const CATEGORY_ART = {
    pizza: {
      bg: 'linear-gradient(135deg, #2b1810 0%, #171219 100%)', color: '#FB923C',
      svg: '<path d="M12 2L22 20H2L12 2Z" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="11" r="1.4" fill="currentColor"/><circle cx="9.5" cy="15.5" r="1.4" fill="currentColor"/><circle cx="14.8" cy="15.8" r="1.4" fill="currentColor"/>'
    },
    burger: {
      bg: 'linear-gradient(135deg, #271b0d 0%, #15141a 100%)', color: '#F59E0B',
      svg: '<path d="M4 11C4 7.5 7.5 5 12 5C16.5 5 20 7.5 20 11H4Z" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="3" y1="14.5" x2="21" y2="14.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M5 17.5H19C19 19 17.5 20 15.5 20H8.5C6.5 20 5 19 5 17.5Z" stroke="currentColor" stroke-width="1.8" fill="none"/>'
    },
    toast: {
      bg: 'linear-gradient(135deg, #261d12 0%, #141419 100%)', color: '#FBBF24',
      svg: '<rect x="4" y="5" width="16" height="15" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="5" y1="19" x2="19" y2="6" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/>'
    },
    frikadeller: {
      bg: 'linear-gradient(135deg, #1a2414 0%, #131418 100%)', color: '#A3E635',
      svg: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6" fill="none"/><ellipse cx="9.2" cy="10.5" rx="2.6" ry="2" fill="currentColor"/><ellipse cx="14.6" cy="11.2" rx="2.4" ry="1.9" fill="currentColor"/><ellipse cx="11.5" cy="15" rx="2.5" ry="1.8" fill="currentColor"/>'
    },
    texmex: {
      bg: 'linear-gradient(135deg, #291318 0%, #14131a 100%)', color: '#F43F5E',
      svg: '<path d="M3 13C3 17.4 7 20 12 20C17 20 21 17.4 21 13H3Z" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M7 13L10 6L13 13" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M12 13L15.5 7L18.5 13" stroke="currentColor" stroke-width="1.6" fill="none"/>'
    },
    chicken: {
      bg: 'linear-gradient(135deg, #24190f 0%, #141418 100%)', color: '#F59E0B',
      svg: '<path d="M14.5 4.5C17.5 4.5 20 7 20 10C20 13.5 16.5 16 12.5 16L9.5 19L7 16.5L10 13.5C10 9.5 11.5 4.5 14.5 4.5Z" stroke="currentColor" stroke-width="1.8" fill="none"/>'
    },
    thai: {
      bg: 'linear-gradient(135deg, #102429 0%, #13141a 100%)', color: '#38BDF8',
      svg: '<path d="M4 12H20C20 16.4 16.4 20 12 20C7.6 20 4 16.4 4 12Z" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="9" y1="4" x2="11" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="15" y1="4" x2="13" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    },
    lasagne: {
      bg: 'linear-gradient(135deg, #241326 0%, #141418 100%)', color: '#C084FC',
      svg: '<rect x="3" y="7" width="18" height="12" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M4 11.5C7 10 10 13 12 11.5C14 10 17 13 20 11.5" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M4 15.5C7 14 10 17 12 15.5C14 14 17 17 20 15.5" stroke="currentColor" stroke-width="1.6" fill="none"/>'
    },
    other: {
      bg: 'linear-gradient(135deg, #1c1c24 0%, #121217 100%)', color: '#A3E635',
      svg: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke="currentColor" stroke-width="1.8" fill="none"/>'
    }
  };

  function renderMealMedia(meal) {
    const photo = ImageStore.get(meal.id);
    if (photo) return '<img src="' + photo + '" alt="' + esc(meal.name) + '" loading="lazy" />';
    const art = CATEGORY_ART[meal.category] || CATEGORY_ART.other;
    return '<div class="art-cover" style="background:' + art.bg + ';color:' + art.color + '"><svg viewBox="0 0 24 24">' + art.svg + '</svg></div>';
  }

  /* ---------- Render Coordinator ---------- */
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
     VIEW 1: PLAN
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

    if (!tl) {
      const meal1Est = formatMinutesAsHHMM(getNowTotalMinutes() + getWakeDelayMinutes());
      return (
        '<section class="status-card">' +
          '<div class="wake-prompt">' +
            '<div class="wake-head">' +
              '<div>' +
                '<h3 class="wake-title">' + (isToday ? 'Klar til dagens ' + slots.length + ' måltider' : 'Planlagt: ' + macros.plannedKcal.toLocaleString('da-DK') + ' kcal · ' + macros.plannedP + 'g P') + '</h3>' +
                '<p class="wake-sub">' + (isToday ? '1. måltid ' + delayLbl + ' efter opvågning (ca. kl. ' + meal1Est + ') · derefter hver ' + intervalLbl : 'Sæt starttid for at planlægge tidspunkter.') + '</p>' +
              '</div>' +
              '<button type="button" class="icon-btn ' + (notifOn ? 'active-bell' : '') + '" data-toggle-notif="1" aria-label="Notifikationer">' + bellSvg + '</button>' +
            '</div>' +
            '<div class="wake-actions">' +
              (isToday
                ? '<button type="button" class="btn btn-primary" data-wake-now="1">☀ Jeg er vågen nu</button><button type="button" class="btn btn-secondary" data-open-start-time="1">Sæt tid</button>'
                : '<button type="button" class="btn btn-secondary" data-open-start-time="1">Sæt starttid</button>') +
            '</div>' +
          '</div>' +
          '<div style="margin-top:14px">' + macroFooter + '</div>' +
        '</section>'
      );
    }

    const nextPending = slots.find((s) => !s.entry.eaten && s.meal) || null;
    const chipsHtml = slots.map((s) => {
      const isEquiv = s.entry.eaten && s.entry.status === 'equivalent';
      const isEaten = s.entry.eaten && !isEquiv;
      const isNext = nextPending && nextPending.entry.uid === s.entry.uid;
      const cls = ['meal-time-pill', 'tabular', isNext ? 'next' : '', isEaten ? 'eaten' : '', isEquiv ? 'equivalent' : ''].filter(Boolean).join(' ');
      const prefix = isEaten ? '✓ ' : (isEquiv ? '≈ ' : '');
      return '<div class="' + cls + '">' + prefix + esc(s.timeLabel || '') + '</div>';
    }).join('');

    const timeChipText = tl.wakeMin !== null ? 'Vågen ' + formatMinutesAsHHMM(tl.wakeMin) : 'Start ' + formatMinutesAsHHMM(tl.startMin);
    const info = computeNextMealProgress(dayId);

    if (isToday && info.active) {
      let label = info.nextSlot.idx === 0 ? 'Første måltid' : 'Næste måltid';
      let big = 'Om ' + formatCountdown(info.diffSec);
      if (info.stateMode === 'overdue') { label = 'Over tid'; big = '+' + formatCountdown(info.diffSec); }
      else if (info.stateMode === 'due') { label = 'Nu'; big = 'Tid til at spise'; }
      else if (info.stateMode === 'soon') { label = 'Snart spisetid'; }

      const cardCls = ['status-card', (info.stateMode === 'due' || info.stateMode === 'soon') ? 'is-due' : '', info.stateMode === 'overdue' ? 'is-overdue' : ''].filter(Boolean).join(' ');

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
            '<div class="dist-labels tabular"><span>' + esc(info.prevLabel) + '</span><span>' + esc(info.nextLabel) + '</span></div>' +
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

    let plannedKcal = 0, plannedP = 0, eatenKcal = 0, eatenP = 0;
    slots.forEach((s) => {
      if (!s.meal) return;
      plannedKcal += s.meal.kcal;
      plannedP += s.meal.protein;
      if (s.entry.eaten) {
        eatenKcal += s.meal.kcal;
        eatenP += s.meal.protein;
      }
    });

    const kcalGoal = Number(state.settings.kcalTarget) || 3900;
    const protGoal = Number(state.settings.proteinTarget) || 180;
    const macros = {
      plannedKcal, plannedP, eatenKcal, eatenP, kcalGoal, protGoal,
      kcalPlannedPct: Math.min(100, Math.round((plannedKcal / kcalGoal) * 100)),
      kcalEatenPct: Math.min(100, Math.round((eatenKcal / kcalGoal) * 100)),
      protPlannedPct: Math.min(100, Math.round((plannedP / protGoal) * 100)),
      protEatenPct: Math.min(100, Math.round((eatenP / protGoal) * 100))
    };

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
      return '<button type="button" class="' + cls + '" data-select-day="' + d.id + '"><span class="day-name">' + d.short + '</span><span class="day-dot"></span></button>';
    }).join('');

    const statusCardHtml = renderUnifiedStatusCard(ui.selectedDay, isToday, slots, macros);
    const nextSlot = slots.find((s) => !s.entry.eaten && s.meal) || null;
    let heroHtml = '';

    if (nextSlot) {
      const meal = nextSlot.meal;
      const entry = nextSlot.entry;
      const stock = getMealStockStatus(meal);
      const pillText = (nextSlot.timeLabel ? 'Kl. ' + nextSlot.timeLabel + ' · ' : '') + meal.prepTime;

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
            (meal.ingredientsText ? '<p class="hero-ing-text">' + esc(meal.ingredientsText) + '</p>' : '') +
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
          ((entries.some((e) => e.eaten) || getDayTimeline(ui.selectedDay)) ? '<button type="button" class="text-action" data-reset-day="1">Nulstil</button>' : '') +
          '<button type="button" class="text-action accent" data-open-add-to-day="1">+ Tilføj</button>' +
        '</div>' +
      '</div>' +
      (entries.length ? '<div class="queue-list">' + queueHtml + '</div>' : '');
  }

  /* =========================================================
     VIEW 2: ROTATION
     ========================================================= */
  function renderRotation() {
    const container = document.getElementById('view-rotation');
    const filters = ['Alle', 'Airfryer', 'Mikroovn', 'Toaster', 'Kombi', 'Klar'];
    const q = ui.rotationSearch.trim().toLowerCase();

    const resolvedMeals = state.meals.map((m) => resolveMeal(m)).filter(Boolean);
    const filtered = resolvedMeals.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q) && !m.ingredientsText.toLowerCase().includes(q)) return false;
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
        '<button type="button" class="btn btn-primary btn-sm" data-new-meal="1">+ Ny ret</button>' +
      '</div>' +
      '<div class="filter-row">' + filterHtml + '</div>' +
      (filtered.length ? '<div class="rotation-grid">' + cardsHtml + '</div>' : '<div class="empty-state">Ingen retter fundet.</div>');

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
     VIEW 3: PÅ LAGER (INCLUDES PR. 100g FOOD NUTRITION DB)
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
        const macroMeta = item.kcal100 > 0
          ? ' · ' + item.kcal100 + ' kcal / ' + item.protein100 + 'g P pr. 100g'
          : '';
        return (
          '<div class="pantry-row ' + (isEmpty ? 'empty' : '') + '">' +
            '<div class="pantry-main" data-edit-pantry="' + esc(item.id) + '">' +
              '<div class="pantry-name">' + esc(item.name) + '</div>' +
              '<div class="pantry-meta tabular">' + esc(item.store) + esc(macroMeta) + '</div>' +
            '</div>' +
            '<div class="pantry-right">' +
              (isEmpty ? '<button type="button" class="quick-shop-btn ' + (inCart ? 'in-cart' : '') + '" data-pantry-to-shop="' + esc(item.id) + '">' + (inCart ? 'I kurv' : '+ Indkøb') + '</button>' : '') +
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
          '<div class="group-header"><span class="group-title">' + esc(cat) + '</span><span class="group-meta tabular">' + items.filter((i) => i.qty > 0).length + '/' + items.length + '</span></div>' +
          '<div class="item-list">' + rows + '</div>' +
        '</section>';
    });

    container.innerHTML =
      '<div class="total-banner">' +
        '<div style="font-size:13px;font-weight:700" class="tabular"><span style="color:var(--accent-text)">' + inStockCount + ' på lager</span> · <span style="color:var(--rose)">' + emptyCount + ' tomme</span></div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-new-pantry="1">+ Ny vare</button>' +
      '</div>' +
      '<div class="toolbar"><input type="search" id="pantry-search-input" class="search-input" placeholder="Søg på lager eller makroer..." value="' + esc(ui.pantrySearch) + '" /></div>' +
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
          '<div class="group-header"><span class="group-title">' + esc(store) + ' (' + items.length + ')</span>' + (storeSum > 0 ? '<span class="group-meta tabular">ca. ' + formatKr(storeSum) + '</span>' : '') + '</div>' +
          '<div class="item-list">' + rows + '</div>' +
        '</section>';
    });

    const floatingBar = checkedItems.length > 0
      ? '<div class="floating-cart-bar"><button type="button" class="btn btn-primary btn-full" data-commit-shop="1">✓ Læg ' + checkedItems.length + ' købte varer på lager</button></div>'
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
        '<select id="quick-shop-store" class="select-input"><option value="REMA 1000">REMA</option><option value="MENY / Føtex">MENY</option><option value="Andet">Andet</option></select>' +
        '<button type="submit" class="btn btn-primary btn-sm">+</button>' +
      '</form>' +
      (totalItems > 0
        ? '<div class="total-banner"><span style="font-size:13px;font-weight:700" class="tabular">' + (totalItems - checkedItems.length) + ' mangler</span><span style="font-size:13px;font-weight:800;color:var(--accent-text)" class="tabular">ca. ' + formatKr(totalEstimate) + '</span></div>'
        : '') +
      (groupsHtml || '<div class="empty-state">Indkøbslisten er tom.</div>') +
      (checkedItems.length > 0 ? '<div style="height:64px"></div>' : '') +
      floatingBar;

    const form = document.getElementById('quick-shop-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('quick-shop-name').value.trim();
        const store = document.getElementById('quick-shop-store').value;
        if (!name) return;
        const match = state.pantry.find((p) => p.name.toLowerCase() === name.toLowerCase());
        if (match) addPantryItemToShopping(match, 1);
        else state.shopping.push({ id: uid('shop'), pantryId: null, name, store, qty: 1, unit: 'stk', price: 0, checked: false });
        saveState();
        showToast('Tilføjet til indkøb');
        renderAll();
      });
    }
  }

  /* =========================================================
     MODALS & INGREDIENT BUILDER
     ========================================================= */
  function openModal(title, bodyHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML =
      '<div class="modal-sheet">' +
        '<div class="modal-header"><h3 class="modal-title">' + esc(title) + '</h3><button type="button" class="icon-btn" data-close-modal="1" aria-label="Luk">✕</button></div>' +
        '<div class="modal-body">' + bodyHtml + '</div>' +
      '</div>';
    root.classList.remove('hidden');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  function openEntryMenuModal(entryUid) {
    const list = state.schedule[ui.selectedDay] || [];
    const idx = list.findIndex((x) => x.uid === entryUid);
    if (idx < 0) return;
    const entry = list[idx];
    const meal = resolveMeal(entry.mealId);
    if (!meal) return;

    const html =
      '<div class="skip-meal-preview">' +
        '<div class="queue-thumb">' + renderMealMedia(meal) + '</div>' +
        '<div style="min-width:0"><div class="queue-name">' + esc(meal.name) + '</div><div class="queue-sub tabular">' + meal.kcal + ' kcal · ' + meal.protein + 'g P · ' + esc(meal.prepTime) + '</div></div>' +
      '</div>' +
      '<div class="sheet-actions">' +
        '<button type="button" class="sheet-action-btn primary" data-sheet-toggle-eaten="' + esc(entryUid) + '"><span>' + (entry.eaten ? 'Marker som uspist' : '✓ Marker som spist') + '</span></button>' +
        (!entry.eaten ? '<button type="button" class="sheet-action-btn" data-sheet-skip="' + esc(entryUid) + '"><span>Skip måltid...</span><span>→</span></button>' : '') +
        '<button type="button" class="sheet-action-btn" data-swap-entry="' + esc(entryUid) + '"><span>Skift til en anden ret</span><span>⇄</span></button>' +
        (idx > 0 ? '<button type="button" class="sheet-action-btn" data-move-entry="' + esc(entryUid) + '" data-dir="-1"><span>Ryk tidligere på dagen</span><span>↑</span></button>' : '') +
        (idx < list.length - 1 ? '<button type="button" class="sheet-action-btn" data-move-entry="' + esc(entryUid) + '" data-dir="1"><span>Ryk senere på dagen</span><span>↓</span></button>' : '') +
        '<button type="button" class="sheet-action-btn" data-edit-meal="' + esc(meal.id) + '"><span>Rediger ingredienser / makroer</span><span>✎</span></button>' +
        '<button type="button" class="sheet-action-btn danger" data-remove-entry="' + esc(entryUid) + '"><span>Fjern fra dagen</span><span>×</span></button>' +
      '</div>';

    openModal('Måltid ' + (idx + 1), html);
  }

  function openSkipMealModal(entryUid) {
    const entry = (state.schedule[ui.selectedDay] || []).find((x) => x.uid === entryUid);
    if (!entry) return;
    const meal = resolveMeal(entry.mealId);
    if (!meal) return;

    const html =
      '<div class="skip-meal-preview">' +
        '<div class="queue-thumb">' + renderMealMedia(meal) + '</div>' +
        '<div style="min-width:0"><div class="queue-name">' + esc(meal.name) + '</div><div class="queue-sub tabular">' + meal.kcal + ' kcal · ' + meal.protein + 'g protein</div></div>' +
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

  function openStartTimeModal() {
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const tl = getDayTimeline(ui.selectedDay);
    const delayLbl = formatHoursLabel(state.settings.wakeDelayHours);
    const intervalLbl = formatHoursLabel(state.settings.mealIntervalHours);
    const defaultWake = tl && tl.wakeMin !== null ? formatMinutesAsHHMM(tl.wakeMin) : getNowHHMM();
    const defaultMeal1 = tl ? formatMinutesAsHHMM(tl.startMin) : formatMinutesAsHHMM(getNowTotalMinutes() + getWakeDelayMinutes());
    let mode = tl && tl.wakeMin === null ? 'meal1' : 'wake';

    const html =
      '<div class="segmented" id="time-mode-seg" style="grid-template-columns:1fr 1fr">' +
        '<button type="button" class="seg-btn ' + (mode === 'wake' ? 'active' : '') + '" data-tmode="wake">Jeg vågnede kl.</button>' +
        '<button type="button" class="seg-btn ' + (mode === 'meal1' ? 'active' : '') + '" data-tmode="meal1">1. måltid kl.</button>' +
      '</div>' +
      '<p id="time-mode-help" style="margin:0;font-size:12.5px;color:var(--text-muted)">' +
        (mode === 'wake'
          ? '1. måltid planlægges <strong>' + esc(delayLbl) + '</strong> efter du vågnede, og derefter hver <strong>' + esc(intervalLbl) + '</strong>.'
          : 'Måltid 2 og 3 planlægges med <strong>' + esc(intervalLbl) + '</strong> mellemrum fra 1. måltid.') +
      '</p>' +
      '<div class="field"><input type="time" id="tl-time-input" value="' + esc(mode === 'wake' ? defaultWake : defaultMeal1) + '" /></div>' +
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

    document.getElementById('time-mode-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tmode]');
      if (!btn) return;
      mode = btn.dataset.tmode;
      document.querySelectorAll('#time-mode-seg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.tmode === mode));
      document.getElementById('tl-time-input').value = mode === 'wake' ? defaultWake : defaultMeal1;
      document.getElementById('time-mode-help').innerHTML = mode === 'wake'
        ? '1. måltid planlægges <strong>' + esc(delayLbl) + '</strong> efter du vågnede, og derefter hver <strong>' + esc(intervalLbl) + '</strong>.'
        : 'Måltid 2 og 3 planlægges med <strong>' + esc(intervalLbl) + '</strong> mellemrum fra 1. måltid.';
    });

    document.querySelectorAll('[data-time-preset]').forEach((btn) => {
      btn.addEventListener('click', () => { document.getElementById('tl-time-input').value = btn.dataset.timePreset; });
    });

    document.getElementById('tl-save-btn').addEventListener('click', () => {
      const mins = parseHHMM(document.getElementById('tl-time-input').value);
      if (mins === null) { showToast('Vælg et gyldigt tidspunkt'); return; }
      if (mode === 'wake') setDayFromWake(ui.selectedDay, mins);
      else setDayFromFirstMeal(ui.selectedDay, mins);
      saveState();
      syncNotifications();
      closeModal();
      showToast('1. måltid kl. ' + formatMinutesAsHHMM(getDayTimeline(ui.selectedDay).startMin));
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
    if (icsBtn) icsBtn.addEventListener('click', () => downloadTodayCalendarICS(ui.selectedDay));
  }

  function openMealPickerModal(mode, targetUid = null) {
    const dayObj = state.days.find((d) => d.id === ui.selectedDay) || state.days[0];
    const title = mode === 'swap' ? 'Skift ret' : 'Tilføj til ' + dayObj.full;
    const listHtml = state.meals.map((raw) => {
      const m = resolveMeal(raw);
      return (
        '<button type="button" class="picker-item" data-pick-meal="' + esc(m.id) + '" data-pick-mode="' + mode + '" data-pick-uid="' + esc(targetUid || '') + '">' +
          '<div class="queue-thumb">' + renderMealMedia(m) + '</div>' +
          '<div style="flex:1;min-width:0"><div class="queue-name">' + esc(m.name) + '</div><div class="queue-sub tabular">' + m.kcal + ' kcal · ' + m.protein + 'g P · ' + esc(m.equipment) + '</div></div>' +
        '</button>'
      );
    }).join('');
    openModal(title, '<div style="display:flex;flex-direction:column;gap:8px">' + listHtml + '</div>');
  }

  function openAssignDayModal(mealId) {
    const meal = resolveMeal(mealId);
    if (!meal) return;
    const dayBtns = state.days.map((d) =>
      '<button type="button" class="btn btn-secondary btn-sm" data-confirm-assign="' + esc(meal.id) + '" data-day="' + d.id + '">' + d.full + '</button>'
    ).join('');
    openModal('Tilføj "' + meal.name + '"', '<div class="day-picker-grid">' + dayBtns + '</div>');
  }

  /* =========================================================
     SMART MEAL EDITOR WITH INGREDIENT BUILDER & + NY MADVARE
     ========================================================= */
  function openMealEditorModal(mealId = null) {
    const isEdit = Boolean(mealId);
    const meal = isEdit
      ? clone(getMealRaw(mealId))
      : {
          id: uid('meal'),
          name: '',
          equipment: 'Airfryer',
          prepTime: 'Airfryer · 10 min v. 200°C',
          steps: '',
          autoScale: true,
          category: 'other',
          items: []
        };
    if (!meal) return;
    if (!Array.isArray(meal.items)) meal.items = [];

    const currentPhoto = ImageStore.get(meal.id);
    let pendingPhotoData = currentPhoto;
    let photoRemoved = false;
    let draftItems = meal.items.map((it) => ({
      pantryId: it.pantryId,
      grams: Number(it.grams) || 100,
      locked: Boolean(it.locked)
    }));
    let draftAutoScale = meal.autoScale !== false;
    let showNewFoodPanel = false;
    let newFoodInputMode = 'per100'; // 'per100' | 'perPack'

    function getFoodOptionsHtml() {
      return state.pantry
        .filter((p) => p.category !== 'Non-food')
        .map((p) => '<option value="' + esc(p.id) + '">' + esc(p.shortName || p.name) + ' (' + p.kcal100 + ' kcal / ' + p.protein100 + 'g P)</option>')
        .join('');
    }

    const html =
      '<form id="meal-editor-form" style="display:flex;flex-direction:column;gap:13px">' +
        '<div id="me-live-preview" class="live-macro-preview"></div>' +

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

        '<div class="field"><label for="me-name">Navn på ret</label><input type="text" id="me-name" required value="' + esc(meal.name) + '" placeholder="Fx Kyllingeburger & Fritter" /></div>' +

        '<div class="field-grid-2">' +
          '<div class="field"><label for="me-eq">Udstyr</label><select id="me-eq">' +
            ['Airfryer', 'Mikroovn', 'Toaster', 'Kombi'].map((e) => '<option value="' + e + '"' + (meal.equipment === e ? ' selected' : '') + '>' + e + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label for="me-cat">Ikon</label><select id="me-cat">' +
            [['pizza','Pizza'],['burger','Burger'],['toast','Toast'],['frikadeller','Frikadeller'],['texmex','Tex-Mex'],['chicken','Kylling'],['thai','Thai'],['lasagne','Lasagne'],['other','Andet']].map(([k,lbl]) => '<option value="' + k + '"' + (meal.category === k ? ' selected' : '') + '>' + lbl + '</option>').join('') +
          '</select></div>' +
        '</div>' +

        '<div class="field"><label for="me-prep">Tilberedningstid</label><input type="text" id="me-prep" value="' + esc(meal.prepTime) + '" placeholder="Fx Airfryer · 10 min v. 200°C" /></div>' +

        '<div class="field">' +
          '<div style="display:flex;align-items:center;justify-content:space-between">' +
            '<label>Ingredienser (gram · 🔒 = lås mængde)</label>' +
            '<button type="button" id="me-toggle-new-food" class="text-action accent" style="padding:0">+ Ny madvare</button>' +
          '</div>' +
          '<div id="me-ing-list" class="ing-builder-list"></div>' +
          '<div class="ing-add-bar">' +
            '<select id="me-add-select" class="select-input">' + getFoodOptionsHtml() + '</select>' +
            '<input type="number" id="me-add-grams" class="ing-gram-input" value="150" min="5" step="5" title="Gram" />' +
            '<button type="button" id="me-add-btn" class="btn btn-secondary btn-sm">+ Tilføj</button>' +
          '</div>' +
        '</div>' +

        '<!-- Inline Create New Food Item (pr. 100g or per pack, saved permanently!) -->' +
        '<div id="me-new-food-box" class="new-food-box hidden">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<strong style="font-size:13px">Opret ny madvare (huskes permanent)</strong>' +
            '<button type="button" id="nf-close" class="text-action" style="padding:0">Luk</button>' +
          '</div>' +
          '<div class="segmented" id="nf-mode-seg" style="grid-template-columns:1fr 1fr">' +
            '<button type="button" class="seg-btn active" data-nfmode="per100">Pr. 100 g</button>' +
            '<button type="button" class="seg-btn" data-nfmode="perPack">Hel pakke / ret</button>' +
          '</div>' +
          '<div class="field"><label for="nf-name">Madvarens navn</label><input type="text" id="nf-name" placeholder="Fx Rema Bøfsandwich / Kyllingelår" /></div>' +
          '<div class="field-grid-2">' +
            '<div class="field"><label id="nf-weight-lbl" for="nf-grams">Portion til denne ret (g)</label><input type="number" id="nf-grams" value="250" min="10" /></div>' +
            '<div class="field"><label for="nf-store">Butik</label><select id="nf-store"><option value="REMA 1000">REMA 1000</option><option value="MENY / Føtex">MENY / Føtex</option><option value="Andet">Andet</option></select></div>' +
          '</div>' +
          '<div class="field-grid-4">' +
            '<div class="field"><label id="nf-k-lbl" for="nf-kcal">Kcal/100g</label><input type="number" id="nf-kcal" placeholder="220" /></div>' +
            '<div class="field"><label id="nf-p-lbl" for="nf-prot">Prot/100g</label><input type="number" step="0.1" id="nf-prot" placeholder="16" /></div>' +
            '<div class="field"><label id="nf-c-lbl" for="nf-carb">Kulh/100g</label><input type="number" step="0.1" id="nf-carb" placeholder="12" /></div>' +
            '<div class="field"><label id="nf-f-lbl" for="nf-fat">Fedt/100g</label><input type="number" step="0.1" id="nf-fat" placeholder="10" /></div>' +
          '</div>' +
          '<button type="button" id="nf-save-btn" class="btn btn-primary btn-sm btn-full">Gem madvare & tilføj til retten</button>' +
        '</div>' +

        '<div class="toggle-row">' +
          '<div>' +
            '<div style="font-size:13px;font-weight:700">Auto-skalér denne ret til dagsmål</div>' +
            '<div style="font-size:11px;color:var(--text-muted)">Justerer automatisk ulåste gram efter dit kcal/protein-mål</div>' +
          '</div>' +
          '<button type="button" id="me-autoscale-switch" class="switch ' + (draftAutoScale ? 'on' : '') + '"></button>' +
        '</div>' +

        '<div class="field"><label for="me-steps">Fremgangsmåde</label><textarea id="me-steps" rows="2" placeholder="Smid i airfryeren...">' + esc(meal.steps || '') + '</textarea></div>' +

        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-primary" style="flex:1">' + (isEdit ? 'Gem ændringer' : 'Opret ret') + '</button>' +
          (isEdit ? '<button type="button" id="me-delete-btn" class="btn btn-danger">Slet</button>' : '') +
        '</div>' +
      '</form>';

    openModal(isEdit ? 'Rediger ret' : 'Ny ret til rotationen', html);

    function refreshBuilderUI() {
      const listEl = document.getElementById('me-ing-list');
      const previewEl = document.getElementById('me-live-preview');

      if (!draftItems.length) {
        listEl.innerHTML = '<div style="font-size:12px;color:var(--text-muted);padding:6px 2px">Tilføj ingredienser nedenfor — eller opret en ny madvare med egne makroer.</div>';
      } else {
        listEl.innerHTML = draftItems.map((it, idx) => {
          const ing = getPantryItem(it.pantryId);
          if (!ing) return '';
          const k = Math.round((ing.kcal100 * it.grams) / 100);
          const p = Math.round((ing.protein100 * it.grams) / 100);
          return (
            '<div class="ing-builder-row">' +
              '<div style="min-width:0">' +
                '<div class="ing-b-name">' + esc(ing.shortName || ing.name) + '</div>' +
                '<div class="ing-b-meta tabular">' + k + ' kcal · ' + p + 'g P (' + ing.kcal100 + '/100g)</div>' +
              '</div>' +
              '<input type="number" class="ing-gram-input tabular" data-b-grams="' + idx + '" value="' + Math.round(it.grams) + '" min="0" step="5" />' +
              '<button type="button" class="lock-btn ' + (it.locked ? 'locked' : '') + '" data-b-lock="' + idx + '" title="' + (it.locked ? 'Låst mængde' : 'Skaleres automatisk') + '">' + (it.locked ? '🔒' : '🔓') + '</button>' +
              '<button type="button" class="more-btn" data-b-del="' + idx + '" aria-label="Fjern">×</button>' +
            '</div>'
          );
        }).join('');
      }

      // Live macro preview: Base vs Auto-scaled
      const baseM = sumItemsMacros(draftItems);
      const targets = getPerMealTargets();
      const willScale = state.settings.autoScale !== false && draftAutoScale && draftItems.length > 0;
      const scaledItems = willScale ? computeScaledItems(draftItems, targets.kcal, targets.protein) : draftItems;
      const finalM = sumItemsMacros(scaledItems);

      previewEl.innerHTML =
        '<div>' +
          '<div class="lmp-main tabular">' + finalM.kcal + ' kcal · ' + finalM.protein + 'g protein</div>' +
          '<div class="lmp-sub tabular">' +
            (willScale
              ? 'Auto-skaleret til mål (' + targets.kcal + ' kcal / ' + targets.protein + 'g P) · Basis: ' + baseM.kcal + ' kcal'
              : 'Manuel portion · ' + finalM.carbs + 'g K · ' + finalM.fat + 'g F') +
          '</div>' +
        '</div>' +
        '<div style="font-size:11px;font-weight:800;color:var(--text-muted);text-align:right" class="tabular">' + finalM.carbs + 'g K<br>' + finalM.fat + 'g F</div>';
    }

    refreshBuilderUI();

    // Update grams / lock / delete inside ingredient list
    const ingListEl = document.getElementById('me-ing-list');
    ingListEl.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-b-grams]');
      if (!inp) return;
      const idx = Number(inp.dataset.bGrams);
      if (draftItems[idx]) {
        draftItems[idx].grams = Math.max(0, Number(inp.value) || 0);
        // Refresh only preview + meta text without stealing input focus
        const baseM = sumItemsMacros(draftItems);
        const targets = getPerMealTargets();
        const willScale = state.settings.autoScale !== false && draftAutoScale && draftItems.length > 0;
        const finalM = sumItemsMacros(willScale ? computeScaledItems(draftItems, targets.kcal, targets.protein) : draftItems);
        document.getElementById('me-live-preview').innerHTML =
          '<div><div class="lmp-main tabular">' + finalM.kcal + ' kcal · ' + finalM.protein + 'g protein</div>' +
          '<div class="lmp-sub tabular">' + (willScale ? 'Auto-skaleret til mål · Basis: ' + baseM.kcal + ' kcal' : 'Manuel portion') + '</div></div>' +
          '<div style="font-size:11px;font-weight:800;color:var(--text-muted);text-align:right" class="tabular">' + finalM.carbs + 'g K<br>' + finalM.fat + 'g F</div>';
      }
    });

    ingListEl.addEventListener('click', (e) => {
      const lockBtn = e.target.closest('[data-b-lock]');
      if (lockBtn) {
        const idx = Number(lockBtn.dataset.bLock);
        if (draftItems[idx]) { draftItems[idx].locked = !draftItems[idx].locked; refreshBuilderUI(); }
        return;
      }
      const delBtn = e.target.closest('[data-b-del]');
      if (delBtn) {
        draftItems.splice(Number(delBtn.dataset.bDel), 1);
        refreshBuilderUI();
      }
    });

    // Add selected ingredient to draft
    document.getElementById('me-add-btn').addEventListener('click', () => {
      const pid = document.getElementById('me-add-select').value;
      const g = Math.max(5, Number(document.getElementById('me-add-grams').value) || 100);
      const ing = getPantryItem(pid);
      if (!ing) return;
      draftItems.push({ pantryId: pid, grams: g, locked: ing.role === 'fixed' });
      refreshBuilderUI();
    });

    // Update default grams hint when selecting a food
    document.getElementById('me-add-select').addEventListener('change', (e) => {
      const ing = getPantryItem(e.target.value);
      if (ing) {
        document.getElementById('me-add-grams').value = ing.role === 'fixed' ? (ing.packG || 350) : (ing.role === 'fat' ? 20 : 150);
      }
    });

    // Auto-scale per-meal switch
    document.getElementById('me-autoscale-switch').addEventListener('click', (e) => {
      draftAutoScale = !draftAutoScale;
      e.currentTarget.classList.toggle('on', draftAutoScale);
      refreshBuilderUI();
    });

    // Inline "+ Ny madvare" panel
    const newFoodBox = document.getElementById('me-new-food-box');
    document.getElementById('me-toggle-new-food').addEventListener('click', () => {
      showNewFoodPanel = !showNewFoodPanel;
      newFoodBox.classList.toggle('hidden', !showNewFoodPanel);
    });
    document.getElementById('nf-close').addEventListener('click', () => {
      showNewFoodPanel = false;
      newFoodBox.classList.add('hidden');
    });

    document.getElementById('nf-mode-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nfmode]');
      if (!btn) return;
      newFoodInputMode = btn.dataset.nfmode;
      document.querySelectorAll('#nf-mode-seg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.nfmode === newFoodInputMode));
      const isPack = newFoodInputMode === 'perPack';
      document.getElementById('nf-weight-lbl').textContent = isPack ? 'Vægt for hel pakke/ret (g)' : 'Portion til denne ret (g)';
      document.getElementById('nf-k-lbl').textContent = isPack ? 'Kcal i alt' : 'Kcal/100g';
      document.getElementById('nf-p-lbl').textContent = isPack ? 'Prot i alt' : 'Prot/100g';
      document.getElementById('nf-c-lbl').textContent = isPack ? 'Kulh i alt' : 'Kulh/100g';
      document.getElementById('nf-f-lbl').textContent = isPack ? 'Fedt i alt' : 'Fedt/100g';
    });

    document.getElementById('nf-save-btn').addEventListener('click', () => {
      const name = document.getElementById('nf-name').value.trim();
      const grams = Math.max(10, Number(document.getElementById('nf-grams').value) || 200);
      const rawK = Number(document.getElementById('nf-kcal').value) || 0;
      const rawP = Number(document.getElementById('nf-prot').value) || 0;
      const rawC = Number(document.getElementById('nf-carb').value) || 0;
      const rawF = Number(document.getElementById('nf-fat').value) || 0;
      const store = document.getElementById('nf-store').value;

      if (!name || rawK <= 0) {
        showToast('Indtast navn og kalorier på madvaren');
        return;
      }

      const isPack = newFoodInputMode === 'perPack';
      const factor = isPack ? (100 / grams) : 1;
      const kcal100 = Math.round(rawK * factor);
      const protein100 = Math.round(rawP * factor * 10) / 10;
      const carbs100 = Math.round(rawC * factor * 10) / 10;
      const fat100 = Math.round(rawF * factor * 10) / 10;

      const newFood = normalizePantryItem({
        id: uid('food'),
        name: name,
        shortName: name,
        category: 'Køl',
        store: store,
        unit: 'pakker',
        packG: grams,
        qty: 1,
        price: 0,
        kcal100, protein100, carbs100, fat100,
        stepG: grams >= 300 && isPack ? 25 : 15
      });

      state.pantry.unshift(newFood);
      saveState();

      // Update dropdown & immediately add to current meal draft!
      document.getElementById('me-add-select').innerHTML = getFoodOptionsHtml();
      draftItems.push({ pantryId: newFood.id, grams: grams, locked: false });

      // Clear & close panel
      document.getElementById('nf-name').value = '';
      document.getElementById('nf-kcal').value = '';
      document.getElementById('nf-prot').value = '';
      document.getElementById('nf-carb').value = '';
      document.getElementById('nf-fat').value = '';
      showNewFoodPanel = false;
      newFoodBox.classList.add('hidden');
      refreshBuilderUI();
      showToast('"' + name + '" gemt (' + kcal100 + ' kcal/100g) ✓');
    });

    // Photo handling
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
      if (!draftItems.length) {
        showToast('Tilføj mindst én ingrediens til retten');
        return;
      }
      const updated = {
        id: meal.id,
        name: document.getElementById('me-name').value.trim(),
        equipment: document.getElementById('me-eq').value,
        category: document.getElementById('me-cat').value,
        prepTime: document.getElementById('me-prep').value.trim() || document.getElementById('me-eq').value,
        steps: document.getElementById('me-steps').value.trim(),
        autoScale: draftAutoScale,
        items: draftItems.filter((it) => it.grams > 0)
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
      syncNotifications();
      closeModal();
      showToast(isEdit ? 'Ret opdateret ✓' : 'Ret oprettet i rotationen ✓');
      renderAll();
    });
  }

  /* =========================================================
     PANTRY / INGREDIENT NUTRITION EDITOR (PR. 100g)
     ========================================================= */
  function openPantryEditorModal(pantryId = null) {
    const isEdit = Boolean(pantryId);
    const item = isEdit
      ? getPantryItem(pantryId)
      : normalizePantryItem({ id: uid('food'), name: '', category: 'Frost', store: 'REMA 1000', unit: 'poser', packG: 400, qty: 1, price: 25, kcal100: 200, protein100: 15, carbs100: 15, fat100: 8 });
    if (!item) return;

    const html =
      '<form id="pantry-editor-form" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="field"><label for="pe-name">Varenavn</label><input type="text" id="pe-name" required value="' + esc(item.name) + '" placeholder="Fx Kyllingelår / Hakket oksekød" /></div>' +
        '<div class="field-grid-2">' +
          '<div class="field"><label for="pe-cat">Placering</label><select id="pe-cat">' +
            ['Frost', 'Køl', 'Kolonial & Dressinger', 'Non-food'].map((c) => '<option value="' + c + '"' + (item.category === c ? ' selected' : '') + '>' + c + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label for="pe-store">Butik</label><select id="pe-store">' +
            ['REMA 1000', 'MENY / Føtex', 'Andet'].map((s) => '<option value="' + s + '"' + (item.store === s ? ' selected' : '') + '>' + s + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field">' +
          '<label>Næringsindhold pr. 100 g (bruges af auto-skalering)</label>' +
          '<div class="field-grid-4">' +
            '<div class="field"><label for="pe-k100">Kcal</label><input type="number" id="pe-k100" value="' + (item.kcal100 || 0) + '" /></div>' +
            '<div class="field"><label for="pe-p100">Prot</label><input type="number" step="0.1" id="pe-p100" value="' + (item.protein100 || 0) + '" /></div>' +
            '<div class="field"><label for="pe-c100">Kulh</label><input type="number" step="0.1" id="pe-c100" value="' + (item.carbs100 || 0) + '" /></div>' +
            '<div class="field"><label for="pe-f100">Fedt</label><input type="number" step="0.1" id="pe-f100" value="' + (item.fat100 || 0) + '" /></div>' +
          '</div>' +
        '</div>' +
        '<div class="field-grid-3">' +
          '<div class="field"><label for="pe-packg">Pakke (g)</label><input type="number" id="pe-packg" value="' + (item.packG || 0) + '" /></div>' +
          '<div class="field"><label for="pe-qty">På lager</label><input type="number" min="0" id="pe-qty" value="' + item.qty + '" /></div>' +
          '<div class="field"><label for="pe-price">Pris (kr)</label><input type="number" step="0.5" id="pe-price" value="' + (item.price || 0) + '" /></div>' +
        '</div>' +
        '<div style="display:flex;gap:8px">' +
          '<button type="submit" class="btn btn-primary" style="flex:1">Gem vare & makroer</button>' +
          (isEdit ? '<button type="button" id="pe-del-btn" class="btn btn-danger">Slet</button>' : '') +
        '</div>' +
      '</form>';

    openModal(isEdit ? 'Rediger vare & makroer' : 'Ny madvare (pr. 100g)', html);

    const delBtn = document.getElementById('pe-del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm('Slet "' + item.name + '"?')) return;
        state.pantry = state.pantry.filter((p) => p.id !== item.id);
        state.meals.forEach((m) => {
          if (Array.isArray(m.items)) m.items = m.items.filter((it) => it.pantryId !== item.id);
        });
        saveState();
        closeModal();
        showToast('Vare slettet');
        renderAll();
      });
    }

    document.getElementById('pantry-editor-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = document.getElementById('pe-name').value.trim();
      const updated = normalizePantryItem(Object.assign({}, item, {
        name: nameVal,
        shortName: isEdit && item.shortName && item.name === nameVal ? item.shortName : nameVal,
        category: document.getElementById('pe-cat').value,
        store: document.getElementById('pe-store').value,
        kcal100: Math.max(0, Number(document.getElementById('pe-k100').value) || 0),
        protein100: Math.max(0, Number(document.getElementById('pe-p100').value) || 0),
        carbs100: Math.max(0, Number(document.getElementById('pe-c100').value) || 0),
        fat100: Math.max(0, Number(document.getElementById('pe-f100').value) || 0),
        packG: Math.max(0, Number(document.getElementById('pe-packg').value) || 0),
        qty: Math.max(0, Number(document.getElementById('pe-qty').value) || 0),
        price: Math.max(0, Number(document.getElementById('pe-price').value) || 0)
      }));
      updated.role = inferFoodRole(updated);

      if (isEdit) {
        const idx = state.pantry.findIndex((p) => p.id === item.id);
        if (idx >= 0) state.pantry[idx] = updated;
      } else {
        state.pantry.unshift(updated);
      }
      saveState();
      closeModal();
      showToast('Vare & makroer gemt ✓');
      renderAll();
    });
  }

  /* =========================================================
     SETTINGS MODAL (LIVE GOAL ENGINE + TIMELINE + NOTIFS)
     ========================================================= */
  function openSettingsModal() {
    const themePref = state.settings.theme || 'system';
    const wakeDelayVal = isNaN(Number(state.settings.wakeDelayHours)) ? 2 : Number(state.settings.wakeDelayHours);
    const intervalHrs = Number(state.settings.mealIntervalHours) || 4;
    const beforeMin = Number(state.settings.notifyBeforeMin) || 0;
    const ntfyTopic = state.settings.ntfyTopic || '';
    const autoScaleOn = state.settings.autoScale !== false;
    const mealsPerDay = Number(state.settings.mealsPerDay) || 3;

    const notifSupported = 'Notification' in window;
    const perm = notifSupported ? Notification.permission : 'unsupported';
    const notifOn = Boolean(state.settings.notificationsEnabled && perm === 'granted');
    const upcoming = getUpcomingNotificationItems().filter((i) => i.fireAtMs > Date.now());

    let notifStatusHtml = '';
    if (!notifSupported) notifStatusHtml = '<div class="status-box warn">Browseren understøtter ikke Web-notifikationer.</div>';
    else if (perm === 'denied') notifStatusHtml = '<div class="status-box warn">Blokeret i Chrome. Tryk på låseikonet i adresselinjen → Tilladelser → Notifikationer → Tillad.</div>';
    else if (notifOn && upcoming.length > 0) notifStatusHtml = '<div class="status-box ok">Aktiv · Næste besked kl. <strong>' + esc(upcoming[0].fireTimeLabel) + '</strong> (' + esc(upcoming[0].mealName) + ')</div>';
    else if (notifOn) notifStatusHtml = '<div class="status-box">Aktiv · Tryk <strong>"Jeg er vågen nu"</strong> på Plan-fanen for at planlægge dagens påmindelser.</div>';
    else notifStatusHtml = '<div class="status-box">Slået fra. Slå til ovenfor for at få besked før næste måltid.</div>';

    const perMealK = Math.round((Number(state.settings.kcalTarget) || 3900) / mealsPerDay);
    const perMealP = Math.round((Number(state.settings.proteinTarget) || 180) / mealsPerDay);

    const html =
      '<div class="field">' +
        '<label>Daglige mål & Auto-skalering</label>' +
        '<div class="field-grid-3">' +
          '<div class="field"><label for="set-kcal">Kcal/dag</label><input type="number" id="set-kcal" step="100" value="' + state.settings.kcalTarget + '" /></div>' +
          '<div class="field"><label for="set-prot">Prot/dag</label><input type="number" id="set-prot" step="5" value="' + state.settings.proteinTarget + '" /></div>' +
          '<div class="field"><label for="set-mpd">Meals/dag</label><input type="number" id="set-mpd" min="1" max="6" value="' + mealsPerDay + '" /></div>' +
        '</div>' +
        '<div id="set-per-meal-box" class="status-box ok tabular">Mål pr. måltid: <strong>' + perMealK.toLocaleString('da-DK') + ' kcal</strong> · <strong>' + perMealP + 'g protein</strong></div>' +
        '<div class="toggle-row">' +
          '<div><div style="font-size:13px;font-weight:700">Auto-skalér alle retter til mål</div><div style="font-size:11px;color:var(--text-muted)">Beregner automatisk gram ud fra pr. 100g data</div></div>' +
          '<button type="button" id="set-autoscale-switch" class="switch ' + (autoScaleOn ? 'on' : '') + '"></button>' +
        '</div>' +
      '</div>' +

      '<div class="field">' +
        '<label>Tema</label>' +
        '<div class="segmented" id="set-theme-seg">' +
          '<button type="button" class="seg-btn ' + (themePref === 'system' ? 'active' : '') + '" data-set-theme="system">System</button>' +
          '<button type="button" class="seg-btn ' + (themePref === 'light' ? 'active' : '') + '" data-set-theme="light">Lys</button>' +
          '<button type="button" class="seg-btn ' + (themePref === 'dark' ? 'active' : '') + '" data-set-theme="dark">Mørk</button>' +
        '</div>' +
      '</div>' +

      '<div class="field-grid-2">' +
        '<div class="field"><label for="set-wake-delay">Vågen før 1. meal (t)</label><input type="number" id="set-wake-delay" min="0" max="6" step="0.5" value="' + wakeDelayVal + '" /></div>' +
        '<div class="field"><label for="set-interval">Mellemrum (t)</label><input type="number" id="set-interval" min="1" max="10" step="0.5" value="' + intervalHrs + '" /></div>' +
      '</div>' +

      '<div class="field">' +
        '<label>Notifikationer</label>' +
        '<div class="toggle-row">' +
          '<div><div style="font-size:13px;font-weight:700">Måltids-notifikationer</div><div style="font-size:11px;color:var(--text-muted)">Via Service Worker + lyd i appen</div></div>' +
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
        '<label for="set-ntfy">Android 100% baggrunds-push (valgfrit · ntfy.sh)</label>' +
        '<div style="display:flex;gap:6px">' +
          '<input type="text" id="set-ntfy" value="' + esc(ntfyTopic) + '" placeholder="Fx mit-fuel-emne-4821" />' +
          '<button type="button" id="set-test-ntfy" class="btn btn-secondary btn-sm">Test</button>' +
        '</div>' +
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
      '<button type="button" id="set-factory-reset" class="btn btn-danger btn-sm btn-full">Nulstil alt til standard (v4)</button>';

    openModal('Indstillinger · FUEL v4', html);

    let pendingAutoScale = autoScaleOn;
    function updatePerMealPreview() {
      const k = Math.max(1000, Number(document.getElementById('set-kcal').value) || 3900);
      const p = Math.max(50, Number(document.getElementById('set-prot').value) || 180);
      const m = Math.max(1, Number(document.getElementById('set-mpd').value) || 3);
      document.getElementById('set-per-meal-box').innerHTML =
        'Mål pr. måltid: <strong>' + Math.round(k / m).toLocaleString('da-DK') + ' kcal</strong> · <strong>' + Math.round(p / m) + 'g protein</strong>';
    }
    ['set-kcal', 'set-prot', 'set-mpd'].forEach((id) => document.getElementById(id).addEventListener('input', updatePerMealPreview));

    document.getElementById('set-autoscale-switch').addEventListener('click', (e) => {
      pendingAutoScale = !pendingAutoScale;
      e.currentTarget.classList.toggle('on', pendingAutoScale);
    });

    document.getElementById('set-theme-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-theme]');
      if (!btn) return;
      state.settings.theme = btn.dataset.setTheme;
      saveState();
      applyTheme();
      document.querySelectorAll('#set-theme-seg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.setTheme === state.settings.theme));
    });

    document.getElementById('set-notif-switch').addEventListener('click', async () => {
      const swBtn = document.getElementById('set-notif-switch');
      const enabled = await toggleNotifications();
      if (swBtn) swBtn.classList.toggle('on', enabled);
      openSettingsModal();
    });

    document.getElementById('set-test-notif').addEventListener('click', async () => {
      if (!('Notification' in window)) { showToast('Notifikationer understøttes ikke'); return; }
      if (Notification.permission === 'default') await Notification.requestPermission();
      const res = await showSystemNotification('FUEL Test-notifikation ⚡', 'Notifikationer virker! Du får besked før næste måltid.', { tag: 'fuel-test' });
      if (res.ok) { playGentleChime(); showToast('Test-notifikation sendt ✓'); }
      else showToast(res.reason || 'Kunne ikke sende');
    });

    document.getElementById('set-test-ntfy').addEventListener('click', async () => {
      const topic = document.getElementById('set-ntfy').value.trim();
      if (!topic) { showToast('Skriv et ntfy emne-navn først'); return; }
      state.settings.ntfyTopic = topic;
      saveState();
      const ok = await sendNtfyTest(topic);
      showToast(ok ? 'ntfy test-push sendt ✓' : 'Kunne ikke nå ntfy.sh');
    });

    document.getElementById('set-save-all').addEventListener('click', () => {
      state.settings.kcalTarget = Math.max(1000, Number(document.getElementById('set-kcal').value) || 3900);
      state.settings.proteinTarget = Math.max(50, Number(document.getElementById('set-prot').value) || 180);
      state.settings.mealsPerDay = Math.max(1, Math.min(6, Number(document.getElementById('set-mpd').value) || 3));
      state.settings.autoScale = pendingAutoScale;
      const wd = Number(document.getElementById('set-wake-delay').value);
      state.settings.wakeDelayHours = (!isNaN(wd) && wd >= 0 && wd <= 6) ? wd : 2;
      const iv = Number(document.getElementById('set-interval').value);
      state.settings.mealIntervalHours = (iv >= 1 && iv <= 10) ? iv : 4;
      state.settings.notifyBeforeMin = Math.max(0, Number(document.getElementById('set-notif-before').value) || 0);
      state.settings.ntfyTopic = document.getElementById('set-ntfy').value.trim();

      Object.keys(state.dayTimelines).forEach((d) => {
        const tl = getDayTimeline(d);
        if (tl && tl.wakeMin !== null) {
          state.dayTimelines[d] = { wakeMin: tl.wakeMin, startMin: tl.wakeMin + getWakeDelayMinutes() };
        }
      });

      saveState();
      syncNotifications();
      closeModal();
      const t = getPerMealTargets();
      showToast('Opdateret · ' + t.kcal + ' kcal / ' + t.protein + 'g P pr. meal ✓');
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
      const payload = { version: 4, exportedAt: new Date().toISOString(), state, images: ImageStore.memory };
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
      if (!confirm('Nulstil alt til standard v4 (3.900 kcal · 3 meals)?')) return;
      state = clone(window.FUEL_DEFAULTS);
      await ImageStore.clear();
      saveState();
      applyTheme();
      syncNotifications();
      closeModal();
      showToast('Nulstillet til v4 standard');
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
      if (e.target.id === 'modal-root' || e.target.closest('[data-close-modal]')) { closeModal(); return; }

      const dayBtn = e.target.closest('[data-select-day]');
      if (dayBtn) { ui.selectedDay = dayBtn.dataset.selectDay; renderPlan(); return; }

      if (e.target.closest('[data-next-day]')) {
        const idx = state.days.findIndex((d) => d.id === ui.selectedDay);
        ui.selectedDay = state.days[(idx + 1) % state.days.length].id;
        renderPlan();
        return;
      }

      if (e.target.closest('[data-wake-now]')) {
        setDayFromWake(ui.selectedDay, getNowTotalMinutes());
        saveState();
        syncNotifications();
        showToast('Godmorgen! 1. måltid kl. ' + formatMinutesAsHHMM(getDayTimeline(ui.selectedDay).startMin));
        renderAll();
        return;
      }

      if (e.target.closest('[data-open-start-time]')) { openStartTimeModal(); return; }
      if (e.target.closest('[data-toggle-notif]')) { toggleNotifications(); return; }

      const menuBtn = e.target.closest('[data-open-entry-menu]');
      if (menuBtn) { openEntryMenuModal(menuBtn.dataset.openEntryMenu); return; }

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

      const sheetSkip = e.target.closest('[data-sheet-skip]');
      if (sheetSkip) { openSkipMealModal(sheetSkip.dataset.sheetSkip); return; }

      const skipBtn = e.target.closest('[data-open-skip]');
      if (skipBtn) { openSkipMealModal(skipBtn.dataset.openSkip); return; }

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
        const nextIdx = idx + Number(moveBtn.dataset.dir);
        if (idx >= 0 && nextIdx >= 0 && nextIdx < list.length) {
          const temp = list[idx]; list[idx] = list[nextIdx]; list[nextIdx] = temp;
          saveState(); syncNotifications(); closeModal(); renderPlan();
        }
        return;
      }

      const remBtn = e.target.closest('[data-remove-entry]');
      if (remBtn) {
        state.schedule[ui.selectedDay] = (state.schedule[ui.selectedDay] || []).filter((x) => x.uid !== remBtn.dataset.removeEntry);
        saveState(); syncNotifications(); closeModal(); showToast('Fjernet fra dagen'); renderPlan();
        return;
      }

      if (e.target.closest('[data-reset-day]')) {
        (state.schedule[ui.selectedDay] || []).forEach((x) => { x.eaten = false; x.status = 'pending'; });
        delete state.dayTimelines[ui.selectedDay];
        saveState(); syncNotifications(); showToast('Dag nulstillet'); renderPlan();
        return;
      }

      if (e.target.closest('[data-open-add-to-day]')) { openMealPickerModal('add'); return; }
      const swapBtn = e.target.closest('[data-swap-entry]');
      if (swapBtn) { openMealPickerModal('swap', swapBtn.dataset.swapEntry); return; }

      const pickBtn = e.target.closest('[data-pick-meal]');
      if (pickBtn) {
        const mealId = pickBtn.dataset.pickMeal, mode = pickBtn.dataset.pickMode, targetUid = pickBtn.dataset.pickUid;
        if (mode === 'swap') {
          const entry = (state.schedule[ui.selectedDay] || []).find((x) => x.uid === targetUid);
          if (entry) { entry.mealId = mealId; entry.eaten = false; entry.status = 'pending'; }
          showToast('Ret skiftet');
        } else {
          if (!state.schedule[ui.selectedDay]) state.schedule[ui.selectedDay] = [];
          state.schedule[ui.selectedDay].push({ uid: uid(ui.selectedDay), mealId, eaten: false, status: 'pending' });
          showToast('Tilføjet til dagen');
        }
        saveState(); syncNotifications(); closeModal(); renderAll();
        return;
      }

      const quickPhotoBtn = e.target.closest('[data-quick-photo]');
      if (quickPhotoBtn) { ui.quickPhotoMealId = quickPhotoBtn.dataset.quickPhoto; document.getElementById('quick-photo-input').click(); return; }

      const missMealBtn = e.target.closest('[data-add-missing-meal]');
      if (missMealBtn) {
        const meal = resolveMeal(missMealBtn.dataset.addMissingMeal);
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
        const mealId = confirmAssignBtn.dataset.confirmAssign, dayId = confirmAssignBtn.dataset.day;
        if (!state.schedule[dayId]) state.schedule[dayId] = [];
        state.schedule[dayId].push({ uid: uid(dayId), mealId, eaten: false, status: 'pending' });
        saveState(); syncNotifications(); closeModal();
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
      if (delShopBtn) { state.shopping = state.shopping.filter((s) => s.id !== delShopBtn.dataset.delShop); saveState(); renderAll(); return; }
      if (e.target.closest('[data-check-all-shop]')) {
        const allChecked = state.shopping.every((s) => s.checked);
        state.shopping.forEach((s) => { s.checked = !allChecked; });
        saveState(); renderAll();
        return;
      }
      if (e.target.closest('[data-commit-shop]')) {
        const checked = state.shopping.filter((s) => s.checked);
        checked.forEach((s) => {
          const p = s.pantryId ? getPantryItem(s.pantryId) : state.pantry.find((x) => x.name.toLowerCase() === s.name.toLowerCase());
          if (p) p.qty = (Number(p.qty) || 0) + (Number(s.qty) || 1);
          else state.pantry.unshift(normalizePantryItem({ id: uid('food'), name: s.name, category: 'Kolonial & Dressinger', store: s.store || 'REMA 1000', unit: s.unit || 'stk', qty: Number(s.qty) || 1, price: Number(s.price) || 0 }));
        });
        state.shopping = state.shopping.filter((s) => !s.checked);
        saveState(); showToast(checked.length + ' varer flyttet til På lager ✓'); renderAll();
        return;
      }
      if (e.target.closest('[data-sync-week-missing]')) {
        const neededIds = new Set();
        Object.values(state.schedule).forEach((entries) => {
          entries.forEach((entry) => {
            if (entry.eaten) return;
            const meal = resolveMeal(entry.mealId);
            if (meal) (meal.pantryIds || []).forEach((pid) => neededIds.add(pid));
          });
        });
        let added = 0;
        neededIds.forEach((pid) => {
          const p = getPantryItem(pid);
          if (p && p.qty <= 0 && !isPantryInShopping(p.id)) { addPantryItemToShopping(p, 1); added++; }
        });
        saveState(); showToast(added > 0 ? added + ' manglende varer tilføjet' : 'Ingen nye mangler ✓'); renderAll();
        return;
      }
      if (e.target.closest('[data-sync-empty-pantry]')) {
        let added = 0;
        state.pantry.forEach((p) => { if (p.qty <= 0 && !isPantryInShopping(p.id)) { addPantryItemToShopping(p, 1); added++; } });
        saveState(); showToast(added > 0 ? added + ' tomme varer tilføjet' : 'Alle tomme varer er allerede på listen'); renderAll();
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
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => showToast('Kopieret!'));
        return;
      }
    });
  }

  /* ---------- PWA Service Worker ---------- */
  function registerPWA() {
    if ('serviceWorker' in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').then((reg) => {
          ui.swReg = reg;
          if (reg.waiting) { ui.waitingWorker = reg.waiting; document.getElementById('update-banner').classList.remove('hidden'); }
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
