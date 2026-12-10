import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { attachRealtime } from './live/io.js';
import { bootstrap } from './bootstrap.js';

await bootstrap();

const server = createServer(createApp());
attachRealtime(server); // live multiplayer games (Socket.IO) share the same port

server.listen(env.PORT, () => {
  console.log(`🎅 Loons Santa API + live games on port ${env.PORT} (website: ${env.CLIENT_ORIGIN.join(', ')})`);
});
