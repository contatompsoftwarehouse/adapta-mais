import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { AdaptedActivity } from "@/core/domain/activity";
import { optionLabel } from "@/core/domain/activity-outline";
import { activitySheetLayout as layout } from "@/core/domain/activity-sheet-layout";
import { activityTitle } from "@/core/domain/activity-text";
import type { LearningProfile } from "@/core/domain/learning-profile";
import { activityTextSegments, type ActivityTextOptions } from "@/core/domain/rich-text";

const PDF_FONT_FAMILY = "Liberation Sans";
const PDF_MATH_FONT = "Noto Sans Math";
const registeredFonts = [
  { fontFamily: PDF_FONT_FAMILY, fontWeight: 400 },
  { fontFamily: PDF_FONT_FAMILY, fontWeight: 700 },
  { fontFamily: PDF_MATH_FONT, fontWeight: 400 },
];
let pendingRender = Promise.resolve();

export function registerActivityPdfFonts(basePath: string) {
  Font.register({
    family: PDF_FONT_FAMILY,
    fonts: [
      { src: basePath + "/LiberationSans-Regular.ttf", fontWeight: 400 },
      { src: basePath + "/LiberationSans-Bold.ttf", fontWeight: 700 },
    ],
  });
  Font.register({ family: PDF_MATH_FONT, src: basePath + "/NotoSansMath-Regular.ttf" });
}

export function renderWithActivityFonts<T>(render: () => Promise<T>): Promise<T> {
  const result = pendingRender.then(() => {
    // Reusing the font objects across renders can corrupt the PDF's Unicode mapping.
    // Reload both faces inside the queue so concurrent exports cannot share that state.
    for (const descriptor of registeredFonts) {
      const font = Font.getFont(descriptor);
      font.data = null;
      font.loadResultPromise = null;
    }
    return render();
  });
  pendingRender = result.then(() => undefined, () => undefined);
  return result;
}

export function createActivityPdf(
  activity: AdaptedActivity,
  { visual }: LearningProfile,
  formattedOnly = false,
) {
  const fontFamily = visual.fontFamily === "Arial" ? PDF_FONT_FAMILY : visual.fontFamily;
  const title = activityTitle(activity, formattedOnly);
  const bodySize = visual.fontSizePt;
  const titleSize = bodySize * layout.titleScale;
  const numberSize = bodySize * layout.questionNumberSize;
  const styles = StyleSheet.create({
    page: {
      paddingVertical: layout.pagePaddingVerticalPt,
      paddingHorizontal: layout.pagePaddingHorizontalPt,
      backgroundColor: visual.backgroundHex,
      color: visual.textHex,
      fontFamily: [fontFamily, PDF_MATH_FONT],
      fontSize: bodySize,
      lineHeight: visual.lineSpacing,
      textAlign: visual.alignment,
    },
    title: {
      fontSize: titleSize,
      lineHeight: layout.titleLineHeight,
      fontWeight: 700,
      marginBottom: titleSize * layout.titleSpacing,
    },
    nextSection: { marginTop: bodySize * layout.sectionSpacing },
    nextParagraph: { marginTop: bodySize * layout.paragraphSpacing },
    step: { marginLeft: bodySize * layout.stepIndent },
    nextStep: { marginTop: bodySize * layout.stepSpacing },
    question: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: bodySize * layout.questionPadding,
      borderWidth: 0.75,
      borderColor: layout.questionBorderHex,
      borderRadius: 7.5,
    },
    nextQuestion: { marginTop: bodySize * layout.questionSpacing },
    badge: {
      flexShrink: 0,
      minWidth: numberSize,
      minHeight: numberSize,
      paddingHorizontal: bodySize * 0.25,
      justifyContent: "center",
      alignItems: "center",
      borderColor: visual.textHex,
      borderWidth: 1.5,
      borderRadius: numberSize / 2,
      marginRight: bodySize * layout.questionIndent,
    },
    questionBody: {
      flexGrow: 1,
      flexBasis: 0,
      minWidth: 0,
      paddingTop: Math.max(0, (numberSize - bodySize * visual.lineSpacing) / 2),
    },
    number: { fontWeight: 700 },
    options: { marginTop: bodySize * layout.statementSpacing },
    option: { flexDirection: "row", alignItems: "flex-start" },
    nextOption: { marginTop: bodySize * layout.optionSpacing },
    optionLabel: {
      width: bodySize * layout.optionLabelWidth,
      flexShrink: 0,
      fontWeight: 700,
    },
    optionText: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  });

  const emphasized = (text: string, options?: Omit<ActivityTextOptions, "formattedOnly">) =>
    activityTextSegments(text, { ...options, formattedOnly }).map(({ text: segment, bold }, index) =>
      bold ? <Text key={index} style={styles.number}>{segment}</Text> : segment,
    );

  return (
    <Document title={title} language="pt-BR">
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>

        {activity.passage.length > 0 && (
          <View>
            {activity.passage.map((paragraph, index) => (
              <Text key={index} style={index ? styles.nextParagraph : {}}>
                {emphasized(paragraph, { highlightWords: activity.highlightWords })}
              </Text>
            ))}
          </View>
        )}

        {activity.instructions.length > 0 && (
          <View style={activity.passage.length ? styles.nextSection : {}}>
            {activity.instructions.map((instruction, index) => (
              <Text key={index} style={index ? [styles.step, styles.nextStep] : styles.step}>
                {`${index + 1}. `}{emphasized(instruction)}
              </Text>
            ))}
          </View>
        )}

        {activity.questions.length > 0 && (
          <View style={activity.passage.length || activity.instructions.length ? styles.nextSection : {}}>
            {activity.questions.map((question, questionIndex) => (
              <View key={questionIndex}
                style={questionIndex ? [styles.question, styles.nextQuestion] : styles.question}>
                <View style={styles.badge} wrap={false}>
                  <Text style={styles.number}>{question.number})</Text>
                </View>
                <View style={styles.questionBody}>
                  <Text>{emphasized(question.statement)}</Text>
                  {Boolean(question.options?.length) && (
                    <View style={styles.options}>
                      {question.options?.map((option, index) => (
                        <View key={index} style={index ? [styles.option, styles.nextOption] : styles.option}>
                          <Text style={styles.optionLabel}>{optionLabel(question, index)})</Text>
                          <Text style={styles.optionText}>{emphasized(option, { literal: question.literalOptions })}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
}
