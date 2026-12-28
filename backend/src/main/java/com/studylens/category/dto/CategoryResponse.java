package com.studylens.category.dto;

import com.studylens.category.model.Category;

public record CategoryResponse(
        String id,
        String slug,
        String name,
        int displayOrder) {

    public static CategoryResponse from(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getSlug(),
                category.getName(),
                category.getDisplayOrder());
    }
}
