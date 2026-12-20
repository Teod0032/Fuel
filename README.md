# FUEL v2 — Madplan, Timeline & Lager (PWA)

En hurtig, offline-først webapp til **GitHub Pages** og **installation på Android (Chrome)**.

## Nyheder i v2
- **Dynamisk måltids-timeline:** Starter automatisk ud fra tidspunktet for dit første måltid (eller manuel starttid) og planlægger resten af dagen med dit valgte interval (standard **4 timer**, kan ændres i Indstillinger).
- **Visuel nedtælling til næste måltid:** Live progress-ring, afstandslinje og horisontal tidslinje med alle dagens måltider.
- **Notifikationer:** Browser-/PWA-notifikationer (inkl. "10 min før" til airfryeren + test-knap og eksport til Android Kalender `.ics`).
- **Skip meal-flow:** Vælg om du spiste noget tilsvarende (fylder makroerne op) eller sprang helt over (fjerner måltidet uden at tilføje makroer).
- **Light & Dark mode:** Følger automatisk systemtemaet (`System`), med hurtigt skift til `Lys` eller `Mørk` i topbaren og under Indstillinger.
- **Hurtige opdateringer:** Network-first Service Worker (`fuel-pwa-v2`) + opdateringsbanner og "Ryd app-cache"-knap, som bevarer alle dine gemte data og fotos.

## Sådan opdaterer du din eksisterende GitHub Pages app
1. Pak `fuel-madplan-pwa-v2.zip` ud.
2. Gå ind i dit GitHub-repository → klik **Add file → Upload files** → træk alle 9 filer ind (overskriver de gamle filer) → klik **Commit changes**.
3. Vent ca. 30–60 sekunder på GitHub Pages build. Åbn appen på telefonen: første eller andet reload henter automatisk v2 (eller tryk på det grønne **Opdater nu**-banner). Dine gemte data og billeder bevares 100%.
