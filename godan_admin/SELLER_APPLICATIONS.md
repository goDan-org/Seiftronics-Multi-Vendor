# Seller application workflow

This migration adds seller applications with a pending/approved/rejected lifecycle and a review RPC.

## Applicant flow
- Signed-in users submit a business name, contact phone, and optional business description.
- Applicants can read their own application and status.
- Applicants cannot edit or delete a submitted application through RLS.

## Admin review
- Admins with `sellers.write` can review pending applications through `review_seller_application(application_id, decision, note)`.
- Decisions are `approved` or `rejected`; only pending applications can be reviewed.
- Approval sets `profiles.is_seller = true`.
- Reviewers cannot approve/reject their own application.

## Security notes
- The RPC runs as SECURITY DEFINER with a fixed search path and checks the capability itself.
- RLS allows applicants to insert only their own pending application.
- This workflow does not yet create seller storefronts, seller payout accounts, or seller inventory privileges. Those are separate follow-up features.
