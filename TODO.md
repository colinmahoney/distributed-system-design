# To do

Ideas and open work for the JBL Distributed System Design tool. Tick items off or add new ones as we go.

## Speaker recommendations

- [ ] **Favor certain models for each application.** Today the tool suggests the first listed model that reaches the target level.
  - Needs: a list of preferred models for each application.
- [ ] **Ask whether cost or quality matters more** in the guided route, and use the answer when choosing a model.
  - Needs: each preferred model marked as lower cost or higher quality.
- [ ] **Replace the stand-in application filter** in the expert model list. It keeps models with a setting 0 to 8 dB above target, which shows almost every ceiling model for Foreground Music and only one for High-Energy Music (24 × 24 ft room, 9 ft ceiling).
  - Could use the same preferred-model list.

## Acoustic data

- [ ] **Use real sensitivity and coverage figures for each model.** Loudness is currently estimated from wattage, and coverage only from ceiling or pendant mounting, so different models at the same wattage and mounting give the same result.
  - Needs: approved JBL specifications.
- [ ] **Have the calculations validated**, then remove the "demonstration results only" notes.
- [ ] **Confirm the speaker list** (models, taps and ceiling or pendant category) against an approved JBL catalog.

## Expert route

- [ ] **Let experts set their own speaker quantity or spacing.**

## To decide

- [ ] **Guided route, ceiling page:** should it start with nothing selected, so speakers appear only after someone picks a ceiling type? It currently starts with a flat, 9 ft ceiling.
