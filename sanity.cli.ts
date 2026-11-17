import {defineCliConfig} from 'sanity/cli'

// @types/node isn't installed, so reach process.env through globalThis.
const env = (globalThis as {process?: {env: Record<string, string | undefined>}}).process?.env ?? {}

export default defineCliConfig({
  api: {
    projectId: 'y83nf1qy',
    // Default dataset for CLI commands (export, exec, getCliClient). Override with
    // SANITY_STUDIO_DATASET=v2. The Studio itself picks the dataset per workspace in sanity.config.ts.
    dataset: env.SANITY_STUDIO_DATASET || 'production',
  },
  studioHost: 'saltycape',
  deployment: {
    appId: 'dm9v89ews9onfyyjs9uwq3ty',
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  }
})
