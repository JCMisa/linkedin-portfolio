# Certificates page dashboard

Backlog task 7 (`docs/plans/project-posts-backlog.md`). Today `/certificates`
renders a 2-column list of certificate cards next to a `ProfileCard` /
`CertificatesPreview` / `Footer` sidebar (which repeats the same certificates).
Turning it into a full-width dashboard gives visitors an immediate overview—total
certificates, issuers, latest year, charts by year and issuer—followed by a
filterable 3-column grid of redesigned certificate cards.

## Goal

- **KPI strip at the top (4 tiles):** total certificates, unique issuers,
  latest year (with certificates earned that year), and top issuer.
- **Two lazy-loaded shadcn charts:**
  1. **Certificates by year** (shadcn vertical `BarChart` across continuous
     years from earliest to latest earned date).
  2. **Certificates by issuer** (shadcn horizontal `BarChart` ranking issuers,
     with click-to-filter).
- **Redesigned certificate cards & filterable grid:** responsive 1/2/3-column
  grid with search + year filter synced to the URL, clean `rounded-lg bg-card`
  cards (clickable preview opening the lightbox `Dialog`, issuer badge,
  `<h3>` title, formatted date, clamped description, and `<AdminOnly>` actions).
- **Cleaner page shell:** drop the `ProfileCard`, `CertificatesPreview`, and
  `Footer` `<aside>` so the dashboard owns the full `max-w-7xl` width while
  preserving Cache Components static shell prerendering (`"use cache"` +
  `<Suspense>`).

## Existing pieces to reuse

- `components/ui/chart.tsx` (`ChartContainer`, `ChartTooltip`,
  `ChartTooltipContent`) — lazy-loaded via `next/dynamic(..., { ssr: false })`.
- `features/certificates/queries.ts` (`CERTIFICATES_TAG`, `getCertificatesPage`,
  `getFirstCertificatesPage`) and `app/api/certificates/route.ts`.
- `features/certificates/components/admin-dialogs.tsx` (`CertificateFormDialog`,
  `DeleteCertificate`) inside `<AdminOnly>`.
- `components/shared/EmptyState.tsx`, `components/shared/ListEnd.tsx`, and
  `components/shared/skeletons.tsx`.

## Phases

### Phase 1: Dashboard aggregation, issuer inference, filtered queries & tests [DONE]

Build the pure stats logic, unit tests, and filtered/cached queries first.

- **Pure helpers (`features/certificates/lib/dashboard.ts`):**
  - `inferCertificateIssuer(title, description)`: extracts issuer from common
    known platforms/vendors (AWS, Google, Cisco, Coursera, freeCodeCamp, Meta,
    Microsoft, IBM, Udemy, LinkedIn Learning, MongoDB, Vercel, Oracle, DICT,
    etc.) or title separators (`" — "`, `" | "`, `" from "`, `" by "`), falling
    back cleanly to `"Other"` (excluded from distinct named-issuer count).
  - `buildCertificatesDashboard(rows)`: computes KPIs (`total`, `issuers`,
    `latestYear`, `latestYearCount`, `topIssuer`), continuous `byYear` buckets,
    and ranked `byIssuer` items (top 8).
- **Unit tests (`features/certificates/lib/dashboard.test.ts`):**
  - Cover empty list, undated certificates (`acquiredDate: null`), continuous
    year gap filling, issuer inference + `"Other"` handling, and tie-breaking.
- **Queries & schemas (`features/certificates/queries.ts`,
  `features/certificates/schemas.ts`, `features/certificates/hooks.ts`,
  `app/api/certificates/route.ts`):**
  - Add `getCertificatesDashboardStats()` (`"use cache"`,
    `cacheTag(CERTIFICATES_TAG)`, `cacheLife("hours")`).
  - Extend `certificatesQuerySchema` and `getCertificatesPage()` with optional
    `q` (title/description `ilike` words) and `year` (`extract(year from
acquiredDate)`) filters, plus `total` on the first page (matching
    `searchProjectsPage`).
  - Add `features/certificates/use-certificate-filters.ts` (`nuqs` `?q=` and
    `?year=`) and update `useCertificatesList` to pass filters through
    `/api/certificates`.

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`,
`node scripts/vitest.mjs run features/certificates/lib/dashboard.test.ts`.

---

### Phase 2: KPI strip & lazy-loaded shadcn charts [DONE]

Build the dashboard header panels using semantic tokens and `next/dynamic`
(`ssr: false`) so Recharts stays out of the initial JS bundle.

- **KPI row (`features/certificates/components/CertificatesKpiRow.tsx`):**
  - 4-tile responsive grid (`grid-cols-2 lg:grid-cols-4`): Total certificates,
    Issuers, Latest year, and Top issuer.
- **Year chart (`features/certificates/components/CertificatesYearChart.tsx` +
  `CertificatesYearChartCanvas.tsx`):**
  - Lazy-loaded shadcn vertical `BarChart` showing certificates earned per year
    with active-year highlighting, `ChartTooltipContent`, and `div.sr-only`
    table fallback.
- **Issuer chart (`features/certificates/components/CertificatesIssuerChart.tsx`
  - `CertificatesIssuerChartCanvas.tsx`):**
  * Lazy-loaded shadcn horizontal `BarChart` (`layout="vertical"`) with
    `LabelList` counts, active-filter highlighting, click-to-filter support, and
    `ul.sr-only` filter buttons.
- **Container (`features/certificates/components/CertificatesDashboard.tsx`):**
  - Composes `CertificatesKpiRow` + 2-column chart grid (`grid-cols-1
lg:grid-cols-2`).

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`.

---

### Phase 3: Redesigned certificate cards, filterable grid & page layout [DONE]

Update the certificate cards, list filters, route page, and loading skeletons.

- **Redesigned card (`features/certificates/components/CertificateCard.tsx`):**
  - Edge-to-edge 16:9 image button opening the lightbox `Dialog`, issuer pill +
    UTC acquired date, `<h3>` title, 3-line clamped description, and
    `<AdminOnly>` edit/delete controls inside a flat `rounded-lg bg-card`
    surface.
- **Filterable grid (`features/certificates/components/CertificatesList.tsx`):**
  - Add `<h2>All certificates</h2>` + result counter, search input + year pill
    filters (`useCertificateFilters`), responsive 1/2/3-column grid
    (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3`), and `<ListEnd>` outside the
    grid.
- **Page & skeletons (`app/(routes)/certificates/page.tsx`,
  `app/(routes)/certificates/loading.tsx`,
  `features/certificates/components/CertificateCardSkeleton.tsx`):**
  - Drop `<aside>` (`ProfileCard`, `CertificatesPreview`, `Footer`).
  - Render visible `<h1>Certificates</h1>` header (`<AdminOnly>` add button),
    `<CertificatesDashboard stats={stats} />`, and `<Suspense>`-wrapped
    `<CertificatesList firstPage={firstPage} />`.
  - Update `CertificateCardSkeleton` (fixing inverted `bg-muted`/`bg-card`) and
    `loading.tsx` to mirror the KPI strip, 2 chart cards, filter bar, and
    3-column card grid.

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`.

---

### Phase 4: Interactive polish, verification, visual check & backlog update [DONE]

Connect chart clicks to URL filters, run the full quality gate and visual
checks, and align the backlog.

- **Chart-to-filter interaction:**
  - Wrap interactive charts in `<Suspense>` (`ConnectedCertificatesCharts`) so
    clicking a year bar toggles `?year=<yyyy>` and clicking an issuer bar
    toggles `?q=<issuer>`, scrolling smoothly to `#certificates-list`.
- **Quality gate & visual check:**
  - Run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`,
    `npm run build` (confirm `/certificates` builds as `○` or `◐`), and
    `first-load-js.mjs`.
  - Capture and inspect `/certificates` screenshots at 390px, 768px, and 1280px
    in light, dark, and green accent modes with `offenders: []`.
- **Backlog update:**
  - Update `docs/plans/project-posts-backlog.md` to record Task 7 under
    **Already built** and point to Task 8 (**Profile page: Header**) as next.
