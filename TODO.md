# To do

Ideas and open work for the JBL Distributed System Design tool. Tick items off or add new ones as we go.

Items are grouped by what they are waiting on, with the most important first. Simulation figures come from 100 room sizes and heights for each application and mounting type, run on December 28, 2026.

## Waiting on us

- [ ] **Favor certain models for each application.** Today the tool suggests the model that needs the fewest speakers, then the least power. That favors small, wide speakers such as the Control 414C/T Micro.
  - In simulated ceiling rooms, the Micro was suggested in 100 of 100 for background music, 99 for speech and 53 for foreground music.
  - Needs: a list of preferred models for each application, each marked as lower cost or higher quality.
  - The list could also narrow the expert model list further.
- [ ] **Ask whether cost or quality matters more** in the guided route, and use the answer when choosing a model.
  - Needs: the cost and quality marks from the preferred-model list.

### To decide

- [ ] **Loud pendant rooms:** what should the tool offer when no speaker is loud enough? For high-energy music, 21 of 100 simulated pendant rooms had no suggestable model that reaches 95 dB. The guided route shows the closest one and says to ask an audio designer.
- [ ] **Expert route:** should experts set the speaker quantity or the spacing? Suggestion: start with quantity and work out the spacing from it.
- [ ] **Guided route, ceiling page:** should it start with nothing selected, so speakers appear only after someone picks a ceiling type? It currently starts with a flat, 9 ft ceiling. Suggestion: keep it, because people see speakers straight away and can easily change it.

## Waiting on JBL engineering

- [ ] **Confirm the bass limits** for suggested speakers: 100 Hz for background music, 70 Hz for foreground, 60 Hz for high-energy.
  - These are placeholders, not JBL figures. They decide which models are suggested, and live in `dsd-app/src/data/useCases.ts`.
  - Close calls: the Control 414C/T Micro (69 Hz) qualifies for foreground music, the Control 426C/T (72 Hz) misses it, and the Control 416C/T (61 Hz) misses high-energy.
  - Foreground and high-energy matter most. Moving the background limit 10 Hz either way did not change any simulated suggestion.
  - Before lowering the high-energy limit, handle having no suitable model (see "Ready to build").
  - Needs: an answer from engineering (question 10 in the team's DSD v3.9 known issues doc).
- [ ] **Get the open data questions answered.** Ten models have them, listed as `toConfirm` in `dsd-app/src/data/products.json`.
  - Ask about coverage angles first. They keep five models out of suggestions: Control 412C/T, LCT 81 C/T, Control 412C/T-VA, Control 414C/T-VA and Control 416C/T-VA.
- [ ] **Ask whether DSD 3.9's wall spacing was deliberate.** The new tool keeps it as the default.
- [ ] **Have the calculations validated**, then remove the "not yet validated" notes.
- [ ] **Validate the wall-level estimate separately.** DSD 3.9 has no equivalent, so comparing rooms with it cannot check this.

## Waiting on something else

- [ ] **Compare a few rooms with a working copy of DSD 3.9.**
- [ ] **Confirm the speaker list** against an approved JBL catalog. Models, taps, category and availability were checked against jblpro.com on December 26, 2026.

## Ready to build

- [ ] **Handle having no suitable model.** If no speaker qualifies, the recommendation code throws an error. This cannot happen with today's limits, but lowering the high-energy bass limit to 50 Hz rules out every pendant speaker.
- [ ] **Let experts set their own speaker quantity or spacing**, once we decide which (see "To decide").

## Done

- [x] **Replace the stand-in application filter** in the expert model list. It now uses the same checks as the recommendation, with no upper limit on level.
- [x] **Use real sensitivity and coverage figures for each model.** Taken from DSD 3.9 and corrected against jblpro.com.
