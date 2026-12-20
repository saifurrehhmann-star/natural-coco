// Production start for Node hosts (e.g. Hostinger): `npm run build`, then `npm start`.
// NODE_ENV is set before the server bundle loads, so Express and the server
// both run in production mode (built files from dist/, no Vite dev server).
process.env.NODE_ENV ||= 'production';

await import('../server.bundle.js');
