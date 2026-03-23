import type { UserRole } from '@/types';
import type { NavItem } from '@/types/api';
import { ROLES } from '@/lib/auth/roles';

export * from './time';

export const DEFAULT_PAGE_SIZE = 50;

export const SRP_STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'denied', label: 'Denied' },
  { value: 'paid', label: 'Paid' },
] as const;

const ALL_AUTH_ROLES: UserRole[] = [
  ROLES.ADMIN,
  ROLES.COUNCIL,
  ROLES.ACCOUNTANT,
  ROLES.OBOMBERCARE,
  ROLES.FC,
  ROLES.ELECTION_OFFICER,
];

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'SRP',
    roles: ALL_AUTH_ROLES,
    children: [
      {
        label: 'SRP Management',
        href: '/srp',
        roles: ALL_AUTH_ROLES,
      },
      {
        label: 'SRP Mail',
        href: '/mail',
        roles: ALL_AUTH_ROLES,
      },
      {
        label: 'SRP Config',
        href: '/srp-config',
        roles: ALL_AUTH_ROLES,
      },
    ],
  },
  {
    label: 'Administration',
    roles: ALL_AUTH_ROLES,
    children: [
      {
        label: 'Ban Management',
        href: '/bans',
        roles: ALL_AUTH_ROLES,
      },
      {
        label: 'Doctrines',
        href: '/doctrines',
        roles: ALL_AUTH_ROLES,
      },
      {
        label: 'Fleet Commanders',
        href: '/fcs',
        roles: ALL_AUTH_ROLES,
      },
      {
        label: 'Fleet Management',
        href: '/fleets',
        roles: ALL_AUTH_ROLES,
      },
    ],
  },
  {
    label: 'Finances',
    roles: ALL_AUTH_ROLES,
    children: [
      {
        label: 'Corporate Wallet',
        href: '/wallet',
        roles: ALL_AUTH_ROLES,
      },
    ],
  },
];
