<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
- KPI module UI lives in src/components/polaris/kpi/KpiModule.tsx and receives catalogue/helpers via props from PolarisApp.jsx — avoids circular imports with the monolithic mockup file.
- KPI catalogue and dashboards share WorkspaceTabs, WorkspaceTree branches and module-scoped theme tokens; keeps sidebar typography and colours consistent without restyling other modules.
- A maximised graph stays in normal flow: DashboardGrid marks it and shared CSS hides sidebars, toolbar and sibling graphs without unmounting them; never a fixed overlay or browser fullscreen, so shell, tabs and status bar stay visible and state survives restore.
- Dashboard and widget actions use the shared ActionMenu with a portaled design-system dropdown; opening actions never changes table or graph dimensions.
- Analyzer query libraries reuse KPI workspace tokens, TreeBranch and ActionMenu with scoped query styling; visual alignment does not alter query criteria or execution.
- KPI time ranges use shared pure UTC conversion/validation rules and an anchored Shadcn calendar selector; dashboard serialization rejects unsupported advanced time fields rather than silently losing them.
- Temporal aggregation is independent of time ranges; calendar buckets call the existing lab formula with exact UTC bounds and bounded concurrency, and unsupported dashboard aggregation metadata is rejected before saving to avoid false calculations or lost inheritance.
- Catalogue-only chart state and unit compatibility live in pure catalogue-charts rules; each panel reads existing lab series independently and shares global time without changing Dashboard limits or formulas.
- Reference catalogue metadata is separate from lab-backed definitions and marked source=reference; query guards never fetch its measurements or fabricate values, even after refresh.
- LiveModule owns the trace stream independently of right-panel tabs; LiveKpiPanel consumes only trace-scoped samples and live-procedures contains tested, conservative observed-state rules to prevent cross-UE data or invented outcomes.

- Read lab data through src/lib/polaris-api resource hooks and adapters, never from UI fixtures; keeps the existing views independent of backend schemas.
- External lab authentication stays with the same-origin reverse proxy; the browser reads its role and never creates a local authority or backend.
- PolarisDataProvider owns the explicit demo mode; caches separate API/demo keys so simulations cannot silently replace real data.
- The /api/v1 relay uses POLARIS_UPSTREAM_TLS_URL (or POLARIS_UPSTREAM_URL) for TLS and optional POLARIS_UPSTREAM_HOST for the lab vhost; this selects the multi-user proxy without skipping certificate validation.
- The /api/v1 relay re-issues lab cookies as SameSite=None; Secure; Partitioned and rejects non same-origin writes; the embedded preview drops Strict cookies, and the origin check replaces their cross-site protection.
- Analyzer session verdicts, chronology and KPIs live in src/components/polaris/analyzer/analysis.ts as pure, tested rules; keeps conclusions traceable to observed messages.
- Administration tabs live in src/components/polaris/admin/; module visibility only filters navigation (never access) and Home/Administration are locked visible to prevent lockout.
- POLARIS UI colours come from semantic tokens in src/styles.css (foreground, ink-2, muted-foreground, subtle, border, border-subtle, surface-2, success/warning/danger + -soft/-line, brand); never add raw hex classes in components — keeps one visual identity. Signalling/procedure colours in inline styles are exempt.
- Analyzer geolocation reads coordinates only from POLARIS data via pure rules in src/components/polaris/analyzer/geo.ts; maps use maplibre-gl + OpenFreeMap, lazy-loaded client-side — never derive or fake positions.

- Keep declaration files for JavaScript modules aligned with their public exports so strict TypeScript consumers can validate imports.
- Home capture stock and traffic presentation stays in pure tested home telemetry rules; explicit server bytes and UE timestamps prevent inferred quotas or invented activity.
- Main navigation measures available width and moves overflowing tabs into the shared dropdown menu; every module stays reachable without a horizontal menu scrollbar.
- The sign-in page uses login.css tokens scoped to .pl-login and keeps /auth/login; login-preference stores only the opted-in username and checkbox, never passwords or tokens — appearance stays independent and the lab owns session expiry.
- Dashboard Builder edits are live: widget editors write straight to the dashboard draft (saved configuration, draft and panel editing state stay distinct), Apply only confirms, Cancel restores, and only the toolbar Save writes to the lab; avoids a preview step and accidental persistence.
- Dashboard technology (ALL/LTE/NR) is a classification only, resolved by the pure dashboardTechnology rule and stored in the dashboard's visual block; ALL is never written, so dashboards that do not use it are saved exactly as before and KPI filters are never touched.
- Dashboard Fullscreen is a mode of DashboardLibrary rendered in normal flow (sidebars and editing controls not rendered), never browser fullscreen; View and Fullscreen show the unsaved draft read-only so switching modes loses nothing.
- Dashboard widget size lives in the persisted layout w/h and is packed by alignWidgets (a height equal to the type default means automatic); no extra widget-level field, because the lab rejects unknown ones.
- Dashboard widget actions, selection outline and resize handles are absolutely positioned overlays; they never reserve content space, so View and Edit render identical dimensions.
- Probe dialogs keep JSON previews inside the form scroll area; preview-only light/dark tokens avoid changing the app theme.
- App media that must display on the lab server lives as real files under public/ and is referenced by root path, never by a Lovable asset pointer; /__l5e asset URLs do not exist outside Lovable hosting.
- Catalogue Display KPI state and the display-versus-data split live as pure rules in catalogue-workspace.ts; a pending graph renders through the existing preview status so nothing is requested before its first OK and the chart renderer stays untouched.
- Catalogue graph height is one workspace-level value with pure step/clamp rules in catalogue-workspace.ts, applied by DashboardGrid as a CSS variable on the grid rows; never stored per widget, so resizing changes no graph setting and triggers no request.
- UI density comes from the --ui-* tokens in src/styles.css (header, control, row, tree-row heights, text) and the shared Button/Input/Select; the root font size is fixed — never zoom/scale the app or grow text with the viewport, larger screens show more content.
- Never write the lab's real address or hostname in tests, comments or documentation; use an RFC 5737 documentation address (192.0.2.x) or example.org. The only tolerated occurrence is the relay's default upstream in src/routes/api/v1/$.ts, due to be removed once POLARIS_UPSTREAM_URL is set.
- Library rows (Queries, Dashboards) share LibraryDataTable pieces: LibraryRatBadge (tone from conditionTone 'RAT'), LibraryVisibility and the query-run action style; never restyle a badge or row action per module, so both libraries stay identical.

- Session column configuration (visibility, order, attribute columns) uses analyzer/session-columns and session-attributes pure rules and travels in the tab's query draft (`sessionColumns`); the browser keeps only the last-used one, so tabs stay independent.
- Sessions columns have one manager (« Colonnes » popup): pinning is `pinned` in its configuration, legacy stores are converted once in session-columns.ts; never a second panel.
- Attribute columns are keyed by id and read values per displayed page (one request per attribute and mode); not sortable or searchable; an unserved occurrence mode stays disabled, never substituted.
- The Interface → Protocol → Message → Attribute selector is always the Query Builder's ProtocolExplorer (`source` or `attributePick`); never a second catalogue browser.
- Procédure/Résultat/Cause query criteria use pure rules in query/outcome-criteria.ts and are encoded/decoded together in filterBody and serverQueryDraft; a 404 on available_procedures disables only the procedure criterion — keeps saved queries round-tripping.
