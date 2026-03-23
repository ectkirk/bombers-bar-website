'use client';

import { FittingWheel } from './FittingWheel';
import type { FittingImport } from '@/types';

interface FittingPreviewProps {
  fitting: FittingImport;
}

export function FittingPreview({ fitting }: FittingPreviewProps) {
  return (
    <div className="p-4 bg-background-dark rounded-lg border border-border">
      <div className="mb-4">
        <h4 className="text-lg font-semibold text-primary">{fitting.name}</h4>
        <p className="text-sm text-foreground-muted">
          {fitting.ship_name} ({fitting.ship_group_name})
        </p>
      </div>

      <div className="flex justify-center my-4">
        <FittingWheel
          highSlotModules={fitting.high_slot_modules}
          midSlotModules={fitting.mid_slot_modules}
          lowSlotModules={fitting.low_slot_modules}
          rigModules={fitting.rig_modules}
          subsystemModules={fitting.subsystem_modules}
          highSlots={fitting.high_slots}
          midSlots={fitting.mid_slots}
          lowSlots={fitting.low_slots}
          rigSlots={fitting.rig_slots}
          subsystemSlots={fitting.subsystem_slots}
          shipTypeId={fitting.ship_type_id}
          size={32}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-sm">
        <div className="bg-background p-2 rounded">
          <span className="text-foreground-muted">High: </span>
          <span className="text-primary font-semibold">
            {fitting.module_counts.high}/{fitting.high_slots}
          </span>
        </div>
        <div className="bg-background p-2 rounded">
          <span className="text-foreground-muted">Mid: </span>
          <span className="text-primary font-semibold">
            {fitting.module_counts.mid}/{fitting.mid_slots}
          </span>
        </div>
        <div className="bg-background p-2 rounded">
          <span className="text-foreground-muted">Low: </span>
          <span className="text-primary font-semibold">
            {fitting.module_counts.low}/{fitting.low_slots}
          </span>
        </div>
        <div className="bg-background p-2 rounded">
          <span className="text-foreground-muted">Rigs: </span>
          <span className="text-primary font-semibold">
            {fitting.module_counts.rig}/{fitting.rig_slots}
          </span>
        </div>
        {(fitting.subsystem_slots || 0) > 0 && (
          <div className="bg-background p-2 rounded">
            <span className="text-foreground-muted">Subsystems: </span>
            <span className="text-primary font-semibold">
              {fitting.module_counts.subsystem || 0}/{fitting.subsystem_slots}
            </span>
          </div>
        )}
        <div className="bg-background p-2 rounded">
          <span className="text-foreground-muted">Drones: </span>
          <span className="text-primary font-semibold">{fitting.module_counts.drone || 0} items</span>
        </div>
        <div className="bg-background p-2 rounded">
          <span className="text-foreground-muted">Cargo: </span>
          <span className="text-primary font-semibold">{fitting.module_counts.cargo} items</span>
        </div>
      </div>

      {fitting.subsystem_modules && fitting.subsystem_modules.length > 0 && (
        <div className="mt-4 p-3 bg-background rounded">
          <h5 className="text-sm font-semibold text-foreground-muted mb-2">Subsystems</h5>
          <div className="space-y-1">
            {fitting.subsystem_modules.map((item, index) => {
              if (!item || !item.type_id) return null;
              const itemName = item.type_name || item.name || 'Unknown Subsystem';
              return (
                <div key={index} className="text-sm text-foreground flex items-center gap-2">
                  <span>{itemName}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {fitting.drone_bay && fitting.drone_bay.length > 0 && (
        <div className="mt-4 p-3 bg-background rounded">
          <h5 className="text-sm font-semibold text-foreground-muted mb-2">Drone Bay</h5>
          <div className="space-y-1">
            {fitting.drone_bay.map((item, index) => {
              const itemName = item.type_name || item.name || 'Unknown Item';
              return (
                <div key={index} className="text-sm text-foreground flex items-center gap-2">
                  <span className="text-primary font-mono">{item.quantity}x</span>
                  <span>{itemName}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {fitting.cargo_items.length > 0 && (
        <div className="mt-4 p-3 bg-background rounded">
          <h5 className="text-sm font-semibold text-foreground-muted mb-2">Cargo</h5>
          <div className="space-y-1">
            {fitting.cargo_items.map((item, index) => {
              const itemName = item.type_name || item.name || 'Unknown Item';
              return (
                <div key={index} className="text-sm text-foreground flex items-center gap-2">
                  <span className="text-primary font-mono">{item.quantity}x</span>
                  <span>{itemName}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
