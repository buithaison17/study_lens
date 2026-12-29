import {
  AlertTriangleIcon,
  BookmarkCheckIcon,
  BookOpenIcon,
  CheckIcon,
  InfoIcon,
  LightbulbIcon,
  SparklesIcon,
} from 'lucide-react'
import { InlineRichText, RichBlockText } from '@/components/course/RichText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { StageLesson } from '@/services/studyService'

interface LessonContentBodyProps {
  lesson: StageLesson
  onAskAiAboutSection: (sectionHeading: string) => void
}

function SubsectionRow({ text }: { text: string }) {
  const colonIdx = text.indexOf(':')
  const hasLabel = colonIdx > 0 && colonIdx <= 70 && !text.startsWith('http')
  if (hasLabel) {
    const label = text.slice(0, colonIdx).trim()
    const body = text.slice(colonIdx + 1).trim()
    return (
      <li className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/90">
        <BookmarkCheckIcon
          className="mt-1 size-4 shrink-0 text-pillar-roadmap-fg"
          aria-hidden="true"
        />
        <span>
          <strong className="font-semibold text-foreground">
            <InlineRichText text={label} />:
          </strong>{' '}
          <InlineRichText text={body} />
        </span>
      </li>
    )
  }

  return (
    <li className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/90">
      <BookmarkCheckIcon
        className="mt-1 size-4 shrink-0 text-pillar-roadmap-fg"
        aria-hidden="true"
      />
      <span>
        <InlineRichText text={text} />
      </span>
    </li>
  )
}

export function LessonContentBody({
  lesson,
  onAskAiAboutSection,
}: LessonContentBodyProps) {
  return (
    <div className="flex flex-col gap-10">
      {/* Block 1: Structured Theory Sections */}
      <div className="flex flex-col gap-9">
        {lesson.sections.map((section) => {
          const subsections = (section.subsections ?? []).filter((s) => s.trim())
          const examples = (section.examples ?? []).filter((e) => e.trim())
          const references = (section.references ?? []).filter((r) => r.trim())
          const takeaways = (section.takeaways ?? []).filter((t) => t.trim())

          return (
            <section
              key={section.id}
              aria-label={section.heading}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-semibold text-foreground">
                  <InlineRichText text={section.heading} />
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="rounded-full text-bento-library-fg hover:bg-bento-library-bg"
                  onClick={() => onAskAiAboutSection(section.heading)}
                >
                  <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                  Hỏi AI giải thích thêm
                </Button>
              </div>

              <div className="flex flex-col gap-3.5">
                {section.paragraphs.map((para, idx) => (
                  <RichBlockText key={`${section.id}-p-${idx}`} text={para} />
                ))}
              </div>

              {subsections.length > 0 ? (
                <div className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card/70 px-4 py-3.5">
                  <span className="text-xs font-semibold text-foreground">
                    Chi tiết triển khai
                  </span>
                  <ul className="flex flex-col gap-2.5">
                    {subsections.map((sub, idx) => (
                      <SubsectionRow key={`${section.id}-sub-${idx}`} text={sub} />
                    ))}
                  </ul>
                </div>
              ) : null}

              {examples.length > 0 ? (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-pillar-roadmap-fg">
                    <BookOpenIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span>Ví dụ minh họa</span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {examples.map((ex, idx) => (
                      <RichBlockText
                        key={`${section.id}-ex-${idx}`}
                        text={ex}
                        paragraphClassName="text-sm leading-relaxed text-foreground/90"
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {takeaways.length > 0 ? (
                <ul className="flex flex-col gap-2 rounded-xl bg-muted/60 px-4 py-3.5 text-sm text-foreground">
                  {takeaways.map((point, idx) => (
                    <li
                      key={`${section.id}-tk-${idx}`}
                      className="flex items-start gap-2.5"
                    >
                      <CheckIcon
                        className="mt-1 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">
                        <InlineRichText text={point} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {references.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <InfoIcon
                    className="size-3.5 shrink-0 text-pillar-roadmap-fg"
                    aria-hidden="true"
                  />
                  <span className="font-medium">Nguồn tham khảo:</span>
                  <span>
                    <InlineRichText text={references.join(' · ')} />
                  </span>
                </div>
              ) : null}
            </section>
          )
        })}
      </div>

      {/* Block 2: Key Concepts / Formulas + Real Examples */}
      {lesson.concepts.length > 0 ? (
        <section
          aria-label="Khái niệm và công thức cần nhớ kèm ví dụ minh họa"
          className="flex flex-col gap-4 rounded-2xl border border-bento-focus-fg/15 bg-bento-focus-bg/65 p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <BookmarkCheckIcon
              className="size-5 text-bento-focus-fg"
              aria-hidden="true"
            />
            <h2 className="text-xl font-semibold text-bento-focus-fg">
              Khái niệm &amp; Công thức cần nhớ
            </h2>
          </div>

          <div className="flex flex-col gap-4">
            {lesson.concepts.map((concept) => {
              const related = (concept.relatedConcepts ?? []).filter((r) =>
                r.trim(),
              )
              const mistakes = (concept.commonMistakes ?? []).filter((m) =>
                m.trim(),
              )
              const normalizedDifficulty =
                concept.difficulty === 'advanced' ||
                concept.difficulty === 'basic'
                  ? concept.difficulty
                  : null

              return (
                <div
                  key={concept.id}
                  className="flex flex-col gap-2.5 rounded-xl bg-card p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      <InlineRichText text={concept.term} />
                    </span>
                    {normalizedDifficulty ? (
                      <Badge
                        variant={
                          normalizedDifficulty === 'advanced'
                            ? 'default'
                            : 'secondary'
                        }
                        className={
                          normalizedDifficulty === 'advanced'
                            ? 'bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg'
                            : undefined
                        }
                      >
                        {normalizedDifficulty === 'advanced'
                          ? 'Nâng cao'
                          : 'Cơ bản'}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="formula-surface overflow-x-auto rounded-lg bg-pillar-roadmap-bg/45 px-3.5 py-2.5 text-pillar-roadmap-fg">
                    <RichBlockText
                      text={concept.formulaOrRule}
                      preferMath
                      paragraphClassName="text-sm font-medium leading-relaxed text-pillar-roadmap-fg"
                    />
                  </div>

                  <div className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Ví dụ minh họa:
                    </span>
                    <RichBlockText
                      text={concept.example}
                      paragraphClassName="text-xs leading-relaxed text-muted-foreground"
                    />
                  </div>

                  {mistakes.length > 0 ? (
                    <ul className="flex flex-col gap-1.5 rounded-lg bg-pillar-essay-bg/50 px-3 py-2.5 text-xs text-pillar-essay-fg">
                      {mistakes.map((mistake, idx) => (
                        <li
                          key={`${concept.id}-m-${idx}`}
                          className="leading-relaxed"
                        >
                          <span className="font-semibold">Lỗi hay nhầm: </span>
                          <InlineRichText text={mistake} />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {related.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <LightbulbIcon
                        className="size-3.5 shrink-0 text-pillar-roadmap-fg"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium text-muted-foreground">
                        Liên quan:
                      </span>
                      {related.map((rc, idx) => (
                        <Badge
                          key={`${concept.id}-rc-${idx}`}
                          variant="outline"
                          className="text-[11px] font-normal"
                        >
                          <InlineRichText text={rc} />
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {/* Block 3: Exam Traps & Common Mistakes */}
      {lesson.examTraps.length > 0 ? (
        <section
          aria-label="Bẫy đề thi và lỗi hay nhầm"
          className="flex flex-col gap-4 rounded-2xl border border-bento-streak-border bg-bento-streak-bg p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon
              className="size-5 text-pillar-essay-fg"
              aria-hidden="true"
            />
            <h2 className="text-xl font-semibold text-pillar-essay-fg">
              Bẫy đề thi &amp; Lỗi hay mất điểm
            </h2>
          </div>

          <ul className="flex flex-col gap-3">
            {lesson.examTraps.map((item) => {
              const tips = (item.preventionTips ?? []).filter((t) => t.trim())
              const topics = (item.relatedTopics ?? []).filter((t) => t.trim())
              const relatedSection = item.relatedSectionId?.trim()

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 rounded-xl bg-card/90 p-4 text-sm"
                >
                  <p className="font-medium leading-relaxed text-foreground">
                    <InlineRichText text={item.trap} />
                  </p>
                  <p className="text-xs leading-relaxed text-pillar-essay-fg">
                    <span className="font-semibold">Cách tránh: </span>
                    <InlineRichText text={item.howToAvoid} />
                  </p>

                  {tips.length > 0 ? (
                    <ul className="flex flex-col gap-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                      {tips.map((tip, idx) => (
                        <li
                          key={`${item.id}-tip-${idx}`}
                          className="flex items-start gap-2 leading-relaxed"
                        >
                          <CheckIcon
                            className="mt-0.5 size-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span>
                            <InlineRichText text={tip} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {topics.length > 0 || relatedSection ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
                      {relatedSection ? (
                        <Badge variant="secondary" className="text-[11px]">
                          Mục: {relatedSection}
                        </Badge>
                      ) : null}
                      {topics.map((topic, idx) => (
                        <Badge
                          key={`${item.id}-topic-${idx}`}
                          variant="outline"
                          className="text-[11px] font-normal"
                        >
                          <InlineRichText text={topic} />
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
