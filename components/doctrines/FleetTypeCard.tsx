'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { ChevronRight, ChevronDown, Pencil, Trash2, Link as LinkIcon } from 'lucide-react';
import { DoctrineModal as DoctrineFormModal } from './DoctrineModal';
import { DoctrineModal as DoctrineViewModal } from '@/components/public/DoctrineModal';
import { AssignDoctrineModal } from './AssignDoctrineModal';
import type { FleetType, Doctrine } from '@/types';
import type { GroupedShipGroup } from '@/types/api';
import Image from 'next/image';

type GroupedShip = GroupedShipGroup;

interface FleetTypeCardProps {
  fleetType: FleetType;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReload: () => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}

export function FleetTypeCard({
  fleetType,
  canManage,
  onEdit,
  onDelete,
  onReload,
  isExpanded,
  onToggleExpanded,
}: FleetTypeCardProps) {
  const [doctrines, setDoctrines] = useState<Doctrine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);

  const loadDoctrines = useCallback(async () => {
    if (!isExpanded) return;

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        fleet_type_id: fleetType.id.toString(),
      });

      const response = await fetch(`/api/admin/fleet-type-doctrines?${params}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to load doctrines');
      }

      setDoctrines(data.doctrines);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load doctrines');
    } finally {
      setLoading(false);
    }
  }, [fleetType.id, isExpanded]);

  useEffect(() => {
    loadDoctrines();
  }, [loadDoctrines]);

  const handleAddDoctrineSuccess = () => {
    loadDoctrines();
    onReload();
  };

  const groupedByShipGroup: Record<string, GroupedShip> = {};
  doctrines.forEach((doctrine) => {
    const groupName = doctrine.ship_group_name || 'Unknown';

    if (!groupedByShipGroup[groupName]) {
      groupedByShipGroup[groupName] = {
        ship_group_name: groupName,
        ships: new Map(),
      };
    }

    const shipName = doctrine.ship_name;
    if (!groupedByShipGroup[groupName].ships.has(shipName)) {
      groupedByShipGroup[groupName].ships.set(shipName, []);
    }
    groupedByShipGroup[groupName].ships.get(shipName)!.push(doctrine);
  });

  const shipGroups = Object.values(groupedByShipGroup).sort((a, b) => {
    if (a.ship_group_name === 'Stealth Bomber') return -1;
    if (b.ship_group_name === 'Stealth Bomber') return 1;
    return a.ship_group_name.localeCompare(b.ship_group_name);
  });

  return (
    <Card variant="bordered" padding="none" className="overflow-hidden">
      {/* Fleet Type Header */}
      <div
        onClick={onToggleExpanded}
        className="p-6 cursor-pointer hover:bg-card-hover transition-colors border-b border-border"
      >
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h3 className="text-xl font-semibold text-primary">{fleetType.name}</h3>
              {!fleetType.is_active && (
                <Badge variant="default" className="bg-foreground-muted/20 text-foreground-muted">
                  Inactive
                </Badge>
              )}
            </div>
            {fleetType.description && (
              <p className="text-foreground-muted text-sm">{fleetType.description}</p>
            )}
          </div>

          <div className="flex items-center gap-4">
            <Badge variant="info" className="font-medium">
              {fleetType.active_doctrine_count || 0} / {fleetType.doctrine_count || 0} Doctrines
            </Badge>

            {canManage && (
              <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="sm" onClick={onEdit}>
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onDelete}
                  className="text-error hover:text-error hover:bg-error/10"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            )}

            <ChevronRight
              size={24}
              className={`text-foreground-muted transition-transform ${
                isExpanded ? 'rotate-90' : ''
              }`}
            />
          </div>
        </div>
      </div>

      {/* Doctrines Display (shown when expanded) */}
      {isExpanded && (
        <div className="border-t border-border bg-background-dark p-6">
          {canManage && (
            <div className="mb-4">
              <Button onClick={() => setIsAssignModalOpen(true)}>
                <LinkIcon size={16} className="mr-2" />
                Assign Doctrines
              </Button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="text-center">
                <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent"></div>
                <p className="mt-2 text-sm text-foreground-muted">Loading doctrines...</p>
              </div>
            </div>
          ) : error ? (
            <ErrorAlert message={error} />
          ) : doctrines.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-foreground-muted">No doctrines yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {shipGroups.map((group) => (
                <ShipGroupSection
                  key={group.ship_group_name}
                  group={group}
                  canManage={canManage}
                  onReload={handleAddDoctrineSuccess}
                  fleetTypeId={fleetType.id}
                />
              ))}
            </div>
          )}

          {/* Assign Doctrine Modal */}
          <AssignDoctrineModal
            isOpen={isAssignModalOpen}
            onClose={() => setIsAssignModalOpen(false)}
            onSuccess={handleAddDoctrineSuccess}
            fleetTypeId={fleetType.id}
            fleetTypeName={fleetType.name}
          />
        </div>
      )}
    </Card>
  );
}

function ShipGroupSection({
  group,
  canManage,
  onReload,
  fleetTypeId,
}: {
  group: GroupedShip;
  canManage: boolean;
  onReload: () => void;
  fleetTypeId: number;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const sortedShips = Array.from(group.ships.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  const totalDoctrines = Array.from(group.ships.values()).reduce(
    (sum, docs) => sum + docs.length,
    0
  );

  return (
    <div className="space-y-2">
      {/* Group Header - Clickable */}
      <div
        role="button"
        className="flex cursor-pointer items-center gap-2 px-2 py-2 rounded-md transition-colors hover:bg-surface-secondary"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2 flex-1">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-foreground-muted" />
          ) : (
            <ChevronRight className="h-4 w-4 text-foreground-muted" />
          )}
          <h4 className="text-lg font-bold text-primary">{group.ship_group_name}</h4>
          <span className="text-sm text-foreground-muted">
            ({sortedShips.length} {sortedShips.length === 1 ? 'ship' : 'ships'}, {totalDoctrines}{' '}
            {totalDoctrines === 1 ? 'fit' : 'fits'})
          </span>
        </div>
      </div>

      {/* Ships in this group - Shown when expanded */}
      {isExpanded && (
        <div className="space-y-2 pl-6">
          {sortedShips.map(([shipName, doctrines]) => {
            const shipTypeId = doctrines[0].ship_type_id;

            return (
              <div key={shipName} className="rounded-lg border border-border bg-surface p-3">
                <div className="mb-2 flex items-center gap-2">
                  <Image
                    src={`https://images.evetech.net/types/${shipTypeId}/icon?size=64`}
                    alt={shipName}
                    width={32}
                    height={32}
                    className="rounded"
                  />
                  <h5 className="font-semibold text-foreground">{shipName}</h5>
                </div>
                <div className="flex flex-wrap gap-2">
                  {doctrines.map((doctrine) => (
                    <VariantButton
                      key={doctrine.id}
                      doctrine={doctrine}
                      canManage={canManage}
                      onReload={onReload}
                      fleetTypeId={fleetTypeId}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function VariantButton({
  doctrine,
  canManage,
  onReload,
  fleetTypeId,
}: {
  doctrine: Doctrine & { assignment_id?: number };
  canManage: boolean;
  onReload: () => void;
  fleetTypeId: number;
}) {
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isUnassignModalOpen, setIsUnassignModalOpen] = useState(false);
  const [isUnassigning, setIsUnassigning] = useState(false);

  const variantName = doctrine.name.match(/\(([^)]+)\)/)?.[1] || doctrine.name;

  const handleUnassignConfirm = async () => {
    setIsUnassigning(true);

    try {
      const params = new URLSearchParams({
        fleet_type_id: fleetTypeId.toString(),
        doctrine_id: doctrine.id.toString(),
      });

      const response = await fetch(`/api/admin/fleet-type-doctrines?${params}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to unassign doctrine');
      }

      setIsUnassignModalOpen(false);
      onReload();
    } catch (err: unknown) {
      alert(`Error: ${err instanceof Error ? err.message : 'Failed to unassign'}`);
    } finally {
      setIsUnassigning(false);
    }
  };

  const handleEditSuccess = () => {
    setIsEditModalOpen(false);
    onReload();
  };

  return (
    <>
      <div className="relative group">
        <button
          onClick={() => setIsViewModalOpen(true)}
          className="rounded-md border border-primary/30 bg-surface-secondary px-3 py-2 text-sm font-medium text-foreground transition-all hover:border-primary hover:bg-primary/10"
        >
          {variantName}
        </button>

        {canManage && (
          <div className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1 z-10">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsEditModalOpen(true);
              }}
              className="bg-surface border border-border rounded-full p-1 hover:bg-surface-secondary"
              title="Edit"
            >
              <Pencil size={12} className="text-foreground-muted" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsUnassignModalOpen(true);
              }}
              className="bg-surface border border-border rounded-full p-1 hover:bg-surface-secondary"
              title="Unassign from fleet type"
            >
              <Trash2 size={12} className="text-error" />
            </button>
          </div>
        )}
      </div>

      {/* View Modal */}
      <DoctrineViewModal
        doctrine={doctrine}
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
      />

      {/* Edit Modal */}
      {canManage && (
        <DoctrineFormModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={handleEditSuccess}
          fleetTypeId={fleetTypeId}
          doctrine={doctrine}
        />
      )}

      {/* Unassign Confirmation Modal */}
      {canManage && (
        <ConfirmModal
          isOpen={isUnassignModalOpen}
          onClose={() => setIsUnassignModalOpen(false)}
          onConfirm={handleUnassignConfirm}
          title="Unassign Doctrine"
          message={`Are you sure you want to unassign "${doctrine.name}" from this fleet type? The doctrine will remain in the system and can be reassigned later.`}
          confirmText="Unassign"
          confirmVariant="danger"
          isLoading={isUnassigning}
        />
      )}
    </>
  );
}
