'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { SRPTable } from '@/components/srp/SRPTable';
import { SRPFilters } from '@/components/srp/SRPFilters';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import type { SRPStatus } from '@/types';

function SRPContent() {
  usePageTitle('Ship Replacement Program');
  const { hasRole } = useAuth();
  const searchParams = useSearchParams();
  const idFromUrl = searchParams.get('id');

  const [statusFilter, setStatusFilter] = useState<SRPStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState(idFromUrl || '');
  const [currentPage, setCurrentPage] = useState(1);

  const isAdmin = hasRole(['admin', 'Council', 'OBomberCare']);

  return (
    <PageContainer>
      <PageHeader
        title="Ship Replacement Program"
        description="View and manage SRP requests for fleet losses"
      />

      {/* Filters */}
      <div className="mb-6">
        <SRPFilters
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
        />
      </div>

      {/* SRP Table */}
      <Card variant="bordered" padding="none">
        <SRPTable
          statusFilter={statusFilter}
          searchQuery={searchQuery}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          isAdmin={isAdmin}
        />
      </Card>
    </PageContainer>
  );
}

export default function SRPPage() {
  return (
    <RequireAuth requireFCRole>
      <Suspense
        fallback={
          <PageContainer>
            <div className="flex items-center justify-center p-12">
              <Spinner message="Loading..." />
            </div>
          </PageContainer>
        }
      >
        <SRPContent />
      </Suspense>
    </RequireAuth>
  );
}
