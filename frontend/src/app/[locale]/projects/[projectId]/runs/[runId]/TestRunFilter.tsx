import { useState, useEffect, useContext } from 'react';
import {
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Selection,
  Input,
  addToast,
  Avatar,
} from '@heroui/react';
import { SearchIcon, ChevronDown } from 'lucide-react';
import RunCaseStatus from './RunCaseStatus';
import { RunMessages } from '@/types/run';
import { testRunCaseStatus } from '@/config/selection';
import { TagType } from '@/types/tag';
import { fetchTags } from '@/utils/tagsControls';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import { TestRunCaseStatusMessages } from '@/types/status';
import { MemberType } from '@/types/user';

type TestRunFilterProps = {
  messages: RunMessages;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  projectId: string;
  activeSearchFilter: string;
  activeStatusFilters: number[];
  activeTagFilters: number[];
  activeAssignedUserFilters: number[];
  members: MemberType[];
  onFilterChange: (search: string, statusIndices: number[], tagIds: number[], assignedUserIds: number[]) => void;
};

type Tag = Pick<TagType, 'id' | 'name'>;

export default function TestRunFilter({
  messages,
  testRunCaseStatusMessages,
  onFilterChange,
  projectId,
  activeSearchFilter = '',
  activeStatusFilters = [],
  activeTagFilters = [],
  activeAssignedUserFilters = [],
  members = [],
}: TestRunFilterProps) {
  const tokenContext = useContext(TokenContext);
  const [search, setSearch] = useState<string>('');
  const [selectedStatuses, setSelectedStatuses] = useState<Selection>(new Set([]));
  const [selectedTags, setSelectedTags] = useState<Selection>(new Set([]));
  const [selectedAssignedUsers, setSelectedAssignedUsers] = useState<Selection>(new Set([]));
  const [tags, setTags] = useState<Tag[]>([]);

  useEffect(() => {
    const fetchDataEffect = async () => {
      try {
        const tagsResponse = (await fetchTags(tokenContext.token.access_token, projectId)) || [];
        setTags(tagsResponse);
      } catch (error) {
        logError('Error fetching case tags', error);
        addToast({ title: 'Error', description: 'Error fetching tags', color: 'danger' });
      }
    };
    fetchDataEffect();
  }, [projectId, tokenContext.token.access_token]);

  useEffect(() => {
    setSearch(activeSearchFilter || '');
  }, [activeSearchFilter]);

  useEffect(() => {
    if (activeStatusFilters && activeStatusFilters.length > 0) {
      const activeKeys = activeStatusFilters.map((index) => testRunCaseStatus[index]?.uid).filter((uid) => !!uid);
      setSelectedStatuses(new Set(activeKeys as Iterable<string>));
    } else {
      setSelectedStatuses(new Set([]));
    }
  }, [activeStatusFilters]);

  useEffect(() => {
    if (activeTagFilters && activeTagFilters.length > 0) {
      const activeKeys = activeTagFilters.map((id) => id.toString());
      setSelectedTags(new Set(activeKeys));
    } else {
      setSelectedTags(new Set([]));
    }
  }, [activeTagFilters]);

  useEffect(() => {
    if (activeAssignedUserFilters && activeAssignedUserFilters.length > 0) {
      const activeKeys = activeAssignedUserFilters.map((id) => {
        if (id === -1) {
          return 'unassigned';
        }
        return id.toString();
      });
      setSelectedAssignedUsers(new Set(activeKeys));
    } else {
      setSelectedAssignedUsers(new Set([]));
    }
  }, [activeAssignedUserFilters]);

  const handleStatusSelectionChange = (keys: Selection) => {
    setSelectedStatuses(keys);
  };

  const handleApplyFilter = () => {
    let statusIndices: number[] = [];
    if (selectedStatuses !== 'all' && selectedStatuses.size > 0) {
      statusIndices = Array.from(selectedStatuses)
        .map((key) => testRunCaseStatus.findIndex((status) => status.uid === key))
        .filter((index) => index !== -1);
    }

    let tagIds: number[] = [];
    if (selectedTags !== 'all' && selectedTags.size > 0) {
      tagIds = Array.from(selectedTags)
        .map((key) => parseInt(key as string))
        .filter((id) => !isNaN(id));
    }

    let assignedUserIds: number[] = [];
    if (selectedAssignedUsers !== 'all' && selectedAssignedUsers.size > 0) {
      assignedUserIds = Array.from(selectedAssignedUsers).map((key) => {
        if (key === 'unassigned') {
          return -1; // Special value for unassigned
        }
        return parseInt(key as string);
      });
    }

    onFilterChange(search, statusIndices, tagIds, assignedUserIds);
  };

  const handleClearFilter = () => {
    setSearch('');
    setSelectedStatuses(new Set([]));
    setSelectedTags(new Set([]));
    setSelectedAssignedUsers(new Set([]));
    onFilterChange('', [], [], []);
  };

  return (
    <div className="p-3">
      <div className="mb-3 space-y-1">
        <h3 className="text-default-500 text-small">{messages.caseTitleOrDescription}</h3>
        <Input
          variant="bordered"
          classNames={{
            base: 'max-w-full h-8',
            mainWrapper: 'h-full',
            input: 'text-small',
          }}
          size="sm"
          startContent={<SearchIcon size={18} />}
          type="search"
          value={search}
          onValueChange={setSearch}
          maxLength={100}
        />
      </div>
      <div className="mb-3 flex justify-between gap-2">
        <div className="flex-col space-y-1">
          <h3 className="text-default-500 text-small">{messages.status}</h3>
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-32" endContent={<ChevronDown size={16} />}>
                {selectedStatuses === 'all' || selectedStatuses.size === 0
                  ? messages.selectStatus
                  : `${selectedStatuses.size} ${messages.selected}`}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="Status filter"
              selectionMode="multiple"
              selectedKeys={selectedStatuses}
              onSelectionChange={handleStatusSelectionChange}
            >
              {testRunCaseStatus.map((status) => (
                <DropdownItem
                  key={status.uid}
                  textValue={testRunCaseStatusMessages[status.uid]}
                  startContent={<RunCaseStatus uid={status.uid} />}
                  className="flex items-center"
                >
                  {testRunCaseStatusMessages[status.uid]}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>

        <div className="flex-col space-y-1">
          <h3 className="text-default-500 text-small">{messages.tags}</h3>
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-32" endContent={<ChevronDown size={16} />}>
                {selectedTags === 'all' || selectedTags.size === 0
                  ? messages.selectTags
                  : `${selectedTags.size} ${messages.selected}`}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              className="max-h-[50vh] overflow-y-auto"
              aria-label="Tag filter"
              selectionMode="multiple"
              selectedKeys={selectedTags}
              onSelectionChange={setSelectedTags}
            >
              {tags.map((tag) => (
                <DropdownItem key={tag.id.toString()} textValue={tag.name}>
                  <span className="text-sm">{tag.name}</span>
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>

        <div className="flex-col space-y-1">
          <h3 className="text-default-500 text-small">{messages.assignedTo}</h3>
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-32" endContent={<ChevronDown size={16} />}>
                {selectedAssignedUsers === 'all' || selectedAssignedUsers.size === 0
                  ? messages.assignedTo
                  : `${selectedAssignedUsers.size} ${messages.selected}`}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              className="max-h-[50vh] overflow-y-auto"
              aria-label="Assigned user filter"
              selectionMode="multiple"
              selectedKeys={selectedAssignedUsers}
              onSelectionChange={setSelectedAssignedUsers}
            >
              {[
                // Unassigned option
                <DropdownItem key="unassigned" textValue={messages.unassigned}>
                  <span className="text-sm">{messages.unassigned}</span>
                </DropdownItem>,
                // Members list
                ...members.map((member) => (
                  <DropdownItem
                    key={member.userId.toString()}
                    textValue={member.User.username}
                    startContent={
                      <Avatar
                        size="sm"
                        name={member.User.username
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()
                          .slice(0, 2)}
                        src={member.User.avatarPath || undefined}
                        className="w-6 h-6 text-xs"
                      />
                    }
                  >
                    <span className="text-sm">{member.User.username}</span>
                  </DropdownItem>
                )),
              ]}
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      <div className="flex justify-end">
        <Button className="me-2" size="sm" variant="light" onPress={handleClearFilter}>
          {messages.clearAll}
        </Button>
        <Button size="sm" variant="solid" color="primary" onPress={handleApplyFilter}>
          {messages.apply}
        </Button>
      </div>
    </div>
  );
}
