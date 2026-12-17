import ModuleFrame from '../../components/ModuleFrame';
import AgendaEducationSchedule from '../../components/AgendaEducationSchedule';

export default function LmsAdminAgenda() {
  return (
    <ModuleFrame
      compact title="Agenda Program"
      description="Rencana Penjadwalan Program Intensif Pendidikan LPK Creativa."
    >
      <AgendaEducationSchedule />
    </ModuleFrame>
  );
}
