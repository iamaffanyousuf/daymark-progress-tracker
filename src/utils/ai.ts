import {AiProviderId, AiProviderPreference, GoalCategory, GoalMode, GoalQuote} from '../types';
import {loadAiProvider} from './storage';

export interface GoalInsightsRequest {
  title: string;
  description?: string;
  category: GoalCategory;
  mode: GoalMode;
  targetDays: number;
  currentDay?: number;
  requestType: 'all' | 'quotes' | 'benefits' | 'daily';
  provider?: AiProviderPreference;
  refresh?: boolean;
}

export interface GoalInsightsResponse {
  benefits?: {day: number; title: string; description: string}[];
  quotes?: GoalQuote[];
  dailyFocus?: {day: number; headline: string; body: string};
  provider?: AiProviderId;
  model?: string;
}

export interface AiProviderStatus {
  configured: boolean;
  model: string;
}

export interface AiHealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  defaultProvider: AiProviderPreference;
  providers: Record<AiProviderId, AiProviderStatus>;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function fetchAiHealth(): Promise<AiHealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, {method: 'GET'});
    if (!res.ok) return null;
    return (await res.json()) as AiHealthResponse;
  } catch {
    return null;
  }
}

export async function generateGoalInsights(
  payload: GoalInsightsRequest
): Promise<GoalInsightsResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);
  const provider = payload.provider ?? loadAiProvider();
  try {
    const res = await fetch(`${API_BASE}/api/ai/goal-insights`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...payload, provider}),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as GoalInsightsResponse & {error?: string};
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AI request timed out. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}
