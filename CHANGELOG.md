# Changelog

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.

Il formato è basato su [Keep a Changelog](https://keepachangelog.com/it/1.1.0/) e aderisce a [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.8.0] - 2026-12-15

### Added

- **Privacy Policy GDPR (`client/src/components/Footer.jsx`):** Aggiunta modale bilingue (IT/EN) accessibile con informativa su geolocalizzazione locale, assenza di cookie di profilazione e anonimizzazione IP.

### Changed

- **Native `node:sqlite` Driver (`server/db/sqliteClient.js`):** Rimossa la dipendenza esterna `@libsql/client` e migrato il backend al modulo nativo `node:sqlite` (`DatabaseSync`), eliminando i binari nativi esterni.
- **Monorepo & Backend Simplification:** Semplificati `migrate.js`, `errorHandler.js` (lookup table) e `sync/database.js`; aggiornate le dipendenze workspace con `pnpm update -r`.
- **SEO & Sitemap Optimization (`server/data/cities.json`):** Sitemap e rotte SSR ristrette ai 107 capoluoghi di provincia italiani per ridurre il carico HTTP.
- **Docker Hardening (`server/Dockerfile`, `client/Dockerfile`):** Aggiunto utente non-root `USER node`, pinnato `pnpm@11.25.0` e `--frozen-lockfile` condizionale.

### Removed

- Rimossi `server/stats-cli.js`, endpoint/file statici superflui (`.well-known/`, `llms.txt`, `ai-catalog.json`, `ard.json`) e asset immagine non referenziati.

## [1.7.1] - 2026-10-12

### Fixed

- **Cross-Service Render API Routing (`client/src/config/api.js`):** Centralizzazione della risoluzione endpoint API con fallback automatico su `https://fuelfinder-backend-sma6.onrender.com` in ambiente Render, eliminando il rewrite HTML SPA 404/200 su percorsi relativi.
- **Loader Retry Reactivity (`client/src/components/Loader.jsx`):** Aggiunto trigger reattivo `retryTrigger` per forzare la ripartenza dell'animazione al 20% e il polling attivo durante il risveglio dal cold-start.
- **Strict Content-Type Validation in SWR Fetcher:** Verifica dell'header `application/json` prima del parsing per gestire tempestivamente risposte inattese o pagine fallback.

### Security

- **Supply Chain Hardening (`shell-quote`, `source-map-js`):** Inseriti override forzati `shell-quote: '>=1.11.0'` e `source-map-js: '>=1.2.2'` in `package.json` e `pnpm-workspace.yaml`, sanando le relative vulnerabilità con audit 100% pulito.

## [1.7.0] - 2026-10-03

### Added

- **Multi-Entity Schema.org Graph (`client/index.html`):** Arricchimento dei dati strutturati con grafo multi-entità (`WebApplication`, `WebSite`, `Organization`) con loghi e metadati di attribuzione per motori di ricerca e LLM.
- **AI Search Bots & Agent Resource Discovery (`robots.txt`, `ai-catalog.json`):** Accesso consentito ai crawler AI (`GPTBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-Web`), discovery tag ARD e sfoltimento robots.txt a singolo master index `sitemap.xml`.
- **Immutable 301 Migration Cache Headers:** Intestazione `Cache-Control: public, max-age=31536000, immutable` su tutte le risposte 301 per accelerare il trasferimento di dominio su Google Search Console.

### Changed

- **Centralized Test Database Factory:** Semplificazione dei test backend e integration con il factory condiviso `tests/helpers/testDbFactory.js`.

### Security

- **Supply Chain Protection (`undici`):** Override forzato `undici: '>=8.10.2'` in `pnpm-workspace.yaml` per sanificare le vulnerabilità GHSA su tutta la dipendenza transitiva.

## [1.6.0] - 2026-09-28

### Added

- **Monorepo Workspace Architecture (`pnpm-workspace.yaml`):** Separazione fisica dell'applicazione in package isolati (`client/` per React 19 + Vite e `server/` per Express 5 + SQLite).
- **Multi-Stage Dockerization & Render Blueprint (`render.yaml`):** Containerizzazione ottimizzata con Nginx Alpine per il frontend (~25 MB) e Node 22 Alpine per il backend headless (~100 MB), configurati per deployment 100% gratuito su Render.
- **Dynamic Port & Host Binding:** Parametrizzazione completa tramite `process.env` (`CLIENT_PORT`, `SERVER_PORT`, `HOST`, `CORS_ORIGIN`).

### Changed

- **Deterministic Module Path Resolution:** Sostituzione dei percorsi fragili `process.cwd()` con `import.meta.url` / `__dirname` in tutti i moduli backend.
- **Security Hardened README Badges:** Rimozione della divulgazione esplicita dei numeri di versione dello stack tecnologico nei badge pubblici.

### Fixed

- **Identifier Collision in API Controller:** Rimossa dichiarazione duplicata di `slugify` in `server/controllers/apiController.js`.
- **Vatican City Map Marker:** Ripristinata la bandiera ufficiale animata su asta al posto dell'icona chiesa.

## [1.5.5] - 2026-09-18

### Changed

- **Commercial Brand Hierarchy Resolution:** Prioritizzazione automatica in query SQL di `bandiera` (marchio commerciale della pompa, es. *Esso*, *Eni*, *Q8*, *Pompe Bianche*) rispetto a `gestore` (ragione sociale del concessionario legale, es. *Nuova Rete S.R.L.*), garantendo piena conformità dei nomi visualizzati su mappa, tabelle ed export.
- **External Navigation GPS Origin Guard:** Disattivazione del parametro di origine nei permalink e link diretti su Google Maps / Apple Maps quando le coordinate utente coincidono con la stazione di destinazione (`userPos.type === 'station'`), consentendo all'app di navigazione di acquisire nativamente il GPS reale del dispositivo.

### Fixed

- **Identical Origin/Destination Directions Error:** Risolto l'errore *"Spiacenti, non siamo riusciti a calcolare le indicazioni stradali"* su Google Maps e azzerato il routing OSRM a distanza zero.

## [1.5.4] - 2026-09-18

### Added

- **OSRM Graceful Fallback (CODE-01):** Timeout deterministico di 3.5s sulla chiamata OSRM con fallback istantaneo a percorso geodetico retta (Haversine) contrassegnato con `isFallback: true` per garantire continuità di visualizzazione e zero blocchi dell'interfaccia.
- **RouteLayer Memoization & Static GeoJSON Styles (CODE-02):** Estrazione del subcomponente memoizzato `<RouteLayer>` in `MapArea.jsx` con stili GeoJSON immutabili ed evidenziazione tratteggiata per le geometrie di fallback, ottimizzando i frame rate di rendering su Leaflet.
- **Bounded Sitemap Cache (CODE-03):** Dimensione massima delimitata a 10 host con sfratto FIFO/LRU in `sitemapService.js` per contenere il footprint di memoria del processo server.

### Changed

- **Refined Test Suite Harness:** Consolidamento e ottimizzazione della test suite con copertura al 100% su tutte le metriche (Linee, Funzioni, Istruzioni e Rami).

### Fixed

- **CodeQL Incomplete URL Sanitization:** Sostituzione dei controlli `url.includes()` con `url.startsWith()` per gli endpoint OSRM nei mock di navigazione e introduzione della regola statica preventiva `SEC-007` in `scripts/security-audit.js`.

## [1.5.3] - 2026-09-18

### Added

- **Dynamic Active Station Sitemap Pruning:** Sfoltimento automatico delle sitemap che include solo i comuni e carburanti con distributori attivi ($>0$), abbattendo le URL da 110.000 a ~18.000 ad alta qualità.
- **Thin Content Protection:** Direttiva automatica `<meta name="robots" content="noindex, follow">` per pagine comunali prive di distributori per preservare il Crawl Budget.
- **Server Keep-Alive Heartbeat:** Meccanismo periodico anti-sleep e pre-riscaldamento sitemap all'avvio per eliminare timeout 504 su Render.
- **Security Audit Rule SEC-006:** Aggiunta regola per rilevamento statico di unvalidated open redirect in `scripts/security-audit.js`.

### Changed

- **Anti-Cloaking Markup:** Sostituzione dei link nascosti `display:none` con container `<nav>` semantici e visibili nella pagina Esplora SSR.
- **Canonical Routing Badges & Tech Stack:** Aggiornamento approfondito di `README.md` e `public/llms.txt` con versioni specifiche dei framework e badge di certificazione.

### Fixed

- **Trailing Slash 301 Normalization:** Redirect deterministico automatico per le varianti con slash finale, eliminando gli avvisi di canonical duplicate in Google Search Console.
- **Shareable URL Canonicalization:** Auto-slugificazione dei toponimi e traduzione bilingue automatica dei carburanti per i link condivisibili delle schede distributore (`routes.js`).
- **Open Redirect Mitigation (Security):** Validazione regex perimetrale su route relative e sanitizzazione query params in `seoRedirect.js` per risolvere l'avviso di sicurezza CodeQL.

## [1.5.2] - 2026-09-18

### Added

- **Pre-Indexed Map Lookups:** Mappa `citySlugMap` pre-calcolata per risoluzione $O(1)$ dei comuni su rotte API e SSR.
- **Release Manager Agent:** Ruolo specializzato per la gestione del ciclo di release e documentazione SemVer.
- **Full Metric 100% Coverage:** Copertura al 100.0% su Linee, Funzioni, Istruzioni e Rami per tutti i moduli.

### Changed

- **Service Worker Cache Throttling:** Algoritmo LRU con throttling per il trim della cache dei tile geografici in `sw.js`.
- **MIMIT Ingestion Stream:** Ottimizzazione consumo heap durante l'ingestione massiva dei dati carburante MIMIT.

### Fixed

- **OSRM Fetch Race Condition:** Implementato `AbortController` in `StationsContext.jsx` per annullare le richieste di rotta obsolete.
- **Debounce Timer Leak:** Aggiunto hook di cleanup al dismount del componente `LocationInput.jsx`.
- **SSR Redirection Edge Cases:** Risolta gestione degli slug con fallback deterministico.

## [1.5.1] - 2026-09-15

### Added

- **WebMCP Integration:** Servizio client e bridge MCP per querying stazioni e prezzi in tempo reale.
- **Modern Compression:** Middleware con supporto nativo Zstandard, Brotli e Gzip.

### Fixed

- **Geospatial Distance Queries:** Correzione formula Haversine e filtri per raggio geografico.

## [1.5.0] - 2026-09-10

### Added

- **Server-Side Rendering (SSR):** Motore SSR multilingua con supporto `/it/` ed `/en/` e metadati OpenGraph dinamici.
- **Dynamic Sitemaps:** Generazione sitemap XML suddivise per regione e toponimo con indicizzazione SEO.
