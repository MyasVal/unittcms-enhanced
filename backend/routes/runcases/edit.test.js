import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { Sequelize } from 'sequelize';
import runCasesEditRoute from './edit.js';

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
    verifyProjectReporterFromRunId: vi.fn((req, res, next) => {
      next();
    }),
  }),
}));

// Mock RunCase model
const mockRunCase = {
  create: vi.fn(),
  update: vi.fn(),
  destroy: vi.fn(),
};

vi.mock('../../models/runCases.js', () => ({
  default: () => mockRunCase,
}));

describe('POST /runcases/update', () => {
  let app;
  let sequelize;

  beforeEach(() => {
    sequelize = new Sequelize({
      dialect: 'sqlite',
      logging: false,
    });

    app = express();
    app.use(express.json());
    app.use('/', runCasesEditRoute(sequelize));

    vi.clearAllMocks();
  });

  it('should create a new runCase with assignedTo field', async () => {
    const newRunCase = {
      editState: 'new',
      caseId: 1,
      status: 0,
      assignedTo: 5,
    };

    const createdRunCase = {
      id: 100,
      runId: 10,
      caseId: 1,
      status: 0,
      assignedTo: 5,
    };

    mockRunCase.create.mockResolvedValue(createdRunCase);

    const res = await request(app).post('/update?runId=10').send([newRunCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.create).toHaveBeenCalledWith(
      {
        runId: '10',
        caseId: 1,
        status: 0,
        assignedTo: 5,
      },
      expect.any(Object)
    );
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toEqual(createdRunCase);
  });

  it('should create a new runCase with assignedTo as null when not provided', async () => {
    const newRunCase = {
      editState: 'new',
      caseId: 2,
      status: 1,
    };

    const createdRunCase = {
      id: 101,
      runId: 10,
      caseId: 2,
      status: 1,
      assignedTo: null,
    };

    mockRunCase.create.mockResolvedValue(createdRunCase);

    const res = await request(app).post('/update?runId=10').send([newRunCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.create).toHaveBeenCalledWith(
      {
        runId: '10',
        caseId: 2,
        status: 1,
        assignedTo: null,
      },
      expect.any(Object)
    );
  });

  it('should update an existing runCase with new assignedTo value', async () => {
    const updatedRunCase = {
      id: 50,
      editState: 'changed',
      caseId: 3,
      status: 2,
      assignedTo: 7,
    };

    mockRunCase.update.mockResolvedValue([1]);

    const res = await request(app).post('/update?runId=10').send([updatedRunCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.update).toHaveBeenCalledWith(
      {
        status: 2,
        assignedTo: 7,
      },
      {
        where: { id: 50 },
        transaction: expect.any(Object),
      }
    );
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toEqual(updatedRunCase);
  });

  it('should update runCase and set assignedTo to null when not provided', async () => {
    const updatedRunCase = {
      id: 51,
      editState: 'changed',
      caseId: 4,
      status: 3,
    };

    mockRunCase.update.mockResolvedValue([1]);

    const res = await request(app).post('/update?runId=10').send([updatedRunCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.update).toHaveBeenCalledWith(
      {
        status: 3,
        assignedTo: null,
      },
      {
        where: { id: 51 },
        transaction: expect.any(Object),
      }
    );
  });

  it('should delete a runCase', async () => {
    const deletedRunCase = {
      id: 52,
      editState: 'deleted',
      caseId: 5,
      status: 0,
    };

    mockRunCase.destroy.mockResolvedValue(1);

    const res = await request(app).post('/update?runId=10').send([deletedRunCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.destroy).toHaveBeenCalledWith({
      where: { runId: '10', caseId: 5 },
      transaction: expect.any(Object),
    });
    expect(res.body).toHaveLength(0);
  });

  it('should handle notChanged runCase without modification', async () => {
    const unchangedRunCase = {
      id: 53,
      editState: 'notChanged',
      caseId: 6,
      status: 1,
      assignedTo: 8,
    };

    const res = await request(app).post('/update?runId=10').send([unchangedRunCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.create).not.toHaveBeenCalled();
    expect(mockRunCase.update).not.toHaveBeenCalled();
    expect(mockRunCase.destroy).not.toHaveBeenCalled();
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toEqual(unchangedRunCase);
  });

  it('should handle multiple runCases with different editStates', async () => {
    const runCases = [
      {
        editState: 'new',
        caseId: 10,
        status: 0,
        assignedTo: 1,
      },
      {
        id: 60,
        editState: 'changed',
        caseId: 11,
        status: 1,
        assignedTo: 2,
      },
      {
        id: 61,
        editState: 'deleted',
        caseId: 12,
        status: 2,
      },
      {
        id: 62,
        editState: 'notChanged',
        caseId: 13,
        status: 0,
        assignedTo: 3,
      },
    ];

    mockRunCase.create.mockResolvedValue({ id: 100, runId: 10, caseId: 10, status: 0, assignedTo: 1 });
    mockRunCase.update.mockResolvedValue([1]);
    mockRunCase.destroy.mockResolvedValue(1);

    const res = await request(app).post('/update?runId=10').send(runCases);

    expect(res.status).toBe(200);
    expect(mockRunCase.create).toHaveBeenCalledTimes(1);
    expect(mockRunCase.update).toHaveBeenCalledTimes(1);
    expect(mockRunCase.destroy).toHaveBeenCalledTimes(1);
    expect(res.body).toHaveLength(3);
  });

  it('should handle assignedTo value changes from user to null (unassign)', async () => {
    const runCase = {
      id: 70,
      editState: 'changed',
      caseId: 20,
      status: 1,
      assignedTo: null,
    };

    mockRunCase.update.mockResolvedValue([1]);

    const res = await request(app).post('/update?runId=10').send([runCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.update).toHaveBeenCalledWith(
      {
        status: 1,
        assignedTo: null,
      },
      {
        where: { id: 70 },
        transaction: expect.any(Object),
      }
    );
  });

  it('should handle assignedTo value changes from null to user (assign)', async () => {
    const runCase = {
      id: 71,
      editState: 'changed',
      caseId: 21,
      status: 1,
      assignedTo: 9,
    };

    mockRunCase.update.mockResolvedValue([1]);

    const res = await request(app).post('/update?runId=10').send([runCase]);

    expect(res.status).toBe(200);
    expect(mockRunCase.update).toHaveBeenCalledWith(
      {
        status: 1,
        assignedTo: 9,
      },
      {
        where: { id: 71 },
        transaction: expect.any(Object),
      }
    );
  });

  it('should rollback transaction on error', async () => {
    const runCase = {
      editState: 'new',
      caseId: 30,
      status: 0,
      assignedTo: 10,
    };

    mockRunCase.create.mockRejectedValue(new Error('Database error'));

    const res = await request(app).post('/update?runId=10').send([runCase]);

    expect(res.status).toBe(500);
    expect(res.text).toBe('Internal Server Error');
  });
});
