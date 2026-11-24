# BluePulse — Garmin Telemetry Dashboard

A dynamic, blue-toned athlete telemetry dashboard for Garmin activities, featuring weekly heart-rate zone visualizations, activity breakdowns with GPS route & telemetry charts, and multi-week performance trends.

## Features

- **Weekly Overview**: Interactive concentric polar HR zone rings (Z1–Z5) & intensity ribbon, Mon–Sun stacked volume chart (by HR zone or sport), training polarity detection (e.g. *Polarized 80/20*), sport mix, and weekly KPIs with week-over-week deltas.
- **Single Activity Breakdown**: Searchable/sortable activity explorer, aerobic & anaerobic Training Effect radial gauges, custom glowing GPS route canvas colored by HR or speed, synchronized multi-metric telemetry chart (HR, Pace, Elevation, Cadence) with HR zone bands, and visual lap splits.
- **Multi-Week Trends (4W / 8W / 12W)**: Weekly volume + 4-week rolling average, 100% HR zone distribution shift streamgraph, ATL/CTL/TSB Fitness & Fatigue curve, aerobic efficiency trend, and a 12-week calendar intensity heatmap.
- **Live Garmin + Demo Mode**: Connects to Garmin Connect (`garminconnect`) or a custom REST Bearer endpoint via `.env`, with a built-in deterministic 12-week Demo Mode when credentials are not yet configured.

## Quick Start

### 1. Configure `.env`

Copy `.env.example` to `.env` in the repository root and enter your Garmin credentials (or leave blank to explore Demo Mode immediately):

```bash
cp .env.example .env
```

Key variables:
- `GARMIN_MODE`: `auto` (uses Garmin if configured, else Demo), `garmin`, or `demo`
- `GARMIN_PERSONAL_API_KEY`: Official Garmin Connect Personal API Key (recommended Option B — auto-exchanged for a 24h Bearer token against `https://personal.connectapi.garmin.com`)
- `GARMIN_EMAIL` / `GARMIN_PASSWORD`: Option A Garmin Connect credentials (tokens cached in `.garmin_tokens`)
- `ATHLETE_MAX_HR` / `ATHLETE_RESTING_HR`: Used for HR zone bounds when activity zones need fallback computation

### 2. Install Dependencies

```bash
# Backend
cd backend && uv sync && cd ..

# Frontend
cd frontend && npm install && cd ..
```

### 3. Launch

```bash
chmod +x dev.sh
./dev.sh
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).
