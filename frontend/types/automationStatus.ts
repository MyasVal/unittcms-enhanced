type AutomationStatusUidType =
  | 'not-specified'
  | 'automated'
  | 'automation-not-required'
  | 'cannot-be-automated'
  | 'requires-update'
  | 'obsolete';

type AutomationStatusMessages = {
  'not-specified': string;
  automated: string;
  'automation-not-required': string;
  'cannot-be-automated': string;
  'requires-update': string;
  obsolete: string;
};

export type { AutomationStatusUidType, AutomationStatusMessages };
