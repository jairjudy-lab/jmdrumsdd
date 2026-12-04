# Security Specification — JM Drums ABC Catálogo Digital

## 1. Data Invariants
1. **Public vs. Internal Separation**: Internal financial fields (`supplier`, `acquisitionValue`, `transportCost`, `maintenanceCost`, `additionalCosts`, `totalCost`, `marginPercent`, `suggestedPrice`) reside exclusively in `/product_internals/{productId}` and `/stock_history/{historyId}`. Public users can never read, list, or write these collections.
2. **Published Gate on Public Catalog**: Unauthenticated or non-admin users can only `get` or `list` documents in `/public_products` where `resource.data.isPublished == true`. Drafts (`Aguardando cadastro` / `isPublished == false`) are strictly restricted to verified admins.
3. **Verified Admin Identity & Zero Self-Elevation**: Administrative writes require `request.auth != null`, `request.auth.token.email_verified == true`, and membership via either the verified bootstrap admin (`jairjudy@gmail.com`) or an explicit document in `/admins/{uid}` managed only by the bootstrap admin.
4. **Immutable Audit Fields & Server Timestamps**: `createdAt` is verified equal to `request.time` on creation and immutable on updates. `updatedAt` is verified equal to `request.time` on every write.
5. **Bounded Payloads & Strict Allowlists**: Every document creation enforces `hasAll` + `hasOnly` key checks, bounded string `.size()` limits, valid enum constraints, bounded array sizes, and `isValidId()` on all document path parameters.

## 2. The "Dirty Dozen" Payloads (Adversarial Checks)
1. **Unauthenticated read of `/product_internals/{id}`** -> Expected: `PERMISSION_DENIED`.
2. **Unverified email spoofing `jairjudy@gmail.com` (`email_verified: false`) writing `/public_products/{id}`** -> Expected: `PERMISSION_DENIED`.
3. **Public user listing `/public_products` without `where('isPublished', '==', true)`** -> Expected: `PERMISSION_DENIED`.
4. **Public user attempting `get` on unpublished `/public_products/{draftId}`** -> Expected: `PERMISSION_DENIED`.
5. **Non-admin signed-in user attempting to create `/admins/{ownUid}`** -> Expected: `PERMISSION_DENIED`.
6. **Shadow update injecting unknown field `isVerified: true` on `/public_products/{id}`** -> Expected: `PERMISSION_DENIED`.
7. **Invalid document ID (`../bad/id` or >128 chars) on `/categories/{id}`** -> Expected: `PERMISSION_DENIED`.
8. **Type poisoning (`salePrice: "free"`) on `/public_products/{id}`** -> Expected: `PERMISSION_DENIED`.
9. **Denial of wallet oversized string (>5000 chars) on `commercialDescription`** -> Expected: `PERMISSION_DENIED`.
10. **Client-forged `createdAt` timestamp not equal to `request.time`** -> Expected: `PERMISSION_DENIED`.
11. **Attempting to mutate immutable `createdAt` during `update` on `/public_products/{id}`** -> Expected: `PERMISSION_DENIED`.
12. **Unauthenticated `list` on `/media_assets` or `/stock_history`** -> Expected: `PERMISSION_DENIED`.
