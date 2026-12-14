# Texta CSV → Ello contacts

Texta is a separate SMS product. Owners export a CSV from Texta and import it
into Ello for outbound voice campaigns.

## Columns

| Column | Required | Aliases | Notes |
| --- | --- | --- | --- |
| `phone` | yes | `phone_number`, `mobile`, `e164` | US numbers; normalized to E.164 |
| `name` | no | `full_name`, `fullname`, `contact_name` | Most Texta contacts are phone-only |
| `consent_outbound_voice` | no | `consent`, `outbound_consent` | `yes` / `no` |
| `consent_at` | no | `consent_date`, `granted_at` | ISO date; defaults to import time |
| `external_id` | no | `texta_id`, `id` | Optional Texta id |
| `tags` | no | `tag` | Pipe / semicolon / comma separated |

## Rules

- Rows without a valid US phone are skipped with a line error.
- Contacts import even without consent; the compliance gate blocks dials until
  consent exists and the number is not on DNC.
- Import is upsert by `(businessId, phoneE164)`.
- Live campaign dialing is **not** enabled until TCPA review + owner approval.
