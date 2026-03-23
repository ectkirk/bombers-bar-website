'use client';

import { FittingWheel } from './FittingWheel';
import type { ModuleItem } from '@/types';

interface FittingDisplayProps {
  shipTypeId: number;
  shipName: string;
  highSlots: number;
  midSlots: number;
  lowSlots: number;
  rigSlots: number;
  subsystemSlots?: number;
  highSlotModules: ModuleItem[];
  midSlotModules: ModuleItem[];
  lowSlotModules: ModuleItem[];
  rigModules: ModuleItem[];
  subsystemModules?: ModuleItem[];
  droneBay?: ModuleItem[];
  cargoItems: ModuleItem[];
  notes?: string | null;
}

export function FittingDisplay({
  shipTypeId,
  shipName,
  highSlots,
  midSlots,
  lowSlots,
  rigSlots,
  subsystemSlots = 0,
  highSlotModules,
  midSlotModules,
  lowSlotModules,
  rigModules,
  subsystemModules = [],
  droneBay = [],
  cargoItems,
  notes,
}: FittingDisplayProps) {
  const renderModuleList = (title: string, modules: ModuleItem[]) => {
    const filledModules = modules.filter((m) => m !== null && m && m.type_id);
    if (filledModules.length === 0) return null;

    return (
      <div className="mb-3">
        <h5 className="text-xs font-semibold text-foreground-muted mb-1.5 uppercase tracking-wider">
          {title}
        </h5>
        <div className="space-y-1">
          {filledModules.map((mod, index) => {
            const name = mod.name || mod.type_name || 'Unknown Module';
            return (
              <div key={index} className="text-sm text-foreground flex items-center gap-2">
                <span className="text-primary font-mono text-xs">{mod.quantity}x</span>
                <span>{name}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Fitting Wheel - Centered */}
      <div className="flex justify-center mb-6">
        <FittingWheel
          highSlotModules={highSlotModules}
          midSlotModules={midSlotModules}
          lowSlotModules={lowSlotModules}
          rigModules={rigModules}
          subsystemModules={subsystemModules}
          highSlots={highSlots}
          midSlots={midSlots}
          lowSlots={lowSlots}
          rigSlots={rigSlots}
          subsystemSlots={subsystemSlots}
          shipTypeId={shipTypeId}
          shipName={shipName}
          size={32}
        />
      </div>

      {/* Module Lists - Below Wheel */}
      <div className="space-y-4">
        {/* Row 1: High and Mid Slots */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderModuleList('High Slots', highSlotModules)}
          {renderModuleList('Mid Slots', midSlotModules)}
        </div>

        {/* Row 2: Low Slots and Rigs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderModuleList('Low Slots', lowSlotModules)}
          {renderModuleList('Rigs', rigModules)}
        </div>

        {/* Row 2.5: Subsystems (full width, T3 Cruisers only) */}
        {subsystemModules.filter((s) => s !== null && s && s.type_id).length > 0 && (
          <div>{renderModuleList('Subsystems', subsystemModules)}</div>
        )}

        {/* Row 3: Drone Bay (full width) */}
        {droneBay.filter((d) => d !== null && d && d.type_id).length > 0 && (
          <div>{renderModuleList('Drone Bay', droneBay)}</div>
        )}

        {/* Row 4: Cargo (full width) */}
        {cargoItems.filter((c) => c !== null && c && c.type_id).length > 0 && (
          <div>{renderModuleList('Cargo', cargoItems)}</div>
        )}
      </div>

      {/* Notes */}
      {notes && (
        <div className="p-3 bg-background-dark rounded-md border border-border">
          <h5 className="text-xs font-semibold text-foreground-muted mb-2 uppercase tracking-wider">
            Notes
          </h5>
          <p className="text-sm text-foreground whitespace-pre-wrap">{notes}</p>
        </div>
      )}
    </div>
  );
}
