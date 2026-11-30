import { Document, Font, Page, Text } from "@react-pdf/renderer";
import type { AdaptedActivity } from "@/core/domain/activity";
import { activityOutline } from "@/core/domain/activity-outline";
import type { LearningProfile } from "@/core/domain/learning-profile";
import { parseEmphasis } from "@/core/domain/rich-text";

export function registerActivityPdfFonts(basePath: string) {
  Font.register({
    family: "Liberation Sans",
    fonts: [
      { src: basePath + "/LiberationSans-Regular.ttf", fontWeight: 400 },
      { src: basePath + "/LiberationSans-Bold.ttf", fontWeight: 700 },
    ],
  });
}

export function createActivityPdf(
  activity: AdaptedActivity,
  { visual, content }: LearningProfile,
  formattedOnly = false,
) {
  const fontFamily =
    visual.fontFamily === "Arial" ? "Liberation Sans" : visual.fontFamily;
  return (
    <Document title={activity.title} author="Adapta+" language="pt-BR">
      <Page
        size="A4"
        style={{
          padding: 56,
          backgroundColor: visual.backgroundHex,
          color: visual.textHex,
          fontFamily,
          fontSize: visual.fontSizePt,
          lineHeight: visual.lineSpacing,
          textAlign: visual.alignment,
        }}
      >
        {activityOutline(activity).map(({ kind, text, prefix }, index) => {
          const heading = kind === "title" || kind === "heading";
          return (
            <Text
              key={index}
              minPresenceAhead={heading ? 32 : 0}
              style={{
                fontSize:
                  visual.fontSizePt * (kind === "title" ? 1.5 : heading ? 1.2 : 1),
                marginBottom: kind === "option" ? 4 : 8,
                marginLeft: kind === "option" ? 18 : 0,
              }}
            >
              {prefix && <Text style={{ fontWeight: 700 }}>{prefix} </Text>}
              {(formattedOnly ? [{ text, bold: false }] : parseEmphasis(text)).map(
                (segment, segmentIndex) => (
                  <Text
                    key={segmentIndex}
                    style={{
                      fontWeight:
                        heading || (content.highlightKeywords && segment.bold)
                          ? 700
                          : 400,
                    }}
                  >
                    {segment.text}
                  </Text>
                ),
              )}
            </Text>
          );
        })}
      </Page>
    </Document>
  );
}
