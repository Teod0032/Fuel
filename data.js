/* =========================================================
   FUEL v2 — Default Data (Madplan, Timeline, Rotation & Lager)
   ========================================================= */

window.FUEL_DEFAULTS = {
  settings: {
    kcalTarget: 2900,
    proteinTarget: 160,
    mealIntervalHours: 4,
    theme: 'system', // 'system' | 'light' | 'dark'
    notificationsEnabled: false,
    notifyBeforeMin: 10
  },

  // Stores start time ("HH:MM") per day once meal 1 is eaten or manually set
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

  pantry: [
    // FROST — REMA 1000
    { id: 'frikadeller', name: 'REMA Middagsfrikadeller (480 g)', category: 'Frost', store: 'REMA 1000', unit: 'poser', qty: 0, price: 31.95 },
    { id: 'nuggets', name: 'REMA Kyllingenuggets (600 g)', category: 'Frost', store: 'REMA 1000', unit: 'poser', qty: 0, price: 36.95 },
    { id: 'kyllingekebab', name: 'REMA Forstegt Kyllingekebab (300 g)', category: 'Frost', store: 'REMA 1000', unit: 'poser', qty: 0, price: 29.95 },
    { id: 'pommes', name: 'REMA Pommes Frites / Både (1 kg, kort dato)', category: 'Frost', store: 'REMA 1000', unit: 'poser', qty: 0, price: 12.00 },
    { id: 'thaibox-panang', name: 'REMA Thaibox Panang (350 g)', category: 'Frost', store: 'REMA 1000', unit: 'bakker', qty: 0, price: 29.95 },
    { id: 'torpedorejer', name: 'REMA Torpedorejer (160 g)', category: 'Frost', store: 'REMA 1000', unit: 'æsker', qty: 0, price: 25.00 },

    // FROST — MENY / FØTEX
    { id: 'pizza-texas', name: 'Dr. Oetker Big Americans Texas (435 g)', category: 'Frost', store: 'MENY / Føtex', unit: 'æsker', qty: 0, price: 37.95 },
    { id: 'adana-kebab', name: 'Salling / Graasten Adana Oksekebab (350 g)', category: 'Frost', store: 'MENY / Føtex', unit: 'pakker', qty: 0, price: 39.95 },

    // KØL — REMA 1000
    { id: 'kartoffelsalat', name: 'REMA Kartoffelsalat m. purløg (1 kg)', category: 'Køl', store: 'REMA 1000', unit: 'bøtter', qty: 0, price: 19.95 },
    { id: 'kyllingestrimler', name: 'Kyllingestrimler (300 g, kort dato)', category: 'Køl', store: 'REMA 1000', unit: 'pakker', qty: 0, price: 15.00 },
    { id: 'burgere-2pak', name: 'REMA Cheeseburger / Chickenburger (2-pak)', category: 'Køl', store: 'REMA 1000', unit: 'pakker', qty: 0, price: 17.95 },
    { id: 'skinke', name: 'REMA Kogt Skinke / Kalkunbryst (200 g)', category: 'Køl', store: 'REMA 1000', unit: 'pakker', qty: 0, price: 14.95 },
    { id: 'skareost', name: 'Lagret skæreost (Danbo / Riberhus, 400 g)', category: 'Køl', store: 'REMA 1000', unit: 'pakker', qty: 0, price: 34.95 },
    { id: 'revet-cheddar', name: 'Revet cheddar / cheddar-mix (150–200 g)', category: 'Køl', store: 'REMA 1000', unit: 'poser', qty: 0, price: 16.95 },

    // KØL — MENY / FØTEX
    { id: 'lasagne', name: 'Steff Houlberg Lasagne (400 g, køl)', category: 'Køl', store: 'MENY / Føtex', unit: 'bakker', qty: 0, price: 26.95 },

    // KOLONIAL & DRESSINGER — REMA 1000
    { id: 'toastbrod', name: 'REMA Toastbrød (750 g)', category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'pakker', qty: 0, price: 12.95 },
    { id: 'tortilla-chips', name: 'REMA Tortilla Chips (200 g)', category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'poser', qty: 0, price: 11.95 },
    { id: 'taco-salsa', name: 'REMA Taco Salsa (300 g)', category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'glas', qty: 0, price: 12.95 },
    { id: 'chili-mayo', name: 'Graasten Chili Mayo (375 g, tynd tud)', category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'flasker', qty: 0, price: 22.00 },
    { id: 'urte-mayo', name: 'Graasten Hvidløgs-/Urte-mayo (375 g)', category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'flasker', qty: 0, price: 22.00 },
    { id: 'karry-ketchup', name: 'REMA Karry Ketchup', category: 'Kolonial & Dressinger', store: 'REMA 1000', unit: 'flasker', qty: 0, price: 12.95 },

    // KOLONIAL & DRESSINGER — MENY / FØTEX
    { id: 'kewpie', name: 'Kewpie Mayo / Roasted Sesame (250–300 ml)', category: 'Kolonial & Dressinger', store: 'MENY / Føtex', unit: 'flasker', qty: 0, price: 39.95 },

    // NON-FOOD
    { id: 'fugtigt-papir', name: 'Fugtigt toiletpapir', category: 'Non-food', store: 'REMA 1000', unit: 'pakker', qty: 0, price: 13.95 }
  ],

  shopping: [
    { id: 'shop-1', pantryId: 'frikadeller', name: 'REMA Middagsfrikadeller (480 g)', store: 'REMA 1000', qty: 3, unit: 'poser', price: 31.95, checked: false },
    { id: 'shop-2', pantryId: 'nuggets', name: 'REMA Kyllingenuggets (600 g)', store: 'REMA 1000', qty: 1, unit: 'poser', price: 36.95, checked: false },
    { id: 'shop-3', pantryId: 'kyllingekebab', name: 'REMA Forstegt Kyllingekebab (300 g)', store: 'REMA 1000', qty: 1, unit: 'poser', price: 29.95, checked: false },
    { id: 'shop-4', pantryId: 'pommes', name: 'REMA Pommes Frites / Både (1 kg, kort dato)', store: 'REMA 1000', qty: 1, unit: 'poser', price: 12.00, checked: false },
    { id: 'shop-5', pantryId: 'thaibox-panang', name: 'REMA Thaibox Panang (350 g)', store: 'REMA 1000', qty: 1, unit: 'bakker', price: 29.95, checked: false },
    { id: 'shop-6', pantryId: 'torpedorejer', name: 'REMA Torpedorejer (160 g)', store: 'REMA 1000', qty: 1, unit: 'æsker', price: 25.00, checked: false },
    { id: 'shop-7', pantryId: 'kartoffelsalat', name: 'REMA Kartoffelsalat m. purløg (1 kg)', store: 'REMA 1000', qty: 2, unit: 'bøtter', price: 19.95, checked: false },
    { id: 'shop-8', pantryId: 'kyllingestrimler', name: 'Kyllingestrimler (300 g, kort dato)', store: 'REMA 1000', qty: 1, unit: 'pakker', price: 15.00, checked: false },
    { id: 'shop-9', pantryId: 'burgere-2pak', name: 'REMA Cheeseburger / Chickenburger (2-pak)', store: 'REMA 1000', qty: 2, unit: 'pakker', price: 17.95, checked: false },
    { id: 'shop-10', pantryId: 'skinke', name: 'REMA Kogt Skinke / Kalkunbryst (200 g)', store: 'REMA 1000', qty: 2, unit: 'pakker', price: 14.95, checked: false },
    { id: 'shop-11', pantryId: 'skareost', name: 'Lagret skæreost (Danbo / Riberhus, 400 g)', store: 'REMA 1000', qty: 1, unit: 'pakker', price: 34.95, checked: false },
    { id: 'shop-12', pantryId: 'revet-cheddar', name: 'Revet cheddar / cheddar-mix (150–200 g)', store: 'REMA 1000', qty: 1, unit: 'poser', price: 16.95, checked: false },
    { id: 'shop-13', pantryId: 'toastbrod', name: 'REMA Toastbrød (750 g)', store: 'REMA 1000', qty: 1, unit: 'pakker', price: 12.95, checked: false },
    { id: 'shop-14', pantryId: 'tortilla-chips', name: 'REMA Tortilla Chips (200 g)', store: 'REMA 1000', qty: 2, unit: 'poser', price: 11.95, checked: false },
    { id: 'shop-15', pantryId: 'taco-salsa', name: 'REMA Taco Salsa (300 g)', store: 'REMA 1000', qty: 1, unit: 'glas', price: 12.95, checked: false },
    { id: 'shop-16', pantryId: 'chili-mayo', name: 'Graasten Chili Mayo (375 g, tynd tud)', store: 'REMA 1000', qty: 1, unit: 'flasker', price: 22.00, checked: false },
    { id: 'shop-17', pantryId: 'urte-mayo', name: 'Graasten Hvidløgs-/Urte-mayo (375 g)', store: 'REMA 1000', qty: 1, unit: 'flasker', price: 22.00, checked: false },
    { id: 'shop-18', pantryId: 'karry-ketchup', name: 'REMA Karry Ketchup', store: 'REMA 1000', qty: 1, unit: 'flasker', price: 12.95, checked: false },
    { id: 'shop-19', pantryId: 'fugtigt-papir', name: 'Fugtigt toiletpapir', store: 'REMA 1000', qty: 1, unit: 'pakker', price: 13.95, checked: false },
    { id: 'shop-20', pantryId: 'pizza-texas', name: 'Dr. Oetker Big Americans Texas (435 g)', store: 'MENY / Føtex', qty: 2, unit: 'æsker', price: 37.95, checked: false },
    { id: 'shop-21', pantryId: 'adana-kebab', name: 'Salling / Graasten Adana Oksekebab (350 g)', store: 'MENY / Føtex', qty: 2, unit: 'pakker', price: 39.95, checked: false },
    { id: 'shop-22', pantryId: 'lasagne', name: 'Steff Houlberg Lasagne (400 g, køl)', store: 'MENY / Føtex', qty: 1, unit: 'bakker', price: 26.95, checked: false },
    { id: 'shop-23', pantryId: 'kewpie', name: 'Kewpie Mayo / Roasted Sesame (250–300 ml)', store: 'MENY / Føtex', qty: 1, unit: 'flasker', price: 39.95, checked: false }
  ],

  meals: [
    {
      id: 'big-americans-texas',
      name: 'Hel Big Americans Texas Pizza',
      equipment: 'Airfryer',
      prepTime: '9L Airfryer · 10–11 min v. 185°C',
      steps: 'Smid 1 hel Dr. Oetker Big Americans Texas direkte i 9L airfryeren i 10–11 min v. 185°C. Top med tynde stråler af Hvidløgs-/Urte-mayo.',
      ingredients: ['1 hel Big Americans Texas (435 g)', '20 g Hvidløgs-/Urte-mayo'],
      pantryIds: ['pizza-texas', 'urte-mayo'],
      kcal: 1204,
      protein: 43,
      carbs: 127,
      fat: 56,
      category: 'pizza'
    },
    {
      id: 'dobbelt-burger',
      name: '90-Sekunders Dobbelt-Burger',
      equipment: 'Mikroovn',
      prepTime: 'Mikroovn · 90 sek. v. 800W',
      steps: 'Giv 1 pakke med 2 burgere 90 sek. i mikroovnen (800W). Løft overbollen og sprøjt Graasten Chili Mayo direkte ind på bøffen og osten.',
      ingredients: ['1 pakke 2-pak Cheeseburger/Chickenburger', '20 g Graasten Chili Mayo'],
      pantryIds: ['burgere-2pak', 'chili-mayo'],
      kcal: 884,
      protein: 36,
      carbs: 77,
      fat: 47,
      category: 'burger'
    },
    {
      id: 'kyllinge-toasts',
      name: 'Dobbelte Kyllinge-Oste Toasts',
      equipment: 'Toaster',
      prepTime: 'Toaster · 4 min',
      steps: 'Byg 2 dobbelte toasts med 4 skiver toastbrød, 100 g kyllingestrimler, 60 g lagret ost og Chili Mayo indeni. 4 min i toasteren.',
      ingredients: ['4 skiver toastbrød', '100 g Kyllingestrimler', '60 g lagret skæreost', '15 g Chili Mayo'],
      pantryIds: ['toastbrod', 'kyllingestrimler', 'skareost', 'chili-mayo'],
      kcal: 775,
      protein: 54,
      carbs: 74,
      fat: 28,
      category: 'toast'
    },
    {
      id: 'skinke-toasts',
      name: 'Dobbelte Skinke-Oste Toasts',
      equipment: 'Toaster',
      prepTime: 'Toaster · 4 min',
      steps: 'Byg 2 dobbelte toasts med 4 skiver toastbrød, 100 g kogt skinke, 60 g lagret ost og Hvidløgs-/Urte-mayo. 4 min i toasteren.',
      ingredients: ['4 skiver toastbrød', '100 g kogt skinke', '60 g lagret skæreost', '15 g Hvidløgs-/Urte-mayo'],
      pantryIds: ['toastbrod', 'skinke', 'skareost', 'urte-mayo'],
      kcal: 745,
      protein: 49,
      carbs: 74,
      fat: 27,
      category: 'toast'
    },
    {
      id: 'frikadeller-kartoffelsalat',
      name: 'Frikadeller & Kartoffelsalat',
      equipment: 'Airfryer',
      prepTime: 'Airfryer · 9 min v. 200°C',
      steps: 'Giv 240 g REMA Middagsfrikadeller (½ pose) 9 min i airfryeren v. 200°C. Server med 330 g kold kartoffelsalat (1/3 bøtte) og Karry Ketchup.',
      ingredients: ['240 g Middagsfrikadeller (½ pose)', '330 g kold Kartoffelsalat', '20 g Karry Ketchup'],
      pantryIds: ['frikadeller', 'kartoffelsalat', 'karry-ketchup'],
      kcal: 1029,
      protein: 36,
      carbs: 65,
      fat: 69,
      category: 'frikadeller'
    },
    {
      id: 'texmex-nachos',
      name: 'Tex-Mex Okse-Nacho Bowl',
      equipment: 'Kombi',
      prepTime: 'Airfryer 8 min + Mikroovn 45 sek.',
      steps: 'Giv ½ pakke Adana Oksekebab (175 g) 8 min i airfryer v. 200°C. Læg over 100 g Tortilla Chips med 60 g revet cheddar, giv 30–45 sek. i mikroovn til osten smelter. Top med salsa og Chili Mayo.',
      ingredients: ['175 g Adana Oksekebab (½ pakke)', '100 g Tortilla Chips', '60 g revet cheddar', '75 g Taco Salsa', '25 g Chili Mayo'],
      pantryIds: ['adana-kebab', 'tortilla-chips', 'revet-cheddar', 'taco-salsa', 'chili-mayo'],
      kcal: 1300,
      protein: 50,
      carbs: 75,
      fat: 88,
      category: 'texmex'
    },
    {
      id: 'nuggets-snack',
      name: 'Kyllingenuggets Aften-Snack',
      equipment: 'Airfryer',
      prepTime: 'Airfryer · 10 min v. 200°C',
      steps: 'Smid 200 g REMA Kyllingenuggets (ca. 8–9 stk.) i airfryeren i 10 min v. 200°C. Dyppes i Kewpie Mayo/Sesam.',
      ingredients: ['200 g REMA Kyllingenuggets', '20 g Kewpie Mayo/Sesam'],
      pantryIds: ['nuggets', 'kewpie'],
      kcal: 590,
      protein: 29,
      carbs: 31,
      fat: 39,
      category: 'chicken'
    },
    {
      id: 'kyllingestrimmel-dip',
      name: 'Hurtig Kyllingestrimmel-Dip',
      equipment: 'Airfryer',
      prepTime: 'Airfryer 5 min / Mikroovn 2 min',
      steps: 'Varm 100 g kyllingestrimler i 5 min i airfryer v. 200°C (eller 2 min i mikroovn) og dyp direkte i Kewpie Mayo/Sesam.',
      ingredients: ['100 g Kyllingestrimler', '20 g Kewpie Mayo/Sesam'],
      pantryIds: ['kyllingestrimler', 'kewpie'],
      kcal: 240,
      protein: 25,
      carbs: 2,
      fat: 14,
      category: 'chicken'
    },
    {
      id: 'burger-fries',
      name: '90-Sek. Dobbelt-Burger & Fries',
      equipment: 'Kombi',
      prepTime: 'Airfryer 11 min + Mikroovn 90 sek.',
      steps: 'Start 150 g pommes frites i airfryeren (11 min v. 200°C). Når der er 2 min tilbage, giv 2-pak burgere 90 sek. i mikroovnen og kom Chili Mayo indeni.',
      ingredients: ['1 pakke 2-pak burgere', '150 g Pommes Frites', '20 g Chili Mayo'],
      pantryIds: ['burgere-2pak', 'pommes', 'chili-mayo'],
      kcal: 1102,
      protein: 40,
      carbs: 112,
      fat: 53,
      category: 'burger'
    },
    {
      id: 'panang-torpedo',
      name: 'Panang m. Torpedorejer',
      equipment: 'Kombi',
      prepTime: 'Mikroovn 6 min + Airfryer 8 min',
      steps: 'Varm 1 bakke Thaibox Panang + 100 g kyllingestrimler i mikroovnen (6 min). Giv 1 æske Torpedorejer (160 g) 8 min i airfryer v. 200°C. Top med Kewpie.',
      ingredients: ['1 bakke Thaibox Panang (350 g)', '100 g Kyllingestrimler', '160 g Torpedorejer', '20 g Kewpie Mayo/Sesam'],
      pantryIds: ['thaibox-panang', 'kyllingestrimler', 'torpedorejer', 'kewpie'],
      kcal: 1134,
      protein: 64,
      carbs: 114,
      fat: 44,
      category: 'thai'
    },
    {
      id: 'koed-lasagne',
      name: 'Opgraderet Kød-Lasagne',
      equipment: 'Mikroovn',
      prepTime: 'Mikroovn · 5–6 min v. 800W',
      steps: 'Tag folien af 1 bakke Steff Houlberg Lasagne (400 g), fordel 100 g kyllingekebab på toppen, og giv 5–6 min i mikroovnen (800W).',
      ingredients: ['1 bakke Steff Houlberg Lasagne (400 g)', '100 g Kyllingekebab'],
      pantryIds: ['lasagne', 'kyllingekebab'],
      kcal: 774,
      protein: 48,
      carbs: 53,
      fat: 40,
      category: 'lasagne'
    },
    {
      id: 'nuggets-fries',
      name: 'Kyllingenuggets & Pommes Frites',
      equipment: 'Airfryer',
      prepTime: 'Single Airfryer · 11 min v. 200°C',
      steps: 'Smid 250 g REMA Kyllingenuggets og 250 g pommes frites i airfryer-kurven sammen i 11 min v. 200°C. Server med Kewpie Mayo/Sesam.',
      ingredients: ['250 g REMA Kyllingenuggets', '250 g Pommes Frites', '25 g Kewpie Mayo/Sesam'],
      pantryIds: ['nuggets', 'pommes', 'kewpie'],
      kcal: 1110,
      protein: 42,
      carbs: 99,
      fat: 55,
      category: 'chicken'
    }
  ],

  schedule: {
    mon: [
      { uid: 'mon-1', mealId: 'skinke-toasts', eaten: false, status: 'pending' },
      { uid: 'mon-2', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' },
      { uid: 'mon-3', mealId: 'koed-lasagne', eaten: false, status: 'pending' },
      { uid: 'mon-4', mealId: 'nuggets-snack', eaten: false, status: 'pending' }
    ],
    tue: [
      { uid: 'tue-1', mealId: 'kyllinge-toasts', eaten: false, status: 'pending' },
      { uid: 'tue-2', mealId: 'burger-fries', eaten: false, status: 'pending' },
      { uid: 'tue-3', mealId: 'panang-torpedo', eaten: false, status: 'pending' },
      { uid: 'tue-4', mealId: 'kyllingestrimmel-dip', eaten: false, status: 'pending' }
    ],
    wed: [
      { uid: 'wed-1', mealId: 'big-americans-texas', eaten: false, status: 'pending' },
      { uid: 'wed-2', mealId: 'dobbelt-burger', eaten: false, status: 'pending' }
    ],
    thu: [
      { uid: 'thu-1', mealId: 'kyllinge-toasts', eaten: false, status: 'pending' },
      { uid: 'thu-2', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' },
      { uid: 'thu-3', mealId: 'texmex-nachos', eaten: false, status: 'pending' },
      { uid: 'thu-4', mealId: 'nuggets-snack', eaten: false, status: 'pending' }
    ],
    fri: [
      { uid: 'fri-1', mealId: 'skinke-toasts', eaten: false, status: 'pending' },
      { uid: 'fri-2', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' },
      { uid: 'fri-3', mealId: 'big-americans-texas', eaten: false, status: 'pending' },
      { uid: 'fri-4', mealId: 'kyllingestrimmel-dip', eaten: false, status: 'pending' }
    ],
    sat: [
      { uid: 'sat-1', mealId: 'burger-fries', eaten: false, status: 'pending' },
      { uid: 'sat-2', mealId: 'panang-torpedo', eaten: false, status: 'pending' },
      { uid: 'sat-3', mealId: 'koed-lasagne', eaten: false, status: 'pending' },
      { uid: 'sat-4', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' }
    ],
    sun: [
      { uid: 'sun-1', mealId: 'skinke-toasts', eaten: false, status: 'pending' },
      { uid: 'sun-2', mealId: 'texmex-nachos', eaten: false, status: 'pending' },
      { uid: 'sun-3', mealId: 'nuggets-fries', eaten: false, status: 'pending' },
      { uid: 'sun-4', mealId: 'frikadeller-kartoffelsalat', eaten: false, status: 'pending' }
    ]
  }
};
