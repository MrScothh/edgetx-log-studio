import { createContext, useContext } from 'react';
import type { ChartTheme } from './theme';

export interface Band { t0: number; t1: number; name: string; color: string }

export interface ChartCtx {
  logId: string;
  /** visible window of the selected flight, seconds since the log start */
  t0: number;
  t1: number;
  theme: ChartTheme;
  modes: Band[];   // flight mode bands drawn behind every time chart
  armed: { t0: number; t1: number }[];
}

export const ChartContext = createContext<ChartCtx | null>(null);

export function useChartCtx(): ChartCtx {
  const c = useContext(ChartContext);
  if (!c) throw new Error('ChartContext missing');
  return c;
}
