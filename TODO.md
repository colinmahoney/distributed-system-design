# To do

Ideas and open work for the JBL Distributed System Design tool. Tick items off or add new ones as we go.

Items are grouped by what they need, with the most important first. Simulation figures come from 100 room sizes and heights for each application and mounting type, run on December 28, 2026.

## Ready to fix

- [ ] **Start over when a new design is started.** Pressing the JBL logo and then "Describe my room" opens the last step used, with the previous design still filled in. It should open step 1 with the defaults restored.
  - Cause: the logo only returns to the start screen. The step and the design are kept in `dsd-app/src/App.tsx` and never reset.
  - Switching between Guided and Expert in the header should still keep the design.
  - Check "Open the workspace" too, since it also keeps the previous design.

## Needs our input

- [ ] **Add the subwoofer utility.** This tool has nothing for subwoofers yet.
  - Needs: what the utility should do, what it asks for and what it reports, starting from the one in the existing app.
  - Then decide where it belongs: Guided, Expert, or a separate tool.
- [ ] **Favor certain models for each application.** Today the tool suggests the model that needs the fewest speakers, then the least power. That favors small, wide speakers such as the Control 414C/T Micro.
  - In simulated ceiling rooms, the Micro was suggested in 100 of 100 for background music, 99 for speech and 53 for foreground music.
  - Needs: a list of preferred models for each application, each marked as lower cost or higher quality.
  - The list could also narrow the expert model list further.
- [ ] **Ask whether cost or quality matters more** in the guided route, and use the answer when choosing a model.
  - Needs: the cost and quality marks from the preferred-model list.

### To decide

- [ ] **Control 68HP at 8 ohms:** should the "no speaker fits" message name it? For high-energy music, 21 of 100 simulated pendant rooms get no recommendation. In 17 of them the 68HP reaches 95 dB, but only on its 8 ohm connection. No other suggestable pendant model does.
  - In those 17 rooms its 68 W tap falls 1.2 to 2.5 dB short. In 16 of them the speakers hang at 20 ft, and in the other at 15 ft.
  - The tool would still not recommend it automatically, because splitting 8 ohm speakers across amplifier channels needs an audio designer.
  - Suggested wording: "The Control 68HP can reach this level if it connects directly to the amplifier. Ask an audio designer about that option."

## Requires verification from JBL engineering

None of these have been raised with engineering yet.

- [ ] **Confirm the bass limits** for suggested speakers: 100 Hz for background music, 70 Hz for foreground, 60 Hz for high-energy.
  - These are placeholders, not JBL figures. They decide which models are suggested, and live in `dsd-app/src/data/useCases.ts`.
  - Close calls: the Control 414C/T Micro (69 Hz) qualifies for foreground music, the Control 426C/T (72 Hz) misses it, and the Control 416C/T (61 Hz) misses high-energy.
  - Foreground and high-energy matter most. Moving the background limit 10 Hz either way did not change any simulated suggestion.
  - Lowering the high-energy limit to 50 Hz would rule out every pendant speaker.
  - Needs: verification from engineering.
- [ ] **Verify the open data questions.** Ten models have them, listed as `toConfirm` in `dsd-app/src/data/products.json`.
  - Ask about coverage angles first. They keep five models out of suggestions: Control 412C/T, LCT 81 C/T, Control 412C/T-VA, Control 414C/T-VA and Control 416C/T-VA.
- [ ] **Ask whether DSD 3.9's wall spacing was deliberate.** The new tool keeps it as the default.
- [ ] **Ask why hexagonal layouts are rated less even than square ones.** At edge to edge and wider spacings, DSD 3.9 gives hexagonal layouts more level variation: 5.4 dB against 4.35 dB at edge to edge.
  - At the same spacing, a hexagonal layout leaves smaller gaps, so it should be more even. A simple model of direct sound from 90° speakers gives about 2.6 dB for hexagonal and 3.6 dB for square.
  - The new tool uses DSD 3.9's figures. They are listed in [the comparison](./DSD-3.9-COMPARISON.md).
- [ ] **Ask what "average level" means at wide spacings.** From edge to edge outward, DSD 3.9's figure looks closer to the level directly under a speaker than the average across the room.
  - The same simple model suggests it could be 1 to 2 dB optimistic at edge to edge, which the tool uses for paging, and more at wider spacings.
- [ ] **Have the calculations validated**, then remove the "not yet validated" notes.
- [ ] **Validate the wall-level estimate separately.** DSD 3.9 has no equivalent, so comparing rooms with it cannot check this.

## Known issues in DSD 3.9

Problems found in the original program while building this tool. Items marked "open" require verification from JBL engineering, and have not been raised with them yet.

### Speaker data

The first three are worked out from its results, since DSD 3.9 does not show the data it uses. This tool uses corrected figures for them. See [the comparison](./DSD-3.9-COMPARISON.md).

- **LCT 81 C/T:** appears to use a sensitivity of 97 dB instead of 96 dB, so levels read 1 dB high.
- **CSS8004, 1.3 W tap:** appears to use 0.7 W, so levels read 2.7 dB low.
- **Control 226C/T, 68 W tap:** appears to use 60 W, so levels read 0.5 dB low.
- **Low-impedance power (open):** differs from the published 100-hour rating on four models.
  - Control 226C/T and Control 227C: 150 W, published 100 W.
  - Control 321C: 150 W, published 200 W.
  - Control 64P/T: 50 W, published 40 W.
- **Control 24CT Micro, top tap (open):** 8 W, but the product page says 9 W.
- **LCT 81 C/T, coverage angle (open):** uses the CSS8018's figure, though their published coverage differs (100° and 110°).
- **Missing models:** the Control 412C/T-VA, 414C/T-VA and 416C/T-VA are not in DSD 3.9.

### Layout and levels

- **Room shape:** a room cannot be wider than it is long. This tool accepts either.
- **Wall spacing (open):** any leftover distance ends up at the walls. This may be deliberate.
- **Hexagonal level variation (open):** rated less even than square at every density except maximum overlap, which looks backwards.
- **Average level (open):** may read high from edge to edge outward.

The last three are explained under "Requires verification from JBL engineering".

## Needs another source

- [ ] **Confirm the speaker list** against an approved JBL catalog. Models, taps, category and availability were checked against jblpro.com on December 26, 2026.

## Optional, for the future

Not goals for the tool today.

- **Let experts set their own speaker quantity or spacing.** One way: experts set the quantity, and the tool works out the spacing.

## Done

- [x] **Replace the stand-in application filter** in the expert model list. It now uses the same checks as the recommendation, with no upper limit on level.
- [x] **Use real sensitivity and coverage figures for each model.** Taken from DSD 3.9 and corrected against jblpro.com.
- [x] **Be up front when no speaker fits.** Instead of an error or the closest speaker, the tool recommends nothing and points to JBLPro.com and the JBL sales team. People can still pick a model themselves in Expert.
- [x] **Decide whether to recommend direct connections in loud pendant rooms.** Decided on December 28, 2026: no. When only a direct connection reaches the target, the tool says so but recommends nothing.
- [x] **Decide how the guided ceiling page starts.** Decided on December 28, 2026: keep the flat, 9 ft ceiling selected, so people see speakers straight away.
- [x] **Compare a few rooms with a working copy of DSD 3.9.** Of 22 designs, 19 match and 3 differ as expected, because of corrected speaker data. See [the comparison](./DSD-3.9-COMPARISON.md).
