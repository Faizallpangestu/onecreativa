import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ClipboardList, School } from 'lucide-react';
import ModuleFrame from '../components/ModuleFrame';
import { currentActor, moduleApi, moduleDate } from '../utils/moduleApi';

const teacherLink = 'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-blue-800 hover:bg-blue-50';

export default function DashboardSensei() {
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([currentActor(), moduleApi('relationships'), moduleApi('lms_meetings'), moduleApi('lms_submissions')])
      .then(([actor, relationships, meetings, submissions]) => {
        if (active) setState({ attempt, actor, relationships, meetings, submissions });
      }).catch(err => {
        if (active) setState({ attempt, error: err.message });
      });
    return () => { active = false; };
  }, [attempt]);

  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
  const classes = state?.relationships?.classes || [];
  const upcoming = (state?.meetings || []).filter(item => item.type !== 'Libur' && item.meeting_date >= today).slice(0, 4);
  const toGrade = (state?.submissions || []).filter(item => !item.published_at).slice(0, 4);

  return (
    <ModuleFrame compact title={state?.actor?.name ? 'Halo, ' + state.actor.name : 'Beranda Sensei'}
      description="Buka kelas, periksa jadwal mengajar, dan tinjau jawaban siswa."
      error={state?.error} loading={state?.attempt !== attempt} refresh={() => setAttempt(value => value + 1)}>
      {state?.relationships && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-bold"><School aria-hidden="true" className="h-5 w-5 text-blue-700" /> Kelas yang Diampu</h2>
            {classes.length ? <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {classes.map(item => <li key={item.id} className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold">{item.name}</p><p className="text-sm text-slate-600">{[item.level, item.batch].filter(Boolean).join(' · ')}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Link className={teacherLink} to={'/sensei/agenda?class_id=' + item.id}>Atur Jadwal</Link>
                  <Link className={teacherLink} to={'/lms/materi?class_id=' + item.id}>Bab & Materi</Link>
                  <Link className={teacherLink} to={'/sensei/tugas?class_id=' + item.id}>Tugas</Link>
                  <Link className={teacherLink} to={'/sensei/quiz?class_id=' + item.id}>Kuis</Link>
                </div>
              </li>)}
            </ul> : <p className="mt-2 text-sm text-slate-600">Hubungi Admin LMS jika kelas mengajar Anda belum muncul.</p>}
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarDays aria-hidden="true" className="h-5 w-5 text-blue-700" /> Jadwal Terdekat</h2>
            {upcoming.length ? <ul className="mt-2 divide-y divide-slate-100">{upcoming.map(item => <li className="py-2" key={item.id}>
              <p className="font-semibold">{item.title}</p><p className="text-sm text-slate-600">{item.class_name} · {moduleDate(item.meeting_date)}</p>
            </li>)}</ul> : <p className="mt-2 text-sm text-slate-600">Belum ada pertemuan terjadwal.</p>}
            <Link className={teacherLink} to="/sensei/agenda">Buka Jadwal</Link>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold"><ClipboardList aria-hidden="true" className="h-5 w-5 text-blue-700" /> Perlu Ditinjau</h2>
            {toGrade.length ? <ul className="mt-2 divide-y divide-slate-100">{toGrade.map(item => <li className="py-2" key={item.id}>
              <p className="font-semibold">{item.task_title}</p><p className="text-sm text-slate-600">{item.siswa_name || 'Siswa'} · {item.status === 'graded' ? 'Nilai draf' : 'Menunggu penilaian'}</p>
            </li>)}</ul> : <p className="mt-2 text-sm text-slate-600">Tidak ada jawaban yang menunggu penilaian.</p>}
            <Link className={teacherLink} to="/sensei/nilai-siswa">Buka Penilaian</Link>
          </section>
        </div>
      )}
    </ModuleFrame>
  );
}
