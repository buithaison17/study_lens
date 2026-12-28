package com.studylens.course.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studylens.common.config.AppProperties;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class RestOpenAiClient implements OpenAiClient {

    private static final Logger log = LoggerFactory.getLogger(RestOpenAiClient.class);
    private static final ObjectMapper SCHEMA_MAPPER = new ObjectMapper();

    private final RestClient restClient;
    private final String apiKey;
    private final String baseUrl;
    private final String model;

    public RestOpenAiClient(AppProperties properties) {
        AppProperties.OpenAi cfg = properties.openai();
        this.apiKey = cfg != null && cfg.apiKey() != null ? cfg.apiKey().trim() : "";
        this.baseUrl = cfg != null && cfg.baseUrl() != null ? cfg.baseUrl().trim().replaceAll("/+$", "") : "";
        this.model = cfg != null && cfg.model() != null ? cfg.model().trim() : "";

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        if (cfg != null && cfg.timeoutSeconds() > 0) {
            factory.setConnectTimeout(Duration.ofSeconds(Math.min(15, cfg.timeoutSeconds())));
            factory.setReadTimeout(Duration.ofSeconds(cfg.timeoutSeconds()));
        }

        RestClient.Builder builder = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE);
        if (!this.baseUrl.isBlank()) {
            builder.baseUrl(this.baseUrl);
        }
        this.restClient = builder.build();
    }

    @Override
    public String generateStructuredJson(
            String systemPrompt,
            String userPrompt,
            String schemaName,
            Map<String, Object> jsonSchema) {
        ensureConfigured();

        Map<String, Object> format = new LinkedHashMap<>();
        format.put("type", "json_schema");
        format.put("name", schemaName);
        format.put("strict", true);
        format.put("schema", jsonSchema);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("stream", false);
        payload.put("input", List.of(
                Map.of("role", "system", "content", appendSchemaInstruction(systemPrompt, jsonSchema)),
                Map.of("role", "user", "content", userPrompt)));
        payload.put("text", Map.of("format", format));

        return unwrapJson(callResponsesApi(payload));
    }

    @Override
    public String generateText(String systemPrompt, List<Map<String, String>> inputMessages) {
        ensureConfigured();

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt));
        messages.addAll(inputMessages);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("stream", false);
        payload.put("input", messages);

        return callResponsesApi(payload);
    }

    private String callResponsesApi(Map<String, Object> payload) {
        try {
            JsonNode root = restClient.post()
                    .uri("/responses")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .body(payload)
                    .retrieve()
                    .body(JsonNode.class);

            String text = extractOutputText(root);
            if (text == null || text.isBlank()) {
                throw new CourseException(
                        CourseErrorCode.AI_UPSTREAM_ERROR,
                        HttpStatus.BAD_GATEWAY,
                        "AI không trả về nội dung hợp lệ. Vui lòng thử lại.");
            }
            return text;
        } catch (HttpStatusCodeException ex) {
            int code = ex.getStatusCode().value();
            log.warn("OpenAI Responses API returned status {}", code);
            if (code == 429) {
                throw new CourseException(
                        CourseErrorCode.AI_RATE_LIMITED,
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Hệ thống AI đang quá tải hoặc vượt giới hạn lượt gọi. Vui lòng thử lại sau ít phút.");
            }
            throw new CourseException(
                    CourseErrorCode.AI_UPSTREAM_ERROR,
                    HttpStatus.BAD_GATEWAY,
                    "Không thể xử lý yêu cầu với dịch vụ AI lúc này. Vui lòng thử lại sau.");
        } catch (RestClientException ex) {
            log.warn("OpenAI Responses API network/timeout error: {}", ex.getMessage());
            throw new CourseException(
                    CourseErrorCode.AI_UPSTREAM_ERROR,
                    HttpStatus.BAD_GATEWAY,
                    "Kết nối tới dịch vụ AI bị gián đoạn hoặc quá thời gian chờ. Vui lòng thử lại.");
        }
    }

    private void ensureConfigured() {
        if (apiKey.isBlank() || baseUrl.isBlank() || model.isBlank()) {
            throw new CourseException(
                    CourseErrorCode.AI_NOT_CONFIGURED,
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Tính năng AI chưa được cấu hình đầy đủ trên máy chủ (kiểm tra OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL).");
        }
    }

    private static String appendSchemaInstruction(String systemPrompt, Map<String, Object> jsonSchema) {
        try {
            String schemaJson = SCHEMA_MAPPER.writeValueAsString(jsonSchema);
            return systemPrompt
                    + "\n\nChỉ trả về duy nhất 1 JSON object hợp lệ (không bọc markdown ```json, không giải thích ngoài JSON) đúng theo JSON Schema sau:\n"
                    + schemaJson;
        } catch (JsonProcessingException ex) {
            return systemPrompt;
        }
    }

    static String unwrapJson(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
            trimmed = trimmed.trim();
        }
        int start = trimmed.indexOf('{');
        int end = trimmed.lastIndexOf('}');
        if (start >= 0 && end > start) {
            return trimmed.substring(start, end + 1);
        }
        return trimmed;
    }

    static String extractOutputText(JsonNode root) {
        if (root == null) return null;
        if (root.has("output_text") && root.get("output_text").isTextual()) {
            return root.get("output_text").asText();
        }

        JsonNode output = root.get("output");
        if (output != null && output.isArray()) {
            StringBuilder sb = new StringBuilder();
            for (JsonNode item : output) {
                JsonNode content = item.get("content");
                if (content == null || !content.isArray()) continue;
                for (JsonNode part : content) {
                    String type = part.path("type").asText();
                    if (("output_text".equals(type) || "text".equals(type)) && part.has("text")) {
                        sb.append(part.get("text").asText());
                    }
                }
            }
            if (!sb.isEmpty()) return sb.toString();
        }

        // OpenAI-compatible proxies may return Chat Completions choices[] envelope even on /responses.
        JsonNode choices = root.get("choices");
        if (choices != null && choices.isArray() && !choices.isEmpty()) {
            JsonNode content = choices.get(0).path("message").get("content");
            if (content != null && content.isTextual()) {
                return content.asText();
            }
            if (content != null && content.isArray()) {
                StringBuilder sb = new StringBuilder();
                for (JsonNode part : content) {
                    if (part.has("text") && part.get("text").isTextual()) {
                        sb.append(part.get("text").asText());
                    }
                }
                if (!sb.isEmpty()) return sb.toString();
            }
        }
        return null;
    }
}
