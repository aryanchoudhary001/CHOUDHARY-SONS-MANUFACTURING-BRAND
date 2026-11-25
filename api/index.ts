import { createApiApp } from '../server/app.js';

// Vercel Serverless Function entrypoint for all /api/* routes (and /robots.txt, /sitemap.xml).
// Reuses the single shared Express API app without calling app.listen().
const app = createApiApp();

export default app;
