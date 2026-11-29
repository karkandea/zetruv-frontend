# CMS improvement roadmap (DEV)
Agreed 2026-11-29. Keep each phase on one scoped branch; QA before merging DEV. No automatic STAGING/PROD promotion.

## Phase 1 — Admin Form & Validation System
- Shared field, helper, required/optional, character counter and inline error.
- Respect API limits and existing data; validate both browser and API; clear errors after correction.
- Preserve HTTP status and model validation errors; Indonesian messages; no raw server stack traces.
- Pending submission lock, success/failure feedback, retain input on error. No automatic retry of mutations.
- Cover catalog, game/category, gallery, buyer fields, banners, editorial, site settings, voucher/flash sale, provider mapping and other operational forms. Record per-module QA and remaining gaps.

## Phase 2 — Product Readiness & Publishing Guard
- Checklist per product kind: information, thumbnail, category/game, enabled sellable variants, price, input schema, stock/codes, supplier mappings, merchandise shipping.
- Distinguish blocking conditions from optional recommendations (e.g. mobile artwork).
- Show actual reasons and deep links to relevant tab; enforce guard server-side, preserve history.
- Test all seven product kinds, publish/unpublish and unavailable inventory.

## Phase 3 — Global UX Handling
- Shared confirmation dialogs with actual impact counts, loading/empty/error/retry, consistent success notifications.
- Unsaved change protection across editor/tab/modal/navigation; session expiry recovery without storing sensitive inputs.
- Consistent timezone display (WIB), preview desktop/mobile, accessible dialogs and keyboard focus.
- Test offline, timeout, expired login, navigation, failed mutation, duplicate clicks, empty and loading states.

## Phase 2 implementation notes
- New products are inactive drafts. Server checks readiness on activation transitions. Existing active products are not automatically unpublished; their warnings remain visible.
- Blocking: saved information/category/game, active variant/pricing/stock, required buyer schema, provider mapping, voucher inventory, merchandise shipping, account attributes. Optional: thumbnail fallback and mobile background.
- Before release: update integration fixtures for draft-first creation, regression-test checkout and all seven kinds, evaluate existing active inventory and define post-publication drift policy.

## Phase 3 implementation checkpoint
- Phase 2 merged/deployed DEV (backend c07dba7, frontend 0ffb9d7), seven-kind integration and regression suites passed.
- Shared async accessible confirmation dialog; catalog impact counts from loaded catalog, no order-count claims. Central dirty navigation guard for registered editors, native beforeunload retained for browser refresh. Session reauth leaves mounted draft in memory and never automatically retries writes. WIB scheduling for banner/voucher and shared admin date display. Loading/error/retry first applied to catalog and selected commerce/home modules.
- Verified 43 unit tests (non-WIB device timezone), build, and synthetic browser QA for catalog load/retry, cancel/Escape/confirmed navigation, HTTP 401 reauth retaining input, impact count and explicit destructive confirmation.
- Remaining: exhaustive QA and coverage of all editors (including variant, article, settings, operational forms), cross-tab/session cases, consistent feedback/toast, actual server impact for pending orders, preview parity, and DEV release verification.

### Phase 3 release checkpoint
- Authoritative read-only deactivation impact endpoint (backend PR #113): related products, active variants, distinct open and paid open orders; existing orders are not automatically cancelled.
- Shared confirmation, scoped modal and navigation protection for catalog subeditors, articles, promotions, settings, account attributes, voucher input, provider mapping and operational order forms. Provider saves preserve other unsaved drafts. Global mutation feedback and same-account reauthentication without automatic writes or persistent drafts; cross-account login resets the old editor.
- 45 unit tests passed; build passed; synthetic browser QA passed for error/retry, dialog cancellation/Escape, session recovery, impact confirmation, variant/article draft protection, provider draft retention, 9 additional routed pages, mobile dialog and cross-account isolation. Backend storefront integration passed.
- Scope limit: impact counts are a snapshot, not a transactional reservation; browser QA covers primary flows and route smoke, not every field/action combination. Existing desktop/mobile previews remain as implemented; complete storefront visual parity is a separate refinement.
