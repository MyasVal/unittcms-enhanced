import { CaseType } from './case';

export type TagType = {
  id: number;
  name: string;
};

export type FolderType = {
  id: number;
  name: string;
  detail: string;
  projectId: number;
  parentFolderId: number | null;
  createdAt: string;
  updatedAt: string;
  Cases: CaseType[]; // additional property
  caseCount: number; // count of test cases in folder
  tags: TagType[]; // unique tags from all cases in this folder
};

export type FoldersMessages = {
  folder: string;
  newFolder: string;
  editFolder: string;
  deleteFolder: string;
  folderName: string;
  folderDetail: string;
  close: string;
  create: string;
  update: string;
  pleaseEnter: string;
  delete: string;
  areYouSure: string;
};

export type TreeNodeData = {
  id: string;
  name: string;
  detail: string;
  parentFolderId: number | null;
  projectId: number;
  folderData: FolderType;
  children?: TreeNodeData[];
  caseCount: number; // count of test cases in folder
};
