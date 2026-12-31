"use client";

import type { ReactNode } from "react";
import { Tabs } from "@base-ui/react/tabs";

export function DeliveryWorkspaces({
  groups,
}: {
  groups: { id: string; label: string; summary: string; content: ReactNode }[];
}) {
  return (
    <Tabs.Root defaultValue={groups[0].id} className="min-w-0">
      <Tabs.List aria-label="Configuración de entregas" className="workspace-section-tabs">
        {groups.map(({ id, label, summary }) => (
          <Tabs.Tab key={id} value={id} className="workspace-section-tab">
            {label}
            <span className="workspace-section-tab-description">{summary}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {groups.map(({ id, content }) => (
        <Tabs.Panel
          key={id}
          value={id}
          keepMounted
          className="step-panel mt-6 min-w-0 outline-offset-4 data-[hidden]:hidden @min-[36rem]:mt-6"
        >
          {content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
