import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, FileText, Globe2, Image, Maximize2, Play, X } from 'lucide-react';

const frame = 'relative h-44 overflow-hidden bg-slate-100 sm:h-48';
const badge = 'absolute bottom-3 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-lg bg-slate-950/90 px-2.5 py-1.5 text-xs font-semibold text-white';
const cover = 'absolute inset-0 flex min-w-0 flex-col items-center justify-center gap-2 px-4 text-center';

function PdfThumbnail({ url }) {
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    const canvas = canvasRef.current;
    async function render() {
      try {
        const { renderPdfThumbnail } = await import('../utils/lmsPdfPreview');
        await renderPdfThumbnail(url, canvas, controller.signal);
        if (!controller.signal.aborted) setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }

    let observer;
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void render();
      }, { rootMargin: '160px' });
      observer.observe(canvas.parentElement);
    } else {
      void render();
    }
    return () => {
      observer?.disconnect();
      controller.abort();
    };
  }, [url]);

  return <>
    {status !== 'ready' && <div className={cover + ' text-slate-600'}>
      <FileText className="h-8 w-8 text-blue-700" aria-hidden="true" />
      <span className="text-xs font-medium">{status === 'error' ? 'Pratinjau tidak tersedia' : 'Memuat pratinjau PDF…'}</span>
    </div>}
    <canvas ref={canvasRef} aria-label="Pratinjau halaman pertama PDF" role="img" className={`absolute inset-0 h-full w-full bg-white object-contain object-top ${status === 'ready' ? '' : 'invisible'}`} />
  </>;
}

function ImageThumbnail({ url }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className={cover + ' text-slate-600'}>
    <Image className="h-8 w-8 text-blue-700" aria-hidden="true" />
    <span className="text-xs font-medium">Pratinjau tidak tersedia</span>
  </div> : <img loading="lazy" decoding="async" className="h-full w-full object-cover" src={url} alt="" onError={() => setFailed(true)} />;
}

function VideoPreview({ source, title }) {
  const [playing, setPlaying] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const playRef = useRef(null);
  const stopRef = useRef(null);
  const focusAfterClose = useRef(false);

  useEffect(() => {
    if (playing) stopRef.current?.focus({ preventScroll: true });
    else if (focusAfterClose.current) {
      playRef.current?.focus({ preventScroll: true });
      focusAfterClose.current = false;
    }
  }, [playing]);

  function close() {
    focusAfterClose.current = true;
    setPlaying(false);
    setVideoFailed(false);
  }

  return <div className={frame + ' bg-slate-950'} onKeyDown={event => { if (event.key === 'Escape' && playing) close(); }}>
    {playing ? <>
      {source.embed ? <iframe src={source.embed} title={title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen
        className="h-full w-full border-0" referrerPolicy="strict-origin-when-cross-origin" /> :
        <video src={source.href} controls autoPlay playsInline preload="metadata" aria-label={title} className="h-full w-full" onError={() => setVideoFailed(true)} />}
      {videoFailed && <p className={cover + ' pointer-events-none bg-slate-950 text-sm text-white'} role="status">Video gagal dimuat. Buka tautan untuk mencobanya.</p>}
      <button ref={stopRef} type="button" aria-label="Tutup video" title="Tutup video" onClick={close} className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-slate-950/90 text-white focus-visible:outline-white">
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </> : <button ref={playRef} type="button" className="absolute inset-0 h-full w-full text-white focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white" aria-label={`Putar video: ${title}`} onClick={() => setPlaying(true)}>
      {source.poster && !posterFailed ? <img alt="" src={source.poster} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setPosterFailed(true)} className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-800" />}
      <span className="absolute inset-0 grid place-items-center bg-slate-950/30">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-blue-900 shadow-lg"><Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" /></span>
      </span>
      <span className={badge}>{source.label}</span>
    </button>}
  </div>;
}

export default function LmsMaterialPreview({ previewUrl, fileName, fileType, fileKind, source, title }) {
  const [showVideo, setShowVideo] = useState(false);
  const hasVideo = Boolean(source?.embed || source?.video);

  return <div className="overflow-hidden rounded-t-2xl border-b border-slate-100">
    {hasVideo && (!previewUrl || showVideo) ? <VideoPreview source={source} title={title} /> :
      previewUrl ? (
        fileKind === 'pdf' || fileKind === 'image' ? <a href={previewUrl} target="_blank" rel="noopener" className={frame + ' block focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-blue-700'} aria-label={`${fileKind === 'pdf' ? 'Lihat PDF' : 'Lihat gambar'}: ${title}`}>
          {fileKind === 'pdf' ? <PdfThumbnail url={previewUrl} /> : <ImageThumbnail url={previewUrl} />}
          <span className={badge}><Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />{fileKind === 'pdf' ? 'Lihat PDF' : 'Lihat Gambar'}</span>
        </a> : <div className={frame + ' bg-gradient-to-br from-blue-50 to-slate-100'}>
          <div className={cover + ' text-blue-950'}>
            <FileText className="h-10 w-10 text-blue-700" aria-hidden="true" />
            <p className="text-sm font-semibold">{fileType}</p>
            {fileName && <p className="line-clamp-2 max-w-full text-xs text-slate-600 [overflow-wrap:anywhere]">{fileName}</p>}
          </div>
        </div>
      ) : <a href={source.href} target="_blank" rel="noreferrer" className={frame + ' block bg-gradient-to-br from-blue-950 to-blue-700 text-white'} aria-label={`Buka tautan di ${source.host}: ${title}`}>
        <div className={cover}>
          <Globe2 className="h-9 w-9 text-blue-200" aria-hidden="true" />
          <span className="line-clamp-2 max-w-full text-sm font-semibold [overflow-wrap:anywhere]">{source.host}</span>
        </div>
        <ArrowUpRight className="absolute right-3 top-3 h-5 w-5" aria-hidden="true" />
      </a>}
    {previewUrl && hasVideo && <div className="flex flex-wrap gap-1 bg-slate-50 p-1">
      <button type="button" aria-pressed={!showVideo} className="min-h-11 rounded-lg px-3 text-xs font-semibold text-blue-900 aria-pressed:bg-blue-100" onClick={() => setShowVideo(false)}>Berkas</button>
      <button type="button" aria-pressed={showVideo} className="min-h-11 rounded-lg px-3 text-xs font-semibold text-blue-900 aria-pressed:bg-blue-100" onClick={() => setShowVideo(true)}>Video</button>
    </div>}
  </div>;
}
