package com.studylens.course.model;

import java.util.ArrayList;
import java.util.List;

public class StageLesson {

    private String id;
    private String title;
    private int estimatedMinutes;
    private LessonMastery mastery = LessonMastery.UNRATED;
    private String objective;
    private List<String> focusKeywords = new ArrayList<>();
    private List<LessonSection> sections = new ArrayList<>();
    private List<LessonConcept> concepts = new ArrayList<>();
    private List<LessonExamTrap> examTraps = new ArrayList<>();

    public StageLesson() {}

    public StageLesson(
            String id,
            String title,
            int estimatedMinutes,
            LessonMastery mastery,
            List<LessonSection> sections,
            List<LessonConcept> concepts,
            List<LessonExamTrap> examTraps) {
        this(id, title, estimatedMinutes, mastery, sections, concepts, examTraps, null, List.of());
    }

    public StageLesson(
            String id,
            String title,
            int estimatedMinutes,
            LessonMastery mastery,
            List<LessonSection> sections,
            List<LessonConcept> concepts,
            List<LessonExamTrap> examTraps,
            String objective,
            List<String> focusKeywords) {
        this.id = id;
        this.title = title;
        this.estimatedMinutes = estimatedMinutes;
        this.mastery = mastery != null ? mastery : LessonMastery.UNRATED;
        this.sections = sections != null ? new ArrayList<>(sections) : new ArrayList<>();
        this.concepts = concepts != null ? new ArrayList<>(concepts) : new ArrayList<>();
        this.examTraps = examTraps != null ? new ArrayList<>(examTraps) : new ArrayList<>();
        this.objective = objective;
        this.focusKeywords = focusKeywords != null ? new ArrayList<>(focusKeywords) : new ArrayList<>();
    }

    public record LessonSection(
            String id,
            String heading,
            List<String> paragraphs,
            List<String> takeaways,
            List<String> subsections,
            List<String> examples,
            List<String> references) {}

    public record LessonConcept(
            String id,
            String term,
            String formulaOrRule,
            String example,
            List<String> relatedConcepts,
            String difficulty,
            List<String> commonMistakes) {}

    public record LessonExamTrap(
            String id,
            String trap,
            String howToAvoid,
            List<String> relatedTopics,
            List<String> preventionTips,
            String relatedSectionId) {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public int getEstimatedMinutes() { return estimatedMinutes; }
    public void setEstimatedMinutes(int estimatedMinutes) { this.estimatedMinutes = estimatedMinutes; }

    public LessonMastery getMastery() { return mastery; }
    public void setMastery(LessonMastery mastery) { this.mastery = mastery; }

    public String getObjective() { return objective; }
    public void setObjective(String objective) { this.objective = objective; }

    public List<String> getFocusKeywords() { return focusKeywords; }
    public void setFocusKeywords(List<String> focusKeywords) { this.focusKeywords = focusKeywords; }

    public List<LessonSection> getSections() { return sections; }
    public void setSections(List<LessonSection> sections) { this.sections = sections; }

    public List<LessonConcept> getConcepts() { return concepts; }
    public void setConcepts(List<LessonConcept> concepts) { this.concepts = concepts; }

    public List<LessonExamTrap> getExamTraps() { return examTraps; }
    public void setExamTraps(List<LessonExamTrap> examTraps) { this.examTraps = examTraps; }
}
