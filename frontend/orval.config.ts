import { defineConfig } from "orval";

export default defineConfig({
  search: {
    input: "./openapi.json",
    output: {
      target: "src/lib/generated.ts",
      client: "react-query",
      httpClient: "fetch",
      mode: "single",
      override: {
        fetch: { includeHttpResponseReturnType: false },
        mutator: { path: "src/lib/request.ts", name: "request" },
      },
    },
  },
});
