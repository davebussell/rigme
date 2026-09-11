import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rigme.com',
  trailingSlash: 'always',
  build: { format: 'directory' }
});
