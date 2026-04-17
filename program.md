# AutoResearch — Lighthouse performance

## Goal

Optimize Lighthouse performance score of the website.

## Target URL

`http://localhost:3000` (served from static export)

## Agent can modify

- `src/app/*`
- styles
- `next.config.ts`

## Agent must NOT modify

- `benchmark.mjs`

## Workflow per experiment

1. Run: `npm run build`
2. Serve: `npx serve out -l 3000`
3. Run benchmark
4. Compare results
5. Keep or revert changes

## Metrics

- **Primary:** performance score
- **Secondary:** LCP, FCP, TBT

## Target

- Performance ≥ 90
