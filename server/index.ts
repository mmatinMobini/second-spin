import { createApp } from './app';

const port = Number(process.env.PORT) || 8787;
const { app, close } = createApp();

const server = app.listen(port, () => {
  console.log(`[second-spin] API ready at http://localhost:${port}`);
});

function shutdown(): void {
  server.close(() => {
    close();
    process.exit(0);
  });
  // Do not let a lingering keep-alive connection hang shutdown forever.
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
