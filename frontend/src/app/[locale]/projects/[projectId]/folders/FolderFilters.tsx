'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Selection,
  Input,
} from '@heroui/react';
import { SearchIcon, ChevronDown, X } from 'lucide-react';
import { TagType } from '@/types/folder';

type FolderFiltersProps = {
  allTags: TagType[];
  searchFilter: string;
  selectedTagIds: number[];
  onFilterChange: (search: string, tagIds: number[]) => void;
  filterLabel?: string;
  searchPlaceholder?: string;
  tagsLabel?: string;
  selectTagsLabel?: string;
  clearLabel?: string;
  selectedLabel?: string;
};

export default function FolderFilters({
  allTags,
  searchFilter,
  selectedTagIds,
  onFilterChange,
  filterLabel = 'Filter',
  searchPlaceholder = 'Search folders...',
  tagsLabel = 'Tags',
  selectTagsLabel = 'Select Tags',
  clearLabel = 'Clear',
  selectedLabel = 'selected',
}: FolderFiltersProps) {
  const [search, setSearch] = useState<string>(searchFilter);
  const [selectedTags, setSelectedTags] = useState<Selection>(new Set([]));

  useEffect(() => {
    setSearch(searchFilter);
  }, [searchFilter]);

  useEffect(() => {
    if (selectedTagIds.length > 0) {
      const activeKeys = selectedTagIds.map((id) => id.toString());
      setSelectedTags(new Set(activeKeys));
    } else {
      setSelectedTags(new Set([]));
    }
  }, [selectedTagIds]);

  const handleApplyFilter = () => {
    let tagIds: number[] = [];
    if (selectedTags !== 'all' && selectedTags.size > 0) {
      tagIds = Array.from(selectedTags)
        .map((key) => parseInt(key as string))
        .filter((id) => !isNaN(id));
    }
    onFilterChange(search, tagIds);
  };

  const handleClearFilter = () => {
    setSearch('');
    setSelectedTags(new Set([]));
    onFilterChange('', []);
  };

  const isFilterActive = useMemo(() => {
    return search.length > 0 || (selectedTags !== 'all' && selectedTags.size > 0);
  }, [search, selectedTags]);

  return (
    <div className="px-2 py-2 border-b dark:border-neutral-700">
      <div className="mb-2">
        <Input
          variant="bordered"
          classNames={{
            base: 'max-w-full h-8',
            mainWrapper: 'h-full',
            input: 'text-small',
          }}
          size="sm"
          placeholder={searchPlaceholder}
          startContent={<SearchIcon size={18} />}
          type="search"
          value={search}
          onValueChange={setSearch}
          maxLength={100}
        />
      </div>

      <div className="flex items-center gap-2 mb-2">
        <div className="flex-1">
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-full" endContent={<ChevronDown size={16} />}>
                {selectedTags === 'all' || selectedTags.size === 0
                  ? selectTagsLabel
                  : `${selectedTags.size} ${selectedLabel}`}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              className="max-h-[50vh] overflow-y-auto"
              aria-label="Tag filter"
              selectionMode="multiple"
              selectedKeys={selectedTags}
              onSelectionChange={setSelectedTags}
            >
              {allTags.length > 0 ? (
                allTags.map((tag) => (
                  <DropdownItem key={tag.id.toString()} textValue={tag.name}>
                    <span className="text-sm">{tag.name}</span>
                  </DropdownItem>
                ))
              ) : (
                <DropdownItem key="no-tags" isReadOnly>
                  <span className="text-sm text-neutral-400">No tags available</span>
                </DropdownItem>
              )}
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      <div className="flex justify-between gap-2">
        {isFilterActive && (
          <Button size="sm" variant="light" onPress={handleClearFilter} startContent={<X size={14} />}>
            {clearLabel}
          </Button>
        )}
        <Button
          size="sm"
          variant="solid"
          color="primary"
          onPress={handleApplyFilter}
          className={isFilterActive ? 'ml-auto' : 'w-full'}
        >
          {filterLabel}
        </Button>
      </div>
    </div>
  );
}
