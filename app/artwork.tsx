import type { SVGProps } from "react";

export function FocusIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M28.9 12.2A13.4 13.4 0 1 1 20.3 3.3M22 15.8a6 6 0 1 1-6-6m0 6 9.6-9.6" />
      <path d="m24.3 4.5 3-3 .1 3.6 3.2.4-3.2 3.2-3.5-.6Z" fill="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function SessionsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" {...props}>
      <rect x="2" y="17" width="6" height="13" rx="1" />
      <rect x="13" y="2" width="6" height="28" rx="1" />
      <rect x="24" y="10" width="6" height="20" rx="1" />
    </svg>
  );
}

export function PauseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeLinecap="round" {...props}>
      <path d="M8.5 6v20m15-20v20" style={{ strokeWidth: 7.5 }} />
    </svg>
  );
}

export function CoffeeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4.5 9h21v7c0 6-4.5 11-10.5 11S4.5 22 4.5 16V9Zm21 2h1.3a3.6 3.6 0 0 1 0 7.2H25M4 28.5h23M11 5V2.5M15 4V1.5M19 5V2.5" />
    </svg>
  );
}

export function WaveIcon() {
  return (
    <svg className="wave" viewBox="0 0 44 44" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="wave-skin" x1=".21" y1=".18" x2=".74" y2=".9">
          <stop stopColor="#ffdf70" />
          <stop offset="1" stopColor="#fec333" />
        </linearGradient>
      </defs>
      <path d="m10 22 8 8L7 15a2.2 2.2 0 0 1 3.5-2.6l8.6 10.9L9 8.9a2.2 2.2 0 0 1 3.6-2.7L23 20 14.2 6a2.2 2.2 0 0 1 3.7-2.4L28 18.5l-6-11a2.1 2.1 0 0 1 3.7-2l9 15.5.6-4.6c.4-2.8 2.4-4.3 4.3-3.8 1.6.4 2.1 1.8 1.6 3.4l-1.7 7.1c-.5 2.5 1 6 .3 9.5-.8 3.7-3.5 6.6-7.2 8.1-5.2 2.1-9.7-.3-13.2-3.8L8 25.5A2.3 2.3 0 0 1 10 22Z" fill="url(#wave-skin)" stroke="#e4a22d" strokeWidth=".95" strokeLinejoin="round" />
      <path d="M35 23c-3 .7-5.5 3.1-5.8 6.3" stroke="#e4a22d" strokeWidth="1.1" strokeLinecap="round" />
      <path d="m3.4 24.4 5 5.3m-6-.2 4.7 4.8M25.6 2.7l5.3 6.5m-1.2-8 6 6.9" stroke="#8da4ae" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function TomatoMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 64 68" fill="none">
      <path d="M17 15C5 22 1 35 5 47c4 12 15 19 27 19s24-8 28-20c4-13-2-25-13-32" stroke="#51d3b1" strokeWidth="3.7" strokeLinecap="round" />
      <path d="M18 15C7 23 4 34 7 44c3 9 9 15 18 18" stroke="#89e9cd" strokeWidth="1" strokeLinecap="round" opacity=".55" />
      <path d="M32 18v-6M32 12c-3-3-8-4-13-3l9 4-5 4 8-1 2 4 2-5 7 2-5-5 9-4c-5-1-9 0-13 2V4" stroke="#48caa6" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11 39H6m53 0h-5M32 60v4" stroke="#58d7b8" strokeWidth="2.3" strokeLinecap="round" />
      <path d="m17 23-2-2m31 2 2-2M17 54l-2 2m31-2 2 2" stroke="#4ebea1" strokeWidth="1.5" strokeLinecap="round" opacity=".75" />
      <circle cx="32" cy="39" r="2.6" fill="#63debe" />
    </svg>
  );
}

export function TomatoFruit({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 46 46" fill="none">
      <defs>
        <linearGradient id="tomato-skin" x1="10" y1="10" x2="32" y2="43" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff754a" />
          <stop offset="1" stopColor="#f34d2d" />
        </linearGradient>
      </defs>
      <path d="M23 10C13 6 5 13 4 22c-2 12 7 20 19 20s21-9 19-21c-1-8-10-15-19-11Z" fill="url(#tomato-skin)" stroke="#b53324" strokeWidth="2" />
      <path d="M11 25c0-4 1-7 4-10" stroke="#ffd1a3" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M23 5v5m0 0c-5-3-9-2-12 0l8 2-3 6 7-4 6 4-2-6 8-2c-5-2-8-2-12 0Z" fill="#159470" stroke="#164838" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
