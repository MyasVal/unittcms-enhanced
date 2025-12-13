# Changelog
All notable changes to this fork will be documented in this file.

## [Unreleased] - 2025-12-13

### Added
- **Automation Status Filter**: Added ability to filter test cases by automation status (Manual, Automated, To Be Automated)
  - Frontend filter UI in test cases page
  - Backend API support with query parameter
  - New `automationStatus.ts` type definitions

- **Test Run User Assignment**: Added ability to assign test cases to users within test runs
  - `assignedTo` field in RunCase model
  - Database migration for new field
  - Frontend UI with user avatars in test case selector
  - Filter by assigned users or unassigned cases
  - Persistence across page reloads

- **Compact Test Case Selector**: Redesigned test case selector in test runs
  - Icon-only display for Priority and Status with tooltips
  - Avatar display for assigned users
  - Removed ID and Actions columns for better space utilization
  - Centered alignment for better visual hierarchy

- **Case Import/Export**: Added support for importing test cases from JSON
  - Import template generation
  - JSON import functionality
  - Validation and error handling

### Fixed
- Fixed Unassigned filter not staying selected after applying
- Fixed long test case names overflow in test run selector
- Added `py3-setuptools` to Dockerfile for Python 3.12 distutils support

### Changed
- Updated test case table to be more compact
- Improved filter synchronization in test run editor
- Enhanced form state management with dirty tracking for user assignments

---

Based on [UnitTCMS](https://github.com/kimatata/unittcms) by kimatata
