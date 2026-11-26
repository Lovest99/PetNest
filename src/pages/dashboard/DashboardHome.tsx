import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react';
import { Button, Card, ErrorState, Skeleton, StatusText } from '@/src/components/ui/primitives';
import { dashboardApi } from '@/src/lib/api';
import { formatDateShort, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

export function DashboardHomePage() {
  usePageMeta('Dashboard Overview | PetNest');
  const user = useAppStore((s) => s.user);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: () => dashboardApi.getOverview(),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-24 w-full" />)}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={(error as Error)?.message || 'Failed to load dashboard.'} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#05384B]">
            Welcome back, {user?.fullName.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-[#4F6572]">
            Roles: {user?.roles.map((r) => r.charAt(0).toUpperCase() + r.slice(1)).join(' · ')}
          </p>
        </div>
        <Button asChild variant="brand">
          <Link to="/dashboard/listings/new">Create new listing</Link>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Live listings', value: data.kpis.liveListings, link: '/dashboard/listings' },
          { label: 'Unread messages', value: data.kpis.unreadMessages, link: '/dashboard/inbox' },
          { label: 'Active applications', value: data.kpis.activeApplications, link: '/dashboard/applications' },
          { label: 'Listing views', value: data.kpis.totalViews, link: '/dashboard/listings' },
        ].map((kpi) => (
          <Link key={kpi.label} to={kpi.link}>
            <Card className="p-5 hover:border-[#EA580C] transition-colors">
              <p className="text-xs font-medium text-[#4F6572]">{kpi.label}</p>
              <p className="mt-2 font-mono-tabular text-3xl font-semibold text-[#05384B]">{kpi.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      {/* Tasks Requiring Attention */}
      {data.tasks.length > 0 && (
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold text-[#05384B] mb-3">Tasks requiring attention</h2>
          <div className="divide-y divide-[#E6ECEE]">
            {data.tasks.map((task) => (
              <div key={task.title} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-sm text-[#0B2532]">{task.title}</span>
                <Button asChild size="sm" variant="outline">
                  <Link to={task.link}>
                    {task.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Activity Chart & Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-6">
          <h2 className="font-display text-lg font-semibold text-[#05384B]">7-Day listing engagement</h2>
          <p className="text-xs text-[#4F6572] mt-0.5">Profile views across your active PetNest listings</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.activitySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#4F6572' }} />
                <YAxis tick={{ fontSize: 12, fill: '#4F6572' }} />
                <RechartsTooltip />
                <Area type="monotone" dataKey="views" stroke="#EA580C" fill="#FFF3E8" strokeWidth={2.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#05384B]">Verification</h2>
              <ShieldCheck className="h-4 w-4 text-[#157347]" />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-sm text-[#4F6572]">Status</span>
              <StatusText tone={data.verificationStatus === 'verified' ? 'emerald' : data.verificationStatus === 'pending' ? 'amber' : 'muted'}>
                {data.verificationStatus}
              </StatusText>
            </div>
            <Button asChild variant="outline" size="sm" className="mt-4 w-full">
              <Link to="/dashboard/verification">Manage verification</Link>
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#05384B]">Current plan</h2>
              <CreditCard className="h-4 w-4 text-[#0A5C75]" />
            </div>
            <p className="mt-2 font-semibold text-[#05384B]">{data.plan.name}</p>
            <p className="text-xs text-[#4F6572]">{data.plan.billingLabel}</p>
            <Button asChild variant="outline" size="sm" className="mt-4 w-full">
              <Link to="/dashboard/subscription">Manage subscription</Link>
            </Button>
          </Card>
        </div>
      </div>

      {/* Listing Status Overview & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#05384B] mb-4">Listing status overview</h2>
          <div className="space-y-3">
            {data.listingStatusBreakdown.map((item) => (
              <div key={item.label} className="flex items-center justify-between text-sm border-b border-[#F1F4F5] pb-2.5 last:border-0">
                <span className="text-[#244251]">{item.label}</span>
                <span className="font-mono-tabular font-semibold text-[#05384B]">{item.count}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-[#05384B]">Recent activity</h2>
            <Link to="/dashboard/notifications" className="text-xs font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline">
              View all
            </Link>
          </div>
          {data.recentActivity.length === 0 ? (
            <p className="text-sm text-[#4F6572]">No recent notifications yet.</p>
          ) : (
            <div className="space-y-3.5">
              {data.recentActivity.map((act) => (
                <div key={act.id} className="flex items-start gap-2.5 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-[#0A5C75] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-medium text-[#05384B] truncate">{act.title}</p>
                    <p className="text-xs text-[#4F6572]">{formatDateShort(act.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
