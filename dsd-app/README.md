# JBL DSD Prototype

A browser-based React and TypeScript demonstration of a Distributed System Design workspace.

## Start locally

```powershell
cd dsd-app
npm install
npm run dev
```

Open the local URL printed by Vite.

## Validation

```powershell
npm test
npm run build
npm run lint
```

## Status

- Layout and level formulas come from JBL's Distributed System Design (DSD) 3.9. `src/services/dsd-reference.json` holds 48 reference results that the tests check against. They come from a port of the compiled program. `src/services/dsd-program-results.json` holds 22 results from running DSD 3.9 itself. See [the comparison](../DSD-3.9-COMPARISON.md).
- One difference from DSD 3.9: a room can be wider than it is long. DSD 3.9 does not allow that. Hexagonal rows follow the longer wall, so swapping length and width gives the same design, turned with the room.
- Speaker data started from DSD 3.9 and was corrected against jblpro.com product pages on December 26, 2026. Open questions are listed on each model as `toConfirm`.
- Results have not been validated by JBL engineering. The level at the walls is a simplified estimate that DSD 3.9 does not have.
- `coverageAngleDeg` is measured at listener height and is narrower than the angle on product pages. Never use the published angle for spacing.
- Surface-mount models are left out.
- Direct connections use the model's rated power for levels. Their amplifier size is that rated power plus 20%, as in DSD 3.9.
- PDF export uses jsPDF, an MIT-licensed library.
- No backend, authentication, or database is required.

## Two routes, one design

- **Guided** (`src/screens/GuidedScreen.tsx`): four plain-language questions, then a suggested system with each tap explained in everyday words.
- **Expert** (`src/screens/ExpertScreen.tsx`): every model and tap in one grid, grouped by model number, with the level against target for each. Experts can also set their own target level, density and listener height.
- Both routes edit the same design, held in `src/App.tsx`. The speaker follows the recommendation until the user picks a model in the expert route.
- Placement near the walls: by default speakers keep DSD 3.9's exact spacing, which leaves any leftover distance at the walls. "People sit along the walls" spreads the same speakers outward, only where that helps.
- The expert list starts with models that suit the application (`getSuitedProducts` in `src/services/calculations.ts`): those the tool may recommend that also reach the target on any connection. There is no upper limit, since a system can be turned down.
- The remembered start route and favorite models are kept in the browser's local storage.
- The recommendation is the model that reaches the target with the fewest speakers, then the least power. If none reaches it on a transformer tap, the tool recommends nothing, says so, and points to JBL. It leaves out discontinued and limited-availability models, voice-alarm versions, unconfirmed coverage angles, and models without enough bass for the use. The 8100, CSS and LCT ranges are suggested for paging only.

## Main integration points

- `src/data/products.json`: models, connections, coverage angles and sensitivity
- `src/data/useCases.ts`: SPL target, density and bass limit for each application
- `src/services/calculations.ts`: recommendation and results
- `src/services/layout.ts`: DSD 3.9 layout and level formulas, and the wall estimate
- `src/services/measurements.ts`: installer measurements and label placement, shared by Expert, Guided and the PDF
- `src/services/pdf.ts`: one-page browser PDF report
