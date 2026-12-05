<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- 3D chrome glyphs render through `src/components/three/ChromeGlyph` (lazy, client-only) so SSR never touches WebGL.
- Auth is demo-only (browser storage in `src/lib/auth.ts`) until a real backend is enabled.
- Workspace navigation uses a controlled Radix modal portal outside the main layout so it never shifts content and provides focus trapping, Escape dismissal, and focus restoration.
- Settings use a collision-aware Radix popover anchored to their trigger; appearance preferences are applied centrally through prefs so every page stays in sync.
- Use `font-sans` (`"Geist"`) with `tabular-nums` for numerical readouts, emails, handles, and folder names; avoid `font-mono` on user-facing UI elements.
- Google Drive features across Cloudup, Vault, and Track (`src/lib/google-drive-vault.ts`, `src/lib/xperter-drive-organizer.ts`) must fetch/upload real Google Drive API data without specimen placeholders, use resumable uploads (`uploadType=resumable`) above 5 MiB, and clear stale tokens on `401`/`403`.
- Scrollable views under `/app/*` must keep top clearance (`pt-16` through `md`) on mobile/tablet and left clearance (`lg:pl-20`) on desktop so content never collides with the fixed navigation menu trigger in `src/routes/app.tsx`.
- Organize core workspaces (`Account` at `/welcome` plus `/app/page-2`..`page-5`) inside a consistent `max-w-[1280px]` Liquid Glass Bento system: a unified `.frost-panel.box-lens-open` Command Header paired with balanced 12-column Bento surfaces, GSAP (`track-motion.ts`) transitions, and `.settings-popover` popups — never scattered narrow cards, duplicate CTA buttons, verbose helper sentences below headings, or unstyled native HTML `<select>` dropdowns.
- Keep global account/finance configuration (`Monthly Salary`, `Currency`, `CSV Portability`, `Mobile Number`, `Personal Email`, `Work Email`, and Vault `Personal Details`) centralized on `/welcome` (**Account**) via `PersonalDetailsRecord` (`savePersonalDetails`) and `track-tracker.ts`, keep Track focused on 3 tabs (`Overview`, `Expenses`, `Investments`), and include email-verified Vault password recovery (`Forgot password?`) without storing non-whitelisted fields on Firestore `users/{uid}`.
- Parse uploaded receipts via `src/lib/indian-receipt-model.ts` + `src/lib/track-receipts.ts` using weighted Indian billing/UPI anchors (`₹`/lakh formatting, trap rejection, arithmetic sum verification, Canvas dark-mode inversion + Tesseract/PDF.js extraction), never guessing amounts from camera/screenshot filenames.
- Keep `/app/messages` unified inside a split Liquid Glass shell with 1-click reply quoting, quick emoji reactions, in-thread match jumping/highlighting, inline media previews (`src/components/messages/ChatMediaViews.tsx`), voice/video calling, and hybrid media storage (`src/lib/chat-media-storage.ts`: Google Drive on web vs local device IndexedDB when running in packaged app builds) keeping Firestore message URIs compact within `firestore.rules` limits.
