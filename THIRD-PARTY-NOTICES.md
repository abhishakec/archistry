# Third-party notices

Archistry's own code and documentation are licensed under the
[MIT License](LICENSE). The files listed below are third-party works bundled for
convenience. They are **not** covered by the MIT License; each keeps its owner's
copyright and terms.

| Component                                                              | Where in this repo                        | Owner                                                                                                                                                               | Terms                                                                                                                                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform and document-type icons, and older product and industry icons | embedded in `assets/icons/catalog.json`   | Community [drawIo-Salesforce](https://github.com/ehsky/drawIo-Salesforce) library by [@ehsky](https://github.com/ehsky); the artwork depicts Salesforce, Inc. marks | No licence file is published upstream. Included with attribution; see the note below                                                                                            |
| SLDS icons (standard, utility)                                         | embedded in `assets/icons/catalog.json`   | Salesforce, Inc.                                                                                                                                                    | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/), text in [`assets/icons/LICENSE-SLDS-icons.txt`](assets/icons/LICENSE-SLDS-icons.txt). Redistributed unmodified |
| Sora font                                                              | `docs/brand/fonts/` (wordmark and banner) | The Sora Project Authors                                                                                                                                            | [SIL Open Font License 1.1](docs/brand/fonts/OFL-Sora.txt)                                                                                                                      |
| Inter font                                                             | `docs/brand/fonts/` (banner)              | The Inter Project Authors                                                                                                                                           | [SIL Open Font License 1.1](docs/brand/fonts/OFL-Inter.txt)                                                                                                                     |
| JetBrains Mono font                                                    | `docs/brand/fonts/` (banner)              | The JetBrains Mono Project Authors                                                                                                                                  | [SIL Open Font License 1.1](docs/brand/fonts/OFL-JetBrainsMono.txt)                                                                                                             |

## Brand logos and generic icons

`assets/icons/catalog.json` also holds `brand/` logos taken from
[Simple Icons](https://simpleicons.org) (CC0 1.0 public domain dedication) and
`generic/` line icons taken from [Lucide](https://lucide.dev) (ISC licence, ©
Lucide Contributors). The logos remain trademarks of their owners and appear
only to name the product in a diagram. To keep the catalogue to Salesforce icons
only, delete the `brand/` and `generic/` entries.

## Product and industry icons from salesforce.com

Entries whose `source` begins "salesforce.com product icon" (most of `product/`
and `industry/`, and the `cloud/` names that point to the same products) are the
SVG icons that Salesforce shows on its public website
([products](https://www.salesforce.com/products/)). The `source` field names the
original file.

**Ownership.** The artwork belongs to Salesforce, Inc. It is publicly available,
but it is not owned by the author of Archistry, and no licence to it is granted
here. It is not covered by the MIT License.

**Changes.** The files were only made smaller (shorter path data, styles written
as attributes) and their empty margin was trimmed. In the dark theme the viewer
draws a thin light rim around an icon so that its dark parts stay visible.

**Use and removal.** The same terms as in the next section apply: the icons only
identify the products in a diagram, they imply no affiliation or endorsement,
anyone using Archistry must follow the
[Salesforce brand and trademark terms](https://www.salesforce.com/company/legal/),
and the owner can ask for removal by opening an issue.

## Icons cropped from the Salesforce "Agentic Enterprise" slide

Entries whose `source` reads "Salesforce Agentic Enterprise slide (2025),
cropped" (for example `product/ccaas` and `product/supply_chain`, and `brand/`
logos such as `brand/workday`, `brand/microsoft_teams`, `brand/gemini` and
`brand/mistral`) are small crops of a publicly available Salesforce marketing
slide, with the background made transparent.

**Ownership.** These icons and logos are publicly available, but they are not
owned by the author of Archistry and no licence to them is granted here. All
rights in them belong to their respective owners: Salesforce, Inc. for the
Salesforce, Slack, Agentforce, Data 360, MuleSoft and Tableau artwork, and
Microsoft, Google, Amazon (AWS), Oracle, SAP, Adobe, Workday, Snowflake,
Databricks, OpenAI, Anthropic, Meta and Mistral AI for their logos and
wordmarks.

**Use.** They are included only to identify those products in architecture
diagrams that describe systems built with them. They are not modified beyond
cropping and background removal, and their use does not imply any affiliation
with, sponsorship by or endorsement from their owners. Anyone using Archistry is
responsible for following each owner's brand and trademark guidelines.

**Removal.** If you own any of this artwork and want it removed or credited
differently, please
[open an issue](https://github.com/abhishakec/archistry/issues/new/choose) and
it will be removed promptly. To ship Archistry without it, delete these entries
from `assets/icons/catalog.json`; diagrams still build, and affected boxes
simply show no icon.

## Not third-party: the persona avatars

The faces in `assets/icons/avatars/` were drawn for Archistry and are covered by
its [MIT License](LICENSE). Diagrams that show them need no credit line.

## Note on the drawIo-Salesforce icons

The upstream repository does not publish a licence. These icons are included in
good faith, with attribution, so diagrams render without installing a shape
library. If you are the owner and want them removed or credited differently,
please open an issue and it will be done promptly.

If your organisation needs a strictly licence-clean distribution, remove the
`product/`, `cloud/`, `platform/`, `industry/` and `doctype/` entries from
`assets/icons/catalog.json`. Diagrams still build; affected boxes render as
plain cards.

## Trademarks

Salesforce, Agentforce, Data Cloud, Data 360, MuleSoft, Tableau, Slack and
related marks are trademarks of Salesforce, Inc. All other product names, logos
and brands (for example Microsoft, Teams, Dynamics 365, Google, Gemini, AWS,
Oracle, SAP, Adobe, Workday, Snowflake, Databricks, OpenAI, Anthropic, Claude,
Meta, Llama and Mistral AI) are the property of their respective owners. Their
appearance in icons does not imply endorsement. Archistry is an unofficial
community project and is not affiliated with Salesforce, Inc. or any of these
companies.
