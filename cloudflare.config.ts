import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "c6382c8f56c72b899a30788d10e662b5",
  worker: defineWorker({
    name: "makeadollar",
    domains: ["makeadollar.app", "www.makeadollar.app"],
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-13",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
