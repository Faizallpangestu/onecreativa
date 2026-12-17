import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ModuleFrame from '../../components/ModuleFrame';
import { moduleApi } from '../../utils/moduleApi';

const linkClass = 'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-blue-800 hover:bg-blue-50';

export default function LmsKelasSaya() {
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    moduleApi('relationships').then(data => {
      if (active) setResponse({ attempt, data });
    }).catch(err => {
      if (active) setResponse({ attempt, error: err.message });
    });
    return () => { active = false; };
  }, [attempt]);

  return (
    <ModuleFrame compact title="Kelas Saya" description="Pilih kelas untuk melihat materi, jadwal, atau tugas." loading={response?.attempt !== attempt} error={response?.error} refresh={() => setAttempt(value => value + 1)}>
      <div className="grid gap-4 lg:grid-cols-2">
        {response?.data?.classes?.map(item => {
          const sensei = response.data.assignments?.find(assignment => Number(assignment.class_id) === Number(item.id) && Number(assignment.is_active) === 1);
          const meetings = Number(item.total_meetings || 0);
          const finished = Math.min(meetings, Number(item.completed_meetings || 0));
          const query = '?class_id=' + item.id;
          return <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" key={item.id}>
            <div><h2 className="text-lg font-bold">{item.name}</h2><p className="text-sm text-slate-600">{[item.level, item.batch, sensei?.sensei_name].filter(Boolean).join(' · ')}</p></div>
            {meetings > 0 && <div><p className="mb-1 text-sm text-slate-600">{finished} dari {meetings} pertemuan</p><progress aria-label="Progres pertemuan" value={finished} max={meetings} className="h-2 w-full accent-blue-700" /></div>}
            <div className="flex flex-wrap gap-2">
              <Link className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-3 text-sm font-bold text-white" to={'/lms/materi' + query}>Lanjut Belajar</Link>
              <Link className={linkClass} to={'/lms/kalender' + query}>Jadwal</Link>
              <Link className={linkClass} to={'/lms/tugas' + query}>Tugas</Link>
              <Link className={linkClass} to={'/lms/learning-path' + query}>Alur Belajar</Link>
            </div>
          </article>;
        })}
      </div>
      {response?.data && !response.data.classes?.length && <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">Belum ada kelas. Hubungi Admin LMS untuk memeriksa pendaftaran Anda.</p>}
    </ModuleFrame>
  );
}
