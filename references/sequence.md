# sequence: who calls whom, in what order

Types: `sequence` (integration call order, agent conversations) and
`oauth-flow`.

```json
{
  "type": "sequence",
  "title": "Order Submission",
  "autonumber": true,
  "participants": [
    {
      "id": "rep",
      "label": "Sales Rep",
      "kind": "user",
      "icon": "tile/user:navy"
    },
    {
      "id": "sf",
      "label": "Salesforce",
      "sub": "Order screen flow",
      "kind": "salesforce",
      "icon": "product/sales_cloud"
    },
    {
      "id": "mule",
      "label": "MuleSoft",
      "sub": "Order process API",
      "kind": "integration",
      "icon": "product/mulesoft"
    }
  ],
  "messages": [
    { "from": "rep", "to": "sf", "label": "Activate order" },
    { "from": "sf", "to": "mule", "label": "POST /credit-checks" },
    { "from": "mule", "to": "sf", "label": "200 approved", "kind": "reply" },
    {
      "fragment": "alt",
      "label": "approved",
      "messages": [
        { "from": "sf", "to": "sf", "label": "Set Status = Activated" },
        {
          "from": "sf",
          "to": "mule",
          "label": "Publish Order_Activated__e",
          "kind": "async"
        }
      ],
      "else": [
        {
          "label": "declined",
          "messages": [
            {
              "from": "sf",
              "to": "rep",
              "label": "Show reason",
              "kind": "error"
            }
          ]
        }
      ]
    },
    { "divider": "Fulfilment", "sub": "in the background" },
    { "note": "Retries use the same idempotency key.", "over": ["mule"] }
  ]
}
```

## Fields

| Field          | Meaning                                                                                                                                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `participants` | Left to right in the order written: `{ id, label, sub, kind, color, icon }`. Put the initiator first and keep the main path flowing right. `kind` or `color` (a hex colour) sets the card, lifeline and activation bar |
| `messages`     | Top to bottom in the order written                                                                                                                                                                                     |
| `autonumber`   | `true` puts a numbered circle on the start of every arrow. Off by default; use it when people will talk about the steps                                                                                                |

All participant cards have one size and stand at one distance. The key explains
the arrows only, because every participant carries its own name.

Message entries:

| Entry                                 | Meaning                                                                                                                                                                                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ from, to, label, kind }`           | A message. `from` = `to` draws a self-call                                                                                                                                                                                                          |
| `kind: "sync"` (default)              | Blue solid line, filled arrow: the caller waits. Opens an activation bar on the receiver                                                                                                                                                            |
| `kind: "reply"`                       | Dashed line, open arrow: the response. Closes the activation bar                                                                                                                                                                                    |
| `kind: "async"`                       | Purple solid line, open arrow: event, queue, platform event, notification. The sender does not wait; the receiver is active for as long as it takes part                                                                                            |
| `kind: "error"`                       | Red dashed reply                                                                                                                                                                                                                                    |
| `kind: "create"`                      | Dotted: creates the participant                                                                                                                                                                                                                     |
| `{ fragment, label, messages, else }` | A frame. `fragment` is `alt`, `opt`, `loop`, `par` or `break`; `label` is the condition; `else` is a list of `{ label, messages }`. Every branch is a panel: red when it holds an `error`, green next to one, else blue; `kind` on a branch sets it |
| `{ divider }`                         | A band across the diagram that opens a phase; `sub` adds a few words on it                                                                                                                                                                          |
| `{ note, over }`                      | A note over one participant or spanning several                                                                                                                                                                                                     |

## Rules

- A participant is a system, component or person, named as the reader knows it:
  "Salesforce" with `sub` "REST API", not "Server".
- Label messages with the real operation where it helps:
  `POST /services/oauth2/token`, `Publish Order_Activated__e`,
  `Bulk API 2.0 upsert`.
- Pair every `sync` with a `reply` (or an `error`).
- An answer to the user comes before the background work, not after it: reply
  first, publish the event, and tell the user the outcome with an `async`
  message.
- A callout from Salesforce comes before the record is saved in the same
  transaction.
- Six participants or fewer; fifteen messages or fewer. Split by phase with a
  second diagram rather than shrinking the first.
- Only `alt` / `opt` / `loop` where the branch matters to the reader.

## OAuth and SSO flows

Use one participant per real actor: the user (browser), the client app, the
Salesforce authorization server, and the resource (Salesforce API, or the
service provider for SSO). Typical sets:

| Flow                                   | Participants                                                      | Key messages                                                                                                                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web server (authorization code) + PKCE | User, Client app, Salesforce authorization server, Salesforce API | redirect to `/services/oauth2/authorize` with `code_challenge`; login + consent; redirect with `code`; `POST /services/oauth2/token` with `code_verifier`; tokens; API call with Bearer token |
| JWT bearer (server to server)          | Integration, Salesforce authorization server, Salesforce API      | sign JWT with the certificate key; `POST /token` with `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer`; access token (no refresh token); API call                                     |
| Client credentials                     | Service, Salesforce authorization server, Salesforce API          | `POST /token` with `grant_type=client_credentials`; access token as the run-as user                                                                                                           |
| Refresh token                          | Client app, Salesforce authorization server                       | `POST /token` with `grant_type=refresh_token`; new access token                                                                                                                               |
| Device                                 | Device, User (second screen), Salesforce authorization server     | device code + verification URL; user approves; device polls `/token`                                                                                                                          |
| SAML SSO, SP-initiated                 | User, Salesforce (service provider), Identity provider            | redirect with `AuthnRequest`; authenticate; `SAMLResponse` posted to the ACS URL; session                                                                                                     |

Say in the subtitle which flow it is and when to use it. Start from
`archistry init oauth-flow`.

## Checklist

- Initiator on the left; main path reads left to right, top to bottom.
- Every sync call has a reply or error.
- Secrets, tokens and keys are named, never shown.
