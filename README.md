# Trainlog

A phone workout log that works offline, remembers everything you do, and coaches you with research-based targets. Live at https://oliverbroekcollege-tech.github.io/trainlog/

## What it does
Four tabs, with settings behind the gear.

- **Today**: your next workout and how the weight moved in it has changed, rings for calories, protein and cardio, minutes trained per day, and one-tap weigh-in, food and check-in (sleep, energy, soreness). Coach notes cover muscles under 10 sets, deloads, missed days and the weekly review.
- **Train**
  - **Lift**: start a saved routine, repeat a past workout or start empty. One exercise is open at a time, with last time, a coach target and the plates drawn on the bar. Tick a set and the rest timer starts and asks how many reps were left. The menu on each exercise holds warm-ups, swaps, reordering, set targets and the plate calculator.
  - **Exercise library**: 920+ exercises and 145 stretches from the public-domain [free-exercise-db](https://github.com/yuhonas/free-exercise-db) plus extra hamstring, quad and core moves (`data/extras.json`), with search, filters and how-to steps.
  - **Cardio**: run, bike, swim, padel and more. Enter time and distance; heart rate, splits, climb, stroke and notes sit under More details.
  - **Stretch**: routines with hands-free timed holds, left then right.
- **Body**: weight with 7-day average and pace to goal, food against training and rest-day targets, tape measurements with a Navy body-fat estimate, progress photos with side-by-side compare, and DEXA scans.
- **Progress**: weekly review and badges, one-rep max charts and records, sets per muscle on a front and back body map, cardio trends, records and heart-rate zones, and the full history.
- **Settings**: units, goals, hotel mode, deload weeks, travel days, calendar reminders (.ics), Apple Health via a Shortcut, backup and import.

The coach rules and their sources are in [docs/research.md](docs/research.md).

## Install on iPhone
Open the site in Safari, tap Share, then **Add to Home Screen**. Data stays on the phone (IndexedDB), so use **Settings → Backup** weekly.

## Develop
No build step. `npm start` serves it at http://localhost:8080 and `npm test` runs the logic tests (Node 18+). To test the workout screen, run `npm start` and open http://localhost:8080/test/workout.html. Bump `VERSION` in `sw.js` whenever files change.
