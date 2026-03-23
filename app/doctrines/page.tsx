'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Spinner } from '@/components/ui/Spinner';
import { Plus, X } from 'lucide-react';
import { FleetTypeCard } from '@/components/doctrines/FleetTypeCard';
import { FleetTypeModal } from '@/components/doctrines/FleetTypeModal';
import { AddDoctrineModal } from '@/components/doctrines/AddDoctrineModal';
import { DoctrineList } from '@/components/doctrines/DoctrineList';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import type { FleetType } from '@/types';

type ViewMode = 'fleet-types' | 'doctrines';

export default function DoctrinesPage() {
  usePageTitle('Doctrines');

  const { hasRole } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('fleet-types');
  const [fleetTypes, setFleetTypes] = useState<FleetType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [expandedFleetTypeIds, setExpandedFleetTypeIds] = useState<Set<number>>(new Set());
  const [isFleetTypeModalOpen, setIsFleetTypeModalOpen] = useState(false);
  const [selectedFleetType, setSelectedFleetType] = useState<FleetType | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [fleetTypeToDelete, setFleetTypeToDelete] = useState<{
    id: number;
    name: string;
    doctrineCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddDoctrineModalOpen, setIsAddDoctrineModalOpen] = useState(false);

  const canManage = hasRole(['admin', 'Council']);

  const toggleFleetTypeExpanded = (fleetTypeId: number) => {
    setExpandedFleetTypeIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(fleetTypeId)) {
        newSet.delete(fleetTypeId);
      } else {
        newSet.add(fleetTypeId);
      }
      return newSet;
    });
  };

  const loadFleetTypes = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (includeInactive) {
        params.append('include_inactive', 'true');
      }

      const response = await fetch(`/api/admin/fleet-types?${params}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to load fleet types');
      }

      setFleetTypes(data.fleet_types);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load fleet types');
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    loadFleetTypes();
  }, [loadFleetTypes]);

  function openAddFleetTypeModal() {
    setSelectedFleetType(null);
    setIsFleetTypeModalOpen(true);
  }

  function openEditFleetTypeModal(fleetType: FleetType) {
    setSelectedFleetType(fleetType);
    setIsFleetTypeModalOpen(true);
  }

  function closeFleetTypeModal() {
    setIsFleetTypeModalOpen(false);
    setSelectedFleetType(null);
  }

  function handleFleetTypeModalSuccess() {
    loadFleetTypes();
  }

  function openDeleteModal(id: number, name: string, doctrineCount: number) {
    setFleetTypeToDelete({ id, name, doctrineCount });
    setIsDeleteModalOpen(true);
  }

  async function handleDeleteConfirm() {
    if (!fleetTypeToDelete) return;

    setIsDeleting(true);

    try {
      const response = await fetch(`/api/admin/fleet-types?id=${fleetTypeToDelete.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to delete fleet type');
      }

      setIsDeleteModalOpen(false);
      setFleetTypeToDelete(null);
      loadFleetTypes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete fleet type');
    } finally {
      setIsDeleting(false);
    }
  }

  const filteredFleetTypes = fleetTypes
    .filter((ft) => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return ft.name.toLowerCase().includes(query) || ft.description?.toLowerCase().includes(query);
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <RequireAuth requireFCRole>
      <PageContainer>
        <PageHeader
          title="Doctrines"
          description="Manage fleet types and ship fittings (doctrines)"
          actions={
            canManage && (
              <div className="flex gap-2">
                <Button onClick={() => setIsAddDoctrineModalOpen(true)}>
                  <Plus size={16} className="mr-2" />
                  Add Doctrine
                </Button>
                {viewMode === 'fleet-types' && (
                  <Button onClick={openAddFleetTypeModal} variant="outline">
                    <Plus size={16} className="mr-2" />
                    Add Fleet Type
                  </Button>
                )}
              </div>
            )
          }
        />

        {/* View Mode Tabs */}
        <div className="flex border-b border-border mb-6">
          <button
            type="button"
            onClick={() => setViewMode('fleet-types')}
            className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
              viewMode === 'fleet-types'
                ? 'border-primary text-primary'
                : 'border-transparent text-foreground-muted hover:text-foreground'
            }`}
          >
            Fleet Types
          </button>
          <button
            type="button"
            onClick={() => setViewMode('doctrines')}
            className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
              viewMode === 'doctrines'
                ? 'border-primary text-primary'
                : 'border-transparent text-foreground-muted hover:text-foreground'
            }`}
          >
            All Doctrines
          </button>
        </div>

        {/* Fleet Types View */}
        {viewMode === 'fleet-types' && (
          <>
            {/* Filters */}
            <div className="mb-6 flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1 max-w-md">
                <Input
                  type="text"
                  placeholder="Search fleet types..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-10"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-muted hover:text-foreground transition-colors"
                    aria-label="Clear search"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>

              <Select
                value={includeInactive ? 'true' : 'false'}
                onChange={(e) => setIncludeInactive(e.target.value === 'true')}
                className="w-auto"
                fullWidth={false}
              >
                <option value="false">Active Only</option>
                <option value="true">Include Inactive</option>
              </Select>
            </div>

            <ErrorAlert message={error} className="mb-6" />

            {/* Fleet Types List */}
            {loading ? (
              <div className="flex items-center justify-center p-12">
                <Spinner message="Loading fleet types..." />
              </div>
            ) : filteredFleetTypes.length === 0 ? (
              <div className="flex items-center justify-center p-12">
                <div className="text-center">
                  <p className="text-foreground-muted mb-4">
                    {searchQuery ? 'No fleet types match your search' : 'No fleet types found'}
                  </p>
                  {canManage && !searchQuery && (
                    <Button onClick={openAddFleetTypeModal}>
                      <Plus size={16} className="mr-2" />
                      Add Fleet Type
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredFleetTypes.map((fleetType) => (
                  <FleetTypeCard
                    key={fleetType.id}
                    fleetType={fleetType}
                    canManage={canManage}
                    onEdit={() => openEditFleetTypeModal(fleetType)}
                    onDelete={() =>
                      openDeleteModal(fleetType.id, fleetType.name, fleetType.doctrine_count || 0)
                    }
                    onReload={loadFleetTypes}
                    isExpanded={expandedFleetTypeIds.has(fleetType.id)}
                    onToggleExpanded={() => toggleFleetTypeExpanded(fleetType.id)}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* All Doctrines View */}
        {viewMode === 'doctrines' && (
          <DoctrineList canManage={canManage} onReload={loadFleetTypes} />
        )}

        {/* Fleet Type Modal */}
        <FleetTypeModal
          isOpen={isFleetTypeModalOpen}
          onClose={closeFleetTypeModal}
          onSuccess={handleFleetTypeModalSuccess}
          fleetType={selectedFleetType}
        />

        {/* Add Doctrine Modal */}
        <AddDoctrineModal
          isOpen={isAddDoctrineModalOpen}
          onClose={() => setIsAddDoctrineModalOpen(false)}
          onSuccess={() => {
            setIsAddDoctrineModalOpen(false);
            loadFleetTypes();
          }}
        />

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={() => {
            setIsDeleteModalOpen(false);
            setFleetTypeToDelete(null);
          }}
          onConfirm={handleDeleteConfirm}
          title="Delete Fleet Type"
          message={
            fleetTypeToDelete
              ? fleetTypeToDelete.doctrineCount > 0
                ? `Are you sure you want to delete "${fleetTypeToDelete.name}" and its ${fleetTypeToDelete.doctrineCount} doctrine(s)? This action cannot be undone.`
                : `Are you sure you want to delete "${fleetTypeToDelete.name}"? This action cannot be undone.`
              : ''
          }
          confirmText="Delete"
          confirmVariant="danger"
          isLoading={isDeleting}
        />
      </PageContainer>
    </RequireAuth>
  );
}
