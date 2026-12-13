# Central Portfolio Content Management (`/admin/profile`)

A single, owner-only Portfolio Content Management hub inside `/admin`, linked directly from the **Me** account popover (`Edit profile`) and the Admin sidebar, so profile details, experiences, skills, services, testimonials, certificates, and resumes can all be updated in one place without hunting across public pages.

## Design Principles

- **Owner-only:** Built inside `app/admin/`, which enforces `assertOwner()` per page and sets `robots: { index: false, follow: false }`. Visitors keep their existing **Edit headline** and Clerk **Manage account** controls in `MeMenu`.
- **Keep inline public edits:** The quick inline pencil buttons on `/profile`, `/experiences`, and `/certificates` remain intact for fast one-field tweaks while browsing.
- **Reuse existing schemas, actions, and dialog/form primitives:** No duplicated mutations, validation rules, or Cloudinary upload logic. `PersonalInfo` scalar fields save in one unified form; `jsonb` lists (`experiences`, `skills`, `services`, `topVoices`), `Certificates`, and `Resumes` reuse existing editors inside structured tabs.
- **No duplicate project table:** `/admin/posts` already owns the project list, search, stats, and edit links; we enhance `/admin/posts` with a `+ Add project` button and cross-links instead of maintaining two project tables.

---

## Phase 1 — Core Profile Editor & Navigation

**Status:** Done

**Goal:** Give the owner a single form at `/admin/profile` to update all scalar `PersonalInfo` fields at once, plus navigation links from `MeMenu` and the Admin sidebar.

### Tasks

1. **Unified profile schema & action**
   - Add `coreProfileSchema` in `features/profile/schemas.ts` composing:
     - `profileImg`, `coverImg` (nullable URLs)
     - `name`, `industryRole`
     - `city`, `province`, `country`, `email`, `contactNumber`
     - `linkedinLink`, `portfolioLink`, `githubLink`, `facebookLink`, `instagramLink`, `xLink`
     - `about` (rich text validated with `richTextFieldSchema`)
   - Add `updateCoreProfile` (`adminActionClient`) in `features/profile/actions.ts`:
     - Sanitizes `about` with `sanitizeRichTextHtml`.
     - Updates the single `PersonalInfo` row via `saveProfile(...)` (which triggers `updateTag(PERSONAL_INFO_TAG)`).
     - Cleans up removed Cloudinary `profileImg` / `coverImg` assets via `deleteRemovedImages(...)`.
   - Add unit tests for `coreProfileSchema` (valid payload, empty/invalid email rejection, over-limit URLs/text, and nullable image URLs).

2. **Tab shell & Core Profile form UI**
   - Add `Profile` (`user` / `UserPenIcon`) entry to `ADMIN_SECTIONS` in `features/admin/constants.ts` and `ICONS` in `features/admin/components/AdminNav.tsx`.
   - Add a Profile CMS directory (e.g. `features/admin/components/profile/` or `features/profile/components/admin/`) with:
     - `CoreProfileForm.tsx`: `react-hook-form` + `zodResolver(coreProfileSchema)` organized into clean cards (**Photos**, **Identity**, **Location & Contact**, **Social Links**, **About** using `ImageUploadField` and `RichTextEditor`), sticky/bottom **Save changes** bar with unsaved-changes state and toast feedback.
     - Tab bar using `AdminTabs` (`?tab=basic | experience | credentials`), starting with `basic` live and clean placeholders or phase-gated tabs.
   - Create `app/admin/profile/page.tsx` + `app/admin/profile/loading.tsx`:
     - Calls `await assertOwner()` and `await getPersonalInfo()`.
     - Follows static-shell & `noindex` metadata conventions.

3. **`MeMenu` quick entry (owner-only)**
   - In `features/users/components/MeMenu.tsx`, add an **Edit profile** menu item right next to **Admin** gated by `{isAdmin && ...}`, linking to `/admin/profile`.

### Verification (Phase 1)

- `npm run format:check`
- `npm run typecheck`
- `npm run lint`
- `npm test` (including new schema tests)
- `npm run build`
- Visual check on `/admin/profile` at `390px` and `1280px` in light & dark mode + confirm non-owners receive 404.

---

## Phase 2 — Content Management Tabs & Posts Create Button

**Status:** Pending

**Goal:** Turn `/admin/profile` into a complete portfolio content hub (`Experience & Skills` and `Certificates & Resumes` tabs) and add project creation directly in `/admin/posts`.

### Tasks

1. **`Experience & Skills` tab (`?tab=experience`)**
   - Build a clean management section inside `/admin/profile?tab=experience` with 4 cards:
     - **Experiences:** List all `personalInfo.experiences` sorted chronologically with `+ Add experience`, per-row `Edit` (`SingleExperienceEditorDialog`), and delete/reorder controls via `updateExperiences`.
     - **Skills:** Display `personalInfo.skills` categories with `+ Manage skills` (`SkillsEditorDialog`) or direct category preview + edit.
     - **Services:** Display `personalInfo.services` badges with `Edit services` (`ServicesEditorDialog`).
     - **Top Voices (Testimonials):** Display `personalInfo.topVoices` entries with `Edit top voices` (`TestimonialsEditorDialog`).
   - Add a client refresh / state sync handler so edits via dialogs immediately update the tab view cleanly.

2. **`Certificates & Resumes` tab (`?tab=credentials`)**
   - Load `getCertificates()` and `getResumes()` on the server in `app/admin/profile/page.tsx` (when `tab === "credentials"`, or cached in parallel).
   - **Certificates card:** Compact table/list of certificates (title, issuer, acquired date, category) with `+ Add certificate`, `Edit` (`CertificateFormDialog`), and `Delete` (`DeleteCertificate`).
   - **Resumes card:** List configured resumes (`getResumes()`) with direct **Manage resumes** trigger (`ResumesEditorDialog` or inline manager) + links to preview/download.

3. **`+ Add project` & navigation polish on `/admin/posts`**
   - Add a **`+ Add project`** button (`ProjectFormDialog` with `variant="project"`) to the header of `app/admin/posts/page.tsx` so all project CRUD (create, search, stats, edit, delete, hidden comments moderation) works inside `/admin/posts`.
   - Add a compact quick-link strip on `/admin/profile` pointing to `/admin/posts` ("Manage projects & posts →") so every portfolio section is one click away.

### Verification (Phase 2)

- `npm run format:check`
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
- Visual check on `/admin/profile` (all tabs) and `/admin/posts` at `390px` and `1280px` in light & dark mode.
