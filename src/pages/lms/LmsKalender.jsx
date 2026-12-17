import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import ModuleFrame, { FormField, fieldClass } from '../../components/ModuleFrame';
import { moduleApi, moduleDate } from '../../utils/moduleApi';

export default function LmsKalender() {
  const [params] = useSearchParams();
  const selectedClass = params.get('class_id') || '';
  const [classId, setClassId] = useState(selectedClass);
  const [month, setMonth] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 7));
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      moduleApi('relationships'), moduleApi('lms_meetings'), moduleApi('lms_tasks'), moduleApi('lms_assessments?view=calendar'),
    ]).then(([relationships, meetings, tasks, assessments]) => {
      if (!active) return;
      const items = [
        ...meetings.map(row => ({ ...row, key: 'meeting-' + row.id, date: row.meeting_date, time: row.start_time, label: row.type === 'Libur' ? 'Libur' : 'Pertemuan', path: '/lms/kelas-saya' })),
        ...tasks.filter(row => row.due_date).map(row => ({ ...row, key: 'task-' + row.id, date: row.due_date.slice(0, 10), time: row.due_date.slice(11), label: 'Batas pengumpulan', path: '/lms/tugas?class_id=' + row.class_id })),
        ...assessments.map(row => ({ ...row, key: 'assessment-' + row.id, date: row.scheduled_date, label: row.assessment_kind === 'ukom' ? 'Ujian Kompetensi' : 'Kuis', path: (row.assessment_kind === 'ukom' ? '/lms/ukom' : '/lms/quiz') + '?class_id=' + row.class_id })),
      ];
      setResponse({ attempt, classes: relationships.classes, items });
    }).catch(err => {
      if (active) setResponse({ attempt, error: err.message });
    });
    return () => { active = false; };
  }, [attempt]);

  const items = (response?.items || []).filter(item => item.date?.startsWith(month) && (!classId || String(item.class_id) === classId))
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const grouped = items.reduce((groups, item) => {
    (groups[item.date] ||= []).push(item);
    return groups;
  }, {});

  return (
    <ModuleFrame compact title="Kalender Kelas" description="Pertemuan, batas pengumpulan tugas, dan evaluasi yang sudah terbit." loading={response?.attempt !== attempt} error={response?.error} refresh={() => setAttempt(value => value + 1)}>
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <FormField label="Bulan"><input type="month" required className={fieldClass} value={month} onChange={event => { if (event.target.value) setMonth(event.target.value); }} /></FormField>
        <FormField label="Kelas"><select className={fieldClass} value={classId} onChange={event => setClassId(event.target.value)}>
          <option value="">Semua kelas saya</option>
          {(response?.classes || []).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></FormField>
      </div>
      {response && !response.error && Object.entries(grouped).map(([date, events]) => <section key={date} className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="flex items-center gap-2 font-bold"><CalendarDays aria-hidden="true" className="h-4 w-4 text-blue-700" /> {moduleDate(date)}</h2>
        <ul className="mt-2 divide-y divide-slate-100">{events.map(item => <li key={item.key} className="py-2">
          <Link to={item.path} className="flex min-h-11 flex-col justify-center rounded-lg px-2 hover:bg-blue-50">
            <span className="break-words font-semibold">{item.title}</span>
            <span className="text-sm text-slate-600">{[item.label, item.class_name, item.time?.slice(0, 5)].filter(Boolean).join(' · ')}</span>
          </Link>
        </li>)}</ul>
      </section>)}
      {response && !response.error && !items.length && <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">Tidak ada jadwal untuk pilihan ini.</p>}
    </ModuleFrame>
  );
}
