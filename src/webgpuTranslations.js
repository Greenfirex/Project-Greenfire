// Překlady grafických programů pro WebGPU: hotové si pamatuje v prohlížeči i do příštího spuštění,
// nové rozdává pomocným vláknům. Nepoužívané překlady po čase smaže.
import { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';

const DATABASE = 'greenfire-webgpu';
const CODE = 'code';
const USED = 'used';
const KEEP_DAYS = 60;
const MAX_WORKERS = 4;
const DAY_MS = 86400000;

const today = () => Math.floor(Date.now() / DAY_MS);

function settled(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function openStore() {
  try {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(CODE);
      request.result.createObjectStore(USED);
    };
    return await settled(request);
  } catch (error) {
    console.warn('[webgpu] Překlady programů nejde uložit, při příštím spuštění se udělají znovu.', error);
    return null;
  }
}

async function keyOf(source, stage) {
  const text = new TextEncoder().encode(`${AbstractEngine.Version}|${stage}|${source}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', text));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default class WebGPUTranslations {

  constructor(scripts) {
    this.scripts = scripts;
    this.store = openStore();
    this.running = new Map();
    this.jobs = new Map();
    this.workers = [];
    this.lastJob = 0;
    this.store.then((store) => this.dropUnused(store)).catch(() => {});
  }

  get pending() {
    return this.running.size;
  }

  async translate(source, stage) {
    const key = await keyOf(source, stage);
    let work = this.running.get(key);
    if (!work) {
      work = this.find(key, source, stage).finally(() => this.running.delete(key));
      this.running.set(key, work);
    }
    return work;
  }

  async find(key, source, stage) {
    const store = await this.store;
    const known = await this.read(store, key);
    const code = known || await this.ask(source, stage);
    this.remember(store, key, known ? null : code);
    return code;
  }

  async read(store, key) {
    if (!store) return null;
    try {
      return await settled(store.transaction(CODE).objectStore(CODE).get(key));
    } catch {
      return null;
    }
  }

  remember(store, key, code) {
    if (!store) return;
    try {
      const write = store.transaction(code ? [CODE, USED] : USED, 'readwrite');
      if (code) write.objectStore(CODE).put(code, key);
      write.objectStore(USED).put(today(), key);
    } catch (error) {
      console.warn('[webgpu] Překlad programu se neuložil.', error);
    }
  }

  async dropUnused(store) {
    if (!store) return;
    const write = store.transaction([CODE, USED], 'readwrite');
    const used = write.objectStore(USED);
    const [keys, days] = await Promise.all([settled(used.getAllKeys()), settled(used.getAll())]);
    keys.forEach((key, index) => {
      if (days[index] >= today() - KEEP_DAYS) return;
      used.delete(key);
      write.objectStore(CODE).delete(key);
    });
  }

  ask(source, stage) {
    return new Promise((resolve, reject) => {
      const worker = this.freeWorker();
      const id = ++this.lastJob;
      this.jobs.set(id, { worker, resolve, reject });
      worker.busy += 1;
      worker.thread.postMessage({ id, source, stage });
    });
  }

  freeWorker() {
    const limit = Math.min(MAX_WORKERS, Math.max(1, Math.floor((navigator.hardwareConcurrency || 4) / 4)));
    const idle = this.workers.find((worker) => !worker.busy);
    if (idle) return idle;
    if (this.workers.length >= limit) return this.workers.reduce((best, worker) => (worker.busy < best.busy ? worker : best));
    const worker = { busy: 0, thread: new Worker(new URL('./webgpuTranslateWorker.js', import.meta.url)) };
    worker.thread.onmessage = ({ data }) => this.finish(data);
    worker.thread.onerror = (event) => this.dropWorker(worker, event.message);
    worker.thread.postMessage({ scripts: this.scripts });
    this.workers.push(worker);
    return worker;
  }

  finish({ id, code, error }) {
    const job = this.jobs.get(id);
    if (!job) return;
    this.jobs.delete(id);
    job.worker.busy -= 1;
    if (code) job.resolve(code);
    else job.reject(new Error(error));
  }

  dropWorker(worker, reason) {
    worker.thread.terminate();
    this.workers = this.workers.filter((other) => other !== worker);
    for (const [id, job] of this.jobs) {
      if (job.worker === worker) this.finish({ id, error: reason || 'Pomocné vlákno skončilo.' });
    }
  }

  dispose() {
    for (const worker of [...this.workers]) this.dropWorker(worker);
  }
}
