import { useEffect, useState } from "react";

interface LockCountdownProps {
  lockAt: string; // ISO
  // The server's clock at fetch time, so a wrong device clock can't show a
  // misleading countdown. The server enforces the lock regardless.
  serverNow?: string;
  compact?: boolean;
}

const IST: Intl.DateTimeFormatOptions = {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
};

export function formatIst(iso: string): string {
  return `${new Date(iso).toLocaleString("en-IN", IST)} IST`;
}

const CLOSE_DAY: Intl.DateTimeFormatOptions = { timeZone: "Asia/Kolkata", day: "numeric", month: "short" };

// Approved 6 Dec: a date ("Closes 14 Jan"), never a running countdown.
export function closesOn(iso: string): string {
  return `Closes ${new Date(iso).toLocaleDateString("en-IN", CLOSE_DAY)}`;
}

export default function LockCountdown({ lockAt, serverNow, compact }: LockCountdownProps) {
  const [offset] = useState(() => (serverNow ? new Date(serverNow).getTime() - Date.now() : 0));
  const [now, setNow] = useState(() => Date.now() + offset);
  const left = new Date(lockAt).getTime() - now;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + offset), 30_000);
    return () => clearInterval(id);
  }, [offset]);

  if (left <= 0) {
    return <span className="league-lock locked">{compact ? "Locked" : `Forecasts locked ${formatIst(lockAt)}`}</span>;
  }
  const soon = left < 86_400_000;
  return (
    <span className={`league-lock ${soon ? "soon" : ""}`}>
      {/* Under a day left: a tinted badge with a clock, so it reads as a
          warning by shape and icon, not by colour alone. */}
      {soon && (
        <svg className="league-lock-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
          <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}
      {compact ? closesOn(lockAt) : `Forecasts lock ${formatIst(lockAt)}`}
    </span>
  );
}
