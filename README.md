# Trainlog

A phone workout log that works offline, remembers everything you do, and coaches you with research-based targets. Live at https://oliverbroekcollege-tech.github.io/trainlog/

## What it does
- **Today**: quick actions, a coach card (most overdue routine, deload suggestion, muscles under 10 sets this week with exercises to fix it), nudges (weigh-in, food, backup, never miss twice), morning check-in (sleep, energy, soreness), and a weekly review on Sunday and Monday.
- **Lift**: start an empty workout and log whatever you actually do, repeat a past workout, or start a saved routine. Each exercise shows last time and a coach target. Optional "reps left" (RIR) per set, warm-up sets, a plate calculator, swaps for a similar exercise, a rest timer (2:30 compounds, 1:30 isolation), PR stars, deload weeks and hotel mode.
- **Library**: 920+ exercises and 145 stretches from the public-domain [free-exercise-db](https://github.com/yuhonas/free-exercise-db) plus extra hamstring, quad and core moves (`data/extras.json`). Search, filter by muscle, equipment or type, with how-to steps.
- **Cardio**: run, bike, swim, padel and more. Time, distance, pace (/km, /mi, /100 m) or speed, splits, avg/max HR with zone labels, climb, pool and stroke, padel results. Also records, pace trends and weekly minutes against your goal.
- **Stretch**: routines with hands-free timed holds, left then right.
- **Body**: weight with 7-day average and pace to goal, food (calories and protein against training and rest-day targets, one-tap re-add), tape measurements with a Navy body-fat estimate, progress photos with side-by-side compare, and DEXA scans.
- **Stats**: e1RM chart per lift and PRs, a muscle heat map (fractional weekly sets), weekly review, and badges.
- **More**: settings, travel days, calendar reminders (.ics), Apple Health via a Shortcut, backup and import, and history.

The coach rules and their sources are in [docs/research.md](docs/research.md).

## Install on iPhone
Open the site in Safari, tap Share, then **Add to Home Screen**. Data stays on the phone (IndexedDB), so use **More → Backup** weekly.

## Develop
No build step. `npm start` serves it at http://localhost:8080 and `npm test` runs the logic tests (Node 18+). Bump `VERSION` in `sw.js` whenever files change.
