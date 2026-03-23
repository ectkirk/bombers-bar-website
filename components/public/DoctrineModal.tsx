'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FittingDisplay } from '@/components/doctrines/FittingDisplay';
import { parseModules, calculateSlotCounts } from '@/lib/fittingUtils';
import { Doctrine, ModuleItem } from '@/types';

interface DoctrineModalProps {
  doctrine: Doctrine | null;
  isOpen: boolean;
  onClose: () => void;
}

export function DoctrineModal({ doctrine, isOpen, onClose }: DoctrineModalProps) {
  const [copied, setCopied] = useState(false);

  if (!doctrine) return null;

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

    const getModuleName = (mod: ModuleItem): string => {
      return mod.type_name || (mod as { name?: string }).name || 'Unknown Module';
    };

    lowSlotModules.forEach((mod) => {
      if (mod && mod.type_id) {
        eft += `${getModuleName(mod)}\n`;
      }
    });
    eft += '\n';

    midSlotModules.forEach((mod) => {
      if (mod && mod.type_id) {
        eft += `${getModuleName(mod)}\n`;
      }
    });
    eft += '\n';

    highSlotModules.forEach((mod) => {
      if (mod && mod.type_id) {
        eft += `${getModuleName(mod)}\n`;
      }
    });
    eft += '\n';

    rigModules.forEach((mod) => {
      if (mod && mod.type_id) {
        eft += `${getModuleName(mod)}\n`;
      }
    });
    eft += '\n';

    subsystemModules.forEach((mod) => {
      if (mod && mod.type_id) {
        eft += `${getModuleName(mod)}\n`;
      }
    });
    if (subsystemModules.length > 0) {
      eft += '\n';
    }

    droneBay.forEach((drone) => {
      if (drone && drone.type_id) {
        eft += `${getModuleName(drone)} x${drone.quantity}\n`;
      }
    });
    eft += '\n';

    cargoItems.forEach((item) => {
      if (item && item.type_id) {
        eft += `${getModuleName(item)} x${item.quantity}\n`;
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
    <Modal isOpen={isOpen} onClose={onClose} title={doctrine.name}>
      <div className="max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-foreground-muted">{doctrine.ship_group_name}</p>
          <Button variant="secondary" size="sm" onClick={copyFitting}>
            <Copy size={14} className="mr-1.5" />
            {copied ? 'Copied!' : 'Copy Fitting'}
          </Button>
        </div>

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
      </div>
    </Modal>
  );
}
