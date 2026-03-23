'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Copy, Trash2, Edit2 } from 'lucide-react';
import { FittingDisplay } from './FittingDisplay';
import { EditDoctrineModal } from './EditDoctrineModal';
import { parseModules, calculateSlotCounts } from '@/lib/fittingUtils';
import type { Doctrine } from '@/types';

interface DoctrineCardProps {
  doctrine: Doctrine;
  canManage: boolean;
  onDelete: () => void;
  onUpdate: () => void;
}

export function DoctrineCard({ doctrine, canManage, onDelete, onUpdate }: DoctrineCardProps) {
  const [copied, setCopied] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const highSlotModules = parseModules(doctrine.high_slot_modules);
  const midSlotModules = parseModules(doctrine.mid_slot_modules);
  const lowSlotModules = parseModules(doctrine.low_slot_modules);
  const rigModules = parseModules(doctrine.rig_modules);
  const subsystemModules = parseModules(doctrine.subsystem_modules);
  const droneBay = parseModules(doctrine.drone_bay);
  const cargoItems = parseModules(doctrine.cargo_items);

  const slotCounts = calculateSlotCounts(
    doctrine.high_slots,
    doctrine.mid_slots,
    doctrine.low_slots,
    doctrine.subsystem_slots || 0,
    doctrine.high_slot_modules,
    doctrine.mid_slot_modules,
    doctrine.low_slot_modules,
    doctrine.subsystem_modules,
    doctrine.ship_group_name,
    doctrine.ship_group_id
  );

  const generateEFTFitting = () => {
    let eft = `[${doctrine.ship_name}, ${doctrine.name}]\n\n`;

    lowSlotModules.forEach((mod) => {
      if (mod && mod.type_id) {
        const name = mod.name || mod.type_name || 'Unknown Module';
        eft += `${name}\n`;
      }
    });
    eft += '\n';

    midSlotModules.forEach((mod) => {
      if (mod && mod.type_id) {
        const name = mod.name || mod.type_name || 'Unknown Module';
        eft += `${name}\n`;
      }
    });
    eft += '\n';

    highSlotModules.forEach((mod) => {
      if (mod && mod.type_id) {
        const name = mod.name || mod.type_name || 'Unknown Module';
        eft += `${name}\n`;
      }
    });
    eft += '\n';

    rigModules.forEach((mod) => {
      if (mod && mod.type_id) {
        const name = mod.name || mod.type_name || 'Unknown Module';
        eft += `${name}\n`;
      }
    });
    eft += '\n';

    subsystemModules.forEach((mod) => {
      if (mod && mod.type_id) {
        const name = mod.name || mod.type_name || 'Unknown Module';
        eft += `${name}\n`;
      }
    });
    if (subsystemModules.some((m) => m && m.type_id)) {
      eft += '\n';
    }

    droneBay.forEach((item) => {
      if (item && item.type_id) {
        const name = item.name || item.type_name || 'Unknown Item';
        eft += `${name} x${item.quantity}\n`;
      }
    });
    if (droneBay.some((m) => m && m.type_id)) {
      eft += '\n';
    }

    cargoItems.forEach((item) => {
      if (item && item.type_id) {
        const name = item.name || item.type_name || 'Unknown Item';
        eft += `${name} x${item.quantity}\n`;
      }
    });

    return eft;
  };

  const copyFitting = async () => {
    try {
      const eft = generateEFTFitting();
      await navigator.clipboard.writeText(eft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API failed - silently ignore
    }
  };

  return (
    <Card variant="bordered" className="hover:border-primary/50 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="text-lg font-semibold text-foreground">{doctrine.name}</h4>
            {!doctrine.is_active && (
              <Badge
                variant="default"
                className="bg-foreground-muted/20 text-foreground-muted text-xs"
              >
                Inactive
              </Badge>
            )}
          </div>
          {doctrine.ship_group_name && (
            <p className="text-sm text-foreground-muted">{doctrine.ship_group_name}</p>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={copyFitting}>
            <Copy size={14} className="mr-1.5" />
            {copied ? 'Copied!' : 'Copy Fitting'}
          </Button>
          {canManage && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditModalOpen(true)}
                className="text-primary hover:text-primary hover:bg-primary/10"
              >
                <Edit2 size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onDelete}
                className="text-error hover:text-error hover:bg-error/10"
              >
                <Trash2 size={14} />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Fitting Display */}
      <FittingDisplay
        shipTypeId={doctrine.ship_type_id}
        shipName={doctrine.ship_name}
        highSlots={slotCounts.highSlots}
        midSlots={slotCounts.midSlots}
        lowSlots={slotCounts.lowSlots}
        rigSlots={doctrine.rig_slots}
        subsystemSlots={slotCounts.subsystemSlots}
        highSlotModules={highSlotModules}
        midSlotModules={midSlotModules}
        lowSlotModules={lowSlotModules}
        rigModules={rigModules}
        subsystemModules={subsystemModules}
        droneBay={droneBay}
        cargoItems={cargoItems}
        notes={doctrine.notes}
      />

      {/* Edit Modal */}
      {canManage && (
        <EditDoctrineModal
          doctrine={doctrine}
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={() => {
            setIsEditModalOpen(false);
            onUpdate();
          }}
        />
      )}
    </Card>
  );
}
