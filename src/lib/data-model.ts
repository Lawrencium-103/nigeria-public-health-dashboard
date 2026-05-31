import nigeriaData from '@/data/nigeria_health_data.json';

export interface HealthRecord {
  state: string;
  zone: string;
  year: number;
  category: string;
  indicator: string;
  value: number;
  unit: string;
}

export interface RankedState {
  state: string;
  zone: string;
  value: number;
  rank: number;
}

export interface ZoneAverage {
  zone: string;
  average: number;
  count: number;
}

export interface TrendPoint {
  year: number;
  value: number;
}

export interface QueryResult {
  type: 'value' | 'ranking' | 'trend' | 'zone_comparison' | 'national_average' | 'general';
  title: string;
  summary: string;
  data?: unknown;
}

const data: HealthRecord[] = nigeriaData as HealthRecord[];

// Get all unique indicators
export function getIndicators(): string[] {
  return [...new Set(data.map((d) => d.indicator))];
}

// Get all unique years
export function getYears(): number[] {
  return [...new Set(data.map((d) => d.year))].sort();
}

// Get all unique states
export function getStates(): string[] {
  return [...new Set(data.map((d) => d.state))].sort();
}

// Get all unique zones
export function getZones(): string[] {
  return [...new Set(data.map((d) => d.zone))];
}

// Filter by indicator, optionally by year and state
export function filterByIndicator(
  indicator: string,
  year?: number,
  state?: string
): HealthRecord[] {
  return data.filter((d) => {
    if (d.indicator !== indicator) return false;
    if (year !== undefined && d.year !== year) return false;
    if (state !== undefined && d.state !== state) return false;
    return true;
  });
}

// Get all states ranked by value for an indicator in a year
export function getRanking(indicator: string, year: number): RankedState[] {
  const filtered = data.filter(
    (d) => d.indicator === indicator && d.year === year
  );
  const isLowerBetter = indicator.includes('Mortality') ||
    indicator.includes('Prevalence') ||
    indicator.includes('Incidence');

  const sorted = filtered.sort((a, b) => {
    if (isLowerBetter) return a.value - b.value;
    return b.value - a.value;
  });

  return sorted.map((d, i) => ({
    state: d.state,
    zone: d.zone,
    value: d.value,
    rank: i + 1,
  }));
}

// Get year-over-year trend for an indicator in a state
export function getTrends(indicator: string, state: string): TrendPoint[] {
  const filtered = data.filter(
    (d) => d.indicator === indicator && d.state === state
  );
  return filtered
    .sort((a, b) => a.year - b.year)
    .map((d) => ({
      year: d.year,
      value: d.value,
    }));
}

// Get average values by geopolitical zone
export function getZoneAverages(indicator: string, year: number): ZoneAverage[] {
  const filtered = data.filter(
    (d) => d.indicator === indicator && d.year === year
  );
  const zoneMap = new Map<string, number[]>();

  for (const d of filtered) {
    if (!zoneMap.has(d.zone)) zoneMap.set(d.zone, []);
    zoneMap.get(d.zone)!.push(d.value);
  }

  return Array.from(zoneMap.entries())
    .map(([zone, values]) => ({
      zone,
      average: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10,
      count: values.length,
    }))
    .sort((a, b) => b.average - a.average);
}

// Get national average for an indicator
export function getNationalAverage(indicator: string, year: number): number {
  const filtered = data.filter(
    (d) => d.indicator === indicator && d.year === year
  );
  if (filtered.length === 0) return 0;
  return Math.round((filtered.reduce((a, b) => a + b.value, 0) / filtered.length) * 10) / 10;
}

// Helper: normalize state name for matching (lowercase, strip FCT brackets)
function normalizeState(str: string): string {
  return str.toLowerCase().replace(/[^a-z\s]/g, '').trim();
}

// Find matching state name from data
function findState(input: string): string | null {
  const normalized = normalizeState(input);
  const states = getStates();
  return states.find(s => normalizeState(s) === normalized) || null;
}

// Find matching indicator from data
function findIndicator(input: string): string | null {
  const normalized = input.toLowerCase();
  const indicators = getIndicators();
  return indicators.find(i => {
    const normInd = i.toLowerCase();
    return normInd.includes(normalized) || normalized.includes(normInd);
  }) || null;
}

// Natural language query processor
export function processQuery(query: string): QueryResult {
  const q = query.toLowerCase().trim();

  // Try to find state and indicator in the query
  const allStates = getStates();
  const allIndicators = getIndicators();

  let matchedState: string | null = null;
  let matchedIndicator: string | null = null;
  let matchedYear: number | undefined;

  // Match state
  for (const state of allStates) {
    if (q.includes(normalizeState(state)) || normalizeState(q).includes(normalizeState(state))) {
      matchedState = state;
      break;
    }
  }

  // Match "abuja" -> "FCT (Abuja)"
  if (!matchedState && (q.includes('abuja') || q.includes('fct'))) {
    matchedState = 'FCT (Abuja)';
  }

  // Match indicator
  for (const indicator of allIndicators) {
    const shortForms: Record<string, string[]> = {
      'Antenatal Care Coverage (%)': ['antenatal', 'anc'],
      'Skilled Birth Attendance (%)': ['skilled birth', 'sba', 'birth attendance'],
      'Maternal Mortality Ratio (per 100,000)': ['maternal mortality', 'mmr'],
      'Under-5 Mortality Rate (per 1,000)': ['under-5', 'under five', 'child mortality', 'u5mr'],
      'Infant Mortality Rate (per 1,000)': ['infant mortality', 'imr'],
      'Full Immunization Coverage (%)': ['immunization', 'vaccination coverage', 'vaccine'],
      'Stunting Prevalence (%)': ['stunting', 'stunted'],
      'HIV Prevalence (%)': ['hiv'],
      'Malaria Prevalence (%)': ['malaria'],
      'Tuberculosis Incidence (per 100,000)': ['tuberculosis', 'tb'],
      'COVID-19 Vaccination Coverage (%)': ['covid'],
      'Health Facility Density (per 10,000)': ['facility', 'health facility'],
      'Doctors per 100,000': ['doctors', 'physician'],
      'Hospital Bed Ratio (per 10,000)': ['hospital bed', 'bed ratio'],
      'Health Insurance Coverage (%)': ['health insurance', 'insurance'],
    };

    const forms = shortForms[indicator] || [indicator.toLowerCase()];
    for (const form of forms) {
      if (q.includes(form)) {
        matchedIndicator = indicator;
        break;
      }
    }
    if (matchedIndicator) break;
  }

  // Match year
  const yearMatch = q.match(/\b(2018|2021|2024)\b/);
  if (yearMatch) {
    matchedYear = parseInt(yearMatch[1]);
  }

  // Check for "trend" or "trends" queries
  if (q.includes('trend') && matchedIndicator && matchedState) {
    const trends = getTrends(matchedIndicator, matchedState);
    const unit = trends.length > 0
      ? data.find(d => d.indicator === matchedIndicator)?.unit || ''
      : '';

    return {
      type: 'trend',
      title: `Trend: ${matchedIndicator} in ${matchedState}`,
      summary: trends.length > 0
        ? `${matchedIndicator} in ${matchedState} has shown the following trend: ${trends.map(t => `${t.year}: ${t.value}${unit}`).join(', ')}.`
        : `No trend data available for ${matchedIndicator} in ${matchedState}.`,
      data: trends,
    };
  }

  // Check for "ranking", "highest", "lowest", "best", "worst"
  if (
    q.includes('highest') ||
    q.includes('lowest') ||
    q.includes('best') ||
    q.includes('worst') ||
    q.includes('ranking') ||
    q.includes('rank') ||
    q.includes('top') ||
    q.includes('which state')
  ) {
    const year = matchedYear || 2024;
    if (matchedIndicator) {
      const ranking = getRanking(matchedIndicator, year);
      const unit = data.find(d => d.indicator === matchedIndicator)?.unit || '';
      const isHighest = q.includes('highest') || q.includes('worst') || q.includes('most');
      const isLowest = q.includes('lowest') || q.includes('best') || q.includes('least');

      let targetStates;
      if (isHighest) {
        // For "highest", sort by value descending regardless
        const sorted = [...ranking].sort((a, b) => b.value - a.value);
        targetStates = sorted.slice(0, 5);
      } else if (isLowest) {
        const sorted = [...ranking].sort((a, b) => a.value - b.value);
        targetStates = sorted.slice(0, 5);
      } else {
        targetStates = ranking.slice(0, 10);
      }

      return {
        type: 'ranking',
        title: `${matchedIndicator} - State Rankings (${year})`,
        summary: `${isHighest ? 'Highest' : isLowest ? 'Lowest' : 'Top'} states for ${matchedIndicator} in ${year}: ${targetStates.map(s => `${s.state} (${s.value}${unit})`).join(', ')}.`,
        data: targetStates,
      };
    }
  }

  // Check for zone comparison
  if (q.includes('zone') || q.includes('compare') || q.includes('regional')) {
    const year = matchedYear || 2024;
    const indicator = matchedIndicator || 'Antenatal Care Coverage (%)';
    const zones = getZoneAverages(indicator, year);
    const unit = data.find(d => d.indicator === indicator)?.unit || '';

    return {
      type: 'zone_comparison',
      title: `Zone Comparison: ${indicator} (${year})`,
      summary: `Zone averages for ${indicator} in ${year}: ${zones.map(z => `${z.zone}: ${z.average}${unit}`).join(', ')}.`,
      data: zones,
    };
  }

  // Check for national average
  if (q.includes('national average') || q.includes('national')) {
    const year = matchedYear || 2024;
    const indicator = matchedIndicator || 'Antenatal Care Coverage (%)';
    const avg = getNationalAverage(indicator, year);
    const unit = data.find(d => d.indicator === indicator)?.unit || '';

    return {
      type: 'national_average',
      title: `National Average: ${indicator} (${year})`,
      summary: `The national average for ${indicator} in ${year} is ${avg}${unit}.`,
      data: { indicator, year, average: avg, unit },
    };
  }

  // Simple state + indicator query: "What is the [indicator] in [state]?"
  if (matchedIndicator && matchedState) {
    const year = matchedYear || 2024;
    const records = filterByIndicator(matchedIndicator, year, matchedState);
    if (records.length > 0) {
      const r = records[0];
      // Also get trend data
      const trends = getTrends(matchedIndicator, matchedState);
      const isLowerBetter = matchedIndicator.includes('Mortality') || matchedIndicator.includes('Prevalence') || matchedIndicator.includes('Incidence');
      const trendDirection = trends.length > 1
        ? (isLowerBetter
          ? (trends[trends.length - 1].value < trends[0].value ? '↑ improved' : '↓ worsened')
          : (trends[trends.length - 1].value > trends[0].value ? '↑ improved' : '↓ declined'))
        : '';
      return {
        type: 'value',
        title: `${matchedIndicator} in ${matchedState}`,
        summary: `In ${year}, ${matchedIndicator} in ${matchedState} was ${r.value} ${r.unit}. ${trends.length > 1 ? `Trend: ${trends[0].year}: ${trends[0].value} ${r.unit} → ${trends[trends.length - 1].year}: ${trends[trends.length - 1].value} ${r.unit} (${trendDirection}).` : ''}`,
        data: { state: r.state, year: r.year, indicator: r.indicator, value: r.value, unit: r.unit, trends },
      };
    }
  }

  // State-only query: "Tell me about [state]"
  if (matchedState && !matchedIndicator) {
    const year = matchedYear || 2024;
    const stateData = data.filter(d => d.state === matchedState && d.year === year);
    const zone = stateData[0]?.zone || '';
    const indicatorsSummary = stateData.slice(0, 5).map(d => `${d.indicator}: ${d.value}${d.unit}`).join('; ');

    return {
      type: 'general',
      title: `Health Profile: ${matchedState}`,
      summary: `${matchedState} is in the ${zone} geopolitical zone. Key health indicators for ${year}: ${indicatorsSummary}... and more. Ask about a specific indicator for details.`,
      data: { state: matchedState, zone, year, indicators: stateData.map(d => ({ indicator: d.indicator, value: d.value, unit: d.unit })) },
    };
  }

  // Indicator-only query
  if (matchedIndicator && !matchedState) {
    const year = matchedYear || 2024;
    const avg = getNationalAverage(matchedIndicator, year);
    const best = getRanking(matchedIndicator, year)[0];
    const worst = getRanking(matchedIndicator, year).slice(-1)[0];
    const unit = data.find(d => d.indicator === matchedIndicator)?.unit || '';

    return {
      type: 'national_average',
      title: `${matchedIndicator} - Overview (${year})`,
      summary: `National average for ${matchedIndicator} in ${year}: ${avg}${unit}. Best performing: ${best?.state} (${best?.value}${unit}). Most challenged: ${worst?.state} (${worst?.value}${unit}).`,
      data: { indicator: matchedIndicator, year, average: avg, unit, best, worst },
    };
  }

  // General health info fallback
  return {
    type: 'general',
    title: 'Health Dashboard Information',
    summary: `I can help you explore Nigeria's public health data. Try asking about specific indicators like "maternal mortality in Kano", "malaria prevalence by zone", "trends for immunization in Lagos", or "national average for HIV prevalence". Available indicators include: ${allIndicators.slice(0, 5).join(', ')}, and more.`,
    data: null,
  };
}
