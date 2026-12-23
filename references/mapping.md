# mapping — field-level mapping between stages

Type: `data-cloud-mapping` (aliases `field-mapping`, `data-mapping`,
`data-migration-mapping`). Use it for source → DLO → DMO in Data Cloud, legacy →
Salesforce in a migration, or API payload → object in an integration.

From a spreadsheet:

```bash
archistry mapping-from-csv mappings.csv -o diagrams/mapping.json --title "CRM to Data Cloud Mapping"
```

CSV header (case-insensitive, extra columns ignored): `source_object`,
`source_field`, `target_dmo`, `target_field` are required; `source_system`,
`category`, `mapping_type` are optional. `mapping_type` of `direct` or empty
draws a plain line; anything else becomes the label (`formula: TRIM` → "TRIM").
If the user's sheet has other column names, rewrite a conforming CSV.

Hand-written:

```json
{
  "type": "data-cloud-mapping",
  "title": "Customer Profile",
  "stages": [
    {
      "label": "Source",
      "sub": "Data streams",
      "kind": "salesforce",
      "tables": [
        {
          "id": "crm",
          "label": "Contact",
          "api": "Sales Cloud",
          "icon": "standard/contact",
          "fields": [
            { "name": "Id", "key": true },
            "FirstName",
            "Email"
          ]
        }
      ]
    },
    {
      "label": "Data Lake Objects",
      "sub": "DLO",
      "kind": "data",
      "tables": [
        {
          "id": "dlo",
          "label": "Contact_Home",
          "api": "Contact_Home__dll",
          "fields": [
            { "name": "Id__c", "key": true },
            "FirstName__c",
            "Email__c"
          ]
        }
      ]
    },
    {
      "label": "Data Model Objects",
      "sub": "DMO",
      "kind": "purple",
      "tables": [
        {
          "id": "ind",
          "label": "Individual",
          "api": "ssot__Individual__dlm",
          "fields": [{ "name": "Individual ID", "key": true }, "First Name"]
        }
      ]
    }
  ],
  "maps": [
    { "from": "crm.Id", "to": "dlo.Id__c", "kind": "key" },
    { "from": "crm.FirstName", "to": "dlo.FirstName__c" },
    { "from": "crm.Email", "to": "dlo.Email__c" },
    { "from": "dlo.Id__c", "to": "ind.Individual ID", "kind": "key" },
    { "from": "dlo.FirstName__c", "to": "ind.First Name" }
  ]
}
```

| Field    | Meaning                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------- |
| `stages` | Two or more columns, left to right: `{ label, sub, kind, tables }`                                |
| `tables` | `{ id, label, api, icon, fields }`. `api` is a small second line (system, API name, DMO category) |
| `fields` | Strings or `{ name, type, key }`. Every field is a row that a map can attach to                   |
| `maps`   | `{ from: "<tableId>.<field name>", to: "<tableId>.<field name>", label, kind, note }`             |
| `gap`    | Space between stages (default 250 when a gap is drawn with curves, 150 with labels, else 96)      |

| Map `kind`              | Drawn as                          | Use for                                                                |
| ----------------------- | --------------------------------- | ---------------------------------------------------------------------- |
| `direct` (default)      | grey line                         | Copy as is                                                             |
| `transform` / `formula` | blue line with the rule as label  | Formula, concatenation, format change. Default when a `label` is given |
| `key`                   | orange line                       | Primary key and identity fields                                        |
| `lookup`                | grey dashed line                  | Foreign key resolved to another object                                 |
| `default`               | grey dotted line                  | Constant or default value                                              |

How a gap between two stages is drawn:

- **Fields face each other** (same row, or up to two rows apart): plain arrows.
- **Any line runs further up or down**: the whole gap is drawn like the Data 360
  field mapping page, with a ring on every field, a curve to a small arrow pill
  beside the target field, and a straight line into it. Sources of one target
  share its pill, and a rule they all share is written in the pill. An empty
  ring is a field that is not mapped onwards.

In the HTML editor, a stage has a Title and a Subtitle, and an object has a
Title, a Subtitle and its Fields: rename, add or remove fields there, and use
Connect to map one field to another. An arrow pill is a shape of its own there:
drag it, stretch it, write the rule in it, recolour it or delete it (its lines go
with it); the lines follow.

Rules:

- List every field you want the reader to see, mapped or not. Unmapped fields
  are greyed, which is how the diagram shows what is left behind.
- Keep labels to the rule itself (`LOWER()`, `TRIM()`). Longer logic goes in
  `note`.
- Order fields so most lines run straight across.
- About 30 mappings per page. Split by source object or by DMO beyond that.
- For Data Cloud, name DMOs as they appear in the data model (`Individual`,
  `Contact Point Email`, `Unified Individual`) and show the API name in `api`.
- Give a DLO its full API name in `api` (`Contact_Home__dll`), never only the
  suffix. A CRM data stream names it `<Object>_Home__dll`, and its fields end in
  `__c`.
- A formula adds a **new** field to the DLO beside the ingested one
  (`email_address__c` and `email_normalized__c`), so draw both.
- One DLO field can feed several DMO fields, but a DMO field takes only one
  field from each DLO.
- `Party` on a Contact Point DMO holds the `Individual ID`, so map the same DLO
  key to both.
