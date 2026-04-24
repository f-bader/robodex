import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';
import { dashboardApi, contactApi, tagApi, attributeApi, eventApi, settingsApi, insightsApi } from '@/lib/api';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  PeopleIcon, TagIcon, EventIcon, NoteIcon, SparklesIcon,
} from '@/components/ui/icons';
import type { ContactWithRelations, EventWithContacts, InsightPeriod, InsightSummary } from '@robodex/shared';

// --- Theme colors pulled from the MD3 palette ---
const CHART_COLORS = [
  'var(--color-primary)',
  'var(--color-tertiary)',
  'var(--color-secondary)',
  'var(--color-primary-light)',
  'var(--color-primary-dark)',
  'var(--color-error)',
];

const PIE_COLORS = [
  '#7c3aed', '#db2777', '#6d28d9', '#a855f7',
  '#c084fc', '#e879f9', '#818cf8', '#f472b6',
  '#a78bfa', '#f0abfc',
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// --- Helper: custom tooltip ---
function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-inverse-surface text-inverse-on-surface px-3 py-2 rounded-[var(--radius-sm)] text-sm shadow-[var(--shadow-elevation-2)]">
      <p className="font-medium">{label}</p>
      {payload.map((entry, i) => (
        <p key={i}>{entry.name ? `${entry.name}: ` : ''}{entry.value}</p>
      ))}
    </div>
  );
}

// --- Data processing helpers ---

function computeGrowthData(contacts: ContactWithRelations[]) {
  if (!contacts.length) return [];
  const sorted = [...contacts].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  const first = new Date(sorted[0].created_at);
  const now = new Date();
  const months: { label: string; count: number }[] = [];

  const d = new Date(first.getFullYear(), first.getMonth(), 1);
  while (d <= now) {
    months.push({
      label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`,
      count: 0,
    });
    d.setMonth(d.getMonth() + 1);
  }

  let cumulative = 0;
  let monthIdx = 0;
  for (const contact of sorted) {
    const cd = new Date(contact.created_at);
    const key = `${MONTH_NAMES[cd.getMonth()]} ${cd.getFullYear().toString().slice(2)}`;
    while (monthIdx < months.length && months[monthIdx].label !== key) {
      months[monthIdx].count = cumulative;
      monthIdx++;
    }
    cumulative++;
    if (monthIdx < months.length) {
      months[monthIdx].count = cumulative;
    }
  }
  // Fill remaining months with final cumulative
  for (let i = monthIdx + 1; i < months.length; i++) {
    months[i].count = cumulative;
  }

  return months;
}

function computeCompanyData(contacts: ContactWithRelations[]) {
  const counts: Record<string, number> = {};
  for (const c of contacts) {
    const company = c.company?.trim() || 'No company';
    counts[company] = (counts[company] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, value]) => ({ name, value }));
}

function computeBirthdayData(contacts: ContactWithRelations[]) {
  const months = MONTH_NAMES.map(m => ({ month: m, count: 0 }));
  for (const c of contacts) {
    if (c.birthday) {
      const d = new Date(c.birthday);
      if (!isNaN(d.getTime())) {
        months[d.getMonth()].count++;
      }
    }
  }
  return months;
}

function computeEventsTimeline(events: EventWithContacts[]) {
  const counts: Record<string, number> = {};
  for (const e of events) {
    if (e.event_date) {
      const d = new Date(e.event_date);
      if (!isNaN(d.getTime())) {
        const key = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`;
        counts[key] = (counts[key] || 0) + 1;
      }
    }
  }
  // Sort chronologically
  const entries = Object.entries(counts).sort((a, b) => {
    const parseKey = (k: string) => {
      const [mon, yr] = k.split(' ');
      return new Date(2000 + parseInt(yr), MONTH_NAMES.indexOf(mon)).getTime();
    };
    return parseKey(a[0]) - parseKey(b[0]);
  });
  return entries.map(([month, count]) => ({ month, count }));
}

function computeSocialData(contacts: ContactWithRelations[]) {
  const fields = [
    { key: 'email' as const, label: 'Email' },
    { key: 'linkedin' as const, label: 'LinkedIn' },
    { key: 'twitter' as const, label: 'Twitter / X' },
    { key: 'bsky' as const, label: 'Bluesky' },
    { key: 'mastodon' as const, label: 'Mastodon' },
    { key: 'microsoft_mvp_profile' as const, label: 'Microsoft MVP' },
  ];
  return fields.map(({ key, label }) => ({
    platform: label,
    count: contacts.filter(c => c[key]?.trim()).length,
  }));
}

function computeFrequencyData(contacts: ContactWithRelations[]) {
  const buckets: Record<string, number> = {
    'No reminder': 0,
    'Weekly (7d)': 0,
    'Bi-weekly (14d)': 0,
    'Monthly (30d)': 0,
    'Quarterly (90d)': 0,
    'Other': 0,
  };
  for (const c of contacts) {
    const f = c.contact_frequency;
    if (!f) {
      buckets['No reminder']++;
    } else if (f <= 7) {
      buckets['Weekly (7d)']++;
    } else if (f <= 14) {
      buckets['Bi-weekly (14d)']++;
    } else if (f <= 30) {
      buckets['Monthly (30d)']++;
    } else if (f <= 90) {
      buckets['Quarterly (90d)']++;
    } else {
      buckets['Other']++;
    }
  }
  return Object.entries(buckets)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }));
}

// --- Stat card component ---

function StatCard({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: number | string;
  color: string;
}) {
  return (
    <Card variant="outlined" className="flex items-center gap-4 p-4">
      <div className={`flex items-center justify-center w-12 h-12 rounded-full ${color}`}>
        <Icon size={22} />
      </div>
      <div>
        <p className="text-2xl font-semibold text-on-surface">{value}</p>
        <p className="text-sm text-on-surface-variant">{label}</p>
      </div>
    </Card>
  );
}

// --- Section wrapper ---

function Section({ title, description, children }: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card variant="outlined">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && (
          <p className="text-sm text-on-surface-variant">{description}</p>
        )}
      </CardHeader>
      <CardContent>
        {children}
      </CardContent>
    </Card>
  );
}

// --- Empty chart placeholder ---

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-48 text-on-surface-variant text-sm">
      {message}
    </div>
  );
}

// --- Custom pie label ---

function renderPieLabel({ name, percent }: { name?: string; percent?: number }) {
  if (!percent || percent < 0.05) return null;
  return `${name ?? ''} (${(percent * 100).toFixed(0)}%)`;
}

// --- Main component ---

export default function InsightsPage() {
  const { data: dashboard, isLoading: loadingDashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.get(),
  });

  const { data: contacts, isLoading: loadingContacts } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => contactApi.getAll(),
  });

  const { data: tags, isLoading: loadingTags } = useQuery({
    queryKey: ['tags'],
    queryFn: () => tagApi.getAll(),
  });

  const { data: attributes, isLoading: loadingAttributes } = useQuery({
    queryKey: ['attributes'],
    queryFn: () => attributeApi.getAll(),
  });

  const { data: events, isLoading: loadingEvents } = useQuery({
    queryKey: ['events'],
    queryFn: () => eventApi.getAll(),
  });

  const isLoading = loadingDashboard || loadingContacts || loadingTags || loadingAttributes || loadingEvents;

  // Memoized computed data
  const growthData = useMemo(() => contacts ? computeGrowthData(contacts) : [], [contacts]);
  const topTags = useMemo(() => {
    if (!tags) return [];
    return [...tags]
      .sort((a, b) => (b.usage_count ?? 0) - (a.usage_count ?? 0))
      .slice(0, 12)
      .map(t => ({ name: t.name, count: t.usage_count ?? 0 }));
  }, [tags]);
  const topAttributes = useMemo(() => {
    if (!attributes) return [];
    return [...attributes]
      .sort((a, b) => (b.usage_count ?? 0) - (a.usage_count ?? 0))
      .slice(0, 12)
      .map(a => ({ name: a.name, count: a.usage_count ?? 0 }));
  }, [attributes]);
  const companyData = useMemo(() => contacts ? computeCompanyData(contacts) : [], [contacts]);
  const birthdayData = useMemo(() => contacts ? computeBirthdayData(contacts) : [], [contacts]);
  const eventsTimeline = useMemo(() => events ? computeEventsTimeline(events) : [], [events]);
  const socialData = useMemo(() => contacts ? computeSocialData(contacts) : [], [contacts]);
  const frequencyData = useMemo(() => contacts ? computeFrequencyData(contacts) : [], [contacts]);

  const stats = dashboard?.statistics;

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const hasLlm = !!settings?.llm_provider;

  return (
    <Layout>
      <AppBar title="Insights" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Section 1: Overview stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <StatCard
                icon={PeopleIcon}
                label="Contacts"
                value={stats?.totalContacts ?? 0}
                color="bg-primary-container text-on-primary-container"
              />
              <StatCard
                icon={TagIcon}
                label="Tags"
                value={stats?.totalTags ?? 0}
                color="bg-secondary-container text-on-secondary-container"
              />
              <StatCard
                icon={EventIcon}
                label="Events"
                value={stats?.totalEvents ?? 0}
                color="bg-tertiary-container text-on-primary-container"
              />
              <StatCard
                icon={NoteIcon}
                label="Notes"
                value={stats?.totalNotes ?? 0}
                color="bg-primary-container text-on-primary-container"
              />
            </div>

            {/* AI Network Insights (only when LLM configured) */}
            {hasLlm && <NetworkSummary />}

            {/* Section 2: Contact Growth Over Time */}
            <Section
              title="Contact Growth"
              description="Cumulative contacts added over time"
            >
              {growthData.length > 1 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={growthData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <defs>
                      <linearGradient id="growthGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--color-outline-variant)' }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Contacts"
                      stroke="var(--color-primary)"
                      strokeWidth={2}
                      fill="url(#growthGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart message="Not enough data to show growth over time" />
              )}
            </Section>

            {/* Section 3 + 4: Tags and Attributes side by side */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Tags */}
              <Section
                title="Top Tags"
                description={`${tags?.length ?? 0} tags total`}
              >
                {topTags.length > 0 ? (
                  <ResponsiveContainer width="100%" height={Math.max(200, topTags.length * 36)}>
                    <BarChart data={topTags} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        dataKey="name"
                        type="category"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        width={100}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Contacts" fill={CHART_COLORS[0]} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="No tags created yet" />
                )}
              </Section>

              {/* Top Attributes */}
              <Section
                title="Top Attributes"
                description={`${attributes?.length ?? 0} attributes total`}
              >
                {topAttributes.length > 0 ? (
                  <ResponsiveContainer width="100%" height={Math.max(200, topAttributes.length * 36)}>
                    <BarChart data={topAttributes} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        dataKey="name"
                        type="category"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        width={100}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Contacts" fill={CHART_COLORS[1]} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="No attributes created yet" />
                )}
              </Section>
            </div>

            {/* Section 5 + 6: Company distribution and Birthday distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Contacts by Company */}
              <Section
                title="Contacts by Company"
                description="Top 10 companies in your network"
              >
                {companyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={companyData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        innerRadius={50}
                        paddingAngle={2}
                        dataKey="value"
                        label={renderPieLabel}
                        labelLine={{ stroke: 'var(--color-outline-variant)' }}
                      >
                        {companyData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [`${value} contacts`, String(name)]}
                        contentStyle={{
                          backgroundColor: 'var(--color-inverse-surface)',
                          color: 'var(--color-inverse-on-surface)',
                          border: 'none',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '14px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="No company data available" />
                )}
              </Section>

              {/* Birthday Distribution */}
              <Section
                title="Birthday Distribution"
                description="Contacts by birth month"
              >
                {birthdayData.some(d => d.count > 0) ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={birthdayData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={{ stroke: 'var(--color-outline-variant)' }}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Birthdays" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="No birthday data available" />
                )}
              </Section>
            </div>

            {/* Section 7: Events Timeline */}
            <Section
              title="Events Over Time"
              description="Number of events per month"
            >
              {eventsTimeline.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={eventsTimeline} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--color-outline-variant)' }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Events" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart message="No events with dates found" />
              )}
            </Section>

            {/* Section 8 + 9: Social media coverage and Contact frequency */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Social Media Coverage */}
              <Section
                title="Social Media Coverage"
                description="How many contacts have each platform filled in"
              >
                {socialData.some(d => d.count > 0) ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={socialData} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        dataKey="platform"
                        type="category"
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        width={90}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Contacts" radius={[0, 4, 4, 0]}>
                        {socialData.map((_, index) => (
                          <Cell key={`social-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="No social media data available" />
                )}
              </Section>

              {/* Contact Frequency Distribution */}
              <Section
                title="Reconnect Frequency"
                description="How often you aim to stay in touch"
              >
                {frequencyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={frequencyData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-outline-variant)" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={{ stroke: 'var(--color-outline-variant)' }}
                        interval={0}
                        angle={-20}
                        textAnchor="end"
                        height={50}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="value" name="Contacts" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="No contact frequency data available" />
                )}
              </Section>
            </div>

            {/* Fun facts footer */}
            {contacts && contacts.length > 0 && (
              <FunFacts contacts={contacts} events={events ?? []} tags={tags ?? []} />
            )}
          </div>
        )}
      </main>
    </Layout>
  );
}

// --- Network Summary component (AI-generated insight summaries) ---

const PERIOD_TABS: { period: InsightPeriod; label: string }[] = [
  { period: '30d', label: '30 Days' },
  { period: '3m', label: '3 Months' },
  { period: '6m', label: '6 Months' },
  { period: '12m', label: '12 Months' },
];

function NetworkSummary() {
  const [activePeriod, setActivePeriod] = useState<InsightPeriod>('30d');
  const queryClient = useQueryClient();

  const { data: summaries, isLoading: loadingSummaries } = useQuery({
    queryKey: ['insight-summaries'],
    queryFn: () => insightsApi.getSummaries(),
  });

  const regenerateMutation = useMutation({
    mutationFn: (period: InsightPeriod) => insightsApi.regenerateSummary(period),
    onSuccess: (newSummary: InsightSummary) => {
      // Update the cached summaries list
      queryClient.setQueryData<InsightSummary[]>(['insight-summaries'], (old) => {
        if (!old) return [newSummary];
        const filtered = old.filter((s) => s.period !== newSummary.period);
        return [...filtered, newSummary];
      });
    },
  });

  const activeSummary = summaries?.find((s) => s.period === activePeriod);
  const isRegenerating = regenerateMutation.isPending;

  return (
    <Card variant="filled">
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2">
            <SparklesIcon size={18} />
            Network Insights
          </CardTitle>
          {activeSummary ? (
            <Button
              variant="tonal"
              onClick={() => regenerateMutation.mutate(activePeriod)}
              disabled={isRegenerating}
            >
              {isRegenerating ? 'Regenerating...' : 'Regenerate'}
            </Button>
          ) : (
            <Button
              variant="tonal"
              onClick={() => regenerateMutation.mutate(activePeriod)}
              disabled={isRegenerating}
            >
              {isRegenerating ? 'Generating...' : 'Generate'}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Period tabs */}
        <div className="flex gap-1 mb-4 p-1 bg-surface-container rounded-[var(--radius-md)]">
          {PERIOD_TABS.map(({ period, label }) => {
            const isActive = period === activePeriod;
            const hasSummary = summaries?.some((s) => s.period === period);
            return (
              <button
                key={period}
                onClick={() => setActivePeriod(period)}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-[var(--radius-sm)] transition-colors relative ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                {label}
                {hasSummary && !isActive && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>

        {/* Summary content */}
        {loadingSummaries ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : isRegenerating ? (
          <div className="flex items-center justify-center gap-3 py-8 text-on-surface-variant">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-sm">Analyzing your network activity...</span>
          </div>
        ) : activeSummary ? (
          <div>
            <p className="text-sm text-on-surface leading-relaxed">{activeSummary.summary}</p>
            <p className="text-xs text-on-surface-variant/60 mt-3 flex items-center gap-1">
              <SparklesIcon size={12} />
              Generated {new Date(activeSummary.generated_at).toLocaleDateString()}
            </p>
          </div>
        ) : (
          <div className="text-center py-6 text-on-surface-variant">
            <p className="text-sm">No summary generated yet for this period.</p>
            <p className="text-xs mt-1">Click "Generate" to create an AI-powered summary of your network activity.</p>
          </div>
        )}

        {regenerateMutation.isError && (
          <p className="text-sm text-error mt-3">
            {regenerateMutation.error instanceof Error
              ? regenerateMutation.error.message
              : 'Failed to generate summary'}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// --- Fun facts component ---

function FunFacts({
  contacts,
  events,
  tags,
}: {
  contacts: ContactWithRelations[];
  events: EventWithContacts[];
  tags: { name: string; usage_count?: number }[];
}) {
  const [aiFacts, setAiFacts] = useState<string[] | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const hasLlm = !!settings?.llm_provider;

  const generateMutation = useMutation({
    mutationFn: () => dashboardApi.generateFunFacts(),
    onSuccess: (data) => {
      setAiFacts(data.facts);
      setAiError(null);
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Failed to generate fun facts';
      setAiError(message);
    },
  });

  // Client-computed fallback facts
  const clientFacts = useMemo(() => {
    const result: string[] = [];

    // Most connected contact (most tags + attributes + events)
    const richest = [...contacts].sort((a, b) => {
      const scoreA = (a.tags?.length ?? 0) + (a.attributes?.length ?? 0) + (a.notes_count ?? 0);
      const scoreB = (b.tags?.length ?? 0) + (b.attributes?.length ?? 0) + (b.notes_count ?? 0);
      return scoreB - scoreA;
    })[0];
    if (richest) {
      const name = [richest.firstname, richest.lastname].filter(Boolean).join(' ');
      const score = (richest.tags?.length ?? 0) + (richest.attributes?.length ?? 0) + (richest.notes_count ?? 0);
      if (score > 0) {
        result.push(`Your most detailed contact is ${name} with ${richest.tags?.length ?? 0} tags, ${richest.attributes?.length ?? 0} attributes, and ${richest.notes_count ?? 0} notes.`);
      }
    }

    // Most popular tag
    const topTag = [...tags].sort((a, b) => (b.usage_count ?? 0) - (a.usage_count ?? 0))[0];
    if (topTag && (topTag.usage_count ?? 0) > 0) {
      result.push(`Your most popular tag is "${topTag.name}" used on ${topTag.usage_count} contacts.`);
    }

    // Biggest event
    const bigEvent = [...events].sort((a, b) => (b.contacts?.length ?? 0) - (a.contacts?.length ?? 0))[0];
    if (bigEvent && (bigEvent.contacts?.length ?? 0) > 1) {
      result.push(`Your largest event is "${bigEvent.name}" with ${bigEvent.contacts?.length} participants.`);
    }

    // Contacts with birthdays percentage
    const withBirthday = contacts.filter(c => c.birthday).length;
    if (withBirthday > 0) {
      const pct = ((withBirthday / contacts.length) * 100).toFixed(0);
      result.push(`${pct}% of your contacts have a birthday on file (${withBirthday} of ${contacts.length}).`);
    }

    // Average notes per contact
    const totalNotes = contacts.reduce((sum, c) => sum + (c.notes_count ?? 0), 0);
    if (totalNotes > 0) {
      const avg = (totalNotes / contacts.length).toFixed(1);
      result.push(`You have ${totalNotes} notes across all contacts (avg ${avg} per contact).`);
    }

    return result;
  }, [contacts, events, tags]);

  const displayFacts = aiFacts ?? clientFacts;
  if (displayFacts.length === 0 && !hasLlm) return null;

  return (
    <Card variant="filled">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {aiFacts ? <SparklesIcon size={18} /> : null}
            Fun Facts
          </CardTitle>
          {hasLlm && !aiFacts && (
            <Button
              variant="tonal"
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending}
            >
              {generateMutation.isPending ? 'Generating...' : 'Generate with AI'}
            </Button>
          )}
          {aiFacts && (
            <button
              onClick={() => { setAiFacts(null); setAiError(null); }}
              className="text-xs text-on-surface-variant hover:text-on-surface transition-colors"
            >
              Show basic facts
            </button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {aiError && (
          <p className="text-sm text-error mb-3">{aiError}</p>
        )}
        <ul className="space-y-2">
          {displayFacts.map((fact, i) => (
            <li key={i} className="text-sm text-on-surface-variant flex items-start gap-2">
              {aiFacts ? (
                <SparklesIcon size={14} className="text-primary mt-0.5 shrink-0" />
              ) : (
                <span className="text-primary font-bold mt-0.5">*</span>
              )}
              <span>{fact}</span>
            </li>
          ))}
        </ul>
        {aiFacts && (
          <p className="text-xs text-on-surface-variant/60 mt-3 flex items-center gap-1">
            <SparklesIcon size={12} />
            Generated by AI
          </p>
        )}
      </CardContent>
    </Card>
  );
}
