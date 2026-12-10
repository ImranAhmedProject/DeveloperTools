'use client';
import { Component, Suspense, use, useState, useSyncExternalStore, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { Spinner } from '@/components/ui/Misc';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { TOOL_LOADERS } from '@/tools/loaders';

/* One import promise per slug and attempt, created once outside of render and cached. A retry uses a new attempt number, so a failed download is tried again. */
const promises = new Map<string, Promise<{ default: ComponentType }>>();
function loadTool(slug: string, attempt: number): Promise<{ default: ComponentType }> {
  const key = `${slug}#${attempt}`;
  let p = promises.get(key);
  if (!p) {
    const loader = TOOL_LOADERS[slug];
    p = loader ? loader() : Promise.reject(new Error(`No interface is registered for the tool "${slug}".`));
    promises.set(key, p);
  }
  return p;
}

/** Suspends until the tool's code has been downloaded, then renders it. A failed download throws to the error boundary. */
function LoadedTool({ slug, attempt }: { slug: string; attempt: number }) {
  const { default: Tool } = use(loadTool(slug, attempt));
  return <Tool />;
}

const subscribe = (): (() => void) => () => undefined;

class Boundary extends Component<{ onRetry: () => void; message: string; retryLabel: string; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Only the browser console: nothing is sent anywhere.
    console.error('Tool failed to render', error, info.componentStack);
  }
  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <Status kind="error" title={this.props.message}>
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => {
            this.setState({ failed: false });
            this.props.onRetry();
          }}
        >
          {this.props.retryLabel}
        </button>
      </Status>
    );
  }
}

/**
 * Loads and shows a tool's interface. It renders only in the browser (nothing is rendered on the server and there is no hydration
 * to mismatch); until then a skeleton with the final height is shown so the page does not jump. The tool's code is downloaded
 * only for this page. If loading or rendering fails, an error with a "Try again" button is shown.
 */
export function ToolHost({ slug }: { slug: string }) {
  const { m } = useI18n();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [attempt, setAttempt] = useState(0);

  const skeleton = (
    <div className="toolhost__skeleton" aria-busy="true">
      <Spinner label={m.a11y.loading} />
    </div>
  );

  return (
    <div className="toolhost" id="tool">
      {mounted ? (
        <Boundary key={attempt} onRetry={() => setAttempt((n) => n + 1)} message={m.tools.loadError} retryLabel={m.errors.tryAgain}>
          <Suspense fallback={skeleton}>
            <LoadedTool slug={slug} attempt={attempt} />
          </Suspense>
        </Boundary>
      ) : (
        skeleton
      )}
      <noscript>
        <div className="status status--warning">
          <div className="status__body">This tool needs JavaScript. Everything runs in your browser — nothing is sent to a server.</div>
        </div>
      </noscript>
    </div>
  );
}
