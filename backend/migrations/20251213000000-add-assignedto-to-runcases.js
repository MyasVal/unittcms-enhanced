export async function up(queryInterface, Sequelize) {
  await queryInterface.addColumn('RunCases', 'assignedTo', {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: 'Users',
      key: 'id',
    },
    onUpdate: 'CASCADE',
    onDelete: 'SET NULL',
  });
}

export async function down(queryInterface) {
  await queryInterface.removeColumn('RunCases', 'assignedTo');
}
