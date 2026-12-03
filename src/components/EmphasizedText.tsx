import { activityTextSegments, type ActivityTextOptions } from "@/core/domain/rich-text";

interface EmphasizedTextProps extends ActivityTextOptions {
  readonly text: string;
}

export function EmphasizedText({ text, ...options }: EmphasizedTextProps) {
  return (
    <>
      {activityTextSegments(text, options).map((segment, index) =>
        segment.bold ? <strong key={index}>{segment.text}</strong> : segment.text,
      )}
    </>
  );
}
