package com.studylens.course.service;

import java.util.List;
import java.util.Map;

public interface OpenAiClient {

    String generateStructuredJson(
            String systemPrompt,
            String userPrompt,
            String schemaName,
            Map<String, Object> jsonSchema);

    String generateText(String systemPrompt, List<Map<String, String>> inputMessages);
}
