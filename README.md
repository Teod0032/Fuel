# FUEL — Madplan, Rotation & Lager (PWA)

En letvægts, offline-først webapp bygget til **GitHub Pages** og **installation på Android (Chrome)**.

## Funktioner
- **Plan (Næste måltid):** Viser automatisk dagens næste uafkrydsede måltid øverst med foto, airfryer-/mikroovnstid, ingredienser, lagerstatus og live makro-bar (kcal + protein).
- **Rotation:** Tilføj, rediger, slet og upload egne billeder til dine retter (billeder komprimeres automatisk og gemmes lokalt i IndexedDB).
- **På lager:** Hurtige `+`/`−` knapper opdelt i Frost, Køl, Kolonial & Non-food. Tomme varer kan sendes direkte til indkøb med 1 klik.
- **Mangler / Indkøb:** Opdelt efter butik (REMA 1000 & MENY / Føtex) med prisestimat, automatisk tjek af ugens mangler og 1-kliks "Læg købte varer på lager".
- **Backup:** Eksportér og importér alt (inkl. fotos) som én JSON-fil under Indstillinger.

## Sådan hoster du på GitHub Pages (2 minutter)
1. Opret et nyt **Public** repository på GitHub (fx `fuel-madplan`).
2. Upload alle filerne fra denne mappe (`index.html`, `styles.css`, `app.js`, `data.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`) direkte i roden af repository'et.
3. Gå til **Settings → Pages** → under *Build and deployment* vælg **Deploy from a branch** → vælg `main` og `/ (root)` → klik **Save**.
4. Efter ca. 1 minut er appen live på `https://<dit-brugernavn>.github.io/<repo-navn>/`.

## Sådan installerer du på Android
1. Åbn din GitHub Pages URL i **Chrome** på Android.
2. Tryk på **Installer**-knappen i toppen af appen (eller tryk på `⋮` i Chrome → **Tilføj til startskærm** / **Installer app**).
3. Nu ligger **FUEL** som en rigtig app på startskærmen i fuld skærm og virker også offline.
