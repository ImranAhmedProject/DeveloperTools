'use client';
import { Icon } from '@/components/ui/Icon';
import { useI18n } from '@/i18n/LocaleProvider';
import { ToolNav } from './ToolNav';
import { useSidebar } from './useSidebar';

/** Desktop tool navigation (from 64rem). Collapsing hides it completely; the header button brings it back. */
export function Sidebar() {
  const { m, t } = useI18n();
  const { collapsed, setCollapsed } = useSidebar();

  const collapse = () => {
    setCollapsed(true);
    // the focused button is about to disappear: hand focus to the header button that reopens the sidebar
    document.getElementById('sidebar-toggle')?.focus();
  };

  return (
    <aside id="sidebar" className="sidebar" aria-label={m.a11y.sidebarNav}>
      <div className="sidebar__head">
        <p className="sidebar__title">{t('Tool categories', 'টুল ক্যাটাগরি')}</p>
        <button type="button" className="iconbtn" aria-expanded={!collapsed} aria-controls="sidebar" aria-label={m.controls.hideSidebar} title={m.controls.hideSidebar} onClick={collapse}>
          <Icon name="panel-left" />
        </button>
      </div>
      <ToolNav idPrefix="side" />
    </aside>
  );
}
