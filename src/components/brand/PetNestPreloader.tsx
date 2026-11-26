import React, { useEffect } from 'react';
import { RefreshCw, Home as HomeIcon } from 'lucide-react';
import { PETNEST_BRAND_ASSETS, PetNestLogo } from '@/src/components/brand/PetNestLogo';

declare global {
  interface Window {
    __PETNEST_BOOT_START__?: number;
    __PETNEST_HIDE_PRELOADER__?: () => void;
  }
}

/**
 * Coordinates the smooth dismissal of the initial HTML PetNest logo preloader
 * once React has mounted the application shell, guaranteeing a crisp minimum
 * display beat without flickering or blocking interactivity.
 */
export function useDismissInitialPreloader(minDisplayMs = 450) {
  useEffect(() => {
    const start = window.__PETNEST_BOOT_START__ || Date.now();
    const elapsed = Date.now() - start;
    const remaining = Math.max(0, minDisplayMs - elapsed);

    const timer = window.setTimeout(() => {
      window.__PETNEST_HIDE_PRELOADER__?.();
    }, remaining);

    return () => window.clearTimeout(timer);
  }, [minDisplayMs]);
}

/**
 * Lightweight branded route-transition loader for React.Suspense code-split chunks.
 * Uses the lightweight 192px official PetNest PNG emblem for instant mobile rendering.
 */
export function RouteLoadingFallback() {
  return (
    <div
      className="flex min-h-[55vh] flex-col items-center justify-center px-4 py-16 text-center"
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#0A5C75]/15 border-t-[#EA580C] border-r-[#FFB347] animate-spin"
        />
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-2 shadow-sm ring-1 ring-[#DFE6E9]">
          <img
            src={PETNEST_BRAND_ASSETS.iconPng192}
            alt="PetNest"
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
          />
        </div>
      </div>
      <p className="mt-4 text-sm font-medium text-[#05384B]">Loading PetNest…</p>
      <p className="mt-1 text-xs text-[#4F6572]">Where Pets Find Their Home</p>
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Top-level React ErrorBoundary so any unexpected runtime issue displays a clean
 * branded PetNest recovery screen instead of a blank white page.
 */
export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    // Ensure the splash preloader is dismissed so the recovery UI is visible
    window.__PETNEST_HIDE_PRELOADER__?.();
    console.error('PetNest UI boundary caught error:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 py-12 text-[#0B2532]">
        <div className="w-full max-w-md rounded-2xl border border-[#DFE6E9] bg-white p-7 text-center shadow-sm">
          <div className="flex justify-center">
            <PetNestLogo variant="horizontal" size="md" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-semibold text-[#05384B]">
            Something interrupted this page
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4F6572]">
            We prevented a blank screen so you can safely reload or return to the PetNest homepage.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#F27112] to-[#DA5304] px-5 text-sm font-semibold text-white hover:from-[#DE6209] hover:to-[#BF4500] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reload page
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.href = '/';
              }}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-[#C5D1D7] bg-white px-5 text-sm font-medium text-[#05384B] hover:bg-[#F1F4F5] transition-colors cursor-pointer"
            >
              <HomeIcon className="h-4 w-4" />
              Back to home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
