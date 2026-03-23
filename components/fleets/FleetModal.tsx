'use client';

import { useState, useRef } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { TimePicker } from '@/components/ui/TimePicker';
import { useFormModal } from '@/hooks/useFormModal';
import { usePortaledModalForm } from '@/hooks/usePortaledModalForm';
import type { FleetManagement, FleetType, FleetCommander } from '@/types';

interface FleetModalProps {
  fleet: FleetManagement | null;
  fleetTypes: FleetType[];
  fcs: FleetCommander[];
  onClose: () => void;
  onSuccess: () => void;
}

function getInitialFormData(
  fleet: FleetManagement | null,
  fleetTypes: FleetType[],
  fcs: FleetCommander[]
) {
  if (fleet) {
    const scheduledDate = new Date(fleet.scheduled_at);
    return {
      scheduled_date: scheduledDate.toISOString().slice(0, 10),
      scheduled_time: scheduledDate.toISOString().slice(11, 16),
      duration_minutes: fleet.duration_minutes,
      fleet_type_id: fleet.fleet_type_id,
      fc_id: fleet.fc_id,
      title: fleet.title || '',
      description: fleet.description || '',
      staging_system: fleet.staging_system || '',
      comms_channel: fleet.comms_channel || '',
      status: fleet.status as 'scheduled' | 'in_progress' | 'completed' | 'cancelled',
    };
  }

  const now = new Date();
  now.setUTCHours(now.getUTCHours() + 1, 0, 0, 0);
  return {
    scheduled_date: now.toISOString().slice(0, 10),
    scheduled_time: now.toISOString().slice(11, 16),
    duration_minutes: 120,
    fleet_type_id: fleetTypes.length > 0 ? fleetTypes[0].id : 0,
    fc_id: fcs.length > 0 ? fcs[0].id : 0,
    title: '',
    description: '',
    staging_system: '',
    comms_channel: 'BB: Bombers Bar',
    status: 'scheduled' as const,
  };
}

export function FleetModal({ fleet, fleetTypes, fcs, onClose, onSuccess }: FleetModalProps) {
  const isEditMode = !!fleet;
  const prevFleetId = useRef(fleet?.id);
  const { formProps, submitButtonProps } = usePortaledModalForm('fleet-modal');

  const [formData, setFormData] = useState(() => getInitialFormData(fleet, fleetTypes, fcs));

  const { loading, error, handleSubmit } = useFormModal({
    resetOnChange: [fleet?.id],
  });

  if (prevFleetId.current !== fleet?.id) {
    prevFleetId.current = fleet?.id;
    setFormData(getInitialFormData(fleet, fleetTypes, fcs));
  }

  const onSubmit = handleSubmit(async () => {
    const [hours, minutes] = formData.scheduled_time.split(':');
    const paddedTime = `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
    const isoDateTime = `${formData.scheduled_date}T${paddedTime}:00.000Z`;

    const payload = {
      scheduled_at: isoDateTime,
      timezone: 'UTC',
      duration_minutes: Number(formData.duration_minutes),
      fleet_type_id: Number(formData.fleet_type_id),
      fc_id: Number(formData.fc_id),
      title: formData.title,
      description: formData.description,
      staging_system: formData.staging_system,
      comms_channel: formData.comms_channel,
      status: formData.status,
    };

    const url = isEditMode ? `/api/admin/fleets/${fleet.id}` : '/api/admin/fleets';
    const method = isEditMode ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || `Failed to ${isEditMode ? 'update' : 'create'} fleet`);
    }

    onSuccess();
    onClose();
  });

  return (
    <form {...formProps} onSubmit={onSubmit}>
      <Modal
        isOpen
        onClose={onClose}
        title={isEditMode ? 'Edit Fleet' : 'Schedule New Fleet'}
        footer={
          <ModalFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button {...submitButtonProps} variant="primary" isLoading={loading}>
              {isEditMode ? 'Update Fleet' : 'Schedule Fleet'}
            </Button>
          </ModalFooter>
        }
      >
        <div className="space-y-4">
          {error && (
            <div className="p-3 bg-error/10 border border-error rounded-lg">
              <p className="text-error text-sm">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-foreground-muted mb-2">
              Scheduled Date & Time (EVE) *
            </label>
            <div className="flex gap-3">
              <input
                type="date"
                value={formData.scheduled_date}
                onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
                required
                className="flex h-10 flex-1 rounded-md border border-input-border bg-input-bg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:brightness-150"
              />
              <TimePicker
                value={formData.scheduled_time}
                onChange={(time) => setFormData({ ...formData, scheduled_time: time })}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground-muted mb-2">
              Duration (minutes)
            </label>
            <Input
              type="number"
              value={formData.duration_minutes}
              onChange={(e) =>
                setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 120 })
              }
              min="30"
              max="480"
              step="30"
            />
          </div>

          <Select
            label="Fleet Type *"
            value={formData.fleet_type_id}
            onChange={(e) =>
              setFormData({ ...formData, fleet_type_id: parseInt(e.target.value) })
            }
            required
          >
            <option value="">Select Fleet Type</option>
            {fleetTypes.map((ft) => (
              <option key={ft.id} value={ft.id}>
                {ft.name}
              </option>
            ))}
          </Select>

          <Select
            label="Fleet Commander *"
            value={formData.fc_id}
            onChange={(e) => setFormData({ ...formData, fc_id: parseInt(e.target.value) })}
            required
          >
            <option value="">Select FC</option>
            {fcs.map((fc) => (
              <option key={fc.id} value={fc.id}>
                {fc.main_character_name} ({fc.rank})
              </option>
            ))}
          </Select>

          <div>
            <label className="block text-sm font-medium text-foreground-muted mb-2">Title *</label>
            <Input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Fleet title"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground-muted mb-2">
              Description *
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Fleet description"
              rows={3}
              className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground-muted mb-2">
                Staging System *
              </label>
              <Input
                type="text"
                value={formData.staging_system}
                onChange={(e) => setFormData({ ...formData, staging_system: e.target.value })}
                placeholder="e.g., Jita"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground-muted mb-2">
                In-Game Channel
              </label>
              <Input
                type="text"
                value={formData.comms_channel}
                onChange={(e) => setFormData({ ...formData, comms_channel: e.target.value })}
                placeholder="BB: Bombers Bar"
              />
            </div>
          </div>

          {isEditMode && (
            <Select
              label="Status"
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value as typeof formData.status })
              }
            >
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          )}
        </div>
      </Modal>
    </form>
  );
}
