import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
const desktop = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
  resolve: { alias: { '@': `${desktop}src`, 'react-dom': `${desktop}node_modules/react-dom`, react: `${desktop}node_modules/react` }, dedupe: ['react', 'react-dom'] },
  test: { environment: 'jsdom', include: ['apps/desktop/tests/audio-tag-editor.test.ts', 'apps/desktop/tests/sync-control.test.ts', 'apps/desktop/tests/page-history.test.ts', 'apps/desktop/tests/worship-ui.test.ts', 'apps/desktop/tests/albums-ui.test.ts', 'apps/desktop/tests/reciters-ui.test.ts', 'apps/desktop/tests/playlists-ui.test.ts', 'apps/desktop/tests/collection-motion.test.ts', 'apps/desktop/tests/favorites-ui.test.ts', 'apps/desktop/tests/recent-downloads-ui.test.ts', 'apps/desktop/tests/folders-insights-ui.test.ts', 'apps/desktop/tests/account-ui.test.ts', 'apps/desktop/tests/settings-appearance.test.ts', 'apps/desktop/tests/settings-updates.test.ts', 'apps/desktop/tests/updater-offline.test.ts'], setupFiles: [] },
});
