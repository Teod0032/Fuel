/* =========================================================
   FUEL v4 — Ingredient Nutrition DB (pr. 100g) & 3-Meal Plan
   Default: 3.900 kcal · 180g protein / dag (3 meals ~1.300 kcal)
   ========================================================= */

window.FUEL_DEFAULTS = {
  settings: {
    kcalTarget: 3900,
    proteinTarget: 180,
    mealsPerDay: 3,
    autoScale: true,
    wakeDelayHours: 2,
    mealIntervalHours: 4,
    theme: 'system', // 'system' | 'light' | 'dark'
    notificationsEnabled: false,
    notifyBeforeMin: 10,
    ntfyTopic: ''
  },

  // Stores { wakeMin: number|null, startMin: number } per dayId
  dayTimelines: {},

  days: [
    { id: 'mon', short: 'Man', full: 'Mandag' },
    { id: 'tue', short: 'Tir', full: 'Tirsdag' },
    { id: 'wed', short: 'Ons', full: 'Onsdag' },
    { id: 'thu', short: 'Tor', full: 'Torsdag' },
    { id: 'fri', short: 'Fre', full: 'Fredag' },
    { id: 'sat', short: 'Lør', full: 'Lørdag' },
    { id: 'sun', short: 'Søn', full: 'Søndag' }
  ],

  // Every food item stores exact pr. 100 g nutrition + rounding step so the app can scale dynamically
  pantry: [
    // FROST — REMA 1000
    {
      id: 'frikadeller', name: 'REMA Middagsfrikadeller', shortName: 'Middagsfrikadeller',
      category: 'Frost', store: 'REMA 1000', unit: 'poser', packG: 480, qty: 0, price: 31.95,
      kcal100: 216, protein100: 13.0, carbs100: 8.3, fat100: 15.0, stepG: 20, role: 'protein'
    },
    {
      id: 'nuggets', name: 'REMA Kyllingenuggets', shortName: 'Kyllingenuggets',
      category: 'Frost', store: 'REMA 1000', unit: 'poser', packG: 600, qty: 0, price: 36.95,
      kcal100: 235, protein100: 14.0, carbs100: 15.0, fat100: 13.0, stepG: 25, role: 'protein'
    },
    {
      id: 'kyllingekebab', name: 'REMA Forstegt Kyllingekebab', shortName: 'Kyllingekebab',
      category: 'Frost', store: 'REMA 1000', unit: 'poser', packG: 300, qty: 0, price: 29.95,
      kcal100: 134, protein100: 17.0, carbs100: 5.0, fat100: 5.0, stepG: 25, role: 'protein'
    },
    {
      id: 'pommes', name: 'REMA Pommes Frites / Både (kort dato)', shortName: 'Pommes Frites',
      category: 'Frost', store: 'REMA 1000', unit: 'poser', packG: 1000, qty: 0, price: 12.00,
      kcal100: 145, protein100: 2.5, carbs100: 23.0, fat100: 4.2, stepG: 25, role: 'energy'
    },
    {
      id: 'thaibox-panang', name: 'REMA Thaibox Panang', shortName: 'Thaibox Panang',
      category: 'Frost', store: 'REMA 1000', unit: 'bakker', packG: 350, qty: 0, price: 29.95,
      kcal100: 152, protein100: 6.0, carbs100: 21.1, fat100: 4.6, stepG: 350, role: 'fixed',
      unitG: 350, unitLabel: 'bakke'
    },
    {
      id: 'torpedorejer', name: 'REMA Torpedorejer', shortName: 'Torpedorejer',
      category: 'Frost', store: 'REMA 1000', unit: 'æsker', packG: 160, qty: 0, price: 25.00,
      kcal100: 220, protein100: 11.9, carbs100: 23.8, fat100: 8.1, stepG: 40, role: 'energy',
      unitG: 160, unitLabel: 'æske'
    },

    // FROST — MENY / FØTEX
    {
      id: 'pizza-texas', name: 'Dr. Oetker Big Americans Texas', shortName: 'Big Americans Texas',
      category: 'Frost', store: 'MENY / Føtex', unit: 'æsker', packG: 435, qty: 0, price: 37.95,
      kcal100: 247, protein100: 9.8, carbs100: 29.0, fat100: 9.7, stepG: 435, role: 'fixed',
      unitG: 435, unitLabel: 'hel pizza'
    },
    {
      id: 'adana-kebab', name: 'Salling / Graasten Adana Oksekebab', shortName: 'Adana Oksekebab',
      category: 'Frost', store: 'MENY / Føtex', unit: 'pakker', packG: 350, qty: 0, price: 39.95,
      kcal100: 224, protein100: 15.1, carbs100: 2.0, fat100: 17.1, stepG: 25, role: 'protein'
    },

    // KØL — REMA 1000
    {
      id: 'kartoffelsalat', name: 'REMA Kartoffelsalat m. purløg', shortName: 'Kartoffelsalat',
      category: 'Køl', store: 'REMA 1000', unit: 'bøtter', packG: 1000, qty: 0, price: 19.95,
      kcal100: 148, protein100: 1.6, carbs100: 12.0, fat100: 10.0, stepG: 25, role: 'energy'
    },
    {
      id: 'kyllingestrimler', name: 'Kyllingestrimler (kort dato)', shortName: 'Kyllingestrimler',
      category: 'Køl', store: 'REMA 1000', unit: 'pakker', packG: 300, qty: 0, price: 15.00,
      kcal100: 120, protein100: 24.0, carbs100: 0.7, fat100: 2.0, stepG: 20, role: 'protein'
    },
    {
      id: 'burgere-2pak', name: 'REMA Cheeseburger / Chickenburger (2-pak)', shortName: '2-pak Burgere',
      category: 'Køl', store: 'REMA 1000', unit: 'pakker', packG: 290, qty: 0, price: 17.95,
      kcal100: 262, protein100: 12.4, carbs100: 26.2, fat100: 11.7, stepG: 145, role: 'fixed',
      unitG: 290, unitLabel: 'pakke (2 stk)'
    },
    {
      id: 'skinke', name: 'REMA Kogt Skinke / Kalkunbryst', shortName: 'Kogt skinke',
      category: 'Køl', store: 'REMA 1000', unit: 'pakker', packG: 200, qty: 0, price: 14.95,
      kcal100: 105, protein100: 20.0, carbs100: 1.0, fat100: 2.5, stepG: 20, role: 'protein'
    },
    {
      id: 'skareost', name: 'Lagret skæreost (Danbo / Riberhus)', shortName: 'Lagret ost',
      category: 'Køl', store: 'REMA 1000', unit: 'pakker', packG: 400, qty: 0, price: 34.95,
      kcal100: 355, protein100: 25.0, carbs100: 0.0, fat100: 28.0, stepG: 10, role: 'protein'
    },
    {
      id: 'revet-cheddar', name: 'Revet cheddar / cheddar-mix', shortName: 'Revet cheddar',
      category: 'Køl', store: 'REMA 1000', unit: 'poser', packG: 200, qty: 0, price: 16.95,
      kcal100: 400, protein100: 25.0, carbs100: 1.0, fat100: 33.0, stepG: 10, role: 'protein'
    },

    // KØL — MENY / FØTEX
    {
      id: 'lasagne', name: 'Steff Houlberg Lasagne (køl)', shortName: 'Steff Houlberg Lasagne',
      category: 'Køl', store: 'MENY / Føtex', unit: 'bakker', packG: 400, qty: 0, price: 26.95,
      kcal100: 160, protein100: 7.8, carbs100: 12.0, fat100: 8.8, stepG: 400, role: 'fixed',
      unitG: 400, unitLabel: 'bakke'
    },

    // KOLONIAL & DRESSINGER — REMA 1000
    {
      id: 'toastbrod', name: 'REMA Toastbrød', shortName: 'Toastbrød',
      category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'pakker', packG: 750, qty: 0, price: 12.95,
      kcal100: 260, protein100: 9.0, carbs100: 48.0, fat100: 3.1, stepG: 76, role: 'energy',
      unitG: 38, unitLabel: 'skiver'
    },
    {
      id: 'tortilla-chips', name: 'REMA Tortilla Chips', shortName: 'Tortilla Chips',
      category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'poser', packG: 200, qty: 0, price: 11.95,
      kcal100: 480, protein100: 6.5, carbs100: 62.0, fat100: 22.0, stepG: 15, role: 'energy'
    },
    {
      id: 'taco-salsa', name: 'REMA Taco Salsa', shortName: 'Taco Salsa',
      category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'glas', packG: 300, qty: 0, price: 12.95,
      kcal100: 45, protein100: 1.0, carbs100: 9.0, fat100: 0.3, stepG: 25, role: 'fixed'
    },
    {
      id: 'chili-mayo', name: 'Graasten Chili Mayo (tynd tud)', shortName: 'Chili Mayo',
      category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'flasker', packG: 375, qty: 0, price: 22.00,
      kcal100: 620, protein100: 1.1, carbs100: 5.1, fat100: 66.0, stepG: 5, role: 'fat'
    },
    {
      id: 'urte-mayo', name: 'Graasten Hvidløgs-/Urte-mayo', shortName: 'Urte-mayo',
      category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'flasker', packG: 375, qty: 0, price: 22.00,
      kcal100: 613, protein100: 1.1, carbs100: 4.8, fat100: 65.0, stepG: 5, role: 'fat'
    },
    {
      id: 'karry-ketchup', name: 'REMA Karry Ketchup', shortName: 'Karry Ketchup',
      category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'flasker', packG: 500, qty: 0, price: 12.95,
      kcal100: 110, protein100: 1.2, carbs100: 25.0, fat100: 0.2, stepG: 10, role: 'fixed'
    },

    // KOLONIAL & DRESSINGER — MENY / FØTEX
    {
      id: 'kewpie', name: 'Kewpie Mayo / Roasted Sesame', shortName: 'Kewpie Mayo',
      category: 'Kolonial & Dressinger', store: 'MENY / Føtex', unit: 'flasker', packG: 300, qty: 0, price: 39.95,
      kcal100: 600, protein100: 2.5, carbs100: 6.0, fat100: 62.0, stepG: 5, role: 'fat'
    },

    // NON-FOOD
    {
      id: 'fugtigt-papir', name: 'Fugtigt toiletpapir', shortName: 'Fugtigt papir',
      category: 'Non-food', store: 'REMA 1000', unit: 'pakker', packG: 0, qty: 0, price: 13.95,
      kcal100: 0, protein100: 0, carbs100: 0, fat100: 0, stepG: 0, role: 'nonfood'
    }
  ],

  shopping: [
    { id: 'shop-1', pantryId: 'frikadeller', name: 'REMA Middagsfrikadeller', store: 'REMA 1000', qty: 3, unit: 'poser', price: 31.95, checked: false },
    { id: 'shop-2', pantryId: 'nuggets', name: 'REMA Kyllingenuggets', store: 'REMA 1000', qty: 2, unit: 'poser', price: 36.95, checked: false },
    { id: 'shop-3', pantryId: 'kyllingekebab', name: 'REMA Forstegt Kyllingekebab', store: 'REMA 1000', qty: 2, unit: 'poser', price: 29.95, checked: false },
    { id: 'shop-4', pantryId: 'pommes', name: 'REMA Pommes Frites / Både (kort dato)', store: 'REMA 1000', qty: 1, unit: 'poser', price: 12.00, checked: false },
    { id: 'shop-5', pantryId: 'thaibox-panang', name: 'REMA Thaibox Panang', store: 'REMA 1000', qty: 1, unit: 'bakker', price: 29.95, checked: false },
    { id: 'shop-6', pantryId: 'torpedorejer', name: 'REMA Torpedorejer', store: 'REMA 1000', qty: 1, unit: 'æsker', price: 25.00, checked: false },
    { id: 'shop-7', pantryId: 'kartoffelsalat', name: 'REMA Kartoffelsalat m. purløg', store: 'REMA 1000', qty: 1, unit: 'bøtter', price: 19.95, checked: false },
    { id: 'shop-8', pantryId: 'kyllingestrimler', name: 'Kyllingestrimler (kort dato)', store: 'REMA 1000', qty: 3, unit: 'pakker', price: 15.00, checked: false },
    { id: 'shop-9', pantryId: 'burgere-2pak', name: 'REMA Cheeseburger / Chickenburger (2-pak)', store: 'REMA 1000', qty: 2, unit: 'pakker', price: 17.95, checked: false },
    { id: 'shop-10', pantryId: 'skinke', name: 'REMA Kogt Skinke / Kalkunbryst', store: 'REMA 1000', qty: 3, unit: 'pakker', price: 14.95, checked: false },
    { id: 'shop-11', pantryId: 'skareost', name: 'Lagret skæreost (Danbo / Riberhus)', store: 'REMA 1000', qty: 2, unit: 'pakker', price: 34.95, checked: false },
    { id: 'shop-12', pantryId: 'revet-cheddar', name: 'Revet cheddar / cheddar-mix', store: 'REMA 1000', qty: 2, unit: 'poser', price: 16.95, checked: false },
    { id: 'shop-13', pantryId: 'toastbrod', name: 'REMA Toastbrød', store: 'REMA 1000', qty: 2, unit: 'pakker', price: 12.95, checked: false },
    { id: 'shop-14', pantryId: 'tortilla-chips', name: 'REMA Tortilla Chips', store: 'REMA 1000', qty: 1, unit: 'poser', price: 11.95, checked: false },
    { id: 'shop-15', pantryId: 'taco-salsa', name: 'REMA Taco Salsa', store: 'REMA 1000', qty: 1, unit: 'glas', price: 12.95, checked: false },
    { id: 'shop-16', pantryId: 'chili-mayo', name: 'Graasten Chili Mayo (tynd tud)', store: 'REMA 1000', qty: 1, unit: 'flasker', price: 22.00, checked: false },
    { id: 'shop-17', pantryId: 'urte-mayo', name: 'Graasten Hvidløgs-/Urte-mayo', store: 'REMA 1000', qty: 1, unit: 'flasker', price: 22.00, checked: false },
    { id: 'shop-18', pantryId: 'karry-ketchup', name: 'REMA Karry Ketchup', store: 'REMA 1000', qty: 1, unit: 'flasker', price: 12.95, checked: false },
    { id: 'shop-19', pantryId: 'pizza-texas', name: 'Dr. Oetker Big Americans Texas', store: 'MENY / Føtex', qty: 2, unit: 'æsker', price: 37.95, checked: false },
    { id: 'shop-20', pantryId: 'adana-kebab', name: 'Salling / Graasten Adana Oksekebab', store: 'MENY / Føtex', qty: 3, unit: 'pakker', price: 39.95, checked: false },
    { id: 'shop-21', pantryId: 'lasagne', name: 'Steff Houlberg Lasagne (køl)', store: 'MENY / Føtex', qty: 3, unit: 'bakker', price: 26.95, checked: false },
    { id: 'shop-22', pantryId: 'kewpie', name: 'Kewpie Mayo / Roasted Sesame', store: 'MENY / Føtex', qty: 1, unit: 'flasker', price: 39.95, checked: false }
  ],

  // Structured recipes: macros & grams auto-calculate from pr. 100g ingredient data!
  meals: [
    {
      id: 'skinke-toasts',
      name: 'Trippel Skinke-Oste Toasts',
      equipment: 'Toaster',
      prepTime: 'Toaster · 4 min',
      steps: 'Byg fyldige dobbelte toasts med skinke, lagret ost og Urte-mayo indeni. 4 min i toasteren.',
      autoScale: true,
      category: 'toast',
      items: [
        { pantryId: 'toastbrod', grams: 228, locked: false },
        { pantryId: 'skinke', grams: 160, locked: false },
        { pantryId: 'skareost', grams: 90, locked: false },
        { pantryId: 'urte-mayo', grams: 30, locked: false }
      ]
    },
    {
      id: 'kyllinge-toasts',
      name: 'Trippel Kyllinge-Oste Toasts',
      equipment: 'Toaster',
      prepTime: 'Toaster · 4 min',
      steps: 'Byg fyldige dobbelte toasts med kyllingestrimler, lagret ost og Chili Mayo indeni. 4 min i toasteren.',
      autoScale: true,
      category: 'toast',
      items: [
        { pantryId: 'toastbrod', grams: 228, locked: false },
        { pantryId: 'kyllingestrimler', grams: 160, locked: false },
        { pantryId: 'skareost', grams: 90, locked: false },
        { pantryId: 'chili-mayo', grams: 30, locked: false }
      ]
    },
    {
      id: 'frikadeller-kartoffelsalat',
      name: 'Frikadeller & Kartoffelsalat',
      equipment: 'Airfryer',
      prepTime: 'Airfryer · 9–10 min v. 200°C',
      steps: 'Giv frikadellerne 9–10 min i airfryeren v. 200°C. Server med kold kartoffelsalat og Karry Ketchup.',
      autoScale: true,
      category: 'frikadeller',
      items: [
        { pantryId: 'frikadeller', grams: 420, locked: false },
        { pantryId: 'kartoffelsalat', grams: 250, locked: false },
        { pantryId: 'karry-ketchup', grams: 25, locked: true }
      ]
    },
    {
      id: 'big-americans-texas',
      name: 'Big Americans Texas & Kebab',
      equipment: 'Airfryer',
      prepTime: '9L Airfryer · 10–11 min v. 185°C',
      steps: 'Fordel kyllingekebab ovenpå 1 hel Big Americans Texas og giv 10–11 min i 9L airfryeren v. 185°C. Top med Urte-mayo.',
      autoScale: true,
      category: 'pizza',
      items: [
        { pantryId: 'pizza-texas', grams: 435, locked: true },
        { pantryId: 'kyllingekebab', grams: 125, locked: false },
        { pantryId: 'urte-mayo', grams: 15, locked: false }
      ]
    },
    {
      id: 'texmex-nachos',
      name: 'Tex-Mex Okse-Nacho Bowl',
      equipment: 'Kombi',
      prepTime: 'Airfryer 8 min + Mikroovn 45 sek.',
      steps: 'Giv Adana Oksekebab 8 min i airfryer v. 200°C. Hæld over Tortilla Chips med revet cheddar, giv 45 sek. i mikroovn til osten smelter. Top med salsa og Chili Mayo.',
      autoScale: true,
      category: 'texmex',
      items: [
        { pantryId: 'adana-kebab', grams: 200, locked: false },
        { pantryId: 'revet-cheddar', grams: 90, locked: false },
        { pantryId: 'tortilla-chips', grams: 75, locked: false },
        { pantryId: 'taco-salsa', grams: 75, locked: true },
        { pantryId: 'chili-mayo', grams: 20, locked: false }
      ]
    },
    {
      id: 'burger-nuggets',
      name: 'Dobbelt-Burger & Nuggets',
      equipment: 'Kombi',
      prepTime: 'Airfryer 10 min + Mikroovn 90 sek.',
      steps: 'Giv Kyllingenuggets 10 min i airfryer v. 200°C. Når der er 2 min tilbage, varm 2-pak burgere i 90 sek. i mikroovnen og kom Chili Mayo indeni.',
      autoScale: true,
      category: 'burger',
      items: [
        { pantryId: 'burgere-2pak', grams: 290, locked: true },
        { pantryId: 'nuggets', grams: 200, locked: false },
        { pantryId: 'chili-mayo', grams: 15, locked: false }
      ]
    },
    {
      id: 'burger-fries',
      name: 'Dobbelt-Burger, Kebab & Pommes',
      equipment: 'Kombi',
      prepTime: 'Airfryer 11 min + Mikroovn 90 sek.',
      steps: 'Lav pommes og kyllingekebab i airfryeren (11 min v. 200°C). Varm 2-pak burgere 90 sek. i mikroovnen lige før de er færdige, og top med Chili Mayo.',
      autoScale: true,
      category: 'burger',
      items: [
        { pantryId: 'burgere-2pak', grams: 290, locked: true },
        { pantryId: 'kyllingekebab', grams: 100, locked: false },
        { pantryId: 'pommes', grams: 200, locked: false },
        { pantryId: 'chili-mayo', grams: 20, locked: false }
      ]
    },
    {
      id: 'panang-torpedo',
      name: 'Panang m. Torpedorejer',
      equipment: 'Kombi',
      prepTime: 'Mikroovn 6 min + Airfryer 8 min',
      steps: 'Varm 1 Thaibox Panang + kyllingestrimler i mikroovnen (6 min). Giv 1 æske Torpedorejer 8 min i airfryer v. 200°C. Top med Kewpie.',
      autoScale: true,
      category: 'thai',
      items: [
        { pantryId: 'thaibox-panang', grams: 350, locked: true },
        { pantryId: 'kyllingestrimler', grams: 160, locked: false },
        { pantryId: 'torpedorejer', grams: 160, locked: true },
        { pantryId: 'kewpie', grams: 35, locked: false }
      ]
    },
    {
      id: 'koed-lasagne',
      name: 'Opgraderet Kød-Lasagne',
      equipment: 'Mikroovn',
      prepTime: 'Mikroovn · 6 min v. 800W',
      steps: 'Tag folien af 1 Steff Houlberg Lasagne, fordel Adana Oksekebab og revet cheddar på toppen, og giv 6 min i mikroovnen.',
      autoScale: true,
      category: 'lasagne',
      items: [
        { pantryId: 'lasagne', grams: 400, locked: true },
        { pantryId: 'adana-kebab', grams: 175, locked: false },
        { pantryId: 'revet-cheddar', grams: 60, locked: false }
      ]
    },
    {
      id: 'nuggets-fries',
      name: 'Kyllingenuggets & Pommes',
      equipment: 'Airfryer',
      prepTime: 'Single Airfryer · 11 min v. 200°C',
      steps: 'Smid Kyllingenuggets og pommes frites i airfryer-kurven sammen i 11 min v. 200°C. Dyppes i Kewpie Mayo.',
      autoScale: true,
      category: 'chicken',
      items: [
        { pantryId: 'nuggets', grams: 375, locked: false },
        { pantryId: 'pommes', grams: 200, locked: false },
        { pantryId: 'kewpie', grams: 20, locked: false }
      ]
    }
  ],

  // 3 high-calorie, high-protein meals per day (~3.900 kcal · ~195g protein)
  schedule: {
    mon: [
      { uid: 'mon-1', mealId: 'skinke-toasts', eaten: false, status: 'pending' },
      { uid: 'mon-2', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' },
      { uid: 'mon-3', mealId: 'koed-lasagne', eaten: false, status: 'pending' }
    ],
    tue: [
      { uid: 'tue-1', mealId: 'kyllinge-toasts', eaten: false, status: 'pending' },
      { uid: 'tue-2', mealId: 'burger-nuggets', eaten: false, status: 'pending' },
      { uid: 'tue-3', mealId: 'nuggets-fries', eaten: false, status: 'pending' }
    ],
    wed: [
      { uid: 'wed-1', mealId: 'kyllinge-toasts', eaten: false, status: 'pending' },
      { uid: 'wed-2', mealId: 'big-americans-texas', eaten: false, status: 'pending' },
      { uid: 'wed-3', mealId: 'koed-lasagne', eaten: false, status: 'pending' }
    ],
    thu: [
      { uid: 'thu-1', mealId: 'skinke-toasts', eaten: false, status: 'pending' },
      { uid: 'thu-2', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' },
      { uid: 'thu-3', mealId: 'texmex-nachos', eaten: false, status: 'pending' }
    ],
    fri: [
      { uid: 'fri-1', mealId: 'kyllinge-toasts', eaten: false, status: 'pending' },
      { uid: 'fri-2', mealId: 'nuggets-fries', eaten: false, status: 'pending' },
      { uid: 'fri-3', mealId: 'big-americans-texas', eaten: false, status: 'pending' }
    ],
    sat: [
      { uid: 'sat-1', mealId: 'burger-nuggets', eaten: false, status: 'pending' },
      { uid: 'sat-2', mealId: 'panang-torpedo', eaten: false, status: 'pending' },
      { uid: 'sat-3', mealId: 'koed-lasagne', eaten: false, status: 'pending' }
    ],
    sun: [
      { uid: 'sun-1', mealId: 'skinke-toasts', eaten: false, status: 'pending' },
      { uid: 'sun-2', mealId: 'texmex-nachos', eaten: false, status: 'pending' },
      { uid: 'sun-3', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' }
    ]
  }
};
