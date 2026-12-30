import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  use: {
    baseURL: process.env.BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "onboarding", testMatch: "onboarding.spec.ts" },
    {
      name: "reports",
      testMatch: [
        "workspace.spec.ts",
        "connection.spec.ts",
        "sidebar.spec.ts",
        "controls.spec.ts",
      ],
      dependencies: ["onboarding"],
      use: { storageState: "test-results/project.json" },
    },
  ],
});
