import { Document, LineRuleType, Packer, Paragraph, TextRun } from "docx";
import type { AdaptedActivity } from "@/core/domain/activity";
import { activityOutline } from "@/core/domain/activity-outline";
import { DOCX_MIME_TYPE } from "@/core/domain/document-type";
import type { LearningProfile } from "@/core/domain/learning-profile";
import { parseEmphasis } from "@/core/domain/rich-text";
import type { DocumentExporter } from "@/core/ports/document-exporter.port";

export function createActivityDocx(
  activity: AdaptedActivity,
  { visual, content }: LearningProfile,
  formattedOnly = false,
) {
  const color = visual.textHex.slice(1);
  return new Document({
    title: activity.title,
    creator: "Adapta+",
    background: { color: visual.backgroundHex.slice(1) },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 },
          },
        },
        children: activityOutline(activity).map(({ kind, text, prefix }) => {
          const heading = kind === "title" || kind === "heading";
          const size = Math.round(
            visual.fontSizePt * 2 * (kind === "title" ? 1.5 : heading ? 1.2 : 1),
          );
          const runs: TextRun[] = [];
          if (prefix)
            runs.push(
              new TextRun({
                text: prefix + " ",
                bold: true,
                font: visual.fontFamily,
                color,
                size,
              }),
            );
          for (const segment of formattedOnly
            ? [{ text, bold: false }]
            : parseEmphasis(text)) {
            segment.text.split("\n").forEach((line, index) => {
              runs.push(
                new TextRun({
                  text: line,
                  break: index ? 1 : undefined,
                  font: visual.fontFamily,
                  color,
                  size,
                  bold: heading || (content.highlightKeywords && segment.bold),
                }),
              );
            });
          }
          return new Paragraph({
            alignment: visual.alignment,
            spacing: {
              line: Math.round(visual.lineSpacing * 240),
              lineRule: LineRuleType.AUTO,
              after: kind === "option" ? 75 : 160,
            },
            indent: kind === "option" ? { left: 360 } : undefined,
            keepNext: heading,
            widowControl: true,
            outlineLevel: heading ? (kind === "title" ? 0 : 1) : undefined,
            children: runs,
          });
        }),
      },
    ],
  });
}

export class DocxExporter implements DocumentExporter {
  readonly format = "docx" as const;

  async export(
    activity: AdaptedActivity,
    profile: LearningProfile,
    formattedOnly = false,
  ) {
    return {
      buffer: await Packer.toBuffer(createActivityDocx(activity, profile, formattedOnly)),
      mimeType: DOCX_MIME_TYPE,
      fileName: "atividade-adapta-mais.docx",
    };
  }
}
