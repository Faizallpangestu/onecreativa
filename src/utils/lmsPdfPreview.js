import { AnnotationMode, getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

const assetRoot = '../../node_modules/pdfjs-dist';
const assetFolders = { cMapUrl: 'cmaps', standardFontDataUrl: 'standard_fonts', wasmUrl: 'wasm' };
const assets = import.meta.glob([
  '../../node_modules/pdfjs-dist/cmaps/*.bcmap',
  '../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}',
  '../../node_modules/pdfjs-dist/wasm/*.wasm',
], { query: '?url&no-inline', import: 'default' });

class PreviewAssets {
  async fetch({ kind, filename }) {
    const load = assets[`${assetRoot}/${assetFolders[kind]}/${filename}`];
    if (!load) throw new Error('Resource PDF tidak tersedia.');
    const response = await fetch(await load());
    if (!response.ok) throw new Error('Resource PDF gagal dimuat.');
    return new Uint8Array(await response.arrayBuffer());
  }
}

export async function renderPdfThumbnail(url, canvas, signal) {
  signal.throwIfAborted();
  const loading = getDocument({ url, BinaryDataFactory: PreviewAssets, useWorkerFetch: false });
  let rendering;
  let destruction;
  const destroy = () => destruction ??= loading.destroy().catch(() => {});
  const abort = () => {
    rendering?.cancel();
    void destroy();
  };
  signal.addEventListener('abort', abort, { once: true });

  try {
    const pdf = await loading.promise;
    const page = await pdf.getPage(1);
    signal.throwIfAborted();
    const { width, height } = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(720 / width, 960 / height) });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    rendering = page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE });
    await rendering.promise;
  } finally {
    signal.removeEventListener('abort', abort);
    await destroy();
  }
}
