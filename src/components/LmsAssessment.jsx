import { useEffect, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import ModuleFrame, { FormField, buttonClass, fieldClass, fileFieldClass } from './ModuleFrame';
import useLmsClassroom from '../hooks/useLmsClassroom';
import LmsNoClassNotice from './LmsNoClassNotice';
import { moduleApi, moduleDate } from '../utils/moduleApi';

const choices = ['A', 'B', 'C', 'D'];
const statusLabel = { draft: 'Draf', published: 'Terbit', sensei_review: 'Perlu ditinjau', archived: 'Diarsipkan' };
const blankQuestion = () => ({ question: '', passage: '', image_url: '', audio_url: '', options: ['', '', '', ''], correct: 'A' });
const blankDraft = () => ({ id: null, title: '', duration: 20, passing_score: 75, date: '', questions: [blankQuestion()] });
const plainButton = 'inline-flex cursor-pointer select-none items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-800 disabled:cursor-not-allowed disabled:opacity-50';
const successButton = 'inline-flex cursor-pointer select-none items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-2xs transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50';
const amberButton = 'inline-flex cursor-pointer select-none items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 shadow-2xs transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50';
const dangerButton = 'inline-flex cursor-pointer select-none items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50';

function QuestionPlayer({ questions, answers, onAnswer, currentIndex, onNavigate, onSubmit, saving, kind }) {
  const question = questions[currentIndex];
  const answeredCount = questions.filter(item => answers[item.id]).length;
  if (!question) return null;

  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
    <div className="min-w-0 space-y-4">
      <div>
        <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold text-slate-600">
          <span>Soal {currentIndex + 1} dari {questions.length}</span>
          <span>{answeredCount} sudah dijawab</span>
        </div>
        <div role="progressbar" aria-label={`Progres menjawab ${kind === 'ukom' ? 'ujian kompetensi' : 'kuis'}`} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answeredCount} className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${questions.length ? answeredCount / questions.length * 100 : 0}%` }} />
        </div>
      </div>
      <fieldset className="min-w-0 space-y-3 rounded-2xl border border-slate-200 p-4 sm:p-5">
        <legend className="px-1 text-sm font-bold text-blue-800">Soal {currentIndex + 1}</legend>
        {question.passage && <p className="whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{question.passage}</p>}
        <p className="whitespace-pre-line break-words font-semibold leading-relaxed text-slate-950">{question.question}</p>
        {question.image_url && <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800">Gambar soal</p>
            <a href={question.image_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 hover:underline">Buka ukuran penuh</a>
          </div>
          <img src={question.image_url} alt={`Gambar soal ${currentIndex + 1}`} className="max-h-80 w-full rounded-lg bg-white object-contain" />
        </div>}
        {question.audio_url && <div className="rounded-xl bg-blue-50/70 p-3">
          <p className="mb-2 text-xs font-bold text-blue-900">Audio soal</p>
          <audio controls preload="none" src={question.audio_url} className="h-11 w-full">Browser Anda tidak mendukung pemutar audio.</audio>
        </div>}
        <div className="space-y-2 pt-1">
          {question.options.map(option => {
            const selected = answers[question.id] === option.key;
            return <label key={option.key} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors ${selected ? 'border-blue-500 bg-blue-50 text-blue-950 ring-1 ring-blue-200' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-slate-50'}`}>
              <input type="radio" name={'answer-' + question.id} value={option.key} checked={selected} disabled={saving} onChange={() => onAnswer(question.id, option.key)} className="mt-0.5 h-4 w-4 shrink-0 accent-blue-700" />
              <span className="min-w-0 break-words"><strong className="mr-1">{option.key}.</strong>{option.text}</span>
            </label>;
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={plainButton} disabled={currentIndex === 0} onClick={() => onNavigate(currentIndex - 1)}>Sebelumnya</button>
        {currentIndex < questions.length - 1
          ? <button type="button" className="inline-flex min-h-11 cursor-pointer select-none items-center rounded-lg bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800" onClick={() => onNavigate(currentIndex + 1)}>Soal berikutnya</button>
          : onSubmit ? <button type="submit" className="inline-flex min-h-11 cursor-pointer select-none items-center rounded-lg bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50" disabled={saving}>Kumpulkan Jawaban</button>
            : <span className="text-sm font-medium text-slate-500">Akhir pratinjau</span>}
      </div>
    </div>
    <aside className="h-fit rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
      <h3 className="mb-1 text-sm font-bold text-slate-900">Nomor soal</h3>
      <p className="mb-3 text-xs text-slate-600">Pilih nomor untuk berpindah soal.</p>
      <nav aria-label="Navigasi nomor soal" className="grid grid-cols-5 gap-2">
        {questions.map((item, index) => {
          const answered = Boolean(answers[item.id]);
          const current = index === currentIndex;
          return <button key={item.id} type="button" aria-label={`Soal ${index + 1}, ${answered ? 'sudah dijawab' : 'belum dijawab'}`} aria-current={current ? 'step' : undefined} onClick={() => onNavigate(index)} className={`grid h-10 w-10 cursor-pointer select-none place-items-center rounded-xl border text-sm font-bold transition-colors ${current ? 'border-blue-700 bg-blue-700 text-white' : answered ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50'}`}>
            {index + 1}
          </button>;
        })}
      </nav>
      <div className="mt-4 space-y-1 text-xs text-slate-600">
        <p><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />Sudah dijawab</p>
        <p><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-slate-300" />Belum dijawab</p>
      </div>
    </aside>
  </div>;
}

export default function LmsAssessment({ kind = 'quiz' }) {
  const { classes, classroom, classId, loading, error, selectClass } = useLmsClassroom();
  const [list, setList] = useState(null);
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState(null);
  const [detail, setDetail] = useState(null);
  const [answers, setAnswers] = useState({});
  const [previewAnswers, setPreviewAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [filterTab, setFilterTab] = useState('all');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);
  const timedAttempts = useRef(new Set());
  const topSectionRef = useRef(null);
  const title = kind === 'ukom' ? 'Ujian Kompetensi' : 'Kuis';
  const isTeacher = classroom?.can_manage;
  const listKey = classId + ':' + kind + ':' + reload;
  const currentList = list?.key === listKey ? list : null;

  const scrollToWorkspace = () => {
    setTimeout(() => {
      topSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    if (!classId) return;
    let active = true;
    moduleApi('lms_assessments?class_id=' + encodeURIComponent(classId) + '&kind=' + kind).then(data => {
      if (active) setList({ key: listKey, items: data });
    }).catch(err => {
      if (active) setList({ key: listKey, error: err.message });
    });
    return () => { active = false; };
  }, [classId, kind, listKey]);

  useEffect(() => {
    if (detail?.attempt?.status !== 'in_progress') return;
    const timer = setInterval(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [detail]);

  useEffect(() => {
    if (remaining !== 0 || detail?.attempt?.status !== 'in_progress' || saving || timedAttempts.current.has(detail.attempt.id)) return;
    timedAttempts.current.add(detail.attempt.id);
    moduleApi('lms_assessments', 'post', { action: 'submit', id: detail.id, answers }).then(result => {
      sessionStorage.removeItem('lms-attempt-' + detail.attempt.id);
      setNotice('Waktu habis. Jawaban tersimpan dengan nilai ' + result.score + '.');
      setDetail(null);
      setReload(value => value + 1);
    }).catch(err => setActionError(err.message));
  }, [answers, detail, remaining, saving]);

  function changeClass(value) {
    setDraft(null);
    setDetail(null);
    setFilterTab('all');
    setActionError('');
    setNotice('');
    selectClass(value);
  }

  async function perform(operation) {
    setSaving(true);
    setActionError('');
    setNotice('');
    try {
      await operation();
    } catch (err) {
      setActionError(err.message);
      scrollToWorkspace();
    } finally {
      setSaving(false);
    }
  }

  function uploadMedia(type, file, onUploaded) {
    if (!file) return;
    const body = new FormData();
    body.append('action', type === 'image' ? 'upload_image' : 'upload_audio');
    body.append('class_id', classId);
    body.append(type === 'image' ? 'image' : 'audio', file);
    void perform(async () => {
      const result = await moduleApi('lms_assessments', 'post', body);
      onUploaded(type === 'image' ? result.image_url : result.audio_url);
      setNotice(type === 'image' ? 'Gambar berhasil ditambahkan ke soal.' : 'Audio berhasil ditambahkan ke soal.');
    });
  }

  function changeQuestion(index, transform) {
    setDraft(previous => ({ ...previous, questions: previous.questions.map((question, position) => position === index ? transform(question) : question) }));
  }

  async function open(item) {
    await perform(async () => {
      if (!isTeacher && !item.attempt_status) await moduleApi('lms_assessments', 'post', { action: 'start', id: item.id });
      const result = await moduleApi('lms_assessments?id=' + item.id);
      const savedAnswers = result.attempt?.status === 'in_progress' ? JSON.parse(sessionStorage.getItem('lms-attempt-' + result.attempt.id) || '{}') : {};
      setAnswers(savedAnswers);
      setPreviewAnswers({});
      const firstUnanswered = result.questions.findIndex(question => !savedAnswers[question.id]);
      setCurrentQuestion(firstUnanswered < 0 ? 0 : firstUnanswered);
      setRemaining(result.attempt ? Math.max(0, Number(result.duration_minutes) * 60 - Number(result.attempt.elapsed)) : null);
      setDraft(null);
      setDetail(result);
      scrollToWorkspace();
    });
  }

  async function startEdit(item) {
    await perform(async () => {
      const result = await moduleApi('lms_assessments?id=' + item.id);
      setDetail(null);
      setDraft({
        id: result.id,
        title: result.title || '',
        duration: Number(result.duration_minutes || 20),
        passing_score: Number(result.passing_score ?? 75),
        date: result.scheduled_date ? String(result.scheduled_date).slice(0, 10) : '',
        questions: Array.isArray(result.questions) && result.questions.length > 0
          ? result.questions.map(q => ({
              question: q.question || '',
              passage: q.passage || '',
              image_url: q.image_url || '',
              audio_url: q.audio_url || '',
              options: choices.map((c, idx) => q.options?.[idx]?.text || q.options?.find(o => o.key === c)?.text || ''),
              correct: q.correct_key || 'A',
            }))
          : [blankQuestion()],
      });
      scrollToWorkspace();
    });
  }

  async function handleDeleteItem(item) {
    const res = await Swal.fire({
      title: `Hapus ${title}?`,
      text: `"${item.title}" akan dihapus permanen dari kelas ini.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#e11d48',
      reverseButtons: true,
    });
    if (!res.isConfirmed) return;
    await perform(async () => {
      await moduleApi('lms_assessments', 'post', { action: 'delete', id: item.id });
      if (Number(detail?.id) === Number(item.id)) setDetail(null);
      if (Number(draft?.id) === Number(item.id)) setDraft(null);
      setNotice(`${title} "${item.title}" berhasil dihapus.`);
      setReload(value => value + 1);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `${title} dihapus`, showConfirmButton: false, timer: 1800 });
    });
  }

  function saveDraft(event) {
    event.preventDefault();
    void perform(async () => {
      const isEditing = Boolean(draft?.id);
      await moduleApi('lms_assessments', 'post', {
        action: isEditing ? 'update' : 'create',
        class_id: classId,
        kind,
        ...draft,
      });
      setDraft(null);
      setNotice(isEditing ? `Perubahan ${title} berhasil disimpan.` : `Draf ${title} tersimpan. Pilih Terbitkan agar siswa dapat memilih dan mengerjakan.`);
      setReload(value => value + 1);
    });
  }

  function submit(event) {
    event.preventDefault();
    void perform(async () => {
      const result = await moduleApi('lms_assessments', 'post', { action: 'submit', id: detail.id, answers });
      sessionStorage.removeItem('lms-attempt-' + detail.attempt.id);
      setNotice('Jawaban tersimpan. Nilai Anda: ' + result.score);
      setDetail(null);
      setReload(value => value + 1);
    });
  }

  const allItems = currentList?.items || [];
  const filteredItems = allItems.filter(item => {
    if (filterTab === 'all') return true;
    if (isTeacher) {
      if (filterTab === 'published') return item.status === 'published';
      if (filterTab === 'draft') return item.status !== 'published';
      return true;
    }
    if (filterTab === 'done') return Boolean(item.is_completed || item.score != null);
    if (filterTab === 'todo') return !item.is_completed && item.score == null;
    return true;
  });

  const doneCount = allItems.filter(i => i.is_completed || i.score != null).length;
  const todoCount = allItems.length - doneCount;

  return (
    <ModuleFrame compact title={title} description={`Pilih kelas untuk melihat, mengerjakan, atau mengelola ${title}.`} loading={loading || Boolean(classId && !currentList)} error={actionError || currentList?.error || error} refresh={() => setReload(value => value + 1)}>
      <div className="space-y-5" ref={topSectionRef}>
        {!loading && !error && classes.length === 0 && !classroom && (
          <LmsNoClassNotice feature={title} onRefresh={() => setReload(value => value + 1)} loading={loading} />
        )}
        {(classes.length > 0 || isTeacher) && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              {classes.length > 0 && (
                <div className="min-w-0 flex-1">
                  <FormField label="Kelas">
                    <select className={fieldClass} value={classId} disabled={saving || detail?.attempt?.status === 'in_progress'} onChange={event => changeClass(event.target.value)}>
                      {!classes.some(item => String(item.id) === classId) && <option value="">Pilih kelas</option>}
                      {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </FormField>
                </div>
              )}
              {isTeacher && (
                <button type="button" className={buttonClass + ' w-full shrink-0 sm:w-auto'} disabled={saving} onClick={() => { setDetail(null); setDraft(blankDraft()); scrollToWorkspace(); }}>
                  + Buat {title}
                </button>
              )}
            </div>
          </section>
        )}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}

        {draft && <form onSubmit={saveDraft} className="space-y-5 rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">{draft.id ? `Edit ${title}` : `Buat Draf ${title}`}</h2>
              <p className="text-xs text-slate-500">Lengkapi judul, pengaturan ujian, dan daftar soal sebelum disimpan.</p>
            </div>
            <button type="button" className={plainButton} onClick={() => setDraft(null)}>Tutup</button>
          </div>
          <FormField label="Judul"><input required maxLength={255} className={fieldClass} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} placeholder={`Contoh: ${title} Bab 1`} /></FormField>
          <div className="grid gap-3.5 sm:grid-cols-3">
            <FormField label="Durasi (menit)"><input type="number" required min="1" max="240" className={fieldClass} value={draft.duration} onChange={event => setDraft({ ...draft, duration: event.target.value })} /></FormField>
            <FormField label="Nilai kelulusan (KKM)"><input type="number" required min="0" max="100" className={fieldClass} value={draft.passing_score} onChange={event => setDraft({ ...draft, passing_score: event.target.value })} /></FormField>
            <FormField label="Tanggal buka (opsional)"><input type="date" className={fieldClass} value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} /></FormField>
          </div>
          {draft.questions.map((question, index) => <fieldset key={index} className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-[#0c2e59] px-2 text-xs font-bold text-white">
                  {index + 1}
                </span>
                <span className="text-sm font-bold text-slate-900">Soal {index + 1}</span>
              </div>
              {draft.questions.length > 1 && <button type="button" className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-50" onClick={() => setDraft({ ...draft, questions: draft.questions.filter((_, pos) => pos !== index) })}>Hapus Soal Ini</button>}
            </div>
            <FormField label="Pertanyaan"><textarea required rows={2} className={fieldClass} value={question.question} onChange={event => changeQuestion(index, item => ({ ...item, question: event.target.value }))} /></FormField>
            <FormField label="Bacaan (opsional)"><textarea rows={2} className={fieldClass} value={question.passage || ''} onChange={event => changeQuestion(index, item => ({ ...item, passage: event.target.value }))} /></FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="File gambar soal (JPG, PNG, WebP, GIF, maks. 5 MB)"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif" className={fileFieldClass} disabled={saving} onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                uploadMedia('image', file, url => setDraft(previous => ({ ...previous, questions: previous.questions.map((item, position) => position === index ? { ...item, image_url: url } : item) })));
              }} /></FormField>
              <FormField label="Tautan gambar (opsional)"><input type="text" maxLength={500} className={fieldClass} value={question.image_url} onChange={event => changeQuestion(index, item => ({ ...item, image_url: event.target.value }))} placeholder="https://... atau hasil upload gambar" /></FormField>
            </div>
            {question.image_url && <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">Pratinjau gambar soal</span>
                <button type="button" className="cursor-pointer text-xs font-semibold text-rose-700 hover:underline" onClick={() => changeQuestion(index, item => ({ ...item, image_url: '' }))}>Hapus gambar</button>
              </div>
              <img src={question.image_url} alt={`Pratinjau soal ${index + 1}`} className="max-h-56 w-full rounded-lg bg-slate-50 object-contain" />
            </div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="File audio (MP3, WAV, OGG, M4A, maks. 20 MB)"><input type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/aac,audio/webm,.mp3,.wav,.ogg,.m4a,.aac,.webm" className={fileFieldClass} disabled={saving} onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                uploadMedia('audio', file, url => setDraft(previous => ({ ...previous, questions: previous.questions.map((item, position) => position === index ? { ...item, audio_url: url } : item) })));
              }} /></FormField>
              <FormField label="Tautan audio (opsional)"><input type="text" maxLength={500} className={fieldClass} value={question.audio_url} onChange={event => changeQuestion(index, item => ({ ...item, audio_url: event.target.value }))} placeholder="https://..." /></FormField>
            </div>
            {question.audio_url && <div className="space-y-1 rounded-xl bg-blue-50/70 p-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-blue-900">Audio terpasang</span>
                <button type="button" className="cursor-pointer text-xs font-semibold text-rose-700 hover:underline" onClick={() => changeQuestion(index, item => ({ ...item, audio_url: '' }))}>Hapus audio</button>
              </div>
              <audio controls preload="none" src={question.audio_url} className="h-10 w-full">Browser Anda tidak mendukung pemutar audio.</audio>
            </div>}
            <div className="grid gap-3 sm:grid-cols-2">{choices.map((letter, optionIndex) => <FormField key={letter} label={'Pilihan ' + letter}>
              <input required className={fieldClass} value={question.options[optionIndex]} onChange={event => changeQuestion(index, item => ({ ...item, options: item.options.map((value, pos) => pos === optionIndex ? event.target.value : value) }))} />
            </FormField>)}</div>
            <FormField label="Jawaban benar"><select className={fieldClass} value={question.correct} onChange={event => changeQuestion(index, item => ({ ...item, correct: event.target.value }))}>
              {choices.map(letter => <option key={letter}>{letter}</option>)}
            </select></FormField>
          </fieldset>)}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button type="button" className={plainButton} disabled={draft.questions.length >= 100} onClick={() => setDraft({ ...draft, questions: [...draft.questions, blankQuestion()] })}>+ Tambah Soal</button>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={plainButton} onClick={() => setDraft(null)}>Batal</button>
              <button type="submit" className={buttonClass} disabled={saving}>{draft.id ? 'Simpan Perubahan' : 'Simpan Draf'}</button>
            </div>
          </div>
        </form>}

        {detail && <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">{detail.title}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{detail.questions?.length || detail.total_questions} soal · {detail.duration_minutes} menit · KKM {detail.passing_score}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isTeacher && !detail.results?.length && (
                <button type="button" className={amberButton} disabled={saving} onClick={() => startEdit(detail)}>Edit Soal</button>
              )}
              <button type="button" className={plainButton} onClick={() => setDetail(null)}>Tutup</button>
            </div>
          </div>
          {isTeacher ? <>
            <details className="rounded-lg bg-slate-50 p-3" open>
              <summary className="min-h-10 cursor-pointer select-none py-1.5 font-semibold">Pratinjau interaktif ({detail.questions.length} soal)</summary>
              <div className="mt-3">
                <QuestionPlayer questions={detail.questions} answers={previewAnswers} onAnswer={(id, value) => setPreviewAnswers(previous => ({ ...previous, [id]: value }))} currentIndex={currentQuestion} onNavigate={setCurrentQuestion} saving={saving} kind={kind} />
              </div>
              {detail.status !== 'published' && <ol className="mt-4 space-y-2 border-t border-slate-200 pt-3">{detail.questions.map((question, index) => <li key={question.id}>
                <details className="mt-2 rounded-lg bg-white p-3">
                  <summary className="min-h-10 cursor-pointer select-none text-sm font-bold text-blue-800">Edit cepat soal {index + 1} · Kunci: {question.correct_key}{question.image_url ? ' · Ada gambar' : ''}{question.audio_url ? ' · Ada audio' : ''}</summary>
                  <form className="mt-2 space-y-2" onSubmit={event => {
                    event.preventDefault();
                    const values = new FormData(event.currentTarget);
                    void perform(async () => {
                      await moduleApi('lms_assessments', 'post', {
                        action: 'update_question',
                        question_id: question.id,
                        question: values.get('question'),
                        passage: values.get('passage'),
                        correct_key: values.get('correct'),
                        image_url: values.get('image_url'),
                        audio_url: values.get('audio_url'),
                        options: question.options.map(option => ({ key: option.key, text: values.get(option.key) })),
                      });
                      setDetail(await moduleApi('lms_assessments?id=' + detail.id));
                      setNotice('Soal diperbarui.');
                    });
                  }}>
                    <FormField label="Pertanyaan"><textarea name="question" required defaultValue={question.question} className={fieldClass} /></FormField>
                    <FormField label="Bacaan"><textarea name="passage" defaultValue={question.passage || ''} className={fieldClass} /></FormField>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="Ganti / unggah gambar soal (maks. 5 MB)"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif" className={fileFieldClass} disabled={saving} onChange={event => {
                        const file = event.target.files?.[0];
                        const formEl = event.target.form;
                        event.target.value = '';
                        uploadMedia('image', file, url => {
                          setDetail(previous => ({ ...previous, questions: previous.questions.map(item => item.id === question.id ? { ...item, image_url: url } : item) }));
                          const input = formEl?.elements.namedItem('image_url');
                          if (input) input.value = url;
                        });
                      }} /></FormField>
                      <FormField label="Tautan gambar"><input name="image_url" type="text" maxLength={500} defaultValue={question.image_url || ''} className={fieldClass} placeholder="https://... (kosongkan untuk hapus gambar)" /></FormField>
                    </div>
                    {question.image_url && <img src={question.image_url} alt={`Gambar soal ${index + 1}`} className="max-h-48 rounded-lg border border-slate-200 bg-slate-50 object-contain" />}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="Ganti file audio (maks. 20 MB)"><input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.webm" className={fileFieldClass} disabled={saving} onChange={event => {
                        const file = event.target.files?.[0];
                        const formEl = event.target.form;
                        event.target.value = '';
                        uploadMedia('audio', file, url => {
                          setDetail(previous => ({ ...previous, questions: previous.questions.map(item => item.id === question.id ? { ...item, audio_url: url } : item) }));
                          const input = formEl?.elements.namedItem('audio_url');
                          if (input) input.value = url;
                        });
                      }} /></FormField>
                      <FormField label="Tautan audio"><input name="audio_url" type="text" maxLength={500} defaultValue={question.audio_url || ''} className={fieldClass} placeholder="https://..." /></FormField>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {question.options.map(option => <FormField key={option.key} label={'Pilihan ' + option.key}><input name={option.key} required defaultValue={option.text} className={fieldClass} /></FormField>)}
                    </div>
                    <FormField label="Jawaban benar"><select name="correct" className={fieldClass} defaultValue={question.correct_key}>{question.options.map(option => <option key={option.key}>{option.key}</option>)}</select></FormField>
                    <button type="submit" className={buttonClass + ' min-h-11'} disabled={saving}>Simpan Soal</button>
                  </form>
                </details>
              </li>)}</ol>}
            </details>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <h3 className="mb-2 font-bold text-emerald-900">Sudah Dikerjakan ({detail.results?.length || 0})</h3>
                {detail.results?.length ? <ul className="divide-y divide-emerald-100">
                  {detail.results.map(item => (
                    <li key={item.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{item.student_name}</p>
                        {item.submitted_at && <p className="text-xs text-slate-500">{moduleDate(item.submitted_at)}</p>}
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${Number(item.total_score) >= Number(detail.passing_score || 0) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {item.total_score} {kind === 'ukom' ? (Number(item.total_score) >= Number(detail.passing_score || 0) ? '· Lulus' : '· Belum lulus') : ''}
                      </span>
                    </li>
                  ))}
                </ul> : <p className="text-sm text-slate-600">Belum ada siswa yang mengumpulkan.</p>}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <h3 className="mb-2 font-bold text-slate-800">Belum Dikerjakan ({detail.pending_students?.length || 0})</h3>
                {detail.pending_students?.length ? <ul className="divide-y divide-slate-200/70">
                  {detail.pending_students.map(stu => (
                    <li key={stu.id || stu.user_id} className="py-2 text-sm text-slate-700">{stu.student_name}</li>
                  ))}
                </ul> : <p className="text-sm text-slate-600">{detail.total_students ? 'Semua siswa di kelas sudah mengerjakan.' : 'Belum ada siswa terdaftar di kelas ini.'}</p>}
              </div>
            </div>
          </> : detail.attempt?.status === 'in_progress' ? (
            <form onSubmit={submit} className="space-y-4">
              <p className="rounded-xl bg-blue-50 p-3 text-sm font-bold text-blue-900">Sisa waktu: {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</p>
              <QuestionPlayer questions={detail.questions} answers={answers} onAnswer={(id, value) => {
                const next = { ...answers, [id]: value };
                setAnswers(next);
                sessionStorage.setItem('lms-attempt-' + detail.attempt.id, JSON.stringify(next));
              }} currentIndex={currentQuestion} onNavigate={setCurrentQuestion} onSubmit={submit} saving={saving || remaining === 0} kind={kind} />
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <span className="inline-block rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-bold text-white">Sudah Dikerjakan</span>
                  <p className="mt-1 text-base font-bold text-slate-900">Nilai Akhir: {detail.attempt?.total_score ?? '—'}{kind === 'ukom' && detail.attempt?.total_score != null ? (Number(detail.attempt.total_score) >= Number(detail.passing_score) ? ' · Lulus UKOM' : ` · Belum Lulus (KKM ${detail.passing_score})`) : ''}</p>
                  {detail.attempt?.submitted_at && <p className="text-xs text-slate-600">Dikumpulkan: {moduleDate(detail.attempt.submitted_at)}</p>}
                </div>
              </div>
              {Array.isArray(detail.questions) && detail.questions.length > 0 && <ol className="space-y-3">
                {detail.questions.map((q, idx) => (
                  <li key={q.id} className={`rounded-xl border p-3 text-sm ${q.is_correct ? 'border-emerald-200 bg-emerald-50/40' : 'border-rose-200 bg-rose-50/40'}`}>
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>Soal {idx + 1}</span>
                      <span className={q.is_correct ? 'text-emerald-700' : 'text-rose-700'}>{q.is_correct ? 'Benar' : 'Salah'}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line font-medium text-slate-900">{q.question}</p>
                    {q.image_url && <img src={q.image_url} alt={`Gambar soal ${idx + 1}`} className="mt-2 max-h-56 rounded-lg border border-slate-200 bg-white object-contain" />}
                    {q.audio_url && <audio controls preload="none" src={q.audio_url} className="mt-2 h-10 w-full" />}
                    <p className="mt-2 text-xs text-slate-700">
                      Jawaban Anda: <strong>{q.student_selected_key || '—'}</strong> · Kunci: <strong>{q.correct_key}</strong>
                    </p>
                  </li>
                ))}
              </ol>}
            </div>
          )}
        </section>}

        {currentList && !currentList.error && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="text-base font-bold text-slate-900">Daftar {title}</h2>
                <p className="text-xs text-slate-500">{filteredItems.length} ditampilkan dari total {allItems.length} {title.toLowerCase()}</p>
              </div>
              {allItems.length > 0 && (
                <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100/90 p-1" role="tablist" aria-label={`Filter daftar ${title}`}>
                  {isTeacher ? (
                    <>
                      <button type="button" onClick={() => setFilterTab('all')} className={`cursor-pointer select-none rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filterTab === 'all' ? 'bg-white text-[#0c2e59] shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>Semua ({allItems.length})</button>
                      <button type="button" onClick={() => setFilterTab('published')} className={`cursor-pointer select-none rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filterTab === 'published' ? 'bg-white text-[#0c2e59] shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>Terbit ({allItems.filter(i => i.status === 'published').length})</button>
                      <button type="button" onClick={() => setFilterTab('draft')} className={`cursor-pointer select-none rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filterTab === 'draft' ? 'bg-white text-[#0c2e59] shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>Draf ({allItems.filter(i => i.status !== 'published').length})</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => setFilterTab('all')} className={`cursor-pointer select-none rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filterTab === 'all' ? 'bg-white text-[#0c2e59] shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>Semua ({allItems.length})</button>
                      <button type="button" onClick={() => setFilterTab('todo')} className={`cursor-pointer select-none rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filterTab === 'todo' ? 'bg-white text-amber-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>Belum Dikerjakan ({todoCount})</button>
                      <button type="button" onClick={() => setFilterTab('done')} className={`cursor-pointer select-none rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filterTab === 'done' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>Sudah Dikerjakan ({doneCount})</button>
                    </>
                  )}
                </div>
              )}
            </div>
            {!filteredItems.length ? <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">{allItems.length ? 'Tidak ada evaluasi pada filter ini.' : `Belum ada ${title} untuk kelas ini.`}</p> : <ul className="mt-4 space-y-2.5">
              {filteredItems.map(item => {
                const isDone = Boolean(item.is_completed || item.score != null);
                const isInProgress = !isDone && item.attempt_status === 'in_progress';
                const isSelected = Number(detail?.id) === Number(item.id) || Number(draft?.id) === Number(item.id);
                const canModifyQuestions = isTeacher && Number(item.completed_count || 0) === 0;
                return (
                  <li key={item.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-all ${isSelected ? 'border-blue-300 bg-blue-50/50 shadow-2xs' : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50'}`}>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-bold text-slate-900">{item.title}</p>
                        {!isTeacher && (
                          isDone ? (
                            <span className="rounded-full bg-emerald-100/90 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">Sudah Dikerjakan</span>
                          ) : isInProgress ? (
                            <span className="rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">Sedang Dikerjakan</span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">Belum Dikerjakan</span>
                          )
                        )}
                        {isTeacher && (
                          <>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.status === 'published' ? 'bg-emerald-100/90 text-emerald-800' : 'bg-amber-100/90 text-amber-800'}`}>
                              {statusLabel[item.status] || item.status}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${Number(item.completed_count || 0) > 0 ? 'bg-blue-100/90 text-blue-800' : 'bg-slate-100 text-slate-600'}`}>
                              {item.completed_count || 0}{item.total_students != null ? `/${item.total_students}` : ''} sudah mengerjakan
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{item.total_questions} soal · {item.duration_minutes} menit · KKM {item.passing_score}{item.scheduled_date ? ' · ' + moduleDate(item.scheduled_date) : ''}</p>
                      {isDone && !isTeacher && <p className="text-xs font-semibold text-emerald-700">Nilai: {item.score}{kind === 'ukom' ? Number(item.score) >= Number(detail?.passing_score ?? item.passing_score) ? ' · Lulus' : ' · Belum lulus' : ''}{item.submitted_at ? ' · ' + moduleDate(item.submitted_at) : ''}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" className={isSelected ? 'inline-flex cursor-pointer select-none items-center justify-center rounded-xl bg-[#0c2e59] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#143b70]' : plainButton} disabled={saving} onClick={() => open(item)}>
                        {isTeacher ? 'Lihat Soal & Hasil' : isDone ? 'Lihat Hasil' : isInProgress ? 'Lanjutkan' : 'Pilih & Mulai'}
                      </button>
                      {canModifyQuestions && (
                        <button type="button" className={amberButton} disabled={saving} onClick={() => startEdit(item)}>Edit</button>
                      )}
                      {isTeacher && item.status !== 'published' && (
                        <button type="button" className={successButton} disabled={saving} onClick={() => perform(async () => {
                          await moduleApi('lms_assessments', 'post', { action: 'publish', id: item.id });
                          setNotice(`${title} "${item.title}" diterbitkan dan siap dipilih siswa.`);
                          setReload(value => value + 1);
                        })}>Terbitkan</button>
                      )}
                      {isTeacher && item.status === 'published' && (
                        <button type="button" className={plainButton} disabled={saving} onClick={() => perform(async () => {
                          await moduleApi('lms_assessments', 'post', { action: 'unpublish', id: item.id });
                          setNotice(`${title} "${item.title}" dikembalikan ke Draf.`);
                          setReload(value => value + 1);
                        })}>Tarik ke Draf</button>
                      )}
                      {canModifyQuestions && (
                        <button type="button" className={dangerButton} disabled={saving} onClick={() => handleDeleteItem(item)}>Hapus</button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>}
          </section>
        )}
      </div>
    </ModuleFrame>
  );
}
