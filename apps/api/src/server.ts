import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './database/prisma';

const server = createApp().listen(env.PORT, () => {
  logger.info(`Endurance Project API listening on port ${env.PORT}`);
});

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
