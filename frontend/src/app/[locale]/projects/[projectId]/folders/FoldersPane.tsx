'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { Tree } from 'react-arborist';
import FolderDialog from './FolderDialog';
import FolderItem from './FolderItem';
import FolderFilters from './FolderFilters';
import { fetchFolders, createFolder, updateFolder, deleteFolder } from './foldersControl';
import { usePathname, useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import useGetCurrentIds from '@/utils/useGetCurrentIds';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { FolderType, FoldersMessages, TreeNodeData, TagType } from '@/types/folder';
import { logError } from '@/utils/errorHandler';
import { buildFolderTree } from '@/utils/buildFolderTree';
import { emitMoveEvent } from '@/utils/testCaseMoveEvent';

type Props = {
  projectId: string;
  messages: FoldersMessages;
  locale: string;
};

export default function FoldersPane({ projectId, messages, locale }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const context = useContext(TokenContext);
  const [treeData, setTreeData] = useState<TreeNodeData[]>([]);
  const [allFolders, setAllFolders] = useState<FolderType[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<FolderType | null>(null);
  const { folderId } = useGetCurrentIds();
  const [isFolderDialogOpen, setIsFolderDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null);
  const [parentFolderId, setParentFolderId] = useState<number | null>(null);

  // Filter state
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);

  useEffect(() => {
    async function fetchDataEffect() {
      if (!context.isSignedIn()) {
        return;
      }
      try {
        const fetchedFolders: FolderType[] = await fetchFolders(context.token.access_token, Number(projectId));
        setAllFolders(fetchedFolders);
        const tree = buildFolderTree(fetchedFolders);
        setTreeData(tree);

        if (tree.length === 0) {
          return;
        }

        const selectedFolderFromUrl = fetchedFolders.find((folder) => folder.id === folderId);
        setSelectedFolder(selectedFolderFromUrl ? selectedFolderFromUrl : null);

        if (pathname === `/projects/${projectId}/folders`) {
          const smallestFolderId = Math.min(...fetchedFolders.map((folder) => folder.id));
          router.push(`/projects/${projectId}/folders/${smallestFolderId}/cases`, { locale });
        }
      } catch (error: unknown) {
        logError('Error fetching folders:', error);
      }
    }

    fetchDataEffect();
  }, [context, folderId, locale, pathname, projectId, router]);

  // Get all unique tags from all folders
  const allTags = useMemo<TagType[]>(() => {
    const tagMap = new Map<number, TagType>();
    allFolders.forEach((folder) => {
      if (folder.tags && folder.tags.length > 0) {
        folder.tags.forEach((tag) => {
          if (!tagMap.has(tag.id)) {
            tagMap.set(tag.id, tag);
          }
        });
      }
    });
    return Array.from(tagMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [allFolders]);

  // Filter folders based on search and tags
  const filteredTreeData = useMemo<TreeNodeData[]>(() => {
    if (!searchFilter && selectedTagIds.length === 0) {
      return treeData;
    }

    const filterFolder = (folder: FolderType): boolean => {
      // Filter by name
      if (searchFilter && !folder.name.toLowerCase().includes(searchFilter.toLowerCase())) {
        return false;
      }

      // Filter by tags - folder must have at least one of the selected tags
      if (selectedTagIds.length > 0) {
        const folderTagIds = folder.tags?.map((tag) => tag.id) || [];
        const hasMatchingTag = selectedTagIds.some((tagId) => folderTagIds.includes(tagId));
        if (!hasMatchingTag) {
          return false;
        }
      }

      return true;
    };

    const filterTree = (nodes: TreeNodeData[]): TreeNodeData[] => {
      const filtered: TreeNodeData[] = [];

      for (const node of nodes) {
        const folder = allFolders.find((f) => f.id === node.folderData.id);
        if (!folder) continue;

        const matchesFilter = filterFolder(folder);
        const filteredChildren = node.children ? filterTree(node.children) : [];

        // Include node if it matches filter OR has matching children
        if (matchesFilter || filteredChildren.length > 0) {
          filtered.push({
            ...node,
            children: filteredChildren.length > 0 ? filteredChildren : node.children,
          });
        }
      }

      return filtered;
    };

    return filterTree(treeData);
  }, [treeData, searchFilter, selectedTagIds, allFolders]);

  const handleFilterChange = (search: string, tagIds: number[]) => {
    setSearchFilter(search);
    setSelectedTagIds(tagIds);
  };

  const openDialogForCreate = (folderId: number | null = null) => {
    setParentFolderId(folderId);
    setIsFolderDialogOpen(true);
    setEditingFolder(null);
  };

  const closeDialog = () => {
    setIsFolderDialogOpen(false);
    setEditingFolder(null);
    setParentFolderId(null);
  };

  const onSubmit = async (name: string, detail: string) => {
    if (editingFolder) {
      await updateFolder(context.token.access_token, editingFolder.id, name, detail, projectId, parentFolderId);
    } else {
      await createFolder(context.token.access_token, name, detail, projectId, parentFolderId);
    }
    const fetchedFolders: FolderType[] = await fetchFolders(context.token.access_token, Number(projectId));
    setAllFolders(fetchedFolders);
    const tree = buildFolderTree(fetchedFolders);
    setTreeData(tree);
    closeDialog();
  };

  const onEditClick = (folder: FolderType) => {
    setEditingFolder(folder);
    setParentFolderId(folder.parentFolderId);
    setIsFolderDialogOpen(true);
  };

  const [isDeleteConfirmDialogOpen, setIsDeleteConfirmDialogOpen] = useState(false);
  const [deleteFolderId, setDeleteFolderId] = useState<number | null>(null);

  const closeDeleteConfirmDialog = () => {
    setIsDeleteConfirmDialogOpen(false);
    setDeleteFolderId(null);
  };

  const onDeleteClick = (deleteFolderId: number) => {
    setDeleteFolderId(deleteFolderId);
    setIsDeleteConfirmDialogOpen(true);
  };

  const onConfirm = async () => {
    if (deleteFolderId) {
      await deleteFolder(context.token.access_token, deleteFolderId);
      const fetchedFolders: FolderType[] = await fetchFolders(context.token.access_token, Number(projectId));
      setAllFolders(fetchedFolders);
      const tree = buildFolderTree(fetchedFolders);
      setTreeData(tree);
      router.push(`/projects/${projectId}/folders`, { locale });
      closeDeleteConfirmDialog();
    }
  };

  // **************************************************************************
  // move test case
  // **************************************************************************
  const handleDragOver = (e: React.DragEvent) => {
    e.stopPropagation();
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, dropFolderId: string) => {
    e.stopPropagation();
    const ids = JSON.parse(e.dataTransfer.getData('application/json'));
    emitMoveEvent(ids, Number(dropFolderId));
  };

  return (
    <>
      <div className="w-80 min-h-[calc(100vh-64px)] border-r-1 dark:border-neutral-700 flex flex-col">
        <Button
          startContent={<Plus size={16} />}
          size="sm"
          variant="bordered"
          className="m-2"
          isDisabled={!context.isProjectDeveloper(Number(projectId))}
          onPress={() => openDialogForCreate()}
        >
          {messages.newFolder}
        </Button>

        <FolderFilters
          allTags={allTags}
          searchFilter={searchFilter}
          selectedTagIds={selectedTagIds}
          onFilterChange={handleFilterChange}
          filterLabel="Filter"
          searchPlaceholder="Search folders..."
          tagsLabel="Tags"
          selectTagsLabel="Select Tags"
          clearLabel="Clear"
          selectedLabel="selected"
        />

        <div className="flex-1 overflow-auto">
          {filteredTreeData.length > 0 && (
            <Tree
              data={filteredTreeData}
              className="w-full"
              indent={16}
              rowHeight={42}
              overscanCount={5}
              paddingTop={20}
              paddingBottom={20}
              padding={20}
              width="100%"
              openByDefault={false}
              disableDrop={true}
              disableDrag={true}
            >
              {(props) => (
                <div onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, props.node.id)}>
                  <FolderItem
                    {...props}
                    projectId={projectId}
                    selectedFolder={selectedFolder}
                    locale={locale}
                    messages={messages}
                    openDialogForCreate={openDialogForCreate}
                    onEditClick={onEditClick}
                    onDeleteClick={onDeleteClick}
                  />
                </div>
              )}
            </Tree>
          )}
          {filteredTreeData.length === 0 && treeData.length > 0 && (
            <div className="p-4 text-center text-neutral-500">
              No folders match the current filters
            </div>
          )}
        </div>
      </div>

      <FolderDialog
        isOpen={isFolderDialogOpen}
        editingFolder={editingFolder}
        onCancel={closeDialog}
        onSubmit={onSubmit}
        messages={messages}
      />

      <DeleteConfirmDialog
        isOpen={isDeleteConfirmDialogOpen}
        onCancel={closeDeleteConfirmDialog}
        onConfirm={onConfirm}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </>
  );
}
