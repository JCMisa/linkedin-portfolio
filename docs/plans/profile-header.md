# Profile page header redesign

Backlog task 8 (`docs/plans/project-posts-backlog.md`). Today `ProfileBasicInfo`
has a fixed `lg:h-100` container with a `35%` cover, oversized negative avatar
margins (`-mt-17.5 sm:-mt-25`), an `absolute right-2 bottom-2` Resume button
that can crowd the right column, `PenBoxIcon` buttons on photos, and a large text
button in `EditAboutMessageDialog` instead of a section pencil icon.

## Goal

- **Cover photo & avatar:** natural card height (no `lg:h-100` clipping),
  consistent cover height (`h-32 sm:h-44 lg:h-52`) with `object-cover`, and
  balanced 50% avatar overlap (`size-24 -mt-12 sm:size-36 sm:-mt-18 lg:size-40
lg:-mt-20`) across 390px, 768px, and 1280px.
- **Clean LinkedIn-style intro layout:** place name, headline, location,
  `Contact info`, connections, current role/education, and the `Resume` menu in
  a flow layout without overlapping absolute buttons; fix `ProfileCard.tsx`
  avatar `object-fill` -> `object-cover`.
- **Owner edit buttons (camera & pencil):**
  - `<CameraIcon>` buttons on the cover photo (top-right) and profile photo
    (bottom-right rim) with reliable contrast over any image.
  - `<PencilIcon>` in `EditIconButton` across profile sections (`About Me`,
    `Services`, `Skills`, `Top voices`) and a top-right intro `<EditIconButton>`
    menu in `ProfileBasicInfo` for Name, Headline, Contact info, and
    Experience.

## Existing pieces to reuse

- `features/profile/components/ProfileBasicInfo.tsx` — existing state, `save`
  helper, and lazy dialogs (`ImageEditorDialog`, `TextFieldEditorDialog`,
  `ContactInfoEditorDialog`, `ExperiencesEditorDialog`).
- `components/forms/EditIconButton.tsx` — shared section edit icon trigger.
- `components/ui/dropdown-menu.tsx` — intro edit menu trigger.
- `features/resumes/components/ResumeMenu.tsx` — resume view/download picker.

## Phases

### Phase 1: Fix cover photo, avatar overlap & intro layout [DONE]

- Update `features/profile/components/ProfileBasicInfo.tsx`:
  - Drop `lg:h-100` and `h-[35%]`; render cover in `h-32 sm:h-44 lg:h-52`
    with `object-cover` and responsive `sizes`.
  - Resize avatar to `size-24 sm:size-36 lg:size-40` with `-mt-12 sm:-mt-18
lg:-mt-20` (50% overlap) and `border-4 border-card bg-card object-cover`.
  - Move `ResumeMenu` into a clean action row in the intro card body so it
    never collides with the experience/education column; ensure long titles and
    headlines wrap/truncate cleanly at 390px and 1280px.
- Update `features/profile/components/ProfileCard.tsx` to use `object-cover`
  and realistic `width`/`height` on cover and avatar images.

**Verification:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

### Phase 2: Camera & pencil edit buttons [DONE]

- Update `features/profile/components/ProfileBasicInfo.tsx`:
  - Switch cover and profile photo edit triggers to `<CameraIcon>` with
    high-contrast pill styling (`bg-card/90 text-foreground border shadow-sm
hover:bg-card`).
  - Add a top-right `<EditIconButton label="Edit intro" />` dropdown menu in
    the intro body for Name, Headline, Contact info, and Experience (replacing
    the small inline `PenBoxIcon` next to Contact info while keeping dialogs
    lazy-loaded via `admin-dialogs.tsx`).
- Update `components/forms/EditIconButton.tsx` to render `<PencilIcon>` with a
  subtle circular LinkedIn hover surface (`text-muted-foreground hover:bg-accent
hover:text-foreground`).
- Update `features/profile/components/dialogs/EditAboutMessageDialog.tsx` to use
  `<EditIconButton label="Edit about" />` instead of the large text button.

**Verification:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

### Phase 3: Loading skeleton, verification, visual check & backlog update [DONE]

- Update `app/(routes)/profile/loading.tsx` to mirror the updated header cover,
  avatar overlap, action row, and natural height (removing `lg:h-100`).
- Run `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test`,
  `npm run build`, and `first-load-js.mjs`.
- Capture and inspect `/profile` (and `/`) screenshots at 390px, 768px, and
  1280px in light, dark, and green accent modes with `offenders: []`.
- Update `docs/plans/project-posts-backlog.md` to record Task 8 under
  **Already built** and set Task 9 (**Profile page: Sections**) as next.
