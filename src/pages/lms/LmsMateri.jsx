import { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, Eye, EyeOff, FileDown, FileText, Link2, Pencil, Plus, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import ModuleFrame, { FormField, buttonClass, fieldClass, fileFieldClass } from '../../components/ModuleFrame';
import LmsMaterialPreview from '../../components/LmsMaterialPreview';
import LmsNoClassNotice from '../../components/LmsNoClassNotice';
import useLmsClassroom from '../../hooks/useLmsClassroom';
import { moduleApi } from '../../utils/moduleApi';

const emptyMaterial = { id: '', module_id: '', chapter_bab: '', lesson_id: '', title: '', description: '', source_url: '', attachment: null, create_module: false, new_module_title: '', new_module_description: '' };
const emptyModule = { id: '', title: '', description: '', module_code: '' };
const secondary = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50';
const sourceAction = 'inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-50 px-3 text-sm font-semibold text-blue-800 hover:bg-blue-100 focus-visible:outline-blue-700';
const cardAction = 'inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold leading-tight transition disabled:opacity-50';

function groupMaterials(modules, materials) {
  const groups = new Map(modules.map(module => [String(module.id), { ...module, materials: [] }]));
  for (const item of materials) {
    const title = item.chapter_bab?.trim();
    const key = groups.has(String(item.module_id)) ? String(item.module_id) : `class:${title || ''}`;
    if (!groups.has(key)) groups.set(key, { chapter: title, title: title || 'Materi tanpa bab', materials: [] });
    groups.get(key).materials.push(item);
  }
  return Array.from(groups.entries());
}

function materialLink(value) {
  if (!value) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;

  const host = url.hostname.replace(/^www\./, '');
  const result = { href: url.href, host, label: 'Tautan' };
  const [, route, pathId, pathToken] = url.pathname.split('/');
  const youtubeId = host === 'youtu.be' ? route : (
    ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)
      ? (route === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(route) ? pathId : null)
      : null
  );
  if (youtubeId && /^[\w-]{11}$/.test(youtubeId)) {
    return { ...result, label: 'YouTube', embed: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`, poster: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` };
  }

  const vimeoId = host === 'vimeo.com' ? route : host === 'player.vimeo.com' && route === 'video' ? pathId : null;
  if (vimeoId && /^\d{1,15}$/.test(vimeoId)) {
    const token = url.searchParams.get('h') || (host === 'vimeo.com' ? pathId : pathToken);
    const query = /^[a-z0-9]{6,64}$/i.test(token || '') ? `h=${token}&autoplay=1` : 'autoplay=1';
    return { ...result, label: 'Vimeo', embed: `https://player.vimeo.com/video/${vimeoId}?${query}` };
  }
  return url.protocol === 'https:' && /\.(mp4|webm|ogv)$/i.test(url.pathname) ? { ...result, label: 'Video', video: true } : result;
}

function MaterialCard({ item, classId, lessonTitle, canManage, canComplete, saving, onEdit, onVisibility, onDelete, onComplete }) {
  const hasFile = Number(item.has_file) === 1;
  const isVisible = Number(item.is_visible) === 1;
  const isComplete = Boolean(item.completed_at);
  const extension = item.file_extension || item.file_name?.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase();
  const fileType = extension?.toUpperCase() || 'Berkas';
  const fileKind = ['png', 'jpg', 'jpeg', 'webp'].includes(extension) ? 'image' : extension;
  const source = materialLink(item.source_url);
  const formatLabel = [hasFile && fileType, source?.label].filter(Boolean).join(' dan ');
  const SourceIcon = !hasFile && source ? Link2 : FileText;
  const fileQuery = new URLSearchParams({ class_id: classId, material_id: item.id, rev: item.file_revision || '' });
  const previewUrl = hasFile ? '/api/lms_classroom.php?view=preview&' + fileQuery : '';
  const fileUrl = hasFile ? '/api/lms_classroom.php?view=file&' + fileQuery : '';
  const opensInline = fileKind === 'pdf' || fileKind === 'image';
  const status = canManage ? (isVisible ? 'Terbit' : 'Tersembunyi') : isComplete ? 'Selesai' : '';
  const statusClass = canManage && !isVisible ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800';
  const VisibilityIcon = isVisible ? EyeOff : Eye;

  return (
    <article aria-labelledby={`material-title-${item.id}`} className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      {(previewUrl || source) && <LmsMaterialPreview
        key={`${previewUrl}|${source?.href || ''}`}
        previewUrl={previewUrl} fileName={item.file_name} fileType={fileType} fileKind={fileKind} source={source} title={item.title}
      />}
      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex min-h-8 items-center gap-2 rounded-lg bg-slate-50 px-2.5 text-xs font-semibold text-slate-600">
            <SourceIcon className="h-4 w-4 text-blue-700" aria-hidden="true" />
            {formatLabel || 'Materi belajar'}
          </div>
          {status && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}>{status}</span>}
        </div>
        <h3 id={`material-title-${item.id}`} className="line-clamp-2 min-h-11 text-base font-bold leading-snug text-slate-950 [overflow-wrap:anywhere]">{item.title}</h3>
        {lessonTitle && <p className="mt-1 line-clamp-1 text-xs font-medium text-blue-800 [overflow-wrap:anywhere]">{lessonTitle}</p>}
        {item.description && <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{item.description}</p>}
        {!hasFile && !source && <p className="mt-2 text-sm text-slate-600">Berkas atau tautan belum tersedia.</p>}
      </div>
      {(hasFile || source || canComplete) && <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
        {hasFile && <>
          <a className={sourceAction} href={opensInline ? previewUrl : fileUrl} target={opensInline ? '_blank' : undefined} rel={opensInline ? 'noopener' : undefined} download={opensInline ? undefined : item.file_name || ''}>
            {opensInline ? <ExternalLink className="h-4 w-4" aria-hidden="true" /> : <FileDown className="h-4 w-4" aria-hidden="true" />}
            {fileKind === 'pdf' ? 'Buka PDF' : fileKind === 'image' ? 'Buka Gambar' : 'Unduh Berkas'}
          </a>
          {opensInline && <a className={secondary} href={fileUrl} download={item.file_name || ''} aria-label={fileKind === 'pdf' ? 'Unduh PDF' : 'Unduh gambar'}>
            <FileDown className="h-4 w-4" aria-hidden="true" /> Unduh
          </a>}
        </>}
        {source && <a className={sourceAction} href={source.href} target="_blank" rel="noreferrer">
          <ExternalLink className="h-4 w-4" aria-hidden="true" /> Buka Tautan
        </a>}
        {canComplete && <button type="button" className={secondary} disabled={saving} onClick={() => onComplete(item)}>
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {isComplete ? 'Batalkan Selesai' : 'Tandai Selesai'}
        </button>}
      </div>}
      {canManage && <div className="grid grid-cols-3 gap-1 border-t border-slate-100 bg-slate-50/70 p-2">
        <button type="button" className={cardAction + ' text-blue-800 hover:bg-blue-100'} aria-label="Edit Materi" disabled={saving} onClick={() => onEdit(item)}>
          <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" /><span>Edit</span>
        </button>
        <button type="button" className={cardAction + ' text-blue-800 hover:bg-blue-100'} disabled={saving} onClick={() => onVisibility(item)}>
          <VisibilityIcon className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{isVisible ? 'Sembunyikan' : 'Terbitkan'}</span>
        </button>
        <button type="button" className={cardAction + ' text-rose-700 hover:bg-rose-100'} aria-label="Hapus Materi" disabled={saving} onClick={() => onDelete(item)}>
          <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" /><span>Hapus</span>
        </button>
      </div>}
    </article>
  );
}

export default function LmsMateri() {
  const data = useLmsClassroom({ allowCurriculum: true });
  return <BabMateri key={data.courseId ? `course:${data.courseId}` : data.classId} {...data} />;
}

function BabMateri({ classes, classroom, classId, courseId, loading, error, refresh, selectClass }) {
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const editorRef = useRef(null);
  const modules = classroom?.modules || [];
  const lessons = classroom?.lessons || [];
  const groups = groupMaterials(modules, classroom?.materials || []);
  const curriculumId = courseId || classroom?.class?.course_id;
  const curriculumTitle = classroom?.course?.title || classroom?.class?.course_title;
  const canEditModules = Boolean(curriculumId && classroom?.can_manage_curriculum);
  const editorKey = editor ? `${editor.kind}:${editor.fields.id}` : '';

  useEffect(() => {
    if (editorKey) editorRef.current?.focus();
  }, [editorKey]);

  function openEditor(kind, fields, fileName = '') {
    setNotice('');
    setSaveError('');
    setDeleting(null);
    setEditor({ kind, fields, fileName });
  }

  function updateField(name, value) {
    setEditor(current => ({ ...current, fields: { ...current.fields, [name]: value } }));
  }

  function editMaterial(item) {
    const moduleId = modules.some(module => Number(module.id) === Number(item.module_id)) ? String(item.module_id) : '';
    openEditor('material', {
      ...emptyMaterial, id: item.id, title: item.title, description: item.description || '',
      module_id: moduleId, lesson_id: moduleId ? String(item.lesson_id || '') : '',
      chapter_bab: moduleId ? '' : item.chapter_bab || '', source_url: item.source_url || '',
    }, item.file_name || '');
  }

  function toggleVisibility(item) {
    const visible = !Number(item.is_visible);
    void send({ action: 'visibility', class_id: classId, id: item.id, visible }, visible ? 'Materi tersedia untuk siswa.' : 'Materi disembunyikan.');
  }

  async function deleteMaterial(item) {
    const answer = await Swal.fire({
      icon: 'warning',
      title: 'Hapus materi ini?',
      text: `“${item.title}” akan dihapus dari Bab & Materi kelas ${classroom.class.name}.`,
      showCancelButton: true,
      confirmButtonText: 'Hapus Materi',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#be123c',
      focusCancel: true,
    });
    if (answer.isConfirmed) {
      await send({ action: 'delete', class_id: classId, id: item.id }, 'Materi dihapus dari kelas.');
    }
  }

  function toggleCompletion(item) {
    const completed = !item.completed_at;
    void send({ action: 'complete', class_id: classId, material_id: item.id, completed }, completed ? 'Materi ditandai selesai.' : 'Progres diperbarui.');
  }

  async function send(payload, message) {
    setSaving(true);
    setNotice('');
    setSaveError('');
    try {
      await moduleApi('lms_classroom', 'post', payload);
      setNotice(message);
      setEditor(null);
      setDeleting(null);
      refresh();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const { kind, fields } = editor;
    if (kind === 'module') {
      void send({ action: 'save_module', course_id: curriculumId, ...fields }, 'Bab tersimpan.');
      return;
    }
    setSaving(true);
    setNotice('');
    setSaveError('');
    void (async () => {
      try {
        let moduleId = fields.module_id;
        if (fields.create_module) {
          const created = await moduleApi('lms_classroom', 'post', {
            action: 'save_module', course_id: curriculumId,
            title: fields.new_module_title, description: fields.new_module_description || '',
          });
          moduleId = String(created.id);
        }
        const body = new FormData();
        body.append('action', 'save');
        body.append('class_id', classId);
        for (const [key, value] of Object.entries(fields)) {
          if (['create_module', 'new_module_title', 'new_module_description'].includes(key)) continue;
          if (key === 'module_id') continue;
          if (value != null) body.append(key, value);
        }
        body.set('module_id', moduleId || '');
        await moduleApi('lms_classroom', 'post', body);
        setNotice(fields.id ? 'Perubahan materi tersimpan.' : 'Materi tersimpan sebagai draf. Terbitkan melalui kartu materi agar siswa dapat membukanya.');
        setEditor(null);
        await refresh();
      } catch (err) {
        setSaveError(err.message || 'Materi gagal disimpan.');
      } finally {
        setSaving(false);
      }
    })();
  }

  const fields = editor?.fields;
  const isModule = editor?.kind === 'module';

  return (
    <ModuleFrame compact title="Bab & Materi" description={courseId ? 'Kelola bab kurikulum atau pilih kelas untuk melihat materinya.' : 'Pilih kelas untuk mengelola bab dan materi pembelajaran.'} loading={loading} error={error} refresh={refresh}>
      <div className="space-y-5">
        {Boolean(classes.length || classroom) && <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {!!classes.length && <div className="min-w-0 flex-1">
              <FormField label="Kelas"><select className={fieldClass} disabled={saving} value={classId} onChange={event => selectClass(event.target.value)}>
                {!classes.some(item => String(item.id) === classId) && <option value="" disabled>Pilih kelas</option>}
                {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></FormField>
            </div>}
            {classroom?.can_manage && <button type="button" className={buttonClass + ' min-h-11 w-full sm:w-auto'} disabled={saving} onClick={() => openEditor('material', { ...emptyMaterial })}>
              <Plus className="h-4 w-4" aria-hidden="true" />Tambah Materi
            </button>}
            {!classroom && canEditModules && <button type="button" className={buttonClass + ' min-h-11 w-full sm:w-auto'} disabled={saving} onClick={() => openEditor('module', { ...emptyModule })}>
              <Plus className="h-4 w-4" aria-hidden="true" />Tambah Bab
            </button>}
          </div>
          {curriculumTitle && <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">Kurikulum <span className="font-semibold text-slate-800">{curriculumTitle}</span></p>}
        </section>}

        {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {saveError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{saveError}</p>}

        {editor && (classroom || isModule) && <form key={editorKey} onSubmit={save} className="space-y-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-6">
          <div ref={editorRef} tabIndex={-1}>
            <h2 className="text-lg font-bold">{fields.id ? 'Edit' : 'Tambah'} {isModule ? 'bab' : 'materi'}</h2>
            <p className="mt-1 text-sm text-slate-600">{isModule ? `Bab ini berlaku untuk semua kelas yang memakai kurikulum ${curriculumTitle}.` : `Materi untuk kelas ${classroom.class.name}.`}</p>
          </div>
          {isModule ? <>
            <FormField label="Judul bab"><input required maxLength={200} className={fieldClass} value={fields.title} onChange={event => updateField('title', event.target.value)} /></FormField>
            <FormField label="Kode bab (opsional)"><input maxLength={50} className={fieldClass} value={fields.module_code} onChange={event => updateField('module_code', event.target.value)} placeholder="Dibuat otomatis jika kosong" /></FormField>
            <FormField label="Keterangan bab (opsional)"><textarea rows={3} maxLength={4000} className={fieldClass} value={fields.description} onChange={event => updateField('description', event.target.value)} /></FormField>
          </> : <>
            <FormField label="Judul materi"><input required maxLength={255} className={fieldClass} value={fields.title} onChange={event => updateField('title', event.target.value)} /></FormField>
            {modules.length > 0 || canEditModules ? <>
              <FormField label="Bab"><select className={fieldClass} value={fields.create_module ? '__new_chapter__' : fields.module_id ? `module:${fields.module_id}` : fields.chapter_bab ? `chapter:${fields.chapter_bab}` : ''} onChange={event => {
                const value = event.target.value;
                if (value === '__new_chapter__') setEditor({ ...editor, fields: { ...fields, module_id: '', chapter_bab: '', lesson_id: '', create_module: true } });
                else if (value.startsWith('module:')) setEditor({ ...editor, fields: { ...fields, module_id: value.slice(7), chapter_bab: '', lesson_id: '', create_module: false } });
                else setEditor({ ...editor, fields: { ...fields, module_id: '', chapter_bab: value.startsWith('chapter:') ? value.slice(8) : '', lesson_id: '', create_module: false } });
              }}>
                <option value="">Tanpa bab</option>
                {modules.map(item => <option key={`module-${item.id}`} value={`module:${item.id}`}>{item.title}</option>)}
                {groups.filter(([, group]) => group.chapter && !modules.some(module => module.title === group.chapter)).map(([key, group]) => <option key={`chapter-${key}`} value={`chapter:${group.chapter}`}>{group.chapter}</option>)}
                {canEditModules && <option value="__new_chapter__">+ Buat bab baru</option>}
              </select></FormField>
              {fields.create_module && <div className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 sm:grid-cols-2 sm:p-4">
                <FormField label="Nama bab baru"><input required maxLength={200} className={fieldClass} value={fields.new_module_title} onChange={event => updateField('new_module_title', event.target.value)} placeholder="Contoh: Bab 01 - Perkenalan" /></FormField>
                <FormField label="Keterangan bab (opsional)"><input maxLength={4000} className={fieldClass} value={fields.new_module_description} onChange={event => updateField('new_module_description', event.target.value)} placeholder="Ringkasan isi bab" /></FormField>
              </div>}
              {!fields.module_id && !fields.create_module && <FormField label="Nama bab khusus kelas (opsional)"><input maxLength={100} className={fieldClass} value={fields.chapter_bab} onChange={event => updateField('chapter_bab', event.target.value)} placeholder="Misalnya Bab 26" /></FormField>}
            </> : <FormField label="Bab (opsional)"><input maxLength={100} className={fieldClass} value={fields.chapter_bab} onChange={event => updateField('chapter_bab', event.target.value)} placeholder="Misalnya Bab 26" /></FormField>}
            {fields.module_id && lessons.some(item => String(item.module_id) === fields.module_id) && <FormField label="Topik (opsional)"><select className={fieldClass} value={fields.lesson_id} onChange={event => updateField('lesson_id', event.target.value)}>
              <option value="">Tanpa topik</option>
              {lessons.filter(item => String(item.module_id) === fields.module_id).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></FormField>}
            <FormField label="Keterangan (opsional)"><textarea maxLength={4000} rows={3} className={fieldClass} value={fields.description} onChange={event => updateField('description', event.target.value)} /></FormField>
            <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
              <legend className="px-1 text-sm font-semibold text-slate-900">Sumber materi</legend>
              {!fields.id && <p className="text-sm text-slate-600">Tambahkan tautan atau unggah berkas.</p>}
              {editor.fileName && <p className="text-sm text-slate-600 [overflow-wrap:anywhere]">Berkas saat ini <strong>{editor.fileName}</strong></p>}
              <FormField label="Tautan"><input type="url" maxLength={1000} className={fieldClass} value={fields.source_url} onChange={event => updateField('source_url', event.target.value)} placeholder="https://" /></FormField>
              <FormField label={`${editor.fileName ? 'Ganti berkas' : 'Berkas'} (PDF, Word, atau gambar, maks. 10 MB)`}><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp" className={fileFieldClass} onChange={event => updateField('attachment', event.target.files[0] || null)} /></FormField>
            </fieldset>
          </>}
          <div className="flex flex-wrap gap-2"><button className={buttonClass + ' min-h-11'} disabled={saving}>{saving ? 'Menyimpan…' : isModule ? 'Simpan Bab' : 'Simpan Materi'}</button>
            <button type="button" className={secondary} disabled={saving} onClick={() => { setEditor(null); setSaveError(''); }}>Batal</button></div>
        </form>}

        {!!groups.length && <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {groups.map(([key, group]) => <section key={key} className="flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
            <div className="flex flex-col gap-3 border-b border-blue-100 bg-blue-50/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg"><BookOpen className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{group.title}</span></h2>
                {group.description && <p className="mt-1 break-words text-sm text-slate-600">{group.description}</p>}
                <p className="mt-1 text-xs font-medium text-slate-500">{group.materials.length} materi</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {canEditModules && group.id && <>
                  <button type="button" className={secondary + ' min-h-10 bg-white'} disabled={saving} onClick={() => openEditor('module', { id: group.id, title: group.title, description: group.description || '', module_code: group.module_code || '' })}>Atur Bab</button>
                  <button type="button" className={secondary + ' min-h-10 bg-white text-rose-700 hover:bg-rose-50'} aria-label={`Hapus ${group.title}`} disabled={saving} onClick={() => { setEditor(null); setSaveError(''); setDeleting(group.id); }}><Trash2 className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Hapus Bab</span></button>
                </>}
              </div>
            </div>
            {deleting === group.id && <div className="mx-4 mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
              <p>Hapus bab ini dari kurikulum?</p>
              <button type="button" className="min-h-11 px-3 font-semibold" disabled={saving} onClick={() => send({ action: 'delete_module', course_id: curriculumId, id: group.id }, 'Bab dihapus.')}>Ya, hapus</button>
              <button type="button" className="min-h-11 px-3" disabled={saving} onClick={() => setDeleting(null)}>Batal</button>
            </div>}
            {group.materials.length ? <ul role="list" className="grid flex-1 grid-cols-1 gap-4 p-3 sm:p-4">
              {group.materials.map(item => <li key={item.id} className="min-w-0">
                <MaterialCard
                  item={item}
                  classId={classId}
                  lessonTitle={item.lesson_id ? lessons.find(lesson => Number(lesson.id) === Number(item.lesson_id))?.title : ''}
                  canManage={classroom.can_manage}
                  canComplete={classroom.can_complete}
                  saving={saving || loading}
                  onEdit={editMaterial}
                  onVisibility={toggleVisibility}
                  onDelete={deleteMaterial}
                  onComplete={toggleCompletion}
                />
              </li>)}
            </ul> : <div className="flex flex-1 flex-col items-start gap-3 p-4 sm:p-5">
              <p className="text-sm leading-relaxed text-slate-600">Materi untuk bab ini belum ditambahkan. Unggah dokumen atau tambahkan tautan agar bisa dipelajari siswa.</p>
              {classroom?.can_manage && <button type="button" className={buttonClass + ' min-h-10'} disabled={saving} onClick={() => openEditor('material', { ...emptyMaterial, module_id: String(group.id || ''), chapter_bab: group.chapter || '' })}>
                <Plus className="h-4 w-4" aria-hidden="true" />Tambah Materi ke Bab Ini
              </button>}
            </div>}
          </section>)}
        </div>}
        {!loading && !error && !groups.length && !courseId && !classes.length && !classroom && (
          <LmsNoClassNotice feature="Bab & Materi" onRefresh={refresh} loading={loading} />
        )}
        {!loading && !error && !groups.length && (courseId || classes.length > 0 || classroom) && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          {courseId ? 'Belum ada bab di kurikulum ini.' : classroom?.can_manage ? 'Belum ada materi. Pilih Tambah Materi untuk mulai.' : 'Belum ada materi yang diterbitkan untuk kelas ini.'}
        </p>}
      </div>
    </ModuleFrame>
  );
}
