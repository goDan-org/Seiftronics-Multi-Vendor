# Open-source and production-readiness checklist

This checklist separates publishing reusable source code from operating a safe live marketplace.

## Repository and licensing

- [x] Repository visibility is Public.
- [ ] Confirm that the organization has authority to license every original file under MIT.
- [ ] Review bundled fonts, icons, photos, illustrations, copied snippets and other assets for third-party license compatibility.
- [ ] Keep third-party notices and licenses intact.
- [ ] Confirm that the MIT license copyright attribution is correct.
- [ ] Keep SeifTronics/goDan trademarks and logos outside the MIT grant; see [TRADEMARKS.md](../TRADEMARKS.md).

## Public-repository security review

- [ ] Review the complete Git history for credentials, private keys, database dumps, customer data and private operational documents.
- [ ] Rotate any credential that has ever been committed or exposed; deleting it from the latest tree is not sufficient.
- [ ] Review GitHub Actions logs, artifacts, deployment output and issue/PR history for accidental disclosure.
- [ ] Review every environment example and configuration file before release.
- [ ] Confirm production secrets exist only in the relevant secret manager.
- [ ] Confirm Supabase RLS, storage policies and privileged functions are least-privilege.
- [ ] Confirm no real customer or payment data is present in fixtures, screenshots or docs.

A source-tree scan cannot prove that the entire Git history is free of secrets. Use a dedicated history scanner and review its findings before relying on this checklist.

## Local development and CI

- [ ] Verify root storefront install, typecheck, lint and build on a clean environment.
- [ ] Verify standalone admin install and build.
- [ ] Verify Vendor Hub typecheck and Cloudflare build.
- [ ] Verify Worker dry-run and webhook tests using test credentials.
- [ ] Review GitHub Actions workflows and pin third-party actions to immutable commit SHAs for hardened supply-chain security.
- [ ] Ensure workflows have minimal permissions and do not expose secrets to untrusted pull-request code.

## Production readiness

- [ ] Create separate development, staging and production Supabase projects.
- [ ] Review and test all migrations before production application.
- [ ] Verify auth redirect allowlists, email configuration and account recovery.
- [ ] Verify RLS for customers, sellers, resellers, admins, orders, payments and storage.
- [ ] Configure Cloudflare Pages projects for storefront, admin and Vendor Hub.
- [ ] Configure Worker secrets and exact CORS allowlist.
- [ ] Configure Paystack test and live credentials separately.
- [ ] Test payment success, failure, duplicate webhook, invalid signature, wrong amount/currency and order release.
- [ ] Verify order fulfillment, shipping calculations, refunds, payouts and reconciliation.
- [ ] Complete privacy policy, terms, refund policy and customer-support contact information.
- [ ] Confirm real stock, shipping routes, delivery estimates and service coverage.
- [ ] Test monitoring, backups, incident response and rollback.
- [ ] Verify production domains, TLS and DNS.

## Launch notes

A public GitHub repository is not the same thing as a deployed production service. MIT-licensed code may be free to use, but Cloudflare, Supabase, domains, email, storage, observability and payment processing are third-party services with their own pricing, limits and terms.
