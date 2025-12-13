import express from 'express';
const router = express.Router();
import { DataTypes } from 'sequelize';
import Papa from 'papaparse';
import defineCase from '../../models/cases.js';
import defineStep from '../../models/steps.js';
import defineFolder from '../../models/folders.js';
import defineTag from '../../models/tags.js';
import authMiddleware from '../../middleware/auth.js';
import visibilityMiddleware from '../../middleware/verifyVisible.js';
import { testRunStatus, priorities, testTypes, automationStatus, templates } from '../../config/enums.js';

export default function (sequelize) {
  const Case = defineCase(sequelize, DataTypes);
  const Step = defineStep(sequelize, DataTypes);
  const Folder = defineFolder(sequelize, DataTypes);
  const Tags = defineTag(sequelize, DataTypes);
  Case.belongsTo(Folder);
  Case.belongsToMany(Step, { through: 'caseSteps' });
  Step.belongsToMany(Case, { through: 'caseSteps' });
  Case.belongsToMany(Tags, { through: 'caseTags', foreignKey: 'caseId', otherKey: 'tagId' });
  Tags.belongsToMany(Case, { through: 'caseTags', foreignKey: 'tagId', otherKey: 'caseId' });
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectVisibleFromFolderId } = visibilityMiddleware(sequelize);

  router.get('/download', verifySignedIn, verifyProjectVisibleFromFolderId, async (req, res) => {
    const { folderId, type } = req.query;

    if (!folderId) {
      return res.status(400).json({ error: 'folderId is required' });
    }

    if (!type) {
      return res.status(400).json({ error: 'download type is required' });
    }

    try {
      const cases = await Case.findAll({
        attributes: { exclude: ['createdAt', 'updatedAt', 'caseSteps'] },
        include: [
          {
            model: Step,
            through: { attributes: ['stepNo'] },
            attributes: { exclude: ['createdAt', 'updatedAt'] },
          },
          {
            model: Folder,
            attributes: ['name'],
          },
          {
            model: Tags,
            through: { attributes: [] },
            attributes: ['id', 'name'],
          },
        ],
        where: { folderId },
        order: [[Step, { model: Step, as: 'Steps' }, 'caseSteps', 'stepNo', 'ASC']],
      });

      if (cases.length === 0) {
        return res.status(404).send('No cases found');
      }

      if (type === 'json') {
        const formattedJsonCases = _formatCasesToJsonArray(cases);
        return res.json(formattedJsonCases);
      } else if (type === 'csv') {
        // Convert numeric values to human-readable labels for CSV
        const casesWithLabels = cases.map((c) => ({
          ...c.toJSON(),
          state: testRunStatus[c.state] || c.state,
          priority: priorities[c.priority] || c.priority,
          type: testTypes[c.type] || c.type,
          automationStatus: automationStatus[c.automationStatus] || c.automationStatus,
          template: templates[c.template] || c.template,
        }));
        const formattedCsvCases = _formatRawCasesToCsv(casesWithLabels);
        const csv = Papa.unparse(formattedCsvCases, {
          quotes: true,
          skipEmptyLines: true,
        });

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename=cases_folder_${folderId}.csv`);
        return res.send(csv);
      }

      return res.status(400).json({ error: 'Unsupported type. Use ?type=json or ?type=csv' });
    } catch (error) {
      console.error(error);
      res.status(500).send('Internal Server Error');
    }
  });

  return router;
}

// Format cases to JSON array compatible with import
const _formatCasesToJsonArray = (cases) => {
  return cases.map((testCase) => {
    const caseData = testCase.toJSON();

    // Format steps
    const steps = caseData.Steps
      ? caseData.Steps.map((step) => ({
          step: step.step || '',
          expectedStepResult: step.result || '',
        }))
      : [];

    // Format tags
    const tags = caseData.Tags ? caseData.Tags.map((tag) => tag.name) : [];

    return {
      title: caseData.title,
      description: caseData.description || '',
      priority: priorities[caseData.priority] || 'medium',
      type: testTypes[caseData.type] || 'other',
      template: templates[caseData.template] || 'text',
      automationStatus: automationStatus[caseData.automationStatus] || 'automation-not-required',
      preConditions: caseData.preConditions || '',
      expectedResults: caseData.expectedResults || '',
      tags: tags,
      steps: steps,
    };
  });
};

// Rename fields to better CSV headers
const _formatRawCasesToCsv = (cases) => {
  return cases.map((c) => ({
    id: c.id,
    folderId: c.folderId,
    folder: c['Folder.name'],
    title: c.title,
    state: c.state,
    priority: c.priority,
    type: c.type,
    automationStatus: c.automationStatus,
    description: c.description,
    template: c.template,
    preConditions: c.preConditions,
    expectedResults: c.expectedResults,
    step: c['Steps.step'],
    expectedStepResult: c['Steps.result'],
  }));
};
