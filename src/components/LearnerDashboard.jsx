import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays, ClipboardList, School } from 'lucide-react';
import ModuleFrame from './ModuleFrame';
import { moduleApi, moduleDate } from '../utils/moduleApi';

const learnerActions = [
  { label: 'Alur Belajar', path: '/lms/learning-path' },
  { label: 'Latihan Kosakata', path: '/lms/kotoba' },
  { label: 'Kuis', path: '/lms/quiz/daily' },
  { label: 'Ujian Kompetensi', path: '/lms/ukom' },
  { label: 'Lihat Nilai', path: '/lms/nilai' },
];

export default function LearnerDashboard() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all(['relationships', 'lms_meetings', 'lms_tasks', 'lms_submissions'].map(path => moduleApi(path)))
      .then(([relationships, meetings, tasks, submissions]) => {
        if (active) setResult({ attempt, relationships, meetings, tasks, submissions });
      })
      .catch(err => {
        if (active) setResult({ attempt, error: err.message });
      });
    return () => { active = false; };
  }, [attempt]);

  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
  const { relationships, meetings = [], tasks = [], submissions = [] } = result || {};
  const classes = relationships?.classes || [];
  const submitted = new Set(submissions.map(item => Number(item.task_id)));
  const dateValue = value => value || '9999-12-31';
  const pending = tasks.filter(item => item.category === 'tugas' && !submitted.has(Number(item.id)) && dateValue(item.due_date).slice(0, 10) >= today)
    .sort((a, b) => dateValue(a.due_date).localeCompare(dateValue(b.due_date))).slice(0, 4);
  const upcoming = meetings.filter(item => item.type !== 'Libur' && item.meeting_date >= today).slice(0, 3);

  return (
    <ModuleFrame compact title={relationships?.profile?.name ? 'Halo, ' + relationships.profile.name : 'Beranda Siswa'}
      description="Buka materi kelas, cek jadwal, dan lihat tugas yang perlu dikerjakan."
      error={result?.error} loading={result?.attempt !== attempt} refresh={() => setAttempt(value => value + 1)}>
      {relationships && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-bold"><School className="h-5 w-5 text-blue-700" aria-hidden="true" /> Kelas Saya</h2>
            {classes.length ? <ul className="grid gap-3 sm:grid-cols-2">
              {classes.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                <div><p className="font-semibold">{item.name}</p><p className="text-sm text-slate-600">{[item.level, item.batch].filter(Boolean).join(' · ')}</p></div>
                <Link className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-700 px-3 text-sm font-bold text-white" to={'/lms/materi?class_id=' + item.id}><BookOpen className="h-4 w-4" aria-hidden="true" /> Lanjut Belajar</Link>
              </li>)}
            </ul> : <p className="text-sm text-slate-600">Hubungi Admin LMS jika kelas Anda belum muncul.</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarDays className="h-5 w-5 text-blue-700" aria-hidden="true" /> Jadwal Terdekat</h2>
            {upcoming.length ? <ul className="mt-2 divide-y divide-slate-100">
              {upcoming.map(item => <li key={item.id} className="py-2.5"><p className="font-semibold">{item.title}</p><p className="text-sm text-slate-600">{item.class_name} · {moduleDate(item.meeting_date)}{item.start_time ? ' · ' + item.start_time.slice(0, 5) : ''}</p></li>)}
            </ul> : <p className="mt-2 text-sm text-slate-600">Belum ada jadwal terdekat.</p>}
            <Link className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-blue-800" to="/lms/kalender">Buka Kalender <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold"><ClipboardList className="h-5 w-5 text-blue-700" aria-hidden="true" /> Tugas yang Perlu Dikerjakan</h2>
            {pending.length ? <ul className="mt-2 divide-y divide-slate-100">
              {pending.map(item => <li key={item.id} className="py-2.5"><p className="font-semibold">{item.title}</p><p className="text-sm text-slate-600">{item.class_name}{item.due_date ? ' · Batas ' + moduleDate(item.due_date.slice(0, 10)) : ''}</p></li>)}
            </ul> : <p className="mt-2 text-sm text-slate-600">Tidak ada tugas yang menunggu.</p>}
            <Link className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-blue-800" to="/lms/tugas">Buka Tugas <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </section>

          <nav aria-label="Akses belajar" className="flex flex-wrap gap-2 lg:col-span-2">
            {learnerActions.map(action => <Link className="inline-flex min-h-11 items-center rounded-xl border border-blue-100 bg-white px-3 text-sm font-semibold text-blue-800" key={action.path} to={action.path}>{action.label}</Link>)}
          </nav>
        </div>
      )}
    </ModuleFrame>
  );
}
