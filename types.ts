
export enum ShiftType {
  FULL = 'Completo',
  PARTIAL = 'Partido',
  REST = 'Descanso'
}

export interface Tenant {
  id: string;
  name: string;
  logo?: string;
  plan: 'Basic' | 'Pro' | 'Enterprise';
}

export interface Collaborator {
  id: string;
  tenantId: string;
  identification: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface Position {
  id: string;
  tenantId: string;
  name: string;
}

export interface CostCenter {
  id: string;
  tenantId: string;
  name: string;
  prefix: string;
}

export interface Contract {
  id: string;
  tenantId: string;
  collaboratorId: string;
  costCenterId: string;
  positionId: string;
  weeklyHours: number;
  generatesOvertime: boolean;
  entryDate: string;
  workingDays: string[];
  restDays: string[];
}

export interface MarkingZone {
  id: string;
  tenantId: string;
  name: string;
  lat: number;
  lng: number;
  radius: number;
}

export interface Shift {
  id: string;
  tenantId: string;
  name: string;
  prefix: string;
  type: ShiftType;
  startTime: string;
  endTime: string;
  lunchStart?: string;
  lunchEnd?: string;
  entryBufferMinutes: number;
  exitBufferMinutes: number;
  markingZoneId: string;
}

export interface Schedule {
  id: string;
  tenantId: string;
  collaboratorId: string;
  shiftId: string;
  date: string;
  costCenterId: string;
}
