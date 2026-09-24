import { migrateRecord } from "../src/db/database.ts";

console.log("Testing migration logic...");

// Test 1: Legacy record without title and without tasks
const legacy1 = {
  id: "legacy-1",
  content: "Old thought without title",
  createdAt: 1727184000000,
  updatedAt: 1727184000000,
  status: "inbox",
};

const migrated1 = migrateRecord(legacy1);
console.log("Migrated 1:", migrated1);
if (!migrated1.title.includes("Brain Dump") || migrated1.tasks.length !== 0) {
  throw new Error("Migration 1 failed!");
}

// Test 2: Record with existing title and tasks
const record2 = {
  id: "rec-2",
  title: "Career Thoughts",
  content: "I want to finish YOLO",
  tasks: [
    {
      id: "t-1",
      text: "Finish YOLO",
      completed: false,
      preference: "next",
      createdAt: 1727184000000,
      updatedAt: 1727184000000,
    },
  ],
  createdAt: 1727184000000,
  updatedAt: 1727184000000,
};

const migrated2 = migrateRecord(record2);
console.log("Migrated 2:", migrated2);
if (migrated2.title !== "Career Thoughts" || migrated2.tasks.length !== 1) {
  throw new Error("Migration 2 failed!");
}

// Test 3: Record with invalid preference gets normalized to 'next'
const record3 = {
  id: "rec-3",
  title: "Test Preferences",
  content: "content",
  tasks: [
    {
      id: "t-2",
      text: "Bad pref task",
      completed: true,
      preference: "unknown_pref",
    },
  ],
};
const migrated3 = migrateRecord(record3);
console.log("Migrated 3 task preference:", migrated3.tasks[0].preference);
if (migrated3.tasks[0].preference !== "next" || migrated3.tasks[0].completed !== true) {
  throw new Error("Migration 3 failed!");
}

console.log("All migration tests passed successfully!");
