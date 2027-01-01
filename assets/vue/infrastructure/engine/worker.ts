import { loadModel } from './loadModel.ts';
import { createLocalEngine } from './localEngine.ts';
import type { Reply, Request } from './protocol.ts';
import { createServer } from './serve.ts';

const post = (reply: Reply): void => self.postMessage(reply);
const serve = createServer(loadModel().then(createLocalEngine), post);

self.addEventListener('message', ({ data }: MessageEvent<Request>) => { void serve(data); });
post({ kind: 'ready' });
