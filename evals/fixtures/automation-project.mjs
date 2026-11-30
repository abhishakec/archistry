// A small SFDX project with realistic Account automation, for the automation-map evals and the regression snapshot.
// It has: two active Apex triggers on the same events (a conflict), two before-save flows with no run order that both
// run on create (a conflict), two Process Builder processes (a conflict), ordered after-save flows (no conflict), an
// async flow path, validation / duplicate / workflow rules, a roll-up on a parent object, a delete sequence, inactive
// items, and decoys the generator must ignore (a screen flow, a scheduled flow, other objects).
import fs from 'node:fs';
import path from 'node:path';

export function automationFixture(dir) {
  const D = path.join(dir, 'force-app', 'main', 'default');
  const w = (rel, text) => { const f = path.join(D, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const NS = 'xmlns="http://soap.sforce.com/2006/04/metadata"';
  const x = (root, body) => `<?xml version="1.0" encoding="UTF-8"?>\n<${root} ${NS}>\n${body}\n</${root}>\n`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'sfdx-project.json'), JSON.stringify({ packageDirectories: [{ path: 'force-app', default: true }], sourceApiVersion: '62.0' }));

  const trig = (name, obj, events, status = 'Active') => {
    w(`triggers/${name}.trigger`, `// ${name}\ntrigger ${name} on ${obj} (${events}) {\n  /* trigger body */\n}\n`);
    w(`triggers/${name}.trigger-meta.xml`, x('ApexTrigger', `  <apiVersion>62.0</apiVersion>\n  <status>${status}</status>`));
  };
  trig('AccountTrigger', 'Account', 'before insert, before update, after insert, after update');
  trig('AccountAuditTrigger', 'Account', 'before update, after update');
  trig('AccountLegacyTrigger', 'Account', 'before insert', 'Inactive');
  trig('AccountDeleteGuard', 'Account', 'before delete');
  trig('OpportunityTrigger', 'Opportunity', 'before insert');

  const flow = ({ api, label, obj, trigger, rtt, order, status = 'Active', async = false, type = 'AutoLaunchedFlow', pb = false }) => {
    let body = `  <apiVersion>62.0</apiVersion>\n  <label>${label}</label>\n`;
    if (pb) body += `  <processMetadataValues>\n    <name>ObjectType</name>\n    <value>\n      <stringValue>${obj}</stringValue>\n    </value>\n  </processMetadataValues>\n`;
    body += `  <processType>${type}</processType>\n`;
    if (!pb && trigger) {
      body += `  <start>\n    <object>${obj}</object>\n${rtt ? `    <recordTriggerType>${rtt}</recordTriggerType>\n` : ''}${async ? '    <scheduledPaths>\n      <label>Run asynchronously</label>\n      <pathType>AsyncAfterCommit</pathType>\n    </scheduledPaths>\n' : ''}    <triggerType>${trigger}</triggerType>\n  </start>\n`;
    }
    body += `  <status>${status}</status>`;
    if (order) body += `\n  <triggerOrder>${order}</triggerOrder>`;
    w(`flows/${api}.flow-meta.xml`, x('Flow', body));
  };
  flow({ api: 'Account_Set_Defaults', label: 'Account Set Defaults', obj: 'Account', trigger: 'RecordBeforeSave', rtt: 'Create' });
  flow({ api: 'Account_Normalise_Name', label: 'Account Normalise Name', obj: 'Account', trigger: 'RecordBeforeSave', rtt: 'CreateAndUpdate' });
  flow({ api: 'Account_Tier_Rollout', label: 'Account Tier Rollout', obj: 'Account', trigger: 'RecordAfterSave', rtt: 'CreateAndUpdate', order: 100 });
  flow({ api: 'Account_Notify_Owner', label: 'Account Notify Owner', obj: 'Account', trigger: 'RecordAfterSave', rtt: 'Update', order: 200, async: true });
  flow({ api: 'Account_Delete_Guard', label: 'Account Delete Guard', obj: 'Account', trigger: 'RecordBeforeDelete' });
  flow({ api: 'Account_Old_Process_A', label: 'Account Old Process A', obj: 'Account', pb: true, type: 'Workflow' });
  flow({ api: 'Account_Old_Process_B', label: 'Account Old Process B', obj: 'Account', pb: true, type: 'Workflow' });
  flow({ api: 'Account_Draft_Flow', label: 'Account Draft Flow', obj: 'Account', trigger: 'RecordBeforeSave', rtt: 'Create', status: 'Draft' });
  flow({ api: 'Account_Screen_Flow', label: 'Account Screen Flow', obj: 'Account', type: 'Flow' }); // decoy: screen flow
  flow({ api: 'Account_Nightly_Job', label: 'Account Nightly Job', obj: 'Account', trigger: 'Scheduled' }); // decoy: scheduled
  flow({ api: 'Opportunity_Stage_Flow', label: 'Opportunity Stage Flow', obj: 'Opportunity', trigger: 'RecordAfterSave', rtt: 'Update' });

  const vr = (obj, name, active) => w(`objects/${obj}/validationRules/${name}.validationRule-meta.xml`, x('ValidationRule', `  <fullName>${name}</fullName>\n  <active>${active}</active>\n  <errorConditionFormula>ISBLANK(Industry)</errorConditionFormula>\n  <errorMessage>Industry is required</errorMessage>`));
  vr('Account', 'Require_Industry', true);
  vr('Account', 'Legacy_Check', false);
  w('duplicateRules/Account.Standard_Account_Duplicates.duplicateRule-meta.xml', x('DuplicateRule', '  <actionOnInsert>Block</actionOnInsert>\n  <actionOnUpdate>Allow</actionOnUpdate>\n  <isActive>true</isActive>\n  <masterLabel>Standard Account Duplicates</masterLabel>'));
  w('workflows/Account.workflow-meta.xml', x('Workflow', '  <fieldUpdates>\n    <fullName>Set_Region</fullName>\n  </fieldUpdates>\n  <rules>\n    <fullName>Set_Region_On_Create</fullName>\n    <actions>\n      <name>Set_Region</name>\n      <type>FieldUpdate</type>\n    </actions>\n    <active>true</active>\n    <triggerType>onCreateOnly</triggerType>\n  </rules>\n  <rules>\n    <fullName>Old_Email_Alert</fullName>\n    <active>false</active>\n    <triggerType>onAllChanges</triggerType>\n  </rules>'));
  w('objects/Region__c/fields/Account_Count__c.field-meta.xml', x('CustomField', '  <fullName>Account_Count__c</fullName>\n  <label>Account Count</label>\n  <summaryForeignKey>Account.Region__c</summaryForeignKey>\n  <summaryOperation>count</summaryOperation>\n  <type>Summary</type>'));
  w('assignmentRules/Lead.assignmentRules-meta.xml', x('AssignmentRules', '  <assignmentRule>\n    <fullName>Web_Leads</fullName>\n    <active>true</active>\n  </assignmentRule>'));
  w('autoResponseRules/Lead.autoResponseRules-meta.xml', x('AutoResponseRules', '  <autoResponseRule>\n    <fullName>Thanks_For_Interest</fullName>\n    <active>true</active>\n  </autoResponseRule>'));
  w('escalationRules/Case.escalationRules-meta.xml', x('EscalationRules', '  <escalationRule>\n    <fullName>Priority_Escalation</fullName>\n    <active>true</active>\n  </escalationRule>'));
}
