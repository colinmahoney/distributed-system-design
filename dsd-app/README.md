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

## Demonstration status

- Speaker model names and connection options are transcribed from the rendered speaker list in `../mbox-example/jbl-dsd-v1.html`; this is not a validated or complete product database.
- The source list has 49 ceiling/pendant models. Surface-mount models are excluded from this prototype; categories are inferred from model identifiers and should be confirmed against an approved JBL catalog.
- Coverage, sensitivity, SPL, quantity, spacing, and compliance values are illustrative; acoustic specifications were not available in the source list.
- Direct-impedance choices are shown as such and do not produce transformer-load calculations.
- All acoustic, quantity, spacing, coverage, and compliance results are illustrative.
- The calculation modules are isolated for replacement with validated engineering services.
- PDF export uses jsPDF, an MIT-licensed library.
- No backend, authentication, or database is required.

## Two routes, one design

- **Guided** (`src/screens/GuidedScreen.tsx`): three plain-language questions, then a suggested system with each tap explained in everyday words.
- **Expert** (`src/screens/ExpertScreen.tsx`): every model and tap in one grid, grouped by model number, with the level against target for each. Experts can also set their own target level.
- Both routes edit the same design, held in `src/App.tsx`. The speaker follows the recommendation until the user picks a model in the expert route.
- The expert list starts with models that suit the application: those with a connection from 0 to 8 dB above target (`src/services/modelGroups.ts`). That range is a placeholder until approved application guidance is available.
- The remembered start route and favorite models are kept in the browser's local storage.
- The recommendation is the first listed model with a tap that reaches the target, or the closest one if none does.

## Main integration points

- `src/data/products.json`: models and connection options extracted from the example UI
- `src/data/useCases.ts`: validated SPL targets
- `src/services/calculations.ts`: recommendation, layout, and acoustic calculation interface
- `src/services/pdf.ts`: one-page browser PDF report
