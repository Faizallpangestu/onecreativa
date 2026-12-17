import { Link } from 'react-router-dom';
import ModuleFrame, { FormField, fieldClass } from '../../components/ModuleFrame';
import useLmsClassroom from '../../hooks/useLmsClassroom';

export default function LmsLearningPath() {
  const { classes, classroom, classId, error, loading, refresh, selectClass } = useLmsClassroom();
  const materials = (classroom?.materials || []).filter(item => Number(item.is_visible) === 1);
  const modules = classroom?.modules || [];
  const lessons = classroom?.lessons || [];
  const completed = materials.filter(item => item.completed_at).length;
  const progress = materials.length ? Math.round((completed / materials.length) * 100) : 0;
  const materialsByLesson = new Map();
  const lessonsByModule = new Map();

  for (const lesson of lessons) {
    const key = String(lesson.module_id);
    if (!lessonsByModule.has(key)) lessonsByModule.set(key, []);
    lessonsByModule.get(key).push(lesson);
  }
  for (const material of materials) {
    const key = String(material.lesson_id || '');
    if (!key) continue;
    if (!materialsByLesson.has(key)) materialsByLesson.set(key, []);
    materialsByLesson.get(key).push(material);
  }

  return (
    <ModuleFrame
      compact
      title="Alur Belajar"
      description="Ikuti urutan bab dan topik. Tandai materi selesai untuk mencatat progres Anda."
      loading={loading}
      error={error}
      refresh={refresh}
    >
      <div className="space-y-4">
        {!!classes.length && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <FormField label="Kelas">
              <select className={fieldClass} value={classId} onChange={event => selectClass(event.target.value)}>
                {!classes.some(item => String(item.id) === classId) && <option value="">Pilih kelas</option>}
                {classes.map(item => (
                  <option key={item.id} value={item.id}>{item.name} · {item.level || 'Level belum diatur'}</option>
                ))}
              </select>
            </FormField>
          </section>
        )}

        {classroom && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-bold text-blue-800">{classroom.class.name} · {classroom.class.level || 'Level belum diatur'}</p>
                <h2 className="mt-1 break-words text-xl font-extrabold text-slate-950">
                  {classroom.class.course_title || 'Kurikulum belum diatur'}
                </h2>
                {classroom.class.teacher_name && (
                  <p className="mt-1 text-sm text-slate-600">Pengajar: {classroom.class.teacher_name}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800"
                  to={'/lms/materi?class_id=' + classId}
                >
                  Buka Bab & Materi
                </Link>
              </div>
            </div>

            <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-600">Bab kurikulum</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{modules.length}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-600">Topik pembelajaran</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{lessons.length}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-600">{classroom.can_complete ? 'Materi selesai' : 'Materi diterbitkan'}</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">
                  {classroom.can_complete ? `${completed} / ${materials.length}` : materials.length}
                </p>
                {classroom.can_complete && materials.length > 0 && (
                  <div className="mt-2">
                    <progress className="h-2 w-full accent-blue-700" aria-label="Progres materi" value={completed} max={materials.length} />
                    <p className="mt-1 text-xs text-slate-600">{progress}% selesai</p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {modules.map((module, index) => {
          const moduleLessons = lessonsByModule.get(String(module.id)) || [];
          const moduleMaterials = materials.filter(item => String(item.module_id) === String(module.id));
          const moduleCompleted = moduleMaterials.filter(item => item.completed_at).length;

          return (
            <section key={module.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                <div className="flex min-w-0 gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-extrabold text-blue-800">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-800">{module.module_code || `Bab ${index + 1}`}</p>
                    <h3 className="mt-0.5 break-words font-bold text-slate-950">{module.title}</h3>
                    {module.description && <p className="mt-1 break-words text-sm text-slate-600">{module.description}</p>}
                  </div>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                  {moduleMaterials.length} materi
                  {classroom?.can_complete && moduleMaterials.length > 0 && ` · ${moduleCompleted} selesai`}
                </span>
              </div>

              {moduleLessons.length ? (
                <ol className="divide-y divide-slate-100 px-4 sm:px-5">
                  {moduleLessons.map((lesson, lessonIndex) => {
                    const lessonMaterials = materialsByLesson.get(String(lesson.id)) || [];
                    const lessonCompleted = lessonMaterials.filter(item => item.completed_at).length;
                    const isComplete = lessonMaterials.length > 0 && lessonCompleted === lessonMaterials.length;

                    return (
                      <li key={lesson.id} className="flex items-start gap-3 py-3">
                        <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${isComplete ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {lessonIndex + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words font-semibold text-slate-900">{lesson.title}</p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {lessonMaterials.length
                              ? classroom?.can_complete
                                ? `${lessonCompleted} dari ${lessonMaterials.length} materi selesai`
                                : `${lessonMaterials.length} materi tersedia`
                              : 'Materi belum ditambahkan ke topik ini'}
                          </p>
                        </div>
                        {isComplete && <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Selesai</span>}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="p-4 text-sm text-slate-600 sm:px-5">Belum ada topik dalam bab ini.</p>
              )}
            </section>
          );
        })}

        {!loading && !error && !classes.length && (
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            Belum ada kelas untuk ditampilkan.
          </p>
        )}
        {!loading && !error && classroom && !modules.length && (
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            Belum ada bab kurikulum untuk kelas ini. Silakan buka Bab & Materi untuk melihat materi yang tersedia.
          </p>
        )}
      </div>
    </ModuleFrame>
  );
}
