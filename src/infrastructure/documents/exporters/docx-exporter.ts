import {
  BorderStyle,
  Document,
  LineRuleType,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
} from "docx";
import type { AdaptedActivity } from "@/core/domain/activity";
import { activityOutline } from "@/core/domain/activity-outline";
import { activitySheetLayout as layout } from "@/core/domain/activity-sheet-layout";
import { activityTitle } from "@/core/domain/activity-text";
import { DOCX_MIME_TYPE } from "@/core/domain/document-type";
import type { LearningProfile } from "@/core/domain/learning-profile";
import { activityTextSegments } from "@/core/domain/rich-text";
import type { DocumentExporter } from "@/core/ports/document-exporter.port";

export function createActivityDocx(
  activity: AdaptedActivity,
  { visual }: LearningProfile,
  formattedOnly = false,
) {
  const title = activityTitle(activity, formattedOnly);
  const bodySize = visual.fontSizePt;
  const titleSize = bodySize * layout.titleScale;
  const twips = (points: number) => Math.round(points * 20);
  const questionLabelWidth = layout.questionNumberSize + layout.questionIndent;
  const blocks = activityOutline(activity);
  return new Document({
    title,
    background: { color: visual.backgroundHex.slice(1) },
    styles: {
      default: {
        document: {
          run: {
            font: visual.fontFamily,
            color: visual.textHex.slice(1),
            size: Math.round(bodySize * 2),
            language: { value: "pt-BR" },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: {
              top: twips(layout.pagePaddingVerticalPt),
              bottom: twips(layout.pagePaddingVerticalPt),
              left: twips(layout.pagePaddingHorizontalPt),
              right: twips(layout.pagePaddingHorizontalPt),
            },
          },
        },
        children: blocks.map(({ kind, text, prefix, literal }, index) => {
          const isTitle = kind === "title";
          const previous = blocks[index - 1]?.kind;
          const next = blocks[index + 1]?.kind;
          const before = {
            title: 0,
            paragraph: previous === "paragraph" ? layout.paragraphSpacing : 0,
            step: previous === "step" ? layout.stepSpacing : layout.sectionSpacing,
            question:
              previous === "question" || previous === "option"
                ? layout.questionSpacing + layout.questionPadding
                : layout.sectionSpacing,
            option:
              previous === "option" ? layout.optionSpacing : layout.statementSpacing,
          }[kind];
          const labelWidth = twips(
            bodySize *
              {
                title: 0,
                paragraph: 0,
                step: layout.stepIndent,
                question: questionLabelWidth,
                option: layout.optionLabelWidth,
              }[kind],
          );
          const indent =
            labelWidth + (kind === "option" ? twips(bodySize * questionLabelWidth) : 0);
          const segments = isTitle
            ? [{ text: title, bold: true }]
            : activityTextSegments(text, {
                formattedOnly,
                literal,
                highlightWords:
                  kind === "paragraph" ? activity.highlightWords : undefined,
              });
          const content = segments.flatMap((segment) =>
            segment.text.split(/\r\n?|\n/).map(
              (line, lineIndex) =>
                new TextRun({
                  children: line
                    .split(/(\t)/)
                    .map((part) => (part === "\t" ? new Tab() : part)),
                  break: lineIndex ? 1 : undefined,
                  size: isTitle ? Math.round(titleSize * 2) : undefined,
                  bold: segment.bold,
                }),
            ),
          );
          return new Paragraph({
            alignment: visual.alignment,
            spacing: {
              line: Math.round(
                (isTitle ? layout.titleLineHeight : visual.lineSpacing) * 240,
              ),
              lineRule: LineRuleType.AUTO,
              before: previous === "title" ? 0 : twips(bodySize * before),
              after: isTitle ? twips(titleSize * layout.titleSpacing) : undefined,
            },
            border:
              kind === "question"
                ? {
                    top: {
                      style: BorderStyle.SINGLE,
                      size: 6,
                      color: layout.questionBorderHex.slice(1),
                      space: Math.round(bodySize * layout.questionPadding),
                    },
                  }
                : undefined,
            indent: prefix ? { left: indent, hanging: labelWidth } : undefined,
            tabStops: prefix ? [{ type: TabStopType.LEFT, position: indent }] : undefined,
            keepNext: isTitle || (kind === "question" && next === "option"),
            widowControl: true,
            outlineLevel: isTitle ? 0 : undefined,
            children: prefix
              ? [
                  new TextRun({ children: [prefix, new Tab()], bold: kind !== "step" }),
                  ...content,
                ]
              : content,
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
