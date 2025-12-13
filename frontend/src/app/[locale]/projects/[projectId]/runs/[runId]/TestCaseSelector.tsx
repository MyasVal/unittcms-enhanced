import { useState, useEffect, useMemo, ReactNode } from 'react';
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Button,
  DropdownTrigger,
  Dropdown,
  DropdownMenu,
  DropdownItem,
  Selection,
  SortDescriptor,
  Tooltip,
  Avatar,
} from '@heroui/react';
import { ChevronDown, MoveDiagonal, MoreVertical, CopyPlus, CopyMinus, Circle } from 'lucide-react';
import TestCaseDetailDialog from './TestCaseDetailDialog';
import RunCaseStatus from './RunCaseStatus';
import { testRunCaseStatus, priorities } from '@/config/selection';
import { CaseType } from '@/types/case';
import { RunMessages } from '@/types/run';
import { PriorityMessages } from '@/types/priority';
import TestCasePriority from '@/components/TestCasePriority';
import { TestTypeMessages } from '@/types/testType';
import { TestRunCaseStatusMessages } from '@/types/status';
import { MemberType } from '@/types/user';

type Props = {
  cases: CaseType[];
  isDisabled: boolean;
  selectedKeys: Selection;
  onSelectionChange: React.Dispatch<React.SetStateAction<Selection>>;
  onChangeStatus: (changeCaseId: number, status: number) => void;
  onIncludeCase: (includeCaseId: number) => void;
  onExcludeCase: (excludeCaseId: number) => void;
  messages: RunMessages;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  priorityMessages: PriorityMessages;
  testTypeMessages: TestTypeMessages;
  members: MemberType[];
  assignedUsers: Record<number, number | null>;
  onAssignUser: (caseId: number, userId: number | null) => void;
};

export default function TestCaseSelector({
  cases,
  isDisabled,
  selectedKeys,
  onSelectionChange,
  onChangeStatus,
  onIncludeCase,
  onExcludeCase,
  messages,
  testRunCaseStatusMessages,
  testTypeMessages,
  priorityMessages,
  members,
  assignedUsers,
  onAssignUser,
}: Props) {
  const headerColumns = [
    { name: messages.title, uid: 'title', sortable: true, align: 'start' as const },
    { name: messages.priority, uid: 'priority', sortable: true, align: 'center' as const },
    { name: messages.status, uid: 'runStatus', sortable: true, align: 'center' as const },
    { name: messages.assignedTo, uid: 'assignedTo', sortable: false, align: 'center' as const },
  ];

  const [disabledStatusKeys, setDisabledStatusKeys] = useState<string[]>([]);
  const [disabledIncludeExcludeKeys, setDisabledIncludeExcludeKeys] = useState<string[]>([]);
  useEffect(() => {
    if (isDisabled) {
      setDisabledStatusKeys(
        testRunCaseStatus.map((entry) => {
          return entry.uid;
        })
      );
      setDisabledIncludeExcludeKeys(['include', 'exclude']);
    } else {
      setDisabledStatusKeys([]);
      setDisabledIncludeExcludeKeys([]);
    }
  }, [isDisabled]);

  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: 'id',
    direction: 'ascending',
  });

  const sortedItems = useMemo(() => {
    return [...cases].sort((a: CaseType, b: CaseType) => {
      const first = a[sortDescriptor.column as keyof CaseType] as number;
      const second = b[sortDescriptor.column as keyof CaseType] as number;
      const cmp = first < second ? -1 : first > second ? 1 : 0;

      return sortDescriptor.direction === 'descending' ? -cmp : cmp;
    });
  }, [sortDescriptor, cases]);

  const notIncludedCaseClass = 'text-neutral-200 dark:text-neutral-600';

  const isCaseIncluded = (testCase: CaseType) => {
    let isIncluded = false;
    if (testCase.RunCases && testCase.RunCases.length > 0) {
      if (testCase.RunCases[0].editState !== 'deleted') {
        // Even if RunCase[0] exists, if 'deleted' it will be as not included.
        isIncluded = true;
      }
    }

    return isIncluded;
  };

  const renderCell = (testCase: CaseType, columnKey: string): ReactNode => {
    const cellValue = testCase[columnKey as keyof CaseType];
    const isIncluded = isCaseIncluded(testCase);
    const runStatus = testCase.RunCases && testCase.RunCases.length > 0 ? testCase.RunCases[0].status : 0;

    switch (columnKey) {
      case 'title':
        return (
          <Button
            size="sm"
            variant="light"
            className="group justify-start max-w-sm"
            endContent={<MoveDiagonal size={12} className="text-transparent group-hover:text-inherit" />}
            onPress={() => showTestCaseDetailDialog(testCase.id)}
          >
            <span className="truncate">{cellValue as string}</span>
          </Button>
        );
      case 'priority':
        return (
          <div className="flex justify-center">
            <Tooltip content={priorityMessages[priorities[cellValue as number].uid]} placement="top">
              <div className={isIncluded ? '' : notIncludedCaseClass}>
                <Circle size={12} color={priorities[cellValue as number].color} fill={priorities[cellValue as number].color} />
              </div>
            </Tooltip>
          </div>
        );
      case 'runStatus':
        return (
          <div className="flex justify-center">
            <Tooltip
              content={isIncluded ? testRunCaseStatusMessages[testRunCaseStatus[runStatus].uid] : ''}
              placement="top"
            >
              <div>
                <Dropdown>
                  <DropdownTrigger>
                    <Button
                      size="sm"
                      variant="light"
                      isDisabled={!isIncluded}
                      isIconOnly
                      className="min-w-8"
                    >
                      {isIncluded && <RunCaseStatus uid={testRunCaseStatus[runStatus].uid} />}
                    </Button>
                  </DropdownTrigger>
                  <DropdownMenu disabledKeys={disabledStatusKeys} aria-label="test case actions">
                    {testRunCaseStatus.map((runCaseStatus, index) => (
                      <DropdownItem
                        key={runCaseStatus.uid}
                        startContent={<RunCaseStatus uid={runCaseStatus.uid} />}
                        onPress={() => onChangeStatus(testCase.id, index)}
                      >
                        {testRunCaseStatusMessages[runCaseStatus.uid]}
                      </DropdownItem>
                    ))}
                  </DropdownMenu>
                </Dropdown>
              </div>
            </Tooltip>
          </div>
        );
      case 'assignedTo':
        const assignedUserId = assignedUsers[testCase.id];
        const assignedMember = members.find((m) => m.userId === assignedUserId);

        // Combine unassigned option with members for the dropdown
        const userOptions = [
          { userId: null, username: messages.unassigned, avatarPath: null, isUnassigned: true },
          ...members.map((m) => ({
            userId: m.userId,
            username: m.User.username,
            avatarPath: m.User.avatarPath,
            isUnassigned: false,
          })),
        ];

        // Get user initials for avatar
        const getInitials = (username: string) => {
          return username
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
        };

        return (
          <div className="flex justify-center">
            <Tooltip
              content={
                isIncluded
                  ? assignedMember
                    ? assignedMember.User.username
                    : messages.unassigned
                  : ''
              }
              placement="top"
            >
              <div>
                <Dropdown>
                  <DropdownTrigger>
                    <Button
                      size="sm"
                      variant="light"
                      isDisabled={!isIncluded}
                      isIconOnly
                      className="min-w-8"
                    >
                      {isIncluded ? (
                        assignedMember ? (
                          <Avatar
                            size="sm"
                            name={getInitials(assignedMember.User.username)}
                            src={assignedMember.User.avatarPath || undefined}
                            className="w-6 h-6 text-xs"
                          />
                        ) : (
                          <Avatar size="sm" name="?" className="w-6 h-6 text-xs bg-gray-300" />
                        )
                      ) : null}
                    </Button>
                  </DropdownTrigger>
                  <DropdownMenu
                    disabledKeys={isIncluded ? [] : userOptions.map((u) => String(u.userId ?? 'unassigned'))}
                    aria-label="assign user"
                  >
                    {userOptions.map((user) => (
                      <DropdownItem
                        key={user.userId === null ? 'unassigned' : String(user.userId)}
                        onPress={() => onAssignUser(testCase.id, user.userId)}
                        startContent={
                          user.isUnassigned ? null : (
                            <Avatar
                              size="sm"
                              name={getInitials(user.username)}
                              src={user.avatarPath || undefined}
                              className="w-6 h-6 text-xs"
                            />
                          )
                        }
                      >
                        {user.username}
                      </DropdownItem>
                    ))}
                  </DropdownMenu>
                </Dropdown>
              </div>
            </Tooltip>
          </div>
        );
      case 'actions':
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button isIconOnly radius="full" size="sm" variant="light">
                <MoreVertical size={16} />
              </Button>
            </DropdownTrigger>
            <DropdownMenu disabledKeys={disabledIncludeExcludeKeys} aria-label="include or exclude actions">
              <DropdownItem
                key="include"
                startContent={<CopyPlus size={16} />}
                onPress={() => {
                  if (isIncluded) {
                    return;
                  }
                  onIncludeCase(testCase.id);
                }}
              >
                {messages.includeInRun}
              </DropdownItem>
              <DropdownItem
                key="exclude"
                startContent={<CopyMinus size={16} />}
                onPress={() => {
                  if (!isIncluded) {
                    return;
                  }
                  onExcludeCase(testCase.id);
                }}
              >
                {messages.excludeFromRun}
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
        );
      default:
        return cellValue as string;
    }
  };

  const classNames = useMemo(
    () => ({
      wrapper: ['min-w-3xl'],
      th: ['bg-transparent', 'text-default-500', 'border-b', 'border-divider'],
      td: [
        // changing the rows border radius
        // first
        'group-data-[first=true]:first:before:rounded-none',
        'group-data-[first=true]:last:before:rounded-none',
        // middle
        'group-data-[middle=true]:before:rounded-none',
        // last
        'group-data-[last=true]:first:before:rounded-none',
        'group-data-[last=true]:last:before:rounded-none',
      ],
    }),
    []
  );

  const handleSelectionChange = (keys: Selection) => {
    onSelectionChange(keys);
  };

  // Test Case Detail
  const [isTestCaseDetailDialogOpen, setIsTestCaseDetailDialogOpen] = useState(false);
  const [showingTestCaseId, setShowingTestCaseId] = useState<number>(0);
  const showTestCaseDetailDialog = (showTestCaseId: number) => {
    setIsTestCaseDetailDialogOpen(true);
    setShowingTestCaseId(showTestCaseId);
  };
  const hideTestCaseDetailDialog = () => {
    setIsTestCaseDetailDialogOpen(false);
  };

  return (
    <>
      <Table
        isCompact
        removeWrapper
        aria-label="Tese cases table"
        classNames={classNames}
        selectedKeys={selectedKeys}
        selectionMode="multiple"
        sortDescriptor={sortDescriptor}
        onSelectionChange={handleSelectionChange}
        onSortChange={setSortDescriptor}
      >
        <TableHeader columns={headerColumns}>
          {(column) => (
            <TableColumn
              key={column.uid}
              align={column.align}
              allowsSorting={column.sortable}
            >
              {column.name}
            </TableColumn>
          )}
        </TableHeader>
        <TableBody emptyContent={messages.noCasesFound}>
          {sortedItems.map((item) => (
            <TableRow key={item.id} className={isCaseIncluded(item) ? '' : notIncludedCaseClass}>
              {headerColumns.map((column) => (
                <TableCell key={column.uid}>{renderCell(item, column.uid)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <TestCaseDetailDialog
        isOpen={isTestCaseDetailDialogOpen}
        caseId={showingTestCaseId}
        onCancel={hideTestCaseDetailDialog}
        messages={messages}
        priorityMessages={priorityMessages}
        testTypeMessages={testTypeMessages}
      />
    </>
  );
}
