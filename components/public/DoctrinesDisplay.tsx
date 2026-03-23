'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Doctrine } from '@/types';
import { Card } from '@/components/ui/Card';
import { DoctrineModal } from './DoctrineModal';
import Image from 'next/image';
import type { FleetTypeWithDoctrines, GroupedShipGroup } from '@/types/api';

interface DoctrinesDisplayProps {
  fleetTypes: FleetTypeWithDoctrines[];
}

export function DoctrinesDisplay({ fleetTypes }: DoctrinesDisplayProps) {
  if (fleetTypes.length === 0) {
    return (
      <Card>
        <div className="p-8 text-center">
          <p className="mt-4 text-foreground-muted">No doctrines available</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {fleetTypes.map((fleetType) => (
        <FleetTypeSection key={fleetType.fleet_type_id} fleetType={fleetType} />
      ))}
    </div>
  );
}

function FleetTypeSection({ fleetType }: { fleetType: FleetTypeWithDoctrines }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const groupedByShipGroup: Record<string, GroupedShipGroup> = {};
  fleetType.doctrines.forEach((doctrine) => {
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
    <Card className="overflow-hidden" id={`fleet-type-${fleetType.fleet_type_id}`}>
      {/* Fleet Type Header - Clickable */}
      <div
        role="button"
        className="flex cursor-pointer items-center justify-between p-4 transition-colors hover:bg-surface-secondary"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-foreground">{fleetType.fleet_type_name}</h3>
          {fleetType.fleet_type_description && (
            <p className="mt-1 text-sm text-foreground-muted">{fleetType.fleet_type_description}</p>
          )}
        </div>
        <div className="ml-4">
          {isExpanded ? (
            <ChevronDown className="h-5 w-5 text-foreground-muted" />
          ) : (
            <ChevronRight className="h-5 w-5 text-foreground-muted" />
          )}
        </div>
      </div>

      {/* Ships List - Shown when expanded */}
      {isExpanded && (
        <div className="border-t border-border bg-background-dark p-4">
          <div className="space-y-4">
            {shipGroups.map((group) => (
              <ShipGroupSection key={group.ship_group_name} group={group} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function ShipGroupSection({ group }: { group: GroupedShipGroup }) {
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
                    <VariantButton key={doctrine.id} doctrine={doctrine} />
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

function VariantButton({ doctrine }: { doctrine: Doctrine }) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const variantName = doctrine.name.match(/\(([^)]+)\)/)?.[1] || doctrine.name;

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="rounded-md border border-primary/30 bg-surface-secondary px-3 py-2 text-sm font-medium text-foreground transition-all hover:border-primary hover:bg-primary/10"
      >
        {variantName}
      </button>

      <DoctrineModal
        doctrine={doctrine}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
