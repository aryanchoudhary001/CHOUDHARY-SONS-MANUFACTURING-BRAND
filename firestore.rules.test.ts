/**
 * Choudhary & Sons — Firestore Security Rules Adversarial Test Specification
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when emulators are active.
 * Documents all 12 Dirty Dozen security assertions defined in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  actor: 'anonymous' | 'customer' | 'unverified-admin' | 'admin';
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  rationale: string;
}

export const SECURITY_TEST_SUITE: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Customer cannot self-promote into /admins/{uid}',
    actor: 'customer',
    collection: '/admins/{customerUid}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only verified admins may write /admins documents.',
  },
  {
    id: 2,
    name: 'Customer cannot inject role/isAdmin shadow fields on registration',
    actor: 'customer',
    collection: '/customers/{customerUid}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidCustomer enforces strict hasOnly allowlist without role or isAdmin.',
  },
  {
    id: 3,
    name: 'Customer cannot read another customer profile or list all customers',
    actor: 'customer',
    collection: '/customers/{otherUid}',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'PII isolation limits get to isOwner || isAdmin and list to admins.',
  },
  {
    id: 4,
    name: 'Unverified account spoofing owner email is blocked from /enquiries',
    actor: 'unverified-admin',
    collection: '/enquiries',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerifiedUser requires request.auth.token.email_verified == true.',
  },
  {
    id: 5,
    name: 'Public visitor cannot read unpublished draft product',
    actor: 'anonymous',
    collection: '/products/{draftId}',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Public product get/list enforces published == true.',
  },
  {
    id: 6,
    name: 'Customer cannot tamper with product price or publish state',
    actor: 'customer',
    collection: '/products/{prodId}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Product mutations require isAdmin().',
  },
  {
    id: 7,
    name: 'Customer cannot modify paymentStatus or totalAmount on own order',
    actor: 'customer',
    collection: '/orders/{orderId}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Order updates are restricted strictly to admins.',
  },
  {
    id: 8,
    name: 'Customer cannot create an order attributed to another customerId',
    actor: 'customer',
    collection: '/orders/{orderId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Order creation enforces incoming().customerId == request.auth.uid.',
  },
  {
    id: 9,
    name: 'Anonymous and customer users cannot list or read /enquiries',
    actor: 'customer',
    collection: '/enquiries',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only verified administrators can read enquiry records.',
  },
  {
    id: 10,
    name: 'Public enquiry submission cannot pre-approve status beyond New',
    actor: 'anonymous',
    collection: '/enquiries/{enqId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Enquiry creation enforces incoming().status == "New".',
  },
  {
    id: 11,
    name: 'Oversized document ID or oversized message payload is rejected',
    actor: 'anonymous',
    collection: '/enquiries/{invalidLongId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId (<=128 chars regex) and message.size() <= 2000 block DoW payloads.',
  },
  {
    id: 12,
    name: 'Public visitor can read published products and submit valid New enquiry',
    actor: 'anonymous',
    collection: '/products (published==true) & /enquiries (create New)',
    operation: 'list',
    expected: 'ALLOW',
    rationale: 'Storefront browsing and B2B quotation submission operate securely.',
  },
  {
    id: 13,
    name: 'Customer cannot read, spoof, or delete another customer saved uniform design',
    actor: 'customer',
    collection: '/saved_designs/{otherCustomerDesignId}',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'saved_designs restricts get, list, create, update, and delete strictly to customerUid == request.auth.uid or admins.',
  },
  {
    id: 14,
    name: 'Anonymous user cannot list newsletter_subscribers or inject unconsented/unsubscribed flag tampering',
    actor: 'anonymous',
    collection: '/newsletter_subscribers',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'newsletter_subscribers PII reads require verified admin; public create requires explicit consentStatus == true and consentTimestamp; token unsubscribe requires matching unsubscribeProof.',
  },
  {
    id: 15,
    name: 'Verified admin cannot create /campaigns document with malformed domain-only replyTo',
    actor: 'admin',
    collection: '/campaigns/{campaignId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidCampaign enforces isOptionalEmail(data, "replyTo") with ^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$ so domain-only strings like choudharyandsons.co.in are rejected safely.',
  },
  {
    id: 16,
    name: 'Customer or unverified user cannot list, create, update, or delete /campaigns',
    actor: 'customer',
    collection: '/campaigns',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'All campaign reads, listings, writes, and deletes are strictly scoped to verified administrators via isAdmin().',
  },
  {
    id: 17,
    name: 'Verified admin can create, update across statuses, and delete a modern /campaigns document',
    actor: 'admin',
    collection: '/campaigns/{campaignId}',
    operation: 'update',
    expected: 'ALLOW',
    rationale: 'Verified admin updates across Draft, Scheduled, Sending, Test Sent, Sent, Partially Sent, and Failed pass isValidCampaign(incoming()) and affectedKeys().hasOnly(...) while preserving immutable createdAt/campaignId.',
  },
  {
    id: 18,
    name: 'Verified admin can update legacy campaign CMP-1795714310482 carrying untouched legacy fields',
    actor: 'admin',
    collection: '/campaigns/CMP-1795714310482',
    operation: 'update',
    expected: 'ALLOW',
    rationale: 'isValidCampaignAllowedKeys(hasOnly) is enforced on create while update enforces affectedKeys().hasOnly(...) and supports legacy campaignId/createdAt backfill, preventing untouched legacy keys (e.g., sentCount, headline, id) from rejecting pre-send updates.',
  },
  {
    id: 19,
    name: 'Verified admin cannot inject unknown or shadow fields during /campaigns update',
    actor: 'admin',
    collection: '/campaigns/CMP-1795714310482',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().diff(existing()).affectedKeys().hasOnly([...]) strictly rejects any update touching non-schema keys.',
  },
];

