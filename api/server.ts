#!/usr/bin/env node

import { serve } from '@hono/node-server';

import { getConfig } from './config';
import bootApi from './bootstrap';

const startServer = async () => {
  const port = parseInt(getConfig().apiPort || '8080', 10);
  const app = await bootApi();

  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.log(`API listening on port ${info.port}`);
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    // handle specific listen errors with friendly messages
    if (error.code === 'EACCES') {
      console.error(`Port ${port} requires elevated privileges`);
      process.exit(1);
    }
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use`);
      process.exit(1);
    }
    throw error;
  });
};

startServer();
