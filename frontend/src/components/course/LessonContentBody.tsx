import {
  AlertTriangleIcon,
  BookmarkCheckIcon,
  CheckIcon,
  SparklesIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { StageLesson } from '@/services/studyService'

interface LessonContentBodyProps {
  lesson: StageLesson
  onAskAiAboutSection: (sectionHeading: string) => void
}

export function LessonContentBody({
  lesson,
  onAskAiAboutSection,
}: LessonContentBodyProps) {
  return (
    <div className="flex flex-col gap-10">
      {/* Block 1: Structured Theory Sections */}
      <div className="flex flex-col gap-8">
        {lesson.sections.map((section) => (
          <section
            key={section.id}
            aria-label={section.heading}
            className="flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-semibold text-foreground">
                {section.heading}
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

            <div className="flex flex-col gap-3 text-base leading-relaxed text-foreground/90">
              {section.paragraphs.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>

            {section.takeaways.length > 0 ? (
              <ul className="flex flex-col gap-2 rounded-xl bg-muted/60 px-4 py-3.5 text-sm text-foreground">
                {section.takeaways.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckIcon
                      className="mt-1 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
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
            {lesson.concepts.map((concept) => (
              <div
                key={concept.id}
                className="flex flex-col gap-2 rounded-xl bg-card p-4"
              >
                <span className="text-sm font-semibold text-foreground">
                  {concept.term}
                </span>
                <p className="rounded-lg bg-pillar-roadmap-bg/45 px-3 py-2 text-sm font-medium text-pillar-roadmap-fg">
                  {concept.formulaOrRule}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    Ví dụ minh họa:{' '}
                  </span>
                  {concept.example}
                </p>
              </div>
            ))}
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
            {lesson.examTraps.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1.5 rounded-xl bg-card/90 p-4 text-sm"
              >
                <p className="font-medium text-foreground">{item.trap}</p>
                <p className="text-xs leading-relaxed text-pillar-essay-fg">
                  <span className="font-semibold">Cách tránh: </span>
                  {item.howToAvoid}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
