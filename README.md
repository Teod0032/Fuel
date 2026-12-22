# FUEL v3 — Enkel 3-Meal Madplan (PWA)

## Nyheder i v3
- **3 måltider om dagen:** Hver dag (man–søn) rammer **2.840–3.000 kcal** og **153–176 g protein** i 3 solide måltider (snit: 2.934 kcal / 163 g protein).
- **Vågen-før-første-meal flow:** Tryk **"Jeg er vågen nu"** om morgenen → 1. måltid planlægges automatisk **2 timer senere** (kan ændres i Indstillinger), og måltid 2 og 3 med dit valgte interval (standard 4 timer).
- **Fiksede notifikationer:**
  - Rettet async toggle-fejl og Android Chrome `ServiceWorkerRegistration.showNotification()`-levering.
  - Drift-sikker 10-sekunders tjekker + Service Worker-synkronisering + handlingsknap (*"✓ Marker spist"*) direkte på notifikationen.
  - Valgfri **ntfy.sh**-integration i Indstillinger for 100% garanterede baggrunds-push på Android (selv når Chrome er helt lukket), samt `.ics`-eksport til kalender.
- **Forsimplet, roligt UI:** Ét samlet kort til nedtælling, tidslinje og makroer, fokuseret "Næste måltid"-kort og ryddelig 3-måltiders liste med `⋯`-menu.

## Opdatering på GitHub Pages
1. Pak `fuel-madplan-pwa-v3.zip` ud.
2. Upload alle 9 filer til dit GitHub-repository (overskriv de gamle) → **Commit changes**.
3. Vent 30–60 sek. og åbn appen på telefonen → tryk **Opdater nu** i banneret (eller *Indstillinger → Opdater app-cache*). Dine lagerantal og uploadede billeder bevares automatisk.
