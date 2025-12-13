import path from 'path';
import express from 'express';
const router = express.Router();
import multer from 'multer';
import { DataTypes } from 'sequelize';
import defineCase from '../../models/cases.js';
import defineStep from '../../models/steps.js';
import defineCaseStep from '../../models/caseSteps.js';
import defineTag from '../../models/tags.js';
import defineCaseTag from '../../models/caseTags.js';
import defineFolder from '../../models/folders.js';
import authMiddleware from '../../middleware/auth.js';
import editableMiddleware from '../../middleware/verifyEditable.js';
import { priorities, testTypes, automationStatus, templates } from '../../config/enums.js';

const fileFilter = (req, file, cb) => {
  const allowedFileTypes = ['.json'];
  const allowedMimeTypes = ['application/json'];
  const extname = allowedFileTypes.includes(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedMimeTypes.includes(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error('Only JSON files (.json) are allowed!'));
  }
};

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB limit
});

export default function (sequelize) {
  const Case = defineCase(sequelize, DataTypes);
  const Step = defineStep(sequelize, DataTypes);
  const CaseStep = defineCaseStep(sequelize, DataTypes);
  const Tags = defineTag(sequelize, DataTypes);
  const CaseTag = defineCaseTag(sequelize, DataTypes);
  const Folder = defineFolder(sequelize, DataTypes);
  Case.belongsToMany(Step, { through: CaseStep });
  Step.belongsToMany(Case, { through: CaseStep });
  Case.belongsToMany(Tags, { through: CaseTag, foreignKey: 'caseId', otherKey: 'tagId' });
  Tags.belongsToMany(Case, { through: CaseTag, foreignKey: 'tagId', otherKey: 'caseId' });
  Case.belongsTo(Folder, { foreignKey: 'folderId' });
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectDeveloperFromFolderId } = editableMiddleware(sequelize);

  router.post(
    '/import',
    (req, res, next) => {
      upload.single('file')(req, res, function (err) {
        if (err) {
          return res.status(400).json({ error: err.message });
        }
        next();
      });
    },
    verifySignedIn,
    verifyProjectDeveloperFromFolderId,
    async (req, res) => {
      const { folderId } = req.query;

      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      if (!folderId) {
        return res.status(400).json({ error: 'folderId is required' });
      }

      const t = await sequelize.transaction();
      try {
        // Parse JSON data
        const jsonData = JSON.parse(req.file.buffer.toString('utf-8'));

        // Validate that jsonData is an array
        if (!Array.isArray(jsonData)) {
          await t.rollback();
          return res.status(400).json({ error: 'JSON file must contain an array of test cases' });
        }

        // Get folder to obtain projectId for tag validation
        const folder = await Folder.findByPk(folderId);
        if (!folder) {
          await t.rollback();
          return res.status(404).json({ error: 'Folder not found' });
        }

        // Get all existing tags for the project
        const projectTags = await Tags.findAll({
          where: { projectId: folder.projectId },
          attributes: ['id', 'name'],
        });
        const tagNameToIdMap = new Map(projectTags.map((tag) => [tag.name.toLowerCase(), tag.id]));

        // Validate all test cases before creating
        for (const [index, testCase] of jsonData.entries()) {
          const errorMessage = _validateTestCase(testCase, index, tagNameToIdMap);
          if (errorMessage) {
            await t.rollback();
            return res.status(400).json({ error: errorMessage });
          }
        }

        // Create test cases with steps and tags
        const createdCases = [];
        for (const testCase of jsonData) {
          // Create the test case
          const newCase = await Case.create(
            {
              folderId: folderId,
              title: testCase.title,
              description: testCase.description || '',
              state: 0, // default state
              priority: testCase.priority
                ? priorities.indexOf(testCase.priority.toLowerCase())
                : priorities.indexOf('medium'),
              type: testCase.type ? testTypes.indexOf(testCase.type.toLowerCase()) : testTypes.indexOf('other'),
              preConditions: testCase.preConditions || '',
              expectedResults: testCase.expectedResults || '',
              automationStatus: testCase.automationStatus
                ? automationStatus.indexOf(testCase.automationStatus.toLowerCase())
                : automationStatus.indexOf('automation-not-required'),
              template: testCase.template
                ? templates.indexOf(testCase.template.toLowerCase())
                : templates.indexOf('text'),
            },
            { transaction: t }
          );

          // Create steps
          if (testCase.steps && Array.isArray(testCase.steps)) {
            for (const [stepIndex, stepData] of testCase.steps.entries()) {
              const createdStep = await Step.create(
                {
                  step: stepData.step || '',
                  result: stepData.expectedStepResult || '',
                },
                { transaction: t }
              );
              await CaseStep.create(
                {
                  caseId: newCase.id,
                  stepId: createdStep.id,
                  stepNo: stepIndex + 1,
                },
                { transaction: t }
              );
            }
          }

          // Create tag associations
          if (testCase.tags && Array.isArray(testCase.tags) && testCase.tags.length > 0) {
            const tagIds = testCase.tags.map((tagName) => tagNameToIdMap.get(tagName.toLowerCase()));
            for (const tagId of tagIds) {
              await CaseTag.create(
                {
                  caseId: newCase.id,
                  tagId: tagId,
                },
                { transaction: t }
              );
            }
          }

          createdCases.push(newCase);
        }

        await t.commit();
        res.json(createdCases);
      } catch (error) {
        await t.rollback();
        console.error(error);
        if (error instanceof SyntaxError) {
          return res.status(400).json({ error: 'Invalid JSON format: ' + error.message });
        }
        return res.status(500).json({ error: 'Internal server error' });
      }
    }
  );

  return router;
}

function _validateTestCase(testCase, index, tagNameToIdMap) {
  const caseNumber = index + 1;

  // Validate required fields
  if (!testCase.title || typeof testCase.title !== 'string' || testCase.title.trim() === '') {
    return `Test case #${caseNumber}: 'title' is required and must be a non-empty string`;
  }

  // Validate priority if provided
  if (testCase.priority) {
    if (typeof testCase.priority !== 'string') {
      return `Test case #${caseNumber}: 'priority' must be a string`;
    }
    const priorityIndex = priorities.indexOf(testCase.priority.toLowerCase());
    if (priorityIndex === -1) {
      return `Test case #${caseNumber}: Invalid priority '${testCase.priority}'. Valid values: ${priorities.join(', ')}`;
    }
  }

  // Validate type if provided
  if (testCase.type) {
    if (typeof testCase.type !== 'string') {
      return `Test case #${caseNumber}: 'type' must be a string`;
    }
    const typeIndex = testTypes.indexOf(testCase.type.toLowerCase());
    if (typeIndex === -1) {
      return `Test case #${caseNumber}: Invalid type '${testCase.type}'. Valid values: ${testTypes.join(', ')}`;
    }
  }

  // Validate automationStatus if provided
  if (testCase.automationStatus) {
    if (typeof testCase.automationStatus !== 'string') {
      return `Test case #${caseNumber}: 'automationStatus' must be a string`;
    }
    const automationStatusIndex = automationStatus.indexOf(testCase.automationStatus.toLowerCase());
    if (automationStatusIndex === -1) {
      return `Test case #${caseNumber}: Invalid automationStatus '${testCase.automationStatus}'. Valid values: ${automationStatus.join(', ')}`;
    }
  }

  // Validate template if provided
  if (testCase.template) {
    if (typeof testCase.template !== 'string') {
      return `Test case #${caseNumber}: 'template' must be a string`;
    }
    const templateIndex = templates.indexOf(testCase.template.toLowerCase());
    if (templateIndex === -1) {
      return `Test case #${caseNumber}: Invalid template '${testCase.template}'. Valid values: ${templates.join(', ')}`;
    }
  }

  // Validate steps if provided
  if (testCase.steps) {
    if (!Array.isArray(testCase.steps)) {
      return `Test case #${caseNumber}: 'steps' must be an array`;
    }
    for (const [stepIndex, step] of testCase.steps.entries()) {
      if (!step.step && !step.expectedStepResult) {
        return `Test case #${caseNumber}, Step #${stepIndex + 1}: At least one of 'step' or 'expectedStepResult' must be provided`;
      }
    }
  }

  // Validate tags if provided
  if (testCase.tags) {
    if (!Array.isArray(testCase.tags)) {
      return `Test case #${caseNumber}: 'tags' must be an array`;
    }
    if (testCase.tags.length > 5) {
      return `Test case #${caseNumber}: Maximum of 5 tags allowed, found ${testCase.tags.length}`;
    }
    for (const tagName of testCase.tags) {
      if (typeof tagName !== 'string') {
        return `Test case #${caseNumber}: All tag names must be strings`;
      }
      if (!tagNameToIdMap.has(tagName.toLowerCase())) {
        return `Test case #${caseNumber}: Tag '${tagName}' does not exist in the project. Please create the tag first or remove it from the import file.`;
      }
    }
  }

  return null;
}
