import type { AppointmentStatus } from '@/types/database';
import { STATUS_LABEL } from '@/lib/format';
import { Badge } from './Feedback';

const tone: Record<AppointmentStatus, 'blue' | 'gold' | 'green' | 'red' | 'gray'> = {
  agendado: 'blue',
  em_atendimento: 'gold',
  concluido: 'green',
  no_show: 'red',
  cancelado: 'gray',
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge tone={tone[status]}>{STATUS_LABEL[status]}</Badge>;
}
