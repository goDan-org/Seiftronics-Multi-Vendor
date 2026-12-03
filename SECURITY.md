# Security Policy

## Supported versions

SeifTronics is under active development. Security fixes are made against the latest code on the default branch. No older release series is currently designated as supported.

| Version | Support |
| --- | --- |
| Latest default branch | Supported on a best-effort basis |
| Older commits / snapshots | Not guaranteed |

## Reporting a vulnerability

**Please do not report security vulnerabilities in public GitHub issues, discussions, pull requests or social media.**

Use GitHub's **Report a vulnerability** feature on this repository to submit a private vulnerability report (Security Advisories), if enabled. Include:
- A clear description and potential impact.
- Affected paths, versions or commits.
- Reproduction steps or a proof of concept that does not access real user data.
- Any suggested mitigation.

If private vulnerability reporting is unavailable, contact the repository maintainers privately through the goDan organization on GitHub and request a secure reporting channel. Do not include secrets, personal data or production customer information in the initial message.

## Response

Maintainers will make a reasonable effort to acknowledge reports, investigate the issue, coordinate a fix and publish an advisory when appropriate. Response and remediation times are best-effort; no fixed service-level agreement is promised.

Please allow maintainers a reasonable opportunity to investigate and release a fix before public disclosure. Good-faith security research is appreciated.

## Deployment security baseline

- Keep Supabase service-role keys and Paystack secret keys server-side only.
- Enforce Supabase Row Level Security and least-privilege policies.
- Never trust client-submitted prices, totals, roles, stock values or payment status.
- Verify Paystack webhook signatures and reconcile amount, currency and order references.
- Use separate development, staging and production credentials.
- Rotate any credential that may have been exposed; removing it from the latest commit does not remove it from Git history.
