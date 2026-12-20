# The research behind Trainlog's coach

Each rule the app uses, the evidence for it, and how the code applies it. Rules live in `js/coach.js`.

## 1. When to add weight (progressive overload)

**Evidence.** The ACSM position stand on progression models (Ratamess et al., *Med Sci Sports Exerc* 2009;41(3):687–708, doi:10.1249/MSS.0b013e3181915670) says to add **2–10% load** once a lifter can do **1–2 reps over the target on two consecutive sessions**. The smaller end suits small-muscle and single-joint exercises, the larger end big multi-joint lifts. The NSCA teaches the same idea as the "2-for-2 rule".

**In the app.**
- Every exercise has a rep range (for example 6–10). This is *double progression*: keep the weight and add reps until every working set reaches the top of the range, then add weight and drop back to the bottom.
- Weight jumps are sized by equipment and movement: barbell lower-body compounds +10 lb / +5 kg, other barbell and machine lifts +5 lb / +2.5 kg, dumbbells +5 lb / +2 kg. The jump is then checked against the 2–10% band.
- If the smallest available jump is more than ~10% of the weight (common with light dumbbells, e.g. 15 → 20 lb lateral raises), the app keeps the weight and extends the rep range by up to 4 reps first.

## 2. Reps in reserve (RIR)

**Evidence.** Zourdos et al. (*J Strength Cond Res* 2016;30(1):267–275) validated an RIR-based RPE scale for resistance training, and Helms et al. (*Front Physiol* 2018;9:247, PMC5877330) showed it works for prescribing load. Refalo et al. (*J Sports Sci* 2024;42(1):85–101, doi:10.1080/02640414.2024.2321021) found **1–2 RIR produced the same hypertrophy as training to failure** over 8 weeks, with less fatigue.

**In the app.**
- After a set you can tap how many reps you had left: 0, 1, 2, 3, or 4+. This is optional.
- The coach aims for **1–2 RIR** on working sets.
- If every set was logged at 3+ RIR, the weight goes up even before you reach the top of the range ("too easy").
- If you logged 0 RIR on early sets and your reps fell off by 3 or more across sets, the coach suggests longer rest.
- Estimated 1RM accounts for RIR: Epley's formula on reps + RIR, so `e1RM = w × (1 + (reps + RIR) / 30)`.

## 3. Weekly volume per muscle (the heat map)

**Evidence.** Pelland, Remmert, Robinson, Hinson & Zourdos, *The Resistance Training Dose-Response* (meta-regressions of 67 studies and 2,058 people, SportRxiv preprint v2, 2024). More weekly sets gave more muscle and strength, with **diminishing returns**, which were stronger for strength. Counting a set as **1 for the main muscle and 0.5 for secondary muscles** ("fractional" sets) fit the data best. For hypertrophy, training frequency mattered little once volume was matched. Common practice puts the useful range at roughly **10–20 fractional sets per muscle per week**.

**In the app.**
- Each logged working set counts 1 toward its primary muscles and 0.5 toward secondary muscles. Muscles come from the exercise library.
- The heat map colours: under 6 sets low, 6–10 building, 10–20 in the productive range, over 20 high (diminishing returns).
- On Today, the coach names muscles that are under 10 sets late in the week and suggests library exercises for them.

## 4. Stalls and deloads

**Evidence.** Bell et al., *Integrating Deloading into Strength and Physique Sports Training Programmes: An International Delphi Consensus* (*Sports Med Open* 2023;9:87, PMC10511399). Experts defined a deload as "a period of reduced training stress designed to mitigate physiological and psychological fatigue". There was full agreement that it means **fewer sets, fewer reps and fewer training days**, while intensity can stay the same. A deload **can be planned or autoregulated**, and taken when an athlete feels physically and mentally fatigued. The background literature puts deloads around **every 4–6 weeks**, lasting from one session to two weeks.

**In the app.**
- An exercise is **stalled** when your best estimated 1RM over its last 3 sessions isn't higher than over the 3 before. The coach then offers: swap to a similar variation, change the rep range, or drop the weight ~10% and build back up.
- Falling below the bottom of the range twice in a row at the same weight triggers a ~10% drop.
- A **deload week is suggested, never forced**, when 3 or more lifts stall at once, or your energy and sleep check-ins average 2/5 or lower over 4 of the last 7 days, or you've trained hard for 6+ weeks with no deload. If you accept, for 7 days targets use about half the sets, the same weights, and 3+ reps in reserve.

## 5. Rest between sets

**Evidence.** ACSM 2009: **2–3 minutes** for heavy multi-joint lifts, **1–2 minutes** for assistance and single-joint work.

**In the app.** The auto rest timer uses 2:30 for compounds and 1:30 for isolation work. You can set a fixed time instead.

## 6. Warm-up sets

**In the app.** These are common coaching practice, not a specific study: for barbell compounds, an empty bar ×10, then ~50% ×5, ~70% ×3 and ~85% ×1 of the working weight, rounded to plates. Steps that fall below the bar or too close to each other are skipped. For dumbbell compounds there is one set at ~50% ×8.

## 7. Cardio and heart-rate zones

**Evidence.** Tanaka, Monahan & Seals, *Age-predicted maximal heart rate revisited* (*J Am Coll Cardiol* 2001;37(1):153–156): **HRmax ≈ 208 − 0.7 × age**, which is more accurate than 220 − age. Predicted max can be off by 10+ bpm for individuals, so the app lets you enter a measured max.

**In the app.**
- Zones as % of HRmax: Z1 50–60, **Z2 60–70**, Z3 70–80, Z4 80–90, Z5 90–100. If you enter a resting HR, zones use heart-rate reserve (Karvonen) instead.
- Every cardio session with an average HR is labelled with its zone.
- Pace is shown per km or mile for runs and walks, per 100 m for swims, and as km/h or mph for rides.

## 8. Cutting: rate of loss and protein

**Evidence.**
- Helms, Aragon & Fitschen (*J Int Soc Sports Nutr* 2014;11:20, PMC4033492): lose about **0.5–1% of bodyweight per week** to keep muscle; protein **2.3–3.1 g/kg of lean mass**; fat 15–30% of calories.
- Morton et al. (*Br J Sports Med* 2018;52(6):376–384, PMC5867436): gains from protein plateau around **1.6 g/kg/day**, with the 95% CI upper bound at **2.2 g/kg/day**.

**In the app.**
- The weight card flags losses faster than 1% of bodyweight a week ("you may be losing muscle") and slower than 0.25% ("stalled").
- The protein target defaults to 200 g, and the food page shows where your intake sits between 1.6 and 2.2 g/kg of bodyweight.

## 9. Body-fat estimate from tape measurements

**In the app.** The US Navy circumference method for men: `%BF = 86.010·log10(waist − neck) − 70.041·log10(height) + 36.76` (inches). It is only an estimate, roughly ±3–4% against DEXA. Use it for the trend, and let DEXA scans set the real numbers.

## Not built on purpose

- **Soreness doesn't change your workout.** Soreness is a poor guide to muscle damage or readiness, so the app only shows it next to exercises for that muscle.
- **No training to failure by default.** Per Refalo 2024, 1–2 RIR gives the same growth with less fatigue.
