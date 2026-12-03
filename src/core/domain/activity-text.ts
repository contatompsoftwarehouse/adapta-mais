import type { AdaptedActivity } from "./activity";
import { activityOutline, type ActivityBlock } from "./activity-outline";
import { activityTextSegments, stripEmphasis } from "./rich-text";

export function activityTitle(activity: AdaptedActivity, formattedOnly = false): string {
  return formattedOnly ? activity.title : stripEmphasis(activity.title);
}

export function activityToPlainText(
  activity: AdaptedActivity,
  formattedOnly = false,
): string {
  let previous: ActivityBlock["kind"] | undefined;
  return activityOutline(activity)
    .map(({ kind, text, prefix, literal }) => {
      if (kind === "title") {
        previous = kind;
        return activityTitle(activity, formattedOnly);
      }
      const separator =
        kind === "option" || (kind === "step" && previous === "step") ? "\n" : "\n\n";
      previous = kind;
      const content = activityTextSegments(text, {
        formattedOnly,
        literal,
        highlightWords: kind === "paragraph" ? activity.highlightWords : undefined,
      })
        .map((segment) => segment.text)
        .join("");
      const label = prefix ? `${prefix} ` : "";
      return separator + (kind === "option" ? "   " : "") + label + content;
    })
    .join("");
}
