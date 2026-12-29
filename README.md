# Genealogical Index

A searchable web application for genealogical data with a PostgreSQL database, Python FastAPI backend, and a vanilla JavaScript frontend. Designed as a monorepo that supports multiple country installations sharing the same core code but with per-site branding, translations, and configuration.

## List of Genealogical Index sites

- [indeks.rodoslovje.si](https://indeks.rodoslovje.si) - run by [Slovensko rodoslovno društvo](https://rodoslovje.si/)
- [indeks.rodoslovlje.hr](https://indeks.rodoslovlje.hr) - run by [Hrvatsko rodoslovno društvo "Pavao Ritter Vitezović"](https://rodoslovlje.hr/)

## Architecture

| Layer            | Technology                                      |
| ---------------- | ----------------------------------------------- |
| Database         | PostgreSQL 16 (with `pg_trgm` for fuzzy search) |
| Backend API      | Python 3.11 / FastAPI / Uvicorn                 |
| Frontend         | Vanilla JS / HTML / CSS (Vite build)            |
| Reverse proxy    | Caddy 2                                         |
| Containerisation | Docker & Docker Compose                         |

```
Internet → Caddy → /          → static files (site dist/)
                 → api.domain → Docker: sgi_api (FastAPI :8000)
                                        ↕
                                Docker: sgi_postgres (:5432)
```

---

## Repository Layout

```
core/
  web/          # Shared frontend (JS / HTML / CSS) — imports @site-config
  backend/      # Shared FastAPI application
    migrations/ # Numbered DB migrations + runbook
  tools/        # Shared JSON import scripts
  tests/        # Source checks: python3 core/tests/test_*.py
sites/
  slo/          # Slovenia installation
    web/
      site.config.js   # Branding, languages, intro texts, API host
      public/          # Logo, favicons
    vite.config.js     # Sets root=core/web, resolves @site-config alias
    package.json       # name: "slo-index"
    docker-compose.yml
    .env.example
    caddy/
data/             # Gitignored — raw GEDCOM files and extracted JSON
```

### Adding a new country installation

1. Copy `sites/slo/` to e.g. `sites/cro/`.
2. Edit `sites/cro/web/site.config.js` — set logo, links, languages, intro texts, API host.
3. Replace assets in `sites/cro/web/public/`.
4. Edit `sites/cro/package.json` — set a unique `name` (e.g. `"cro-index"`).
5. Add workspace scripts to the root `package.json`:
   ```json
   "dev:cro": "npm run dev --workspace=sites/cro",
   "build:cro": "npm run build --workspace=sites/cro"
   ```
6. Set up a `docker-compose.yml` and `.env` in `sites/cro/` pointing to the new server's data directory and API host.

---

## Prerequisites

### Local development machine

**Windows**

| Tool              | Install                                                                                                | Notes                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Git               | [GitHub Desktop](https://desktop.github.com) _(recommended)_ or [Git for Windows](https://git-scm.com) | GitHub Desktop bundles Git and makes `git` available system-wide in PowerShell/Command Prompt; **Git for Windows also installs Git Bash**, which supports `python3`, `mkdir -p`, and most bash commands used in this guide |
| Node.js LTS + npm | [nodejs.org](https://nodejs.org)                                                                       | Use the Windows installer; npm is included                                                                                                                                                                                 |
| Python 3.11+      | [python.org/downloads](https://www.python.org/downloads/)                                              | Required for data processing (sections 1.1–1.2); tick **"Add Python to PATH"** during install; after install `python` and `pip` are available in PowerShell                                                                |
| Docker Desktop    | [docker.com/products/docker-desktop](https://docker.com/products/docker-desktop)                       | Enable the WSL2 backend during setup; required only to run the backend stack locally                                                                                                                                       |
| Text editor       | [VS Code](https://code.visualstudio.com) _(recommended)_                                               |                                                                                                                                                                                                                            |

**macOS**

| Tool              | Install                                                                          | Notes                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Git               | Pre-installed                                                                    | Xcode Command Line Tools are prompted automatically on first `git` use; GitHub Desktop is an optional GUI |
| Node.js LTS + npm | [nodejs.org](https://nodejs.org) or `brew install node`                          | npm is included                                                                                           |
| Docker Desktop    | [docker.com/products/docker-desktop](https://docker.com/products/docker-desktop) | Required only to run the backend stack locally                                                            |

**Linux (local dev)**

| Tool                    | Install                                                                                                 | Notes                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Git                     | `sudo apt install git`                                                                                  |                                                |
| Node.js LTS + npm       | [NodeSource instructions](https://github.com/nodesource/distributions) or `sudo apt install nodejs npm` |                                                |
| Docker Engine + Compose | [docs.docker.com/engine/install](https://docs.docker.com/engine/install/ubuntu/)                        | Required only to run the backend stack locally |

---

### Server (Ubuntu Linux)

| Tool                                 | Notes                                                  |
| ------------------------------------ | ------------------------------------------------------ |
| Docker Engine + Docker Compose v2    | Runs the PostgreSQL and FastAPI containers             |
| Caddy 2                              | Reverse proxy and TLS termination                      |
| _(Node.js not needed on the server)_ | Frontend is built locally and deployed as static files |

---

### GEDCOM data tools (optional, local)

[ged-tools](https://github.com/rodoslovje/ged-tools) is a Python 3 project used for GEDCOM cleanup and JSON extraction. It can run on any OS where Python 3.11+ is available, or directly on the server.

**Windows users:** run all commands in **Git Bash** (installed with Git for Windows) — it supports `python3`, `source`, `mkdir -p`, and the other bash syntax used below. PowerShell alternatives are noted where they differ.

---

## 1. Data Extraction (Run Locally)

### 1.1 GEDCOM Cleanup (Recommended)

Before importing, GEDCOM files should be stripped of living persons and persons who died within the last 20 years to protect privacy.

Use [ged-tools](https://github.com/rodoslovje/ged-tools), which includes a `index_cleanup_sgi` preset with SGI-specific rules.

```bash
# Clone and set up ged-tools (one-time)
git clone https://github.com/rodoslovje/ged-tools.git
cd ged-tools
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

> **Windows (Git Bash):** the commands above work as-is in Git Bash.
> **Windows (PowerShell):** use `python` instead of `python3`, and activate the venv with `.venv\Scripts\Activate.ps1`. If script execution is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once first.
>
> ```powershell
> git clone https://github.com/rodoslovje/ged-tools.git
> cd ged-tools
> python -m venv .venv
> .venv\Scripts\Activate.ps1
> pip install -r requirements.txt
> ```

The `data/` directory is gitignored. Create it manually with the following layout:

```
data/
├── input/       # Raw .ged files as received from contributors
├── filtered/    # Cleaned .ged files after privacy filtering (see step 1.1)
└── output/      # JSON files extracted for DB import + metadata.json
```

```bash
mkdir -p data/input data/filtered data/output
```

> **Windows (PowerShell):** `mkdir data\input, data\filtered, data\output`

Run the cleanup for all files in the input folder:

```bash
# From inside the ged-tools directory (venv must be active)
python tools/gedcom-cleaner.py --input-dir data/input --output-dir data/filtered --preset index_cleanup_sgi
```

> **Windows (Git Bash):** use the same command; paths like `C:\Users\you\...` are written as `/c/Users/you/...` in Git Bash.
> **Windows (PowerShell):** replace `python3` with `python` and use backslash paths:
>
> ```powershell
> python tools\gedcom-cleaner.py --input-dir data\input --output-dir data\filtered --preset index_cleanup_sgi
> ```

The script runs in update mode by default — it skips files that are already up-to-date. The cleaned files in `data/filtered/` are then ready for JSON extraction.

> The `index_cleanup_sgi` preset: standardises dates and places, removes records with no valid names, and anonymises persons likely still living (within 100 years of birth) or who died within the last 20 years.

### 1.2 JSON Extraction

Extract JSON records from the cleaned GEDCOM files into the format required for DB import.

The extraction script has moved to [ged-tools](https://github.com/rodoslovje/ged-tools) — the same repo used for cleanup in step 1.1. If you have already cloned and set up ged-tools, no additional setup is needed.

1. Place cleaned `.ged` files in `data/filtered/` (either copied manually or produced by step 1.1).
2. Run the extraction script from inside the ged-tools directory:

   ```bash
   # From inside the ged-tools directory (venv already active from step 1.1)
   python tools/gedcom-to-json.py --mode update
   ```

   > **Windows (PowerShell):** use the full Windows path, e.g. `--data-dir C:\path\to\genealogical-index\data`

   Output JSON files and `metadata.json` are written to `data/output/`.

   **Arguments:**
   - `--mode update` _(default)_ — skips files already up-to-date
   - `--mode full` — reprocesses all files

### 1.3 Sync to server

```bash
rsync -avz --delete data/output/ user@server.com:/var/sgi/genealogical-index/data/
```

> **Windows:** `rsync` is not built into Windows. Choose one of:
>
> | Option                                | How                                                                                                                                                           |
> | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
> | **Git Bash** _(recommended)_          | Git Bash does not ship `rsync` by default. Install it via [MSYS2](https://www.msys2.org): `pacman -S rsync`, then run the command above in the MSYS2 terminal |
> | **WSL (Windows Subsystem for Linux)** | Install WSL (`wsl --install` in PowerShell), then run the rsync command inside WSL using Linux-style paths                                                    |
> | **WinSCP** _(GUI alternative)_        | Use the [WinSCP](https://winscp.net) "Keep remote directory up to date" feature to mirror `data\output\` to the server                                        |

---

## 2. Server Setup

### 2.1 Create the shared Docker network

Caddy (running on the host or in its own container) and the app containers communicate over a shared Docker network called `caddy_net`.

```bash
docker network create caddy_net
```

> If you already have a Caddy container on `caddy_net`, skip this step.

### 2.2 Configure environment variables

Copy the example file and fill in your values (from the site directory, e.g. `sites/slo/`):

```bash
cp sites/slo/.env.example sites/slo/.env
```

Edit `.env`:

```env
# PostgreSQL credentials
POSTGRES_DB=sgi_db
POSTGRES_USER=sgi_user
POSTGRES_PASSWORD=a_strong_password_here
POSTGRES_HOST=db

# API hostname (without https://) — must match your Caddy config
API_HOST=api.yourdomain.com
```

### 2.3 Build and start the backend containers

```bash
cd sites/slo
docker compose up -d --build
```

This starts two containers:

- `sgi_postgres` — PostgreSQL database (data persisted in `postgres_data` Docker volume)
- `sgi_api` — FastAPI application on internal port 8000

Verify they are running:

```bash
docker compose ps
```

### 2.4 Import data into PostgreSQL

With the containers running, load the extracted JSON data:

```bash
docker compose exec api python tools/import_to_db.py --mode update
```

**Arguments:**

| Flag                        | Description                                                |
| --------------------------- | ---------------------------------------------------------- |
| `--mode update` _(default)_ | Only reimports contributors whose source data has changed  |
| `--mode full`               | Reimports all contributors regardless of modification time |
| `--drop-tables`             | Drops and recreates all tables first (full rebuild)        |
| `--force-births`            | Forces reimport of birth records for all contributors      |
| `--force-families`          | Forces reimport of family records for all contributors     |
| `--force-deaths`            | Forces reimport of death records for all contributors      |
| `--workers N`               | Number of parallel workers for auto-matching (default: 4)  |
| `--skip-matches`            | Skips the automatic match computation after import         |
| `-d, --detach`              | Runs the automatic match computation in the background     |

By default, the import script **automatically triggers match computation** for any updated contributors. Their pairs are queued together with each contributor's import, so with `--skip-matches` they wait in the queue: run them later with `trigger_matches.py --resume` (see §2.5). A contributor whose data file is missing is left as it was (nothing deleted), and the import ends with exit code 1 listing it.

---

### 2.5 Compute cross-contributor matches

Match computation finds records from different contributors that likely refer to the same person or family. It runs as a separate step so the site stays fully usable during long re-computation runs.

#### How it works

Matching is done at the contributor-pair level. For N contributors, there are N×(N−1)/2 unique pairs. Each pair job:

1. Compares contributor A's records against contributor B's records using PostgreSQL trigram similarity (`pg_trgm`).
2. Filters candidates by year proximity (±5 years) before the expensive trigram join — this uses the `birth_year` / `marriage_year` / `death_year` integer columns.
3. Scores each candidate pair on surname, name, place, and year similarity.
4. Stores matches above the confidence threshold in both directions (A→B and B→A) so the API can query from either perspective.

Birth, family, and death queries for each pair run in parallel. Multiple pair jobs run concurrently across worker processes.

#### Confidence formula

| Field              | Weight |
| ------------------ | ------ |
| Surname similarity | 35%    |
| Name similarity    | 30%    |
| Place similarity   | 15%    |
| Year proximity     | 20%    |

Place and year fall back to a neutral 0.5 weight when data is missing on either side. 100% confidence requires all four fields to be exact-string matches.

**Default thresholds** (tunable in `core/tools/compute_matches.py`):

| Constant         | Default | Description                                           |
| ---------------- | ------- | ----------------------------------------------------- |
| `CONFIDENCE_MIN` | `0.80`  | Minimum score to store a match                        |
| `TRGM_THRESHOLD` | `0.72`  | pg_trgm similarity threshold for candidate generation |
| `YEAR_TOLERANCE` | `5`     | Maximum year difference still considered a candidate  |

#### Running matches

**First run or full rebuild — old results remain visible until each pair is replaced:**

```bash
docker compose exec api python tools/trigger_matches.py --all
```

**Full rebuild with old results dropped immediately (site shows no matches during the run):**

```bash
docker compose exec api python tools/trigger_matches.py --all --drop-all
```

**Recompute matches for one or more contributors after their data changed:**

```bash
docker compose exec api python tools/trigger_matches.py --contributor "Novak"
docker compose exec api python tools/trigger_matches.py --contributor "Novak" --contributor "Horvat"
```

This queues all pairs that involve the named contributor(s) so every affected match is refreshed.

**Control parallelism** (default: 2 workers):

```bash
docker compose exec api python tools/trigger_matches.py --all --workers 4
```

Each worker claims pair jobs independently. More workers help when the DB server has spare CPU cores. Note that each worker also spawns up to 3 internal PostgreSQL parallel workers (`PG_PARALLEL_WORKERS` in `compute_matches.py`), so set `--workers` conservatively relative to available CPU.

**Run in background:**

Add the `-d` or `--detach` flag to any command that starts the workers (e.g. `--all`, `--resume`) to run the computation in the background and exit immediately.

```bash
docker compose exec api python tools/trigger_matches.py --all -d
```

**Monitor progress:**

```bash
# Show pending / running / done counts
docker compose exec api python tools/trigger_matches.py

# Stream the live log (if running in background)
docker compose exec api tail -f data/output/compute_matches.log
```

**Stop a running computation:**

```bash
docker compose exec api python tools/trigger_matches.py --stop
```

Marks all pending and running jobs as stopped and cancels their active PostgreSQL queries. Workers exit cleanly after their current pair finishes.

**Resume a stopped computation or retry failed jobs:**

```bash
docker compose exec api python tools/trigger_matches.py --resume
```

**Discard all jobs from the queue without running:**

```bash
docker compose exec api python tools/trigger_matches.py --clear
```

#### Precision gates

After scoring, person pairs at or above `CONFIDENCE_MIN` pass a set of gates in `compute_matches.py` before being stored: a birth or death year known on both sides must fit its tolerance (previously either one fitting was enough), differing day-precise dates reject unless a spouse agrees, sex conflicts, contradicting parents, placeholder "NN" names, same-name father/son pairs and child-death-vs-married pairs reject, cemetery indexes (`-geneanet`) must agree exactly on years, register indexes (`-matricula`) are matched on birth surname and both parents, at least one corroborating field must actually agree (two for common surnames), and a record keeps only its best partner (and near-ties) inside each other tree. Thresholds live in the "precision gates" constants block. Family pairs are not gated. The rules were tuned on hand-labelled samples with `audit_matches.py` (below), which reports how many stored pairs each gate would still remove — after a full recompute those counts should be near zero.

#### Auditing match quality

`audit_matches.py` evaluates candidate precision rules (sex mismatch, contradicting parents or birth place, one-to-one pruning, "evidence must agree", a lower missing-field credit) against the stored `matches` table without recomputing anything — it only creates session-local temp tables, so it is safe to run on a live site.

```bash
docker compose exec api python tools/audit_matches.py                 # report + 200-row sample
docker compose exec api python tools/audit_matches.py --sample 400 --band 0.80 0.90
```

The report lists how many match pairs each rule would remove, the confidence distribution before and after, how many *agreeing* fields matches carry per confidence band, and fan-out (how many partners one record has inside a single other tree). The CSV sample in `data/output/match_audit_sample.csv` is half matches the rules keep, half they would drop; fill the `label` column with `same` / `different` / `unsure` and summarise with:

```bash
docker compose exec api python tools/audit_matches.py --score data/output/match_audit_sample.csv
```

Thresholds live at the top of the script (`CONTRADICT`, `AGREE`, `ONE2ONE_SLACK`, `NEUTRAL_NEW`, ...).

#### Performance notes

- For 262 contributors and 3 M records, a full `--all` run takes several hours with 2 workers.
- Year columns (`birth_year`, `marriage_year`, `death_year`) must be populated for the year pre-filter to be effective. They are filled automatically during import. If you added the year columns after data was already imported, the first `trigger_matches.py` run back-fills them automatically before processing starts (one-time cost, logged as `Back-filling birth_year for X rows`).
- The first `--all` run also runs `ANALYZE` on the three record tables so the query planner has accurate statistics for the trigram and B-tree indexes.

### 2.6 Statistics history

The `contributors` table only holds the current state, so the index's growth is recorded in `stats_snapshots`: one row per contributor per day with its persons / families / links counts, its number of matched persons and the contributors it matches. A snapshot always covers every contributor, so the state on any date is the latest snapshot on or before it. Snapshots are taken automatically, so nothing needs scheduling:

- `import_to_db.py` takes one after an import that changed something, and on its first run against a database that has none (the baseline);
- `compute_matches.py` takes one when a match run finishes, which also records the match counts. While match jobs are still pending, a snapshot carries each contributor's previous match counts forward instead.

A later snapshot on the same day replaces the earlier one. `import_to_db.py --drop-tables` leaves the table alone, since the history can't be rebuilt from the data.

**Renames.** A renamed contributor keeps its history under the new name. When a snapshot finds a contributor gone since the previous snapshot and a new one arrived, `contributor_renames.py` treats them as one source if they are of the same kind (tree, `-matricula`, …) and share the same `last_modified`, the same name apart from accents and case, or the same persons and families counts. The pair must also be unambiguous both ways: Matricula indexes often share a `last_modified`. The old name's rows then move to the new name. For a rename the detection misses:

```bash
docker compose exec api python tools/stats_snapshot.py --rename OLD NEW
```

```bash
docker compose exec api python tools/stats_snapshot.py          # take one now
docker compose exec api python tools/stats_snapshot.py --list   # list them
```

**Backfill from the data repo's git history.** `backfill_stats_history.py` rebuilds one snapshot per day from the commits of `output/metadata.json` (match counts can't be backfilled). Run it locally with ged-tools' Python. A tree's counts are tied to its GEDCOM version (`last_modified`), so changes in ged-tools' filtering don't read as growth. Indexes keep each commit's counts, because their `last_modified` is not the date of their content. A tree's history is also capped by its later counts (no day shows more than a later day): the privacy filtering became stricter during 2026, and earlier conversions counted living persons the later ones leave out. Entries in the older metadata format are re-converted from the committed input GEDCOM, and renames are followed the same way as above (`--rename OLD=NEW` for misses). Then load the CSV on the server. A load replaces the snapshots of every date in the file:

```bash
~/Work/rod/ged-tools/.venv/bin/python core/tools/backfill_stats_history.py \
    --data-repo ~/Work/srd/srd-indeks --ged-tools ~/Work/rod/ged-tools \
    --until 2026-12-27 --out stats-history.csv
# copy it into the server's data/ directory, then:
docker compose exec api python tools/stats_snapshot.py --load data/stats-history.csv
```

**Where it is shown.** The history feeds three API endpoints, all public:

- `GET /api/contributors/{name}/history` gives a contributor's own growth, shown on its page.
- `GET /api/stats/overview` covers the whole index since the history began and the current year so far (`current`, from the last snapshot of the previous year; on 1 January it starts again and the finished year moves into its review). It feeds the Statistics page (`?t=stats`) and lists in `review_years` the years that have a review.
- `GET /api/stats/year/{year}` is the year in review (`?t=stats&y=2026`): what changed between the last snapshot of the previous year and the last one of `year`. It is counted from the first snapshot when the history starts during the year (`partial`).

  A year gets a review only once it is over: until 1 January the endpoint answers 404 and nothing links to it. Adding `?preview=1` (`?t=stats&y=2026&preview=1` in the app) shows a running year up to its latest snapshot, for checking before it goes public.

  Nothing is frozen: past snapshots don't change, so a past year's numbers stay the same, except that a later rename moves a source's history to its new name.

---

## 3. Caddy Setup (Docker)

Caddy runs as a Docker container on the same `caddy_net` network as the app. It handles TLS automatically and resolves backend containers by name. A `conf.d/` folder pattern lets each service ship its own `.caddyfile` snippet that Caddy imports on startup.

### 3.1 Server directory layout

This repository ships ready-made Caddy config files in `sites/slo/caddy/`:

```
caddy/
├── docker-compose.yml   # Caddy container definition
├── Caddyfile            # Root config — imports conf.d/
├── conf.d/              # Per-service snippets — one .caddyfile per project
│   └── sgi.caddyfile    # This project's site block
```

Copy the `caddy/` directory and subfolders to your server once (shared by all services):

```bash
scp -r sites/slo/caddy/ user@yourserver:/var/caddy
```

### 3.2 Root Caddyfile

`caddy/Caddyfile` imports all snippets from `conf.d/` automatically. No edits needed when adding new services — just drop a file in `conf.d/` and reload.

### 3.3 Caddy docker-compose.yml

`caddy/docker-compose.yml` defines the Caddy container. Key points:

- Ports 80/443 exposed to the internet
- `conf.d/` bind-mounted read-only — edit files on the host, reload Caddy to apply
- TLS certificate data stored in a named Docker volume (`caddy_data`) so certs survive container restarts
- `/var/www` bind-mounted read-only for static sites

Start Caddy:

```bash
cd /var/caddy
docker compose up -d
```

### 3.4 Per-service snippet (this project)

This repository ships a ready-made snippet at `caddy/sgi.caddyfile`. Copy it to the server and customise the domain names:

```bash
scp sites/slo/caddy/sgi.caddyfile user@yourserver:/srv/caddy/conf.d/sgi.caddyfile
```

Edit the copy on the server — replace `yourdomain.com` and `api.yourdomain.com`:

```caddyfile
# Frontend — serves the built Vite app
yourdomain.com {
    root * /var/www/sgi
    file_server
    try_files {path} /index.html
    encode gzip
}

# Backend API — reverse proxy to the Docker container
api.yourdomain.com {
    reverse_proxy sgi_api:8000
    encode gzip
}
```

> Caddy resolves `sgi_api` by container name because both the Caddy container and the app containers are on `caddy_net`.

> TLS certificates are obtained from Let's Encrypt automatically — no extra configuration needed.

### 3.5 Reload Caddy after config changes

```bash
docker exec caddy caddy reload --config /etc/caddy/Caddyfile

# Validate before reloading:
docker exec caddy caddy validate --config /etc/caddy/Caddyfile && \
  docker exec caddy caddy reload --config /etc/caddy/Caddyfile
```

### 3.6 Adding another service later

1. Drop a new `myservice.caddyfile` into `/var/caddy/conf.d/`.
2. Reload Caddy (step 3.5). No changes to the root `Caddyfile` or Caddy container needed.

---

## 4. Frontend Build and Deployment

### 4.1 Configure the API host

The frontend reads the API host from the `apiHost` field in `sites/slo/web/site.config.js`. Edit that field directly before building.

### 4.2 Install dependencies

```bash
npm install
```

### 4.3 Build

```bash
# Slovenia
npm run build:slo
```

Each site builds a single `sites/<name>/dist/` bundle. Premium features (the ancestor / descendant tree views and cross-contributor matches) are not stripped at build time — they are gated **at runtime by login**, so the same bundle serves logged-out and logged-in users. See [§7 Authentication](#7-authentication-optional). A site with no `authUrl` configured (cro, test) leaves those features open to everyone.

### 4.4 Deploy to the server

Copy the built `dist/` to the directory Caddy serves:

```bash
# Slovenia
ssh user@yourserver "mkdir -p /var/www/sites/sgi"
rsync -avz --delete sites/slo/dist/ user@yourserver:/var/www/sites/sgi/

# Croatia
ssh user@yourserver "mkdir -p /var/www/sites/cgi"
rsync -avz --delete sites/cro/dist/ user@yourserver:/var/www/sites/cgi/
```

No Caddy reload is needed — Caddy serves files directly from disk.

---

## 5. Updating

### Backend code change

```bash
cd sites/slo
docker compose up -d --build api
```

If the change brings a new file in `core/backend/migrations/`, run it as its runbook section in [`migrations/README.md`](core/backend/migrations/README.md) says (usually before restarting the API), then the duplicate-index check from the same file. Before committing a schema change, `python3 core/tests/test_schema_sync.py` checks that the migrations and `import_to_db.py` agree.

### Data update (new GEDCOM files)

```bash
# 1. locally — clean raw GEDCOM files (remove living persons / recent deaths)
#    see Section 1.1 for ged-tools setup; run from inside the ged-tools directory
python tools/gedcom-cleaner.py \
  --input-dir /path/to/srd-slo-index/data/input \
  --output-dir /path/to/srd-slo-index/data/filtered \
  --preset index_cleanup_sgi

# 2. locally — re-extract JSON from cleaned files (run from inside ged-tools directory)
python tools/gedcom-to-json.py --mode update

# 3. copy data/output/ to server (Windows: see Section 1.3 for rsync alternatives)
rsync -avz --delete data/output user@yourserver:/var/sgi/genealogical-index/data/

# 4. on server — reimport changed contributors
#    (Matches for updated contributors are automatically computed at the end of the import)
cd sites/slo
docker compose exec api python tools/import_to_db.py --mode update

# 5. on server — manually recompute matches (only needed if you used --skip-matches or changed thresholds)
# docker compose exec api python tools/trigger_matches.py --all
```

### Frontend change

```bash
npm run build:slo
rsync -avz --delete sites/slo/dist/ user@yourserver:/var/www/sites/sgi/
```

For other sites, swap in the matching build script and target directory:

```bash
npm run build:cro
rsync -avz --delete sites/cro/dist/ user@yourserver:/var/www/sites/cgi/
```

---

## 6. Local Development

Start the Vite dev server (accessible on the local network):

```bash
npm run dev:slo
```

The dev server runs on port 1995 and hot-reloads on file changes in both `core/web/` and `sites/slo/web/`.

Preview the production build locally:

```bash
npm run build:slo && npm run preview:slo
```

---

## 7. Authentication (Optional)

The tree-walking endpoints — `/api/ancestors`, `/api/descendants`, `/api/persons/{id}/ancestors`, `/api/persons/{id}/descendants`, and `/api/contributors/{name}/matches/{other}` — can be gated behind a JWT issued by a WordPress site running the [JWT Authentication for WP REST API](https://wordpress.org/plugins/jwt-authentication-for-wp-rest-api/) plugin. Auth is **opt-in per site**:

- When `JWT_SECRET` is unset on the API backend, the endpoints are public (default).
- When `JWT_SECRET` is set, requests must carry an `Authorization: Bearer <token>` header signed by the matching WordPress secret.

The same JWT is reused for the optional login UI in the frontend (`authUrl` in `site.config.js`). All other endpoints (search, contributor lists, stats) remain public regardless of auth state.

### 7.1 WordPress side

Install the [JWT Authentication for WP REST API](https://wordpress.org/plugins/jwt-authentication-for-wp-rest-api/) plugin and add to `wp-config.php`:

```php
define('JWT_AUTH_SECRET_KEY', 'a-long-random-string');
define('JWT_AUTH_CORS_ENABLE', true);
```

> **Secret choice matters.** Avoid `$` (PHP interpolates variables inside double-quoted strings), backticks (shell command substitution if the value ever passes through bash), and `#` (starts a comment in `.env`). Always single-quote the value in PHP — `'...'` is taken literally; `"..."` is not. WordPress's own [salt generator](https://api.wordpress.org/secret-key/1.1/salt/) emits values in the right format.

The plugin exposes a token endpoint at `https://yoursite.example/wp-json/jwt-auth/v1/token`. Tokens are valid for 7 days by default and signed with HS256.

### 7.2 API backend side

Set `JWT_SECRET` in the site's `.env` to the **exact same string** as `JWT_AUTH_SECRET_KEY` in `wp-config.php`. Single-quote it so docker-compose preserves `$`, `#`, backticks, and spaces:

```env
JWT_SECRET='a-long-random-string'
```

Restart the API container so the new env var is loaded:

```bash
cd sites/slo
docker compose up -d
```

Verify the value reaching the container matches WordPress byte-for-byte:

```bash
docker exec sgi_api printenv JWT_SECRET | xxd
```

### 7.3 Frontend side

In `sites/<name>/web/site.config.js`, set `authUrl` to the WordPress token endpoint:

```js
authUrl: 'https://yoursite.example/wp-json/jwt-auth/v1/token',
```

When `authUrl` is set, the frontend shows a login button in the top-right nav. After successful login, the JWT is stored in `localStorage` and automatically attached to protected API calls. On a 401 response, the stored token is wiped and the login modal is re-opened.

When `authUrl` is `null` (default for `test` and `cro`), no login UI is rendered and no `Authorization` header is ever sent — so `JWT_SECRET` should also remain unset on the API backend for those sites, otherwise all gated calls will return 401.

Rebuild and redeploy the frontend after changing `authUrl`:

```bash
npm run build:slo
rsync -avz --delete sites/slo/dist/ user@yourserver:/var/www/sites/sgi/
```

### 7.4 Troubleshooting

| Symptom                                                                  | Likely cause                                                                                                                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Protected calls succeed without a token                                  | `JWT_SECRET` not visible to the container. Run `docker exec sgi_api printenv JWT_SECRET` — if empty, recreate the container after editing `.env`          |
| `import jwt` error on API startup                                        | Image needs a rebuild after the `PyJWT` dependency was added: `docker compose up -d --build api`                                                          |
| 401 even when logged in, with `InvalidSignatureError` in `docker logs`   | Backend `JWT_SECRET` doesn't match WordPress's `JWT_AUTH_SECRET_KEY`. Common cause: PHP variable interpolation in a double-quoted `wp-config.php` literal |
| 401 with `ExpiredSignatureError`                                         | Token aged past 7 days. Log out and back in for a fresh one                                                                                               |
| Authorization header missing in `docker logs sgi_api`                    | Caddy or another proxy stripping it. Default Caddy `reverse_proxy` forwards all headers; check for custom `header_up` rules                               |

To inspect a token by hand:

```bash
docker exec -it sgi_api python -c '
import os, jwt
token = "PASTE_TOKEN_HERE"
print("header:", jwt.get_unverified_header(token))
print("payload:", jwt.decode(token, options={"verify_signature": False}))
try:
    jwt.decode(token, os.environ["JWT_SECRET"], algorithms=["HS256"],
               options={"verify_aud": False})
    print("OK — signature valid")
except jwt.PyJWTError as e:
    print("REJECTED:", type(e).__name__, e)
'
```

---

## 8. MCP Server (AI assistants)

The API also serves a [Model Context Protocol](https://modelcontextprotocol.io) endpoint at `/mcp` on the API host (e.g. `https://indeks-api.rodoslovje.si/mcp`), so an AI assistant such as Claude can search the index and see who matches whom on a user's behalf. It lives in `core/backend/src/mcp_server.py` and is served by the same container as the REST API — no extra service, and no Caddy change: the existing `reverse_proxy` already forwards `/mcp`.

The tools are read-only and call `crud.py` directly, so they return what the website does:

| Tool                                 | What it returns                                                                  |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| `search`                             | Quick search over persons and families (name, surname, years, place, source, id) |
| `search_persons` / `search_families` | Field-by-field search, like the app's Person / Family search; best hit first, with `total`, `skip`, `exclude_contributor`; persons carry `same_as` (matched records' contributor + ext_id) |
| `get_person`                         | One person with parents, partners, marriages and children as full records, plus `same_as` |
| `list_contributors` / `top_surnames` | Genealogists with record counts; most frequent surnames                          |
| `get_contributor_matches`            | A tree's match partners and counts (per tree / parish / cemetery place)          |

Every person carries `url`, its page on the website, built from `SITE_URL` (set per site in `docker-compose.yml`; unset means no urls); persons from `search` and `get_person` also carry `same_as`.

Browser access to the API is limited by `CORS_ORIGINS` (comma-separated; per-site defaults in `docker-compose.yml`: the site itself, `gedmerge.com` and `test.gedmerge.com`; unset allows any origin). With it set, development origins — localhost, private-network and Tailscale addresses — stay allowed, since the dev servers of this site and of GED Merge call the production API; `CORS_ORIGIN_REGEX` replaces that pattern. A new web app that calls the API from the browser needs its origin added. CORS does not affect MCP connectors or other server-side clients.

**The endpoint is public and does not check `JWT_SECRET`, so it offers only what a logged-out visitor sees.** The premium endpoints — ancestor / descendant trees, tree comparison and pair-by-pair match detail — have no tool; add one only together with the same JWT check. Results are capped at 200 rows per call, and at most `MCP_MAX_CONCURRENT` (default 4) tool calls run at once, the rest queuing without holding a worker thread (see the pool-exhaustion note in `database.py`).

To connect:

```bash
# Claude Code
claude mcp add --transport http genealogical-index https://indeks-api.rodoslovje.si/mcp
```

In claude.ai or Claude Desktop, add it under Settings → Connectors → Add custom connector with the same URL. To check it by hand:

```bash
curl -s https://indeks-api.rodoslovje.si/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

---

## License

This project is released under the [MIT License](LICENSE).
