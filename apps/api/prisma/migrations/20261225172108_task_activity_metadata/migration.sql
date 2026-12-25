/*
  Warnings:

  - You are about to drop the column `newValue` on the `task_activities` table. All the data in the column will be lost.
  - You are about to drop the column `oldValue` on the `task_activities` table. All the data in the column will be lost.
  - You are about to alter the column `action` on the `task_activities` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `VarChar(50)`.

*/
-- AlterTable
ALTER TABLE `task_activities` DROP COLUMN `newValue`,
    DROP COLUMN `oldValue`,
    ADD COLUMN `metadata` JSON NULL,
    MODIFY `action` VARCHAR(50) NOT NULL;

-- CreateIndex
CREATE INDEX `task_activities_taskId_createdAt_idx` ON `task_activities`(`taskId`, `createdAt`);
