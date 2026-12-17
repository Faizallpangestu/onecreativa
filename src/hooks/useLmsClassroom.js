import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { moduleApi } from '../utils/moduleApi';

export default function useLmsClassroom({ allowCurriculum = false } = {}) {
  const [params, setParams] = useSearchParams();
  const [relationships, setRelationships] = useState(null);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const classes = relationships?.classes || [];
  const courseId = allowCurriculum && !params.get('class_id') ? params.get('course_id') || '' : '';
  const classId = courseId ? '' : params.get('class_id') || String(classes[0]?.id ?? '');
  const knownClass = classes.some(item => String(item.id) === classId);
  const request = courseId ? 'view=curriculum&course_id=' + encodeURIComponent(courseId) : 'class_id=' + encodeURIComponent(classId);
  const requestKey = attempt + ':' + request;
  const canLoad = Boolean(courseId || knownClass) && relationships?.attempt === attempt;

  useEffect(() => {
    let active = true;
    moduleApi('relationships').then(data => {
      if (active) setRelationships({ attempt, classes: data.classes || [] });
    }).catch(err => {
      if (active) setRelationships({ attempt, error: err.message });
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!canLoad) return;
    let active = true;
    moduleApi('lms_classroom?' + request).then(data => {
      if (active) setResult({ key: requestKey, request, data });
    }).catch(err => {
      if (active) setResult({ key: requestKey, error: err.message });
    });
    return () => { active = false; };
  }, [canLoad, request, requestKey]);

  const current = result?.key === requestKey ? result : null;
  return {
    classes, classId, courseId,
    classroom: current?.data || (result?.request === request && !current?.error ? result.data : null),
    error: relationships?.error || current?.error || (classId && relationships && !knownClass ? 'Kelas ini tidak tersedia untuk akun Anda.' : ''),
    loading: relationships?.attempt !== attempt || (canLoad && !current),
    refresh: () => setAttempt(value => value + 1),
    selectClass: value => setParams(value ? { class_id: value } : {}),
  };
}
