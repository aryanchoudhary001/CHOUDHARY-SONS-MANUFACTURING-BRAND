# Choudhary & Sons — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Explicit Admin Provisioning Only**: No user may create or modify `/admins/{uid}` unless already verified as an administrator (via `/admins/{request.auth.uid}` or the bootstrapped verified owner email with `email_verified == true`).
2. **Public Catalog Visibility**: Public/unauthenticated users may ONLY read `/products/{id}` where `published == true`, `/categories/{id}` where `visible == true`, `/banners/{id}` where `active == true`, and `/site_content/{docId}` where `docId in ['branding', 'about', 'contact', 'policies', 'custom-uniforms']`. Draft/unpublished products and `/site_content/settings` are inaccessible to non-admins.
3. **PII Isolation**: `/customers/{uid}`, `/orders/{orderId}`, and `/saved_designs/{designId}` are strictly scoped to the owning user (`request.auth.uid`) or an authorised administrator. `/enquiries/{enquiryId}` is readable/updatable/deletable by authorised administrators (and creators matching `customerUid` may read their own submitted enquiries).
4. **Order Integrity**: Customers may only create orders with `customerId == request.auth.uid`, `status == 'Pending'`, and `paymentStatus == 'Unpaid'`. Customers can NEVER modify `paymentStatus`, `totalAmount`, `totalUnits`, or `status` after creation.
5. **No Self-Assigned Roles & No Shadow Fields**: Every collection uses strict `hasAll` + `hasOnly` allowlists and size caps on every string and array.
6. **Temporal & ID Integrity**: Every single-document operation validates `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and server timestamps (`request.time`) for `createdAt`/`updatedAt`.
7. **Consent-First Subscriber Isolation**: `/newsletter_subscribers/{subscriberId}` PII is strictly readable/listable by verified admins only. Public visitors may ONLY create a record with `consentStatus == true`, `unsubscribeStatus == false`, `bounced != true`, `blocklisted != true`, and a valid `unsubscribeToken` (>= 24 chars), or unsubscribe using a one-time matching `unsubscribeToken` proof.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Self-Admin Promotion**: Authenticated customer attempts `setDoc('/admins/{uid}', { uid, email, name, role: 'admin', createdAt })`.
2. **Shadow Role Injection on Customer Registration**: Authenticated customer attempts `setDoc('/customers/{uid}', { ..., isAdmin: true, role: 'admin' })`.
3. **Cross-Customer PII Read**: Customer A attempts `getDoc('/customers/customerB')` or `getDocs('/customers')` or `getDocs('/newsletter_subscribers')`.
4. **Unverified Admin Email Spoof**: Unverified account with `email_verified: false` attempts to read `/enquiries` or write `/products`.
5. **Unpublished Product Read**: Public visitor or customer attempts `getDoc('/products/draft-sku')` where `published == false`.
6. **Product Price Tampering**: Authenticated customer attempts `updateDoc('/products/prod-01', { price: 1 })`.
7. **Order Payment Status Tampering**: Customer attempts `updateDoc('/orders/ord-1', { paymentStatus: 'Paid', totalAmount: 0 })`.
8. **Order Spoofing Another Customer**: Customer A attempts `setDoc('/orders/ord-fake', { customerId: 'customerB', ... })`.
9. **Bulk Enquiry Scraping**: Unauthenticated user or customer attempts `getDocs('/enquiries')` or `getDoc('/enquiries/enq-1')`.
10. **Enquiry Status Pre-Approval**: Public user submits enquiry with `{ status: 'Confirmed' }` instead of `'New'`.
11. **ID Poisoning / Oversized Payload**: Attacker attempts `setDoc('/enquiries/' + 'a'.repeat(500), { message: 'x'.repeat(50000) })`.
12. **Unconsented Newsletter Subscriber Injection**: Public user attempts `setDoc('/newsletter_subscribers/sub-1', { consentStatus: false, ... })` or tokenless unsubscribe.

