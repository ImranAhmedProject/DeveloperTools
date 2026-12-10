'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { IconName } from '@/components/ui/Icon';

export interface NavTool {
  slug: string;
  title: string;
  icon: IconName;
}

export interface NavCategory {
  id: string;
  title: string;
  icon: IconName;
  tools: NavTool[];
}

/** The slim, already-translated list of tool categories the sidebar and the mobile drawer need (built on the server, sent once). */
export interface NavData {
  categories: NavCategory[];
}

const Ctx = createContext<NavData>({ categories: [] });

export function NavDataProvider({ value, children }: { value: NavData; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useNavData = (): NavData => useContext(Ctx);
