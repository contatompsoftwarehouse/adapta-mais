import { useId, type CSSProperties } from "react";
import type { AdaptedActivity } from "@/core/domain/activity";
import { optionLabel } from "@/core/domain/activity-outline";
import { activitySheetLayout as layout } from "@/core/domain/activity-sheet-layout";
import { activityTitle } from "@/core/domain/activity-text";
import type { VisualRules } from "@/core/domain/learning-profile";
import { EmphasizedText } from "./EmphasizedText";
import styles from "./ResultSheet.module.css";

interface ResultSheetProps {
  readonly activity: AdaptedActivity;
  readonly visual: VisualRules;
  readonly formattedOnly?: boolean;
}

function toSheetStyle(visual: VisualRules): CSSProperties {
  return {
    "--sheet-bg": visual.backgroundHex,
    "--sheet-text": visual.textHex,
    "--sheet-font": `${visual.fontFamily}, Arial, Helvetica, sans-serif`,
    "--sheet-size": `${visual.fontSizePt / 12}rem`,
    "--sheet-leading": String(visual.lineSpacing),
    "--sheet-vertical-padding": `${layout.pagePaddingVerticalPt}pt`,
    "--sheet-horizontal-padding": `${layout.pagePaddingHorizontalPt}pt`,
    "--question-border": layout.questionBorderHex,
    "--title-scale": `${layout.titleScale}em`,
    "--title-leading": layout.titleLineHeight,
    "--title-spacing": `${layout.titleSpacing}em`,
    "--section-spacing": `${layout.sectionSpacing}em`,
    "--paragraph-spacing": `${layout.paragraphSpacing}em`,
    "--step-spacing": `${layout.stepSpacing}em`,
    "--step-indent": `${layout.stepIndent}em`,
    "--question-spacing": `${layout.questionSpacing}em`,
    "--question-padding": `${layout.questionPadding}em`,
    "--question-indent": `${layout.questionIndent}em`,
    "--question-number-size": `${layout.questionNumberSize}em`,
    "--statement-spacing": `${layout.statementSpacing}em`,
    "--option-spacing": `${layout.optionSpacing}em`,
    "--option-label-width": `${layout.optionLabelWidth}em`,
    textAlign: visual.alignment,
  } as CSSProperties;
}

export function ResultSheet({ activity, visual, formattedOnly }: ResultSheetProps) {
  const titleId = useId();
  const content = (text: string, literal?: boolean) =>
    <EmphasizedText text={text} formattedOnly={formattedOnly} literal={literal} />;

  return (
    <article className={styles.sheet} style={toSheetStyle(visual)} aria-labelledby={titleId}>
      <h3 className={styles.title} id={titleId}>{activityTitle(activity, formattedOnly)}</h3>

      {activity.passage.length > 0 && (
        <section className={styles.section} aria-label="Texto da atividade">
          {activity.passage.map((paragraph, index) => (
            <p key={index} className={styles.paragraph}>
              <EmphasizedText text={paragraph} formattedOnly={formattedOnly}
                highlightWords={activity.highlightWords} />
            </p>
          ))}
        </section>
      )}

      {activity.instructions.length > 0 && (
        <section className={styles.section} aria-label="Instruções">
          <ol className={styles.steps}>
            {activity.instructions.map((instruction, index) => (
              <li key={index}>{content(instruction)}</li>
            ))}
          </ol>
        </section>
      )}

      {activity.questions.length > 0 && (
        <section className={styles.section} aria-label="Questões">
          <ol className={styles.questions} role="list">
            {activity.questions.map((question, questionIndex) => (
              <li key={questionIndex} className={styles.question}>
                <span className={styles.number}>
                  <span className="visually-hidden">Questão </span>
                  {question.number}<span aria-hidden="true">)</span>
                </span>
                <div className={styles.questionBody}>
                  <p className={styles.statement}>{content(question.statement)}</p>
                  {Boolean(question.options?.length) && (
                    <ol className={styles.options} role="list">
                      {question.options?.map((option, index) => (
                        <li key={index}>
                          <b>{optionLabel(question, index)})</b>
                          <span>{content(option, question.literalOptions)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
