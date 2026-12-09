# Connecting oracollectivestudios.com to ORA Client Studio

Prepared 2026-12-09 for approval. **Nothing here has been changed yet.** The site was published on 2026-12-09 (DEPLOYMENT-PLAN.md §17), so §4 step 1 is done. DNS was rechecked after publishing and still matches §1 exactly. The DNS cutover waits for your approval.

Sources:
- the domain's public DNS, read through dns.google;
- registry data from Verisign RDAP;
- Base44's guides "Connecting an external domain" and "Sending emails";
- Squarespace's help articles "Edit your domain's DNS records" and "DNS records for web hosting" (last updated 2026-12-07), read 2026-12-09.

## 1. Where the domain is today

| | Value |
| --- | --- |
| Registrar | **Squarespace Domains II LLC** (IANA 895). Squarespace took over Google Domains. Registered 2025-11-26, expires **2027-11-26**. Status: client delete and transfer prohibited (normal locks). |
| DNS host | Squarespace Domains, on Google Cloud DNS nameservers `ns-cloud-a1` to `ns-cloud-a4.googledomains.com`. **Change records in the Squarespace Domains panel. Do not change nameservers.** |
| DNSSEC | Off: no DS or DNSKEY record (checked 2026-12-09). It must stay off, because Squarespace allows an ALIAS record only with DNSSEC off. |

**Current records**, all names that answer publicly:

| Name | Type | Value | Purpose | Action |
| --- | --- | --- | --- | --- |
| `@` | A | `198.49.23.144` | old Squarespace site | **delete** |
| `@` | A | `198.49.23.145` | old Squarespace site | **delete** |
| `@` | A | `198.185.159.144` | old Squarespace site | **delete** |
| `@` | A | `198.185.159.145` | old Squarespace site | **delete** |
| `@` | HTTPS | `1 . alpn=h2,http/1.1 ipv4hint=198.185.159.144,…` | old Squarespace site; browsers can use its address hints | **delete** |
| `www` | CNAME | `ext-sq.squarespace.com` | old Squarespace site | **replace** |
| `@` | MX | `1 smtp.google.com` | **Google Workspace mail for info@** | **keep** |
| `@` | TXT | `v=spf1 include:_spf.google.com ~all` | SPF for Google Workspace | **keep** |
| `google._domainkey` | TXT | `v=DKIM1; k=rsa; p=MIIBIjAN…` | DKIM for Google Workspace | **keep** |
| `_domainconnect` | CNAME | `_domainconnect.domains.squarespace.com` | automatic DNS setup | keep |
| `@` | AAAA | none | | — |
| `@` | CAA | none: any certificate authority may issue | | — |
| `_dmarc` | TXT | none | | optional, see §5 |

Public DNS cannot list every name in a zone. **Before changing anything, take a screenshot of the whole record list in the Squarespace panel.** Keep every record not marked delete or replace above.

## 2. Exact changes, after approval

In Squarespace Domains → `oracollectivestudios.com` → **DNS** (DNS settings):

1. **Back up:** screenshot every record and preset.
2. **Delete:**
   - the four `@` A records;
   - the `@` HTTPS record;
   - the `www` CNAME to `ext-sq.squarespace.com`.

   They usually sit together in a **"Squarespace Defaults"** preset; deleting that preset removes them. **Do not delete the "Google Workspace" preset**, or any MX or TXT record.
3. **Turn off** any domain forwarding or parking for the domain, if shown. It can add hidden records.
4. **Check DNSSEC:** DNS → **DNSSEC**. "DNS Security Extensions" must be **off**, which it is today. Squarespace requires this for an ALIAS record.
5. **Add**, under DNS Settings → **Custom Records** → **Add record** (leave TTL at its default; Name is `@` or `www` only):

   | Type | Name | Data | |
   | --- | --- | --- | --- |
   | **ALIAS** | `@` | `base44.onrender.com` | Base44's preferred root record |
   | CNAME | `www` | `base44.onrender.com` | |

   - Squarespace supports ALIAS for `@`. Its guide: Type **ALIAS**, Name `@`, Data the target domain.
   - An ALIAS sits beside the MX and TXT records at `@` without affecting them.
   - **Fallback only if Squarespace refuses the ALIAS:** use A, `@`, `216.24.57.1` instead. This is Base44's documented alternative. Never add both.
   - Squarespace asks for your password or 2FA when you add each record.
6. **In Base44**, Dashboard → **Domains** → **Connect domain** → `oracollectivestudios.com`:
   - Choose **Connect a different way → Set up manually**, since steps 2–5 are done by hand.
   - On the DNS instructions, pick the **ANAME/ALIAS** tab. Use the **A record** tab only if you used the fallback.
   - Then click **Verify domain**.
   - Connecting the root also connects `www`, which redirects to `oracollectivestudios.com`.
   - Base44 issues the HTTPS certificate itself; with no CAA record, nothing blocks it.
7. **Wait for Verified.** It usually takes minutes; allow up to 48 hours.

**The alternative:** let Base44 do steps 2–5 itself ("Set up DNS for me", by signing in to Squarespace through `_domainconnect`). Base44 says this replaces only the root and `www` records and leaves MX and TXT alone. The automatic route adds an **A** record, not an ALIAS. The manual route is recommended, so the root gets the ALIAS and every change can be checked against the backup.

## 3. What this does and doesn't touch

- **info@ mail keeps working.** The MX, SPF and DKIM records are untouched, and nameservers stay the same.
- **No visitor downtime.** The old Squarespace site isn't active.
- **Rollback:** delete the two new records (the ALIAS, or the fallback A, and the `www` CNAME) and restore the Squarespace ones from the backup. They are also listed above.

## 4. Order of steps: publish first

The published app (`fe1aa34`) still has the old **"Order custom apparel"** page at `/`. The approved ORA intake becomes the homepage only when PR #1 is merged and published. On PR #1, `/` is `LandingPage`: the hero, then the three-chapter intake.

The custom domain serves whatever is **published**. No Base44 page redirects are configured (`url-redirects` is empty), so `/` will show the published homepage.

1. Approve: merge PR #1, then **Publish** from the Base44 editor.
2. Claude runs `live-verify.cjs` on `uppish-ora-studio-flow.base44.app`. It checks that the homepage is the approved intake, that the greeting causes no flash, that leads and limits work, and that anonymous `StudioSetting` reads are refused.
3. Make the DNS changes (§2) and verify the domain in Base44. Only after explicit approval.
4. Claude checks:
   - `https://oracollectivestudios.com` shows the approved intake over HTTPS;
   - `www` redirects to the root;
   - MX, SPF and DKIM are unchanged;
   - an email sent to info@ from outside still arrives.

## 5. Emails once the domain is verified

- **Unregistered customers:** Base44's rule is "a paid plan and a custom domain connected and verified. This is the domain your app is served on, not a custom email sending domain."
  - The app is on Pro.
  - Base44 currently refuses with "Emails to people who aren't registered users of this app need a verified custom domain."
  - So verifying `oracollectivestudios.com` is what enables customer confirmations, and studio alerts to info@ as well, **without** inviting info@ as a user.
- **Sender address:** emails come from Base44's default address until a sending address is set.
- **After verification, Claude tests:**
  - a phone-only test inquiry, which sends the studio alert to info@;
  - an email test inquiry to info@ and to a second inbox you control, which sends the customer confirmation.

  Claude confirms actual arrival in the inbox, not just the "sent" status.
- **Optional, separate approval:** Domains → **Sending address** → **Use your domain**, sender `ORA Collective Studios`, address `info`. Customer replies then reach the studio inbox.
  - It adds the CNAME records Base44 shows and costs about 2 credits per email.
  - Base44 also recommends a DMARC record. The domain has none today; a safe start is `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:info@oracollectivestudios.com`.

## 6. One code follow-up after verification

Email links already accept `oracollectivestudios.com`. When a request arrives on that host, links use it.

The fallback for an untrusted host is still `https://uppish-ora-studio-flow.base44.app`. Once the domain is verified, it should become `https://oracollectivestudios.com`. That is a one-line change on PR #1, made only after the domain works.

## 7. Cutover results (2026-12-09)

**Before the change:**
- The published site showed the approved intake (live `2e49e3e`). Read-only production checks passed 8/8.
- A snapshot of the public DNS was kept for rollback.

**DNS, as changed in Squarespace by the owner:**
- ALIAS `@` → `base44.onrender.com`; CNAME `www` → `base44.onrender.com`.
- The Squarespace Defaults were removed: four A records, the HTTPS record, and `www` → `ext-sq`.

Public DNS afterwards:
- `@` resolves to `216.24.57.16` and `216.24.57.18`. No AAAA, no HTTPS record.
- MX `1 smtp.google.com`, SPF and `_domainconnect` are unchanged.
- DKIM is byte-identical to the pre-cutover copy.

**Base44:**
- Domain added through the API (`6b193ec62dec8564a705fa59`) and linked.
- Verified on the first status check.
- Base44's share URL is now `https://oracollectivestudios.com`.

**Checks on the domain:**

| Check | Result |
| --- | --- |
| HTTPS | Certificate `CN=oracollectivestudios.com`, issued by Google Trust Services WE1, valid until 2027-03-09. Root answers HTTP/2 200. |
| Homepage | The approved intake: title "Begin your project — ORA Collective Studios"; the "Begin your project" button is visible in a browser. |
| www | 301 to `https://oracollectivestudios.com/`, keeping path and query. |
| Privacy | Anonymous reads of `StudioSetting`, `SubmissionThrottle`, `Project`, `ProjectFile` and `ClientProfile` through the domain return `[]`. The HTML has no private settings or studio address. |
| Studio alert | One labelled test inquiry was sent through the domain. "New project inquiry" arrived in the info@ inbox (Gmail Updates tab, not spam) at 12:41:34 UTC. |
| Customer confirmation | "We have your project request" arrived at `info+customer-test@oracollectivestudios.com` (info@ mailbox, Updates tab) at 12:41:35 UTC. |
| Clean-up | The test inquiry and its rows were deleted. Production equals the pre-release backup again. |

### Open issue: customer replies

- Base44's built-in emails come from `no-reply@base44-apps.com`, and Base44 states they cannot set a separate reply-to.
- The customer confirmation says "Reply to this message and you reach the studio directly", but a reply would go to the no-reply address.
- **Fix, needs approval:** §5's optional sending address. Domains → **Sending address** → **Use your domain**, sender `ORA Collective Studios`, address `info`.
  - It adds the CNAME records Base44 lists. MX and the inbox stay as they are.
  - About 2 credits per email.
  - Replies then reach info@.

## 8. Custom sending address (prepared 2026-12-09, awaiting DNS approval)

**Base44 setup:** started through the API.
- Sender name `ORA Collective Studios`, from address `info@oracollectivestudios.com`.
- Status: `pending_user_dns_configuration`; email domain id `6b194f967530d832182ab6aa`.
- Until the records verify, Base44 keeps sending from its default address, so the live site is unaffected.

**Records Base44 issued.** Add them in Squarespace as Custom Records, with Name only (Squarespace adds the domain) and TTL at its default:

| # | Type | Name | Data |
| --- | --- | --- | --- |
| 1 | CNAME | `em` | `u120439145.wl146.sendgrid.net` |
| 2 | CNAME | `s1._domainkey` | `s1.domainkey.u120439145.wl146.sendgrid.net` |
| 3 | CNAME | `s2._domainkey` | `s2.domainkey.u120439145.wl146.sendgrid.net` |
| 4 (recommended) | TXT | `_dmarc` | `v=DMARC1; p=none; adkim=r; aspf=r; pct=100` |

**Safety:**
- `em`, `s1._domainkey`, `s2._domainkey` and `_dmarc` do not exist today, so nothing is overwritten.
- Google Workspace stays as it is: MX, SPF at `@`, and `google._domainkey`. The Base44 records sit beside them, and Base44 needs no SPF or DKIM TXT change.
- DMARC with `p=none` only reports; it never blocks mail. Workspace DKIM (`d=oracollectivestudios.com`) already aligns.

**Rollback:** delete the added records. Mail falls back to Base44's default address once sending is disabled.

