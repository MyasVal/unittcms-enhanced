import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { Sequelize } from 'sequelize';
import casesImportRoute from './import.js';

// Helper to create mock file buffer
let mockFileBuffer = null;
let mockFileError = null;

// Mock multer
vi.mock('multer', () => {
  const multer = vi.fn(() => ({
    single: vi.fn(() => (req, res, next) => {
      if (mockFileError) {
        return next(mockFileError);
      }
      if (mockFileBuffer) {
        req.file = {
          buffer: mockFileBuffer,
          originalname: 'test.json',
          mimetype: 'application/json',
        };
      }
      next();
    }),
  }));
  multer.memoryStorage = vi.fn();
  return { default: multer };
});

// Mock authentication middleware
vi.mock('../../middleware/auth.js', () => ({
  default: () => ({
    verifySignedIn: vi.fn((req, res, next) => {
      req.userId = 1;
      next();
    }),
  }),
}));

vi.mock('../../middleware/verifyEditable.js', () => ({
  default: () => ({
    verifyProjectDeveloperFromFolderId: vi.fn((req, res, next) => {
      next();
    }),
  }),
}));

// Mock models
const mockCase = {
  create: vi.fn(),
  belongsToMany: vi.fn(),
  belongsTo: vi.fn(),
};

const mockStep = {
  create: vi.fn(),
  belongsToMany: vi.fn(),
};

const mockCaseStep = {
  create: vi.fn(),
};

const mockTags = {
  findAll: vi.fn(),
  belongsToMany: vi.fn(),
};

const mockCaseTag = {
  create: vi.fn(),
};

const mockFolder = {
  findByPk: vi.fn(),
};

vi.mock('../../models/cases.js', () => ({
  default: () => mockCase,
}));

vi.mock('../../models/steps.js', () => ({
  default: () => mockStep,
}));

vi.mock('../../models/caseSteps.js', () => ({
  default: () => mockCaseStep,
}));

vi.mock('../../models/tags.js', () => ({
  default: () => mockTags,
}));

vi.mock('../../models/caseTags.js', () => ({
  default: () => mockCaseTag,
}));

vi.mock('../../models/folders.js', () => ({
  default: () => mockFolder,
}));

describe('POST /import', () => {
  let app;
  let sequelize;

  beforeEach(() => {
    sequelize = new Sequelize({
      dialect: 'sqlite',
      logging: false,
    });

    app = express();
    app.use(express.json());
    app.use('/', casesImportRoute(sequelize));

    vi.clearAllMocks();
    mockFileBuffer = null;
    mockFileError = null;
  });

  afterEach(() => {
    mockFileBuffer = null;
    mockFileError = null;
  });

  it('should return 400 if no file is uploaded', async () => {
    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('No file uploaded');
  });

  it('should return 400 if folderId is missing', async () => {
    mockFileBuffer = Buffer.from('[]');
    const res = await request(app).post('/import');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('folderId is required');
  });

  it('should return 400 if JSON is not an array', async () => {
    const jsonData = { title: 'Not an array' };
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('JSON file must contain an array of test cases');
  });

  it('should return 400 if test case title is missing', async () => {
    const jsonData = [
      {
        description: 'Test without title',
      },
    ];
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([]);

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("'title' is required");
  });

  it('should return 400 if priority is invalid', async () => {
    const jsonData = [
      {
        title: 'Test Case',
        priority: 'invalid-priority',
      },
    ];
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([]);

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid priority');
  });

  it('should return 400 if automationStatus is invalid', async () => {
    const jsonData = [
      {
        title: 'Test Case',
        automationStatus: 'invalid-status',
      },
    ];
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([]);

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid automationStatus');
  });

  it('should return 400 if tag does not exist in project', async () => {
    const jsonData = [
      {
        title: 'Test Case',
        tags: ['NonExistentTag'],
      },
    ];
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([{ id: 1, name: 'ExistingTag' }]);

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("Tag 'NonExistentTag' does not exist");
  });

  it('should return 400 if more than 5 tags are provided', async () => {
    const jsonData = [
      {
        title: 'Test Case',
        tags: ['Tag1', 'Tag2', 'Tag3', 'Tag4', 'Tag5', 'Tag6'],
      },
    ];
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([
      { id: 1, name: 'Tag1' },
      { id: 2, name: 'Tag2' },
      { id: 3, name: 'Tag3' },
      { id: 4, name: 'Tag4' },
      { id: 5, name: 'Tag5' },
      { id: 6, name: 'Tag6' },
    ]);

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Maximum of 5 tags allowed');
  });

  it('should successfully import valid test cases with steps and tags', async () => {
    const jsonData = [
      {
        title: 'Test Case 1',
        description: 'Description 1',
        priority: 'high',
        type: 'functional',
        automationStatus: 'automated',
        template: 'step',
        preConditions: 'Pre-conditions',
        expectedResults: 'Expected results',
        steps: [
          { step: 'Step 1', expectedStepResult: 'Result 1' },
          { step: 'Step 2', expectedStepResult: 'Result 2' },
        ],
        tags: ['Tag1', 'Tag2'],
      },
    ];

    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([
      { id: 1, name: 'Tag1' },
      { id: 2, name: 'Tag2' },
    ]);

    const createdCase = { id: 100, title: 'Test Case 1' };
    mockCase.create.mockResolvedValue(createdCase);
    mockStep.create.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce({ id: 2 });
    mockCaseStep.create.mockResolvedValue({});
    mockCaseTag.create.mockResolvedValue({});

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toEqual(createdCase);

    // Verify case was created with correct data
    expect(mockCase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        folderId: '1',
        title: 'Test Case 1',
        description: 'Description 1',
        priority: 1, // high
        type: 4, // functional
        automationStatus: 0, // automated
        template: 1, // step
      }),
      expect.any(Object)
    );

    // Verify steps were created
    expect(mockStep.create).toHaveBeenCalledTimes(2);
    expect(mockCaseStep.create).toHaveBeenCalledTimes(2);

    // Verify tags were associated
    expect(mockCaseTag.create).toHaveBeenCalledTimes(2);
  });

  it('should handle test cases without optional fields', async () => {
    const jsonData = [
      {
        title: 'Minimal Test Case',
      },
    ];

    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });
    mockTags.findAll.mockResolvedValue([]);

    const createdCase = { id: 101, title: 'Minimal Test Case' };
    mockCase.create.mockResolvedValue(createdCase);

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);

    // Verify case was created with default values
    expect(mockCase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Minimal Test Case',
        description: '',
        state: 0,
        priority: 2, // default: medium
        type: 0, // default: other
        automationStatus: 1, // default: automation-not-required
        template: 0, // default: text
      }),
      expect.any(Object)
    );
  });

  it('should return 404 if folder does not exist', async () => {
    const jsonData = [{ title: 'Test Case' }];
    mockFileBuffer = Buffer.from(JSON.stringify(jsonData));
    mockFolder.findByPk.mockResolvedValue(null);

    const res = await request(app).post('/import?folderId=999');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Folder not found');
  });

  it('should return 400 for invalid JSON format', async () => {
    mockFileBuffer = Buffer.from('{ invalid json }');
    mockFolder.findByPk.mockResolvedValue({ id: 1, projectId: 1 });

    const res = await request(app).post('/import?folderId=1');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid JSON format');
  });
});
