import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url))
}

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        resolve: {
          alias: { ...alias, vscode: fileURLToPath(new URL("./src/test/global-mocks/vscode.ts", import.meta.url)) }
        },
        test: {
          name: "unit",
          include: ["src/**/tests/unit-test/**/*.test.ts", "tools/**/*.test.ts"]
        }
      },
      {
        resolve: {
          alias: { ...alias, vscode: fileURLToPath(new URL("./src/test/global-mocks/vscode.ts", import.meta.url)) }
        },
        test: {
          name: "integration",
          include: ["src/**/tests/integration-test/**/*.test.ts"]
        }
      }
    ]
  }
})
