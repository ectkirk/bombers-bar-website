'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Pencil, Trash2, X, ChevronDown, ChevronRight } from 'lucide-react';
import { DoctrineModal } from './DoctrineModal';
import { DoctrineModal as DoctrineViewModal } from '@/components/public/DoctrineModal';
import Image from 'next/image';
import type { Doctrine } from '@/types';

interface DoctrineListProps {
  canManage: boolean;
  onReload: () => void;
}

export function DoctrineList({ canManage, onReload }: DoctrineListProps) {
  const [doctrines, setDoctrines] = useState<Doctrine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);

  const [viewDoctrine, setViewDoctrine] = useState<Doctrine | null>(null);
  const [editDoctrine, setEditDoctrine] = useState<Doctrine | null>(null);
  const [deleteDoctrine, setDeleteDoctrine] = useState<Doctrine | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  const loadDoctrines = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (includeInactive) {
        params.append('include_inactive', 'true');
      }

      const response = await fetch(`/api/admin/doctrines?${params}`);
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
  }, [includeInactive]);

  useEffect(() => {
    loadDoctrines();
  }, [loadDoctrines]);

  async function handleDelete() {
    if (!deleteDoctrine) return;

    setIsDeleting(true);

    try {
      const response = await fetch(`/api/admin/doctrines?id=${deleteDoctrine.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to delete doctrine');
      }

      setDeleteDoctrine(null);
      loadDoctrines();
      onReload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete doctrine');
    } finally {
      setIsDeleting(false);
    }
  }

  function handleEditSuccess() {
    setEditDoctrine(null);
    loadDoctrines();
    onReload();
  }

  function toggleGroup(groupName: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupName)) {
        next.delete(groupName);
      } else {
        next.add(groupName);
      }
      return next;
    });
  }

  const filteredDoctrines = doctrines.filter((doctrine) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      doctrine.name.toLowerCase().includes(query) ||
      doctrine.ship_name.toLowerCase().includes(query) ||
      doctrine.ship_group_name?.toLowerCase().includes(query)
    );
  });

  const groupedDoctrines: Record<string, Doctrine[]> = {};
  filteredDoctrines.forEach((doctrine) => {
    const groupName = doctrine.ship_group_name || 'Unknown';
    if (!groupedDoctrines[groupName]) {
      groupedDoctrines[groupName] = [];
    }
    groupedDoctrines[groupName].push(doctrine);
  });

  const sortedGroups = Object.entries(groupedDoctrines).sort(([a], [b]) => {
    if (a === 'Stealth Bomber') return -1;
    if (b === 'Stealth Bomber') return 1;
    return a.localeCompare(b);
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Input
            type="text"
            placeholder="Search doctrines by name or ship..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
          {searchQuery && (
            <button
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

      <ErrorAlert message={error} />

      {/* Doctrines List */}
      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            <p className="mt-4 text-foreground-muted">Loading doctrines...</p>
          </div>
        </div>
      ) : filteredDoctrines.length === 0 ? (
        <div className="flex items-center justify-center p-12">
          <div className="text-center">
            <p className="text-foreground-muted">
              {searchQuery ? 'No doctrines match your search' : 'No doctrines found'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedGroups.map(([groupName, doctrines]) => {
            const isExpanded = expandedGroups.has(groupName);

            return (
              <div key={groupName} className="bg-surface rounded-lg border border-border p-4">
                <button
                  type="button"
                  onClick={() => toggleGroup(groupName)}
                  className="w-full flex items-center gap-2 text-lg font-semibold text-primary mb-4 hover:text-primary-hover transition-colors"
                >
                  {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                  <span>
                    {groupName} ({doctrines.length})
                  </span>
                </button>
                {isExpanded && (
                  <div className="space-y-2">
                    {doctrines.map((doctrine) => (
                      <div
                        key={doctrine.id}
                        className="flex items-center gap-4 p-3 rounded-md bg-background hover:bg-surface-secondary transition-colors"
                      >
                        <Image
                          src={`https://images.evetech.net/types/${doctrine.ship_type_id}/icon?size=64`}
                          alt={doctrine.ship_name}
                          width={40}
                          height={40}
                          className="rounded"
                        />
                        <div className="flex-1">
                          <button
                            type="button"
                            onClick={() => setViewDoctrine(doctrine)}
                            className="text-left hover:text-primary transition-colors"
                          >
                            <div className="font-medium text-foreground">{doctrine.name}</div>
                            <div className="text-sm text-foreground-muted">
                              {doctrine.ship_name}
                            </div>
                          </button>
                        </div>
                        {!doctrine.is_active && (
                          <Badge
                            variant="default"
                            className="bg-foreground-muted/20 text-foreground-muted"
                          >
                            Inactive
                          </Badge>
                        )}
                        {canManage && (
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditDoctrine(doctrine)}
                            >
                              <Pencil size={14} />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteDoctrine(doctrine)}
                              className="text-error hover:text-error hover:bg-error/10"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* View Doctrine Modal */}
      {viewDoctrine && (
        <DoctrineViewModal
          doctrine={viewDoctrine}
          isOpen={!!viewDoctrine}
          onClose={() => setViewDoctrine(null)}
        />
      )}

      {/* Edit Doctrine Modal */}
      {canManage && editDoctrine && (
        <DoctrineModal
          isOpen={!!editDoctrine}
          onClose={() => setEditDoctrine(null)}
          onSuccess={handleEditSuccess}
          doctrine={editDoctrine}
        />
      )}

      {/* Delete Confirmation Modal */}
      {canManage && (
        <ConfirmModal
          isOpen={!!deleteDoctrine}
          onClose={() => setDeleteDoctrine(null)}
          onConfirm={handleDelete}
          title="Delete Doctrine"
          message={
            deleteDoctrine
              ? `Are you sure you want to delete "${deleteDoctrine.name}"? This will remove it from all fleet types. This action cannot be undone.`
              : ''
          }
          confirmText="Delete"
          confirmVariant="danger"
          isLoading={isDeleting}
        />
      )}
    </div>
  );
}
