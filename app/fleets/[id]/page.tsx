'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  ArrowLeft,
  Calendar,
  Users,
  MapPin,
  Clock,
  Pencil,
  Target,
  TrendingUp,
  Plus,
  UserPlus,
  Trash2,
} from 'lucide-react';
import { FleetModal } from '@/components/fleets/FleetModal';
import { AddParticipantModal } from '@/components/fleets/AddParticipantModal';
import { AddKillsModal } from '@/components/fleets/AddKillsModal';
import { CopyButton } from '@/components/ui/CopyButton';
import { clientLogger } from '@/lib/utils/clientLogger';
import { formatFleetTime, formatISKShort, formatDuration } from '@/lib/utils/format';
import type {
  FleetManagement,
  FleetParticipant,
  FleetKill,
  FleetType,
  FleetCommander,
} from '@/types';
import Link from 'next/link';

export default function FleetDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { hasRole, user } = useAuth();

  const [fleet, setFleet] = useState<FleetManagement | null>(null);
  const [fleetTitle, setFleetTitle] = useState('Fleet Details');
  usePageTitle(fleetTitle);
  const [participants, setParticipants] = useState<FleetParticipant[]>([]);
  const [kills, setKills] = useState<FleetKill[]>([]);
  const [killStats, setKillStats] = useState<{
    total_kills: number;
    total_value: number;
    total_dropped: number;
    total_drops: number;
  } | null>(null);
  const [fleetTypes, setFleetTypes] = useState<FleetType[]>([]);
  const [fcs, setFCs] = useState<FleetCommander[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddParticipantModalOpen, setIsAddParticipantModalOpen] = useState(false);
  const [isAddKillsModalOpen, setIsAddKillsModalOpen] = useState(false);
  const [isDeleteParticipantModalOpen, setIsDeleteParticipantModalOpen] = useState(false);
  const [participantToDelete, setParticipantToDelete] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canManage =
    hasRole(['admin', 'Council']) || (fleet && user?.character_id === fleet.fc_character_id);

  const loadFleetData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [fleetResponse, participantsResponse, killsResponse] = await Promise.all([
        fetch(`/api/admin/fleets/${params.id}`),
        fetch(`/api/admin/fleet-participants?fleet_id=${params.id}`),
        fetch(`/api/admin/fleet-kills?fleet_id=${params.id}`),
      ]);

      const [fleetData, participantsData, killsData] = await Promise.all([
        fleetResponse.json(),
        participantsResponse.json(),
        killsResponse.json(),
      ]);

      if (!fleetData.success) {
        throw new Error(fleetData.error || 'Failed to load fleet');
      }

      setFleet(fleetData.fleet);
      setFleetTitle(fleetData.fleet.title || fleetData.fleet.fleet_type_name);

      if (participantsData.success) {
        setParticipants(participantsData.participants);
      }

      if (killsData.success) {
        setKills(killsData.kills);
        setKillStats(killsData.stats);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  const loadFleetTypes = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/fleet-types');
      const data = await response.json();
      if (data.success) {
        setFleetTypes(data.fleet_types);
      }
    } catch (err: unknown) {
      clientLogger.error('Failed to load fleet types', err, { component: 'FleetDetailPage' });
    }
  }, []);

  const loadFCs = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/fcs?status=Active&limit=500');
      const data = await response.json();
      if (data.success) {
        setFCs(data.fcs);
      }
    } catch (err: unknown) {
      clientLogger.error('Failed to load FCs', err, { component: 'FleetDetailPage' });
    }
  }, []);

  const loadParticipants = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/fleet-participants?fleet_id=${params.id}`);
      const data = await response.json();
      if (data.success) {
        setParticipants(data.participants);
      }
    } catch (err: unknown) {
      clientLogger.error('Failed to load participants', err, { component: 'FleetDetailPage' });
    }
  }, [params.id]);

  const loadKills = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/fleet-kills?fleet_id=${params.id}`);
      const data = await response.json();
      if (data.success) {
        setKills(data.kills);
        setKillStats(data.stats);
      }
    } catch (err: unknown) {
      clientLogger.error('Failed to load kills', err, { component: 'FleetDetailPage' });
    }
  }, [params.id]);

  const openDeleteParticipantModal = (id: number, name: string) => {
    setParticipantToDelete({ id, name });
    setIsDeleteParticipantModalOpen(true);
  };

  const handleDeleteParticipantConfirm = async () => {
    if (!participantToDelete) return;

    setIsDeleting(true);

    try {
      const response = await fetch(`/api/admin/fleet-participants?id=${participantToDelete.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to delete participant');
      }

      setIsDeleteParticipantModalOpen(false);
      setParticipantToDelete(null);
      loadParticipants();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete participant');
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    loadFleetData();
  }, [loadFleetData]);

  useEffect(() => {
    if (isEditModalOpen && fleetTypes.length === 0) {
      loadFleetTypes();
    }
    if (isEditModalOpen && fcs.length === 0) {
      loadFCs();
    }
  }, [isEditModalOpen, fleetTypes.length, fcs.length, loadFleetTypes, loadFCs]);

  // NOTE: getStatusBadgeVariant and getStatusLabel are duplicated in
  // app/fleets/page.tsx. Extract to a shared file when lib/ refactoring is in scope.
  function getStatusBadgeVariant(status: string) {
    switch (status) {
      case 'scheduled':
        return 'info';
      case 'in_progress':
        return 'success';
      case 'completed':
        return 'default';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case 'scheduled':
        return 'Scheduled';
      case 'in_progress':
        return 'In Progress';
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
      default:
        return status;
    }
  }

  const killsByDrop = kills.reduce(
    (acc, kill) => {
      if (!acc[kill.drop_number]) {
        acc[kill.drop_number] = [];
      }
      acc[kill.drop_number].push(kill);
      return acc;
    },
    {} as Record<number, FleetKill[]>
  );

  if (loading) {
    return (
      <RequireAuth
        requiredRoles={['admin', 'Council', 'FC', 'OBomberCare', 'Accountant', 'Election Officer']}
      >
        <PageContainer>
          <Card>
            <div className="text-center py-12 text-foreground-muted">Loading fleet details...</div>
          </Card>
        </PageContainer>
      </RequireAuth>
    );
  }

  if (error || !fleet) {
    return (
      <RequireAuth
        requiredRoles={['admin', 'Council', 'FC', 'OBomberCare', 'Accountant', 'Election Officer']}
      >
        <PageContainer>
          <Card variant="bordered">
            <div className="text-center py-8">
              <p className="text-error font-medium">Error loading fleet</p>
              <p className="text-foreground-muted text-sm mt-2">{error || 'Fleet not found'}</p>
              <Button variant="primary" className="mt-4" onClick={() => router.push('/fleets')}>
                Back to Fleets
              </Button>
            </div>
          </Card>
        </PageContainer>
      </RequireAuth>
    );
  }

  return (
    <RequireAuth
      requiredRoles={['admin', 'Council', 'FC', 'OBomberCare', 'Accountant', 'Election Officer']}
    >
      <PageContainer>
        <div className="mb-6">
          <Link href="/fleets">
            <Button variant="ghost" size="sm">
              <ArrowLeft size={16} className="mr-2" />
              Back to Fleets
            </Button>
          </Link>
        </div>

        {/* Fleet Header */}
        <Card variant="bordered" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-foreground">
                  {fleet.title || `${fleet.fleet_type_name} Fleet`}
                </h1>
                <Badge variant={getStatusBadgeVariant(fleet.status)}>
                  {getStatusLabel(fleet.status)}
                </Badge>
              </div>
              {fleet.description && (
                <p className="text-foreground-muted mb-4">{fleet.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <CopyButton
                text={`${process.env.NEXT_PUBLIC_BASE_URL || ''}/fc-feedback/${fleet.id}`}
                label="Copy Feedback Link"
                showLabel={true}
                size={14}
              />
              {canManage && (
                <Button variant="secondary" size="sm" onClick={() => setIsEditModalOpen(true)}>
                  <Pencil size={14} className="mr-2" />
                  Edit Fleet
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-foreground-muted text-sm">
                <Calendar size={16} className="text-primary" />
                <span>Scheduled Time</span>
              </div>
              <div className="text-foreground font-medium">
                {formatFleetTime(fleet.scheduled_at, fleet.timezone)}
              </div>
              <div className="text-foreground-muted text-xs">{formatDuration(fleet.duration_minutes)}</div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-foreground-muted text-sm">
                <Users size={16} className="text-primary" />
                <span>Fleet Commander</span>
              </div>
              <div className="text-foreground font-medium">{fleet.fc_name || 'Unknown FC'}</div>
              <div className="text-foreground-muted text-xs">{fleet.fc_rank || 'FC'}</div>
            </div>

            {fleet.staging_system && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-foreground-muted text-sm">
                  <MapPin size={16} className="text-primary" />
                  <span>Staging System</span>
                </div>
                <div className="text-foreground font-medium">{fleet.staging_system}</div>
              </div>
            )}

            {fleet.comms_channel && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-foreground-muted text-sm">
                  <Clock size={16} className="text-primary" />
                  <span>In-Game Channel</span>
                </div>
                <div className="text-foreground font-medium">{fleet.comms_channel}</div>
              </div>
            )}
          </div>

          {/* Fleet Stats */}
          {killStats && (
            <div className="mt-6 pt-6 border-t border-border">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-foreground-muted text-sm">
                    <Target size={16} className="text-primary" />
                    <span>Total Kills</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">
                    {killStats.total_kills || 0}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-foreground-muted text-sm">
                    <TrendingUp size={16} className="text-primary" />
                    <span>Total Value</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">
                    {formatISKShort(killStats.total_value)}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-foreground-muted text-sm">
                    <TrendingUp size={16} className="text-primary" />
                    <span>Total Dropped</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">
                    {formatISKShort(killStats.total_dropped)}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-foreground-muted text-sm">
                    <Users size={16} className="text-primary" />
                    <span>Hunters & Support</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">
                    {fleet.participant_count || 0}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Hunters & Support Section */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-foreground">
              Hunters & Support ({participants.length})
            </h2>
            {canManage && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsAddParticipantModalOpen(true)}
              >
                <UserPlus size={14} className="mr-2" />
                Add Hunters/Support
              </Button>
            )}
          </div>
          {participants.length > 0 ? (
            <Card variant="bordered">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-foreground-muted font-medium text-sm">
                        Character
                      </th>
                      <th className="text-left py-3 px-4 text-foreground-muted font-medium text-sm">
                        Role
                      </th>
                      <th className="text-right py-3 px-4 text-foreground-muted font-medium text-sm">
                        Kills
                      </th>
                      {canManage && (
                        <th className="text-right py-3 px-4 text-foreground-muted font-medium text-sm">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {participants.map((participant) => (
                      <tr key={participant.id} className="border-b border-border last:border-0">
                        <td className="py-3 px-4 text-foreground">{participant.character_name}</td>
                        <td className="py-3 px-4 text-foreground-muted">
                          {participant.role || '-'}
                        </td>
                        <td className="py-3 px-4 text-right text-foreground">
                          {participant.kill_count || 0}
                        </td>
                        {canManage && (
                          <td className="py-3 px-4 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                openDeleteParticipantModal(
                                  participant.id,
                                  participant.character_name
                                )
                              }
                              className="text-error hover:text-error hover:bg-error/10"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <Card>
              <div className="text-center py-12">
                <p className="text-foreground-muted text-lg mb-2">No hunters or support yet</p>
                {canManage && (
                  <p className="text-foreground-muted/70 text-sm">
                    Click &ldquo;Add Hunter/Support&rdquo; to add fleet members
                  </p>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Kills Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-foreground">Kills ({kills.length})</h2>
            {canManage && (
              <Button variant="secondary" size="sm" onClick={() => setIsAddKillsModalOpen(true)}>
                <Plus size={14} className="mr-2" />
                Add Kills
              </Button>
            )}
          </div>
          {Object.keys(killsByDrop).length > 0 ? (
            <div className="space-y-6">
              {Object.keys(killsByDrop)
                .sort((a, b) => parseInt(a) - parseInt(b))
                .map((dropNumber) => {
                  const dropKills = killsByDrop[parseInt(dropNumber)];
                  const dropValue = dropKills.reduce(
                    (sum, k) => sum + Number(k.zkb_total_value || 0),
                    0
                  );

                  return (
                    <Card key={dropNumber} variant="bordered">
                      <div className="flex items-center justify-between mb-4 pb-4 border-b border-border">
                        <h3 className="text-lg font-semibold text-primary">Drop #{dropNumber}</h3>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="text-foreground-muted">
                            <span className="text-foreground font-medium">{dropKills.length}</span>{' '}
                            kills
                          </div>
                          <div className="text-foreground-muted">
                            Total Value:{' '}
                            <span className="text-foreground font-medium">
                              {formatISKShort(dropValue)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {dropKills.map((kill) => (
                          <a
                            key={kill.id}
                            href={kill.zkill_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block"
                          >
                            <div className="bg-background-elevated border border-border rounded-lg p-4 hover:border-primary/50 transition-colors">
                              <div className="flex items-start gap-4">
                                <div className="flex-1">
                                  <div className="font-medium text-foreground mb-1">
                                    {kill.victim_ship_name || 'Unknown Ship'}
                                  </div>
                                  {kill.victim_character_name && (
                                    <div className="text-sm text-foreground-muted mb-2">
                                      {kill.victim_character_name}
                                      {kill.victim_corporation_name &&
                                        ` • ${kill.victim_corporation_name}`}
                                    </div>
                                  )}
                                  <div className="flex gap-4 text-sm text-foreground-muted">
                                    {kill.zkb_total_value && (
                                      <div>
                                        Value:{' '}
                                        <span className="text-foreground">
                                          {formatISKShort(kill.zkb_total_value)}
                                        </span>
                                      </div>
                                    )}
                                    {kill.hunter_name && (
                                      <div>
                                        Hunter:{' '}
                                        <span className="text-foreground">{kill.hunter_name}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </a>
                        ))}
                      </div>
                    </Card>
                  );
                })}
            </div>
          ) : (
            <Card>
              <div className="text-center py-12">
                <p className="text-foreground-muted text-lg mb-2">No kills yet</p>
                {canManage && (
                  <p className="text-foreground-muted/70 text-sm">
                    Click &ldquo;Add Kills&rdquo; to record fleet kills
                  </p>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Edit Modal */}
        {isEditModalOpen && fleet && (
          <FleetModal
            fleet={fleet}
            fleetTypes={fleetTypes}
            fcs={fcs}
            onClose={() => setIsEditModalOpen(false)}
            onSuccess={() => {
              setIsEditModalOpen(false);
              loadFleetData();
            }}
          />
        )}

        {/* Add Participant Modal */}
        {isAddParticipantModalOpen && fleet && (
          <AddParticipantModal
            fleetId={fleet.id}
            onClose={() => setIsAddParticipantModalOpen(false)}
            onSuccess={() => {
              setIsAddParticipantModalOpen(false);
              loadParticipants();
            }}
          />
        )}

        {/* Add Kills Modal */}
        {isAddKillsModalOpen && fleet && (
          <AddKillsModal
            fleetId={fleet.id}
            participants={participants}
            onClose={() => setIsAddKillsModalOpen(false)}
            onSuccess={() => {
              setIsAddKillsModalOpen(false);
              loadKills();
            }}
          />
        )}

        {/* Delete Participant Confirmation Modal */}
        <ConfirmModal
          isOpen={isDeleteParticipantModalOpen}
          onClose={() => {
            setIsDeleteParticipantModalOpen(false);
            setParticipantToDelete(null);
          }}
          onConfirm={handleDeleteParticipantConfirm}
          title="Remove Hunter/Support"
          message={
            participantToDelete
              ? `Are you sure you want to remove "${participantToDelete.name}" from this fleet? This action cannot be undone.`
              : ''
          }
          confirmText="Remove"
          confirmVariant="danger"
          isLoading={isDeleting}
        />
      </PageContainer>
    </RequireAuth>
  );
}
