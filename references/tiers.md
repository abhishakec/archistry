# tiers - Data 360 architecture in layers

Type `data-cloud-architecture` with a `layers` list. One tinted band per layer,
its name in a solid block at the left, white cards on a grid of 24 columns.
Modelled on the Salesforce "Data 360 - Customer Zero Implementation" reference
diagram, simplified: data enters at the bottom and is used at the top.

```json
{
  "type": "data-cloud-architecture",
  "title": "Customer 360 on Data 360",
  "subtitle": "Sources feed one governed customer profile",
  "layers": [
    {
      "label": "Applications and agents",
      "cards": [
        {
          "id": "service",
          "label": "Service org",
          "sub": "Companion org",
          "icon": "product/service_cloud",
          "kind": "salesforce",
          "col": 0,
          "span": 12,
          "chips": [{ "label": "Agentforce", "icon": "product/agentforce" }]
        }
      ]
    },
    {
      "label": "Data 360",
      "cards": [
        {
          "id": "d360",
          "label": "Data 360 home org",
          "icon": "product/data_360",
          "kind": "data",
          "col": 0,
          "span": 24,
          "cards": [
            {
              "id": "dlo",
              "label": "Data lake objects",
              "kind": "data",
              "col": 0,
              "span": 10
            },
            {
              "id": "dmo",
              "label": "Data model objects",
              "kind": "data",
              "col": 14,
              "span": 10
            }
          ]
        }
      ]
    },
    {
      "label": "Data platforms",
      "cards": [
        {
          "id": "snow",
          "label": "Snowflake",
          "icon": "brand/snowflake_logo",
          "kind": "external",
          "col": 0,
          "span": 12
        }
      ]
    }
  ],
  "links": [
    { "from": "dlo", "to": "dmo", "role": "copy" },
    {
      "from": "snow",
      "to": "d360",
      "label": "Zero copy",
      "role": "live",
      "both": true
    },
    {
      "from": "d360",
      "to": "service",
      "label": "Data Cloud One",
      "role": "out"
    }
  ]
}
```

- **Card:** `col` (0 to 23, fractions allowed), `span`, `row`, `rows` (height in
  rows), `icon`, `sub`, `chips` (small named items, `chipCols` per line) or
  `cards` (a container with a 24-column grid of its own).
- **Container icon:** a container is a product or an org, so give it that
  product's icon (`product/data_360` on "Data 360 home org"). Left out, a known
  name gets its own; another name gives a NOTE. `false` means no icon.
- **Links are straight.** Two linked cards need columns, or a row, in common;
  the line runs through the middle of what they share, or at column `at`. A
  WARNING names a card that a line would cross: leave a gap there.
- **`role`:** `copy` data is loaded, mapped or processed, `live` zero copy,
  `out` shared, queried or activated. `both` puts an arrow at each end. The key
  explains the ones used; `lineLabels` renames them, `legendLabels` names the
  card colours.

## Facts to keep right

- Ingested or federated, data becomes a data lake object; with zero copy the
  object only points at the outside table. Data lake objects are mapped to data
  model objects; identity resolution makes unified profiles from those.
- One org is the Data 360 home org. Other orgs are companion orgs and see the
  data spaces shared with them through Data Cloud One.
- Zero copy works in both directions for warehouses such as Snowflake:
  federation reads from them, data sharing lets them read Data 360.
- Segments go out by activation (Marketing Cloud, Google, Meta, LinkedIn ads).
  Tableau Next needs Data 360; Tableau Cloud can use its semantic models.
