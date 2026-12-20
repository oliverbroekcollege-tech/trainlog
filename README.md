# Trainlog

A phone workout log that works offline and remembers what you did.

- **Today**: the hybrid week plan (Lower A, Upper A + Zone 2, Lower B + swim, Upper B + intervals, swim/bike + Friday pump, walk, long session), what's done, a streak and a "never miss twice" nudge.
- **Lift**: pick a session, log weight and reps. Each exercise shows last time and the next target (double progression: same weight +1 rep until you hit the top of the range on every set, then add 5 lb / 2.5 kg, or 10 lb / 5 kg on big lower lifts; drop ~10% after two stalled sessions). Rest timer starts when you tick a set. PRs get a star. If you add, remove or reorder exercises, the session remembers it next time.
- **Exercise library**: about 920 exercises and 145 stretches: the public-domain [free-exercise-db](https://github.com/yuhonas/free-exercise-db) plus extra hamstring, quad and core moves in `data/extras.json`, searchable by name, muscle, equipment and type, with how-to steps and a picture. Add any of them to a workout or stretch routine.
- **Stretch**: routines (Daily mobility, Hamstrings & quads, Post-run, Pre-lift warm-up, Swim shoulders, plus your own) with timed holds that run hands-free, left then right. Edits to a routine are remembered.
- **Cardio**: swim, bike, run, padel, walk, hike, row, sail with minutes, km and heart rate, against a weekly goal (default 270 min).
- **Weight**: daily weigh-in and waist, 7-day average, weekly rate and pace to a goal (default 187 lb by 2027-05-08).
- **Stats**: estimated 1RM chart per lift and a PR list.
- **More**: history, settings, backup to JSON/CSV and import (also reads the old Training log CSV).
- lb/kg toggle everywhere. Weights are stored in lb.

## Install on iPhone
Open the site in Safari, tap Share, then **Add to Home Screen**. It opens full screen and works with no signal. Data stays on the phone (IndexedDB), so use **More → Download backup** now and then.

## Develop
No build step. `npm start` serves it at http://localhost:8080, `npm test` runs the logic tests (Node 18+).
When you change files, bump `VERSION` in `sw.js` so phones fetch the update.
