'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PageContainer } from '@/components/layout/PageContainer';
import { CheckCircle, XCircle, Calendar, Users, MapPin } from 'lucide-react';
import { FLEET_ROLES, type FleetRole } from '@/lib/constants/fleetRoles';
import { formatFleetTime } from '@/lib/utils/format';

interface FleetInfo {
  id: number;
  title: string | null;
  fleet_type_name: string;
  fc_name: string;
  scheduled_at: string;
  status: string;
  staging_system: string | null;
}

interface Participant {
  id: number;
  character_name: string;
  role: string | null;
}

export default function FleetSignupPage() {
  const params = useParams();
  const fleetId = params.id as string;

  const [fleet, setFleet] = useState<FleetInfo | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [characterName, setCharacterName] = useState('');
  const [selectedRole, setSelectedRole] = useState<FleetRole>(FLEET_ROLES[0].value);
  const [validationStatus, setValidationStatus] = useState<'none' | 'valid' | 'invalid'>('none');
  const [validatedName, setValidatedName] = useState('');
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const loadFleetData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/public/fleet-signup?fleet_id=${fleetId}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to load fleet');
      }

      setFleet(data.fleet);
      setParticipants(data.participants);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load fleet');
    } finally {
      setLoading(false);
    }
  }, [fleetId]);

  useEffect(() => {
    loadFleetData();
  }, [loadFleetData]);

  const handleCheckESI = async () => {
    if (!characterName.trim()) {
      setSubmitError('Please enter a character name');
      return;
    }

    setChecking(true);
    setSubmitError(null);
    setValidationStatus('none');

    try {
      const response = await fetch('/api/esi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'resolveIds',
          params: { names: [characterName.trim()] },
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to validate character');
      }

      if (data.data?.characters && data.data.characters.length > 0) {
        setValidationStatus('valid');
        setValidatedName(data.data.characters[0].name);
        setSubmitError(null);
      } else {
        setValidationStatus('invalid');
        setSubmitError(`Character "${characterName}" not found in EVE Online`);
      }
    } catch (err: unknown) {
      setValidationStatus('invalid');
      setSubmitError(err instanceof Error ? err.message : 'Failed to validate character');
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (validationStatus !== 'valid') {
      setSubmitError('Please verify your character name first');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch('/api/public/fleet-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fleet_id: parseInt(fleetId),
          character_name: validatedName,
          role: selectedRole,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to sign up');
      }

      setSubmitSuccess(true);
      setCharacterName('');
      setValidationStatus('none');
      setValidatedName('');
      loadFleetData();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to sign up');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer maxWidth="4xl">
        <Card>
          <div className="text-center py-12 text-foreground-muted">Loading fleet...</div>
        </Card>
      </PageContainer>
    );
  }

  if (error || !fleet) {
    return (
      <PageContainer maxWidth="4xl">
        <Card>
          <div className="text-center py-8">
            <p className="text-error font-medium">Unable to load fleet</p>
            <p className="text-foreground-muted text-sm mt-2">{error || 'Fleet not found'}</p>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer maxWidth="4xl">
      <div className="space-y-6">
        {/* Fleet Info Header */}
        <Card>
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-foreground mb-2">
              {fleet.title || `${fleet.fleet_type_name} Fleet`}
            </h1>
            <p className="text-primary font-medium">{fleet.fleet_type_name}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2 text-foreground-muted">
              <Calendar size={16} className="text-primary" />
              <span>{formatFleetTime(fleet.scheduled_at)}</span>
            </div>
            <div className="flex items-center gap-2 text-foreground-muted">
              <Users size={16} className="text-primary" />
              <span>FC: {fleet.fc_name}</span>
            </div>
            {fleet.staging_system && (
              <div className="flex items-center gap-2 text-foreground-muted">
                <MapPin size={16} className="text-primary" />
                <span>{fleet.staging_system}</span>
              </div>
            )}
          </div>
        </Card>

        {/* Signup Form */}
        <Card>
          <h2 className="text-lg font-semibold text-foreground mb-4">Sign Up for a Role</h2>

          {fleet.status !== 'scheduled' && fleet.status !== 'in_progress' ? (
            <div className="text-center py-8">
              <XCircle size={48} className="mx-auto text-foreground-muted mb-4" />
              <p className="text-foreground font-medium">
                {fleet.status === 'cancelled' ? 'Fleet Cancelled' : 'Fleet Has Ended'}
              </p>
              <p className="text-foreground-muted text-sm mt-2">
                This fleet is no longer accepting signups.
              </p>
            </div>
          ) : submitSuccess ? (
            <div className="text-center py-8">
              <CheckCircle size={48} className="mx-auto text-success mb-4" />
              <p className="text-foreground font-medium">Successfully signed up!</p>
              <p className="text-foreground-muted text-sm mt-2">
                You have been added to the fleet as {selectedRole}
              </p>
              <Button variant="secondary" className="mt-4" onClick={() => setSubmitSuccess(false)}>
                Sign up another character
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {submitError && (
                <div className="p-3 bg-error/10 border border-error rounded-lg">
                  <p className="text-error text-sm">{submitError}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-foreground-muted mb-2">
                  Character Name
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="text"
                      value={characterName}
                      onChange={(e) => {
                        setCharacterName(e.target.value);
                        setValidationStatus('none');
                        setValidatedName('');
                      }}
                      placeholder="Your EVE character name"
                      className={
                        validationStatus === 'valid'
                          ? 'pr-10 border-success'
                          : validationStatus === 'invalid'
                            ? 'pr-10 border-error'
                            : ''
                      }
                    />
                    {validationStatus === 'valid' && (
                      <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-success" />
                    )}
                    {validationStatus === 'invalid' && (
                      <XCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-error" />
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleCheckESI}
                    isLoading={checking}
                    disabled={!characterName.trim() || checking}
                  >
                    Verify
                  </Button>
                </div>
                {validationStatus === 'valid' && (
                  <p className="mt-1 text-sm text-success">Verified: {validatedName}</p>
                )}
              </div>

              <Select
                label="Role"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as FleetRole)}
              >
                {FLEET_ROLES.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </Select>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={submitting}
                disabled={validationStatus !== 'valid' || submitting}
              >
                Sign Up
              </Button>
            </form>
          )}
        </Card>

        {/* Current Participants */}
        <Card>
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Signed Up ({participants.length})
          </h2>

          {participants.length > 0 ? (
            <div className="space-y-2">
              {participants.map((p) => (
                <div
                  key={p.id}
                  className="flex justify-between items-center py-2 px-3 bg-background-secondary rounded"
                >
                  <span className="text-foreground">{p.character_name}</span>
                  <span className="text-foreground-muted text-sm">{p.role || '-'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-foreground-muted text-center py-4">No one signed up yet</p>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}
