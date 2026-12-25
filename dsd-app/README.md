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

## Main integration points

- `src/data/products.json`: models and connection options extracted from the example UI
- `src/data/useCases.ts`: validated SPL targets
- `src/services/calculations.ts`: recommendation, layout, and acoustic calculation interface
- `src/services/pdf.ts`: one-page browser PDF report
