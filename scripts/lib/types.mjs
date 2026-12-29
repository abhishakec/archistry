// types.mjs — the diagram catalogue: every type a Salesforce project needs, the engine that draws it,
// the question it answers and the delivery stage it belongs to.
import { build as blocks } from './builders/blocks.mjs';
import { build as canvas } from './builders/canvas.mjs';
import { build as tiers } from './builders/tiers.mjs';
import { build as flow, buildAid } from './builders/flow.mjs';
import { build as flowbuilder } from './builders/flowbuilder.mjs';
import { build as sequence } from './builders/sequence.mjs';
import { build as tables } from './builders/tables.mjs';
import { build as mapping } from './builders/mapping.mjs';
import { build as tree } from './builders/tree.mjs';
import { build as branches } from './builders/branches.mjs';
import { build as valuestream } from './builders/valuestream.mjs';
import { build as matrix } from './builders/matrix.mjs';
import { build as timeline } from './builders/timeline.mjs';
import { build as journey } from './builders/journey.mjs';
import { build as aim } from './builders/aim.mjs';
import { build as mockup } from './builders/mockup.mjs';
import { build as wireframe } from './builders/wireframe.mjs';
import { build as layers } from './builders/layers.mjs';

export const STAGES = ['Discover', 'Architect', 'Design', 'Agentforce', 'Build', 'Test', 'Release'];

const T = (name, stage, engine, fn, answers, defaults = {}, aliases = []) => ({ name, stage, engine, fn, answers, defaults, aliases });
export const TYPES = [
  // ---- Discover: requirements, people, scope
  T('stakeholder-map', 'Discover', 'matrix', matrix, 'Who has influence and interest, and how do we engage each group?', { mode: 'quadrant' }, ['power-interest-grid']),
  T('org-chart', 'Discover', 'tree', tree, 'Who reports to whom in the business or the delivery team?', {}, ['team-structure', 'governance-model']),
  T('raci', 'Discover', 'matrix', matrix, 'Who is Responsible, Accountable, Consulted and Informed for each activity?', { mode: 'table' }, ['responsibility-matrix']),
  T('capability-map', 'Discover', 'blocks', blocks, 'Which business capabilities exist, which are in scope, live or a gap, and which system delivers each?', { compact: true }, ['business-capability-map']),
  T('business-process-overview', 'Discover', 'flow', flow, 'What are the main stages of an end-to-end process, which team owns each, and which have a detail map? (one page, 8 to 10 steps)', { direction: 'LR' }, ['process-overview', 'end-to-end-process', 'lead-to-cash', 'l1-process']),
  T('business-process-detail', 'Discover', 'flow', flow, 'What are the steps of one sub-process, who performs them and where are the decisions? (as-is / to-be, BPMN-style swimlanes)', { direction: 'LR' }, ['business-process', 'process', 'swimlane', 'bpmn', 'process-flow', 'approval-process']),
  T('customer-journey', 'Discover', 'journey', journey, 'What does a persona do, think and feel at each stage, and where are the pain points?', {}, ['journey-map', 'user-journey']),
  T('service-blueprint', 'Discover', 'journey', journey, 'How do front-stage, back-stage and systems line up behind each customer step?', {}, []),
  T('user-story-map', 'Discover', 'matrix', matrix, 'Which stories sit under each activity and in which release slice?', { mode: 'board' }, ['story-map', 'moscow', 'board', 'swot', 'kanban']),
  T('system-context', 'Discover', 'canvas', canvas, 'Which people and systems surround the solution and what flows between them?', {}, ['context-diagram']),
  T('fit-gap-analysis', 'Discover', 'matrix', matrix, 'Which requirements are met out of the box, by configuration, by custom build, or not at all?', { mode: 'table' }, ['fit-gap']),
  T('prioritization-matrix', 'Discover', 'matrix', matrix, 'Which backlog items give the most value for the least effort?', { mode: 'quadrant' }, ['value-effort-matrix', 'quadrant']),
  T('persona-map', 'Discover', 'matrix', matrix, 'Who are the personas, what do they need to get done, what frustrates them and what must Salesforce do for each?', { mode: 'table' }, ['persona', 'personas', 'user-personas']),
  T('process-hierarchy', 'Discover', 'tree', branches, 'How does the value chain break down into processes and sub-processes (L0 to L2), and which are in scope?', {}, ['process-decomposition', 'l0-l1-process-map', 'value-chain']),
  T('value-stream-map', 'Discover', 'valuestream', (spec, ctx) => (Array.isArray(spec.steps) ? valuestream : flow)(spec, ctx), 'Where does a record wait, where is it worked on, what is the bottleneck and which Salesforce feature improves each step?', { direction: 'LR' }, ['vsm', 'value-stream']),
  T('current-future-state', 'Discover', 'canvas', canvas, 'What does the current landscape look like, what does the Salesforce-based future look like, and what replaces what?', {}, ['as-is-to-be', 'current-vs-future', 'gap-overview']),
  T('discovery-mind-map', 'Discover', 'tree', branches, 'What is in the discovery scope: context, objectives, stakeholders, current state, pain points, constraints and open questions?', {}, ['mind-map', 'workshop-map', 'scope-map']),
  T('workshop-plan', 'Discover', 'matrix', matrix, 'Which discovery sessions run when, on what topic, with whom and with what output?', { mode: 'table' }, ['workshop-agenda', 'discovery-plan']),
  // ---- Architect: landscape, integration, data, security
  T('system-landscape', 'Architect', 'layers', layers, 'Which layers make up the agentic enterprise (systems of engagement, agency, work and context), which vendors plug into each, and what trust layer and models sit underneath?', {}, ['landscape', 'architecture', 'org-strategy']),
  T('solution-architecture', 'Architect', 'canvas', canvas, 'Which products and components make up this solution and how do they interact?', {}, ['solution', 'architecture-diagram']),
  T('integration-architecture', 'Architect', 'canvas', canvas, 'Which integrations exist, with what pattern, protocol, direction and frequency?', {}, ['integration-landscape', 'integration']),
  T('sequence', 'Architect', 'sequence', sequence, 'In what order do systems and people message each other?', {}, ['integration-sequence', 'sequence-diagram']),
  T('oauth-flow', 'Architect', 'sequence', sequence, 'How does this OAuth / SSO flow authenticate and authorise step by step?', {}, ['sso-flow', 'auth-flow']),
  T('data-model', 'Architect', 'tables', tables, 'Which objects and fields exist and how are they related? (Salesforce ERD notation)', {}, ['erd', 'object-model', 'datamodel']),
  T('data-flow', 'Architect', 'canvas', canvas, 'Where does data originate, how is it transformed and where does it land?', {}, ['data-lineage', 'data-migration-flow']),
  T('data-cloud-architecture', 'Architect', 'canvas', (spec, ctx) => (Array.isArray(spec.layers) ? tiers : canvas)(spec, ctx), 'How does data move through Data 360: ingest, harmonise, unify, analyse and activate?', {}, ['data-360-architecture']),
  T('data-cloud-mapping', 'Architect', 'mapping', mapping, 'Which source fields map to which DLO and DMO fields, with what transformation?', {}, ['field-mapping', 'data-mapping', 'datamapping', 'data-migration-mapping']),
  T('sharing-model', 'Architect', 'blocks', blocks, 'How is record access opened up, layer by layer, from org-wide defaults to manual sharing?', { compact: true }, ['security-model', 'sharing-architecture']),
  T('role-hierarchy', 'Architect', 'tree', branches, 'How does the role hierarchy roll record visibility upward?', {}, ['territory-hierarchy']),
  T('permission-matrix', 'Architect', 'matrix', matrix, 'Which profile or permission set gets which access to which object?', { mode: 'table' }, ['crud-matrix', 'owd-matrix']),
  T('territory-model', 'Architect', 'tree', branches, 'Which territories exist, how do they roll up, who owns each and which rules put an account in it?', {}, ['territory-management', 'ett', 'sales-territories']),
  // ---- Design: behaviour and experience
  T('state-lifecycle', 'Design', 'canvas', canvas, 'Which statuses can a record move through, and what triggers each transition?', {}, ['state-diagram', 'record-lifecycle', 'lifecycle']),
  T('salesforce-wireframe', 'Design', 'wireframe', wireframe, 'What goes on each screen and where does a click lead, before anyone designs or builds it?', {}, ['wireframe', 'lightning-page-wireframe', 'screen-wireframe', 'wireflow', 'page-layout', 'low-fidelity-wireframe']),
  T('lightning-page-mockup', 'Design', 'mockup', mockup, 'What will this Lightning page look like, and how will it work?', {}, ['mockup', 'page-mockup', 'service-console', 'high-fidelity-mockup', 'prototype']),
  T('omni-channel-routing', 'Design', 'canvas', canvas, 'How does work get from each channel through routing and queues to the right agent, and what happens on overflow?', {}, ['omni-channel', 'routing-model', 'queue-routing']),
  T('experience-site-map', 'Design', 'tree', tree, 'Which Experience Cloud pages exist, how are they nested, who sees each and what sits on it?', { stackAt: 3 }, ['site-map', 'portal-map', 'community-site-map']),
  T('class-diagram', 'Design', 'tables', tables, 'Which Apex classes and interfaces exist and how do they depend on each other?', { mode: 'class' }, ['uml-class', 'apex-class-diagram']),
  // ---- Agentforce
  T('agent-interaction-map', 'Agentforce', 'aim', aim, 'How is an AI agent orchestrated: channels, reasoning, subagents (jobs to be done), actions and grounding?', {}, ['aim', 'agent-map', 'agentforce-architecture']),
  T('agent-instruction-diagram', 'Agentforce', 'flow', buildAid, 'Inside one subagent: which instruction steps, actions, prompts and guardrails does the agent follow?', {}, ['aid', 'agent-instruction-design', 'agent-interaction-design', 'topic-design']),
  // ---- Build
  T('environment-strategy', 'Build', 'canvas', canvas, 'Which orgs and sandboxes exist and how do changes move between them?', {}, ['sandbox-strategy', 'org-strategy-environments']),
  T('devops-pipeline', 'Build', 'flow', flow, 'What happens from commit to production, with which gates and checks?', { direction: 'LR' }, ['ci-cd', 'release-pipeline']),
  T('branching-strategy', 'Build', 'flow', flow, 'Which branches exist and how do changes merge between them?', { direction: 'LR' }, ['git-flow']),
  T('flow-logic', 'Build', 'flowbuilder', flowbuilder, 'What does this Salesforce Flow or Apex trigger do, element by element?', {}, ['salesforce-flow', 'automation-logic', 'flowchart', 'decision-tree', 'logic-flow']),
  // ---- Test
  T('test-strategy', 'Test', 'matrix', matrix, 'Which test levels run where, by whom, with what tools and exit criteria?', { mode: 'table' }, ['test-plan']),
  T('traceability-matrix', 'Test', 'matrix', matrix, 'Is every requirement covered by a test, and what is its status?', { mode: 'table' }, ['rtm', 'test-coverage']),
  T('defect-lifecycle', 'Test', 'canvas', canvas, 'How does a defect move from raised to closed?', {}, ['bug-lifecycle']),
  // ---- Release
  T('roadmap', 'Release', 'timeline', timeline, 'What is delivered when, across workstreams and releases?', {}, ['timeline', 'release-roadmap']),
  T('project-plan', 'Release', 'timeline', timeline, 'What are the tasks, durations, dependencies and milestones? (gantt)', {}, ['gantt', 'release-plan', 'sprint-plan']),
  T('cutover-plan', 'Release', 'timeline', timeline, 'What happens hour by hour during go-live, and who owns each step?', {}, ['go-live-plan', 'deployment-runbook']),
  T('risk-matrix', 'Release', 'matrix', matrix, 'Which risks are most likely and most damaging?', { mode: 'quadrant', grid: 5 }, ['risk-heatmap', 'raid']),
];

const INDEX = new Map();
for (const t of TYPES) { INDEX.set(t.name, t); for (const a of t.aliases) if (!INDEX.has(a)) INDEX.set(a, t); }
export function resolveType(name) {
  if (!name) return null;
  const k = String(name).toLowerCase().trim().replace(/[\s_]+/g, '-');
  return INDEX.get(k) || null;
}
// Types of version 1 that have no successor: the message says what to draw instead.
const RETIRED = ['automation-map', 'order-of-execution', 'automation-audit', 'trigger-map', 'automation-inventory', 'trigger-order'];
export function retiredType(name) {
  const k = String(name || '').toLowerCase().trim().replace(/[\s_]+/g, '-');
  return RETIRED.includes(k) ? `the diagram type "${k}" was removed in 2.0. Draw what one Flow or Apex trigger does as "flow-logic", one diagram per automation.` : null;
}
// the field reference of a type: references/<name>.md. Two types have theirs with a sibling, not under the engine's name.
const REFERENCE = { 'data-cloud-architecture': 'tiers', 'agent-instruction-diagram': 'aim' };
export const referenceOf = (t) => `references/${REFERENCE[t.name] || t.engine}.md`;

/** How many letters must change to get from one name to the other. */
function typos(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
export function suggestTypes(name) {
  const k = String(name || '').toLowerCase();
  const words = k.split(/[^a-z0-9]+/).filter(Boolean);
  const near = TYPES.map((t) => [Math.min(...[t.name, ...t.aliases].map((n) => typos(k, n))), t.name]).filter(([d]) => k && d <= Math.max(1, Math.floor(k.length / 4))).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const part = TYPES.filter((t) => words.some((w) => w.length > 2 && (t.name.includes(w) || t.aliases.some((a) => a.includes(w))))).map((t) => t.name);
  return [...new Set([...near, ...part])].slice(0, 6);
}

// One natural-language request per type: used in the README gallery and as trigger examples.
export const ASKS = {
  'stakeholder-map': 'Map our stakeholders on a power / interest grid for the Service Cloud programme.',
  'org-chart': 'Draw the project org chart: our client team and the implementation partner team, and who pairs with whom.',
  'raci': 'Create a RACI for discovery, design, build, test and release across the project roles.',
  'capability-map': 'Build a Lead to Cash capability map: colour it by live, in scope and gap, and show with icons which system delivers each capability.',
  'business-process-overview': 'Give the steering group a one-page Lead to Cash overview: the main stages, who owns them, and a link to the Quote to Order detail.',
  'business-process-detail': 'Diagram the to-be quote-to-order process as swimlanes with the discount approval path.',
  'customer-journey': 'Create an as-is customer journey map for a broadband fault, with pain points and opportunities.',
  'service-blueprint': 'Draw a service blueprint for appliance repair with front stage, back stage and systems.',
  'user-story-map': 'Lay out a user story map for field technicians, sliced into MVP and Release 2.',
  'system-context': 'Draw a system context diagram for the partner portal: users on the left, dependencies on the right.',
  'fit-gap-analysis': 'Turn these requirements into a fit-gap analysis: standard, config, custom or gap.',
  'prioritization-matrix': 'Plot the backlog on a value vs effort matrix.',
  'persona-map': 'Give me the personas for a utilities contact centre: agent, field technician, customer and team lead, with goals and pains.',
  'process-hierarchy': 'Break customer service down into an L0 to L2 process hierarchy and mark what is in scope for phase 1.',
  'value-stream-map': 'Map the value stream of a service case from new to closed: work time, waits, the bottleneck and what Salesforce improves.',
  'current-future-state': 'Show current vs future state for service: legacy systems on the left, the Salesforce target on the right, with what replaces what.',
  'discovery-mind-map': 'Make a discovery mind map for the field service workshop: objectives, stakeholders, pain points, constraints, open questions.',
  'workshop-plan': 'Plan a three-day discovery workshop schedule with sessions, attendees and outputs.',
  'system-landscape': 'Draw our agentic enterprise architecture as layers: systems of engagement (Slack), agency (Agentforce), work (Customer 360 apps) and context (Data 360), with any-vendor panels on the right and a trust layer of AI models underneath.',
  'solution-architecture': 'Draw the solution architecture for order management: Commerce, Sales Cloud, MuleSoft to SAP, Data Cloud and an Agentforce agent.',
  'integration-architecture': 'Show the order-to-cash integration architecture with pattern, protocol and timing on each interface.',
  'sequence': 'Create a sequence diagram for order submission with a synchronous credit check and an async ERP hand-off.',
  'oauth-flow': 'Diagram the OAuth 2.0 web server flow with PKCE for our external client app.',
  'data-model': 'Generate an ERD from ./force-app for Promotion__c, Merchant__c and everything they relate to.',
  'data-flow': 'Show the data migration flow from the legacy CRM through staging and transformation into Salesforce.',
  'data-cloud-architecture': 'Draw the Data Cloud architecture from ingestion to activation.',
  'data-cloud-mapping': 'Here is mappings.csv: build the Data Cloud field mapping diagram, DLO to DMO.',
  'sharing-model': 'Explain our record access design as a layered sharing model, from OWD to manual sharing.',
  'role-hierarchy': 'Draw the role hierarchy for sales and service.',
  'permission-matrix': 'Create an object permission matrix by persona for the permission set groups.',
  'territory-model': 'Draw our sales territory model: regions, countries and segments, with owner, assignment rule and account counts.',
  'state-lifecycle': 'Diagram the Case status lifecycle with what triggers each transition.',
  'salesforce-wireframe': 'Wireframe the screens for escalating a case: the list, the case page and the escalation window, with notes on what is standard and what we build.',
  'lightning-page-mockup': 'Mock up the Case record page in the Service Console so business users can click through it.',
  'omni-channel-routing': 'Show how chat, WhatsApp, email and phone route through Omni-Channel queues and skills to agents, with overflow.',
  'experience-site-map': 'Map the pages of our customer and partner portal by audience, with the components on each page.',
  'class-diagram': 'Draw a class diagram of our Apex trigger framework and service layer.',
  'agent-interaction-map': 'Design an Agent Interaction Map for our service agent: channels, topics, actions and grounding.',
  'agent-instruction-diagram': 'Draw the Agent Instruction Diagram for the Order Status topic with guardrails.',
  'environment-strategy': 'Diagram our sandbox and environment strategy with the promotion path to production.',
  'devops-pipeline': 'Show the CI/CD pipeline from pull request to production with quality gates.',
  'branching-strategy': 'Illustrate our git branching strategy: feature, develop, release, main, hotfix.',
  'flow-logic': 'Turn Case_Escalation.flow-meta.xml into a flow logic diagram.',
  'test-strategy': 'Summarise the test strategy: levels, owners, environments, tools and exit criteria.',
  'traceability-matrix': 'Build a requirements traceability matrix with SIT and UAT status.',
  'defect-lifecycle': 'Draw the defect lifecycle used in SIT and UAT.',
  'roadmap': 'Create a two-release roadmap across Sales, Service, Data Cloud and Agentforce.',
  'project-plan': 'Make a sprint-level gantt for Release 1 with dependencies and milestones.',
  'cutover-plan': 'Draw the go-live weekend cutover plan with owners and the rollback decision point.',
  'risk-matrix': 'Plot the programme risks on a 5 by 5 likelihood / impact matrix.',
};
