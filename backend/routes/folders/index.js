import express from 'express';
const router = express.Router();
import { DataTypes, literal } from 'sequelize';
import defineFolder from '../../models/folders.js';
import defineCase from '../../models/cases.js';
import defineTag from '../../models/tags.js';
import authMiddleware from '../../middleware/auth.js';
import visibilityMiddleware from '../../middleware/verifyVisible.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectVisibleFromProjectId } = visibilityMiddleware(sequelize);
  const Folder = defineFolder(sequelize, DataTypes);
  const Case = defineCase(sequelize, DataTypes);
  const Tags = defineTag(sequelize, DataTypes);

  // Set up associations
  Folder.hasMany(Case, { foreignKey: 'folderId' });
  Case.belongsTo(Folder, { foreignKey: 'folderId' });
  Case.belongsToMany(Tags, { through: 'caseTags', foreignKey: 'caseId', otherKey: 'tagId' });
  Tags.belongsToMany(Case, { through: 'caseTags', foreignKey: 'tagId', otherKey: 'caseId' });

  router.get('/', verifySignedIn, verifyProjectVisibleFromProjectId, async (req, res) => {
    const { projectId } = req.query;

    if (!projectId) {
      return res.status(400).json({ error: 'projectId is required' });
    }

    try {
      const folders = await Folder.findAll({
        where: {
          projectId: projectId,
        },
        include: [
          {
            model: Case,
            attributes: ['id'],
            include: [
              {
                model: Tags,
                attributes: ['id', 'name'],
                through: { attributes: [] },
              },
            ],
          },
        ],
        attributes: {
          include: [
            [
              literal('(SELECT COUNT(*) FROM `Cases` WHERE `Cases`.`folderId` = `Folder`.`id`)'),
              'caseCount',
            ],
          ],
        },
      });

      // Process folders to extract unique tags
      const foldersWithTags = folders.map((folder) => {
        const folderJson = folder.toJSON();
        const tags = [];
        const tagIds = new Set();

        if (folderJson.Cases) {
          folderJson.Cases.forEach((testCase) => {
            if (testCase.Tags) {
              testCase.Tags.forEach((tag) => {
                if (!tagIds.has(tag.id)) {
                  tagIds.add(tag.id);
                  tags.push({ id: tag.id, name: tag.name });
                }
              });
            }
          });
        }

        delete folderJson.Cases;
        folderJson.tags = tags;
        return folderJson;
      });

      res.json(foldersWithTags);
    } catch (error) {
      console.error(error);
      res.status(500).send('Internal Server Error');
    }
  });

  return router;
}
