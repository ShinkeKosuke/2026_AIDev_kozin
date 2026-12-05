/*
  Warnings:

  - Added the required column `lots_before` to the `daily_closing` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `daily_closing` ADD COLUMN `lots_before` JSON NOT NULL;
