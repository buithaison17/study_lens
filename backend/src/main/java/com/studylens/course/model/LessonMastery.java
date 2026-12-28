package com.studylens.course.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum LessonMastery {
    UNRATED("unrated"),
    WEAK("weak"),
    OKAY("okay"),
    MASTERED("mastered");

    private final String value;

    LessonMastery(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static LessonMastery fromValue(String raw) {
        if (raw == null) return UNRATED;
        for (LessonMastery item : values()) {
            if (item.value.equalsIgnoreCase(raw.trim())) {
                return item;
            }
        }
        return UNRATED;
    }
}
