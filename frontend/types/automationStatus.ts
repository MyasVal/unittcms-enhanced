type AutomationStatusUidType = 'automated' | 'automation-not-required' | 'cannot-be-automated' | 'obsolete';

type AutomationStatusMessages = {
  automated: string;
  'automation-not-required': string;
  'cannot-be-automated': string;
  obsolete: string;
};

export type { AutomationStatusUidType, AutomationStatusMessages };
