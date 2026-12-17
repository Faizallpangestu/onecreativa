import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ModuleFrame from '../../components/ModuleFrame';
import { currentActor, moduleApi, moduleDate } from '../../utils/moduleApi';

export default function LmsAssessmentResults() {
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const actor = await currentActor();
        if (!['peserta_intensif', 'siswa'].includes(actor.role)) {
          if (active) setState({ attempt, teacher: ['sensei', 'sensei_intensif'].includes(actor.role), staff: true });
          return;
        }
        const [submissions, assessments] = await Promise.all([
          moduleApi('lms_submissions'),
          moduleApi('lms_assessments?view=results'),
        ]);
        if (active) setState({ attempt, submissions, assessments });
      } catch (err) {
        if (active) setState({ attempt, error: err.message });
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);
  return (
    <ModuleFrame compact title="Nilai & Hasil Belajar" description="Lihat tugas yang sudah dinilai serta hasil kuis dan ujian." loading={state?.attempt !== attempt} error={state?.error} refresh={() => setAttempt(value => value + 1)}>
      {state?.staff && <Link className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white" to={state.teacher ? '/sensei/nilai-siswa' : '/lms/gradebook'}>{state.teacher ? 'Buka Penilaian Siswa' : 'Buka Gradebook'}</Link>}
      {state?.submissions && <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="font-bold">Tugas</h2>
          {state.submissions.length ? <ul className="mt-2 divide-y divide-slate-100">{state.submissions.map(item => <li className="py-2.5" key={item.id}>
            <p className="font-semibold">{item.task_title}</p>
            <p className="text-sm text-slate-600">{moduleDate(item.submitted_at?.slice(0, 10))}</p>
            <p className="text-sm font-semibold text-blue-800">{item.published_at ? 'Nilai: ' + item.grade : 'Menunggu hasil dari Sensei'}</p>
            {item.published_at && item.feedback && <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-700">{item.feedback}</p>}
          </li>)}</ul> : <p className="mt-2 text-sm text-slate-600">Belum ada tugas yang dikumpulkan.</p>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="font-bold">Kuis & Ujian</h2>
          {state.assessments.length ? <ul className="mt-2 divide-y divide-slate-100">{state.assessments.map(item => <li className="py-2.5" key={item.id}>
            <p className="font-semibold">{item.title}</p>
            <p className="text-sm text-slate-600">{item.class_name} · {item.assessment_kind === 'ukom' ? 'Ujian Kompetensi' : 'Kuis'}</p>
            <p className="text-sm font-semibold text-blue-800">Nilai: {item.total_score}</p>
          </li>)}</ul> : <p className="mt-2 text-sm text-slate-600">Belum ada evaluasi yang dikumpulkan.</p>}
        </section>
      </div>}
    </ModuleFrame>
  );
}
