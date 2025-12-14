export type PageType = {
  params: {
    locale: string;
  };
};

export type GlobalRoleType = {
  uid: 'administrator' | 'user';
};

export type MemberRoleType = {
  uid: 'manager' | 'developer' | 'reporter';
};

export type AutomationStatusType = {
  uid:
    | 'not-specified'
    | 'automated'
    | 'automation-not-required'
    | 'cannot-be-automated'
    | 'requires-update'
    | 'obsolete';
  chartColor?: string;
};

export type TemplateType = {
  uid: 'text' | 'step';
};
