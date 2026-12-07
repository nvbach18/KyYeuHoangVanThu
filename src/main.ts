import './styles/base.css';
import './styles/sections.css';

import { FRAMES, SECTION } from './data';
import { Engine, ScrollTrigger } from './engine';
import type { FrameView } from './frame';
import { buildChapter1 } from './sections/ch1';
import { buildChapter2 } from './sections/ch2';
import { buildChapter3 } from './sections/ch3';
import { buildBridge12, buildBridge23, makeFactory } from './sections/shared';
import { DEFAULT_META, LocalIndexedDBProvider, type Meta, type Rec, type RecPatch } from './storage';
import { mountThread } from './thread';
import { buildPrologue, mountLightbox, mountRail, mountStudio, type StudioCtrl } from './ui';

declare global {
  interface Window {
    __MEMORY_BOOK__?: {
      engine: Engine;
      provider: LocalIndexedDBProvider;
      totalFrames: number;
      populated: () => number;
      setExhibition: (on: boolean) => void;
      clearFrame: (id: string) => Promise<void>;
    };
  }
}

async function boot() {
  const provider = new LocalIndexedDBProvider();
  await provider.init();

  const records = await provider.all();
  let meta: Meta = await provider.meta().catch(() => ({ ...DEFAULT_META }));

  const engine = new Engine();
  const views = new Map<string, FrameView>();
  let studio!: StudioCtrl;
  let lightbox!: ReturnType<typeof mountLightbox>;

  const getUrl = (id: string) => {
    const r = records.get(id);
    return r ? provider.url(r) : null;
  };

  const applyFrame = (id: string) => {
    const v = views.get(id);
    if (!v) return;
    const r = records.get(id) ?? null;
    v.apply(r, r ? provider.url(r) : null);
  };

  const populatedCount = () => {
    let n = 0;
    for (const r of records.values()) if (r.blob) n++;
    return n;
  };

  const onUpload = async (id: string, file: File) => {
    const rec = await provider.put(id, file);
    records.set(id, rec);
    applyFrame(id);
    studio.refreshCounts();
  };

  const onBatchUpload = async (secId: string, files: File[]) => {
    const sec = SECTION.get(secId);
    if (!sec) return;
    const emptyIds = sec.frames.filter((f) => !records.get(f.id)?.blob).map((f) => f.id);
    const allIds = sec.frames.map((f) => f.id);
    const queue = [...emptyIds, ...allIds.filter((id) => !emptyIds.includes(id))];
    for (let i = 0; i < files.length && i < queue.length; i++) {
      const id = queue[i];
      const rec = await provider.put(id, files[i]);
      records.set(id, rec);
      applyFrame(id);
    }
    studio.refreshCounts();
  };

  const onPatch = async (id: string, patch: RecPatch) => {
    const rec = await provider.patch(id, patch);
    records.set(id, rec);
    applyFrame(id);
  };

  const onClear = async (id: string) => {
    const rec = await provider.clear(id);
    if (rec) records.set(id, rec);
    else records.delete(id);
    applyFrame(id);
    studio.refreshCounts();
  };

  const mk = makeFactory(
    {
      upload: (id, file) => void onUpload(id, file),
      edit: (id) => studio.openInspector(id),
      open: (id) => lightbox.open(id),
      isExhibition: () => studio.isExhibition(),
    },
    views,
  );

  const root = document.getElementById('root')!;
  const prologue = buildPrologue(engine, meta, () => studio.openCoverTab());
  root.appendChild(prologue.el);
  root.appendChild(buildChapter1(engine, mk));
  root.appendChild(buildBridge12(engine));
  root.appendChild(buildChapter2(engine, mk));
  root.appendChild(buildBridge23(engine));
  root.appendChild(buildChapter3(engine, mk));

  const onSaveMeta = async (patch: Partial<Meta>) => {
    meta = await provider.saveMeta(patch);
    prologue.applyMeta(meta);
  };

  lightbox = mountLightbox(
    engine,
    (id) => ({ rec: records.get(id) ?? null, url: getUrl(id) }),
    (id) => studio.openInspector(id),
  );

  studio = mountStudio({
    engine,
    provider,
    getRec: (id): Rec | null => records.get(id) ?? null,
    getUrl,
    getMeta: () => meta,
    populatedCount,
    onUpload,
    onBatchUpload,
    onPatch,
    onClear,
    onSaveMeta,
    onExhibitionChange: () => {},
  });

  mountRail(engine);
  mountThread(engine);

  for (const cfg of FRAMES) applyFrame(cfg.id);
  studio.refreshCounts();

  engine.start();
  document.fonts.ready.then(() => {
    ScrollTrigger.refresh();
  });

  window.__MEMORY_BOOK__ = {
    engine,
    provider,
    totalFrames: FRAMES.length,
    populated: populatedCount,
    setExhibition: (on) => studio.setExhibition(on),
    clearFrame: onClear,
  };
}

void boot();
