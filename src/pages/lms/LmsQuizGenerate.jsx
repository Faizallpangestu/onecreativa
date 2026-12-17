import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ModuleFrame, { FormField, buttonClass, fieldClass } from '../../components/ModuleFrame';
import useLmsClassroom from '../../hooks/useLmsClassroom';
import { moduleApi } from '../../utils/moduleApi';

export default function LmsQuizGenerate() {
  const [params] = useSearchParams();
  const kind = ['mode', 'target', 'type'].some(key => params.get(key) === 'ukom') ? 'ukom' : 'quiz';
  const { classes, classroom, classId, loading, error, selectClass } = useLmsClassroom();
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState({ title: '', total_questions: 10, duration_minutes: 20, passing_grade: 75, scheduled_date: '' });
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const materialList = (classroom?.materials || []).filter(item => Number(item.is_visible) === 1);
  const destination = (kind === 'ukom' ? '/lms/ukom' : '/lms/quiz') + '?class_id=' + classId;

  async function create(event) {
    event.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      setSaved(await moduleApi('lms_quiz_api?action=generate_quiz','post',{
        ...form, class_id: classId, kind, selection_mode: 'specific_materials', material_ids: selected
      }));
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModuleFrame compact title="Susun Soal dari Materi" description="Draf dibuat untuk kelas yang dipilih. Periksa soal sebelum menerbitkan." loading={loading} error={saveError || error}>
      <div className="space-y-4">
        {!!classes.length && <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <FormField label="Kelas"><select className={fieldClass} value={classId} disabled={saving} onChange={event => {
            selectClass(event.target.value); setSelected([]); setSaved(null); setSaveError('');
          }}>
            {!classes.some(item => String(item.id) === classId) && <option value="">Pilih kelas</option>}
            {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></FormField>
        </div>}
        {saved ? <section className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-4">
          <h2 className="font-bold">Draf tersimpan</h2>
          <p className="text-sm">{saved.title} · {saved.total_questions} soal. Buka daftar {kind === 'ukom' ? 'ujian' : 'kuis'} untuk meninjau dan menerbitkan.</p>
          <Link className={buttonClass + ' min-h-11'} to={destination}>Buka Daftar Evaluasi</Link>
        </section> : classroom?.can_manage && <form className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6" onSubmit={create}>
          <fieldset className="rounded-xl border border-slate-200 p-3">
            <legend className="px-1 font-semibold">Materi sumber</legend>
            {materialList.length ? materialList.map(item => <label key={item.id} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.includes(item.id)} onChange={event => setSelected(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />{item.title}
            </label>) : <p className="text-sm text-slate-600">Terbitkan materi kelas terlebih dahulu, atau susun soal manual dari daftar evaluasi.</p>}
          </fieldset>
          <FormField label="Judul evaluasi"><input required maxLength={255} className={fieldClass} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></FormField>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Jumlah soal"><input required type="number" min={5} max={50} className={fieldClass} value={form.total_questions} onChange={event => setForm({ ...form, total_questions: event.target.value })} /></FormField>
            <FormField label="Durasi (menit)"><input required type="number" min={1} max={240} className={fieldClass} value={form.duration_minutes} onChange={event => setForm({ ...form, duration_minutes: event.target.value })} /></FormField>
            <FormField label="Nilai kelulusan"><input required type="number" min={0} max={100} className={fieldClass} value={form.passing_grade} onChange={event => setForm({ ...form, passing_grade: event.target.value })} /></FormField>
            <FormField label="Tanggal buka (opsional)"><input type="date" className={fieldClass} value={form.scheduled_date} onChange={event => setForm({ ...form, scheduled_date: event.target.value })} /></FormField>
          </div>
          <button className={buttonClass + ' min-h-11'} disabled={!selected.length || saving}>{saving ? 'Menyusun…' : 'Susun Draf Soal'}</button>
        </form>}
        <Link className="inline-flex min-h-11 items-center text-sm font-bold text-blue-800" to={destination}>Kembali ke Daftar Evaluasi</Link>
      </div>
    </ModuleFrame>
  );
}
