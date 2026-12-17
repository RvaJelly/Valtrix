import type { HealthStatus } from './state';

// The iPhone: no Health Connect, and Apple Health comes later (PLAN H2). Everything answers "unavailable", so the
// Habits screen and Settings stay as they were. The same answers as health-connect.ts.
export const healthPossible = (): boolean => false;
export const healthStatus = async (): Promise<HealthStatus> => 'unavailable';
export const canReadSteps = async (): Promise<boolean> => false;
export const askToReadSteps = async (): Promise<boolean> => false;
export const readDailySteps = async (_from: Date, _to: Date): Promise<Record<string, number>> => ({});
export const openHealthConnect = (): void => {};
export const getHealthConnect = (): void => {};
export const stopReading = async (): Promise<void> => {};
