import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: disableHmr
        ? [
            {
              name: 'disable-hmr-client-ws',
              enforce: 'post',
              transform(code, id) {
                const cleanId = id.split('?')[0].replace(/\\/g, '/');
                if (cleanId.endsWith('vite/dist/client/client.mjs')) {
                  let patched = code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled: skip WebSocket connection */',
                  );
                  patched = patched.replace(
                    'else throw new SendBeforeConnectError("send was called before connect");',
                    'else return; /* HMR disabled: ignore send */',
                  );
                  patched = patched.replace(
                    'else throw new SendBeforeConnectError("invoke was called before connect");',
                    'else return undefined; /* HMR disabled: ignore invoke */',
                  );
                  if (patched !== code) {
                    return {code: patched, map: null};
                  }
                }
                return null;
              },
            },
          ]
        : [],
      server: disableHmr
        ? {middlewareMode: true, hmr: false, ws: false}
        : {
            middlewareMode: {server: httpServer},
            ws: {server: httpServer},
          },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Studio Cep sunucusu http://localhost:${PORT} üzerinde çalışıyor`);
  });
}

void startServer();
