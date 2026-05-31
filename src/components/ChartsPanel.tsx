'use client';

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
} from 'recharts';

interface ChartsPanelProps {
  zoneAverages: Array<{ zone: string; average: number }>;
  topBottomStates: Array<{ state: string; value: number; rank: number }>;
  stateTrend: Array<{ year: number; value: number }>;
  indicator: string;
  selectedState: string | null;
  year: number;
}

const ZONE_COLORS: Record<string, string> = {
  'South West': '#16a34a',
  'South East': '#15803d',
  'South South': '#166534',
  'North Central': '#ca8a04',
  'North West': '#dc2626',
  'North East': '#991b1b',
};

const TREND_COLOR = '#059669';

export default function ChartsPanel({
  zoneAverages,
  topBottomStates,
  stateTrend,
  indicator,
  selectedState,
  year,
}: ChartsPanelProps) {
  // Truncate long indicator names for display
  const shortIndicator = indicator.length > 25 ? indicator.substring(0, 23) + '…' : indicator;
  const titleIndicator = indicator.length > 18 ? indicator.substring(0, 16) + '…' : indicator;

  return (
    <div className="space-y-4">
      {/* Zone Comparison Bar Chart */}
      <div className="bg-white rounded-lg border border-gray-200 p-3 sm:p-4" role="img" aria-label={`Zone comparison chart for ${indicator} in ${year}`}>
        <h3 className="text-xs sm:text-sm font-semibold text-gray-700 mb-3 truncate">
          Zone Comparison — {shortIndicator} ({year})
        </h3>
        <div style={{ width: '100%', minHeight: 200, height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={zoneAverages} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="zone"
                tick={{ fontSize: 10 }}
                tickFormatter={(v: string) => v.replace(' ', '\n')}
                height={45}
                interval={0}
              />
              <YAxis tick={{ fontSize: 10 }} width={40} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255,255,255,0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '11px',
                  maxWidth: '90vw',
                }}
                wrapperStyle={{ maxWidth: '280px' }}
              />
              <Bar dataKey="average" radius={[4, 4, 0, 0]} name={titleIndicator}>
                {zoneAverages.map((entry) => (
                  <Cell
                    key={entry.zone}
                    fill={ZONE_COLORS[entry.zone] || '#6b7280'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top/Bottom 5 States */}
      <div className="bg-white rounded-lg border border-gray-200 p-3 sm:p-4" role="img" aria-label={`Top and bottom 5 states for ${indicator} in ${year}`}>
        <h3 className="text-xs sm:text-sm font-semibold text-gray-700 mb-3 truncate">
          Top &amp; Bottom 5 — {shortIndicator} ({year})
        </h3>
        <div style={{ width: '100%', minHeight: 240, height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topBottomStates}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" tick={{ fontSize: 10 }} width={40} />
              <YAxis
                type="category"
                dataKey="state"
                tick={{ fontSize: 10 }}
                width={80}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255,255,255,0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '11px',
                  maxWidth: '90vw',
                }}
                wrapperStyle={{ maxWidth: '280px' }}
              />
              <Bar dataKey="value" radius={[0, 4, 4, 0]} name={titleIndicator}>
                {topBottomStates.map((entry) => (
                  <Cell
                    key={entry.state}
                    fill={entry.rank <= 5 ? '#16a34a' : '#dc2626'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* State Trend Line Chart */}
      <div className="bg-white rounded-lg border border-gray-200 p-3 sm:p-4" role="img" aria-label={`Trend chart for ${indicator} ${selectedState ? `in ${selectedState}` : '(national average)'}`}>
        <h3 className="text-xs sm:text-sm font-semibold text-gray-700 mb-3 truncate">
          Trend — {shortIndicator}
          {selectedState ? ` in ${selectedState}` : ' (National Avg)'}
        </h3>
        <div style={{ width: '100%', minHeight: 180, height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stateTrend} margin={{ top: 5, right: 15, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="year" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 10 }} width={40} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255,255,255,0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '11px',
                  maxWidth: '90vw',
                }}
                wrapperStyle={{ maxWidth: '280px' }}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', maxWidth: '90vw' }}
              />
              {stateTrend.length > 0 && stateTrend[0].value !== undefined && (
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={TREND_COLOR}
                  strokeWidth={2.5}
                  dot={{ fill: TREND_COLOR, r: 4 }}
                  activeDot={{ r: 6 }}
                  name={titleIndicator}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
