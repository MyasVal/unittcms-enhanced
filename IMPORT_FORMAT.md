# Test Case Import Format

## Overview

The test case import feature supports JSON format with full support for test case properties including tags, steps, and all other fields.

## JSON Format

The import file must be a valid JSON array containing test case objects.

### Required Fields

- `title` (string): Test case title - **Required**

### Optional Fields

- `description` (string): Detailed description of the test case
- `priority` (string): Priority level - one of: `critical`, `high`, `medium`, `low` (default: `medium`)
- `type` (string): Test type - one of: `other`, `security`, `performance`, `accessibility`, `functional`, `acceptance`, `usability`, `smokeSanity`, `compatibility`, `destructive`, `regression`, `automated`, `manual` (default: `other`)
- `template` (string): Template type - one of: `text`, `step` (default: `text`)
- `automationStatus` (string): Automation status - one of: `automated`, `automation-not-required`, `cannot-be-automated`, `obsolete` (default: `automation-not-required`)
- `preConditions` (string): Prerequisites or preconditions for the test
- `expectedResults` (string): Expected results of the test
- `tags` (array of strings): Array of tag names (max 5 tags)
  - **Important**: Tags must exist in the project before import. If a tag doesn't exist, the import will fail with an error.
- `steps` (array of objects): Array of test steps
  - Each step object can have:
    - `step` (string): Step description
    - `expectedStepResult` (string): Expected result for this step

## Example

```json
[
  {
    "title": "Login with valid credentials",
    "description": "Verify that a user can successfully log in with valid username and password",
    "priority": "high",
    "type": "functional",
    "template": "step",
    "automationStatus": "automated",
    "preConditions": "User account exists in the system with username 'testuser' and password 'Test123!'",
    "expectedResults": "User is redirected to dashboard and sees welcome message",
    "tags": ["authentication", "smoke"],
    "steps": [
      {
        "step": "Navigate to login page",
        "expectedStepResult": "Login form is displayed"
      },
      {
        "step": "Enter valid username 'testuser'",
        "expectedStepResult": "Username field shows entered value"
      },
      {
        "step": "Enter valid password 'Test123!'",
        "expectedStepResult": "Password field shows masked characters"
      },
      {
        "step": "Click 'Login' button",
        "expectedStepResult": "User is redirected to dashboard page"
      }
    ]
  },
  {
    "title": "Simple test case without steps",
    "description": "Example of a text-based test case without detailed steps",
    "priority": "low",
    "type": "other",
    "template": "text",
    "automationStatus": "automation-not-required",
    "preConditions": "Application is running",
    "expectedResults": "Feature works as expected",
    "tags": [],
    "steps": []
  }
]
```

## Validation Rules

1. **File Format**: Must be valid JSON array
2. **Title**: Required and must be a non-empty string
3. **Priority**: If provided, must be one of the valid priority values
4. **Type**: If provided, must be one of the valid test type values
5. **Template**: If provided, must be one of the valid template values
6. **Automation Status**: If provided, must be one of the valid automation status values
7. **Tags**:
   - Must be an array of strings
   - Maximum 5 tags per test case
   - All tags must exist in the project (create tags before importing)
8. **Steps**: Must be an array of objects with `step` and/or `expectedStepResult` fields

## Error Handling

- If validation fails, the entire import is rolled back (no partial imports)
- Error messages indicate the test case number and specific validation issue
- Tag validation: If a referenced tag doesn't exist, you'll receive an error like:
  ```
  Test case #1: Tag 'authentication' does not exist in the project. Please create the tag first or remove it from the import file.
  ```

## Export Compatibility

You can export test cases in JSON format and use the exported file as a template for import. The export format is fully compatible with the import format.

To export test cases:
1. Navigate to the test cases view
2. Click the export button
3. Select JSON format
4. The downloaded file can be modified and re-imported

## Template

A template file with examples is available at `/template/unittcms-import-template.json` in the application.
