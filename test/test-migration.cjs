// Direct test of migration logic
function migrateRecord(raw) {
  const createdAt = typeof raw.createdAt === "number" ? raw.createdAt : Date.now();
  const updatedAt = typeof raw.updatedAt === "number" ? raw.updatedAt : createdAt;
  const d = new Date(createdAt);
  const dateStr = d.toLocaleDateString("en-US", { month: "long", day: "numeric" });

  let title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "";
  if (!title) {
    title = `${dateStr} — Brain Dump`;
  }

  const tasks = [];
  if (Array.isArray(raw.tasks)) {
    for (let i = 0; i < raw.tasks.length; i++) {
      const t = raw.tasks[i];
      if (t && typeof t === "object") {
        const pref = ["next", "soon", "later", "someday"].includes(t.preference)
          ? t.preference
          : "next";
        tasks.push({
          id: t.id ? String(t.id) : `${raw.id}-task-${i}-${Date.now()}`,
          text: String(t.text || ""),
          completed: Boolean(t.completed),
          preference: pref,
          createdAt: typeof t.createdAt === "number" ? t.createdAt : createdAt,
          updatedAt: typeof t.updatedAt === "number" ? t.updatedAt : updatedAt,
        });
      }
    }
  }

  return {
    id: String(raw.id),
    title,
    content: String(raw.content || ""),
    tasks,
    createdAt,
    updatedAt,
  };
}

console.log("Testing migration logic with Node.js...");

// Test 1: Legacy record without title and without tasks
const legacy1 = {
  id: "legacy-1",
  content: "Old thought without title",
  createdAt: 1727184000000,
  updatedAt: 1727184000000,
  status: "inbox",
};

const migrated1 = migrateRecord(legacy1);
console.log("Migrated 1:", JSON.stringify(migrated1, null, 2));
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
console.log("Migrated 2:", JSON.stringify(migrated2, null, 2));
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

console.log("\n>>> ALL MIGRATION TESTS PASSED CLEANLY! <<<");
