package com.studylens.auth.model;

import com.fasterxml.jackson.annotation.JsonValue;

public enum AuthProvider {
    EMAIL("email"),
    GOOGLE("google");

    private final String value;

    AuthProvider(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }
}
