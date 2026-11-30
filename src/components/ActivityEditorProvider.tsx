"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

interface ActivityEditor {
  readonly isEditorOpen: boolean;
  readonly setIsEditorOpen: (open: boolean) => void;
}

const ActivityEditorContext = createContext<ActivityEditor | null>(null);

export function ActivityEditorProvider({ children }: { readonly children: ReactNode }) {
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  return (
    <ActivityEditorContext.Provider value={{ isEditorOpen, setIsEditorOpen }}>
      {children}
    </ActivityEditorContext.Provider>
  );
}

export function useActivityEditor() {
  const editor = useContext(ActivityEditorContext);
  if (!editor) throw new Error("ActivityEditorProvider ausente.");
  return editor;
}
