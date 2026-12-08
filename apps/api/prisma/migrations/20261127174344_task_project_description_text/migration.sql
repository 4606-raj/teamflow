/*
  Warnings:

  - You are about to drop the column `projectId` on the `comments` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `task_activities` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE `comments` DROP FOREIGN KEY `comments_projectId_fkey`;

-- DropForeignKey
ALTER TABLE `task_activities` DROP FOREIGN KEY `task_activities_projectId_fkey`;

-- DropIndex
DROP INDEX `comments_projectId_fkey` ON `comments`;

-- DropIndex
DROP INDEX `task_activities_projectId_fkey` ON `task_activities`;

-- AlterTable
ALTER TABLE `comments` DROP COLUMN `projectId`;

-- AlterTable
ALTER TABLE `projects` MODIFY `description` TEXT NULL;

-- AlterTable
ALTER TABLE `task_activities` DROP COLUMN `projectId`;

-- AlterTable
ALTER TABLE `tasks` MODIFY `description` TEXT NULL;
