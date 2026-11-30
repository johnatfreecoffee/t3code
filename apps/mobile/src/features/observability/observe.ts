import { Observe } from "expo-observe";

export const crashReportingAvailable = false;

// Crash/telemetry dispatching is permanently disabled in this fork.
export async function setCrashReportsEnabled(_enabled: boolean) {
  Observe.configure({ dispatchingEnabled: false });
}

void setCrashReportsEnabled(false);
