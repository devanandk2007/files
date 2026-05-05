import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Save, Download } from "lucide-react";

export interface RibbonTab {
  id: string;
  label: string;
  content: ReactNode;
}

export function Ribbon({
  title,
  subtitle,
  tabs,
  defaultTab,
  onSave,
  onDownload,
  rightExtras,
}: {
  title: string;
  subtitle?: string;
  tabs: RibbonTab[];
  defaultTab?: string;
  onSave?: () => void;
  onDownload?: () => void;
  rightExtras?: ReactNode;
}) {
  const [active, setActive] = useState(defaultTab ?? tabs[0]?.id);
  const tab = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div className="bg-ribbon text-ribbon-foreground border-b border-border">
      <div className="flex items-center gap-2 px-3 h-11 border-b border-border">
        <Link to="/files" className="p-1.5 rounded hover:bg-accent" aria-label="Back">
          <ChevronLeft className="size-4" />
        </Link>
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{title}</div>
          {subtitle && <div className="text-[11px] text-muted-foreground truncate">{subtitle}</div>}
        </div>
        <div className="flex-1" />
        {onSave && (
          <button onClick={onSave} className="ribbon-btn-sm">
            <Save className="size-4" /> Save
          </button>
        )}
        {onDownload && (
          <button
            onClick={onDownload}
            className="ribbon-btn-sm bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            <Download className="size-4" /> Download
          </button>
        )}
        {rightExtras}
      </div>
      <div className="flex items-center gap-1 px-3 h-9 border-b border-border bg-card">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActive(t.id)}
            className={cn(
              "px-3 h-full text-sm transition-colors relative",
              active === t.id
                ? "text-primary font-medium after:absolute after:left-2 after:right-2 after:bottom-0 after:h-[2px] after:bg-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex items-stretch min-h-[64px] overflow-x-auto">{tab?.content}</div>
    </div>
  );
}

export function RibbonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ribbon-group flex-col">
      <div className="flex items-end gap-0.5 flex-1">{children}</div>
      <div className="ribbon-group-label">{label}</div>
    </div>
  );
}
