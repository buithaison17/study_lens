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
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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
    private static final Pattern END_USER_REQUEST_TAG = Pattern.compile("</USER_REQUEST>", Pattern.CASE_INSENSITIVE);
    private static final Pattern THINK_BLOCK_PATTERN = Pattern.compile(
            "<(?:think|thought)>.*?</(?:think|thought)>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern FENCED_BLOCK_PATTERN = Pattern.compile(
            "```(?:[a-zA-Z0-9_-]*)\\s*([\\s\\S]*?)```");

    private final RestClient restClient;
    private final String apiKey;
    private final String baseUrl;
    private final String model;
    private final String reasoningEffort;
    private final AtomicBoolean useChatCompletions;
    private final String chatCompletionsUri;

    public RestOpenAiClient(AppProperties properties) {
        AppProperties.OpenAi cfg = properties.openai();
        this.apiKey = cfg != null && cfg.apiKey() != null ? cfg.apiKey().trim() : "";
        this.baseUrl = cfg != null && cfg.baseUrl() != null ? cfg.baseUrl().trim().replaceAll("/+$", "") : "";
        this.model = cfg != null && cfg.model() != null ? cfg.model().trim() : "";
        this.reasoningEffort = cfg != null && cfg.reasoningEffort() != null ? cfg.reasoningEffort().trim() : "";

        String lowerUrl = this.baseUrl.toLowerCase();
        if (lowerUrl.endsWith("/chat/completions")) {
            this.useChatCompletions = new AtomicBoolean(true);
            this.chatCompletionsUri = "";
        } else if (lowerUrl.endsWith("/chat")) {
            this.useChatCompletions = new AtomicBoolean(true);
            this.chatCompletionsUri = "/completions";
        } else {
            this.useChatCompletions = new AtomicBoolean(false);
            this.chatCompletionsUri = "/chat/completions";
        }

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

        List<Map<String, String>> messages = List.of(
                Map.of("role", "system", "content", appendSchemaInstruction(systemPrompt, jsonSchema)),
                Map.of("role", "user", "content", userPrompt));

        if (useChatCompletions.get()) {
            return unwrapJson(callChatCompletionsApi(messages));
        }

        Map<String, Object> format = new LinkedHashMap<>();
        format.put("type", "json_schema");
        format.put("name", schemaName);
        format.put("strict", true);
        format.put("schema", jsonSchema);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("stream", false);
        payload.put("input", messages);
        payload.put("text", Map.of("format", format));
        if (!reasoningEffort.isBlank()) {
            payload.put("reasoning", Map.of("effort", reasoningEffort));
        }

        return unwrapJson(callResponsesWithFallback(payload, messages));
    }

    @Override
    public String generateText(String systemPrompt, List<Map<String, String>> inputMessages) {
        ensureConfigured();

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt));
        messages.addAll(inputMessages);

        if (useChatCompletions.get()) {
            return stripEchoedTags(callChatCompletionsApi(messages));
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("stream", false);
        payload.put("input", messages);
        if (!reasoningEffort.isBlank()) {
            payload.put("reasoning", Map.of("effort", reasoningEffort));
        }

        return stripEchoedTags(callResponsesWithFallback(payload, messages));
    }

    private String callResponsesWithFallback(Map<String, Object> responsesPayload, List<Map<String, String>> messages) {
        try {
            return executePost("/responses", responsesPayload);
        } catch (HttpStatusCodeException ex) {
            int code = ex.getStatusCode().value();
            if (code == 404 || code == 405) {
                if (useChatCompletions.compareAndSet(false, true)) {
                    log.info("AI endpoint /responses returned {}; switching permanently to {}", code, chatCompletionsUri);
                }
                return callChatCompletionsApi(messages);
            }
            throw translateHttpError(ex);
        } catch (RestClientException ex) {
            throw translateNetworkError(ex);
        }
    }

    private String callChatCompletionsApi(List<Map<String, String>> messages) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("stream", false);
        payload.put("messages", messages);
        if (!reasoningEffort.isBlank()) {
            payload.put("reasoning_effort", reasoningEffort);
        }

        try {
            return executePost(chatCompletionsUri, payload);
        } catch (HttpStatusCodeException ex) {
            throw translateHttpError(ex);
        } catch (RestClientException ex) {
            throw translateNetworkError(ex);
        }
    }

    private String executePost(String uri, Map<String, Object> payload) {
        JsonNode root = restClient.post()
                .uri(uri)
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
    }

    private CourseException translateHttpError(HttpStatusCodeException ex) {
        int code = ex.getStatusCode().value();
        String body = ex.getResponseBodyAsString();
        String snippet = (body == null || body.isBlank())
                ? ""
                : body.substring(0, Math.min(200, body.length())).replace('\n', ' ');
        log.warn("OpenAI API returned status {}: {}", code, snippet);
        if (code == 429) {
            return new CourseException(
                    CourseErrorCode.AI_RATE_LIMITED,
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Hệ thống AI đang quá tải hoặc vượt giới hạn lượt gọi. Vui lòng thử lại sau ít phút.");
        }
        return new CourseException(
                CourseErrorCode.AI_UPSTREAM_ERROR,
                HttpStatus.BAD_GATEWAY,
                "Không thể xử lý yêu cầu với dịch vụ AI lúc này. Vui lòng thử lại sau.");
    }

    private CourseException translateNetworkError(RestClientException ex) {
        log.warn("OpenAI API network/timeout error: {}", ex.getMessage());
        return new CourseException(
                CourseErrorCode.AI_UPSTREAM_ERROR,
                HttpStatus.BAD_GATEWAY,
                "Kết nối tới dịch vụ AI bị gián đoạn hoặc quá thời gian chờ. Vui lòng thử lại.");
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

    static String stripEchoedTags(String raw) {
        if (raw == null)
            return null;
        String cleaned = raw;
        Matcher endTag = END_USER_REQUEST_TAG.matcher(cleaned);
        int lastEnd = -1;
        while (endTag.find()) {
            lastEnd = endTag.end();
        }
        if (lastEnd >= 0) {
            cleaned = cleaned.substring(lastEnd);
        }
        cleaned = THINK_BLOCK_PATTERN.matcher(cleaned).replaceAll("");
        return cleaned.trim();
    }

    static String unwrapJson(String raw) {
        if (raw == null)
            return null;
        String cleaned = stripEchoedTags(raw);
        if (cleaned.isEmpty())
            return cleaned;

        // 1. Prefer the last fenced code block containing a JSON object (avoids braces
        // inside echoed prose/code).
        List<String> fencedCandidates = new ArrayList<>();
        Matcher fenceMatcher = FENCED_BLOCK_PATTERN.matcher(cleaned);
        while (fenceMatcher.find()) {
            String inner = fenceMatcher.group(1).trim();
            if (inner.startsWith("{") && inner.endsWith("}")) {
                fencedCandidates.add(inner);
            }
        }
        for (int i = fencedCandidates.size() - 1; i >= 0; i--) {
            if (isValidJsonObject(fencedCandidates.get(i))) {
                return fencedCandidates.get(i);
            }
        }
        if (!fencedCandidates.isEmpty()) {
            return fencedCandidates.get(fencedCandidates.size() - 1);
        }

        // 2. Scan balanced top-level {...} objects respecting JSON strings and escapes.
        List<String> balancedObjects = extractBalancedJsonObjects(cleaned);
        for (int i = balancedObjects.size() - 1; i >= 0; i--) {
            if (isValidJsonObject(balancedObjects.get(i))) {
                return balancedObjects.get(i);
            }
        }
        if (!balancedObjects.isEmpty()) {
            return balancedObjects.get(balancedObjects.size() - 1);
        }

        int start = cleaned.indexOf('{');
        int end = cleaned.lastIndexOf('}');
        if (start >= 0 && end > start) {
            return cleaned.substring(start, end + 1);
        }
        return cleaned;
    }

    private static boolean isValidJsonObject(String candidate) {
        try {
            JsonNode node = SCHEMA_MAPPER.readTree(candidate);
            return node != null && node.isObject();
        } catch (JsonProcessingException ex) {
            return false;
        }
    }

    private static List<String> extractBalancedJsonObjects(String text) {
        List<String> objects = new ArrayList<>();
        int depth = 0;
        int start = -1;
        boolean inString = false;
        boolean escaped = false;

        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (c == '\\') {
                    escaped = true;
                } else if (c == '"') {
                    inString = false;
                }
                continue;
            }
            if (c == '"') {
                inString = true;
            } else if (c == '{') {
                if (depth == 0)
                    start = i;
                depth++;
            } else if (c == '}') {
                if (depth > 0) {
                    depth--;
                    if (depth == 0 && start >= 0) {
                        objects.add(text.substring(start, i + 1));
                        start = -1;
                    }
                }
            }
        }
        return objects;
    }

    static String extractOutputText(JsonNode root) {
        if (root == null)
            return null;
        if (root.has("output_text") && root.get("output_text").isTextual()) {
            return root.get("output_text").asText();
        }

        JsonNode output = root.get("output");
        if (output != null && output.isArray()) {
            StringBuilder sb = new StringBuilder();
            for (JsonNode item : output) {
                JsonNode content = item.get("content");
                if (content == null || !content.isArray())
                    continue;
                for (JsonNode part : content) {
                    String type = part.path("type").asText();
                    if (("output_text".equals(type) || "text".equals(type)) && part.has("text")) {
                        sb.append(part.get("text").asText());
                    }
                }
            }
            if (!sb.isEmpty())
                return sb.toString();
        }

        // OpenAI-compatible proxies may return Chat Completions choices[] envelope even
        // on /responses.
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
                if (!sb.isEmpty())
                    return sb.toString();
            }
        }
        return null;
    }
}
