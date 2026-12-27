# To do

Ideas and open work for the JBL Distributed System Design tool. Tick items off or add new ones as we go.

## Speaker recommendations

- [ ] **Favor certain models for each application.** Today the tool suggests the model that needs the fewest speakers, then the least power. That favors small, wide speakers such as the Control 414C/T Micro.
  - Needs: a list of preferred models for each application.
- [ ] **Ask whether cost or quality matters more** in the guided route, and use the answer when choosing a model.
  - Needs: each preferred model marked as lower cost or higher quality.
- [x] **Replace the stand-in application filter** in the expert model list. It now uses the same checks as the recommendation, with no upper limit on level.
  - Could be narrowed further with the preferred-model list.

## Acoustic data

- [x] **Use real sensitivity and coverage figures for each model.** Taken from DSD 3.9 and corrected against jblpro.com.
- [ ] **Get the open data questions answered** by engineering, including coverage angles. They are listed on each model as `toConfirm` in `products.json`.
- [ ] **Compare a few rooms with a working copy of DSD 3.9.**
- [ ] **Confirm the bass limits** for suggested speakers: 100 Hz for background music, 70 Hz for foreground, 60 Hz for high-energy.
  - These are placeholders, not JBL figures. They decide which models are suggested, and live in `dsd-app/src/data/useCases.ts`.
  - Close calls: the Control 414C/T Micro (69 Hz) qualifies for foreground music, the Control 426C/T (72 Hz) misses it, and the Control 416C/T (61 Hz) misses high-energy.
  - Needs: an answer from engineering (question 10 in the team's DSD v3.9 known issues doc).
- [ ] **Ask whether DSD 3.9's wall spacing was deliberate.** The new tool keeps it as the default.
- [ ] **Have the calculations validated**, then remove the "not yet validated" notes.
- [ ] **Confirm the speaker list** against an approved JBL catalog. Models, taps, category and availability were checked against jblpro.com on December 26, 2026.

## Expert route

- [ ] **Let experts set their own speaker quantity or spacing.**

## To decide

- [ ] **Guided route, ceiling page:** should it start with nothing selected, so speakers appear only after someone picks a ceiling type? It currently starts with a flat, 9 ft ceiling.
